import { Entity, Column, OneToMany } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { ReconciliationItem } from './reconciliation-item.entity';
import { PaymentGateway } from '../../../common/enums/payment-gateway.enum';

export enum ReconciliationStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

@Entity('reconciliation_reports')
export class ReconciliationReport extends BaseEntity {
  @ApiProperty({ description: 'Payment gateway for this reconciliation' })
  @Column({ type: 'enum', enum: PaymentGateway })
  gateway: PaymentGateway;

  @ApiProperty({ description: 'Start date for reconciliation period' })
  @Column({ type: 'timestamptz' })
  startDate: Date;

  @ApiProperty({ description: 'End date for reconciliation period' })
  @Column({ type: 'timestamptz' })
  endDate: Date;

  @ApiProperty({ description: 'Status of reconciliation process' })
  @Column({ type: 'enum', enum: ReconciliationStatus, default: ReconciliationStatus.PENDING })
  status: ReconciliationStatus;

  @ApiProperty({ description: 'Total number of transactions in system' })
  @Column({ default: 0 })
  systemTransactionCount: number;

  @ApiProperty({ description: 'Total number of transactions from gateway' })
  @Column({ default: 0 })
  gatewayTransactionCount: number;

  @ApiProperty({ description: 'Number of matched transactions' })
  @Column({ default: 0 })
  matchedCount: number;

  @ApiProperty({ description: 'Number of mismatched transactions' })
  @Column({ default: 0 })
  mismatchedCount: number;

  @ApiProperty({ description: 'Number of missing transactions in system' })
  @Column({ default: 0 })
  missingInSystemCount: number;

  @ApiProperty({ description: 'Number of missing transactions in gateway' })
  @Column({ default: 0 })
  missingInGatewayCount: number;

  @ApiProperty({ description: 'Summary of reconciliation results' })
  @Column({ type: 'jsonb', nullable: true })
  summary: Record<string, any>;

  @ApiProperty({ description: 'Error message if reconciliation failed' })
  @Column({ type: 'text', nullable: true })
  errorMessage: string;

  @ApiProperty({ description: 'Time when reconciliation was completed' })
  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date;

  @OneToMany(() => ReconciliationItem, item => item.report)
  items: ReconciliationItem[];
}
