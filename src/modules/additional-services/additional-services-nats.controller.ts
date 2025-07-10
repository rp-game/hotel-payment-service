import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AdditionalServicesService } from './additional-services.service';
import { CreateAdditionalServiceDto, UpdateAdditionalServiceDto } from './dto/create-additional-service.dto';
import { CreateServiceBookingDto, UpdateServiceBookingDto } from './dto/create-service-booking.dto';
import { ServiceType, ServiceCategory } from './entities/additional-service.entity';
import { BookingStatus } from './entities/service-booking.entity';

@Controller()
export class AdditionalServicesNatsController {
  constructor(private readonly additionalServicesService: AdditionalServicesService) {}

  // Services NATS patterns
  @MessagePattern('additional-services.service.create')
  async createService(@Payload() data: CreateAdditionalServiceDto) {
    return await this.additionalServicesService.createService(data);
  }

  @MessagePattern('additional-services.service.findAll')
  async findAllServices(@Payload() data: {
    tenantId?: string;
    hotelId?: string;
    serviceType?: ServiceType;
    category?: ServiceCategory;
    isActive?: boolean;
    isAvailable?: boolean;
  }) {
    return await this.additionalServicesService.findAllServices(data);
  }

  @MessagePattern('additional-services.service.findOne')
  async findOneService(@Payload() data: { id: string; tenantId?: string }) {
    return await this.additionalServicesService.findOneService(data.id, data.tenantId);
  }

  @MessagePattern('additional-services.service.update')
  async updateService(@Payload() data: {
    id: string;
    updateServiceDto: UpdateAdditionalServiceDto;
    tenantId?: string;
  }) {
    return await this.additionalServicesService.updateService(data.id, data.updateServiceDto, data.tenantId);
  }

  @MessagePattern('additional-services.service.remove')
  async removeService(@Payload() data: { id: string; tenantId?: string }) {
    return await this.additionalServicesService.removeService(data.id, data.tenantId);
  }

  // Bookings NATS patterns
  @MessagePattern('additional-services.booking.create')
  async createBooking(@Payload() data: CreateServiceBookingDto) {
    return await this.additionalServicesService.createBooking(data);
  }

  @MessagePattern('additional-services.booking.findAll')
  async findAllBookings(@Payload() data: {
    tenantId?: string;
    hotelId?: string;
    serviceId?: string;
    customerId?: string;
    bookingId?: string;
    status?: BookingStatus;
    serviceDateFrom?: string;
    serviceDateTo?: string;
  }) {
    return await this.additionalServicesService.findAllBookings(data);
  }

  @MessagePattern('additional-services.booking.findOne')
  async findOneBooking(@Payload() data: { id: string; tenantId?: string }) {
    return await this.additionalServicesService.findOneBooking(data.id, data.tenantId);
  }

  @MessagePattern('additional-services.booking.update')
  async updateBooking(@Payload() data: {
    id: string;
    updateBookingDto: UpdateServiceBookingDto;
    tenantId?: string;
  }) {
    return await this.additionalServicesService.updateBooking(data.id, data.updateBookingDto, data.tenantId);
  }

  @MessagePattern('additional-services.booking.remove')
  async removeBooking(@Payload() data: { id: string; tenantId?: string }) {
    return await this.additionalServicesService.removeBooking(data.id, data.tenantId);
  }

  // Statistics NATS patterns
  @MessagePattern('additional-services.stats')
  async getStats(@Payload() data: { tenantId: string; hotelId?: string }) {
    if (!data.tenantId) {
      throw new Error('tenantId is required for stats');
    }
    return await this.additionalServicesService.getServiceStats(data.tenantId, data.hotelId);
  }

  // Quick access patterns
  @MessagePattern('additional-services.service.findByType')
  async findServicesByType(@Payload() data: {
    tenantId: string;
    serviceType: ServiceType;
    hotelId?: string;
  }) {
    return await this.additionalServicesService.findAllServices({
      tenantId: data.tenantId,
      hotelId: data.hotelId,
      serviceType: data.serviceType,
      isActive: true,
      isAvailable: true,
    });
  }

  @MessagePattern('additional-services.service.findByCategory')
  async findServicesByCategory(@Payload() data: {
    tenantId: string;
    category: ServiceCategory;
    hotelId?: string;
  }) {
    return await this.additionalServicesService.findAllServices({
      tenantId: data.tenantId,
      hotelId: data.hotelId,
      category: data.category,
      isActive: true,
      isAvailable: true,
    });
  }

  @MessagePattern('additional-services.booking.findByCustomer')
  async findBookingsByCustomer(@Payload() data: {
    tenantId: string;
    customerId: string;
    hotelId?: string;
  }) {
    return await this.additionalServicesService.findAllBookings({
      tenantId: data.tenantId,
      hotelId: data.hotelId,
      customerId: data.customerId,
    });
  }

  @MessagePattern('additional-services.booking.findByStatus')
  async findBookingsByStatus(@Payload() data: {
    tenantId: string;
    status: BookingStatus;
    hotelId?: string;
  }) {
    return await this.additionalServicesService.findAllBookings({
      tenantId: data.tenantId,
      hotelId: data.hotelId,
      status: data.status,
    });
  }

  @MessagePattern('additional-services.booking.updateStatus')
  async updateBookingStatus(@Payload() data: {
    id: string;
    status: BookingStatus;
    tenantId?: string;
    updatedBy?: string;
  }) {
    return await this.additionalServicesService.updateBooking(data.id, {
      status: data.status,
      updated_by: data.updatedBy,
    }, data.tenantId);
  }

  // Dashboard patterns
  @MessagePattern('additional-services.dashboard')
  async getDashboard(@Payload() data: { tenantId: string; hotelId?: string }) {
    const [services, bookings, stats] = await Promise.all([
      this.additionalServicesService.findAllServices({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        isActive: true,
      }),
      this.additionalServicesService.findAllBookings({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
      }),
      this.additionalServicesService.getServiceStats(data.tenantId, data.hotelId),
    ]);

    const today = new Date().toISOString().split('T')[0];
    const todayBookings = bookings.filter(b => 
      b.service_date.toISOString().split('T')[0] === today
    );

    return {
      overview: stats,
      todayBookings: todayBookings.length,
      pendingBookings: bookings.filter(b => b.status === BookingStatus.PENDING).length,
      activeServices: services.filter(s => s.is_available).length,
      topServices: services
        .slice(0, 5)
        .map(s => ({
          id: s.id,
          name: s.name,
          service_type: s.service_type,
          base_price: s.base_price,
          bookings_count: bookings.filter(b => b.service_id === s.id).length,
        })),
      recentBookings: bookings
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 10),
    };
  }
}