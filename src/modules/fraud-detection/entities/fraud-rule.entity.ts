import { Entity, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';

export enum FraudRuleType {
  VELOCITY = 'VELOCITY',
  AMOUNT = 'AMOUNT',
  LOCATION = 'LOCATION',
  DEVICE = 'DEVICE',
  IP = 'IP',
  CARD_BIN = 'CARD_BIN',
  PATTERN = 'PATTERN',
  CUSTOM = 'CUSTOM',
}

export enum FraudRuleAction {
  FLAG = 'FLAG',
  BLOCK = 'BLOCK',
  REVIEW = 'REVIEW',
  NOTIFY = 'NOTIFY',
}

export enum FraudRuleSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

@Entity('fraud_rules')
export class FraudRule extends BaseEntity {
  @ApiProperty({ description: 'Name of the fraud rule' })
  @Column()
  name: string;

  @ApiProperty({ description: 'Description of the fraud rule' })
  @Column({ type: 'text', nullable: true })
  description: string;

  @ApiProperty({ description: 'Type of fraud rule' })
  @Column({ type: 'enum', enum: FraudRuleType })
  type: FraudRuleType;

  @ApiProperty({ description: 'Action to take when rule is triggered' })
  @Column({ type: 'enum', enum: FraudRuleAction })
  action: FraudRuleAction;

  @ApiProperty({ description: 'Severity level of the rule' })
  @Column({ type: 'enum', enum: FraudRuleSeverity })
  severity: FraudRuleSeverity;

  @ApiProperty({ description: 'Whether this rule is active' })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({ description: 'Configuration parameters for this rule' })
  @Column({ type: 'jsonb' })
  config: Record<string, any>;

  // hotelId is already defined in BaseEntity
  // @ApiProperty({ description: 'Hotel ID this rule applies to (null for global rules)' })
  // @Column({ nullable: true })
  // hotelId: string;

  @ApiProperty({ description: 'Score value for this rule (used in scoring systems)' })
  @Column({ type: 'integer', default: 10 })
  score: number;

  @ApiProperty({ description: 'Priority order for rule evaluation (lower = higher priority)' })
  @Column({ type: 'integer', default: 100 })
  priority: number;

  @ApiProperty({ description: 'Start date for rule validity' })
  @Column({ type: 'timestamptz', nullable: true })
  startDate: Date;

  @ApiProperty({ description: 'End date for rule validity' })
  @Column({ type: 'timestamptz', nullable: true })
  endDate: Date;
}
