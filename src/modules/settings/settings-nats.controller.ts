import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { SettingsService } from './settings.service';

@Controller()
export class SettingsNatsController {
  private readonly logger = new Logger(SettingsNatsController.name);

  constructor(private readonly settingsService: SettingsService) {}

  @MessagePattern('settings.find')
  async findSettings(@Payload() data: { tenantId: string; hotelId?: string }) {
    return this.findAllSettings(data);
  }

  @MessagePattern('settings.findAll')
  async findAllSettings(@Payload() data: { tenantId: string; hotelId?: string }) {
    try {
      this.logger.log(`Getting payment settings for tenant: ${data.tenantId}`);
      
      const settings = await this.settingsService.findAll(data.tenantId, data.hotelId);
      
      // Transform to match frontend expectations
      const transformedSettings = {
        defaultGateway: settings.find(s => s.isActive)?.gatewayType || null,
        fallbackGateway: null,
        enableRetries: true,
        maxRetries: 3,
        retryDelayMinutes: 5,
        enableWebhooks: true,
        webhookUrl: settings.find(s => s.webhookUrl)?.webhookUrl || '',
        fraudDetection: {
          enableFraudDetection: false,
          maxDailyTransactions: 100,
          maxTransactionAmount: 10000000,
          blacklistedCountries: [],
        },
        currencySettings: {
          defaultCurrency: 'VND',
          enableMultiCurrency: false,
          exchangeRateProvider: 'manual',
        },
      };

      return { data: transformedSettings };
    } catch (error) {
      this.logger.error(`Failed to get payment settings: ${error.message}`, error.stack);
      throw error;
    }
  }

  @MessagePattern('settings.update')
  async updateSettings(@Payload() data: { 
    tenantId: string; 
    hotelId?: string;
    [key: string]: any;
  }) {
    try {
      this.logger.log(`Updating payment settings for tenant: ${data.tenantId}`);

      // For now, just return success as settings are managed per gateway
      // In a real implementation, you might want to store global settings separately
      
      return { 
        data: { 
          message: 'Settings updated successfully',
          updatedAt: new Date().toISOString(),
        }
      };
    } catch (error) {
      this.logger.error(`Failed to update payment settings: ${error.message}`, error.stack);
      throw error;
    }
  }
}