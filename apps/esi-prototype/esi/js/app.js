// ESI Design Tool - Main Application Controller
// This file initializes the application and coordinates all modules

window.ESI = {
  agents: {},
  modules: {},
  state: {
    currentMode: 'design',
    searchMode: 'generate',
    uploadedImages: [],
    columns: 1,
    currentImageIndex: 0,
    historyItems: [],
    activeContextOption: null
  },
  utils: {},
  config: {
    WORD_LIMIT_CIRCLE: 50,
    WORD_LIMIT_DOCKED: 200,
    HISTORY_MAX_ITEMS: 50,
    HISTORY_EXPIRY_DAYS: 30
  }
};

// Initialize application
function initApp() {
  console.log('ESI Design Tool - Initializing...');
  
  // Initialize agents
  ESI.agents.context = new ContextAgent();
  ESI.agents.layout = new LayoutAgent();
  ESI.agents.search = new SearchImageAgent();
  
  // Initialize modules
  ESI.modules.history = new HistoryModule();
  ESI.modules.upload = new UploadModule();
  ESI.modules.generation = new GenerationModule();
  ESI.modules.search = new SearchModule();
  ESI.modules.agent = new AgentChatModule();
  ESI.modules.egyir = new EgyirEditor();
  
  // Initialize utilities
  ESI.utils.tooltips.init();
  
  // Setup event listeners
  setupGlobalEventListeners();
  
  // Load saved state
  loadApplicationState();
  
  // Setup mode switching
  setupModeSwitching();
  
  // Initialize default mode
  switchToMode('design');
  
  console.log('ESI Design Tool - Ready');
}

// Setup global event listeners
function setupGlobalEventListeners() {
  const searchInput = document.getElementById('searchInput');
  const searchForm = document.getElementById('searchForm');
  const actionChip = document.getElementById('actionChip');
  const modeBtns = document.querySelectorAll('.mode-btn');
  
  // Search input handling
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      updateActionButton();
      updateWordCounter();
      enforceWordLimit();
      autoResizeTextarea();
    });
    
    searchInput.addEventListener('focus', () => {
      if (window.innerWidth <= 480) {
        const searchBubble = document.getElementById('searchBubble');
        if (searchBubble) {
          searchBubble.style.transform = 'scale(1.05)';
          setTimeout(() => {
            searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 100);
        }
      }
    });
    
    searchInput.addEventListener('blur', () => {
      if (window.innerWidth <= 480) {
        const searchBubble = document.getElementById('searchBubble');
        if (searchBubble) searchBubble.style.transform = '';
      }
    });
    
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        const searchWrapper = document.getElementById('searchWrapper');
        if (!searchWrapper?.classList.contains('docked')) {
          e.preventDefault();
          searchForm?.dispatchEvent(new Event('submit'));
        }
      }
    });
  }
  
  // Form submission
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      launchGeneration();
    });
  }
  
  if (actionChip) {
    actionChip.addEventListener('click', (e) => {
      e.preventDefault();
      launchGeneration();
    });
  }
  
  // Mode switching
  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      ESI.state.searchMode = btn.dataset.searchMode;
      updatePlaceholder();
    });
  });
  
  // Window resize handling
  window.addEventListener('resize', () => {
    ESI.agents.layout.handleResize();
    if (ESI.state.currentMode === 'design') {
      ESI.modules.generation.updateGrid();
    }
  });
  
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      ESI.agents.layout.handleOrientationChange();
    }, 100);
  });
  
  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (ESI.state.currentMode === 'design') {
      if (e.key === 'Escape') {
        if (ESI.state.activeContextOption) {
          ESI.modules.generation.hideContextInfo();
        } else {
          backToMain();
        }
      }
      
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        ESI.modules.generation.handleArrowNavigation(e.key);
      }
      
      if (e.key === '[') ESI.modules.generation.adjustColumns(-1);
      if (e.key === ']') ESI.modules.generation.adjustColumns(1);
    }
  });
}

// Mode switching
function setupModeSwitching() {
  const modeItems = document.querySelectorAll('.mode-item');
  modeItems.forEach(item => {
    item.addEventListener('click', () => {
      if (item.dataset.mode === 'design') {
        switchToMode('design');
      }
    });
  });
}

function switchToMode(mode) {
  ESI.state.currentMode = mode;
  const modeItems = document.querySelectorAll('.mode-item');
  
  modeItems.forEach(item => {
    const icon = item.querySelector('.mode-icon');
    const m = item.dataset.mode;
    if (m === mode) {
      icon.classList.add('active');
      icon.classList.remove('inactive');
    } else {
      icon.classList.remove('active');
      icon.classList.add('inactive');
    }
  });
}

// Launch generation based on search mode
function launchGeneration() {
  const searchInput = document.getElementById('searchInput');
  const query = searchInput?.value.trim();
  const hasImages = ESI.state.uploadedImages.length > 0;
  
  if (!query && !hasImages) return;
  
  switch (ESI.state.searchMode) {
    case 'generate':
      ESI.modules.generation.launch(query);
      break;
    case 'search':
      ESI.modules.search.launch(query);
      break;
    case 'agent':
      ESI.modules.agent.launch(query);
      break;
  }
}

// Back to main screen
function backToMain() {
  const appRoot = document.getElementById('appRoot');
  const searchWrapper = document.getElementById('searchWrapper');
  const searchBubble = document.getElementById('searchBubble');
  const searchInput = document.getElementById('searchInput');
  
  if (appRoot) {
    appRoot.classList.remove('layout--design', 'layout--search', 'layout--agent');
  }
  
  if (searchWrapper) {
    searchWrapper.classList.remove('docked');
    document.querySelector('.main-container')?.appendChild(searchWrapper);
  }
  
  if (searchBubble) {
    searchBubble.classList.remove('expanded');
  }
  
  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  
  ESI.state.uploadedImages = [];
  ESI.modules.upload.updateDisplay();
  updateActionButton();
  updateWordCounter();
  ESI.modules.generation.hideContextInfo();
  
  // Reset to default mode
  ESI.state.searchMode = 'generate';
  const modeBtns = document.querySelectorAll('.mode-btn');
  modeBtns.forEach(btn => {
    if (btn.dataset.searchMode === 'generate') {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  updatePlaceholder();
}

// Update action button visibility
function updateActionButton() {
  const searchInput = document.getElementById('searchInput');
  const actionChip = document.getElementById('actionChip');
  const trail = document.getElementById('trail');
  const searchWrapper = document.getElementById('searchWrapper');
  
  const hasText = searchInput?.value.trim().length > 0;
  const hasImages = ESI.state.uploadedImages.length > 0;
  const shouldShowAction = hasText || hasImages;
  const isDocked = searchWrapper?.classList.contains('docked');
  
  if (actionChip) {
    if (isDocked) {
      trail?.classList.remove('is-hidden');
      actionChip.classList.toggle('show', shouldShowAction);
    } else {
      actionChip.classList.toggle('show', shouldShowAction);
      trail?.classList.toggle('is-hidden', shouldShowAction);
    }
  }
}

// Word counter
function updateWordCounter() {
  const searchInput = document.getElementById('searchInput');
  const wordCounter = document.getElementById('wordCounter');
  const searchWrapper = document.getElementById('searchWrapper');
  
  if (!searchInput || !wordCounter) return;
  
  const isDocked = searchWrapper?.classList.contains('docked');
  const limit = isDocked ? ESI.config.WORD_LIMIT_DOCKED : ESI.config.WORD_LIMIT_CIRCLE;
  const words = countWords(searchInput.value);
  
  wordCounter.textContent = `${words}/${limit}`;
  wordCounter.classList.toggle('warning', words > limit * 0.8);
  wordCounter.classList.toggle('show', words > 0);
  
  autoResizeTextarea();
}

function countWords(text) {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

function enforceWordLimit() {
  const searchInput = document.getElementById('searchInput');
  const searchWrapper = document.getElementById('searchWrapper');
  
  if (!searchInput) return;
  
  const isDocked = searchWrapper?.classList.contains('docked');
  const limit = isDocked ? ESI.config.WORD_LIMIT_DOCKED : ESI.config.WORD_LIMIT_CIRCLE;
  const words = searchInput.value.trim().split(/\s+/);
  
  if (words.length > limit) {
    searchInput.value = words.slice(0, limit).join(' ');
    updateWordCounter();
  }
}

// Auto-resize textarea
function autoResizeTextarea() {
  const searchInput = document.getElementById('searchInput');
  const searchBubble = document.getElementById('searchBubble');
  
  if (!searchInput) return;
  
  searchInput.style.height = 'auto';
  searchInput.style.height = searchInput.scrollHeight + 'px';
  
  const lines = searchInput.value.split('\n').length;
  const hasLongText = searchInput.value.length > 30;
  
  if (searchBubble) {
    searchBubble.classList.toggle('expanded', lines > 1 || hasLongText);
  }
  
  if (window.innerWidth <= 480 && searchInput.value.length > 0) {
    searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// Update placeholder based on mode
function updatePlaceholder() {
  const searchInput = document.getElementById('searchInput');
  const placeholders = {
    'generate': 'Make anything...',
    'search': 'Find anything...',
    'agent': 'Ask anything...'
  };
  
  if (searchInput) {
    searchInput.placeholder = placeholders[ESI.state.searchMode] || 'Make anything...';
  }
}

// Load application state from storage
function loadApplicationState() {
  try {
    const savedState = localStorage.getItem('esi_app_state');
    if (savedState) {
      const state = JSON.parse(savedState);
      // Merge with current state, preserving defaults for missing values
      Object.assign(ESI.state, state);
    }
  } catch (e) {
    console.error('Failed to load application state:', e);
  }
  
  // Load history
  ESI.modules.history.loadFromStorage();
}

// Save application state to storage
function saveApplicationState() {
  try {
    localStorage.setItem('esi_app_state', JSON.stringify(ESI.state));
  } catch (e) {
    console.error('Failed to save application state:', e);
  }
}

// Make functions globally accessible
window.ESI.backToMain = backToMain;
window.ESI.updateActionButton = updateActionButton;
window.ESI.updateWordCounter = updateWordCounter;
window.ESI.autoResizeTextarea = autoResizeTextarea;
window.ESI.saveApplicationState = saveApplicationState;

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

// Auto-save state periodically
setInterval(() => {
  saveApplicationState();
}, 5000);