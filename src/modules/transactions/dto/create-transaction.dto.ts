import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { PaymentMethod } from '../../../common/enums/payment-method.enum';
import { TransactionType } from '../../../common/enums/transaction-type.enum';

export class CreateTransactionDto {
  @ApiProperty({ description: 'Tenant ID for multi-tenancy support' })
  @IsString()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID for multi-hotel support' })
  @IsString()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Payment ID associated with this transaction', required: false })
  @IsOptional()
  @IsString()
  paymentId?: string;

  @ApiProperty({ description: 'Invoice ID associated with this transaction', required: false })
  @IsOptional()
  @IsString()
  invoiceId?: string;

  @ApiProperty({ description: 'Amount of the transaction' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount: number;

  @ApiProperty({ description: 'Currency of the transaction', default: 'VND' })
  @IsString()
  @IsOptional()
  currency?: string = 'VND';

  @ApiProperty({ description: 'Type of transaction', enum: TransactionType })
  @IsEnum(TransactionType)
  type: TransactionType;

  @ApiProperty({ description: 'Payment method used', enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @ApiProperty({ description: 'Transaction reference number', required: false })
  @IsOptional()
  @IsString()
  transactionReference?: string;

  @ApiProperty({ description: 'Transaction ID from payment gateway', required: false })
  @IsOptional()
  @IsString()
  gatewayTransactionId?: string;

  @ApiProperty({ description: 'Status of the transaction', required: false })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiProperty({ description: 'User ID who processed the transaction', required: false })
  @IsOptional()
  @IsString()
  processedBy?: string;

  @ApiProperty({ description: 'Notes about the transaction', required: false })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ description: 'Response from payment gateway', required: false })
  @IsOptional()
  gatewayResponse?: Record<string, any>;

  @ApiProperty({ description: 'Additional metadata for the transaction', required: false })
  @IsOptional()
  metadata?: Record<string, any>;
}
