import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Payment } from './entities/payment.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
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
    const { tenantId, hotelId, startDate, endDate } = params;
    
    // Mock payment stats data
    return {
      success: true,
      data: {
        totalPayments: 156,
        totalAmount: 280000000,
        completedPayments: 140,
        completedAmount: 252000000,
        pendingPayments: 10,
        pendingAmount: 18000000,
        failedPayments: 6,
        failedAmount: 10000000,
        averagePaymentAmount: 1794871,
        paymentMethods: {
          stripe: { count: 85, amount: 153000000 },
          vnpay: { count: 45, amount: 81000000 },
          cash: { count: 26, amount: 46000000 }
        },
        period: { startDate, endDate },
        tenantId,
        hotelId
      }
    };
  }

  async findAllInvoices(params: any) {
    const { tenantId, hotelId, page = 1, limit = 10 } = params;
    
    // Mock invoice data
    return {
      success: true,
      data: [
        {
          id: '1',
          invoiceNumber: 'INV-2025-001',
          bookingId: 'booking-1',
          guestName: 'Nguyen Van A',
          amount: 2500000,
          tax: 250000,
          totalAmount: 2750000,
          status: 'PAID',
          paymentStatus: 'COMPLETED',
          dueDate: '2025-07-15',
          issuedDate: '2025-07-01',
          tenantId,
          hotelId
        },
        {
          id: '2', 
          invoiceNumber: 'INV-2025-002',
          bookingId: 'booking-2',
          guestName: 'Tran Thi B',
          amount: 1800000,
          tax: 180000,
          totalAmount: 1980000,
          status: 'PENDING',
          paymentStatus: 'PENDING',
          dueDate: '2025-07-20',
          issuedDate: '2025-07-05',
          tenantId,
          hotelId
        }
      ],
      total: 45,
      page,
      limit
    };
  }

  async findOneInvoice(params: any) {
    const { id, tenantId, hotelId } = params;
    
    return {
      success: true,
      data: {
        id,
        invoiceNumber: 'INV-2025-001',
        bookingId: 'booking-1',
        guestName: 'Nguyen Van A',
        amount: 2500000,
        tax: 250000,
        totalAmount: 2750000,
        status: 'PAID',
        paymentStatus: 'COMPLETED',
        dueDate: '2025-07-15',
        issuedDate: '2025-07-01',
        items: [
          { description: 'Room charge', amount: 2000000, tax: 200000 },
          { description: 'Service charge', amount: 500000, tax: 50000 }
        ],
        tenantId,
        hotelId
      }
    };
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
    const { tenantId, hotelId, page = 1, limit = 10 } = params;
    
    // Mock transaction data
    return {
      success: true,
      data: [
        {
          id: '1',
          transactionId: 'TXN-2025-001',
          paymentId: 'payment-1',
          gatewayTransactionId: 'stripe_1234567890',
          amount: 2500000,
          currency: 'VND',
          status: 'COMPLETED',
          gateway: 'stripe',
          gatewayResponse: '{"status":"succeeded","id":"pi_1234567890"}',
          processedAt: '2025-07-01T10:30:00Z',
          tenantId,
          hotelId
        },
        {
          id: '2',
          transactionId: 'TXN-2025-002',
          paymentId: 'payment-2',
          gatewayTransactionId: 'vnpay_0987654321',
          amount: 1800000,
          currency: 'VND',
          status: 'PENDING',
          gateway: 'vnpay',
          gatewayResponse: '{"status":"pending","id":"vnp_0987654321"}',
          processedAt: '2025-07-05T14:15:00Z',
          tenantId,
          hotelId
        }
      ],
      total: 67,
      page,
      limit
    };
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
