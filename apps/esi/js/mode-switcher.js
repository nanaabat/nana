// mode-switcher.js - Universal mode switching without page refresh

class ModeSwitcher {
  constructor() {
    this.currentMode = 'generate';
    this.currentLayout = null;
    this.init();
  }

  init() {
    this.createModeSwitcherUI();
    this.attachEventListeners();
  }

  createModeSwitcherUI() {
    // Remove old mode selector from search circle if exists
    const oldSelector = document.querySelector('.mode-selector');
    if (oldSelector) oldSelector.remove();

    // Create floating mode switcher
    const switcher = document.createElement('div');
    switcher.id = 'floatingModeSwitcher';
    switcher.className = 'floating-mode-switcher';
    switcher.innerHTML = `
      <div class="mode-switcher-toggle" id="modeSwitcherToggle">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <path d="M12 6v6l4 2"/>
        </svg>
      </div>
      <div class="mode-switcher-panel" id="modeSwitcherPanel">
        <div class="mode-switcher-header">
          <span>Switch Mode</span>
          <button class="mode-switcher-close">×</button>
        </div>
        <div class="mode-switcher-options">
          <button class="mode-option active" data-mode="generate" data-layout="design">
            <div class="mode-option-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="3" width="18" height="18" rx="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <path d="M21 15l-5-5L5 21"/>
              </svg>
            </div>
            <div class="mode-option-label">Generate</div>
            <div class="mode-option-desc">Create AI images</div>
          </button>
          
          <button class="mode-option" data-mode="search" data-layout="search">
            <div class="mode-option-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8"/>
                <path d="M21 21l-4.35-4.35"/>
              </svg>
            </div>
            <div class="mode-option-label">Search</div>
            <div class="mode-option-desc">Find & compare</div>
          </button>
          
          <button class="mode-option" data-mode="chat" data-layout="agent">
            <div class="mode-option-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <div class="mode-option-label">Chat</div>
            <div class="mode-option-desc">AI assistant</div>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(switcher);
    this.addModeSwitcherStyles();
  }

  addModeSwitcherStyles() {
    if (document.getElementById('mode-switcher-styles')) return;
    
    const styles = document.createElement('style');
    styles.id = 'mode-switcher-styles';
    styles.textContent = `
      .floating-mode-switcher {
        position: fixed;
        bottom: 30px;
        left: 30px;
        z-index: 10000;
      }

      .mode-switcher-toggle {
        width: 56px;
        height: 56px;
        border-radius: 28px;
        background: linear-gradient(135deg, #4a4af0, #6a6af0);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 4px 20px rgba(74, 74, 240, 0.3);
        transition: transform 0.2s, box-shadow 0.2s;
      }

      .mode-switcher-toggle:hover {
        transform: scale(1.1);
        box-shadow: 0 6px 30px rgba(74, 74, 240, 0.4);
      }

      .mode-switcher-toggle svg {
        stroke: white;
      }

      .mode-switcher-panel {
        position: absolute;
        bottom: 70px;
        left: 0;
        background: #1a1a1a;
        border-radius: 16px;
        padding: 16px;
        min-width: 280px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.8);
        border: 1px solid #2a2a2a;
        opacity: 0;
        transform: translateY(20px) scale(0.9);
        pointer-events: none;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      }

      .mode-switcher-panel.show {
        opacity: 1;
        transform: translateY(0) scale(1);
        pointer-events: auto;
      }

      .mode-switcher-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
        padding-bottom: 12px;
        border-bottom: 1px solid #2a2a2a;
      }

      .mode-switcher-header span {
        font-size: 14px;
        font-weight: 600;
        color: #fff;
      }

      .mode-switcher-close {
        background: none;
        border: none;
        color: #666;
        font-size: 24px;
        cursor: pointer;
        padding: 0;
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .mode-switcher-close:hover {
        color: #fff;
      }

      .mode-switcher-options {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .mode-option {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        background: transparent;
        border: 2px solid transparent;
        border-radius: 12px;
        cursor: pointer;
        transition: all 0.2s;
        width: 100%;
        text-align: left;
      }

      .mode-option:hover {
        background: #2a2a2a;
        border-color: #3a3a3a;
      }

      .mode-option.active {
        background: #2a2a2a;
        border-color: #4a4af0;
      }

      .mode-option-icon {
        width: 40px;
        height: 40px;
        border-radius: 10px;
        background: #2a2a2a;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .mode-option.active .mode-option-icon {
        background: #4a4af0;
      }

      .mode-option-icon svg {
        stroke: #999;
      }

      .mode-option.active .mode-option-icon svg {
        stroke: #fff;
      }

      .mode-option-label {
        font-size: 14px;
        font-weight: 600;
        color: #fff;
        margin-bottom: 2px;
      }

      .mode-option-desc {
        font-size: 12px;
        color: #666;
      }

      .mode-option.active .mode-option-desc {
        color: #999;
      }

      /* Hide in specific layouts */
      .layout--agent .floating-mode-switcher {
        bottom: 80px;
      }

      @media (max-width: 768px) {
        .floating-mode-switcher {
          bottom: 20px;
          left: 20px;
        }

        .mode-switcher-toggle {
          width: 48px;
          height: 48px;
        }

        .mode-switcher-panel {
          min-width: 240px;
        }
      }
    `;
    document.head.appendChild(styles);
  }

  attachEventListeners() {
    const toggle = document.getElementById('modeSwitcherToggle');
    const panel = document.getElementById('modeSwitcherPanel');
    const closeBtn = panel?.querySelector('.mode-switcher-close');
    const options = panel?.querySelectorAll('.mode-option');

    // Toggle panel
    toggle?.addEventListener('click', () => {
      panel.classList.toggle('show');
    });

    // Close panel
    closeBtn?.addEventListener('click', () => {
      panel.classList.remove('show');
    });

    // Click outside to close
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.floating-mode-switcher')) {
        panel?.classList.remove('show');
      }
    });

    // Mode switching
    options?.forEach(option => {
      option.addEventListener('click', () => {
        const mode = option.dataset.mode;
        const layout = option.dataset.layout;
        
        // Update active state
        options.forEach(opt => opt.classList.remove('active'));
        option.classList.add('active');
        
        // Switch mode
        this.switchMode(mode, layout);
        
        // Close panel
        panel.classList.remove('show');
      });
    });
  }

  switchMode(mode, layout) {
    if (this.currentMode === mode) return;
    
    this.currentMode = mode;
    this.currentLayout = layout;

    // Get current search value if any
    const currentQuery = document.getElementById('searchInput')?.value || 
                        document.getElementById('searchInputDocked')?.value || '';

    // Switch layout
    const appRoot = document.getElementById('appRoot');
    if (!appRoot) return;

    // Remove all layout classes
    appRoot.classList.remove('layout--design', 'layout--search', 'layout--agent');

    // Apply new layout
    switch(layout) {
      case 'design':
        appRoot.classList.add('layout--design');
        if (typeof launchGenerateLayout === 'function') {
          launchGenerateLayout(currentQuery);
        }
        break;
      
      case 'search':
        appRoot.classList.add('layout--search');
        if (typeof launchSearchLayout === 'function') {
          launchSearchLayout(currentQuery);
        }
        break;
      
      case 'agent':
        appRoot.classList.add('layout--agent');
        if (typeof launchAgentLayout === 'function') {
          launchAgentLayout(currentQuery);
        }
        break;
    }

    // Dispatch custom event
    window.dispatchEvent(new CustomEvent('modeChanged', {
      detail: { mode, layout }
    }));
  }

  getCurrentMode() {
    return this.currentMode;
  }

  getCurrentLayout() {
    return this.currentLayout;
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.modeSwitcher = new ModeSwitcher();
  });
} else {
  window.modeSwitcher = new ModeSwitcher();
}