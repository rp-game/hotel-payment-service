import { Controller, Post, Get, Body, Param, Query, UseGuards, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentRetryService } from './payment-retry.service';

@ApiTags('payment-retry')
@Controller('payment-retry')
export class PaymentRetryController {
  private readonly logger = new Logger(PaymentRetryController.name);

  constructor(private readonly paymentRetryService: PaymentRetryService) {}

  @Post(':paymentId/retry')
  @ApiOperation({ summary: 'Retry a failed payment' })
  @ApiResponse({ status: 200, description: 'Payment retry initiated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid payment status or retry limit reached' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async retryPayment(
    @Param('paymentId') paymentId: string,
    @Query('tenantId') tenantId: string,
    @Body() retryData: any,
  ) {
    this.logger.log(`Retry request for payment ${paymentId}`);
    return this.paymentRetryService.retryPayment(paymentId, tenantId, retryData);
  }

  @Get(':paymentId/retry-eligibility')
  @ApiOperation({ summary: 'Check if a payment can be retried' })
  @ApiResponse({ status: 200, description: 'Retry eligibility information' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async checkRetryEligibility(
    @Param('paymentId') paymentId: string,
    @Query('tenantId') tenantId: string,
  ) {
    return this.paymentRetryService.checkRetryEligibility(paymentId, tenantId);
  }
}
