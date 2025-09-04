// Search mode specific functionality

// Separate history for search
let searchHistory = [];

// Search history functions
function loadSearchHistoryFromStorage() {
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

function saveSearchHistoryToStorage() {
  try {
    localStorage.setItem('esi_search_history', JSON.stringify(searchHistory));
  } catch(e) {
    console.log('Could not save search history');
  }
}

function addToSearchHistory(query) {
  const timestamp = new Date();
  const uploadedImages = window.uploadedImages || [];

  
  searchHistory.unshift({
    text: query,
    time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
    date: timestamp.toISOString(),
    mode: 'search',
    images: [...uploadedImages] // copy of current uploaded images
  });
  
  if(searchHistory.length > 50) searchHistory = searchHistory.slice(0, 50);
  updateSearchHistoryDisplay();
  saveSearchHistoryToStorage();
}

function updateSearchHistoryDisplay() {
  const historyContainer = document.getElementById('searchHistoryItems');
  if(!historyContainer) return;
  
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
      if(searchInput) {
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
  if(platform) {
    platform.classList.toggle('collapsed');
  }
}

// AI Agent for analyzing search images and generating contextual options
class SearchImageAgent {
  constructor() {
    this.imageAnalysisCache = new Map(); // Store analysis results to avoid re-processing
  }
  
  // Main function that analyzes a search result image and returns relevant options
  analyzeSearchImage(searchResult) {
    // Check if we already analyzed this image
    if (this.imageAnalysisCache.has(searchResult.id)) {
      return this.imageAnalysisCache.get(searchResult.id);
    }
    
    // Simulate AI analysis based on image title/type
    // In real implementation, this would use computer vision API
    const analysis = {
      buildingType: this.detectBuildingType(searchResult),
      hasPlans: this.checkForPlans(searchResult),
      hasSections: this.checkForSections(searchResult),
      architecturalStyle: this.detectStyle(searchResult),
      suggestedOptions: this.generateContextualOptions(searchResult)
    };
    
    // Cache the analysis
    this.imageAnalysisCache.set(searchResult.id, analysis);
    return analysis;
  }
  
  // Detect what type of building this is (residential, commercial, etc.)
  detectBuildingType(result) {
    const title = (result.title || '').toLowerCase();
    if (title.includes('house') || title.includes('residential')) return 'residential';
    if (title.includes('tower') || title.includes('commercial')) return 'commercial';
    if (title.includes('pavilion') || title.includes('greenhouse')) return 'pavilion';
    return 'mixed-use';
  }
  
  // Check if plans are available or should be generated
  checkForPlans(result) {
    // This would check metadata or use AI to detect if floor plans exist
    return Math.random() > 0.5; // Simulated - replace with real logic
  }
  
  // Check if section drawings are available
  checkForSections(result) {
    return Math.random() > 0.5; // Simulated - replace with real logic
  }
  
  // Detect architectural style
  detectStyle(result) {
    const styles = ['modern', 'contemporary', 'classical', 'brutalist', 'minimalist'];
    return styles[Math.floor(Math.random() * styles.length)];
  }
  
  // Generate contextual options based on image content
  generateContextualOptions(result) {
    const options = [];
    const buildingType = this.detectBuildingType(result);
    
    // Always include these base options
    options.push({
      id: 'details',
      icon: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
      tooltip: 'Building Details',
      action: 'showDetails'
    });
    
    // Add plans option (either view existing or AI generate)
    if (this.checkForPlans(result)) {
      options.push({
        id: 'plans',
        icon: '<rect x="3" y="3" width="18" height="18"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
        tooltip: 'View Floor Plans',
        action: 'viewPlans'
      });
    } else {
      options.push({
        id: 'ai_plans',
        icon: '<rect x="3" y="3" width="18" height="18"/><path d="M12 6v12m-6-6h12"/><circle cx="12" cy="12" r="1"/>',
        tooltip: 'AI Generate Plans',
        action: 'generatePlans'
      });
    }
    
    // Add sections option
    if (this.checkForSections(result)) {
      options.push({
        id: 'sections',
        icon: '<path d="M3 3v18h18"/><polyline points="7 16 12 11 16 15 21 10"/>',
        tooltip: 'View Sections',
        action: 'viewSections'
      });
    } else {
      options.push({
        id: 'ai_sections',
        icon: '<path d="M3 3v18h18"/><path d="M7 16l5-5 4 4 5-5"/><circle cx="12" cy="11" r="1"/>',
        tooltip: 'AI Generate Sections',
        action: 'generateSections'
      });
    }
    
    // Building-type specific options
    if (buildingType === 'residential') {
      options.push({
        id: 'rooms',
        icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
        tooltip: 'Room Layout',
        action: 'showRooms'
      });
    }
    
    if (buildingType === 'commercial') {
      options.push({
        id: 'occupancy',
        icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
        tooltip: 'Occupancy Info',
        action: 'showOccupancy'
      });
    }
    
    // Add construction details if detected
    options.push({
      id: 'construction',
      icon: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
      tooltip: 'Construction Details',
      action: 'showConstruction'
    });
    
    // Environmental/sustainability info
    options.push({
      id: 'sustainability',
      icon: '<path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>',
      tooltip: 'Sustainability Features',
      action: 'showSustainability'
    });
    
    return options;
  }
  
  // Generate media-specific options (for right sidebar)
  generateMediaOptions(result) {
    const options = [];
    
    // Videos option
    options.push({
      id: 'videos',
      icon: '<polygon points="5 3 19 12 5 21 5 3"/>',
      tooltip: 'Related Videos',
      action: 'showVideos'
    });
    
    // Articles/texts
    options.push({
      id: 'articles',
      icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
      tooltip: 'Articles & Texts',
      action: 'showArticles'
    });
    
    // Stories/history
    options.push({
      id: 'stories',
      icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
      tooltip: 'Stories & History',
      action: 'showStories'
    });
    
    // Building information
    options.push({
      id: 'info',
      icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
      tooltip: 'Building Information',
      action: 'showBuildingInfo'
    });
    
    // Location/maps
    options.push({
      id: 'location',
      icon: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
      tooltip: 'Location & Maps',
      action: 'showLocation'
    });
    
    // Virtual tour (if available)
    options.push({
      id: 'tour',
      icon: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
      tooltip: 'Virtual Tour',
      action: 'startTour'
    });
    
    // Download resources
    options.push({
      id: 'resources',
      icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
      tooltip: 'Download Resources',
      action: 'downloadResources'
    });
    
    // Related buildings
    options.push({
      id: 'related',
      icon: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
      tooltip: 'Related Buildings',
      action: 'showRelated'
    });
    
    return options;
  }
}

// Initialize the search AI agent
const searchImageAgent = new SearchImageAgent();

function launchSearchLayout(query) {
  // Add to search history
  if(query) {
    addToSearchHistory(query);
  }
  
  // Clear input
  searchInput.value = '';
  searchInput.style.height = 'auto';
  uploadedImages = [];
  updateUploadedImagesDisplay();
  updateWordCounter();
  
  // Switch layout classes
  appRoot.classList.add('layout--search');
  appRoot.classList.remove('layout--design', 'layout--agent');
  
  // Move search wrapper to search area and dock it
  const searchAreaSearch = document.getElementById('searchAreaSearch');
  if(searchAreaSearch && searchWrapper) {
    searchWrapper.classList.add('docked');
    searchAreaSearch.insertBefore(searchWrapper, searchAreaSearch.firstChild);
    
    // Update the search input to use the docked textarea
    const dockedInput = document.getElementById('searchQueryDocked');
    if(dockedInput) {
      dockedInput.value = query || '';
    }
  }
  
  // Update search history display
  updateSearchHistoryDisplay();
  
  // Initialize the search with AI analysis
  if(query) {
    initializeSearchWithAI(query);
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
  grid.className = 'single'; // Start with single view
  
  searchResults.forEach((result, index) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.innerHTML = `
      <div class="pad">
        <div style="width:100%;height:100%;background:#2a2a2a;display:flex;align-items:center;justify-content:center;color:#666;font-size:14px;border-radius:10px;">
          ${result.image ? '🏛️' : '📄'}<br>${result.title}
        </div>
      </div>
      <div class="img-cap">${result.source}</div>
    `;
    
    // When clicked, update sidebars
    card.addEventListener('click', () => {
      updateSearchSidebarsWithAI(result, index);
      // Highlight active card
      document.querySelectorAll('#grid_SEARCH .img-card').forEach((c, i) => {
        c.style.border = i === index ? '2px solid #4a4af0' : 'none';
      });
    });
    
    grid.appendChild(card);
  });
  
  // Initialize sidebars for first result
  if (searchResults.length > 0) {
    updateSearchSidebarsWithAI(searchResults[0], 0);
  }
}

// Update sidebars with AI-generated options
function updateSearchSidebarsWithAI(searchResult, index) {
  // Get AI analysis
  const analysis = searchImageAgent.analyzeSearchImage(searchResult);
  
  // Update LEFT sidebar (contextual options)
  const leftBar = document.getElementById('searchContextBar');
  if (leftBar) {
    leftBar.innerHTML = '';
    leftBar.style.display = 'flex'; // Ensure it's visible
    
    analysis.suggestedOptions.forEach(option => {
      const btn = document.createElement('button');
      btn.className = 'context-option-icon';
      btn.setAttribute('data-tooltip', option.tooltip);
      btn.setAttribute('aria-label', option.tooltip);
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${option.icon}</svg>`;
      btn.onclick = () => {
        console.log('Context action:', option.action, searchResult);
        showSearchContextInfo(option.action, searchResult);
      };
      leftBar.appendChild(btn);
    });
  }
  
  // Update RIGHT sidebar (media options)
  const rightBar = document.getElementById('searchMediaBar');
  if (rightBar) {
    rightBar.innerHTML = '';
    rightBar.style.display = 'flex'; // Ensure it's visible
    
    const mediaOptions = searchImageAgent.generateMediaOptions(searchResult);
    mediaOptions.forEach(option => {
      const btn = document.createElement('button');
      btn.className = 'image-option-icon';
      btn.setAttribute('data-tooltip', option.tooltip);
      btn.setAttribute('aria-label', option.tooltip);
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${option.icon}</svg>`;
      btn.onclick = () => {
        console.log('Media action:', option.action, searchResult);
        showSearchMediaInfo(option.action, searchResult);
      };
      rightBar.appendChild(btn);
    });
  }
  
  // Re-initialize tooltips
  initTooltips();
}

// Handle context actions
function showSearchContextInfo(action, result) {
  alert(`Context Action: ${action}\nFor: ${result.title}\n\nThis would show relevant ${action} information.`);
}

// Handle media actions
function showSearchMediaInfo(action, result) {
  alert(`Media Action: ${action}\nFor: ${result.title}\n\nThis would show ${action} content.`);
}

// Handle clicks on left sidebar (contextual) options
function handleSearchContextAction(action, result) {
  switch(action) {
    case 'showDetails':
      showBuildingDetails(result);
      break;
    case 'viewPlans':
      showExistingPlans(result);
      break;
    case 'generatePlans':
      generateAIPlans(result);
      break;
    case 'viewSections':
      showExistingSections(result);
      break;
    case 'generateSections':
      generateAISections(result);
      break;
    // Add more cases as needed
    default:
      console.log('Action:', action, 'for', result.title);
  }
}

// Handle clicks on right sidebar (media) options
function handleSearchMediaAction(action, result) {
  switch(action) {
    case 'showVideos':
      showRelatedVideos(result);
      break;
    case 'showArticles':
      showRelatedArticles(result);
      break;
    case 'showStories':
      showBuildingStories(result);
      break;
    case 'showBuildingInfo':
      showDetailedInfo(result);
      break;
    // Add more cases as needed
    default:
      console.log('Media action:', action, 'for', result.title);
  }
}

// Example implementation of video display
function showRelatedVideos(result) {
  // Create a video placeholder in the image area
  const imagePanel = document.querySelector('#searchStage .image-panel');
  if (!imagePanel) return;
  
  // Calculate appropriate height that won't exceed screen
  const maxHeight = window.innerHeight * 0.7;
  
  imagePanel.innerHTML = `
    <div style="width:100%; height:${maxHeight}px; background:#000; display:flex; align-items:center; justify-content:center; color:#fff;">
      <div style="text-align:center;">
        <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"/>
        </svg>
        <p style="margin-top:20px;">Video: ${result.title} Walkthrough</p>
        <p style="font-size:12px; color:#888;">Duration: 6:42</p>
      </div>
    </div>
  `;
}

// Example of AI plan generation
function generateAIPlans(result) {
  alert(`AI is generating floor plans for ${result.title}...`);
  // This would call your AI service to generate plans
}

// AI generates floor plans when not found online
function generateAISections(result) {
  const panel = document.querySelector('#searchStage .image-panel');
  panel.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <div class="spin">⚙️</div> <!-- spinning icon -->
      <p>AI is analyzing ${result.title} and generating sections...</p>
      <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
    </div>
  `;
  
  // Simulate AI generation (replace with actual AI call)
  setTimeout(() => {
    panel.innerHTML = `<img src="ai-generated-plan.jpg" alt="AI Sections">`;
  }, 3000);
}

// Search-only data and functions
const esiSearchResults = [
  {
    id: "torres-del-parque",
    title: "Torres del Parque",
    mediaType: "pdf", // or "image"
    previewImage: "assets/torres-cover.jpg", // provide your own thumbnail
    pdfUrl: "assets/Torres-del-Parque-ResearchBooklet.pdf",
    meta: {
      architect: "Rogelio Salmona",
      year: "1968–1970",
      location: "Bogotá, Colombia",
      typology: "Residential Towers + Public Park",
      structural_system: "Reinforced concrete shear walls + waffle slabs",
      materials: ["Brick (handmade)", "Concrete", "Timber"],
      key_ideas: [
        "Housing interwoven with park topography",
        "Public–private gradient via terraces and voids",
        "Brick as spatial module and climatic buffer"
      ],
      plans: [{ label: "Typical Floor 1:200", url: "#" }],
      sections: [{ label: "Section A–A 1:200", url: "#" }],
      joints: [{ label: "Brick corner bond 1:10", url: "#" }],
      structure: [{ label: "Core/shear-wall diagram", url: "#" }],
      materials_docs: [{ label: "Brick spec + firing notes", url: "#" }],
      videos: [{ label: "Walkthrough (6 min)", url: "#" }],
      articles: [{ label: "Salmona and the City (JAE)", url: "#" }],
      references: ["Salmona, Obras 1959–2006"],
      authorship: "Daniel Min",
      date: "2024-09-25",
      credits: "Academic use"
    }
  },
  {
    id: "the-elevator",
    title: "The Elevator",
    mediaType: "pdf",
    previewImage: "assets/elevator-cover.jpg",
    pdfUrl: "assets/The-Elevator-ResearchBooklet.pdf",
    meta: {
      typology: "Vertical Circulation / Public Core",
      structural_system: "Steel frame + concrete core",
      materials: ["Steel", "Concrete", "Glass"],
      key_ideas: ["Core as public room","Vertical urbanity through stacked programs"],
      authorship: "Nashwah Ahmed",
      date: "2024-09-19"
    }
  }
];

// All the search-specific demo and UI functions
function runSearch_SEARCH(query){
  const q = (query||"").trim();
  if(!q) return;

  // Implementation continues with search logic...
}

// Initialize search on DOM ready
document.addEventListener('DOMContentLoaded', ()=> {
  runSearch_SEARCH('torres');
});