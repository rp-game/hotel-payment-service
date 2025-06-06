import { Entity, Column, OneToMany, JoinColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { InvoiceStatus } from '../../../common/enums/invoice-status.enum';
import { InvoiceItem } from './invoice-item.entity';
import { Type } from 'class-transformer';

@Entity('invoices')
export class Invoice extends BaseEntity {
  @ApiProperty({ description: 'Invoice number' })
  @Column({ unique: true })
  invoiceNumber: string;

  @ApiProperty({ description: 'Booking ID associated with this invoice' })
  @Column({ nullable: true })
  bookingId: string;

  @ApiProperty({ description: 'Customer ID associated with this invoice' })
  @Column({ nullable: true })
  customerId: string;

  @ApiProperty({ description: 'Customer name' })
  @Column()
  customerName: string;

  @ApiProperty({ description: 'Customer address' })
  @Column({ nullable: true, type: 'text' })
  customerAddress: string;

  @ApiProperty({ description: 'Customer tax code for VAT invoice' })
  @Column({ nullable: true })
  customerTaxCode: string;

  @ApiProperty({ description: 'Subtotal amount before tax' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  subtotal: number;

  @ApiProperty({ description: 'Tax amount' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  taxAmount: number;

  @ApiProperty({ description: 'Tax rate percentage' })
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  taxRate: number;

  @ApiProperty({ description: 'Discount amount' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  discount: number;

  @ApiProperty({ description: 'Total amount after tax and discount' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  total: number;

  @ApiProperty({ description: 'Currency of the invoice' })
  @Column({ default: 'VND' })
  currency: string;

  @ApiProperty({ description: 'Status of the invoice', enum: InvoiceStatus })
  @Column({ type: 'enum', enum: InvoiceStatus, default: InvoiceStatus.DRAFT })
  status: InvoiceStatus;

  @ApiProperty({ description: 'Payment status of the invoice', enum: InvoiceStatus })
  @Column({ type: 'enum', enum: InvoiceStatus, default: InvoiceStatus.DRAFT })
  paymentStatus: InvoiceStatus;

  @ApiProperty({ description: 'Due date for payment' })
  @Column({ type: 'timestamptz', nullable: true })
  dueDate: Date;

  @ApiProperty({ description: 'Date when invoice was issued' })
  @Column({ type: 'timestamptz', nullable: true })
  issuedAt: Date;

  @ApiProperty({ description: 'Date when invoice was paid' })
  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date;

  @ApiProperty({ description: 'VAT invoice ID if applicable' })
  @Column({ nullable: true })
  vatInvoiceId: string;

  @ApiProperty({ description: 'VAT invoice status' })
  @Column({ nullable: true })
  vatInvoiceStatus: string;

  @ApiProperty({ description: 'Notes about the invoice' })
  @Column({ type: 'text', nullable: true })
  notes: string;

  @ApiProperty({ description: 'Invoice items', type: () => [InvoiceItem] })
  @Type(() => InvoiceItem)
  @OneToMany(() => InvoiceItem, item => item.invoice, { cascade: true })
  items: InvoiceItem[];
}
