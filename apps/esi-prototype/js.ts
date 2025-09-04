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
          // Different for each architectural image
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
        
        // Build smart recommendations with enhanced visuals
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
        
        // Handle custom options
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
        // Throttle checks
        if (Date.now() - this.lastCheck < 100) return;
        this.lastCheck = Date.now();
        
        const isGeneration = document.getElementById('appRoot').classList.contains('layout--design');
        if (!isGeneration) return;
        
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const aspectRatio = vw / vh;
        
        // Detect problematic layouts
        if (aspectRatio < 0.6) {
          // Very narrow portrait
          this.fixNarrowPortrait();
        } else if (aspectRatio > 2) {
          // Very wide landscape
          this.fixWideLandscape();
        }
        
        // Check for overlapping elements
        this.fixOverlaps();
      }
      
      fixNarrowPortrait() {
        const container = document.querySelector('.generation-container');
        const imagePanel = document.getElementById('imagePanel');
        const searchArea = document.getElementById('searchArea');
        
        if (!container || !imagePanel) return;
        
        // Only adjust for very narrow screens (phones)
        const vw = window.innerWidth;
        if (vw < 380) {
          imagePanel.style.maxWidth = `${Math.min(vw - 120, 320)}px`;
          if (searchArea) {
            searchArea.style.maxWidth = `${vw - 40}px`;
          }
        } else if (vw >= 380 && vw < 768) {
          // Reset styles for medium portrait screens
          imagePanel.style.maxWidth = '';
          if (searchArea) {
            searchArea.style.maxWidth = '';
          }
        } else {
          // Reset styles for wide portrait screens (tablets)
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
          // Ensure proper spacing
          const availableHeight = window.innerHeight;
          const searchHeight = searchWrapper.offsetHeight || 120;
          const remainingHeight = availableHeight - searchHeight - 100;
          
          // For wider portrait screens (tablets), ensure proper centering
          const screenWidth = window.innerWidth;
          if (screenWidth > 768) {
            // Tablet portrait mode
            container.style.alignItems = 'center';
            imageArea.style.maxWidth = 'min(75vw, 500px)';
            if (imagePanel) {
              imagePanel.style.maxWidth = 'min(60vw, 480px)';
              imagePanel.style.margin = '0 auto';
            }
          } else if (screenWidth > 480) {
            // Medium portrait screens
            container.style.alignItems = 'center';
            imageArea.style.maxWidth = 'min(85vw, 450px)';
            if (imagePanel) {
              imagePanel.style.maxWidth = 'min(70vw, 400px)';
              imagePanel.style.margin = '0 auto';
            }
          }
          
          if (remainingHeight < 300) {
            // Not enough space - make scrollable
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
        
        // Check for horizontal overlap
        if (contextBar) {
          const contextBounds = contextBar.getBoundingClientRect();
          if (contextBounds.right > searchBounds.left && contextBounds.left < searchBounds.right) {
            // Overlap detected - reduce icon offset
            document.documentElement.style.setProperty('--option-icon-offset', '30px');
          }
        }
        
        if (imageBar) {
          const imageBounds = imageBar.getBoundingClientRect();
          if (imageBounds.left < searchBounds.right && imageBounds.right > searchBounds.left) {
            // Overlap detected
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

    // DOM Elements
    const searchInput = document.getElementById('searchInput');
    const actionChip = document.getElementById('actionChip');
    const searchForm = document.getElementById('searchForm');
    const searchBubble = document.getElementById('searchBubble');
    const wordCounter = document.getElementById('wordCounter');
    const trail = document.getElementById('trail');
    const btnUpload = document.getElementById('btnUpload');
    const imagePicker = document.getElementById('imagePicker');
    const btnDictate = document.getElementById('btnDictate');
    const btnVoiceMode = document.getElementById('btnVoiceMode');
    const appRoot = document.getElementById('appRoot');
    const searchWrapper = document.getElementById('searchWrapper');
    const searchArea = document.getElementById('searchArea');
    const toolChip = document.getElementById('toolChip');
    const dropdown = document.getElementById('dropdownPanel');
    const moreBtn = document.getElementById('moreBtn');
    const column2 = document.getElementById('column2');
    const modeItems = document.querySelectorAll('.mode-item');
    const uploadedImagesContainer = document.getElementById('uploadedImagesContainer');
    const uploadMoreBtn = document.getElementById('uploadMoreBtn');
    const searchImagesInline = document.getElementById('searchImagesInline');
    const modeBtns = document.querySelectorAll('.mode-btn');
    const addPhotosBtn = document.getElementById('addPhotos');

    const imageGrid = document.getElementById('imageGrid');
    const imageScroll = document.getElementById('imageScroll');
    const colMinus = document.getElementById('colMinus');
    const colPlus = document.getElementById('colPlus');
    const optEdit = document.getElementById('optEdit');
    const contextOptionBar = document.getElementById('contextOptionBar');

    let currentMode = 'design';
    let searchMode = 'generate';
    let columns = 1;
    let currentImageIndex = 0;
    let uploadedImages = [];
    let historyItems = [];
    let activeContextOption = null;

    // Word limits
    const WORD_LIMIT_CIRCLE = 50;
    const WORD_LIMIT_DOCKED = 200;

    // Mock data with AI-generated context
    const mockImages = [];
    for(let i = 0; i < 14; i++) {
      mockImages.push({
        text: i === 0 ? 'Greenhouse on a cliff – Modern glass structure' : `Generated image ${i+1} – greenhouse variant`,
        contextOptions: null
      });
    }
    
    // Mock search results
    const mockSearchResults = [
      { title: 'Glass House by Philip Johnson', type: 'precedent', source: 'ArchDaily', image: true },
      { title: 'Modern Greenhouse Design', type: 'image', source: 'Pinterest', image: true },
      { title: 'Sustainable Glass Materials', type: 'material', source: 'Dezeen', image: false },
      { title: 'Cliff House by Modscape', type: 'precedent', source: 'ArchDaily', image: true },
      { title: 'Steel Frame Systems', type: 'material', source: 'Dezeen', image: false },
      { title: 'Garden Pavilion Concepts', type: 'image', source: 'Pinterest', image: true },
      { title: 'Structural Glass Solutions', type: 'material', source: 'Dezeen', image: false },
      { title: 'Fallingwater by Frank Lloyd Wright', type: 'precedent', source: 'ArchDaily', image: true }
    ];

    

    // Mode selector functionality
    modeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        searchMode = btn.dataset.searchMode;
        updatePlaceholder();
      });
    });
    
    function updatePlaceholder() {
      const placeholders = {
        'generate': 'Make anything...',
        'search': 'Find anything...',
        'agent': 'Ask anything...'
      };
      searchInput.placeholder = placeholders[searchMode] || 'Make anything...';
    }

    // Auto-resize textarea
    function autoResizeTextarea() {
      searchInput.style.height = 'auto';
      searchInput.style.height = searchInput.scrollHeight + 'px';
      
      const lines = searchInput.value.split('\n').length;
      const hasLongText = searchInput.value.length > 30;
      searchBubble.classList.toggle('expanded', lines > 1 || hasLongText);
      
      if(window.innerWidth <= 480 && searchInput.value.length > 0) {
        searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    function countWords(text) {
      return text.trim().split(/\s+/).filter(word => word.length > 0).length;
    }

    function updateWordCounter() {
      const isDocked = searchWrapper.classList.contains('docked');
      const limit = isDocked ? WORD_LIMIT_DOCKED : WORD_LIMIT_CIRCLE;
      const words = countWords(searchInput.value);
      
      wordCounter.textContent = `${words}/${limit}`;
      wordCounter.classList.toggle('warning', words > limit * 0.8);
      wordCounter.classList.toggle('show', words > 0);
      
      autoResizeTextarea();
    }

    function enforceWordLimit() {
      const isDocked = searchWrapper.classList.contains('docked');
      const limit = isDocked ? WORD_LIMIT_DOCKED : WORD_LIMIT_CIRCLE;
      const words = searchInput.value.trim().split(/\s+/);
      
      if(words.length > limit) {
        searchInput.value = words.slice(0, limit).join(' ');
        updateWordCounter();
      }
    }


    function switchMode(mode){
      if(mode !== 'design') return;
      currentMode = mode;
      modeItems.forEach(item=>{
        const icon = item.querySelector('.mode-icon');
        const m = item.dataset.mode;
        if(m === mode){ icon.classList.add('active'); icon.classList.remove('inactive'); }
        else { icon.classList.remove('active'); icon.classList.add('inactive'); }
      });
    }

    function updateActionButton() {
      const hasText = searchInput.value.trim().length > 0;
      const hasImages = uploadedImages.length > 0;
      const shouldShowAction = hasText || hasImages;
      const isDocked = searchWrapper.classList.contains('docked');
      
      if(isDocked) {
        trail.classList.remove('is-hidden');
        actionChip.classList.toggle('show', shouldShowAction);
      } else {
        actionChip.classList.toggle('show', shouldShowAction);
        trail.classList.toggle('is-hidden', shouldShowAction);
      }
    }

    // Handle image uploads
    function handleImageUpload(files) {
      for(let file of files) {
        if(!file.type.startsWith('image/')) continue;
        
        const reader = new FileReader();
        reader.onload = (e) => {
          uploadedImages.push({
            src: e.target.result,
            name: file.name
          });
          updateUploadedImagesDisplay();
        };
        reader.readAsDataURL(file);
      }
    }

    function updateUploadedImagesDisplay() {
      const existingThumbs = uploadedImagesContainer.querySelectorAll('.uploaded-thumb');
      existingThumbs.forEach(t => t.remove());
      
      uploadedImages.forEach((img, index) => {
        const thumb = document.createElement('div');
        thumb.className = 'uploaded-thumb';
        thumb.innerHTML = `
          <img src="${img.src}" alt="${img.name}">
          <button class="remove-btn" data-index="${index}">×</button>
        `;
        uploadedImagesContainer.insertBefore(thumb, uploadMoreBtn);
      });
      
      if(uploadedImages.length > 0) {
        uploadedImagesContainer.classList.add('has-images');
      } else {
        uploadedImagesContainer.classList.remove('has-images');
      }
      
      uploadedImagesContainer.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const index = parseInt(btn.dataset.index);
          uploadedImages.splice(index, 1);
          updateUploadedImagesDisplay();
          updateActionButton();
        });
      });
      
      updateInlineImages();
      updateActionButton();
    }
    
    function updateInlineImages() {
      if(!searchImagesInline) return;
      
      searchImagesInline.innerHTML = '';
      
      if(uploadedImages.length > 0) {
        searchImagesInline.classList.add('has-images');
        
        uploadedImages.forEach((img, index) => {
          const thumb = document.createElement('div');
          thumb.className = 'search-image-thumb';
          thumb.innerHTML = `
            <img src="${img.src}" alt="${img.name}">
            <button class="search-image-remove" data-index="${index}">×</button>
          `;
          searchImagesInline.appendChild(thumb);
        });
        
        searchImagesInline.querySelectorAll('.search-image-remove').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const index = parseInt(btn.dataset.index);
            uploadedImages.splice(index, 1);
            updateUploadedImagesDisplay();
          });
        });
      } else {
        searchImagesInline.classList.remove('has-images');
      }
    }

    // History management
    function loadHistoryFromStorage() {
      const stored = localStorage.getItem('esi_generation_history');
      if(stored) {
        try {
          const data = JSON.parse(stored);
          const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
          historyItems = data.filter(item => {
            const itemDate = new Date(item.date || Date.now()).getTime();
            return itemDate > oneMonthAgo;
          });
        } catch(e) {
          historyItems = [];
        }
      }
    }
    
    function saveHistoryToStorage() {
      try {
        localStorage.setItem('esi_generation_history', JSON.stringify(historyItems));
      } catch(e) {
        console.log('Could not save history');
      }
    }
    
    function addToHistory(query) {
      const timestamp = new Date();
      historyItems.unshift({
        text: query,
        time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        date: timestamp.toISOString(),
        images: [...uploadedImages]
      });
      
      if(historyItems.length > 50) historyItems = historyItems.slice(0, 50);
      updateHistoryDisplay();
      saveHistoryToStorage();
    }

    function updateHistoryDisplay() {
      let historyPlatform = document.getElementById('historyPlatform');
      if(!historyPlatform || historyItems.length === 0) return;
      
      const historyItemsContainer = historyPlatform.querySelector('.history-items');
      historyItemsContainer.innerHTML = '';
      
      historyItems.forEach((item, index) => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        
        let imagesHtml = '';
        if(item.images && item.images.length > 0) {
          imagesHtml = `<div class="history-item-images">
            ${item.images.slice(0, 3).map(img => 
              `<div class="history-item-image"><img src="${img.src}" alt="${img.name}"></div>`
            ).join('')}
            ${item.images.length > 3 ? `<div class="history-item-image" style="background:#333;color:#999;font-size:10px;display:flex;align-items:center;justify-content:center">+${item.images.length - 3}</div>` : ''}
          </div>`;
        }
        
        historyItem.innerHTML = `
          <div class="history-item-icon">
            ${item.images && item.images.length > 0 ? '🖼' : '💬'}
          </div>
          <div class="history-item-content">
            <div class="history-item-text">${item.text || 'Image generation'}</div>
            ${imagesHtml}
          </div>
          <div class="history-item-time">${item.time}</div>
        `;
        
        historyItem.addEventListener('click', () => {
          searchInput.value = item.text || '';
          uploadedImages = item.images ? [...item.images] : [];
          updateUploadedImagesDisplay();
          updateActionButton();
          autoResizeTextarea();
          updateWordCounter();
        });
        
        historyItemsContainer.appendChild(historyItem);
      });

      // Check if scrollable and add indicator
      setTimeout(() => {
        if(historyItemsContainer.scrollHeight > historyItemsContainer.clientHeight) {
          historyPlatform.classList.add('has-scroll');
        } else {
          historyPlatform.classList.remove('has-scroll');
        }
      }, 100);
    }



    
    function toggleHistory() {
      const historyPlatform = document.getElementById('historyPlatform');
      if(historyPlatform) {
        historyPlatform.classList.toggle('collapsed');
      }
    }




    // Separate history for search and generation
let searchHistory = [];
let generationHistory = historyItems; // Keep existing as generation history

// Search history functions
function loadSearchHistoryFromStorage() {
  const stored = localStorage.getItem('esi_search_history');
  if(stored) {
    try {
      const data = JSON.parse(stored);
      const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      searchHistory = data.filter(item => {
        const itemDate = new Date(item.date || Date.now()).getTime();
        return itemDate > oneMonthAgo;
      });
    } catch(e) {
      searchHistory = [];
    }
  }
}

function saveSearchHistoryToStorage() {
  try {
    localStorage.setItem('esi_search_history', JSON.stringify(searchHistory));
  } catch(e) {
    console.log('Could not save search history');
  }
}

function addToSearchHistory(query) {
  const timestamp = new Date();
  searchHistory.unshift({
    text: query,
    time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
    date: timestamp.toISOString(),
    mode: 'search'
  });
  
  if(searchHistory.length > 50) searchHistory = searchHistory.slice(0, 50);
  updateSearchHistoryDisplay();
  saveSearchHistoryToStorage();
}

function updateSearchHistoryDisplay() {
  const historyContainer = document.getElementById('searchHistoryItems');
  if(!historyContainer) return;
  
  historyContainer.innerHTML = '';
  
  searchHistory.forEach((item, index) => {
    const historyItem = document.createElement('div');
    historyItem.className = 'history-item';
    historyItem.innerHTML = `
      <div class="history-item-icon">🔍</div>
      <div class="history-item-content">
        <div class="history-item-text">${item.text}</div>
      </div>
      <div class="history-item-time">${item.time}</div>
    `;
    
    historyItem.addEventListener('click', () => {
      const searchInput = document.getElementById('searchQueryDocked');
      if(searchInput) {
        searchInput.value = item.text;
        initializeSearchWithAI(item.text);
      }
    });
    
    historyContainer.appendChild(historyItem);
  });
}

function clearSearchHistory() {
  searchHistory = [];
  updateSearchHistoryDisplay();
  saveSearchHistoryToStorage();
}

function toggleSearchHistory() {
  const platform = document.getElementById('searchHistoryPlatform');
  if(platform) {
    platform.classList.toggle('collapsed');
  }
}


       // Smart context panel with AI content and enhanced visuals
       function showContextInfo(contextId) {
      const currentImage = mockImages[currentImageIndex];
      const smartContent = contextAgent.getSmartContent(contextId, currentImage);
      
      let infoPanel = document.getElementById('contextInfoPanel');
      if(!infoPanel) return;
      
      // Build HTML for visuals (structural diagrams, etc.)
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
                <!-- Beams -->
                <line x1="50" y1="20" x2="110" y2="20" stroke="#888" stroke-width="2"/>
                <line x1="50" y1="60" x2="110" y2="60" stroke="#888" stroke-width="2"/>
                <line x1="50" y1="100" x2="110" y2="100" stroke="#888" stroke-width="2"/>
                <!-- Columns -->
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
      
      // Build HTML for recommendations
      const recommendationsHtml = smartContent.recommendations.map(rec => `
        <div style="background:#1a1a1a;padding:12px;border-radius:8px;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="color:#fff;font-size:13px;">${rec.title}</strong>
            <span style="background:${rec.priority === 'high' ? '#ff4444' : '#ffa500'};color:#fff;padding:2px 6px;border-radius:4px;font-size:10px;">${rec.priority}</span>
          </div>
          <p style="color:#999;font-size:12px;margin:0;">${rec.description}</p>
        </div>
      `).join('');
      
      // Build HTML for resources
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
      
      // Build HTML for next steps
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
      
      // Add event listeners to action buttons
      infoPanel.querySelectorAll('.context-item-action').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.target.textContent = 'Added ✓';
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
      if(infoPanel) {
        infoPanel.classList.remove('active');
        activeContextOption = null;
        
        // Remove active state from buttons
        document.querySelectorAll('.context-option-icon').forEach(btn => {
          btn.classList.remove('active');
        });
      }
    }
   // Update context options with AI analysis - now with add button
   function updateContextOptions() {
      contextOptionBar.innerHTML = '';
      const currentImage = mockImages[currentImageIndex];
      
      if(currentImage) {
        // Regenerate options for this specific image
        const newOptions = contextAgent.generateContextOptions(currentImage, currentImageIndex);
        currentImage.contextOptions = newOptions;
        
        if(currentImage.contextOptions) {
          currentImage.contextOptions.forEach(option => {
            const btn = document.createElement('button');
            btn.className = 'context-option-icon';
            btn.setAttribute('data-tooltip', option.tooltip);
            btn.setAttribute('aria-label', option.tooltip);
            btn.setAttribute('data-context-id', option.id);
            btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
            
            if(activeContextOption === option.id) {
              btn.classList.add('active');
            }
            
            btn.addEventListener('click', () => {
              if(activeContextOption === option.id) {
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
      
      // Re-initialize tooltips for new buttons
      initTooltips();
    }

  
    // Track scroll position
    function updateCurrentImage() {
      const scrollTop = imageScroll.scrollTop;
      const scrollHeight = imageScroll.scrollHeight;
      const clientHeight = imageScroll.clientHeight;
      const isPortrait = window.innerHeight > window.innerWidth;
      
      if(isPortrait && columns === 1) {
        const totalCards = mockImages.length;
        const scrollPercentage = scrollTop / Math.max(1, scrollHeight - clientHeight);
        currentImageIndex = Math.round(scrollPercentage * (totalCards - 1));
      } else {
        const cards = imageGrid.querySelectorAll('.img-card');
        if(cards.length > 0) {
          const firstCardHeight = cards[0].offsetHeight;
          const rowHeight = firstCardHeight + 10;
          const currentRow = Math.floor(scrollTop / rowHeight);
          currentImageIndex = Math.min(currentRow * columns, mockImages.length - 1);
        }
      }
      
      currentImageIndex = Math.max(0, Math.min(currentImageIndex, mockImages.length - 1));
      updateContextOptions();
    }

    function fillGrid(){
      imageGrid.innerHTML = '';
      
      mockImages.forEach((item, index)=>{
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
  
    function setColumns(n){
      // For swipe scroll, always use 1 column
      //columns = Math.max(1, Math.min(4, n));
      //imageGrid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
      
      //colMinus.disabled = true;
      //colPlus.disabled = true;
      //colMinus.style.opacity = '0.3';
      //colPlus.style.opacity = '0.3';
     columns = Math.max(1, Math.min(4, n));
      imageGrid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
      
      colMinus.disabled = columns === 1;
      colMinus.style.opacity = columns === 1 ? '0.3' : '1';
      colPlus.disabled = columns === 4;
      colPlus.style.opacity = columns === 4 ? '0.3' : '1';
    }
    
    function clearHistory() {
      historyItems = [];
      updateHistoryDisplay();
      saveHistoryToStorage();
    }

    // Launch different layouts based on mode
    function launchGeneration(){
      const query = searchInput.value.trim();
      const hasImages = uploadedImages.length > 0;
      
      if(!query && !hasImages) return;
      
      if(searchMode === 'generate') {
        launchGenerateLayout(query);
      } else if(searchMode === 'search') {
        launchSearchLayout(query);
      } else if(searchMode === 'agent') {
        launchAgentLayout(query);
      }
    }
    
    // v3 — safer and idempotent
function launchGenerateLayout(query) {
  // 1) History updates
  try {
    if (query != null && query !== '') addToHistory(query);
    saveHistoryToStorage();
  } catch(e){ console.warn('History issue:', e); }

  // 2) Reset input and uploads
  if (window.searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  if (Array.isArray(window.uploadedImages)) {
    uploadedImages.length = 0;
  }
  if (typeof updateUploadedImagesDisplay === 'function') updateUploadedImagesDisplay?.();
  if (typeof updateWordCounter === 'function') updateWordCounter?.();

  // 3) Flip app layout classes
  const root = window.appRoot || document.getElementById('appRoot');
  if (root) {
    root.classList.add('layout--design');
    root.classList.remove('layout--search', 'layout--agent');
  }

  // 4) Resolve key containers
  const area = window.searchArea || document.getElementById('searchArea');
  const wrapper = window.searchWrapper || document.getElementById('searchWrapper');
  if (!area) {
    console.warn('launchGenerateLayout: #searchArea not found');
    return;
  }

  // 5) Build or reuse panels to avoid duplicates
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
  // narrow screen state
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

  // 6) Dock the search wrapper once
  if (wrapper) wrapper.classList.add('docked');

  // 7) Recompose the area cleanly
  area.innerHTML = '';
  area.appendChild(contextInfoPanel);
  if (wrapper) area.appendChild(wrapper);
  area.appendChild(historyPlatform);
  area.appendChild(contentArea);

  // 8) Render and state
  if (typeof updateHistoryDisplay === 'function') updateHistoryDisplay?.();
  if (typeof fillGrid === 'function') fillGrid?.();
  if (typeof setColumns === 'function') setColumns?.(1);

  // 9) Image scroll focus if available
  let imgScroll = window.imageScroll || document.getElementById('imageScroll');
  if (imgScroll) {
    imgScroll.tabIndex = 0;
    imgScroll.focus({ preventScroll: false });
    imgScroll.scrollTop = 0;
  } else {
    console.info('launchGenerateLayout: imageScroll not found. Skipping focus.');
  }

  // 10) Reset index and options
  window.currentImageIndex = 0;
  if (typeof updateContextOptions === 'function') updateContextOptions?.();

  // 11) Inputs and action button
  if (typeof autoResizeTextarea === 'function') autoResizeTextarea?.();
  if (typeof updateWordCounter === 'function') updateWordCounter?.();
  if (typeof updateActionButton === 'function') updateActionButton?.();

  // 12) Post layout pass using rAF to avoid timing issues
  const runLayoutFixes = () => {
    if (window.layoutAgent && typeof window.layoutAgent.checkLayout === 'function') {
      window.layoutAgent.checkLayout();
      if (typeof window.layoutAgent.fixPortraitLayout === 'function') {
        window.layoutAgent.fixPortraitLayout();
      }
    }
  };
  requestAnimationFrame(() => {
    // one pass right after paint
    runLayoutFixes();
    // a second pass after any CSS transitions
    setTimeout(runLayoutFixes, 200);
  });
}

    function launchSearchLayout(query) {
  // Add to search history
  if(query) {
    addToSearchHistory(query);
  }
  
  // Clear input
  searchInput.value = '';
  searchInput.style.height = 'auto';
  uploadedImages = [];
  updateUploadedImagesDisplay();
  updateWordCounter();
  
  // Switch layout classes
  appRoot.classList.add('layout--search');
  appRoot.classList.remove('layout--design', 'layout--agent');
  
  // Move search wrapper to search area and dock it
  const searchAreaSearch = document.getElementById('searchAreaSearch');
  if(searchAreaSearch && searchWrapper) {
    searchWrapper.classList.add('docked');
    searchAreaSearch.insertBefore(searchWrapper, searchAreaSearch.firstChild);
    
    // Update the search input to use the docked textarea
    const dockedInput = document.getElementById('searchQueryDocked');
    if(dockedInput) {
      dockedInput.value = query || '';
    }
  }
  
  // Update search history display
  updateSearchHistoryDisplay();
  
  // Initialize the search with AI analysis
  if(query) {
    initializeSearchWithAI(query);
  }
}

    // Clean search initialization with AI
function initializeSearchWithAI(query) {
  // Get mock search results (replace with real API)
  const searchResults = mockSearchResults.map((result, i) => ({
    ...result,
    id: `search-${i}`,
    imageUrl: `#placeholder-${i}`
  }));
  
  // Display search results in grid
  const grid = document.getElementById('grid_SEARCH');
  if (!grid) {
    console.error('Search grid not found');
    return;
  }
  
  grid.innerHTML = '';
  grid.className = 'single'; // Start with single view
  
  searchResults.forEach((result, index) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.innerHTML = `
      <div class="pad">
        <div style="width:100%;height:100%;background:#2a2a2a;display:flex;align-items:center;justify-content:center;color:#666;font-size:14px;border-radius:10px;">
          ${result.image ? '🏛️' : '📄'}<br>${result.title}
        </div>
      </div>
      <div class="img-cap">${result.source}</div>
    `;
    
    // When clicked, update sidebars
    card.addEventListener('click', () => {
      updateSearchSidebarsWithAI(result, index);
      // Highlight active card
      document.querySelectorAll('#grid_SEARCH .img-card').forEach((c, i) => {
        c.style.border = i === index ? '2px solid #4a4af0' : 'none';
      });
    });
    
    grid.appendChild(card);
  });
  
  // Initialize sidebars for first result
  if (searchResults.length > 0) {
    updateSearchSidebarsWithAI(searchResults[0], 0);
  }
}

// Update sidebars with AI-generated options
function updateSearchSidebarsWithAI(searchResult, index) {
  // Get AI analysis
  const analysis = searchImageAgent.analyzeSearchImage(searchResult);
  
  // Update LEFT sidebar (contextual options)
  const leftBar = document.getElementById('searchContextBar');
  if (leftBar) {
    leftBar.innerHTML = '';
    leftBar.style.display = 'flex'; // Ensure it's visible
    
    analysis.suggestedOptions.forEach(option => {
      const btn = document.createElement('button');
      btn.className = 'context-option-icon';
      btn.setAttribute('data-tooltip', option.tooltip);
      btn.setAttribute('aria-label', option.tooltip);
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${option.icon}</svg>`;
      btn.onclick = () => {
        console.log('Context action:', option.action, searchResult);
        showSearchContextInfo(option.action, searchResult);
      };
      leftBar.appendChild(btn);
    });
  }
  
  // Update RIGHT sidebar (media options)
  const rightBar = document.getElementById('searchMediaBar');
  if (rightBar) {
    rightBar.innerHTML = '';
    rightBar.style.display = 'flex'; // Ensure it's visible
    
    const mediaOptions = searchImageAgent.generateMediaOptions(searchResult);
    mediaOptions.forEach(option => {
      const btn = document.createElement('button');
      btn.className = 'image-option-icon';
      btn.setAttribute('data-tooltip', option.tooltip);
      btn.setAttribute('aria-label', option.tooltip);
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${option.icon}</svg>`;
      btn.onclick = () => {
        console.log('Media action:', option.action, searchResult);
        showSearchMediaInfo(option.action, searchResult);
      };
      rightBar.appendChild(btn);
    });
  }
  
  // Re-initialize tooltips
  initTooltips();
}

// Handle context actions
function showSearchContextInfo(action, result) {
  alert(`Context Action: ${action}\nFor: ${result.title}\n\nThis would show relevant ${action} information.`);
}

// Handle media actions
function showSearchMediaInfo(action, result) {
  alert(`Media Action: ${action}\nFor: ${result.title}\n\nThis would show ${action} content.`);
}
    
    function launchAgentLayout(query) {
      searchInput.value = '';
      searchInput.style.height = 'auto';
      uploadedImages = [];
      updateUploadedImagesDisplay();
      updateWordCounter();
      
      appRoot.classList.add('layout--agent');
      appRoot.classList.remove('layout--design', 'layout--search');
      
      if(query) {
        sendAgentMessage(query);
      }
    }
    
  
    
    function sendAgentMessage(text) {
      const chat = document.getElementById('agentChat');
      const input = document.getElementById('agentInput');
      
      // Add user message
      const userMsg = document.createElement('div');
      userMsg.className = 'agent-message user';
      userMsg.innerHTML = `
        <div class="message-avatar">U</div>
        <div class="message-content">
          <div class="message-text">${text}</div>
          <div class="message-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
        </div>
      `;
      chat.appendChild(userMsg);
      
      // Add typing indicator
      const typing = document.createElement('div');
      typing.className = 'agent-message';
      typing.innerHTML = `
        <div class="message-avatar">AI</div>
        <div class="agent-typing">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      `;
      chat.appendChild(typing);
      
      // Simulate response
      setTimeout(() => {
        typing.remove();
        
        const agentMsg = document.createElement('div');
        agentMsg.className = 'agent-message';
        agentMsg.innerHTML = `
          <div class="message-avatar">AI</div>
          <div class="message-content">
            <div class="message-text">I understand you're interested in "${text}". I can help you explore different design approaches, find precedents, or generate new concepts. What specific aspect would you like to focus on?</div>
            <div class="message-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
          </div>
        `;
        chat.appendChild(agentMsg);
        
        chat.scrollTop = chat.scrollHeight;
      }, 1500);
      
      input.value = '';
      chat.scrollTop = chat.scrollHeight;
    }
    
    function backToMain() {
  appRoot.classList.remove('layout--design', 'layout--search', 'layout--agent');
  searchWrapper.classList.remove('docked');
  searchBubble.classList.remove('expanded');
  
  // Return search wrapper to main container
  document.querySelector('.main-container').appendChild(searchWrapper);
  
  // Clear current input but preserve histories
  searchInput.value = '';
  searchInput.style.height = 'auto';
  uploadedImages = [];
  updateUploadedImagesDisplay();
  updateActionButton();
  updateWordCounter();
  hideContextInfo();
  
  // Reset to default mode
  searchMode = 'generate';
  modeBtns.forEach(btn => {
    if(btn.dataset.searchMode === 'generate') {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  updatePlaceholder();
}

    

    function setColumns(n){
      columns = Math.max(1, Math.min(4, n));
      imageGrid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
      colMinus.disabled = columns === 1;
      colMinus.style.opacity = columns === 1 ? '0.3' : '1';
      colPlus.disabled = columns === 4;
      colPlus.style.opacity = columns === 4 ? '0.3' : '1';
    }
    
    /*function updateContextOptions() {
      // Simplified version - implement full version as needed
      contextOptionBar.innerHTML = '';
    }*/

    // Event listeners
    searchInput.addEventListener('input', () => {
      updateActionButton();
      updateWordCounter();
      enforceWordLimit();
      autoResizeTextarea();
    });

    // Better mobile focus handling
    searchInput.addEventListener('focus', () => {
      if(window.innerWidth <= 480) {
        searchBubble.style.transform = 'scale(1.05)';
        setTimeout(() => {
          searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
      }
    });

    searchInput.addEventListener('blur', () => {
      if(window.innerWidth <= 480) {
        searchBubble.style.transform = '';
      }
    });

    searchInput.addEventListener('keydown', (e) => {
      // Enter submits in circle mode, Shift+Enter for new line in docked mode
      if(e.key === 'Enter' && !e.shiftKey) {
        if(!searchWrapper.classList.contains('docked')) {
          e.preventDefault();
          searchForm.dispatchEvent(new Event('submit'));
        }
      }
    });

    searchForm.addEventListener('submit', e=>{
      e.preventDefault();
      launchGeneration();
    });

    actionChip.addEventListener('click', e=>{
      e.preventDefault();
      launchGeneration();
    });

    // Upload handlers
    btnUpload.addEventListener('click', ()=> imagePicker.click());
    uploadMoreBtn.addEventListener('click', ()=> imagePicker.click());
    addPhotosBtn?.addEventListener('click', ()=> imagePicker.click());
    
    imagePicker.addEventListener('change', (e) => {
      if(e.target.files.length > 0) {
        handleImageUpload(e.target.files);
      }
    });

    // Drag and drop
    const dropZones = [searchWrapper, uploadedImagesContainer];
    dropZones.forEach(zone => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.style.opacity = '0.8';
      });
      
      zone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        zone.style.opacity = '1';
      });
      
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.style.opacity = '1';
        if(e.dataTransfer.files.length > 0) {
          handleImageUpload(e.dataTransfer.files);
        }
      });
    });

    // Dictation
    let recognition = null, dictating = false;
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(Ctor){
      recognition = new Ctor();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.onresult = e => {
        let t = '';
        for (let i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript;
        const needsSpace = searchInput.value.trim().length ? ' ' : '';
        searchInput.value = (searchInput.value + needsSpace + t).trim();
        updateActionButton();
        updateWordCounter();
        enforceWordLimit();
        autoResizeTextarea();
      };
      recognition.onend = ()=> { dictating = false; btnDictate.classList.remove('toggled'); };
    } else {
      btnDictate.disabled = true;
      btnDictate.title = 'Dictation not supported';
      btnDictate.style.opacity = .5;
    }
    
    btnDictate.addEventListener('click', ()=>{
      if(!recognition) return;
      if(dictating){ recognition.stop(); dictating=false; btnDictate.classList.remove('toggled'); }
      else { recognition.start(); dictating=true; btnDictate.classList.add('toggled'); }
    });

    // Voice mode
    let voiceOn = false;
    btnVoiceMode.addEventListener('click', ()=>{
      voiceOn = !voiceOn;
      btnVoiceMode.classList.toggle('toggled', voiceOn);
      if('speechSynthesis' in window){
        speechSynthesis.speak(new SpeechSynthesisUtterance(voiceOn ? 'Voice mode on' : 'Voice mode off'));
      }
    });

    // Mode switching
    modeItems.forEach(item=>{
      item.addEventListener('click', ()=>{ if(item.dataset.mode==='design') switchMode('design'); });
    });

    // Form submission
    searchForm.addEventListener('submit', e=>{
      e.preventDefault();
      if(currentMode==='design'){ launchGeneration(); }
    });

    actionChip.addEventListener('click', e=>{
      e.preventDefault();
      if(currentMode==='design'){ launchGeneration(); }
    });

    // Dropdown
    toolChip.addEventListener('click', ()=>{ if(currentMode==='design') dropdown.classList.toggle('hidden'); });
    moreBtn.addEventListener('click', ()=>{ if(currentMode==='design') column2.style.display = column2.style.display==='none' ? 'flex' : 'none'; });
    document.addEventListener('click', e=>{ if(!e.target.closest('#toolChip') && !e.target.closest('#dropdownPanel')) dropdown.classList.add('hidden'); });

    // Scroll listener
    imageScroll.addEventListener('scroll', updateCurrentImage);

    // Smooth scroll
    imageScroll.addEventListener('wheel', e => {
      e.preventDefault();
      const isPortrait = window.innerHeight > window.innerWidth;
      if(isPortrait && columns === 1) {
        const scrollAmount = e.deltaY > 0 ? imageScroll.clientHeight : -imageScroll.clientHeight;
        imageScroll.scrollBy({ top: scrollAmount, behavior: 'smooth' });
      } else {
        imageScroll.scrollBy({ top: e.deltaY, behavior: 'smooth' });
      }
    }, { passive: false });

    // Keyboard navigation
    document.addEventListener('keydown', e => {
      if(!appRoot.classList.contains('layout--design')) return;
      const isPortrait = window.innerHeight > window.innerWidth;
      
      if(e.key === 'Escape'){ 
        dropdown.classList.add('hidden'); 
        if(activeContextOption) {
          hideContextInfo();
        } else {
          backToSearch();
        }
      }
      
      if(e.key === 'ArrowDown'){ 
        if(isPortrait && columns === 1) {
          imageScroll.scrollBy({top: imageScroll.clientHeight, behavior:'smooth'});
        } else {
          imageScroll.scrollBy({top: 200, behavior:'smooth'});
        }
      }
      
      if(e.key === 'ArrowUp'){ 
        if(isPortrait && columns === 1) {
          imageScroll.scrollBy({top: -imageScroll.clientHeight, behavior:'smooth'});
        } else {
          imageScroll.scrollBy({top: -200, behavior:'smooth'});
        }
      }
      
      if(e.key === '['){ setColumns(columns - 1); fillGrid(); }
      if(e.key === ']'){ setColumns(columns + 1); fillGrid(); }
    });

    // Column controls
    colMinus.addEventListener('click', ()=>{
      setColumns(columns-1);
      fillGrid();
      imageGrid.style.transition = 'grid-template-columns 0.3s ease';
      setTimeout(() => imageGrid.style.transition = '', 300);
    });
    
    colPlus.addEventListener('click', ()=>{
      setColumns(columns+1);
      fillGrid();
      imageGrid.style.transition = 'grid-template-columns 0.3s ease';
      setTimeout(() => imageGrid.style.transition = '', 300);
    });

    // Touch pinch zoom
    let pinchStartDist = null;
    
    imageScroll.addEventListener('touchstart', e=>{
      if(e.touches.length === 2){
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDist = Math.hypot(dx, dy);
      }
    }, {passive:true});
    
    imageScroll.addEventListener('touchmove', e=>{
      if(e.touches.length === 2 && pinchStartDist){
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const delta = dist - pinchStartDist;
        if(Math.abs(delta) > 40){
          if(delta > 0) {
            setColumns(columns + 1);
          } else {
            setColumns(columns - 1);
          }
          fillGrid();
          pinchStartDist = dist;
        }
      }
    }, {passive:true});
    
    imageScroll.addEventListener('touchend', ()=>{ 
      pinchStartDist=null;
    });

    // egyir hook
    optEdit.addEventListener('click', ()=>{ openEgyir(); });
    
    // Add other image option handlers
    document.getElementById('optInfo').addEventListener('click', showImageInfo);
    document.getElementById('optShare').addEventListener('click', showShareModal);
    document.getElementById('optEnhance').addEventListener('click', enhanceImage);
    document.getElementById('optDownload').addEventListener('click', downloadImage);
    document.getElementById('optVariations').addEventListener('click', generateVariations);
    
    // Create custom option input overlay and input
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
        if(e.key === 'Enter') {
          e.preventDefault();
          const optionName = input.value.trim();
          if(optionName) {
            contextAgent.addCustomOption(currentImageIndex, optionName);
            updateContextOptions();
            hideCustomOptionInput();
          }
        } else if(e.key === 'Escape') {
          hideCustomOptionInput();
        }
      });
    }
    
    function showCustomOptionInput() {
      const overlay = document.getElementById('customOptionOverlay');
      const input = document.getElementById('customOptionInput');
      if(overlay && input) {
        overlay.classList.add('active');
        input.classList.add('active');
        input.value = '';
        input.focus();
      }
    }
    
    function hideCustomOptionInput() {
      const overlay = document.getElementById('customOptionOverlay');
      const input = document.getElementById('customOptionInput');
      if(overlay && input) {
        overlay.classList.remove('active');
        input.classList.remove('active');
      }
    }

    function backToSearch(){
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
      
      switch(platform) {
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
      
      if(shareUrl) window.open(shareUrl, '_blank');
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
      
      // Draw placeholder image
      ctx.fillStyle = '#d8d2d2';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#6c6767';
      ctx.font = '32px Inter';
      ctx.textAlign = 'center';
      ctx.fillText(mockImages[currentImageIndex].text, canvas.width/2, canvas.height/2);
      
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
    
    // egyir Editor
    function openEgyir() {
      const modal = document.createElement('div');
      modal.className = 'egyir-modal active';
      modal.innerHTML = `
        <div class="egyir-container">
          <div class="egyir-header">
            <div class="egyir-title">egyir Editor</div>
            <div class="egyir-tools">
              <button class="egyir-tool active" data-tool="select" title="Select">
                <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/>
                </svg>
              </button>
              <button class="egyir-tool" data-tool="rect" title="Rectangle">
                <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <rect x="3" y="3" width="18" height="18" rx="2"/>
                </svg>
              </button>
              <button class="egyir-tool" data-tool="circle" title="Circle">
                <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10"/>
                </svg>
              </button>
              <button class="egyir-tool" data-tool="text" title="Text">
                <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path d="M3 7V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2M9 21h6M12 3v18"/>
                </svg>
              </button>
              <button class="egyir-tool" data-tool="line" title="Line">
                <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
              </button>
            </div>
            <button class="egyir-close" onclick="this.closest('.egyir-modal').remove()">×</button>
          </div>
          <div class="egyir-canvas" id="egyirCanvas">
            <div class="egyir-grid" id="egyirGrid">
              <div class="egyir-element" style="left:100px;top:100px;width:200px;height:150px;">
                <div style="color:#999;">Image Block</div>
              </div>
              <div class="egyir-element" style="left:400px;top:100px;width:300px;height:100px;">
                <div style="color:#999;">Text Element</div>
              </div>
              <div class="egyir-element" style="left:100px;top:300px;width:150px;height:150px;">
                <div style="color:#999;">Component</div>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      
      // Make elements draggable
      const elements = modal.querySelectorAll('.egyir-element');
      elements.forEach(el => makeDraggable(el));
      
      // Tool selection
      modal.querySelectorAll('.egyir-tool').forEach(tool => {
        tool.addEventListener('click', () => {
          modal.querySelectorAll('.egyir-tool').forEach(t => t.classList.remove('active'));
          tool.classList.add('active');
        });
      });
    }
    
    // Make elements draggable
    function makeDraggable(element) {
      let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
      element.onmousedown = dragMouseDown;
      
      function dragMouseDown(e) {
        e = e || window.event;
        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
        element.classList.add('selected');
      }
      
      function elementDrag(e) {
        e = e || window.event;
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        element.style.top = (element.offsetTop - pos2) + "px";
        element.style.left = (element.offsetLeft - pos1) + "px";
      }
      
      function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
        element.classList.remove('selected');
      }
    }
    
    // Initialize custom option elements on load
    createCustomOptionElements();

    // Tooltips
    const tooltip = document.createElement('div');
    tooltip.classList.add('tooltip-box');
    document.body.appendChild(tooltip);
    
    function initTooltips() {
      document.querySelectorAll('[data-tooltip]').forEach(el=>{
        el.removeEventListener('mouseenter', showTooltip);
        el.removeEventListener('mouseleave', hideTooltip);
        
        el.addEventListener('mouseenter', showTooltip);
        el.addEventListener('mouseleave', hideTooltip);
      });
    }
    
    function showTooltip(e) {
      const text = e.currentTarget.dataset.tooltip;
      tooltip.textContent = text;
      const rect = e.currentTarget.getBoundingClientRect();
      
      const isLeftSide = e.currentTarget.classList.contains('context-option-icon') || 
                         e.currentTarget.classList.contains('add-context-option');
      
      if(isLeftSide) {
        tooltip.style.left = (rect.right + 8) + 'px';
      } else {
        tooltip.style.left = Math.max(6, rect.left - 180) + 'px';
      }
      
      tooltip.style.top = rect.top + rect.height/2 - 15 + 'px';
      tooltip.classList.add('active');
    }
    
    function hideTooltip() {
      tooltip.classList.remove('active');
    }
    
    initTooltips();

    // Window resize handlers
    window.addEventListener('resize', ()=>{
      if(appRoot.classList.contains('layout--design')) {
        const isPortrait = window.innerHeight > window.innerWidth;
        if(isPortrait && columns === 1) {
          fillGrid();
        }
      }
    });
    
    window.addEventListener('orientationchange', ()=>{
      setTimeout(()=>{
        layoutAgent.setVH();
        if(appRoot.classList.contains('layout--design')) {
          fillGrid();
        }
      }, 100);
    });

    // Make functions globally accessible
    window.hideContextInfo = hideContextInfo;
    window.clearHistory = clearHistory;
    window.toggleHistory = toggleHistory;
    
    // Initialize on page load
    window.addEventListener('load', () => {
      autoResizeTextarea();
      initTooltips();
      loadHistoryFromStorage();
      clearExpiredHistory();
      // Check layout after everything loads
      if (window.layoutAgent) {
        window.layoutAgent.checkLayout();
      }
    });



    // AI Agent for analyzing search images and generating contextual options
class SearchImageAgent {
  constructor() {
    this.imageAnalysisCache = new Map(); // Store analysis results to avoid re-processing
  }
  
  // Main function that analyzes a search result image and returns relevant options
  analyzeSearchImage(searchResult) {
    // Check if we already analyzed this image
    if (this.imageAnalysisCache.has(searchResult.id)) {
      return this.imageAnalysisCache.get(searchResult.id);
    }
    
    // Simulate AI analysis based on image title/type
    // In real implementation, this would use computer vision API
    const analysis = {
      buildingType: this.detectBuildingType(searchResult),
      hasPlans: this.checkForPlans(searchResult),
      hasSections: this.checkForSections(searchResult),
      architecturalStyle: this.detectStyle(searchResult),
      suggestedOptions: this.generateContextualOptions(searchResult)
    };
    
    // Cache the analysis
    this.imageAnalysisCache.set(searchResult.id, analysis);
    return analysis;
  }
  
  // Detect what type of building this is (residential, commercial, etc.)
  detectBuildingType(result) {
    const title = (result.title || '').toLowerCase();
    if (title.includes('house') || title.includes('residential')) return 'residential';
    if (title.includes('tower') || title.includes('commercial')) return 'commercial';
    if (title.includes('pavilion') || title.includes('greenhouse')) return 'pavilion';
    return 'mixed-use';
  }
  
  // Check if plans are available or should be generated
  checkForPlans(result) {
    // This would check metadata or use AI to detect if floor plans exist
    return Math.random() > 0.5; // Simulated - replace with real logic
  }
  
  // Check if section drawings are available
  checkForSections(result) {
    return Math.random() > 0.5; // Simulated - replace with real logic
  }
  
  // Detect architectural style
  detectStyle(result) {
    const styles = ['modern', 'contemporary', 'classical', 'brutalist', 'minimalist'];
    return styles[Math.floor(Math.random() * styles.length)];
  }
  
  // Generate contextual options based on image content
  generateContextualOptions(result) {
    const options = [];
    const buildingType = this.detectBuildingType(result);
    
    // Always include these base options
    options.push({
      id: 'details',
      icon: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
      tooltip: 'Building Details',
      action: 'showDetails'
    });
    
    // Add plans option (either view existing or AI generate)
    if (this.checkForPlans(result)) {
      options.push({
        id: 'plans',
        icon: '<rect x="3" y="3" width="18" height="18"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
        tooltip: 'View Floor Plans',
        action: 'viewPlans'
      });
    } else {
      options.push({
        id: 'ai_plans',
        icon: '<rect x="3" y="3" width="18" height="18"/><path d="M12 6v12m-6-6h12"/><circle cx="12" cy="12" r="1"/>',
        tooltip: 'AI Generate Plans',
        action: 'generatePlans'
      });
    }
    
    // Add sections option
    if (this.checkForSections(result)) {
      options.push({
        id: 'sections',
        icon: '<path d="M3 3v18h18"/><polyline points="7 16 12 11 16 15 21 10"/>',
        tooltip: 'View Sections',
        action: 'viewSections'
      });
    } else {
      options.push({
        id: 'ai_sections',
        icon: '<path d="M3 3v18h18"/><path d="M7 16l5-5 4 4 5-5"/><circle cx="12" cy="11" r="1"/>',
        tooltip: 'AI Generate Sections',
        action: 'generateSections'
      });
    }
    
    // Building-type specific options
    if (buildingType === 'residential') {
      options.push({
        id: 'rooms',
        icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
        tooltip: 'Room Layout',
        action: 'showRooms'
      });
    }
    
    if (buildingType === 'commercial') {
      options.push({
        id: 'occupancy',
        icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
        tooltip: 'Occupancy Info',
        action: 'showOccupancy'
      });
    }
    
    // Add construction details if detected
    options.push({
      id: 'construction',
      icon: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
      tooltip: 'Construction Details',
      action: 'showConstruction'
    });
    
    // Environmental/sustainability info
    options.push({
      id: 'sustainability',
      icon: '<path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>',
      tooltip: 'Sustainability Features',
      action: 'showSustainability'
    });
    
    return options;
  }
  
  // Generate media-specific options (for right sidebar)
  generateMediaOptions(result) {
    const options = [];
    
    // Videos option
    options.push({
      id: 'videos',
      icon: '<polygon points="5 3 19 12 5 21 5 3"/>',
      tooltip: 'Related Videos',
      action: 'showVideos'
    });
    
    // Articles/texts
    options.push({
      id: 'articles',
      icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
      tooltip: 'Articles & Texts',
      action: 'showArticles'
    });
    
    // Stories/history
    options.push({
      id: 'stories',
      icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
      tooltip: 'Stories & History',
      action: 'showStories'
    });
    
    // Building information
    options.push({
      id: 'info',
      icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
      tooltip: 'Building Information',
      action: 'showBuildingInfo'
    });
    
    // Location/maps
    options.push({
      id: 'location',
      icon: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
      tooltip: 'Location & Maps',
      action: 'showLocation'
    });
    
    // Virtual tour (if available)
    options.push({
      id: 'tour',
      icon: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
      tooltip: 'Virtual Tour',
      action: 'startTour'
    });
    
    // Download resources
    options.push({
      id: 'resources',
      icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
      tooltip: 'Download Resources',
      action: 'downloadResources'
    });
    
    // Related buildings
    options.push({
      id: 'related',
      icon: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
      tooltip: 'Related Buildings',
      action: 'showRelated'
    });
    
    return options;
  }
}


// Launch search layout with AI analysis
function launchSearch(query) {
  if (!query) return;
  
  // Switch to search layout
  appRoot.classList.remove('layout--design');
  appRoot.classList.add('layout--search');
  document.getElementById('searchStage').style.display = 'flex';
  
  // Get search results (mock data for now - replace with real API)
  const searchResults = getSearchResults(query);
  
  // Display search results in grid
  const grid = document.getElementById('searchImageGrid');
  grid.innerHTML = '';
  
  searchResults.forEach((result, index) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.innerHTML = `
      <img src="${result.imageUrl}" alt="${result.title}" style="width:100%;height:100%;object-fit:cover;">
      <div style="position:absolute;bottom:10px;left:10px;color:#fff;background:rgba(0,0,0,0.7);padding:5px;border-radius:5px;">
        ${result.title}
      </div>
    `;
    
    // When image is clicked, update sidebars with AI analysis
    card.addEventListener('click', () => {
      updateSearchSidebars(result);
    });
    
    grid.appendChild(card);
  });
  
  // Analyze and show options for first image
  if (searchResults.length > 0) {
    updateSearchSidebars(searchResults[0]);
  }
}

// Update sidebars based on AI analysis of selected image
function updateSearchSidebars(searchResult) {
  // Get AI analysis for this image
  const analysis = searchImageAgent.analyzeSearchImage(searchResult);
  
  // Update left sidebar (contextual options)
  const leftBar = document.getElementById('searchContextBar');
  leftBar.innerHTML = '';
  
  analysis.suggestedOptions.forEach(option => {
    const btn = document.createElement('button');
    btn.className = 'context-option-icon';
    btn.setAttribute('data-tooltip', option.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
    btn.onclick = () => handleContextAction(option.action, searchResult);
    leftBar.appendChild(btn);
  });
  
  // Update right sidebar (media options)
  const rightBar = document.getElementById('searchMediaBar');
  rightBar.innerHTML = '';
  
  const mediaOptions = searchImageAgent.generateMediaOptions(searchResult);
  mediaOptions.forEach(option => {
    const btn = document.createElement('button');
    btn.className = 'image-option-icon';
    btn.setAttribute('data-tooltip', option.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
    btn.onclick = () => handleMediaAction(option.action, searchResult);
    rightBar.appendChild(btn);
  });
  
  // Re-initialize tooltips
  initTooltips();
}

// Handle clicks on left sidebar (contextual) options
function handleContextAction(action, result) {
  switch(action) {
    case 'generatePlans':
      generateAIPlans(result);
      break;
    case 'generateSections':
      generateAISections(result);
      break;
    case 'viewPlans':
      showExistingPlans(result);
      break;
    // Add more cases as needed
  }
}

// Handle clicks on right sidebar (media) options
function handleMediaAction(action, result) {
  switch(action) {
    case 'showVideos':
      showVideo(result);
      break;
    case 'showArticles':
      showArticles(result);
      break;
    // Add more cases as needed
  }
}

// Show video (replaces image panel content)
function showVideo(result) {
  const imagePanel = document.querySelector('#searchStage .image-panel');
  const screenHeight = window.innerHeight;
  const maxVideoHeight = screenHeight * 0.7; // Video won't exceed 70% of screen
  
  imagePanel.innerHTML = `
    <div style="width:100%; height:${maxVideoHeight}px; background:#000;">
      <video controls style="width:100%; height:100%;">
        <source src="${result.videoUrl || '#'}" type="video/mp4">
        Video placeholder for: ${result.title}
      </video>
    </div>
    <div style="padding:10px; background:#1a1a1a; color:#fff;">
      <h3>${result.title} - Video Tour</h3>
      <p>Duration: 6:42 | Views: 1.2k</p>
    </div>
  `;
}

// AI generates floor plans when not found online
function generateAIPlans(result) {
  const panel = document.getElementById('searchImagePanel');
  panel.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <div class="spin">⚙️</div> <!-- spinning icon -->
      <p>AI is analyzing ${result.title} and generating floor plans...</p>
      <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
    </div>
  `;
  
  // Simulate AI generation (replace with actual AI call)
  setTimeout(() => {
    panel.innerHTML = `<img src="ai-generated-plan.jpg" alt="AI Generated Plan">`;
  }, 3000);
}


// AI generates floor plans when not found online
function generateAISections(result) {
  const panel = document.querySelector('#searchStage .image-panel');
  panel.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <div class="spin">⚙️</div> <!-- spinning icon -->
      <p>AI is analyzing ${result.title} and generating sections...</p>
      <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
    </div>
  `;
  
  // Simulate AI generation (replace with actual AI call)
  setTimeout(() => {
    panel.innerHTML = `<img src="ai-generated-plan.jpg" alt="AI Sections">`;
  }, 3000);
}

// Initialize the search AI agent
const searchImageAgent = new SearchImageAgent();

    // Agent input
    const agentInput = document.getElementById('agentInput');
    const agentSend = document.getElementById('agentSend');
    
    agentInput?.addEventListener('input', () => {
      agentInput.style.height = 'auto';
      agentInput.style.height = agentInput.scrollHeight + 'px';
      agentSend.disabled = !agentInput.value.trim();
    });
    
    agentInput?.addEventListener('keydown', (e) => {
      if(e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if(agentInput.value.trim()) {
          sendAgentMessage(agentInput.value);
        }
      }
    });
    
    agentSend?.addEventListener('click', () => {
      if(agentInput.value.trim()) {
        sendAgentMessage(agentInput.value);
      }
    });

    // Filter options in search
    document.querySelectorAll('.filter-option').forEach(filter => {
      filter.addEventListener('click', () => {
        filter.classList.toggle('active');
      });
    });


    // Tools dropdown
    toolChip.addEventListener('click', ()=> dropdown.classList.toggle('hidden'));
    moreBtn.addEventListener('click', ()=> column2.style.display = column2.style.display==='none' ? 'flex' : 'none');
    document.addEventListener('click', e=>{ 
      if(!e.target.closest('#toolChip') && !e.target.closest('#dropdownPanel')) 
        dropdown.classList.add('hidden'); 
    });


    /* ------------ SEARCH-ONLY DATA (precedent-grade) ------------ */
const esiSearchResults = [
  {
    id: "torres-del-parque",
    title: "Torres del Parque",
    mediaType: "pdf", // or "image"
    previewImage: "assets/torres-cover.jpg", // provide your own thumbnail
    pdfUrl: "assets/Torres-del-Parque-ResearchBooklet.pdf",
    meta: {
      architect: "Rogelio Salmona",
      year: "1968–1970",
      location: "Bogotá, Colombia",
      typology: "Residential Towers + Public Park",
      structural_system: "Reinforced concrete shear walls + waffle slabs",
      materials: ["Brick (handmade)", "Concrete", "Timber"],
      key_ideas: [
        "Housing interwoven with park topography",
        "Public–private gradient via terraces and voids",
        "Brick as spatial module and climatic buffer"
      ],
      plans: [{ label: "Typical Floor 1:200", url: "#" }],
      sections: [{ label: "Section A–A 1:200", url: "#" }],
      joints: [{ label: "Brick corner bond 1:10", url: "#" }],
      structure: [{ label: "Core/shear-wall diagram", url: "#" }],
      materials_docs: [{ label: "Brick spec + firing notes", url: "#" }],
      videos: [{ label: "Walkthrough (6 min)", url: "#" }],
      articles: [{ label: "Salmona and the City (JAE)", url: "#" }],
      references: ["Salmona, Obras 1959–2006"],
      authorship: "Daniel Min",
      date: "2024-09-25",
      credits: "Academic use"
    }
  },
  {
    id: "the-elevator",
    title: "The Elevator",
    mediaType: "pdf",
    previewImage: "assets/elevator-cover.jpg",
    pdfUrl: "assets/The-Elevator-ResearchBooklet.pdf",
    meta: {
      typology: "Vertical Circulation / Public Core",
      structural_system: "Steel frame + concrete core",
      materials: ["Steel", "Concrete", "Glass"],
      key_ideas: ["Core as public room","Vertical urbanity through stacked programs"],
      authorship: "Nashwah Ahmed",
      date: "2024-09-19"
    }
  }
];

/* ------------ SEARCH-ONLY HELPERS ------------ */



function openSearchDetail_SEARCH(result, results, idx){
  window.__searchActive = { results, idx };

  const grid = document.getElementById('searchGrid');
  grid.innerHTML = '';

  // One snap card that fills the panel
  const card = document.createElement('div');
  card.className = 'img-card';
  card.innerHTML = `
    <div style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:14px;overflow:hidden;background:#111;">
      ${
        result.mediaType === 'image'
        ? `<img src="${result.previewImage || ''}" alt="${result.title}" style="width:100%;height:100%;object-fit:cover;opacity:.95">`
        : `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;">
             <img src="${result.previewImage || ''}" alt="${result.title} cover" style="max-width:82%;height:auto;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.35)">
             <button class="gc-btn" onclick="openPdf_SEARCH('${result.pdfUrl||'#'}')">Open PDF</button>
           </div>`
      }
      <div style="position:absolute;left:12px;bottom:12px;font-size:12px;color:#bbb;">
        ${result.title}
      </div>
    </div>
  `;
  grid.appendChild(card);

  // Prev/Next
  document.getElementById('searchPrev').onclick = ()=> nav_SEARCH(-1);
  document.getElementById('searchNext').onclick = ()=> nav_SEARCH(1);

  // Left context buttons
  buildContextBar_SEARCH(result);

  // Right option bar
  buildOptionBar_SEARCH(result);
}

function nav_SEARCH(step){
  const s = window.__searchActive; if(!s) return;
  let i = (s.idx + step + s.results.length) % s.results.length;
  openSearchDetail_SEARCH(s.results[i], s.results, i);
}

function openPdf_SEARCH(url){
  if(!url || url === '#') return;
  window.open(url, '_blank', 'noopener');
}


/* ------- Rich info modal (Search-only) ------- */
function listBlock(items){ 
  if(!items || !items.length) return "<em>No documents linked yet.</em>";
  return `<ul class="info-list">` + items.map(i=> `<li><a href="${i.url}" target="_blank" rel="noopener">${i.label}</a></li>`).join("") + `</ul>`;
}
function row(label, val){
  if(!val || (Array.isArray(val) && !val.length)) return "";
  const v = Array.isArray(val) ? val.join(", ") : val;
  return `<div class="info-row"><div class="info-label">${label}</div><div class="info-value">${v}</div></div>`;
}
function detailTemplate(section, r){
  const m = r.meta || {};
  if (section === "Info") {
    return `
      ${row("Title", r.title)}
      ${row("Architect", m.architect)}
      ${row("Year", m.year)}
      ${row("Location", m.location)}
      ${row("Typology", m.typology)}
      ${row("Structural System", m.structural_system)}
      ${row("Materials", m.materials)}
      ${row("Key Ideas", (m.key_ideas||[]).map(x=>"• "+x).join("<br>"))}
      ${row("Authorship", m.authorship)}
      ${row("Date", m.date)}
      ${row("References", (m.references||[]).join("<br>"))}
      ${row("Credits", m.credits)}
    `;
  }
  if (section === "Plans")     return listBlock(m.plans);
  if (section === "Sections")  return listBlock(m.sections);
  if (section === "Joints")    return listBlock(m.joints);
  if (section === "Structure") return listBlock(m.structure);
  if (section === "Materials") return listBlock(m.materials_docs);
  if (section === "Videos")    return listBlock(m.videos);
  if (section === "Articles")  return listBlock(m.articles);
  if (section === "Similar")   return `<em>Clustering by form/program/climate/material coming soon.</em>`;
  return "<em>Not available.</em>";
}

function showInfoModal_SEARCH(section, result){
  let modal = document.querySelector('.info-modal.search-only');
  if(!modal){
    modal = document.createElement('div');
    modal.className = 'info-modal search-only active';
    modal.innerHTML = `
      <div class="info-content">
        <div class="info-title" id="sInfoTitle"></div>
        <div class="info-details" id="sInfoBody"></div>
        <button class="info-close" onclick="this.closest('.info-modal').remove()">Close</button>
      </div>
    `;
    document.body.appendChild(modal);
  } else {
    modal.classList.add('active');
  }
  modal.querySelector('#sInfoTitle').textContent = `${section} — ${result.title || ""}`;
  modal.querySelector('#sInfoBody').innerHTML = detailTemplate(section, result);
}

/* ------- Booklet overlay (Search-only, print-ready) ------- */
function openBooklet_SEARCH(r){
  if(!r) return;
  let overlay = document.getElementById('bookletOverlay_SEARCH');
  if(!overlay){
    overlay = document.createElement('div');
    overlay.id = 'bookletOverlay_SEARCH';
    overlay.className = 'booklet-overlay';
    overlay.innerHTML = `
      <div class="booklet-page">
        <div class="booklet-topline">After the Campus — Verticalizing Basel</div>
        <div class="booklet-subline">Harvard Graduate School of Design<br/>HHF Option Studio — Fall 2024</div>
        <div class="booklet-title" id="bkTitle_SEARCH"></div>
        <div class="booklet-sub">RESEARCH BOOKLET</div>
        <div class="booklet-footer" id="bkFooter_SEARCH"></div>
      </div>
      <div class="booklet-controls">
        <button onclick="window.print()">Print</button>
        <button onclick="document.getElementById('bookletOverlay_SEARCH').remove()">Close</button>
      </div>
    `;
    document.body.appendChild(overlay);
  }
  const m = r.meta || {};
  overlay.querySelector('#bkTitle_SEARCH').textContent = (r.title||'').toUpperCase();
  overlay.querySelector('#bkFooter_SEARCH').textContent = `${m.authorship||""} - ${m.date||""}`;
}

/* Kick off with an example so you can see the layout */
document.addEventListener('DOMContentLoaded', ()=> {
  runSearch_SEARCH('torres');
});




/* ============ SEARCH-ONLY STATE ============ */
const S_SEARCH = {
  history: [],
  results: [],
  activeIndex: 0,
  zoom: 1               // same UX as generation
};

/* Example data model per result (extend with your real fetch) */
function demoResults(query){
  // pretend we got 3 images for the query:
  return [
    {
      id: "torres-del-parque",
      title: "Torres del Parque",
      thumb: "assets/torres-cover.jpg",          // image shown in placeholder
      type: "Precedent",
      source: "Bogotá, Colombia",
      meta: {
        architect: "Rogelio Salmona",
        year: "1968–1970",
        typology: "Residential Towers + Public Park",
        structural_system: "Reinforced concrete shear walls + waffle slabs",
        materials: ["Brick (handmade)","Concrete","Timber"],
        key_ideas: [
          "Housing interwoven with park topography",
          "Public–private gradient via terraces and voids"
        ],
        plans: [{label:"Typical Floor 1:200", url:"#"}],
        sections: [{label:"Section A–A 1:200", url:"#"}],
        joints: [{label:"Brick corner bond 1:10", url:"#"}],
        structure: [{label:"Core / shear-wall diagram", url:"#"}],
        materials_docs: [{label:"Brick spec + firing notes", url:"#"}],
        videos: [{label:"Walkthrough (6 min)", url:"#"}],
        articles: [{label:"Salmona and the City (JAE)", url:"#"}],
        pdfUrl: "assets/Torres-del-Parque-ResearchBooklet.pdf",
        authorship: "Daniel Min",
        date: "2024-09-25"
      }
    },
    {
      id: "the-elevator",
      title: "The Elevator",
      thumb: "assets/elevator-cover.jpg",
      type: "Precedent",
      source: "Basel, Switzerland",
      meta: {
        typology: "Vertical Circulation / Public Core",
        structural_system: "Steel frame + concrete core",
        materials: ["Steel","Concrete","Glass"],
        key_ideas: ["Core as public room","Vertical urbanity through stacked programs"],
        pdfUrl: "assets/The-Elevator-ResearchBooklet.pdf",
        authorship: "Nashwah Ahmed",
        date: "2024-09-19"
      }
    },
    {
      id: "materials-pack",
      title: "Brick + Concrete Library",
      thumb: "assets/materials-cover.jpg",
      type: "Materials",
      source: "Library",
      meta: {
        materials_docs: [{label:"Brick palette", url:"#"}, {label:"Concrete mix", url:"#"}],
        articles: [{label:"Brick and Climate", url:"#"}],
        videos: [{label:"Masonry joints 101", url:"#"}],
        pdfUrl: "#"
      }
    }
  ];
}

/* ============ ENTRY POINT ============ */
function runSearch_SEARCH(query){
  const q = (query||"").trim();
  if(!q) return;

  // 1) history
  S_SEARCH.history.unshift(q);
  renderSearchHistory();

  // 2) fetch results (replace with your real call)
  S_SEARCH.results = demoResults(q);
  S_SEARCH.activeIndex = 0;
  S_SEARCH.zoom = 1;

  // 3) render cards (one per result, same as generation placeholder)
  const grid = document.getElementById('searchGrid');
  grid.innerHTML = '';
  S_SEARCH.results.forEach((r, i) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.dataset.index = i;
    card.innerHTML = `
      <div class="search-zoom-target" style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:14px;overflow:hidden;background:#0f0f0f;">
        <img src="${r.thumb}" alt="${r.title}" style="width:100%;height:100%;object-fit:contain;opacity:.95;">
        <div style="position:absolute;left:12px;bottom:12px;font-size:12px;color:#bbb;">
          ${r.title} ${r.source ? "· "+r.source : ""} ${r.type ? "· "+r.type : ""}
        </div>
      </div>
    `;
    // select-on-click (so left/right bars update per image)
    card.addEventListener('click', ()=> setActiveSearchImage(i));
    grid.appendChild(card);
  });

  // 4) hook zoom buttons
  document.getElementById('zoomIn_SEARCH').onclick = ()=> setSearchZoom(S_SEARCH.zoom + 0.1);
  document.getElementById('zoomOut_SEARCH').onclick = ()=> setSearchZoom(Math.max(0.4, S_SEARCH.zoom - 0.1));

  // 5) initialize bars for the first image
  setActiveSearchImage(0);

  // 6) ensure snap behavior mirrors generation (keyboard + wheel)
  enableSearchSnapControls();
}

/* ============ HISTORY ============ */
function renderSearchHistory(){
  const list = document.getElementById('searchHistoryList');
  if(!list) return;
  list.innerHTML = S_SEARCH.history.map((q, i)=> `<button class="history-item" onclick="runSearch_SEARCH('${q.replace(/'/g, "\\'")}')">${q}</button>`).join('');
}
function clearSearchHistory_SEARCH(){
  S_SEARCH.history = [];
  renderSearchHistory();
}

/* ============ ACTIVE IMAGE + BARS ============ */
// Update this function to use AI-generated options
function setActiveSearchImage(i){
  S_SEARCH.activeIndex = i;
  
  // Highlight the active card
  [...document.querySelectorAll('#searchGrid .img-card')].forEach((c, idx)=>{
    c.classList.toggle('active', idx === i);
  });
  
  // Get the current search result
  const currentResult = S_SEARCH.results[i];
  if (!currentResult) return;
  
  // Use AI agent to analyze the image and get contextual options
  const analysis = searchImageAgent.analyzeSearchImage(currentResult);
  const contextualOptions = analysis.suggestedOptions;
  const mediaOptions = searchImageAgent.generateMediaOptions(currentResult);
  
  // Update LEFT sidebar with AI-generated contextual options
  const ctx = document.getElementById('searchContextBar');
  ctx.innerHTML = '';
  
  contextualOptions.forEach(option => {
    const btn = document.createElement('button');
    btn.className = 'context-option-icon';
    btn.setAttribute('data-tooltip', option.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
    btn.onclick = () => handleSearchContextAction(option.action, currentResult);
    ctx.appendChild(btn);
  });
  
  // Update RIGHT sidebar with media/content options
  const bar = document.getElementById('searchOptionBar');
  bar.innerHTML = '';
  
  mediaOptions.forEach(option => {
    const btn = document.createElement('button');
    btn.className = 'image-option-icon';
    btn.setAttribute('data-tooltip', option.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
    btn.onclick = () => handleSearchMediaAction(option.action, currentResult);
    bar.appendChild(btn);
  });
  
  // Re-initialize tooltips for the new buttons
  initTooltips();
}

// Handle clicks on left sidebar (contextual) options
function handleSearchContextAction(action, result) {
  switch(action) {
    case 'showDetails':
      showBuildingDetails(result);
      break;
    case 'viewPlans':
      showExistingPlans(result);
      break;
    case 'generatePlans':
      generateAIPlans(result);
      break;
    case 'viewSections':
      showExistingSections(result);
      break;
    case 'generateSections':
      generateAISections(result);
      break;
    // Add more cases as needed
    default:
      console.log('Action:', action, 'for', result.title);
  }
}

// Handle clicks on right sidebar (media) options
function handleSearchMediaAction(action, result) {
  switch(action) {
    case 'showVideos':
      showRelatedVideos(result);
      break;
    case 'showArticles':
      showRelatedArticles(result);
      break;
    case 'showStories':
      showBuildingStories(result);
      break;
    case 'showBuildingInfo':
      showDetailedInfo(result);
      break;
    // Add more cases as needed
    default:
      console.log('Media action:', action, 'for', result.title);
  }
}

// Example implementation of video display
function showRelatedVideos(result) {
  // Create a video placeholder in the image area
  const imagePanel = document.querySelector('#searchStage .image-panel');
  if (!imagePanel) return;
  
  // Calculate appropriate height that won't exceed screen
  const maxHeight = window.innerHeight * 0.7;
  
  imagePanel.innerHTML = `
    <div style="width:100%; height:${maxHeight}px; background:#000; display:flex; align-items:center; justify-content:center; color:#fff;">
      <div style="text-align:center;">
        <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"/>
        </svg>
        <p style="margin-top:20px;">Video: ${result.title} Walkthrough</p>
        <p style="font-size:12px; color:#888;">Duration: 6:42</p>
      </div>
    </div>
  `;
}

// Example of AI plan generation
function generateAIPlans(result) {
  alert(`AI is generating floor plans for ${result.title}...`);
  // This would call your AI service to generate plans
}

/* “Edit in Egyir” handoff (stub: wire to your route) */
function editInEgyir(result){
  // e.g. window.location.href = `/egyir-canvas-update.html?id=${encodeURIComponent(result.id)}`
  console.log('Edit in Egyir:', result.id);
}

/* ============ ZOOM (same UX as generation) ============ */
function setSearchZoom(val){
  S_SEARCH.zoom = val;
  document.querySelectorAll('#searchGrid .search-zoom-target img').forEach(img=>{
    img.style.transform = `scale(${S_SEARCH.zoom})`;
  });
}

/* ============ SNAP CONTROLS (mouse wheel + arrows) ============ */
function enableSearchSnapControls(){
  const scroller = document.getElementById('searchScroll');
  if(!scroller) return;

  scroller.addEventListener('wheel', (e)=>{
    // one “tick” moves to next/prev full image (like generation)
    e.preventDefault();
    if (e.deltaY > 0) snapToCard(+1); else snapToCard(-1);
  }, { passive:false });

  window.addEventListener('keydown', (e)=>{
    if (e.key === 'ArrowDown') snapToCard(+1);
    if (e.key === 'ArrowUp') snapToCard(-1);
  });

  function snapToCard(step){
    const cards = [...document.querySelectorAll('#searchGrid .img-card')];
    if (!cards.length) return;
    let next = Math.max(0, Math.min(cards.length - 1, S_SEARCH.activeIndex + step));
    S_SEARCH.activeIndex = next;
    // scroll into view (snap)
    cards[next].scrollIntoView({ behavior:'smooth', block:'nearest', inline:'nearest' });
    setActiveSearchImage(next);
  }
}

/* ============ INFO MODAL (deep details) ============ */
function showSearchInfo(section){
  const r = S_SEARCH.results[S_SEARCH.activeIndex] || {};
  const m = r.meta || {};
  let html = "";

  const list = arr => (!arr || !arr.length) ? "<em>No documents linked yet.</em>"
                   : `<ul class="info-list">` + arr.map(i=>`<li><a href="${i.url}" target="_blank" rel="noopener">${i.label}</a></li>`).join("") + `</ul>`;
  const row = (k,v) => !v || (Array.isArray(v)&&!v.length) ? "" :
                `<div class="info-row"><div class="info-label">${k}</div><div class="info-value">${Array.isArray(v) ? v.join(", ") : v}</div></div>`;

  if (section === "Info"){
    html = [
      row("Title", r.title),
      row("Architect", m.architect),
      row("Year", m.year),
      row("Location", r.source),
      row("Typology", m.typology),
      row("Structural System", m.structural_system),
      row("Materials", m.materials),
      row("Key Ideas", (m.key_ideas||[]).map(x=>"• "+x).join("<br>")),
      row("Authorship", m.authorship),
      row("Date", m.date)
    ].join("");
  } else if (section === "Plans") html = list(m.plans);
  else if (section === "Sections") html = list(m.sections);
  else if (section === "Joints") html = list(m.joints);
  else if (section === "Structure") html = list(m.structure);
  else if (section === "Materials") html = list(m.materials_docs);
  else if (section === "Videos") html = list(m.videos);
  else if (section === "Articles") html = list(m.articles);
  else if (section === "Similar") html = "<em>Clustering by form/program/climate/material coming soon.</em>";

  let modal = document.querySelector('.info-modal.search-only');
  if(!modal){
    modal = document.createElement('div');
    modal.className = 'info-modal search-only active';
    modal.innerHTML = `
      <div class="info-content">
        <div class="info-title" id="sTitle"></div>
        <div class="info-details" id="sBody"></div>
        <button class="info-close" onclick="this.closest('.info-modal').remove()">Close</button>
      </div>
    `;
    document.body.appendChild(modal);
  } else {
    modal.classList.add('active');
  }
  modal.querySelector('#sTitle').textContent = `${section} — ${r.title||""}`;
  modal.querySelector('#sBody').innerHTML = html;
}

/* Demo: run once so you see it working */
document.addEventListener('DOMContentLoaded', ()=> {
  runSearch_SEARCH('torres del parque');
});





/* Demo result generator — replace with your actual search */
function getDemoResults(query){
  // produce 20 mock items from your covers
  const base = [
    {title:"Greenhouse on a cliff — Modern glass structure", src:"/assets/greenhouse-1.jpg"},
    {title:"Generated image 2 — greenhouse variant", src:"/assets/greenhouse-2.jpg"},
    {title:"Generated image 3 — greenhouse variant", src:"/assets/greenhouse-3.jpg"},
    {title:"Generated image 4 — greenhouse variant", src:"/assets/greenhouse-4.jpg"},
  ];
  const many = [];
  for(let i=0;i<24;i++){
    const b = base[i%base.length];
    many.push({ id:`r${i}`, title:`${b.title} #${i+1}`, src:b.src });
  }
  return many;
}


/* History UI */
function renderHistory_SEARCH(){
  const host = document.getElementById('searchHistoryList_SEARCH');
  if(!host) return;
  host.innerHTML = S_SEARCH.history.map(h=>`<button class="history-item" onclick="runSearch_SEARCH('${h.replace(/'/g,"\\'")}')">${h}</button>`).join('');
}
function clearSearchHistory_SEARCH(){ S_SEARCH.history = []; renderHistory_SEARCH(); }



/* One card (single or slot) */
function renderCard_SEARCH(r, {slot=-1, idx=null}={}){
  const card = document.createElement('div');
  card.className = 'img-card compare-slot';
  card.innerHTML = `
    ${slot>-1 ? `
      <div class="slot-tools">
        <button onclick="openReplace_SEARCH(${slot})">Replace</button>
      </div>
      <div class="replace-drawer" id="drawer_${slot}">
        ${S_SEARCH.results.map((x,i)=>`
          <div class="replace-item" onclick="assignReplace_SEARCH(${slot}, ${i})">
            <img class="replace-thumb" src="${x.src}">
            <div class="replace-title">${x.title}</div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <div class="zoomTarget_SEARCH" style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:14px;overflow:hidden;background:#0f0f0f;">
      <img src="${r.src}" alt="${r.title}" class="cmp-img" style="max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;">
      <div style="position:absolute;left:12px;bottom:12px;font-size:12px;color:#bbb;">${r.title}</div>
    </div>
  `;
  // active outline in single mode
  //if (S_SEARCH.view==='single') card.classList.add('active-card-outline');

  // Click behavior: in single mode, clicking toggles outline; in compare, clicking selects slot tool
  if (S_SEARCH.view==='compare'){
    card.addEventListener('click', ()=> openReplace_SEARCH(slot));
  } else {
    card.addEventListener('click', ()=> {/* reserve for future */});
  }
  return card;
}

/* Replace drawer */
function openReplace_SEARCH(slot){
  document.querySelectorAll('.replace-drawer').forEach(d=> d.classList.remove('active'));
  const d = document.getElementById(`drawer_${slot}`);
  if (d) d.classList.add('active');
}
function assignReplace_SEARCH(slot, resultIndex){
  // replace the item in the current 4-pack (at slot) with chosen resultIndex
  // We do this by updating quadStart so that the slot maps to resultIndex.
  // Desired index = resultIndex = (quadStart + slot) -> solve quadStart = resultIndex - slot
  S_SEARCH.quadStart = ((resultIndex - slot) % S_SEARCH.results.length + S_SEARCH.results.length) % S_SEARCH.results.length;
  renderPanel_SEARCH();
}
// Close replace drawer when clicking outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('.replace-drawer') && !e.target.closest('.slot-tools button')) {
    document.querySelectorAll('.replace-drawer.active').forEach(d => {
      d.classList.remove('active');
    });
  }
});
function stepSize(){ return S_SEARCH.view==='single' ? 1 : (S_SEARCH.view==='double' ? 2 : 4); }

function wireControls_SEARCH(){
  // PLUS
  document.getElementById('zoomIn_SEARCH').onclick = ()=>{
    if (S_SEARCH.view === 'single'){        // 1 -> 2
      S_SEARCH.view = 'double';
      S_SEARCH.zoom = 1;
    } else if (S_SEARCH.view === 'double'){ // 2 -> 4
      S_SEARCH.view = 'quad';
      S_SEARCH.zoom = 0.95;
    } else {                         // already 4: make images a bit smaller (optional)
      S_SEARCH.zoom = Math.max(0.5, S_SEARCH.zoom - 0.1);
      updateZoom_SEARCH();
      return;
    }
    renderPanel_SEARCH(); renderBars_SEARCH();
  };

  // MINUS
  document.getElementById('zoomOut_SEARCH').onclick = ()=>{
    if (S_SEARCH.view === 'quad'){          // 4 -> 2
      S_SEARCH.view = 'double';
      S_SEARCH.zoom = 1;
    } else if (S_SEARCH.view === 'double'){ // 2 -> 1
      S_SEARCH.view = 'single';
      S_SEARCH.zoom = 1;
    } else {                         // in single: zoom in a bit (optional)
      S_SEARCH.zoom = Math.min(3, S_SEARCH.zoom + 0.1);
      updateZoom_SEARCH();
      return;
    }
    renderPanel_SEARCH(); renderBars_SEARCH();
  };

  // wheel/keys -> snap by 1, 2, or 4
  const scroller = document.getElementById('scroller_SEARCH');
  scroller.addEventListener('wheel', (e)=>{
    e.preventDefault();
    if (e.deltaY>0) next_SEARCH(); else prev_SEARCH();
  }, {passive:false});

  window.addEventListener('keydown', (e)=>{
    if (e.key === 'ArrowDown') next_SEARCH();
    if (e.key === 'ArrowUp')   prev_SEARCH();
  });
}


function updateZoom_SEARCH(){
  document.querySelectorAll('#grid_SEARCH .zoomTarget_SEARCH img')
    .forEach(img => img.style.transform = `scale(${S_SEARCH.zoom})`);
}

/* Snap between images (single) or groups of 4 (compare) */
function next_SEARCH(){
  if (S_SEARCH.view==='single'){
    S_SEARCH.index = (S_SEARCH.index + 1) % S_SEARCH.results.length;
  } else {
    S_SEARCH.groupStart = (S_SEARCH.groupStart + stepSize()) % S_SEARCH.results.length;
  }
  renderPanel_SEARCH(); renderBars_SEARCH();
}
function prev_SEARCH(){
  if (S_SEARCH.view==='single'){
    S_SEARCH.index = (S_SEARCH.index - 1 + S_SEARCH.results.length) % S_SEARCH.results.length;
  } else {
    S_SEARCH.groupStart = (S_SEARCH.groupStart - stepSize() + S_SEARCH.results.length) % S_SEARCH.results.length;
  }
  renderPanel_SEARCH(); renderBars_SEARCH();
}



/* Left + Right bars (image-specific + actions) */
function renderBars_SEARCH(){
  const left = document.getElementById('leftBar_SEARCH');
  const right = document.getElementById('rightBar_SEARCH');
  left.innerHTML = ''; right.innerHTML='';

  opts.forEach(([label, fn])=>{
    const btn = document.createElement('button');
    btn.className='image-option-icon'; btn.setAttribute('data-tooltip',label);
    btn.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>`;
    btn.onclick = fn;
    right.appendChild(btn);
  });
}

function activeResult_SEARCH(){
  if (S_SEARCH.view==='single') return S_SEARCH.results[S_SEARCH.index];
  // in compare, use top-left slot as "active" for info/actions by default
  return S_SEARCH.results[S_SEARCH.quadStart];
}

function openSource_SEARCH(){
  const r = activeResult_SEARCH();
  // If you have per-result PDFs/links, open here
  // window.open(r.meta?.pdfUrl, '_blank', 'noopener');
}

function editInEgyir_SEARCH(){
  const r = activeResult_SEARCH();
  // e.g. window.location.href = `/egyir-canvas-update.html?id=${encodeURIComponent(r.id)}`
  console.log('Edit in Egyir (search compare):', r?.id);
}



function openInfo_SEARCH(section){
  const r = activeResult_SEARCH();
  let html = `<div style="font-size:13px;color:#ddd;line-height:1.5">No data.</div>`;
  // Plug your real metadata here; below is a minimal placeholder
  html = `<div class="info-row"><div class="info-label">${section}</div><div class="info-value">${r?.title||''}</div></div>`;

  let modal = document.querySelector('.info-modal.search-compare');
  if(!modal){
    modal = document.createElement('div');
    modal.className = 'info-modal search-compare active';
    modal.innerHTML = `
      <div class="info-content">
        <div class="info-title" id="cmpTitle"></div>
        <div class="info-details" id="cmpBody"></div>
        <button class="info-close" onclick="this.closest('.info-modal').remove()">Close</button>
      </div>
    `;
    document.body.appendChild(modal);
  } else modal.classList.add('active');

  modal.querySelector('#cmpTitle').textContent = `${section} — ${r?.title||""}`;
  modal.querySelector('#cmpBody').innerHTML = html;
}

/* Demo boot */
document.addEventListener('DOMContentLoaded', ()=>{
  // seed some demo images so you see the layout immediately
  runSearch_SEARCH('greenhouse on a cliff');
});




function activeForInfo(){
  // use the first visible when in groups
  return S_SEARCH.view==='single' ? S_SEARCH.results[S_SEARCH.index] : S_SEARCH.results[S_SEARCH.groupStart];
}





// ---------- SEARCH-ONLY MODULE (namespaced) ----------
(() => {
  // State (use a unique name to avoid "Cannot redeclare" errors)
  const S_SEARCH = {
    results: [],
    view: 'single',
    zoom: 1,      // 'single' | 'double' | 'quad'
    index: 0,            // single mode cursor
    groupStart: 0,       // start idx for double/quad
    history: [],
  };
  const VIEW_ORDER_SEARCH = ['single','double','quad'];

  // ---- tiny helpers
  const $ = (id) => document.getElementById(id);
  const any = (...ids) => ids.map($).find(Boolean); // first existing element

  function setView_SEARCH(v){
    S_SEARCH.view = v;
    renderPanel_SEARCH();
    renderBars_SEARCH();
  }

  // ---------- DEMO DATA (replace with your fetch mapping)
  function demoResults_SEARCH(){
    const make = (i) => ({ id:`r${i}`, title:`Image ${i+1}`, src:`https://picsum.photos/seed/${i}/1200/800` });
    return Array.from({length: 24}, (_,i)=> make(i));
  }

  // ---------- Rendering
  function renderPanel_SEARCH(){
    const grid = $('grid_SEARCH');
    if (!grid) return;
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = S_SEARCH.view === 'single'
      ? 'repeat(1,1fr)' : 'repeat(2,1fr)';

    if (S_SEARCH.view === 'single'){
      grid.appendChild(cardFor_SEARCH(S_SEARCH.results[S_SEARCH.index], {slot:-1}));
      return;
    }

    const count = S_SEARCH.view === 'double' ? 2 : 4;
    for (let s = 0; s < count; s++){
      const idx = (S_SEARCH.groupStart + s) % S_SEARCH.results.length;
      grid.appendChild(cardFor_SEARCH(S_SEARCH.results[idx], {slot:s, idx}));
    }
  }
  

  function cardFor_SEARCH(r, {slot=-1}={}){
    const el = document.createElement('div');
    el.className = 'img-card compare-slot';
    el.innerHTML = `
      ${slot>-1 ? `
        <div class="slot-tools" style="opacity:0;pointer-events:none;transition:opacity .2s">
          <button title="Replace" onclick="document.getElementById('drawer_${slot}')?.classList.toggle('active')">•••</button>
        </div>
        <div class="replace-drawer" id="drawer_${slot}">
          ${S_SEARCH.results.map((x,i)=>`
            <div class="replace-item" onclick="window.__assignReplace_SEARCH?.(${slot}, ${i})">
              <img class="replace-thumb" src="${x.src}" alt="">
              <div class="replace-title">${x.title}</div>
            </div>`).join('')}
        </div>` : ''}

      <div style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:14px;overflow:hidden;background:#0f0f0f;">
        <img src="${r.src}" alt="${r.title}" style="max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;opacity:.95;">
        <div style="position:absolute;left:12px;bottom:12px;font-size:12px;color:#bbb;">${r.title}</div>
      </div>
    `;
    // subtle show-on-hover
    el.addEventListener('mouseenter', ()=> {
      const st = el.querySelector('.slot-tools'); if (st){ st.style.opacity = '1'; st.style.pointerEvents = 'auto'; }
    });
    el.addEventListener('mouseleave', ()=> {
      const st = el.querySelector('.slot-tools'); if (st){ st.style.opacity = '0'; st.style.pointerEvents = 'none'; }
    });
    // long-press (mobile)
    if (slot>-1){
      let t; el.addEventListener('touchstart', ()=>{ t=setTimeout(()=>{ const st=el.querySelector('.slot-tools'); if(st){ st.style.opacity='1'; st.style.pointerEvents='auto'; }}, 400); }, {passive:true});
      el.addEventListener('touchend', ()=> clearTimeout(t), {passive:true});
    }
    return el;
  }

  // ---------- Bars (left = image-specific; right = actions)
  function renderBars_SEARCH(){
    const left = $('leftBar_SEARCH'), right = $('rightBar_SEARCH');
    if (left) left.innerHTML = '';
    if (right) right.innerHTML = '';

    const leftNames = ["Info","Plans","Sections","Joints","Structure","Materials","Videos","Articles","Similar"];
    leftNames.forEach(n=>{
      const b = document.createElement('button');
      b.className = 'context-option-icon';
      b.setAttribute('data-tooltip', n);
      b.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>`;
      b.onclick = ()=> openInfo_SEARCH(n);
      left?.appendChild(b);
    });

    [
      ["Open Source", ()=> {/* open active PDF/link here */}],
      ["Edit in Egyir", ()=> {/* route with active id */}],
      ["Plans", ()=> openInfo_SEARCH("Plans")],
      ["Sections", ()=> openInfo_SEARCH("Sections")],
      ["Joints", ()=> openInfo_SEARCH("Joints")],
      ["Structure", ()=> openInfo_SEARCH("Structure")],
      ["Materials", ()=> openInfo_SEARCH("Materials")],
      ["Videos", ()=> openInfo_SEARCH("Videos")],
      ["Articles", ()=> openInfo_SEARCH("Articles")],
    ].forEach(([label,fn])=>{
      const btn = document.createElement('button');
      btn.className = 'image-option-icon';
      btn.setAttribute('data-tooltip', label);
      btn.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>`;
      btn.onclick = fn;
      right?.appendChild(btn);
    });
  }

  function activeForInfo_SEARCH(){
    return S_SEARCH.view==='single' ? S_SEARCH.results[S_SEARCH.index]
                                    : S_SEARCH.results[S_SEARCH.groupStart];
  }
  

  // ---------- Replace logic
  function assignReplace_SEARCH(slot, resultIndex){
    const N = S_SEARCH.results.length;
    S_SEARCH.groupStart = ((resultIndex - slot) % N + N) % N;
    document.querySelectorAll('.replace-drawer.active').forEach(d=>d.classList.remove('active'));
    renderPanel_SEARCH();
  }
  // expose for inline onclick
  window.__assignReplace_SEARCH = assignReplace_SEARCH;

  // ---------- Navigation (swipe/wheel/keys)
  function stepSize_SEARCH(){ return S_SEARCH.view==='single' ? 1 : (S_SEARCH.view==='double' ? 2 : 4); }
  function next_SEARCH(){
    if (S_SEARCH.view==='single'){
      S_SEARCH.index = (S_SEARCH.index + 1) % S_SEARCH.results.length;
    } else {
      S_SEARCH.groupStart = (S_SEARCH.groupStart + stepSize_SEARCH()) % S_SEARCH.results.length;
    }
    renderPanel_SEARCH(); renderBars_SEARCH();
  }
  function prev_SEARCH(){
    if (S_SEARCH.view==='single'){
      S_SEARCH.index = (S_SEARCH.index - 1 + S_SEARCH.results.length) % S_SEARCH.results.length;
    } else {
      const N = S_SEARCH.results.length;
      S_SEARCH.groupStart = (S_SEARCH.groupStart - stepSize_SEARCH() + N) % N;
    }
    renderPanel_SEARCH(); renderBars_SEARCH();
  }

  function wireNav_SEARCH(){
    const scroller = $('scroller_SEARCH') || any('scroller_SEARCH');
    if (!scroller) return;
    scroller.addEventListener('wheel', (e)=>{ e.preventDefault(); e.deltaY>0 ? next_SEARCH() : prev_SEARCH(); }, {passive:false});
    window.addEventListener('keydown', (e)=>{
      if (e.key==='ArrowDown') next_SEARCH();
      if (e.key==='ArrowUp')   prev_SEARCH();
      if (e.key==='+') any('zoomIn_SEARCH','zoomIn_SEARCH')?.click();
      if (e.key==='-') any('zoomOut_SEARCH','zoomOut_SEARCH')?.click();
    });
  }

  // ---------- Zoom buttons — ONLY switch among single/double/quad
  function wireZoom_SEARCH(){
    const plus  = any('zoomIn_SEARCH','zoomIn_SEARCH');
    const minus = any('zoomOut_SEARCH','zoomOut_SEARCH');
    if (plus){
      plus.onclick = ()=>{
        const i = VIEW_ORDER_SEARCH.indexOf(S_SEARCH.view);
        if (i < VIEW_ORDER_SEARCH.length - 1) setView_SEARCH(VIEW_ORDER_SEARCH[i+1]);
      };
    }
    if (minus){
      minus.onclick = ()=>{
        const i = VIEW_ORDER_SEARCH.indexOf(S_SEARCH.view);
        if (i > 0) setView_SEARCH(VIEW_ORDER_SEARCH[i-1]);
      };
    }
  }

  // ---------- Init once DOM is ready
  function init_SEARCH(){
    // Seed demo data so you can see it immediately
    S_SEARCH.results = demoResults_SEARCH();
    setView_SEARCH('single');      // start in single
    renderBars_SEARCH();
    wireZoom_SEARCH();
    wireNav_SEARCH();
  }
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init_SEARCH);
  } else {
    init_SEARCH();
  }
})();

window.addEventListener('load', () => {
  autoResizeTextarea();
  initTooltips();
  loadHistoryFromStorage(); // Generation history
  loadSearchHistoryFromStorage(); // Search history
  clearExpiredHistory();
  
  if (window.layoutAgent) {
    window.layoutAgent.checkLayout();
  }
});
// Handle search form in search layout
document.addEventListener('DOMContentLoaded', () => {
  const searchForm = document.querySelector('#searchStage .search-form');
  if(searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = document.getElementById('searchQueryDocked')?.value;
      if(query) {
        initializeSearchWithAI(query);
        addToSearchHistory(query);
      }
    });
  }
});


// Agent chat history
let agentChats = [];
let currentChatId = null;

function launchAgentLayout(initialMessage) {
  searchInput.value = '';
  searchInput.style.height = 'auto';
  uploadedImages = [];
  updateUploadedImagesDisplay();
  updateWordCounter();
  
  appRoot.classList.add('layout--agent');
  appRoot.classList.remove('layout--design', 'layout--search');
  
  // Initialize agent UI
  initializeAgentUI();
  
  if(initialMessage) {
    startNewChat(initialMessage);
  }
}

function initializeAgentUI() {
  const input = document.getElementById('agentInputGPT');
  const sendBtn = document.getElementById('agentSendGPT');
  const toggleBtn = document.getElementById('toggleSidebar');
  const sidebar = document.querySelector('.agent-sidebar');
  const newChatBtn = document.querySelector('.agent-new-chat');
  
  // Auto-resize input
  input?.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 200) + 'px';
    sendBtn.disabled = !input.value.trim();
  });
  
  // Send message
  input?.addEventListener('keydown', (e) => {
    if(e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if(input.value.trim()) {
        sendAgentMessage(input.value.trim());
      }
    }
  });
  
  sendBtn?.addEventListener('click', () => {
    if(input.value.trim()) {
      sendAgentMessage(input.value.trim());
    }
  });
  
  // Toggle sidebar
  toggleBtn?.addEventListener('click', () => {
    sidebar?.classList.toggle('collapsed');
  });
  
  // New chat
  newChatBtn?.addEventListener('click', () => {
    startNewChat();
  });
  
  // Load chat history
  loadAgentHistory();
}

function startNewChat(initialMessage) {
  currentChatId = Date.now().toString();
  const messagesContainer = document.getElementById('agentMessages');
  
  // Clear messages and show welcome
  messagesContainer.innerHTML = `
    <div class="agent-welcome">
      <h1>How can I help you today?</h1>
    </div>
  `;
  
  if(initialMessage) {
    setTimeout(() => sendAgentMessage(initialMessage), 100);
  }
}

function sendAgentMessage(text) {
  const messagesContainer = document.getElementById('agentMessages');
  const input = document.getElementById('agentInputGPT');
  
  // Remove welcome message if exists
  const welcome = messagesContainer.querySelector('.agent-welcome');
  if(welcome) welcome.remove();
  
  // Create message group
  const messageGroup = document.createElement('div');
  messageGroup.className = 'agent-message-group';
  
  // Add user message
  messageGroup.innerHTML = `
    <div class="agent-message-user">
      <div class="agent-avatar user">U</div>
      <div class="agent-message-content">${text}</div>
    </div>
    <div class="agent-message-assistant">
      <div class="agent-avatar assistant">AI</div>
      <div class="agent-message-content">
        <div class="typing-indicator">
          <span></span><span></span><span></span>
        </div>
      </div>
    </div>
  `;
  
  messagesContainer.appendChild(messageGroup);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
  
  // Clear input
  input.value = '';
  input.style.height = 'auto';
  document.getElementById('agentSendGPT').disabled = true;
  
  // Simulate response
  setTimeout(() => {
    const assistantContent = messageGroup.querySelector('.agent-message-assistant .agent-message-content');
    assistantContent.innerHTML = generateAgentResponse(text);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // Save to history
    saveToAgentHistory(text);
  }, 1500);
}

function generateAgentResponse(query) {
  const responses = {
    'design': 'I can help you with architectural design. Would you like to explore precedents, generate concepts, or analyze specific design elements?',
    'material': 'Let me help you with material selection. Are you looking for structural materials, finishes, or sustainable options?',
    'default': `I understand you're asking about "${query}". I can help with design concepts, technical details, precedent research, and material specifications. What specific aspect would you like to explore?`
  };
  
  for(let key in responses) {
    if(query.toLowerCase().includes(key)) {
      return responses[key];
    }
  }
  
  return responses.default;
}

function saveToAgentHistory(message) {
  const now = new Date();
  agentChats.push({
    id: currentChatId || Date.now().toString(),
    title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
    timestamp: now,
    messages: [{user: message, timestamp: now}]
  });
  
  updateAgentHistoryDisplay();
}

function loadAgentHistory() {
  // Load from localStorage if needed
  const stored = localStorage.getItem('esi_agent_history');
  if(stored) {
    try {
      agentChats = JSON.parse(stored);
    } catch(e) {
      agentChats = [];
    }
  }
  updateAgentHistoryDisplay();
}

function updateAgentHistoryDisplay() {
  const todayContainer = document.getElementById('agentTodayHistory');
  const yesterdayContainer = document.getElementById('agentYesterdayHistory');
  const weekContainer = document.getElementById('agentWeekHistory');
  
  if(!todayContainer) return;
  
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);
  
  todayContainer.innerHTML = '';
  yesterdayContainer.innerHTML = '';
  weekContainer.innerHTML = '';
  
  agentChats.forEach(chat => {
    const chatDate = new Date(chat.timestamp);
    const item = document.createElement('div');
    item.className = 'agent-history-item';
    item.textContent = chat.title;
    item.onclick = () => loadChat(chat.id);
    
    if(chatDate >= today) {
      todayContainer.appendChild(item);
    } else if(chatDate >= yesterday) {
      yesterdayContainer.appendChild(item);
    } else if(chatDate >= weekAgo) {
      weekContainer.appendChild(item);
    }
  });
  
  // Save to localStorage
  try {
    localStorage.setItem('esi_agent_history', JSON.stringify(agentChats));
  } catch(e) {
    console.log('Could not save agent history');
  }
}

function loadChat(chatId) {
  const chat = agentChats.find(c => c.id === chatId);
  if(chat) {
    currentChatId = chatId;
    // Load messages into view
    console.log('Loading chat:', chat);
  }
}

// Add typing indicator CSS
const typingCSS = `
.typing-indicator {
  display: flex;
  gap: 4px;
}
.typing-indicator span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #888;
  animation: typing-bounce 1.4s infinite;
}
.typing-indicator span:nth-child(2) {
  animation-delay: 0.2s;
}
.typing-indicator span:nth-child(3) {
  animation-delay: 0.4s;
}
@keyframes typing-bounce {
  0%, 60%, 100% { transform: translateY(0); }
  30% { transform: translateY(-10px); }
}
`;

// Add typing CSS to document
const style = document.createElement('style');
style.textContent = typingCSS;
document.head.appendChild(style);


