import { Injectable, Logger, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, LessThanOrEqual, MoreThanOrEqual, FindOptionsWhere } from 'typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { FraudRule, FraudRuleType, FraudRuleAction, FraudRuleSeverity } from './entities/fraud-rule.entity';
import { FraudCase, FraudCaseStatus, FraudCaseResolution } from './entities/fraud-case.entity';
import { PaymentsService } from '../payments/payments.service';
import { TransactionsService } from '../transactions/transactions.service';

@Injectable()
export class FraudDetectionService {
  private readonly logger = new Logger(FraudDetectionService.name);

  constructor(
    @InjectRepository(FraudRule)
    private readonly fraudRuleRepository: Repository<FraudRule>,
    @InjectRepository(FraudCase)
    private readonly fraudCaseRepository: Repository<FraudCase>,
    private readonly paymentsService: PaymentsService,
    private readonly transactionsService: TransactionsService,
    @Inject('NOTIFICATION_SERVICE') private readonly notificationClient: ClientProxy,
  ) {}

  /**
   * Create a new fraud rule
   * @param createFraudRuleDto Fraud rule data
   * @returns Created fraud rule
   */
  async createRule(createFraudRuleDto: Partial<FraudRule>): Promise<FraudRule> {
    // Convert string dates to Date objects if provided
    if (createFraudRuleDto.startDate && typeof createFraudRuleDto.startDate === 'string') {
      createFraudRuleDto.startDate = new Date(createFraudRuleDto.startDate);
    }
    if (createFraudRuleDto.endDate && typeof createFraudRuleDto.endDate === 'string') {
      createFraudRuleDto.endDate = new Date(createFraudRuleDto.endDate);
    }
    this.logger.log(`Creating fraud rule: ${createFraudRuleDto.name}`);
    const rule = this.fraudRuleRepository.create(createFraudRuleDto);
    return this.fraudRuleRepository.save(rule);
  }

  /**
   * Find all fraud rules with optional filtering
   * @param filters Optional filters
   * @returns List of fraud rules
   */
  async findAllRules(filters: Partial<FraudRule> = {}): Promise<FraudRule[]> {
    return this.fraudRuleRepository.find({
      where: filters as FindOptionsWhere<FraudRule>,
      order: { priority: 'ASC', createdAt: 'DESC' },
    });
  }

  /**
   * Find fraud rule by ID
   * @param id Fraud rule ID
   * @returns Fraud rule or null if not found
   */
  async findRuleById(id: string): Promise<FraudRule> {
    const rule = await this.fraudRuleRepository.findOne({ where: { id } });
    
    if (!rule) {
      throw new NotFoundException(`Fraud rule ${id} not found`);
    }
    
    return rule;
  }

  /**
   * Update a fraud rule
   * @param id Fraud rule ID
   * @param updateFraudRuleDto Updated fraud rule data
   * @returns Updated fraud rule
   */
  async updateRule(id: string, updateFraudRuleDto: Partial<FraudRule>): Promise<FraudRule> {
    // Convert string dates to Date objects if provided
    if (updateFraudRuleDto.startDate && typeof updateFraudRuleDto.startDate === 'string') {
      updateFraudRuleDto.startDate = new Date(updateFraudRuleDto.startDate);
    }
    if (updateFraudRuleDto.endDate && typeof updateFraudRuleDto.endDate === 'string') {
      updateFraudRuleDto.endDate = new Date(updateFraudRuleDto.endDate);
    }
    await this.findRuleById(id);
    await this.fraudRuleRepository.update(id, updateFraudRuleDto);
    return this.findRuleById(id);
  }

  /**
   * Delete a fraud rule
   * @param id Fraud rule ID
   */
  async deleteRule(id: string): Promise<void> {
    const rule = await this.findRuleById(id);
    await this.fraudRuleRepository.remove(rule);
  }

  /**
   * Create a new fraud case
   * @param createFraudCaseDto Fraud case data
   * @returns Created fraud case
   */
  async createCase(createFraudCaseDto: Partial<FraudCase>): Promise<FraudCase> {
    this.logger.log(`Creating fraud case for rule ${createFraudCaseDto.ruleId}`);
    
    // Get the rule to copy its severity and action
    const rule = await this.findRuleById(createFraudCaseDto.ruleId || '');
    
    const fraudCase = this.fraudCaseRepository.create({
      ...createFraudCaseDto,
      severity: rule.severity,
      action: rule.action,
      score: rule.score,
      status: FraudCaseStatus.OPEN,
    });
    
    const savedCase = await this.fraudCaseRepository.save(fraudCase);
    
    // Send notification about the fraud case
    this.notificationClient.emit('payment.fraud.detected', {
      fraudCaseId: savedCase.id,
      paymentId: savedCase.paymentId,
      transactionId: savedCase.transactionId,
      severity: savedCase.severity,
      action: savedCase.action,
      description: savedCase.description,
    });
    
    return savedCase;
  }

  /**
   * Find all fraud cases with optional filtering
   * @param filters Optional filters
   * @returns List of fraud cases
   */
  async findAllCases(filters: Partial<FraudCase> = {}): Promise<FraudCase[]> {
    return this.fraudCaseRepository.find({
      where: filters as FindOptionsWhere<FraudCase>,
      order: { createdAt: 'DESC' },
      relations: ['rule'],
    });
  }

  /**
   * Find fraud case by ID
   * @param id Fraud case ID
   * @returns Fraud case or null if not found
   */
  async findCaseById(id: string): Promise<FraudCase> {
    const fraudCase = await this.fraudCaseRepository.findOne({
      where: { id },
      relations: ['rule'],
    });
    
    if (!fraudCase) {
      throw new NotFoundException(`Fraud case ${id} not found`);
    }
    
    return fraudCase;
  }

  /**
   * Update a fraud case
   * @param id Fraud case ID
   * @param updateFraudCaseDto Updated fraud case data
   * @returns Updated fraud case
   */
  async updateCase(id: string, updateFraudCaseDto: Partial<FraudCase>): Promise<FraudCase> {
    await this.findCaseById(id);
    await this.fraudCaseRepository.update(id, updateFraudCaseDto);
    return this.findCaseById(id);
  }

  /**
   * Review a fraud case
   * @param id Fraud case ID
   * @param reviewedBy User who reviewed the case
   * @param status New status for the case
   * @param resolution Resolution of the case (if resolved)
   * @param notes Notes about the review
   * @returns Updated fraud case
   */
  async reviewCase(
    id: string,
    reviewedBy: string,
    status: FraudCaseStatus,
    resolution?: FraudCaseResolution,
    notes?: string,
  ): Promise<FraudCase> {
    this.logger.log(`Reviewing fraud case ${id} by ${reviewedBy}`);
    
    const fraudCase = await this.findCaseById(id);
    
    // Update fraud case with review information
    fraudCase.status = status;
    fraudCase.reviewedBy = reviewedBy;
    fraudCase.reviewedAt = new Date();
    
    if (resolution) {
      fraudCase.resolution = resolution;
    }
    
    if (notes) {
      fraudCase.notes = notes;
    }
    
    const updatedCase = await this.fraudCaseRepository.save(fraudCase);
    
    // Emit notification event
    this.notificationClient.emit('fraud.case.reviewed', {
      caseId: updatedCase.id,
      reviewerId: reviewedBy,
      resolution: resolution,
      notes: notes,
      tenantId: updatedCase.tenantId,
      hotelId: updatedCase.hotelId,
    });
    
    return updatedCase;
  }

  /**
   * Evaluate a payment for potential fraud
   * @param paymentId Payment ID to evaluate
   * @param transactionId Transaction ID to evaluate
   * @param context Additional context for fraud evaluation
   * @returns Evaluation result with detected fraud cases
   */
  async evaluatePayment(
    paymentId: string,
    transactionId: string,
    context: {
      userId?: string;
      ipAddress?: string;
      deviceFingerprint?: string;
      bookingId?: string;
      amount?: number;
      currency?: string;
      paymentMethod?: string;
      cardBin?: string;
      country?: string;
      tenantId: string;
      hotelId?: string;
      [key: string]: any;
    },
  ): Promise<any> {
    this.logger.log(`Evaluating payment ${paymentId} for fraud detection`);
    
    // Validate required context fields
    if (!context.tenantId) {
      throw new BadRequestException('Context must include tenantId');
    }
    
    // Get payment details from PaymentsService if needed
    const payment = await this.paymentsService.findOne(paymentId, context.tenantId);
    if (!payment) {
      throw new NotFoundException(`Payment with ID ${paymentId} not found`);
    }
    
    // Get transaction details if transactionId is provided
    let transaction;
    if (transactionId) {
      transaction = await this.transactionsService.findOne(transactionId, context.tenantId);
      if (!transaction) {
        throw new NotFoundException(`Transaction with ID ${transactionId} not found`);
      }
    }
    
    // Find active rules for this tenant
    const now = new Date();
    const rules = await this.fraudRuleRepository.find({
      where: [
        {
          tenantId: context.tenantId,
          isActive: true,
          startDate: IsNull(),
          endDate: IsNull(),
        },
        {
          tenantId: context.tenantId,
          isActive: true,
          startDate: IsNull(),
          endDate: MoreThanOrEqual(now),
        },
        {
          tenantId: context.tenantId,
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: IsNull(),
        },
        {
          tenantId: context.tenantId,
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
      ],
      order: { priority: 'ASC' },
    });
    
    // Evaluate each rule
    const triggeredRules: FraudRule[] = [];
    const fraudCases: FraudCase[] = [];
    let totalScore = 0;
    
    for (const rule of rules) {
      // Skip if rule is not active for this tenant/hotel
      if (rule.tenantId && rule.tenantId !== context.tenantId) {
        continue;
      }
      if (rule.hotelId && rule.hotelId !== context.hotelId) {
        continue;
      }

      // Check if rule is applicable based on dates
      if (rule.startDate && rule.startDate > now) {
        continue;
      }
      if (rule.endDate && rule.endDate < now) {
        continue;
      }

      // Evaluate the rule based on its type
      const isTriggered = await this.evaluateRule(rule, context);

      if (isTriggered) {
        triggeredRules.push(rule);
        totalScore += rule.score || 0;
        
        // Create a fraud case for this rule
        const fraudCaseData: Partial<FraudCase> = {
          paymentId,
          transactionId,
          bookingId: context.bookingId,
          userId: context.userId,
          ipAddress: context.ipAddress,
          deviceFingerprint: context.deviceFingerprint,
          ruleId: rule.id,
          description: `Rule '${rule.name}' triggered for payment ${paymentId}`,
          detectionData: {
            context,
            ruleConfig: rule.config,
          },
          tenantId: context.tenantId,
          hotelId: context.hotelId,
        };
        const fraudCase = await this.createCase(fraudCaseData);
        
        if (fraudCase) {
          fraudCases.push(fraudCase);
        }
        
        // If this rule action is BLOCK, we can stop processing further rules
        if (rule.action === FraudRuleAction.BLOCK) {
          break;
        }
      }
    }
    
    // Determine highest severity and most restrictive action
    const highestSeverity = this.getHighestSeverity(triggeredRules);
    const mostRestrictiveAction = this.getMostRestrictiveAction(triggeredRules);
    const highestPriorityRule = triggeredRules.length > 0 ? triggeredRules[0] : null;
    
    return {
      paymentId,
      transactionId,
      isApproved: mostRestrictiveAction !== FraudRuleAction.BLOCK,
      needsReview: mostRestrictiveAction === FraudRuleAction.REVIEW,
      totalScore,
      highestSeverity,
      action: mostRestrictiveAction,
      highestPriorityRule: highestPriorityRule ? {
        id: highestPriorityRule.id,
        name: highestPriorityRule.name,
        type: highestPriorityRule.type,
      } : null,
      triggeredRules: triggeredRules.map(rule => ({
        id: rule.id,
        name: rule.name,
        type: rule.type,
        action: rule.action,
        severity: rule.severity,
        score: rule.score,
      })),
      fraudCases,
    };
  }

  /**
   * Evaluate a rule against a payment/transaction context
   * @param rule Rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private async evaluateRule(
    rule: FraudRule,
    context: Record<string, any>,
  ): Promise<boolean> {
    try {
      switch (rule.type) {
        case FraudRuleType.AMOUNT:
          return this.evaluateAmountRule(rule, context);
          
        case FraudRuleType.VELOCITY:
          return this.evaluateVelocityRule(rule, context);
          
        case FraudRuleType.LOCATION:
          return this.evaluateLocationRule(rule, context);
          
        case FraudRuleType.IP:
          return this.evaluateIpRule(rule, context);
          
        case FraudRuleType.DEVICE:
          return this.evaluateDeviceRule(rule, context);
          
        case FraudRuleType.CARD_BIN:
          return this.evaluateCardBinRule(rule, context);
          
        case FraudRuleType.PATTERN:
          return this.evaluatePatternRule(rule, context);
          
        case FraudRuleType.CUSTOM:
          return this.evaluateCustomRule(rule, context);
          
        default:
          this.logger.warn(`Unknown rule type: ${rule.type}`);
          return false;
      }
    } catch (error) {
      this.logger.error(`Error evaluating rule ${rule.id}: ${error.message}`);
      return false;
    }
  }

  /**
   * Evaluate an amount-based fraud rule
   * @param rule Fraud rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private evaluateAmountRule(rule: FraudRule, context: Record<string, any>): boolean {
    const { amount, currency } = context;
    const { minAmount, maxAmount, currencies } = rule.config;
    
    // Check if currency is in the allowed list (if specified)
    if (currencies && currencies.length > 0 && !currencies.includes(currency)) {
      return false;
    }
    
    // Check if amount is within the specified range
    if (minAmount !== undefined && amount < minAmount) {
      return false;
    }
    
    if (maxAmount !== undefined && amount > maxAmount) {
      return true; // Trigger if amount exceeds maximum
    }
    
    return false;
  }

  /**
   * Evaluate a velocity-based fraud rule
   * @param rule Fraud rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private async evaluateVelocityRule(rule: FraudRule, context: Record<string, any>): Promise<boolean> {
    const { userId, ipAddress, deviceFingerprint } = context;
    const { timeWindowMinutes, maxTransactions, identifierType } = rule.config;
    
    // Determine which identifier to use for velocity check
    let identifier;
    switch (identifierType) {
      case 'userId':
        identifier = userId;
        break;
      case 'ipAddress':
        identifier = ipAddress;
        break;
      case 'deviceFingerprint':
        identifier = deviceFingerprint;
        break;
      default:
        return false;
    }
    
    if (!identifier) {
      return false;
    }
    
    // Calculate time window
    const timeWindow = new Date();
    timeWindow.setMinutes(timeWindow.getMinutes() - timeWindowMinutes);
    
    // Count transactions in the time window for this identifier
    // This is a simplified implementation - in a real system, you would query the database
    // to count transactions for this identifier within the time window
    const transactionCount = 5; // Placeholder value
    
    return transactionCount > maxTransactions;
  }

  /**
   * Evaluate a location-based fraud rule
   * @param rule Fraud rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private evaluateLocationRule(rule: FraudRule, context: Record<string, any>): boolean {
    const { country, city, region } = context;
    const { blockedCountries, blockedCities, blockedRegions, allowedCountries } = rule.config;
    
    // Check if country is in the blocked list
    if (blockedCountries && blockedCountries.includes(country)) {
      return true;
    }
    
    // Check if city is in the blocked list
    if (blockedCities && city && blockedCities.includes(city)) {
      return true;
    }
    
    // Check if region is in the blocked list
    if (blockedRegions && region && blockedRegions.includes(region)) {
      return true;
    }
    
    // Check if country is not in the allowed list (if specified)
    if (allowedCountries && allowedCountries.length > 0 && !allowedCountries.includes(country)) {
      return true;
    }
    
    return false;
  }

  /**
   * Evaluate a device-based fraud rule
   * @param rule Fraud rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private evaluateDeviceRule(rule: FraudRule, context: Record<string, any>): boolean {
    const { deviceFingerprint, userAgent, deviceType } = context;
    const { blockedDeviceFingerprints, blockedDeviceTypes, suspiciousUserAgentPatterns } = rule.config;
    
    // Check if device fingerprint is in the blocked list
    if (blockedDeviceFingerprints && deviceFingerprint && blockedDeviceFingerprints.includes(deviceFingerprint)) {
      return true;
    }
    
    // Check if device type is in the blocked list
    if (blockedDeviceTypes && deviceType && blockedDeviceTypes.includes(deviceType)) {
      return true;
    }
    
    // Check if user agent matches any suspicious patterns
    if (suspiciousUserAgentPatterns && userAgent) {
      for (const pattern of suspiciousUserAgentPatterns) {
        if (userAgent.includes(pattern)) {
          return true;
        }
      }
    }
    
    return false;
  }

  /**
   * Evaluate an IP-based fraud rule
   * @param rule Fraud rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private evaluateIpRule(rule: FraudRule, context: Record<string, any>): boolean {
    const { ipAddress } = context;
    const { blockedIps, blockedIpRanges } = rule.config;
    
    if (!ipAddress) {
      return false;
    }
    
    // Check if IP is in the blocked list
    if (blockedIps && blockedIps.includes(ipAddress)) {
      return true;
    }
    
    // Check if IP is in any of the blocked ranges
    // This is a simplified implementation - in a real system, you would use a proper IP range check
    if (blockedIpRanges) {
      for (const range of blockedIpRanges) {
        if (ipAddress.startsWith(range.prefix)) {
          return true;
        }
      }
    }
    
    return false;
  }

  /**
   * Evaluate a card BIN-based fraud rule
   * @param rule Fraud rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private evaluateCardBinRule(rule: FraudRule, context: Record<string, any>): boolean {
    const { cardBin, cardType, cardIssuer } = context;
    const { blockedBins, blockedCardTypes, blockedIssuers } = rule.config;
    
    if (!cardBin) {
      return false;
    }
    
    // Check if card BIN is in the blocked list
    if (blockedBins && blockedBins.includes(cardBin)) {
      return true;
    }
    
    // Check if card type is in the blocked list
    if (blockedCardTypes && cardType && blockedCardTypes.includes(cardType)) {
      return true;
    }
    
    // Check if card issuer is in the blocked list
    if (blockedIssuers && cardIssuer && blockedIssuers.includes(cardIssuer)) {
      return true;
    }
    
    return false;
  }

  /**
   * Evaluate a pattern-based fraud rule
   * @param rule Fraud rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private evaluatePatternRule(rule: FraudRule, context: Record<string, any>): boolean {
    const { patterns, fields } = rule.config;
    
    if (!patterns || !fields || !Array.isArray(fields) || !Array.isArray(patterns)) {
      return false;
    }
    
    // Check each field against each pattern
    for (const field of fields) {
      const value = context[field];
      if (value && typeof value === 'string') {
        for (const pattern of patterns) {
          try {
            const regex = new RegExp(pattern);
            if (regex.test(value)) {
              return true;
            }
          } catch (error) {
            this.logger.error(`Invalid regex pattern in fraud rule: ${pattern}`);
          }
        }
      }
    }
    
    return false;
  }

  /**
   * Evaluate a custom fraud rule
   * @param rule Fraud rule to evaluate
   * @param context Context data for evaluation
   * @returns Whether the rule was triggered
   */
  private evaluateCustomRule(rule: FraudRule, context: Record<string, any>): boolean {
    // Custom rules use a JavaScript function stored as a string in the config
    const { evaluationFunction } = rule.config;
    
    if (!evaluationFunction || typeof evaluationFunction !== 'string') {
      return false;
    }
    
    try {
      // Create a safe evaluation context with access to the context object
      // Note: In production, you should use a more secure approach like a sandbox
      // eslint-disable-next-line no-new-func
      const evalFn = new Function('context', evaluationFunction);
      return !!evalFn(context);
    } catch (error) {
      this.logger.error(`Error evaluating custom rule ${rule.id}: ${error.message}`);
      return false;
    }
  }

  /**
   * Get the highest severity from a list of rules
   * @param rules List of fraud rules
   * @returns Highest severity or null if no rules
   */
  private getHighestSeverity(rules: FraudRule[] = []): FraudRuleSeverity | null {
    if (rules.length === 0) {
      return null;
    }
    
    const severityOrder = {
      [FraudRuleSeverity.LOW]: 1,
      [FraudRuleSeverity.MEDIUM]: 2,
      [FraudRuleSeverity.HIGH]: 3,
      [FraudRuleSeverity.CRITICAL]: 4,
    };
    
    let highestSeverity = FraudRuleSeverity.LOW;
    
    for (const rule of rules) {
      if (severityOrder[rule.severity] > severityOrder[highestSeverity]) {
        highestSeverity = rule.severity;
      }
    }
    
    return highestSeverity;
  }

  /**
   * Get the most restrictive action from a list of rules
   * @param rules List of fraud rules
   * @returns Most restrictive action or null if no rules
   */
  private getMostRestrictiveAction(rules: FraudRule[] = []): FraudRuleAction | null {
    if (rules.length === 0) {
      return null;
    }
    
    const actionOrder = {
      [FraudRuleAction.NOTIFY]: 1,
      [FraudRuleAction.FLAG]: 2,
      [FraudRuleAction.REVIEW]: 3,
      [FraudRuleAction.BLOCK]: 4,
    };
    
    let mostRestrictiveAction = FraudRuleAction.NOTIFY;
    
    for (const rule of rules) {
      if (actionOrder[rule.action] > actionOrder[mostRestrictiveAction]) {
        mostRestrictiveAction = rule.action;
      }
    }
    
    return mostRestrictiveAction;
  }
}
