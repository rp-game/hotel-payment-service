import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { ReceivablesModule } from './modules/receivables/receivables.module';
import { SettingsModule } from './modules/settings/settings.module';
import { GatewaysModule } from './modules/gateways/gateways.module';
import { PaymentMethodsModule } from './modules/payment-methods/payment-methods.module';
import { IntegrationModule } from './modules/integration/integration.module';
import { AdditionalServicesModule } from './modules/additional-services/additional-services.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    PaymentsModule,
    InvoicesModule,
    TransactionsModule,
    ReceivablesModule,
    SettingsModule,
    GatewaysModule,
    PaymentMethodsModule,
    IntegrationModule,
    AdditionalServicesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
