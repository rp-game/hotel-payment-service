import { Injectable, Logger, NotFoundException, Inject, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { OfflinePayment, OfflinePaymentMethod, OfflinePaymentStatus } from './entities/offline-payment.entity';
import { PaymentsService } from '../payments/payments.service';
import { TransactionsService } from '../transactions/transactions.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { TransactionType } from '../../common/enums/transaction-type.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

@Injectable()
export class OfflinePaymentsService {
  private readonly logger = new Logger(OfflinePaymentsService.name);

  constructor(
    @InjectRepository(OfflinePayment)
    private readonly offlinePaymentRepository: Repository<OfflinePayment>,
    private readonly paymentsService: PaymentsService,
    private readonly transactionsService: TransactionsService,
    @Inject('NOTIFICATION_SERVICE') private readonly notificationClient: ClientProxy,
  ) {}

  /**
   * Create a new offline payment record
   * @param createOfflinePaymentDto Offline payment data
   * @returns Created offline payment
   */
  async create(createOfflinePaymentDto: Partial<OfflinePayment>): Promise<OfflinePayment> {
    this.logger.log(`Creating offline payment for payment ${createOfflinePaymentDto.paymentId}`);
    
    // Verify the payment exists and is in a valid state
    if (!createOfflinePaymentDto.paymentId || !createOfflinePaymentDto.tenantId) {
      throw new BadRequestException('Payment ID and Tenant ID are required for offline payment');
    }
    const payment = await this.paymentsService.findOne(createOfflinePaymentDto.paymentId, createOfflinePaymentDto.tenantId);
    
    if (!payment) {
      throw new NotFoundException(`Payment ${createOfflinePaymentDto.paymentId} not found`);
    }
    
    if (payment.status === PaymentStatus.COMPLETED) {
      throw new BadRequestException(`Payment ${payment.id} is already completed`);
    }
    
    // Create the offline payment record
    const offlinePayment = this.offlinePaymentRepository.create({
      ...createOfflinePaymentDto,
      status: OfflinePaymentStatus.PENDING,
      receivedAt: new Date(),
    });
    
    const savedOfflinePayment = await this.offlinePaymentRepository.save(offlinePayment);
    
    // Send notification about the pending offline payment
    this.notificationClient.emit('payment.offline.created', {
      paymentId: payment.id,
      bookingId: payment.bookingId,
      tenantId: payment.tenantId,
      amount: offlinePayment.amount,
      currency: offlinePayment.currency,
      method: offlinePayment.method,
      offlinePaymentId: savedOfflinePayment.id,
    });
    
    return savedOfflinePayment;
  }

  /**
   * Find all offline payments with optional filtering
   * @param filters Optional filters
   * @returns List of offline payments
   */
  async findAll(filters: Partial<OfflinePayment> = {}): Promise<OfflinePayment[]> {
    return this.offlinePaymentRepository.find({
      where: filters as FindOptionsWhere<OfflinePayment>,
      order: { createdAt: 'DESC' },
      relations: ['payment'],
    });
  }

  /**
   * Find offline payment by ID
   * @param id Offline payment ID
   * @returns Offline payment or null if not found
   */
  async findOne(id: string): Promise<OfflinePayment> {
    const offlinePayment = await this.offlinePaymentRepository.findOne({
      where: { id },
      relations: ['payment'],
    });
    
    if (!offlinePayment) {
      throw new NotFoundException(`Offline payment ${id} not found`);
    }
    
    return offlinePayment;
  }

  /**
   * Find offline payments by payment ID
   * @param paymentId Payment ID
   * @returns List of offline payments
   */
  async findByPaymentId(paymentId: string): Promise<OfflinePayment[]> {
    return this.offlinePaymentRepository.find({
      where: { paymentId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Update an offline payment
   * @param id Offline payment ID
   * @param updateOfflinePaymentDto Updated offline payment data
   * @returns Updated offline payment
   */
  async update(id: string, updateOfflinePaymentDto: Partial<OfflinePayment>): Promise<OfflinePayment> {
    await this.findOne(id);
    await this.offlinePaymentRepository.update(id, updateOfflinePaymentDto);
    return this.findOne(id);
  }

  /**
   * Confirm an offline payment
   * @param id Offline payment ID
   * @param confirmedBy User who confirmed the payment
   * @returns Confirmed offline payment
   */
  async confirmPayment(id: string, confirmedBy: string): Promise<OfflinePayment> {
    this.logger.log(`Confirming offline payment ${id} by ${confirmedBy}`);
    
    const offlinePayment = await this.findOne(id);
    
    if (offlinePayment.status === OfflinePaymentStatus.CONFIRMED) {
      throw new BadRequestException(`Offline payment ${id} is already confirmed`);
    }
    
    // Update offline payment status
    offlinePayment.status = OfflinePaymentStatus.CONFIRMED;
    offlinePayment.confirmedAt = new Date();
    offlinePayment.confirmedBy = confirmedBy;
    
    await this.offlinePaymentRepository.save(offlinePayment);
    
    // Get the associated payment
    if (!offlinePayment.tenantId) {
      throw new BadRequestException('Tenant ID is required');
    }
    const payment = await this.paymentsService.findOne(offlinePayment.paymentId, offlinePayment.tenantId);
    
    // Create a transaction record for this offline payment
    const transaction = await this.transactionsService.create({
      paymentId: payment.id,
      tenantId: payment.tenantId,
      hotelId: payment.hotelId,
      amount: offlinePayment.amount,
      currency: offlinePayment.currency,
      type: TransactionType.PAYMENT,
      method: PaymentMethod.CASH, // Sử dụng PaymentMethod.CASH thay vì offlinePayment.method
      status: 'COMPLETED', // Sử dụng chuỗi thay vì enum
      gatewayTransactionId: offlinePayment.referenceNumber || `OFFLINE-${offlinePayment.id}`,
      gatewayResponse: {
        method: offlinePayment.method,
        receivedBy: offlinePayment.receivedBy,
        confirmedBy: offlinePayment.confirmedBy,
        notes: offlinePayment.notes,
      },
      metadata: {
        offlinePaymentId: offlinePayment.id,
        offlineMethod: offlinePayment.method,
        receiptNumber: offlinePayment.receiptNumber,
      },
    });
    
    // Update payment status to COMPLETED
    // Chỉ cập nhật trạng thái vì completedAt không có trong UpdatePaymentDto
    await this.paymentsService.update(payment.id, {
      status: PaymentStatus.COMPLETED,
    }, payment.tenantId);
    
    // Send notification about the confirmed payment
    this.notificationClient.emit('payment.offline.confirmed', {
      paymentId: payment.id,
      bookingId: payment.bookingId,
      tenantId: payment.tenantId,
      amount: offlinePayment.amount,
      currency: offlinePayment.currency,
      method: offlinePayment.method,
      offlinePaymentId: offlinePayment.id,
      transactionId: transaction.id,
    });
    
    return offlinePayment;
  }

  /**
   * Reject an offline payment
   * @param id Offline payment ID
   * @param rejectedBy User who rejected the payment
   * @param reason Reason for rejection
   * @returns Rejected offline payment
   */
  async rejectPayment(id: string, rejectedBy: string, reason: string): Promise<OfflinePayment> {
    this.logger.log(`Rejecting offline payment ${id} by ${rejectedBy}`);
    
    const offlinePayment = await this.findOne(id);
    
    if (offlinePayment.status === OfflinePaymentStatus.CONFIRMED) {
      throw new BadRequestException(`Cannot reject offline payment ${id} as it is already confirmed`);
    }
    
    if (offlinePayment.status === OfflinePaymentStatus.REJECTED) {
      throw new BadRequestException(`Offline payment ${id} is already rejected`);
    }
    
    // Update offline payment status
    offlinePayment.status = OfflinePaymentStatus.REJECTED;
    offlinePayment.notes = offlinePayment.notes 
      ? `${offlinePayment.notes}\nRejection reason: ${reason}` 
      : `Rejection reason: ${reason}`;
    
    await this.offlinePaymentRepository.save(offlinePayment);
    
    // Get the associated payment
    if (!offlinePayment.tenantId) {
      throw new BadRequestException('Tenant ID is required');
    }
    const payment = await this.paymentsService.findOne(offlinePayment.paymentId, offlinePayment.tenantId);
    
    // Send notification about the rejected payment
    this.notificationClient.emit('payment.offline.rejected', {
      paymentId: payment.id,
      bookingId: payment.bookingId,
      tenantId: payment.tenantId,
      amount: offlinePayment.amount,
      currency: offlinePayment.currency,
      method: offlinePayment.method,
      offlinePaymentId: offlinePayment.id,
      reason,
    });
    
    return offlinePayment;
  }

  /**
   * Generate receipt number for offline payment
   * @param tenantId Tenant ID
   * @param method Offline payment method
   * @returns Generated receipt number
   */
  async generateReceiptNumber(tenantId: string, method: OfflinePaymentMethod): Promise<string> {
    const today = new Date();
    const year = today.getFullYear().toString();
    const month = (today.getMonth() + 1).toString().padStart(2, '0');
    const day = today.getDate().toString().padStart(2, '0');
    
    // Get count of offline payments for this tenant today
    const count = await this.offlinePaymentRepository.count({
      where: {
        tenantId,
        createdAt: today,
      },
    });
    
    // Generate sequential number
    const seq = (count + 1).toString().padStart(4, '0');
    
    // Create receipt number format: METHOD-TENANT-YYYYMMDD-SEQ
    const methodCode = method.substring(0, 3);
    const tenantCode = tenantId.substring(0, 4);
    
    return `${methodCode}-${tenantCode}-${year}${month}${day}-${seq}`;
  }

  /**
   * Upload proof of payment
   * @param id Offline payment ID
   * @param fileUrl URL to uploaded file
   * @returns Updated offline payment
   */
  async uploadProofOfPayment(id: string, fileUrl: string): Promise<OfflinePayment> {
    this.logger.log(`Uploading proof of payment for offline payment ${id}`);
    
    const offlinePayment = await this.findOne(id);
    offlinePayment.proofOfPaymentUrl = fileUrl;
    
    return this.offlinePaymentRepository.save(offlinePayment);
  }
}
