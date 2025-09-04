/* ===== Layout Agent - Responsive Layout Management Module ===== */

class LayoutAgent {
  constructor() {
    this.lastCheck = Date.now();
    this.resizeObserver = null;
    this.orientationCache = null;
    this.viewportCache = {};
    this.breakpoints = {
      mobile: 480,
      tablet: 768,
      desktop: 1200,
      wide: 1600
    };
    this.init();
  }
  
  init() {
    this.setVH();
    this.checkLayout();
    this.setupEventListeners();
    this.setupResizeObserver();
    this.startMonitoring();
  }
  
  setupEventListeners() {
    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', () => this.handleOrientationChange());
    
    // Handle iOS viewport changes
    window.visualViewport?.addEventListener('resize', () => this.handleViewportChange());
    
    // Handle fullscreen changes
    document.addEventListener('fullscreenchange', () => this.handleFullscreenChange());
  }
  
  setupResizeObserver() {
    if (!window.ResizeObserver) return;
    
    this.resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        this.handleElementResize(entry);
      }
    });
    
    // Observe key elements
    const elements = [
      document.getElementById('imagePanel'),
      document.getElementById('searchArea'),
      document.querySelector('.generation-container')
    ].filter(Boolean);
    
    elements.forEach(el => this.resizeObserver.observe(el));
  }
  
  startMonitoring() {
    setInterval(() => this.checkLayout(), 1000);
  }
  
  setVH() {
    // Use dynamic viewport units for better mobile support
    const vh = window.innerHeight * 0.01;
    const vw = window.innerWidth * 0.01;
    const dvh = window.visualViewport?.height * 0.01 || vh;
    const dvw = window.visualViewport?.width * 0.01 || vw;
    
    document.documentElement.style.setProperty('--vh', vh + 'px');
    document.documentElement.style.setProperty('--vw', vw + 'px');
    document.documentElement.style.setProperty('--dvh', dvh + 'px');
    document.documentElement.style.setProperty('--dvw', dvw + 'px');
    
    // Cache viewport dimensions
    this.viewportCache = {
      width: window.innerWidth,
      height: window.innerHeight,
      visualWidth: window.visualViewport?.width || window.innerWidth,
      visualHeight: window.visualViewport?.height || window.innerHeight,
      aspectRatio: window.innerWidth / window.innerHeight
    };
  }
  
  handleResize() {
    this.setVH();
    this.checkLayout();
    this.adjustForDevice();
  }
  
  handleOrientationChange() {
    const previousOrientation = this.orientationCache;
    this.orientationCache = this.getOrientation();
    
    setTimeout(() => {
      this.setVH();
      this.checkLayout();
      this.handleOrientationTransition(previousOrientation, this.orientationCache);
    }, 100);
  }
  
  handleViewportChange() {
    // Handle iOS keyboard and browser UI changes
    this.setVH();
    this.adjustForKeyboard();
  }
  
  handleFullscreenChange() {
    this.setVH();
    this.checkLayout();
  }
  
  handleElementResize(entry) {
    const element = entry.target;
    const { width, height } = entry.contentRect;
    
    // Specific handling for different elements
    if (element.id === 'imagePanel') {
      this.adjustImagePanel(width, height);
    } else if (element.id === 'searchArea') {
      this.adjustSearchArea(width, height);
    }
  }
  
  handleOrientationTransition(from, to) {
    if (!from || !to) return;
    
    // Smooth transition between orientations
    const container = document.querySelector('.generation-container');
    if (container) {
      container.style.transition = 'all 0.3s ease';
      setTimeout(() => {
        container.style.transition = '';
      }, 300);
    }
  }
  
  getOrientation() {
    return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
  }
  
  getDeviceType() {
    const width = window.innerWidth;
    
    if (width <= this.breakpoints.mobile) return 'mobile';
    if (width <= this.breakpoints.tablet) return 'tablet';
    if (width <= this.breakpoints.desktop) return 'desktop';
    return 'wide';
  }
  
  checkLayout() {
    // Throttle checks
    if (Date.now() - this.lastCheck < 100) return;
    this.lastCheck = Date.now();
    
    const isGeneration = document.getElementById('appRoot')?.classList.contains('layout--design');
    if (!isGeneration) return;
    
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const aspectRatio = vw / vh;
    const deviceType = this.getDeviceType();
    const orientation = this.getOrientation();
    
    // Detect problematic layouts
    if (aspectRatio < 0.6) {
      this.fixNarrowPortrait();
    } else if (aspectRatio > 2) {
      this.fixWideLandscape();
    }
    
    // Device-specific adjustments
    if (deviceType === 'mobile') {
      this.optimizeForMobile(orientation);
    } else if (deviceType === 'tablet') {
      this.optimizeForTablet(orientation);
    }
    
    // Check for overlapping elements
    this.fixOverlaps();
    
    // Ensure proper spacing
    this.ensureProperSpacing();
  }
  
  fixNarrowPortrait() {
    const container = document.querySelector('.generation-container');
    const imagePanel = document.getElementById('imagePanel');
    const searchArea = document.getElementById('searchArea');
    
    if (!container || !imagePanel) return;
    
    const vw = window.innerWidth;
    
    if (vw < 380) {
      // Very narrow screens (phones)
      imagePanel.style.maxWidth = `${Math.min(vw - 120, 320)}px`;
      if (searchArea) {
        searchArea.style.maxWidth = `${vw - 40}px`;
      }
      
      // Adjust option bars
      document.documentElement.style.setProperty('--option-icon-offset', '25px');
    } else if (vw >= 380 && vw < 768) {
      // Medium portrait screens
      imagePanel.style.maxWidth = '';
      if (searchArea) {
        searchArea.style.maxWidth = '';
      }
      
      // Reset option bars
      document.documentElement.style.setProperty('--option-icon-offset', '45px');
    } else {
      // Wide portrait screens (tablets)
      imagePanel.style.maxWidth = '';
      if (searchArea) {
        searchArea.style.maxWidth = '';
      }
      
      document.documentElement.style.setProperty('--option-icon-offset', '55px');
    }
  }
  
  fixWideLandscape() {
    const imagePanel = document.getElementById('imagePanel');
    if (imagePanel) {
      imagePanel.style.maxWidth = '400px';
    }
    
    // Adjust gaps for wide screens
    const container = document.querySelector('.generation-container');
    if (container) {
      container.style.gap = 'calc(var(--option-icon-offset) + 60px)';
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
    
    // Check for horizontal overlap
    if (contextBar) {
      const contextBounds = contextBar.getBoundingClientRect();
      if (contextBounds.right > searchBounds.left && contextBounds.left < searchBounds.right) {
        // Overlap detected - reduce icon offset
        document.documentElement.style.setProperty('--option-icon-offset', '30px');
      }
    }
    
    if (imageBar) {
      const barBounds = imageBar.getBoundingClientRect();
      if (barBounds.left < searchBounds.right && barBounds.right > searchBounds.left) {
        // Overlap detected
        document.documentElement.style.setProperty('--option-icon-offset', '30px');
      }
    }
  }
  
  ensureProperSpacing() {
    const container = document.querySelector('.generation-container');
    if (!container) return;
    
    const orientation = this.getOrientation();
    const deviceType = this.getDeviceType();
    
    // Adjust padding based on device and orientation
    if (orientation === 'portrait' && deviceType === 'mobile') {
      container.style.paddingTop = 'calc(var(--safe-top) + 10px)';
      container.style.paddingBottom = 'calc(var(--safe-bottom) + 10px)';
    } else if (orientation === 'portrait' && deviceType === 'tablet') {
      container.style.paddingTop = 'calc(var(--safe-top) + 30px)';
      container.style.paddingBottom = 'calc(var(--safe-bottom) + 30px)';
    }
  }
  
  optimizeForMobile(orientation) {
    const imagePanel = document.getElementById('imagePanel');
    const searchWrapper = document.getElementById('searchWrapper');
    
    if (orientation === 'portrait') {
      // Stack elements vertically
      if (imagePanel) {
        imagePanel.style.width = '100%';
        imagePanel.style.maxWidth = 'min(85vw, 350px)';
      }
    } else {
      // Side by side with reduced size
      if (imagePanel) {
        imagePanel.style.width = 'min(35vw, 300px)';
      }
    }
    
    // Ensure touch targets are large enough
    this.ensureTouchTargets();
  }
  
  optimizeForTablet(orientation) {
    const imagePanel = document.getElementById('imagePanel');
    
    if (orientation === 'portrait') {
      if (imagePanel) {
        imagePanel.style.maxWidth = 'min(60vw, 480px)';
      }
    } else {
      if (imagePanel) {
        imagePanel.style.maxWidth = 'min(40vw, 450px)';
      }
    }
  }
  
  adjustForDevice() {
    const isTouchDevice = 'ontouchstart' in window;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isAndroid = /Android/.test(navigator.userAgent);
    
    if (isTouchDevice) {
      document.body.classList.add('touch-device');
      
      if (isIOS) {
        document.body.classList.add('ios-device');
        this.adjustForIOS();
      } else if (isAndroid) {
        document.body.classList.add('android-device');
        this.adjustForAndroid();
      }
    }
  }
  
  adjustForIOS() {
    // Handle iOS-specific viewport issues
    const metaViewport = document.querySelector('meta[name=viewport]');
    if (metaViewport) {
      metaViewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1';
    }
  }
  
  adjustForAndroid() {
    // Handle Android-specific issues
    // Android generally handles viewport better than iOS
  }
  
  adjustForKeyboard() {
    const visualHeight = window.visualViewport?.height || window.innerHeight;
    const windowHeight = window.innerHeight;
    
    if (visualHeight < windowHeight * 0.75) {
      // Keyboard is likely open
      document.body.classList.add('keyboard-open');
      
      // Adjust layout to keep input visible
      const activeElement = document.activeElement;
      if (activeElement && activeElement.tagName === 'TEXTAREA') {
        activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else {
      document.body.classList.remove('keyboard-open');
    }
  }
  
  ensureTouchTargets() {
    // Ensure all interactive elements meet minimum touch target size (44x44px)
    const minSize = 44;
    const buttons = document.querySelectorAll('button, .icon-btn, .gc-btn');
    
    buttons.forEach(btn => {
      const rect = btn.getBoundingClientRect();
      if (rect.width < minSize || rect.height < minSize) {
        btn.style.minWidth = minSize + 'px';
        btn.style.minHeight = minSize + 'px';
      }
    });
  }
  
  adjustImagePanel(width, height) {
    // Dynamic adjustment based on actual dimensions
    const aspectRatio = width / height;
    const imageGrid = document.getElementById('imageGrid');
    
    if (imageGrid && aspectRatio < 0.7) {
      // Very tall panel - adjust grid
      imageGrid.style.gridTemplateRows = 'repeat(auto-fill, minmax(200px, 1fr))';
    }
  }
  
  adjustSearchArea(width, height) {
    // Adjust search area based on available space
    const searchWrapper = document.querySelector('.search-wrapper.docked');
    if (searchWrapper && width < 400) {
      searchWrapper.style.fontSize = '14px';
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
        // Tablet portrait mode
        container.style.alignItems = 'center';
        imageArea.style.maxWidth = 'min(75vw, 500px)';
        if (imagePanel) {
          imagePanel.style.maxWidth = 'min(60vw, 480px)';
          imagePanel.style.margin = '0 auto';
        }
      } else if (screenWidth > 480) {
        // Medium portrait screens
        container.style.alignItems = 'center';
        imageArea.style.maxWidth = 'min(85vw, 450px)';
        if (imagePanel) {
          imagePanel.style.maxWidth = 'min(70vw, 400px)';
          imagePanel.style.margin = '0 auto';
        }
      }
      
      if (remainingHeight < 300) {
        // Not enough space - make scrollable
        container.style.overflowY = 'auto';
        imageArea.style.marginTop = '20px';
      } else {
        container.style.overflowY = 'auto';
        imageArea.style.marginTop = '0';
      }
    }
  }
  
  destroy() {
    // Cleanup method
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
  }
}

// Export
window.LayoutAgent = LayoutAgent;
window.layoutAgent = new LayoutAgent();