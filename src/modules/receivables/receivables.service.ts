import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountReceivable } from './entities/account-receivable.entity';
import { CreateReceivableDto } from './dto/create-receivable.dto';
import { UpdateReceivableDto } from './dto/update-receivable.dto';
import { ReceivableStatus } from '../../common/enums/receivable-status.enum';

@Injectable()
export class ReceivablesService {
  constructor(
    @InjectRepository(AccountReceivable)
    private readonly receivableRepository: Repository<AccountReceivable>,
  ) {}

  async create(createReceivableDto: CreateReceivableDto): Promise<AccountReceivable> {
    const remainingAmount = createReceivableDto.amount - createReceivableDto.paidAmount;
    
    const status = remainingAmount <= 0 
      ? ReceivableStatus.PAID 
      : new Date() > new Date(createReceivableDto.dueDate) 
        ? ReceivableStatus.OVERDUE 
        : ReceivableStatus.PENDING;
    
    const receivable = this.receivableRepository.create({
      ...createReceivableDto,
      remainingAmount,
      status,
    });
    
    return this.receivableRepository.save(receivable);
  }

  async findAll(tenantId: string, hotelId?: string): Promise<AccountReceivable[]> {
    const queryBuilder = this.receivableRepository.createQueryBuilder('receivable')
      .where('receivable.tenantId = :tenantId', { tenantId });
    
    if (hotelId) {
      queryBuilder.andWhere('receivable.hotelId = :hotelId', { hotelId });
    }
    
    return queryBuilder.getMany();
  }

  async findOne(id: string, tenantId: string): Promise<AccountReceivable> {
    const receivable = await this.receivableRepository.findOne({
      where: { id, tenantId },
    });
    
    if (!receivable) {
      throw new NotFoundException(`Account receivable with ID ${id} not found`);
    }
    
    return receivable;
  }

  async findByCustomerId(customerId: string, tenantId: string): Promise<AccountReceivable[]> {
    return this.receivableRepository.find({
      where: { customerId, tenantId },
    });
  }

  async findByInvoiceId(invoiceId: string, tenantId: string): Promise<AccountReceivable | null> {
    return this.receivableRepository.findOne({
      where: { invoiceId, tenantId },
    });
  }

  async findByBookingId(bookingId: string, tenantId: string): Promise<AccountReceivable | null> {
    return this.receivableRepository.findOne({
      where: { bookingId, tenantId },
    });
  }

  async findOverdue(tenantId: string, hotelId?: string): Promise<AccountReceivable[]> {
    const queryBuilder = this.receivableRepository.createQueryBuilder('receivable')
      .where('receivable.tenantId = :tenantId', { tenantId })
      .andWhere('receivable.status = :status', { status: ReceivableStatus.OVERDUE });
    
    if (hotelId) {
      queryBuilder.andWhere('receivable.hotelId = :hotelId', { hotelId });
    }
    
    return queryBuilder.getMany();
  }

  async update(id: string, updateReceivableDto: UpdateReceivableDto, tenantId: string): Promise<AccountReceivable> {
    const receivable = await this.findOne(id, tenantId);
    
    // Update receivable properties
    Object.assign(receivable, updateReceivableDto);
    
    // Calculate remaining amount if paid amount is updated
    if (updateReceivableDto.paidAmount !== undefined) {
      receivable.remainingAmount = receivable.amount - receivable.paidAmount;
    }
    
    // Update status based on remaining amount and due date
    if (receivable.remainingAmount <= 0) {
      receivable.status = ReceivableStatus.PAID;
    } else if (new Date() > new Date(receivable.dueDate)) {
      receivable.status = ReceivableStatus.OVERDUE;
    } else if (receivable.paidAmount > 0) {
      receivable.status = ReceivableStatus.PARTIALLY_PAID;
    } else {
      receivable.status = ReceivableStatus.PENDING;
    }
    
    // Override status if explicitly provided
    if (updateReceivableDto.status) {
      receivable.status = updateReceivableDto.status;
    }
    
    return this.receivableRepository.save(receivable);
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const receivable = await this.findOne(id, tenantId);
    await this.receivableRepository.remove(receivable);
  }

  async recordPayment(id: string, amount: number, tenantId: string): Promise<AccountReceivable> {
    const receivable = await this.findOne(id, tenantId);
    
    receivable.paidAmount += amount;
    receivable.remainingAmount = receivable.amount - receivable.paidAmount;
    
    if (receivable.remainingAmount <= 0) {
      receivable.status = ReceivableStatus.PAID;
    } else {
      receivable.status = ReceivableStatus.PARTIALLY_PAID;
    }
    
    return this.receivableRepository.save(receivable);
  }

  async writeOff(id: string, tenantId: string, notes?: string): Promise<AccountReceivable> {
    const receivable = await this.findOne(id, tenantId);
    
    receivable.status = ReceivableStatus.WRITTEN_OFF;
    if (notes) {
      receivable.notes = receivable.notes 
        ? `${receivable.notes}\n${notes}` 
        : notes;
    }
    
    return this.receivableRepository.save(receivable);
  }
}
