import { Controller, Get, Post, Body, Patch, Param, Delete, Query, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiQuery, ApiParam } from '@nestjs/swagger';
import { SettingsService } from './settings.service';
import { CreatePaymentSettingDto } from './dto/create-payment-setting.dto';
import { UpdatePaymentSettingDto } from './dto/update-payment-setting.dto';
import { PaymentSetting } from './entities/payment-setting.entity';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';

@ApiTags('payment-settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new payment setting' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Payment setting created successfully', type: PaymentSetting })
  create(@Body() createSettingDto: CreatePaymentSettingDto): Promise<PaymentSetting> {
    return this.settingsService.create(createSettingDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all payment settings for a tenant and optionally a hotel' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment settings retrieved successfully', type: [PaymentSetting] })
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ): Promise<PaymentSetting[]> {
    return this.settingsService.findAll(tenantId, hotelId);
  }

  @Get('active')
  @ApiOperation({ summary: 'Get all active payment gateways for a tenant and optionally a hotel' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Active payment gateways retrieved successfully', type: [PaymentSetting] })
  findActiveGateways(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ): Promise<PaymentSetting[]> {
    return this.settingsService.findActiveGateways(tenantId, hotelId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a payment setting by ID' })
  @ApiParam({ name: 'id', description: 'Payment setting ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment setting retrieved successfully', type: PaymentSetting })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment setting not found' })
  findOne(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<PaymentSetting> {
    return this.settingsService.findOne(id, tenantId);
  }

  @Get('gateway/:gatewayType')
  @ApiOperation({ summary: 'Get payment setting by gateway type' })
  @ApiParam({ name: 'gatewayType', description: 'Payment gateway type', enum: PaymentGateway })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'hotelId', required: false, description: 'Hotel ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment setting retrieved successfully', type: PaymentSetting })
  findByGateway(
    @Param('gatewayType') gatewayType: PaymentGateway,
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId?: string,
  ): Promise<PaymentSetting | null> {
    return this.settingsService.findByGateway(gatewayType, tenantId, hotelId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a payment setting' })
  @ApiParam({ name: 'id', description: 'Payment setting ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment setting updated successfully', type: PaymentSetting })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment setting not found' })
  update(
    @Param('id') id: string,
    @Body() updateSettingDto: UpdatePaymentSettingDto,
    @Query('tenantId') tenantId: string,
  ): Promise<PaymentSetting> {
    return this.settingsService.update(id, tenantId, updateSettingDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a payment setting' })
  @ApiParam({ name: 'id', description: 'Payment setting ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Payment setting deleted successfully' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment setting not found' })
  async remove(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<void> {
    await this.settingsService.remove(id, tenantId);
  }

  @Patch(':id/toggle')
  @ApiOperation({ summary: 'Toggle active status of a payment setting' })
  @ApiParam({ name: 'id', description: 'Payment setting ID' })
  @ApiQuery({ name: 'tenantId', required: true, description: 'Tenant ID' })
  @ApiQuery({ name: 'active', required: true, description: 'Active status' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Payment setting active status toggled successfully', type: PaymentSetting })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Payment setting not found' })
  toggleActive(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
    @Query('active') active: boolean,
  ): Promise<PaymentSetting> {
    return this.settingsService.toggleActive(id, active, tenantId);
  }
}
