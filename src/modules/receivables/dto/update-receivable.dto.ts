import { PartialType } from '@nestjs/swagger';
import { CreateReceivableDto } from './create-receivable.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, Min } from 'class-validator';
import { ReceivableStatus } from '../../../common/enums/receivable-status.enum';

export class UpdateReceivableDto extends PartialType(CreateReceivableDto) {
  @ApiProperty({ description: 'Status of the receivable', enum: ReceivableStatus, required: false })
  @IsOptional()
  @IsEnum(ReceivableStatus)
  status?: ReceivableStatus;

  @ApiProperty({ description: 'Amount already paid', required: false })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  paidAmount?: number;

  @ApiProperty({ description: 'Remaining amount to be paid', required: false })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  remainingAmount?: number;
}
