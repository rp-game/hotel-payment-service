import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PaymentsService } from '../payments/payments.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { SettingsService } from '../settings/settings.service';
import { GatewayService } from '../gateways/gateway.service';

@Controller()
export class PaymentNatsController {
  private readonly logger = new Logger(PaymentNatsController.name);

  constructor(
    private readonly paymentService: PaymentsService,
    private readonly settingsService: SettingsService,
    private readonly gatewayService: GatewayService,
  ) {}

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
    amountVND: number;
    bankCode: string;
    transactionNo?: string;
    paymentDate?: string;
    orderInfo?: string;
    isPaymentSuccessful: boolean;
    webhookData: any;
    tenantId: string;
    hotelId: string;
    timestamp: string;
    signatureVerified: boolean;
  }) {
    try {
      this.logger.log(`Processing VNPay webhook via NATS for transaction ${data.transactionId}`, {
        responseCode: data.responseCode,
        amount: data.amountVND,
        isSuccess: data.isPaymentSuccessful
      });

      // Step 1: Validate webhook signature verification
      if (!data.signatureVerified) {
        this.logger.error(`VNPay webhook signature not verified for transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Signature verification failed',
          transactionId: data.transactionId
        };
      }

      // Step 2: Find payment record by transaction ID
      const payments = await this.paymentService.findByBookingId(data.transactionId, data.tenantId);
      
      if (payments.length === 0) {
        this.logger.error(`Payment not found for VNPay transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Payment not found',
          transactionId: data.transactionId
        };
      }

      const payment = payments[0];
      
      // Step 3: Validate payment amount matches webhook data
      const expectedAmount = Math.round(payment.amount * 100) / 100; // Ensure precision
      if (Math.abs(expectedAmount - data.amountVND) > 0.01) {
        this.logger.error(`Amount mismatch for VNPay transaction ${data.transactionId}`, {
          expected: expectedAmount,
          received: data.amountVND
        });
        return {
          success: false,
          error: 'Payment amount mismatch',
          transactionId: data.transactionId
        };
      }
      
      // Step 4: Check for duplicate processing
      if (payment.status === PaymentStatus.COMPLETED && data.isPaymentSuccessful) {
        this.logger.warn(`VNPay payment ${payment.id} already processed successfully`);
        return {
          success: true,
          paymentId: payment.id,
          status: PaymentStatus.COMPLETED,
          transactionId: data.transactionId,
          message: 'Payment already processed successfully'
        };
      }
      
      // Step 5: Update payment status based on VNPay response
      const newStatus = data.isPaymentSuccessful ? PaymentStatus.COMPLETED : PaymentStatus.FAILED;
      
      const updatedPayment = await this.paymentService.updateStatus(
        payment.id,
        newStatus,
        data.tenantId
      );

      // Step 6: Update gateway transaction details for successful payments
      if (data.isPaymentSuccessful) {
        const updateData = {
          gatewayTransactionId: data.transactionNo || data.transactionId,
          paidAt: new Date(),
          gatewayResponse: {
            vnp_ResponseCode: data.responseCode,
            vnp_TransactionNo: data.transactionNo,
            vnp_BankCode: data.bankCode,
            vnp_PayDate: data.paymentDate,
            vnp_OrderInfo: data.orderInfo,
            processedAt: new Date().toISOString()
          }
        };
        
        await this.paymentService.update(payment.id, updateData, data.tenantId);
        
        this.logger.log(`VNPay payment ${payment.id} completed successfully`, {
          transactionId: data.transactionId,
          gatewayTransactionId: data.transactionNo,
          amount: data.amountVND
        });
      } else {
        this.logger.warn(`VNPay payment ${payment.id} failed`, {
          transactionId: data.transactionId,
          responseCode: data.responseCode,
          amount: data.amountVND
        });
      }
      
      return {
        success: true,
        paymentId: payment.id,
        status: newStatus,
        transactionId: data.transactionId,
        gatewayTransactionId: data.transactionNo,
        message: `VNPay payment ${newStatus.toLowerCase()} successfully`
      };
    } catch (error) {
      this.logger.error(`Failed to process VNPay webhook: ${error.message}`, {
        transactionId: data.transactionId,
        error: error.stack
      });
      return {
        success: false,
        error: error.message,
        transactionId: data.transactionId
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
    amountVND: number;
    transactionNo?: string;
    authCode?: string;
    card?: string;
    receiptNo?: string;
    isPaymentSuccessful: boolean;
    webhookData: any;
    tenantId: string;
    hotelId: string;
    timestamp: string;
    signatureVerified: boolean;
  }) {
    try {
      this.logger.log(`Processing OnePay webhook via NATS for transaction ${data.transactionId}`, {
        responseCode: data.responseCode,
        amount: data.amountVND,
        isSuccess: data.isPaymentSuccessful
      });

      // Step 1: Validate webhook signature verification
      if (!data.signatureVerified) {
        this.logger.error(`OnePay webhook signature not verified for transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Signature verification failed',
          transactionId: data.transactionId
        };
      }

      // Step 2: Find payment record by transaction ID
      const payments = await this.paymentService.findByBookingId(data.transactionId, data.tenantId);
      
      if (payments.length === 0) {
        this.logger.error(`Payment not found for OnePay transaction ${data.transactionId}`);
        return {
          success: false,
          error: 'Payment not found',
          transactionId: data.transactionId
        };
      }

      const payment = payments[0];
      
      // Step 3: Validate payment amount matches webhook data
      const expectedAmount = Math.round(payment.amount * 100) / 100; // Ensure precision
      if (Math.abs(expectedAmount - data.amountVND) > 0.01) {
        this.logger.error(`Amount mismatch for OnePay transaction ${data.transactionId}`, {
          expected: expectedAmount,
          received: data.amountVND
        });
        return {
          success: false,
          error: 'Payment amount mismatch',
          transactionId: data.transactionId
        };
      }
      
      // Step 4: Check for duplicate processing
      if (payment.status === PaymentStatus.COMPLETED && data.isPaymentSuccessful) {
        this.logger.warn(`OnePay payment ${payment.id} already processed successfully`);
        return {
          success: true,
          paymentId: payment.id,
          status: PaymentStatus.COMPLETED,
          transactionId: data.transactionId,
          message: 'Payment already processed successfully'
        };
      }
      
      // Step 5: Update payment status based on OnePay response
      const newStatus = data.isPaymentSuccessful ? PaymentStatus.COMPLETED : PaymentStatus.FAILED;
      
      const updatedPayment = await this.paymentService.updateStatus(
        payment.id,
        newStatus,
        data.tenantId
      );

      // Step 6: Update gateway transaction details for successful payments
      if (data.isPaymentSuccessful) {
        const updateData = {
          gatewayTransactionId: data.transactionNo || data.transactionId,
          paidAt: new Date(),
          gatewayResponse: {
            vpc_TxnResponseCode: data.responseCode,
            vpc_TransactionNo: data.transactionNo,
            vpc_AuthCode: data.authCode,
            vpc_Card: data.card,
            vpc_ReceiptNo: data.receiptNo,
            vpc_MerchTxnRef: data.transactionId,
            processedAt: new Date().toISOString()
          }
        };
        
        await this.paymentService.update(payment.id, updateData, data.tenantId);
        
        this.logger.log(`OnePay payment ${payment.id} completed successfully`, {
          transactionId: data.transactionId,
          gatewayTransactionId: data.transactionNo,
          amount: data.amountVND,
          card: data.card
        });
      } else {
        this.logger.warn(`OnePay payment ${payment.id} failed`, {
          transactionId: data.transactionId,
          responseCode: data.responseCode,
          amount: data.amountVND
        });
      }
      
      return {
        success: true,
        paymentId: payment.id,
        status: newStatus,
        transactionId: data.transactionId,
        gatewayTransactionId: data.transactionNo,
        message: `OnePay payment ${newStatus.toLowerCase()} successfully`
      };
    } catch (error) {
      this.logger.error(`Failed to process OnePay webhook: ${error.message}`, {
        transactionId: data.transactionId,
        error: error.stack
      });
      return {
        success: false,
        error: error.message,
        transactionId: data.transactionId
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
      
      // Get all payment settings (configured gateways) from database
      const configuredGateways = await this.settingsService.findAll(tenantId, hotelId);
      
      // Define all available gateway types
      const availableGatewayTypes = [
        {
          type: 'VNPAY',
          name: 'VNPay',
          defaultConfig: {
            environment: 'SANDBOX',
            currencies: ['VND'],
            supportedMethods: ['BANK_TRANSFER', 'CREDIT_CARD', 'QR_CODE'],
          },
          defaultFees: { percentage: 2.5, fixedAmount: '5000', minimumFee: '1000' },
        },
        {
          type: 'STRIPE',
          name: 'Stripe',
          defaultConfig: {
            environment: 'SANDBOX',
            currencies: ['VND', 'USD'],
            supportedMethods: ['CREDIT_CARD', 'DEBIT_CARD'],
          },
          defaultFees: { percentage: 2.9, fixedAmount: '3000', minimumFee: '500' },
        },
        {
          type: 'MOMO',
          name: 'MoMo',
          defaultConfig: {
            environment: 'SANDBOX',
            currencies: ['VND'],
            supportedMethods: ['DIGITAL_WALLET', 'QR_CODE'],
          },
          defaultFees: { percentage: 2.0, fixedAmount: '2000', minimumFee: '1000' },
        },
        {
          type: 'ONEPAY',
          name: 'OnePay',
          defaultConfig: {
            environment: 'SANDBOX',
            currencies: ['VND'],
            supportedMethods: ['CREDIT_CARD', 'DEBIT_CARD'],
          },
          defaultFees: { percentage: 2.8, fixedAmount: '4000', minimumFee: '1500' },
        },
      ];

      // Create map of configured gateways by type
      const configuredGatewayMap = new Map();
      configuredGateways.forEach(gateway => {
        configuredGatewayMap.set(gateway.gatewayType, gateway);
      });

      // Build final gateway list - merge configured with defaults
      const finalGateways = availableGatewayTypes.map(availableGateway => {
        const configuredGateway = configuredGatewayMap.get(availableGateway.type);
        
        if (configuredGateway) {
          // Use actual configured gateway data from database
          return {
            id: configuredGateway.id,
            name: availableGateway.name,
            type: availableGateway.type,
            isEnabled: configuredGateway.isActive,
            isConfigured: !!(configuredGateway.merchantId && configuredGateway.apiKey && configuredGateway.secretKey),
            level: hotelId ? 'HOTEL' : 'CHAIN',
            configuration: {
              merchantId: configuredGateway.merchantId,
              apiKey: configuredGateway.apiKey ? '***hidden***' : '',
              secretKey: configuredGateway.secretKey ? '***hidden***' : '',
              webhook: configuredGateway.webhookUrl,
              environment: configuredGateway.configuration?.environment || availableGateway.defaultConfig.environment,
              currencies: configuredGateway.configuration?.currencies || availableGateway.defaultConfig.currencies,
              supportedMethods: configuredGateway.paymentMethods || availableGateway.defaultConfig.supportedMethods,
            },
            fees: {
              percentage: configuredGateway.configuration?.feePercentage || availableGateway.defaultFees.percentage,
              fixedAmount: configuredGateway.configuration?.fixedAmount || availableGateway.defaultFees.fixedAmount,
              minimumFee: configuredGateway.configuration?.minimumFee || availableGateway.defaultFees.minimumFee,
              maximumFee: configuredGateway.configuration?.maximumFee,
            },
            statistics: {
              totalTransactions: 0, // TODO: Calculate from actual transaction data
              successfulTransactions: 0,
              successRate: 0,
              totalVolume: '0',
              monthlyVolume: '0',
            },
            lastTestedAt: configuredGateway.configuration?.lastTestedAt,
            status: configuredGateway.isActive ? 'ACTIVE' : 'INACTIVE',
          };
        } else {
          // Return unconfigured gateway with default values
          return {
            id: `${availableGateway.type.toLowerCase()}-default`,
            name: availableGateway.name,
            type: availableGateway.type,
            isEnabled: false,
            isConfigured: false,
            level: hotelId ? 'HOTEL' : 'CHAIN',
            configuration: {
              ...availableGateway.defaultConfig,
            },
            fees: {
              ...availableGateway.defaultFees,
            },
            statistics: {
              totalTransactions: 0,
              successfulTransactions: 0,
              successRate: 0,
              totalVolume: '0',
              monthlyVolume: '0',
            },
            status: 'INACTIVE',
          };
        }
      });

      return {
        success: true,
        data: finalGateways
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
      
      // Use the same logic as findAllGateways but specifically for hotel context
      return await this.findAllGateways({ tenantId, hotelId });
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
      
      // Use the same logic as findAllGateways but for chain context (without hotelId)
      return await this.findAllGateways({ tenantId });
    } catch (error) {
      this.logger.error(`Failed to get chain gateways: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }


  @MessagePattern('gateway.updateHotel')
  async updateHotelGateway(@Payload() data: any) {
    try {
      this.logger.log('Received gateway.updateHotel request:', data);
      const { gatewayId, tenantId, hotelId, isEnabled, configuration, fees, ...updateData } = data;
      
      // Check if this is a default gateway (needs to be created)
      if (gatewayId && gatewayId.includes('-default')) {
        // Extract gateway type from default ID
        const gatewayTypeMap = {
          'vnpay-default': PaymentGateway.VNPAY,
          'stripe-default': PaymentGateway.STRIPE,
          'momo-default': PaymentGateway.MOMO,
          'onepay-default': PaymentGateway.ONEPAY,
        };
        
        const gatewayType = gatewayTypeMap[gatewayId];
        if (!gatewayType) {
          throw new Error(`Unknown gateway type: ${gatewayId}`);
        }
        
        const createData = {
          tenantId,
          hotelId,
          gatewayType,
          isActive: isEnabled || false,
          merchantId: configuration?.merchantId,
          apiKey: configuration?.apiKey,
          secretKey: configuration?.secretKey,
          webhookUrl: configuration?.webhook,
          currency: 'VND',
          paymentMethods: configuration?.supportedMethods || [],
          configuration: {
            environment: configuration?.environment || 'SANDBOX',
            currencies: configuration?.currencies || ['VND'],
            feePercentage: fees?.percentage,
            fixedAmount: fees?.fixedAmount,
            minimumFee: fees?.minimumFee,
            maximumFee: fees?.maximumFee,
            lastUpdatedAt: new Date().toISOString(),
          },
        };

        const gateway = await this.settingsService.create(createData);
        
        return {
          success: true,
          data: {
            id: gateway.id,
            level: 'HOTEL',
            hotelId,
            tenantId,
            isEnabled: gateway.isActive,
            configuration: {
              merchantId: gateway.merchantId,
              apiKey: gateway.apiKey ? '***hidden***' : '',
              secretKey: gateway.secretKey ? '***hidden***' : '',
              webhook: gateway.webhookUrl,
              environment: gateway.configuration?.environment,
              currencies: gateway.configuration?.currencies,
              supportedMethods: gateway.paymentMethods,
            },
            fees: {
              percentage: gateway.configuration?.feePercentage,
              fixedAmount: gateway.configuration?.fixedAmount,
              minimumFee: gateway.configuration?.minimumFee,
              maximumFee: gateway.configuration?.maximumFee,
            },
            updatedAt: gateway.updatedAt,
            message: 'Hotel gateway configuration created successfully',
          },
        };
      } else {
        // Update existing gateway
        const updatePayload = {
          isActive: isEnabled,
          merchantId: configuration?.merchantId,
          apiKey: configuration?.apiKey,
          secretKey: configuration?.secretKey,
          webhookUrl: configuration?.webhook,
          paymentMethods: configuration?.supportedMethods,
          configuration: {
            environment: configuration?.environment,
            currencies: configuration?.currencies,
            feePercentage: fees?.percentage,
            fixedAmount: fees?.fixedAmount,
            minimumFee: fees?.minimumFee,
            maximumFee: fees?.maximumFee,
            lastUpdatedAt: new Date().toISOString(),
          },
        };

        const gateway = await this.settingsService.update(gatewayId, tenantId, updatePayload);
        
        return {
          success: true,
          data: {
            id: gateway.id,
            level: 'HOTEL',
            hotelId,
            tenantId,
            isEnabled: gateway.isActive,
            configuration: {
              merchantId: gateway.merchantId,
              apiKey: gateway.apiKey ? '***hidden***' : '',
              secretKey: gateway.secretKey ? '***hidden***' : '',
              webhook: gateway.webhookUrl,
              environment: gateway.configuration?.environment,
              currencies: gateway.configuration?.currencies,
              supportedMethods: gateway.paymentMethods,
            },
            fees: {
              percentage: gateway.configuration?.feePercentage,
              fixedAmount: gateway.configuration?.fixedAmount,
              minimumFee: gateway.configuration?.minimumFee,
              maximumFee: gateway.configuration?.maximumFee,
            },
            updatedAt: gateway.updatedAt,
            message: 'Hotel gateway configuration updated successfully',
          },
        };
      }
    } catch (error) {
      this.logger.error('Error updating hotel gateway:', error);
      return { success: false, error: error.message };
    }
  }

  @MessagePattern('gateway.updateChain')
  async updateChainGateway(@Payload() data: any) {
    try {
      this.logger.log('Received gateway.updateChain request:', data);
      const { gatewayId, tenantId, chainId, isEnabled, configuration, fees, ...updateData } = data;
      
      // Check if this is a default gateway (needs to be created)
      if (gatewayId && gatewayId.includes('-default')) {
        // Extract gateway type from default ID
        const gatewayTypeMap = {
          'vnpay-default': PaymentGateway.VNPAY,
          'stripe-default': PaymentGateway.STRIPE,
          'momo-default': PaymentGateway.MOMO,
          'onepay-default': PaymentGateway.ONEPAY,
        };
        
        const gatewayType = gatewayTypeMap[gatewayId];
        if (!gatewayType) {
          throw new Error(`Unknown gateway type: ${gatewayId}`);
        }
        
        const createData = {
          tenantId,
          hotelId: undefined, // Chain level has no specific hotel
          gatewayType,
          isActive: isEnabled || false,
          merchantId: configuration?.merchantId,
          apiKey: configuration?.apiKey,
          secretKey: configuration?.secretKey,
          webhookUrl: configuration?.webhook,
          currency: 'VND',
          paymentMethods: configuration?.supportedMethods || [],
          configuration: {
            environment: configuration?.environment || 'SANDBOX',
            currencies: configuration?.currencies || ['VND'],
            feePercentage: fees?.percentage,
            fixedAmount: fees?.fixedAmount,
            minimumFee: fees?.minimumFee,
            maximumFee: fees?.maximumFee,
            lastUpdatedAt: new Date().toISOString(),
          },
        };

        const gateway = await this.settingsService.create(createData);
        
        return {
          success: true,
          data: {
            id: gateway.id,
            level: 'CHAIN',
            chainId,
            tenantId,
            isEnabled: gateway.isActive,
            configuration: {
              merchantId: gateway.merchantId,
              apiKey: gateway.apiKey ? '***hidden***' : '',
              secretKey: gateway.secretKey ? '***hidden***' : '',
              webhook: gateway.webhookUrl,
              environment: gateway.configuration?.environment,
              currencies: gateway.configuration?.currencies,
              supportedMethods: gateway.paymentMethods,
            },
            fees: {
              percentage: gateway.configuration?.feePercentage,
              fixedAmount: gateway.configuration?.fixedAmount,
              minimumFee: gateway.configuration?.minimumFee,
              maximumFee: gateway.configuration?.maximumFee,
            },
            updatedAt: gateway.updatedAt,
            message: 'Chain gateway configuration created successfully',
          },
        };
      } else {
        // Update existing gateway
        const updatePayload = {
          isActive: isEnabled,
          merchantId: configuration?.merchantId,
          apiKey: configuration?.apiKey,
          secretKey: configuration?.secretKey,
          webhookUrl: configuration?.webhook,
          paymentMethods: configuration?.supportedMethods,
          configuration: {
            environment: configuration?.environment,
            currencies: configuration?.currencies,
            feePercentage: fees?.percentage,
            fixedAmount: fees?.fixedAmount,
            minimumFee: fees?.minimumFee,
            maximumFee: fees?.maximumFee,
            lastUpdatedAt: new Date().toISOString(),
          },
        };

        const gateway = await this.settingsService.update(gatewayId, tenantId, updatePayload);
        
        return {
          success: true,
          data: {
            id: gateway.id,
            level: 'CHAIN',
            chainId,
            tenantId,
            isEnabled: gateway.isActive,
            configuration: {
              merchantId: gateway.merchantId,
              apiKey: gateway.apiKey ? '***hidden***' : '',
              secretKey: gateway.secretKey ? '***hidden***' : '',
              webhook: gateway.webhookUrl,
              environment: gateway.configuration?.environment,
              currencies: gateway.configuration?.currencies,
              supportedMethods: gateway.paymentMethods,
            },
            fees: {
              percentage: gateway.configuration?.feePercentage,
              fixedAmount: gateway.configuration?.fixedAmount,
              minimumFee: gateway.configuration?.minimumFee,
              maximumFee: gateway.configuration?.maximumFee,
            },
            updatedAt: gateway.updatedAt,
            message: 'Chain gateway configuration updated successfully',
          },
        };
      }
    } catch (error) {
      this.logger.error('Error updating chain gateway:', error);
      return { success: false, error: error.message };
    }
  }

  @MessagePattern('gateway.test')
  async testGateway(@Payload() data: any) {
    try {
      this.logger.log('Received gateway.test request:', data);
      const { id, tenantId, hotelId, amount, currency } = data;
      
      // Cannot test default gateways
      if (id.includes('-default')) {
        throw new Error('Gateway must be configured before testing');
      }
      
      // Get gateway settings
      const gateway = await this.settingsService.findOne(id, tenantId);
      
      if (!gateway || !gateway.isActive) {
        throw new Error('Gateway not found or not active');
      }
      
      if (!gateway.merchantId || !gateway.apiKey || !gateway.secretKey) {
        throw new Error('Gateway not properly configured - missing credentials');
      }
      
      // Perform actual gateway test using the gateway service
      const testPayment = {
        amount: parseFloat(amount || '100'),
        currency: currency || 'VND',
        description: 'Gateway Test Transaction',
        metadata: { test: true },
        paymentMethod: 'TEST' as any,
      };
      
      const startTime = Date.now();
      const result = await this.gatewayService.processPayment(
        gateway.gatewayType,
        tenantId,
        hotelId || '',
        testPayment
      );
      const responseTime = Date.now() - startTime;
      
      // Update last tested time in database
      await this.settingsService.update(id, tenantId, {
        configuration: {
          ...gateway.configuration,
          lastTestedAt: new Date().toISOString(),
        },
      });
      
      return {
        success: true,
        data: {
          id,
          testStatus: result.success ? 'SUCCESS' : 'FAILED',
          testAmount: amount,
          testCurrency: currency,
          responseTime,
          status: result.status,
          transactionId: result.transactionId,
          testedAt: new Date().toISOString(),
          message: result.success ? 'Gateway test completed successfully' : result.errorMessage
        }
      };
    } catch (error) {
      this.logger.error(`Failed to test gateway: ${error.message}`, error.stack);
      return {
        success: false,
        data: {
          testStatus: 'FAILED',
          responseTime: 0,
          message: error.message
        },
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