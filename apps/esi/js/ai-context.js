// ai-context-analyzer.js - AI-powered context and media options

class AIContextAnalyzer {
  constructor() {
    this.currentImageContext = null;
    this.activePanel = null;
  }

  // Analyze image and determine field/category
  analyzeImage(imageData) {
    // Simulate AI analysis based on image metadata
    const analysis = {
      field: this.detectField(imageData),
      category: this.detectCategory(imageData),
      elements: this.detectElements(imageData),
      confidence: 0.95
    };
    
    return analysis;
  }

  detectField(imageData) {
    const text = (imageData.title || imageData.text || '').toLowerCase();
    
    if (text.includes('building') || text.includes('architecture') || text.includes('house') || 
        text.includes('structure') || text.includes('facade') || text.includes('greenhouse')) {
      return 'architecture';
    } else if (text.includes('landscape') || text.includes('garden') || text.includes('park')) {
      return 'landscape';
    } else if (text.includes('interior') || text.includes('room') || text.includes('furniture')) {
      return 'interior';
    } else if (text.includes('product') || text.includes('design') || text.includes('object')) {
      return 'product';
    } else if (text.includes('fashion') || text.includes('clothing') || text.includes('wear')) {
      return 'fashion';
    } else if (text.includes('art') || text.includes('painting') || text.includes('sculpture')) {
      return 'art';
    }
    
    return 'general';
  }

  detectCategory(imageData) {
    const field = this.detectField(imageData);
    
    if (field === 'architecture') {
      return ['residential', 'commercial', 'public', 'industrial'][Math.floor(Math.random() * 4)];
    } else if (field === 'landscape') {
      return ['urban', 'natural', 'formal', 'informal'][Math.floor(Math.random() * 4)];
    }
    
    return 'mixed';
  }

  detectElements(imageData) {
    const field = this.detectField(imageData);
    const elements = [];
    
    if (field === 'architecture') {
      elements.push('structure', 'materials', 'windows', 'roof', 'entrance');
    } else if (field === 'landscape') {
      elements.push('plants', 'pathways', 'water', 'lighting');
    }
    
    return elements;
  }

  // Generate context options (left bar) based on analysis
  generateContextOptions(imageData) {
    const analysis = this.analyzeImage(imageData);
    const options = [];
    
    if (analysis.field === 'architecture') {
      options.push(
        {
          id: 'plans',
          icon: '<rect x="3" y="3" width="18" height="18"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="3" x2="9" y2="21"/>',
          label: 'Floor Plans',
          action: 'showPlans'
        },
        {
          id: 'sections',
          icon: '<rect x="3" y="7" width="18" height="10"/><line x1="12" y1="3" x2="12" y2="21"/>',
          label: 'Sections',
          action: 'showSections'
        },
        {
          id: 'details',
          icon: '<circle cx="12" cy="12" r="3"/><path d="M12 1v6m0 6v6m11-7h-6m-6 0H1"/>',
          label: 'Construction Details',
          action: 'showDetails'
        },
        {
          id: 'codes',
          icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
          label: 'Building Codes',
          action: 'showCodes'
        },
        {
          id: 'sustainability',
          icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
          label: 'Sustainability',
          action: 'showSustainability'
        }
      );
    } else if (analysis.field === 'landscape') {
      options.push(
        {
          id: 'plants',
          icon: '<path d="M7 20h10m-7-16v16m-3-7c0-2.5 2-4 3-4m3-5c1 0 3 1.5 3 4"/>',
          label: 'Plant Species',
          action: 'showPlants'
        },
        {
          id: 'irrigation',
          icon: '<path d="M12 2v6m0 4v6m0 4v2"/><circle cx="12" cy="12" r="4"/>',
          label: 'Irrigation Plan',
          action: 'showIrrigation'
        },
        {
          id: 'lighting',
          icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
          label: 'Lighting Design',
          action: 'showLighting'
        },
        {
          id: 'materials',
          icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
          label: 'Materials',
          action: 'showMaterials'
        }
      );
    } else if (analysis.field === 'interior') {
      options.push(
        {
          id: 'furniture',
          icon: '<rect x="3" y="8" width="18" height="10"/><path d="M7 8V5m10 3V5"/>',
          label: 'Furniture Layout',
          action: 'showFurniture'
        },
        {
          id: 'finishes',
          icon: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/>',
          label: 'Finishes',
          action: 'showFinishes'
        },
        {
          id: 'lighting',
          icon: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>',
          label: 'Lighting Plan',
          action: 'showLighting'
        }
      );
    } else {
      // Generic options for other fields
      options.push(
        {
          id: 'similar',
          icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
          label: 'Similar Items',
          action: 'showSimilar'
        },
        {
          id: 'analysis',
          icon: '<path d="M3 3v18h18"/><polyline points="7 16 12 11 16 13 21 8"/>',
          label: 'Analysis',
          action: 'showAnalysis'
        }
      );
    }
    
    // Always add custom option at the end
    options.push({
      id: 'custom',
      icon: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
      label: 'Add Custom',
      action: 'addCustom',
      isCustom: true
    });
    
    return options;
  }

  // Generate media options (right bar) based on analysis
  generateMediaOptions(imageData) {
    const analysis = this.analyzeImage(imageData);
    const options = [];
    
    // Edit in Egyir - always present
    options.push({
      id: 'egyir',
      icon: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/>',
      label: 'Edit in Egyir',
      action: 'openEgyir'
    });
    
    // Field-specific options
    if (analysis.field === 'architecture') {
      options.push(
        {
          id: 'videos',
          icon: '<polygon points="5 3 19 12 5 21 5 3"/>',
          label: 'Videos',
          action: 'showVideos'
        },
        {
          id: 'articles',
          icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
          label: 'Articles & Text',
          action: 'showArticles'
        },
        {
          id: 'vibe',
          icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m21 15-5-5-5 5"/>',
          label: 'Vibe Board',
          action: 'showVibe'
        },
        {
          id: 'info',
          icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
          label: 'Building Info',
          action: 'showInfo'
        },
        {
          id: 'location',
          icon: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
          label: 'Location & Maps',
          action: 'showLocation'
        },
        {
          id: 'resources',
          icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
          label: 'Download Resources',
          action: 'showResources'
        }
      );
    } else if (analysis.field === 'product') {
      options.push(
        {
          id: 'specs',
          icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>',
          label: 'Specifications',
          action: 'showSpecs'
        },
        {
          id: 'materials',
          icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>',
          label: 'Materials',
          action: 'showMaterials'
        },
        {
          id: 'purchase',
          icon: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
          label: 'Purchase Links',
          action: 'showPurchase'
        }
      );
    } else if (analysis.field === 'fashion') {
      options.push(
        {
          id: 'fabric',
          icon: '<rect x="3" y="3" width="18" height="18"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/>',
          label: 'Fabric Details',
          action: 'showFabric'
        },
        {
          id: 'sizing',
          icon: '<path d="M3 21h18M3 10h18M12 3v18"/>',
          label: 'Sizing Guide',
          action: 'showSizing'
        },
        {
          id: 'shop',
          icon: '<path d="M9 2v6m6-6v6M3 9h18v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z"/>',
          label: 'Shop Similar',
          action: 'showShop'
        }
      );
    } else {
      // Generic media options
      options.push(
        {
          id: 'related',
          icon: '<circle cx="12" cy="12" r="10"/><path d="m8 12 2 2 4-4"/>',
          label: 'Related Media',
          action: 'showRelated'
        },
        {
          id: 'download',
          icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
          label: 'Download',
          action: 'download'
        }
      );
    }
    
    return options;
  }

  // Create display panel above search bar
  createDisplayPanel() {
    let panel = document.getElementById('aiDisplayPanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'aiDisplayPanel';
      panel.className = 'ai-display-panel';
      panel.style.cssText = `
        display: none;
        background: #1a1a1a;
        border-radius: 16px;
        padding: 20px;
        margin-bottom: 16px;
        max-height: 400px;
        overflow-y: auto;
        animation: slideDown 0.3s ease;
      `;
    }
    return panel;
  }

  // Display content above search bar
  displayContent(content, type) {
    const searchArea = document.querySelector('.search-area') || 
                      document.querySelector('#searchArea');
    if (!searchArea) return;

    const panel = this.createDisplayPanel();
    
    // Clear and update content
    panel.innerHTML = `
      <div class="panel-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h3 style="color: #fff; font-size: 16px; margin: 0;">${content.title || type}</h3>
        <button onclick="this.closest('.ai-display-panel').style.display='none'" style="
          background: none;
          border: none;
          color: #666;
          font-size: 24px;
          cursor: pointer;
        ">×</button>
      </div>
      <div class="panel-content">
        ${content.html}
      </div>
    `;
    
    // Insert panel before search wrapper
    const searchWrapper = searchArea.querySelector('.search-wrapper');
    if (searchWrapper && searchWrapper.parentNode) {
      searchWrapper.parentNode.insertBefore(panel, searchWrapper);
    } else {
      searchArea.insertBefore(panel, searchArea.firstChild);
    }
    
    panel.style.display = 'block';
    this.activePanel = panel;
  }

  // Generate content for different options
  generatePlanContent() {
    return {
      title: 'Floor Plans',
      html: `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
          <div style="background: #2a2a2a; padding: 16px; border-radius: 8px;">
            <h4 style="color: #999; font-size: 14px; margin-bottom: 8px;">Ground Floor</h4>
            <div style="height: 150px; background: #333; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #666;">
              AI Generated Plan
            </div>
          </div>
          <div style="background: #2a2a2a; padding: 16px; border-radius: 8px;">
            <h4 style="color: #999; font-size: 14px; margin-bottom: 8px;">First Floor</h4>
            <div style="height: 150px; background: #333; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #666;">
              AI Generated Plan
            </div>
          </div>
        </div>
      `
    };
  }

  generateSectionContent() {
    return {
      title: 'Building Sections',
      html: `
        <div style="background: #2a2a2a; padding: 16px; border-radius: 8px;">
          <div style="height: 200px; background: #333; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #666;">
            <div>
              <div style="margin-bottom: 8px;">AI Generated Section A-A</div>
              <div style="font-size: 12px;">Showing structural system and spatial relationships</div>
            </div>
          </div>
        </div>
      `
    };
  }

  generateVideoContent() {
    return {
      title: 'Related Videos',
      html: `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 16px;">
          ${[1,2,3].map(i => `
            <div style="background: #2a2a2a; border-radius: 8px; overflow: hidden;">
              <div style="height: 140px; background: #333; display: flex; align-items: center; justify-content: center; position: relative;">
                <svg width="48" height="48" fill="#666" viewBox="0 0 24 24">
                  <polygon points="5 3 19 12 5 21 5 3"/>
                </svg>
                <span style="position: absolute; bottom: 8px; right: 8px; background: #000; padding: 2px 6px; border-radius: 4px; font-size: 12px; color: #fff;">
                  ${3 + i}:${24 + i*7}
                </span>
              </div>
              <div style="padding: 12px;">
                <div style="color: #fff; font-size: 14px; margin-bottom: 4px;">Architecture Video ${i}</div>
                <div style="color: #666; font-size: 12px;">Documentary about modern design</div>
              </div>
            </div>
          `).join('')}
        </div>
      `
    };
  }

  generateVibeBoard() {
    return {
      title: 'Vibe Board - Mood & Inspiration',
      html: `
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px;">
          ${Array.from({length: 12}, (_, i) => {
            const sizes = ['span 2', 'span 1', 'span 1', 'span 2', 'span 1'];
            const heights = ['200px', '120px', '120px', '200px', '120px'];
            const size = sizes[i % sizes.length];
            const height = heights[i % heights.length];
            return `
              <div style="
                grid-column: ${size};
                height: ${height};
                background: linear-gradient(135deg, #${Math.floor(Math.random()*16777215).toString(16)}, #${Math.floor(Math.random()*16777215).toString(16)});
                border-radius: 8px;
                display: flex;
                align-items: center;
                justify-content: center;
                color: white;
                font-size: 10px;
                cursor: pointer;
                transition: transform 0.2s;
              " onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
                Mood ${i + 1}
              </div>
            `;
          }).join('')}
        </div>
      `
    };
  }

  generateBuildingInfo() {
    return {
      title: 'Building Information',
      html: `
        <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 20px;">
          <div style="background: #2a2a2a; padding: 16px; border-radius: 8px;">
            <h4 style="color: #4a4af0; font-size: 14px; margin-bottom: 12px;">Key Details</h4>
            <div style="display: flex; flex-direction: column; gap: 8px;">
              <div><span style="color: #666;">Architect:</span> <span style="color: #fff;">Foster + Partners</span></div>
              <div><span style="color: #666;">Year:</span> <span style="color: #fff;">2023</span></div>
              <div><span style="color: #666;">Type:</span> <span style="color: #fff;">Commercial</span></div>
              <div><span style="color: #666;">Area:</span> <span style="color: #fff;">12,000 m²</span></div>
              <div><span style="color: #666;">Height:</span> <span style="color: #fff;">45m</span></div>
            </div>
          </div>
          <div style="background: #2a2a2a; padding: 16px; border-radius: 8px;">
            <h4 style="color: #4a4af0; font-size: 14px; margin-bottom: 12px;">Description</h4>
            <p style="color: #ccc; font-size: 13px; line-height: 1.6;">
              This innovative greenhouse structure combines sustainable design principles with modern architectural aesthetics. 
              The building features a steel frame with extensive glazing, optimized for natural light and energy efficiency. 
              The design incorporates passive cooling strategies and rainwater harvesting systems.
            </p>
          </div>
        </div>
      `
    };
  }

  generateLocationMap() {
    return {
      title: 'Location & Maps',
      html: `
        <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 16px;">
          <div style="background: #2a2a2a; padding: 16px; border-radius: 8px; height: 300px; display: flex; align-items: center; justify-content: center;">
            <div style="text-align: center; color: #666;">
              <svg width="64" height="64" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
              <div style="margin-top: 16px;">Interactive Map View</div>
              <div style="font-size: 12px; margin-top: 8px;">New York, USA</div>
            </div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 12px;">
            <div style="background: #2a2a2a; padding: 12px; border-radius: 8px;">
              <div style="color: #999; font-size: 12px; margin-bottom: 4px;">Coordinates</div>
              <div style="color: #fff; font-size: 14px;">40.7128° N, 74.0060° W</div>
            </div>
            <div style="background: #2a2a2a; padding: 12px; border-radius: 8px;">
              <div style="color: #999; font-size: 12px; margin-bottom: 4px;">Climate Zone</div>
              <div style="color: #fff; font-size: 14px;">Temperate</div>
            </div>
            <div style="background: #2a2a2a; padding: 12px; border-radius: 8px;">
              <div style="color: #999; font-size: 12px; margin-bottom: 4px;">Site Area</div>
              <div style="color: #fff; font-size: 14px;">5,000 m²</div>
            </div>
          </div>
        </div>
      `
    };
  }
}

// Initialize analyzer
window.aiContextAnalyzer = new AIContextAnalyzer();