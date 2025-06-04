import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsOptional, IsObject, IsUUID } from 'class-validator';

export class CreateFraudCaseDto {
  @ApiProperty({ description: 'Payment ID associated with this fraud case', required: false })
  @IsOptional()
  @IsString()
  paymentId?: string;

  @ApiProperty({ description: 'Transaction ID associated with this fraud case', required: false })
  @IsOptional()
  @IsString()
  transactionId?: string;

  @ApiProperty({ description: 'Booking ID associated with this fraud case', required: false })
  @IsOptional()
  @IsString()
  bookingId?: string;

  @ApiProperty({ description: 'User ID associated with this fraud case', required: false })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiProperty({ description: 'IP address associated with this fraud case', required: false })
  @IsOptional()
  @IsString()
  ipAddress?: string;

  @ApiProperty({ description: 'Device fingerprint associated with this fraud case', required: false })
  @IsOptional()
  @IsString()
  deviceFingerprint?: string;

  @ApiProperty({ description: 'Fraud rule ID that triggered this case' })
  @IsNotEmpty()
  @IsUUID()
  ruleId: string;

  @ApiProperty({ description: 'Description of the fraud detection event' })
  @IsNotEmpty()
  @IsString()
  description: string;

  @ApiProperty({ description: 'Detection data that triggered the rule' })
  @IsNotEmpty()
  @IsObject()
  detectionData: Record<string, any>;

  @ApiProperty({ description: 'Tenant ID this fraud case belongs to' })
  @IsNotEmpty()
  @IsString()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID this fraud case is associated with', required: false })
  @IsOptional()
  @IsString()
  hotelId?: string;
}
