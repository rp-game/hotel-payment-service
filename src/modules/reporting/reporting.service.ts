import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { Payment } from '../payments/entities/payment.entity';
import { PaymentTransaction } from '../transactions/entities/payment-transaction.entity';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

@Injectable()
export class ReportingService {
  private readonly logger = new Logger(ReportingService.name);

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(PaymentTransaction)
    private readonly transactionRepository: Repository<PaymentTransaction>,
  ) {}

  /**
   * Generate revenue report by date range
   * @param tenantId Tenant ID
   * @param hotelId Hotel ID (optional)
   * @param startDate Start date for report
   * @param endDate End date for report
   * @returns Revenue report data
   */
  async generateRevenueReport(
    tenantId: string,
    hotelId: string | null,
    startDate: Date,
    endDate: Date,
  ): Promise<any> {
    this.logger.log(`Generating revenue report from ${startDate} to ${endDate}`);
    
    try {
      // Base query conditions
      const whereConditions: any = {
        tenantId,
        status: PaymentStatus.COMPLETED,
        paidAt: Between(startDate, endDate),
      };
      
      if (hotelId) {
        whereConditions.hotelId = hotelId;
      }
      
      // Get all completed payments in date range
      const payments = await this.paymentRepository.find({
        where: whereConditions,
      });
      
      // Calculate total revenue
      const totalRevenue = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      
      // Group by payment method
      const revenueByMethod = this.groupByPaymentMethod(payments);
      
      // Group by payment gateway
      const revenueByGateway = this.groupByPaymentGateway(payments);
      
      // Group by day
      const revenueByDay = this.groupByDay(payments);
      
      return {
        totalRevenue,
        paymentCount: payments.length,
        startDate,
        endDate,
        revenueByMethod,
        revenueByGateway,
        revenueByDay,
      };
    } catch (error) {
      this.logger.error(`Error generating revenue report: ${error.message}`, error.stack);
      throw error;
    }
  }
  
  /**
   * Generate transaction status report
   * @param tenantId Tenant ID
   * @param hotelId Hotel ID (optional)
   * @param startDate Start date for report
   * @param endDate End date for report
   * @returns Transaction status report data
   */
  async generateTransactionStatusReport(
    tenantId: string,
    hotelId: string | null,
    startDate: Date,
    endDate: Date,
  ): Promise<any> {
    this.logger.log(`Generating transaction status report from ${startDate} to ${endDate}`);
    
    try {
      // Base query conditions
      const whereConditions: any = {
        tenantId,
        createdAt: Between(startDate, endDate),
      };
      
      if (hotelId) {
        whereConditions.hotelId = hotelId;
      }
      
      // Get all payments in date range
      const payments = await this.paymentRepository.find({
        where: whereConditions,
      });
      
      // Group by status
      const statusGroups = this.groupByStatus(payments);
      
      // Calculate success rate
      const totalCount = payments.length;
      const successCount = statusGroups[PaymentStatus.COMPLETED]?.count || 0;
      const successRate = totalCount > 0 ? (successCount / totalCount) * 100 : 0;
      
      // Calculate failure rate
      const failureCount = statusGroups[PaymentStatus.FAILED]?.count || 0;
      const failureRate = totalCount > 0 ? (failureCount / totalCount) * 100 : 0;
      
      return {
        totalTransactions: totalCount,
        successCount,
        failureCount,
        pendingCount: statusGroups[PaymentStatus.PENDING]?.count || 0,
        refundedCount: statusGroups[PaymentStatus.REFUNDED]?.count || 0,
        cancelledCount: statusGroups[PaymentStatus.CANCELLED]?.count || 0,
        expiredCount: statusGroups[PaymentStatus.EXPIRED]?.count || 0,
        successRate: successRate.toFixed(2) + '%',
        failureRate: failureRate.toFixed(2) + '%',
        statusBreakdown: statusGroups,
        startDate,
        endDate,
      };
    } catch (error) {
      this.logger.error(`Error generating transaction status report: ${error.message}`, error.stack);
      throw error;
    }
  }
  
  /**
   * Export payment data to CSV format
   * @param tenantId Tenant ID
   * @param hotelId Hotel ID (optional)
   * @param startDate Start date for export
   * @param endDate End date for export
   * @returns CSV data as string
   */
  async exportPaymentsToCSV(
    tenantId: string,
    hotelId: string | null,
    startDate: Date,
    endDate: Date,
  ): Promise<string> {
    this.logger.log(`Exporting payments to CSV from ${startDate} to ${endDate}`);
    
    try {
      // Base query conditions
      const whereConditions: any = {
        tenantId,
        createdAt: Between(startDate, endDate),
      };
      
      if (hotelId) {
        whereConditions.hotelId = hotelId;
      }
      
      // Get all payments in date range
      const payments = await this.paymentRepository.find({
        where: whereConditions,
      });
      
      // Generate CSV header
      let csv = 'ID,BookingID,Amount,Currency,PaymentMethod,PaymentGateway,Status,CreatedAt,PaidAt,RefundedAt\n';
      
      // Generate CSV rows
      payments.forEach(payment => {
        csv += `${payment.id},${payment.bookingId || ''},${payment.amount},${payment.currency},`;
        csv += `${payment.paymentMethod},${payment.paymentGateway},${payment.status},`;
        csv += `${payment.createdAt.toISOString()},${payment.paidAt ? payment.paidAt.toISOString() : ''},`;
        csv += `${payment.refundedAt ? payment.refundedAt.toISOString() : ''}\n`;
      });
      
      return csv;
    } catch (error) {
      this.logger.error(`Error exporting payments to CSV: ${error.message}`, error.stack);
      throw error;
    }
  }
  
  // Helper methods for data grouping
  
  private groupByPaymentMethod(payments: Payment[]): any {
    const result = {};
    
    // Initialize with all payment methods
    Object.values(PaymentMethod).forEach(method => {
      result[method] = {
        count: 0,
        amount: 0,
      };
    });
    
    // Group payments by method
    payments.forEach(payment => {
      if (!result[payment.paymentMethod]) {
        result[payment.paymentMethod] = {
          count: 0,
          amount: 0,
        };
      }
      
      result[payment.paymentMethod].count += 1;
      result[payment.paymentMethod].amount += Number(payment.amount);
    });
    
    return result;
  }
  
  private groupByPaymentGateway(payments: Payment[]): any {
    const result = {};
    
    // Initialize with all gateways
    Object.values(PaymentGateway).forEach(gateway => {
      result[gateway] = {
        count: 0,
        amount: 0,
      };
    });
    
    // Group payments by gateway
    payments.forEach(payment => {
      if (!result[payment.paymentGateway]) {
        result[payment.paymentGateway] = {
          count: 0,
          amount: 0,
        };
      }
      
      result[payment.paymentGateway].count += 1;
      result[payment.paymentGateway].amount += Number(payment.amount);
    });
    
    return result;
  }
  
  private groupByStatus(payments: Payment[]): any {
    const result = {};
    
    // Initialize with all statuses
    Object.values(PaymentStatus).forEach(status => {
      result[status] = {
        count: 0,
        amount: 0,
      };
    });
    
    // Group payments by status
    payments.forEach(payment => {
      if (!result[payment.status]) {
        result[payment.status] = {
          count: 0,
          amount: 0,
        };
      }
      
      result[payment.status].count += 1;
      result[payment.status].amount += Number(payment.amount);
    });
    
    return result;
  }
  
  private groupByDay(payments: Payment[]): any {
    const result = {};
    
    // Group payments by day
    payments.forEach(payment => {
      const paidDate = payment.paidAt ? payment.paidAt.toISOString().split('T')[0] : null;
      
      if (paidDate) {
        if (!result[paidDate]) {
          result[paidDate] = {
            count: 0,
            amount: 0,
          };
        }
        
        result[paidDate].count += 1;
        result[paidDate].amount += Number(payment.amount);
      }
    });
    
    return result;
  }
}
