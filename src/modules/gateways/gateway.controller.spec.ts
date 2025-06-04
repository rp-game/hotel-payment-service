import { Test, TestingModule } from '@nestjs/testing';
import { GatewayController } from './gateway.controller';
import { GatewayService, PaymentRequest, PaymentResponse, RefundRequest, RefundResponse } from './gateway.service';
import { WebhookService } from './webhook.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

describe('GatewayController', () => {
  let controller: GatewayController;
  let gatewayService: GatewayService;
  let webhookService: WebhookService;

  const mockGatewayService = {
    processPayment: jest.fn(),
    processRefund: jest.fn(),
    verifyPayment: jest.fn(),
  };

  const mockWebhookService = {
    processWebhook: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GatewayController],
      providers: [
        {
          provide: GatewayService,
          useValue: mockGatewayService,
        },
        {
          provide: WebhookService,
          useValue: mockWebhookService,
        },
      ],
    }).compile();

    controller = module.get<GatewayController>(GatewayController);
    gatewayService = module.get<GatewayService>(GatewayService);
    webhookService = module.get<WebhookService>(WebhookService);

    // Reset mocks before each test
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('processPayment', () => {
    it('should process payment through specified gateway', async () => {
      const paymentRequest: PaymentRequest = {
        amount: 100.50,
        currency: 'USD',
        description: 'Room payment',
        metadata: { invoiceId: 'inv-123' },
        returnUrl: 'https://example.com/return',
        paymentMethod: PaymentMethod.CREDIT_CARD,
      };

      const expectedResponse: PaymentResponse = {
        success: true,
        transactionId: 'tx-123',
        status: PaymentStatus.PENDING,
        redirectUrl: 'https://stripe.com/redirect',
      };

      mockGatewayService.processPayment.mockResolvedValue(expectedResponse);

      const result = await controller.processPayment(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        paymentRequest
      );

      expect(mockGatewayService.processPayment).toHaveBeenCalledWith(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        expect.objectContaining({
          amount: 100.50,
          currency: 'USD',
        })
      );
      expect(result).toEqual(expectedResponse);
    });
  });

  describe('processRefund', () => {
    it('should process refund through specified gateway', async () => {
      const refundRequest: RefundRequest = {
        transactionId: 'tx-123',
        amount: 50.25,
        reason: 'Customer request',
      };

      const expectedResponse: RefundResponse = {
        success: true,
        refundId: 're_123456',
        status: PaymentStatus.REFUNDED,
      };

      mockGatewayService.processRefund.mockResolvedValue(expectedResponse);

      const result = await controller.processRefund(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        refundRequest
      );

      expect(mockGatewayService.processRefund).toHaveBeenCalledWith(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        expect.objectContaining({
          transactionId: 'tx-123',
          amount: 50.25,
        })
      );
      expect(result).toEqual(expectedResponse);
    });
  });

  describe('verifyPayment', () => {
    it('should verify payment through specified gateway', async () => {
      const verificationData = {
        paymentIntentId: 'pi_123456'
      };

      const expectedResponse: PaymentResponse = {
        success: true,
        transactionId: 'tx-123',
        status: PaymentStatus.COMPLETED,
      };

      mockGatewayService.verifyPayment.mockResolvedValue(expectedResponse);

      const result = await controller.verifyPayment(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        'tx-123',
        verificationData
      );

      expect(mockGatewayService.verifyPayment).toHaveBeenCalledWith(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        'tx-123',
        verificationData
      );
      expect(result).toEqual(expectedResponse);
    });
  });

  describe('handleWebhook', () => {
    it('should process webhook from specified gateway', async () => {
      const webhookData = {
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_123456',
            metadata: {
              transactionId: 'tx-123'
            }
          }
        }
      };

      const expectedResponse = {
        success: true,
      };

      mockWebhookService.processWebhook.mockResolvedValue(expectedResponse);

      const result = await controller.handleWebhook(
        PaymentGateway.STRIPE,
        webhookData
      );

      expect(mockWebhookService.processWebhook).toHaveBeenCalledWith(
        PaymentGateway.STRIPE,
        webhookData
      );
      expect(result).toEqual(expectedResponse);
    });
  });
});
