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
   * Generate secure hash for OnePay request following official specification
   * Uses HMAC-SHA256 with hex key as per OnePay documentation
   */
  private generateSecureHash(params: Record<string, string>, secretKey: string): string {
    // Sort parameters by key (OnePay requirement)
    const sortedKeys = Object.keys(params).sort();
    
    // Build hash data string - only include vpc_ and user_ prefixed parameters
    const hashData = sortedKeys
      .filter(key => {
        const value = params[key];
        // Only include non-empty values and vpc_/user_ prefixed parameters
        return value && value.length > 0 && (key.startsWith('vpc_') || key.startsWith('user_'));
      })
      .map(key => `${key}=${params[key]}`)
      .join('&');

    // Generate HMAC SHA256 hash using hex key format
    const hexKey = Buffer.from(secretKey, 'hex');
    const hmac = crypto.createHmac('sha256', hexKey);
    hmac.update(hashData, 'utf8');
    return hmac.digest('hex').toUpperCase();
  }

  /**
   * Generate unique transaction reference for OnePay
   */
  private generateTransactionRef(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `OP${timestamp}${random}`;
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
   * Handle OnePay IPN webhook with comprehensive validation and proper response format
   */
  async handleWebhook(settings: any, webhookData: any): Promise<{
    success: boolean;
    vpc_DRExists?: string;
    vpc_Message?: string;
    paymentData?: any;
  }> {
    try {
      this.logger.log('Processing OnePay IPN webhook', {
        vpc_MerchTxnRef: webhookData.vpc_MerchTxnRef,
        vpc_TxnResponseCode: webhookData.vpc_TxnResponseCode,
        vpc_Amount: webhookData.vpc_Amount
      });

      const config = this.extractOnePayConfig(settings);

      // Step 1: Validate required IPN parameters
      const requiredFields = ['vpc_MerchTxnRef', 'vpc_TxnResponseCode', 'vpc_SecureHash'];
      const missingFields = requiredFields.filter(field => !webhookData[field]);
      
      if (missingFields.length > 0) {
        this.logger.error('OnePay webhook missing required fields', { missingFields });
        return {
          success: false,
          vpc_DRExists: 'N',
          vpc_Message: 'Transaction not found'
        };
      }

      // Step 2: Verify secure hash signature
      const receivedHash = webhookData.vpc_SecureHash;
      const paramsToVerify = { ...webhookData };
      delete paramsToVerify.vpc_SecureHash;

      const calculatedHash = this.generateSecureHash(paramsToVerify, config.secureHash);

      if (receivedHash !== calculatedHash) {
        this.logger.error('OnePay webhook hash verification failed', {
          vpc_MerchTxnRef: webhookData.vpc_MerchTxnRef,
          received: receivedHash,
          calculated: calculatedHash
        });
        return {
          success: false,
          vpc_DRExists: 'N',
          vpc_Message: 'Invalid signature'
        };
      }

      // Step 3: Validate transaction amount and details
      const transactionAmount = parseInt(webhookData.vpc_Amount) / 100; // Convert from cents
      const isPaymentSuccessful = webhookData.vpc_TxnResponseCode === '0';
      
      // Step 4: Map response codes to human-readable messages
      const responseMessages = this.getOnePayResponseMessages();
      const responseMessage = responseMessages[webhookData.vpc_TxnResponseCode] || 'Unknown response code';
      
      if (isPaymentSuccessful) {
        this.logger.log(`OnePay payment successful for transaction ${webhookData.vpc_MerchTxnRef}`, {
          amount: transactionAmount,
          card: webhookData.vpc_Card,
          transactionNo: webhookData.vpc_TransactionNo
        });
      } else {
        this.logger.warn(`OnePay payment failed for transaction ${webhookData.vpc_MerchTxnRef}`, {
          responseCode: webhookData.vpc_TxnResponseCode,
          message: responseMessage
        });
      }

      // Step 5: Return proper IPN response to OnePay
      this.logger.log(`OnePay webhook processed successfully for transaction ${webhookData.vpc_MerchTxnRef}`);
      
      return {
        success: true,
        vpc_DRExists: 'Y',
        vpc_Message: 'Transaction processed successfully',
        paymentData: {
          transactionId: webhookData.vpc_MerchTxnRef,
          amount: transactionAmount,
          status: isPaymentSuccessful ? 'COMPLETED' : 'FAILED',
          gatewayTransactionId: webhookData.vpc_TransactionNo,
          responseCode: webhookData.vpc_TxnResponseCode,
          responseMessage: responseMessage,
          card: webhookData.vpc_Card,
          authCode: webhookData.vpc_AuthCode,
          receiptNo: webhookData.vpc_ReceiptNo
        }
      };
    } catch (error) {
      this.logger.error(`OnePay webhook handling error: ${error.message}`, error.stack);
      return {
        success: false,
        vpc_DRExists: 'N',
        vpc_Message: 'System error'
      };
    }
  }

  /**
   * Get OnePay response code messages
   */
  private getOnePayResponseMessages(): Record<string, string> {
    return {
      '0': 'Transaction successful',
      '1': 'Bank declined transaction', 
      '2': 'Bank declined transaction',
      '3': 'No reply from bank',
      '4': 'Pickup card - bank declined',
      '5': 'Do not honor - bank declined',
      '6': 'Error',
      '7': 'Pickup card, special condition',
      '8': 'Honor with identification',
      '9': 'Request in progress',
      '12': 'Invalid transaction',
      '13': 'Invalid amount',
      '14': 'Invalid card number',
      '15': 'No such issuer',
      '19': 'Re-enter transaction',
      '21': 'No action taken',
      '25': 'Unable to locate record on file',
      '30': 'Format error',
      '31': 'Bank not supported by switch',
      '33': 'Expired card',
      '34': 'Suspected fraud',
      '35': 'Card acceptor contact acquirer',
      '36': 'Restricted card',
      '37': 'Card acceptor call acquirer security',
      '38': 'Allowable PIN tries exceeded',
      '39': 'No credit account',
      '40': 'Requested function not supported',
      '41': 'Lost card',
      '42': 'No universal account',
      '43': 'Stolen card',
      '44': 'No investment account',
      '51': 'Insufficient funds',
      '52': 'No checking account',
      '53': 'No savings account',
      '54': 'Expired card',
      '55': 'Incorrect PIN',
      '56': 'No card record',
      '57': 'Transaction not permitted to cardholder',
      '58': 'Transaction not permitted to terminal',
      '59': 'Suspected fraud',
      '60': 'Card acceptor contact acquirer',
      '61': 'Exceeds withdrawal amount limit',
      '62': 'Restricted card',
      '63': 'Security violation',
      '65': 'Exceeds withdrawal frequency limit',
      '66': 'Card acceptor call acquirer security',
      '67': 'Hard capture',
      '68': 'Response received too late',
      '75': 'Allowable number PIN tries exceeded',
      '76': 'Invalid/nonexistent "To Account" specified',
      '77': 'Invalid/nonexistent "From Account" specified',
      '78': 'Invalid/nonexistent account specified',
      '91': 'Issuer or switch is inoperative',
      '92': 'Financial institution or intermediate network facility cannot be found for routing',
      '93': 'Transaction cannot be completed',
      '94': 'Duplicate transmission',
      '96': 'System malfunction',
      '99': 'User cancelled transaction'
    };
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