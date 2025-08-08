import { Body, Controller, Post, Param, Logger, BadRequestException, Headers, Req } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiParam, ApiHeader } from '@nestjs/swagger';
import { IsUUID, IsEnum } from 'class-validator';
import { WebhookService } from './webhook.service';
import { WebhookSecurityService } from './webhook-security.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';

class WebhookParamsDto {
  @IsEnum(PaymentGateway)
  gateway: PaymentGateway;

  @IsUUID()
  tenantId: string;

  @IsUUID()
  hotelId: string;
}

@ApiTags('payment-webhooks')
@Controller('webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(
    private readonly webhookService: WebhookService,
    private readonly webhookSecurityService: WebhookSecurityService,
  ) {}

  @Post(':gateway/:tenantId/:hotelId')
  @ApiOperation({ summary: 'Multi-level webhook endpoint for payment gateway notifications with tenant and hotel context' })
  @ApiParam({ name: 'gateway', enum: PaymentGateway, description: 'Payment gateway type' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID for multi-tenancy support' })
  @ApiParam({ name: 'hotelId', description: 'Hotel ID for multi-hotel support' })
  @ApiHeader({ name: 'stripe-signature', description: 'Stripe webhook signature', required: false })
  @ApiHeader({ name: 'x-webhook-signature', description: 'Generic webhook signature', required: false })
  @ApiResponse({ status: 200, description: 'Webhook processed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid webhook data or parameters' })
  @ApiResponse({ status: 403, description: 'Webhook signature verification failed' })
  async handleMultiLevelWebhook(
    @Param('gateway') gateway: PaymentGateway,
    @Param('tenantId') tenantId: string,
    @Param('hotelId') hotelId: string,
    @Body() webhookData: any,
    @Headers() headers: any,
    @Req() request: any,
  ) {
    this.logger.log(`Received multi-level webhook from ${gateway} for tenant ${tenantId}, hotel ${hotelId}`);
    
    // Validate UUID format for tenantId and hotelId
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(tenantId)) {
      throw new BadRequestException('Invalid tenantId format');
    }
    if (!uuidRegex.test(hotelId)) {
      throw new BadRequestException('Invalid hotelId format');
    }

    // Extract client IP for security validation
    const clientIp = request.ip || request.connection.remoteAddress || request.headers['x-forwarded-for'];
    
    // Validate webhook source
    const sourceValidation = await this.webhookSecurityService.validateWebhookSource(
      tenantId,
      hotelId,
      gateway,
      clientIp,
    );
    
    if (!sourceValidation.success) {
      this.logger.error(`Webhook source validation failed: ${sourceValidation.error}`);
      throw new BadRequestException(sourceValidation.error);
    }

    // Extract signature from headers based on gateway
    let signature: string | undefined;
    switch (gateway) {
      case PaymentGateway.STRIPE:
        signature = headers['stripe-signature'];
        break;
      case PaymentGateway.VNPAY:
      case PaymentGateway.ONEPAY:
        // For VNPay/OnePay, signature is typically in the webhook data itself
        signature = webhookData.vnp_SecureHash || webhookData.vpc_SecureHash;
        break;
      default:
        signature = headers['x-webhook-signature'];
    }
    
    return this.webhookService.processWebhookWithSecurity(
      gateway, 
      webhookData, 
      tenantId, 
      hotelId, 
      signature,
    );
  }

  @Post(':gateway')
  @ApiOperation({ 
    summary: 'Legacy webhook endpoint for payment gateway notifications (deprecated)',
    deprecated: true,
    description: 'This endpoint is deprecated. Use the multi-level endpoint with tenantId and hotelId parameters instead.'
  })
  @ApiParam({ name: 'gateway', enum: PaymentGateway, description: 'Payment gateway type' })
  @ApiResponse({ status: 200, description: 'Webhook processed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid webhook data' })
  async handleLegacyWebhook(
    @Param('gateway') gateway: PaymentGateway,
    @Body() webhookData: any,
  ) {
    this.logger.warn(`Received legacy webhook from ${gateway} - consider migrating to multi-level endpoint`);
    return this.webhookService.processWebhook(gateway, webhookData);
  }
}
