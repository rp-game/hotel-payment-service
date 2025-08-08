import { Module } from '@nestjs/common';
import { GatewayService } from './gateway.service';
import { GatewayController } from './gateway.controller';
import { GatewayNatsController } from './gateway-nats.controller';
import { WebhookService } from './webhook.service';
import { WebhookController } from './webhook.controller';
import { WebhookSecurityService } from './webhook-security.service';
import { StripeGatewayService } from './stripe-gateway.service';
import { VNPayGatewayService } from './vnpay-gateway.service';
import { OnePayGatewayService } from './onepay-gateway.service';
import { SettingsModule } from '../settings/settings.module';
import { TransactionsModule } from '../transactions/transactions.module';

@Module({
  imports: [SettingsModule, TransactionsModule],
  controllers: [GatewayController, GatewayNatsController, WebhookController],
  providers: [GatewayService, WebhookService, WebhookSecurityService, StripeGatewayService, VNPayGatewayService, OnePayGatewayService],
  exports: [GatewayService, WebhookService, WebhookSecurityService, StripeGatewayService, VNPayGatewayService, OnePayGatewayService],
})
export class GatewaysModule {}
