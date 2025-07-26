import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PaymentsService } from '../payments/payments.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

@Controller()
export class PaymentNatsController {
  private readonly logger = new Logger(PaymentNatsController.name);

  constructor(private readonly paymentService: PaymentsService) {}

  @MessagePattern('payment.create')
  async createPayment(@Payload() data: {
    tenantId: string;
    hotelId: string;
    bookingId: string;
    amount: number;
    paymentMethod: any;
    description: string;
    currency?: string;
  }) {
    try {
      this.logger.log(`Creating payment for booking ${data.bookingId}, amount: ${data.amount}`);
      
      const payment = await this.paymentService.create({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        bookingId: data.bookingId,
        amount: data.amount,
        currency: data.currency || 'VND',
        paymentMethod: data.paymentMethod?.type || PaymentMethod.CASH,
        paymentGateway: PaymentGateway.MANUAL,
        notes: data.description
      });

      return {
        success: true,
        paymentId: payment.id,
        status: payment.status,
        amount: payment.amount,
        currency: payment.currency,
        transactionId: payment.gatewayTransactionId
      };
    } catch (error) {
      this.logger.error(`Failed to create payment: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
        paymentId: null,
        status: 'FAILED'
      };
    }
  }

  @MessagePattern('payment.process')
  async processPayment(@Payload() data: {
    paymentId: string;
    paymentMethod: any;
    tenantId: string;
  }) {
    try {
      this.logger.log(`Processing payment ${data.paymentId}`);
      
      const result = await this.paymentService.processPayment(
        data.paymentId,
        data.tenantId,
        data.paymentMethod?.transactionId || 'gateway_txn_' + Date.now(),
        PaymentStatus.COMPLETED
      );

      return {
        success: true,
        status: result.status,
        transactionId: result.gatewayTransactionId,
        message: 'Payment processed successfully'
      };
    } catch (error) {
      this.logger.error(`Failed to process payment: ${error.message}`, error.stack);
      return {
        success: false,
        status: 'FAILED',
        message: error.message
      };
    }
  }

  @MessagePattern('payment.verify')
  async verifyPayment(@Payload() data: {
    paymentId: string;
    tenantId: string;
  }) {
    try {
      this.logger.log(`Verifying payment ${data.paymentId}`);
      
      const payment = await this.paymentService.findOne(data.paymentId, data.tenantId);
      
      if (!payment) {
        return {
          success: false,
          status: 'NOT_FOUND',
          verified: false
        };
      }

      const isVerified = payment.status === PaymentStatus.COMPLETED;
      
      return {
        success: true,
        status: payment.status,
        verified: isVerified,
        amount: payment.amount,
        currency: payment.currency,
        transactionId: payment.gatewayTransactionId,
        paidAt: payment.paidAt
      };
    } catch (error) {
      this.logger.error(`Failed to verify payment: ${error.message}`, error.stack);
      return {
        success: false,
        status: 'ERROR',
        verified: false,
        error: error.message
      };
    }
  }

  @MessagePattern('payment.refund')
  async refundPayment(@Payload() data: {
    paymentId: string;
    amount?: number;
    reason: string;
    tenantId: string;
  }) {
    try {
      this.logger.log(`Processing refund for payment ${data.paymentId}`);
      
      const payment = await this.paymentService.findOne(data.paymentId, data.tenantId);
      const refundAmount = data.amount || payment.amount;
      
      const refund = await this.paymentService.updateStatus(
        data.paymentId,
        PaymentStatus.REFUNDED,
        data.tenantId
      );

      return {
        success: true,
        refundId: refund.id,
        status: refund.status,
        amount: refundAmount,
        currency: refund.currency
      };
    } catch (error) {
      this.logger.error(`Failed to process refund: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
        refundId: null
      };
    }
  }

  @MessagePattern('payment.get_status')
  async getPaymentStatus(@Payload() data: {
    paymentId: string;
    tenantId: string;
  }) {
    try {
      const payment = await this.paymentService.findOne(data.paymentId, data.tenantId);
      
      if (!payment) {
        return {
          success: false,
          status: 'NOT_FOUND'
        };
      }

      return {
        success: true,
        status: payment.status,
        amount: payment.amount,
        currency: payment.currency,
        paymentMethod: payment.paymentMethod,
        transactionId: payment.gatewayTransactionId,
        createdAt: payment.createdAt,
        paidAt: payment.paidAt
      };
    } catch (error) {
      this.logger.error(`Failed to get payment status: ${error.message}`, error.stack);
      return {
        success: false,
        status: 'ERROR',
        error: error.message
      };
    }
  }

  @MessagePattern('payment.cancel')
  async cancelPayment(@Payload() data: {
    paymentId: string;
    reason: string;
    tenantId: string;
  }) {
    try {
      this.logger.log(`Cancelling payment ${data.paymentId}`);
      
      await this.paymentService.updateStatus(data.paymentId, PaymentStatus.CANCELLED, data.tenantId);

      return {
        success: true,
        status: 'CANCELLED',
        message: 'Payment cancelled successfully'
      };
    } catch (error) {
      this.logger.error(`Failed to cancel payment: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('payment.get_by_booking')
  async getPaymentsByBooking(@Payload() data: {
    bookingId: string;
    tenantId: string;
  }) {
    try {
      const payments = await this.paymentService.findByBookingId(data.bookingId, data.tenantId);
      
      return {
        success: true,
        payments: payments.map(payment => ({
          id: payment.id,
          amount: payment.amount,
          currency: payment.currency,
          status: payment.status,
          paymentMethod: payment.paymentMethod,
          transactionId: payment.gatewayTransactionId,
          createdAt: payment.createdAt,
          paidAt: payment.paidAt
        }))
      };
    } catch (error) {
      this.logger.error(`Failed to get payments by booking: ${error.message}`, error.stack);
      return {
        success: false,
        payments: [],
        error: error.message
      };
    }
  }

  // Webhook processing via NATS
  @MessagePattern('payment.webhook.vnpay')
  async handleVNPayWebhook(@Payload() data: {
    eventType: string;
    gateway: string;
    transactionId: string;
    responseCode: string;
    amount: string;
    bankCode: string;
    webhookData: any;
    tenantId: string;
    hotelId: string;
    timestamp: string;
    signatureVerified: boolean;
  }) {
    try {
      this.logger.log(`Processing VNPay webhook via NATS for transaction ${data.transactionId}`);

      if (!data.signatureVerified) {
        this.logger.error(`VNPay webhook signature not verified for transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Signature verification failed'
        };
      }

      // Find payment by transaction ID
      const payments = await this.paymentService.findByBookingId(data.transactionId, data.tenantId);
      
      if (payments.length === 0) {
        this.logger.error(`Payment not found for VNPay transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Payment not found'
        };
      }

      const payment = payments[0];
      
      // Update payment status based on VNPay response
      const newStatus = data.responseCode === '00' ? PaymentStatus.COMPLETED : PaymentStatus.FAILED;
      
      const updatedPayment = await this.paymentService.updateStatus(
        payment.id,
        newStatus,
        data.tenantId
      );

      // Update gateway transaction details
      if (data.responseCode === '00') {
        updatedPayment.gatewayTransactionId = data.webhookData.vnp_TransactionNo || data.transactionId;
        updatedPayment.paidAt = new Date();
        await this.paymentService.update(payment.id, {
          gatewayTransactionId: updatedPayment.gatewayTransactionId,
          paidAt: updatedPayment.paidAt
        }, data.tenantId);
      }

      this.logger.log(`VNPay payment ${payment.id} updated to status: ${newStatus}`);
      
      return {
        success: true,
        paymentId: payment.id,
        status: newStatus,
        transactionId: data.transactionId,
        message: `Payment processed successfully`
      };
    } catch (error) {
      this.logger.error(`Failed to process VNPay webhook: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('payment.webhook.onepay')
  async handleOnePayWebhook(@Payload() data: {
    eventType: string;
    gateway: string;
    transactionId: string;
    responseCode: string;
    amount: string;
    webhookData: any;
    tenantId: string;
    hotelId: string;
    timestamp: string;
    signatureVerified: boolean;
  }) {
    try {
      this.logger.log(`Processing OnePay webhook via NATS for transaction ${data.transactionId}`);

      if (!data.signatureVerified) {
        this.logger.error(`OnePay webhook signature not verified for transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Signature verification failed'
        };
      }

      // Find payment by transaction ID
      const payments = await this.paymentService.findByBookingId(data.transactionId, data.tenantId);
      
      if (payments.length === 0) {
        this.logger.error(`Payment not found for OnePay transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Payment not found'
        };
      }

      const payment = payments[0];
      
      // Update payment status based on OnePay response
      const newStatus = data.responseCode === '0' ? PaymentStatus.COMPLETED : PaymentStatus.FAILED;
      
      const updatedPayment = await this.paymentService.updateStatus(
        payment.id,
        newStatus,
        data.tenantId
      );

      // Update gateway transaction details
      if (data.responseCode === '0') {
        updatedPayment.gatewayTransactionId = data.webhookData.vpc_TransactionNo || data.transactionId;
        updatedPayment.paidAt = new Date();
        await this.paymentService.update(payment.id, {
          gatewayTransactionId: updatedPayment.gatewayTransactionId,
          paidAt: updatedPayment.paidAt
        }, data.tenantId);
      }

      this.logger.log(`OnePay payment ${payment.id} updated to status: ${newStatus}`);
      
      return {
        success: true,
        paymentId: payment.id,
        status: newStatus,
        transactionId: data.transactionId,
        message: `Payment processed successfully`
      };
    } catch (error) {
      this.logger.error(`Failed to process OnePay webhook: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('webhook.received')
  async handleGenericWebhook(@Payload() data: {
    eventType: string;
    gateway: string;
    tenantId: string;
    hotelId: string;
    timestamp: string;
    webhookData: any;
  }) {
    try {
      this.logger.log(`Payment service received webhook event`, {
        eventType: data.eventType,
        gateway: data.gateway,
        tenantId: data.tenantId,
        hotelId: data.hotelId
      });

      // Log webhook for monitoring/analytics
      // This could be used for tracking webhook volumes, success rates, etc.
      
      return {
        success: true,
        message: 'Webhook logged successfully'
      };
    } catch (error) {
      this.logger.error(`Failed to handle generic webhook: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }
}