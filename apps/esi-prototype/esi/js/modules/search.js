// Search functionality - handles search mode and AI-powered search analysis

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
    return Math.random() > 0.5;
  }

  checkForSections(result) {
    return Math.random() > 0.5;
  }

  detectStyle(result) {
    const styles = ['modern', 'contemporary', 'classical', 'brutalist', 'minimalist'];
    return styles[Math.floor(Math.random() * styles.length)];
  }

  generateContextualOptions(result) {
    const options = [];
    const buildingType = this.detectBuildingType(result);

    options.push({
      id: 'details',
      icon: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
      tooltip: 'Building Details',
      action: 'showDetails'
    });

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

    options.push({
      id: 'construction',
      icon: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
      tooltip: 'Construction Details',
      action: 'showConstruction'
    });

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

    options.push({
      id: 'videos',
      icon: '<polygon points="5 3 19 12 5 21 5 3"/>',
      tooltip: 'Related Videos',
      action: 'showVideos'
    });

    options.push({
      id: 'articles',
      icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
      tooltip: 'Articles & Texts',
      action: 'showArticles'
    });

    options.push({
      id: 'stories',
      icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
      tooltip: 'Stories & History',
      action: 'showStories'
    });

    options.push({
      id: 'info',
      icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
      tooltip: 'Building Information',
      action: 'showBuildingInfo'
    });

    options.push({
      id: 'location',
      icon: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
      tooltip: 'Location & Maps',
      action: 'showLocation'
    });

    options.push({
      id: 'tour',
      icon: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
      tooltip: 'Virtual Tour',
      action: 'startTour'
    });

    options.push({
      id: 'resources',
      icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
      tooltip: 'Download Resources',
      action: 'downloadResources'
    });

    options.push({
      id: 'related',
      icon: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
      tooltip: 'Related Buildings',
      action: 'showRelated'
    });

    return options;
  }
}

// Initialize the search AI agent
const searchImageAgent = new SearchImageAgent();

// Search history
let searchHistory = [];

function loadSearchHistoryFromStorage() {
  const stored = localStorage.getItem('esi_search_history');
  if (stored) {
    try {
      const data = JSON.parse(stored);
      const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      searchHistory = data.filter(item => {
        const itemDate = new Date(item.date || Date.now()).getTime();
        return itemDate > oneMonthAgo;
      });
    } catch (e) {
      searchHistory = [];
    }
  }
}

function saveSearchHistoryToStorage() {
  try {
    localStorage.setItem('esi_search_history', JSON.stringify(searchHistory));
  } catch (e) {
    console.log('Could not save search history');
  }
}

function addToSearchHistory(query) {
  const timestamp = new Date();
  searchHistory.unshift({
    text: query,
    time: timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: timestamp.toISOString(),
    mode: 'search'
  });

  if (searchHistory.length > 50) searchHistory = searchHistory.slice(0, 50);
  updateSearchHistoryDisplay();
  saveSearchHistoryToStorage();
}

function updateSearchHistoryDisplay() {
  const historyContainer = document.getElementById('searchHistoryItems');
  if (!historyContainer) return;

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
      if (searchInput) {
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
  if (platform) {
    platform.classList.toggle('collapsed');
  }
}

function launchSearchLayout(query) {
  if (query) {
    addToSearchHistory(query);
  }

  const searchInput = document.getElementById('searchInput');
  const uploadedImages = window.uploadedImages || [];

  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  uploadedImages.length = 0;

  if (typeof updateUploadedImagesDisplay === 'function') updateUploadedImagesDisplay();
  if (typeof updateWordCounter === 'function') updateWordCounter();

  const appRoot = document.getElementById('appRoot');
  if (appRoot) {
    appRoot.classList.add('layout--search');
    appRoot.classList.remove('layout--design', 'layout--agent');
  }

  const searchAreaSearch = document.getElementById('searchAreaSearch');
  const searchWrapper = document.getElementById('searchWrapper');
  if (searchAreaSearch && searchWrapper) {
    searchWrapper.classList.add('docked');
    searchAreaSearch.insertBefore(searchWrapper, searchAreaSearch.firstChild);

    const dockedInput = document.getElementById('searchQueryDocked');
    if (dockedInput) {
      dockedInput.value = query || '';
    }
  }

  updateSearchHistoryDisplay();

  if (query) {
    initializeSearchWithAI(query);
  }
}

function initializeSearchWithAI(query) {
  const searchResults = mockSearchResults.map((result, i) => ({
    ...result,
    id: `search-${i}`,
    imageUrl: `#placeholder-${i}`
  }));

  const grid = document.getElementById('grid_SEARCH');
  if (!grid) {
    console.error('Search grid not found');
    return;
  }

  grid.innerHTML = '';
  grid.className = 'single';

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

    card.addEventListener('click', () => {
      updateSearchSidebarsWithAI(result, index);
      document.querySelectorAll('#grid_SEARCH .img-card').forEach((c, i) => {
        c.style.border = i === index ? '2px solid #4a4af0' : 'none';
      });
    });

    grid.appendChild(card);
  });

  if (searchResults.length > 0) {
    updateSearchSidebarsWithAI(searchResults[0], 0);
  }
}

function updateSearchSidebarsWithAI(searchResult, index) {
  const analysis = searchImageAgent.analyzeSearchImage(searchResult);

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
      btn.onclick = () => {
        console.log('Context action:', option.action, searchResult);
        showSearchContextInfo(option.action, searchResult);
      };
      leftBar.appendChild(btn);
    });
  }

  const rightBar = document.getElementById('searchMediaBar');
  if (rightBar) {
    rightBar.innerHTML = '';
    rightBar.style.display = 'flex';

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

  initTooltips();
}

function showSearchContextInfo(action, result) {
  alert(`Context Action: ${action}\nFor: ${result.title}\n\nThis would show relevant ${action} information.`);
}

function showSearchMediaInfo(action, result) {
  alert(`Media Action: ${action}\nFor: ${result.title}\n\nThis would show ${action} content.`);
}

function showVideo(result) {
  const imagePanel = document.querySelector('#searchStage .image-panel');
  const screenHeight = window.innerHeight;
  const maxVideoHeight = screenHeight * 0.7;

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

function generateAIPlans(result) {
  const panel = document.getElementById('searchImagePanel');
  panel.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <div class="spin">⚙️</div>
      <p>AI is analyzing ${result.title} and generating floor plans...</p>
      <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
    </div>
  `;

  setTimeout(() => {
    panel.innerHTML = `<img src="ai-generated-plan.jpg" alt="AI Generated Plan">`;
  }, 3000);
}

function generateAISections(result) {
  const panel = document.querySelector('#searchStage .image-panel');
  panel.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <div class="spin">⚙️</div>
      <p>AI is analyzing ${result.title} and generating sections...</p>
      <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
    </div>
  `;

  setTimeout(() => {
    panel.innerHTML = `<img src="ai-generated-plan.jpg" alt="AI Sections">`;
  }, 3000);
}

// Search state management
const S_SEARCH = {
  results: [],
  view: 'single',
  zoom: 1,
  index: 0,
  groupStart: 0,
  history: []
};

/* ============ ENTRY POINT ============ */
function runSearch_SEARCH(query) {
  const q = (query || "").trim();
  if (!q) return;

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
          ${r.title} ${r.source ? "· " + r.source : ""} ${r.type ? "· " + r.type : ""}
        </div>
      </div>
    `;
    // select-on-click (so left/right bars update per image)
    card.addEventListener('click', () => setActiveSearchImage(i));
    grid.appendChild(card);
  });

  // 4) hook zoom buttons
  document.getElementById('zoomIn_SEARCH').onclick = () => setSearchZoom(S_SEARCH.zoom + 0.1);
  document.getElementById('zoomOut_SEARCH').onclick = () => setSearchZoom(Math.max(0.4, S_SEARCH.zoom - 0.1));

  // 5) initialize bars for the first image
  setActiveSearchImage(0);

  // 6) ensure snap behavior mirrors generation (keyboard + wheel)
  enableSearchSnapControls();
}

// MINUS
document.getElementById('zoomOut_SEARCH').onclick = () => {
  if (S_SEARCH.view === 'quad') {          // 4 -> 2
    S_SEARCH.view = 'double';
    S_SEARCH.zoom = 1;
  } else if (S_SEARCH.view === 'double') { // 2 -> 1
    S_SEARCH.view = 'single';
    S_SEARCH.zoom = 1;
  } else {                         // in single: zoom in a bit (optional)
    S_SEARCH.zoom = Math.min(3, S_SEARCH.zoom + 0.1);
    updateZoom_SEARCH();
    return;
  }
  renderPanel_SEARCH(); renderBars_SEARCH();
};

function wireControls_SEARCH() {
  // PLUS
  document.getElementById('zoomIn_SEARCH').onclick = () => {
    if (S_SEARCH.view === 'single') {        // 1 -> 2
      S_SEARCH.view = 'double';
      S_SEARCH.zoom = 1;
    } else if (S_SEARCH.view === 'double') { // 2 -> 4
      S_SEARCH.view = 'quad';
      S_SEARCH.zoom = 0.95;
    } else {                         // already 4: make images a bit smaller (optional)
      S_SEARCH.zoom = Math.max(0.5, S_SEARCH.zoom - 0.1);
      updateZoom_SEARCH();
      return;
    }
    renderPanel_SEARCH(); renderBars_SEARCH();
  };

  

  // wheel/keys -> snap by 1, 2, or 4
  const scroller = document.getElementById('scroller_SEARCH');
  scroller.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.deltaY > 0) next_SEARCH(); else prev_SEARCH();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') next_SEARCH();
    if (e.key === 'ArrowUp') prev_SEARCH();
  });
}

function updateZoom_SEARCH() {
  document.querySelectorAll('#grid_SEARCH .zoomTarget_SEARCH img')
    .forEach(img => img.style.transform = `scale(${S_SEARCH.zoom})`);
}

/* Snap between images (single) or groups of 4 (compare) */
function next_SEARCH() {
  if (S_SEARCH.view === 'single') {
    S_SEARCH.index = (S_SEARCH.index + 1) % S_SEARCH.results.length;
  } else {
    S_SEARCH.groupStart = (S_SEARCH.groupStart + stepSize()) % S_SEARCH.results.length;
  }
  renderPanel_SEARCH(); renderBars_SEARCH();
}
function prev_SEARCH() {
  if (S_SEARCH.view === 'single') {
    S_SEARCH.index = (S_SEARCH.index - 1 + S_SEARCH.results.length) % S_SEARCH.results.length;
  } else {
    S_SEARCH.groupStart = (S_SEARCH.groupStart - stepSize() + S_SEARCH.results.length) % S_SEARCH.results.length;
  }
  renderPanel_SEARCH(); renderBars_SEARCH();
}

function wireNav_SEARCH() {
  const scroller = $('scroller_SEARCH') || any('scroller_SEARCH');
  if (!scroller) return;
  scroller.addEventListener('wheel', (e) => { e.preventDefault(); e.deltaY > 0 ? next_SEARCH() : prev_SEARCH(); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') next_SEARCH();
    if (e.key === 'ArrowUp') prev_SEARCH();
    if (e.key === '+') any('zoomIn_SEARCH', 'zoomIn_SEARCH')?.click();
    if (e.key === '-') any('zoomOut_SEARCH', 'zoomOut_SEARCH')?.click();
  });
}

 // ---------- Zoom buttons — ONLY switch among single/double/quad
 function wireZoom_SEARCH() {
  const plus = any('zoomIn_SEARCH', 'zoomIn_SEARCH');
  const minus = any('zoomOut_SEARCH', 'zoomOut_SEARCH');
  if (plus) {
    plus.onclick = () => {
      const i = VIEW_ORDER_SEARCH.indexOf(S_SEARCH.view);
      if (i < VIEW_ORDER_SEARCH.length - 1) setView_SEARCH(VIEW_ORDER_SEARCH[i + 1]);
    };
  }
  if (minus) {
    minus.onclick = () => {
      const i = VIEW_ORDER_SEARCH.indexOf(S_SEARCH.view);
      if (i > 0) setView_SEARCH(VIEW_ORDER_SEARCH[i - 1]);
    };
  }
}


// Handle search form in search layout
document.addEventListener('DOMContentLoaded', () => {
  const searchForm = document.querySelector('#searchStage .search-form');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = document.getElementById('searchQueryDocked')?.value;
      if (query) {
        initializeSearchWithAI(query);
        addToSearchHistory(query);
      }
    });
  }

  loadSearchHistoryFromStorage();
});

// Export search functions globally
window.clearSearchHistory = clearSearchHistory;
window.toggleSearchHistory = toggleSearchHistory;