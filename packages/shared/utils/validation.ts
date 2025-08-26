/**
 * Validation utilities
 */

import type { DesignContext, ProjectType, SourceType } from '../types';

/**
 * Validate URL format
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate image URL
 */
export function isValidImageUrl(url: string): boolean {
  if (!isValidUrl(url)) {
    return false;
  }
  
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
  const lowercaseUrl = url.toLowerCase();
  
  return imageExtensions.some(ext => lowercaseUrl.includes(ext)) || 
         lowercaseUrl.includes('image') ||
         lowercaseUrl.includes('photo');
}

/**
 * Validate design context
 */
export function isValidDesignContext(context: string): context is DesignContext {
  const validContexts: DesignContext[] = [
    'structure', 'materials', 'site', 'sustainability', 
    'landscape', 'interior', 'facade', 'systems'
  ];
  
  return validContexts.includes(context as DesignContext);
}

/**
 * Validate project type
 */
export function isValidProjectType(type: string): type is ProjectType {
  const validTypes: ProjectType[] = [
    'residential', 'commercial', 'cultural', 'educational',
    'healthcare', 'hospitality', 'infrastructure', 'mixed-use'
  ];
  
  return validTypes.includes(type as ProjectType);
}

/**
 * Validate search query
 */
export function validateSearchQuery(query: string): { isValid: boolean; error?: string } {
  if (!query.trim()) {
    return { isValid: false, error: 'Query cannot be empty' };
  }
  
  if (query.length > 2000) {
    return { isValid: false, error: 'Query too long (max 2000 characters)' };
  }
  
  // Check for potentially harmful content
  const suspiciousPatterns = [
    /<script/i,
    /javascript:/i,
    /data:text\/html/i,
  ];
  
  if (suspiciousPatterns.some(pattern => pattern.test(query))) {
    return { isValid: false, error: 'Query contains invalid content' };
  }
  
  return { isValid: true };
}

/**
 * Validate materials list
 */
export function validateMaterials(materials: string[]): { isValid: boolean; error?: string } {
  if (!Array.isArray(materials) || materials.length === 0) {
    return { isValid: false, error: 'Materials list cannot be empty' };
  }
  
  if (materials.length > 10) {
    return { isValid: false, error: 'Too many materials (max 10)' };
  }
  
  for (const material of materials) {
    if (typeof material !== 'string' || !material.trim()) {
      return { isValid: false, error: 'All materials must be non-empty strings' };
    }
    
    if (material.length > 100) {
      return { isValid: false, error: 'Material names too long (max 100 characters)' };
    }
  }
  
  return { isValid: true };
}

/**
 * Validate file size
 */
export function validateFileSize(file: File, maxSizeMB: number = 10): { isValid: boolean; error?: string } {
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  
  if (file.size > maxSizeBytes) {
    return { 
      isValid: false, 
      error: `File too large (max ${maxSizeMB}MB, got ${(file.size / 1024 / 1024).toFixed(1)}MB)` 
    };
  }
  
  return { isValid: true };
}

/**
 * Validate image file
 */
export function validateImageFile(file: File): { isValid: boolean; error?: string } {
  const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  
  if (!validTypes.includes(file.type)) {
    return { 
      isValid: false, 
      error: 'Invalid file type (only JPEG, PNG, GIF, WebP allowed)' 
    };
  }
  
  return validateFileSize(file, 10);
}

/**
 * Sanitize user input
 */
export function sanitizeInput(input: string): string {
  return input
    .replace(/[<>]/g, '') // Remove angle brackets
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/data:text\/html/gi, '') // Remove data URLs
    .trim();
}

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate hex color
 */
export function isValidHexColor(color: string): boolean {
  const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
  return hexRegex.test(color);
}

/**
 * Validate year
 */
export function isValidYear(year: number | string): boolean {
  const yearNum = typeof year === 'string' ? parseInt(year, 10) : year;
  const currentYear = new Date().getFullYear();
  
  return !isNaN(yearNum) && yearNum >= 1800 && yearNum <= currentYear + 10;
}

/**
 * Validate coordinates
 */
export function isValidCoordinates(lat: number, lng: number): boolean {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

/**
 * Rate limit validation
 */
export function validateRateLimit(
  requestCount: number, 
  windowMs: number, 
  limit: number,
  timestamp: number = Date.now()
): { allowed: boolean; retryAfter?: number } {
  if (requestCount >= limit) {
    const retryAfter = Math.ceil((windowMs - (timestamp % windowMs)) / 1000);
    return { allowed: false, retryAfter };
  }
  
  return { allowed: true };
}

/**
 * Validate API key format
 */
export function isValidApiKey(key: string): boolean {
  // Basic API key validation - adjust based on your key format
  return key.length >= 20 && /^[a-zA-Z0-9_-]+$/.test(key);
}

/**
 * Validate pagination parameters
 */
export function validatePagination(
  page: number, 
  limit: number
): { isValid: boolean; error?: string } {
  if (!Number.isInteger(page) || page < 1) {
    return { isValid: false, error: 'Page must be a positive integer' };
  }
  
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return { isValid: false, error: 'Limit must be between 1 and 100' };
  }
  
  return { isValid: true };
}

/**
 * Validate sort parameters
 */
export function validateSort(
  sortBy: string, 
  validFields: string[]
): { isValid: boolean; error?: string } {
  if (!validFields.includes(sortBy)) {
    return { 
      isValid: false, 
      error: `Invalid sort field. Valid options: ${validFields.join(', ')}` 
    };
  }
  
  return { isValid: true };
}

/**
 * Content moderation check
 */
export function moderateContent(content: string): { approved: boolean; flags?: string[] } {
  const flags = [];
  
  // Check for excessive capitalization
  const upperCaseRatio = (content.match(/[A-Z]/g) || []).length / content.length;
  if (upperCaseRatio > 0.5) {
    flags.push('excessive_caps');
  }
  
  // Check for spam indicators
  const spamPatterns = [
    /(.)\1{10,}/, // Repeated characters
    /\b(free|money|prize|winner)\b.*\b(click|now|today)\b/i,
  ];
  
  if (spamPatterns.some(pattern => pattern.test(content))) {
    flags.push('potential_spam');
  }
  
  // Check for offensive content (simplified)
  const offensiveWords = ['spam', 'scam']; // Add actual offensive words as needed
  if (offensiveWords.some(word => content.toLowerCase().includes(word))) {
    flags.push('offensive_content');
  }
  
  return {
    approved: flags.length === 0,
    flags: flags.length > 0 ? flags : undefined,
  };
}
