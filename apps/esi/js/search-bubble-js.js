// Add this JavaScript to your main.js or create a new JS file

// ===== Search Bubble Enhanced Functionality =====

document.addEventListener('DOMContentLoaded', function() {
  // Elements
  const searchContainer = document.getElementById('searchCircle');
  const searchInput = document.getElementById('searchInput');
  const searchBubble = document.getElementById('searchBubble');
  const plusChip = document.getElementById('plusChip');
  const toolsChip = document.getElementById('toolsChip');
  const modeSwitchChip = document.getElementById('modeSwitchChip');
  const plusDropdown = document.getElementById('plusDropdown');
  const toolsDropdown = document.getElementById('toolsDropdown');
  const modeDropdown = document.getElementById('modeDropdown');
  const addPhotosBtn = document.getElementById('addPhotos');
  const moreBtn = document.getElementById('moreBtn');
  const moreOptions = document.getElementById('moreOptions');
  
  let currentMode = 'generate';
  let activeDropdown = null;
  
  // ===== Dynamic Circle Expansion =====
  function updateCircleSize() {
    const textLength = searchInput.value.length;
    const lines = searchInput.value.split('\n').length;
    const totalContent = textLength + (lines * 20); // Factor in line breaks
    
    // Remove all size classes
    searchContainer.classList.remove('expanding', 'expanded', 'max-expanded');
    
    // Apply appropriate size based on content
    if (totalContent > 200) {
      searchContainer.classList.add('max-expanded');
    } else if (totalContent > 100) {
      searchContainer.classList.add('expanded');
    } else if (totalContent > 30) {
      searchContainer.classList.add('expanding');
    }
    
    // Also handle bubble expansion
    if (lines > 1 || textLength > 30) {
      searchBubble.classList.add('expanded');
    } else {
      searchBubble.classList.remove('expanded');
    }
    
    // Update action button visibility
    updateActionButton();
  }
  
  // Update action button visibility
  // search-bubble-js.js
function updateActionButton() {
  const actionChip = document.getElementById('actionChip');
  const trail = document.getElementById('trail');
  const hasText = searchInput.value.trim().length > 0;

  const container = document.getElementById('attachmentContainer');
  const hasImages = !!container && container.classList.contains('has-attachments');

  if (!actionChip) return;
  if (hasText || hasImages) {
    actionChip.classList.add('show');
    trail?.classList.add('is-hidden');
  } else {
    actionChip.classList.remove('show');
    trail?.classList.remove('is-hidden');
  }
}

  
  // Update circle size and action button as user types
  searchInput.addEventListener('input', () => {
    updateCircleSize();
    updateActionButton();
  });
  
  searchInput.addEventListener('keyup', () => {
    updateCircleSize();
    updateActionButton();
  });
  
  // ===== Dropdown Management =====
  function closeAllDropdowns() {
    plusDropdown?.classList.add('hidden');
    toolsDropdown?.classList.add('hidden');
    modeDropdown?.classList.add('hidden');
    activeDropdown = null;
  }
  
  function toggleDropdown(dropdown) {
    if (activeDropdown === dropdown && !dropdown.classList.contains('hidden')) {
      dropdown.classList.add('hidden');
      activeDropdown = null;
    } else {
      closeAllDropdowns();
      dropdown.classList.remove('hidden');
      activeDropdown = dropdown;
    }
  }
  
  
  // ===== Plus Button (Attachments) =====
  plusChip?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleDropdown(plusDropdown);
  });
  
  // Handle "Add photos & files" option
  addPhotosBtn?.addEventListener('click', () => {
    document.getElementById('imagePicker')?.click();
    closeAllDropdowns();
  });
  
  // ===== Tools Button =====
  toolsChip?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleDropdown(toolsDropdown);
  });
  
  // Handle "More options" in tools dropdown
  moreBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (moreOptions) {
      moreOptions.style.display = moreOptions.style.display === 'none' ? 'flex' : 'none';
    }
  });
  
  // ===== Mode Switch Button =====
  modeSwitchChip?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleDropdown(modeDropdown);
  });
  
  // Handle mode selection
  const modeItems = modeDropdown?.querySelectorAll('.mode-dropdown-item');
  modeItems?.forEach(item => {
    item.addEventListener('click', () => {
      // Remove active from all
      modeItems.forEach(i => i.classList.remove('active'));
      // Add active to clicked
      item.classList.add('active');
      
      // Get the mode
      const mode = item.dataset.mode;
      currentMode = mode;
      
      // Update placeholder and greeting
      updateModeUI(mode);
      
      // Switch layout if needed
      switchToMode(mode);
      
      // Close dropdown
      closeAllDropdowns();
    });
  });
  
  // ===== Mode UI Updates =====
  function updateModeUI(mode) {
    const greetingText = document.getElementById('greetingText');
    const placeholders = {
      'generate': 'Make anything...',
      'search': 'Find anything...',
      'chat': 'Ask anything...'
    };
    const greetings = {
      'generate': "Let's build something.",
      'search': 'Find anything.',
      'chat': 'Chat with ESI.'
    };
    
    if (searchInput) {
      searchInput.placeholder = placeholders[mode] || 'Make anything...';
    }
    
    if (greetingText) {
      greetingText.textContent = greetings[mode] || "Let's build something.";
    }
  }
  
  // ===== Switch Layouts =====
  function switchToMode(mode) {
    const appRoot = document.getElementById('appRoot');
    const query = searchInput?.value || '';
    
    // Remove all layout classes
    appRoot?.classList.remove('layout--design', 'layout--search', 'layout--agent');
    
    switch(mode) {
      case 'generate':
        if (query) {
          appRoot?.classList.add('layout--design');
          if (typeof launchGenerateLayout === 'function') {
            launchGenerateLayout(query);
          }
        }
        break;
        
      case 'search':
        if (query) {
          appRoot?.classList.add('layout--search');
          if (typeof launchSearchLayout === 'function') {
            launchSearchLayout(query);
          }
        }
        break;
        
      case 'chat':
        if (query) {
          appRoot?.classList.add('layout--agent');
          if (typeof launchAgentLayout === 'function') {
            launchAgentLayout(query);
          }
        }
        break;
    }
  }
  
  // ===== Handle dropdown item clicks =====
  
  // Plus dropdown items
  plusDropdown?.querySelectorAll('span').forEach(span => {
    span.addEventListener('click', () => {
      const action = span.textContent;
      
      switch(action) {
        case 'Add photos & files':
          document.getElementById('imagePicker')?.click();
          break;
        case 'Connect Google Drive':
          console.log('Connect Google Drive clicked');
          // Add Google Drive integration
          break;
        case 'Connect OneDrive':
          console.log('Connect OneDrive clicked');
          // Add OneDrive integration
          break;
        case 'Connect Sharepoint':
          console.log('Connect Sharepoint clicked');
          // Add Sharepoint integration
          break;
        case 'Study and learn':
          console.log('Study mode activated');
          // Add study mode functionality
          break;
        case 'Create image':
          console.log('Image creation mode');
          // Switch to image generation
          break;
      }
      
      closeAllDropdowns();
    });
  });
  
  // Tools dropdown items
  toolsDropdown?.querySelectorAll('span').forEach(span => {
    span.addEventListener('click', (e) => {
      if (span.id === 'moreBtn') return; // Skip the more button
      
      const action = span.textContent;
      
      switch(action) {
        case 'Agent mode':
          console.log('Agent mode activated');
          switchToMode('chat');
          break;
        case 'Deep research':
          console.log('Deep research mode');
          // Add deep research functionality
          break;
        case 'Web search':
          console.log('Web search enabled');
          // Enable web search
          break;
        case 'Canvas':
          console.log('Canvas mode');
          // Open canvas
          break;
        case 'Advanced settings':
          console.log('Opening settings');
          // Open settings panel
          break;
        case 'Export options':
          console.log('Export menu');
          // Show export options
          break;
        case 'Collaboration':
          console.log('Collaboration mode');
          // Enable collaboration
          break;
        case 'Templates':
          console.log('Template gallery');
          // Show templates
          break;
      }
      
      if (span.parentElement.id !== 'moreOptions') {
        closeAllDropdowns();
      }
    });
  });
  
  // ===== Click outside to close dropdowns =====
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.plus-chip') && 
        !e.target.closest('.tools-chip') && 
        !e.target.closest('.mode-switch-chip') &&
        !e.target.closest('.plus-dropdown') &&
        !e.target.closest('.tools-dropdown') &&
        !e.target.closest('.mode-dropdown')) {
      closeAllDropdowns();
    }
  });
  
  // ===== Keyboard shortcuts =====
  document.addEventListener('keydown', (e) => {
    // Escape closes dropdowns
    if (e.key === 'Escape') {
      closeAllDropdowns();
    }
    
    // Cmd/Ctrl + K for quick mode switch
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      modeSwitchChip?.click();
    }
    
    // Cmd/Ctrl + / for tools
    if ((e.metaKey || e.ctrlKey) && e.key === '/') {
      e.preventDefault();
      toolsChip?.click();
    }
  });
  
  // ===== Keyboard shortcuts =====
  document.addEventListener('keydown', (e) => {
    // Escape closes dropdowns
    if (e.key === 'Escape') {
      closeAllDropdowns();
    }
    
    // Cmd/Ctrl + K for quick mode switch
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      modeSwitchChip?.click();
    }
    
    // Cmd/Ctrl + / for tools
    if ((e.metaKey || e.ctrlKey) && e.key === '/') {
      e.preventDefault();
      toolsChip?.click();
    }
  });
  
  // ===== Initialize =====
  updateModeUI('generate');
  
  // Hide old UI elements if they exist
  document.querySelector('.tool-chip')?.remove();
  document.querySelector('.mode-toggle-inline')?.remove();
  document.querySelector('.mode-selector')?.remove();
  
  // Remove floating mode switcher if it exists
  document.querySelector('.floating-mode-switcher')?.remove();
  
  // Make launchCurrentMode globally accessible for other scripts
  window.launchCurrentMode = launchCurrentMode;
  window.currentSearchMode = () => currentMode;
});

// ===== Export functions for global access =====
window.updateCircleSize = function() {
  const searchInput = document.getElementById('searchInput');
  const searchContainer = document.getElementById('searchCircle');
  const searchBubble = document.getElementById('searchBubble');
  
  if (!searchInput || !searchContainer) return;
  
  const textLength = searchInput.value.length;
  const lines = searchInput.value.split('\n').length;
  const totalContent = textLength + (lines * 20);
  
  searchContainer.classList.remove('expanding', 'expanded', 'max-expanded');
  
  if (totalContent > 200) {
    searchContainer.classList.add('max-expanded');
  } else if (totalContent > 100) {
    searchContainer.classList.add('expanded');
  } else if (totalContent > 30) {
    searchContainer.classList.add('expanding');
  }
  
  if (lines > 1 || textLength > 30) {
    searchBubble?.classList.add('expanded');
  } else {
    searchBubble?.classList.remove('expanded');
  }
};

// Call on existing input handlers
const existingInputHandler = window.searchInput?.oninput;
if (window.searchInput) {
  window.searchInput.oninput = function(e) {
    if (existingInputHandler) existingInputHandler.call(this, e);
    window.updateCircleSize();
  };
}