import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { AccountingEntry, AccountingEntryStatus } from './entities/accounting-entry.entity';
import { AccountingConfig } from './entities/accounting-config.entity';
import { PaymentsService } from '../payments/payments.service';
import { TransactionsService } from '../transactions/transactions.service';
import { RefundsService } from '../refunds/refunds.service';

@Injectable()
export class AccountingService {
  private readonly logger = new Logger(AccountingService.name);

  constructor(
    @InjectRepository(AccountingEntry)
    private readonly accountingEntryRepository: Repository<AccountingEntry>,
    @InjectRepository(AccountingConfig)
    private readonly accountingConfigRepository: Repository<AccountingConfig>,
    private readonly paymentsService: PaymentsService,
    private readonly transactionsService: TransactionsService,
    private readonly refundsService: RefundsService,
  ) {}

  /**
   * Create a new accounting entry
   * @param createAccountingEntryDto Accounting entry data
   * @returns Created accounting entry
   */
  async createEntry(createAccountingEntryDto: Partial<AccountingEntry>): Promise<AccountingEntry> {
    this.logger.log(`Creating accounting entry for ${createAccountingEntryDto.type}`);
    
    const entry = this.accountingEntryRepository.create({
      ...createAccountingEntryDto,
      status: AccountingEntryStatus.PENDING,
    });
    
    return this.accountingEntryRepository.save(entry);
  }

  /**
   * Find all accounting entries with optional filtering
   * @param filters Optional filters
   * @returns List of accounting entries
   */
  async findAllEntries(filters: Partial<AccountingEntry> = {}): Promise<AccountingEntry[]> {
    return this.accountingEntryRepository.find({
      where: filters as FindOptionsWhere<AccountingEntry>,
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Find accounting entry by ID
   * @param id Accounting entry ID
   * @returns Accounting entry or null if not found
   */
  async findEntryById(id: string): Promise<AccountingEntry> {
    const entry = await this.accountingEntryRepository.findOne({ where: { id } });
    
    if (!entry) {
      throw new NotFoundException(`Accounting entry ${id} not found`);
    }
    
    return entry;
  }

  /**
   * Update an accounting entry
   * @param id Accounting entry ID
   * @param updateAccountingEntryDto Updated accounting entry data
   * @returns Updated accounting entry
   */
  async updateEntry(id: string, updateAccountingEntryDto: Partial<AccountingEntry>): Promise<AccountingEntry> {
    await this.findEntryById(id);
    await this.accountingEntryRepository.update(id, updateAccountingEntryDto);
    return this.findEntryById(id);
  }

  /**
   * Create a new accounting configuration
   * @param createAccountingConfigDto Accounting configuration data
   * @returns Created accounting configuration
   */
  async createConfig(createAccountingConfigDto: Partial<AccountingConfig>): Promise<AccountingConfig> {
    this.logger.log(`Creating accounting config for tenant ${createAccountingConfigDto.tenantId}`);
    
    // Check if a config already exists for this tenant/hotel
    const existingConfig = await this.accountingConfigRepository.findOne({
      where: {
        tenantId: createAccountingConfigDto.tenantId,
        hotelId: createAccountingConfigDto.hotelId,
        system: createAccountingConfigDto.system,
      } as FindOptionsWhere<AccountingConfig>,
    });
    
    if (existingConfig) {
      throw new BadRequestException(`Accounting configuration already exists for this tenant/hotel`);
    }
    
    const config = this.accountingConfigRepository.create(createAccountingConfigDto);
    return this.accountingConfigRepository.save(config);
  }

  /**
   * Find all accounting configurations with optional filtering
   * @param filters Optional filters
   * @returns List of accounting configurations
   */
  async findAllConfigs(filters: Partial<AccountingConfig> = {}): Promise<AccountingConfig[]> {
    return this.accountingConfigRepository.find({
      where: filters as FindOptionsWhere<AccountingConfig>,
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Find accounting configuration by ID
   * @param id Accounting configuration ID
   * @returns Accounting configuration or null if not found
   */
  async findConfigById(id: string): Promise<AccountingConfig> {
    const config = await this.accountingConfigRepository.findOne({ where: { id } });
    
    if (!config) {
      throw new NotFoundException(`Accounting configuration ${id} not found`);
    }
    
    return config;
  }
}