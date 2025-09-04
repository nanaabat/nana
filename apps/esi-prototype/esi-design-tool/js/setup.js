#!/usr/bin/env node

/**
 * ESI Design Tool - Automated Setup Script
 * 
 * This script will create the entire project structure with all files.
 * 
 * Usage:
 * 1. Save this file as setup.js
 * 2. Run: node setup.js
 * 3. Open esi-design-tool/index.html in your browser
 */

const fs = require('fs');
const path = require('path');

// Project structure
const PROJECT_NAME = 'esi-design-tool';

// File contents object
const files = {
  'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>esi.com – all-screens robust</title>
  
  <!-- CSS Files -->
  <link rel="stylesheet" href="css/main.css">
  <link rel="stylesheet" href="css/components.css">
  <link rel="stylesheet" href="css/layouts.css">
  <link rel="stylesheet" href="css/responsive.css">
  <link rel="stylesheet" href="css/egyir.css">
  <link rel="stylesheet" href="css/agent.css">
  <link rel="stylesheet" href="css/search.css">
</head>
<body>
  <div class="main-container" id="appRoot">
    
    <!-- Mode Menu -->
    <div class="mode-menu">
      <div class="mode-scroll" id="modeScroll">
        <div class="mode-item" data-mode="design"><div class="mode-icon active" data-tooltip="Prompt to Design">∞</div></div>
        <div class="mode-item" data-mode="sketch"><div class="mode-icon inactive" data-tooltip="Sketch your design">✎</div></div>
        <div class="mode-item" data-mode="links"><div class="mode-icon inactive" data-tooltip="Save helpful links">▢</div></div>
        <div class="mode-item" data-mode="mood"><div class="mode-icon inactive" data-tooltip="Create Mood Board">☺</div></div>
        <div class="mode-item" data-mode="standards"><div class="mode-icon inactive" data-tooltip="Apply Design Standards">▣</div></div>
        <div class="mode-item" data-mode="logic"><div class="mode-icon inactive" data-tooltip="System Logic Diagram">◉</div></div>
        <div class="mode-item" data-mode="material"><div class="mode-icon inactive" data-tooltip="Start with Material">⛀</div></div>
        <div class="mode-item" data-mode="tools"><div class="mode-icon inactive" data-tooltip="Add External Tools">⚙</div></div>
        <div class="mode-item" data-mode="simulation"><div class="mode-icon inactive" data-tooltip="Run Design Simulation">✿</div></div>
        <div class="mode-item" data-mode="journey"><div class="mode-icon inactive" data-tooltip="Map User Journey">➡</div></div>
        <div class="mode-item" data-mode="3d"><div class="mode-icon inactive" data-tooltip="Block 3D Space">▲</div></div>
        <div class="mode-item" data-mode="collaborate"><div class="mode-icon inactive" data-tooltip="Collaborate in Real-Time">◾</div></div>
        <div class="mode-item" data-mode="reverse"><div class="mode-icon inactive" data-tooltip="Reverse Engineer Design">↺</div></div>
        <div class="mode-item" data-mode="limits"><div class="mode-icon inactive" data-tooltip="Set Design Limits">≤</div></div>
        <div class="mode-item" data-mode="emotional"><div class="mode-icon inactive" data-tooltip="Build Emotional Space">☻</div></div>
        <div class="mode-item" data-mode="system"><div class="mode-icon inactive" data-tooltip="Map Design System">✎</div></div>
      </div>
    </div>

    <!-- Search Circle with Images -->
    <div class="search-wrapper" id="searchWrapper">
      <div class="search-container" id="searchCircle">
        <label id="greetingText">Let's build something.</label>
        
        <!-- Mode Selector -->
        <div class="mode-selector" id="modeSelector">
          <button class="mode-btn active" data-search-mode="generate">Generate</button>
          <button class="mode-btn" data-search-mode="search">Search</button>
          <button class="mode-btn" data-search-mode="agent">Agent</button>
        </div>
        
        <div class="search-bubble" id="searchBubble">
          <form id="searchForm" class="search-form">
            <div class="tool-chip" id="toolChip">
              <span>＋</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                <line x1="4" y1="21" x2="4" y2="14"></line>
                <line x1="4" y1="10" x2="4" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12" y2="3"></line>
                <line x1="20" y1="21" x2="20" y2="16"></line>
                <line x1="20" y1="12" x2="20" y2="3"></line>
                <line x1="1" y1="14" x2="7" y2="14"></line>
                <line x1="9" y1="8" x2="15" y2="8"></line>
                <line x1="17" y1="16" x2="23" y2="16"></line>
              </svg>
              <span>Tools</span>
            </div>
            
            <!-- Inline images display -->
            <div class="search-images-inline" id="searchImagesInline"></div>

            <textarea id="searchInput" placeholder="Make anything..." rows="1"></textarea>
            <span class="word-counter" id="wordCounter">0/50</span>
            
            <!-- Edge-hugging icons -->
            <div class="trail" id="trail">
              <!-- camera upload -->
              <button class="icon-btn" type="button" id="btnUpload" title="Upload images">
                <svg viewBox="0 0 24 24">
                  <path d="M4 7h3l2-2h6l2 2h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"></path>
                  <circle cx="12" cy="13" r="4"></circle>
                </svg>
              </button>
              <input type="file" id="imagePicker" accept="image/*" multiple style="display:none">
              <!-- dictate -->
              <button class="icon-btn" type="button" id="btnDictate" title="Dictate">
                <svg viewBox="0 0 24 24">
                  <path d="M3 12a9 9 0 0 1 18 0"></path>
                  <path d="M21 12v3a3 3 0 0 1-3 3h-1"></path>
                  <path d="M3 12v3a3 3 0 0 0 3 3h1"></path>
                  <rect x="9" y="9" width="6" height="6" rx="3"></rect>
                </svg>
              </button>
              <!-- voice mode -->
              <button class="icon-btn" type="button" id="btnVoiceMode" title="Voice mode">
                <svg viewBox="0 0 24 24">
                  <path d="M3 12h2"></path>
                  <path d="M7 12h2"></path>
                  <path d="M11 12h2"></path>
                  <path d="M15 12h2"></path>
                  <path d="M19 12h2"></path>
                  <path d="M5 8v8"></path>
                  <path d="M9 6v12"></path>
                  <path d="M13 9v6"></path>
                  <path d="M17 7v10"></path>
                </svg>
              </button>
            </div>
            <button id="actionChip" type="submit" aria-label="Generate">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M12 19V5"></path>
                <path d="M5 12l7-7 7 7"></path>
              </svg>
            </button>
          </form>
        </div>

        <!-- Dropdown -->
        <div class="dropdown-panel hidden" id="dropdownPanel">
          <div class="column">
            <span id="addPhotos">Add photos & files</span>
            <span>Agent mode</span>
            <span>Deep research</span>
            <span>Create image</span>
            <span>Study and learn</span>
            <span id="moreBtn">More</span>
          </div>
          <div class="column" id="column2" style="display:none;">
            <span>Web search</span>
            <span>Canvas</span>
            <span>Connect Google Drive</span>
            <span>Connect OneDrive</span>
            <span>Connect Sharepoint</span>
          </div>
        </div>
      </div>
      
      <!-- Uploaded Images Container -->
      <div class="uploaded-images-container" id="uploadedImagesContainer">
        <button class="upload-more-btn" id="uploadMoreBtn" title="Add more images">
          <svg viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
        </button>
      </div>
    </div>

    <!-- Generation Layout -->
    <section class="result-stage" id="resultStage">
      <div class="generation-container">
        <div class="search-area" id="searchArea"></div>
        <div class="image-area">
          <div class="image-panel" id="imagePanel">
            <div class="grid-controls">
              <button class="gc-btn" id="colMinus">−</button>
              <button class="gc-btn" id="colPlus">+</button>
            </div>
            <div class="image-scroll" id="imageScroll">
              <div class="image-grid" id="imageGrid"></div>
            </div>
          </div>
          <div class="context-option-bar" id="contextOptionBar"></div>
          <div class="image-option-bar">
            <button class="image-option-icon" data-tooltip="Enhance" id="optEnhance">
              <svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M3 12h3M18 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/></svg>
            </button>
            <button class="image-option-icon" data-tooltip="Edit in Egyir" id="optEdit">
              <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
            </button>
            <button class="image-option-icon" data-tooltip="Variations" id="optVariations">
              <svg viewBox="0 0 24 24"><path d="M3 3h7v7H3z"/><path d="M14 14h7v7h-7z"/><path d="M14 3h7v7h-7z"/><path d="M3 14h7v7H3z"/></svg>
            </button>
            <button class="image-option-icon" data-tooltip="Download" id="optDownload">
              <svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M5 21h14"/></svg>
            </button>
            <button class="image-option-icon" data-tooltip="Share" id="optShare">
              <svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98"/><path d="M15.41 6.51L8.59 10.49"/></svg>
            </button>
            <button class="image-option-icon" data-tooltip="Info" id="optInfo">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Search Layout -->
    <section class="search-stage" id="searchStage">
      <div class="generation-container">
        <div class="search-area">
          <div class="search-wrapper docked">
            <div class="search-container">
              <div class="search-bubble">
                <form class="search-form">
                  <textarea id="searchQueryDocked" placeholder="Find anything"></textarea>
                  <button id="searchSubmitBtn" class="show" type="submit">
                    <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg>
                  </button>
                </form>
              </div>
            </div>
          </div>
          <div class="history-platform active" id="searchHistoryPlatform">
            <div class="history-header">
              <div class="history-title">Search History</div>
              <div class="history-clear">Clear</div>
            </div>
            <div class="history-items" id="searchHistoryItems"></div>
          </div>
        </div>
        <div class="image-area">
          <div class="image-panel">
            <div class="grid-controls">
              <button class="gc-btn" id="zoomOut_SEARCH">−</button>
              <button class="gc-btn" id="zoomIn_SEARCH">+</button>
            </div>
            <div class="image-scroll" id="scroller_SEARCH">
              <div class="image-grid" id="grid_SEARCH"></div>
            </div>
          </div>
          <div class="context-option-bar" id="searchContextBar"></div>
          <div class="image-option-bar" id="searchMediaBar"></div>
        </div>
      </div>
    </section>

    <!-- Agent Layout -->
    <section class="agent-stage" id="agentStage">
      <div class="agent-container-gpt">
        <div class="agent-sidebar">
          <button class="agent-new-chat">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            New chat
          </button>
          <div class="agent-chat-history">
            <div class="agent-history-section">
              <div class="agent-history-title">Today</div>
              <div class="agent-history-items" id="agentTodayHistory"></div>
            </div>
            <div class="agent-history-section">
              <div class="agent-history-title">Yesterday</div>
              <div class="agent-history-items" id="agentYesterdayHistory"></div>
            </div>
            <div class="agent-history-section">
              <div class="agent-history-title">Previous 7 days</div>
              <div class="agent-history-items" id="agentWeekHistory"></div>
            </div>
          </div>
          <div class="agent-sidebar-footer">
            <button class="agent-footer-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M12 1v6m0 6v6m11-7h-6m-6 0H1"></path>
              </svg>
              Settings
            </button>
          </div>
        </div>
        <div class="agent-main">
          <div class="agent-header-gpt">
            <button class="agent-toggle-sidebar" id="toggleSidebar">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            </button>
            <div class="agent-model-selector">ESI Agent 4.0</div>
            <button class="agent-close-btn" onclick="ESI.backToMain()">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
          <div class="agent-messages" id="agentMessages">
            <div class="agent-welcome">
              <h1>How can I help you today?</h1>
            </div>
          </div>
          <div class="agent-input-container">
            <div class="agent-input-wrapper">
              <textarea class="agent-input-gpt" id="agentInputGPT" placeholder="Message ESI Agent..." rows="1"></textarea>
              <button class="agent-send-btn" id="agentSendGPT" disabled>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </div>
            <div class="agent-input-info">ESI Agent can make mistakes. Check important info.</div>
          </div>
        </div>
      </div>
    </section>
  </div>

  <div class="tooltip-box"></div>

  <!-- JavaScript Files -->
  <script src="js/utils/dom.js"></script>
  <script src="js/utils/storage.js"></script>
  <script src="js/utils/tooltips.js"></script>
  <script src="js/agents/context-agent.js"></script>
  <script src="js/agents/layout-agent.js"></script>
  <script src="js/agents/search-agent.js"></script>
  <script src="js/modules/history.js"></script>
  <script src="js/modules/upload.js"></script>
  <script src="js/modules/generation.js"></script>
  <script src="js/modules/search.js"></script>
  <script src="js/modules/agent-chat.js"></script>
  <script src="js/modules/egyir-editor.js"></script>
  <script src="js/modules/dictation.js"></script>
  <script src="js/app.js"></script>
</body>
</html>`,
  // Add all other file contents here...
};

// Function to create directory
function createDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`✅ Created directory: ${dirPath}`);
  }
}

// Function to create file
function createFile(filePath, content) {
  fs.writeFileSync(filePath, content);
  console.log(`✅ Created file: ${filePath}`);
}

// Main setup function
function setup() {
  console.log('🚀 ESI Design Tool - Setting up project structure...\n');
  
  // Create main project directory
  createDir(PROJECT_NAME);
  
  // Create subdirectories
  const dirs = [
    'css',
    'js',
    'js/agents',
    'js/modules',
    'js/utils',
    'assets'
  ];
  
  dirs.forEach(dir => {
    createDir(path.join(PROJECT_NAME, dir));
  });
  
  // Create all files
  Object.keys(files).forEach(fileName => {
    const filePath = path.join(PROJECT_NAME, fileName);
    createFile(filePath, files[fileName]);
  });
  
  console.log('\n✨ Setup complete!');
  console.log(`📁 Project created at: ${path.resolve(PROJECT_NAME)}`);
  console.log(`📖 Open ${PROJECT_NAME}/index.html in your browser to start`);
  console.log('\n💡 Tips:');
  console.log('  - All modules are in js/modules/');
  console.log('  - AI agents are in js/agents/');
  console.log('  - CSS is organized by concern in css/');
  console.log('  - Check README.md for full documentation');
}

// Run setup
setup();