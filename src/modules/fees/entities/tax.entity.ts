import { Entity, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';

export enum TaxType {
  VAT = 'VAT',
  GST = 'GST',
  SALES_TAX = 'SALES_TAX',
  TOURISM_TAX = 'TOURISM_TAX',
  CITY_TAX = 'CITY_TAX',
  OTHER = 'OTHER',
}

@Entity('taxes')
export class Tax extends BaseEntity {
  @ApiProperty({ description: 'Name of the tax' })
  @Column()
  name: string;

  @ApiProperty({ description: 'Description of the tax' })
  @Column({ type: 'text', nullable: true })
  description: string;

  @ApiProperty({ description: 'Type of tax' })
  @Column({ type: 'enum', enum: TaxType })
  type: TaxType;

  @ApiProperty({ description: 'Tax rate percentage' })
  @Column({ type: 'decimal', precision: 5, scale: 2 })
  rate: number;

  @ApiProperty({ description: 'Country code this tax applies to' })
  @Column({ length: 2 })
  countryCode: string;

  @ApiProperty({ description: 'Region/state/province code this tax applies to (optional)' })
  @Column({ nullable: true })
  regionCode: string;

  @ApiProperty({ description: 'City code this tax applies to (optional)' })
  @Column({ nullable: true })
  cityCode: string;

  @ApiProperty({ description: 'Whether this tax is active' })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({ description: 'Hotel ID this tax applies to (null for global taxes)' })
  @Column({ nullable: true })
  hotelId: string;

  @ApiProperty({ description: 'Tax registration number' })
  @Column({ nullable: true })
  registrationNumber: string;

  @ApiProperty({ description: 'Start date for tax validity' })
  @Column({ type: 'timestamptz', nullable: true })
  startDate: Date;

  @ApiProperty({ description: 'End date for tax validity' })
  @Column({ type: 'timestamptz', nullable: true })
  endDate: Date;

  @ApiProperty({ description: 'Whether this tax is included in displayed prices' })
  @Column({ default: false })
  isIncludedInPrice: boolean;

  @ApiProperty({ description: 'Additional configuration for tax calculation' })
  @Column({ type: 'jsonb', nullable: true })
  config: Record<string, any>;
}
