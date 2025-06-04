import { Controller, Get, Post, Body, Patch, Param, Delete, Query, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiQuery, ApiParam } from '@nestjs/swagger';
import { ReceivablesService } from './receivables.service';
import { CreateReceivableDto } from './dto/create-receivable.dto';
import { UpdateReceivableDto } from './dto/update-receivable.dto';
import { AccountReceivable } from './entities/account-receivable.entity';

@ApiTags('receivables')
@Controller('receivables')
export class ReceivablesController {
  constructor(private readonly receivablesService: ReceivablesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new account receivable' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Account receivable created successfully', type: AccountReceivable })
  create(@Body() createReceivableDto: CreateReceivableDto): Promise<AccountReceivable> {
    return this.receivablesService.create(createReceivableDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all account receivables for a tenant and optionally a hotel' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Account receivables retrieved successfully', type: [AccountReceivable] })
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ): Promise<AccountReceivable[]> {
    return this.receivablesService.findAll(tenantId, hotelId);
  }

  @Get('overdue')
  @ApiOperation({ summary: 'Get all overdue account receivables for a tenant and optionally a hotel' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Overdue account receivables retrieved successfully', type: [AccountReceivable] })
  findOverdue(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ): Promise<AccountReceivable[]> {
    return this.receivablesService.findOverdue(tenantId, hotelId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an account receivable by ID' })
  @ApiParam({ name: 'id', description: 'Account receivable ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Account receivable retrieved successfully', type: AccountReceivable })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Account receivable not found' })
  findOne(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<AccountReceivable> {
    return this.receivablesService.findOne(id, tenantId);
  }

  @Get('customer/:customerId')
  @ApiOperation({ summary: 'Get account receivables by customer ID' })
  @ApiParam({ name: 'customerId', description: 'Customer ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Account receivables retrieved successfully', type: [AccountReceivable] })
  findByCustomerId(
    @Param('customerId') customerId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<AccountReceivable[]> {
    return this.receivablesService.findByCustomerId(customerId, tenantId);
  }

  @Get('invoice/:invoiceId')
  @ApiOperation({ summary: 'Get account receivable by invoice ID' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Account receivable retrieved successfully', type: AccountReceivable })
  findByInvoiceId(
    @Param('invoiceId') invoiceId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<AccountReceivable | null> {
    return this.receivablesService.findByInvoiceId(invoiceId, tenantId);
  }

  @Get('booking/:bookingId')
  @ApiOperation({ summary: 'Get account receivable by booking ID' })
  @ApiParam({ name: 'bookingId', description: 'Booking ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Account receivable retrieved successfully', type: AccountReceivable })
  findByBookingId(
    @Param('bookingId') bookingId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<AccountReceivable | null> {
    return this.receivablesService.findByBookingId(bookingId, tenantId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an account receivable' })
  @ApiParam({ name: 'id', description: 'Account receivable ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Account receivable updated successfully', type: AccountReceivable })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Account receivable not found' })
  update(
    @Param('id') id: string,
    @Body() updateReceivableDto: UpdateReceivableDto,
    @Query('tenantId') tenantId: string,
  ): Promise<AccountReceivable> {
    return this.receivablesService.update(id, updateReceivableDto, tenantId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an account receivable' })
  @ApiParam({ name: 'id', description: 'Account receivable ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Account receivable deleted successfully' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Account receivable not found' })
  async remove(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<void> {
    await this.receivablesService.remove(id, tenantId);
  }

  @Post(':id/payment')
  @ApiOperation({ summary: 'Record a payment for an account receivable' })
  @ApiParam({ name: 'id', description: 'Account receivable ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'amount', required: true, description: 'Payment amount' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment recorded successfully', type: AccountReceivable })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Account receivable not found' })
  recordPayment(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
    @Query('amount') amount: number,
  ): Promise<AccountReceivable> {
    return this.receivablesService.recordPayment(id, amount, tenantId);
  }

  @Post(':id/write-off')
  @ApiOperation({ summary: 'Write off an account receivable' })
  @ApiParam({ name: 'id', description: 'Account receivable ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'notes', required: false, description: 'Notes about the write-off' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Account receivable written off successfully', type: AccountReceivable })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Account receivable not found' })
  writeOff(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
    @Query('notes') notes?: string,
  ): Promise<AccountReceivable> {
    return this.receivablesService.writeOff(id, tenantId, notes);
  }
}
