import { Entity, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';

export enum FeeType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
}

export enum FeeCategory {
  SERVICE_FEE = 'SERVICE_FEE',
  PLATFORM_FEE = 'PLATFORM_FEE',
  PAYMENT_PROCESSING_FEE = 'PAYMENT_PROCESSING_FEE',
  CANCELLATION_FEE = 'CANCELLATION_FEE',
  OTHER = 'OTHER',
}

@Entity('fees')
export class Fee extends BaseEntity {
  @ApiProperty({ description: 'Name of the fee' })
  @Column()
  name: string;

  @ApiProperty({ description: 'Description of the fee' })
  @Column({ type: 'text', nullable: true })
  description: string;

  @ApiProperty({ description: 'Type of fee (percentage or fixed)' })
  @Column({ type: 'enum', enum: FeeType })
  type: FeeType;

  @ApiProperty({ description: 'Fee amount (percentage or fixed amount)' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @ApiProperty({ description: 'Currency code for fixed fees' })
  @Column({ length: 3, nullable: true })
  currency: string;

  @ApiProperty({ description: 'Category of fee' })
  @Column({ type: 'enum', enum: FeeCategory })
  category: FeeCategory;

  @ApiProperty({ description: 'Whether this fee is active' })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({ description: 'Hotel ID this fee applies to (null for global fees)' })
  @Column({ nullable: true })
  hotelId: string;

  @ApiProperty({ description: 'Minimum transaction amount for this fee to apply' })
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  minTransactionAmount: number;

  @ApiProperty({ description: 'Maximum transaction amount for this fee to apply' })
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  maxTransactionAmount: number;

  @ApiProperty({ description: 'Start date for fee validity' })
  @Column({ type: 'timestamptz', nullable: true })
  startDate: Date;

  @ApiProperty({ description: 'End date for fee validity' })
  @Column({ type: 'timestamptz', nullable: true })
  endDate: Date;

  @ApiProperty({ description: 'Additional configuration for fee calculation' })
  @Column({ type: 'jsonb', nullable: true })
  config: Record<string, any>;
}
