import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { ApiProperty } from '@nestjs/swagger';

@Entity('payment_methods')
export class PaymentMethod extends BaseEntity {
  @ApiProperty({ description: 'Payment method name' })
  @Column({ type: 'varchar', length: 100 })
  name: string;

  @ApiProperty({ description: 'Payment method description' })
  @Column({ type: 'text', nullable: true })
  description: string;

  @ApiProperty({ description: 'Whether the payment method is active' })
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
