import { Injectable, Logger } from '@nestjs/common';
import { PaymentRequest, PaymentResponse, RefundRequest, RefundResponse } from './gateway.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import * as crypto from 'crypto';
import * as querystring from 'querystring';

interface OnePayConfig {
  url: string;
  accessCode: string;
  merchantId: string;
  secureHash: string;
  version: string;
  locale: string;
  currencyCode: string;
  returnUrl: string;
  queryUrl: string;
  refundUrl: string;
}

@Injectable()
export class OnePayGatewayService {
  private readonly logger = new Logger(OnePayGatewayService.name);

  /**
   * Extract OnePay configuration from settings
   */
  private extractOnePayConfig(settings: any): OnePayConfig {
    const config = settings.gatewayConfig;
    
    return {
      url: config.url || 'https://mtf.onepay.vn/vpcpay/vpcpay.op',
      accessCode: config.accessCode,
      merchantId: config.merchantId,
      secureHash: config.secureHash,
      version: config.version || '2',
      locale: config.locale || 'vn',
      currencyCode: config.currencyCode || 'VND',
      returnUrl: config.returnUrl,
      queryUrl: config.queryUrl || 'https://mtf.onepay.vn/msp/api/v1/vpc/invoices/queries',
      refundUrl: config.refundUrl || 'https://mtf.onepay.vn/msp/api/v1/vpc/invoices/refund',
    };
  }

  /**
   * Generate secure hash for OnePay request
   */
  private generateSecureHash(params: Record<string, string>, secretKey: string): string {
    // Sort parameters by key
    const sortedKeys = Object.keys(params).sort();
    
    // Build hash data string
    const hashData = sortedKeys
      .filter(key => params[key] && params[key].length > 0)
      .map(key => `${key}=${params[key]}`)
      .join('&');

    // Generate HMAC SHA256 hash
    const hmac = crypto.createHmac('sha256', secretKey);
    hmac.update(hashData);
    return hmac.digest('hex').toUpperCase();
  }

  /**
   * Generate unique transaction reference
   */
  private generateTransactionRef(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `ONEPAY_${timestamp}_${random}`;
  }

  /**
   * Process payment through OnePay gateway
   */
  async processPayment(settings: any, paymentRequest: PaymentRequest): Promise<PaymentResponse> {
    try {
      const config = this.extractOnePayConfig(settings);
      
      // Validate required configuration
      if (!config.accessCode || !config.merchantId || !config.secureHash) {
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: 'OnePay configuration is incomplete',
        };
      }

      const vpcTxnRef = this.generateTransactionRef();
      const amount = Math.round(paymentRequest.amount * 100); // Convert to cents

      // Build OnePay parameters
      const vpcParams: Record<string, string> = {
        vpc_Version: config.version,
        vpc_Command: 'pay',
        vpc_AccessCode: config.accessCode,
        vpc_MerchTxnRef: vpcTxnRef,
        vpc_Merchant: config.merchantId,
        vpc_OrderInfo: paymentRequest.description || `Payment for ${vpcTxnRef}`,
        vpc_Amount: amount.toString(),
        vpc_Currency: config.currencyCode,
        vpc_Locale: config.locale,
        vpc_ReturnURL: config.returnUrl,
        vpc_TicketNo: paymentRequest.metadata?.clientIp || '127.0.0.1',
      };

      // Add secure hash
      const secureHash = this.generateSecureHash(vpcParams, config.secureHash);
      vpcParams.vpc_SecureHash = secureHash;

      // Build payment URL
      const paymentUrl = `${config.url}?${querystring.stringify(vpcParams)}`;

      this.logger.log(`OnePay payment created: ${vpcTxnRef}, Amount: ${amount}`);

      return {
        success: true,
        transactionId: vpcTxnRef,
        status: PaymentStatus.PENDING,
        redirectUrl: paymentUrl,
        gatewayResponse: {
          vpcTxnRef,
          amount,
          currency: config.currencyCode,
        },
      };
    } catch (error) {
      this.logger.error(`OnePay payment processing error: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `OnePay payment failed: ${error.message}`,
      };
    }
  }

  /**
   * Process refund through OnePay gateway
   */
  async processRefund(settings: any, refundRequest: RefundRequest): Promise<RefundResponse> {
    try {
      const config = this.extractOnePayConfig(settings);
      
      const refundId = `REF_${this.generateTransactionRef()}`;
      const amount = Math.round(refundRequest.amount * 100); // Convert to cents

      // Build refund parameters
      const refundParams: Record<string, string> = {
        vpc_Version: config.version,
        vpc_Command: 'refund',
        vpc_AccessCode: config.accessCode,
        vpc_Merchant: config.merchantId,
        vpc_MerchTxnRef: refundRequest.transactionId,
        vpc_TransactionNo: refundId,
        vpc_Amount: amount.toString(),
        vpc_Currency: config.currencyCode,
        vpc_User: 'system',
        vpc_Password: config.secureHash, // API password
      };

      // Add secure hash
      const secureHash = this.generateSecureHash(refundParams, config.secureHash);
      refundParams.vpc_SecureHash = secureHash;

      // Make API call to OnePay refund endpoint
      const refundResponse = await this.makeOnePayApiCall(config.refundUrl, refundParams);

      if (refundResponse.vpc_TxnResponseCode === '0') {
        this.logger.log(`OnePay refund successful: ${refundId}, Amount: ${amount}`);
        
        return {
          success: true,
          refundId,
          status: PaymentStatus.REFUNDED,
          gatewayResponse: refundResponse,
        };
      } else {
        this.logger.error(`OnePay refund failed: ${refundResponse.vpc_Message}`);
        
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: refundResponse.vpc_Message || 'Refund failed',
          gatewayResponse: refundResponse,
        };
      }
    } catch (error) {
      this.logger.error(`OnePay refund processing error: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `OnePay refund failed: ${error.message}`,
      };
    }
  }

  /**
   * Verify payment through OnePay gateway
   */
  async verifyPayment(settings: any, transactionId: string, gatewayParams: Record<string, any>): Promise<PaymentResponse> {
    try {
      const config = this.extractOnePayConfig(settings);

      // Verify secure hash first
      const receivedHash = gatewayParams.vpc_SecureHash;
      const paramsToVerify = { ...gatewayParams };
      delete paramsToVerify.vpc_SecureHash;

      const calculatedHash = this.generateSecureHash(paramsToVerify, config.secureHash);

      if (receivedHash !== calculatedHash) {
        this.logger.error(`OnePay hash verification failed for transaction: ${transactionId}`);
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: 'Payment verification failed - invalid hash',
        };
      }

      // Check transaction response code
      const responseCode = gatewayParams.vpc_TxnResponseCode;
      
      if (responseCode === '0') {
        this.logger.log(`OnePay payment verified successfully: ${transactionId}`);
        
        return {
          success: true,
          transactionId,
          status: PaymentStatus.COMPLETED,
          gatewayResponse: gatewayParams,
        };
      } else {
        this.logger.error(`OnePay payment failed: ${gatewayParams.vpc_Message}`);
        
        return {
          success: false,
          transactionId,
          status: PaymentStatus.FAILED,
          errorMessage: gatewayParams.vpc_Message || 'Payment failed',
          gatewayResponse: gatewayParams,
        };
      }
    } catch (error) {
      this.logger.error(`OnePay verification error: ${error.message}`, error.stack);
      return {
        success: false,
        transactionId,
        status: PaymentStatus.FAILED,
        errorMessage: `Payment verification failed: ${error.message}`,
      };
    }
  }

  /**
   * Query payment status from OnePay
   */
  async queryPaymentStatus(settings: any, transactionId: string): Promise<PaymentResponse> {
    try {
      const config = this.extractOnePayConfig(settings);

      // Build query parameters
      const queryParams: Record<string, string> = {
        vpc_Version: config.version,
        vpc_Command: 'queryDR',
        vpc_AccessCode: config.accessCode,
        vpc_Merchant: config.merchantId,
        vpc_MerchTxnRef: transactionId,
        vpc_User: 'system',
        vpc_Password: config.secureHash,
      };

      // Add secure hash
      const secureHash = this.generateSecureHash(queryParams, config.secureHash);
      queryParams.vpc_SecureHash = secureHash;

      // Make API call to OnePay query endpoint
      const queryResponse = await this.makeOnePayApiCall(config.queryUrl, queryParams);

      const responseCode = queryResponse.vpc_TxnResponseCode;
      
      if (responseCode === '0') {
        return {
          success: true,
          transactionId,
          status: PaymentStatus.COMPLETED,
          gatewayResponse: queryResponse,
        };
      } else {
        return {
          success: false,
          transactionId,
          status: PaymentStatus.FAILED,
          errorMessage: queryResponse.vpc_Message || 'Query failed',
          gatewayResponse: queryResponse,
        };
      }
    } catch (error) {
      this.logger.error(`OnePay query error: ${error.message}`, error.stack);
      return {
        success: false,
        transactionId,
        status: PaymentStatus.FAILED,
        errorMessage: `Query failed: ${error.message}`,
      };
    }
  }

  /**
   * Test connection to OnePay gateway
   */
  async testConnection(settings: any): Promise<boolean> {
    try {
      const config = this.extractOnePayConfig(settings);
      
      // Validate required configuration
      if (!config.accessCode || !config.merchantId || !config.secureHash) {
        this.logger.error('OnePay configuration is incomplete');
        return false;
      }

      // Test with a simple query (this will fail but tells us if credentials are valid)
      const testParams: Record<string, string> = {
        vpc_Version: config.version,
        vpc_Command: 'queryDR',
        vpc_AccessCode: config.accessCode,
        vpc_Merchant: config.merchantId,
        vpc_MerchTxnRef: 'TEST_CONNECTION',
        vpc_User: 'system',
        vpc_Password: config.secureHash,
      };

      const secureHash = this.generateSecureHash(testParams, config.secureHash);
      testParams.vpc_SecureHash = secureHash;

      const response = await this.makeOnePayApiCall(config.queryUrl, testParams);
      
      // Even if transaction not found, a proper response indicates valid credentials
      return response && typeof response === 'object';
    } catch (error) {
      this.logger.error(`OnePay connection test failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Handle webhook from OnePay
   */
  async handleWebhook(settings: any, webhookData: any): Promise<{ success: boolean; message: string }> {
    try {
      const config = this.extractOnePayConfig(settings);

      // Verify webhook hash
      const receivedHash = webhookData.vpc_SecureHash;
      const paramsToVerify = { ...webhookData };
      delete paramsToVerify.vpc_SecureHash;

      const calculatedHash = this.generateSecureHash(paramsToVerify, config.secureHash);

      if (receivedHash !== calculatedHash) {
        this.logger.error('OnePay webhook hash verification failed');
        return {
          success: false,
          message: 'Webhook verification failed - invalid hash',
        };
      }

      this.logger.log(`OnePay webhook verified for transaction: ${webhookData.vpc_MerchTxnRef}`);
      
      return {
        success: true,
        message: 'Webhook verified successfully',
      };
    } catch (error) {
      this.logger.error(`OnePay webhook handling error: ${error.message}`, error.stack);
      return {
        success: false,
        message: `Webhook handling failed: ${error.message}`,
      };
    }
  }

  /**
   * Make API call to OnePay endpoints
   */
  private async makeOnePayApiCall(url: string, params: Record<string, string>): Promise<any> {
    try {
      // In a real implementation, you would use a HTTP client like axios
      // For now, we'll simulate the API call structure
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: querystring.stringify(params),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const responseText = await response.text();
      
      // Parse OnePay response (usually returns key=value pairs)
      const responseParams: Record<string, string> = {};
      responseText.split('&').forEach(pair => {
        const [key, value] = pair.split('=');
        if (key && value) {
          responseParams[key] = decodeURIComponent(value);
        }
      });

      return responseParams;
    } catch (error) {
      this.logger.error(`OnePay API call failed: ${error.message}`, error.stack);
      throw error;
    }
  }
}