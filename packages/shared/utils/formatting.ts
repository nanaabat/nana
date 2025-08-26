/**
 * Content formatting utilities
 */

import type { ReadingStats, ComplexityLevel } from '../types';

/**
 * Calculate reading time for content
 */
export function calculateReadingTime(text: string, wordsPerMinute: number = 200): number {
  const wordCount = countWords(text);
  return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
}

/**
 * Count words in text
 */
export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

/**
 * Truncate text to specified word count
 */
export function truncateToWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  
  if (words.length <= maxWords) {
    return text;
  }
  
  return words.slice(0, maxWords).join(' ') + '...';
}

/**
 * Extract introduction from content (first paragraph, max 100 words)
 */
export function extractIntroduction(content: string, maxWords: number = 100): string {
  const paragraphs = content.split('\n\n').filter(p => p.trim());
  
  if (paragraphs.length === 0) {
    return '';
  }
  
  const firstParagraph = paragraphs[0].trim();
  return truncateToWords(firstParagraph, maxWords);
}

/**
 * Calculate content complexity level
 */
export function calculateComplexity(text: string): ComplexityLevel {
  const wordCount = countWords(text);
  const sentenceCount = text.split(/[.!?]+/).filter(s => s.trim()).length;
  const avgSentenceLength = wordCount / Math.max(1, sentenceCount);
  
  // Simple complexity heuristic
  if (avgSentenceLength > 25 && wordCount > 1000) {
    return 'advanced';
  } else if (avgSentenceLength > 15 || wordCount > 500) {
    return 'intermediate';
  } else {
    return 'accessible';
  }
}

/**
 * Generate reading statistics
 */
export function generateReadingStats(text: string): ReadingStats {
  const wordCount = countWords(text);
  
  return {
    word_count: wordCount,
    reading_time_minutes: calculateReadingTime(text),
    complexity_level: calculateComplexity(text),
    target_audience: 'design_professionals',
  };
}

/**
 * Format text for ArchDaily style
 */
export function formatArchDailyStyle(text: string): string {
  // Ensure proper paragraph spacing
  let formatted = text.replace(/\n{3,}/g, '\n\n');
  
  // Ensure sentences end with periods
  formatted = formatted.replace(/([.!?])\s*$/gm, '$1');
  
  // Capitalize first letter of each paragraph
  formatted = formatted.replace(/^(\s*)([a-z])/gm, '$1$2'.toUpperCase());
  
  // Clean up extra whitespace
  formatted = formatted.replace(/[ \t]+/g, ' ');
  
  return formatted.trim();
}

/**
 * Extract key themes from text
 */
export function extractKeyThemes(text: string, maxThemes: number = 5): string[] {
  // Simple keyword extraction - could be enhanced with NLP
  const themes = new Set<string>();
  const lowercaseText = text.toLowerCase();
  
  const themePatterns = [
    /\b(sustainability?|sustainable)\b/g,
    /\b(innovation?|innovative)\b/g,
    /\b(material?s?)\b/g,
    /\b(spatial|space)\b/g,
    /\b(context|contextual)\b/g,
    /\b(environment|environmental)\b/g,
    /\b(structure|structural)\b/g,
    /\b(design)\b/g,
    /\b(architecture|architectural)\b/g,
    /\b(landscape|landscaping)\b/g,
  ];
  
  themePatterns.forEach(pattern => {
    const matches = lowercaseText.match(pattern);
    if (matches) {
      matches.forEach(match => {
        const normalized = match.replace(/s$/, '').replace(/al$/, ''); // Simple normalization
        themes.add(normalized.charAt(0).toUpperCase() + normalized.slice(1));
      });
    }
  });
  
  return Array.from(themes).slice(0, maxThemes);
}

/**
 * Generate article title from query and context
 */
export function generateArticleTitle(query: string, context?: string): string {
  const baseTitle = query
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
  
  if (context) {
    const contextTitle = context.charAt(0).toUpperCase() + context.slice(1);
    return `${baseTitle}: A Focus on ${contextTitle}`;
  }
  
  return `Design Exploration: ${baseTitle}`;
}

/**
 * Format citation for display
 */
export function formatCitation(citation: { title?: string; url?: string; publisher?: string }): string {
  const parts = [];
  
  if (citation.title) {
    parts.push(citation.title);
  }
  
  if (citation.publisher) {
    parts.push(citation.publisher);
  }
  
  if (citation.url) {
    parts.push(`(${citation.url})`);
  }
  
  return parts.join(' - ');
}

/**
 * Clean HTML from text content
 */
export function stripHtml(html: string): string {
  // Simple HTML stripping - for production, use a proper library like DOMPurify
  return html.replace(/<[^>]*>/g, '').trim();
}

/**
 * Convert markdown to plain text
 */
export function markdownToText(markdown: string): string {
  return markdown
    .replace(/#{1,6}\s+/g, '') // Remove headers
    .replace(/\*\*(.*?)\*\*/g, '$1') // Remove bold
    .replace(/\*(.*?)\*/g, '$1') // Remove italics
    .replace(/\[(.*?)\]\(.*?\)/g, '$1') // Remove links, keep text
    .replace(/`(.*?)`/g, '$1') // Remove code blocks
    .replace(/>\s+/g, '') // Remove blockquotes
    .replace(/^\s*[-*+]\s+/gm, '') // Remove list markers
    .replace(/^\s*\d+\.\s+/gm, '') // Remove numbered list markers
    .trim();
}

/**
 * Smart text truncation that preserves word boundaries
 */
export function smartTruncate(text: string, maxLength: number, suffix: string = '...'): string {
  if (text.length <= maxLength) {
    return text;
  }
  
  const truncated = text.substring(0, maxLength - suffix.length);
  const lastSpace = truncated.lastIndexOf(' ');
  
  if (lastSpace > 0) {
    return truncated.substring(0, lastSpace) + suffix;
  }
  
  return truncated + suffix;
}

/**
 * Generate SEO-friendly slug from text
 */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
}

/**
 * Format number with appropriate units
 */
export function formatNumber(num: number, unit?: string): string {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M${unit ? ` ${unit}` : ''}`;
  } else if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K${unit ? ` ${unit}` : ''}`;
  } else {
    return `${num}${unit ? ` ${unit}` : ''}`;
  }
}

/**
 * Create excerpt with proper sentence boundaries
 */
export function createExcerpt(text: string, maxWords: number = 50): string {
  const words = text.trim().split(/\s+/);
  
  if (words.length <= maxWords) {
    return text;
  }
  
  // Find a good breaking point near the word limit
  let excerpt = words.slice(0, maxWords).join(' ');
  
  // Try to end at a sentence boundary
  const lastPeriod = excerpt.lastIndexOf('.');
  const lastExclamation = excerpt.lastIndexOf('!');
  const lastQuestion = excerpt.lastIndexOf('?');
  
  const lastSentenceEnd = Math.max(lastPeriod, lastExclamation, lastQuestion);
  
  if (lastSentenceEnd > excerpt.length * 0.7) {
    // If we found a sentence end relatively close to the target length, use it
    return excerpt.substring(0, lastSentenceEnd + 1);
  }
  
  // Otherwise, just truncate at word boundary
  return excerpt + '...';
}
