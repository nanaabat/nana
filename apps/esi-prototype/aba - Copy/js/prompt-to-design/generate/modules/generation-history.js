export let historyItems = [];

export function loadHistoryFromStorage() {
  const stored = localStorage.getItem('esi_generation_history');
  if(stored) {
    try {
      const data = JSON.parse(stored);
      const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      historyItems = data.filter(item => {
        const itemDate = new Date(item.date || Date.now()).getTime();
        return itemDate > oneMonthAgo;
      });
    } catch(e) {
      historyItems = [];
    }
  }
}

export function saveHistoryToStorage() {
  try {
    localStorage.setItem('esi_generation_history', JSON.stringify(historyItems));
  } catch(e) {
    console.log('Could not save history');
  }
}

export function addToHistory(query) {
  const timestamp = new Date();
  const uploadedImages = window.uploadedImages || [];
  historyItems.unshift({
    text: query,
    time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
    date: timestamp.toISOString(),
    images: [...uploadedImages]
  });
  
  if(historyItems.length > 50) historyItems = historyItems.slice(0, 50);
  updateHistoryDisplay();
  saveHistoryToStorage();
}

export function updateHistoryDisplay() {
  let historyPlatform = document.getElementById('historyPlatform');
  if(!historyPlatform || historyItems.length === 0) return;
  
  const historyItemsContainer = historyPlatform.querySelector('.history-items');
  if (!historyItemsContainer) return;
  
  historyItemsContainer.innerHTML = '';
  
  historyItems.forEach((item, index) => {
    const historyItem = document.createElement('div');
    historyItem.className = 'history-item';
    
    let imagesHtml = '';
    if(item.images && item.images.length > 0) {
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
      const searchInput = document.getElementById('searchInput');
      if (searchInput) {
        searchInput.value = item.text || '';
      }
      window.uploadedImages = item.images ? [...item.images] : [];
      if (typeof updateUploadedImagesDisplay === 'function') {
        updateUploadedImagesDisplay();
      }
      if (typeof updateActionButton === 'function') {
        updateActionButton();
      }
      if (typeof autoResizeTextarea === 'function') {
        autoResizeTextarea();
      }
      if (typeof updateWordCounter === 'function') {
        updateWordCounter();
      }
    });
    
    historyItemsContainer.appendChild(historyItem);
  });

  // Check if scrollable and add indicator
  setTimeout(() => {
    if(historyItemsContainer.scrollHeight > historyItemsContainer.clientHeight) {
      historyPlatform.classList.add('has-scroll');
    } else {
      historyPlatform.classList.remove('has-scroll');
    }
  }, 100);
}

export function clearHistory() {
  historyItems = [];
  updateHistoryDisplay();
  saveHistoryToStorage();
}

export function toggleHistory() {
  const historyPlatform = document.getElementById('historyPlatform');
  if(historyPlatform) {
    historyPlatform.classList.toggle('collapsed');
  }
}

export function clearExpiredHistory() {
  const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
  historyItems = historyItems.filter(item => {
    const itemDate = new Date(item.date || Date.now()).getTime();
    return itemDate > oneMonthAgo;
  });
  saveHistoryToStorage();
}

// Make functions globally accessible
window.clearHistory = clearHistory;
window.toggleHistory = toggleHistory;