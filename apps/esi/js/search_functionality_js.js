// Enhanced Search Functionality with Dynamic Context Options
class SearchContextManager {
    constructor() {
        this.currentSearchType = null;
        this.currentImageData = null;
        this.activePanel = null;
        this.searchResults = [];
        this.init();
    }

    init() {
        this.setupPanels();
        this.initializeOptions();
    }

    // Replace the entire setupPanels method (around line 15-25)
    setupPanels() {
        // Wait for DOM to be ready
        setTimeout(() => {
            const searchStage = document.querySelector('#searchStage');
            if (!searchStage) return;

            const searchArea = searchStage.querySelector('.search-area');
            if (!searchArea) return;

            // Remove any existing panel first
            const existingPanel = document.getElementById('searchInfoPanel');
            if (existingPanel) {
                existingPanel.remove();
            }

            // Create new info panel
            const infoPanel = document.createElement('div');
            infoPanel.className = 'search-info-panel';
            infoPanel.id = 'searchInfoPanel';

            // Find the docked search wrapper
            const dockedWrapper = searchArea.querySelector('.search-wrapper.docked');

            if (dockedWrapper) {
                // Insert panel BEFORE the docked search wrapper
                searchArea.insertBefore(infoPanel, dockedWrapper);
            } else {
                // If no docked wrapper yet, insert at beginning
                searchArea.insertBefore(infoPanel, searchArea.firstChild);
            }

            console.log('Search info panel created:', infoPanel);
        }, 100);
    }

    // Analyze search query and determine context type
    analyzeSearchContext(query) {
        const contexts = {
            building: {
                keywords: ['building', 'architecture', 'house', 'tower', 'structure', 'precedent', 'facade'],
                type: 'architectural'
            },
            landscape: {
                keywords: ['garden', 'park', 'landscape', 'outdoor', 'nature', 'plants'],
                type: 'landscape'
            },
            interior: {
                keywords: ['interior', 'room', 'space', 'furniture', 'decor'],
                type: 'interior'
            },
            urban: {
                keywords: ['city', 'urban', 'street', 'plaza', 'public'],
                type: 'urban'
            },
            product: {
                keywords: ['product', 'design', 'object', 'furniture', 'device'],
                type: 'product'
            }
        };

        const lowerQuery = query.toLowerCase();
        for (let key in contexts) {
            if (contexts[key].keywords.some(keyword => lowerQuery.includes(keyword))) {
                return contexts[key].type;
            }
        }
        return 'general';
    }

    // Generate context options based on search type
    generateContextOptions(searchType, imageIndex = 0) {
        const optionsMap = {
            architectural: [
                { id: 'plans', icon: this.getIcon('plans'), tooltip: 'Building Plans', aiGenerated: false },
                { id: 'sections', icon: this.getIcon('sections'), tooltip: 'Building Sections', aiGenerated: false },
                { id: 'details', icon: this.getIcon('details'), tooltip: 'Construction Details', aiGenerated: true },
                { id: 'codes', icon: this.getIcon('codes'), tooltip: 'Building Codes', aiGenerated: false },
                { id: 'location', icon: this.getIcon('location'), tooltip: 'Location & Context', aiGenerated: false },
                { id: 'tour', icon: this.getIcon('tour'), tooltip: 'Virtual Tour', aiGenerated: true }
            ],
            landscape: [
                { id: 'plants', icon: this.getIcon('plants'), tooltip: 'Plant Species', aiGenerated: false },
                { id: 'layout', icon: this.getIcon('layout'), tooltip: 'Garden Layout', aiGenerated: true },
                { id: 'seasons', icon: this.getIcon('seasons'), tooltip: 'Seasonal Changes', aiGenerated: true },
                { id: 'maintenance', icon: this.getIcon('maintenance'), tooltip: 'Maintenance Guide', aiGenerated: false },
                { id: 'irrigation', icon: this.getIcon('irrigation'), tooltip: 'Water Systems', aiGenerated: true }
            ],
            interior: [
                { id: 'furniture', icon: this.getIcon('furniture'), tooltip: 'Furniture List', aiGenerated: false },
                { id: 'materials', icon: this.getIcon('materials'), tooltip: 'Materials & Finishes', aiGenerated: false },
                { id: 'lighting', icon: this.getIcon('lighting'), tooltip: 'Lighting Plan', aiGenerated: true },
                { id: 'color', icon: this.getIcon('color'), tooltip: 'Color Palette', aiGenerated: false },
                { id: 'layout', icon: this.getIcon('layout'), tooltip: 'Space Planning', aiGenerated: true }
            ],
            urban: [
                { id: 'zoning', icon: this.getIcon('zoning'), tooltip: 'Zoning Info', aiGenerated: false },
                { id: 'traffic', icon: this.getIcon('traffic'), tooltip: 'Traffic Analysis', aiGenerated: true },
                { id: 'context', icon: this.getIcon('context'), tooltip: 'Urban Context', aiGenerated: false },
                { id: 'history', icon: this.getIcon('history'), tooltip: 'Historical Data', aiGenerated: false },
                { id: 'future', icon: this.getIcon('future'), tooltip: 'Future Plans', aiGenerated: true }
            ],
            general: [
                { id: 'info', icon: this.getIcon('info'), tooltip: 'Information', aiGenerated: false },
                { id: 'similar', icon: this.getIcon('similar'), tooltip: 'Similar Items', aiGenerated: false },
                { id: 'analysis', icon: this.getIcon('analysis'), tooltip: 'AI Analysis', aiGenerated: true },
                { id: 'specs', icon: this.getIcon('specs'), tooltip: 'Specifications', aiGenerated: false },
                { id: 'sources', icon: this.getIcon('sources'), tooltip: 'Source Materials', aiGenerated: false }
            ]
        };

        // Vary options slightly based on image index to simulate dynamic results
        let options = optionsMap[searchType] || optionsMap.general;

        // Randomly mark some as AI-generated if data not available
        if (imageIndex % 2 === 0) {
            options = options.map((opt, idx) => {
                if (idx % 3 === 0) opt.aiGenerated = true;
                return opt;
            });
        }

        return options;
    }

    // Get SVG icon for option
    getIcon(type) {
        const icons = {
            plans: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="3" y1="9" x2="21" y2="9"/>',
            sections: '<path d="M3 3h18v18H3z"/><line x1="3" y1="12" x2="21" y2="12"/>',
            details: '<circle cx="12" cy="12" r="3"/><path d="M12 1v8m0 4v8m11-9h-8m-4 0H1"/>',
            codes: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
            location: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
            tour: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
            plants: '<path d="M7 20h10"/><path d="M10 20c0-4-1-8 2-10"/><path d="M14 20c0-4 1-8-2-10"/>',
            layout: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
            seasons: '<circle cx="12" cy="12" r="5"/><path d="M12 1v6m0 6v6m11-7h-6m-6 0H1"/>',
            maintenance: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
            irrigation: '<path d="M12 2v6m0 4v6m0 4v2"/><circle cx="12" cy="12" r="4"/>',
            furniture: '<rect x="3" y="8" width="18" height="10"/><path d="M7 8V5"/><path d="M17 8V5"/>',
            materials: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>',
            lighting: '<circle cx="12" cy="5" r="3"/><line x1="12" y1="8" x2="12" y2="21"/>',
            color: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/>',
            zoning: '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M9 21V9"/>',
            traffic: '<path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/>',
            context: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
            history: '<path d="M12 2v10l4 2"/><circle cx="12" cy="12" r="10"/>',
            future: '<path d="M5 12l5 5L20 7"/>',
            info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
            similar: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>',
            analysis: '<path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3"/>',
            specs: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>',
            sources: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v15H6.5A2.5 2.5 0 0 0 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'
        };
        return icons[type] || icons.info;
    }

    // Fix the updateContextOptions method to ensure click handlers work
    updateContextOptions(searchType) {
        const contextBar = document.getElementById('searchContextBar');
        if (!contextBar) {
            console.error('searchContextBar not found');
            return;
        }

        const options = this.generateContextOptions(searchType);
        contextBar.innerHTML = '';

        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'context-option-icon';
            btn.setAttribute('data-tooltip', opt.aiGenerated ? `AI ${opt.tooltip}` : opt.tooltip);
            btn.setAttribute('data-option-id', opt.id);
            btn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2">
        ${opt.icon}
      </svg>
    `;

            // Fix click handler - ensure it's properly bound
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('Context option clicked:', opt.id);

                // Toggle active state
                const wasActive = btn.classList.contains('active');

                // Remove active from all buttons
                contextBar.querySelectorAll('.context-option-icon').forEach(b => {
                    b.classList.remove('active');
                });

                if (!wasActive) {
                    btn.classList.add('active');
                    this.handleContextOption(opt, searchType);
                } else {
                    this.closePanel();
                }
            });

            contextBar.appendChild(btn);
        });

        // Add custom option button
        const addBtn = document.createElement('button');
        addBtn.className = 'add-context-option';
        addBtn.setAttribute('data-tooltip', 'Add Custom');
        addBtn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2">
      <line x1="12" y1="5" x2="12" y2="19"></line>
      <line x1="5" y1="12" x2="19" y2="12"></line>
    </svg>
  `;
        contextBar.appendChild(addBtn);
    }

    // Handle context option click
    // Replace the handleContextOption method (around line 280)
    handleContextOption(option, searchType) {
        // Use the correct panel ID for search layout
        const panel = document.getElementById('searchInfoPanel');
        if (!panel) {
            console.error('searchInfoPanel not found');
            return;
        }

        // Generate content based on option
        let content = '';

        if (option.id === 'plans' && searchType === 'architectural') {
            content = this.generatePlansContent(option.aiGenerated);
        } else if (option.id === 'sections') {
            content = this.generateSectionsContent(option.aiGenerated);
        } else if (option.id === 'details') {
            content = this.generateDetailsContent();
        } else if (option.id === 'tour') {
            content = this.generateTourContent();
        } else {
            content = this.generateGenericContent(option);
        }

        panel.innerHTML = content;
        panel.classList.add('active');
        this.activePanel = 'context';
    }

    generatePlansContent(isAI) {
        return `
      <div class="panel-header">
        <div class="panel-title">
          Building Plans
          ${isAI ? '<span class="ai-badge"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg> AI Generated</span>' : ''}
        </div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div class="context-details">
        <div class="context-section">
          <div class="context-section-title">Floor Plans</div>
          <div class="context-item">
            <div class="context-item-icon">1F</div>
            <div class="context-item-text">
              <div class="context-item-title">Ground Floor</div>
              <div class="context-item-desc">Main entrance, lobby, retail spaces</div>
            </div>
          </div>
          <div class="context-item">
            <div class="context-item-icon">2F</div>
            <div class="context-item-text">
              <div class="context-item-title">Second Floor</div>
              <div class="context-item-desc">Office spaces, meeting rooms</div>
            </div>
          </div>
        </div>
        <div class="context-section">
          <div class="context-section-title">Technical Drawings</div>
          <div class="context-item">
            <div class="context-item-icon">📐</div>
            <div class="context-item-text">
              <div class="context-item-title">Structural Plan</div>
              <div class="context-item-desc">Load-bearing elements and grid</div>
            </div>
          </div>
        </div>
      </div>
    `;
    }

    generateSectionsContent(isAI) {
        return `
      <div class="panel-header">
        <div class="panel-title">Building Sections</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div class="context-details">
        <div class="context-section">
          <div class="context-section-title">Cross Sections</div>
          <div class="context-item">
            <div class="context-item-text">
              <div class="context-item-title">Section A-A</div>
              <div class="context-item-desc">North-South through main atrium</div>
            </div>
          </div>
          <div class="context-item">
            <div class="context-item-text">
              <div class="context-item-title">Section B-B</div>
              <div class="context-item-desc">East-West through circulation core</div>
            </div>
          </div>
        </div>
      </div>
    `;
    }

    generateDetailsContent() {
        return `
      <div class="panel-header">
        <div class="panel-title">Construction Details</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div class="context-details">
        <div class="context-section">
          <div class="context-section-title">Key Details</div>
          <div class="context-item">
            <div class="context-item-text">
              <div class="context-item-title">Curtain Wall Connection</div>
              <div class="context-item-desc">Detail at floor slab intersection</div>
            </div>
          </div>
          <div class="context-item">
            <div class="context-item-text">
              <div class="context-item-title">Foundation Detail</div>
              <div class="context-item-desc">Reinforced concrete foundation system</div>
            </div>
          </div>
        </div>
      </div>
    `;
    }

    generateTourContent() {
        return `
      <div class="panel-header">
        <div class="panel-title">Virtual Tour</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div style="padding: 40px; text-align: center;">
        <div style="width: 80px; height: 80px; margin: 0 auto 20px; background: #2a2a2a; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#4a4af0" stroke-width="2">
            <polygon points="5 3 19 12 5 21 5 3"></polygon>
          </svg>
        </div>
        <h3 style="color: #fff; margin-bottom: 10px;">360° Virtual Tour Available</h3>
        <p style="color: #999; font-size: 14px;">Explore this building in immersive 360° view</p>
        <button style="margin-top: 20px; padding: 10px 24px; background: #4a4af0; border: none; border-radius: 8px; color: #fff; cursor: pointer;">Start Tour</button>
      </div>
    `;
    }

    generateGenericContent(option) {
        return `
      <div class="panel-header">
        <div class="panel-title">${option.tooltip}</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div class="context-details">
        <div class="context-section">
          <div style="padding: 20px; text-align: center; color: #999;">
            Content for ${option.tooltip} will be displayed here
          </div>
        </div>
      </div>
    `;
    }

    // Media options functionality
    initializeOptions() {
        this.setupMediaOptions();
    }

    setupMediaOptions() {
        const mediaOptions = [
            { id: 'videos', icon: this.getMediaIcon('video'), tooltip: 'Related Videos', handler: 'showVideos' },
            { id: 'articles', icon: this.getMediaIcon('article'), tooltip: 'Articles & Texts', handler: 'showArticles' },
            { id: 'info', icon: this.getMediaIcon('info'), tooltip: 'Information', handler: 'showInfo' },
            { id: 'verse', icon: this.getMediaIcon('verse'), tooltip: 'Open in Verse', handler: 'openVerse' },
            { id: 'egyir', icon: this.getMediaIcon('edit'), tooltip: 'Edit in Egyir', handler: 'openEgyir' },
            { id: 'download', icon: this.getMediaIcon('download'), tooltip: 'Download', handler: 'showDownloads' },
            { id: 'share', icon: this.getMediaIcon('share'), tooltip: 'Share', handler: 'showShare' },
            { id: 'related', icon: this.getMediaIcon('images'), tooltip: 'Related Images', handler: 'showRelated' }
        ];

        const mediaBar = document.getElementById('searchMediaBar');
        if (!mediaBar) return;

        mediaBar.innerHTML = '';
        mediaOptions.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'image-option-icon';
            btn.setAttribute('data-tooltip', opt.tooltip);
            btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2">
          ${opt.icon}
        </svg>
      `;

            btn.addEventListener('click', () => {
                this[opt.handler]();
            });

            mediaBar.appendChild(btn);
        });
    }

    getMediaIcon(type) {
        const icons = {
            video: '<polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>',
            article: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line>',
            info: '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>',
            verse: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle>',
            edit: '<path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>',
            download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>',
            share: '<circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="10.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>',
            images: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline>'
        };
        return icons[type] || icons.info;
    }

    showVideos() {
        const panel = document.getElementById('searchInfoPanel');
        if (!panel) return;

        const videos = [
            { title: 'Building Tour: Modern Architecture', source: 'Architecture Daily', duration: '12:34' },
            { title: 'Construction Process Timeline', source: 'BuildTV', duration: '8:45' },
            { title: 'Architect Interview: Design Concept', source: 'Design Talk', duration: '15:20' },
            { title: 'Sustainable Features Explained', source: 'Green Build', duration: '6:30' },
            { title: 'Virtual Walkthrough', source: '3D Tours', duration: '10:15' }
        ];

        panel.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">Related Videos</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div class="video-carousel">
        ${videos.map(video => `
          <div class="video-card">
            <div class="video-thumbnail">
              <div class="video-play-btn">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff">
                  <polygon points="5 3 19 12 5 21 5 3"></polygon>
                </svg>
              </div>
            </div>
            <div class="video-info">
              <div class="video-title">${video.title}</div>
              <div class="video-source">${video.source} • ${video.duration}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

        panel.classList.add('active');
        this.activePanel = 'videos';
    }

    showArticles() {
        const panel = document.getElementById('searchInfoPanel');
        if (!panel) return;

        const articles = [
            { title: 'Innovative Glass Facade Systems', excerpt: 'Exploring the latest developments in transparent building envelopes...', source: 'Architecture Magazine' },
            { title: 'Sustainable Building Practices', excerpt: 'How modern architecture is embracing environmental responsibility...', source: 'Green Building Journal' },
            { title: 'Urban Context and Design', excerpt: 'The relationship between buildings and their urban environment...', source: 'Urban Planning Review' },
            { title: 'Material Innovation in Architecture', excerpt: 'New materials revolutionizing contemporary design...', source: 'Materials Today' }
        ];

        panel.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">Articles & Texts</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div class="articles-grid">
        ${articles.map(article => `
          <div class="article-card">
            <div class="article-title">${article.title}</div>
            <div class="article-excerpt">${article.excerpt}</div>
            <div class="article-source">${article.source}</div>
          </div>
        `).join('')}
      </div>
    `;

        panel.classList.add('active');
        this.activePanel = 'articles';
    }

    showInfo() {
        const panel = document.getElementById('searchInfoPanel');
        if (!panel) return;

        panel.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">Image Information</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div class="context-details">
        <div class="context-section">
          <div class="context-section-title">Details</div>
          <div style="display: grid; gap: 12px;">
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #999;">Type:</span>
              <span style="color: #fff;">Architectural Photography</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #999;">Location:</span>
              <span style="color: #fff;">New York, USA</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #999;">Year:</span>
              <span style="color: #fff;">2023</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #999;">Architect:</span>
              <span style="color: #fff;">Foster + Partners</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #999;">Style:</span>
              <span style="color: #fff;">Contemporary</span>
            </div>
          </div>
        </div>
      </div>
    `;

        panel.classList.add('active');
        this.activePanel = 'info';
    }

    openVerse() {
        // Create Google Maps-like interface
        const modal = document.createElement('div');
        modal.className = 'verse-modal active';
        modal.innerHTML = `
      <div class="verse-header">
        <input type="text" class="verse-search" placeholder="Search in Verse..." />
        <button class="verse-close" onclick="this.closest('.verse-modal').remove()">Close Verse</button>
      </div>
      <div class="verse-map">
        <div class="verse-canvas" id="verseCanvas">
          <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); text-align: center; color: #666;">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
            <div style="margin-top: 20px; font-size: 18px;">Interactive 3D View</div>
            <div style="margin-top: 10px; font-size: 14px;">Navigate with mouse or touch</div>
          </div>
        </div>
        <div class="verse-controls">
          <button class="verse-btn" title="Zoom In">+</button>
          <button class="verse-btn" title="Zoom Out">−</button>
          <button class="verse-btn" title="3D View">3D</button>
          <button class="verse-btn" title="Street View">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="8" r="3"></circle>
              <path d="M12 11v10"></path>
              <path d="M8 21h8"></path>
            </svg>
          </button>
        </div>
      </div>
    `;
        document.body.appendChild(modal);
    }

    openEgyir() {
        // This will call the existing egyir editor
        if (typeof window.openEgyir === 'function') {
            window.openEgyir();
        }
    }

    showDownloads() {
        const panel = document.getElementById('searchInfoPanel');
        if (!panel) return;

        const downloads = [
            { name: 'High Resolution Image', size: '4.2 MB', type: 'image' },
            { name: 'Building Plans PDF', size: '12.5 MB', type: 'pdf' },
            { name: 'Construction Details DWG', size: '8.3 MB', type: 'cad' },
            { name: '3D Model', size: '45.6 MB', type: 'model' },
            { name: 'Material Specifications', size: '2.1 MB', type: 'doc' },
            { name: 'Context Package', size: '28.4 MB', type: 'zip' }
        ];

        panel.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">Download Resources</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div class="download-grid">
        ${downloads.map(item => `
          <div class="download-item">
            <div class="download-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
            </div>
            <div class="download-info">
              <div class="download-name">${item.name}</div>
              <div class="download-size">${item.size}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

        panel.classList.add('active');
        this.activePanel = 'downloads';
    }

    showShare() {
        // Use the existing share modal function if available
        if (typeof window.showShareModal === 'function') {
            window.showShareModal();
        } else {
            // Create simple share options
            const platforms = ['Twitter', 'Facebook', 'LinkedIn', 'WhatsApp', 'Email', 'Copy Link'];
            const panel = document.getElementById('searchInfoPanel');
            if (!panel) return;

            panel.innerHTML = `
        <div class="panel-header">
          <div class="panel-title">Share</div>
          <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding: 20px;">
          ${platforms.map(platform => `
            <button style="
              padding: 20px 10px;
              background: #1a1a1a;
              border: 1px solid #2a2a2a;
              border-radius: 8px;
              color: #fff;
              cursor: pointer;
              transition: all 0.2s;
              font-size: 12px;
            " onmouseover="this.style.background='#2a2a2a'" onmouseout="this.style.background='#1a1a1a'">
              ${platform}
            </button>
          `).join('')}
        </div>
      `;

            panel.classList.add('active');
            this.activePanel = 'share';
        }
    }

    showRelated() {
        const panel = document.getElementById('searchInfoPanel');
        if (!panel) return;

        panel.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">Related Images</div>
        <button class="panel-close" onclick="searchContextManager.closePanel()">×</button>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; padding: 12px;">
        ${Array(12).fill(0).map((_, i) => `
          <div style="
            aspect-ratio: 1;
            background: linear-gradient(135deg, #2a2a2a, #1a1a1a);
            border-radius: 8px;
            cursor: pointer;
            transition: transform 0.2s;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #666;
            font-size: 12px;
          " onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
            Related ${i + 1}
          </div>
        `).join('')}
      </div>
    `;

        panel.classList.add('active');
        this.activePanel = 'related';
    }

    closePanel() {
        // Check if we're in search layout
        const isSearchLayout = document.getElementById('appRoot')?.classList.contains('layout--search');

        const panel = document.getElementById(isSearchLayout ? 'searchInfoPanel' : 'contextInfoPanel');
        if (panel) {
            panel.classList.remove('active');
            this.activePanel = null;

            // Remove active state from option buttons
            document.querySelectorAll('.context-option-icon').forEach(btn => {
                btn.classList.remove('active');
            });
        }
    }

    // Update search results and context
    updateSearchResults(query) {
        this.currentSearchType = this.analyzeSearchContext(query);
        this.updateContextOptions(this.currentSearchType);
    }
}

// Initialize the search context manager
const searchContextManager = new SearchContextManager();

// Hook into existing search function
const originalRunSearch = window.runSearch_SEARCH;
window.runSearch_SEARCH = function (query) {
    // Call original search function
    if (originalRunSearch) {
        originalRunSearch.call(this, query);
    }

    // Update context based on search
    searchContextManager.updateSearchResults(query);
};

// Export for global access
window.searchContextManager = searchContextManager;