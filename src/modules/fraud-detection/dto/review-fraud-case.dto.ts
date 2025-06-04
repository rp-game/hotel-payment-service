import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsEnum, IsOptional } from 'class-validator';
import { FraudCaseStatus, FraudCaseResolution } from '../entities/fraud-case.entity';

export class ReviewFraudCaseDto {
  @ApiProperty({ description: 'User who reviewed this case' })
  @IsNotEmpty()
  @IsString()
  reviewedBy: string;

  @ApiProperty({ description: 'Status of this fraud case', enum: FraudCaseStatus })
  @IsNotEmpty()
  @IsEnum(FraudCaseStatus)
  status: FraudCaseStatus;

  @ApiProperty({ description: 'Resolution of this fraud case', enum: FraudCaseResolution, required: false })
  @IsOptional()
  @IsEnum(FraudCaseResolution)
  resolution?: FraudCaseResolution;

  @ApiProperty({ description: 'Notes about this fraud case', required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}
