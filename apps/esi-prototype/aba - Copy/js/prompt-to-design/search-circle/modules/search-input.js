// Word limits
const WORD_LIMIT_CIRCLE = 50;
const WORD_LIMIT_DOCKED = 200;

export let searchMode = 'generate';
export let currentMode = 'design';

export function autoResizeTextarea() {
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
  
  if(window.innerWidth <= 480 && searchInput.value.length > 0) {
    searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

export function countWords(text) {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

export function updateWordCounter() {
  const searchInput = document.getElementById('searchInput');
  const searchWrapper = document.getElementById('searchWrapper');
  const wordCounter = document.getElementById('wordCounter');
  
  if (!searchInput || !wordCounter) return;
  
  const isDocked = searchWrapper?.classList.contains('docked');
  const limit = isDocked ? WORD_LIMIT_DOCKED : WORD_LIMIT_CIRCLE;
  const words = countWords(searchInput.value);
  
  wordCounter.textContent = `${words}/${limit}`;
  wordCounter.classList.toggle('warning', words > limit * 0.8);
  wordCounter.classList.toggle('show', words > 0);
  
  autoResizeTextarea();
}

export function enforceWordLimit() {
  const searchInput = document.getElementById('searchInput');
  const searchWrapper = document.getElementById('searchWrapper');
  
  if (!searchInput) return;
  
  const isDocked = searchWrapper?.classList.contains('docked');
  const limit = isDocked ? WORD_LIMIT_DOCKED : WORD_LIMIT_CIRCLE;
  const words = searchInput.value.trim().split(/\s+/);
  
  if(words.length > limit) {
    searchInput.value = words.slice(0, limit).join(' ');
    updateWordCounter();
  }
}

export function updateActionButton() {
  const searchInput = document.getElementById('searchInput');
  const actionChip = document.getElementById('actionChip');
  const searchWrapper = document.getElementById('searchWrapper');
  const trail = document.getElementById('trail');
  
  if (!searchInput || !actionChip) return;
  
  const hasText = searchInput.value.trim().length > 0;
  const hasImages = (window.uploadedImages || []).length > 0;
  const shouldShowAction = hasText || hasImages;
  const isDocked = searchWrapper?.classList.contains('docked');
  
  if(isDocked) {
    if (trail) trail.classList.remove('is-hidden');
    actionChip.classList.toggle('show', shouldShowAction);
  } else {
    actionChip.classList.toggle('show', shouldShowAction);
    if (trail) trail.classList.toggle('is-hidden', shouldShowAction);
  }
}

export function updatePlaceholder() {
  const searchInput = document.getElementById('searchInput');
  if (!searchInput) return;
  
  const placeholders = {
    'generate': 'Make anything...',
    'search': 'Find anything...',
    'agent': 'Ask anything...'
  };
  searchInput.placeholder = placeholders[searchMode] || 'Make anything...';
}

export function switchMode(mode) {
  if(mode !== 'design') return;
  currentMode = mode;
  
  const modeItems = document.querySelectorAll('.mode-item');
  modeItems.forEach(item => {
    const icon = item.querySelector('.mode-icon');
    const m = item.dataset.mode;
    if(m === mode) {
      icon.classList.add('active');
      icon.classList.remove('inactive');
    } else {
      icon.classList.remove('active');
      icon.classList.add('inactive');
    }
  });
}

export function setupSearchInputListeners() {
  const searchInput = document.getElementById('searchInput');
  const searchForm = document.getElementById('searchForm');
  const actionChip = document.getElementById('actionChip');
  const modeBtns = document.querySelectorAll('.mode-btn');
  
  // Mode selector functionality
  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      searchMode = btn.dataset.searchMode;
      updatePlaceholder();
    });
  });
  
  searchInput?.addEventListener('input', () => {
    updateActionButton();
    updateWordCounter();
    enforceWordLimit();
    autoResizeTextarea();
  });
  
  // Better mobile focus handling
  searchInput?.addEventListener('focus', () => {
    if(window.innerWidth <= 480) {
      const searchBubble = document.getElementById('searchBubble');
      if (searchBubble) {
        searchBubble.style.transform = 'scale(1.05)';
      }
      setTimeout(() => {
        searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  });
  
  searchInput?.addEventListener('blur', () => {
    if(window.innerWidth <= 480) {
      const searchBubble = document.getElementById('searchBubble');
      if (searchBubble) {
        searchBubble.style.transform = '';
      }
    }
  });
  
  searchInput?.addEventListener('keydown', (e) => {
    // Enter submits in circle mode, Shift+Enter for new line in docked mode
    if(e.key === 'Enter' && !e.shiftKey) {
      const searchWrapper = document.getElementById('searchWrapper');
      if(!searchWrapper?.classList.contains('docked')) {
        e.preventDefault();
        searchForm?.dispatchEvent(new Event('submit'));
      }
    }
  });
  
  searchForm?.addEventListener('submit', e => {
    e.preventDefault();
    launchGeneration();
  });
  
  actionChip?.addEventListener('click', e => {
    e.preventDefault();
    launchGeneration();
  });
}

// Launch different layouts based on mode
export function launchGeneration() {
  const searchInput = document.getElementById('searchInput');
  const query = searchInput?.value.trim();
  const hasImages = (window.uploadedImages || []).length > 0;
  
  if(!query && !hasImages) return;
  
  if(searchMode === 'generate') {
    if (typeof launchGenerateLayout === 'function') {
      launchGenerateLayout(query);
    }
  } else if(searchMode === 'search') {
    if (typeof launchSearchLayout === 'function') {
      launchSearchLayout(query);
    }
  } else if(searchMode === 'agent') {
    if (typeof launchAgentLayout === 'function') {
      launchAgentLayout(query);
    }
  }
}