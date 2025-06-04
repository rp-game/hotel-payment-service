import { Controller, Get, Post, Body, Param, Put, Query, Delete, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { FraudDetectionService } from './fraud-detection.service';
import { FraudRule, FraudRuleType, FraudRuleAction, FraudRuleSeverity } from './entities/fraud-rule.entity';
import { FraudCase, FraudCaseStatus, FraudCaseResolution } from './entities/fraud-case.entity';
import {
  CreateFraudRuleDto,
  UpdateFraudRuleDto,
  CreateFraudCaseDto,
  ReviewFraudCaseDto,
  EvaluatePaymentDto
} from './dto';

@ApiTags('fraud-detection')
@Controller('fraud-detection')
export class FraudDetectionController {
  private readonly logger = new Logger(FraudDetectionController.name);

  constructor(private readonly fraudDetectionService: FraudDetectionService) {}

  // Fraud Rules Endpoints

  @Post('rules')
  @ApiOperation({ summary: 'Create a new fraud rule' })
  @ApiResponse({ status: 201, description: 'Fraud rule created' })
  async createRule(@Body() createRuleDto: CreateFraudRuleDto): Promise<FraudRule> {
    this.logger.log(`Creating fraud rule: ${createRuleDto.name}`);
    // Convert string dates to Date objects if provided
    const ruleData = { ...createRuleDto } as any;
    if (createRuleDto.startDate) {
      ruleData.startDate = new Date(createRuleDto.startDate);
    }
    if (createRuleDto.endDate) {
      ruleData.endDate = new Date(createRuleDto.endDate);
    }
    return this.fraudDetectionService.createRule(ruleData);
  }

  @Get('rules')
  @ApiOperation({ summary: 'Find all fraud rules with optional filtering' })
  @ApiResponse({ status: 200, description: 'List of fraud rules' })
  async findAllRules(
    @Query('tenantId') tenantId?: string,
    @Query('hotelId') hotelId?: string,
    @Query('type') type?: FraudRuleType,
    @Query('isActive') isActive?: boolean,
  ): Promise<FraudRule[]> {
    const filters: Partial<FraudRule> = {};
    
    if (tenantId) filters.tenantId = tenantId;
    if (hotelId) filters.hotelId = hotelId;
    if (type) filters.type = type;
    if (isActive !== undefined) filters.isActive = isActive;
    
    return this.fraudDetectionService.findAllRules(filters);
  }

  @Get('rules/:id')
  @ApiOperation({ summary: 'Find fraud rule by ID' })
  @ApiResponse({ status: 200, description: 'Fraud rule details' })
  @ApiResponse({ status: 404, description: 'Fraud rule not found' })
  async findRuleById(@Param('id') id: string) {
    return this.fraudDetectionService.findRuleById(id);
  }

  @Put('rules/:id')
  @ApiOperation({ summary: 'Update an existing fraud rule' })
  @ApiResponse({ status: 200, description: 'Fraud rule updated' })
  async updateRule(
    @Param('id') id: string,
    @Body() updateRuleDto: UpdateFraudRuleDto,
  ): Promise<FraudRule> {
    this.logger.log(`Updating fraud rule ${id}`);
    // Convert string dates to Date objects if provided
    const ruleData = { ...updateRuleDto } as any;
    if (updateRuleDto.startDate) {
      ruleData.startDate = new Date(updateRuleDto.startDate);
    }
    if (updateRuleDto.endDate) {
      ruleData.endDate = new Date(updateRuleDto.endDate);
    }
    return this.fraudDetectionService.updateRule(id, ruleData);
  }

  @Delete('rules/:id')
  @ApiOperation({ summary: 'Delete a fraud rule' })
  @ApiResponse({ status: 200, description: 'Fraud rule deleted' })
  @ApiResponse({ status: 404, description: 'Fraud rule not found' })
  async deleteRule(@Param('id') id: string) {
    this.logger.log(`Deleting fraud rule ${id}`);
    await this.fraudDetectionService.deleteRule(id);
    return { message: `Fraud rule ${id} deleted successfully` };
  }

  // Fraud Cases Endpoints

  @Post('cases')
  @ApiOperation({ summary: 'Create a new fraud case' })
  @ApiResponse({ status: 201, description: 'Fraud case created' })
  async createCase(@Body() createCaseDto: CreateFraudCaseDto) {
    this.logger.log(`Creating fraud case for rule ${createCaseDto.ruleId}`);
    return this.fraudDetectionService.createCase(createCaseDto);
  }

  @Get('cases')
  @ApiOperation({ summary: 'Find all fraud cases with optional filtering' })
  @ApiResponse({ status: 200, description: 'List of fraud cases' })
  async findAllCases(
    @Query('tenantId') tenantId?: string,
    @Query('hotelId') hotelId?: string,
    @Query('paymentId') paymentId?: string,
    @Query('transactionId') transactionId?: string,
    @Query('status') status?: FraudCaseStatus,
    @Query('severity') severity?: FraudRuleSeverity,
  ): Promise<FraudCase[]> {
    const filters: Partial<FraudCase> = {};
    
    if (tenantId) filters.tenantId = tenantId;
    if (hotelId) filters.hotelId = hotelId;
    if (paymentId) filters.paymentId = paymentId;
    if (transactionId) filters.transactionId = transactionId;
    if (status) filters.status = status;
    if (severity) filters.severity = severity;
    
    return this.fraudDetectionService.findAllCases(filters);
  }

  @Get('cases/:id')
  @ApiOperation({ summary: 'Find fraud case by ID' })
  @ApiResponse({ status: 200, description: 'Fraud case details' })
  @ApiResponse({ status: 404, description: 'Fraud case not found' })
  async findCaseById(@Param('id') id: string) {
    return this.fraudDetectionService.findCaseById(id);
  }

  @Put('cases/:id')
  @ApiOperation({ summary: 'Update a fraud case' })
  @ApiResponse({ status: 200, description: 'Fraud case updated' })
  @ApiResponse({ status: 404, description: 'Fraud case not found' })
  async updateCase(
    @Param('id') id: string,
    @Body() updateCaseDto: Partial<FraudCase>,
  ) {
    this.logger.log(`Updating fraud case ${id}`);
    return this.fraudDetectionService.updateCase(id, updateCaseDto);
  }

  @Post('cases/:id/review')
  @ApiOperation({ summary: 'Review a fraud case' })
  @ApiResponse({ status: 200, description: 'Fraud case reviewed' })
  @ApiResponse({ status: 404, description: 'Fraud case not found' })
  async reviewCase(
    @Param('id') id: string,
    @Body() reviewDto: ReviewFraudCaseDto,
  ) {
    this.logger.log(`Reviewing fraud case ${id} by ${reviewDto.reviewedBy}`);
    return this.fraudDetectionService.reviewCase(
      id,
      reviewDto.reviewedBy,
      reviewDto.status,
      reviewDto.resolution,
      reviewDto.notes,
    );
  }

  // Fraud Evaluation Endpoints

  @Post('evaluate')
  @ApiOperation({ summary: 'Evaluate a payment for fraud detection' })
  @ApiResponse({ status: 200, description: 'Evaluation result' })
  async evaluatePayment(
    @Body() evaluateDto: EvaluatePaymentDto,
  ): Promise<any> {
    this.logger.log(`Evaluating payment ${evaluateDto.paymentId} for fraud`);
    return this.fraudDetectionService.evaluatePayment(
      evaluateDto.paymentId,
      evaluateDto.transactionId || '',
      { ...evaluateDto.context, tenantId: evaluateDto.tenantId },
    );
  }
}
