import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

export enum ServiceType {
  SPA = 'SPA',
  RESTAURANT = 'RESTAURANT',
  LAUNDRY = 'LAUNDRY',
  PARKING = 'PARKING',
  TRANSPORT = 'TRANSPORT',
  CONFERENCE = 'CONFERENCE',
  ENTERTAINMENT = 'ENTERTAINMENT',
  INTERNET = 'INTERNET',
  PHONE = 'PHONE',
  MINIBAR = 'MINIBAR',
  OTHER = 'OTHER'
}

export enum ServiceCategory {
  ROOM_SERVICE = 'ROOM_SERVICE',
  FACILITY = 'FACILITY',
  AMENITY = 'AMENITY',
  EXTERNAL = 'EXTERNAL'
}

export enum PricingType {
  FIXED = 'FIXED',
  HOURLY = 'HOURLY',
  DAILY = 'DAILY',
  PER_PERSON = 'PER_PERSON',
  VARIABLE = 'VARIABLE'
}

@Entity('additional_services')
@Index(['tenant_id', 'hotel_id'])
@Index(['service_type', 'category'])
@Index(['is_active'])
export class AdditionalService {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 20 })
  code: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: ServiceType,
    default: ServiceType.OTHER
  })
  service_type: ServiceType;

  @Column({
    type: 'enum',
    enum: ServiceCategory,
    default: ServiceCategory.AMENITY
  })
  category: ServiceCategory;

  @Column({
    type: 'enum',
    enum: PricingType,
    default: PricingType.FIXED
  })
  pricing_type: PricingType;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  base_price: number;

  @Column({ type: 'varchar', length: 3, default: 'VND' })
  currency: string;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  tax_rate: number;

  @Column({ type: 'boolean', default: true })
  is_taxable: boolean;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @Column({ type: 'boolean', default: true })
  is_available: boolean;

  @Column({ type: 'boolean', default: false })
  requires_booking: boolean;

  @Column({ type: 'boolean', default: false })
  requires_approval: boolean;

  @Column({ type: 'int', nullable: true })
  max_quantity: number;

  @Column({ type: 'int', nullable: true })
  min_advance_hours: number;

  @Column({ type: 'int', nullable: true })
  max_advance_days: number;

  @Column({ type: 'time', nullable: true })
  available_from: string;

  @Column({ type: 'time', nullable: true })
  available_to: string;

  @Column({ type: 'simple-array', nullable: true })
  available_days: string[];

  @Column({ type: 'text', nullable: true })
  terms_conditions: string;

  @Column({ type: 'text', nullable: true })
  cancellation_policy: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'uuid', nullable: true })
  hotel_id: string;

  @Column({ type: 'uuid', nullable: true })
  created_by: string;

  @Column({ type: 'uuid', nullable: true })
  updated_by: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  // Virtual fields for calculations
  final_price?: number;
  total_with_tax?: number;
}