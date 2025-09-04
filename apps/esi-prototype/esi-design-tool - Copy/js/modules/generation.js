// Generation Module - Handles image generation layout and interactions
class GenerationModule {
  constructor() {
    this.mockImages = this.generateMockImages();
    this.init();
  }
  
  init() {
    this.setupEventListeners();
  }
  
  generateMockImages() {
    const images = [];
    for (let i = 0; i < 14; i++) {
      images.push({
        text: i === 0 ? 'Greenhouse on a cliff – Modern glass structure' : `Generated image ${i+1} – greenhouse variant`,
        contextOptions: null
      });
    }
    return images;
  }
  
  setupEventListeners() {
    // Column controls
    const colMinus = document.getElementById('colMinus');
    const colPlus = document.getElementById('colPlus');
    const imageScroll = document.getElementById('imageScroll');
    
    if (colMinus) {
      colMinus.addEventListener('click', () => {
        this.adjustColumns(-1);
      });
    }
    
    if (colPlus) {
      colPlus.addEventListener('click', () => {
        this.adjustColumns(1);
      });
    }
    
    // Scroll listener
    if (imageScroll) {
      imageScroll.addEventListener('scroll', () => this.updateCurrentImage());
      
      // Smooth scroll
      imageScroll.addEventListener('wheel', (e) => {
        e.preventDefault();
        const isPortrait = window.innerHeight > window.innerWidth;
        if (isPortrait && ESI.state.columns === 1) {
          const scrollAmount = e.deltaY > 0 ? imageScroll.clientHeight : -imageScroll.clientHeight;
          imageScroll.scrollBy({ top: scrollAmount, behavior: 'smooth' });
        } else {
          imageScroll.scrollBy({ top: e.deltaY, behavior: 'smooth' });
        }
      }, { passive: false });
    }
    
    // Image option buttons
    document.getElementById('optEnhance')?.addEventListener('click', () => this.enhanceImage());
    document.getElementById('optEdit')?.addEventListener('click', () => ESI.modules.egyir.open());
    document.getElementById('optInfo')?.addEventListener('click', () => this.showImageInfo());
    document.getElementById('optShare')?.addEventListener('click', () => this.showShareModal());
    document.getElementById('optDownload')?.addEventListener('click', () => this.downloadImage());
    document.getElementById('optVariations')?.addEventListener('click', () => this.generateVariations());
  }
  
  launch(query) {
    // Add to history
    if (query) {
      ESI.modules.history.add(query);
    }
    
    // Clear input
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.value = '';
      searchInput.style.height = 'auto';
    }
    
    ESI.state.uploadedImages = [];
    ESI.modules.upload.updateDisplay();
    window.ESI.updateWordCounter();
    
    // Switch layout
    const appRoot = document.getElementById('appRoot');
    if (appRoot) {
      appRoot.classList.add('layout--design');
      appRoot.classList.remove('layout--search', 'layout--agent');
    }
    
    // Setup generation area
    this.setupGenerationArea();
    
    // Fill grid with images
    this.fillGrid();
    this.setColumns(1);
    
    // Update context options
    this.updateContextOptions();
    
    // Focus on image scroll
    const imageScroll = document.getElementById('imageScroll');
    if (imageScroll) {
      imageScroll.tabIndex = 0;
      imageScroll.focus({ preventScroll: false });
      imageScroll.scrollTop = 0;
    }
    
    // Reset state
    ESI.state.currentImageIndex = 0;
    
    // Update UI
    window.ESI.autoResizeTextarea();
    window.ESI.updateWordCounter();
    window.ESI.updateActionButton();
    
    // Layout fixes
    requestAnimationFrame(() => {
      ESI.agents.layout.checkLayout();
      ESI.agents.layout.fixPortraitLayout();
      setTimeout(() => {
        ESI.agents.layout.checkLayout();
        ESI.agents.layout.fixPortraitLayout();
      }, 200);
    });
  }
  
  setupGenerationArea() {
    const searchArea = document.getElementById('searchArea');
    const searchWrapper = document.getElementById('searchWrapper');
    
    if (!searchArea) return;
    
    // Create or reuse panels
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
    
    historyPlatform.classList.toggle('collapsed', window.innerWidth < 380);
    historyPlatform.innerHTML = `
      <div class="history-header">
        <div class="history-title" onclick="ESI.modules.history.toggle()">Recent Generations</div>
        <div class="history-clear" onclick="ESI.modules.history.clear()">Clear</div>
      </div>
      <div class="history-items"></div>
    `;
    
    let contentArea = document.getElementById('generationContent');
    if (!contentArea) {
      contentArea = document.createElement('div');
      contentArea.className = 'generation-content';
      contentArea.id = 'generationContent';
    }
    
    // Dock search wrapper
    if (searchWrapper) {
      searchWrapper.classList.add('docked');
    }
    
    // Compose the area
    searchArea.innerHTML = '';
    searchArea.appendChild(contextInfoPanel);
    if (searchWrapper) searchArea.appendChild(searchWrapper);
    searchArea.appendChild(historyPlatform);
    searchArea.appendChild(contentArea);
    
    // Update history display
    ESI.modules.history.updateDisplay();
  }
  
  fillGrid() {
    const imageGrid = document.getElementById('imageGrid');
    if (!imageGrid) return;
    
    imageGrid.innerHTML = '';
    
    this.mockImages.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'img-card';
      card.textContent = item.text;
      card.setAttribute('data-index', index);
      
      card.addEventListener('click', () => {
        ESI.state.currentImageIndex = index;
        this.updateContextOptions();
      });
      
      imageGrid.appendChild(card);
    });
  }
  
  setColumns(n) {
    ESI.state.columns = Math.max(1, Math.min(4, n));
    const imageGrid = document.getElementById('imageGrid');
    const colMinus = document.getElementById('colMinus');
    const colPlus = document.getElementById('colPlus');
    
    if (imageGrid) {
      imageGrid.style.gridTemplateColumns = `repeat(${ESI.state.columns}, minmax(0, 1fr))`;
    }
    
    if (colMinus) {
      colMinus.disabled = ESI.state.columns === 1;
      colMinus.style.opacity = ESI.state.columns === 1 ? '0.3' : '1';
    }
    
    if (colPlus) {
      colPlus.disabled = ESI.state.columns === 4;
      colPlus.style.opacity = ESI.state.columns === 4 ? '0.3' : '1';
    }
  }
  
  adjustColumns(delta) {
    this.setColumns(ESI.state.columns + delta);
    this.fillGrid();
    const imageGrid = document.getElementById('imageGrid');
    if (imageGrid) {
      imageGrid.style.transition = 'grid-template-columns 0.3s ease';
      setTimeout(() => imageGrid.style.transition = '', 300);
    }
  }
  
  updateCurrentImage() {
    const imageScroll = document.getElementById('imageScroll');
    const imageGrid = document.getElementById('imageGrid');
    
    if (!imageScroll || !imageGrid) return;
    
    const scrollTop = imageScroll.scrollTop;
    const scrollHeight = imageScroll.scrollHeight;
    const clientHeight = imageScroll.clientHeight;
    const isPortrait = window.innerHeight > window.innerWidth;
    
    if (isPortrait && ESI.state.columns === 1) {
      const totalCards = this.mockImages.length;
      const scrollPercentage = scrollTop / Math.max(1, scrollHeight - clientHeight);
      ESI.state.currentImageIndex = Math.round(scrollPercentage * (totalCards - 1));
    } else {
      const cards = imageGrid.querySelectorAll('.img-card');
      if (cards.length > 0) {
        const firstCardHeight = cards[0].offsetHeight;
        const rowHeight = firstCardHeight + 10;
        const currentRow = Math.floor(scrollTop / rowHeight);
        ESI.state.currentImageIndex = Math.min(currentRow * ESI.state.columns, this.mockImages.length - 1);
      }
    }
    
    ESI.state.currentImageIndex = Math.max(0, Math.min(ESI.state.currentImageIndex, this.mockImages.length - 1));
    this.updateContextOptions();
  }
  
  updateContextOptions() {
    const contextOptionBar = document.getElementById('contextOptionBar');
    if (!contextOptionBar) return;
    
    contextOptionBar.innerHTML = '';
    const currentImage = this.mockImages[ESI.state.currentImageIndex];
    
    if (currentImage) {
      // Generate options using AI agent
      const newOptions = ESI.agents.context.generateContextOptions(currentImage, ESI.state.currentImageIndex);
      currentImage.contextOptions = newOptions;
      
      if (currentImage.contextOptions) {
        currentImage.contextOptions.forEach(option => {
          const btn = document.createElement('button');
          btn.className = 'context-option-icon';
          btn.setAttribute('data-tooltip', option.tooltip);
          btn.setAttribute('aria-label', option.tooltip);
          btn.setAttribute('data-context-id', option.id);
          btn.innerHTML = `<svg viewBox="0 0 24 24">${option.icon}</svg>`;
          
          if (ESI.state.activeContextOption === option.id) {
            btn.classList.add('active');
          }
          
          btn.addEventListener('click', () => {
            if (ESI.state.activeContextOption === option.id) {
              this.hideContextInfo();
            } else {
              document.querySelectorAll('.context-option-icon').forEach(b => b.classList.remove('active'));
              btn.classList.add('active');
              this.showContextInfo(option.id);
            }
          });
          
          contextOptionBar.appendChild(btn);
        });
        
        // Add custom option button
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
          this.showCustomOptionInput();
        });
        
        contextOptionBar.appendChild(addBtn);
      }
    }
    
    // Re-initialize tooltips
    ESI.utils.tooltips.init();
  }
  
  showContextInfo(contextId) {
    const currentImage = this.mockImages[ESI.state.currentImageIndex];
    const smartContent = ESI.agents.context.getSmartContent(contextId, currentImage);
    
    const infoPanel = document.getElementById('contextInfoPanel');
    if (!infoPanel) return;
    
    // Build content HTML (simplified for brevity)
    infoPanel.innerHTML = `
      <div class="context-info-content">
        <div class="context-info-header">
          <div class="context-info-title">${smartContent.title}</div>
          <button class="context-close-btn" onclick="ESI.modules.generation.hideContextInfo()">×</button>
        </div>
        <div class="context-info-body">
          <!-- Content would be rendered here -->
        </div>
      </div>
    `;
    
    infoPanel.classList.add('active');
    ESI.state.activeContextOption = contextId;
  }
  
  hideContextInfo() {
    const infoPanel = document.getElementById('contextInfoPanel');
    if (infoPanel) {
      infoPanel.classList.remove('active');
      ESI.state.activeContextOption = null;
      
      document.querySelectorAll('.context-option-icon').forEach(btn => {
        btn.classList.remove('active');
      });
    }
  }
  
  showCustomOptionInput() {
    // Implementation for custom option input
    const optionName = prompt('Enter custom option name:');
    if (optionName) {
      ESI.agents.context.addCustomOption(ESI.state.currentImageIndex, optionName);
      this.updateContextOptions();
    }
  }
  
  enhanceImage() {
    const btn = document.getElementById('optEnhance');
    if (!btn) return;
    
    btn.style.background = '#4a4af0';
    btn.innerHTML = '<svg class="spin" viewBox="0 0 24 24"><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';
    
    setTimeout(() => {
      btn.style.background = '';
      btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M3 12h3M18 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/></svg>';
      alert('Image enhanced successfully!');
    }, 2000);
  }
  
  showImageInfo() {
    // Implementation for image info modal
    alert(`Image Information:\n${this.mockImages[ESI.state.currentImageIndex].text}`);
  }
  
  showShareModal() {
    // Implementation for share modal
    alert('Share functionality would open here');
  }
  
  downloadImage() {
    // Implementation for download
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1280;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#d8d2d2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#6c6767';
    ctx.font = '32px Inter';
    ctx.textAlign = 'center';
    ctx.fillText(this.mockImages[ESI.state.currentImageIndex].text, canvas.width/2, canvas.height/2);
    
    canvas.toBlob(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `esi-design-${ESI.state.currentImageIndex + 1}.png`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }
  
  generateVariations() {
    alert('Generating variations... This would create 4 new variations of the current image.');
  }
  
  handleArrowNavigation(key) {
    const imageScroll = document.getElementById('imageScroll');
    if (!imageScroll) return;
    
    const isPortrait = window.innerHeight > window.innerWidth;
    
    if (key === 'ArrowDown') {
      if (isPortrait && ESI.state.columns === 1) {
        imageScroll.scrollBy({ top: imageScroll.clientHeight, behavior: 'smooth' });
      } else {
        imageScroll.scrollBy({ top: 200, behavior: 'smooth' });
      }
    } else if (key === 'ArrowUp') {
      if (isPortrait && ESI.state.columns === 1) {
        imageScroll.scrollBy({ top: -imageScroll.clientHeight, behavior: 'smooth' });
      } else {
        imageScroll.scrollBy({ top: -200, behavior: 'smooth' });
      }
    }
  }
  
  updateGrid() {
    if (window.innerHeight > window.innerWidth && ESI.state.columns === 1) {
      this.fillGrid();
    }
  }
}

// Export for use in other modules
window.GenerationModule = GenerationModule;