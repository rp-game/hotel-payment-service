import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { PaymentMethod } from '../../../common/enums/payment-method.enum';
import { TransactionType } from '../../../common/enums/transaction-type.enum';
import { PaymentStatus } from '../../../common/enums/payment-status.enum';

@Entity('payment_transactions')
export class PaymentTransaction extends BaseEntity {
  @ApiProperty({ description: 'Payment ID associated with this transaction' })
  @Column({ nullable: true })
  paymentId: string;

  @ApiProperty({ description: 'Invoice ID associated with this transaction' })
  @Column({ nullable: true })
  invoiceId: string;

  @ApiProperty({ description: 'Amount of the transaction' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @ApiProperty({ description: 'Currency of the transaction' })
  @Column({ default: 'VND' })
  currency: string;

  @ApiProperty({ description: 'Type of transaction', enum: TransactionType })
  @Column({ type: 'enum', enum: TransactionType })
  type: TransactionType;

  @ApiProperty({ description: 'Payment method used', enum: PaymentMethod })
  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  @ApiProperty({ description: 'Status of the transaction', enum: PaymentStatus })
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @ApiProperty({ description: 'Response from payment gateway' })
  @Column({ type: 'jsonb', nullable: true })
  gatewayResponse: Record<string, any>;

  @ApiProperty({ description: 'Transaction reference number' })
  @Column({ nullable: true })
  transactionReference: string;

  @ApiProperty({ description: 'Gateway transaction ID for reconciliation' })
  @Column({ nullable: true })
  gatewayTransactionId: string;

  @ApiProperty({ description: 'User ID who processed the transaction' })
  @Column({ nullable: true })
  processedBy: string;

  @ApiProperty({ description: 'Notes about the transaction' })
  @Column({ type: 'text', nullable: true })
  notes: string;

  @ApiProperty({ description: 'Additional metadata for the transaction' })
  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;
}
