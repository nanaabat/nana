// Image Generation Mode - Handles image grid, context options, and generation layout

// Smart Context Agent - Enhanced AI-powered context analysis
class ContextAgent {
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

    if ((imageIndex + type.length) % 3 === 0) {
      options.push({
        id: 'lighting',
        icon: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>',
        tooltip: 'Lighting Study',
        action: 'studyLighting'
      });
    }

    const customOpts = this.customOptions.get(imageIndex);
    if (customOpts) {
      options.push(...customOpts);
    }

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
    const resources = [];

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

// Smart Layout Agent
class LayoutAgent {
  constructor() {
    this.lastCheck = Date.now();
    this.init();
  }

  init() {
    this.setVH();
    this.checkLayout();
    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', () => this.handleOrientationChange());
    setInterval(() => this.checkLayout(), 1000);
  }

  setVH() {
    const vh = window.innerHeight * 0.01;
    const vw = window.innerWidth * 0.01;
    document.documentElement.style.setProperty('--vh', vh + 'px');
    document.documentElement.style.setProperty('--vw', vw + 'px');
  }

  handleResize() {
    this.setVH();
    this.checkLayout();
  }

  handleOrientationChange() {
    setTimeout(() => {
      this.setVH();
      this.checkLayout();
    }, 100);
  }

  checkLayout() {
    if (Date.now() - this.lastCheck < 100) return;
    this.lastCheck = Date.now();

    const isGeneration = document.getElementById('appRoot').classList.contains('layout--design');
    if (!isGeneration) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const aspectRatio = vw / vh;

    if (aspectRatio < 0.6) {
      this.fixNarrowPortrait();
    } else if (aspectRatio > 2) {
      this.fixWideLandscape();
    }

    this.fixOverlaps();
  }

  fixNarrowPortrait() {
    const container = document.querySelector('.generation-container');
    const imagePanel = document.getElementById('imagePanel');
    const searchArea = document.getElementById('searchArea');

    if (!container || !imagePanel) return;

    const vw = window.innerWidth;
    if (vw < 380) {
      imagePanel.style.maxWidth = `${Math.min(vw - 120, 320)}px`;
      if (searchArea) {
        searchArea.style.maxWidth = `${vw - 40}px`;
      }
    } else if (vw >= 380 && vw < 768) {
      imagePanel.style.maxWidth = '';
      if (searchArea) {
        searchArea.style.maxWidth = '';
      }
    } else {
      imagePanel.style.maxWidth = '';
      if (searchArea) {
        searchArea.style.maxWidth = '';
      }
    }
  }

  fixWideLandscape() {
    const imagePanel = document.getElementById('imagePanel');
    if (imagePanel) {
      imagePanel.style.maxWidth = '400px';
    }
  }

  fixPortraitLayout() {
    const isPortrait = window.innerHeight > window.innerWidth;
    if (!isPortrait) return;

    const container = document.querySelector('.generation-container');
    const imageArea = document.querySelector('.image-area');
    const searchWrapper = document.getElementById('searchWrapper');
    const imagePanel = document.getElementById('imagePanel');

    if (container && imageArea && searchWrapper) {
      const availableHeight = window.innerHeight;
      const searchHeight = searchWrapper.offsetHeight || 120;
      const remainingHeight = availableHeight - searchHeight - 100;

      const screenWidth = window.innerWidth;
      if (screenWidth > 768) {
        container.style.alignItems = 'center';
        imageArea.style.maxWidth = 'min(75vw, 500px)';
        if (imagePanel) {
          imagePanel.style.maxWidth = 'min(60vw, 480px)';
          imagePanel.style.margin = '0 auto';
        }
      } else if (screenWidth > 480) {
        container.style.alignItems = 'center';
        imageArea.style.maxWidth = 'min(85vw, 450px)';
        if (imagePanel) {
          imagePanel.style.maxWidth = 'min(70vw, 400px)';
          imagePanel.style.margin = '0 auto';
        }
      }

      if (remainingHeight < 300) {
        container.style.overflowY = 'auto';
        imageArea.style.marginTop = '20px';
      } else {
        container.style.overflowY = 'auto';
        imageArea.style.marginTop = '0';
      }
    }
  }

  fixOverlaps() {
    const imagePanel = document.getElementById('imagePanel');
    const contextBar = document.getElementById('contextOptionBar');
    const imageBar = document.querySelector('.image-option-bar');
    const searchArea = document.getElementById('searchArea');

    if (!imagePanel || !searchArea) return;

    const imageBounds = imagePanel.getBoundingClientRect();
    const searchBounds = searchArea.getBoundingClientRect();

    if (contextBar) {
      const contextBounds = contextBar.getBoundingClientRect();
      if (contextBounds.right > searchBounds.left && contextBounds.left < searchBounds.right) {
        document.documentElement.style.setProperty('--option-icon-offset', '30px');
      }
    }

    if (imageBar) {
      const imageBounds = imageBar.getBoundingClientRect();
      if (imageBounds.left < searchBounds.right && imageBounds.right > searchBounds.left) {
        document.documentElement.style.setProperty('--option-icon-offset', '30px');
      }
    }
  }
}

// Initialize agents
const layoutAgent = new LayoutAgent();
const contextAgent = new ContextAgent();
window.layoutAgent = layoutAgent;
window.contextAgent = contextAgent;

// Generation-specific variables
let columns = 1;
let currentImageIndex = 0;
let activeContextOption = null;

// Mock data with AI-generated context
const mockImages = [];
for (let i = 0; i < 14; i++) {
  mockImages.push({
    text: i === 0 ? 'Greenhouse on a cliff — Modern glass structure' : `Generated image ${i + 1} — greenhouse variant`,
    contextOptions: null
  });
}


// Launch different layouts based on mode
function launchGeneration() {
  const query = searchInput.value.trim();
  const hasImages = uploadedImages.length > 0;

  if (!query && !hasImages) return;

  if (searchMode === 'generate') {
    launchGenerateLayout(query);
  } else if (searchMode === 'search') {
    launchSearchLayout(query);
  } else if (searchMode === 'agent') {
    launchAgentLayout(query);
  }
}

// Generation-specific functions
function launchGenerateLayout(query) {
  try {
    if (query != null && query !== '') addToHistory(query);
    saveHistoryToStorage();
  } catch (e) { console.warn('History issue:', e); }

  if (window.searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  if (Array.isArray(window.uploadedImages)) {
    uploadedImages.length = 0;
  }
  if (typeof updateUploadedImagesDisplay === 'function') updateUploadedImagesDisplay?.();
  if (typeof updateWordCounter === 'function') updateWordCounter?.();

  const root = window.appRoot || document.getElementById('appRoot');
  if (root) {
    root.classList.add('layout--design');
    root.classList.remove('layout--search', 'layout--agent');
  }

  const area = window.searchArea || document.getElementById('searchArea');
  const wrapper = window.searchWrapper || document.getElementById('searchWrapper');
  if (!area) {
    console.warn('launchGenerateLayout: #searchArea not found');
    return;
  }

  let contextInfoPanel = document.getElementById('contextInfoPanel');
  if (!contextInfoPanel) {
    contextInfoPanel = document.createElement('div');
    contextInfoPanel.className = 'context-info-panel';
    contextInfoPanel.id = 'contextInfoPanel';
  }

  let historyPlatform = document.getElementById('historyPlatform');
  if (!historyPlatform) {
    historyPlatform = document.createElement('div');
    historyPlatform.className = 'history-platform active';
    historyPlatform.id = 'historyPlatform';
  }
  historyPlatform.classList.toggle('collapsed', window.innerWidth < 380);

  historyPlatform.innerHTML = `
    <div class="history-header">
      <div class="history-title" onclick="toggleHistory()">Recent Generations</div>
      <div class="history-clear" onclick="clearHistory()">Clear</div>
    </div>
    <div class="history-items"></div>
  `;

  let contentArea = document.getElementById('generationContent');
  if (!contentArea) {
    contentArea = document.createElement('div');
    contentArea.className = 'generation-content';
    contentArea.id = 'generationContent';
  }

  if (wrapper) wrapper.classList.add('docked');

  area.innerHTML = '';
  area.appendChild(contextInfoPanel);
  if (wrapper) area.appendChild(wrapper);
  area.appendChild(historyPlatform);
  area.appendChild(contentArea);

  if (typeof updateHistoryDisplay === 'function') updateHistoryDisplay?.();
  if (typeof fillGrid === 'function') fillGrid?.();
  if (typeof setColumns === 'function') setColumns?.(1);

  let imgScroll = window.imageScroll || document.getElementById('imageScroll');
  if (imgScroll) {
    imgScroll.tabIndex = 0;
    imgScroll.focus({ preventScroll: false });
    imgScroll.scrollTop = 0;
  } else {
    console.info('launchGenerateLayout: imageScroll not found. Skipping focus.');
  }

  window.currentImageIndex = 0;
  if (typeof updateContextOptions === 'function') updateContextOptions?.();

  if (typeof autoResizeTextarea === 'function') autoResizeTextarea?.();
  if (typeof updateWordCounter === 'function') updateWordCounter?.();
  if (typeof updateActionButton === 'function') updateActionButton?.();

  const runLayoutFixes = () => {
    if (window.layoutAgent && typeof window.layoutAgent.checkLayout === 'function') {
      window.layoutAgent.checkLayout();
      if (typeof window.layoutAgent.fixPortraitLayout === 'function') {
        window.layoutAgent.fixPortraitLayout();
      }
    }
  };
  requestAnimationFrame(() => {
    runLayoutFixes();
    setTimeout(runLayoutFixes, 200);
  });
}

function showContextInfo(contextId) {
  const currentImage = mockImages[currentImageIndex];
  const smartContent = contextAgent.getSmartContent(contextId, currentImage);

  let infoPanel = document.getElementById('contextInfoPanel');
  if (!infoPanel) return;

  const visualsHtml = smartContent.visuals && smartContent.visuals.length > 0 ? smartContent.visuals.map(visual => `
    <div class="structural-diagram">
      <div class="diagram-label">${visual.title}</div>
      <div style="text-align:center;color:#666;">
        <svg viewBox="0 0 200 150" style="width:100%;max-width:300px;height:auto;">
          ${visual.type === 'axon' ? `
            <!-- Axonometric structural diagram -->
            <rect x="30" y="40" width="60" height="80" fill="none" stroke="#666" stroke-width="1.5"/>
            <rect x="50" y="20" width="60" height="80" fill="none" stroke="#666" stroke-width="1.5"/>
            <line x1="30" y1="40" x2="50" y2="20" stroke="#666" stroke-width="1.5"/>
            <line x1="90" y1="40" x2="110" y2="20" stroke="#666" stroke-width="1.5"/>
            <line x1="30" y1="120" x2="50" y2="100" stroke="#666" stroke-width="1.5"/>
            <line x1="90" y1="120" x2="110" y2="100" stroke="#666" stroke-width="1.5"/>
            <line x1="50" y1="20" x2="110" y2="20" stroke="#888" stroke-width="2"/>
            <line x1="50" y1="60" x2="110" y2="60" stroke="#888" stroke-width="2"/>
            <line x1="50" y1="100" x2="110" y2="100" stroke="#888" stroke-width="2"/>
            <rect x="48" y="18" width="4" height="84" fill="#555"/>
            <rect x="108" y="18" width="4" height="84" fill="#555"/>
            <rect x="78" y="18" width="4" height="84" fill="#555"/>
          ` : visual.type === 'detail' ? `
            <!-- Connection detail -->
            <rect x="60" y="30" width="80" height="10" fill="#555"/>
            <rect x="95" y="40" width="10" height="70" fill="#555"/>
            <circle cx="100" cy="50" r="3" fill="#333"/>
            <circle cx="100" cy="65" r="3" fill="#333"/>
            <circle cx="100" cy="80" r="3" fill="#333"/>
            <circle cx="100" cy="95" r="3" fill="#333"/>
            <path d="M85 40 L95 45 L95 40 Z" fill="#777"/>
            <path d="M115 40 L105 45 L105 40 Z" fill="#777"/>
            <text x="100" y="125" text-anchor="middle" font-size="10" fill="#999">M20 Bolts</text>
          ` : visual.type === 'section' ? `
            <!-- Foundation section -->
            <rect x="40" y="80" width="120" height="40" fill="#444"/>
            <rect x="50" y="70" width="100" height="10" fill="#666"/>
            <rect x="70" y="50" width="60" height="20" fill="#777"/>
            <pattern id="hatch" patternUnits="userSpaceOnUse" width="4" height="4">
              <path d="M0,4 L4,0" stroke="#333" stroke-width="0.5"/>
            </pattern>
            <rect x="40" y="120" width="120" height="20" fill="url(#hatch)"/>
            <text x="100" y="135" text-anchor="middle" font-size="10" fill="#999">Compacted Fill</text>
          ` : `
            <!-- Generic placeholder -->
            <rect x="50" y="40" width="100" height="70" fill="none" stroke="#666" stroke-dasharray="5,5"/>
            <text x="100" y="80" text-anchor="middle" font-size="12" fill="#666">Technical Drawing</text>
          `}
        </svg>
        <p style="font-size:11px;margin-top:8px;color:#888;">${visual.description}</p>
      </div>
    </div>
  `).join('') : '';

  const recommendationsHtml = smartContent.recommendations.map(rec => `
    <div style="background:#1a1a1a;padding:12px;border-radius:8px;margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="color:#fff;font-size:13px;">${rec.title}</strong>
        <span style="background:${rec.priority === 'high' ? '#ff4444' : '#ffa500'};color:#fff;padding:2px 6px;border-radius:4px;font-size:10px;">${rec.priority}</span>
      </div>
      <p style="color:#999;font-size:12px;margin:0;">${rec.description}</p>
    </div>
  `).join('');

  const resourcesHtml = smartContent.resources.map(res => `
    <div class="context-item">
      <div class="context-item-image">
        <div style="background:#3a3a3a;width:100%;height:100%;display:flex;align-items:center;justify-content:center;">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#666" stroke-width="1.5">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <line x1="9" y1="3" x2="9" y2="21"/>
            <line x1="15" y1="3" x2="15" y2="21"/>
          </svg>
        </div>
      </div>
      <div class="context-item-name">${res.name}</div>
      <div class="context-item-vendor">${res.vendor}</div>
      <div style="font-size:11px;color:#4a4af0;margin-top:4px;">${res.price}</div>
      <div style="font-size:10px;color:#666;">${res.leadTime}</div>
      <button class="context-item-action">Add to Project</button>
    </div>
  `).join('');

  const nextStepsHtml = smartContent.nextSteps.map(step => `
    <div style="padding:8px;background:#1a1a1a;border-left:3px solid #4a4af0;margin-bottom:6px;border-radius:4px;">
      <span style="font-size:12px;color:#ccc;">${step}</span>
    </div>
  `).join('');

  infoPanel.innerHTML = `
    <div class="context-info-content">
      <div class="context-info-header">
        <div class="context-info-title">${smartContent.title}</div>
        <button class="context-close-btn" onclick="hideContextInfo()">×</button>
      </div>
      
      ${visualsHtml ? `
        <div style="margin-bottom:16px;">
          ${visualsHtml}
        </div>
      ` : ''}
      
      ${recommendationsHtml ? `
        <div style="margin-bottom:12px;">
          <h4 style="font-size:14px;color:#999;margin-bottom:8px;">AI Recommendations</h4>
          ${recommendationsHtml}
        </div>
      ` : ''}
      
      ${resourcesHtml ? `
        <div style="margin-bottom:12px;">
          <h4 style="font-size:14px;color:#999;margin-bottom:8px;">Available Resources</h4>
          <div class="context-related-items">
            ${resourcesHtml}
          </div>
        </div>
      ` : ''}
      
      ${nextStepsHtml ? `
        <div>
          <h4 style="font-size:14px;color:#999;margin-bottom:8px;">Suggested Next Steps</h4>
          ${nextStepsHtml}
        </div>
      ` : ''}
    </div>
  `;

  infoPanel.classList.add('active');
  activeContextOption = contextId;

  infoPanel.querySelectorAll('.context-item-action').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.target.textContent = 'Added ✔';
      e.target.style.background = '#4a4af0';
      setTimeout(() => {
        e.target.textContent = 'Add to Project';
        e.target.style.background = '#2a2a2a';
      }, 2000);
    });
  });
}

function hideContextInfo() {
  const infoPanel = document.getElementById('contextInfoPanel');
  if (infoPanel) {
    infoPanel.classList.remove('active');
    activeContextOption = null;

    document.querySelectorAll('.context-option-icon').forEach(btn => {
      btn.classList.remove('active');
    });
  }
}

function updateContextOptions() {
  const contextOptionBar = document.getElementById('contextOptionBar');
  if (!contextOptionBar) return;

  contextOptionBar.innerHTML = '';
  const currentImage = mockImages[currentImageIndex];

  if (currentImage) {
    const newOptions = contextAgent.generateContextOptions(currentImage, currentImageIndex);
    currentImage.contextOptions = newOptions;

    if (currentImage.contextOptions) {
      currentImage.contextOptions.forEach(option => {
        const btn = document.createElement('button');
        btn.className = 'context-option-icon';
        btn.setAttribute('data-tooltip', option.tooltip);
        btn.setAttribute('aria-label', option.tooltip);
        btn.setAttribute('data-context-id', option.id);
        btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;

        if (activeContextOption === option.id) {
          btn.classList.add('active');
        }

        btn.addEventListener('click', () => {
          if (activeContextOption === option.id) {
            hideContextInfo();
          } else {
            document.querySelectorAll('.context-option-icon').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            showContextInfo(option.id);
          }
        });

        contextOptionBar.appendChild(btn);
      });

      const addBtn = document.createElement('button');
      addBtn.className = 'add-context-option';
      addBtn.setAttribute('data-tooltip', 'Add Custom Option');
      addBtn.setAttribute('aria-label', 'Add Custom Option');
      addBtn.innerHTML = `
        <svg viewBox="0 0 24 24">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      `;

      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showCustomOptionInput();
      });

      contextOptionBar.appendChild(addBtn);
    }
  }

  initTooltips();
}

function updateCurrentImage() {
  const imageScroll = document.getElementById('imageScroll');
  const imageGrid = document.getElementById('imageGrid');
  if (!imageScroll || !imageGrid) return;

  const scrollTop = imageScroll.scrollTop;
  const scrollHeight = imageScroll.scrollHeight;
  const clientHeight = imageScroll.clientHeight;
  const isPortrait = window.innerHeight > window.innerWidth;

  if (isPortrait && columns === 1) {
    const totalCards = mockImages.length;
    const scrollPercentage = scrollTop / Math.max(1, scrollHeight - clientHeight);
    currentImageIndex = Math.round(scrollPercentage * (totalCards - 1));
  } else {
    const cards = imageGrid.querySelectorAll('.img-card');
    if (cards.length > 0) {
      const firstCardHeight = cards[0].offsetHeight;
      const rowHeight = firstCardHeight + 10;
      const currentRow = Math.floor(scrollTop / rowHeight);
      currentImageIndex = Math.min(currentRow * columns, mockImages.length - 1);
    }
  }

  currentImageIndex = Math.max(0, Math.min(currentImageIndex, mockImages.length - 1));
  updateContextOptions();
}

function fillGrid() {
  const imageGrid = document.getElementById('imageGrid');
  if (!imageGrid) return;

  imageGrid.innerHTML = '';

  mockImages.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.textContent = item.text;
    card.setAttribute('data-index', index);

    card.addEventListener('click', () => {
      currentImageIndex = index;
      updateContextOptions();
    });

    imageGrid.appendChild(card);
  });
}

function setColumns(n) {
  columns = Math.max(1, Math.min(4, n));
  const imageGrid = document.getElementById('imageGrid');
  if (imageGrid) {
    imageGrid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
  }

  const colMinus = document.getElementById('colMinus');
  const colPlus = document.getElementById('colPlus');

  if (colMinus) {
    colMinus.disabled = columns === 1;
    colMinus.style.opacity = columns === 1 ? '0.3' : '1';
  }

  if (colPlus) {
    colPlus.disabled = columns === 4;
    colPlus.style.opacity = columns === 4 ? '0.3' : '1';
  }
}

/*function setColumns(n) {
  columns = Math.max(1, Math.min(4, n));
  imageGrid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
  colMinus.disabled = columns === 1;
  colMinus.style.opacity = columns === 1 ? '0.3' : '1';
  colPlus.disabled = columns === 4;
  colPlus.style.opacity = columns === 4 ? '0.3' : '1';
}*/

// Custom option input
function createCustomOptionElements() {
  const overlay = document.createElement('div');
  overlay.className = 'custom-option-overlay';
  overlay.id = 'customOptionOverlay';

  const input = document.createElement('input');
  input.className = 'custom-option-input';
  input.id = 'customOptionInput';
  input.type = 'text';
  input.placeholder = 'Enter custom option name...';

  document.body.appendChild(overlay);
  document.body.appendChild(input);

  overlay.addEventListener('click', hideCustomOptionInput);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const optionName = input.value.trim();
      if (optionName) {
        contextAgent.addCustomOption(currentImageIndex, optionName);
        updateContextOptions();
        hideCustomOptionInput();
      }
    } else if (e.key === 'Escape') {
      hideCustomOptionInput();
    }
  });
}

function showCustomOptionInput() {
  const overlay = document.getElementById('customOptionOverlay');
  const input = document.getElementById('customOptionInput');
  if (overlay && input) {
    overlay.classList.add('active');
    input.classList.add('active');
    input.value = '';
    input.focus();
  }
}

function hideCustomOptionInput() {
  const overlay = document.getElementById('customOptionOverlay');
  const input = document.getElementById('customOptionInput');
  if (overlay && input) {
    overlay.classList.remove('active');
    input.classList.remove('active');
  }
}

// Image Info Modal
function showImageInfo() {
  const modal = document.createElement('div');
  modal.className = 'info-modal active';
  modal.innerHTML = `
    <div class="info-content">
      <h2 class="info-title">Image Information</h2>
      <div class="info-details">
        <div class="info-row">
          <span class="info-label">Type</span>
          <span class="info-value">AI Generated</span>
        </div>
        <div class="info-row">
          <span class="info-label">Prompt</span>
          <span class="info-value">${mockImages[currentImageIndex].text}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Model</span>
          <span class="info-value">ESI Design Engine v2.0</span>
        </div>
        <div class="info-row">
          <span class="info-label">Resolution</span>
          <span class="info-value">1024 × 1280px</span>
        </div>
        <div class="info-row">
          <span class="info-label">Created</span>
          <span class="info-value">${new Date().toLocaleDateString()}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Style</span>
          <span class="info-value">Architectural Visualization</span>
        </div>
      </div>
      <button class="info-close" onclick="this.closest('.info-modal').remove()">Close</button>
    </div>
  `;
  document.body.appendChild(modal);
}

// Share Modal
function showShareModal() {
  const modal = document.createElement('div');
  modal.className = 'share-modal active';
  modal.innerHTML = `
    <div class="share-content">
      <h2 class="share-title">Share Image</h2>
      <div class="share-options">
        <button class="share-btn twitter" onclick="shareOn('twitter')">
          <svg width="24" height="24" fill="currentColor" viewBox="0 0 24 24">
            <path d="M23.643 4.937c-.835.37-1.732.62-2.675.733.962-.576 1.7-1.49 2.048-2.578-.9.534-1.897.922-2.958 1.13-.85-.904-2.06-1.47-3.4-1.47-2.572 0-4.658 2.086-4.658 4.66 0 .364.042.718.12 1.06-3.873-.195-7.304-2.05-9.602-4.868-.4.69-.63 1.49-.63 2.342 0 1.616.823 3.043 2.072 3.878-.764-.025-1.482-.234-2.11-.583v.06c0 2.257 1.605 4.14 3.737 4.568-.392.106-.803.162-1.227.162-.3 0-.593-.028-.877-.082.593 1.85 2.313 3.198 4.352 3.234-1.595 1.25-3.604 1.995-5.786 1.995-.376 0-.747-.022-1.112-.065 2.062 1.323 4.51 2.093 7.14 2.093 8.57 0 13.255-7.098 13.255-13.254 0-.2-.005-.402-.014-.602.91-.658 1.7-1.477 2.323-2.41z"/>
          </svg>
          Twitter
        </button>
        <button class="share-btn facebook" onclick="shareOn('facebook')">
          <svg width="24" height="24" fill="currentColor" viewBox="0 0 24 24">
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
          </svg>
          Facebook
        </button>
        <button class="share-btn linkedin" onclick="shareOn('linkedin')">
          <svg width="24" height="24" fill="currentColor" viewBox="0 0 24 24">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
          </svg>
          LinkedIn
        </button>
        <button class="share-btn whatsapp" onclick="shareOn('whatsapp')">
          <svg width="24" height="24" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.149-.67.149-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
          </svg>
          WhatsApp
        </button>
        <button class="share-btn email" onclick="shareOn('email')">
          <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <rect x="2" y="4" width="20" height="16" rx="2"/>
            <path d="m22 7-10 5L2 7"/>
          </svg>
          Email
        </button>
        <button class="share-btn copy" onclick="copyLink()">
          <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          Copy Link
        </button>
      </div>
      <button class="share-close" onclick="this.closest('.share-modal').remove()">Close</button>
    </div>
  `;
  document.body.appendChild(modal);
}

function shareOn(platform) {
  const url = window.location.href;
  const text = `Check out this design: ${mockImages[currentImageIndex].text}`;
  let shareUrl = '';

  switch (platform) {
    case 'twitter':
      shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
      break;
    case 'facebook':
      shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
      break;
    case 'linkedin':
      shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
      break;
    case 'whatsapp':
      shareUrl = `https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`;
      break;
    case 'email':
      shareUrl = `mailto:?subject=${encodeURIComponent('Check out this design')}&body=${encodeURIComponent(text + '\n\n' + url)}`;
      break;
  }

  if (shareUrl) window.open(shareUrl, '_blank');
}

function copyLink() {
  navigator.clipboard.writeText(window.location.href);
  alert('Link copied to clipboard!');
}

// Auto Enhance
function enhanceImage() {
  const btn = document.getElementById('optEnhance');
  btn.style.background = '#4a4af0';
  btn.innerHTML = '<svg class="spin" viewBox="0 0 24 24"><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/><path d="M9 12l2 2 4-4" stroke="#fff" fill="none"/></svg>';

  setTimeout(() => {
    btn.style.background = '';
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M3 12h3M18 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/></svg>';
    alert('Image enhanced successfully!');
  }, 2000);
}

// Download Image
function downloadImage() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d8d2d2';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#6c6767';
  ctx.font = '32px Inter';
  ctx.textAlign = 'center';
  ctx.fillText(mockImages[currentImageIndex].text, canvas.width / 2, canvas.height / 2);

  canvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `esi-design-${currentImageIndex + 1}.png`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

// Generate Variations
function generateVariations() {
  alert('Generating variations... This would create 4 new variations of the current image.');
}

// Initialize generation event listeners
function initGenerationListeners() {
  const imageScroll = document.getElementById('imageScroll');
  const colMinus = document.getElementById('colMinus');
  const colPlus = document.getElementById('colPlus');
  const imageGrid = document.getElementById('imageGrid');

  // Scroll listener
  imageScroll?.addEventListener('scroll', updateCurrentImage);

  // Smooth scroll
  imageScroll?.addEventListener('wheel', e => {
    e.preventDefault();
    const isPortrait = window.innerHeight > window.innerWidth;
    if (isPortrait && columns === 1) {
      const scrollAmount = e.deltaY > 0 ? imageScroll.clientHeight : -imageScroll.clientHeight;
      imageScroll.scrollBy({ top: scrollAmount, behavior: 'smooth' });
    } else {
      imageScroll.scrollBy({ top: e.deltaY, behavior: 'smooth' });
    }
  }, { passive: false });

  // Column controls
  colMinus?.addEventListener('click', () => {
    setColumns(columns - 1);
    fillGrid();
    if (imageGrid) {
      imageGrid.style.transition = 'grid-template-columns 0.3s ease';
      setTimeout(() => imageGrid.style.transition = '', 300);
    }
  });

  colPlus?.addEventListener('click', () => {
    setColumns(columns + 1);
    fillGrid();
    if (imageGrid) {
      imageGrid.style.transition = 'grid-template-columns 0.3s ease';
      setTimeout(() => imageGrid.style.transition = '', 300);
    }
  });

  // Touch pinch zoom
  let pinchStartDist = null;

  imageScroll?.addEventListener('touchstart', e => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDist = Math.hypot(dx, dy);
    }
  }, { passive: true });

  imageScroll?.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && pinchStartDist) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const delta = dist - pinchStartDist;
      if (Math.abs(delta) > 40) {
        if (delta > 0) {
          setColumns(columns + 1);
        } else {
          setColumns(columns - 1);
        }
        fillGrid();
        pinchStartDist = dist;
      }
    }
  }, { passive: true });

  imageScroll?.addEventListener('touchend', () => {
    pinchStartDist = null;
  });

  // Image option handlers
  document.getElementById('optInfo')?.addEventListener('click', showImageInfo);
  document.getElementById('optShare')?.addEventListener('click', showShareModal);
  document.getElementById('optEnhance')?.addEventListener('click', enhanceImage);
  document.getElementById('optDownload')?.addEventListener('click', downloadImage);
  document.getElementById('optVariations')?.addEventListener('click', generateVariations);
}


// Column controls
colMinus.addEventListener('click', () => {
  setColumns(columns - 1);
  fillGrid();
  imageGrid.style.transition = 'grid-template-columns 0.3s ease';
  setTimeout(() => imageGrid.style.transition = '', 300);
});

colPlus.addEventListener('click', () => {
  setColumns(columns + 1);
  fillGrid();
  imageGrid.style.transition = 'grid-template-columns 0.3s ease';
  setTimeout(() => imageGrid.style.transition = '', 300);
});

// Touch pinch zoom
let pinchStartDist = null;

imageScroll.addEventListener('touchstart', e => {
  if (e.touches.length === 2) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchStartDist = Math.hypot(dx, dy);
  }
}, { passive: true });

imageScroll.addEventListener('touchmove', e => {
  if (e.touches.length === 2 && pinchStartDist) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    const delta = dist - pinchStartDist;
    if (Math.abs(delta) > 40) {
      if (delta > 0) {
        setColumns(columns + 1);
      } else {
        setColumns(columns - 1);
      }
      fillGrid();
      pinchStartDist = dist;
    }
  }
}, { passive: true });

imageScroll.addEventListener('touchend', () => {
  pinchStartDist = null;
});

// egyir hook
optEdit.addEventListener('click', () => { openEgyir(); });

// Add other image option handlers
document.getElementById('optInfo').addEventListener('click', showImageInfo);
document.getElementById('optShare').addEventListener('click', showShareModal);
document.getElementById('optEnhance').addEventListener('click', enhanceImage);
document.getElementById('optDownload').addEventListener('click', downloadImage);
document.getElementById('optVariations').addEventListener('click', generateVariations);





function backToSearch() {
  appRoot.classList.remove('layout--design');
  searchWrapper.classList.remove('docked');
  searchBubble.classList.remove('expanded');
  document.querySelector('.main-container').appendChild(searchWrapper);
  searchInput.value = '';
  searchInput.style.height = 'auto';
  uploadedImages = [];
  updateUploadedImagesDisplay();
  updateActionButton();
  updateWordCounter();
  hideContextInfo();
}





// Create custom option elements on load
createCustomOptionElements();

// Initialize generation listeners
initGenerationListeners();

// Make functions globally accessible
window.hideContextInfo = hideContextInfo;