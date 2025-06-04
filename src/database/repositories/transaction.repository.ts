import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentTransaction } from '../../modules/transactions/entities/payment-transaction.entity';

@Injectable()
export class TransactionRepository {
  constructor(
    @InjectRepository(PaymentTransaction)
    private repository: Repository<PaymentTransaction>,
  ) {}

  async findAll(): Promise<PaymentTransaction[]> {
    return this.repository.find();
  }

  async findById(id: string): Promise<PaymentTransaction | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByPaymentId(paymentId: string): Promise<PaymentTransaction[]> {
    return this.repository.find({ where: { paymentId } as any });
  }

  async create(transaction: Partial<PaymentTransaction>): Promise<PaymentTransaction> {
    const newTransaction = this.repository.create(transaction);
    return this.repository.save(newTransaction);
  }

  async update(id: string, transaction: Partial<PaymentTransaction>): Promise<PaymentTransaction | null> {
    await this.repository.update(id, transaction);
    return this.findById(id);
  }

  async remove(id: string): Promise<void> {
    await this.repository.delete(id);
  }
}
