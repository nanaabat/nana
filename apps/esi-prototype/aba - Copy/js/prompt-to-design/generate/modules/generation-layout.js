import { ContextAgent } from '../agents/context-agent.js';
import { LayoutAgent } from '../agents/layout-agent.js';
import { updateHistoryDisplay, addToHistory, saveHistoryToStorage } from './generation-history.js';
import { updateUploadedImagesDisplay, uploadedImages } from '../../search-circle/modules/image-upload.js';
import { updateWordCounter, autoResizeTextarea } from '../../search-circle/modules/search-input.js';
import { updateActionButton } from '../../search-circle/modules/search-input.js';

export const layoutAgent = new LayoutAgent();
export const contextAgent = new ContextAgent();

export let currentImageIndex = 0;
export let columns = 1;
export let activeContextOption = null;

// Mock data with AI-generated context
export const mockImages = [];
for(let i = 0; i < 14; i++) {
  mockImages.push({
    text: i === 0 ? 'Greenhouse on a cliff — Modern glass structure' : `Generated image ${i+1} — greenhouse variant`,
    contextOptions: null
  });
}

export function launchGenerateLayout(query) {
  // 1) History updates
  try {
    if (query != null && query !== '') addToHistory(query);
    saveHistoryToStorage();
  } catch(e){ console.warn('History issue:', e); }

  // 2) Reset input and uploads
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  if (Array.isArray(uploadedImages)) {
    uploadedImages.length = 0;
  }
  updateUploadedImagesDisplay?.();
  updateWordCounter?.();

  // 3) Flip app layout classes
  const root = document.getElementById('appRoot');
  if (root) {
    root.classList.add('layout--design');
    root.classList.remove('layout--search', 'layout--agent');
  }

  // 4) Resolve key containers
  const area = document.getElementById('searchArea');
  const wrapper = document.getElementById('searchWrapper');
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
    contentArea.innerHTML = `
      <div class="image-area">
        <div class="image-panel" id="imagePanel">
          <div class="context-option-bar" id="contextOptionBar"></div>
          <div class="image-scroll" id="imageScroll">
            <div class="image-grid" id="imageGrid"></div>
          </div>
          <div class="image-option-bar">
            <button class="image-option-icon" id="optEdit" data-tooltip="Edit in egyir">
              <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </button>
            <button class="image-option-icon" id="optInfo" data-tooltip="Info">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            </button>
            <button class="image-option-icon" id="optShare" data-tooltip="Share">
              <svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
            </button>
            <button class="image-option-icon" id="optEnhance" data-tooltip="Auto Enhance">
              <svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M3 12h3M18 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/></svg>
            </button>
            <button class="image-option-icon" id="optDownload" data-tooltip="Download">
              <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            </button>
            <button class="image-option-icon" id="optVariations" data-tooltip="Generate Variations">
              <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
            </button>
          </div>
        </div>
        <div class="controls">
          <button id="colMinus">-</button>
          <button id="colPlus">+</button>
        </div>
      </div>
    `;
  }

  // 6) Dock the search wrapper once
  if (wrapper) wrapper.classList.add('docked');

  // 7) Recompose the area cleanly
  area.innerHTML = '';
  area.appendChild(contextInfoPanel);
  if (wrapper) area.appendChild(wrapper);
  area.appendChild(historyPlatform);
  area.appendChild(contentArea);

  // 8) Render and state
  updateHistoryDisplay?.();
  fillGrid();
  setColumns(1);

  // 9) Image scroll focus if available
  let imgScroll = document.getElementById('imageScroll');
  if (imgScroll) {
    imgScroll.tabIndex = 0;
    imgScroll.focus({ preventScroll: false });
    imgScroll.scrollTop = 0;
  }

  // 10) Reset index and options
  currentImageIndex = 0;
  updateContextOptions();

  // 11) Inputs and action button
  autoResizeTextarea?.();
  updateWordCounter?.();
  updateActionButton?.();

  // 12) Post layout pass
  requestAnimationFrame(() => {
    layoutAgent.checkLayout();
    layoutAgent.fixPortraitLayout();
    setTimeout(() => {
      layoutAgent.checkLayout();
      layoutAgent.fixPortraitLayout();
    }, 200);
  });

  // Setup event listeners for controls
  setupGenerationControls();
}

export function fillGrid() {
  const imageGrid = document.getElementById('imageGrid');
  if (!imageGrid) return;
  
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

export function setColumns(n) {
  columns = Math.max(1, Math.min(4, n));
  const imageGrid = document.getElementById('imageGrid');
  if (imageGrid) {
    imageGrid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
  }
  
  const colMinus = document.getElementById('colMinus');
  const colPlus = document.getElementById('colPlus');
  if (colMinus) {
    colMinus.disabled = columns === 1;
    colMinus.style.opacity = columns === 1 ? '0.3' : '1';
  }
  if (colPlus) {
    colPlus.disabled = columns === 4;
    colPlus.style.opacity = columns === 4 ? '0.3' : '1';
  }
}

export function updateCurrentImage() {
  const imageScroll = document.getElementById('imageScroll');
  if (!imageScroll) return;
  
  const scrollTop = imageScroll.scrollTop;
  const scrollHeight = imageScroll.scrollHeight;
  const clientHeight = imageScroll.clientHeight;
  const isPortrait = window.innerHeight > window.innerWidth;
  
  if(isPortrait && columns === 1) {
    const totalCards = mockImages.length;
    const scrollPercentage = scrollTop / Math.max(1, scrollHeight - clientHeight);
    currentImageIndex = Math.round(scrollPercentage * (totalCards - 1));
  } else {
    const cards = document.querySelectorAll('#imageGrid .img-card');
    if(cards.length > 0) {
      const firstCardHeight = cards[0].offsetHeight;
      const rowHeight = firstCardHeight + 10;
      const currentRow = Math.floor(scrollTop / rowHeight);
      currentImageIndex = Math.min(currentRow * columns, mockImages.length - 1);
    }
  }
  
  currentImageIndex = Math.max(0, Math.min(currentImageIndex, mockImages.length - 1));
  updateContextOptions();
}

export function updateContextOptions() {
  const contextOptionBar = document.getElementById('contextOptionBar');
  if (!contextOptionBar) return;
  
  contextOptionBar.innerHTML = '';
  const currentImage = mockImages[currentImageIndex];
  
  if(currentImage) {
    const newOptions = contextAgent.generateContextOptions(currentImage, currentImageIndex);
    currentImage.contextOptions = newOptions;
    
    if(currentImage.contextOptions) {
      currentImage.contextOptions.forEach(option => {
        const btn = document.createElement('button');
        btn.className = 'context-option-icon';
        btn.setAttribute('data-tooltip', option.tooltip);
        btn.setAttribute('aria-label', option.tooltip);
        btn.setAttribute('data-context-id', option.id);
        btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
        
        if(activeContextOption === option.id) {
          btn.classList.add('active');
        }
        
        btn.addEventListener('click', () => {
          if(activeContextOption === option.id) {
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
  if (typeof initTooltips === 'function') {
    initTooltips();
  }
}

export function showContextInfo(contextId) {
  const currentImage = mockImages[currentImageIndex];
  const smartContent = contextAgent.getSmartContent(contextId, currentImage);
  
  let infoPanel = document.getElementById('contextInfoPanel');
  if(!infoPanel) return;
  
  // Build HTML for visuals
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
          ` : ''}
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
  
  // Build complete panel HTML
  infoPanel.innerHTML = `
    <div class="context-info-content">
      <div class="context-info-header">
        <div class="context-info-title">${smartContent.title}</div>
        <button class="context-close-btn" onclick="hideContextInfo()">×</button>
      </div>
      
      ${visualsHtml ? `<div style="margin-bottom:16px;">${visualsHtml}</div>` : ''}
      ${recommendationsHtml ? `<div style="margin-bottom:12px;"><h4 style="font-size:14px;color:#999;margin-bottom:8px;">AI Recommendations</h4>${recommendationsHtml}</div>` : ''}
    </div>
  `;
  
  infoPanel.classList.add('active');
  activeContextOption = contextId;
}

export function hideContextInfo() {
  const infoPanel = document.getElementById('contextInfoPanel');
  if(infoPanel) {
    infoPanel.classList.remove('active');
    activeContextOption = null;
    
    document.querySelectorAll('.context-option-icon').forEach(btn => {
      btn.classList.remove('active');
    });
  }
}

export function showCustomOptionInput() {
  const overlay = document.getElementById('customOptionOverlay');
  const input = document.getElementById('customOptionInput');
  if(overlay && input) {
    overlay.classList.add('active');
    input.classList.add('active');
    input.value = '';
    input.focus();
  }
}

export function setupGenerationControls() {
  // Column controls
  const colMinus = document.getElementById('colMinus');
  const colPlus = document.getElementById('colPlus');
  
  colMinus?.addEventListener('click', () => {
    setColumns(columns - 1);
    fillGrid();
  });
  
  colPlus?.addEventListener('click', () => {
    setColumns(columns + 1);
    fillGrid();
  });
  
  // Scroll listener
  const imageScroll = document.getElementById('imageScroll');
  imageScroll?.addEventListener('scroll', updateCurrentImage);
  
  // Smooth scroll
  imageScroll?.addEventListener('wheel', e => {
    e.preventDefault();
    const isPortrait = window.innerHeight > window.innerWidth;
    if(isPortrait && columns === 1) {
      const scrollAmount = e.deltaY > 0 ? imageScroll.clientHeight : -imageScroll.clientHeight;
      imageScroll.scrollBy({ top: scrollAmount, behavior: 'smooth' });
    } else {
      imageScroll.scrollBy({ top: e.deltaY, behavior: 'smooth' });
    }
  }, { passive: false });
  
  // Option buttons
  document.getElementById('optEdit')?.addEventListener('click', openEgyir);
  document.getElementById('optInfo')?.addEventListener('click', showImageInfo);
  document.getElementById('optShare')?.addEventListener('click', showShareModal);
  document.getElementById('optEnhance')?.addEventListener('click', enhanceImage);
  document.getElementById('optDownload')?.addEventListener('click', downloadImage);
  document.getElementById('optVariations')?.addEventListener('click', generateVariations);
}

// Image action functions
export function openEgyir() {
  const modal = document.createElement('div');
  modal.className = 'egyir-modal active';
  modal.innerHTML = `
    <div class="egyir-container">
      <div class="egyir-header">
        <div class="egyir-title">egyir Editor</div>
        <button class="egyir-close" onclick="this.closest('.egyir-modal').remove()">×</button>
      </div>
      <div class="egyir-canvas" id="egyirCanvas">
        <div class="egyir-grid" id="egyirGrid">
          <div class="egyir-element" style="left:100px;top:100px;width:200px;height:150px;">
            <div style="color:#999;">Image Block</div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

export function showImageInfo() {
  const modal = document.createElement('div');
  modal.className = 'info-modal active';
  modal.innerHTML = `
    <div class="info-content">
      <h2 class="info-title">Image Information</h2>
      <div class="info-details">
        <div class="info-row">
          <span class="info-label">Type</span>
          <span class="info-value">AI Generated</span>
        </div>
        <div class="info-row">
          <span class="info-label">Prompt</span>
          <span class="info-value">${mockImages[currentImageIndex].text}</span>
        </div>
      </div>
      <button class="info-close" onclick="this.closest('.info-modal').remove()">Close</button>
    </div>
  `;
  document.body.appendChild(modal);
}

export function showShareModal() {
  const modal = document.createElement('div');
  modal.className = 'share-modal active';
  modal.innerHTML = `
    <div class="share-content">
      <h2 class="share-title">Share Image</h2>
      <div class="share-options">
        <button class="share-btn twitter" onclick="shareOn('twitter')">Twitter</button>
        <button class="share-btn facebook" onclick="shareOn('facebook')">Facebook</button>
      </div>
      <button class="share-close" onclick="this.closest('.share-modal').remove()">Close</button>
    </div>
  `;
  document.body.appendChild(modal);
}

export function enhanceImage() {
  const btn = document.getElementById('optEnhance');
  if (btn) {
    btn.style.background = '#4a4af0';
    setTimeout(() => {
      btn.style.background = '';
      alert('Image enhanced successfully!');
    }, 2000);
  }
}

export function downloadImage() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  
  ctx.fillStyle = '#d8d2d2';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#6c6767';
  ctx.font = '32px Inter';
  ctx.textAlign = 'center';
  ctx.fillText(mockImages[currentImageIndex].text, canvas.width/2, canvas.height/2);
  
  canvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `esi-design-${currentImageIndex + 1}.png`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

export function generateVariations() {
  alert('Generating variations... This would create 4 new variations of the current image.');
}

// Make functions globally accessible
window.hideContextInfo = hideContextInfo;