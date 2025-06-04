import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Payment } from '../../payments/entities/payment.entity';

export enum RefundStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum RefundReason {
  CUSTOMER_REQUEST = 'CUSTOMER_REQUEST',
  DUPLICATE_PAYMENT = 'DUPLICATE_PAYMENT',
  FRAUDULENT_CHARGE = 'FRAUDULENT_CHARGE',
  SERVICE_ISSUE = 'SERVICE_ISSUE',
  BOOKING_CANCELLED = 'BOOKING_CANCELLED',
  BOOKING_MODIFIED = 'BOOKING_MODIFIED',
  PRICE_ADJUSTMENT = 'PRICE_ADJUSTMENT',
  OTHER = 'OTHER',
}

export enum RefundType {
  FULL = 'FULL',
  PARTIAL = 'PARTIAL',
}

@Entity('refunds')
export class Refund extends BaseEntity {
  @ApiProperty({ description: 'Payment ID this refund is for' })
  @Column()
  paymentId: string;

  @ManyToOne(() => Payment)
  @JoinColumn({ name: 'paymentId' })
  payment: Payment;

  @ApiProperty({ description: 'Booking ID associated with this refund' })
  @Column({ nullable: true })
  bookingId: string;

  @ApiProperty({ description: 'Transaction ID in our system' })
  @Column({ nullable: true })
  transactionId: string;

  @ApiProperty({ description: 'Transaction ID in payment gateway' })
  @Column({ nullable: true })
  gatewayRefundId: string;

  @ApiProperty({ description: 'Amount to refund' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @ApiProperty({ description: 'Currency code' })
  @Column({ length: 3 })
  currency: string;

  @ApiProperty({ description: 'Status of refund' })
  @Column({ type: 'enum', enum: RefundStatus, default: RefundStatus.PENDING })
  status: RefundStatus;

  @ApiProperty({ description: 'Reason for refund' })
  @Column({ type: 'enum', enum: RefundReason })
  reason: RefundReason;

  @ApiProperty({ description: 'Type of refund' })
  @Column({ type: 'enum', enum: RefundType })
  type: RefundType;

  @ApiProperty({ description: 'Notes about this refund' })
  @Column({ type: 'text', nullable: true })
  notes: string;

  @ApiProperty({ description: 'User who initiated the refund' })
  @Column({ nullable: true })
  initiatedBy: string;

  @ApiProperty({ description: 'User who approved the refund' })
  @Column({ nullable: true })
  approvedBy: string;

  @ApiProperty({ description: 'Time when refund was approved' })
  @Column({ type: 'timestamptz', nullable: true })
  approvedAt: Date;

  @ApiProperty({ description: 'Time when refund was processed' })
  @Column({ type: 'timestamptz', nullable: true })
  processedAt: Date;

  @ApiProperty({ description: 'Time when refund was completed' })
  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date;

  @ApiProperty({ description: 'Error message if refund failed' })
  @Column({ type: 'text', nullable: true })
  errorMessage: string;

  @ApiProperty({ description: 'Additional metadata' })
  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @ApiProperty({ description: 'Whether this is an automatic refund' })
  @Column({ default: false })
  isAutomatic: boolean;
}
