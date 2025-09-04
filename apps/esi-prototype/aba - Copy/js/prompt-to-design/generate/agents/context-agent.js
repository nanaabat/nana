// Smart Context Agent - Enhanced AI-powered context analysis
export class ContextAgent {
  constructor() {
    this.imageContexts = new Map();
    this.userProfile = this.buildUserProfile();
    this.customOptions = new Map();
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
    const analysis = {
      type: this.detectImageType(imageData, imageIndex),
      elements: this.extractElements(imageData, imageIndex),
      userIntent: this.predictUserIntent(imageData),
      relevantOptions: this.generateContextOptions(imageData, imageIndex)
    };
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

    const text = imageData.text.toLowerCase();
    for (let pattern of typePatterns) {
      if (pattern.keywords.some(keyword => text.includes(keyword))) {
        return pattern.type;
      }
    }

    const types = ['architectural', 'landscape', 'technical', 'interior', 'drawing'];
    return types[imageIndex % types.length];
  }

  extractElements(imageData, imageIndex) {
    const elements = [];
    const keywords = imageData.text.toLowerCase().split(/\s+/);

    const elementMap = {
      'greenhouse': ['glass panels', 'steel frame', 'foundation', 'ventilation'],
      'cliff': ['terrain', 'drainage', 'anchoring', 'wind resistance'],
      'modern': ['materials', 'lighting', 'ventilation', 'insulation'],
      'glass': ['insulation', 'UV protection', 'cleaning systems', 'thermal break'],
      'variant': ['variation', 'alternative', 'option', 'modification']
    };

    if (imageIndex % 3 === 0) {
      elements.push('structural system', 'load path', 'connections');
    } else if (imageIndex % 3 === 1) {
      elements.push('environmental control', 'hvac', 'solar gain');
    } else {
      elements.push('materials', 'finishes', 'details');
    }

    keywords.forEach(keyword => {
      if (elementMap[keyword]) {
        elements.push(...elementMap[keyword]);
      }
    });

    return [...new Set(elements)];
  }

  predictUserIntent(imageData) {
    const intents = [];
    const elements = this.extractElements(imageData, 0);

    if (elements.includes('steel frame') || elements.includes('foundation')) {
      intents.push('structural_analysis');
    }
    if (elements.includes('glass panels') || elements.includes('materials')) {
      intents.push('material_selection');
    }
    if (elements.includes('terrain') || elements.includes('drainage')) {
      intents.push('site_planning');
    }

    return intents;
  }

  generateContextOptions(imageData, imageIndex) {
    const type = this.detectImageType(imageData, imageIndex);
    const intents = this.predictUserIntent(imageData);
    const options = [];

    // Base options that change per image
    if (type === 'architectural') {
      if (imageIndex % 2 === 0) {
        options.push({
          id: 'structure',
          icon: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
          tooltip: 'Structural Analysis',
          action: 'analyzeStructure'
        });

        options.push({
          id: 'joints',
          icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><line x1="10" y1="6.5" x2="14" y2="6.5"/><line x1="10" y1="17.5" x2="14" y2="17.5"/><line x1="6.5" y1="10" x2="6.5" y2="14"/><line x1="17.5" y1="10" x2="17.5" y2="14"/>',
          tooltip: 'Joint Details',
          action: 'showJoints'
        });
      } else {
        options.push({
          id: 'foundation',
          icon: '<rect x="3" y="16" width="18" height="5"/><path d="M12 16v-5"/><path d="M8 16v-3"/><path d="M16 16v-3"/>',
          tooltip: 'Foundation Details',
          action: 'showFoundation'
        });
      }

      options.push({
        id: 'materials',
        icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/>',
        tooltip: 'Material Options',
        action: 'selectMaterials'
      });

      options.push({
        id: 'energy',
        icon: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
        tooltip: 'Energy Analysis',
        action: 'analyzeEnergy'
      });
    } else if (type === 'landscape') {
      options.push({
        id: 'plants',
        icon: '<path d="M7 20h10"/><path d="M10 20c0-4-1-8 2-10"/><path d="M14 20c0-4 1-8-2-10"/><circle cx="12" cy="8" r="3"/>',
        tooltip: 'Plant Selection',
        action: 'selectPlants'
      });

      options.push({
        id: 'irrigation',
        icon: '<path d="M12 2v6m0 4v6m0 4v2"/><circle cx="12" cy="12" r="4"/>',
        tooltip: 'Irrigation Planning',
        action: 'planIrrigation'
      });

      options.push({
        id: 'grading',
        icon: '<path d="M3 21l6-6m0 6l6-6m0 6l6-6"/>',
        tooltip: 'Site Grading',
        action: 'showGrading'
      });
    } else if (type === 'technical') {
      options.push({
        id: 'dimensions',
        icon: '<path d="M3 21l18 0"/><path d="M3 21l0 -3"/><path d="M21 21l0 -3"/><path d="M10 10l4 0"/><path d="M10 10l0 -2"/><path d="M14 10l0 -2"/>',
        tooltip: 'Dimensions',
        action: 'showDimensions'
      });

      options.push({
        id: 'assembly',
        icon: '<path d="M7 8h10l-1 8H8z"/><path d="M12 8V3"/><path d="M8 16l-3 3"/><path d="M16 16l3 3"/>',
        tooltip: 'Assembly Sequence',
        action: 'showAssembly'
      });
    } else if (type === 'interior') {
      options.push({
        id: 'furniture',
        icon: '<rect x="3" y="8" width="18" height="10"/><path d="M7 8V5"/><path d="M17 8V5"/>',
        tooltip: 'Furniture Layout',
        action: 'showFurniture'
      });

      options.push({
        id: 'finishes',
        icon: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/>',
        tooltip: 'Material Finishes',
        action: 'showFinishes'
      });
    }

    // Some images get lighting, some don't
    if ((imageIndex + type.length) % 3 === 0) {
      options.push({
        id: 'lighting',
        icon: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>',
        tooltip: 'Lighting Study',
        action: 'studyLighting'
      });
    }

    // Add any custom options for this image
    const customOpts = this.customOptions.get(imageIndex);
    if (customOpts) {
      options.push(...customOpts);
    }

    // Different AI suggestions per image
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

  addCustomOption(imageIndex, optionName) {
    const customOption = {
      id: `custom_${Date.now()}`,
      icon: '<circle cx="12" cy="12" r="9"/><text x="12" y="16" text-anchor="middle" font-size="12" fill="currentColor">' + optionName.charAt(0).toUpperCase() + '</text>',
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
      visuals: this.generateVisuals(contextId, analysis)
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
      'grading': 'Site Grading & Drainage'
    };

    if (contextId.startsWith('custom_')) {
      return 'Custom Analysis';
    }

    return titles[contextId] || 'Design Analysis';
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

  generateRecommendations(contextId, analysis, userProfile) {
    const recommendations = [];

    if (contextId === 'structure' && analysis.elements.includes('glass panels')) {
      recommendations.push({
        title: 'Reinforced Frame Required',
        description: 'Glass panels require additional structural support. Consider steel I-beams with 20% safety margin.',
        priority: 'high'
      });
    }

    if (contextId === 'materials' && userProfile.interests.includes('sustainability')) {
      recommendations.push({
        title: 'Sustainable Materials Available',
        description: 'Low-E glass coating reduces energy costs by 30%. Recycled steel frames available.',
        priority: 'medium'
      });
    }

    if (contextId === 'ai_suggest') {
      recommendations.push({
        title: 'Design Optimization Opportunity',
        description: 'Rotating structure 15° clockwise would increase natural light by 25% during winter months.',
        priority: 'medium'
      });

      recommendations.push({
        title: 'Cost Reduction Strategy',
        description: 'Using prefabricated modules could reduce construction time by 40% and costs by 20%.',
        priority: 'high'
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

    if (contextId === 'structure') {
      steps.push('1. Conduct soil analysis for foundation requirements');
      steps.push('2. Calculate wind load based on cliff exposure');
      steps.push('3. Submit structural plans for engineering review');
    } else if (contextId === 'materials') {
      steps.push('1. Request material samples for review');
      steps.push('2. Compare thermal performance specifications');
      steps.push('3. Get quotes from 3 suppliers');
    } else if (contextId === 'ai_suggest') {
      steps.push('1. Review AI optimization recommendations with team');
      steps.push('2. Run cost-benefit analysis on suggested changes');
      steps.push('3. Update design based on selected improvements');
    }

    return steps;
  }
}