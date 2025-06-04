import { Entity, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { PaymentGateway } from '../../../common/enums/payment-gateway.enum';

@Entity('payment_settings')
export class PaymentSetting extends BaseEntity {
  @ApiProperty({ description: 'Type of payment gateway', enum: PaymentGateway })
  @Column({ type: 'enum', enum: PaymentGateway })
  gatewayType: PaymentGateway;

  @ApiProperty({ description: 'Whether this gateway is active' })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({ description: 'API key for the payment gateway' })
  @Column({ nullable: true })
  apiKey: string;

  @ApiProperty({ description: 'Secret key for the payment gateway' })
  @Column({ nullable: true })
  secretKey: string;

  @ApiProperty({ description: 'Merchant ID for the payment gateway' })
  @Column({ nullable: true })
  merchantId: string;

  @ApiProperty({ description: 'Webhook URL for payment notifications' })
  @Column({ nullable: true })
  webhookUrl: string;

  @ApiProperty({ description: 'Default currency for this gateway' })
  @Column({ default: 'VND' })
  currency: string;

  @ApiProperty({ description: 'Supported payment methods' })
  @Column({ type: 'jsonb', default: '[]' })
  paymentMethods: string[];

  @ApiProperty({ description: 'Additional configuration for the gateway' })
  @Column({ type: 'jsonb', nullable: true })
  configuration: Record<string, any>;
}
