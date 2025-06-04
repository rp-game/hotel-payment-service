import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { AccountingService } from './accounting.service';
import { AccountingController } from './accounting.controller';
import { AccountingEntry } from './entities/accounting-entry.entity';
import { AccountingConfig } from './entities/accounting-config.entity';
import { PaymentsModule } from '../payments/payments.module';
import { TransactionsModule } from '../transactions/transactions.module';
import { RefundsModule } from '../refunds/refunds.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([AccountingEntry, AccountingConfig]),
    ScheduleModule.forRoot(),
    PaymentsModule,
    TransactionsModule,
    RefundsModule,
  ],
  controllers: [AccountingController],
  providers: [AccountingService],
  exports: [AccountingService],
})
export class AccountingModule {}
