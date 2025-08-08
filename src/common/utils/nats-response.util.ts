/**
 * Utility functions for standardized NATS response formatting
 * Ensures all services return consistent response structures
 */

export interface NatsSuccessResponse<T = any> {
  success: true;
  data?: T;
}

export interface NatsErrorResponse {
  success: false;
  error: string;
}

export type NatsResponse<T = any> = NatsSuccessResponse<T> | NatsErrorResponse;

/**
 * Create a standardized success response
 */
export function createSuccessResponse<T>(data?: T): NatsSuccessResponse<T> {
  return {
    success: true,
    ...(data !== undefined && { data })
  };
}

/**
 * Create a standardized error response
 */
export function createErrorResponse(error: string | Error): NatsErrorResponse {
  return {
    success: false,
    error: typeof error === 'string' ? error : error.message
  };
}

/**
 * Wrap async NATS handler with standardized error handling
 */
export async function handleNatsRequest<T>(
  handler: () => Promise<T>,
  errorContext?: string
): Promise<NatsResponse<T>> {
  try {
    const data = await handler();
    return createSuccessResponse(data);
  } catch (error) {
    const errorMessage = errorContext 
      ? `${errorContext}: ${error.message}` 
      : error.message;
    return createErrorResponse(errorMessage);
  }
}

/**
 * Validate required fields in NATS payload
 */
export function validateRequiredFields(
  data: any, 
  requiredFields: string[]
): NatsErrorResponse | null {
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    return createErrorResponse(
      `Missing required fields: ${missingFields.join(', ')}`
    );
  }
  
  return null;
}