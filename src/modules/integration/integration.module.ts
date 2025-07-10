import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentIntegrationService } from './payment-integration.service';
import { IntegrationController } from './integration.controller';
import { GatewaysModule } from '../gateways/gateways.module';
import { PaymentsModule } from '../payments/payments.module';
import { PaymentSetting } from '../settings/entities/payment-setting.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentSetting]),
    GatewaysModule, 
    PaymentsModule
  ],
  controllers: [IntegrationController],
  providers: [PaymentIntegrationService],
  exports: [PaymentIntegrationService],
})
export class IntegrationModule {}