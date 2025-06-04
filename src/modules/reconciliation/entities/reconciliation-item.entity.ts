import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { ReconciliationReport } from './reconciliation-report.entity';

export enum ReconciliationItemType {
  MATCHED = 'MATCHED',
  AMOUNT_MISMATCH = 'AMOUNT_MISMATCH',
  STATUS_MISMATCH = 'STATUS_MISMATCH',
  MISSING_IN_SYSTEM = 'MISSING_IN_SYSTEM',
  MISSING_IN_GATEWAY = 'MISSING_IN_GATEWAY',
}

@Entity('reconciliation_items')
export class ReconciliationItem extends BaseEntity {
  @ApiProperty({ description: 'Reference to reconciliation report' })
  @Column()
  reportId: string;

  @ManyToOne(() => ReconciliationReport, report => report.items)
  @JoinColumn({ name: 'reportId' })
  report: ReconciliationReport;

  @ApiProperty({ description: 'Type of reconciliation issue' })
  @Column({ type: 'enum', enum: ReconciliationItemType })
  type: ReconciliationItemType;

  @ApiProperty({ description: 'Payment ID in our system' })
  @Column({ nullable: true })
  systemPaymentId: string;

  @ApiProperty({ description: 'Transaction ID in our system' })
  @Column({ nullable: true })
  systemTransactionId: string;

  @ApiProperty({ description: 'Transaction ID in payment gateway' })
  @Column({ nullable: true })
  gatewayTransactionId: string;

  @ApiProperty({ description: 'Amount in our system' })
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  systemAmount: number;

  @ApiProperty({ description: 'Amount in payment gateway' })
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  gatewayAmount: number;

  @ApiProperty({ description: 'Status in our system' })
  @Column({ nullable: true })
  systemStatus: string;

  @ApiProperty({ description: 'Status in payment gateway' })
  @Column({ nullable: true })
  gatewayStatus: string;

  @ApiProperty({ description: 'Transaction date in our system' })
  @Column({ type: 'timestamptz', nullable: true })
  systemTransactionDate: Date;

  @ApiProperty({ description: 'Transaction date in payment gateway' })
  @Column({ type: 'timestamptz', nullable: true })
  gatewayTransactionDate: Date;

  @ApiProperty({ description: 'Additional details about the discrepancy' })
  @Column({ type: 'jsonb', nullable: true })
  details: Record<string, any>;

  @ApiProperty({ description: 'Whether this item has been resolved' })
  @Column({ default: false })
  resolved: boolean;

  @ApiProperty({ description: 'Resolution notes' })
  @Column({ type: 'text', nullable: true })
  resolutionNotes: string;

  @ApiProperty({ description: 'When this item was resolved' })
  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt: Date;

  @ApiProperty({ description: 'Who resolved this item' })
  @Column({ nullable: true })
  resolvedBy: string;
}
