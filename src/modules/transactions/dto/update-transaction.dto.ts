import { PartialType } from '@nestjs/swagger';
import { CreateTransactionDto } from './create-transaction.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaymentStatus } from '../../../common/enums/payment-status.enum';

export class UpdateTransactionDto extends PartialType(CreateTransactionDto) {
  @ApiProperty({ description: 'Status of the transaction', enum: PaymentStatus, required: false })
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;

  @ApiProperty({ description: 'Response from payment gateway', required: false })
  @IsOptional()
  gatewayResponse?: Record<string, any>;

  @ApiProperty({ description: 'Transaction reference number', required: false })
  @IsOptional()
  @IsString()
  transactionReference?: string;
}
