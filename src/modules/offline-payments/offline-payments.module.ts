import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OfflinePaymentsService } from './offline-payments.service';
import { OfflinePaymentsController } from './offline-payments.controller';
import { OfflinePayment } from './entities/offline-payment.entity';
import { PaymentsModule } from '../payments/payments.module';
import { TransactionsModule } from '../transactions/transactions.module';
import { ClientsModule, Transport } from '@nestjs/microservices';

@Module({
  imports: [
    TypeOrmModule.forFeature([OfflinePayment]),
    PaymentsModule,
    TransactionsModule,
    ClientsModule.register([
      {
        name: 'NOTIFICATION_SERVICE',
        transport: Transport.TCP,
        options: {
          host: process.env.NOTIFICATION_SERVICE_HOST || 'localhost',
          port: process.env.NOTIFICATION_SERVICE_PORT ? parseInt(process.env.NOTIFICATION_SERVICE_PORT) : 3002,
        },
      },
    ]),
  ],
  controllers: [OfflinePaymentsController],
  providers: [OfflinePaymentsService],
  exports: [OfflinePaymentsService],
})
export class OfflinePaymentsModule {}
