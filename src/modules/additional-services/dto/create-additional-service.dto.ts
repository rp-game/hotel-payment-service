import { IsString, IsEnum, IsNumber, IsBoolean, IsOptional, IsArray, IsUUID, Min, Max, IsISO8601 } from 'class-validator';
import { ServiceType, ServiceCategory, PricingType } from '../entities/additional-service.entity';

export class CreateAdditionalServiceDto {
  @IsString()
  name: string;

  @IsString()
  code: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(ServiceType)
  service_type: ServiceType;

  @IsEnum(ServiceCategory)
  category: ServiceCategory;

  @IsEnum(PricingType)
  pricing_type: PricingType;

  @IsNumber()
  @Min(0)
  base_price: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  tax_rate?: number;

  @IsOptional()
  @IsBoolean()
  is_taxable?: boolean;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsBoolean()
  is_available?: boolean;

  @IsOptional()
  @IsBoolean()
  requires_booking?: boolean;

  @IsOptional()
  @IsBoolean()
  requires_approval?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  max_quantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  min_advance_hours?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  max_advance_days?: number;

  @IsOptional()
  @IsString()
  available_from?: string;

  @IsOptional()
  @IsString()
  available_to?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  available_days?: string[];

  @IsOptional()
  @IsString()
  terms_conditions?: string;

  @IsOptional()
  @IsString()
  cancellation_policy?: string;

  @IsUUID()
  tenant_id: string;

  @IsOptional()
  @IsUUID()
  hotel_id?: string;

  @IsOptional()
  @IsUUID()
  created_by?: string;
}

export class UpdateAdditionalServiceDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(ServiceType)
  service_type?: ServiceType;

  @IsOptional()
  @IsEnum(ServiceCategory)
  category?: ServiceCategory;

  @IsOptional()
  @IsEnum(PricingType)
  pricing_type?: PricingType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  base_price?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  tax_rate?: number;

  @IsOptional()
  @IsBoolean()
  is_taxable?: boolean;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsBoolean()
  is_available?: boolean;

  @IsOptional()
  @IsBoolean()
  requires_booking?: boolean;

  @IsOptional()
  @IsBoolean()
  requires_approval?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  max_quantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  min_advance_hours?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  max_advance_days?: number;

  @IsOptional()
  @IsString()
  available_from?: string;

  @IsOptional()
  @IsString()
  available_to?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  available_days?: string[];

  @IsOptional()
  @IsString()
  terms_conditions?: string;

  @IsOptional()
  @IsString()
  cancellation_policy?: string;

  @IsOptional()
  @IsUUID()
  updated_by?: string;
}