// search-complete.js - Complete search functionality with pagination and sized images

// Search state management
let searchHistoryItems = [];
let searchGridColumns = 1;
let searchResults = [];
let hasActiveSearch = false;
let attachedFiles = [];
let currentSearchQuery = '';
let currentSearchPage = 0;
let totalSearchPages = 0;

// Image aspect ratio definitions
const aspectRatios = {
  landscape: { width: 16, height: 9, color: '#4a90e2' },
  portrait: { width: 3, height: 4, color: '#e24a90' },
  square: { width: 1, height: 1, color: '#90e24a' },
  ultrawide: { width: 21, height: 9, color: '#e2904a' },
  tall: { width: 9, height: 16, color: '#904ae2' },
  wide: { width: 4, height: 3, color: '#4ae290' }
};

// Storage management
function loadSearchHistoryFromStorage() {
  const stored = localStorage.getItem('esi_search_history');
  if (stored) {
    try {
      const data = JSON.parse(stored);
      const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      searchHistoryItems = data.filter(item => {
        const itemDate = new Date(item.date || Date.now()).getTime();
        return itemDate > oneMonthAgo;
      });
    } catch (e) {
      searchHistoryItems = [];
    }
  }
}

function saveSearchHistoryToStorage() {
  try {
    localStorage.setItem('esi_search_history', JSON.stringify(searchHistoryItems));
  } catch (e) {
    console.log('Could not save search history');
  }
}

// History management
function addToSearchHistory(query, files = []) {
  if (!query && files.length === 0) return;

  // Check for duplicates
  const existingIndex = searchHistoryItems.findIndex(item =>
    item.text === query && JSON.stringify(item.attachments) === JSON.stringify(files)
  );

  if (existingIndex !== -1) {
    searchHistoryItems.splice(existingIndex, 1);
  }

  const timestamp = new Date();
  searchHistoryItems.unshift({
    text: query || '',
    time: timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: timestamp.toISOString(),
    attachments: files.map(f => ({
      name: f.name,
      type: f.type,
      size: f.size
    }))
  });

  if (searchHistoryItems.length > 50) {
    searchHistoryItems = searchHistoryItems.slice(0, 50);
  }

  updateSearchHistoryDisplay();
  saveSearchHistoryToStorage();
}

function updateSearchHistoryDisplay() {
  const historyContainer = document.getElementById('searchHistoryItems');
  if (!historyContainer) return;

  historyContainer.innerHTML = '';

  searchHistoryItems.forEach((item, index) => {
    const historyItem = document.createElement('div');
    historyItem.className = 'history-item';

    const hasAttachments = item.attachments && item.attachments.length > 0;
    const displayText = item.text || (hasAttachments ? `${item.attachments.length} file(s) attached` : 'Search');
    const icon = hasAttachments ? '📎' : '🔍';

    historyItem.innerHTML = `
      <div class="history-item-icon">${icon}</div>
      <div class="history-item-content">
        <div class="history-item-text">${displayText}</div>
        ${hasAttachments ? `
          <div class="history-item-attachments" style="font-size:10px;color:#666;margin-top:2px;">
            ${item.attachments.map(a => a.name).join(', ')}
          </div>
        ` : ''}
      </div>
      <div class="history-item-time">${item.time}</div>
    `;

    historyItem.addEventListener('click', () => {
      const searchInput = document.getElementById('searchInputDocked');
      if (searchInput) {
        searchInput.value = item.text || '';
        searchInput.dispatchEvent(new Event('input'));
      }

      attachedFiles = [];
      if (item.attachments && item.attachments.length > 0) {
        console.log('Previous search had attachments:', item.attachments);
      }

      updateAttachmentsDisplay();
      runSearch_SEARCH(item.text || 'File search');
    });

    historyContainer.appendChild(historyItem);
  });
}

function toggleSearchHistory() {
  const platform = document.getElementById('searchHistoryPlatform');
  if (platform) {
    platform.classList.toggle('collapsed');
  }
}

function clearSearchHistory() {
  if (confirm('Clear all search history?')) {
    searchHistoryItems = [];
    updateSearchHistoryDisplay();
    saveSearchHistoryToStorage();
  }
}

// Attachment management
function updateAttachmentsDisplay() {
  const actionChipDocked = document.getElementById('actionChipDocked');
  const trailDocked = document.getElementById('trailDocked');
  const searchInput = document.getElementById('searchInputDocked');
  const attachmentsPreview = document.getElementById('attachmentsPreview');

  if (attachmentsPreview && attachedFiles.length > 0) {
    attachmentsPreview.style.display = 'flex';
    attachmentsPreview.innerHTML = attachedFiles.map((file, index) => `
      <div class="attachment-chip" style="
        background: #2a2a2a;
        padding: 4px 8px;
        border-radius: 12px;
        font-size: 11px;
        color: #ccc;
        display: flex;
        align-items: center;
        gap: 4px;
      ">
        <span>${file.name.length > 20 ? file.name.substring(0, 20) + '...' : file.name}</span>
        <button onclick="removeAttachment(${index})" style="
          background: none;
          border: none;
          color: #999;
          cursor: pointer;
          padding: 0;
          font-size: 14px;
          line-height: 1;
        ">×</button>
      </div>
    `).join('');
  } else if (attachmentsPreview) {
    attachmentsPreview.style.display = 'none';
    attachmentsPreview.innerHTML = '';
  }

  const hasText = searchInput && searchInput.value.trim().length > 0;
  const hasAttachments = attachedFiles.length > 0;
  const hasContent = hasText || hasAttachments;

  if (actionChipDocked) {
    if (hasContent) {
      actionChipDocked.classList.add('show');
      actionChipDocked.style.opacity = '1';
      actionChipDocked.style.pointerEvents = 'auto';
    } else {
      actionChipDocked.classList.remove('show');
      actionChipDocked.style.opacity = '0';
      actionChipDocked.style.pointerEvents = 'none';
    }
  }

  if (trailDocked) {
    trailDocked.style.opacity = hasContent ? '0' : '1';
    trailDocked.style.pointerEvents = hasContent ? 'none' : 'auto';
  }
}

window.removeAttachment = function (index) {
  attachedFiles.splice(index, 1);
  updateAttachmentsDisplay();
};

// Generate mock images with varied sizes
function generateMockImages(query, count = 48) {
  const images = [];
  const ratioKeys = Object.keys(aspectRatios);

  // Create varied patterns for interesting layouts
  const patterns = [
    ['landscape', 'portrait'],
    ['square', 'square'],
    ['ultrawide', 'tall'],
    ['landscape', 'landscape'],
    ['portrait', 'portrait'],
    ['wide', 'square'],
    ['landscape', 'portrait', 'square'],
    ['ultrawide', 'wide']
  ];

  for (let i = 0; i < count; i++) {
    const pattern = patterns[i % patterns.length];
    const ratioKey = pattern[i % pattern.length];

    images.push({
      id: i + 1,
      title: `${query} - Image ${i + 1}`,
      aspectRatio: ratioKey,
      category: ['Photo', 'Render', 'Sketch', 'Drawing'][i % 4],
      ...aspectRatios[ratioKey]
    });
  }

  return images;
}

// Create sized mock image element with proper centering
function createSizedMockImage(image, isCentered = false) {
  const maxWidth = isCentered ? 90 : 100;
  const maxHeight = isCentered ? 90 : 100;

  // Calculate actual size based on aspect ratio
  let width, height;
  if (image.width / image.height > 1) {
    // Landscape
    width = maxWidth;
    height = (maxWidth * image.height) / image.width;
  } else {
    // Portrait or square
    height = maxHeight;
    width = (maxHeight * image.width) / image.height;
  }

  return `
    <div class="img-card" style="
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border-radius: 8px;
      cursor: pointer;
      position: relative;
    ">
      <div style="
        width: ${width}%;
        height: ${height}%;
        background: ${image.color}22;
        border: 2px solid ${image.color};
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        transition: all 0.2s;
        position: relative;
      " onmouseover="this.style.background='${image.color}44'" 
         onmouseout="this.style.background='${image.color}22'">
        <div style="color: ${image.color}; font-size: 11px; font-weight: 600;">
          ${image.width}:${image.height}
        </div>
        <div style="color: #999; font-size: 14px; margin-top: 4px;">
          ${image.category}
        </div>
        <div style="color: #666; font-size: 10px; margin-top: 2px;">
          IMG ${image.id}
        </div>
      </div>
    </div>
  `;
}

// Calculate items per page
function getItemsPerPage(columns) {
  return columns; // 1, 2, 4, or 6
}

// Display current page of results
function displayCurrentSearchPage() {
  const grid = document.getElementById('grid_SEARCH');
  if (!grid || searchResults.length === 0) return;

  const itemsPerPage = getItemsPerPage(searchGridColumns);
  const startIdx = currentSearchPage * itemsPerPage;
  const endIdx = Math.min(startIdx + itemsPerPage, searchResults.length);

  grid.innerHTML = '';

  // Update grid layout
  updateSearchGrid(searchGridColumns);

  // Add centering for 1 and 2 column layouts
  const isCentered = searchGridColumns <= 2;

  // Add images for current page
  for (let i = startIdx; i < endIdx; i++) {
    const image = searchResults[i];
    const wrapper = document.createElement('div');
    wrapper.innerHTML = createSizedMockImage(image, isCentered);
    const card = wrapper.firstElementChild;

    card.addEventListener('click', () => {
      console.log('Clicked image:', image);
      const inner = card.querySelector('div');
      inner.style.transform = 'scale(0.95)';
      setTimeout(() => {
        inner.style.transform = '';
      }, 200);
    });

    grid.appendChild(card);
  }

  // Update page indicator
  updatePageIndicator();
}

// Update page indicator
function updatePageIndicator() {
  let indicator = document.getElementById('pageIndicator');

  if (!indicator) {
    const imagePanel = document.querySelector('#searchStage .image-panel');
    if (imagePanel) {
      indicator = document.createElement('div');
      indicator.id = 'pageIndicator';
      indicator.style.cssText = `
        position: absolute;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(26, 26, 26, 0.9);
        padding: 6px 16px;
        border-radius: 20px;
        font-size: 12px;
        color: #999;
        display: flex;
        gap: 8px;
        align-items: center;
      `;
      imagePanel.appendChild(indicator);
    }
  }

  if (indicator && totalSearchPages > 1) {
    indicator.style.display = 'flex';
    indicator.innerHTML = `
      <span>${currentSearchPage + 1} / ${totalSearchPages}</span>
      <div style="display: flex; gap: 4px;">
        ${Array.from({ length: totalSearchPages }, (_, i) => `
          <div style="
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: ${i === currentSearchPage ? '#4a4af0' : '#333'};
            transition: background 0.2s;
          "></div>
        `).join('')}
      </div>
    `;
  } else if (indicator) {
    indicator.style.display = 'none';
  }
}

// Navigation functions
function nextSearchPage() {
  if (currentSearchPage < totalSearchPages - 1) {
    currentSearchPage++;
    displayCurrentSearchPage();
  }
}

function prevSearchPage() {
  if (currentSearchPage > 0) {
    currentSearchPage--;
    displayCurrentSearchPage();
  }
}

// Setup swipe and keyboard navigation
function setupSearchNavigation() {
  const scroller = document.getElementById('scroller_SEARCH');
  if (!scroller) return;

  // Remove scrollbars completely
  scroller.style.overflow = 'hidden';
  scroller.style.scrollbarWidth = 'none';
  scroller.style.msOverflowStyle = 'none';
  if (scroller.style) {
    scroller.style.setProperty('-webkit-overflow-scrolling', 'touch');
  }

  // Touch swipe handling
  let touchStartY = 0;
  let touchStartX = 0;
  let touchStartTime = 0;

  scroller.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
    touchStartX = e.touches[0].clientX;
    touchStartTime = Date.now();
  }, { passive: true });

  scroller.addEventListener('touchend', (e) => {
    const touchEndY = e.changedTouches[0].clientY;
    const touchEndX = e.changedTouches[0].clientX;
    const touchDuration = Date.now() - touchStartTime;
    const swipeDistanceY = touchStartY - touchEndY;
    const swipeDistanceX = touchStartX - touchEndX;

    if (touchDuration < 500) {
      // Vertical swipe
      if (Math.abs(swipeDistanceY) > Math.abs(swipeDistanceX) && Math.abs(swipeDistanceY) > 50) {
        if (swipeDistanceY > 0) {
          nextSearchPage();
        } else {
          prevSearchPage();
        }
      }
    }
  }, { passive: true });

  // Mouse wheel navigation
  scroller.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.deltaY > 0) {
      nextSearchPage();
    } else {
      prevSearchPage();
    }
  }, { passive: false });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (!document.getElementById('appRoot')?.classList.contains('layout--search')) return;

    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      nextSearchPage();
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      prevSearchPage();
    }
  });
}

// Main launch function
function launchSearchLayout(query) {
  // Clear main search
  const mainSearchInput = document.getElementById('searchInput');
  if (mainSearchInput) {
    mainSearchInput.value = '';
    mainSearchInput.style.height = 'auto';
  }

  if (Array.isArray(window.uploadedImages)) {
    window.uploadedImages.length = 0;
  }

  if (typeof updateUploadedImagesDisplay === 'function') {
    updateUploadedImagesDisplay();
  }

  if (typeof updateWordCounter === 'function') {
    updateWordCounter();
  }

  // Switch layout
  const appRoot = document.getElementById('appRoot');
  if (appRoot) {
    appRoot.classList.add('layout--search');
    appRoot.classList.remove('layout--design', 'layout--agent');
  }

  // Setup search area
  const searchArea = document.querySelector('#searchStage .search-area');
  if (!searchArea) return;

  searchArea.innerHTML = '';

  // Create docked search wrapper with all features
  const dockedWrapper = document.createElement('div');
  dockedWrapper.className = 'search-wrapper docked';
  dockedWrapper.id = 'searchWrapperDocked';

  dockedWrapper.innerHTML = `
    <div class="search-container">
      <div class="search-bubble" id="searchBubbleDocked">
        <form id="searchFormDocked" class="search-form">
          <div class="tool-chip" id="toolChipDocked">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
              <line x1="4" y1="21" x2="4" y2="14"></line>
              <line x1="4" y1="10" x2="4" y2="3"></line>
              <line x1="12" y1="21" x2="12" y2="12"></line>
              <line x1="12" y1="8" x2="12" y2="3"></line>
              <line x1="20" y1="21" x2="20" y2="16"></line>
              <line x1="20" y1="12" x2="20" y2="3"></line>
              <line x1="1" y1="14" x2="7" y2="14"></line>
              <line x1="9" y1="8" x2="15" y2="8"></line>
              <line x1="17" y1="16" x2="23" y2="16"></line>
            </svg>
            <span>Tools</span>
          </div>

          <div class="attachments-preview" id="attachmentsPreview" style="
            display: none;
            flex-wrap: wrap;
            gap: 4px;
            margin-bottom: 4px;
          "></div>

          <textarea id="searchInputDocked" placeholder="Find anthing..." rows="1"></textarea>
          <span class="word-counter" id="wordCounterDocked">0/200</span>

          <div class="trail" id="trailDocked">
            <button class="icon-btn" type="button" id="btnUploadDocked" title="Attach files">
              <svg viewBox="0 0 24 24">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
              </svg>
            </button>
            <input type="file" id="filePickerDocked" accept="image/*,.pdf,.doc,.docx,.txt,.csv,.xlsx" multiple style="display:none" />
            
            <button class="icon-btn" type="button" id="btnDictateDocked" title="Dictate">
              <svg viewBox="0 0 24 24">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                <line x1="12" y1="19" x2="12" y2="23"></line>
                <line x1="8" y1="23" x2="16" y2="23"></line>
              </svg>
            </button>
            
            <button class="icon-btn" type="button" id="btnVoiceModeDocked" title="Voice mode">
              <svg viewBox="0 0 24 24">
                <path d="M3 12h2"></path>
                <path d="M7 12h2"></path>
                <path d="M11 12h2"></path>
                <path d="M15 12h2"></path>
                <path d="M19 12h2"></path>
                <path d="M5 8v8"></path>
                <path d="M9 6v12"></path>
                <path d="M13 9v6"></path>
                <path d="M17 7v10"></path>
              </svg>
            </button>
            <!-- after #btnVoiceModeDocked -->
            <button class="mode-toggle-inline" id="btnModeToggleDocked" title="Switch mode">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M12 6v6l4 2"></path>
              </svg>
            </button>

          </div>
          
          <button id="actionChipDocked" type="submit" aria-label="Search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="11" cy="11" r="8"></circle>
              <path d="M21 21l-4.35-4.35"></path>
            </svg>
          </button>
        </form>
      </div>
    </div>
  `;

  searchArea.appendChild(dockedWrapper);

  // Add history platform
  const historyPlatform = document.createElement('div');
  historyPlatform.className = 'history-platform active';
  historyPlatform.id = 'searchHistoryPlatform';
  historyPlatform.innerHTML = `
    <div class="history-header">
      <div class="history-title" onclick="toggleSearchHistory()">Search History</div>
      <div class="history-clear" onclick="clearSearchHistory()">Clear</div>
    </div>
    <div class="history-items" id="searchHistoryItems"></div>
  `;

  searchArea.appendChild(historyPlatform);



  // Setup event handlers
  setupSearchEventHandlers();

  // Setup navigation
  setupSearchNavigation();

  // Update history display
  updateSearchHistoryDisplay();

  // Initialize grid
  if (!hasActiveSearch) {
    initSearchGrid();
  }

  // Hide original search wrapper
  const originalSearchWrapper = document.getElementById('searchWrapper');
  if (originalSearchWrapper) {
    originalSearchWrapper.style.display = 'none';
  }

  // Run initial search if query provided
  if (query && query.trim() !== '') {
    setTimeout(() => runSearch_SEARCH(query), 100);
  }
}

const btnModeToggleDocked = document.getElementById('btnModeToggleDocked');
btnModeToggleDocked?.addEventListener('click', () => {
  // Reuse the existing toggle behavior
  document.getElementById('modeSwitcherToggle')?.click();
});


// Setup search option bars
function setupSearchOptionBars() {
  const imageArea = document.querySelector('#searchStage .image-area');
  if (!imageArea) return;

  // Create or get context bar (left)
  let contextBar = document.getElementById('searchContextBar');
  if (!contextBar) {
    contextBar = document.createElement('div');
    contextBar.className = 'context-option-bar';
    contextBar.id = 'searchContextBar';
    imageArea.appendChild(contextBar);
  }

  // Create or get media bar (right)
  let mediaBar = document.getElementById('searchMediaBar');
  if (!mediaBar) {
    mediaBar = document.createElement('div');
    mediaBar.className = 'image-option-bar';
    mediaBar.id = 'searchMediaBar';
    imageArea.appendChild(mediaBar);
  }


  // Populate context bar with search filters
  contextBar.innerHTML = '';
  const contextOptions = [
    { icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>', tooltip: 'All Types', id: 'all' },
    { icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="3"/>', tooltip: 'Images', id: 'images' },
    { icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>', tooltip: 'Documents', id: 'docs' },
    { icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>', tooltip: 'Components', id: 'components' },
    { icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>', tooltip: 'Favorites', id: 'favorites' }
  ];

  contextOptions.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'context-option-icon';
    btn.setAttribute('data-tooltip', opt.tooltip);
    btn.setAttribute('data-filter', opt.id);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${opt.icon}</svg>`;

    btn.addEventListener('click', () => {
      btn.classList.toggle('active');
      applySearchFilter(opt.id, btn.classList.contains('active'));
    });

    contextBar.appendChild(btn);
  });

  // Add custom filter button
  const addBtn = document.createElement('button');
  addBtn.className = 'add-context-option';
  addBtn.setAttribute('data-tooltip', 'Add Filter');
  addBtn.innerHTML = `
    <svg viewBox="0 0 24 24">
      <line x1="12" y1="5" x2="12" y2="19"></line>
      <line x1="5" y1="12" x2="19" y2="12"></line>
    </svg>
  `;
  contextBar.appendChild(addBtn);

  // Populate media bar with view options
  mediaBar.innerHTML = '';
  const mediaOptions = [
    { icon: '<path d="M3 3h18v18H3z"/>', tooltip: 'Grid View', id: 'grid' },
    { icon: '<path d="M3 3h18v7H3z"/><path d="M3 14h18v7H3z"/>', tooltip: 'List View', id: 'list' },
    { icon: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', tooltip: 'Recent', id: 'recent' },
    { icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/>', tooltip: 'Download All', id: 'download' },
    { icon: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.83 3.98"/>', tooltip: 'Share', id: 'share' },
    { icon: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>', tooltip: 'Info', id: 'info' }
  ];

  mediaOptions.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'image-option-icon';
    btn.setAttribute('data-tooltip', opt.tooltip);
    btn.innerHTML = `<svg viewBox="0 0 24 24">${opt.icon}</svg>`;

    btn.addEventListener('click', () => {
      handleMediaOption(opt.id);
    });

    mediaBar.appendChild(btn);
  });
}

// Apply search filter
function applySearchFilter(filterId, isActive) {
  console.log(`Filter ${filterId} is ${isActive ? 'active' : 'inactive'}`);
  if (searchResults.length > 0) {
    displayCurrentSearchPage();
  }
}

// Handle media options
function handleMediaOption(optionId) {
  console.log(`Media option: ${optionId}`);
}

// Setup event handlers
function setupSearchEventHandlers() {
  const dockedInput = document.getElementById('searchInputDocked');
  const dockedForm = document.getElementById('searchFormDocked');
  const dockedBubble = document.getElementById('searchBubbleDocked');
  const wordCounterDocked = document.getElementById('wordCounterDocked');
  const actionChipDocked = document.getElementById('actionChipDocked');
  const btnUploadDocked = document.getElementById('btnUploadDocked');
  const filePickerDocked = document.getElementById('filePickerDocked');
  const btnDictateDocked = document.getElementById('btnDictateDocked');
  const btnVoiceModeDocked = document.getElementById('btnVoiceModeDocked');

  attachedFiles = [];

  if (dockedInput) {
    dockedInput.value = '';

    dockedInput.addEventListener('input', function () {
      this.style.height = 'auto';
      this.style.height = this.scrollHeight + 'px';

      const lines = this.value.split('\n').length;
      const hasLongText = this.value.length > 30;
      dockedBubble.classList.toggle('expanded', lines > 1 || hasLongText);

      const words = countWords(this.value);
      wordCounterDocked.textContent = `${words}/200`;
      wordCounterDocked.classList.toggle('warning', words > 160);
      wordCounterDocked.classList.toggle('show', words > 0);

      updateAttachmentsDisplay();
    });

    dockedInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const searchQuery = this.value.trim();
        if (searchQuery || attachedFiles.length > 0) {
          runSearch_SEARCH(searchQuery || 'File search');
        }
      }
    });

    setTimeout(() => dockedInput.focus(), 100);
  }

  if (dockedForm) {
    dockedForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const searchQuery = dockedInput ? dockedInput.value.trim() : '';
      if (searchQuery || attachedFiles.length > 0) {
        runSearch_SEARCH(searchQuery || 'File search');
      }
    });
  }

  if (actionChipDocked) {
    actionChipDocked.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const searchQuery = dockedInput ? dockedInput.value.trim() : '';
      if (searchQuery || attachedFiles.length > 0) {
        runSearch_SEARCH(searchQuery || 'File search');
      }
    });
  }

  if (btnUploadDocked && filePickerDocked) {
    btnUploadDocked.addEventListener('click', () => {
      filePickerDocked.click();
    });

    filePickerDocked.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        Array.from(e.target.files).forEach(file => {
          if (!file.type.startsWith('video/')) {
            attachedFiles.push({
              name: file.name,
              type: file.type,
              size: file.size,
              file: file,
              url: URL.createObjectURL(file)
            });
          }
        });
        updateAttachmentsDisplay();
      }
    });
  }

  if (btnDictateDocked) {
    let dictating = false;
    btnDictateDocked.addEventListener('click', () => {
      dictating = !dictating;
      btnDictateDocked.classList.toggle('toggled', dictating);

      if (dictating && (window.SpeechRecognition || window.webkitSpeechRecognition)) {
        console.log('Dictation started');
      } else {
        console.log('Dictation stopped');
      }
    });
  }

  if (btnVoiceModeDocked) {
    let voiceMode = false;
    btnVoiceModeDocked.addEventListener('click', () => {
      voiceMode = !voiceMode;
      btnVoiceModeDocked.classList.toggle('toggled', voiceMode);
      console.log(voiceMode ? 'Voice mode activated' : 'Voice mode deactivated');
    });
  }
}

// Initialize search grid
function initSearchGrid() {
  const grid = document.getElementById('grid_SEARCH');
  if (grid && !hasActiveSearch) {
    searchGridColumns = 1;
    grid.className = 'single';
    grid.innerHTML = `
      <div style="
        padding: 60px 20px;
        text-align: center;
        color: #666;
        background: #1a1a1a;
        border-radius: 12px;
        margin: 20px;
      ">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 20px;">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="M21 21l-4.35-4.35"></path>
        </svg>
        <h3 style="color: #999; margin-bottom: 10px;">Ready to search</h3>
        <p style="font-size: 14px;">Enter text, attach files, or use both</p>
      </div>
    `;
  }
}

// Run search
function runSearch_SEARCH(query) {
  const grid = document.getElementById('grid_SEARCH');
  const searchInput = document.getElementById('searchInputDocked');
  const dockedBubble = document.getElementById('searchBubbleDocked');

  if (!grid) return;

  currentSearchQuery = query;
  addToSearchHistory(query, attachedFiles);

  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }

  if (dockedBubble) {
    dockedBubble.classList.remove('expanded');
  }

  const wordCounterDocked = document.getElementById('wordCounterDocked');
  if (wordCounterDocked) {
    wordCounterDocked.textContent = '0/200';
    wordCounterDocked.classList.remove('show', 'warning');
  }

  attachedFiles = [];
  updateAttachmentsDisplay();

  hasActiveSearch = true;

  grid.innerHTML = `
    <div style="padding: 40px; text-align: center; color: #999;">
      <div style="
        width: 40px;
        height: 40px;
        border: 3px solid #333;
        border-top-color: #4a4af0;
        border-radius: 50%;
        margin: 0 auto 20px;
        animation: spin 1s linear infinite;
      "></div>
      Searching...
    </div>
  `;

  setTimeout(() => {
    searchResults = generateMockImages(query || 'Search');
    currentSearchPage = 0;
    totalSearchPages = Math.ceil(searchResults.length / getItemsPerPage(searchGridColumns));
    displayCurrentSearchPage();
  }, 800);
}

// Update grid layout
function updateSearchGrid(columns) {
  const grid = document.getElementById('grid_SEARCH');
  if (!grid) return;

  searchGridColumns = columns;

  grid.classList.remove('single', 'double', 'quad', 'sextet');

  // Remove inline styles
  grid.style.gridTemplateColumns = '';
  grid.style.gridTemplateRows = '';

  if (columns === 1) {
    grid.classList.add('single');
    grid.style.gridTemplateColumns = '1fr';
    grid.style.gap = '0';
    grid.style.alignItems = 'center';
    grid.style.justifyContent = 'center';
  } else if (columns === 2) {
    grid.classList.add('double');
    grid.style.gridTemplateColumns = 'repeat(2, 1fr)';
    grid.style.gap = '16px';
    grid.style.alignItems = 'center';
    grid.style.justifyContent = 'center';
  } else if (columns === 4) {
    grid.classList.add('quad');
    grid.style.gridTemplateColumns = 'repeat(2, 1fr)';
    grid.style.gridTemplateRows = 'repeat(2, 1fr)';
    grid.style.gap = '12px';
  } else if (columns === 6) {
    grid.classList.add('sextet');
    grid.style.gridTemplateColumns = 'repeat(3, 1fr)';
    grid.style.gridTemplateRows = 'repeat(2, 1fr)';
    grid.style.gap = '10px';
  }
}

// Grid controls setup
document.addEventListener('DOMContentLoaded', () => {
  const zoomOut = document.getElementById('zoomOut_SEARCH');
  const zoomIn = document.getElementById('zoomIn_SEARCH');

  if (zoomOut && zoomIn) {
    const gridSteps = [1, 2, 4, 6];
    let currentStepIndex = 0;

    const updateButtons = () => {
      zoomOut.disabled = currentStepIndex === 0;
      zoomOut.style.opacity = currentStepIndex === 0 ? '0.3' : '1';
      zoomIn.disabled = currentStepIndex === gridSteps.length - 1;
      zoomIn.style.opacity = currentStepIndex === gridSteps.length - 1 ? '0.3' : '1';
    };

    zoomOut.addEventListener('click', () => {
      if (currentStepIndex > 0) {
        currentStepIndex--;
        updateSearchGrid(gridSteps[currentStepIndex]);
        currentSearchPage = 0;
        totalSearchPages = Math.ceil(searchResults.length / getItemsPerPage(gridSteps[currentStepIndex]));
        if (hasActiveSearch && searchResults.length > 0) {
          displayCurrentSearchPage();
        }
        updateButtons();
      }
    });

    zoomIn.addEventListener('click', () => {
      if (currentStepIndex < gridSteps.length - 1) {
        currentStepIndex++;
        updateSearchGrid(gridSteps[currentStepIndex]);
        currentSearchPage = 0;
        totalSearchPages = Math.ceil(searchResults.length / getItemsPerPage(gridSteps[currentStepIndex]));
        if (hasActiveSearch && searchResults.length > 0) {
          displayCurrentSearchPage();
        }
        updateButtons();
      }
    });

    updateButtons();
  }

  // Setup navigation on DOM ready
  setupSearchNavigation();
});

// Add CSS animation
if (!document.getElementById('search-spin-style')) {
  const style = document.createElement('style');
  style.id = 'search-spin-style';
  style.textContent = `
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    
    #scroller_SEARCH::-webkit-scrollbar {
      display: none !important;
    }
    
    #scroller_SEARCH {
      -ms-overflow-style: none !important;
      scrollbar-width: none !important;
      overflow: hidden !important;
    }
  `;
  document.head.appendChild(style);
}

// Helper function
function countWords(text) {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

// Export functions
window.launchSearchLayout = launchSearchLayout;
window.runSearch_SEARCH = runSearch_SEARCH;
window.toggleSearchHistory = toggleSearchHistory;
window.clearSearchHistory = clearSearchHistory;
window.loadSearchHistoryFromStorage = loadSearchHistoryFromStorage;
window.countWords = countWords;