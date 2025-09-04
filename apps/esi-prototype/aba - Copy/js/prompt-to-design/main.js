// Import all modules
import { LayoutAgent } from './generate/agents/layout-agent.js';
import { ContextAgent } from './generate/agents/context-agent.js';
import { launchGenerateLayout, setupGenerationControls } from './generate/modules/generation-layout.js';
import { loadHistoryFromStorage, clearExpiredHistory } from './generate/modules/generation-history.js';

import { SearchImageAgent } from './search/agents/search-image-agent.js';
import { launchSearchLayout, initializeSearchWithAI } from './search/modules/search-layout.js';
import { loadSearchHistoryFromStorage } from './search/modules/search-history.js';

import { launchAgentLayout, initializeAgentUI } from './chat/modules/agent-layout.js';
import { loadAgentHistory } from './chat/modules/agent-history.js';

import { setupSearchInputListeners, autoResizeTextarea, updateWordCounter } from './search-circle/modules/search-input.js';
import { setupUploadListeners } from './search-circle/modules/image-upload.js';
import { setupVoiceControls } from './search-circle/modules/voice-controls.js';
import { initTooltips } from './search-circle/modules/tooltips.js';

// Initialize agents
const layoutAgent = new LayoutAgent();
const contextAgent = new ContextAgent();
const searchImageAgent = new SearchImageAgent();

// Make agents globally accessible
window.layoutAgent = layoutAgent;
window.contextAgent = contextAgent;
window.searchImageAgent = searchImageAgent;

// Make launch functions globally accessible
window.launchGenerateLayout = launchGenerateLayout;
window.launchSearchLayout = launchSearchLayout;
window.launchAgentLayout = launchAgentLayout;
window.initializeSearchWithAI = initializeSearchWithAI;

// Setup custom option input elements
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
        contextAgent.addCustomOption(window.currentImageIndex || 0, optionName);
        if (typeof updateContextOptions === 'function') {
          updateContextOptions();
        }
        hideCustomOptionInput();
      }
    } else if(e.key === 'Escape') {
      hideCustomOptionInput();
    }
  });
}

function hideCustomOptionInput() {
  const overlay = document.getElementById('customOptionOverlay');
  const input = document.getElementById('customOptionInput');
  if(overlay && input) {
    overlay.classList.remove('active');
    input.classList.remove('active');
  }
}

// Back to main navigation
window.backToMain = function() {
  const appRoot = document.getElementById('appRoot');
  const searchWrapper = document.getElementById('searchWrapper');
  const searchBubble = document.getElementById('searchBubble');
  const searchInput = document.getElementById('searchInput');
  
  appRoot?.classList.remove('layout--design', 'layout--search', 'layout--agent');
  searchWrapper?.classList.remove('docked');
  searchBubble?.classList.remove('expanded');
  
  // Return search wrapper to main container
  const mainContainer = document.querySelector('.main-container');
  if (mainContainer && searchWrapper) {
    mainContainer.appendChild(searchWrapper);
  }
  
  // Clear current input but preserve histories
  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  
  if (window.uploadedImages) {
    window.uploadedImages.length = 0;
  }
  
  if (typeof updateUploadedImagesDisplay === 'function') {
    updateUploadedImagesDisplay();
  }
  if (typeof updateActionButton === 'function') {
    updateActionButton();
  }
  if (typeof updateWordCounter === 'function') {
    updateWordCounter();
  }
  if (typeof hideContextInfo === 'function') {
    hideContextInfo();
  }
  
  // Reset to default mode
  const modeBtns = document.querySelectorAll('.mode-btn');
  modeBtns.forEach(btn => {
    if(btn.dataset.searchMode === 'generate') {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  
  if (typeof updatePlaceholder === 'function') {
    updatePlaceholder();
  }
};

// Share functionality
window.shareOn = function(platform) {
  const url = window.location.href;
  const text = `Check out this design`;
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
};

// Keyboard navigation
document.addEventListener('keydown', e => {
  const appRoot = document.getElementById('appRoot');
  if(!appRoot) return;
  
  if(appRoot.classList.contains('layout--design')) {
    const dropdown = document.getElementById('dropdownPanel');
    
    if(e.key === 'Escape') {
      dropdown?.classList.add('hidden');
      if(window.activeContextOption) {
        if (typeof hideContextInfo === 'function') {
          hideContextInfo();
        }
      } else {
        backToMain();
      }
    }
  }
});

// Mode switching
document.querySelectorAll('.mode-item').forEach(item => {
  item.addEventListener('click', () => {
    if(item.dataset.mode === 'design') {
      if (typeof switchMode === 'function') {
        switchMode('design');
      }
    }
  });
});

// Dropdown controls
const toolChip = document.getElementById('toolChip');
const dropdown = document.getElementById('dropdownPanel');
const moreBtn = document.getElementById('moreBtn');
const column2 = document.getElementById('column2');

toolChip?.addEventListener('click', () => {
  dropdown?.classList.toggle('hidden');
});

moreBtn?.addEventListener('click', () => {
  if (column2) {
    column2.style.display = column2.style.display === 'none' ? 'flex' : 'none';
  }
});

document.addEventListener('click', e => {
  if(!e.target.closest('#toolChip') && !e.target.closest('#dropdownPanel')) {
    dropdown?.classList.add('hidden');
  }
});

// Window resize handlers
window.addEventListener('resize', () => {
  const appRoot = document.getElementById('appRoot');
  if(appRoot?.classList.contains('layout--design')) {
    const isPortrait = window.innerHeight > window.innerWidth;
    if(isPortrait && window.columns === 1) {
      if (typeof fillGrid === 'function') {
        fillGrid();
      }
    }
  }
});

window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    layoutAgent.setVH();
    const appRoot = document.getElementById('appRoot');
    if(appRoot?.classList.contains('layout--design')) {
      if (typeof fillGrid === 'function') {
        fillGrid();
      }
    }
  }, 100);
});

// Initialize everything on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  // Create custom elements
  createCustomOptionElements();
  
  // Setup all listeners
  setupSearchInputListeners();
  setupUploadListeners();
  setupVoiceControls();
  
  // Initialize UI components
  initTooltips();
  initializeAgentUI();
  
  // Load histories
  loadHistoryFromStorage();
  loadSearchHistoryFromStorage();
  loadAgentHistory();
  
  // Setup search form in search layout
  const searchForm = document.querySelector('#searchStage .search-form');
  if(searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = document.getElementById('searchQueryDocked')?.value;
      if(query) {
        initializeSearchWithAI(query);
        if (typeof addToSearchHistory === 'function') {
          addToSearchHistory(query);
        }
      }
    });
  }
});

// Initialize on page load
window.addEventListener('load', () => {
  autoResizeTextarea();
  initTooltips();
  clearExpiredHistory();
  
  // Check layout after everything loads
  if (layoutAgent) {
    layoutAgent.checkLayout();
  }
});

// Add typing indicator CSS for chat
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

const style = document.createElement('style');
style.textContent = typingCSS;
document.head.appendChild(style);