import { Module } from '@nestjs/common';
import { GatewayService } from './gateway.service';
import { GatewayController } from './gateway.controller';
import { WebhookService } from './webhook.service';
import { WebhookController } from './webhook.controller';
import { SettingsModule } from '../settings/settings.module';
import { TransactionsModule } from '../transactions/transactions.module';

@Module({
  imports: [SettingsModule, TransactionsModule],
  controllers: [GatewayController, WebhookController],
  providers: [GatewayService, WebhookService],
  exports: [GatewayService, WebhookService],
})
export class GatewaysModule {}
