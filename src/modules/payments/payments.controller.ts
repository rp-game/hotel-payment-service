import { Controller, Get, Post, Body, Patch, Param, Delete, Query, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiQuery, ApiParam } from '@nestjs/swagger';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { Payment } from './entities/payment.entity';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new payment' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Payment created successfully', type: Payment })
  create(@Body() createPaymentDto: CreatePaymentDto): Promise<Payment> {
    return this.paymentsService.create(createPaymentDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all payments for a tenant and optionally a hotel' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payments retrieved successfully', type: [Payment] })
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ): Promise<Payment[]> {
    return this.paymentsService.findAll(tenantId, hotelId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a payment by ID' })
  @ApiParam({ name: 'id', description: 'Payment ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment retrieved successfully', type: Payment })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment not found' })
  findOne(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Payment> {
    return this.paymentsService.findOne(id, tenantId);
  }

  @Get('booking/:bookingId')
  @ApiOperation({ summary: 'Get payments by booking ID' })
  @ApiParam({ name: 'bookingId', description: 'Booking ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payments retrieved successfully', type: [Payment] })
  findByBookingId(
    @Param('bookingId') bookingId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Payment[]> {
    return this.paymentsService.findByBookingId(bookingId, tenantId);
  }

  @Get('invoice/:invoiceId')
  @ApiOperation({ summary: 'Get payments by invoice ID' })
  @ApiParam({ name: 'invoiceId', description: 'Invoice ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payments retrieved successfully', type: [Payment] })
  findByInvoiceId(
    @Param('invoiceId') invoiceId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Payment[]> {
    return this.paymentsService.findByInvoiceId(invoiceId, tenantId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a payment' })
  @ApiParam({ name: 'id', description: 'Payment ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment updated successfully', type: Payment })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment not found' })
  update(
    @Param('id') id: string,
    @Body() updatePaymentDto: UpdatePaymentDto,
    @Query('tenantId') tenantId: string,
  ): Promise<Payment> {
    return this.paymentsService.update(id, updatePaymentDto, tenantId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a payment' })
  @ApiParam({ name: 'id', description: 'Payment ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Payment deleted successfully' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment not found' })
  async remove(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<void> {
    await this.paymentsService.remove(id, tenantId);
  }

  @MessagePattern('payment.stats')
  async getPaymentStats(@Payload() data: any) {
    console.log('Received payment stats request:', data);
    return this.paymentsService.getStats(data);
  }

  @MessagePattern('invoice.findAll')
  async findAllInvoices(@Payload() data: any) {
    console.log('Received invoice.findAll request:', data);
    return this.paymentsService.findAllInvoices(data);
  }

  @MessagePattern('invoice.findOne')
  async findOneInvoice(@Payload() data: any) {
    console.log('Received invoice.findOne request:', data);
    return this.paymentsService.findOneInvoice(data);
  }

  @MessagePattern('invoice.create')
  async createInvoice(@Payload() data: any) {
    console.log('Received invoice.create request:', data);
    return this.paymentsService.createInvoice(data);
  }

  @MessagePattern('invoice.update')
  async updateInvoice(@Payload() data: any) {
    console.log('Received invoice.update request:', data);
    return this.paymentsService.updateInvoice(data);
  }

  @MessagePattern('invoice.delete')
  async deleteInvoice(@Payload() data: any) {
    console.log('Received invoice.delete request:', data);
    return this.paymentsService.deleteInvoice(data);
  }

  @MessagePattern('transaction.findAll')
  async findAllTransactions(@Payload() data: any) {
    console.log('Received transaction.findAll request:', data);
    return this.paymentsService.findAllTransactions(data);
  }

  @MessagePattern('transaction.findOne')
  async findOneTransaction(@Payload() data: any) {
    console.log('Received transaction.findOne request:', data);
    return this.paymentsService.findOneTransaction(data);
  }

  @MessagePattern('transaction.create')
  async createTransaction(@Payload() data: any) {
    console.log('Received transaction.create request:', data);
    return this.paymentsService.createTransaction(data);
  }

  @MessagePattern('transaction.update')
  async updateTransaction(@Payload() data: any) {
    console.log('Received transaction.update request:', data);
    return this.paymentsService.updateTransaction(data);
  }

  @MessagePattern('transaction.retry')
  async retryTransaction(@Payload() data: any) {
    console.log('Received transaction.retry request:', data);
    return this.paymentsService.retryTransaction(data);
  }

  @MessagePattern('transaction.refund')
  async refundTransaction(@Payload() data: any) {
    console.log('Received transaction.refund request:', data);
    return this.paymentsService.refundTransaction(data);
  }
}
