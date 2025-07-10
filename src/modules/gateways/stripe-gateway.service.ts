import { Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { PaymentRequest, PaymentResponse, RefundRequest, RefundResponse } from './gateway.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

@Injectable()
export class StripeGatewayService {
  private readonly logger = new Logger(StripeGatewayService.name);
  private stripeClients: Map<string, Stripe> = new Map();

  private getStripeClient(settings: any): Stripe {
    const clientKey = `${settings.tenantId}_${settings.hotelId}`;
    
    if (!this.stripeClients.has(clientKey)) {
      const stripe = new Stripe(settings.apiKey, {
        apiVersion: '2023-10-16',
        typescript: true,
      });
      this.stripeClients.set(clientKey, stripe);
    }
    
    return this.stripeClients.get(clientKey)!;
  }

  async processPayment(settings: any, paymentRequest: PaymentRequest): Promise<PaymentResponse> {
    this.logger.log('Processing Stripe payment', { 
      amount: paymentRequest.amount,
      currency: paymentRequest.currency,
      paymentMethod: paymentRequest.paymentMethod 
    });
    
    try {
      const stripe = this.getStripeClient(settings);
      
      // Convert amount to cents (Stripe expects cents)
      const amountInCents = Math.round(paymentRequest.amount * 100);
      
      // Create payment intent
      const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
        amount: amountInCents,
        currency: paymentRequest.currency.toLowerCase(),
        description: paymentRequest.description,
        metadata: {
          ...paymentRequest.metadata,
          hotel_id: settings.hotelId,
          tenant_id: settings.tenantId,
        },
        automatic_payment_methods: {
          enabled: true,
        },
      };

      // Add return URL if provided
      if (paymentRequest.returnUrl) {
        paymentIntentParams.return_url = paymentRequest.returnUrl;
      }

      const paymentIntent = await stripe.paymentIntents.create(paymentIntentParams);
      
      this.logger.log('Stripe payment intent created', { 
        id: paymentIntent.id,
        status: paymentIntent.status,
        amount: paymentIntent.amount
      });

      // Determine payment status based on Stripe status
      let paymentStatus: PaymentStatus;
      switch (paymentIntent.status) {
        case 'succeeded':
          paymentStatus = PaymentStatus.COMPLETED;
          break;
        case 'requires_payment_method':
        case 'requires_confirmation':
        case 'requires_action':
          paymentStatus = PaymentStatus.PENDING;
          break;
        case 'canceled':
          paymentStatus = PaymentStatus.CANCELLED;
          break;
        case 'processing':
          paymentStatus = PaymentStatus.PROCESSING;
          break;
        default:
          paymentStatus = PaymentStatus.PENDING;
      }

      return {
        success: true,
        transactionId: paymentIntent.id,
        status: paymentStatus,
        gatewayResponse: {
          payment_intent: paymentIntent,
          client_secret: paymentIntent.client_secret,
          requires_action: paymentIntent.status === 'requires_action',
        },
      };
    } catch (error) {
      this.logger.error('Stripe payment error', error.stack);
      
      // Handle Stripe specific errors
      if (error instanceof Stripe.errors.StripeError) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `Stripe error: ${error.message}`,
          gatewayResponse: {
            error: {
              type: error.type,
              code: error.code,
              message: error.message,
            },
          },
        };
      }
      
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Payment processing failed: ${error.message}`,
      };
    }
  }

  async processRefund(settings: any, refundRequest: RefundRequest): Promise<RefundResponse> {
    this.logger.log('Processing Stripe refund', { 
      transactionId: refundRequest.transactionId,
      amount: refundRequest.amount
    });
    
    try {
      const stripe = this.getStripeClient(settings);
      
      // Convert amount to cents (Stripe expects cents)
      const amountInCents = Math.round(refundRequest.amount * 100);
      
      // Create refund
      const refundParams: Stripe.RefundCreateParams = {
        payment_intent: refundRequest.transactionId,
        amount: amountInCents,
        metadata: {
          reason: refundRequest.reason || 'Requested by customer',
          hotel_id: settings.hotelId,
          tenant_id: settings.tenantId,
        },
      };

      const refund = await stripe.refunds.create(refundParams);
      
      this.logger.log('Stripe refund created', { 
        id: refund.id,
        status: refund.status,
        amount: refund.amount
      });

      // Determine refund status
      let refundStatus: PaymentStatus;
      switch (refund.status) {
        case 'succeeded':
          refundStatus = PaymentStatus.REFUNDED;
          break;
        case 'pending':
          refundStatus = PaymentStatus.PROCESSING;
          break;
        case 'failed':
          refundStatus = PaymentStatus.FAILED;
          break;
        case 'canceled':
          refundStatus = PaymentStatus.CANCELLED;
          break;
        default:
          refundStatus = PaymentStatus.PROCESSING;
      }

      return {
        success: true,
        refundId: refund.id,
        status: refundStatus,
        gatewayResponse: {
          refund: refund,
        },
      };
    } catch (error) {
      this.logger.error('Stripe refund error', error.stack);
      
      // Handle Stripe specific errors
      if (error instanceof Stripe.errors.StripeError) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `Stripe refund error: ${error.message}`,
          gatewayResponse: {
            error: {
              type: error.type,
              code: error.code,
              message: error.message,
            },
          },
        };
      }
      
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Refund processing failed: ${error.message}`,
      };
    }
  }

  async verifyPayment(settings: any, transactionId: string, gatewayParams: Record<string, any>): Promise<PaymentResponse> {
    this.logger.log('Verifying Stripe payment', { 
      transactionId,
      params: Object.keys(gatewayParams)
    });
    
    try {
      const stripe = this.getStripeClient(settings);
      
      // Retrieve payment intent from Stripe
      const paymentIntent = await stripe.paymentIntents.retrieve(transactionId);
      
      this.logger.log('Stripe payment intent retrieved', { 
        id: paymentIntent.id,
        status: paymentIntent.status,
        amount: paymentIntent.amount
      });

      // Verify payment status
      let paymentStatus: PaymentStatus;
      let isSuccessful: boolean;
      
      switch (paymentIntent.status) {
        case 'succeeded':
          paymentStatus = PaymentStatus.COMPLETED;
          isSuccessful = true;
          break;
        case 'requires_payment_method':
        case 'requires_confirmation':
        case 'requires_action':
          paymentStatus = PaymentStatus.PENDING;
          isSuccessful = false;
          break;
        case 'canceled':
          paymentStatus = PaymentStatus.CANCELLED;
          isSuccessful = false;
          break;
        case 'processing':
          paymentStatus = PaymentStatus.PROCESSING;
          isSuccessful = false;
          break;
        default:
          paymentStatus = PaymentStatus.FAILED;
          isSuccessful = false;
      }

      return {
        success: isSuccessful,
        transactionId: paymentIntent.id,
        status: paymentStatus,
        gatewayResponse: {
          payment_intent: paymentIntent,
          verified: true,
          verification_timestamp: new Date().toISOString(),
          stripe_status: paymentIntent.status,
        },
      };
    } catch (error) {
      this.logger.error('Stripe verification error', error.stack);
      
      // Handle Stripe specific errors
      if (error instanceof Stripe.errors.StripeError) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `Stripe verification error: ${error.message}`,
          gatewayResponse: {
            error: {
              type: error.type,
              code: error.code,
              message: error.message,
            },
          },
        };
      }
      
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Payment verification failed: ${error.message}`,
      };
    }
  }

  async handleWebhook(settings: any, payload: string | Buffer, signature: string): Promise<boolean> {
    this.logger.log('Processing Stripe webhook');
    
    try {
      const stripe = this.getStripeClient(settings);
      
      // Verify webhook signature
      const event = stripe.webhooks.constructEvent(
        payload,
        signature,
        settings.webhookSecret
      );
      
      this.logger.log('Stripe webhook event received', { 
        type: event.type,
        id: event.id
      });

      // Handle different webhook events
      switch (event.type) {
        case 'payment_intent.succeeded':
          await this.handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent);
          break;
        case 'payment_intent.payment_failed':
          await this.handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent);
          break;
        case 'refund.created':
          await this.handleRefundCreated(event.data.object as Stripe.Refund);
          break;
        case 'charge.dispute.created':
          await this.handleChargeDispute(event.data.object as Stripe.Dispute);
          break;
        default:
          this.logger.log('Unhandled webhook event type', { type: event.type });
      }

      return true;
    } catch (error) {
      this.logger.error('Stripe webhook error', error.stack);
      return false;
    }
  }

  private async handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent): Promise<void> {
    this.logger.log('Payment intent succeeded', { 
      id: paymentIntent.id,
      amount: paymentIntent.amount
    });
    
    // TODO: Update payment record in database
    // TODO: Send confirmation email
    // TODO: Update booking status
  }

  private async handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent): Promise<void> {
    this.logger.log('Payment intent failed', { 
      id: paymentIntent.id,
      amount: paymentIntent.amount
    });
    
    // TODO: Update payment record in database
    // TODO: Send failure notification
    // TODO: Handle booking cancellation
  }

  private async handleRefundCreated(refund: Stripe.Refund): Promise<void> {
    this.logger.log('Refund created', { 
      id: refund.id,
      amount: refund.amount
    });
    
    // TODO: Update payment record in database
    // TODO: Send refund confirmation email
    // TODO: Update booking status
  }

  private async handleChargeDispute(dispute: Stripe.Dispute): Promise<void> {
    this.logger.log('Charge dispute created', { 
      id: dispute.id,
      amount: dispute.amount
    });
    
    // TODO: Create dispute record in database
    // TODO: Send dispute notification to admin
    // TODO: Handle dispute workflow
  }
}