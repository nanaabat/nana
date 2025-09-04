// Utility functions and global setup

// Tooltips
function initTooltips() {
  const tooltip = document.querySelector('.tooltip-box') || createTooltip();
  
  document.querySelectorAll('[data-tooltip]').forEach(el => {
    el.removeEventListener('mouseenter', showTooltip);
    el.removeEventListener('mouseleave', hideTooltip);

    el.addEventListener('mouseenter', showTooltip);
    el.addEventListener('mouseleave', hideTooltip);
  });
}

function createTooltip() {
  const tooltip = document.createElement('div');
  tooltip.classList.add('tooltip-box');
  document.body.appendChild(tooltip);
  return tooltip;
}

function showTooltip(e) {
  const tooltip = document.querySelector('.tooltip-box');
  if (!tooltip) return;
  
  const text = e.currentTarget.dataset.tooltip;
  tooltip.textContent = text;
  const rect = e.currentTarget.getBoundingClientRect();

  const isLeftSide = e.currentTarget.classList.contains('context-option-icon') ||
    e.currentTarget.classList.contains('add-context-option');

  if (isLeftSide) {
    tooltip.style.left = (rect.right + 8) + 'px';
  } else {
    tooltip.style.left = Math.max(6, rect.left - 180) + 'px';
  }

  tooltip.style.top = rect.top + rect.height / 2 - 15 + 'px';
  tooltip.classList.add('active');
}

function hideTooltip() {
  const tooltip = document.querySelector('.tooltip-box');
  if (tooltip) {
    tooltip.classList.remove('active');
  }
}

// Back to main
function backToMain() {
  const appRoot = document.getElementById('appRoot');
  const searchWrapper = document.getElementById('searchWrapper');
  const searchBubble = document.getElementById('searchBubble');
  const searchInput = document.getElementById('searchInput');
  const modeBtns = document.querySelectorAll('.mode-btn');
  
  appRoot?.classList.remove('layout--design', 'layout--search', 'layout--agent');
  searchWrapper?.classList.remove('docked');
  searchBubble?.classList.remove('expanded');

  const mainContainer = document.querySelector('.main-container');
  if (mainContainer && searchWrapper) {
    mainContainer.appendChild(searchWrapper);
  }

  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  
  if (window.uploadedImages) {
    window.uploadedImages.length = 0;
  }
  
  if (typeof updateUploadedImagesDisplay === 'function') updateUploadedImagesDisplay();
  if (typeof updateActionButton === 'function') updateActionButton();
  if (typeof updateWordCounter === 'function') updateWordCounter();
  if (typeof hideContextInfo === 'function') hideContextInfo();

  // Reset to default mode
  modeBtns.forEach(btn => {
    if (btn.dataset.searchMode === 'generate') {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  
  if (typeof updatePlaceholder === 'function') updatePlaceholder();
}

// Keyboard navigation
document.addEventListener('keydown', e => {
  const appRoot = document.getElementById('appRoot');
  
  if (!appRoot?.classList.contains('layout--design')) return;
  
  const isPortrait = window.innerHeight > window.innerWidth;
  const imageScroll = document.getElementById('imageScroll');
  const dropdown = document.getElementById('dropdownPanel');

  if (e.key === 'Escape') {
    dropdown?.classList.add('hidden');
    if (window.activeContextOption) {
      if (typeof hideContextInfo === 'function') hideContextInfo();
    } else {
      backToMain();
    }
  }

  if (e.key === 'ArrowDown' && imageScroll) {
    if (isPortrait && window.columns === 1) {
      imageScroll.scrollBy({ top: imageScroll.clientHeight, behavior: 'smooth' });
    } else {
      imageScroll.scrollBy({ top: 200, behavior: 'smooth' });
    }
  }

  if (e.key === 'ArrowUp' && imageScroll) {
    if (isPortrait && window.columns === 1) {
      imageScroll.scrollBy({ top: -imageScroll.clientHeight, behavior: 'smooth' });
    } else {
      imageScroll.scrollBy({ top: -200, behavior: 'smooth' });
    }
  }

  if (e.key === '[' && typeof setColumns === 'function') {
    setColumns(window.columns - 1);
    if (typeof fillGrid === 'function') fillGrid();
  }
  
  if (e.key === ']' && typeof setColumns === 'function') {
    setColumns(window.columns + 1);
    if (typeof fillGrid === 'function') fillGrid();
  }
});

// Window resize handlers
window.addEventListener('resize', () => {
  const appRoot = document.getElementById('appRoot');
  if (appRoot?.classList.contains('layout--design')) {
    const isPortrait = window.innerHeight > window.innerWidth;
    if (isPortrait && window.columns === 1) {
      if (typeof fillGrid === 'function') fillGrid();
    }
  }
});

window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    if (window.layoutAgent) {
      window.layoutAgent.setVH();
    }
    const appRoot = document.getElementById('appRoot');
    if (appRoot?.classList.contains('layout--design')) {
      if (typeof fillGrid === 'function') fillGrid();
    }
  }, 100);
});

// Main initialization
window.addEventListener('load', () => {
  initTooltips();
  
  if (typeof autoResizeTextarea === 'function') autoResizeTextarea();
  if (typeof loadHistoryFromStorage === 'function') loadHistoryFromStorage();
  if (typeof loadSearchHistoryFromStorage === 'function') loadSearchHistoryFromStorage();
  if (typeof clearExpiredHistory === 'function') clearExpiredHistory();
  
  if (window.layoutAgent) {
    window.layoutAgent.checkLayout();
  }
});

// Export globally
window.initTooltips = initTooltips;
window.backToMain = backToMain;