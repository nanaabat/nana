let searchHistory = [];

export function loadSearchHistoryFromStorage() {
  const stored = localStorage.getItem('esi_search_history');
  if(stored) {
    try {
      const data = JSON.parse(stored);
      const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      searchHistory = data.filter(item => {
        const itemDate = new Date(item.date || Date.now()).getTime();
        return itemDate > oneMonthAgo;
      });
    } catch(e) {
      searchHistory = [];
    }
  }
}

export function saveSearchHistoryToStorage() {
  try {
    localStorage.setItem('esi_search_history', JSON.stringify(searchHistory));
  } catch(e) {
    console.log('Could not save search history');
  }
}

export function addToSearchHistory(query) {
  const timestamp = new Date();
  searchHistory.unshift({
    text: query,
    time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
    date: timestamp.toISOString(),
    mode: 'search'
  });
  
  if(searchHistory.length > 50) searchHistory = searchHistory.slice(0, 50);
  updateSearchHistoryDisplay();
  saveSearchHistoryToStorage();
}

export function updateSearchHistoryDisplay() {
  const historyContainer = document.getElementById('searchHistoryItems');
  if(!historyContainer) return;
  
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
      if(searchInput) {
        searchInput.value = item.text;
        if (typeof initializeSearchWithAI === 'function') {
          initializeSearchWithAI(item.text);
        }
      }
    });
    
    historyContainer.appendChild(historyItem);
  });
}

export function clearSearchHistory() {
  searchHistory = [];
  updateSearchHistoryDisplay();
  saveSearchHistoryToStorage();
}

export function toggleSearchHistory() {
  const platform = document.getElementById('searchHistoryPlatform');
  if(platform) {
    platform.classList.toggle('collapsed');
  }
}

window.clearSearchHistory = clearSearchHistory;
window.toggleSearchHistory = toggleSearchHistory;