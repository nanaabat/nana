// Smart Layout Agent
export class LayoutAgent {
  constructor() {
    this.lastCheck = Date.now();
    this.init();
  }
  
  init() {
    this.setVH();
    this.checkLayout();
    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', () => this.handleOrientationChange());
    setInterval(() => this.checkLayout(), 1000);
  }
  
  setVH() {
    const vh = window.innerHeight * 0.01;
    const vw = window.innerWidth * 0.01;
    document.documentElement.style.setProperty('--vh', vh + 'px');
    document.documentElement.style.setProperty('--vw', vw + 'px');
  }
  
  handleResize() {
    this.setVH();
    this.checkLayout();
  }
  
  handleOrientationChange() {
    setTimeout(() => {
      this.setVH();
      this.checkLayout();
    }, 100);
  }
  
  checkLayout() {
    // Throttle checks
    if (Date.now() - this.lastCheck < 100) return;
    this.lastCheck = Date.now();
    
    const isGeneration = document.getElementById('appRoot').classList.contains('layout--design');
    if (!isGeneration) return;
    
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const aspectRatio = vw / vh;
    
    // Detect problematic layouts
    if (aspectRatio < 0.6) {
      // Very narrow portrait
      this.fixNarrowPortrait();
    } else if (aspectRatio > 2) {
      // Very wide landscape
      this.fixWideLandscape();
    }
    
    // Check for overlapping elements
    this.fixOverlaps();
  }
  
  fixNarrowPortrait() {
    const container = document.querySelector('.generation-container');
    const imagePanel = document.getElementById('imagePanel');
    const searchArea = document.getElementById('searchArea');
    
    if (!container || !imagePanel) return;
    
    const vw = window.innerWidth;
    if (vw < 380) {
      imagePanel.style.maxWidth = `${Math.min(vw - 120, 320)}px`;
      if (searchArea) {
        searchArea.style.maxWidth = `${vw - 40}px`;
      }
    } else if (vw >= 380 && vw < 768) {
      imagePanel.style.maxWidth = '';
      if (searchArea) {
        searchArea.style.maxWidth = '';
      }
    } else {
      imagePanel.style.maxWidth = '';
      if (searchArea) {
        searchArea.style.maxWidth = '';
      }
    }
  }
  
  fixWideLandscape() {
    const imagePanel = document.getElementById('imagePanel');
    if (imagePanel) {
      imagePanel.style.maxWidth = '400px';
    }
  }
  
  fixPortraitLayout() {
    const isPortrait = window.innerHeight > window.innerWidth;
    if (!isPortrait) return;
    
    const container = document.querySelector('.generation-container');
    const imageArea = document.querySelector('.image-area');
    const searchWrapper = document.getElementById('searchWrapper');
    const imagePanel = document.getElementById('imagePanel');
    
    if (container && imageArea && searchWrapper) {
      const availableHeight = window.innerHeight;
      const searchHeight = searchWrapper.offsetHeight || 120;
      const remainingHeight = availableHeight - searchHeight - 100;
      
      const screenWidth = window.innerWidth;
      if (screenWidth > 768) {
        container.style.alignItems = 'center';
        imageArea.style.maxWidth = 'min(75vw, 500px)';
        if (imagePanel) {
          imagePanel.style.maxWidth = 'min(60vw, 480px)';
          imagePanel.style.margin = '0 auto';
        }
      } else if (screenWidth > 480) {
        container.style.alignItems = 'center';
        imageArea.style.maxWidth = 'min(85vw, 450px)';
        if (imagePanel) {
          imagePanel.style.maxWidth = 'min(70vw, 400px)';
          imagePanel.style.margin = '0 auto';
        }
      }
      
      if (remainingHeight < 300) {
        container.style.overflowY = 'auto';
        imageArea.style.marginTop = '20px';
      } else {
        container.style.overflowY = 'auto';
        imageArea.style.marginTop = '0';
      }
    }
  }
  
  fixOverlaps() {
    const imagePanel = document.getElementById('imagePanel');
    const contextBar = document.getElementById('contextOptionBar');
    const imageBar = document.querySelector('.image-option-bar');
    const searchArea = document.getElementById('searchArea');
    
    if (!imagePanel || !searchArea) return;
    
    const imageBounds = imagePanel.getBoundingClientRect();
    const searchBounds = searchArea.getBoundingClientRect();
    
    if (contextBar) {
      const contextBounds = contextBar.getBoundingClientRect();
      if (contextBounds.right > searchBounds.left && contextBounds.left < searchBounds.right) {
        document.documentElement.style.setProperty('--option-icon-offset', '30px');
      }
    }
    
    if (imageBar) {
      const imageBounds = imageBar.getBoundingClientRect();
      if (imageBounds.left < searchBounds.right && imageBounds.right > searchBounds.left) {
        document.documentElement.style.setProperty('--option-icon-offset', '30px');
      }
    }
  }
}