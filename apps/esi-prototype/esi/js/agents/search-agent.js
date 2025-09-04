/* ===== Search Agent - Search Result AI Analysis Module ===== */

class SearchAgent {
  constructor() {
    this.analysisCache = new Map();
    this.searchContext = {
      query: '',
      filters: {},
      results: [],
      userIntent: null
    };
    this.relevanceThreshold = 0.7;
  }
  
  analyzeQuery(query) {
    const analysis = {
      intent: this.detectSearchIntent(query),
      keywords: this.extractKeywords(query),
      category: this.categorizeQuery(query),
      expectedResultType: this.predictResultType(query),
      searchStrategy: this.determineSearchStrategy(query)
    };
    
    this.searchContext.query = query;
    this.searchContext.userIntent = analysis.intent;
    
    return analysis;
  }
  
  detectSearchIntent(query) {
    const queryLower = query.toLowerCase();
    
    const intentPatterns = {
      'find_precedent': ['like', 'similar', 'example', 'precedent', 'reference'],
      'technical_specs': ['specification', 'detail', 'technical', 'dimension'],
      'material_search': ['material', 'finish', 'texture', 'surface'],
      'structural_info': ['structure', 'structural', 'engineering', 'load'],
      'style_exploration': ['style', 'aesthetic', 'design', 'look'],
      'cost_analysis': ['cost', 'price', 'budget', 'expensive'],
      'sustainability': ['sustainable', 'green', 'eco', 'environmental'],
      'construction': ['build', 'construct', 'assembly', 'installation']
    };
    
    for (let [intent, patterns] of Object.entries(intentPatterns)) {
      if (patterns.some(pattern => queryLower.includes(pattern))) {
        return intent;
      }
    }
    
    return 'general_search';
  }
  
  extractKeywords(query) {
    // Remove common words and extract meaningful keywords
    const stopWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for'];
    const words = query.toLowerCase().split(/\s+/);
    
    const keywords = words.filter(word => 
      !stopWords.includes(word) && word.length > 2
    );
    
    // Add n-grams for compound terms
    const ngrams = this.generateNgrams(words, 2);
    
    return {
      primary: keywords.slice(0, 3),
      secondary: keywords.slice(3),
      phrases: ngrams
    };
  }
  
  generateNgrams(words, n) {
    const ngrams = [];
    for (let i = 0; i <= words.length - n; i++) {
      ngrams.push(words.slice(i, i + n).join(' '));
    }
    return ngrams;
  }
  
  categorizeQuery(query) {
    const categories = {
      'architecture': ['building', 'house', 'tower', 'pavilion', 'structure'],
      'landscape': ['garden', 'park', 'outdoor', 'landscape', 'terrain'],
      'interior': ['interior', 'room', 'space', 'furniture', 'layout'],
      'material': ['material', 'glass', 'steel', 'concrete', 'wood'],
      'technical': ['detail', 'joint', 'connection', 'specification'],
      'conceptual': ['concept', 'idea', 'design', 'approach', 'strategy']
    };
    
    const queryLower = query.toLowerCase();
    
    for (let [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => queryLower.includes(keyword))) {
        return category;
      }
    }
    
    return 'general';
  }
  
  predictResultType(query) {
    const types = [];
    
    if (query.match(/\b(plan|floor|layout)\b/i)) types.push('plans');
    if (query.match(/\b(section|elevation|facade)\b/i)) types.push('drawings');
    if (query.match(/\b(photo|image|picture)\b/i)) types.push('images');
    if (query.match(/\b(3d|model|render)\b/i)) types.push('3d');
    if (query.match(/\b(detail|joint|connection)\b/i)) types.push('details');
    if (query.match(/\b(diagram|scheme|concept)\b/i)) types.push('diagrams');
    
    return types.length > 0 ? types : ['mixed'];
  }
  
  determineSearchStrategy(query) {
    const intent = this.detectSearchIntent(query);
    const category = this.categorizeQuery(query);
    
    const strategies = {
      'find_precedent': 'similarity_search',
      'technical_specs': 'exact_match',
      'material_search': 'attribute_filter',
      'structural_info': 'technical_search',
      'style_exploration': 'visual_similarity',
      'cost_analysis': 'data_aggregation',
      'sustainability': 'certification_filter',
      'construction': 'process_search'
    };
    
    return {
      primary: strategies[intent] || 'keyword_search',
      secondary: 'relevance_ranking',
      filters: this.suggestFilters(category)
    };
  }
  
  suggestFilters(category) {
    const filterSuggestions = {
      'architecture': ['building_type', 'year', 'architect', 'location'],
      'landscape': ['climate', 'scale', 'vegetation', 'topography'],
      'interior': ['room_type', 'style', 'area', 'occupancy'],
      'material': ['type', 'finish', 'color', 'manufacturer'],
      'technical': ['system', 'standard', 'performance', 'certification'],
      'conceptual': ['approach', 'theme', 'principle', 'methodology']
    };
    
    return filterSuggestions[category] || [];
  }
  
  analyzeSearchResult(result) {
    // Check cache first
    if (this.analysisCache.has(result.id)) {
      return this.analysisCache.get(result.id);
    }
    
    const analysis = {
      relevance: this.calculateRelevance(result),
      quality: this.assessQuality(result),
      type: this.classifyResultType(result),
      metadata: this.extractMetadata(result),
      suggestions: this.generateSuggestions(result),
      relatedTopics: this.findRelatedTopics(result)
    };
    
    // Cache the analysis
    this.analysisCache.set(result.id, analysis);
    return analysis;
  }
  
  calculateRelevance(result) {
    let score = 0.5; // Base relevance
    
    const query = this.searchContext.query.toLowerCase();
    const title = (result.title || '').toLowerCase();
    const description = (result.description || '').toLowerCase();
    
    // Title match
    if (title.includes(query)) score += 0.3;
    
    // Keyword matches
    const keywords = this.extractKeywords(query);
    keywords.primary.forEach(keyword => {
      if (title.includes(keyword)) score += 0.1;
      if (description.includes(keyword)) score += 0.05;
    });
    
    // Intent alignment
    if (this.searchContext.userIntent === result.type) score += 0.2;
    
    return Math.min(1.0, score);
  }
  
  assessQuality(result) {
    const factors = {
      hasImage: result.image ? 0.2 : 0,
      hasMetadata: result.metadata ? 0.2 : 0,
      hasSource: result.source ? 0.15 : 0,
      hasDate: result.date ? 0.1 : 0,
      hasAuthor: result.author ? 0.1 : 0,
      hasDescription: result.description ? 0.15 : 0,
      verified: result.verified ? 0.1 : 0
    };
    
    const score = Object.values(factors).reduce((sum, val) => sum + val, 0);
    
    return {
      score,
      rating: score > 0.8 ? 'high' : score > 0.5 ? 'medium' : 'low',
      factors
    };
  }
  
  classifyResultType(result) {
    const title = (result.title || '').toLowerCase();
    const source = (result.source || '').toLowerCase();
    
    if (title.includes('plan') || title.includes('floor')) return 'plan';
    if (title.includes('section') || title.includes('elevation')) return 'drawing';
    if (title.includes('detail') || title.includes('joint')) return 'detail';
    if (title.includes('render') || title.includes('3d')) return '3d';
    if (source.includes('pinterest') || source.includes('instagram')) return 'inspiration';
    if (source.includes('archdaily') || source.includes('dezeen')) return 'precedent';
    if (source.includes('pdf') || source.includes('document')) return 'document';
    
    return 'general';
  }
  
  extractMetadata(result) {
    return {
      title: result.title,
      source: result.source,
      type: result.type,
      date: result.date || null,
      author: result.author || null,
      tags: this.extractTags(result),
      dimensions: this.extractDimensions(result),
      location: this.extractLocation(result)
    };
  }
  
  extractTags(result) {
    const text = `${result.title} ${result.description || ''}`.toLowerCase();
    const tags = [];
    
    // Common architectural tags
    const tagPatterns = [
      'modern', 'contemporary', 'traditional', 'minimalist',
      'sustainable', 'glass', 'steel', 'concrete', 'wood',
      'residential', 'commercial', 'public', 'private'
    ];
    
    tagPatterns.forEach(tag => {
      if (text.includes(tag)) tags.push(tag);
    });
    
    return tags;
  }
  
  extractDimensions(result) {
    const text = `${result.title} ${result.description || ''}`;
    const dimensionPattern = /(\d+)\s*(m²|sqm|sf|square|meter|foot|feet)/gi;
    const matches = text.match(dimensionPattern);
    
    return matches ? matches[0] : null;
  }
  
  extractLocation(result) {
    // Simple location extraction - could be enhanced with NLP
    const text = `${result.title} ${result.description || ''}`;
    const locationPattern = /in\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/g;
    const matches = text.match(locationPattern);
    
    return matches ? matches[0].replace('in ', '') : null;
  }
  
  generateSuggestions(result) {
    const suggestions = [];
    const type = this.classifyResultType(result);
    
    const suggestionMap = {
      'plan': ['View in 3D', 'Download CAD', 'See sections', 'Calculate areas'],
      'precedent': ['Similar projects', 'Same architect', 'Same location', 'Technical details'],
      'detail': ['Material specs', 'Assembly guide', 'Cost estimate', 'Suppliers'],
      'inspiration': ['Save to board', 'Find similar', 'Color palette', 'Material breakdown'],
      'document': ['Download PDF', 'Extract drawings', 'Cite source', 'Related documents']
    };
    
    return suggestionMap[type] || ['View details', 'Save', 'Share', 'Find similar'];
  }
  
  findRelatedTopics(result) {
    const topics = [];
    const metadata = this.extractMetadata(result);
    
    // Based on tags
    if (metadata.tags.includes('sustainable')) {
      topics.push('LEED certification', 'Passive house', 'Solar design');
    }
    
    if (metadata.tags.includes('glass')) {
      topics.push('Curtain wall systems', 'Thermal performance', 'Structural glazing');
    }
    
    // Based on type
    const type = this.classifyResultType(result);
    if (type === 'precedent') {
      topics.push('Case studies', 'Design process', 'Construction photos');
    }
    
    return topics;
  }
  
  rankResults(results) {
    // Analyze and rank all results
    const analyzed = results.map(result => ({
      ...result,
      analysis: this.analyzeSearchResult(result)
    }));
    
    // Sort by relevance and quality
    analyzed.sort((a, b) => {
      const scoreA = a.analysis.relevance * 0.7 + a.analysis.quality.score * 0.3;
      const scoreB = b.analysis.relevance * 0.7 + b.analysis.quality.score * 0.3;
      return scoreB - scoreA;
    });
    
    return analyzed;
  }
  
  generateSearchInsights(results) {
    const insights = {
      totalResults: results.length,
      averageRelevance: 0,
      topCategories: {},
      missingTypes: [],
      recommendations: []
    };
    
    // Calculate average relevance
    const relevanceScores = results.map(r => 
      this.analyzeSearchResult(r).relevance
    );
    insights.averageRelevance = relevanceScores.reduce((a, b) => a + b, 0) / results.length;
    
    // Count categories
    results.forEach(result => {
      const type = this.classifyResultType(result);
      insights.topCategories[type] = (insights.topCategories[type] || 0) + 1;
    });
    
    // Identify missing types
    const expectedTypes = this.predictResultType(this.searchContext.query);
    expectedTypes.forEach(expected => {
      const found = results.some(r => 
        this.classifyResultType(r) === expected
      );
      if (!found) insights.missingTypes.push(expected);
    });
    
    // Generate recommendations
    if (insights.averageRelevance < this.relevanceThreshold) {
      insights.recommendations.push('Try refining your search terms');
    }
    
    if (insights.missingTypes.length > 0) {
      insights.recommendations.push(
        `Consider searching specifically for: ${insights.missingTypes.join(', ')}`
      );
    }
    
    return insights;
  }
  
  suggestRefinements(results) {
    const insights = this.generateSearchInsights(results);
    const refinements = [];
    
    // Based on low relevance
    if (insights.averageRelevance < 0.5) {
      refinements.push({
        type: 'query',
        suggestion: 'Use more specific terms',
        examples: this.generateQueryExamples()
      });
    }
    
    // Based on missing types
    if (insights.missingTypes.length > 0) {
      refinements.push({
        type: 'filter',
        suggestion: 'Add filters for better results',
        filters: this.suggestFilters(this.categorizeQuery(this.searchContext.query))
      });
    }
    
    // Based on result distribution
    const dominant = Object.entries(insights.topCategories)
      .sort((a, b) => b[1] - a[1])[0];
    
    if (dominant && dominant[1] > results.length * 0.7) {
      refinements.push({
        type: 'diversify',
        suggestion: 'Results are too similar. Try broader terms.',
        alternatives: this.suggestAlternatives()
      });
    }
    
    return refinements;
  }
  
  generateQueryExamples() {
    const intent = this.searchContext.userIntent;
    const examples = {
      'find_precedent': ['glass house philip johnson', 'modern greenhouse architecture'],
      'technical_specs': ['curtain wall detail dwg', 'steel frame connection detail'],
      'material_search': ['low-e glass specifications', 'sustainable cladding materials'],
      'general_search': ['contemporary pavilion design', 'cliff house architecture']
    };
    
    return examples[intent] || examples['general_search'];
  }
  
  suggestAlternatives() {
    const query = this.searchContext.query;
    const keywords = this.extractKeywords(query);
    
    // Generate variations
    const alternatives = [];
    
    // Synonym replacement
    const synonyms = {
      'house': ['residence', 'home', 'dwelling'],
      'modern': ['contemporary', 'minimalist', 'current'],
      'glass': ['glazing', 'transparent', 'curtain wall']
    };
    
    keywords.primary.forEach(keyword => {
      if (synonyms[keyword]) {
        synonyms[keyword].forEach(synonym => {
          alternatives.push(query.replace(keyword, synonym));
        });
      }
    });
    
    return alternatives.slice(0, 3);
  }
  
  clearCache() {
    this.analysisCache.clear();
  }
  
  reset() {
    this.clearCache();
    this.searchContext = {
      query: '',
      filters: {},
      results: [],
      userIntent: null
    };
  }
}

// Export
window.SearchAgent = SearchAgent;
window.searchAgent = new SearchAgent();