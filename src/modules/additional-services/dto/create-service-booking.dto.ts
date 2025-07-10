import { IsString, IsNumber, IsOptional, IsUUID, IsEnum, IsDateString, Min, IsBoolean, IsEmail } from 'class-validator';
import { BookingStatus } from '../entities/service-booking.entity';

export class CreateServiceBookingDto {
  @IsUUID()
  service_id: string;

  @IsOptional()
  @IsUUID()
  booking_id?: string;

  @IsOptional()
  @IsUUID()
  customer_id?: string;

  @IsString()
  customer_name: string;

  @IsOptional()
  @IsEmail()
  customer_email?: string;

  @IsOptional()
  @IsString()
  customer_phone?: string;

  @IsOptional()
  @IsString()
  room_number?: string;

  @IsNumber()
  @Min(1)
  quantity: number;

  @IsNumber()
  @Min(0)
  unit_price: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsDateString()
  service_date: string;

  @IsOptional()
  @IsString()
  service_time?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  duration_minutes?: number;

  @IsOptional()
  @IsString()
  special_requests?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsUUID()
  tenant_id: string;

  @IsOptional()
  @IsUUID()
  hotel_id?: string;

  @IsOptional()
  @IsUUID()
  created_by?: string;
}

export class UpdateServiceBookingDto {
  @IsOptional()
  @IsString()
  customer_name?: string;

  @IsOptional()
  @IsEmail()
  customer_email?: string;

  @IsOptional()
  @IsString()
  customer_phone?: string;

  @IsOptional()
  @IsString()
  room_number?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsDateString()
  service_date?: string;

  @IsOptional()
  @IsString()
  service_time?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  duration_minutes?: number;

  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @IsOptional()
  @IsString()
  special_requests?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  cancellation_reason?: string;

  @IsOptional()
  @IsBoolean()
  is_paid?: boolean;

  @IsOptional()
  @IsUUID()
  payment_id?: string;

  @IsOptional()
  @IsUUID()
  invoice_id?: string;

  @IsOptional()
  @IsUUID()
  updated_by?: string;
}