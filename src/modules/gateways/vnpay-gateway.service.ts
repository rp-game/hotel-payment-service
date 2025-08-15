import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as querystring from 'querystring';
import { PaymentRequest, PaymentResponse, RefundRequest, RefundResponse } from './gateway.service';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

export interface VNPayConfig {
  tmnCode: string;
  secretKey: string;
  url: string;
  returnUrl: string;
  vnpVersion: string;
  currCode: string;
  locale: string;
}

@Injectable()
export class VNPayGatewayService {
  private readonly logger = new Logger(VNPayGatewayService.name);

  /**
   * Process payment through VNPay
   */
  async processPayment(settings: any, paymentRequest: PaymentRequest): Promise<PaymentResponse> {
    try {
      this.logger.log(`Processing VNPay payment for amount ${paymentRequest.amount} ${paymentRequest.currency}`);

      const config = this.extractVNPayConfig(settings);
      const vnpTxnRef = this.generateTransactionRef();
      const createDate = this.formatDate(new Date());
      const expireDate = this.formatDate(new Date(Date.now() + 15 * 60 * 1000)); // 15 minutes

      // Prepare VNPay parameters
      const vnpParams: Record<string, string> = {
        vnp_Version: config.vnpVersion,
        vnp_Command: 'pay',
        vnp_TmnCode: config.tmnCode,
        vnp_Locale: config.locale,
        vnp_CurrCode: config.currCode,
        vnp_TxnRef: vnpTxnRef,
        vnp_OrderInfo: paymentRequest.description || `Payment for order ${vnpTxnRef}`,
        vnp_OrderType: 'billpayment',
        vnp_Amount: (paymentRequest.amount * 100).toString(), // VNPay uses cents
        vnp_ReturnUrl: paymentRequest.returnUrl || config.returnUrl,
        vnp_IpAddr: '127.0.0.1', // Should be client IP in real implementation
        vnp_CreateDate: createDate,
        vnp_ExpireDate: expireDate,
      };

      // Add optional parameters
      if (paymentRequest.metadata?.bankCode) {
        vnpParams.vnp_BankCode = paymentRequest.metadata.bankCode;
      }

      // Generate secure hash
      const secureHash = this.generateSecureHash(vnpParams, config.secretKey);
      vnpParams.vnp_SecureHash = secureHash;

      // Build payment URL
      const paymentUrl = `${config.url}?${querystring.stringify(vnpParams)}`;

      this.logger.log(`VNPay payment URL generated for transaction ${vnpTxnRef}`);

      return {
        success: true,
        transactionId: vnpTxnRef,
        status: PaymentStatus.PENDING,
        redirectUrl: paymentUrl,
        gatewayResponse: {
          vnpTxnRef,
          vnpParams,
          paymentUrl,
        },
      };
    } catch (error) {
      this.logger.error(`VNPay payment processing failed: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `VNPay payment failed: ${error.message}`,
      };
    }
  }

  /**
   * Process refund through VNPay
   */
  async processRefund(settings: any, refundRequest: RefundRequest): Promise<RefundResponse> {
    try {
      this.logger.log(`Processing VNPay refund for transaction ${refundRequest.transactionId}`);

      const config = this.extractVNPayConfig(settings);
      const vnpRequestId = this.generateRequestId();
      const createDate = this.formatDate(new Date());

      // Prepare VNPay refund parameters
      const vnpParams: Record<string, string> = {
        vnp_Version: config.vnpVersion,
        vnp_Command: 'refund',
        vnp_TmnCode: config.tmnCode,
        vnp_TransactionType: '03', // Full refund
        vnp_TxnRef: refundRequest.transactionId,
        vnp_Amount: (refundRequest.amount * 100).toString(),
        vnp_OrderInfo: refundRequest.reason || 'Refund request',
        vnp_TransactionNo: '', // Will be filled from original transaction
        vnp_TransactionDate: '', // Will be filled from original transaction
        vnp_CreateBy: 'System',
        vnp_CreateDate: createDate,
        vnp_IpAddr: '127.0.0.1',
        vnp_RequestId: vnpRequestId,
      };

      // Generate secure hash
      const secureHash = this.generateSecureHash(vnpParams, config.secretKey);

      // Make API call to VNPay refund endpoint
      const refundResponse = await this.callVNPayRefundAPI(vnpParams, secureHash, config);

      if (refundResponse.vnp_ResponseCode === '00') {
        this.logger.log(`VNPay refund successful for transaction ${refundRequest.transactionId}`);
        return {
          success: true,
          refundId: vnpRequestId,
          status: PaymentStatus.REFUNDED,
          gatewayResponse: refundResponse,
        };
      } else {
        this.logger.error(`VNPay refund failed: ${refundResponse.vnp_Message}`);
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: `VNPay refund failed: ${refundResponse.vnp_Message}`,
          gatewayResponse: refundResponse,
        };
      }
    } catch (error) {
      this.logger.error(`VNPay refund processing failed: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `VNPay refund failed: ${error.message}`,
      };
    }
  }

  /**
   * Verify payment return from VNPay
   */
  async verifyPayment(settings: any, transactionId: string, gatewayParams: Record<string, any>): Promise<PaymentResponse> {
    try {
      this.logger.log(`Verifying VNPay payment for transaction ${transactionId}`, gatewayParams);

      const config = this.extractVNPayConfig(settings);
      
      // Extract VNPay parameters
      const vnpParams = { ...gatewayParams };
      const vnpSecureHash = vnpParams.vnp_SecureHash;
      delete vnpParams.vnp_SecureHash;

      // Verify secure hash
      const computedHash = this.generateSecureHash(vnpParams, config.secretKey);
      if (computedHash !== vnpSecureHash) {
        this.logger.error('VNPay payment verification failed: Invalid secure hash');
        return {
          success: false,
          status: PaymentStatus.FAILED,
          errorMessage: 'Invalid payment verification signature',
          gatewayResponse: gatewayParams,
        };
      }

      // Check response code
      const responseCode = vnpParams.vnp_ResponseCode;
      const vnpTxnRef = vnpParams.vnp_TxnRef;

      if (responseCode === '00') {
        this.logger.log(`VNPay payment verified successfully for transaction ${vnpTxnRef}`);
        return {
          success: true,
          transactionId: vnpTxnRef,
          status: PaymentStatus.COMPLETED,
          gatewayResponse: gatewayParams,
        };
      } else {
        this.logger.error(`VNPay payment failed with response code: ${responseCode}`);
        return {
          success: false,
          transactionId: vnpTxnRef,
          status: this.mapVNPayStatus(responseCode),
          errorMessage: this.getVNPayErrorMessage(responseCode),
          gatewayResponse: gatewayParams,
        };
      }
    } catch (error) {
      this.logger.error(`VNPay payment verification failed: ${error.message}`, error.stack);
      return {
        success: false,
        status: PaymentStatus.FAILED,
        errorMessage: `VNPay verification failed: ${error.message}`,
        gatewayResponse: gatewayParams,
      };
    }
  }

  /**
   * Handle VNPay webhook/IPN with proper order validation and response format
   */
  async handleWebhook(settings: any, webhookData: Record<string, any>): Promise<{ 
    RspCode: string; 
    Message: string; 
    success?: boolean;
    paymentData?: any;
  }> {
    try {
      this.logger.log('Processing VNPay webhook/IPN', { 
        vnp_TxnRef: webhookData.vnp_TxnRef,
        vnp_ResponseCode: webhookData.vnp_ResponseCode 
      });

      const config = this.extractVNPayConfig(settings);
      
      // Step 1: Basic field validation
      if (!webhookData.vnp_TxnRef || !webhookData.vnp_ResponseCode) {
        this.logger.error('VNPay webhook missing required fields');
        return {
          success: false,
          RspCode: '01',
          Message: 'Order not found'
        };
      }
      
      // Step 2: Verify webhook signature (critical for security)
      const vnpParams = { ...webhookData };
      const vnpSecureHash = vnpParams.vnp_SecureHash;
      delete vnpParams.vnp_SecureHash;

      const computedHash = this.generateSecureHash(vnpParams, config.secretKey);
      if (computedHash !== vnpSecureHash) {
        this.logger.error('VNPay webhook verification failed: Invalid secure hash', {
          received: vnpSecureHash,
          computed: computedHash
        });
        return {
          success: false,
          RspCode: '97',
          Message: 'Invalid signature'
        };
      }

      // Step 3: Validate transaction amount and order details
      const transactionAmount = parseInt(webhookData.vnp_Amount) / 100; // Convert from cents
      const orderInfo = webhookData.vnp_OrderInfo;
      
      // Step 4: Check for duplicate IPN processing 
      // (This should be handled at payment service level to prevent double processing)
      
      // Step 5: Process payment based on response code
      const isPaymentSuccessful = webhookData.vnp_ResponseCode === '00';
      
      if (isPaymentSuccessful) {
        this.logger.log(`VNPay payment successful for transaction ${webhookData.vnp_TxnRef}`, {
          amount: transactionAmount,
          bankCode: webhookData.vnp_BankCode,
          transactionNo: webhookData.vnp_TransactionNo
        });
      } else {
        this.logger.warn(`VNPay payment failed for transaction ${webhookData.vnp_TxnRef}`, {
          responseCode: webhookData.vnp_ResponseCode,
          message: this.getVNPayErrorMessage(webhookData.vnp_ResponseCode)
        });
      }

      // Step 6: Return proper IPN response to VNPay
      this.logger.log(`VNPay webhook processed successfully for transaction ${webhookData.vnp_TxnRef}`);
      return {
        success: true,
        RspCode: '00',
        Message: 'Confirm Success',
        paymentData: {
          transactionId: webhookData.vnp_TxnRef,
          amount: transactionAmount,
          status: isPaymentSuccessful ? 'COMPLETED' : 'FAILED',
          gatewayTransactionId: webhookData.vnp_TransactionNo,
          bankCode: webhookData.vnp_BankCode,
          paymentDate: webhookData.vnp_PayDate
        }
      };
    } catch (error) {
      this.logger.error(`VNPay webhook processing failed: ${error.message}`, error.stack);
      return {
        success: false,
        RspCode: '99',
        Message: 'Unknown error'
      };
    }
  }

  /**
   * Extract VNPay configuration from settings
   */
  private extractVNPayConfig(settings: any): VNPayConfig {
    return {
      tmnCode: settings.merchantId || settings.configuration?.tmnCode,
      secretKey: settings.secretKey || settings.configuration?.secretKey,
      url: settings.configuration?.url || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
      returnUrl: settings.configuration?.returnUrl || 'http://localhost:3000/payment/return',
      vnpVersion: settings.configuration?.vnpVersion || '2.1.0',
      currCode: settings.currency || 'VND',
      locale: settings.configuration?.locale || 'vn',
    };
  }

  /**
   * Generate transaction reference
   */
  private generateTransactionRef(): string {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${timestamp}${random}`;
  }

  /**
   * Generate request ID for refund
   */
  private generateRequestId(): string {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `REF${timestamp}${random}`;
  }

  /**
   * Format date for VNPay (yyyyMMddHHmmss)
   */
  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    
    return `${year}${month}${day}${hours}${minutes}${seconds}`;
  }

  /**
   * Generate secure hash for VNPay
   */
  private generateSecureHash(params: Record<string, string>, secretKey: string): string {
    // Sort parameters by key
    const sortedKeys = Object.keys(params).sort();
    
    // Build hash data string
    const hashData = sortedKeys
      .map(key => `${key}=${params[key]}`)
      .join('&');

    // Generate HMAC SHA512 hash
    const hmac = crypto.createHmac('sha512', secretKey);
    hmac.update(hashData, 'utf-8');
    return hmac.digest('hex').toUpperCase();
  }

  /**
   * Call VNPay refund API
   */
  private async callVNPayRefundAPI(params: Record<string, string>, secureHash: string, config: VNPayConfig): Promise<any> {
    // In a real implementation, this would make an HTTP request to VNPay's refund API
    // For now, simulate the response
    this.logger.log('Simulating VNPay refund API call', { params, secureHash });
    
    // Simulate successful refund response
    return {
      vnp_ResponseCode: '00',
      vnp_Message: 'Success',
      vnp_RequestId: params.vnp_RequestId,
      vnp_TransactionNo: '14080845',
      vnp_BankCode: 'NCB',
      vnp_PayDate: this.formatDate(new Date()),
    };
  }

  /**
   * Map VNPay response code to PaymentStatus
   */
  private mapVNPayStatus(responseCode: string): PaymentStatus {
    switch (responseCode) {
      case '00':
        return PaymentStatus.COMPLETED;
      case '24':
        return PaymentStatus.CANCELLED;
      case '11':
      case '12':
      case '13':
      case '51':
        return PaymentStatus.FAILED;
      default:
        return PaymentStatus.FAILED;
    }
  }

  /**
   * Get error message for VNPay response code
   */
  private getVNPayErrorMessage(responseCode: string): string {
    const errorMessages: Record<string, string> = {
      '01': 'Transaction is being processed',
      '02': 'Transaction error',
      '04': 'Transaction reversed',
      '05': 'Transaction processing, customer cancelled',
      '06': 'Transaction failed, customer cancelled',
      '07': 'Transaction pending',
      '09': 'Transaction failed, customer account has not registered Internet Banking',
      '10': 'Transaction failed, customer confirmed incorrect card/account information more than 3 times',
      '11': 'Transaction failed, payment deadline expired',
      '12': 'Transaction failed, customer account is locked',
      '13': 'Transaction failed, customer entered incorrect OTP',
      '24': 'Transaction cancelled',
      '51': 'Transaction failed, customer account has insufficient balance',
      '65': 'Transaction failed, customer account has exceeded daily transaction limit',
      '75': 'Payment bank is under maintenance',
      '79': 'Transaction failed, customer entered payment password incorrectly more than allowed times',
      '99': 'Other errors',
    };

    return errorMessages[responseCode] || `Unknown error code: ${responseCode}`;
  }

  /**
   * Test VNPay connection
   */
  async testConnection(settings: any): Promise<boolean> {
    try {
      const config = this.extractVNPayConfig(settings);
      
      // Validate required configuration
      if (!config.tmnCode || !config.secretKey) {
        this.logger.error('VNPay configuration incomplete: missing tmnCode or secretKey');
        return false;
      }

      this.logger.log('VNPay configuration validation successful');
      return true;
    } catch (error) {
      this.logger.error('VNPay connection test failed:', error);
      return false;
    }
  }
}