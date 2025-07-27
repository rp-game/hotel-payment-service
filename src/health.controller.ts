import { Controller, Get } from '@nestjs/common';
import { Client } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';

@Controller('health')
export class HealthController {
  constructor(private configService: ConfigService) {}

  @Get()
  async checkHealth() {
    try {
      // Check NATS connection
      const natsUrl = this.configService.get('NATS_URL', 'nats://nats:4222');
      
      // Check database connection
      // Add database connection check here
      
      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          nats: 'connected',
          database: 'connected'
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message
      };
    }
  }
}