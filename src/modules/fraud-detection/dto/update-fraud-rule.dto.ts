import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsEnum, IsBoolean, IsObject, IsNumber, IsDateString } from 'class-validator';
import { FraudRuleType, FraudRuleAction, FraudRuleSeverity } from '../entities/fraud-rule.entity';

export class UpdateFraudRuleDto {
  @ApiProperty({ description: 'Name of the fraud rule', required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ description: 'Description of the fraud rule', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Type of fraud rule', enum: FraudRuleType, required: false })
  @IsOptional()
  @IsEnum(FraudRuleType)
  type?: FraudRuleType;

  @ApiProperty({ description: 'Action to take when rule is triggered', enum: FraudRuleAction, required: false })
  @IsOptional()
  @IsEnum(FraudRuleAction)
  action?: FraudRuleAction;

  @ApiProperty({ description: 'Severity level of the rule', enum: FraudRuleSeverity, required: false })
  @IsOptional()
  @IsEnum(FraudRuleSeverity)
  severity?: FraudRuleSeverity;

  @ApiProperty({ description: 'Whether this rule is active', required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ description: 'Configuration parameters for this rule', required: false })
  @IsOptional()
  @IsObject()
  config?: Record<string, any>;

  @ApiProperty({ description: 'Hotel ID this rule applies to (null for global rules)', required: false })
  @IsOptional()
  @IsString()
  hotelId?: string;

  @ApiProperty({ description: 'Score value for this rule (used in scoring systems)', required: false })
  @IsOptional()
  @IsNumber()
  score?: number;

  @ApiProperty({ description: 'Priority order for rule evaluation (lower = higher priority)', required: false })
  @IsOptional()
  @IsNumber()
  priority?: number;

  @ApiProperty({ description: 'Start date for rule validity', required: false })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiProperty({ description: 'End date for rule validity', required: false })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}
