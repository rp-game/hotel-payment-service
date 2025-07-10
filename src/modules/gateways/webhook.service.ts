import { Injectable, Logger } from '@nestjs/common';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { TransactionsService } from '../transactions/transactions.service';
import { VNPayGatewayService } from './vnpay-gateway.service';
import { OnePayGatewayService } from './onepay-gateway.service';
import { SettingsService } from '../settings/settings.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly transactionsService: TransactionsService,
    private readonly vnpayGatewayService: VNPayGatewayService,
    private readonly onePayGatewayService: OnePayGatewayService,
    private readonly settingsService: SettingsService,
  ) {}

  /**
   * Process webhook data from Stripe
   * @param webhookData The webhook data from Stripe
   * @returns Processing result
   */
  async processStripeWebhook(webhookData: any): Promise<any> {
    this.logger.log(`Processing Stripe webhook: ${webhookData.type}`);
    
    try {
      // Handle different event types
      switch (webhookData.type) {
        case 'payment_intent.succeeded':
          return this.handleStripePaymentSuccess(webhookData.data.object);
        case 'payment_intent.payment_failed':
          return this.handleStripePaymentFailure(webhookData.data.object);
        case 'charge.refunded':
          return this.handleStripeRefund(webhookData.data.object);
        default:
          this.logger.log(`Unhandled Stripe event type: ${webhookData.type}`);
          return { success: true, message: 'Webhook received but not processed' };
      }
    } catch (error) {
      this.logger.error(`Error processing Stripe webhook: ${error.message}`, error.stack);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process webhook data from OnePay
   * @param webhookData The webhook data from OnePay
   * @param tenantId The tenant ID
   * @param hotelId The hotel ID
   * @returns Processing result
   */
  async processOnePayWebhook(webhookData: any, tenantId?: string, hotelId?: string): Promise<any> {
    this.logger.log(`Processing OnePay webhook: ${webhookData.vpc_TxnResponseCode}`);
    
    try {
      // If tenantId and hotelId are provided, verify webhook signature
      if (tenantId && hotelId) {
        const settings = await this.settingsService.findByGateway(PaymentGateway.ONEPAY, tenantId, hotelId);
        if (settings) {
          const verificationResult = await this.onePayGatewayService.handleWebhook(settings, webhookData);
          if (!verificationResult.success) {
            this.logger.error(`OnePay webhook verification failed: ${verificationResult.message}`);
            return { success: false, error: verificationResult.message };
          }
        }
      }

      // OnePay typically uses response codes to indicate status
      if (webhookData.vpc_TxnResponseCode === '0') {
        return this.handleOnePayPaymentSuccess(webhookData);
      } else {
        return this.handleOnePayPaymentFailure(webhookData);
      }
    } catch (error) {
      this.logger.error(`Error processing OnePay webhook: ${error.message}`, error.stack);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process webhook data from VNPay
   * @param webhookData The webhook data from VNPay
   * @param tenantId The tenant ID
   * @param hotelId The hotel ID
   * @returns Processing result
   */
  async processVNPayWebhook(webhookData: any, tenantId?: string, hotelId?: string): Promise<any> {
    this.logger.log(`Processing VNPay webhook: ${webhookData.vnp_ResponseCode}`);
    
    try {
      // If tenantId and hotelId are provided, verify webhook signature
      if (tenantId && hotelId) {
        const settings = await this.settingsService.findByGateway(PaymentGateway.VNPAY, tenantId, hotelId);
        if (settings) {
          const verificationResult = await this.vnpayGatewayService.handleWebhook(settings, webhookData);
          if (!verificationResult.success) {
            this.logger.error(`VNPay webhook verification failed: ${verificationResult.message}`);
            return { success: false, error: verificationResult.message };
          }
        }
      }

      // VNPay uses response codes to indicate status
      if (webhookData.vnp_ResponseCode === '00') {
        return this.handleVNPayPaymentSuccess(webhookData);
      } else {
        return this.handleVNPayPaymentFailure(webhookData);
      }
    } catch (error) {
      this.logger.error(`Error processing VNPay webhook: ${error.message}`, error.stack);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process webhook data based on gateway type
   * @param gateway The payment gateway type
   * @param webhookData The webhook data
   * @returns Processing result
   */
  async processWebhook(gateway: PaymentGateway, webhookData: any): Promise<any> {
    switch (gateway) {
      case PaymentGateway.STRIPE:
        return this.processStripeWebhook(webhookData);
      case PaymentGateway.ONEPAY:
        return this.processOnePayWebhook(webhookData);
      case PaymentGateway.VNPAY:
        return this.processVNPayWebhook(webhookData);
      default:
        this.logger.error(`Unsupported gateway: ${gateway}`);
        return { success: false, error: 'Unsupported gateway' };
    }
  }

  // Private methods for handling specific webhook events

  private async handleStripePaymentSuccess(paymentIntent: any): Promise<any> {
    const transactionId = paymentIntent.metadata?.transactionId;
    if (!transactionId) {
      this.logger.error('No transaction ID found in Stripe payment intent metadata');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      // Update transaction status in our database
      await this.transactionsService.updateStatus(
        transactionId,
        PaymentStatus.COMPLETED,
        { stripePaymentIntentId: paymentIntent.id }
      );

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleStripePaymentFailure(paymentIntent: any): Promise<any> {
    const transactionId = paymentIntent.metadata?.transactionId;
    if (!transactionId) {
      this.logger.error('No transaction ID found in Stripe payment intent metadata');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      // Update transaction status in our database
      await this.transactionsService.updateStatus(
        transactionId,
        PaymentStatus.FAILED,
        { 
          stripePaymentIntentId: paymentIntent.id,
          errorMessage: paymentIntent.last_payment_error?.message || 'Payment failed'
        }
      );

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleStripeRefund(charge: any): Promise<any> {
    const transactionId = charge.metadata?.transactionId;
    if (!transactionId) {
      this.logger.error('No transaction ID found in Stripe charge metadata');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      // Update transaction status in our database
      await this.transactionsService.updateStatus(
        transactionId,
        PaymentStatus.REFUNDED,
        { stripeChargeId: charge.id }
      );

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleOnePayPaymentSuccess(webhookData: any): Promise<any> {
    const transactionId = webhookData.vpc_OrderInfo;
    if (!transactionId) {
      this.logger.error('No transaction ID found in OnePay webhook data');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      // Update transaction status in our database
      await this.transactionsService.updateStatus(
        transactionId,
        PaymentStatus.COMPLETED,
        { 
          onePayTransactionId: webhookData.vpc_TransactionNo,
          onePayMerchantTxnRef: webhookData.vpc_MerchTxnRef
        }
      );

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleOnePayPaymentFailure(webhookData: any): Promise<any> {
    const transactionId = webhookData.vpc_OrderInfo;
    if (!transactionId) {
      this.logger.error('No transaction ID found in OnePay webhook data');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      // Update transaction status in our database
      await this.transactionsService.updateStatus(
        transactionId,
        PaymentStatus.FAILED,
        { 
          onePayTransactionId: webhookData.vpc_TransactionNo,
          onePayMerchantTxnRef: webhookData.vpc_MerchTxnRef,
          errorMessage: `Payment failed with code: ${webhookData.vpc_TxnResponseCode}`
        }
      );

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleVNPayPaymentSuccess(webhookData: any): Promise<any> {
    const transactionId = webhookData.vnp_TxnRef;
    if (!transactionId) {
      this.logger.error('No transaction ID found in VNPay webhook data');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      // Update transaction status in our database
      await this.transactionsService.updateStatus(
        transactionId,
        PaymentStatus.COMPLETED,
        { 
          vnpayTransactionId: webhookData.vnp_TransactionNo,
          vnpayBankCode: webhookData.vnp_BankCode,
          vnpayCardType: webhookData.vnp_CardType
        }
      );

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleVNPayPaymentFailure(webhookData: any): Promise<any> {
    const transactionId = webhookData.vnp_TxnRef;
    if (!transactionId) {
      this.logger.error('No transaction ID found in VNPay webhook data');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      // Update transaction status in our database
      await this.transactionsService.updateStatus(
        transactionId,
        PaymentStatus.FAILED,
        { 
          vnpayTransactionId: webhookData.vnp_TransactionNo,
          vnpayBankCode: webhookData.vnp_BankCode,
          errorMessage: `Payment failed with code: ${webhookData.vnp_ResponseCode}`
        }
      );

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}
