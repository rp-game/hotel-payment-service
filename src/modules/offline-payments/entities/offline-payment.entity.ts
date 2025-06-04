import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Payment } from '../../payments/entities/payment.entity';

export enum OfflinePaymentMethod {
  CASH = 'CASH',
  CHECK = 'CHECK',
  BANK_TRANSFER = 'BANK_TRANSFER',
  VOUCHER = 'VOUCHER',
  OTHER = 'OTHER',
}

export enum OfflinePaymentStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  REJECTED = 'REJECTED',
}

@Entity('offline_payments')
export class OfflinePayment extends BaseEntity {
  @ApiProperty({ description: 'Payment ID this offline payment is for' })
  @Column()
  paymentId: string;

  @ManyToOne(() => Payment)
  @JoinColumn({ name: 'paymentId' })
  payment: Payment;

  @ApiProperty({ description: 'Booking ID associated with this payment' })
  @Column({ nullable: true })
  bookingId: string;

  @ApiProperty({ description: 'Offline payment method' })
  @Column({ type: 'enum', enum: OfflinePaymentMethod })
  method: OfflinePaymentMethod;

  @ApiProperty({ description: 'Amount paid' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @ApiProperty({ description: 'Currency code' })
  @Column({ length: 3 })
  currency: string;

  @ApiProperty({ description: 'Status of offline payment' })
  @Column({ type: 'enum', enum: OfflinePaymentStatus, default: OfflinePaymentStatus.PENDING })
  status: OfflinePaymentStatus;

  @ApiProperty({ description: 'Reference number (e.g., check number, bank transfer reference)' })
  @Column({ nullable: true })
  referenceNumber: string;

  @ApiProperty({ description: 'Date when payment was received' })
  @Column({ type: 'timestamptz', nullable: true })
  receivedAt: Date;

  @ApiProperty({ description: 'User who received the payment' })
  @Column({ nullable: true })
  receivedBy: string;

  @ApiProperty({ description: 'Date when payment was confirmed' })
  @Column({ type: 'timestamptz', nullable: true })
  confirmedAt: Date;

  @ApiProperty({ description: 'User who confirmed the payment' })
  @Column({ nullable: true })
  confirmedBy: string;

  @ApiProperty({ description: 'Notes about this payment' })
  @Column({ type: 'text', nullable: true })
  notes: string;

  @ApiProperty({ description: 'Receipt number' })
  @Column({ nullable: true })
  receiptNumber: string;

  @ApiProperty({ description: 'Additional metadata' })
  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @ApiProperty({ description: 'URL to uploaded proof of payment' })
  @Column({ nullable: true })
  proofOfPaymentUrl: string;
}
