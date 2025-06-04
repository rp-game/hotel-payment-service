import { Controller, Get, Post, Body, Patch, Param, Delete, Query, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiQuery, ApiParam } from '@nestjs/swagger';
import { InvoicesService } from './invoices.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { Invoice } from './entities/invoice.entity';

@ApiTags('invoices')
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new invoice' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Invoice created successfully', type: Invoice })
  create(@Body() createInvoiceDto: CreateInvoiceDto): Promise<Invoice> {
    return this.invoicesService.create(createInvoiceDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all invoices for a tenant and optionally a hotel' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Invoices retrieved successfully', type: [Invoice] })
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ): Promise<Invoice[]> {
    return this.invoicesService.findAll(tenantId, hotelId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an invoice by ID' })
  @ApiParam({ name: 'id', description: 'Invoice ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Invoice retrieved successfully', type: Invoice })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Invoice not found' })
  findOne(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Invoice> {
    return this.invoicesService.findOne(id, tenantId);
  }

  @Get('booking/:bookingId')
  @ApiOperation({ summary: 'Get invoices by booking ID' })
  @ApiParam({ name: 'bookingId', description: 'Booking ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Invoices retrieved successfully', type: [Invoice] })
  findByBookingId(
    @Param('bookingId') bookingId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Invoice[]> {
    return this.invoicesService.findByBookingId(bookingId, tenantId);
  }

  @Get('customer/:customerId')
  @ApiOperation({ summary: 'Get invoices by customer ID' })
  @ApiParam({ name: 'customerId', description: 'Customer ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Invoices retrieved successfully', type: [Invoice] })
  findByCustomerId(
    @Param('customerId') customerId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Invoice[]> {
    return this.invoicesService.findByCustomerId(customerId, tenantId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an invoice' })
  @ApiParam({ name: 'id', description: 'Invoice ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Invoice updated successfully', type: Invoice })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Invoice not found' })
  update(
    @Param('id') id: string,
    @Body() updateInvoiceDto: UpdateInvoiceDto,
    @Query('tenantId') tenantId: string,
  ): Promise<Invoice> {
    return this.invoicesService.update(id, updateInvoiceDto, tenantId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an invoice' })
  @ApiParam({ name: 'id', description: 'Invoice ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Invoice deleted successfully' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Invoice not found' })
  async remove(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<void> {
    await this.invoicesService.remove(id, tenantId);
  }

  @Post(':id/issue')
  @ApiOperation({ summary: 'Issue an invoice' })
  @ApiParam({ name: 'id', description: 'Invoice ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Invoice issued successfully', type: Invoice })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Invoice not found' })
  issueInvoice(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Invoice> {
    return this.invoicesService.issueInvoice(id, tenantId);
  }

  @Post(':id/mark-paid')
  @ApiOperation({ summary: 'Mark an invoice as paid' })
  @ApiParam({ name: 'id', description: 'Invoice ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Invoice marked as paid successfully', type: Invoice })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Invoice not found' })
  markAsPaid(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Invoice> {
    return this.invoicesService.markAsPaid(id, tenantId);
  }
}
