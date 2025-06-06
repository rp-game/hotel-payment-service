import { Entity, Column, ManyToOne, OneToMany, JoinColumn, Index } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { PaymentMethod } from '../../../common/enums/payment-method.enum';
import { PaymentGateway } from '../../../common/enums/payment-gateway.enum';
import { PaymentStatus } from '../../../common/enums/payment-status.enum';

@Entity('payments')
@Index('payments_tenantid_hotelid_idx', ['tenantId', 'hotelId'])
@Index('payments_bookingid_idx', ['bookingId'])
@Index('payments_status_idx', ['status'])
@Index('payments_paymentmethod_idx', ['paymentMethod'])
@Index('payments_gatewaytransactionid_idx', ['gatewayTransactionId'])
export class Payment extends BaseEntity {
  @ApiProperty({ description: 'Booking ID associated with this payment' })
  @Column({ nullable: true })
  bookingId: string;

  @ApiProperty({ description: 'Amount of the payment' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @ApiProperty({ description: 'Currency of the payment' })
  @Column({ default: 'VND' })
  currency: string;

  @ApiProperty({ description: 'Payment method used', enum: PaymentMethod })
  @Column({ type: 'enum', enum: PaymentMethod })
  paymentMethod: PaymentMethod;

  @ApiProperty({ description: 'Payment gateway used', enum: PaymentGateway })
  @Column({ type: 'enum', enum: PaymentGateway })
  paymentGateway: PaymentGateway;

  @ApiProperty({ description: 'Transaction ID from the payment gateway' })
  @Column({ nullable: true })
  gatewayTransactionId: string;

  @ApiProperty({ description: 'Status of the payment', enum: PaymentStatus })
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @ApiProperty({ description: 'Date when payment was completed' })
  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date;

  @ApiProperty({ description: 'Date when payment was refunded' })
  @Column({ type: 'timestamptz', nullable: true })
  refundedAt: Date;

  @ApiProperty({ description: 'Notes about the payment' })
  @Column({ type: 'text', nullable: true })
  notes: string;

  @ApiProperty({ description: 'User ID who processed the payment' })
  @Column({ nullable: true })
  processedBy: string;

  @ApiProperty({ description: 'Invoice ID associated with this payment' })
  @Column({ nullable: true })
  invoiceId: string;

  @ApiProperty({ description: 'Response data from payment gateway' })
  @Column({ type: 'jsonb', nullable: true })
  gatewayResponse: Record<string, any>;

  @ApiProperty({ description: 'Number of payment retry attempts' })
  @Column({ default: 0 })
  retryCount: number;

  @ApiProperty({ description: 'Date of last retry attempt' })
  @Column({ type: 'timestamptz', nullable: true })
  lastRetryAt: Date;

  @ApiProperty({ description: 'Maximum number of retry attempts allowed' })
  @Column({ default: 3 })
  maxRetries: number;
}
