import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentSetting } from './entities/payment-setting.entity';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { SettingsNatsController } from './settings-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([PaymentSetting])],
  controllers: [SettingsController, SettingsNatsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
