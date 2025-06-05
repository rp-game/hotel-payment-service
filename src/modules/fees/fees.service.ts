import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, LessThanOrEqual, MoreThanOrEqual, IsNull } from 'typeorm';
import { Fee, FeeType, FeeCategory } from './entities/fee.entity';
import { Tax, TaxType } from './entities/tax.entity';

@Injectable()
export class FeesService {
  private readonly logger = new Logger(FeesService.name);

  constructor(
    @InjectRepository(Fee)
    private readonly feeRepository: Repository<Fee>,
    @InjectRepository(Tax)
    private readonly taxRepository: Repository<Tax>,
  ) {}

  /**
   * Create a new fee
   * @param createFeeDto Fee data
   * @returns Created fee
   */
  async createFee(createFeeDto: Partial<Fee>): Promise<Fee> {
    this.logger.log(`Creating new fee: ${createFeeDto.name}`);
    const fee = this.feeRepository.create(createFeeDto);
    return this.feeRepository.save(fee);
  }

  /**
   * Find all fees with optional filtering
   * @param filters Optional filters
   * @returns List of fees
   */
  async findAllFees(filters: Partial<Fee> = {}): Promise<Fee[]> {
    return this.feeRepository.find({
      where: filters as FindOptionsWhere<Fee>,
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Find fee by ID
   * @param id Fee ID
   * @returns Fee or null if not found
   */
  async findFeeById(id: string): Promise<Fee> {
    const fee = await this.feeRepository.findOne({ where: { id } });
    
    if (!fee) {
      throw new NotFoundException(`Fee ${id} not found`);
    }
    
    return fee;
  }

  /**
   * Update a fee
   * @param id Fee ID
   * @param updateFeeDto Updated fee data
   * @returns Updated fee
   */
  async updateFee(id: string, updateFeeDto: Partial<Fee>): Promise<Fee> {
    await this.findFeeById(id);
    await this.feeRepository.update(id, updateFeeDto);
    return this.findFeeById(id);
  }

  /**
   * Delete a fee
   * @param id Fee ID
   */
  async deleteFee(id: string): Promise<void> {
    const fee = await this.findFeeById(id);
    await this.feeRepository.remove(fee);
  }

  /**
   * Create a new tax
   * @param createTaxDto Tax data
   * @returns Created tax
   */
  async createTax(createTaxDto: Partial<Tax>): Promise<Tax> {
    this.logger.log(`Creating new tax: ${createTaxDto.name}`);
    const tax = this.taxRepository.create(createTaxDto);
    return this.taxRepository.save(tax);
  }

  /**
   * Find all taxes with optional filtering
   * @param filters Optional filters
   * @returns List of taxes
   */
  async findAllTaxes(filters: Partial<Tax> = {}): Promise<Tax[]> {
    return this.taxRepository.find({
      where: filters as FindOptionsWhere<Tax>,
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Find tax by ID
   * @param id Tax ID
   * @returns Tax or null if not found
   */
  async findTaxById(id: string): Promise<Tax> {
    const tax = await this.taxRepository.findOne({ where: { id } });
    
    if (!tax) {
      throw new NotFoundException(`Tax ${id} not found`);
    }
    
    return tax;
  }

  /**
   * Update a tax
   * @param id Tax ID
   * @param updateTaxDto Updated tax data
   * @returns Updated tax
   */
  async updateTax(id: string, updateTaxDto: Partial<Tax>): Promise<Tax> {
    await this.findTaxById(id);
    await this.taxRepository.update(id, updateTaxDto);
    return this.findTaxById(id);
  }

  /**
   * Delete a tax
   * @param id Tax ID
   */
  async deleteTax(id: string): Promise<void> {
    const tax = await this.findTaxById(id);
    await this.taxRepository.remove(tax);
  }

  /**
   * Calculate fees for a payment
   * @param amount Payment amount
   * @param currency Currency code
   * @param tenantId Tenant ID
   * @param hotelId Hotel ID
   * @returns Calculated fees
   */
  async calculateFees(
    amount: number,
    currency: string,
    tenantId: string,
    hotelId?: string,
  ): Promise<any> {
    this.logger.log(`Calculating fees for amount ${amount} ${currency} in hotel ${hotelId || 'global'}`);
    
    const now = new Date();
    
    // Find applicable fees
    const fees = await this.feeRepository.find({
      where: [
        // Hotel-specific fees
        {
          tenantId,
          hotelId,
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
        // Global fees (no hotel ID)
        {
          tenantId,
          hotelId: IsNull(),
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
      ],
    });
    
    // Calculate fee amounts
    const calculatedFees = fees.map(fee => {
      let feeAmount = 0;
      
      // Skip fees that don't apply to this transaction amount
      if (fee.minTransactionAmount && amount < fee.minTransactionAmount) {
        return null;
      }
      
      if (fee.maxTransactionAmount && amount > fee.maxTransactionAmount) {
        return null;
      }
      
      // Calculate fee amount based on type
      if (fee.type === FeeType.PERCENTAGE) {
        feeAmount = (amount * fee.amount) / 100;
      } else {
        // For fixed fees, ensure currency matches
        if (fee.currency === currency) {
          feeAmount = Number(fee.amount);
        } else {
          // Skip fees in different currencies
          return null;
        }
      }
      
      return {
        feeId: fee.id,
        name: fee.name,
        category: fee.category,
        type: fee.type,
        amount: feeAmount,
        currency,
      };
    }).filter(Boolean);
    
    // Calculate total fees
    const totalFeeAmount = calculatedFees.reduce((sum, fee) => sum + (fee?.amount || 0), 0);
    
    return {
      fees: calculatedFees,
      totalFeeAmount,
      currency,
    };
  }

  /**
   * Calculate taxes for a payment
   * @param amount Payment amount
   * @param currency Currency code
   * @param countryCode Country code
   * @param regionCode Region code (optional)
   * @param cityCode City code (optional)
   * @param tenantId Tenant ID
   * @param hotelId Hotel ID (optional)
   * @returns Calculated taxes
   */
  async calculateTaxes(
    amount: number,
    currency: string,
    countryCode: string,
    regionCode: string | null,
    cityCode: string | null,
    tenantId: string,
    hotelId?: string,
  ): Promise<any> {
    this.logger.log(`Calculating taxes for amount ${amount} ${currency} in ${countryCode}`);
    
    const now = new Date();
    
    // Find applicable taxes
    const taxes = await this.taxRepository.find({
      where: [
        // Hotel-specific taxes with exact region and city match
        {
          tenantId,
          hotelId,
          countryCode,
          ...(regionCode ? { regionCode } : { regionCode: IsNull() }),
          ...(cityCode ? { cityCode } : { cityCode: IsNull() }),
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
        // Hotel-specific taxes with region match but no city specified
        {
          tenantId,
          hotelId,
          countryCode,
          ...(regionCode ? { regionCode } : { regionCode: IsNull() }),
          cityCode: IsNull(),
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
        // Hotel-specific taxes with country match but no region or city specified
        {
          tenantId,
          hotelId,
          countryCode,
          regionCode: IsNull(),
          cityCode: IsNull(),
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
        // Global taxes with exact region and city match
        {
          tenantId,
          hotelId: IsNull(),
          countryCode,
          ...(regionCode ? { regionCode } : { regionCode: IsNull() }),
          ...(cityCode ? { cityCode } : { cityCode: IsNull() }),
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
        // Global taxes with region match but no city specified
        {
          tenantId,
          hotelId: IsNull(),
          countryCode,
          ...(regionCode ? { regionCode } : { regionCode: IsNull() }),
          cityCode: IsNull(),
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
        // Global taxes with country match but no region or city specified
        {
          tenantId,
          hotelId: IsNull(),
          countryCode,
          regionCode: IsNull(),
          cityCode: IsNull(),
          isActive: true,
          startDate: LessThanOrEqual(now),
          endDate: MoreThanOrEqual(now),
        },
      ],
    });
    
    // Calculate tax amounts
    const calculatedTaxes = taxes.map(tax => {
      const taxAmount = (amount * tax.rate) / 100;
      
      return {
        taxId: tax.id,
        name: tax.name,
        type: tax.type,
        rate: tax.rate,
        amount: taxAmount,
        currency,
        isIncludedInPrice: tax.isIncludedInPrice,
        registrationNumber: tax.registrationNumber,
      };
    });
    
    // Calculate total taxes
    const includedTaxAmount = calculatedTaxes
      .filter(tax => tax.isIncludedInPrice)
      .reduce((sum, tax) => sum + tax.amount, 0);
    
    const additionalTaxAmount = calculatedTaxes
      .filter(tax => !tax.isIncludedInPrice)
      .reduce((sum, tax) => sum + tax.amount, 0);
    
    const totalTaxAmount = includedTaxAmount + additionalTaxAmount;
    
    return {
      taxes: calculatedTaxes,
      includedTaxAmount,
      additionalTaxAmount,
      totalTaxAmount,
      currency,
    };
  }

  /**
   * Calculate breakdown of a payment amount including fees and taxes
   * @param amount Payment amount
   * @param currency Currency code
   * @param countryCode Country code
   * @param regionCode Region code (optional)
   * @param cityCode City code (optional)
   * @param tenantId Tenant ID
   * @param hotelId Hotel ID (optional)
   * @returns Payment breakdown
   */
  async calculatePaymentBreakdown(
    amount: number,
    currency: string,
    countryCode: string,
    regionCode: string | null,
    cityCode: string | null,
    tenantId: string,
    hotelId?: string,
  ): Promise<any> {
    // Calculate fees
    const feesResult = await this.calculateFees(amount, currency, tenantId, hotelId);
    
    // Calculate taxes
    const taxesResult = await this.calculateTaxes(
      amount,
      currency,
      countryCode,
      regionCode,
      cityCode,
      tenantId,
      hotelId,
    );
    
    // Calculate totals
    const subtotal = amount - taxesResult.includedTaxAmount;
    const totalWithFees = amount + feesResult.totalFeeAmount;
    const grandTotal = totalWithFees + taxesResult.additionalTaxAmount;
    
    return {
      subtotal,
      amount,
      fees: feesResult.fees,
      totalFeeAmount: feesResult.totalFeeAmount,
      taxes: taxesResult.taxes,
      includedTaxAmount: taxesResult.includedTaxAmount,
      additionalTaxAmount: taxesResult.additionalTaxAmount,
      totalTaxAmount: taxesResult.totalTaxAmount,
      totalWithFees,
      grandTotal,
      currency,
    };
  }
}
