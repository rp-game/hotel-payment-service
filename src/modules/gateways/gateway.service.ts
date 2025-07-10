import { Injectable, Logger } from '@nestjs/common';
import { SettingsService } from '../settings/settings.service';
import { StripeGatewayService } from './stripe-gateway.service';
import { VNPayGatewayService } from './vnpay-gateway.service';
import { OnePayGatewayService } from './onepay-gateway.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

// Define interfaces for payment processing
export interface PaymentRequest {
  amount: number;
  currency: string;
  description: string;
  metadata: Record<string, any>;
  returnUrl?: string;
  paymentMethod: PaymentMethod;
}

export interface PaymentResponse {
  success: boolean;
  transactionId?: string;
  status: PaymentStatus;
  redirectUrl?: string;
  errorMessage?: string;
  gatewayResponse?: Record<string, any>;
}

export interface RefundRequest {
  transactionId: string;
  amount: number;
  reason?: string;
}

export interface RefundResponse {
  success: boolean;
  refundId?: string;
  status: PaymentStatus;
  errorMessage?: string;
  gatewayResponse?: Record<string, any>;
}

@Injectable()
export class GatewayService {
  private readonly logger = new Logger(GatewayService.name);

  constructor(
    private readonly settingsService: SettingsService,
    private readonly stripeGatewayService: StripeGatewayService,
    private readonly vnpayGatewayService: VNPayGatewayService,
    private readonly onePayGatewayService: OnePayGatewayService,
  ) {}

  async processPayment(
    gatewayType: PaymentGateway,
    tenantId: string,
    hotelId: string,
    paymentRequest: PaymentRequest,
  ): Promise<PaymentResponse> {
    try {
      // Get gateway settings
      const settings = await this.settingsService.findByGateway(gatewayType, tenantId, hotelId);
      
      if (!settings) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `Payment gateway ${gatewayType} not configured for tenant ${tenantId} and hotel ${hotelId}`,
        };
      }
      
      if (!settings.isActive) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `Payment gateway ${gatewayType} is not active`,
        };
      }

      // Process payment based on gateway type
      switch (gatewayType) {
        case PaymentGateway.STRIPE:
          return this.stripeGatewayService.processPayment(settings, paymentRequest);
        case PaymentGateway.ONEPAY:
          return this.onePayGatewayService.processPayment(settings, paymentRequest);
        case PaymentGateway.VNPAY:
          return this.vnpayGatewayService.processPayment(settings, paymentRequest);
        default:
          return {
            success: false,
            status: PaymentStatus.FAILED,
            errorMessage: `Unsupported payment gateway: ${gatewayType}`,
          };
      }
    } catch (error) {
      this.logger.error(`Error processing payment: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Payment processing error: ${error.message}`,
      };
    }
  }

  async processRefund(
    gatewayType: PaymentGateway,
    tenantId: string,
    hotelId: string,
    refundRequest: RefundRequest,
  ): Promise<RefundResponse> {
    try {
      // Get gateway settings
      const settings = await this.settingsService.findByGateway(gatewayType, tenantId, hotelId);
      
      if (!settings) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `Payment gateway ${gatewayType} not configured for tenant ${tenantId} and hotel ${hotelId}`,
        };
      }
      
      if (!settings.isActive) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `Payment gateway ${gatewayType} is not active`,
        };
      }

      // Process refund based on gateway type
      switch (gatewayType) {
        case PaymentGateway.STRIPE:
          return this.stripeGatewayService.processRefund(settings, refundRequest);
        case PaymentGateway.ONEPAY:
          return this.onePayGatewayService.processRefund(settings, refundRequest);
        case PaymentGateway.VNPAY:
          return this.vnpayGatewayService.processRefund(settings, refundRequest);
        default:
          return {
            success: false,
            status: PaymentStatus.FAILED,
            errorMessage: `Unsupported payment gateway: ${gatewayType}`,
          };
      }
    } catch (error) {
      this.logger.error(`Error processing refund: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Refund processing error: ${error.message}`,
      };
    }
  }

  async verifyPayment(
    gatewayType: PaymentGateway,
    tenantId: string,
    hotelId: string,
    transactionId: string,
    gatewayParams: Record<string, any>,
  ): Promise<PaymentResponse> {
    try {
      // Get gateway settings
      const settings = await this.settingsService.findByGateway(gatewayType, tenantId, hotelId);
      
      if (!settings) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `Payment gateway ${gatewayType} not configured for tenant ${tenantId} and hotel ${hotelId}`,
        };
      }

      // Verify payment based on gateway type
      switch (gatewayType) {
        case PaymentGateway.STRIPE:
          return this.stripeGatewayService.verifyPayment(settings, transactionId, gatewayParams);
        case PaymentGateway.ONEPAY:
          return this.onePayGatewayService.verifyPayment(settings, transactionId, gatewayParams);
        case PaymentGateway.VNPAY:
          return this.vnpayGatewayService.verifyPayment(settings, transactionId, gatewayParams);
        default:
          return {
            success: false,
            status: PaymentStatus.FAILED,
            errorMessage: `Unsupported payment gateway: ${gatewayType}`,
          };
      }
    } catch (error) {
      this.logger.error(`Error verifying payment: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `Payment verification error: ${error.message}`,
      };
    }
  }

  // Payment gateway methods are now handled by their respective services:
  // - StripeGatewayService for Stripe payments
  // - VNPayGatewayService for VNPay payments  
  // - OnePayGatewayService for OnePay payments
}
