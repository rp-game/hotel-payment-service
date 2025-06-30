import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GatewayService, PaymentRequest } from '../gateways/gateway.service';
import { PaymentsService } from '../payments/payments.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

export interface BookingPaymentRequest {
  tenantId: string;
  hotelId: string;
  bookingId: string;
  amount: number;
  currency: string;
  description: string;
  paymentMethod: PaymentMethod;
  customerEmail?: string;
  customerName?: string;
  returnUrl?: string;
  metadata?: Record<string, any>;
}

export interface BookingPaymentResponse {
  success: boolean;
  paymentId?: string;
  transactionId?: string;
  status: PaymentStatus;
  redirectUrl?: string;
  clientSecret?: string;
  errorMessage?: string;
  gatewayResponse?: Record<string, any>;
}

export interface BookingRefundRequest {
  tenantId: string;
  hotelId: string;
  bookingId: string;
  paymentId: string;
  amount: number;
  reason?: string;
}

export interface BookingRefundResponse {
  success: boolean;
  refundId?: string;
  status: PaymentStatus;
  errorMessage?: string;
  gatewayResponse?: Record<string, any>;
}

@Injectable()
export class PaymentIntegrationService {
  private readonly logger = new Logger(PaymentIntegrationService.name);

  constructor(
    private readonly gatewayService: GatewayService,
    private readonly paymentsService: PaymentsService,
  ) {}

  /**
   * Process payment for a booking
   */
  async processBookingPayment(request: BookingPaymentRequest): Promise<BookingPaymentResponse> {
    this.logger.log(`Processing payment for booking ${request.bookingId}`, {
      amount: request.amount,
      currency: request.currency,
      paymentMethod: request.paymentMethod,
    });

    try {
      // Determine the payment gateway to use based on payment method
      const gateway = this.selectPaymentGateway(request.paymentMethod);

      // Prepare payment request for gateway
      const paymentRequest: PaymentRequest = {
        amount: request.amount,
        currency: request.currency,
        description: request.description || `Payment for booking ${request.bookingId}`,
        paymentMethod: request.paymentMethod,
        metadata: {
          bookingId: request.bookingId,
          tenantId: request.tenantId,
          hotelId: request.hotelId,
          customerEmail: request.customerEmail,
          customerName: request.customerName,
          ...request.metadata,
        },
        returnUrl: request.returnUrl,
      };

      // Process payment through gateway
      const gatewayResponse = await this.gatewayService.processPayment(
        gateway,
        request.tenantId,
        request.hotelId,
        paymentRequest,
      );

      if (!gatewayResponse.success) {
        return {
          success: false,
          status: gatewayResponse.status,
          errorMessage: gatewayResponse.errorMessage,
        };
      }

      // Save payment record to database
      const payment = await this.paymentsService.create({
        tenantId: request.tenantId,
        hotelId: request.hotelId,
        bookingId: request.bookingId,
        gateway: gateway,
        paymentMethod: request.paymentMethod,
        amount: request.amount,
        currency: request.currency,
        status: gatewayResponse.status,
        transactionId: gatewayResponse.transactionId,
        gatewayResponse: gatewayResponse.gatewayResponse,
        description: paymentRequest.description,
        customerEmail: request.customerEmail,
        customerName: request.customerName,
      });

      return {
        success: true,
        paymentId: payment.id,
        transactionId: gatewayResponse.transactionId,
        status: gatewayResponse.status,
        redirectUrl: gatewayResponse.redirectUrl,
        clientSecret: gatewayResponse.gatewayResponse?.client_secret,
        gatewayResponse: gatewayResponse.gatewayResponse,
      };
    } catch (error) {
      this.logger.error(`Error processing booking payment: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Payment processing failed: ${error.message}`,
      };
    }
  }

  /**
   * Process refund for a booking payment
   */
  async processBookingRefund(request: BookingRefundRequest): Promise<BookingRefundResponse> {
    this.logger.log(`Processing refund for booking ${request.bookingId}`, {
      paymentId: request.paymentId,
      amount: request.amount,
      reason: request.reason,
    });

    try {
      // Get original payment record
      const payment = await this.paymentsService.findByBookingAndId(
        request.bookingId,
        request.paymentId,
      );

      if (!payment) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: 'Payment not found',
        };
      }

      if (payment.status !== PaymentStatus.COMPLETED) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: 'Cannot refund payment that is not completed',
        };
      }

      // Process refund through gateway
      const refundResponse = await this.gatewayService.processRefund(
        payment.gateway,
        request.tenantId,
        request.hotelId,
        {
          transactionId: payment.transactionId,
          amount: request.amount,
          reason: request.reason,
        },
      );

      if (!refundResponse.success) {
        return {
          success: false,
          status: refundResponse.status,
          errorMessage: refundResponse.errorMessage,
        };
      }

      // Update payment record with refund information
      await this.paymentsService.addRefund(payment.id, {
        refundId: refundResponse.refundId,
        amount: request.amount,
        reason: request.reason,
        status: refundResponse.status,
        gatewayResponse: refundResponse.gatewayResponse,
      });

      return {
        success: true,
        refundId: refundResponse.refundId,
        status: refundResponse.status,
        gatewayResponse: refundResponse.gatewayResponse,
      };
    } catch (error) {
      this.logger.error(`Error processing booking refund: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Refund processing failed: ${error.message}`,
      };
    }
  }

  /**
   * Verify payment status
   */
  async verifyBookingPayment(
    tenantId: string,
    hotelId: string,
    paymentId: string,
    gatewayParams: Record<string, any>,
  ): Promise<BookingPaymentResponse> {
    this.logger.log(`Verifying payment ${paymentId}`, gatewayParams);

    try {
      // Get payment record
      const payment = await this.paymentsService.findById(paymentId);

      if (!payment) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: 'Payment not found',
        };
      }

      // Verify payment through gateway
      const verificationResponse = await this.gatewayService.verifyPayment(
        payment.gateway,
        tenantId,
        hotelId,
        payment.transactionId,
        gatewayParams,
      );

      // Update payment status based on verification
      await this.paymentsService.updateStatus(paymentId, {
        status: verificationResponse.status,
        gatewayResponse: {
          ...payment.gatewayResponse,
          verification: verificationResponse.gatewayResponse,
        },
      });

      return {
        success: verificationResponse.success,
        paymentId: payment.id,
        transactionId: payment.transactionId,
        status: verificationResponse.status,
        gatewayResponse: verificationResponse.gatewayResponse,
        errorMessage: verificationResponse.errorMessage,
      };
    } catch (error) {
      this.logger.error(`Error verifying payment: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Payment verification failed: ${error.message}`,
      };
    }
  }

  /**
   * Get payment methods available for a tenant/hotel
   */
  async getAvailablePaymentMethods(
    tenantId: string,
    hotelId: string,
  ): Promise<{
    paymentMethods: PaymentMethod[];
    gateways: PaymentGateway[];
  }> {
    // This would typically check settings for enabled payment methods
    // For now, return mock data
    return {
      paymentMethods: [
        PaymentMethod.CREDIT_CARD,
        PaymentMethod.DEBIT_CARD,
        PaymentMethod.BANK_TRANSFER,
        PaymentMethod.E_WALLET,
      ],
      gateways: [
        PaymentGateway.STRIPE,
        PaymentGateway.VNPAY,
        PaymentGateway.ONEPAY,
      ],
    };
  }

  /**
   * Handle payment webhooks from gateways
   */
  async handlePaymentWebhook(
    gateway: PaymentGateway,
    tenantId: string,
    hotelId: string,
    webhookData: Record<string, any>,
  ): Promise<{ success: boolean; message: string }> {
    this.logger.log(`Handling webhook from ${gateway}`, webhookData);

    try {
      // Extract payment information from webhook
      const { transactionId, status, eventType } = this.parseWebhookData(gateway, webhookData);

      if (!transactionId) {
        return {
          success: false,
          message: 'Transaction ID not found in webhook data',
        };
      }

      // Find payment by transaction ID
      const payment = await this.paymentsService.findByTransactionId(transactionId);

      if (!payment) {
        return {
          success: false,
          message: 'Payment not found for transaction ID',
        };
      }

      // Update payment status based on webhook event
      const newStatus = this.mapWebhookStatusToPaymentStatus(gateway, status, eventType);

      await this.paymentsService.updateStatus(payment.id, {
        status: newStatus,
        gatewayResponse: {
          ...payment.gatewayResponse,
          webhook: webhookData,
        },
      });

      return {
        success: true,
        message: 'Webhook processed successfully',
      };
    } catch (error) {
      this.logger.error(`Error handling webhook: ${error.message}`, error.stack);
      return {
        success: false,
        message: `Webhook processing failed: ${error.message}`,
      };
    }
  }

  /**
   * Select appropriate payment gateway based on payment method
   */
  private selectPaymentGateway(paymentMethod: PaymentMethod): PaymentGateway {
    switch (paymentMethod) {
      case PaymentMethod.CREDIT_CARD:
      case PaymentMethod.DEBIT_CARD:
        return PaymentGateway.STRIPE;
      case PaymentMethod.BANK_TRANSFER:
        return PaymentGateway.VNPAY;
      case PaymentMethod.E_WALLET:
        return PaymentGateway.ONEPAY;
      default:
        return PaymentGateway.STRIPE; // Default gateway
    }
  }

  /**
   * Parse webhook data based on gateway
   */
  private parseWebhookData(
    gateway: PaymentGateway,
    webhookData: Record<string, any>,
  ): { transactionId: string; status: string; eventType: string } {
    switch (gateway) {
      case PaymentGateway.STRIPE:
        return {
          transactionId: webhookData.data?.object?.id || webhookData.id,
          status: webhookData.data?.object?.status || webhookData.status,
          eventType: webhookData.type,
        };
      case PaymentGateway.VNPAY:
        return {
          transactionId: webhookData.vnp_TxnRef,
          status: webhookData.vnp_ResponseCode,
          eventType: 'payment_update',
        };
      case PaymentGateway.ONEPAY:
        return {
          transactionId: webhookData.vpc_MerchTxnRef,
          status: webhookData.vpc_TxnResponseCode,
          eventType: 'payment_update',
        };
      default:
        return {
          transactionId: webhookData.transactionId || webhookData.id,
          status: webhookData.status,
          eventType: webhookData.eventType || 'payment_update',
        };
    }
  }

  /**
   * Map webhook status to PaymentStatus enum
   */
  private mapWebhookStatusToPaymentStatus(
    gateway: PaymentGateway,
    status: string,
    eventType: string,
  ): PaymentStatus {
    switch (gateway) {
      case PaymentGateway.STRIPE:
        if (eventType === 'payment_intent.succeeded') return PaymentStatus.COMPLETED;
        if (eventType === 'payment_intent.payment_failed') return PaymentStatus.FAILED;
        if (eventType === 'charge.dispute.created') return PaymentStatus.DISPUTED;
        break;
      case PaymentGateway.VNPAY:
        if (status === '00') return PaymentStatus.COMPLETED;
        if (status === '24') return PaymentStatus.CANCELLED;
        break;
      case PaymentGateway.ONEPAY:
        if (status === '0') return PaymentStatus.COMPLETED;
        if (status === '1') return PaymentStatus.FAILED;
        break;
    }

    // Default mapping
    if (status === 'succeeded' || status === 'completed') return PaymentStatus.COMPLETED;
    if (status === 'failed' || status === 'error') return PaymentStatus.FAILED;
    if (status === 'cancelled') return PaymentStatus.CANCELLED;
    if (status === 'refunded') return PaymentStatus.REFUNDED;

    return PaymentStatus.PENDING;
  }
}