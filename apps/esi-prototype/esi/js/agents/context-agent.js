/* ===== Context Agent - AI Context Analysis Module ===== */

class ContextAgent {
  constructor() {
    this.imageContexts = new Map();
    this.userProfile = this.buildUserProfile();
    this.customOptions = new Map();
    this.analysisCache = new Map();
  }
  
  buildUserProfile() {
    return {
      designStyle: 'modern',
      primaryFocus: 'architecture',
      detailLevel: 'professional',
      interests: ['sustainability', 'materials', 'landscaping']
    };
  }
  
  analyzeImage(imageData, imageIndex) {
    // Check cache first
    const cacheKey = `${imageData.text}_${imageIndex}`;
    if (this.analysisCache.has(cacheKey)) {
      return this.analysisCache.get(cacheKey);
    }
    
    const analysis = {
      type: this.detectImageType(imageData, imageIndex),
      elements: this.extractElements(imageData, imageIndex),
      userIntent: this.predictUserIntent(imageData),
      relevantOptions: this.generateContextOptions(imageData, imageIndex),
      confidence: this.calculateConfidence(imageData)
    };
    
    // Cache the analysis
    this.analysisCache.set(cacheKey, analysis);
    return analysis;
  }
  
  detectImageType(imageData, imageIndex) {
    const typePatterns = [
      { keywords: ['greenhouse', 'glass', 'structure'], type: 'architectural' },
      { keywords: ['landscape', 'garden', 'plants'], type: 'landscape' },
      { keywords: ['interior', 'inside', 'room'], type: 'interior' },
      { keywords: ['detail', 'joint', 'connection'], type: 'technical' },
      { keywords: ['elevation', 'section', 'plan'], type: 'drawing' }
    ];
    
    const text = (imageData.text || '').toLowerCase();
    
    for (let pattern of typePatterns) {
      if (pattern.keywords.some(keyword => text.includes(keyword))) {
        return pattern.type;
      }
    }
    
    // Fallback based on index
    const types = ['architectural', 'landscape', 'technical', 'interior', 'drawing'];
    return types[imageIndex % types.length];
  }
  
  extractElements(imageData, imageIndex) {
    const elements = [];
    const text = (imageData.text || '').toLowerCase();
    const keywords = text.split(/\s+/);
    
    const elementMap = {
      'greenhouse': ['glass panels', 'steel frame', 'foundation', 'ventilation'],
      'cliff': ['terrain', 'drainage', 'anchoring', 'wind resistance'],
      'modern': ['materials', 'lighting', 'ventilation', 'insulation'],
      'glass': ['insulation', 'UV protection', 'cleaning systems', 'thermal break'],
      'variant': ['variation', 'alternative', 'option', 'modification'],
      'structure': ['beams', 'columns', 'connections', 'loads'],
      'design': ['form', 'function', 'aesthetics', 'efficiency']
    };
    
    // Add base elements based on index pattern
    if (imageIndex % 3 === 0) {
      elements.push('structural system', 'load path', 'connections');
    } else if (imageIndex % 3 === 1) {
      elements.push('environmental control', 'hvac', 'solar gain');
    } else {
      elements.push('materials', 'finishes', 'details');
    }
    
    // Add keyword-based elements
    keywords.forEach(keyword => {
      if (elementMap[keyword]) {
        elements.push(...elementMap[keyword]);
      }
    });
    
    return [...new Set(elements)].slice(0, 10); // Limit to 10 unique elements
  }
  
  predictUserIntent(imageData) {
    const intents = [];
    const elements = this.extractElements(imageData, 0);
    const text = (imageData.text || '').toLowerCase();
    
    // Intent mapping based on elements
    const intentMap = {
      'structural_analysis': ['steel frame', 'foundation', 'beams', 'columns'],
      'material_selection': ['glass panels', 'materials', 'finishes'],
      'site_planning': ['terrain', 'drainage', 'landscaping'],
      'energy_optimization': ['solar gain', 'insulation', 'hvac'],
      'detail_development': ['connections', 'joints', 'details']
    };
    
    for (let [intent, triggers] of Object.entries(intentMap)) {
      if (triggers.some(trigger => elements.includes(trigger))) {
        intents.push(intent);
      }
    }
    
    // Add intents based on direct text analysis
    if (text.includes('sustainable') || text.includes('green')) {
      intents.push('sustainability_focus');
    }
    if (text.includes('cost') || text.includes('budget')) {
      intents.push('cost_optimization');
    }
    
    return intents;
  }
  
  calculateConfidence(imageData) {
    // Calculate confidence score based on available data
    let score = 0.5; // Base confidence
    
    if (imageData.text && imageData.text.length > 10) score += 0.1;
    if (imageData.metadata) score += 0.1;
    if (imageData.source) score += 0.1;
    if (this.extractElements(imageData, 0).length > 5) score += 0.2;
    
    return Math.min(1.0, score);
  }
  
  generateContextOptions(imageData, imageIndex) {
    const type = this.detectImageType(imageData, imageIndex);
    const intents = this.predictUserIntent(imageData);
    const options = [];
    
    // Type-specific options
    const typeOptions = this.getTypeSpecificOptions(type, imageIndex);
    options.push(...typeOptions);
    
    // Intent-based options
    const intentOptions = this.getIntentBasedOptions(intents);
    options.push(...intentOptions);
    
    // Custom options for this image
    const customOpts = this.customOptions.get(imageIndex);
    if (customOpts) {
      options.push(...customOpts);
    }
    
    // AI suggestions (varies per image)
    if (imageIndex % 4 !== 3) {
      options.push({
        id: 'ai_suggest',
        icon: '<path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>',
        tooltip: 'AI Suggestions',
        action: 'aiSuggest'
      });
    }
    
    return options;
  }
  
  getTypeSpecificOptions(type, imageIndex) {
    const options = [];
    
    const optionSets = {
      'architectural': [
        {
          id: 'structure',
          icon: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
          tooltip: 'Structural Analysis',
          action: 'analyzeStructure'
        },
        {
          id: 'materials',
          icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/>',
          tooltip: 'Material Options',
          action: 'selectMaterials'
        },
        {
          id: 'energy',
          icon: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
          tooltip: 'Energy Analysis',
          action: 'analyzeEnergy'
        }
      ],
      'landscape': [
        {
          id: 'plants',
          icon: '<path d="M7 20h10"/><path d="M10 20c0-4-1-8 2-10"/><path d="M14 20c0-4 1-8-2-10"/><circle cx="12" cy="8" r="3"/>',
          tooltip: 'Plant Selection',
          action: 'selectPlants'
        },
        {
          id: 'irrigation',
          icon: '<path d="M12 2v6m0 4v6m0 4v2"/><circle cx="12" cy="12" r="4"/>',
          tooltip: 'Irrigation Planning',
          action: 'planIrrigation'
        }
      ],
      'technical': [
        {
          id: 'dimensions',
          icon: '<path d="M3 21l18 0"/><path d="M3 21l0 -3"/><path d="M21 21l0 -3"/>',
          tooltip: 'Dimensions',
          action: 'showDimensions'
        },
        {
          id: 'assembly',
          icon: '<path d="M7 8h10l-1 8H8z"/><path d="M12 8V3"/>',
          tooltip: 'Assembly Sequence',
          action: 'showAssembly'
        }
      ],
      'interior': [
        {
          id: 'furniture',
          icon: '<rect x="3" y="8" width="18" height="10"/><path d="M7 8V5"/><path d="M17 8V5"/>',
          tooltip: 'Furniture Layout',
          action: 'showFurniture'
        },
        {
          id: 'finishes',
          icon: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/>',
          tooltip: 'Material Finishes',
          action: 'showFinishes'
        }
      ]
    };
    
    const set = optionSets[type] || optionSets['architectural'];
    
    // Vary options based on image index
    if (imageIndex % 2 === 0) {
      return set.slice(0, 2);
    } else {
      return set;
    }
  }
  
  getIntentBasedOptions(intents) {
    const options = [];
    
    if (intents.includes('structural_analysis')) {
      options.push({
        id: 'joints',
        icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>',
        tooltip: 'Joint Details',
        action: 'showJoints'
      });
    }
    
    if (intents.includes('sustainability_focus')) {
      options.push({
        id: 'sustainability',
        icon: '<path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>',
        tooltip: 'Sustainability Analysis',
        action: 'analyzeSustainability'
      });
    }
    
    return options;
  }
  
  addCustomOption(imageIndex, optionName) {
    const customOption = {
      id: `custom_${Date.now()}`,
      icon: '<circle cx="12" cy="12" r="9"/><text x="12" y="16" text-anchor="middle" font-size="12" fill="currentColor">' + 
            optionName.charAt(0).toUpperCase() + '</text>',
      tooltip: optionName,
      action: 'customAction',
      isCustom: true
    };
    
    if (!this.customOptions.has(imageIndex)) {
      this.customOptions.set(imageIndex, []);
    }
    this.customOptions.get(imageIndex).push(customOption);
    
    return customOption;
  }
  
  getSmartContent(contextId, imageData) {
    const analysis = this.analyzeImage(imageData, 0);
    const userProfile = this.userProfile;
    
    const content = {
      title: this.generateTitle(contextId, analysis),
      recommendations: this.generateRecommendations(contextId, analysis, userProfile),
      resources: this.findRelevantResources(contextId, analysis),
      nextSteps: this.suggestNextSteps(contextId, analysis),
      visuals: this.generateVisuals(contextId, analysis),
      confidence: analysis.confidence
    };
    
    return content;
  }
  
  generateTitle(contextId, analysis) {
    const titles = {
      'structure': 'Structural Requirements & Analysis',
      'materials': 'Material Selection & Specifications',
      'landscaping': 'Landscape Design & Plant Selection',
      'plants': 'Plant Selection & Specifications',
      'energy': 'Energy Efficiency Analysis',
      'lighting': 'Natural & Artificial Lighting Study',
      'irrigation': 'Water Management System',
      'ai_suggest': 'AI-Powered Design Recommendations',
      'joints': 'Joint Details & Connections',
      'foundation': 'Foundation System Details',
      'dimensions': 'Dimensional Requirements',
      'assembly': 'Assembly Sequence & Process',
      'furniture': 'Furniture Layout & Planning',
      'finishes': 'Material Finishes & Specifications',
      'grading': 'Site Grading & Drainage',
      'sustainability': 'Sustainability Assessment'
    };
    
    if (contextId.startsWith('custom_')) {
      return 'Custom Analysis';
    }
    
    return titles[contextId] || 'Design Analysis';
  }
  
  generateRecommendations(contextId, analysis, userProfile) {
    const recommendations = [];
    
    // Context-specific recommendations
    if (contextId === 'structure' && analysis.elements.includes('glass panels')) {
      recommendations.push({
        title: 'Reinforced Frame Required',
        description: 'Glass panels require additional structural support. Consider steel I-beams with 20% safety margin.',
        priority: 'high',
        confidence: 0.85
      });
    }
    
    if (contextId === 'materials' && userProfile.interests.includes('sustainability')) {
      recommendations.push({
        title: 'Sustainable Materials Available',
        description: 'Low-E glass coating reduces energy costs by 30%. Recycled steel frames available.',
        priority: 'medium',
        confidence: 0.90
      });
    }
    
    if (contextId === 'ai_suggest') {
      recommendations.push({
        title: 'Design Optimization Opportunity',
        description: 'Rotating structure 15° clockwise would increase natural light by 25% during winter months.',
        priority: 'medium',
        confidence: 0.75
      });
      
      recommendations.push({
        title: 'Cost Reduction Strategy',
        description: 'Using prefabricated modules could reduce construction time by 40% and costs by 20%.',
        priority: 'high',
        confidence: 0.80
      });
    }
    
    // User profile based recommendations
    if (userProfile.interests.includes('sustainability')) {
      recommendations.push({
        title: 'Green Building Certification',
        description: 'Design meets 4 of 5 LEED criteria. Minor adjustments could achieve certification.',
        priority: 'low',
        confidence: 0.70
      });
    }
    
    return recommendations;
  }
  
  findRelevantResources(contextId, analysis) {
    const resourceDatabase = {
      'structure': [
        { name: 'Steel I-Beam 200x100', vendor: 'BuildSteel Co.', price: '$450/m', leadTime: '2 weeks' },
        { name: 'Concrete Foundation Mix', vendor: 'RockSolid Inc.', price: '$120/m³', leadTime: '3 days' },
        { name: 'Anchor Bolts M20', vendor: 'FastenRight', price: '$8/unit', leadTime: '1 week' }
      ],
      'materials': [
        { name: 'Low-E Glass 10mm', vendor: 'ClearView Glass', price: '$85/m²', leadTime: '3 weeks' },
        { name: 'Aluminum Frame Profile', vendor: 'AluPro Systems', price: '$65/m', leadTime: '2 weeks' },
        { name: 'Weather Sealing Kit', vendor: 'SealMaster', price: '$120/set', leadTime: '5 days' }
      ],
      'landscaping': [
        { name: 'Japanese Maple (3-4ft)', vendor: 'GreenThumb Nursery', price: '$180/tree', leadTime: 'In stock' },
        { name: 'Blue Fescue Grass', vendor: 'Native Plants Co.', price: '$12/sq ft', leadTime: 'In stock' },
        { name: 'Drip Irrigation Kit', vendor: 'WaterWise Systems', price: '$450/zone', leadTime: '1 week' }
      ]
    };
    
    return resourceDatabase[contextId] || [];
  }
  
  suggestNextSteps(contextId, analysis) {
    const steps = [];
    
    const stepDatabase = {
      'structure': [
        '1. Conduct soil analysis for foundation requirements',
        '2. Calculate wind load based on site exposure',
        '3. Submit structural plans for engineering review'
      ],
      'materials': [
        '1. Request material samples for review',
        '2. Compare thermal performance specifications',
        '3. Get quotes from 3 suppliers'
      ],
      'ai_suggest': [
        '1. Review AI optimization recommendations with team',
        '2. Run cost-benefit analysis on suggested changes',
        '3. Update design based on selected improvements'
      ]
    };
    
    return stepDatabase[contextId] || [
      '1. Review analysis results',
      '2. Consult with relevant specialists',
      '3. Update design documentation'
    ];
  }
  
  generateVisuals(contextId, analysis) {
    const visuals = [];
    
    if (contextId === 'structure' || contextId === 'joints') {
      visuals.push({
        type: 'axon',
        title: 'Structural Axonometric',
        description: 'Exploded view showing primary structure'
      });
      
      visuals.push({
        type: 'detail',
        title: 'Connection Details',
        description: 'Steel beam to column connections'
      });
    }
    
    if (contextId === 'foundation') {
      visuals.push({
        type: 'section',
        title: 'Foundation Section',
        description: 'Detailed section through foundation system'
      });
    }
    
    if (contextId === 'assembly') {
      visuals.push({
        type: 'sequence',
        title: 'Assembly Sequence',
        description: 'Step-by-step construction process'
      });
    }
    
    return visuals;
  }
  
  clearCache() {
    this.analysisCache.clear();
    this.imageContexts.clear();
  }
  
  updateUserProfile(updates) {
    this.userProfile = { ...this.userProfile, ...updates };
    this.clearCache(); // Clear cache when profile changes
  }
}

// Export
window.ContextAgent = ContextAgent;
window.contextAgent = new ContextAgent();