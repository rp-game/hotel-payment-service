/**
 * Payment Service Contract Validation
 * Validates NATS message payloads against documented contracts
 */

import { NatsErrorResponse, createErrorResponse } from '../utils/nats-response.util';

// Contract Types based on documentation

export interface PaymentCreateContract {
  tenantId: string;
  hotelId: string;
  bookingId?: string;
  amount: number;
  currency: string;
  paymentMethod: 'CREDIT_CARD' | 'DEBIT_CARD' | 'BANK_TRANSFER' | 'CASH' | 'DIGITAL_WALLET';
  gatewayType: 'VNPAY' | 'ONEPAY' | 'MOMO' | 'MANUAL';
  customerInfo: {
    email: string;
    name: string;
    phone?: string;
  };
  orderInfo: string;
  returnUrl?: string;
  cancelUrl?: string;
  ipAddress?: string;
  metadata?: any;
}

export interface PaymentProcessContract {
  tenantId: string;
  paymentId: string;
  gatewayResponse: {
    transactionId: string;
    status: string;
    amount: number;
    responseCode: string;
    message: string;
    signature?: string;
    additionalData?: any;
  };
}

export interface PaymentVerifyContract {
  tenantId: string;
  paymentId: string;
  gatewayType: 'VNPAY' | 'ONEPAY' | 'MOMO';
  transactionRef: string;
}

export interface PaymentRefundContract {
  tenantId: string;
  originalPaymentId: string;
  refundAmount: number;
  reason: string;
  refundedBy: string;
  refundMethod?: 'ORIGINAL_METHOD' | 'BANK_TRANSFER' | 'CASH';
}

/**
 * Validate payment.create contract
 */
export function validatePaymentCreateContract(data: any): NatsErrorResponse | null {
  // Required fields
  const requiredFields = ['tenantId', 'hotelId', 'amount', 'currency', 'paymentMethod', 'gatewayType', 'customerInfo', 'orderInfo'];
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    return createErrorResponse(`Missing required fields: ${missingFields.join(', ')}`);
  }

  // Validate payment method enum
  const validPaymentMethods = ['CREDIT_CARD', 'DEBIT_CARD', 'BANK_TRANSFER', 'CASH', 'DIGITAL_WALLET'];
  if (!validPaymentMethods.includes(data.paymentMethod)) {
    return createErrorResponse(`Invalid paymentMethod. Must be one of: ${validPaymentMethods.join(', ')}`);
  }

  // Validate gateway type enum
  const validGatewayTypes = ['VNPAY', 'ONEPAY', 'MOMO', 'MANUAL'];
  if (!validGatewayTypes.includes(data.gatewayType)) {
    return createErrorResponse(`Invalid gatewayType. Must be one of: ${validGatewayTypes.join(', ')}`);
  }

  // Validate amount
  if (typeof data.amount !== 'number' || data.amount <= 0) {
    return createErrorResponse('Amount must be a positive number');
  }

  // Validate customerInfo
  if (!data.customerInfo || typeof data.customerInfo !== 'object') {
    return createErrorResponse('customerInfo must be an object');
  }

  if (!data.customerInfo.email || !data.customerInfo.name) {
    return createErrorResponse('customerInfo must contain email and name');
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(data.customerInfo.email)) {
    return createErrorResponse('customerInfo.email must be a valid email address');
  }

  return null;
}

/**
 * Validate payment.process contract
 */
export function validatePaymentProcessContract(data: any): NatsErrorResponse | null {
  const requiredFields = ['tenantId', 'paymentId', 'gatewayResponse'];
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    return createErrorResponse(`Missing required fields: ${missingFields.join(', ')}`);
  }

  // Validate gatewayResponse
  if (!data.gatewayResponse || typeof data.gatewayResponse !== 'object') {
    return createErrorResponse('gatewayResponse must be an object');
  }

  const requiredGatewayFields = ['transactionId', 'status', 'amount', 'responseCode', 'message'];
  const missingGatewayFields = requiredGatewayFields.filter(field => !data.gatewayResponse[field]);
  
  if (missingGatewayFields.length > 0) {
    return createErrorResponse(`Missing gatewayResponse fields: ${missingGatewayFields.join(', ')}`);
  }

  // Validate amount in gateway response
  if (typeof data.gatewayResponse.amount !== 'number' || data.gatewayResponse.amount <= 0) {
    return createErrorResponse('gatewayResponse.amount must be a positive number');
  }

  return null;
}

/**
 * Validate payment.verify contract
 */
export function validatePaymentVerifyContract(data: any): NatsErrorResponse | null {
  const requiredFields = ['tenantId', 'paymentId', 'gatewayType', 'transactionRef'];
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    return createErrorResponse(`Missing required fields: ${missingFields.join(', ')}`);
  }

  // Validate gateway type enum
  const validGatewayTypes = ['VNPAY', 'ONEPAY', 'MOMO'];
  if (!validGatewayTypes.includes(data.gatewayType)) {
    return createErrorResponse(`Invalid gatewayType. Must be one of: ${validGatewayTypes.join(', ')}`);
  }

  return null;
}

/**
 * Validate payment.refund contract
 */
export function validatePaymentRefundContract(data: any): NatsErrorResponse | null {
  const requiredFields = ['tenantId', 'originalPaymentId', 'refundAmount', 'reason', 'refundedBy'];
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    return createErrorResponse(`Missing required fields: ${missingFields.join(', ')}`);
  }

  // Validate refund amount
  if (typeof data.refundAmount !== 'number' || data.refundAmount <= 0) {
    return createErrorResponse('refundAmount must be a positive number');
  }

  // Validate refund method if provided
  if (data.refundMethod) {
    const validRefundMethods = ['ORIGINAL_METHOD', 'BANK_TRANSFER', 'CASH'];
    if (!validRefundMethods.includes(data.refundMethod)) {
      return createErrorResponse(`Invalid refundMethod. Must be one of: ${validRefundMethods.join(', ')}`);
    }
  }

  return null;
}