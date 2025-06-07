import { Injectable, Logger, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, IsNull } from 'typeorm';
import { Refund, RefundStatus, RefundReason, RefundType } from './entities/refund.entity';
import { PaymentsService } from '../payments/payments.service';
import { TransactionType } from '../../common/enums/transaction-type.enum';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { ClientProxy } from '@nestjs/microservices';
import { TransactionsService } from '../transactions/transactions.service';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class RefundsService {
  private readonly logger = new Logger(RefundsService.name);

  constructor(
    @InjectRepository(Refund)
    private readonly refundRepository: Repository<Refund>,
    private readonly paymentsService: PaymentsService,
    private readonly transactionsService: TransactionsService,
    @Inject('NOTIFICATION_SERVICE') private notificationServiceClient: ClientProxy,
  ) {}

  /**
   * Create a new refund request
   * @param createRefundDto Refund data
   * @returns Created refund
   */
  async create(createRefundDto: Partial<Refund>): Promise<Refund> {
    if (!createRefundDto.paymentId) {
      throw new BadRequestException('Payment ID is required for refund');
    }
    
    this.logger.log(`Creating refund request for payment ${createRefundDto.paymentId}`);
    
    // Validate payment exists and can be refunded
    if (!createRefundDto.tenantId) {
      throw new BadRequestException('Tenant ID is required for refund');
    }
    
    const payment = await this.paymentsService.findOne(createRefundDto.paymentId, createRefundDto.tenantId);
    
    if (!payment) {
      throw new NotFoundException(`Payment ${createRefundDto.paymentId} not found`);
    }
    
    if (payment.status !== PaymentStatus.COMPLETED) {
      throw new BadRequestException(`Only completed payments can be refunded`);
    }
    
    // Check if amount is valid for partial refunds
    if (createRefundDto.type === RefundType.PARTIAL) {
      if (!createRefundDto.amount || createRefundDto.amount <= 0) {
        throw new BadRequestException('Refund amount must be greater than zero');
      }
      
      if (createRefundDto.amount > Number(payment.amount)) {
        throw new BadRequestException('Refund amount cannot exceed payment amount');
      }
    } else {
      // For full refunds, use the full payment amount
      createRefundDto.amount = Number(payment.amount);
    }
    
    // Create refund record
    const refund = this.refundRepository.create({
      ...createRefundDto,
      currency: payment.currency,
      bookingId: payment.bookingId,
      status: RefundStatus.PENDING,
    });
    
    // If automatic refund, process it immediately
    if (refund.isAutomatic) {
      refund.approvedBy = 'system';
      refund.approvedAt = new Date();
    }
    
    const savedRefund = await this.refundRepository.save(refund);
    
    // If automatic, process immediately
    if (refund.isAutomatic) {
      this.processRefund(savedRefund.id).catch(error => {
        this.logger.error(`Error processing automatic refund ${savedRefund.id}: ${error.message}`, error.stack);
      });
    }
    
    return savedRefund;
  }

  /**
   * Find all refunds with optional filtering
   * @param filters Optional filters
   * @returns List of refunds
   */
  async findAll(filters: Partial<Refund> = {}): Promise<Refund[]> {
    return this.refundRepository.find({
      where: filters as FindOptionsWhere<Refund>,
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Find refund by ID
   * @param id Refund ID
   * @returns Refund or null if not found
   */
  async findOne(id: string): Promise<Refund> {
    const refund = await this.refundRepository.findOne({ where: { id } });
    
    if (!refund) {
      throw new NotFoundException(`Refund ${id} not found`);
    }
    
    return refund;
  }

  /**
   * Find refunds by payment ID
   * @param paymentId Payment ID
   * @returns List of refunds for the payment
   */
  async findByPaymentId(paymentId: string): Promise<Refund[]> {
    return this.refundRepository.find({
      where: { paymentId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Approve a refund request
   * @param id Refund ID
   * @param approvedBy User who approved the refund
   * @returns Updated refund
   */
  async approveRefund(id: string, approvedBy: string): Promise<Refund> {
    const refund = await this.findOne(id);
    
    if (refund.status !== RefundStatus.PENDING) {
      throw new BadRequestException(`Refund ${id} is not in PENDING status`);
    }
    
    refund.approvedBy = approvedBy;
    refund.approvedAt = new Date();
    
    const updatedRefund = await this.refundRepository.save(refund);
    
    // Process the approved refund asynchronously
    this.processRefund(id).catch(error => {
      this.logger.error(`Error processing approved refund ${id}: ${error.message}`, error.stack);
    });
    
    return updatedRefund;
  }

  /**
   * Process approved refunds
   * This job runs every 5 minutes
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async processApprovedRefunds() {
    this.logger.log('Processing approved refunds');
    
    try {
      // Find all approved but unprocessed refunds
      const refunds = await this.refundRepository.find({
        where: {
          status: RefundStatus.PENDING,
          approvedAt: { $ne: null } as any, // TypeORM syntax for "not null"
          // Sử dụng IsNull từ typeorm thay vì gán null trực tiếp
          processedAt: IsNull(),
        },
      });
      
      this.logger.log(`Found ${refunds.length} approved refunds to process`);
      
      // Process each refund
      for (const refund of refunds) {
        try {
          await this.processRefund(refund.id);
        } catch (error) {
          this.logger.error(`Error processing refund ${refund.id}: ${error.message}`, error.stack);
        }
      }
    } catch (error) {
      this.logger.error(`Error in processApprovedRefunds job: ${error.message}`, error.stack);
    }
  }

  /**
   * Process a specific refund
   * @param id Refund ID
   */
  async processRefund(id: string): Promise<void> {
    this.logger.log(`Processing refund ${id}`);
    
    const refund = await this.findOne(id);
    
    // Check if refund is approved
    if (!refund.approvedAt || !refund.approvedBy) {
      throw new BadRequestException(`Refund ${id} is not approved`);
    }
    
    // Check if refund is already processed
    if (refund.processedAt) {
      this.logger.log(`Refund ${id} is already processed`);
      return;
    }
    
    try {
      // Update refund status to processing
      await this.refundRepository.update(id, {
        status: RefundStatus.PROCESSING,
        processedAt: new Date(),
      });
      
      // Get the payment
      const payment = await this.paymentsService.findOne(refund.paymentId, refund.tenantId);
      
      if (!payment) {
        throw new Error(`Payment ${refund.paymentId} not found`);
      }
      
      // Process refund through the appropriate gateway
      const gatewayRefundId = await this.processGatewayRefund(
        payment,
        refund,
      );
      
      // Create transaction record for the refund
      const transaction = await this.transactionsService.create({
        tenantId: refund.tenantId,
        hotelId: refund.hotelId,
        paymentId: payment.id,
        invoiceId: payment.invoiceId,
        amount: refund.amount,
        currency: refund.currency,
        type: TransactionType.REFUND,
        method: payment.paymentMethod,
        gatewayTransactionId: gatewayRefundId,
        status: 'completed',
        metadata: {
          refundId: refund.id,
          reason: refund.reason,
          notes: refund.notes,
        },
      });
      
      // Update refund with transaction and gateway info
      await this.refundRepository.update(id, {
        status: RefundStatus.COMPLETED,
        completedAt: new Date(),
        transactionId: transaction.id,
        gatewayRefundId,
      });
      
      // Update payment status if full refund
      if (refund.type === RefundType.FULL) {
        await this.paymentsService.updateStatus(
          payment.id,
          PaymentStatus.REFUNDED,
          refund.tenantId,
        );
      } else {
        await this.paymentsService.updateStatus(
          payment.id,
          PaymentStatus.PARTIALLY_REFUNDED,
          refund.tenantId,
        );
      }
      
      // Notify about successful refund
      this.notificationServiceClient.emit('payment.refunded', {
        paymentId: payment.id,
        bookingId: payment.bookingId,
        refundId: refund.id,
        amount: refund.amount,
        currency: refund.currency,
        type: refund.type,
        reason: refund.reason,
      });
      
      this.logger.log(`Refund ${id} processed successfully`);
    } catch (error) {
      // Update refund with error
      await this.refundRepository.update(id, {
        status: RefundStatus.FAILED,
        errorMessage: error.message,
      });
      
      this.logger.error(`Error processing refund ${id}: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Process refund through payment gateway
   * @param payment Payment to refund
   * @param refund Refund details
   * @returns Gateway refund ID
   */
  private async processGatewayRefund(payment: any, refund: Refund): Promise<string> {
    // This would be implemented differently for each gateway
    // using their respective APIs
    
    this.logger.log(`Processing gateway refund for payment ${payment.id} via ${payment.paymentGateway}`);
    
    // Simulate gateway processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Return mock gateway refund ID
    return `rf_${Date.now()}`;
  }

  /**
   * Create an automatic refund for a payment
   * @param paymentId Payment ID to refund
   * @param tenantId Tenant ID
   * @param reason Reason for refund
   * @param amount Amount to refund (optional, defaults to full amount)
   * @param notes Additional notes
   * @returns Created refund
   */
  async createAutomaticRefund(
    paymentId: string,
    tenantId: string,
    reason: RefundReason,
    amount?: number,
    notes?: string,
  ): Promise<Refund> {
    this.logger.log(`Creating automatic refund for payment ${paymentId}`);
    
    const refundType = amount ? RefundType.PARTIAL : RefundType.FULL;
    
    return this.create({
      paymentId,
      tenantId,
      reason,
      type: refundType,
      amount,
      notes,
      isAutomatic: true,
      initiatedBy: 'system',
    });
  }
}
