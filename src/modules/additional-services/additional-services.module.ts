import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdditionalServicesService } from './additional-services.service';
import { AdditionalServicesController } from './additional-services.controller';
import { AdditionalServicesNatsController } from './additional-services-nats.controller';
import { AdditionalService } from './entities/additional-service.entity';
import { ServiceBooking } from './entities/service-booking.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AdditionalService,
      ServiceBooking,
    ]),
  ],
  controllers: [
    AdditionalServicesController,
    AdditionalServicesNatsController,
  ],
  providers: [AdditionalServicesService],
  exports: [AdditionalServicesService],
})
export class AdditionalServicesModule {}