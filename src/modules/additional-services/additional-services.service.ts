import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { AdditionalService, ServiceType, ServiceCategory, PricingType } from './entities/additional-service.entity';
import { ServiceBooking, BookingStatus } from './entities/service-booking.entity';
import { CreateAdditionalServiceDto, UpdateAdditionalServiceDto } from './dto/create-additional-service.dto';
import { CreateServiceBookingDto, UpdateServiceBookingDto } from './dto/create-service-booking.dto';

@Injectable()
export class AdditionalServicesService {
  constructor(
    @InjectRepository(AdditionalService)
    private readonly serviceRepository: Repository<AdditionalService>,
    @InjectRepository(ServiceBooking)
    private readonly bookingRepository: Repository<ServiceBooking>,
  ) {}

  // Additional Services CRUD
  async createService(createServiceDto: CreateAdditionalServiceDto): Promise<AdditionalService> {
    // Check if service code already exists
    const existingService = await this.serviceRepository.findOne({
      where: { 
        code: createServiceDto.code, 
        tenant_id: createServiceDto.tenant_id 
      }
    });

    if (existingService) {
      throw new BadRequestException(`Service with code ${createServiceDto.code} already exists`);
    }

    const service = this.serviceRepository.create(createServiceDto);
    const savedService = await this.serviceRepository.save(service);
    
    // Calculate final price
    return this.calculateServicePrices(savedService);
  }

  async findAllServices(filters: {
    tenantId?: string;
    hotelId?: string;
    serviceType?: ServiceType;
    category?: ServiceCategory;
    isActive?: boolean;
    isAvailable?: boolean;
  }): Promise<AdditionalService[]> {
    const queryBuilder = this.serviceRepository.createQueryBuilder('service');
    
    if (filters.tenantId) {
      queryBuilder.andWhere('service.tenant_id = :tenantId', { tenantId: filters.tenantId });
    }
    
    if (filters.hotelId) {
      queryBuilder.andWhere('service.hotel_id = :hotelId', { hotelId: filters.hotelId });
    }
    
    if (filters.serviceType) {
      queryBuilder.andWhere('service.service_type = :serviceType', { serviceType: filters.serviceType });
    }
    
    if (filters.category) {
      queryBuilder.andWhere('service.category = :category', { category: filters.category });
    }
    
    if (filters.isActive !== undefined) {
      queryBuilder.andWhere('service.is_active = :isActive', { isActive: filters.isActive });
    }
    
    if (filters.isAvailable !== undefined) {
      queryBuilder.andWhere('service.is_available = :isAvailable', { isAvailable: filters.isAvailable });
    }
    
    queryBuilder.orderBy('service.name', 'ASC');
    
    const services = await queryBuilder.getMany();
    return services.map(service => this.calculateServicePrices(service));
  }

  async findOneService(id: string, tenantId?: string): Promise<AdditionalService> {
    const queryBuilder = this.serviceRepository.createQueryBuilder('service')
      .where('service.id = :id', { id });
    
    if (tenantId) {
      queryBuilder.andWhere('service.tenant_id = :tenantId', { tenantId });
    }
    
    const service = await queryBuilder.getOne();
    
    if (!service) {
      throw new NotFoundException(`Service with ID "${id}" not found`);
    }
    
    return this.calculateServicePrices(service);
  }

  async updateService(id: string, updateServiceDto: UpdateAdditionalServiceDto, tenantId?: string): Promise<AdditionalService> {
    const service = await this.findOneService(id, tenantId);
    
    Object.assign(service, updateServiceDto);
    const updatedService = await this.serviceRepository.save(service);
    
    return this.calculateServicePrices(updatedService);
  }

  async removeService(id: string, tenantId?: string): Promise<void> {
    const service = await this.findOneService(id, tenantId);
    await this.serviceRepository.remove(service);
  }

  // Service Bookings CRUD
  async createBooking(createBookingDto: CreateServiceBookingDto): Promise<ServiceBooking> {
    const service = await this.findOneService(createBookingDto.service_id, createBookingDto.tenant_id);
    
    // Validate availability
    if (!service.is_available || !service.is_active) {
      throw new BadRequestException('Service is not available for booking');
    }
    
    // Calculate amounts
    const totalAmount = createBookingDto.unit_price * createBookingDto.quantity;
    const taxAmount = service.is_taxable ? (totalAmount * service.tax_rate) / 100 : 0;
    const finalAmount = totalAmount + taxAmount;
    
    const booking = this.bookingRepository.create({
      ...createBookingDto,
      total_amount: totalAmount,
      tax_amount: taxAmount,
      final_amount: finalAmount,
      status: BookingStatus.PENDING,
    });
    
    return await this.bookingRepository.save(booking);
  }

  async findAllBookings(filters: {
    tenantId?: string;
    hotelId?: string;
    serviceId?: string;
    customerId?: string;
    bookingId?: string;
    status?: BookingStatus;
    serviceDateFrom?: string;
    serviceDateTo?: string;
  }): Promise<ServiceBooking[]> {
    const queryBuilder = this.bookingRepository.createQueryBuilder('booking')
      .leftJoinAndSelect('booking.service', 'service');
    
    if (filters.tenantId) {
      queryBuilder.andWhere('booking.tenant_id = :tenantId', { tenantId: filters.tenantId });
    }
    
    if (filters.hotelId) {
      queryBuilder.andWhere('booking.hotel_id = :hotelId', { hotelId: filters.hotelId });
    }
    
    if (filters.serviceId) {
      queryBuilder.andWhere('booking.service_id = :serviceId', { serviceId: filters.serviceId });
    }
    
    if (filters.customerId) {
      queryBuilder.andWhere('booking.customer_id = :customerId', { customerId: filters.customerId });
    }
    
    if (filters.bookingId) {
      queryBuilder.andWhere('booking.booking_id = :bookingId', { bookingId: filters.bookingId });
    }
    
    if (filters.status) {
      queryBuilder.andWhere('booking.status = :status', { status: filters.status });
    }
    
    if (filters.serviceDateFrom && filters.serviceDateTo) {
      queryBuilder.andWhere('booking.service_date BETWEEN :dateFrom AND :dateTo', {
        dateFrom: filters.serviceDateFrom,
        dateTo: filters.serviceDateTo
      });
    } else if (filters.serviceDateFrom) {
      queryBuilder.andWhere('booking.service_date >= :dateFrom', { dateFrom: filters.serviceDateFrom });
    } else if (filters.serviceDateTo) {
      queryBuilder.andWhere('booking.service_date <= :dateTo', { dateTo: filters.serviceDateTo });
    }
    
    queryBuilder.orderBy('booking.service_date', 'DESC');
    
    return await queryBuilder.getMany();
  }

  async findOneBooking(id: string, tenantId?: string): Promise<ServiceBooking> {
    const queryBuilder = this.bookingRepository.createQueryBuilder('booking')
      .leftJoinAndSelect('booking.service', 'service')
      .where('booking.id = :id', { id });
    
    if (tenantId) {
      queryBuilder.andWhere('booking.tenant_id = :tenantId', { tenantId });
    }
    
    const booking = await queryBuilder.getOne();
    
    if (!booking) {
      throw new NotFoundException(`Service booking with ID "${id}" not found`);
    }
    
    return booking;
  }

  async updateBooking(id: string, updateBookingDto: UpdateServiceBookingDto, tenantId?: string): Promise<ServiceBooking> {
    const booking = await this.findOneBooking(id, tenantId);
    
    // If quantity or service date changed, recalculate amounts
    if (updateBookingDto.quantity && updateBookingDto.quantity !== booking.quantity) {
      const totalAmount = booking.unit_price * updateBookingDto.quantity;
      const taxAmount = booking.service.is_taxable ? (totalAmount * booking.service.tax_rate) / 100 : 0;
      updateBookingDto['total_amount'] = totalAmount;
      updateBookingDto['tax_amount'] = taxAmount;
      updateBookingDto['final_amount'] = totalAmount + taxAmount;
    }
    
    Object.assign(booking, updateBookingDto);
    
    // Update timestamps based on status
    if (updateBookingDto.status) {
      const now = new Date();
      switch (updateBookingDto.status) {
        case BookingStatus.CONFIRMED:
          booking.confirmed_at = now;
          break;
        case BookingStatus.COMPLETED:
          booking.completed_at = now;
          break;
        case BookingStatus.CANCELLED:
          booking.cancelled_at = now;
          break;
      }
    }
    
    return await this.bookingRepository.save(booking);
  }

  async removeBooking(id: string, tenantId?: string): Promise<void> {
    const booking = await this.findOneBooking(id, tenantId);
    await this.bookingRepository.remove(booking);
  }

  // Statistics and Analytics
  async getServiceStats(tenantId: string, hotelId?: string): Promise<any> {
    const queryBuilder = this.serviceRepository.createQueryBuilder('service')
      .where('service.tenant_id = :tenantId', { tenantId });
    
    if (hotelId) {
      queryBuilder.andWhere('service.hotel_id = :hotelId', { hotelId });
    }
    
    const services = await queryBuilder.getMany();
    
    const bookingQueryBuilder = this.bookingRepository.createQueryBuilder('booking')
      .where('booking.tenant_id = :tenantId', { tenantId });
    
    if (hotelId) {
      bookingQueryBuilder.andWhere('booking.hotel_id = :hotelId', { hotelId });
    }
    
    const bookings = await bookingQueryBuilder.getMany();
    
    const stats = {
      totalServices: services.length,
      activeServices: services.filter(s => s.is_active).length,
      availableServices: services.filter(s => s.is_available).length,
      totalBookings: bookings.length,
      pendingBookings: bookings.filter(b => b.status === BookingStatus.PENDING).length,
      confirmedBookings: bookings.filter(b => b.status === BookingStatus.CONFIRMED).length,
      completedBookings: bookings.filter(b => b.status === BookingStatus.COMPLETED).length,
      totalRevenue: bookings
        .filter(b => b.status === BookingStatus.COMPLETED)
        .reduce((sum, b) => sum + Number(b.final_amount), 0),
      servicesByType: {},
      servicesByCategory: {},
    };
    
    // Group by service type and category
    services.forEach(service => {
      stats.servicesByType[service.service_type] = (stats.servicesByType[service.service_type] || 0) + 1;
      stats.servicesByCategory[service.category] = (stats.servicesByCategory[service.category] || 0) + 1;
    });
    
    return stats;
  }

  // Helper method to calculate prices
  private calculateServicePrices(service: AdditionalService): AdditionalService {
    const basePrice = Number(service.base_price);
    const taxAmount = service.is_taxable ? (basePrice * Number(service.tax_rate)) / 100 : 0;
    
    service.final_price = basePrice;
    service.total_with_tax = basePrice + taxAmount;
    
    return service;
  }
}