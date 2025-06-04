import { Controller, Get, Post, Body, Param, Put, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { OfflinePaymentsService } from './offline-payments.service';
import { OfflinePayment, OfflinePaymentMethod } from './entities/offline-payment.entity';

@ApiTags('offline-payments')
@Controller('offline-payments')
export class OfflinePaymentsController {
  private readonly logger = new Logger(OfflinePaymentsController.name);

  constructor(private readonly offlinePaymentsService: OfflinePaymentsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new offline payment' })
  @ApiResponse({ status: 201, description: 'Offline payment created' })
  async create(@Body() createOfflinePaymentDto: Partial<OfflinePayment>) {
    this.logger.log(`Creating offline payment for payment ${createOfflinePaymentDto.paymentId}`);
    
    // Generate receipt number if not provided
    if (!createOfflinePaymentDto.receiptNumber && createOfflinePaymentDto.tenantId) {
      createOfflinePaymentDto.receiptNumber = await this.offlinePaymentsService.generateReceiptNumber(
        createOfflinePaymentDto.tenantId,
        createOfflinePaymentDto.method as OfflinePaymentMethod,
      );
    }
    
    return this.offlinePaymentsService.create(createOfflinePaymentDto);
  }

  @Get()
  @ApiOperation({ summary: 'Find all offline payments with optional filtering' })
  @ApiResponse({ status: 200, description: 'List of offline payments' })
  async findAll(
    @Query('tenantId') tenantId?: string,
    @Query('paymentId') paymentId?: string,
    @Query('bookingId') bookingId?: string,
    @Query('status') status?: string,
    @Query('method') method?: string,
  ) {
    const filters: Partial<OfflinePayment> = {};
    
    if (tenantId) filters.tenantId = tenantId;
    if (paymentId) filters.paymentId = paymentId;
    if (bookingId) filters.bookingId = bookingId;
    if (status) filters.status = status as any;
    if (method) filters.method = method as any;
    
    return this.offlinePaymentsService.findAll(filters);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Find offline payment by ID' })
  @ApiResponse({ status: 200, description: 'Offline payment details' })
  @ApiResponse({ status: 404, description: 'Offline payment not found' })
  async findOne(@Param('id') id: string) {
    return this.offlinePaymentsService.findOne(id);
  }

  @Get('payment/:paymentId')
  @ApiOperation({ summary: 'Find offline payments by payment ID' })
  @ApiResponse({ status: 200, description: 'List of offline payments' })
  async findByPaymentId(@Param('paymentId') paymentId: string) {
    return this.offlinePaymentsService.findByPaymentId(paymentId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an offline payment' })
  @ApiResponse({ status: 200, description: 'Offline payment updated' })
  @ApiResponse({ status: 404, description: 'Offline payment not found' })
  async update(
    @Param('id') id: string,
    @Body() updateOfflinePaymentDto: Partial<OfflinePayment>,
  ) {
    this.logger.log(`Updating offline payment ${id}`);
    return this.offlinePaymentsService.update(id, updateOfflinePaymentDto);
  }

  @Post(':id/confirm')
  @ApiOperation({ summary: 'Confirm an offline payment' })
  @ApiResponse({ status: 200, description: 'Offline payment confirmed' })
  @ApiResponse({ status: 404, description: 'Offline payment not found' })
  async confirmPayment(
    @Param('id') id: string,
    @Body() confirmDto: { confirmedBy: string },
  ) {
    this.logger.log(`Confirming offline payment ${id} by ${confirmDto.confirmedBy}`);
    return this.offlinePaymentsService.confirmPayment(id, confirmDto.confirmedBy);
  }

  @Post(':id/reject')
  @ApiOperation({ summary: 'Reject an offline payment' })
  @ApiResponse({ status: 200, description: 'Offline payment rejected' })
  @ApiResponse({ status: 404, description: 'Offline payment not found' })
  async rejectPayment(
    @Param('id') id: string,
    @Body() rejectDto: { rejectedBy: string; reason: string },
  ) {
    this.logger.log(`Rejecting offline payment ${id} by ${rejectDto.rejectedBy}`);
    return this.offlinePaymentsService.rejectPayment(id, rejectDto.rejectedBy, rejectDto.reason);
  }

  @Post(':id/proof')
  @ApiOperation({ summary: 'Upload proof of payment' })
  @ApiResponse({ status: 200, description: 'Proof of payment uploaded' })
  @ApiResponse({ status: 404, description: 'Offline payment not found' })
  async uploadProofOfPayment(
    @Param('id') id: string,
    @Body() uploadDto: { fileUrl: string },
  ) {
    this.logger.log(`Uploading proof of payment for offline payment ${id}`);
    return this.offlinePaymentsService.uploadProofOfPayment(id, uploadDto.fileUrl);
  }
}
