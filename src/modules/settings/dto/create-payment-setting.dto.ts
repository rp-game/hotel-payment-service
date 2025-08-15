import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { PaymentGateway } from '../../../common/enums/payment-gateway.enum';

export class CreatePaymentSettingDto {
  @ApiProperty({ description: 'Tenant ID for multi-tenancy support' })
  @IsString()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID for multi-hotel support', required: false })
  @IsOptional()
  @IsString()
  hotelId?: string;

  @ApiProperty({ description: 'Type of payment gateway', enum: PaymentGateway })
  @IsEnum(PaymentGateway)
  gatewayType: PaymentGateway;

  @ApiProperty({ description: 'Whether this gateway is active', default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;

  @ApiProperty({ description: 'API key for the payment gateway', required: false })
  @IsOptional()
  @IsString()
  apiKey?: string;

  @ApiProperty({ description: 'Secret key for the payment gateway', required: false })
  @IsOptional()
  @IsString()
  secretKey?: string;

  @ApiProperty({ description: 'Merchant ID for the payment gateway', required: false })
  @IsOptional()
  @IsString()
  merchantId?: string;

  @ApiProperty({ description: 'Webhook URL for payment notifications', required: false })
  @IsOptional()
  @IsString()
  webhookUrl?: string;

  @ApiProperty({ description: 'Default currency for this gateway', default: 'VND' })
  @IsString()
  @IsOptional()
  currency?: string = 'VND';

  @ApiProperty({ description: 'Supported payment methods', type: [String] })
  @IsArray()
  @IsString({ each: true })
  paymentMethods: string[];

  @ApiProperty({ description: 'Additional configuration for the gateway', required: false })
  @IsOptional()
  configuration?: Record<string, any>;
}
