import { Body, Controller, Get, Param, Post, Query, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiQuery, ApiParam } from '@nestjs/swagger';
import { GatewayService, PaymentRequest, PaymentResponse, RefundRequest, RefundResponse } from './gateway.service';
import { WebhookService } from './webhook.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

@ApiTags('payment-gateways')
@Controller('gateways')
export class GatewayController {
  constructor(
    private readonly gatewayService: GatewayService,
    private readonly webhookService: WebhookService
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
  @ApiOperation({ summary: 'Webhook endpoint for payment gateway notifications' })
  @ApiParam({ name: 'gateway', enum: PaymentGateway, description: 'Payment gateway type' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Webhook processed successfully' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid webhook data' })
  async handleWebhook(
    @Param('gateway') gateway: PaymentGateway,
    @Body() webhookData: any,
  ) {
    return this.webhookService.processWebhook(gateway, webhookData);
  }
}
