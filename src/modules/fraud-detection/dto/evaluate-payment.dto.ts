import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class EvaluatePaymentDto {
  @ApiProperty({ description: 'Payment ID to evaluate' })
  @IsString()
  @IsNotEmpty()
  paymentId: string;

  @ApiProperty({ description: 'Transaction ID to evaluate (optional)' })
  @IsString()
  @IsOptional()
  transactionId?: string;

  @ApiProperty({ description: 'Tenant ID for the evaluation' })
  @IsString()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Additional context for evaluation' })
  @IsOptional()
  context?: Record<string, any>;
}
