import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { InvoiceItemType } from '../../../common/enums/invoice-item-type.enum';
import { Invoice } from './invoice.entity';
import { Type } from 'class-transformer';

@Entity('invoice_items')
export class InvoiceItem extends BaseEntity {
  @ApiProperty({ description: 'Invoice this item belongs to', type: () => Invoice })
  @Type(() => Invoice)
  @ManyToOne(() => Invoice, invoice => invoice.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invoiceId' })
  invoice: Invoice;

  @ApiProperty({ description: 'Invoice ID' })
  @Column()
  invoiceId: string;

  @ApiProperty({ description: 'Description of the item' })
  @Column()
  description: string;

  @ApiProperty({ description: 'Quantity of the item' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 1 })
  quantity: number;

  @ApiProperty({ description: 'Unit price of the item' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  unitPrice: number;

  @ApiProperty({ description: 'Discount amount for this item' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  discount: number;

  @ApiProperty({ description: 'Tax rate percentage for this item' })
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  taxRate: number;

  @ApiProperty({ description: 'Tax amount for this item' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  taxAmount: number;

  @ApiProperty({ description: 'Subtotal amount before tax' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  subtotal: number;

  @ApiProperty({ description: 'Total amount after tax and discount' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  total: number;

  @ApiProperty({ description: 'Type of the item', enum: InvoiceItemType })
  @Column({ type: 'enum', enum: InvoiceItemType, default: InvoiceItemType.OTHER })
  type: InvoiceItemType;

  @ApiProperty({ description: 'Reference ID (e.g., room ID, service ID)' })
  @Column({ nullable: true })
  referenceId: string;
}
