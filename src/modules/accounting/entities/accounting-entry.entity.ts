import { Entity, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';

export enum AccountingEntryType {
  REVENUE = 'REVENUE',
  EXPENSE = 'EXPENSE',
  REFUND = 'REFUND',
  FEE = 'FEE',
  TAX = 'TAX',
  ADJUSTMENT = 'ADJUSTMENT',
}

export enum AccountingEntryStatus {
  PENDING = 'PENDING',
  SYNCED = 'SYNCED',
  ERROR = 'ERROR',
  MANUAL_REVIEW = 'MANUAL_REVIEW',
}

export enum AccountingSystem {
  QUICKBOOKS = 'QUICKBOOKS',
  XERO = 'XERO',
  SAGE = 'SAGE',
  ORACLE = 'ORACLE',
  SAP = 'SAP',
  CUSTOM = 'CUSTOM',
}

@Entity('accounting_entries')
export class AccountingEntry extends BaseEntity {
  @ApiProperty({ description: 'Type of accounting entry' })
  @Column({ type: 'enum', enum: AccountingEntryType })
  type: AccountingEntryType;

  @ApiProperty({ description: 'Reference to payment ID' })
  @Column({ nullable: true })
  paymentId: string;

  @ApiProperty({ description: 'Reference to transaction ID' })
  @Column({ nullable: true })
  transactionId: string;

  @ApiProperty({ description: 'Reference to refund ID' })
  @Column({ nullable: true })
  refundId: string;

  @ApiProperty({ description: 'Reference to booking ID' })
  @Column({ nullable: true })
  bookingId: string;

  @ApiProperty({ description: 'Amount for this entry' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @ApiProperty({ description: 'Currency code' })
  @Column({ length: 3 })
  currency: string;

  @ApiProperty({ description: 'Description of the entry' })
  @Column({ type: 'text' })
  description: string;

  @ApiProperty({ description: 'Status of sync with accounting system' })
  @Column({ type: 'enum', enum: AccountingEntryStatus, default: AccountingEntryStatus.PENDING })
  status: AccountingEntryStatus;

  @ApiProperty({ description: 'Target accounting system' })
  @Column({ type: 'enum', enum: AccountingSystem })
  accountingSystem: AccountingSystem;

  @ApiProperty({ description: 'Account code in the accounting system' })
  @Column({ nullable: true })
  accountCode: string;

  @ApiProperty({ description: 'Tax code in the accounting system' })
  @Column({ nullable: true })
  taxCode: string;

  @ApiProperty({ description: 'Reference ID in the accounting system once synced' })
  @Column({ nullable: true })
  externalReferenceId: string;

  @ApiProperty({ description: 'Date when entry was synced to accounting system' })
  @Column({ type: 'timestamptz', nullable: true })
  syncedAt: Date;

  @ApiProperty({ description: 'Error message if sync failed' })
  @Column({ type: 'text', nullable: true })
  errorMessage: string;

  @ApiProperty({ description: 'JSON data for the accounting system' })
  @Column({ type: 'jsonb', nullable: true })
  accountingData: Record<string, any>;

  @ApiProperty({ description: 'Hotel ID this entry belongs to' })
  @Column({ nullable: true })
  hotelId: string;

  @ApiProperty({ description: 'Department code this entry belongs to' })
  @Column({ nullable: true })
  departmentCode: string;

  @ApiProperty({ description: 'Cost center code this entry belongs to' })
  @Column({ nullable: true })
  costCenterCode: string;

  @ApiProperty({ description: 'Whether this entry has been manually reviewed' })
  @Column({ default: false })
  isReviewed: boolean;

  @ApiProperty({ description: 'User who reviewed this entry' })
  @Column({ nullable: true })
  reviewedBy: string;

  @ApiProperty({ description: 'Date when entry was reviewed' })
  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date;
}
