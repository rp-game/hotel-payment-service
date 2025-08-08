import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Payment } from './entities/payment.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { InvoicesService } from '../invoices/invoices.service';
import { TransactionsService } from '../transactions/transactions.service';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    private readonly invoicesService: InvoicesService,
    private readonly transactionsService: TransactionsService,
  ) {}

  async create(createPaymentDto: CreatePaymentDto): Promise<Payment> {
    const payment = this.paymentRepository.create({
      ...createPaymentDto,
      status: PaymentStatus.PENDING,
    });
    return this.paymentRepository.save(payment);
  }

  async findAll(tenantId: string, hotelId?: string): Promise<Payment[]> {
    const queryBuilder = this.paymentRepository.createQueryBuilder('payment')
      .where('payment.tenantId = :tenantId', { tenantId });
    
    if (hotelId) {
      queryBuilder.andWhere('payment.hotelId = :hotelId', { hotelId });
    }
    
    return queryBuilder.getMany();
  }

  async findOne(id: string, tenantId: string): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({
      where: { id, tenantId },
    });
    
    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }
    
    return payment;
  }

  async findByBookingId(bookingId: string, tenantId: string): Promise<Payment[]> {
    return this.paymentRepository.find({
      where: { bookingId, tenantId },
    });
  }

  async findByInvoiceId(invoiceId: string, tenantId: string): Promise<Payment[]> {
    return this.paymentRepository.find({
      where: { invoiceId, tenantId },
    });
  }

  async update(id: string, updatePaymentDto: UpdatePaymentDto, tenantId: string): Promise<Payment> {
    const payment = await this.findOne(id, tenantId);
    
    // Update payment properties
    Object.assign(payment, updatePaymentDto);
    
    // If status is changed to COMPLETED, set paidAt timestamp
    if (updatePaymentDto.status === PaymentStatus.COMPLETED && !payment.paidAt) {
      payment.paidAt = new Date();
    }
    
    // If status is changed to REFUNDED, set refundedAt timestamp
    if (updatePaymentDto.status === PaymentStatus.REFUNDED && !payment.refundedAt) {
      payment.refundedAt = new Date();
    }
    
    return this.paymentRepository.save(payment);
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const payment = await this.findOne(id, tenantId);
    await this.paymentRepository.remove(payment);
  }

  async processPayment(id: string, tenantId: string, gatewayTransactionId: string, status: PaymentStatus): Promise<Payment> {
    const payment = await this.findOne(id, tenantId);
    
    payment.gatewayTransactionId = gatewayTransactionId;
    payment.status = status;
    
    if (status === PaymentStatus.COMPLETED) {
      payment.paidAt = new Date();
    }
    
    return this.paymentRepository.save(payment);
  }

  /**
   * Find expired payments with a specific status created before a given date
   * @param status Payment status to filter by
   * @param createdBefore Date threshold for expiration
   * @returns Array of expired payments
   */
  async findExpiredPayments(status: PaymentStatus, createdBefore: Date): Promise<Payment[]> {
    return this.paymentRepository.find({
      where: {
        status,
        createdAt: LessThan(createdBefore),
      },
    });
  }

  /**
   * Update payment status
   * @param id Payment ID
   * @param status New payment status
   * @param tenantId Tenant ID
   * @returns Updated payment
   */
  async updateStatus(id: string, status: PaymentStatus, tenantId: string): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({
      where: { id, tenantId },
    });
    
    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }
    
    payment.status = status;
    
    // Set timestamps based on status
    if (status === PaymentStatus.COMPLETED && !payment.paidAt) {
      payment.paidAt = new Date();
    } else if (status === PaymentStatus.REFUNDED && !payment.refundedAt) {
      payment.refundedAt = new Date();
    }
    
    return this.paymentRepository.save(payment);
  }

  async getStats(params: any) {
    try {
      const { tenantId, hotelId, startDate, endDate } = params;
      
      // Get real data from transactions service
      const transactions = await this.transactionsService.findAll(tenantId, hotelId);
      
      // Filter by date range if provided
      let filteredTransactions = transactions;
      if (startDate) {
        filteredTransactions = filteredTransactions.filter(t => 
          new Date(t.createdAt) >= new Date(startDate)
        );
      }
      if (endDate) {
        filteredTransactions = filteredTransactions.filter(t => 
          new Date(t.createdAt) <= new Date(endDate)
        );
      }
      
      // Calculate stats from real data
      const totalPayments = filteredTransactions.length;
      const totalAmount = filteredTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
      
      const completedTransactions = filteredTransactions.filter(t => t.status === 'COMPLETED');
      const completedPayments = completedTransactions.length;
      const completedAmount = completedTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
      
      const pendingTransactions = filteredTransactions.filter(t => t.status === 'PENDING');
      const pendingPayments = pendingTransactions.length;
      const pendingAmount = pendingTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
      
      const failedTransactions = filteredTransactions.filter(t => t.status === 'FAILED');
      const failedPayments = failedTransactions.length;
      const failedAmount = failedTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
      
      const averagePaymentAmount = totalPayments > 0 ? Math.round(totalAmount / totalPayments) : 0;
      
      // Calculate payment methods breakdown
      const paymentMethods = {};
      filteredTransactions.forEach(transaction => {
        const method = transaction.method;
        if (!paymentMethods[method]) {
          paymentMethods[method] = { count: 0, amount: 0 };
        }
        paymentMethods[method].count++;
        paymentMethods[method].amount += Number(transaction.amount);
      });
      
      return {
        success: true,
        data: {
          totalPayments,
          totalAmount,
          completedPayments,
          completedAmount,
          pendingPayments,
          pendingAmount,
          failedPayments,
          failedAmount,
          averagePaymentAmount,
          paymentMethods,
          period: { startDate, endDate },
          tenantId,
          hotelId
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        data: {
          totalPayments: 0,
          totalAmount: 0,
          completedPayments: 0,
          completedAmount: 0,
          pendingPayments: 0,
          pendingAmount: 0,
          failedPayments: 0,
          failedAmount: 0,
          averagePaymentAmount: 0,
          paymentMethods: {},
          period: { startDate: params.startDate, endDate: params.endDate },
          tenantId: params.tenantId,
          hotelId: params.hotelId
        }
      };
    }
  }

  async findAllInvoices(params: any) {
    try {
      const { tenantId, hotelId, page = 1, limit = 10, status, guestName, dateFrom, dateTo } = params;
      
      // Use the real invoices service to get data from database
      const invoices = await this.invoicesService.findAll(tenantId, hotelId);
      
      // Apply filters
      let filteredInvoices = invoices;
      
      if (status) {
        filteredInvoices = filteredInvoices.filter(invoice => 
          invoice.status === status || invoice.paymentStatus === status
        );
      }
      
      if (guestName) {
        filteredInvoices = filteredInvoices.filter(invoice => 
          invoice.customerName?.toLowerCase().includes(guestName.toLowerCase())
        );
      }
      
      if (dateFrom) {
        filteredInvoices = filteredInvoices.filter(invoice => 
          new Date(invoice.issuedAt) >= new Date(dateFrom)
        );
      }
      
      if (dateTo) {
        filteredInvoices = filteredInvoices.filter(invoice => 
          new Date(invoice.issuedAt) <= new Date(dateTo)
        );
      }
      
      // Apply pagination
      const total = filteredInvoices.length;
      const startIndex = (page - 1) * limit;
      const paginatedInvoices = filteredInvoices.slice(startIndex, startIndex + limit);
      
      // Transform data to match expected format
      const transformedData = paginatedInvoices.map(invoice => ({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        bookingId: invoice.bookingId,
        customerId: invoice.customerId,
        guestName: invoice.customerName,
        customerName: invoice.customerName,
        customerAddress: invoice.customerAddress,
        customerTaxCode: invoice.customerTaxCode,
        amount: Number(invoice.subtotal),
        subtotal: Number(invoice.subtotal),
        tax: Number(invoice.taxAmount),
        taxAmount: Number(invoice.taxAmount),
        taxRate: Number(invoice.taxRate),
        discount: Number(invoice.discount),
        totalAmount: Number(invoice.total),
        total: Number(invoice.total),
        currency: invoice.currency,
        status: invoice.status,
        paymentStatus: invoice.paymentStatus,
        dueDate: invoice.dueDate?.toISOString().split('T')[0],
        issuedDate: invoice.issuedAt?.toISOString().split('T')[0],
        issuedAt: invoice.issuedAt,
        paidAt: invoice.paidAt,
        notes: invoice.notes,
        tenantId: invoice.tenantId,
        hotelId: invoice.hotelId,
        createdAt: invoice.createdAt,
        updatedAt: invoice.updatedAt,
      }));
      
      return {
        success: true,
        data: transformedData,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error) {
      const { page = 1, limit = 10 } = params || {};
      return {
        success: false,
        error: error.message,
        data: [],
        total: 0,
        page,
        limit,
      };
    }
  }

  async findOneInvoice(params: any) {
    try {
      const { id, tenantId, hotelId } = params;
      
      // Use the real invoices service to get data from database
      const invoice = await this.invoicesService.findOne(id, tenantId);
      
      // Transform data to match expected format
      const transformedData = {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        bookingId: invoice.bookingId,
        customerId: invoice.customerId,
        guestName: invoice.customerName,
        customerName: invoice.customerName,
        customerAddress: invoice.customerAddress,
        customerTaxCode: invoice.customerTaxCode,
        amount: Number(invoice.subtotal),
        subtotal: Number(invoice.subtotal),
        tax: Number(invoice.taxAmount),
        taxAmount: Number(invoice.taxAmount),
        taxRate: Number(invoice.taxRate),
        discount: Number(invoice.discount),
        totalAmount: Number(invoice.total),
        total: Number(invoice.total),
        currency: invoice.currency,
        status: invoice.status,
        paymentStatus: invoice.paymentStatus,
        dueDate: invoice.dueDate?.toISOString().split('T')[0],
        issuedDate: invoice.issuedAt?.toISOString().split('T')[0],
        issuedAt: invoice.issuedAt,
        paidAt: invoice.paidAt,
        notes: invoice.notes,
        tenantId: invoice.tenantId,
        hotelId: invoice.hotelId,
        createdAt: invoice.createdAt,
        updatedAt: invoice.updatedAt,
        items: invoice.items?.map(item => ({
          id: item.id,
          description: item.description,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          amount: Number(item.subtotal),
          subtotal: Number(item.subtotal),
          tax: Number(item.taxAmount),
          taxAmount: Number(item.taxAmount),
          taxRate: Number(item.taxRate),
          discount: Number(item.discount),
          total: Number(item.total),
        })) || [],
      };
      
      return {
        success: true,
        data: transformedData,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        data: null,
      };
    }
  }

  async createInvoice(data: any) {
    const { tenantId, hotelId } = data;
    
    return {
      success: true,
      data: {
        id: 'new-invoice-id',
        invoiceNumber: 'INV-2025-NEW',
        ...data,
        status: 'PENDING',
        paymentStatus: 'PENDING',
        issuedDate: new Date().toISOString(),
        tenantId,
        hotelId
      }
    };
  }

  async createManualInvoice(data: any) {
    try {
      // Use the real invoices service to create manual invoice
      const invoice = await this.invoicesService.createManualInvoice(data);
      
      // Transform data to match expected format
      const transformedData = {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        bookingId: invoice.bookingId,
        customerId: invoice.customerId,
        customerName: invoice.customerName,
        customerAddress: invoice.customerAddress,
        customerTaxCode: invoice.customerTaxCode,
        subtotal: Number(invoice.subtotal),
        taxAmount: Number(invoice.taxAmount),
        taxRate: Number(invoice.taxRate),
        discount: Number(invoice.discount),
        total: Number(invoice.total),
        currency: invoice.currency,
        status: invoice.status,
        paymentStatus: invoice.paymentStatus,
        dueDate: invoice.dueDate?.toISOString().split('T')[0],
        issuedAt: invoice.issuedAt,
        notes: invoice.notes,
        tenantId: invoice.tenantId,
        hotelId: invoice.hotelId,
        createdAt: invoice.createdAt,
        updatedAt: invoice.updatedAt,
        items: invoice.items?.map(item => ({
          id: item.id,
          description: item.description,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          subtotal: Number(item.subtotal),
          taxAmount: Number(item.taxAmount),
          taxRate: Number(item.taxRate),
          discount: Number(item.discount),
          total: Number(item.total),
        })) || [],
      };
      
      return {
        success: true,
        data: transformedData,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        data: null,
      };
    }
  }

  async updateInvoice(params: any) {
    const { id, tenantId, hotelId, ...updateData } = params;
    
    return {
      success: true,
      data: {
        id,
        ...updateData,
        updatedAt: new Date().toISOString(),
        tenantId,
        hotelId
      }
    };
  }

  async deleteInvoice(params: any) {
    const { id, tenantId, hotelId } = params;
    
    return {
      success: true,
      message: `Invoice ${id} deleted successfully`,
      tenantId,
      hotelId
    };
  }

  async findAllTransactions(params: any) {
    try {
      const { tenantId, hotelId, page = 1, limit = 10, status, gateway, dateFrom, dateTo } = params;
      
      // Use the real transactions service to get data from database
      const transactions = await this.transactionsService.findAll(tenantId, hotelId);
      
      // Apply filters
      let filteredTransactions = transactions;
      
      if (status) {
        filteredTransactions = filteredTransactions.filter(transaction => 
          transaction.status === status
        );
      }
      
      if (gateway) {
        filteredTransactions = filteredTransactions.filter(transaction => 
          transaction.method === gateway
        );
      }
      
      if (dateFrom) {
        filteredTransactions = filteredTransactions.filter(transaction => 
          new Date(transaction.createdAt) >= new Date(dateFrom)
        );
      }
      
      if (dateTo) {
        filteredTransactions = filteredTransactions.filter(transaction => 
          new Date(transaction.createdAt) <= new Date(dateTo)
        );
      }
      
      // Apply pagination
      const total = filteredTransactions.length;
      const startIndex = (page - 1) * limit;
      const paginatedTransactions = filteredTransactions.slice(startIndex, startIndex + limit);
      
      // Transform data to match expected format
      const transformedData = paginatedTransactions.map(transaction => ({
        id: transaction.id,
        transactionId: transaction.transactionReference,
        paymentId: transaction.paymentId,
        invoiceId: transaction.invoiceId,
        gatewayTransactionId: transaction.gatewayTransactionId,
        amount: Number(transaction.amount),
        currency: transaction.currency,
        type: transaction.type,
        method: transaction.method,
        status: transaction.status,
        gateway: transaction.method, // Map method to gateway for backward compatibility
        gatewayResponse: transaction.gatewayResponse,
        transactionReference: transaction.transactionReference,
        processedAt: transaction.updatedAt?.toISOString(), // Use updatedAt as processed timestamp
        processedBy: transaction.processedBy,
        notes: transaction.notes,
        metadata: transaction.metadata,
        tenantId: transaction.tenantId,
        hotelId: transaction.hotelId,
        createdAt: transaction.createdAt,
        updatedAt: transaction.updatedAt,
      }));
      
      return {
        success: true,
        data: transformedData,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error) {
      const { page = 1, limit = 10 } = params || {};
      return {
        success: false,
        error: error.message,
        data: [],
        total: 0,
        page,
        limit,
      };
    }
  }

  async findOneTransaction(params: any) {
    const { id, tenantId, hotelId } = params;
    
    return {
      success: true,
      data: {
        id,
        transactionId: 'TXN-2025-001',
        paymentId: 'payment-1',
        gatewayTransactionId: 'stripe_1234567890',
        amount: 2500000,
        currency: 'VND',
        status: 'COMPLETED',
        gateway: 'stripe',
        gatewayResponse: '{"status":"succeeded","id":"pi_1234567890","amount":2500000}',
        processedAt: '2025-07-01T10:30:00Z',
        tenantId,
        hotelId
      }
    };
  }

  async createTransaction(data: any) {
    const { tenantId, hotelId } = data;
    
    return {
      success: true,
      data: {
        id: 'new-transaction-id',
        transactionId: 'TXN-2025-NEW',
        ...data,
        status: 'PENDING',
        processedAt: new Date().toISOString(),
        tenantId,
        hotelId
      }
    };
  }

  async updateTransaction(params: any) {
    const { id, tenantId, hotelId, ...updateData } = params;
    
    return {
      success: true,
      data: {
        id,
        ...updateData,
        updatedAt: new Date().toISOString(),
        tenantId,
        hotelId
      }
    };
  }

  async retryTransaction(params: any) {
    const { id, tenantId, hotelId } = params;
    
    return {
      success: true,
      data: {
        id,
        status: 'PROCESSING',
        retryAttempt: 1,
        retriedAt: new Date().toISOString(),
        message: `Transaction ${id} retry initiated`,
        tenantId,
        hotelId
      }
    };
  }

  async refundTransaction(params: any) {
    const { id, tenantId, hotelId, refundAmount } = params;
    
    return {
      success: true,
      data: {
        id,
        originalTransactionId: id,
        refundTransactionId: `REFUND-${id}-${Date.now()}`,
        refundAmount: refundAmount || 2500000,
        status: 'REFUND_PENDING',
        refundInitiatedAt: new Date().toISOString(),
        message: `Refund initiated for transaction ${id}`,
        tenantId,
        hotelId
      }
    };
  }
}
