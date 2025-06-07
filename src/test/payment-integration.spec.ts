import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../app.module';
import { PaymentGateway } from '../common/enums/payment-gateway.enum';
import { PaymentMethod } from '../common/enums/payment-method.enum';
import { PaymentStatus } from '../common/enums/payment-status.enum';
import { TransactionType } from '../common/enums/transaction-type.enum';

describe('Payment Integration Tests', () => {
  let app: INestApplication;
  let testTenantId: string;
  let testHotelId: string;
  let testPaymentSettingId: string;
  let testTransactionId: string;
  let testInvoiceId: string;
  let testReceivableId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Set up test IDs
    testTenantId = 'test-tenant-001';
    testHotelId = 'test-hotel-001';
    testInvoiceId = 'test-invoice-001';
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Payment Settings', () => {
    it('should create a payment setting for Stripe', async () => {
      const response = await request(app.getHttpServer())
        .post('/settings')
        .send({
          tenantId: testTenantId,
          hotelId: testHotelId,
          gatewayType: PaymentGateway.STRIPE,
          apiKey: 'test_stripe_key',
          apiSecret: 'test_stripe_secret',
          merchantId: 'test_stripe_merchant',
          webhookUrl: 'https://example.com/webhook/stripe',
          currency: 'USD',
          supportedMethods: [PaymentMethod.CREDIT_CARD, PaymentMethod.DEBIT_CARD],
          isActive: true,
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.gatewayType).toBe(PaymentGateway.STRIPE);
      
      testPaymentSettingId = response.body.id;
    });

    it('should get all payment settings for a tenant and hotel', async () => {
      const response = await request(app.getHttpServer())
        .get(`/settings?tenantId=${testTenantId}&hotelId=${testHotelId}`);

      expect(response.status).toBe(200);
      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBeGreaterThan(0);
    });

    it('should get active payment gateways', async () => {
      const response = await request(app.getHttpServer())
        .get(`/settings/active?tenantId=${testTenantId}&hotelId=${testHotelId}`);

      expect(response.status).toBe(200);
      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0].isActive).toBe(true);
    });
  });

  describe('Transactions', () => {
    it('should create a payment transaction', async () => {
      const response = await request(app.getHttpServer())
        .post('/transactions')
        .send({
          tenantId: testTenantId,
          hotelId: testHotelId,
          amount: 100.50,
          currency: 'USD',
          type: TransactionType.PAYMENT,
          method: PaymentMethod.CREDIT_CARD,
          invoiceId: testInvoiceId,
          processedBy: 'test-user-001',
          notes: 'Test transaction',
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.status).toBe(PaymentStatus.PENDING);
      
      testTransactionId = response.body.id;
    });

    it('should get a transaction by ID', async () => {
      const response = await request(app.getHttpServer())
        .get(`/transactions/${testTransactionId}?tenantId=${testTenantId}`);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(testTransactionId);
      expect(response.body.tenantId).toBe(testTenantId);
    });
  });

  describe('Receivables', () => {
    it('should create an account receivable', async () => {
      const response = await request(app.getHttpServer())
        .post('/receivables')
        .send({
          tenantId: testTenantId,
          hotelId: testHotelId,
          customerId: 'test-customer-001',
          customerName: 'Test Customer',
          totalAmount: 200.00,
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
          invoiceId: testInvoiceId,
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.status).toBe('pending');
      
      testReceivableId = response.body.id;
    });

    it('should record a payment for a receivable', async () => {
      const response = await request(app.getHttpServer())
        .post(`/receivables/${testReceivableId}/payment`)
        .send({
          tenantId: testTenantId,
          amount: 100.00,
          transactionId: testTransactionId,
          notes: 'Partial payment',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('PARTIALLY_PAID');
      expect(response.body.paidAmount).toBe(100);
    });
  });

  describe('Payment Gateways', () => {
    it('should process a payment through Stripe gateway', async () => {
      const response = await request(app.getHttpServer())
        .post(`/gateways/${PaymentGateway.STRIPE}/payment?tenantId=${testTenantId}&hotelId=${testHotelId}`)
        .send({
          amount: 150.00,
          currency: 'USD',
          description: 'Test payment via Stripe',
          metadata: {
            invoiceId: testInvoiceId,
            customerId: 'test-customer-001'
          },
          returnUrl: 'https://example.com/payment/return',
          paymentMethod: PaymentMethod.CREDIT_CARD
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body).toHaveProperty('transactionId');
    });

    it('should verify a payment through Stripe gateway', async () => {
      // Assuming we have a transaction ID from the previous test
      const mockTransactionId = 'mock-transaction-id';
      
      const response = await request(app.getHttpServer())
        .post(`/gateways/${PaymentGateway.STRIPE}/verify?tenantId=${testTenantId}&hotelId=${testHotelId}&transactionId=${mockTransactionId}`)
        .send({
          paymentIntentId: 'mock-payment-intent-id'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should process a refund through Stripe gateway', async () => {
      // Assuming we have a transaction ID from a previous payment
      const mockTransactionId = 'mock-transaction-id';
      
      const response = await request(app.getHttpServer())
        .post(`/gateways/${PaymentGateway.STRIPE}/refund?tenantId=${testTenantId}&hotelId=${testHotelId}`)
        .send({
          transactionId: mockTransactionId,
          amount: 50.00,
          reason: 'Customer request'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body).toHaveProperty('refundId');
    });
  });

  describe('Webhook Handling', () => {
    it('should process a Stripe webhook', async () => {
      const response = await request(app.getHttpServer())
        .post(`/gateways/${PaymentGateway.STRIPE}/webhook`)
        .send({
          type: 'payment_intent.succeeded',
          data: {
            object: {
              id: 'mock-payment-intent-id',
              metadata: {
                transactionId: testTransactionId
              }
            }
          }
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });
});
