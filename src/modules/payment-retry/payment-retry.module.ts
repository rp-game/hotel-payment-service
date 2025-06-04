import { Module } from '@nestjs/common';
import { PaymentRetryService } from './payment-retry.service';
import { PaymentRetryController } from './payment-retry.controller';
import { PaymentsModule } from '../payments/payments.module';
import { TransactionsModule } from '../transactions/transactions.module';

@Module({
  imports: [PaymentsModule, TransactionsModule],
  controllers: [PaymentRetryController],
  providers: [PaymentRetryService],
  exports: [PaymentRetryService],
})
export class PaymentRetryModule {}
