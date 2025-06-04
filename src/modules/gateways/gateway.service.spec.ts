import { Test, TestingModule } from '@nestjs/testing';
import { GatewayService, PaymentRequest, PaymentResponse, RefundRequest, RefundResponse } from './gateway.service';
import { SettingsService } from '../settings/settings.service';
import { PaymentGateway } from '../../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';
import { PaymentStatus } from '../../common/enums/payment-status.enum';

describe('GatewayService', () => {
  let service: GatewayService;
  let settingsService: SettingsService;

  const mockSettingsService = {
    findByGateway: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GatewayService,
        {
          provide: SettingsService,
          useValue: mockSettingsService,
        },
      ],
    }).compile();

    service = module.get<GatewayService>(GatewayService);
    settingsService = module.get<SettingsService>(SettingsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('processPayment', () => {
    it('should process Stripe payment successfully', async () => {
      // Mock the settings service to return Stripe settings
      mockSettingsService.findByGateway.mockResolvedValue({
        id: 'setting-123',
        gatewayType: PaymentGateway.STRIPE,
        apiKey: 'test_stripe_key',
        apiSecret: 'test_stripe_secret',
        merchantId: 'test_merchant',
        currency: 'USD',
        isActive: true,
      });

      // Spy on the processStripePayment method
      const processStripePaymentSpy = jest.spyOn(service as any, 'processStripePayment')
        .mockResolvedValue({
          success: true,
          transactionId: 'tx-123',
          status: PaymentStatus.PENDING,
          redirectUrl: 'https://stripe.com/redirect',
        });

      const paymentRequest: PaymentRequest = {
        amount: 100.50,
        currency: 'USD',
        description: 'Room payment',
        metadata: { invoiceId: 'inv-123' },
        returnUrl: 'https://example.com/return',
        paymentMethod: PaymentMethod.CREDIT_CARD,
      };

      const result = await service.processPayment(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        paymentRequest
      );

      expect(mockSettingsService.findByGateway).toHaveBeenCalledWith(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123'
      );
      expect(processStripePaymentSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          apiKey: 'test_stripe_key',
          apiSecret: 'test_stripe_secret',
        }),
        paymentRequest
      );
      expect(result.success).toBe(true);
      expect(result.transactionId).toBe('tx-123');
    });

    it('should process OnePay payment successfully', async () => {
      // Mock the settings service to return OnePay settings
      mockSettingsService.findByGateway.mockResolvedValue({
        id: 'setting-123',
        gatewayType: PaymentGateway.ONEPAY,
        apiKey: 'test_onepay_key',
        apiSecret: 'test_onepay_secret',
        merchantId: 'test_merchant',
        currency: 'VND',
        isActive: true,
      });

      // Spy on the processOnePayPayment method
      const processOnePayPaymentSpy = jest.spyOn(service as any, 'processOnePayPayment')
        .mockResolvedValue({
          success: true,
          transactionId: 'tx-123',
          status: PaymentStatus.PENDING,
          redirectUrl: 'https://onepay.vn/redirect',
        });

      const paymentRequest: PaymentRequest = {
        amount: 2300000,
        currency: 'VND',
        description: 'Room payment',
        metadata: { invoiceId: 'inv-123' },
        returnUrl: 'https://example.com/return',
        paymentMethod: PaymentMethod.CREDIT_CARD,
      };

      const result = await service.processPayment(
        PaymentGateway.ONEPAY,
        'tenant-123',
        'hotel-123',
        paymentRequest
      );

      expect(mockSettingsService.findByGateway).toHaveBeenCalledWith(
        PaymentGateway.ONEPAY,
        'tenant-123',
        'hotel-123'
      );
      expect(processOnePayPaymentSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          apiKey: 'test_onepay_key',
          apiSecret: 'test_onepay_secret',
        }),
        paymentRequest
      );
      expect(result.success).toBe(true);
      expect(result.transactionId).toBe('tx-123');
    });

    it('should handle payment processing errors', async () => {
      // Mock the settings service to return settings
      mockSettingsService.findByGateway.mockResolvedValue({
        id: 'setting-123',
        gatewayType: PaymentGateway.STRIPE,
        apiKey: 'test_stripe_key',
        apiSecret: 'test_stripe_secret',
        merchantId: 'test_merchant',
        currency: 'USD',
        isActive: true,
      });

      // Spy on the processStripePayment method and make it throw an error
      jest.spyOn(service as any, 'processStripePayment')
        .mockRejectedValue(new Error('Payment processing failed'));

      const paymentRequest: PaymentRequest = {
        amount: 100.50,
        currency: 'USD',
        description: 'Room payment',
        metadata: { invoiceId: 'inv-123' },
        returnUrl: 'https://example.com/return',
        paymentMethod: PaymentMethod.CREDIT_CARD,
      };

      const result = await service.processPayment(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        paymentRequest
      );

      // Check each property individually
      expect(result.success).toBe(false);
      expect(result.status).toBe(PaymentStatus.FAILED);
      // Use includes instead of exact match to be more resilient
      expect(result.errorMessage).toContain('Payment processing failed');
    });
  });

  describe('processRefund', () => {
    it('should process Stripe refund successfully', async () => {
      // Mock the settings service to return Stripe settings
      mockSettingsService.findByGateway.mockResolvedValue({
        id: 'setting-123',
        gatewayType: PaymentGateway.STRIPE,
        apiKey: 'test_stripe_key',
        apiSecret: 'test_stripe_secret',
        merchantId: 'test_merchant',
        currency: 'USD',
        isActive: true,
      });

      // Spy on the processStripeRefund method
      const processStripeRefundSpy = jest.spyOn(service as any, 'processStripeRefund')
        .mockResolvedValue({
          success: true,
          refundId: 're_123456',
          status: PaymentStatus.REFUNDED,
        });

      const refundRequest: RefundRequest = {
        transactionId: 'tx-123',
        amount: 50.25,
        reason: 'Customer request',
      };

      const result = await service.processRefund(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        refundRequest
      );

      expect(mockSettingsService.findByGateway).toHaveBeenCalledWith(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123'
      );
      expect(processStripeRefundSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          apiKey: 'test_stripe_key',
          apiSecret: 'test_stripe_secret',
        }),
        refundRequest
      );
      expect(result.success).toBe(true);
      expect(result.refundId).toBe('re_123456');
    });
  });

  describe('verifyPayment', () => {
    it('should verify Stripe payment successfully', async () => {
      // Mock the settings service to return Stripe settings
      mockSettingsService.findByGateway.mockResolvedValue({
        id: 'setting-123',
        gatewayType: PaymentGateway.STRIPE,
        apiKey: 'test_stripe_key',
        apiSecret: 'test_stripe_secret',
        merchantId: 'test_merchant',
        currency: 'USD',
        isActive: true,
      });

      // Spy on the verifyStripePayment method
      const verifyStripePaymentSpy = jest.spyOn(service as any, 'verifyStripePayment')
        .mockResolvedValue({
          success: true,
          transactionId: 'tx-123',
          status: PaymentStatus.COMPLETED,
        });

      const gatewayParams = {
        paymentIntentId: 'pi_123456'
      };

      const result = await service.verifyPayment(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123',
        'tx-123',
        gatewayParams
      );

      expect(mockSettingsService.findByGateway).toHaveBeenCalledWith(
        PaymentGateway.STRIPE,
        'tenant-123',
        'hotel-123'
      );
      expect(verifyStripePaymentSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          apiKey: 'test_stripe_key',
          apiSecret: 'test_stripe_secret',
        }),
        'tx-123',
        gatewayParams
      );
      expect(result.success).toBe(true);
      expect(result.status).toBe(PaymentStatus.COMPLETED);
    });
  });
});
