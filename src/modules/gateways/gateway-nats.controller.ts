import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { SettingsService } from '../settings/settings.service';
import { GatewayService } from './gateway.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';

@Controller()
export class GatewayNatsController {
  private readonly logger = new Logger(GatewayNatsController.name);

  constructor(
    private readonly settingsService: SettingsService,
    private readonly gatewayService: GatewayService,
  ) {}

  @MessagePattern('gateway.findAll')
  async findAllGateways(@Payload() data: { tenantId: string; hotelId?: string }) {
    try {
      this.logger.log(`Getting payment gateways for tenant: ${data.tenantId}`);
      
      // Get all payment settings (which represent configured gateways)
      const gateways = await this.settingsService.findAll(data.tenantId, data.hotelId);
      
      // Transform to match frontend PaymentGateway interface
      const transformedGateways = gateways.map(gateway => ({
        id: gateway.id,
        name: this.getGatewayDisplayName(gateway.gatewayType),
        type: gateway.gatewayType,
        isEnabled: gateway.isActive,
        isConfigured: !!(gateway.merchantId && gateway.apiKey && gateway.secretKey),
        configuration: {
          merchantId: gateway.merchantId,
          apiKey: gateway.apiKey,
          secretKey: gateway.secretKey,
          webhook: gateway.webhookUrl,
          environment: gateway.configuration?.environment || 'SANDBOX',
          currencies: gateway.configuration?.currencies || ['VND'],
          supportedMethods: gateway.paymentMethods || [],
        },
        fees: {
          percentage: gateway.configuration?.feePercentage || 2.5,
          fixedAmount: gateway.configuration?.fixedAmount || '0',
          minimumFee: gateway.configuration?.minimumFee || '1000',
          maximumFee: gateway.configuration?.maximumFee,
        },
        statistics: {
          totalTransactions: 0, // TODO: Calculate from actual data
          successfulTransactions: 0,
          successRate: 0,
          totalVolume: '0',
          monthlyVolume: '0',
        },
        lastTestedAt: gateway.configuration?.lastTestedAt,
        status: gateway.isActive ? 'ACTIVE' : 'INACTIVE',
      }));

      // Add default gateways if none exist
      if (transformedGateways.length === 0) {
        const defaultGateways = [
          {
            id: 'vnpay-default',
            name: 'VNPay',
            type: 'VNPAY',
            isEnabled: false,
            isConfigured: false,
            configuration: {
              environment: 'SANDBOX',
              currencies: ['VND'],
              supportedMethods: ['QR_CODE', 'INTERNET_BANKING', 'VISA', 'MASTERCARD'],
            },
            fees: {
              percentage: 2.5,
              fixedAmount: '0',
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
            id: 'onepay-default',
            name: 'OnePay',
            type: 'ONEPAY',
            isEnabled: false,
            isConfigured: false,
            configuration: {
              environment: 'SANDBOX',
              currencies: ['VND'],
              supportedMethods: ['CREDIT_CARD', 'ATM_CARD', 'INTERNET_BANKING'],
            },
            fees: {
              percentage: 3.0,
              fixedAmount: '0',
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
        ];
        
        return { data: defaultGateways };
      }

      return { data: transformedGateways };
    } catch (error) {
      this.logger.error(`Failed to get payment gateways: ${error.message}`, error.stack);
      throw error;
    }
  }

  @MessagePattern('gateway.update')
  async updateGateway(@Payload() data: { 
    id: string; 
    tenantId: string; 
    hotelId?: string;
    isEnabled?: boolean;
    configuration?: any;
    fees?: any;
  }) {
    try {
      this.logger.log(`Updating payment gateway: ${data.id} for tenant: ${data.tenantId}`);

      // Check if this is a default gateway (needs to be created)
      if (data.id.includes('-default')) {
        const gatewayType = data.id.includes('vnpay') ? PaymentGateway.VNPAY : PaymentGateway.ONEPAY;
        
        const createData = {
          tenantId: data.tenantId,
          hotelId: data.hotelId || 'default',
          gatewayType,
          isActive: data.isEnabled || false,
          merchantId: data.configuration?.merchantId,
          apiKey: data.configuration?.apiKey,
          secretKey: data.configuration?.secretKey,
          webhookUrl: data.configuration?.webhook,
          currency: 'VND',
          paymentMethods: data.configuration?.supportedMethods || [],
          configuration: {
            environment: data.configuration?.environment || 'SANDBOX',
            currencies: data.configuration?.currencies || ['VND'],
            feePercentage: data.fees?.percentage || 2.5,
            fixedAmount: data.fees?.fixedAmount || '0',
            minimumFee: data.fees?.minimumFee || '1000',
            maximumFee: data.fees?.maximumFee,
            lastTestedAt: new Date().toISOString(),
          },
        };

        const gateway = await this.settingsService.create(createData);
        return { data: gateway };
      } else {
        // Update existing gateway
        const updateData = {
          isActive: data.isEnabled,
          merchantId: data.configuration?.merchantId,
          apiKey: data.configuration?.apiKey,
          secretKey: data.configuration?.secretKey,
          webhookUrl: data.configuration?.webhook,
          configuration: {
            environment: data.configuration?.environment,
            currencies: data.configuration?.currencies,
            feePercentage: data.fees?.percentage,
            fixedAmount: data.fees?.fixedAmount,
            minimumFee: data.fees?.minimumFee,
            maximumFee: data.fees?.maximumFee,
            lastUpdatedAt: new Date().toISOString(),
          },
        };

        const gateway = await this.settingsService.update(data.id, data.tenantId, updateData);
        return { data: gateway };
      }
    } catch (error) {
      this.logger.error(`Failed to update payment gateway: ${error.message}`, error.stack);
      throw error;
    }
  }

  @MessagePattern('gateway.test')
  async testGateway(@Payload() data: { 
    id: string; 
    tenantId: string; 
    hotelId?: string;
    amount?: string;
    currency?: string;
  }) {
    try {
      this.logger.log(`Testing payment gateway: ${data.id} for tenant: ${data.tenantId}`);

      // Get gateway settings
      let gateway;
      if (data.id.includes('-default')) {
        // Cannot test default unconfigured gateways
        throw new Error('Gateway must be configured before testing');
      } else {
        gateway = await this.settingsService.findOne(data.id, data.tenantId);
      }

      if (!gateway || !gateway.isActive) {
        throw new Error('Gateway not found or not active');
      }

      if (!gateway.merchantId || !gateway.apiKey || !gateway.secretKey) {
        throw new Error('Gateway not properly configured - missing credentials');
      }

      // Perform a test transaction
      const testPayment = {
        amount: parseFloat(data.amount || '100'),
        currency: data.currency || 'VND',
        description: 'Gateway Test Transaction',
        metadata: { test: true },
        paymentMethod: 'TEST' as any,
      };

      const startTime = Date.now();
      const result = await this.gatewayService.processPayment(
        gateway.gatewayType,
        data.tenantId,
        data.hotelId || '',
        testPayment
      );
      const responseTime = Date.now() - startTime;

      // Update last tested time
      await this.settingsService.update(data.id, data.tenantId, {
        configuration: {
          ...gateway.configuration,
          lastTestedAt: new Date().toISOString(),
        },
      });

      return {
        data: {
          success: result.success,
          responseTime,
          status: result.status,
          transactionId: result.transactionId,
          message: result.success ? 'Gateway test successful' : result.errorMessage,
        },
      };
    } catch (error) {
      this.logger.error(`Failed to test payment gateway: ${error.message}`, error.stack);
      return {
        data: {
          success: false,
          responseTime: 0,
          status: 'FAILED',
          message: error.message,
        },
      };
    }
  }

  private getGatewayDisplayName(gatewayType: PaymentGateway): string {
    switch (gatewayType) {
      case PaymentGateway.VNPAY:
        return 'VNPay';
      case PaymentGateway.ONEPAY:
        return 'OnePay';
      case PaymentGateway.STRIPE:
        return 'Stripe';
      default:
        return gatewayType;
    }
  }
}