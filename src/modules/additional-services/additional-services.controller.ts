import { Controller, Get, Post, Body, Patch, Param, Delete, Query, Headers } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { AdditionalServicesService } from './additional-services.service';
import { CreateAdditionalServiceDto, UpdateAdditionalServiceDto } from './dto/create-additional-service.dto';
import { CreateServiceBookingDto, UpdateServiceBookingDto } from './dto/create-service-booking.dto';
import { ServiceType, ServiceCategory } from './entities/additional-service.entity';
import { BookingStatus } from './entities/service-booking.entity';

@ApiTags('Additional Services')
@Controller('additional-services')
export class AdditionalServicesController {
  constructor(private readonly additionalServicesService: AdditionalServicesService) {}

  // Services endpoints
  @Post('services')
  @ApiOperation({ summary: 'Create a new additional service' })
  @ApiResponse({ status: 201, description: 'Service created successfully' })
  async createService(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-user-id') userId: string,
    @Body() createServiceDto: CreateAdditionalServiceDto
  ) {
    return await this.additionalServicesService.createService({
      ...createServiceDto,
      tenant_id: tenantId,
      created_by: userId,
    });
  }

  @Get('services')
  @ApiOperation({ summary: 'Get all additional services' })
  @ApiQuery({ name: 'hotel_id', required: false, description: 'Filter by hotel ID' })
  @ApiQuery({ name: 'service_type', required: false, enum: ServiceType, description: 'Filter by service type' })
  @ApiQuery({ name: 'category', required: false, enum: ServiceCategory, description: 'Filter by category' })
  @ApiQuery({ name: 'is_active', required: false, type: Boolean, description: 'Filter by active status' })
  @ApiQuery({ name: 'is_available', required: false, type: Boolean, description: 'Filter by availability' })
  @ApiResponse({ status: 200, description: 'Services retrieved successfully' })
  async findAllServices(
    @Headers('x-tenant-id') tenantId: string,
    @Query('hotel_id') hotelId?: string,
    @Query('service_type') serviceType?: ServiceType,
    @Query('category') category?: ServiceCategory,
    @Query('is_active') isActive?: boolean,
    @Query('is_available') isAvailable?: boolean
  ) {
    return await this.additionalServicesService.findAllServices({
      tenantId,
      hotelId,
      serviceType,
      category,
      isActive,
      isAvailable,
    });
  }

  @Get('services/:id')
  @ApiOperation({ summary: 'Get a service by ID' })
  @ApiParam({ name: 'id', description: 'Service ID' })
  @ApiResponse({ status: 200, description: 'Service retrieved successfully' })
  async findOneService(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    return await this.additionalServicesService.findOneService(id, tenantId);
  }

  @Patch('services/:id')
  @ApiOperation({ summary: 'Update a service' })
  @ApiParam({ name: 'id', description: 'Service ID' })
  @ApiResponse({ status: 200, description: 'Service updated successfully' })
  async updateService(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-user-id') userId: string,
    @Param('id') id: string,
    @Body() updateServiceDto: UpdateAdditionalServiceDto
  ) {
    return await this.additionalServicesService.updateService(id, {
      ...updateServiceDto,
      updated_by: userId,
    }, tenantId);
  }

  @Delete('services/:id')
  @ApiOperation({ summary: 'Delete a service' })
  @ApiParam({ name: 'id', description: 'Service ID' })
  @ApiResponse({ status: 200, description: 'Service deleted successfully' })
  async removeService(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    return await this.additionalServicesService.removeService(id, tenantId);
  }

  // Bookings endpoints
  @Post('bookings')
  @ApiOperation({ summary: 'Create a new service booking' })
  @ApiResponse({ status: 201, description: 'Booking created successfully' })
  async createBooking(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-user-id') userId: string,
    @Body() createBookingDto: CreateServiceBookingDto
  ) {
    return await this.additionalServicesService.createBooking({
      ...createBookingDto,
      tenant_id: tenantId,
      created_by: userId,
    });
  }

  @Get('bookings')
  @ApiOperation({ summary: 'Get all service bookings' })
  @ApiQuery({ name: 'hotel_id', required: false, description: 'Filter by hotel ID' })
  @ApiQuery({ name: 'service_id', required: false, description: 'Filter by service ID' })
  @ApiQuery({ name: 'customer_id', required: false, description: 'Filter by customer ID' })
  @ApiQuery({ name: 'booking_id', required: false, description: 'Filter by booking ID' })
  @ApiQuery({ name: 'status', required: false, enum: BookingStatus, description: 'Filter by status' })
  @ApiQuery({ name: 'service_date_from', required: false, description: 'Filter by service date from' })
  @ApiQuery({ name: 'service_date_to', required: false, description: 'Filter by service date to' })
  @ApiResponse({ status: 200, description: 'Bookings retrieved successfully' })
  async findAllBookings(
    @Headers('x-tenant-id') tenantId: string,
    @Query('hotel_id') hotelId?: string,
    @Query('service_id') serviceId?: string,
    @Query('customer_id') customerId?: string,
    @Query('booking_id') bookingId?: string,
    @Query('status') status?: BookingStatus,
    @Query('service_date_from') serviceDateFrom?: string,
    @Query('service_date_to') serviceDateTo?: string
  ) {
    return await this.additionalServicesService.findAllBookings({
      tenantId,
      hotelId,
      serviceId,
      customerId,
      bookingId,
      status,
      serviceDateFrom,
      serviceDateTo,
    });
  }

  @Get('bookings/:id')
  @ApiOperation({ summary: 'Get a booking by ID' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  @ApiResponse({ status: 200, description: 'Booking retrieved successfully' })
  async findOneBooking(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    return await this.additionalServicesService.findOneBooking(id, tenantId);
  }

  @Patch('bookings/:id')
  @ApiOperation({ summary: 'Update a booking' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  @ApiResponse({ status: 200, description: 'Booking updated successfully' })
  async updateBooking(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-user-id') userId: string,
    @Param('id') id: string,
    @Body() updateBookingDto: UpdateServiceBookingDto
  ) {
    return await this.additionalServicesService.updateBooking(id, {
      ...updateBookingDto,
      updated_by: userId,
    }, tenantId);
  }

  @Delete('bookings/:id')
  @ApiOperation({ summary: 'Delete a booking' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  @ApiResponse({ status: 200, description: 'Booking deleted successfully' })
  async removeBooking(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    return await this.additionalServicesService.removeBooking(id, tenantId);
  }

  // Statistics endpoint
  @Get('stats')
  @ApiOperation({ summary: 'Get additional services statistics' })
  @ApiQuery({ name: 'hotel_id', required: false, description: 'Filter by hotel ID' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  async getStats(
    @Headers('x-tenant-id') tenantId: string,
    @Query('hotel_id') hotelId?: string
  ) {
    return await this.additionalServicesService.getServiceStats(tenantId, hotelId);
  }
}