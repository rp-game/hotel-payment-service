import { Controller, Get, Post, Body, Param, Put, Query, Delete, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AccountingService } from './accounting.service';
import { AccountingEntry, AccountingEntryStatus, AccountingSystem } from './entities/accounting-entry.entity';
import { AccountingConfig } from './entities/accounting-config.entity';

@ApiTags('accounting')
@Controller('accounting')
export class AccountingController {
  private readonly logger = new Logger(AccountingController.name);

  constructor(private readonly accountingService: AccountingService) {}

  // Accounting Entries Endpoints

  @Post('entries')
  @ApiOperation({ summary: 'Create a new accounting entry' })
  @ApiResponse({ status: 201, description: 'Accounting entry created' })
  async createEntry(@Body() createEntryDto: Partial<AccountingEntry>) {
    this.logger.log(`Creating accounting entry for ${createEntryDto.type}`);
    return this.accountingService.createEntry(createEntryDto);
  }

  @Get('entries')
  @ApiOperation({ summary: 'Find all accounting entries with optional filtering' })
  @ApiResponse({ status: 200, description: 'List of accounting entries' })
  async findAllEntries(
    @Query('tenantId') tenantId?: string,
    @Query('paymentId') paymentId?: string,
    @Query('transactionId') transactionId?: string,
    @Query('refundId') refundId?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('accountingSystem') accountingSystem?: string,
  ) {
    const filters: Partial<AccountingEntry> = {};
    
    if (tenantId) filters.tenantId = tenantId;
    if (paymentId) filters.paymentId = paymentId;
    if (transactionId) filters.transactionId = transactionId;
    if (refundId) filters.refundId = refundId;
    if (status) filters.status = status as AccountingEntryStatus;
    if (type) filters.type = type as any;
    if (accountingSystem) filters.accountingSystem = accountingSystem as AccountingSystem;
    
    return this.accountingService.findAllEntries(filters);
  }

  @Get('entries/:id')
  @ApiOperation({ summary: 'Find accounting entry by ID' })
  @ApiResponse({ status: 200, description: 'Accounting entry details' })
  @ApiResponse({ status: 404, description: 'Accounting entry not found' })
  async findEntryById(@Param('id') id: string) {
    return this.accountingService.findEntryById(id);
  }

  @Put('entries/:id')
  @ApiOperation({ summary: 'Update an accounting entry' })
  @ApiResponse({ status: 200, description: 'Accounting entry updated' })
  @ApiResponse({ status: 404, description: 'Accounting entry not found' })
  async updateEntry(
    @Param('id') id: string,
    @Body() updateEntryDto: Partial<AccountingEntry>,
  ) {
    this.logger.log(`Updating accounting entry ${id}`);
    return this.accountingService.updateEntry(id, updateEntryDto);
  }

  @Post('entries/:id/review')
  @ApiOperation({ summary: 'Mark an accounting entry as reviewed' })
  @ApiResponse({ status: 200, description: 'Accounting entry marked as reviewed' })
  @ApiResponse({ status: 404, description: 'Accounting entry not found' })
  async markAsReviewed(
    @Param('id') id: string,
    @Body() reviewDto: { reviewedBy: string },
  ) {
    this.logger.log(`Marking accounting entry ${id} as reviewed by ${reviewDto.reviewedBy}`);
    // This method would need to be implemented in the service
    // return this.accountingService.markAsReviewed(id, reviewDto.reviewedBy);
    return { message: 'This endpoint is not fully implemented yet' };
  }

  // Accounting Configurations Endpoints

  @Post('configs')
  @ApiOperation({ summary: 'Create a new accounting configuration' })
  @ApiResponse({ status: 201, description: 'Accounting configuration created' })
  async createConfig(@Body() createConfigDto: Partial<AccountingConfig>) {
    this.logger.log(`Creating accounting config for tenant ${createConfigDto.tenantId}`);
    return this.accountingService.createConfig(createConfigDto);
  }

  @Get('configs')
  @ApiOperation({ summary: 'Find all accounting configurations with optional filtering' })
  @ApiResponse({ status: 200, description: 'List of accounting configurations' })
  async findAllConfigs(
    @Query('tenantId') tenantId?: string,
    @Query('hotelId') hotelId?: string,
    @Query('system') system?: string,
    @Query('isActive') isActive?: boolean,
  ) {
    const filters: Partial<AccountingConfig> = {};
    
    if (tenantId) filters.tenantId = tenantId;
    if (hotelId) filters.hotelId = hotelId;
    if (system) filters.system = system as AccountingSystem;
    if (isActive !== undefined) filters.isActive = isActive;
    
    return this.accountingService.findAllConfigs(filters);
  }

  @Get('configs/:id')
  @ApiOperation({ summary: 'Find accounting configuration by ID' })
  @ApiResponse({ status: 200, description: 'Accounting configuration details' })
  @ApiResponse({ status: 404, description: 'Accounting configuration not found' })
  async findConfigById(@Param('id') id: string) {
    return this.accountingService.findConfigById(id);
  }

  @Put('configs/:id')
  @ApiOperation({ summary: 'Update an accounting configuration' })
  @ApiResponse({ status: 200, description: 'Accounting configuration updated' })
  @ApiResponse({ status: 404, description: 'Accounting configuration not found' })
  async updateConfig(
    @Param('id') id: string,
    @Body() updateConfigDto: Partial<AccountingConfig>,
  ) {
    this.logger.log(`Updating accounting config ${id}`);
    // This method would need to be implemented in the service
    // return this.accountingService.updateConfig(id, updateConfigDto);
    return { message: 'This endpoint is not fully implemented yet' };
  }

  @Delete('configs/:id')
  @ApiOperation({ summary: 'Delete an accounting configuration' })
  @ApiResponse({ status: 200, description: 'Accounting configuration deleted' })
  @ApiResponse({ status: 404, description: 'Accounting configuration not found' })
  async deleteConfig(@Param('id') id: string) {
    this.logger.log(`Deleting accounting config ${id}`);
    // This method would need to be implemented in the service
    // await this.accountingService.deleteConfig(id);
    return { message: 'This endpoint is not fully implemented yet' };
  }

  // Sync Operations

  @Post('sync')
  @ApiOperation({ summary: 'Manually trigger accounting sync' })
  @ApiResponse({ status: 200, description: 'Sync triggered' })
  async triggerSync(
    @Body() syncDto: { tenantId: string; hotelId?: string; system?: AccountingSystem },
  ) {
    this.logger.log(`Manually triggering accounting sync for tenant ${syncDto.tenantId}`);
    // This method would need to be implemented in the service
    // return this.accountingService.syncWithAccountingSystem(syncDto.tenantId, syncDto.hotelId, syncDto.system);
    return { message: 'This endpoint is not fully implemented yet' };
  }

  @Post('create-entries-for-payments')
  @ApiOperation({ summary: 'Create accounting entries for completed payments' })
  @ApiResponse({ status: 200, description: 'Entries created' })
  async createEntriesForCompletedPayments(
    @Body() createDto: { tenantId: string; hotelId?: string; startDate?: string; endDate?: string },
  ) {
    this.logger.log(`Creating accounting entries for completed payments in tenant ${createDto.tenantId}`);
    // This method would need to be implemented in the service
    // return this.accountingService.createEntriesForCompletedPayments(
    //   createDto.tenantId,
    //   createDto.hotelId,
    //   createDto.startDate ? new Date(createDto.startDate) : undefined,
    //   createDto.endDate ? new Date(createDto.endDate) : undefined,
    // );
    return { message: 'This endpoint is not fully implemented yet' };
  }
}
