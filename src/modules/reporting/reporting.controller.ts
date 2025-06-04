import { Controller, Get, Query, Res, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { ReportingService } from './reporting.service';
import { Response } from 'express';

@ApiTags('reporting')
@Controller('reporting')
export class ReportingController {
  private readonly logger = new Logger(ReportingController.name);

  constructor(private readonly reportingService: ReportingService) {}

  @Get('revenue')
  @ApiOperation({ summary: 'Generate revenue report by date range' })
  @ApiResponse({ status: 200, description: 'Revenue report data' })
  @ApiQuery({ name: 'tenantId', required: true })
  @ApiQuery({ name: 'hotelId', required: false })
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  async getRevenueReport(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDateStr: string,
    @Query('endDate') endDateStr: string,
  ) {
    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);
    
    this.logger.log(`Generating revenue report for tenant ${tenantId} from ${startDate} to ${endDate}`);
    
    return this.reportingService.generateRevenueReport(
      tenantId,
      hotelId || null,
      startDate,
      endDate,
    );
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Generate transaction status report' })
  @ApiResponse({ status: 200, description: 'Transaction status report data' })
  @ApiQuery({ name: 'tenantId', required: true })
  @ApiQuery({ name: 'hotelId', required: false })
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  async getTransactionStatusReport(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDateStr: string,
    @Query('endDate') endDateStr: string,
  ) {
    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);
    
    this.logger.log(`Generating transaction status report for tenant ${tenantId} from ${startDate} to ${endDate}`);
    
    return this.reportingService.generateTransactionStatusReport(
      tenantId,
      hotelId || null,
      startDate,
      endDate,
    );
  }

  @Get('export/csv')
  @ApiOperation({ summary: 'Export payment data to CSV' })
  @ApiResponse({ status: 200, description: 'CSV data' })
  @ApiQuery({ name: 'tenantId', required: true })
  @ApiQuery({ name: 'hotelId', required: false })
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  async exportPaymentsToCSV(
    @Query('tenantId') tenantId: string,
    @Query('hotelId') hotelId: string,
    @Query('startDate') startDateStr: string,
    @Query('endDate') endDateStr: string,
    @Res() res: Response,
  ) {
    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);
    
    this.logger.log(`Exporting payments to CSV for tenant ${tenantId} from ${startDate} to ${endDate}`);
    
    const csvData = await this.reportingService.exportPaymentsToCSV(
      tenantId,
      hotelId || null,
      startDate,
      endDate,
    );
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=payments_${tenantId}_${startDateStr}_${endDateStr}.csv`);
    return res.send(csvData);
  }
}
