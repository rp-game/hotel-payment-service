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
    bookingId?: string;
    amount: number;
    currency: string;
    paymentMethod: 'CREDIT_CARD' | 'DEBIT_CARD' | 'BANK_TRANSFER' | 'CASH' | 'DIGITAL_WALLET';
    gatewayType: 'VNPAY' | 'ONEPAY' | 'MOMO' | 'MANUAL';
    customerInfo: {
      email: string;
      name: string;
      phone?: string;
    };
    orderInfo: string;
    returnUrl?: string;
    cancelUrl?: string;
    ipAddress?: string;
    metadata?: any;
  }) {
    try {
      this.logger.log(`Creating payment for booking ${data.bookingId}, amount: ${data.amount}`);
      
      if (!data.tenantId || !data.hotelId || !data.amount || !data.customerInfo?.email) {
        return {
          success: false,
          error: 'tenantId, hotelId, amount, and customerInfo.email are required'
        };
      }
      
      // Map contract payment method to internal enum
      let internalPaymentMethod;
      switch (data.paymentMethod) {
        case 'CREDIT_CARD':
          internalPaymentMethod = PaymentMethod.CREDIT_CARD;
          break;
        case 'DEBIT_CARD':
          internalPaymentMethod = PaymentMethod.DEBIT_CARD;
          break;
        case 'BANK_TRANSFER':
          internalPaymentMethod = PaymentMethod.BANK_TRANSFER;
          break;
        case 'CASH':
          internalPaymentMethod = PaymentMethod.CASH;
          break;
        case 'DIGITAL_WALLET':
          internalPaymentMethod = PaymentMethod.EWALLET;
          break;
        default:
          internalPaymentMethod = PaymentMethod.CASH;
      }
      
      // Map gateway type to internal enum
      let internalGatewayType;
      switch (data.gatewayType) {
        case 'VNPAY':
          internalGatewayType = PaymentGateway.VNPAY;
          break;
        case 'ONEPAY':
          internalGatewayType = PaymentGateway.ONEPAY;
          break;
        case 'MOMO':
          internalGatewayType = PaymentGateway.MOMO;
          break;
        default:
          internalGatewayType = PaymentGateway.MANUAL;
      }
      
      const payment = await this.paymentService.create({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        bookingId: data.bookingId,
        amount: data.amount,
        currency: data.currency,
        paymentMethod: internalPaymentMethod,
        paymentGateway: internalGatewayType,
        notes: data.orderInfo
      });

      return {
        success: true,
        data: {
          transactionId: payment.id,
          paymentId: payment.id,
          status: payment.status,
          amount: payment.amount,
          currency: payment.currency,
          gatewayTransactionId: payment.gatewayTransactionId,
          paymentUrl: payment.gatewayResponse?.paymentUrl || null,
          qrCode: payment.gatewayResponse?.qrCode || null,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15 minutes
          createdAt: payment.createdAt || new Date().toISOString()
        }
      };
    } catch (error) {
      this.logger.error(`Failed to create payment: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('payment.process')
  async processPayment(@Payload() data: {
    tenantId: string;
    paymentId: string;
    gatewayResponse: {
      transactionId: string;
      status: string;
      amount: number;
      responseCode: string;
      message: string;
      signature?: string;
      additionalData?: any;
    };
  }) {
    try {
      this.logger.log(`Processing payment ${data.paymentId}`);
      
      if (!data.tenantId || !data.paymentId || !data.gatewayResponse) {
        return {
          success: false,
          error: 'tenantId, paymentId, and gatewayResponse are required'
        };
      }
      
      // Map gateway status to internal status
      let processedStatus: PaymentStatus;
      if (data.gatewayResponse.responseCode === '00' || data.gatewayResponse.status === 'SUCCESS') {
        processedStatus = PaymentStatus.COMPLETED;
      } else {
        processedStatus = PaymentStatus.FAILED;
      }
      
      const result = await this.paymentService.processPayment(
        data.paymentId,
        data.tenantId,
        data.gatewayResponse.transactionId,
        processedStatus
      );

      return {
        success: true,
        data: {
          paymentId: data.paymentId,
          transactionId: data.gatewayResponse.transactionId,
          status: result.status,
          amount: data.gatewayResponse.amount,
          processedAt: new Date().toISOString(),
          gatewayFee: 0, // Should be calculated based on gateway
          netAmount: data.gatewayResponse.amount
        }
      };
    } catch (error) {
      this.logger.error(`Failed to process payment: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('payment.verify')
  async verifyPayment(@Payload() data: {
    tenantId: string;
    paymentId: string;
    gatewayType: 'VNPAY' | 'ONEPAY' | 'MOMO';
    transactionRef: string;
  }) {
    try {
      this.logger.log(`Verifying payment ${data.paymentId}`);
      
      if (!data.tenantId || !data.paymentId || !data.gatewayType || !data.transactionRef) {
        return {
          success: false,
          error: 'tenantId, paymentId, gatewayType, and transactionRef are required'
        };
      }
      
      const payment = await this.paymentService.findOne(data.paymentId, data.tenantId);
      
      if (!payment) {
        return {
          success: false,
          error: 'Payment not found'
        };
      }

      // Verify with gateway (this would normally call the actual gateway API)
      const isVerified = payment.status === PaymentStatus.COMPLETED;
      let verifiedStatus: 'SUCCESS' | 'FAILED' | 'PENDING';
      
      if (payment.status === PaymentStatus.COMPLETED) {
        verifiedStatus = 'SUCCESS';
      } else if (payment.status === PaymentStatus.FAILED) {
        verifiedStatus = 'FAILED';
      } else {
        verifiedStatus = 'PENDING';
      }
      
      return {
        success: true,
        data: {
          paymentId: data.paymentId,
          gatewayStatus: payment.status,
          verifiedStatus: verifiedStatus,
          amount: payment.amount,
          paidAt: payment.paidAt,
          gatewayTransactionId: payment.gatewayTransactionId || data.transactionRef
        }
      };
    } catch (error) {
      this.logger.error(`Failed to verify payment: ${error.message}`, error.stack);
      return {
        success: false,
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

  @MessagePattern('payment.webhook.stripe')
  async handleStripeWebhook(@Payload() data: {
    eventType: string;
    gateway: string;
    stripeEventType: string;
    stripeEventId: string;
    webhookData: any;
    tenantId?: string;
    hotelId?: string;
    timestamp: string;
    signatureVerified: boolean;
  }) {
    try {
      this.logger.log(`Processing Stripe webhook via NATS`, { 
        eventType: data.stripeEventType,
        eventId: data.stripeEventId,
        tenantId: data.tenantId,
        hotelId: data.hotelId 
      });

      if (data.tenantId && data.hotelId && !data.signatureVerified) {
        this.logger.error(`Stripe webhook signature not verified`, { 
          eventId: data.stripeEventId,
          tenantId: data.tenantId,
          hotelId: data.hotelId 
        });
        return {
          success: false,
          error: 'Signature verification failed'
        };
      }

      // Process different Stripe event types
      switch (data.stripeEventType) {
        case 'payment_intent.succeeded':
          return this.handleStripePaymentSuccess(data.webhookData.object, data.tenantId, data.hotelId);
        
        case 'payment_intent.payment_failed':
          return this.handleStripePaymentFailure(data.webhookData.object, data.tenantId, data.hotelId);
        
        case 'charge.refunded':
          return this.handleStripeRefund(data.webhookData.object, data.tenantId, data.hotelId);
        
        default:
          this.logger.log(`Unhandled Stripe event type: ${data.stripeEventType}`);
          return { 
            success: true, 
            message: `Event ${data.stripeEventType} received but not processed` 
          };
      }
    } catch (error) {
      this.logger.error(`Failed to process Stripe webhook: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('payment.webhook.momo')
  async handleMoMoWebhook(@Payload() data: {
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
      this.logger.log(`Processing MoMo webhook via NATS for transaction ${data.transactionId}`, {
        tenantId: data.tenantId,
        hotelId: data.hotelId
      });

      // Find payment by transaction ID
      const payments = await this.paymentService.findByBookingId(data.transactionId, data.tenantId);
      
      if (payments.length === 0) {
        this.logger.error(`Payment not found for MoMo transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Payment not found'
        };
      }

      const payment = payments[0];
      
      // Update payment status based on MoMo response
      const newStatus = data.responseCode === '0' ? PaymentStatus.COMPLETED : PaymentStatus.FAILED;
      
      const updatedPayment = await this.paymentService.updateStatus(
        payment.id,
        newStatus,
        data.tenantId
      );

      this.logger.log(`MoMo webhook processed successfully for transaction ${data.transactionId}`, {
        paymentId: payment.id,
        newStatus,
        tenantId: data.tenantId,
        hotelId: data.hotelId
      });

      return {
        success: true,
        payment: updatedPayment,
        transactionId: data.transactionId
      };
    } catch (error) {
      this.logger.error(`Failed to process MoMo webhook: ${error.message}`, error.stack);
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

  // Invoice-related NATS patterns
  @MessagePattern('invoice.findAll')
  async findAllInvoices(@Payload() data: any) {
    try {
      this.logger.log('Received invoice.findAll request:', data);
      return await this.paymentService.findAllInvoices(data);
    } catch (error) {
      this.logger.error(`Failed to get invoices: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('invoice.findOne')
  async findOneInvoice(@Payload() data: any) {
    try {
      this.logger.log('Received invoice.findOne request:', data);
      return await this.paymentService.findOneInvoice(data);
    } catch (error) {
      this.logger.error(`Failed to get invoice: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('invoice.create')
  async createInvoice(@Payload() data: any) {
    try {
      this.logger.log('Received invoice.create request:', data);
      return await this.paymentService.createInvoice(data);
    } catch (error) {
      this.logger.error(`Failed to create invoice: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('invoice.createManual')
  async createManualInvoice(@Payload() data: any) {
    try {
      this.logger.log('Received invoice.createManual request:', data);
      return await this.paymentService.createManualInvoice(data);
    } catch (error) {
      this.logger.error(`Failed to create manual invoice: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('invoice.update')
  async updateInvoice(@Payload() data: any) {
    try {
      this.logger.log('Received invoice.update request:', data);
      return await this.paymentService.updateInvoice(data);
    } catch (error) {
      this.logger.error(`Failed to update invoice: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('invoice.delete')
  async deleteInvoice(@Payload() data: any) {
    try {
      this.logger.log('Received invoice.delete request:', data);
      return await this.paymentService.deleteInvoice(data);
    } catch (error) {
      this.logger.error(`Failed to delete invoice: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Transaction-related NATS patterns
  @MessagePattern('transaction.findAll')
  async findAllTransactions(@Payload() data: any) {
    try {
      this.logger.log('Received transaction.findAll request:', data);
      return await this.paymentService.findAllTransactions(data);
    } catch (error) {
      this.logger.error(`Failed to get transactions: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('transaction.findOne')
  async findOneTransaction(@Payload() data: any) {
    try {
      this.logger.log('Received transaction.findOne request:', data);
      return await this.paymentService.findOneTransaction(data);
    } catch (error) {
      this.logger.error(`Failed to get transaction: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('transaction.retry')
  async retryTransaction(@Payload() data: any) {
    try {
      this.logger.log('Received transaction.retry request:', data);
      return await this.paymentService.retryTransaction(data);
    } catch (error) {
      this.logger.error(`Failed to retry transaction: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('transaction.refund')
  async refundTransaction(@Payload() data: any) {
    try {
      this.logger.log('Received transaction.refund request:', data);
      return await this.paymentService.refundTransaction(data);
    } catch (error) {
      this.logger.error(`Failed to refund transaction: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Payment Stats NATS pattern
  @MessagePattern('payment.stats')
  async getPaymentStats(@Payload() data: any) {
    try {
      this.logger.log('Received payment.stats request:', data);
      return await this.paymentService.getStats(data);
    } catch (error) {
      this.logger.error(`Failed to get payment stats: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Gateway Management NATS patterns
  @MessagePattern('gateway.findAll')
  async findAllGateways(@Payload() data: any) {
    try {
      this.logger.log('Received gateway.findAll request:', data);
      const { tenantId, hotelId } = data;
      
      // Return mock gateway configurations with multi-level support
      const mockGateways = [
        {
          id: '1',
          name: 'VNPay',
          type: 'VNPAY',
          isEnabled: true,
          isConfigured: true,
          level: hotelId ? 'HOTEL' : 'CHAIN',
          configuration: {
            merchantId: 'VNPAY_MERCHANT_001',
            apiKey: '***hidden***',
            secretKey: '***hidden***',
            environment: 'SANDBOX',
            currencies: ['VND'],
            supportedMethods: ['BANK_TRANSFER', 'CREDIT_CARD', 'QR_CODE'],
          },
          fees: {
            percentage: 2.5,
            fixedAmount: '5000',
            minimumFee: '1000',
            maximumFee: '50000',
          },
          statistics: {
            totalTransactions: 1250,
            successfulTransactions: 1188,
            successRate: 95.04,
            totalVolume: '125000000',
            monthlyVolume: '45000000',
          },
          status: 'ACTIVE',
          lastTestedAt: new Date().toISOString(),
        },
        {
          id: '2',
          name: 'Stripe',
          type: 'STRIPE',
          isEnabled: true,
          isConfigured: true,
          level: 'CHAIN',
          configuration: {
            merchantId: 'acct_1234567890',
            apiKey: 'pk_test_***',
            secretKey: 'sk_test_***',
            environment: 'SANDBOX',
            currencies: ['VND', 'USD'],
            supportedMethods: ['CREDIT_CARD', 'DEBIT_CARD'],
          },
          fees: {
            percentage: 2.9,
            fixedAmount: '3000',
            minimumFee: '500',
          },
          statistics: {
            totalTransactions: 890,
            successfulTransactions: 867,
            successRate: 97.41,
            totalVolume: '89000000',
            monthlyVolume: '32000000',
          },
          status: 'ACTIVE',
          lastTestedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          id: '3',
          name: 'MoMo',
          type: 'MOMO',
          isEnabled: false,
          isConfigured: false,
          level: 'INHERITED',
          inheritedFrom: 'CHAIN',
          canOverride: true,
          configuration: {
            environment: 'SANDBOX',
            currencies: ['VND'],
            supportedMethods: ['DIGITAL_WALLET', 'QR_CODE'],
          },
          fees: {
            percentage: 2.0,
            fixedAmount: '2000',
            minimumFee: '1000',
          },
          statistics: {
            totalTransactions: 0,
            successfulTransactions: 0,
            successRate: 0,
            totalVolume: '0',
            monthlyVolume: '0',
          },
          status: 'INACTIVE',
        },
        {
          id: '4',
          name: 'OnePay',
          type: 'ONEPAY',
          isEnabled: true,
          isConfigured: true,
          level: hotelId ? 'HOTEL' : 'CHAIN',
          isOverridden: !!hotelId,
          configuration: {
            merchantId: 'ONEPAY_MERCHANT_001',
            apiKey: 'op_test_***',
            environment: 'PRODUCTION',
            currencies: ['VND'],
            supportedMethods: ['CREDIT_CARD', 'DEBIT_CARD'],
          },
          fees: {
            percentage: 2.8,
            fixedAmount: '4000',
            minimumFee: '1500',
            maximumFee: '100000',
          },
          statistics: {
            totalTransactions: 567,
            successfulTransactions: 532,
            successRate: 93.83,
            totalVolume: '67000000',
            monthlyVolume: '25000000',
          },
          status: 'ACTIVE',
          lastTestedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ];

      return {
        success: true,
        data: mockGateways
      };
    } catch (error) {
      this.logger.error(`Failed to get gateways: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('gateway.findHotel')
  async findHotelGateways(@Payload() data: any) {
    try {
      this.logger.log('Received gateway.findHotel request:', data);
      const { tenantId, hotelId } = data;
      
      // Return mock hotel-level gateway configurations
      const mockHotelGateways = [
        {
          id: '1',
          name: 'VNPay Hotel Config',
          type: 'VNPAY',
          isEnabled: true,
          isConfigured: true,
          level: 'HOTEL',
          isOverridden: true,
          configuration: {
            merchantId: 'VNPAY_HOTEL_001',
            environment: 'PRODUCTION',
            currencies: ['VND'],
            supportedMethods: ['BANK_TRANSFER', 'CREDIT_CARD', 'QR_CODE'],
            webhook: `http://webhook-gateway:3000/webhooks/vnpay/${tenantId}/${hotelId}`,
          },
          fees: {
            percentage: 2.4,
            fixedAmount: '4500',
            minimumFee: '1200',
            maximumFee: '45000',
          },
          statistics: {
            totalTransactions: 1250,
            successfulTransactions: 1188,
            successRate: 95.04,
            totalVolume: '125000000',
            monthlyVolume: '45000000',
          },
          webhookUrls: {
            primary: `http://webhook-gateway:3000/webhooks/vnpay/${tenantId}/${hotelId}`,
            legacy: `http://webhook-gateway:3000/webhooks/vnpay?tenantId=${tenantId}&hotelId=${hotelId}`,
          },
          status: 'ACTIVE',
          lastTestedAt: new Date().toISOString(),
        },
        {
          id: '2',
          name: 'Stripe',
          type: 'STRIPE',
          isEnabled: true,
          isConfigured: true,
          level: 'INHERITED',
          inheritedFrom: 'CHAIN',
          canOverride: true,
          configuration: {
            merchantId: 'acct_chain_123',
            environment: 'PRODUCTION',
            currencies: ['VND', 'USD'],
            supportedMethods: ['CREDIT_CARD', 'DEBIT_CARD'],
            webhook: `http://webhook-gateway:3000/webhooks/stripe/${tenantId}/${hotelId}`,
          },
          fees: {
            percentage: 2.7,
            fixedAmount: '2500',
            minimumFee: '500',
          },
          statistics: {
            totalTransactions: 890,
            successfulTransactions: 867,
            successRate: 97.41,
            totalVolume: '89000000',
            monthlyVolume: '32000000',
          },
          webhookUrls: {
            primary: `http://webhook-gateway:3000/webhooks/stripe/${tenantId}/${hotelId}`,
            legacy: `http://webhook-gateway:3000/webhooks/stripe?tenantId=${tenantId}&hotelId=${hotelId}`,
          },
          status: 'ACTIVE',
          lastTestedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        },
      ];

      return {
        success: true,
        data: mockHotelGateways
      };
    } catch (error) {
      this.logger.error(`Failed to get hotel gateways: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('gateway.findChain')
  async findChainGateways(@Payload() data: any) {
    try {
      this.logger.log('Received gateway.findChain request:', data);
      const { tenantId, chainId } = data;
      
      // Return mock chain-level gateway configurations
      const mockChainGateways = [
        {
          id: '1',
          name: 'VNPay Chain Config',
          type: 'VNPAY',
          isEnabled: true,
          isConfigured: true,
          level: 'CHAIN',
          configuration: {
            merchantId: 'VNPAY_CHAIN_001',
            environment: 'PRODUCTION',
            currencies: ['VND'],
            supportedMethods: ['BANK_TRANSFER', 'CREDIT_CARD', 'QR_CODE'],
          },
          fees: {
            percentage: 2.3,
            fixedAmount: '4000',
            minimumFee: '1000',
          },
          statistics: {
            totalTransactions: 5000,
            successfulTransactions: 4750,
            successRate: 95.0,
            totalVolume: '500000000',
            monthlyVolume: '150000000',
          },
          status: 'ACTIVE',
        },
        {
          id: '2',
          name: 'Stripe Chain Config',
          type: 'STRIPE',
          isEnabled: true,
          isConfigured: true,
          level: 'CHAIN',
          configuration: {
            merchantId: 'acct_chain_123',
            environment: 'PRODUCTION',
            currencies: ['VND', 'USD', 'EUR'],
            supportedMethods: ['CREDIT_CARD', 'DEBIT_CARD'],
          },
          fees: {
            percentage: 2.7,
            fixedAmount: '2500',
            minimumFee: '500',
          },
          statistics: {
            totalTransactions: 3500,
            successfulTransactions: 3395,
            successRate: 97.0,
            totalVolume: '350000000',
            monthlyVolume: '120000000',
          },
          status: 'ACTIVE',
        },
      ];

      return {
        success: true,
        data: mockChainGateways
      };
    } catch (error) {
      this.logger.error(`Failed to get chain gateways: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('gateway.update')
  async updateGateway(@Payload() data: any) {
    try {
      this.logger.log('Received gateway.update request:', data);
      // Mock update response
      return {
        success: true,
        data: {
          id: data.id,
          ...data,
          updatedAt: new Date().toISOString()
        }
      };
    } catch (error) {
      this.logger.error(`Failed to update gateway: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('gateway.test')
  async testGateway(@Payload() data: any) {
    try {
      this.logger.log('Received gateway.test request:', data);
      // Mock test response
      return {
        success: true,
        data: {
          id: data.id,
          testStatus: 'SUCCESS',
          testAmount: data.amount,
          testCurrency: data.currency,
          testedAt: new Date().toISOString(),
          message: 'Gateway test completed successfully'
        }
      };
    } catch (error) {
      this.logger.error(`Failed to test gateway: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Settings NATS patterns
  @MessagePattern('settings.find')
  async findSettings(@Payload() data: any) {
    try {
      this.logger.log('Received settings.find request:', data);
      // Mock settings response
      return {
        success: true,
        data: {
          tenantId: data.tenantId,
          autoCapture: true,
          defaultCurrency: 'VND',
          allowedCurrencies: ['VND', 'USD'],
          paymentMethods: ['CARD', 'BANK_TRANSFER', 'CASH'],
          webhookUrl: 'https://example.com/webhook',
          updatedAt: '2025-01-01T00:00:00Z'
        }
      };
    } catch (error) {
      this.logger.error(`Failed to get settings: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @MessagePattern('settings.update')
  async updateSettings(@Payload() data: any) {
    try {
      this.logger.log('Received settings.update request:', data);
      // Mock update response
      return {
        success: true,
        data: {
          ...data,
          updatedAt: new Date().toISOString()
        }
      };
    } catch (error) {
      this.logger.error(`Failed to update settings: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Private methods for Stripe webhook processing
  private async handleStripePaymentSuccess(paymentIntent: any, tenantId?: string, hotelId?: string) {
    const transactionId = paymentIntent.metadata?.transactionId;
    if (!transactionId) {
      this.logger.error('No transaction ID found in Stripe payment intent metadata');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      const payments = await this.paymentService.findByBookingId(transactionId, tenantId || '');
      
      if (payments.length === 0) {
        this.logger.error(`Payment not found for Stripe transaction ${transactionId}`);
        return { success: false, error: 'Payment not found' };
      }

      const payment = payments[0];
      
      const updatedPayment = await this.paymentService.updateStatus(
        payment.id,
        PaymentStatus.COMPLETED,
        tenantId || ''
      );

      this.logger.log(`Stripe payment success processed for transaction ${transactionId}`, {
        paymentId: payment.id,
        tenantId,
        hotelId
      });

      return {
        success: true,
        payment: updatedPayment,
        transactionId
      };
    } catch (error) {
      this.logger.error(`Error processing Stripe payment success: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleStripePaymentFailure(paymentIntent: any, tenantId?: string, hotelId?: string) {
    const transactionId = paymentIntent.metadata?.transactionId;
    if (!transactionId) {
      this.logger.error('No transaction ID found in Stripe payment intent metadata');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      const payments = await this.paymentService.findByBookingId(transactionId, tenantId || '');
      
      if (payments.length === 0) {
        this.logger.error(`Payment not found for Stripe transaction ${transactionId}`);
        return { success: false, error: 'Payment not found' };
      }

      const payment = payments[0];
      
      const updatedPayment = await this.paymentService.updateStatus(
        payment.id,
        PaymentStatus.FAILED,
        tenantId || ''
      );

      this.logger.log(`Stripe payment failure processed for transaction ${transactionId}`, {
        paymentId: payment.id,
        errorMessage: paymentIntent.last_payment_error?.message,
        tenantId,
        hotelId
      });

      return {
        success: true,
        payment: updatedPayment,
        transactionId
      };
    } catch (error) {
      this.logger.error(`Error processing Stripe payment failure: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  private async handleStripeRefund(charge: any, tenantId?: string, hotelId?: string) {
    const transactionId = charge.metadata?.transactionId;
    if (!transactionId) {
      this.logger.error('No transaction ID found in Stripe charge metadata');
      return { success: false, error: 'No transaction ID found' };
    }

    try {
      const payments = await this.paymentService.findByBookingId(transactionId, tenantId || '');
      
      if (payments.length === 0) {
        this.logger.error(`Payment not found for Stripe transaction ${transactionId}`);
        return { success: false, error: 'Payment not found' };
      }

      const payment = payments[0];
      
      const updatedPayment = await this.paymentService.updateStatus(
        payment.id,
        PaymentStatus.REFUNDED,
        tenantId || ''
      );

      this.logger.log(`Stripe refund processed for transaction ${transactionId}`, {
        paymentId: payment.id,
        tenantId,
        hotelId
      });

      return {
        success: true,
        payment: updatedPayment,
        transactionId
      };
    } catch (error) {
      this.logger.error(`Error processing Stripe refund: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}