// search-interface-enhanced.js - Enhanced search interface with dynamic circle expansion

(function() {
  // State management
  const searchState = {
    mode: 'generate',
    isExpanded: false,
    textLength: 0,
    attachments: []
  };

  // Initialize enhanced search interface
  function initEnhancedSearch() {
    setupCircleExpansion();
    setupModeSwitch();
    setupPlusMenu();
    setupToolsMenu();
    setupResponsiveHandling();
    setupKeyboardShortcuts();
  }

  // Dynamic circle expansion based on content
  function setupCircleExpansion() {
    const searchInput = document.getElementById('searchInput');
    const searchContainer = document.getElementById('searchCircle');
    const searchBubble = document.getElementById('searchBubble');
    const actionChip = document.getElementById('actionChip');
    const wordCounter = document.getElementById('wordCounter');

    if (!searchInput || !searchContainer) return;

    // Handle input changes for dynamic expansion
    searchInput.addEventListener('input', function() {
      const text = this.value;
      const wordCount = text.trim().split(/\s+/).filter(w => w.length > 0).length;
      
      // Update word counter
      if (wordCounter) {
        wordCounter.textContent = `${wordCount}/50`;
        wordCounter.classList.toggle('show', text.length > 0);
        wordCounter.classList.toggle('warning', wordCount > 50);
      }

      // Auto-resize textarea
      this.style.height = 'auto';
      const newHeight = Math.min(this.scrollHeight, 120);
      this.style.height = newHeight + 'px';

      // Expand circle smoothly based on content
      if (text.length > 20 || newHeight > 30) {
        searchContainer.classList.add('expanding');
        searchBubble.classList.add('expanded');
        searchState.isExpanded = true;
      } else if (text.length === 0) {
        searchContainer.classList.remove('expanding');
        searchBubble.classList.remove('expanded');
        searchState.isExpanded = false;
      }

      // Show/hide action button
      if (actionChip) {
        if (text.trim()) {
          actionChip.classList.add('show');
        } else {
          actionChip.classList.remove('show');
        }
      }
    });

    // Handle focus states
    searchInput.addEventListener('focus', function() {
      searchContainer.style.transform = 'scale(1.02)';
    });

    searchInput.addEventListener('blur', function() {
      searchContainer.style.transform = '';
    });
  }

  // Mode switcher functionality
  function setupModeSwitch() {
    const modeSwitchChip = document.getElementById('modeSwitchChip');
    const modeDropdown = document.getElementById('modeSwitcherDropdown');
    const searchInput = document.getElementById('searchInput');
    const greetingText = document.getElementById('greetingText');

    if (!modeSwitchChip || !modeDropdown) return;

    // Toggle dropdown
    modeSwitchChip.addEventListener('click', (e) => {
      e.stopPropagation();
      modeDropdown.classList.toggle('hidden');
      
      // Close other dropdowns
      const plusDropdown = document.getElementById('plusDropdown');
      const toolsDropdown = document.getElementById('dropdownPanel');
      if (plusDropdown) plusDropdown.classList.add('hidden');
      if (toolsDropdown) toolsDropdown.classList.add('hidden');
    });

    // Close button
    const closeBtn = modeDropdown.querySelector('.mode-dropdown-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        modeDropdown.classList.add('hidden');
      });
    }

    // Mode selection
    const modeOptions = modeDropdown.querySelectorAll('.mode-dropdown-item');
    modeOptions.forEach(option => {
      option.addEventListener('click', function() {
        // Update active state
        modeOptions.forEach(opt => opt.classList.remove('active'));
        this.classList.add('active');
        
        // Get selected mode
        const mode = this.dataset.mode;
        searchState.mode = mode;
        
        // Update UI based on mode
        switch(mode) {
          case 'generate':
            searchInput.placeholder = 'Make anything...';
            if (greetingText) greetingText.textContent = "Let's build something.";
            break;
          case 'search':
            searchInput.placeholder = 'Search for anything...';
            if (greetingText) greetingText.textContent = "Let's find something.";
            break;
          case 'chat':
            searchInput.placeholder = 'Ask me anything...';
            if (greetingText) greetingText.textContent = "Let's chat.";
            break;
        }
        
        // Close dropdown
        modeDropdown.classList.add('hidden');
        
        // Trigger mode change event
        window.dispatchEvent(new CustomEvent('modeChanged', {
          detail: { mode: mode }
        }));
      });
    });
  }

  // Plus menu (attachments) functionality
  function setupPlusMenu() {
    const plusChip = document.getElementById('plusChip');
    const plusDropdown = document.getElementById('plusDropdown');
    
    if (!plusChip || !plusDropdown) return;

    // Toggle dropdown
    plusChip.addEventListener('click', (e) => {
      e.stopPropagation();
      plusDropdown.classList.toggle('hidden');
      
      // Close other dropdowns
      const modeDropdown = document.getElementById('modeSwitcherDropdown');
      const toolsDropdown = document.getElementById('dropdownPanel');
      if (modeDropdown) modeDropdown.classList.add('hidden');
      if (toolsDropdown) toolsDropdown.classList.add('hidden');
    });

    // Handle plus menu options
    const plusOptions = plusDropdown.querySelectorAll('.plus-option');
    plusOptions.forEach(option => {
      option.addEventListener('click', function() {
        const optionText = this.querySelector('span').textContent;
        
        // Handle different options
        if (optionText.includes('photos')) {
          // Trigger file upload
          const btnUpload = document.getElementById('btnUpload');
          if (btnUpload) btnUpload.click();
        } else if (optionText.includes('Agent')) {
          // Switch to agent mode
          window.dispatchEvent(new CustomEvent('modeChanged', {
            detail: { mode: 'chat' }
          }));
        } else if (optionText.includes('research')) {
          // Enable deep research mode
          console.log('Deep research mode activated');
        }
        
        // Close dropdown
        plusDropdown.classList.add('hidden');
      });
    });
  }

  // Tools menu functionality
  function setupToolsMenu() {
    const toolChip = document.getElementById('toolChip');
    const toolsDropdown = document.getElementById('dropdownPanel');
    
    if (!toolChip || !toolsDropdown) return;

    toolChip.addEventListener('click', (e) => {
      e.stopPropagation();
      toolsDropdown.classList.toggle('hidden');
      
      // Close other dropdowns
      const modeDropdown = document.getElementById('modeSwitcherDropdown');
      const plusDropdown = document.getElementById('plusDropdown');
      if (modeDropdown) modeDropdown.classList.add('hidden');
      if (plusDropdown) plusDropdown.classList.add('hidden');
    });

    // Handle tool selections
    const toolOptions = toolsDropdown.querySelectorAll('span');
    toolOptions.forEach(option => {
      option.addEventListener('click', function() {
        console.log('Selected tool:', this.textContent);
        toolsDropdown.classList.add('hidden');
      });
    });
  }

  // Responsive handling for mobile
  function setupResponsiveHandling() {
    const searchContainer = document.getElementById('searchCircle');
    const searchBubble = document.getElementById('searchBubble');
    
    // Detect mobile
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || 
                     window.innerWidth <= 768;
    
    if (isMobile) {
      // Adjust for mobile screens
      searchContainer.style.maxWidth = '85vw';
      searchContainer.style.maxHeight = '85vw';
      
      // Simplify controls on mobile
      const leftControls = document.querySelector('.left-controls');
      if (leftControls && window.innerWidth < 380) {
        leftControls.style.gap = '4px';
      }
    }

    // Handle orientation changes
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        const isPortrait = window.innerHeight > window.innerWidth;
        if (isPortrait) {
          searchContainer.style.maxWidth = '85vw';
        } else {
          searchContainer.style.maxWidth = '';
        }
      }, 100);
    });

    // Handle resize
    let resizeTimeout;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        const width = window.innerWidth;
        if (width <= 480) {
          searchBubble.style.padding = '10px 14px';
        } else {
          searchBubble.style.padding = '';
        }
      }, 250);
    });
  }

  // Keyboard shortcuts
  function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Cmd/Ctrl + K to focus search
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('searchInput');
        if (searchInput) searchInput.focus();
      }
      
      // Cmd/Ctrl + Shift + M to toggle mode
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'M') {
        e.preventDefault();
        const modeSwitchChip = document.getElementById('modeSwitchChip');
        if (modeSwitchChip) modeSwitchChip.click();
      }
      
      // Escape to close dropdowns
      if (e.key === 'Escape') {
        const dropdowns = document.querySelectorAll('.mode-switcher-dropdown, .plus-dropdown, .dropdown-panel');
        dropdowns.forEach(dropdown => {
          dropdown.classList.add('hidden');
        });
      }
    });
  }

  // Close dropdowns when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.mode-switch-chip') && !e.target.closest('.mode-switcher-dropdown')) {
      const modeDropdown = document.getElementById('modeSwitcherDropdown');
      if (modeDropdown) modeDropdown.classList.add('hidden');
    }
    
    if (!e.target.closest('.plus-chip') && !e.target.closest('.plus-dropdown')) {
      const plusDropdown = document.getElementById('plusDropdown');
      if (plusDropdown) plusDropdown.classList.add('hidden');
    }
    
    if (!e.target.closest('.tool-chip') && !e.target.closest('.dropdown-panel')) {
      const toolsDropdown = document.getElementById('dropdownPanel');
      if (toolsDropdown) toolsDropdown.classList.add('hidden');
    }
  });

  // Form submission
  const searchForm = document.getElementById('searchForm');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const searchInput = document.getElementById('searchInput');
      const query = searchInput ? searchInput.value.trim() : '';
      
      if (query) {
        console.log(`Submitting in ${searchState.mode} mode:`, query);
        
        // Handle submission based on mode
        switch(searchState.mode) {
          case 'generate':
            // Trigger generation
            if (typeof runGeneration === 'function') {
              runGeneration(query);
            }
            break;
          case 'search':
            // Trigger search
            if (typeof runSearch === 'function') {
              runSearch(query);
            }
            break;
          case 'chat':
            // Trigger chat
            if (typeof sendChatMessage === 'function') {
              sendChatMessage(query);
            }
            break;
        }
      }
    });
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEnhancedSearch);
  } else {
    initEnhancedSearch();
  }

  // Export for external use
  window.enhancedSearchInterface = {
    getMode: () => searchState.mode,
    setMode: (mode) => {
      const modeOption = document.querySelector(`.mode-dropdown-item[data-mode="${mode}"]`);
      if (modeOption) modeOption.click();
    },
    isExpanded: () => searchState.isExpanded,
    getAttachments: () => searchState.attachments
  };
})();