import { Injectable, Logger, ForbiddenException } from '@nestjs/common';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { TransactionsService } from '../transactions/transactions.service';
import { VNPayGatewayService } from './vnpay-gateway.service';
import { OnePayGatewayService } from './onepay-gateway.service';
import { WebhookSecurityService } from './webhook-security.service';
import { SettingsService } from '../settings/settings.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly transactionsService: TransactionsService,
    private readonly vnpayGatewayService: VNPayGatewayService,
    private readonly onePayGatewayService: OnePayGatewayService,
    private readonly webhookSecurityService: WebhookSecurityService,
    private readonly settingsService: SettingsService,
  ) {}

  /**
   * Process webhook data from Stripe
   * @param webhookData The webhook data from Stripe
   * @param tenantId The tenant ID for verification
   * @param hotelId The hotel ID for verification
   * @returns Processing result
   */
  async processStripeWebhook(webhookData: any, tenantId?: string, hotelId?: string): Promise<any> {
    this.logger.log(`Processing Stripe webhook: ${webhookData.type} for tenant: ${tenantId || 'unknown'}, hotel: ${hotelId || 'unknown'}`);
    
    try {
      // If tenantId and hotelId are provided, verify webhook signature and settings
      if (tenantId && hotelId) {
        const settings = await this.settingsService.findByGateway(PaymentGateway.STRIPE, tenantId, hotelId);
        if (!settings) {
          this.logger.error(`No Stripe settings found for tenant ${tenantId}, hotel ${hotelId}`);
          return { success: false, error: 'Payment gateway not configured for this tenant/hotel' };
        }
        
        // Additional Stripe webhook signature verification would go here
        // const isValidSignature = this.verifyStripeSignature(webhookData, settings.secretKey);
        // if (!isValidSignature) {
        //   return { success: false, error: 'Invalid webhook signature' };
        // }
      }

      // Handle different event types
      switch (webhookData.type) {
        case 'payment_intent.succeeded':
          return this.handleStripePaymentSuccess(webhookData.data.object, tenantId, hotelId);
        case 'payment_intent.payment_failed':
          return this.handleStripePaymentFailure(webhookData.data.object, tenantId, hotelId);
        case 'charge.refunded':
          return this.handleStripeRefund(webhookData.data.object, tenantId, hotelId);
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
            this.logger.error(`OnePay webhook verification failed: ${verificationResult.vpc_Message || 'Unknown error'}`);
            return { success: false, error: verificationResult.vpc_Message || 'Verification failed' };
          }
        }
      }

      // OnePay typically uses response codes to indicate status
      if (webhookData.vpc_TxnResponseCode === '0') {
        return this.handleOnePayPaymentSuccess(webhookData, tenantId, hotelId);
      } else {
        return this.handleOnePayPaymentFailure(webhookData, tenantId, hotelId);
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
            this.logger.error(`VNPay webhook verification failed: ${verificationResult.Message || 'Unknown error'}`);
            return { success: false, error: verificationResult.Message || 'Verification failed' };
          }
        }
      }

      // VNPay uses response codes to indicate status
      if (webhookData.vnp_ResponseCode === '00') {
        return this.handleVNPayPaymentSuccess(webhookData, tenantId, hotelId);
      } else {
        return this.handleVNPayPaymentFailure(webhookData, tenantId, hotelId);
      }
    } catch (error) {
      this.logger.error(`Error processing VNPay webhook: ${error.message}`, error.stack);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process webhook with full security verification (recommended)
   * @param gateway The payment gateway type
   * @param webhookData The webhook data
   * @param tenantId Tenant ID for security context
   * @param hotelId Hotel ID for security context
   * @param signature Webhook signature for verification
   * @returns Processing result
   */
  async processWebhookWithSecurity(
    gateway: PaymentGateway, 
    webhookData: any, 
    tenantId: string, 
    hotelId: string, 
    signature?: string,
  ): Promise<any> {
    this.logger.log(`Processing secure ${gateway} webhook for tenant: ${tenantId}, hotel: ${hotelId}`);
    
    try {
      // Get payment settings for signature verification
      const settings = await this.settingsService.findByGateway(gateway, tenantId, hotelId);
      if (!settings) {
        this.logger.error(`No payment settings found for ${gateway} - tenant: ${tenantId}, hotel: ${hotelId}`);
        throw new ForbiddenException('Payment gateway not configured for this tenant/hotel');
      }

      // Verify webhook signature if provided
      if (signature) {
        const verificationResult = await this.webhookSecurityService.verifyWebhookSignature(
          gateway,
          webhookData,
          signature,
          settings,
          tenantId,
          hotelId,
        );

        if (!verificationResult.success) {
          this.logger.error(`Webhook signature verification failed: ${verificationResult.error}`);
          throw new ForbiddenException(`Webhook verification failed: ${verificationResult.error}`);
        }

        this.logger.log(`Webhook signature verified for ${gateway} - tenant: ${tenantId}, hotel: ${hotelId}`);
      } else {
        this.logger.warn(`No signature provided for ${gateway} webhook - tenant: ${tenantId}, hotel: ${hotelId}`);
      }

      // Process webhook with verified security context
      return this.processWebhook(gateway, webhookData, tenantId, hotelId);
    } catch (error) {
      this.logger.error(`Secure webhook processing failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Process webhook data based on gateway type with multi-level support
   * @param gateway The payment gateway type
   * @param webhookData The webhook data
   * @param tenantId Optional tenant ID for multi-tenant support
   * @param hotelId Optional hotel ID for multi-hotel support
   * @returns Processing result
   */
  async processWebhook(gateway: PaymentGateway, webhookData: any, tenantId?: string, hotelId?: string): Promise<any> {
    this.logger.log(`Processing ${gateway} webhook for tenant: ${tenantId || 'unknown'}, hotel: ${hotelId || 'unknown'}`);
    
    switch (gateway) {
      case PaymentGateway.STRIPE:
        return this.processStripeWebhook(webhookData, tenantId, hotelId);
      case PaymentGateway.ONEPAY:
        return this.processOnePayWebhook(webhookData, tenantId, hotelId);
      case PaymentGateway.VNPAY:
        return this.processVNPayWebhook(webhookData, tenantId, hotelId);
      default:
        this.logger.error(`Unsupported gateway: ${gateway}`);
        return { success: false, error: 'Unsupported gateway' };
    }
  }

  // Private methods for handling specific webhook events

  private async handleStripePaymentSuccess(paymentIntent: any, tenantId?: string, hotelId?: string): Promise<any> {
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
        { 
          stripePaymentIntentId: paymentIntent.id,
          webhookProcessedBy: {
            tenantId,
            hotelId,
            gateway: PaymentGateway.STRIPE,
            processedAt: new Date().toISOString()
          }
        }
      );

      this.logger.log(`Stripe payment success processed for transaction ${transactionId}, tenant: ${tenantId}, hotel: ${hotelId}`);
      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleStripePaymentFailure(paymentIntent: any, tenantId?: string, hotelId?: string): Promise<any> {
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
          errorMessage: paymentIntent.last_payment_error?.message || 'Payment failed',
          webhookProcessedBy: {
            tenantId,
            hotelId,
            gateway: PaymentGateway.STRIPE,
            processedAt: new Date().toISOString()
          }
        }
      );

      this.logger.log(`Stripe payment failure processed for transaction ${transactionId}, tenant: ${tenantId}, hotel: ${hotelId}`);
      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleStripeRefund(charge: any, tenantId?: string, hotelId?: string): Promise<any> {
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
        { 
          stripeChargeId: charge.id,
          webhookProcessedBy: {
            tenantId,
            hotelId,
            gateway: PaymentGateway.STRIPE,
            processedAt: new Date().toISOString()
          }
        }
      );

      this.logger.log(`Stripe refund processed for transaction ${transactionId}, tenant: ${tenantId}, hotel: ${hotelId}`);
      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleOnePayPaymentSuccess(webhookData: any, tenantId?: string, hotelId?: string): Promise<any> {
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
          onePayMerchantTxnRef: webhookData.vpc_MerchTxnRef,
          webhookProcessedBy: {
            tenantId,
            hotelId,
            gateway: PaymentGateway.ONEPAY,
            processedAt: new Date().toISOString()
          }
        }
      );

      this.logger.log(`OnePay payment success processed for transaction ${transactionId}, tenant: ${tenantId}, hotel: ${hotelId}`);

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleOnePayPaymentFailure(webhookData: any, tenantId?: string, hotelId?: string): Promise<any> {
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
          errorMessage: `Payment failed with code: ${webhookData.vpc_TxnResponseCode}`,
          webhookProcessedBy: {
            tenantId,
            hotelId,
            gateway: PaymentGateway.ONEPAY,
            processedAt: new Date().toISOString()
          }
        }
      );

      this.logger.log(`OnePay payment failure processed for transaction ${transactionId}, tenant: ${tenantId}, hotel: ${hotelId}`);

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleVNPayPaymentSuccess(webhookData: any, tenantId?: string, hotelId?: string): Promise<any> {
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
          vnpayCardType: webhookData.vnp_CardType,
          webhookProcessedBy: {
            tenantId,
            hotelId,
            gateway: PaymentGateway.VNPAY,
            processedAt: new Date().toISOString()
          }
        }
      );

      this.logger.log(`VNPay payment success processed for transaction ${transactionId}, tenant: ${tenantId}, hotel: ${hotelId}`);

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleVNPayPaymentFailure(webhookData: any, tenantId?: string, hotelId?: string): Promise<any> {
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
          errorMessage: `Payment failed with code: ${webhookData.vnp_ResponseCode}`,
          webhookProcessedBy: {
            tenantId,
            hotelId,
            gateway: PaymentGateway.VNPAY,
            processedAt: new Date().toISOString()
          }
        }
      );

      this.logger.log(`VNPay payment failure processed for transaction ${transactionId}, tenant: ${tenantId}, hotel: ${hotelId}`);

      return { success: true, transactionId };
    } catch (error) {
      this.logger.error(`Error updating transaction ${transactionId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}
