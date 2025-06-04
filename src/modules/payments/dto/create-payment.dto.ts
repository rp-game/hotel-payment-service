import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { PaymentMethod } from '../../../common/enums/payment-method.enum';
import { PaymentGateway } from '../../../common/enums/payment-gateway.enum';

export class CreatePaymentDto {
  @ApiProperty({ description: 'Tenant ID for multi-tenancy support' })
  @IsString()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ description: 'Hotel ID for multi-hotel support' })
  @IsString()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ description: 'Booking ID associated with this payment', required: false })
  @IsOptional()
  @IsString()
  bookingId?: string;

  @ApiProperty({ description: 'Invoice ID associated with this payment', required: false })
  @IsOptional()
  @IsString()
  invoiceId?: string;

  @ApiProperty({ description: 'Amount of the payment', minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount: number;

  @ApiProperty({ description: 'Currency of the payment', default: 'VND' })
  @IsString()
  @IsOptional()
  currency?: string = 'VND';

  @ApiProperty({ description: 'Payment method used', enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiProperty({ description: 'Payment gateway used', enum: PaymentGateway })
  @IsEnum(PaymentGateway)
  paymentGateway: PaymentGateway;

  @ApiProperty({ description: 'Notes about the payment', required: false })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ description: 'User ID who processed the payment', required: false })
  @IsOptional()
  @IsString()
  processedBy?: string;
}
