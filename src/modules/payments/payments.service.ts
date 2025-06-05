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
}
