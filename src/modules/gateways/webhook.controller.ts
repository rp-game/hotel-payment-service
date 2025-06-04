import { Body, Controller, Post, Param, Logger } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiParam } from '@nestjs/swagger';
import { WebhookService } from './webhook.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';

@ApiTags('payment-webhooks')
@Controller('webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(private readonly webhookService: WebhookService) {}

  @Post(':gateway')
  @ApiOperation({ summary: 'Webhook endpoint for payment gateway notifications' })
  @ApiParam({ name: 'gateway', enum: PaymentGateway, description: 'Payment gateway type' })
  @ApiResponse({ status: 200, description: 'Webhook processed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid webhook data' })
  async handleWebhook(
    @Param('gateway') gateway: PaymentGateway,
    @Body() webhookData: any,
  ) {
    this.logger.log(`Received webhook from ${gateway}`);
    return this.webhookService.processWebhook(gateway, webhookData);
  }
}
