import { SearchImageAgent } from '../agents/search-image-agent.js';
import { addToSearchHistory, updateSearchHistoryDisplay } from './search-history.js';

const searchImageAgent = new SearchImageAgent();

// Mock search results
const mockSearchResults = [
  { title: 'Glass House by Philip Johnson', type: 'precedent', source: 'ArchDaily', image: true },
  { title: 'Modern Greenhouse Design', type: 'image', source: 'Pinterest', image: true },
  { title: 'Sustainable Glass Materials', type: 'material', source: 'Dezeen', image: false },
  { title: 'Cliff House by Modscape', type: 'precedent', source: 'ArchDaily', image: true },
  { title: 'Steel Frame Systems', type: 'material', source: 'Dezeen', image: false },
  { title: 'Garden Pavilion Concepts', type: 'image', source: 'Pinterest', image: true },
  { title: 'Structural Glass Solutions', type: 'material', source: 'Dezeen', image: false },
  { title: 'Fallingwater by Frank Lloyd Wright', type: 'precedent', source: 'ArchDaily', image: true }
];

export function launchSearchLayout(query) {
  if(query) {
    addToSearchHistory(query);
  }
  
  // Clear input
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  
  // Clear uploaded images
  if (window.uploadedImages) {
    window.uploadedImages.length = 0;
  }
  
  if (typeof updateUploadedImagesDisplay === 'function') {
    updateUploadedImagesDisplay();
  }
  
  if (typeof updateWordCounter === 'function') {
    updateWordCounter();
  }
  
  // Switch layout classes
  const appRoot = document.getElementById('appRoot');
  if (appRoot) {
    appRoot.classList.add('layout--search');
    appRoot.classList.remove('layout--design', 'layout--agent');
  }
  
  // Move search wrapper to search area and dock it
  const searchAreaSearch = document.getElementById('searchAreaSearch');
  const searchWrapper = document.getElementById('searchWrapper');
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

export function initializeSearchWithAI(query) {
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
  grid.className = 'single';
  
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
    
    card.addEventListener('click', () => {
      updateSearchSidebarsWithAI(result, index);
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

export function updateSearchSidebarsWithAI(searchResult, index) {
  // Get AI analysis
  const analysis = searchImageAgent.analyzeSearchImage(searchResult);
  
  // Update LEFT sidebar (contextual options)
  const leftBar = document.getElementById('searchContextBar');
  if (leftBar) {
    leftBar.innerHTML = '';
    leftBar.style.display = 'flex';
    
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
    rightBar.style.display = 'flex';
    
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
  if (typeof initTooltips === 'function') {
    initTooltips();
  }
}

export function showSearchContextInfo(action, result) {
  alert(`Context Action: ${action}\nFor: ${result.title}\n\nThis would show relevant ${action} information.`);
}

export function showSearchMediaInfo(action, result) {
  alert(`Media Action: ${action}\nFor: ${result.title}\n\nThis would show ${action} content.`);
}

export function handleSearchContextAction(action, result) {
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
    default:
      console.log('Action:', action, 'for', result.title);
  }
}

export function handleSearchMediaAction(action, result) {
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
    default:
      console.log('Media action:', action, 'for', result.title);
  }
}

export function showRelatedVideos(result) {
  const imagePanel = document.querySelector('#searchStage .image-panel');
  if (!imagePanel) return;
  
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

export function generateAIPlans(result) {
  alert(`AI is generating floor plans for ${result.title}...`);
}

export function generateAISections(result) {
  const panel = document.querySelector('#searchStage .image-panel');
  panel.innerHTML = `
    <div style="padding:20px; text-align:center;">
      <div class="spin">⚙️</div>
      <p>AI is analyzing ${result.title} and generating sections...</p>
      <p style="color:#666; font-size:12px;">This may take 10-15 seconds</p>
    </div>
  `;
  
  setTimeout(() => {
    panel.innerHTML = `<img src="ai-generated-plan.jpg" alt="AI Sections">`;
  }, 3000);
}