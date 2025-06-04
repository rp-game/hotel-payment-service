import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsEnum, IsBoolean, IsOptional, IsObject, IsNumber, IsDateString, IsUUID } from 'class-validator';
import { FraudRuleType, FraudRuleAction, FraudRuleSeverity } from '../entities/fraud-rule.entity';

export class CreateFraudRuleDto {
  @ApiProperty({ description: 'Name of the fraud rule' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiProperty({ description: 'Description of the fraud rule', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Type of fraud rule', enum: FraudRuleType })
  @IsNotEmpty()
  @IsEnum(FraudRuleType)
  type: FraudRuleType;

  @ApiProperty({ description: 'Action to take when rule is triggered', enum: FraudRuleAction })
  @IsNotEmpty()
  @IsEnum(FraudRuleAction)
  action: FraudRuleAction;

  @ApiProperty({ description: 'Severity level of the rule', enum: FraudRuleSeverity })
  @IsNotEmpty()
  @IsEnum(FraudRuleSeverity)
  severity: FraudRuleSeverity;

  @ApiProperty({ description: 'Whether this rule is active', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ description: 'Configuration parameters for this rule' })
  @IsNotEmpty()
  @IsObject()
  config: Record<string, any>;

  @ApiProperty({ description: 'Tenant ID this rule belongs to' })
  @IsNotEmpty()
  @IsString()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID this rule applies to (null for global rules)', required: false })
  @IsOptional()
  @IsString()
  hotelId?: string;

  @ApiProperty({ description: 'Score value for this rule (used in scoring systems)', default: 10 })
  @IsOptional()
  @IsNumber()
  score?: number;

  @ApiProperty({ description: 'Priority order for rule evaluation (lower = higher priority)', default: 100 })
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
