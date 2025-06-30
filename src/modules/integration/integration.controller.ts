import { Controller, Post, Body, Param, Get, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PaymentIntegrationService, BookingPaymentRequest, BookingPaymentResponse, BookingRefundRequest, BookingRefundResponse } from './payment-integration.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';

@ApiTags('payment-integration')
@Controller('integration')
export class IntegrationController {
  private readonly logger = new Logger(IntegrationController.name);

  constructor(private readonly integrationService: PaymentIntegrationService) {}

  // REST API Endpoints

  @Post('booking/:bookingId/payment')
  @ApiOperation({ summary: 'Process payment for a booking' })
  @ApiResponse({ status: 201, description: 'Payment processed successfully' })
  @ApiResponse({ status: 400, description: 'Payment processing failed' })
  async processBookingPayment(
    @Param('bookingId') bookingId: string,
    @Body() paymentRequest: Omit<BookingPaymentRequest, 'bookingId'>,
  ): Promise<BookingPaymentResponse> {
    return this.integrationService.processBookingPayment({
      ...paymentRequest,
      bookingId,
    });
  }

  @Post('booking/:bookingId/payment/:paymentId/refund')
  @ApiOperation({ summary: 'Process refund for a booking payment' })
  @ApiResponse({ status: 201, description: 'Refund processed successfully' })
  @ApiResponse({ status: 400, description: 'Refund processing failed' })
  async processBookingRefund(
    @Param('bookingId') bookingId: string,
    @Param('paymentId') paymentId: string,
    @Body() refundRequest: Omit<BookingRefundRequest, 'bookingId' | 'paymentId'>,
  ): Promise<BookingRefundResponse> {
    return this.integrationService.processBookingRefund({
      ...refundRequest,
      bookingId,
      paymentId,
    });
  }

  @Post('payment/:paymentId/verify')
  @ApiOperation({ summary: 'Verify payment status' })
  @ApiResponse({ status: 200, description: 'Payment verification completed' })
  async verifyBookingPayment(
    @Param('paymentId') paymentId: string,
    @Body() verificationData: {
      tenantId: string;
      hotelId: string;
      gatewayParams: Record<string, any>;
    },
  ): Promise<BookingPaymentResponse> {
    return this.integrationService.verifyBookingPayment(
      verificationData.tenantId,
      verificationData.hotelId,
      paymentId,
      verificationData.gatewayParams,
    );
  }

  @Get('payment-methods')
  @ApiOperation({ summary: 'Get available payment methods' })
  @ApiResponse({ status: 200, description: 'Available payment methods retrieved' })
  async getAvailablePaymentMethods(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
  ) {
    return this.integrationService.getAvailablePaymentMethods(tenantId, hotelId);
  }

  @Post('webhook/:gateway')
  @ApiOperation({ summary: 'Handle payment gateway webhooks' })
  @ApiResponse({ status: 200, description: 'Webhook processed successfully' })
  async handlePaymentWebhook(
    @Param('gateway') gateway: PaymentGateway,
    @Body() webhookData: Record<string, any>,
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
  ) {
    return this.integrationService.handlePaymentWebhook(gateway, tenantId, hotelId, webhookData);
  }

  // Microservice Message Patterns

  @MessagePattern('payment.booking.process')
  async handleProcessBookingPayment(@Payload() request: BookingPaymentRequest): Promise<BookingPaymentResponse> {
    this.logger.log('Processing booking payment via microservice', { bookingId: request.bookingId });
    return this.integrationService.processBookingPayment(request);
  }

  @MessagePattern('payment.booking.refund')
  async handleProcessBookingRefund(@Payload() request: BookingRefundRequest): Promise<BookingRefundResponse> {
    this.logger.log('Processing booking refund via microservice', { 
      bookingId: request.bookingId, 
      paymentId: request.paymentId 
    });
    return this.integrationService.processBookingRefund(request);
  }

  @MessagePattern('payment.booking.verify')
  async handleVerifyBookingPayment(@Payload() request: {
    tenantId: string;
    hotelId: string;
    paymentId: string;
    gatewayParams: Record<string, any>;
  }): Promise<BookingPaymentResponse> {
    this.logger.log('Verifying booking payment via microservice', { paymentId: request.paymentId });
    return this.integrationService.verifyBookingPayment(
      request.tenantId,
      request.hotelId,
      request.paymentId,
      request.gatewayParams,
    );
  }

  @MessagePattern('payment.methods.get')
  async handleGetPaymentMethods(@Payload() request: { tenantId: string; hotelId: string }) {
    this.logger.log('Getting payment methods via microservice', request);
    return this.integrationService.getAvailablePaymentMethods(request.tenantId, request.hotelId);
  }

  @MessagePattern('payment.webhook.handle')
  async handleWebhookMessage(@Payload() request: {
    gateway: PaymentGateway;
    tenantId: string;
    hotelId: string;
    webhookData: Record<string, any>;
  }) {
    this.logger.log('Handling payment webhook via microservice', { 
      gateway: request.gateway,
      tenantId: request.tenantId,
      hotelId: request.hotelId 
    });
    return this.integrationService.handlePaymentWebhook(
      request.gateway,
      request.tenantId,
      request.hotelId,
      request.webhookData,
    );
  }
}