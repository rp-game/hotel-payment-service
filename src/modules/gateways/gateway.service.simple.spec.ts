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
