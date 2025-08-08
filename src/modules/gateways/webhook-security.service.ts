import { Injectable, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentSetting } from '../settings/entities/payment-setting.entity';

export interface WebhookVerificationResult {
  success: boolean;
  message?: string;
  error?: string;
}

@Injectable()
export class WebhookSecurityService {
  private readonly logger = new Logger(WebhookSecurityService.name);

  /**
   * Verify webhook signature for multi-level tenant/hotel configuration
   * @param gateway Payment gateway type
   * @param webhookData The webhook payload
   * @param signature The webhook signature from headers
   * @param settings Payment settings containing secrets for verification
   * @param tenantId Tenant ID for security context
   * @param hotelId Hotel ID for security context
   * @returns Verification result
   */
  async verifyWebhookSignature(
    gateway: PaymentGateway,
    webhookData: any,
    signature: string,
    settings: PaymentSetting,
    tenantId: string,
    hotelId: string,
  ): Promise<WebhookVerificationResult> {
    try {
      // Validate tenant/hotel match with settings
      if (settings.tenantId !== tenantId || settings.hotelId !== hotelId) {
        this.logger.error(`Tenant/Hotel mismatch: expected ${settings.tenantId}/${settings.hotelId}, got ${tenantId}/${hotelId}`);
        return {
          success: false,
          error: 'Tenant/Hotel context does not match payment settings'
        };
      }

      switch (gateway) {
        case PaymentGateway.STRIPE:
          return this.verifyStripeSignature(webhookData, signature, settings.secretKey);
        case PaymentGateway.VNPAY:
          return this.verifyVNPaySignature(webhookData, signature, settings.secretKey);
        case PaymentGateway.ONEPAY:
          return this.verifyOnePaySignature(webhookData, signature, settings.secretKey);
        default:
          return {
            success: false,
            error: `Signature verification not implemented for gateway: ${gateway}`
          };
      }
    } catch (error) {
      this.logger.error(`Webhook signature verification error: ${error.message}`, error.stack);
      return {
        success: false,
        error: `Verification failed: ${error.message}`
      };
    }
  }

  /**
   * Verify Stripe webhook signature
   * @param webhookData The webhook payload
   * @param signature Stripe signature from header
   * @param secret Stripe webhook secret
   */
  private verifyStripeSignature(
    webhookData: any,
    signature: string,
    secret: string,
  ): WebhookVerificationResult {
    try {
      // Parse Stripe signature header (format: t=timestamp,v1=signature)
      const elements = signature.split(',');
      const signatureElements: { [key: string]: string } = {};
      
      elements.forEach(element => {
        const [key, value] = element.split('=');
        signatureElements[key] = value;
      });

      const timestamp = signatureElements.t;
      const v1Signature = signatureElements.v1;

      if (!timestamp || !v1Signature) {
        return {
          success: false,
          error: 'Invalid Stripe signature format'
        };
      }

      // Check timestamp tolerance (5 minutes)
      const currentTime = Math.floor(Date.now() / 1000);
      const webhookTime = parseInt(timestamp, 10);
      
      if (Math.abs(currentTime - webhookTime) > 300) {
        return {
          success: false,
          error: 'Webhook timestamp too old'
        };
      }

      // Compute expected signature
      const payload = `${timestamp}.${JSON.stringify(webhookData)}`;
      const expectedSignature = createHmac('sha256', secret)
        .update(payload, 'utf8')
        .digest('hex');

      // Use timing-safe comparison
      const signatureBuffer = Buffer.from(v1Signature, 'hex');
      const expectedBuffer = Buffer.from(expectedSignature, 'hex');
      
      if (signatureBuffer.length !== expectedBuffer.length) {
        return {
          success: false,
          error: 'Signature length mismatch'
        };
      }

      const isValid = timingSafeEqual(signatureBuffer, expectedBuffer);
      
      return {
        success: isValid,
        message: isValid ? 'Stripe signature verified' : 'Invalid Stripe signature'
      };
    } catch (error) {
      return {
        success: false,
        error: `Stripe verification failed: ${error.message}`
      };
    }
  }

  /**
   * Verify VNPay webhook signature
   * @param webhookData The webhook payload
   * @param signature VNPay signature from data
   * @param secret VNPay secret key
   */
  private verifyVNPaySignature(
    webhookData: any,
    signature: string,
    secret: string,
  ): WebhookVerificationResult {
    try {
      // VNPay uses vnp_SecureHash parameter
      const vnpSecureHash = webhookData.vnp_SecureHash || signature;
      
      if (!vnpSecureHash) {
        return {
          success: false,
          error: 'Missing VNPay secure hash'
        };
      }

      // Remove vnp_SecureHash from data for verification
      const dataForHash = { ...webhookData };
      delete dataForHash.vnp_SecureHash;

      // Sort parameters alphabetically
      const sortedKeys = Object.keys(dataForHash).sort();
      
      // Build query string
      const queryString = sortedKeys
        .filter(key => dataForHash[key] !== '' && dataForHash[key] !== null && dataForHash[key] !== undefined)
        .map(key => `${key}=${encodeURIComponent(dataForHash[key])}`)
        .join('&');

      // Compute HMAC-SHA512
      const expectedHash = createHmac('sha512', secret)
        .update(queryString, 'utf8')
        .digest('hex')
        .toUpperCase();

      const isValid = timingSafeEqual(
        Buffer.from(vnpSecureHash.toUpperCase(), 'hex'),
        Buffer.from(expectedHash, 'hex')
      );

      return {
        success: isValid,
        message: isValid ? 'VNPay signature verified' : 'Invalid VNPay signature'
      };
    } catch (error) {
      return {
        success: false,
        error: `VNPay verification failed: ${error.message}`
      };
    }
  }

  /**
   * Verify OnePay webhook signature
   * @param webhookData The webhook payload
   * @param signature OnePay signature from data
   * @param secret OnePay secret key
   */
  private verifyOnePaySignature(
    webhookData: any,
    signature: string,
    secret: string,
  ): WebhookVerificationResult {
    try {
      // OnePay uses vpc_SecureHash parameter
      const vpcSecureHash = webhookData.vpc_SecureHash || signature;
      
      if (!vpcSecureHash) {
        return {
          success: false,
          error: 'Missing OnePay secure hash'
        };
      }

      // Remove vpc_SecureHash from data for verification
      const dataForHash = { ...webhookData };
      delete dataForHash.vpc_SecureHash;

      // Sort parameters alphabetically
      const sortedKeys = Object.keys(dataForHash).sort();
      
      // Build query string
      const queryString = sortedKeys
        .filter(key => dataForHash[key] !== '' && dataForHash[key] !== null && dataForHash[key] !== undefined)
        .map(key => `${key}=${dataForHash[key]}`)
        .join('&');

      // Compute HMAC-SHA256
      const expectedHash = createHmac('sha256', secret)
        .update(queryString, 'utf8')
        .digest('hex')
        .toUpperCase();

      const isValid = timingSafeEqual(
        Buffer.from(vpcSecureHash.toUpperCase(), 'hex'),
        Buffer.from(expectedHash, 'hex')
      );

      return {
        success: isValid,
        message: isValid ? 'OnePay signature verified' : 'Invalid OnePay signature'
      };
    } catch (error) {
      return {
        success: false,
        error: `OnePay verification failed: ${error.message}`
      };
    }
  }

  /**
   * Validate webhook source and rate limiting
   * @param tenantId Tenant ID
   * @param hotelId Hotel ID
   * @param gateway Payment gateway
   * @param clientIp Client IP address
   */
  async validateWebhookSource(
    tenantId: string,
    hotelId: string,
    gateway: PaymentGateway,
    clientIp: string,
  ): Promise<WebhookVerificationResult> {
    try {
      // Basic IP validation (could be enhanced with IP whitelist per tenant/hotel)
      if (!clientIp) {
        return {
          success: false,
          error: 'Missing client IP address'
        };
      }

      // Log webhook source for security auditing
      this.logger.log(`Webhook received from IP: ${clientIp} for tenant: ${tenantId}, hotel: ${hotelId}, gateway: ${gateway}`);

      // TODO: Implement rate limiting per tenant/hotel
      // TODO: Implement IP whitelist validation per gateway
      // TODO: Implement geographic validation

      return {
        success: true,
        message: 'Webhook source validation passed'
      };
    } catch (error) {
      return {
        success: false,
        error: `Source validation failed: ${error.message}`
      };
    }
  }
}