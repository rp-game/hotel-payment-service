import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PaymentsService } from '../payments/payments.service';
import { TransactionsService } from '../transactions/transactions.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';

@Injectable()
export class PaymentRetryService {
  private readonly logger = new Logger(PaymentRetryService.name);

  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly transactionsService: TransactionsService,
    @Inject('NOTIFICATION_SERVICE') private notificationServiceClient: ClientProxy,
  ) {}

  /**
   * Retry a failed payment
   * @param paymentId Payment ID to retry
   * @param tenantId Tenant ID
   * @param retryData Additional data for retry
   * @returns Updated payment with retry information
   */
  async retryPayment(paymentId: string, tenantId: string, retryData: any): Promise<any> {
    // Get the payment
    const payment = await this.paymentsService.findOne(paymentId, tenantId);
    
    // Check if payment can be retried
    if (payment.status !== PaymentStatus.FAILED) {
      throw new BadRequestException('Only failed payments can be retried');
    }
    
    // Check retry limits
    if (payment.retryCount >= payment.maxRetries) {
      throw new BadRequestException(`Maximum retry attempts (${payment.maxRetries}) reached for this payment`);
    }
    
    // Increment retry count and update last retry timestamp
    payment.retryCount += 1;
    payment.lastRetryAt = new Date();
    payment.status = PaymentStatus.PENDING;
    
    // Save updated payment
    await this.paymentsService.update(paymentId, {
      retryCount: payment.retryCount,
      lastRetryAt: payment.lastRetryAt,
      status: PaymentStatus.PENDING,
    }, tenantId);
    
    // Create a new transaction for this retry attempt
    const newTransaction = await this.transactionsService.create({
      paymentId: payment.id,
      invoiceId: payment.invoiceId,
      amount: payment.amount,
      currency: payment.currency,
      method: payment.paymentMethod,
      notes: `Retry attempt #${payment.retryCount}`,
      metadata: {
        originalTransactionId: payment.gatewayTransactionId,
        retryCount: payment.retryCount,
      },
    });
    
    // Send notification about payment retry
    this.notificationServiceClient.emit('payment.retry', {
      paymentId: payment.id,
      bookingId: payment.bookingId,
      retryCount: payment.retryCount,
      maxRetries: payment.maxRetries,
    });
    
    this.logger.log(`Payment ${paymentId} retry attempt #${payment.retryCount} initiated`);
    
    return {
      payment,
      transaction: newTransaction,
      retryCount: payment.retryCount,
      maxRetries: payment.maxRetries,
    };
  }
  
  /**
   * Check if a payment can be retried
   * @param paymentId Payment ID to check
   * @param tenantId Tenant ID
   * @returns Retry eligibility information
   */
  async checkRetryEligibility(paymentId: string, tenantId: string): Promise<any> {
    try {
      const payment = await this.paymentsService.findOne(paymentId, tenantId);
      
      const canRetry = payment.status === PaymentStatus.FAILED && payment.retryCount < payment.maxRetries;
      
      return {
        canRetry,
        retryCount: payment.retryCount,
        maxRetries: payment.maxRetries,
        remainingRetries: payment.maxRetries - payment.retryCount,
        lastRetryAt: payment.lastRetryAt,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      
      this.logger.error(`Error checking retry eligibility for payment ${paymentId}: ${error.message}`, error.stack);
      throw new BadRequestException('Unable to check retry eligibility');
    }
  }
}
