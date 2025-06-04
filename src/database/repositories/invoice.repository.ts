import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Invoice } from '../../modules/invoices/entities/invoice.entity';

@Injectable()
export class InvoiceRepository {
  constructor(
    @InjectRepository(Invoice)
    private repository: Repository<Invoice>,
  ) {}

  async findAll(): Promise<Invoice[]> {
    return this.repository.find();
  }

  async findById(id: string): Promise<Invoice | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByPaymentId(paymentId: string): Promise<Invoice[]> {
    return this.repository.find({ where: { paymentId } as any });
  }

  async create(invoice: Partial<Invoice>): Promise<Invoice> {
    const newInvoice = this.repository.create(invoice);
    return this.repository.save(newInvoice);
  }

  async update(id: string, invoice: Partial<Invoice>): Promise<Invoice | null> {
    await this.repository.update(id, invoice);
    return this.findById(id);
  }

  async remove(id: string): Promise<void> {
    await this.repository.delete(id);
  }
}
