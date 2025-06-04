import { PartialType } from '@nestjs/swagger';
import { CreateInvoiceDto } from './create-invoice.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsDateString, IsString } from 'class-validator';
import { InvoiceStatus } from '../../../common/enums/invoice-status.enum';

export class UpdateInvoiceDto extends PartialType(CreateInvoiceDto) {
  @ApiProperty({ description: 'Status of the invoice', enum: InvoiceStatus, required: false })
  @IsOptional()
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @ApiProperty({ description: 'Payment status of the invoice', enum: InvoiceStatus, required: false })
  @IsOptional()
  @IsEnum(InvoiceStatus)
  paymentStatus?: InvoiceStatus;

  @ApiProperty({ description: 'Date when invoice was issued', required: false })
  @IsOptional()
  @IsDateString()
  issuedAt?: Date;

  @ApiProperty({ description: 'Date when invoice was paid', required: false })
  @IsOptional()
  @IsDateString()
  paidAt?: Date;

  @ApiProperty({ description: 'VAT invoice ID if applicable', required: false })
  @IsOptional()
  @IsString()
  vatInvoiceId?: string;

  @ApiProperty({ description: 'VAT invoice status', required: false })
  @IsOptional()
  @IsString()
  vatInvoiceStatus?: string;
}
