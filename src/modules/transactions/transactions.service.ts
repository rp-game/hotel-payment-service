import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(PaymentTransaction)
    private readonly transactionRepository: Repository<PaymentTransaction>,
  ) {}

  async create(createTransactionDto: CreateTransactionDto): Promise<PaymentTransaction> {
    const transaction = this.transactionRepository.create({
      ...createTransactionDto,
      status: PaymentStatus.PENDING,
    });
    return this.transactionRepository.save(transaction);
  }

  async findAll(tenantId: string, hotelId?: string): Promise<PaymentTransaction[]> {
    const queryBuilder = this.transactionRepository.createQueryBuilder('transaction')
      .where('transaction.tenantId = :tenantId', { tenantId });
    
    if (hotelId) {
      queryBuilder.andWhere('transaction.hotelId = :hotelId', { hotelId });
    }
    
    return queryBuilder.getMany();
  }

  async findOne(id: string, tenantId: string): Promise<PaymentTransaction> {
    const transaction = await this.transactionRepository.findOne({
      where: { id, tenantId },
    });
    
    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }
    
    return transaction;
  }

  async findByPaymentId(paymentId: string, tenantId: string): Promise<PaymentTransaction[]> {
    return this.transactionRepository.find({
      where: { paymentId, tenantId },
    });
  }

  /**
   * Update the status of a transaction and add additional metadata
   * @param id Transaction ID
   * @param status New payment status
   * @param metadata Additional metadata to store with the transaction
   * @returns Updated transaction
   */
  async updateStatus(
    id: string,
    status: PaymentStatus,
    metadata?: Record<string, any>
  ): Promise<PaymentTransaction> {
    const transaction = await this.transactionRepository.findOne({
      where: { id },
    });
    
    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }
    
    // Update the transaction status
    transaction.status = status;
    
    // If metadata is provided, merge it with existing metadata
    if (metadata) {
      transaction.metadata = {
        ...transaction.metadata,
        ...metadata,
      };
    }
    
    // Update the transaction
    return this.transactionRepository.save(transaction);
  }

  async findByInvoiceId(invoiceId: string, tenantId: string): Promise<PaymentTransaction[]> {
    return this.transactionRepository.find({
      where: { invoiceId, tenantId },
    });
  }

  async update(id: string, updateTransactionDto: UpdateTransactionDto, tenantId: string): Promise<PaymentTransaction> {
    const transaction = await this.findOne(id, tenantId);
    
    // Update transaction properties
    Object.assign(transaction, updateTransactionDto);
    
    return this.transactionRepository.save(transaction);
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const transaction = await this.findOne(id, tenantId);
    await this.transactionRepository.remove(transaction);
  }

  async updateTransactionStatus(id: string, status: PaymentStatus, gatewayResponse?: Record<string, any>, tenantId?: string): Promise<PaymentTransaction> {
    // If tenantId is not provided, find by ID only
    let transaction: PaymentTransaction;
    
    if (tenantId) {
      transaction = await this.findOne(id, tenantId);
    } else {
      transaction = await this.transactionRepository.findOne({ where: { id } }) as PaymentTransaction;
      if (!transaction) {
        throw new NotFoundException(`Transaction with ID ${id} not found`);
      }
    }
    
    transaction.status = status;
    if (gatewayResponse) {
      transaction.gatewayResponse = gatewayResponse;
    }
    
    return this.transactionRepository.save(transaction);
  }

  /**
   * Find transactions by date range and optional gateway
   * @param startDate Start date for the range
   * @param endDate End date for the range
   * @param gateway Optional payment gateway to filter by
   * @returns List of transactions within the date range
   */
  async findByDateRange(
    startDate: Date,
    endDate: Date,
    gateway?: string
  ): Promise<PaymentTransaction[]> {
    const queryBuilder = this.transactionRepository.createQueryBuilder('transaction')
      .where('transaction.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      });
    
    if (gateway) {
      queryBuilder.andWhere('transaction.gateway = :gateway', { gateway });
    }
    
    return queryBuilder.getMany();
  }
}
