import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PaymentsService } from '../payments/payments.service';
import { TransactionsService } from '../transactions/transactions.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { ClientProxy } from '@nestjs/microservices';
import { Inject } from '@nestjs/common';

@Injectable()
export class PaymentExpirationService {
  private readonly logger = new Logger(PaymentExpirationService.name);
  private readonly PAYMENT_EXPIRATION_HOURS = 24; // Default 24 hours

  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly transactionsService: TransactionsService,
    @Inject('BOOKING_SERVICE') private bookingServiceClient: ClientProxy,
  ) {}

  /**
   * Check for expired payments every hour
   */
  @Cron(CronExpression.EVERY_HOUR)
  async handleExpiredPayments() {
    this.logger.log('Checking for expired payments...');
    
    try {
      // Get all pending payments older than expiration time
      const expirationDate = new Date();
      expirationDate.setHours(expirationDate.getHours() - this.PAYMENT_EXPIRATION_HOURS);
      
      const expiredPayments = await this.paymentsService.findExpiredPayments(
        PaymentStatus.PENDING,
        expirationDate
      );
      
      this.logger.log(`Found ${expiredPayments.length} expired payments`);
      
      // Process each expired payment
      for (const payment of expiredPayments) {
        await this.processExpiredPayment(payment);
      }
      
      this.logger.log('Expired payments processing completed');
    } catch (error) {
      this.logger.error(`Error processing expired payments: ${error.message}`, error.stack);
    }
  }
  
  /**
   * Process an individual expired payment
   * @param payment The expired payment to process
   */
  private async processExpiredPayment(payment: any) {
    this.logger.log(`Processing expired payment ID: ${payment.id}`);
    
    try {
      // Update payment status to EXPIRED
      await this.paymentsService.updateStatus(payment.id, PaymentStatus.EXPIRED, payment.tenantId);
      
      // Update related transactions
      if (payment.gatewayTransactionId) {
        await this.transactionsService.updateStatus(
          payment.gatewayTransactionId,
          PaymentStatus.EXPIRED,
          { expirationReason: 'Payment time limit exceeded' }
        );
      }
      
      // Notify booking service to cancel booking if needed
      if (payment.bookingId) {
        this.bookingServiceClient.emit('payment.expired', {
          bookingId: payment.bookingId,
          paymentId: payment.id,
          tenantId: payment.tenantId,
          hotelId: payment.hotelId,
        });
        
        this.logger.log(`Notified booking service about expired payment for booking ${payment.bookingId}`);
      }
    } catch (error) {
      this.logger.error(`Error processing expired payment ${payment.id}: ${error.message}`, error.stack);
    }
  }
}
