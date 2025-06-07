import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { FraudRule, FraudRuleAction, FraudRuleSeverity } from './fraud-rule.entity';

export enum FraudCaseStatus {
  OPEN = 'open',
  UNDER_REVIEW = 'under_review',
  CONFIRMED = 'confirmed',
  DISMISSED = 'dismissed',
  RESOLVED = 'resolved',
}

export enum FraudCaseResolution {
  FALSE_POSITIVE = 'FALSE_POSITIVE',
  GENUINE_FRAUD = 'GENUINE_FRAUD',
  CHARGEBACK = 'CHARGEBACK',
  CUSTOMER_DISPUTE = 'CUSTOMER_DISPUTE',
  OTHER = 'OTHER',
}

@Entity('fraud_cases')
export class FraudCase extends BaseEntity {
  @ApiProperty({ description: 'Payment ID associated with this fraud case' })
  @Column({ nullable: true })
  paymentId: string;

  @ApiProperty({ description: 'Transaction ID associated with this fraud case' })
  @Column({ nullable: true })
  transactionId: string;

  @ApiProperty({ description: 'Booking ID associated with this fraud case' })
  @Column({ nullable: true })
  bookingId: string;

  @ApiProperty({ description: 'User ID associated with this fraud case' })
  @Column({ nullable: true })
  userId: string;

  @ApiProperty({ description: 'IP address associated with this fraud case' })
  @Column({ nullable: true })
  ipAddress: string;

  @ApiProperty({ description: 'Device fingerprint associated with this fraud case' })
  @Column({ nullable: true })
  deviceFingerprint: string;

  @ApiProperty({ description: 'Fraud rule ID that triggered this case' })
  @Column()
  ruleId: string;

  @ManyToOne(() => FraudRule)
  @JoinColumn({ name: 'ruleId' })
  rule: FraudRule;

  @ApiProperty({ description: 'Status of this fraud case' })
  @Column({ type: 'enum', enum: FraudCaseStatus, default: FraudCaseStatus.OPEN })
  status: FraudCaseStatus;

  @ApiProperty({ description: 'Severity level of this fraud case' })
  @Column({ type: 'enum', enum: FraudRuleSeverity })
  severity: FraudRuleSeverity;

  @ApiProperty({ description: 'Action taken for this fraud case' })
  @Column({ type: 'enum', enum: FraudRuleAction })
  action: FraudRuleAction;

  @ApiProperty({ description: 'Score value for this fraud case' })
  @Column({ type: 'integer', default: 0 })
  score: number;

  @ApiProperty({ description: 'Description of the fraud detection event' })
  @Column({ type: 'text' })
  description: string;

  @ApiProperty({ description: 'Detection data that triggered the rule' })
  @Column({ type: 'jsonb' })
  detectionData: Record<string, any>;

  @ApiProperty({ description: 'User who reviewed this case' })
  @Column({ nullable: true })
  reviewedBy: string;

  @ApiProperty({ description: 'Date when case was reviewed' })
  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date;

  @ApiProperty({ description: 'Resolution of this fraud case' })
  @Column({ type: 'enum', enum: FraudCaseResolution, nullable: true })
  resolution: FraudCaseResolution;

  @ApiProperty({ description: 'Hotel ID - may be different from the base entity property' })
  @Column({ name: 'hotel_id', nullable: true })
  declare hotelId: string;

  @ApiProperty({ description: 'Notes about this fraud case' })
  @Column({ type: 'text', nullable: true })
  notes: string;
}
