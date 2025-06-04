import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ReconciliationReport, ReconciliationStatus } from './entities/reconciliation-report.entity';
import { ReconciliationItem, ReconciliationItemType } from './entities/reconciliation-item.entity';
import { PaymentsService } from '../payments/payments.service';
import { TransactionsService } from '../transactions/transactions.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(
    @InjectRepository(ReconciliationReport)
    private readonly reportRepository: Repository<ReconciliationReport>,
    @InjectRepository(ReconciliationItem)
    private readonly itemRepository: Repository<ReconciliationItem>,
    private readonly paymentsService: PaymentsService,
    private readonly transactionsService: TransactionsService,
  ) {}

  /**
   * Run daily reconciliation for all payment gateways
   * This job runs at 2 AM every day
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runDailyReconciliation() {
    this.logger.log('Starting daily reconciliation job');
    
    // Get yesterday's date range
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    
    const endOfYesterday = new Date(yesterday);
    endOfYesterday.setHours(23, 59, 59, 999);
    
    // Run reconciliation for each gateway
    for (const gateway of Object.values(PaymentGateway)) {
      try {
        await this.createReconciliationReport(gateway, yesterday, endOfYesterday);
      } catch (error) {
        this.logger.error(`Error running reconciliation for gateway ${gateway}: ${error.message}`, error.stack);
      }
    }
  }

  /**
   * Create a new reconciliation report for a specific gateway and date range
   * @param gateway Payment gateway
   * @param startDate Start date for reconciliation
   * @param endDate End date for reconciliation
   * @returns Created reconciliation report
   */
  async createReconciliationReport(
    gateway: PaymentGateway,
    startDate: Date,
    endDate: Date,
  ): Promise<ReconciliationReport> {
    this.logger.log(`Creating reconciliation report for ${gateway} from ${startDate} to ${endDate}`);
    
    // Create new report
    const report = this.reportRepository.create({
      gateway,
      startDate,
      endDate,
      status: ReconciliationStatus.PENDING,
    });
    
    await this.reportRepository.save(report);
    
    // Process reconciliation asynchronously
    this.processReconciliation(report.id).catch(error => {
      this.logger.error(`Error processing reconciliation for report ${report.id}: ${error.message}`, error.stack);
    });
    
    return report;
  }

  /**
   * Process reconciliation for a specific report
   * @param reportId Reconciliation report ID
   */
  async processReconciliation(reportId: string): Promise<void> {
    this.logger.log(`Processing reconciliation for report ${reportId}`);
    
    try {
      // Get report
      const report = await this.reportRepository.findOne({ where: { id: reportId } });
      
      if (!report) {
        throw new Error(`Reconciliation report ${reportId} not found`);
      }
      
      // Get system transactions
      const systemTransactions = await this.transactionsService.findByDateRange(
        report.startDate,
        report.endDate,
        report.gateway,
      );
      
      // Get gateway transactions (this would be implemented differently for each gateway)
      const gatewayTransactions = await this.fetchGatewayTransactions(
        report.gateway,
        report.startDate,
        report.endDate,
      );
      
      // Update report with transaction counts
      report.systemTransactionCount = systemTransactions.length;
      report.gatewayTransactionCount = gatewayTransactions.length;
      
      // Create maps for easier lookup
      const systemTransactionMap = new Map(
        systemTransactions.map(tx => [tx.gatewayTransactionId, tx]),
      );
      
      const gatewayTransactionMap = new Map(
        gatewayTransactions.map(tx => [tx.id, tx]),
      );
      
      // Find matches and mismatches
      let matchedCount = 0;
      let mismatchedCount = 0;
      let missingInSystemCount = 0;
      let missingInGatewayCount = 0;
      
      // Check system transactions against gateway
      for (const sysTx of systemTransactions) {
        const gatewayTx = gatewayTransactionMap.get(sysTx.gatewayTransactionId);
        
        if (!gatewayTx) {
          // Transaction exists in system but not in gateway
          await this.createReconciliationItem({
            reportId: report.id,
            type: ReconciliationItemType.MISSING_IN_GATEWAY,
            systemPaymentId: sysTx.paymentId,
            systemTransactionId: sysTx.id,
            gatewayTransactionId: sysTx.gatewayTransactionId,
            systemAmount: sysTx.amount,
            systemStatus: sysTx.status,
            systemTransactionDate: sysTx.createdAt,
          });
          
          missingInGatewayCount++;
        } else {
          // Transaction exists in both system and gateway
          const amountMatch = Number(sysTx.amount) === Number(gatewayTx.amount);
          const statusMatch = this.compareStatuses(sysTx.status, gatewayTx.status);
          
          if (amountMatch && statusMatch) {
            // Everything matches
            await this.createReconciliationItem({
              reportId: report.id,
              type: ReconciliationItemType.MATCHED,
              systemPaymentId: sysTx.paymentId,
              systemTransactionId: sysTx.id,
              gatewayTransactionId: gatewayTx.id,
              systemAmount: sysTx.amount,
              gatewayAmount: gatewayTx.amount,
              systemStatus: sysTx.status,
              gatewayStatus: gatewayTx.status,
              systemTransactionDate: sysTx.createdAt,
              gatewayTransactionDate: gatewayTx.createdAt,
            });
            
            matchedCount++;
          } else if (!amountMatch) {
            // Amount mismatch
            await this.createReconciliationItem({
              reportId: report.id,
              type: ReconciliationItemType.AMOUNT_MISMATCH,
              systemPaymentId: sysTx.paymentId,
              systemTransactionId: sysTx.id,
              gatewayTransactionId: gatewayTx.id,
              systemAmount: sysTx.amount,
              gatewayAmount: gatewayTx.amount,
              systemStatus: sysTx.status,
              gatewayStatus: gatewayTx.status,
              systemTransactionDate: sysTx.createdAt,
              gatewayTransactionDate: gatewayTx.createdAt,
              details: {
                difference: Number(sysTx.amount) - Number(gatewayTx.amount),
              },
            });
            
            mismatchedCount++;
          } else {
            // Status mismatch
            await this.createReconciliationItem({
              reportId: report.id,
              type: ReconciliationItemType.STATUS_MISMATCH,
              systemPaymentId: sysTx.paymentId,
              systemTransactionId: sysTx.id,
              gatewayTransactionId: gatewayTx.id,
              systemAmount: sysTx.amount,
              gatewayAmount: gatewayTx.amount,
              systemStatus: sysTx.status,
              gatewayStatus: gatewayTx.status,
              systemTransactionDate: sysTx.createdAt,
              gatewayTransactionDate: gatewayTx.createdAt,
            });
            
            mismatchedCount++;
          }
          
          // Remove from gateway map to mark as processed
          gatewayTransactionMap.delete(sysTx.gatewayTransactionId);
        }
      }
      
      // Check remaining gateway transactions (those not in system)
      for (const [txId, gatewayTx] of gatewayTransactionMap.entries()) {
        await this.createReconciliationItem({
          reportId: report.id,
          type: ReconciliationItemType.MISSING_IN_SYSTEM,
          gatewayTransactionId: gatewayTx.id,
          gatewayAmount: gatewayTx.amount,
          gatewayStatus: gatewayTx.status,
          gatewayTransactionDate: gatewayTx.createdAt,
        });
        
        missingInSystemCount++;
      }
      
      // Update report with results
      report.matchedCount = matchedCount;
      report.mismatchedCount = mismatchedCount;
      report.missingInSystemCount = missingInSystemCount;
      report.missingInGatewayCount = missingInGatewayCount;
      report.status = ReconciliationStatus.COMPLETED;
      report.completedAt = new Date();
      report.summary = {
        matchRate: systemTransactions.length > 0 ? (matchedCount / systemTransactions.length) * 100 : 0,
        mismatchRate: systemTransactions.length > 0 ? (mismatchedCount / systemTransactions.length) * 100 : 0,
        missingInSystemRate: gatewayTransactions.length > 0 ? (missingInSystemCount / gatewayTransactions.length) * 100 : 0,
        missingInGatewayRate: systemTransactions.length > 0 ? (missingInGatewayCount / systemTransactions.length) * 100 : 0,
      };
      
      await this.reportRepository.save(report);
      
      this.logger.log(`Reconciliation completed for report ${reportId}`);
    } catch (error) {
      // Update report with error
      await this.reportRepository.update(reportId, {
        status: ReconciliationStatus.FAILED,
        errorMessage: error.message,
      });
      
      this.logger.error(`Error processing reconciliation for report ${reportId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get reconciliation report by ID
   * @param reportId Reconciliation report ID
   * @returns Reconciliation report with items
   */
  async getReconciliationReport(reportId: string): Promise<any> {
    const report = await this.reportRepository.findOne({ where: { id: reportId } });
    
    if (!report) {
      throw new Error(`Reconciliation report ${reportId} not found`);
    }
    
    const items = await this.itemRepository.find({
      where: { reportId },
      order: { type: 'ASC', createdAt: 'ASC' },
    });
    
    return {
      ...report,
      items,
    };
  }

  /**
   * Get reconciliation reports by date range
   * @param startDate Start date
   * @param endDate End date
   * @param gateway Optional gateway filter
   * @returns List of reconciliation reports
   */
  async getReconciliationReports(
    startDate: Date,
    endDate: Date,
    gateway?: PaymentGateway,
  ): Promise<ReconciliationReport[]> {
    const whereConditions: any = {
      startDate: MoreThanOrEqual(startDate),
      endDate: LessThanOrEqual(endDate),
    };
    
    if (gateway) {
      whereConditions.gateway = gateway;
    }
    
    return this.reportRepository.find({
      where: whereConditions,
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Mark a reconciliation item as resolved
   * @param itemId Reconciliation item ID
   * @param resolutionNotes Resolution notes
   * @param resolvedBy User who resolved the item
   * @returns Updated reconciliation item
   */
  async resolveReconciliationItem(
    itemId: string,
    resolutionNotes: string,
    resolvedBy: string,
  ): Promise<ReconciliationItem> {
    const item = await this.itemRepository.findOne({ where: { id: itemId } });
    
    if (!item) {
      throw new Error(`Reconciliation item ${itemId} not found`);
    }
    
    item.resolved = true;
    item.resolutionNotes = resolutionNotes;
    item.resolvedBy = resolvedBy;
    item.resolvedAt = new Date();
    
    return this.itemRepository.save(item);
  }

  // Helper methods

  /**
   * Create a new reconciliation item
   * @param data Item data
   * @returns Created reconciliation item
   */
  private async createReconciliationItem(data: Partial<ReconciliationItem>): Promise<ReconciliationItem> {
    const item = this.itemRepository.create(data);
    return this.itemRepository.save(item);
  }

  /**
   * Compare transaction statuses between system and gateway
   * @param systemStatus System status
   * @param gatewayStatus Gateway status
   * @returns Whether statuses are equivalent
   */
  private compareStatuses(systemStatus: string, gatewayStatus: string): boolean {
    // This would need to be implemented differently for each gateway
    // as they may use different status codes
    
    // Example implementation for Stripe
    if (systemStatus === PaymentStatus.COMPLETED && gatewayStatus === 'succeeded') {
      return true;
    }
    
    if (systemStatus === PaymentStatus.FAILED && ['failed', 'canceled'].includes(gatewayStatus)) {
      return true;
    }
    
    if (systemStatus === PaymentStatus.REFUNDED && gatewayStatus === 'refunded') {
      return true;
    }
    
    return false;
  }

  /**
   * Fetch transactions from payment gateway
   * @param gateway Payment gateway
   * @param startDate Start date
   * @param endDate End date
   * @returns List of gateway transactions
   */
  private async fetchGatewayTransactions(
    gateway: PaymentGateway,
    startDate: Date,
    endDate: Date,
  ): Promise<any[]> {
    // This would be implemented differently for each gateway
    // using their respective APIs
    
    // For now, return mock data
    return [
      {
        id: 'gw_tx_123',
        amount: 100,
        status: 'succeeded',
        createdAt: new Date(),
      },
      {
        id: 'gw_tx_456',
        amount: 200,
        status: 'succeeded',
        createdAt: new Date(),
      },
    ];
  }
}
