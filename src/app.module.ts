import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { GatewaysModule } from './modules/gateways/gateways.module';
import { SettingsModule } from './modules/settings/settings.module';
import { PaymentNatsController } from './modules/payment/payment-nats.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    PaymentsModule,
    GatewaysModule,
    SettingsModule,
  ],
  controllers: [
    PaymentNatsController,
  ],
  providers: [],
})
export class AppModule {}
