import { Entity, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { AccountingSystem } from './accounting-entry.entity';

@Entity('accounting_configs')
export class AccountingConfig extends BaseEntity {
  @ApiProperty({ description: 'Tenant ID this configuration belongs to' })
  @Column()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID this configuration belongs to (null for tenant-wide config)' })
  @Column({ nullable: true })
  hotelId: string;

  @ApiProperty({ description: 'Accounting system type' })
  @Column({ type: 'enum', enum: AccountingSystem })
  system: AccountingSystem;

  @ApiProperty({ description: 'Is this configuration active' })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({ description: 'API endpoint for the accounting system' })
  @Column({ nullable: true })
  apiEndpoint: string;

  @ApiProperty({ description: 'API key or client ID for authentication' })
  @Column({ nullable: true })
  apiKey: string;

  @ApiProperty({ description: 'API secret or client secret for authentication' })
  @Column({ nullable: true })
  apiSecret: string;

  @ApiProperty({ description: 'OAuth token if applicable' })
  @Column({ nullable: true })
  oauthToken: string;

  @ApiProperty({ description: 'OAuth refresh token if applicable' })
  @Column({ nullable: true })
  refreshToken: string;

  @ApiProperty({ description: 'Token expiry date' })
  @Column({ type: 'timestamptz', nullable: true })
  tokenExpiresAt: Date;

  @ApiProperty({ description: 'Default revenue account code' })
  @Column({ nullable: true })
  defaultRevenueAccount: string;

  @ApiProperty({ description: 'Default expense account code' })
  @Column({ nullable: true })
  defaultExpenseAccount: string;

  @ApiProperty({ description: 'Default tax code' })
  @Column({ nullable: true })
  defaultTaxCode: string;

  @ApiProperty({ description: 'Default department code' })
  @Column({ nullable: true })
  defaultDepartmentCode: string;

  @ApiProperty({ description: 'Default cost center code' })
  @Column({ nullable: true })
  defaultCostCenterCode: string;

  @ApiProperty({ description: 'Sync frequency in minutes' })
  @Column({ default: 60 })
  syncFrequencyMinutes: number;

  @ApiProperty({ description: 'Last successful sync time' })
  @Column({ type: 'timestamptz', nullable: true })
  lastSyncAt: Date;

  @ApiProperty({ description: 'Additional configuration settings as JSON' })
  @Column({ type: 'jsonb', nullable: true })
  settings: Record<string, any>;

  @ApiProperty({ description: 'Account mapping as JSON' })
  @Column({ type: 'jsonb', nullable: true })
  accountMapping: Record<string, string>;
}
