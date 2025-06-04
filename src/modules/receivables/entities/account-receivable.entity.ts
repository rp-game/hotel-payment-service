import { Entity, Column } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { BaseEntity } from '../../../common/entities/base.entity';
import { ReceivableStatus } from '../../../common/enums/receivable-status.enum';

@Entity('account_receivables')
export class AccountReceivable extends BaseEntity {
  @ApiProperty({ description: 'Customer ID associated with this receivable' })
  @Column()
  customerId: string;

  @ApiProperty({ description: 'Customer name' })
  @Column()
  customerName: string;

  @ApiProperty({ description: 'Invoice ID associated with this receivable' })
  @Column({ nullable: true })
  invoiceId: string;

  @ApiProperty({ description: 'Booking ID associated with this receivable' })
  @Column({ nullable: true })
  bookingId: string;

  @ApiProperty({ description: 'Total amount of the receivable' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @ApiProperty({ description: 'Amount already paid' })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  paidAmount: number;

  @ApiProperty({ description: 'Remaining amount to be paid' })
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  remainingAmount: number;

  @ApiProperty({ description: 'Currency of the receivable' })
  @Column({ default: 'VND' })
  currency: string;

  @ApiProperty({ description: 'Due date for payment' })
  @Column({ type: 'timestamptz' })
  dueDate: Date;

  @ApiProperty({ description: 'Status of the receivable', enum: ReceivableStatus })
  @Column({ type: 'enum', enum: ReceivableStatus, default: ReceivableStatus.PENDING })
  status: ReceivableStatus;

  @ApiProperty({ description: 'Notes about the receivable' })
  @Column({ type: 'text', nullable: true })
  notes: string;

  @ApiProperty({ description: 'Contact person for corporate customers' })
  @Column({ nullable: true })
  contactPerson: string;

  @ApiProperty({ description: 'Contact email' })
  @Column({ nullable: true })
  contactEmail: string;

  @ApiProperty({ description: 'Contact phone number' })
  @Column({ nullable: true })
  contactPhone: string;
}
