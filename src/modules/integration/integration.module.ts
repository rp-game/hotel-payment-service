import { Module } from '@nestjs/common';
import { PaymentIntegrationService } from './payment-integration.service';
import { IntegrationController } from './integration.controller';
import { GatewaysModule } from '../gateways/gateways.module';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [GatewaysModule, PaymentsModule],
  controllers: [IntegrationController],
  providers: [PaymentIntegrationService],
  exports: [PaymentIntegrationService],
})
export class IntegrationModule {}