import { Controller, Get, Post, Body, Param, Delete, Put, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { FeesService } from './fees.service';
import { Fee } from './entities/fee.entity';
import { Tax } from './entities/tax.entity';

@ApiTags('fees')
@Controller('fees')
export class FeesController {
  private readonly logger = new Logger(FeesController.name);

  constructor(private readonly feesService: FeesService) {}

  @Post('fee')
  @ApiOperation({ summary: 'Create a new fee' })
  @ApiResponse({ status: 201, description: 'Fee created successfully' })
  async createFee(@Body() createFeeDto: Partial<Fee>) {
    this.logger.log(`Creating new fee: ${createFeeDto.name}`);
    return this.feesService.createFee(createFeeDto);
  }

  @Get('fee')
  @ApiOperation({ summary: 'Find all fees with optional filtering' })
  @ApiResponse({ status: 200, description: 'List of fees' })
  async findAllFees(
    @Query('tenantId') tenantId?: string,
    @Query('hotelId') hotelId?: string,
    @Query('isActive') isActive?: boolean,
    @Query('category') category?: string,
  ) {
    const filters: Partial<Fee> = {};
    
    if (tenantId) filters.tenantId = tenantId;
    if (hotelId) filters.hotelId = hotelId;
    if (isActive !== undefined) filters.isActive = isActive;
    if (category) filters.category = category as any;
    
    return this.feesService.findAllFees(filters);
  }

  @Get('fee/:id')
  @ApiOperation({ summary: 'Find fee by ID' })
  @ApiResponse({ status: 200, description: 'Fee details' })
  @ApiResponse({ status: 404, description: 'Fee not found' })
  async findFeeById(@Param('id') id: string) {
    return this.feesService.findFeeById(id);
  }

  @Put('fee/:id')
  @ApiOperation({ summary: 'Update a fee' })
  @ApiResponse({ status: 200, description: 'Fee updated successfully' })
  @ApiResponse({ status: 404, description: 'Fee not found' })
  async updateFee(
    @Param('id') id: string,
    @Body() updateFeeDto: Partial<Fee>,
  ) {
    this.logger.log(`Updating fee ${id}`);
    return this.feesService.updateFee(id, updateFeeDto);
  }

  @Delete('fee/:id')
  @ApiOperation({ summary: 'Delete a fee' })
  @ApiResponse({ status: 200, description: 'Fee deleted successfully' })
  @ApiResponse({ status: 404, description: 'Fee not found' })
  async deleteFee(@Param('id') id: string) {
    this.logger.log(`Deleting fee ${id}`);
    await this.feesService.deleteFee(id);
    return { message: `Fee ${id} deleted successfully` };
  }

  @Post('tax')
  @ApiOperation({ summary: 'Create a new tax' })
  @ApiResponse({ status: 201, description: 'Tax created successfully' })
  async createTax(@Body() createTaxDto: Partial<Tax>) {
    this.logger.log(`Creating new tax: ${createTaxDto.name}`);
    return this.feesService.createTax(createTaxDto);
  }

  @Get('tax')
  @ApiOperation({ summary: 'Find all taxes with optional filtering' })
  @ApiResponse({ status: 200, description: 'List of taxes' })
  async findAllTaxes(
    @Query('tenantId') tenantId?: string,
    @Query('hotelId') hotelId?: string,
    @Query('countryCode') countryCode?: string,
    @Query('isActive') isActive?: boolean,
    @Query('type') type?: string,
  ) {
    const filters: Partial<Tax> = {};
    
    if (tenantId) filters.tenantId = tenantId;
    if (hotelId) filters.hotelId = hotelId;
    if (countryCode) filters.countryCode = countryCode;
    if (isActive !== undefined) filters.isActive = isActive;
    if (type) filters.type = type as any;
    
    return this.feesService.findAllTaxes(filters);
  }

  @Get('tax/:id')
  @ApiOperation({ summary: 'Find tax by ID' })
  @ApiResponse({ status: 200, description: 'Tax details' })
  @ApiResponse({ status: 404, description: 'Tax not found' })
  async findTaxById(@Param('id') id: string) {
    return this.feesService.findTaxById(id);
  }

  @Put('tax/:id')
  @ApiOperation({ summary: 'Update a tax' })
  @ApiResponse({ status: 200, description: 'Tax updated successfully' })
  @ApiResponse({ status: 404, description: 'Tax not found' })
  async updateTax(
    @Param('id') id: string,
    @Body() updateTaxDto: Partial<Tax>,
  ) {
    this.logger.log(`Updating tax ${id}`);
    return this.feesService.updateTax(id, updateTaxDto);
  }

  @Delete('tax/:id')
  @ApiOperation({ summary: 'Delete a tax' })
  @ApiResponse({ status: 200, description: 'Tax deleted successfully' })
  @ApiResponse({ status: 404, description: 'Tax not found' })
  async deleteTax(@Param('id') id: string) {
    this.logger.log(`Deleting tax ${id}`);
    await this.feesService.deleteTax(id);
    return { message: `Tax ${id} deleted successfully` };
  }

  @Get('calculate')
  @ApiOperation({ summary: 'Calculate fees and taxes for a payment' })
  @ApiResponse({ status: 200, description: 'Payment breakdown' })
  async calculatePaymentBreakdown(
    @Query('amount') amountStr: string,
    @Query('currency') currency: string,
    @Query('countryCode') countryCode: string,
    @Query('regionCode') regionCode?: string,
    @Query('cityCode') cityCode?: string,
    @Query('tenantId') tenantId?: string,
    @Query('hotelId') hotelId?: string,
  ) {
    const amount = parseFloat(amountStr);
    
    this.logger.log(`Calculating payment breakdown for ${amount} ${currency}`);
    
    return this.feesService.calculatePaymentBreakdown(
      amount,
      currency,
      countryCode,
      regionCode || null,
      cityCode || null,
      tenantId || '',
      hotelId || '',
    );
  }
}
