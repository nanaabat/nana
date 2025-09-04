// Search mode specific functionality

// Separate history for search
let searchHistory = [];
let searchColumns = 1; // Track search grid columns separately

// Search history functions
function loadSearchHistoryFromStorage() {
    const stored = localStorage.getItem('esi_search_history');
    if (stored) {
        try {
            const data = JSON.parse(stored);
            const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
            searchHistory = data.filter(item => {
                const itemDate = new Date(item.date || Date.now()).getTime();
                return itemDate > oneMonthAgo;
            });
        } catch (e) {
            searchHistory = [];
        }
    }
}

function saveSearchHistoryToStorage() {
    try {
        localStorage.setItem('esi_search_history', JSON.stringify(searchHistory));
    } catch (e) {
        console.log('Could not save search history');
    }
}

function addToSearchHistory(query) {
    const timestamp = new Date();
    const uploadedImages = window.uploadedImages || [];

    searchHistory.unshift({
        text: query,
        time: timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: timestamp.toISOString(),
        mode: 'search',
        images: [...uploadedImages]
    });

    if (searchHistory.length > 50) searchHistory = searchHistory.slice(0, 50);
    updateSearchHistoryDisplay();
    saveSearchHistoryToStorage();
}

function updateSearchHistoryDisplay() {
    const historyContainer = document.getElementById('searchHistoryItems');
    if (!historyContainer) return;

    historyContainer.innerHTML = '';

    searchHistory.forEach((item, index) => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        historyItem.innerHTML = `
      <div class="history-item-icon">
        ${item.images && item.images.length > 0 ? '🖼' : '💬'}
      </div>
      <div class="history-item-content">
        <div class="history-item-text">${item.text}</div>
      </div>
      <div class="history-item-time">${item.time}</div>
    `;

        historyItem.addEventListener('click', () => {
            const searchInput = document.getElementById('searchQueryDocked');
            if (searchInput) {
                searchInput.value = item.text;
                initializeSearchWithAI(item.text);
            }
        });

        historyContainer.appendChild(historyItem);
    });
}

function clearSearchHistory() {
    searchHistory = [];
    updateSearchHistoryDisplay();
    saveSearchHistoryToStorage();
}

function toggleSearchHistory() {
    const platform = document.getElementById('searchHistoryPlatform');
    if (platform) {
        platform.classList.toggle('collapsed');
    }
}

function launchSearchLayout(query) {
    // Add to search history if query provided
    if (query) {
        addToSearchHistory(query);
    }

    // Clear main circle search input
    searchInput.value = '';
    searchInput.style.height = 'auto';
    uploadedImages = [];
    updateUploadedImagesDisplay();
    updateWordCounter();

    // Switch layout classes
    appRoot.classList.add('layout--search');
    appRoot.classList.remove('layout--design', 'layout--agent');

    // Get existing search elements
    const dockedInput = document.getElementById('searchQueryDocked');
    const searchForm = document.querySelector('#searchStage .search-form');
    const submitBtn = document.getElementById('searchSubmitBtn');

    // Update the docked search input with query
    if (dockedInput) {
        dockedInput.value = query || '';

        // Add event listeners only once
        if (!dockedInput.hasAttribute('data-listeners-added')) {
            dockedInput.setAttribute('data-listeners-added', 'true');

            // Auto-resize textarea on input
            dockedInput.addEventListener('input', () => {
                // Auto-resize
                dockedInput.style.height = 'auto';
                dockedInput.style.height = Math.min(dockedInput.scrollHeight, 180) + 'px';

                // Show/hide submit button based on content
                const hasText = dockedInput.value.trim().length > 0;
                if (submitBtn) {
                    submitBtn.classList.toggle('show', hasText);
                    submitBtn.style.opacity = hasText ? '1' : '0.5';
                }
            });

            // Handle Enter key
            dockedInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    const searchQuery = dockedInput.value.trim();
                    if (searchQuery) {
                        initializeSearchWithAI(searchQuery);
                        addToSearchHistory(searchQuery);
                    }
                }
            });
        }
    }

    // Handle form submission if not already set
    if (searchForm && !searchForm.hasAttribute('data-submit-handler')) {
        searchForm.setAttribute('data-submit-handler', 'true');

        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const searchQuery = dockedInput ? dockedInput.value.trim() : '';
            if (searchQuery) {
                initializeSearchWithAI(searchQuery);
                addToSearchHistory(searchQuery);
            }
        });
    }

    // Initialize zoom controls if not already done
    const zoomOut = document.getElementById('zoomOut_SEARCH');
    const zoomIn = document.getElementById('zoomIn_SEARCH');

    if (zoomOut && !zoomOut.hasAttribute('data-handler')) {
        zoomOut.setAttribute('data-handler', 'true');
        zoomOut.addEventListener('click', () => {
            const columnOptions = [1, 2, 4, 6, 8];
            const currentIndex = columnOptions.indexOf(searchColumns);
            if (currentIndex > 0) {
                setSearchColumns(columnOptions[currentIndex - 1]);
            }
        });
    }

    if (zoomIn && !zoomIn.hasAttribute('data-handler')) {
        zoomIn.setAttribute('data-handler', 'true');
        zoomIn.addEventListener('click', () => {
            const columnOptions = [1, 2, 4, 6, 8];
            const currentIndex = columnOptions.indexOf(searchColumns);
            if (currentIndex < columnOptions.length - 1) {
                setSearchColumns(columnOptions[currentIndex + 1]);
            }
        });
    }

    // Update search history display
    updateSearchHistoryDisplay();

    // Initialize the search with AI analysis if query provided
    if (query) {
        initializeSearchWithAI(query);
    } else {
        // Clear the grid if no query
        const grid = document.getElementById('grid_SEARCH');
        if (grid) {
            grid.innerHTML = '<div style="color:#666;text-align:center;padding:40px;">Enter a search query to begin</div>';
        }
    }

    // Set initial grid columns to 1
    searchColumns = 1;
    setSearchColumns(1);

    // Focus the search input
    if (dockedInput) {
        setTimeout(() => {
            dockedInput.focus();
        }, 100);
    }
}

// Handle search grid columns
function setSearchColumns(n) {
    searchColumns = n;
    const grid = document.getElementById('grid_SEARCH');
    if (!grid) return;

    // Update grid classes based on column count
    grid.className = '';
    if (n === 1) {
        grid.className = 'single';
    } else if (n === 2) {
        grid.className = 'double';
    } else if (n === 4) {
        grid.className = 'quad';
    } else if (n === 6) {
        grid.className = 'six';
    } else if (n === 8) {
        grid.className = 'eight';
    }

    // Update button states
    const minusBtn = document.getElementById('zoomOut_SEARCH');
    const plusBtn = document.getElementById('zoomIn_SEARCH');

    if (minusBtn) {
        minusBtn.disabled = searchColumns === 1;
        minusBtn.style.opacity = searchColumns === 1 ? '0.3' : '1';
    }
    if (plusBtn) {
        plusBtn.disabled = searchColumns === 8;
        plusBtn.style.opacity = searchColumns === 8 ? '0.3' : '1';
    }
}

// Clean search initialization with AI
function initializeSearchWithAI(query) {
    // Get mock search results (replace with real API)
    const searchResults = mockSearchResults.map((result, i) => ({
        ...result,
        id: `search-${i}`,
        imageUrl: `#placeholder-${i}`
    }));

    // Display search results in grid
    const grid = document.getElementById('grid_SEARCH');
    if (!grid) {
        console.error('Search grid not found');
        return;
    }

    grid.innerHTML = '';

    // Start with single column view
    setSearchColumns(1);

    searchResults.forEach((result, index) => {
        const card = document.createElement('div');
        card.className = 'img-card';
        card.innerHTML = `
      <div class="pad">
        <div style="width:100%;height:100%;background:#2a2a2a;display:flex;align-items:center;justify-content:center;color:#666;font-size:14px;border-radius:10px;flex-direction:column;padding:20px;text-align:center;">
          <div style="font-size:36px;margin-bottom:10px;">${result.image ? '🏛️' : '📄'}</div>
          <div style="color:#fff;font-weight:500;">${result.title}</div>
          <div style="color:#666;font-size:12px;margin-top:5px;">${result.source}</div>
        </div>
      </div>
      <div class="img-cap">${result.type}</div>
    `;

        // When clicked, update sidebars
        card.addEventListener('click', () => {
            updateSearchSidebarsWithAI(result, index);
            // Highlight active card
            document.querySelectorAll('#grid_SEARCH .img-card').forEach((c, i) => {
                if (i === index) {
                    c.style.border = '2px solid #4a4af0';
                    c.style.boxShadow = '0 0 0 1px rgba(74, 74, 240, 0.3)';
                } else {
                    c.style.border = 'none';
                    c.style.boxShadow = 'none';
                }
            });
        });

        grid.appendChild(card);
    });

    // Initialize sidebars for first result
    if (searchResults.length > 0) {
        updateSearchSidebarsWithAI(searchResults[0], 0);
        // Highlight first card
        const firstCard = grid.querySelector('.img-card');
        if (firstCard) {
            firstCard.style.border = '2px solid #4a4af0';
            firstCard.style.boxShadow = '0 0 0 1px rgba(74, 74, 240, 0.3)';
        }
    }
}

// Initialize search zoom controls
document.addEventListener('DOMContentLoaded', () => {
    const zoomOut = document.getElementById('zoomOut_SEARCH');
    const zoomIn = document.getElementById('zoomIn_SEARCH');

    if (zoomOut) {
        zoomOut.addEventListener('click', () => {
            const columnOptions = [1, 2, 4, 6, 8];
            const currentIndex = columnOptions.indexOf(searchColumns);
            if (currentIndex > 0) {
                setSearchColumns(columnOptions[currentIndex - 1]);
            }
        });
    }

    if (zoomIn) {
        zoomIn.addEventListener('click', () => {
            const columnOptions = [1, 2, 4, 6, 8];
            const currentIndex = columnOptions.indexOf(searchColumns);
            if (currentIndex < columnOptions.length - 1) {
                setSearchColumns(columnOptions[currentIndex + 1]);
            }
        });
    }

    // Load search history on startup
    loadSearchHistoryFromStorage();
});

// Continue with the rest of your existing search.js code (AI agent classes, etc.)
// ... [Include the rest of your existing SearchImageAgent class and related functions here]