/* ===== Search Module ===== */

// Search state management
const SearchState = {
  history: [],
  results: [],
  activeIndex: 0,
  view: 'single', // 'single' | 'double' | 'quad'
  zoom: 1,
  groupStart: 0,
  currentQuery: '',
  searchMode: 'generate' // 'generate' | 'search' | 'agent'
};

// AI Agent for analyzing search images and generating contextual options
class SearchImageAgent {
  constructor() {
    this.imageAnalysisCache = new Map();
  }
  
  analyzeSearchImage(searchResult) {
    if (this.imageAnalysisCache.has(searchResult.id)) {
      return this.imageAnalysisCache.get(searchResult.id);
    }
    
    const analysis = {
      buildingType: this.detectBuildingType(searchResult),
      hasPlans: this.checkForPlans(searchResult),
      hasSections: this.checkForSections(searchResult),
      architecturalStyle: this.detectStyle(searchResult),
      suggestedOptions: this.generateContextualOptions(searchResult)
    };
    
    this.imageAnalysisCache.set(searchResult.id, analysis);
    return analysis;
  }
  
  detectBuildingType(result) {
    const title = (result.title || '').toLowerCase();
    if (title.includes('house') || title.includes('residential')) return 'residential';
    if (title.includes('tower') || title.includes('commercial')) return 'commercial';
    if (title.includes('pavilion') || title.includes('greenhouse')) return 'pavilion';
    return 'mixed-use';
  }
  
  checkForPlans(result) {
    return Math.random() > 0.5; // Simulated - replace with real logic
  }
  
  checkForSections(result) {
    return Math.random() > 0.5; // Simulated - replace with real logic
  }
  
  detectStyle(result) {
    const styles = ['modern', 'contemporary', 'classical', 'brutalist', 'minimalist'];
    return styles[Math.floor(Math.random() * styles.length)];
  }
  
  generateContextualOptions(result) {
    const options = [];
    const buildingType = this.detectBuildingType(result);
    
    // Base options
    options.push({
      id: 'details',
      icon: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
      tooltip: 'Building Details',
      action: 'showDetails'
    });
    
    // Plans option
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
    
    // Sections option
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
    
    // Construction details
    options.push({
      id: 'construction',
      icon: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
      tooltip: 'Construction Details',
      action: 'showConstruction'
    });
    
    // Environmental/sustainability
    options.push({
      id: 'sustainability',
      icon: '<path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>',
      tooltip: 'Sustainability Features',
      action: 'showSustainability'
    });
    
    return options;
  }
  
  generateMediaOptions(result) {
    const options = [];
    
    options.push(
      {
        id: 'videos',
        icon: '<polygon points="5 3 19 12 5 21 5 3"/>',
        tooltip: 'Related Videos',
        action: 'showVideos'
      },
      {
        id: 'articles',
        icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
        tooltip: 'Articles & Texts',
        action: 'showArticles'
      },
      {
        id: 'stories',
        icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
        tooltip: 'Stories & History',
        action: 'showStories'
      },
      {
        id: 'info',
        icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
        tooltip: 'Building Information',
        action: 'showBuildingInfo'
      },
      {
        id: 'location',
        icon: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
        tooltip: 'Location & Maps',
        action: 'showLocation'
      },
      {
        id: 'tour',
        icon: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
        tooltip: 'Virtual Tour',
        action: 'startTour'
      },
      {
        id: 'resources',
        icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
        tooltip: 'Download Resources',
        action: 'downloadResources'
      },
      {
        id: 'related',
        icon: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
        tooltip: 'Related Buildings',
        action: 'showRelated'
      }
    );
    
    return options;
  }
}

// Search History Management
const SearchHistory = {
  load() {
    const stored = localStorage.getItem('esi_search_history');
    if (stored) {
      try {
        const data = JSON.parse(stored);
        const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
        SearchState.history = data.filter(item => {
          const itemDate = new Date(item.date || Date.now()).getTime();
          return itemDate > oneMonthAgo;
        });
      } catch(e) {
        SearchState.history = [];
      }
    }
  },
  
  save() {
    try {
      localStorage.setItem('esi_search_history', JSON.stringify(SearchState.history));
    } catch(e) {
      console.log('Could not save search history');
    }
  },
  
  add(query) {
    const timestamp = new Date();
    SearchState.history.unshift({
      text: query,
      time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      date: timestamp.toISOString(),
      mode: 'search'
    });
    
    if (SearchState.history.length > 50) {
      SearchState.history = SearchState.history.slice(0, 50);
    }
    this.save();
    this.render();
  },
  
  clear() {
    SearchState.history = [];
    this.save();
    this.render();
  },
  
  render() {
    const container = document.getElementById('searchHistoryItems');
    if (!container) return;
    
    container.innerHTML = '';
    
    SearchState.history.forEach((item, index) => {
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
        if (searchInput) {
          searchInput.value = item.text;
          SearchModule.initialize(item.text);
        }
      });
      
      container.appendChild(historyItem);
    });
  }
};

// Search Grid Management
const SearchGrid = {
  render() {
    const grid = document.getElementById('grid_SEARCH');
    if (!grid) return;
    
    grid.innerHTML = '';
    grid.className = SearchState.view; // 'single', 'double', or 'quad'
    
    if (SearchState.view === 'single') {
      const card = this.createCard(SearchState.results[SearchState.activeIndex], SearchState.activeIndex);
      grid.appendChild(card);
    } else {
      const count = SearchState.view === 'double' ? 2 : 4;
      for (let i = 0; i < count; i++) {
        const idx = (SearchState.groupStart + i) % SearchState.results.length;
        const card = this.createCard(SearchState.results[idx], idx, i);
        grid.appendChild(card);
      }
    }
  },
  
  createCard(result, index, slot = -1) {
    const card = document.createElement('div');
    card.className = 'img-card';
    
    if (!result) {
      card.innerHTML = '<div class="pad">No result</div>';
      return card;
    }
    
    card.innerHTML = `
      ${slot > -1 ? `
        <div class="slot-tools">
          <button onclick="SearchModule.openReplace(${slot})">Replace</button>
        </div>
      ` : ''}
      <div class="pad">
        <div style="width:100%;height:100%;background:#2a2a2a;display:flex;align-items:center;justify-content:center;color:#666;font-size:14px;border-radius:10px;">
          ${result.image ? '🏛️' : '📄'}<br>${result.title}
        </div>
      </div>
      <div class="img-cap">${result.source || ''}</div>
    `;
    
    card.addEventListener('click', () => {
      SearchModule.setActiveImage(index);
    });
    
    return card;
  },
  
  updateZoom(value) {
    SearchState.zoom = Math.max(0.4, Math.min(3, value));
    document.querySelectorAll('#grid_SEARCH .pad img').forEach(img => {
      img.style.transform = `scale(${SearchState.zoom})`;
    });
  },
  
  setView(view) {
    SearchState.view = view;
    this.render();
  }
};

// Search UI Controllers
const SearchControllers = {
  initializeControls() {
    // Zoom controls
    const zoomIn = document.getElementById('zoomIn_SEARCH');
    const zoomOut = document.getElementById('zoomOut_SEARCH');
    
    if (zoomIn) {
      zoomIn.onclick = () => {
        const views = ['single', 'double', 'quad'];
        const currentIdx = views.indexOf(SearchState.view);
        if (currentIdx < views.length - 1) {
          SearchGrid.setView(views[currentIdx + 1]);
        } else {
          SearchGrid.updateZoom(SearchState.zoom + 0.1);
        }
      };
    }
    
    if (zoomOut) {
      zoomOut.onclick = () => {
        const views = ['single', 'double', 'quad'];
        const currentIdx = views.indexOf(SearchState.view);
        if (currentIdx > 0) {
          SearchGrid.setView(views[currentIdx - 1]);
        } else {
          SearchGrid.updateZoom(SearchState.zoom - 0.1);
        }
      };
    }
    
    // Scroll/keyboard navigation
    const scroller = document.getElementById('scroller_SEARCH');
    if (scroller) {
      scroller.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (e.deltaY > 0) {
          this.next();
        } else {
          this.prev();
        }
      }, { passive: false });
    }
    
    window.addEventListener('keydown', (e) => {
      if (!document.getElementById('searchStage')?.style.display) return;
      
      if (e.key === 'ArrowDown') this.next();
      if (e.key === 'ArrowUp') this.prev();
      if (e.key === '+') zoomIn?.click();
      if (e.key === '-') zoomOut?.click();
    });
  },
  
  next() {
    const step = SearchState.view === 'single' ? 1 : (SearchState.view === 'double' ? 2 : 4);
    if (SearchState.view === 'single') {
      SearchState.activeIndex = (SearchState.activeIndex + 1) % SearchState.results.length;
    } else {
      SearchState.groupStart = (SearchState.groupStart + step) % SearchState.results.length;
    }
    SearchGrid.render();
    SearchModule.updateSidebars();
  },
  
  prev() {
    const step = SearchState.view === 'single' ? 1 : (SearchState.view === 'double' ? 2 : 4);
    if (SearchState.view === 'single') {
      SearchState.activeIndex = (SearchState.activeIndex - 1 + SearchState.results.length) % SearchState.results.length;
    } else {
      SearchState.groupStart = (SearchState.groupStart - step + SearchState.results.length) % SearchState.results.length;
    }
    SearchGrid.render();
    SearchModule.updateSidebars();
  }
};

// Mock search results generator
const SearchData = {
  getMockResults(query) {
    return [
      { 
        id: 's1',
        title: 'Glass House by Philip Johnson', 
        type: 'precedent', 
        source: 'ArchDaily', 
        image: true 
      },
      { 
        id: 's2',
        title: 'Modern Greenhouse Design', 
        type: 'image', 
        source: 'Pinterest', 
        image: true 
      },
      { 
        id: 's3',
        title: 'Sustainable Glass Materials', 
        type: 'material', 
        source: 'Dezeen', 
        image: false 
      },
      { 
        id: 's4',
        title: 'Cliff House by Modscape', 
        type: 'precedent', 
        source: 'ArchDaily', 
        image: true 
      },
      { 
        id: 's5',
        title: 'Steel Frame Systems', 
        type: 'material', 
        source: 'Dezeen', 
        image: false 
      },
      { 
        id: 's6',
        title: 'Garden Pavilion Concepts', 
        type: 'image', 
        source: 'Pinterest', 
        image: true 
      },
      { 
        id: 's7',
        title: 'Structural Glass Solutions', 
        type: 'material', 
        source: 'Dezeen', 
        image: false 
      },
      { 
        id: 's8',
        title: 'Fallingwater by Frank Lloyd Wright', 
        type: 'precedent', 
        source: 'ArchDaily', 
        image: true 
      }
    ];
  }
};

// Main Search Module
const SearchModule = {
  agent: null,
  
  init() {
    this.agent = new SearchImageAgent();
    SearchHistory.load();
    SearchControllers.initializeControls();
    this.attachEventListeners();
  },
  
  attachEventListeners() {
    // Search form submission
    const searchForm = document.querySelector('#searchStage .search-form');
    if (searchForm) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const query = document.getElementById('searchQueryDocked')?.value;
        if (query) {
          this.initialize(query);
        }
      });
    }
  },
  
  initialize(query) {
    if (!query) return;
    
    // Save to history
    SearchHistory.add(query);
    
    // Get search results
    SearchState.results = SearchData.getMockResults(query);
    SearchState.currentQuery = query;
    SearchState.activeIndex = 0;
    SearchState.groupStart = 0;
    SearchState.view = 'single';
    SearchState.zoom = 1;
    
    // Render grid
    SearchGrid.render();
    
    // Update sidebars for first result
    if (SearchState.results.length > 0) {
      this.updateSidebars();
    }
  },
  
  setActiveImage(index) {
    SearchState.activeIndex = index;
    
    // Highlight active card
    document.querySelectorAll('#grid_SEARCH .img-card').forEach((card, i) => {
      card.style.border = i === index ? '2px solid #4a4af0' : 'none';
    });
    
    this.updateSidebars();
  },
  
  updateSidebars() {
    const currentResult = SearchState.results[SearchState.activeIndex];
    if (!currentResult) return;
    
    // Get AI analysis
    const analysis = this.agent.analyzeSearchImage(currentResult);
    const mediaOptions = this.agent.generateMediaOptions(currentResult);
    
    // Update left sidebar (contextual options)
    const leftBar = document.getElementById('searchContextBar');
    if (leftBar) {
      leftBar.innerHTML = '';
      leftBar.style.display = 'flex';
      
      analysis.suggestedOptions.forEach(option => {
        const btn = document.createElement('button');
        btn.className = 'context-option-icon';
        btn.setAttribute('data-tooltip', option.tooltip);
        btn.setAttribute('aria-label', option.tooltip);
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${option.icon}</svg>`;
        btn.onclick = () => this.handleContextAction(option.action, currentResult);
        leftBar.appendChild(btn);
      });
    }
    
    // Update right sidebar (media options)
    const rightBar = document.getElementById('searchMediaBar');
    if (rightBar) {
      rightBar.innerHTML = '';
      rightBar.style.display = 'flex';
      
      mediaOptions.forEach(option => {
        const btn = document.createElement('button');
        btn.className = 'image-option-icon';
        btn.setAttribute('data-tooltip', option.tooltip);
        btn.setAttribute('aria-label', option.tooltip);
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${option.icon}</svg>`;
        btn.onclick = () => this.handleMediaAction(option.action, currentResult);
        rightBar.appendChild(btn);
      });
    }
    
    // Re-initialize tooltips
    if (window.initTooltips) {
      window.initTooltips();
    }
  },
  
  handleContextAction(action, result) {
    switch(action) {
      case 'showDetails':
        this.showBuildingDetails(result);
        break;
      case 'viewPlans':
        this.showExistingPlans(result);
        break;
      case 'generatePlans':
        this.generateAIPlans(result);
        break;
      case 'viewSections':
        this.showExistingSections(result);
        break;
      case 'generateSections':
        this.generateAISections(result);
        break;
      default:
        console.log('Context action:', action, 'for', result.title);
    }
  },
  
  handleMediaAction(action, result) {
    switch(action) {
      case 'showVideos':
        this.showRelatedVideos(result);
        break;
      case 'showArticles':
        this.showRelatedArticles(result);
        break;
      case 'showStories':
        this.showBuildingStories(result);
        break;
      case 'showBuildingInfo':
        this.showDetailedInfo(result);
        break;
      default:
        console.log('Media action:', action, 'for', result.title);
    }
  },
  
  // Action implementations
  showBuildingDetails(result) {
    alert(`Building Details:\n${result.title}\n\nType: ${result.type}\nSource: ${result.source}`);
  },
  
  showExistingPlans(result) {
    console.log('Showing existing plans for:', result.title);
  },
  
  generateAIPlans(result) {
    const panel = document.querySelector('#searchStage .image-panel');
    if (panel) {
      panel.innerHTML = `
        <div style="padding:20px; text-align:center;">
          <div class="spin">⚙️</div>
          <p>AI is analyzing ${result.title} and generating floor plans...</p>
          <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
        </div>
      `;
      
      setTimeout(() => {
        panel.innerHTML = `<div style="padding:20px;">AI Generated Plans for ${result.title}</div>`;
      }, 3000);
    }
  },
  
  showExistingSections(result) {
    console.log('Showing existing sections for:', result.title);
  },
  
  generateAISections(result) {
    const panel = document.querySelector('#searchStage .image-panel');
    if (panel) {
      panel.innerHTML = `
        <div style="padding:20px; text-align:center;">
          <div class="spin">⚙️</div>
          <p>AI is analyzing ${result.title} and generating sections...</p>
          <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
        </div>
      `;
      
      setTimeout(() => {
        panel.innerHTML = `<div style="padding:20px;">AI Generated Sections for ${result.title}</div>`;
      }, 3000);
    }
  },
  
  showRelatedVideos(result) {
    const imagePanel = document.querySelector('#searchStage .image-panel');
    if (imagePanel) {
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
  },
  
  showRelatedArticles(result) {
    alert(`Related Articles for ${result.title}:\n\n1. Design Analysis\n2. Construction Details\n3. Historical Context`);
  },
  
  showBuildingStories(result) {
    alert(`Stories & History:\n${result.title}\n\nArchitectural significance and historical context...`);
  },
  
  showDetailedInfo(result) {
    alert(`Detailed Information:\n${result.title}\n\nType: ${result.type}\nSource: ${result.source}\n\nAdditional metadata...`);
  },
  
  openReplace(slot) {
    // Implementation for replace drawer
    console.log('Opening replace drawer for slot:', slot);
  },
  
  // Launch search layout
  launch(query) {
    const appRoot = document.getElementById('appRoot');
    if (appRoot) {
      appRoot.classList.add('layout--search');
      appRoot.classList.remove('layout--design', 'layout--agent');
    }
    
    // Initialize search with query
    if (query) {
      this.initialize(query);
    }
  }
};

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => SearchModule.init());
} else {
  SearchModule.init();
}

// Export for global access
window.SearchModule = SearchModule;
window.SearchHistory = SearchHistory;
window.SearchState = SearchState;
window.searchImageAgent = new SearchImageAgent();

// Global functions for inline event handlers
window.runSearch_SEARCH = (query) => SearchModule.initialize(query);
window.clearSearchHistory = () => SearchHistory.clear();
window.toggleSearchHistory = () => {
  const platform = document.getElementById('searchHistoryPlatform');
  if (platform) {
    platform.classList.toggle('collapsed');
  }
};