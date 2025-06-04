import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { InvoiceItemType } from '../../../common/enums/invoice-item-type.enum';

export class CreateInvoiceItemDto {
  @ApiProperty({ description: 'Description of the item' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ description: 'Quantity of the item', default: 1 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  quantity: number = 1;

  @ApiProperty({ description: 'Unit price of the item' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPrice: number;

  @ApiProperty({ description: 'Discount amount for this item', default: 0, required: false })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  discount?: number = 0;

  @ApiProperty({ description: 'Tax rate percentage for this item', default: 0, required: false })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  taxRate?: number = 0;

  @ApiProperty({ description: 'Type of the item', enum: InvoiceItemType, default: InvoiceItemType.OTHER })
  @IsEnum(InvoiceItemType)
  type: InvoiceItemType = InvoiceItemType.OTHER;

  @ApiProperty({ description: 'Reference ID (e.g., room ID, service ID)', required: false })
  @IsOptional()
  @IsString()
  referenceId?: string;
}
