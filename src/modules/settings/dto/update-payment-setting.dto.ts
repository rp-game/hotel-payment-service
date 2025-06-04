import { PartialType } from '@nestjs/swagger';
import { CreatePaymentSettingDto } from './create-payment-setting.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdatePaymentSettingDto extends PartialType(CreatePaymentSettingDto) {
  @ApiProperty({ description: 'Whether this gateway is active', required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ description: 'API key for the payment gateway', required: false })
  @IsOptional()
  @IsString()
  apiKey?: string;

  @ApiProperty({ description: 'Secret key for the payment gateway', required: false })
  @IsOptional()
  @IsString()
  secretKey?: string;

  @ApiProperty({ description: 'Webhook URL for payment notifications', required: false })
  @IsOptional()
  @IsString()
  webhookUrl?: string;

  @ApiProperty({ description: 'Additional configuration for the gateway', required: false })
  @IsOptional()
  configuration?: Record<string, any>;
}
