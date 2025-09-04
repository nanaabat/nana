// search-layout-enhanced.js - Complete search functionality with mock images

// Search state
let searchState = {
  gridColumns: 1,
  results: [],
  hasActiveSearch: false,
  attachedFiles: [],
  currentQuery: '',
  history: [],
  activeFilters: new Set()
};

// Mock image generator with different aspect ratios
function generateMockImages(query, count = 24) {
  const mockImages = [];
  const aspectRatios = ['landscape', 'portrait', 'square', 'ultrawide'];
  const imageTypes = ['Photo', 'Render', 'Sketch', 'Diagram', 'Plan', '3D View'];
  
  for (let i = 0; i < count; i++) {
    // Mix different aspect ratios
    let aspectRatio;
    if (i % 4 === 0) aspectRatio = 'landscape';
    else if (i % 4 === 1) aspectRatio = 'portrait';
    else if (i % 4 === 2) aspectRatio = 'square';
    else aspectRatio = 'ultrawide';
    
    // Sometimes pair landscape with portrait
    if (i % 6 === 0 && i < count - 1) {
      mockImages.push({
        id: i,
        title: `${query} - ${imageTypes[i % imageTypes.length]} ${i + 1}`,
        aspectRatio: 'landscape',
        type: imageTypes[i % imageTypes.length],
        paired: true
      });
      i++;
      mockImages.push({
        id: i,
        title: `${query} - ${imageTypes[i % imageTypes.length]} ${i + 1}`,
        aspectRatio: 'portrait',
        type: imageTypes[i % imageTypes.length],
        paired: true
      });
    } else {
      mockImages.push({
        id: i,
        title: `${query} - ${imageTypes[i % imageTypes.length]} ${i + 1}`,
        aspectRatio: aspectRatio,
        type: imageTypes[i % imageTypes.length],
        paired: false
      });
    }
  }
  
  return mockImages;
}

// Create mock image card HTML
function createMockImageCard(image) {
  const aspectClass = image.aspectRatio;
  const color = {
    'landscape': '#4a90e2',
    'portrait': '#e24a90',
    'square': '#90e24a',
    'ultrawide': '#e2904a'
  }[aspectClass] || '#666';
  
  return `
    <div class="mock-image-card ${aspectClass}" 
         style="border-color: ${color}33;"
         data-id="${image.id}">
      <div class="mock-image-label">
        <div style="font-size: 12px; color: ${color}; margin-bottom: 4px;">
          ${image.aspectRatio.toUpperCase()}
        </div>
        <div style="font-size: 14px; color: #999;">
          ${image.type}
        </div>
        <div style="font-size: 11px; color: #666; margin-top: 4px;">
          Image ${image.id + 1}
        </div>
      </div>
    </div>
  `;
}

// Initialize search layout
function initSearchLayout() {
  const grid = document.getElementById('grid_SEARCH');
  const contextBar = document.getElementById('searchContextBar');
  const mediaBar = document.getElementById('searchMediaBar');
  
  // Create context bar if it doesn't exist
  if (!contextBar) {
    const imageArea = document.querySelector('#searchStage .image-area');
    if (imageArea) {
      const newContextBar = document.createElement('div');
      newContextBar.className = 'search-context-bar';
      newContextBar.id = 'searchContextBar';
      imageArea.appendChild(newContextBar);
    }
  }
  
  // Create media bar if it doesn't exist
  if (!mediaBar) {
    const imageArea = document.querySelector('#searchStage .image-area');
    if (imageArea) {
      const newMediaBar = document.createElement('div');
      newMediaBar.className = 'search-media-bar';
      newMediaBar.id = 'searchMediaBar';
      imageArea.appendChild(newMediaBar);
    }
  }
  
  // Initialize with welcome state
  if (grid && !searchState.hasActiveSearch) {
    searchState.gridColumns = 1;
    grid.className = 'single';
    grid.innerHTML = `
      <div style="
        padding: 60px 20px;
        text-align: center;
        color: #666;
      ">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" style="margin: 0 auto 30px; opacity: 0.5;">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="M21 21l-4.35-4.35"></path>
        </svg>
        <h2 style="color: #999; font-size: 24px; margin-bottom: 12px;">Search & Discover</h2>
        <p style="font-size: 14px; line-height: 1.5; max-width: 400px; margin: 0 auto;">
          Enter keywords, attach images or files, or use both to find exactly what you need
        </p>
      </div>
    `;
  }
  
  setupOptionBars();
  setupGridControls();
}

// Setup option bars with icons
function setupOptionBars() {
  const contextBar = document.getElementById('searchContextBar');
  const mediaBar = document.getElementById('searchMediaBar');
  
  if (contextBar) {
    contextBar.innerHTML = '';
    
    // Context/filter options (left side)
    const contextOptions = [
      { icon: '<rect x="3" y="3" width="18" height="18" rx="2"/>', tooltip: 'All Results', id: 'all' },
      { icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>', tooltip: 'Favorites', id: 'favorites' },
      { icon: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', tooltip: 'Recent', id: 'recent' },
      { icon: '<path d="M19 21l-7-5L5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>', tooltip: 'Saved', id: 'saved' },
      { icon: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>', tooltip: 'Tagged', id: 'tagged' }
    ];
    
    contextOptions.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'search-option-icon';
      btn.setAttribute('data-tooltip', opt.tooltip);
      btn.setAttribute('data-filter', opt.id);
      btn.innerHTML = `<svg viewBox="0 0 24 24">${opt.icon}</svg>`;
      
      btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        if (btn.classList.contains('active')) {
          searchState.activeFilters.add(opt.id);
        } else {
          searchState.activeFilters.delete(opt.id);
        }
        applyFilters();
      });
      
      contextBar.appendChild(btn);
    });
    
    // Add custom filter button
    const addBtn = document.createElement('button');
    addBtn.className = 'add-search-option';
    addBtn.setAttribute('data-tooltip', 'Add Filter');
    addBtn.innerHTML = `
      <svg viewBox="0 0 24 24">
        <line x1="12" y1="5" x2="12" y2="19"></line>
        <line x1="5" y1="12" x2="19" y2="12"></line>
      </svg>
    `;
    addBtn.addEventListener('click', () => {
      console.log('Add custom filter');
    });
    contextBar.appendChild(addBtn);
  }
  
  if (mediaBar) {
    mediaBar.innerHTML = '';
    
    // Media type options (right side)
    const mediaOptions = [
      { icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="3"/><path d="m21 15-3.4-3.4"/>', tooltip: 'Images', type: 'images' },
      { icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>', tooltip: 'Documents', type: 'docs' },
      { icon: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>', tooltip: 'Projects', type: 'projects' },
      { icon: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>', tooltip: 'Code', type: 'code' },
      { icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>', tooltip: 'Downloads', type: 'downloads' },
      { icon: '<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>', tooltip: 'Videos', type: 'videos' }
    ];
    
    mediaOptions.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'search-media-icon';
      btn.setAttribute('data-tooltip', opt.tooltip);
      btn.setAttribute('data-type', opt.type);
      btn.innerHTML = `<svg viewBox="0 0 24 24">${opt.icon}</svg>`;
      
      btn.addEventListener('click', () => {
        // Exclusive selection for media types
        mediaBar.querySelectorAll('.search-media-icon').forEach(b => {
          if (b !== btn) b.classList.remove('active');
        });
        btn.classList.toggle('active');
        filterByMediaType(btn.classList.contains('active') ? opt.type : null);
      });
      
      mediaBar.appendChild(btn);
    });
  }
}

// Setup grid controls
function setupGridControls() {
  const zoomOut = document.getElementById('zoomOut_SEARCH');
  const zoomIn = document.getElementById('zoomIn_SEARCH');
  
  if (!zoomOut || !zoomIn) return;
  
  // Update button states
  const updateButtonStates = () => {
    zoomOut.disabled = searchState.gridColumns === 1;
    zoomOut.style.opacity = searchState.gridColumns === 1 ? '0.3' : '1';
    zoomIn.disabled = searchState.gridColumns === 8;
    zoomIn.style.opacity = searchState.gridColumns === 8 ? '0.3' : '1';
  };
  
  updateButtonStates();
  
  // Zoom out (fewer columns)
  zoomOut.addEventListener('click', () => {
    if (searchState.gridColumns === 8) {
      searchState.gridColumns = 4;
    } else if (searchState.gridColumns === 4) {
      searchState.gridColumns = 2;
    } else if (searchState.gridColumns === 2) {
      searchState.gridColumns = 1;
    }
    
    if (searchState.hasActiveSearch) {
      updateGridLayout();
    }
    updateButtonStates();
  });
  
  // Zoom in (more columns)
  zoomIn.addEventListener('click', () => {
    if (searchState.gridColumns === 1) {
      searchState.gridColumns = 2;
    } else if (searchState.gridColumns === 2) {
      searchState.gridColumns = 4;
    } else if (searchState.gridColumns === 4) {
      searchState.gridColumns = 8;
    }
    
    if (searchState.hasActiveSearch) {
      updateGridLayout();
    }
    updateButtonStates();
  });
  
  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (document.getElementById('appRoot')?.classList.contains('layout--search')) {
      if (e.key === '-' || e.key === '_') {
        zoomOut.click();
      } else if (e.key === '=' || e.key === '+') {
        zoomIn.click();
      }
    }
  });
  
  // Touch/swipe support
  setupSwipeGestures();
}

// Setup swipe gestures for grid
function setupSwipeGestures() {
  const scroller = document.getElementById('scroller_SEARCH');
  if (!scroller) return;
  
  let touchStartY = 0;
  let touchStartTime = 0;
  
  scroller.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
    touchStartTime = Date.now();
  }, { passive: true });
  
  scroller.addEventListener('touchend', (e) => {
    const touchEndY = e.changedTouches[0].clientY;
    const touchDuration = Date.now() - touchStartTime;
    const swipeDistance = touchStartY - touchEndY;
    
    // Quick swipe for page-like navigation
    if (touchDuration < 300 && Math.abs(swipeDistance) > 50) {
      const scrollAmount = swipeDistance > 0 ? 
        scroller.clientHeight : -scroller.clientHeight;
      
      scroller.scrollBy({
        top: scrollAmount,
        behavior: 'smooth'
      });
    }
  }, { passive: true });
  
  // Mouse wheel smooth scroll
  scroller.addEventListener('wheel', (e) => {
    if (searchState.gridColumns === 1) {
      e.preventDefault();
      const scrollAmount = e.deltaY > 0 ? 200 : -200;
      scroller.scrollBy({
        top: scrollAmount,
        behavior: 'smooth'
      });
    }
  }, { passive: false });
}

// Update grid layout
function updateGridLayout() {
  const grid = document.getElementById('grid_SEARCH');
  const scroller = document.getElementById('scroller_SEARCH');
  if (!grid) return;
  
  // Save scroll position
  const scrollPos = scroller ? scroller.scrollTop : 0;
  
  // Remove all classes
  grid.classList.remove('single', 'double', 'quad', 'octet');
  
  // Apply new layout
  if (searchState.gridColumns === 1) {
    grid.classList.add('single');
  } else if (searchState.gridColumns === 2) {
    grid.classList.add('double');
  } else if (searchState.gridColumns === 4) {
    grid.classList.add('quad');
  } else if (searchState.gridColumns === 8) {
    grid.classList.add('octet');
  }
  
  // Restore scroll position
  if (scroller) {
    setTimeout(() => {
      scroller.scrollTop = scrollPos;
    }, 10);
  }
}

// Run search
function runSearchWithMocks(query) {
  const grid = document.getElementById('grid_SEARCH');
  if (!grid) return;
  
  searchState.currentQuery = query;
  searchState.hasActiveSearch = true;
  
  // Show loading
  grid.innerHTML = `
    <div style="padding: 40px; text-align: center;">
      <div class="loading-spinner" style="
        width: 40px;
        height: 40px;
        border: 3px solid #333;
        border-top-color: #4a4af0;
        border-radius: 50%;
        margin: 0 auto 20px;
        animation: spin 1s linear infinite;
      "></div>
      <div style="color: #999;">Searching for "${query}"...</div>
    </div>
  `;
  
  // Generate and display results
  setTimeout(() => {
    searchState.results = generateMockImages(query);
    displayMockResults();
  }, 800);
}

// Display mock results
function displayMockResults() {
  const grid = document.getElementById('grid_SEARCH');
  if (!grid) return;
  
  grid.innerHTML = '';
  
  searchState.results.forEach(image => {
    const cardHTML = createMockImageCard(image);
    const wrapper = document.createElement('div');
    wrapper.innerHTML = cardHTML;
    const card = wrapper.firstElementChild;
    
    // Add click handler
    card.addEventListener('click', () => {
      console.log('Clicked image:', image);
      card.style.borderColor = '#4a4af0';
      setTimeout(() => {
        card.style.borderColor = '';
      }, 300);
    });
    
    grid.appendChild(card);
  });
  
  updateGridLayout();
}

// Apply filters
function applyFilters() {
  console.log('Active filters:', Array.from(searchState.activeFilters));
  // Re-filter and display results
  displayMockResults();
}

// Filter by media type
function filterByMediaType(type) {
  console.log('Filter by media type:', type);
  // Re-filter and display results
  displayMockResults();
}

// Mobile improvements
function setupMobileSearch() {
  const isMobile = window.innerWidth <= 768;
  if (!isMobile) return;
  
  // Adjust option bars for mobile
  const contextBar = document.getElementById('searchContextBar');
  const mediaBar = document.getElementById('searchMediaBar');
  
  if (contextBar && mediaBar) {
    // Move bars to bottom on mobile
    if (window.innerWidth <= 480) {
      // Super compact on very small screens
      contextBar.style.maxWidth = '45%';
      mediaBar.style.maxWidth = '45%';
    }
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSearchLayout);
} else {
  initSearchLayout();
}

// Handle resize
window.addEventListener('resize', () => {
  setupMobileSearch();
  updateGridLayout();
});

// Export for use in main search file
window.searchLayoutEnhanced = {
  init: initSearchLayout,
  runSearch: runSearchWithMocks,
  updateGrid: updateGridLayout,
  setupControls: setupGridControls
};

// CSS animation for loading spinner
const style = document.createElement('style');
style.textContent = `
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;
document.head.appendChild(style);