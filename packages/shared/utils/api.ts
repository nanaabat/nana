/**
 * API utility functions
 */

import type { ApiResponse, StreamEvent } from '../types';

/**
 * Base API configuration
 */
export const DEFAULT_API_CONFIG = {
  baseUrl: 'http://localhost:8001',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
};

/**
 * Create API request headers
 */
export function createApiHeaders(additionalHeaders: Record<string, string> = {}): Record<string, string> {
  return {
    ...DEFAULT_API_CONFIG.headers,
    ...additionalHeaders,
  };
}

/**
 * Handle API response
 */
export async function handleApiResponse<T>(response: Response): Promise<ApiResponse<T>> {
  try {
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
      return {
        success: false,
        error: errorData.message || `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const data = await response.json();
    return {
      success: true,
      data,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to parse response',
    };
  }
}

/**
 * Create fetch request with timeout
 */
export function createFetchWithTimeout(timeoutMs: number = DEFAULT_API_CONFIG.timeout) {
  return async (url: string, options: RequestInit = {}): Promise<Response> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  };
}

/**
 * Parse Server-Sent Events stream
 */
export function parseSSEStream(data: string): StreamEvent | null {
  if (!data.startsWith('data: ')) {
    return null;
  }

  const payload = data.slice(6);
  
  if (payload.trim() === '[DONE]') {
    return { type: 'stream_complete' };
  }

  try {
    return JSON.parse(payload) as StreamEvent;
  } catch {
    return null;
  }
}

/**
 * Create EventSource with error handling
 */
export function createEventSource(
  url: string,
  onMessage: (event: StreamEvent) => void,
  onError?: (error: Event) => void,
  onComplete?: () => void
): EventSource {
  const eventSource = new EventSource(url);

  eventSource.onmessage = (event) => {
    const streamEvent = parseSSEStream(event.data);
    if (streamEvent) {
      onMessage(streamEvent);
      
      if (streamEvent.type === 'stream_complete') {
        onComplete?.();
        eventSource.close();
      }
    }
  };

  eventSource.onerror = (error) => {
    onError?.(error);
    eventSource.close();
  };

  return eventSource;
}

/**
 * Build API URL with query parameters
 */
export function buildApiUrl(
  baseUrl: string, 
  endpoint: string, 
  params: Record<string, string | number | boolean> = {}
): string {
  const url = new URL(endpoint, baseUrl);
  
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.append(key, String(value));
  });

  return url.toString();
}

/**
 * Retry API request with exponential backoff
 */
export async function retryApiRequest<T>(
  requestFn: () => Promise<ApiResponse<T>>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<ApiResponse<T>> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await requestFn();
      
      if (result.success) {
        return result;
      }
      
      // Don't retry on client errors (4xx)
      if (result.error && result.error.includes('HTTP 4')) {
        return result;
      }
      
      if (attempt === maxRetries) {
        return result;
      }
      
      // Wait before retrying
      const delay = baseDelay * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
      
    } catch (error) {
      if (attempt === maxRetries) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Request failed after retries',
        };
      }
      
      const delay = baseDelay * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  return {
    success: false,
    error: 'Max retries exceeded',
  };
}
