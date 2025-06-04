import { Controller, Get, Post, Body, Patch, Param, Delete, Query, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiQuery, ApiParam } from '@nestjs/swagger';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { PaymentTransaction } from './entities/payment-transaction.entity';

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new transaction' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Transaction created successfully', type: PaymentTransaction })
  create(@Body() createTransactionDto: CreateTransactionDto): Promise<PaymentTransaction> {
    return this.transactionsService.create(createTransactionDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all transactions for a tenant and optionally a hotel' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Transactions retrieved successfully', type: [PaymentTransaction] })
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ): Promise<PaymentTransaction[]> {
    return this.transactionsService.findAll(tenantId, hotelId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a transaction by ID' })
  @ApiParam({ name: 'id', description: 'Transaction ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Transaction retrieved successfully', type: PaymentTransaction })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Transaction not found' })
  findOne(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<PaymentTransaction> {
    return this.transactionsService.findOne(id, tenantId);
  }

  @Get('payment/:paymentId')
  @ApiOperation({ summary: 'Get transactions by payment ID' })
  @ApiParam({ name: 'paymentId', description: 'Payment ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Transactions retrieved successfully', type: [PaymentTransaction] })
  findByPaymentId(
    @Param('paymentId') paymentId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<PaymentTransaction[]> {
    return this.transactionsService.findByPaymentId(paymentId, tenantId);
  }

  @Get('invoice/:invoiceId')
  @ApiOperation({ summary: 'Get transactions by invoice ID' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Transactions retrieved successfully', type: [PaymentTransaction] })
  findByInvoiceId(
    @Param('invoiceId') invoiceId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<PaymentTransaction[]> {
    return this.transactionsService.findByInvoiceId(invoiceId, tenantId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a transaction' })
  @ApiParam({ name: 'id', description: 'Transaction ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Transaction updated successfully', type: PaymentTransaction })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Transaction not found' })
  update(
    @Param('id') id: string,
    @Body() updateTransactionDto: UpdateTransactionDto,
    @Query('tenantId') tenantId: string,
  ): Promise<PaymentTransaction> {
    return this.transactionsService.update(id, updateTransactionDto, tenantId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a transaction' })
  @ApiParam({ name: 'id', description: 'Transaction ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Transaction deleted successfully' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Transaction not found' })
  async remove(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<void> {
    await this.transactionsService.remove(id, tenantId);
  }
}
