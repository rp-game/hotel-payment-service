import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment } from '../../modules/payments/entities/payment.entity';

@Injectable()
export class PaymentRepository {
  constructor(
    @InjectRepository(Payment)
    private repository: Repository<Payment>,
  ) {}

  async findAll(): Promise<Payment[]> {
    return this.repository.find();
  }

  async findById(id: string): Promise<Payment | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByTransactionId(transactionId: string): Promise<Payment | null> {
    return this.repository.findOne({ where: { transactionId } as any });
  }

  async create(payment: Partial<Payment>): Promise<Payment> {
    const newPayment = this.repository.create(payment);
    return this.repository.save(newPayment);
  }

  async update(id: string, payment: Partial<Payment>): Promise<Payment | null> {
    await this.repository.update(id, payment);
    return this.findById(id);
  }

  async remove(id: string): Promise<void> {
    await this.repository.delete(id);
  }
}
