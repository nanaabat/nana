// Generation mode specific functionality

// History management
function loadHistoryFromStorage() {
  const stored = localStorage.getItem('esi_generation_history');
  if (stored) {
    try {
      const data = JSON.parse(stored);
      const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      historyItems = data.filter(item => {
        const itemDate = new Date(item.date || Date.now()).getTime();
        return itemDate > oneMonthAgo;
      });
    } catch (e) {
      historyItems = [];
    }
  }
}

function saveHistoryToStorage() {
  try {
    localStorage.setItem('esi_generation_history', JSON.stringify(historyItems));
  } catch (e) {
    console.log('Could not save history');
  }
}

function addToHistory(query) {
  const timestamp = new Date();
  historyItems.unshift({
    text: query,
    time: timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: timestamp.toISOString(),
    images: [...uploadedImages]
  });

  if (historyItems.length > 50) historyItems = historyItems.slice(0, 50);
  updateHistoryDisplay();
  saveHistoryToStorage();
}

function updateHistoryDisplay() {
  let historyPlatform = document.getElementById('historyPlatform');
  if (!historyPlatform || historyItems.length === 0) return;

  const historyItemsContainer = historyPlatform.querySelector('.history-items');
  historyItemsContainer.innerHTML = '';

  historyItems.forEach((item, index) => {
    const historyItem = document.createElement('div');
    historyItem.className = 'history-item';

    let imagesHtml = '';
    if (item.images && item.images.length > 0) {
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
    if (historyItemsContainer.scrollHeight > historyItemsContainer.clientHeight) {
      historyPlatform.classList.add('has-scroll');
    } else {
      historyPlatform.classList.remove('has-scroll');
    }
  }, 100);
}

function toggleHistory() {
  const historyPlatform = document.getElementById('historyPlatform');
  if (historyPlatform) {
    historyPlatform.classList.toggle('collapsed');
  }
}

function clearHistory() {
  historyItems = [];
  updateHistoryDisplay();
  saveHistoryToStorage();
}

// Smart context panel with AI content and enhanced visuals
function showContextInfo(contextId) {
  const currentImage = mockImages[currentImageIndex];
  const smartContent = contextAgent.getSmartContent(contextId, currentImage);

  let infoPanel = document.getElementById('contextInfoPanel');
  if (!infoPanel) return;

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

  if (currentImage) {
    // Regenerate options for this specific image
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

  // Re-initialize tooltips for new buttons
  initTooltips();
}

// Track scroll position
function updateCurrentImage() {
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
  imageGrid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;

  colMinus.disabled = columns === 1;
  colMinus.style.opacity = columns === 1 ? '0.3' : '1';
  colPlus.disabled = columns === 4;
  colPlus.style.opacity = columns === 4 ? '0.3' : '1';
}



// v3 — safer and idempotent
function launchGenerateLayout(query) {
  // 1) History updates
  try {
    if (query != null && query !== '') addToHistory(query);
    saveHistoryToStorage();
  } catch (e) { console.warn('History issue:', e); }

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

  // 7) Recompose the area - keep search bar visible
  area.innerHTML = '';
  area.appendChild(contextInfoPanel);
  if (wrapper) {
    wrapper.classList.add('docked');
    area.appendChild(wrapper);
  }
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

// Scroll listener
imageScroll.addEventListener('scroll', updateCurrentImage);

// Smooth scroll
imageScroll.addEventListener('wheel', e => {
  e.preventDefault();
  const isPortrait = window.innerHeight > window.innerWidth;
  if (isPortrait && columns === 1) {
    const scrollAmount = e.deltaY > 0 ? imageScroll.clientHeight : -imageScroll.clientHeight;
    imageScroll.scrollBy({ top: scrollAmount, behavior: 'smooth' });
  } else {
    imageScroll.scrollBy({ top: e.deltaY, behavior: 'smooth' });
  }
}, { passive: false });

// Keyboard navigation
document.addEventListener('keydown', e => {
  if (!appRoot.classList.contains('layout--design')) return;
  const isPortrait = window.innerHeight > window.innerWidth;

  if (e.key === 'Escape') {
    dropdown.classList.add('hidden');
    if (activeContextOption) {
      hideContextInfo();
    } else {
      backToSearch();
    }
  }

  if (e.key === 'ArrowDown') {
    if (isPortrait && columns === 1) {
      imageScroll.scrollBy({ top: imageScroll.clientHeight, behavior: 'smooth' });
    } else {
      imageScroll.scrollBy({ top: 200, behavior: 'smooth' });
    }
  }

  if (e.key === 'ArrowUp') {
    if (isPortrait && columns === 1) {
      imageScroll.scrollBy({ top: -imageScroll.clientHeight, behavior: 'smooth' });
    } else {
      imageScroll.scrollBy({ top: -200, behavior: 'smooth' });
    }
  }

  if (e.key === '[') { setColumns(columns - 1); fillGrid(); }
  if (e.key === ']') { setColumns(columns + 1); fillGrid(); }
});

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