import { Controller, Get, Post, Body, Param, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { RefundsService } from './refunds.service';
import { Refund, RefundReason, RefundType } from './entities/refund.entity';

@ApiTags('refunds')
@Controller('refunds')
export class RefundsController {
  private readonly logger = new Logger(RefundsController.name);

  constructor(private readonly refundsService: RefundsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new refund request' })
  @ApiResponse({ status: 201, description: 'Refund request created' })
  async createRefund(@Body() createRefundDto: Partial<Refund>) {
    this.logger.log(`Creating refund request for payment ${createRefundDto.paymentId}`);
    return this.refundsService.create(createRefundDto);
  }

  @Get()
  @ApiOperation({ summary: 'Find all refunds with optional filtering' })
  @ApiResponse({ status: 200, description: 'List of refunds' })
  async findAll(
    @Query('tenantId') tenantId?: string,
    @Query('paymentId') paymentId?: string,
    @Query('bookingId') bookingId?: string,
    @Query('status') status?: string,
  ) {
    const filters: Partial<Refund> = {};
    
    if (tenantId) filters.tenantId = tenantId;
    if (paymentId) filters.paymentId = paymentId;
    if (bookingId) filters.bookingId = bookingId;
    if (status) filters.status = status as any;
    
    return this.refundsService.findAll(filters);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Find refund by ID' })
  @ApiResponse({ status: 200, description: 'Refund details' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  async findOne(@Param('id') id: string) {
    return this.refundsService.findOne(id);
  }

  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve a refund request' })
  @ApiResponse({ status: 200, description: 'Refund approved' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  async approveRefund(
    @Param('id') id: string,
    @Body() approveDto: { approvedBy: string },
  ) {
    this.logger.log(`Approving refund ${id} by ${approveDto.approvedBy}`);
    return this.refundsService.approveRefund(id, approveDto.approvedBy);
  }

  @Post('automatic')
  @ApiOperation({ summary: 'Create an automatic refund' })
  @ApiResponse({ status: 201, description: 'Automatic refund created and processed' })
  async createAutomaticRefund(
    @Body() autoRefundDto: {
      paymentId: string;
      tenantId: string;
      reason: RefundReason;
      amount?: number;
      notes?: string;
    },
  ) {
    this.logger.log(`Creating automatic refund for payment ${autoRefundDto.paymentId}`);
    
    return this.refundsService.createAutomaticRefund(
      autoRefundDto.paymentId,
      autoRefundDto.tenantId,
      autoRefundDto.reason,
      autoRefundDto.amount,
      autoRefundDto.notes,
    );
  }
}
