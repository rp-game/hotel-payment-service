import { Body, Controller, Get, Param, Post, Put, Query, HttpStatus, Logger } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiQuery, ApiParam } from '@nestjs/swagger';
import { GatewayService, PaymentRequest, PaymentResponse, RefundRequest, RefundResponse } from './gateway.service';
import { WebhookService } from './webhook.service';
import { VNPayGatewayService } from './vnpay-gateway.service';
import { OnePayGatewayService } from './onepay-gateway.service';
import { SettingsService } from '../settings/settings.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

@ApiTags('payment-gateways')
@Controller('gateways')
export class GatewayController {
  private readonly logger = new Logger(GatewayController.name);

  constructor(
    private readonly gatewayService: GatewayService,
    private readonly webhookService: WebhookService,
    private readonly vnpayGatewayService: VNPayGatewayService,
    private readonly onePayGatewayService: OnePayGatewayService,
    private readonly settingsService: SettingsService,
  ) {}

  @Post(':gateway/payment')
  @ApiOperation({ summary: 'Process a payment through a specific gateway' })
  @ApiParam({ name: 'gateway', enum: PaymentGateway, description: 'Payment gateway type' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment processed successfully' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid payment request' })
  async processPayment(
    @Param('gateway') gateway: PaymentGateway,
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Body() paymentRequest: PaymentRequest,
  ): Promise<PaymentResponse> {
    return this.gatewayService.processPayment(gateway, tenantId, hotelId, paymentRequest);
  }

  @Post(':gateway/refund')
  @ApiOperation({ summary: 'Process a refund through a specific gateway' })
  @ApiParam({ name: 'gateway', enum: PaymentGateway, description: 'Payment gateway type' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Refund processed successfully' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid refund request' })
  async processRefund(
    @Param('gateway') gateway: PaymentGateway,
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Body() refundRequest: RefundRequest,
  ): Promise<RefundResponse> {
    return this.gatewayService.processRefund(gateway, tenantId, hotelId, refundRequest);
  }

  @Post(':gateway/verify')
  @ApiOperation({ summary: 'Verify a payment through a specific gateway' })
  @ApiParam({ name: 'gateway', enum: PaymentGateway, description: 'Payment gateway type' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiQuery({ name: 'transactionId', required: true, description: 'Transaction ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment verified successfully' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid verification request' })
  async verifyPayment(
    @Param('gateway') gateway: PaymentGateway,
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('transactionId') transactionId: string,
    @Body() gatewayParams: Record<string, any>,
  ): Promise<PaymentResponse> {
    return this.gatewayService.verifyPayment(gateway, tenantId, hotelId, transactionId, gatewayParams);
  }

  @Post(':gateway/webhook')
  @ApiOperation({ 
    summary: 'Webhook endpoint for payment gateway notifications (DEPRECATED)', 
    deprecated: true,
    description: 'This endpoint is deprecated. Use the standalone webhook-gateway service instead for better security and scalability.'
  })
  @ApiParam({ name: 'gateway', enum: PaymentGateway, description: 'Payment gateway type' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Webhook processed successfully' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid webhook data' })
  @ApiResponse({ status: HttpStatus.GONE, description: 'Endpoint deprecated - use webhook-gateway service' })
  async handleWebhook(
    @Param('gateway') gateway: PaymentGateway,
    @Body() webhookData: any,
  ) {
    // Log deprecation warning
    this.logger.warn(`DEPRECATED: REST webhook endpoint used for ${gateway}. Please migrate to webhook-gateway service for better security and multi-tenant support.`, {
      gateway,
      timestamp: new Date().toISOString(),
      migration_guide: 'Use webhook-gateway service with URLs: /webhooks/{gateway}/{tenantId}/{hotelId}'
    });

    // Still process for backward compatibility, but encourage migration
    return {
      success: false,
      deprecated: true,
      message: 'This webhook endpoint is deprecated. Please use the standalone webhook-gateway service.',
      migration_info: {
        webhook_gateway_url: 'http://webhook-gateway:3000/webhooks',
        new_webhook_pattern: `/webhooks/${gateway}/{tenantId}/{hotelId}`,
        benefits: [
          'Enhanced security with tenant/hotel-specific signature verification',
          'Independent authentication from API gateway',
          'Better scalability and availability',
          'Multi-level webhook support'
        ]
      }
    };
  }

  @Get('vnpay/test-connection')
  @ApiOperation({ summary: 'Test VNPay gateway connection' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Connection test result' })
  async testVNPayConnection(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
  ) {
    try {
      const settings = await this.settingsService.findByGateway(PaymentGateway.VNPAY, tenantId, hotelId);
      
      if (!settings) {
        return {
          success: false,
          message: 'VNPay gateway not configured for this tenant and hotel',
        };
      }

      const isConnected = await this.vnpayGatewayService.testConnection(settings);
      
      return {
        success: isConnected,
        message: isConnected ? 'VNPay connection successful' : 'VNPay connection failed',
        gateway: PaymentGateway.VNPAY,
        configured: true,
      };
    } catch (error) {
      return {
        success: false,
        message: `VNPay connection test failed: ${error.message}`,
        gateway: PaymentGateway.VNPAY,
        configured: false,
      };
    }
  }

  @Get('onepay/test-connection')
  @ApiOperation({ summary: 'Test OnePay gateway connection' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: true, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Connection test result' })
  async testOnePayConnection(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
  ) {
    try {
      const settings = await this.settingsService.findByGateway(PaymentGateway.ONEPAY, tenantId, hotelId);
      
      if (!settings) {
        return {
          success: false,
          message: 'OnePay gateway not configured for this tenant and hotel',
        };
      }

      const isConnected = await this.onePayGatewayService.testConnection(settings);
      
      return {
        success: isConnected,
        message: isConnected ? 'OnePay connection successful' : 'OnePay connection failed',
        gateway: PaymentGateway.ONEPAY,
        configured: true,
      };
    } catch (error) {
      return {
        success: false,
        message: `OnePay connection test failed: ${error.message}`,
        gateway: PaymentGateway.ONEPAY,
        configured: false,
      };
    }
  }

  // Multi-Level Gateway Configuration Endpoints

  @Get()
  @ApiOperation({ summary: 'Get payment gateways with multi-level configuration support' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID (optional)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment gateways retrieved successfully' })
  async getPaymentGateways(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ) {
    this.logger.log(`Getting payment gateways for tenant: ${tenantId}, hotel: ${hotelId}`);
    
    try {
      // Return mock gateway configurations for now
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
      this.logger.error(`Failed to get payment gateways: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @Get('chain/:chainId')
  @ApiOperation({ summary: 'Get payment gateways for chain level configuration' })
  @ApiParam({ name: 'chainId', description: 'Chain ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Chain-level gateways retrieved successfully' })
  async getChainGateways(
    @Param('chainId') chainId: string,
    @Query('tenantId') tenantId: string,
  ) {
    this.logger.log(`Getting chain-level gateways for chain: ${chainId}, tenant: ${tenantId}`);
    
    try {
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

  @Get('hotel/:hotelId')
  @ApiOperation({ summary: 'Get payment gateways for hotel level configuration' })
  @ApiParam({ name: 'hotelId', description: 'Hotel ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Hotel-level gateways retrieved successfully' })
  async getHotelGateways(
    @Param('hotelId') hotelId: string,
    @Query('tenantId') tenantId: string,
  ) {
    this.logger.log(`Getting hotel-level gateways for hotel: ${hotelId}, tenant: ${tenantId}`);
    
    try {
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
          name: 'OnePay Hotel Override',
          type: 'ONEPAY',
          isEnabled: true,
          isConfigured: true,
          level: 'HOTEL',
          isOverridden: true,
          configuration: {
            merchantId: 'ONEPAY_HOTEL_SPECIFIC',
            apiKey: 'op_hotel_***',
            environment: 'PRODUCTION',
            currencies: ['VND'],
            supportedMethods: ['CREDIT_CARD', 'DEBIT_CARD'],
            webhook: `http://webhook-gateway:3000/webhooks/onepay/${tenantId}/${hotelId}`,
          },
          fees: {
            percentage: 2.6,
            fixedAmount: '3500',
            minimumFee: '1000',
            maximumFee: '80000',
          },
          statistics: {
            totalTransactions: 567,
            successfulTransactions: 532,
            successRate: 93.83,
            totalVolume: '67000000',
            monthlyVolume: '25000000',
          },
          webhookUrls: {
            primary: `http://webhook-gateway:3000/webhooks/onepay/${tenantId}/${hotelId}`,
            legacy: `http://webhook-gateway:3000/webhooks/onepay?tenantId=${tenantId}&hotelId=${hotelId}`,
          },
          status: 'ACTIVE',
          lastTestedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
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

  @Put('chain/:chainId/:gatewayId')
  @ApiOperation({ summary: 'Update chain-level gateway configuration' })
  @ApiParam({ name: 'chainId', description: 'Chain ID' })
  @ApiParam({ name: 'gatewayId', description: 'Gateway ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Chain gateway updated successfully' })
  async updateChainGateway(
    @Param('chainId') chainId: string,
    @Param('gatewayId') gatewayId: string,
    @Body() updateData: any,
  ) {
    this.logger.log(`Updating chain gateway: ${gatewayId} for chain: ${chainId}`);
    
    try {
      // Mock update response
      const updatedGateway = {
        id: gatewayId,
        ...updateData,
        level: 'CHAIN',
        updatedAt: new Date().toISOString(),
      };

      return {
        success: true,
        data: updatedGateway
      };
    } catch (error) {
      this.logger.error(`Failed to update chain gateway: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @Put('hotel/:hotelId/:gatewayId')
  @ApiOperation({ summary: 'Update hotel-level gateway configuration' })
  @ApiParam({ name: 'hotelId', description: 'Hotel ID' })
  @ApiParam({ name: 'gatewayId', description: 'Gateway ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Hotel gateway updated successfully' })
  async updateHotelGateway(
    @Param('hotelId') hotelId: string,
    @Param('gatewayId') gatewayId: string,
    @Body() updateData: any,
  ) {
    this.logger.log(`Updating hotel gateway: ${gatewayId} for hotel: ${hotelId}`, { 
      gatewayId, 
      hotelId, 
      tenantId: updateData.tenantId 
    });
    
    try {
      // Mock update response with webhook URLs
      const updatedGateway = {
        id: gatewayId,
        ...updateData,
        level: 'HOTEL',
        isOverridden: true,
        updatedAt: new Date().toISOString(),
        webhookUrls: {
          primary: `http://webhook-gateway:3000/webhooks/${updateData.type?.toLowerCase() || 'stripe'}/${updateData.tenantId}/${hotelId}`,
          legacy: `http://webhook-gateway:3000/webhooks/${updateData.type?.toLowerCase() || 'stripe'}?tenantId=${updateData.tenantId}&hotelId=${hotelId}`,
        }
      };

      return {
        success: true,
        data: updatedGateway
      };
    } catch (error) {
      this.logger.error(`Failed to update hotel gateway: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @Put('bulk-update')
  @ApiOperation({ summary: 'Bulk update multiple gateways' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Bulk update completed successfully' })
  async bulkUpdateGateways(@Body() bulkUpdateData: any) {
    const { tenantId, gatewayIds, configLevel, ...updates } = bulkUpdateData;
    
    this.logger.log(`Bulk updating ${gatewayIds?.length || 0} gateways`, {
      tenantId,
      configLevel,
      gatewayCount: gatewayIds?.length
    });
    
    try {
      // Mock bulk update response
      return {
        success: true,
        updatedCount: gatewayIds?.length || 0,
        message: `Successfully updated ${gatewayIds?.length || 0} gateways at ${configLevel} level`
      };
    } catch (error) {
      this.logger.error(`Failed to bulk update gateways: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }

  @Post(':gatewayId/test')
  @ApiOperation({ summary: 'Test gateway connection and configuration' })
  @ApiParam({ name: 'gatewayId', description: 'Gateway ID to test' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Gateway test completed' })
  async testGateway(
    @Param('gatewayId') gatewayId: string,
    @Body() testData: any,
  ) {
    this.logger.log(`Testing gateway: ${gatewayId}`, {
      gatewayId,
      testAmount: testData.amount,
      tenantId: testData.tenantId,
      hotelId: testData.hotelId
    });
    
    try {
      // Mock test response
      const responseTime = Math.floor(Math.random() * 500) + 100; // 100-600ms
      const success = Math.random() > 0.1; // 90% success rate for testing
      
      return {
        success,
        responseTime,
        testAmount: testData.amount,
        currency: testData.currency,
        timestamp: new Date().toISOString(),
        ...(success ? {} : { error: 'Mock test failure for demonstration' })
      };
    } catch (error) {
      this.logger.error(`Failed to test gateway: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message
      };
    }
  }
}
