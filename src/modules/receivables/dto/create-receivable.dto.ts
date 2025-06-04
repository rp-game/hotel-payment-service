import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateReceivableDto {
  @ApiProperty({ description: 'Tenant ID for multi-tenancy support' })
  @IsString()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID for multi-hotel support' })
  @IsString()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Customer ID associated with this receivable' })
  @IsString()
  @IsNotEmpty()
  customerId: string;

  @ApiProperty({ description: 'Customer name' })
  @IsString()
  @IsNotEmpty()
  customerName: string;

  @ApiProperty({ description: 'Invoice ID associated with this receivable', required: false })
  @IsOptional()
  @IsString()
  invoiceId?: string;

  @ApiProperty({ description: 'Booking ID associated with this receivable', required: false })
  @IsOptional()
  @IsString()
  bookingId?: string;

  @ApiProperty({ description: 'Total amount of the receivable' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount: number;

  @ApiProperty({ description: 'Amount already paid', default: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  paidAmount: number = 0;

  @ApiProperty({ description: 'Currency of the receivable', default: 'VND' })
  @IsString()
  @IsOptional()
  currency?: string = 'VND';

  @ApiProperty({ description: 'Due date for payment' })
  @IsDateString()
  dueDate: Date;

  @ApiProperty({ description: 'Notes about the receivable', required: false })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ description: 'Contact person for corporate customers', required: false })
  @IsOptional()
  @IsString()
  contactPerson?: string;

  @ApiProperty({ description: 'Contact email', required: false })
  @IsOptional()
  @IsString()
  contactEmail?: string;

  @ApiProperty({ description: 'Contact phone number', required: false })
  @IsOptional()
  @IsString()
  contactPhone?: string;
}
