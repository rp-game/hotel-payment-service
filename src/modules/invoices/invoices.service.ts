import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThanOrEqual, LessThan, Like } from 'typeorm';
import { Invoice } from './entities/invoice.entity';
import { InvoiceItem } from './entities/invoice-item.entity';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoiceStatus } from '../../common/enums/invoice-status.enum';

@Injectable()
export class InvoicesService {
  constructor(
    @InjectRepository(Invoice)
    private readonly invoiceRepository: Repository<Invoice>,
    @InjectRepository(InvoiceItem)
    private readonly invoiceItemRepository: Repository<InvoiceItem>,
  ) {}

  async create(createInvoiceDto: CreateInvoiceDto): Promise<Invoice> {
    // Generate invoice number
    const invoiceNumber = await this.generateInvoiceNumber(createInvoiceDto.tenantId, createInvoiceDto.hotelId);
    
    // Calculate totals
    let subtotal = 0;
    let taxAmount = 0;
    
    // Process items
    const items = createInvoiceDto.items.map(item => {
      const itemSubtotal = item.quantity * item.unitPrice - (item.discount || 0);
      const itemTaxAmount = itemSubtotal * (item.taxRate || 0) / 100;
      
      subtotal += itemSubtotal;
      taxAmount += itemTaxAmount;
      
      return this.invoiceItemRepository.create({
        ...item,
        subtotal: itemSubtotal,
        taxAmount: itemTaxAmount,
        total: itemSubtotal + itemTaxAmount,
        tenantId: createInvoiceDto.tenantId,
        hotelId: createInvoiceDto.hotelId,
      });
    });
    
    // Create invoice
    const invoice = this.invoiceRepository.create({
      ...createInvoiceDto,
      invoiceNumber,
      subtotal,
      taxAmount,
      taxRate: createInvoiceDto.taxRate || 0,
      discount: createInvoiceDto.discount || 0,
      total: subtotal + taxAmount - (createInvoiceDto.discount || 0),
      status: InvoiceStatus.DRAFT,
      paymentStatus: InvoiceStatus.DRAFT,
      items,
    });
    
    return this.invoiceRepository.save(invoice);
  }

  async findAll(tenantId: string, hotelId?: string): Promise<Invoice[]> {
    const queryBuilder = this.invoiceRepository.createQueryBuilder('invoice')
      .leftJoinAndSelect('invoice.items', 'items')
      .where('invoice.tenantId = :tenantId', { tenantId });
    
    if (hotelId) {
      queryBuilder.andWhere('invoice.hotelId = :hotelId', { hotelId });
    }
    
    return queryBuilder.getMany();
  }

  async findOne(id: string, tenantId: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOne({
      where: { id, tenantId },
      relations: ['items'],
    });
    
    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }
    
    return invoice;
  }

  async findByBookingId(bookingId: string, tenantId: string): Promise<Invoice[]> {
    return this.invoiceRepository.find({
      where: { bookingId, tenantId },
      relations: ['items'],
    });
  }

  async findByCustomerId(customerId: string, tenantId: string): Promise<Invoice[]> {
    return this.invoiceRepository.find({
      where: { customerId, tenantId },
      relations: ['items'],
    });
  }

  async update(id: string, updateInvoiceDto: UpdateInvoiceDto, tenantId: string): Promise<Invoice> {
    const invoice = await this.findOne(id, tenantId);
    
    // Update invoice properties
    Object.assign(invoice, updateInvoiceDto);
    
    // If status is changed to ISSUED, set issuedAt timestamp
    if (updateInvoiceDto.status === InvoiceStatus.ISSUED && !invoice.issuedAt) {
      invoice.issuedAt = new Date();
    }
    
    // If status is changed to PAID, set paidAt timestamp
    if (updateInvoiceDto.paymentStatus === InvoiceStatus.PAID && !invoice.paidAt) {
      invoice.paidAt = new Date();
    }
    
    // If items are updated, recalculate totals
    if (updateInvoiceDto.items) {
      // Remove existing items
      await this.invoiceItemRepository.delete({ invoiceId: id });
      
      // Calculate new totals
      let subtotal = 0;
      let taxAmount = 0;
      
      // Process new items
      const items = updateInvoiceDto.items.map(item => {
        const itemSubtotal = item.quantity * item.unitPrice - (item.discount || 0);
        const itemTaxAmount = itemSubtotal * (item.taxRate || 0) / 100;
        
        subtotal += itemSubtotal;
        taxAmount += itemTaxAmount;
        
        return this.invoiceItemRepository.create({
          ...item,
          invoiceId: id,
          subtotal: itemSubtotal,
          taxAmount: itemTaxAmount,
          total: itemSubtotal + itemTaxAmount,
          tenantId: invoice.tenantId,
          hotelId: invoice.hotelId,
        });
      });
      
      // Save new items
      invoice.items = await this.invoiceItemRepository.save(items);
      
      // Update invoice totals
      invoice.subtotal = subtotal;
      invoice.taxAmount = taxAmount;
      invoice.total = subtotal + taxAmount - (invoice.discount || 0);
    }
    
    return this.invoiceRepository.save(invoice);
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const invoice = await this.findOne(id, tenantId);
    await this.invoiceRepository.remove(invoice);
  }

  async issueInvoice(id: string, tenantId: string): Promise<Invoice> {
    const invoice = await this.findOne(id, tenantId);
    
    if (invoice.status !== InvoiceStatus.DRAFT) {
      throw new Error(`Invoice with ID ${id} is already issued or processed`);
    }
    
    invoice.status = InvoiceStatus.ISSUED;
    invoice.issuedAt = new Date();
    
    return this.invoiceRepository.save(invoice);
  }

  async markAsPaid(id: string, tenantId: string): Promise<Invoice> {
    const invoice = await this.findOne(id, tenantId);
    
    invoice.paymentStatus = InvoiceStatus.PAID;
    invoice.paidAt = new Date();
    
    return this.invoiceRepository.save(invoice);
  }

  async createManualInvoice(createInvoiceDto: CreateInvoiceDto): Promise<Invoice> {
    // Set default due date to 30 days from now if not provided
    if (!createInvoiceDto.dueDate) {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 30);
      createInvoiceDto.dueDate = dueDate;
    }
    
    // Generate invoice number with MANUAL prefix
    const invoiceNumber = await this.generateManualInvoiceNumber(createInvoiceDto.tenantId, createInvoiceDto.hotelId);
    
    // First create the invoice without items
    const invoice = this.invoiceRepository.create({
      ...createInvoiceDto,
      invoiceNumber,
      subtotal: 0,
      taxAmount: 0,
      taxRate: createInvoiceDto.taxRate || 0,
      discount: createInvoiceDto.discount || 0,
      total: 0,
      status: InvoiceStatus.DRAFT,
      paymentStatus: InvoiceStatus.DRAFT,
    });
    
    // Save invoice first to get the ID
    const savedInvoice = await this.invoiceRepository.save(invoice);
    
    // Calculate totals and create items
    let subtotal = 0;
    let taxAmount = 0;
    
    const items: InvoiceItem[] = [];
    for (const item of createInvoiceDto.items) {
      const itemSubtotal = item.quantity * item.unitPrice - (item.discount || 0);
      const itemTaxAmount = itemSubtotal * (item.taxRate || createInvoiceDto.taxRate || 0) / 100;
      
      subtotal += itemSubtotal;
      taxAmount += itemTaxAmount;
      
      const invoiceItem = this.invoiceItemRepository.create({
        ...item,
        subtotal: itemSubtotal,
        taxAmount: itemTaxAmount,
        total: itemSubtotal + itemTaxAmount,
        tenantId: createInvoiceDto.tenantId,
        hotelId: createInvoiceDto.hotelId,
        invoiceId: savedInvoice.id,
        invoice: savedInvoice,
      });
      
      items.push(invoiceItem);
    }
    
    // Save invoice items
    await this.invoiceItemRepository.save(items);
    
    // Update invoice totals
    savedInvoice.subtotal = subtotal;
    savedInvoice.taxAmount = taxAmount;
    savedInvoice.total = subtotal + taxAmount - (createInvoiceDto.discount || 0);
    
    // Save the updated totals
    await this.invoiceRepository.save(savedInvoice);
    
    // Return invoice with items loaded
    return this.findOne(savedInvoice.id, createInvoiceDto.tenantId);
  }

  private async generateInvoiceNumber(tenantId: string, hotelId: string): Promise<string> {
    // Get current date
    const now = new Date();
    const year = now.getFullYear().toString();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    
    // Get count of invoices for this tenant and hotel in current month
    const count = await this.invoiceRepository.count({
      where: {
        tenantId,
        hotelId,
        // Sử dụng Between hoặc kết hợp MoreThanOrEqual và LessThan
        // Lưu ý: Trong JavaScript, tháng bắt đầu từ 0 (0 = tháng 1)
        createdAt: MoreThanOrEqual(new Date(`${year}-${month}-01`)),
      },
    });
    
    // Generate invoice number: INV-{TENANT}-{HOTEL}-{YEAR}{MONTH}-{COUNT+1}
    return `INV-${tenantId.substring(0, 4)}-${hotelId.substring(0, 4)}-${year}${month}-${(count + 1).toString().padStart(4, '0')}`;
  }

  private async generateManualInvoiceNumber(tenantId: string, hotelId: string): Promise<string> {
    // Get current date
    const now = new Date();
    const year = now.getFullYear().toString();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    
    // Get count of manual invoices for this tenant and hotel in current month (invoices with MANUAL prefix)
    const count = await this.invoiceRepository.count({
      where: {
        tenantId,
        hotelId,
        invoiceNumber: Like('MANUAL-%'),
        createdAt: MoreThanOrEqual(new Date(`${year}-${month}-01`)),
      },
    });
    
    // Generate manual invoice number: MANUAL-{TENANT}-{HOTEL}-{YEAR}{MONTH}-{COUNT+1}
    return `MANUAL-${tenantId.substring(0, 4)}-${hotelId.substring(0, 4)}-${year}${month}-${(count + 1).toString().padStart(4, '0')}`;
  }
}
