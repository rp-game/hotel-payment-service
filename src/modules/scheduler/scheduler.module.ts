import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PaymentExpirationService } from './payment-expiration.service';
import { PaymentsModule } from '../payments/payments.module';
import { TransactionsModule } from '../transactions/transactions.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PaymentsModule,
    TransactionsModule,
  ],
  providers: [PaymentExpirationService],
  exports: [PaymentExpirationService],
})
export class SchedulerModule {}
