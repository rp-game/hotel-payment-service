import { Controller, Get, Post, Body, Param, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { ReconciliationService } from './reconciliation.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';

@ApiTags('reconciliation')
@Controller('reconciliation')
export class ReconciliationController {
  private readonly logger = new Logger(ReconciliationController.name);

  constructor(private readonly reconciliationService: ReconciliationService) {}

  @Post('reports')
  @ApiOperation({ summary: 'Create a new reconciliation report' })
  @ApiResponse({ status: 201, description: 'Reconciliation report created' })
  async createReconciliationReport(
    @Body() createReportDto: {
      gateway: PaymentGateway;
      startDate: string;
      endDate: string;
    },
  ) {
    const startDate = new Date(createReportDto.startDate);
    const endDate = new Date(createReportDto.endDate);
    
    this.logger.log(`Creating reconciliation report for ${createReportDto.gateway} from ${startDate} to ${endDate}`);
    
    return this.reconciliationService.createReconciliationReport(
      createReportDto.gateway,
      startDate,
      endDate,
    );
  }

  @Get('reports')
  @ApiOperation({ summary: 'Get reconciliation reports by date range' })
  @ApiResponse({ status: 200, description: 'List of reconciliation reports' })
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  @ApiQuery({ name: 'gateway', required: false, enum: PaymentGateway })
  async getReconciliationReports(
    @Query('startDate') startDateStr: string,
    @Query('endDate') endDateStr: string,
    @Query('gateway') gateway?: PaymentGateway,
  ) {
    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);
    
    this.logger.log(`Getting reconciliation reports from ${startDate} to ${endDate}`);
    
    return this.reconciliationService.getReconciliationReports(
      startDate,
      endDate,
      gateway,
    );
  }

  @Get('reports/:reportId')
  @ApiOperation({ summary: 'Get reconciliation report by ID' })
  @ApiResponse({ status: 200, description: 'Reconciliation report with items' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  async getReconciliationReport(
    @Param('reportId') reportId: string,
  ) {
    return this.reconciliationService.getReconciliationReport(reportId);
  }

  @Post('items/:itemId/resolve')
  @ApiOperation({ summary: 'Mark a reconciliation item as resolved' })
  @ApiResponse({ status: 200, description: 'Item marked as resolved' })
  @ApiResponse({ status: 404, description: 'Item not found' })
  async resolveReconciliationItem(
    @Param('itemId') itemId: string,
    @Body() resolveDto: {
      resolutionNotes: string;
      resolvedBy: string;
    },
  ) {
    return this.reconciliationService.resolveReconciliationItem(
      itemId,
      resolveDto.resolutionNotes,
      resolveDto.resolvedBy,
    );
  }
}
