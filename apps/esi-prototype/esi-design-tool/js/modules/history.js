/* ===== History Management Module ===== */

const HistoryManager = {
  generationHistory: [],
  searchHistory: [],
  agentHistory: [],
  maxItems: 50,
  storageKeys: {
    generation: 'esi_generation_history',
    search: 'esi_search_history',
    agent: 'esi_agent_history'
  },

  init() {
    this.loadAll();
    this.cleanupOldItems();
  },

  loadAll() {
    this.loadGenerationHistory();
    this.loadSearchHistory();
    this.loadAgentHistory();
  },

  loadGenerationHistory() {
    const stored = localStorage.getItem(this.storageKeys.generation);
    if(stored) {
      try {
        const data = JSON.parse(stored);
        this.generationHistory = this.filterExpired(data);
      } catch(e) {
        this.generationHistory = [];
      }
    }
  },

  loadSearchHistory() {
    const stored = localStorage.getItem(this.storageKeys.search);
    if(stored) {
      try {
        const data = JSON.parse(stored);
        this.searchHistory = this.filterExpired(data);
      } catch(e) {
        this.searchHistory = [];
      }
    }
  },

  loadAgentHistory() {
    const stored = localStorage.getItem(this.storageKeys.agent);
    if(stored) {
      try {
        const data = JSON.parse(stored);
        this.agentHistory = this.filterExpired(data);
      } catch(e) {
        this.agentHistory = [];
      }
    }
  },

  filterExpired(items) {
    const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    return items.filter(item => {
      const itemDate = new Date(item.date || Date.now()).getTime();
      return itemDate > oneMonthAgo;
    });
  },

  addGenerationItem(query, images = []) {
    const timestamp = new Date();
    this.generationHistory.unshift({
      text: query,
      time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      date: timestamp.toISOString(),
      images: [...images],
      type: 'generation'
    });
    
    this.trimHistory('generation');
    this.saveGenerationHistory();
    this.renderGenerationHistory();
  },

  addSearchItem(query) {
    const timestamp = new Date();
    this.searchHistory.unshift({
      text: query,
      time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      date: timestamp.toISOString(),
      type: 'search'
    });
    
    this.trimHistory('search');
    this.saveSearchHistory();
    this.renderSearchHistory();
  },

  addAgentItem(message, response) {
    const timestamp = new Date();
    this.agentHistory.unshift({
      message,
      response,
      time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      date: timestamp.toISOString(),
      type: 'agent'
    });
    
    this.trimHistory('agent');
    this.saveAgentHistory();
  },

  trimHistory(type) {
    if(type === 'generation' && this.generationHistory.length > this.maxItems) {
      this.generationHistory = this.generationHistory.slice(0, this.maxItems);
    }
    if(type === 'search' && this.searchHistory.length > this.maxItems) {
      this.searchHistory = this.searchHistory.slice(0, this.maxItems);
    }
    if(type === 'agent' && this.agentHistory.length > this.maxItems) {
      this.agentHistory = this.agentHistory.slice(0, this.maxItems);
    }
  },

  saveGenerationHistory() {
    try {
      localStorage.setItem(this.storageKeys.generation, JSON.stringify(this.generationHistory));
    } catch(e) {
      console.log('Could not save generation history');
    }
  },

  saveSearchHistory() {
    try {
      localStorage.setItem(this.storageKeys.search, JSON.stringify(this.searchHistory));
    } catch(e) {
      console.log('Could not save search history');
    }
  },

  saveAgentHistory() {
    try {
      localStorage.setItem(this.storageKeys.agent, JSON.stringify(this.agentHistory));
    } catch(e) {
      console.log('Could not save agent history');
    }
  },

  renderGenerationHistory() {
    const container = document.querySelector('#historyPlatform .history-items');
    if(!container) return;
    
    container.innerHTML = '';
    
    this.generationHistory.forEach((item, index) => {
      const historyItem = this.createHistoryElement(item, 'generation');
      container.appendChild(historyItem);
    });

    this.updateScrollIndicator(container);
  },

  renderSearchHistory() {
    const container = document.getElementById('searchHistoryItems');
    if(!container) return;
    
    container.innerHTML = '';
    
    this.searchHistory.forEach((item, index) => {
      const historyItem = this.createHistoryElement(item, 'search');
      container.appendChild(historyItem);
    });
  },

  createHistoryElement(item, type) {
    const element = document.createElement('div');
    element.className = 'history-item';
    
    let imagesHtml = '';
    if(item.images && item.images.length > 0) {
      imagesHtml = `
        <div class="history-item-images">
          ${item.images.slice(0, 3).map(img => 
            `<div class="history-item-image"><img src="${img.src}" alt="${img.name}"></div>`
          ).join('')}
          ${item.images.length > 3 ? 
            `<div class="history-item-image" style="background:#333;color:#999;font-size:10px;display:flex;align-items:center;justify-content:center">
              +${item.images.length - 3}
            </div>` : ''}
        </div>`;
    }
    
    const icon = type === 'search' ? '🔍' : (item.images?.length > 0 ? '🖼' : '💬');
    
    element.innerHTML = `
      <div class="history-item-icon">${icon}</div>
      <div class="history-item-content">
        <div class="history-item-text">${item.text || item.message || 'No content'}</div>
        ${imagesHtml}
      </div>
      <div class="history-item-time">${item.time}</div>
    `;
    
    element.addEventListener('click', () => {
      this.restoreHistoryItem(item, type);
    });
    
    return element;
  },

  restoreHistoryItem(item, type) {
    if(type === 'generation') {
      const searchInput = document.getElementById('searchInput');
      if(searchInput) {
        searchInput.value = item.text || '';
        if(window.uploadedImages && item.images) {
          window.uploadedImages = [...item.images];
          window.updateUploadedImagesDisplay?.();
        }
        window.updateActionButton?.();
        window.autoResizeTextarea?.();
        window.updateWordCounter?.();
      }
    } else if(type === 'search') {
      const searchInput = document.getElementById('searchQueryDocked');
      if(searchInput) {
        searchInput.value = item.text;
        window.SearchModule?.initialize(item.text);
      }
    }
  },

  updateScrollIndicator(container) {
    setTimeout(() => {
      const platform = container.closest('.history-platform');
      if(platform && container.scrollHeight > container.clientHeight) {
        platform.classList.add('has-scroll');
      } else if(platform) {
        platform.classList.remove('has-scroll');
      }
    }, 100);
  },

  clearGenerationHistory() {
    this.generationHistory = [];
    this.saveGenerationHistory();
    this.renderGenerationHistory();
  },

  clearSearchHistory() {
    this.searchHistory = [];
    this.saveSearchHistory();
    this.renderSearchHistory();
  },

  clearAllHistory() {
    this.clearGenerationHistory();
    this.clearSearchHistory();
    this.agentHistory = [];
    this.saveAgentHistory();
  },

  cleanupOldItems() {
    // Remove items older than 30 days on initialization
    this.generationHistory = this.filterExpired(this.generationHistory);
    this.searchHistory = this.filterExpired(this.searchHistory);
    this.agentHistory = this.filterExpired(this.agentHistory);
    
    this.saveGenerationHistory();
    this.saveSearchHistory();
    this.saveAgentHistory();
  },

  toggleHistoryPanel() {
    const historyPlatform = document.getElementById('historyPlatform');
    if(historyPlatform) {
      historyPlatform.classList.toggle('collapsed');
    }
  },

  toggleSearchHistoryPanel() {
    const platform = document.getElementById('searchHistoryPlatform');
    if(platform) {
      platform.classList.toggle('collapsed');
    }
  }
};

// Export
window.HistoryManager = HistoryManager;
window.clearHistory = () => HistoryManager.clearGenerationHistory();
window.clearSearchHistory = () => HistoryManager.clearSearchHistory();
window.toggleHistory = () => HistoryManager.toggleHistoryPanel();
window.toggleSearchHistory = () => HistoryManager.toggleSearchHistoryPanel();