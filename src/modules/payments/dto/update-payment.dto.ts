import { PartialType } from '@nestjs/swagger';
import { CreatePaymentDto } from './create-payment.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsDateString } from 'class-validator';
import { PaymentStatus } from '../../../common/enums/payment-status.enum';

export class UpdatePaymentDto extends PartialType(CreatePaymentDto) {
  @ApiProperty({ description: 'Status of the payment', enum: PaymentStatus, required: false })
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;

  @ApiProperty({ description: 'Transaction ID from the payment gateway', required: false })
  @IsOptional()
  @IsString()
  gatewayTransactionId?: string;

  @ApiProperty({ description: 'Date when payment was completed', required: false })
  @IsOptional()
  @IsDateString()
  paidAt?: Date;

  @ApiProperty({ description: 'Date when payment was refunded', required: false })
  @IsOptional()
  @IsDateString()
  refundedAt?: Date;

  @ApiProperty({ description: 'Response data from payment gateway', required: false })
  @IsOptional()
  gatewayResponse?: Record<string, any>;
}
