import { Test, TestingModule } from '@nestjs/testing';
import { WebhookService } from './webhook.service';
import { TransactionsService } from '../transactions/transactions.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { Logger } from '@nestjs/common';

describe('WebhookService', () => {
  let service: WebhookService;
  let transactionsService: TransactionsService;

  const mockTransactionsService = {
    updateStatus: jest.fn(),
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhookService,
        {
          provide: TransactionsService,
          useValue: mockTransactionsService,
        },
      ],
    }).compile();

    service = module.get<WebhookService>(WebhookService);
    transactionsService = module.get<TransactionsService>(TransactionsService);

    // Reset mocks before each test
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('processWebhook', () => {
    it('should call the appropriate gateway webhook processor', async () => {
      // Spy on the specific gateway processor methods
      const processStripeWebhookSpy = jest.spyOn(service as any, 'processStripeWebhook')
        .mockResolvedValue({ success: true });
      const processOnePayWebhookSpy = jest.spyOn(service as any, 'processOnePayWebhook')
        .mockResolvedValue({ success: true });
      const processVNPayWebhookSpy = jest.spyOn(service as any, 'processVNPayWebhook')
        .mockResolvedValue({ success: true });

      // Test Stripe webhook
      await service.processWebhook(PaymentGateway.STRIPE, { type: 'payment_intent.succeeded' });
      expect(processStripeWebhookSpy).toHaveBeenCalledWith({ type: 'payment_intent.succeeded' });

      // Test OnePay webhook
      await service.processWebhook(PaymentGateway.ONEPAY, { vpc_TxnResponseCode: '0' });
      expect(processOnePayWebhookSpy).toHaveBeenCalledWith({ vpc_TxnResponseCode: '0' });

      // Test VNPay webhook
      await service.processWebhook(PaymentGateway.VNPAY, { vnp_ResponseCode: '00' });
      expect(processVNPayWebhookSpy).toHaveBeenCalledWith({ vnp_ResponseCode: '00' });
    });

    it('should return error for unsupported gateway', async () => {
      const loggerSpy = jest.spyOn(Logger.prototype, 'error');
      
      // @ts-ignore - Testing with invalid gateway
      const result = await service.processWebhook('INVALID_GATEWAY', {});
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('Unsupported gateway');
      expect(loggerSpy).toHaveBeenCalled();
    });
  });

  describe('processStripeWebhook', () => {
    it('should process successful Stripe payment', async () => {
      mockTransactionsService.updateStatus.mockResolvedValue({ id: 'tx-123', status: PaymentStatus.COMPLETED });
      
      const webhookData = {
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_123456',
            metadata: {
              transactionId: 'tx-123'
            },
            amount: 1000,
            status: 'succeeded'
          }
        }
      };

      const result = await (service as any).processStripeWebhook(webhookData);
      
      expect(result.success).toBe(true);
      expect(mockTransactionsService.updateStatus).toHaveBeenCalledWith(
        'tx-123',
        PaymentStatus.COMPLETED,
        expect.objectContaining({
          stripePaymentIntentId: 'pi_123456',
          amount: 1000,
          status: 'succeeded'
        })
      );
    });

    it('should process failed Stripe payment', async () => {
      mockTransactionsService.updateStatus.mockResolvedValue({ id: 'tx-123', status: PaymentStatus.FAILED });
      
      const webhookData = {
        type: 'payment_intent.payment_failed',
        data: {
          object: {
            id: 'pi_123456',
            metadata: {
              transactionId: 'tx-123'
            },
            amount: 1000,
            status: 'failed',
            last_payment_error: {
              message: 'Card declined'
            }
          }
        }
      };

      const result = await (service as any).processStripeWebhook(webhookData);
      
      expect(result.success).toBe(true);
      expect(mockTransactionsService.updateStatus).toHaveBeenCalledWith(
        'tx-123',
        PaymentStatus.FAILED,
        expect.objectContaining({
          stripePaymentIntentId: 'pi_123456',
          amount: 1000,
          status: 'failed',
          error: 'Card declined'
        })
      );
    });
  });

  describe('processOnePayWebhook', () => {
    it('should process successful OnePay payment', async () => {
      mockTransactionsService.updateStatus.mockResolvedValue({ id: 'tx-123', status: PaymentStatus.COMPLETED });
      
      const webhookData = {
        vpc_TxnResponseCode: '0',
        vpc_TransactionNo: 'op_123456',
        vpc_OrderInfo: 'tx-123',
        vpc_Amount: '1000',
        vpc_Message: 'Approved'
      };

      const result = await (service as any).processOnePayWebhook(webhookData);
      
      expect(result.success).toBe(true);
      expect(mockTransactionsService.updateStatus).toHaveBeenCalledWith(
        'tx-123',
        PaymentStatus.COMPLETED,
        expect.objectContaining({
          onePayTransactionNo: 'op_123456',
          amount: '1000',
          message: 'Approved'
        })
      );
    });

    it('should process failed OnePay payment', async () => {
      mockTransactionsService.updateStatus.mockResolvedValue({ id: 'tx-123', status: PaymentStatus.FAILED });
      
      const webhookData = {
        vpc_TxnResponseCode: '1',
        vpc_TransactionNo: 'op_123456',
        vpc_OrderInfo: 'tx-123',
        vpc_Amount: '1000',
        vpc_Message: 'Declined'
      };

      const result = await (service as any).processOnePayWebhook(webhookData);
      
      expect(result.success).toBe(true);
      expect(mockTransactionsService.updateStatus).toHaveBeenCalledWith(
        'tx-123',
        PaymentStatus.FAILED,
        expect.objectContaining({
          onePayTransactionNo: 'op_123456',
          amount: '1000',
          message: 'Declined'
        })
      );
    });
  });

  describe('processVNPayWebhook', () => {
    it('should process successful VNPay payment', async () => {
      mockTransactionsService.updateStatus.mockResolvedValue({ id: 'tx-123', status: PaymentStatus.COMPLETED });
      
      const webhookData = {
        vnp_ResponseCode: '00',
        vnp_TransactionNo: 'vnp_123456',
        vnp_TxnRef: 'tx-123',
        vnp_Amount: '10000000',
        vnp_BankCode: 'NCB',
        vnp_OrderInfo: 'Payment for order #123'
      };

      const result = await (service as any).processVNPayWebhook(webhookData);
      
      expect(result.success).toBe(true);
      expect(mockTransactionsService.updateStatus).toHaveBeenCalledWith(
        'tx-123',
        PaymentStatus.COMPLETED,
        expect.objectContaining({
          vnpayTransactionNo: 'vnp_123456',
          amount: '10000000',
          bankCode: 'NCB',
          orderInfo: 'Payment for order #123'
        })
      );
    });

    it('should process failed VNPay payment', async () => {
      mockTransactionsService.updateStatus.mockResolvedValue({ id: 'tx-123', status: PaymentStatus.FAILED });
      
      const webhookData = {
        vnp_ResponseCode: '24',
        vnp_TransactionNo: 'vnp_123456',
        vnp_TxnRef: 'tx-123',
        vnp_Amount: '10000000',
        vnp_BankCode: 'NCB',
        vnp_OrderInfo: 'Payment for order #123'
      };

      const result = await (service as any).processVNPayWebhook(webhookData);
      
      expect(result.success).toBe(true);
      expect(mockTransactionsService.updateStatus).toHaveBeenCalledWith(
        'tx-123',
        PaymentStatus.FAILED,
        expect.objectContaining({
          vnpayTransactionNo: 'vnp_123456',
          amount: '10000000',
          bankCode: 'NCB',
          orderInfo: 'Payment for order #123'
        })
      );
    });
  });
});
