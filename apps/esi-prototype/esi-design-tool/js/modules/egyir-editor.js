/* ===== Egyir Visual Editor Module ===== */

const EgyirEditor = {
  modal: null,
  canvas: null,
  elements: [],
  selectedElement: null,
  currentTool: 'select',
  zoomLevel: 100,
  
  tools: {
    select: { icon: '<path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/>', name: 'Select' },
    rect: { icon: '<rect x="3" y="3" width="18" height="18" rx="2"/>', name: 'Rectangle' },
    circle: { icon: '<circle cx="12" cy="12" r="10"/>', name: 'Circle' },
    text: { icon: '<path d="M3 7V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2M9 21h6M12 3v18"/>', name: 'Text' },
    line: { icon: '<line x1="5" y1="12" x2="19" y2="12"/>', name: 'Line' }
  },

  init() {
    this.createModal();
    this.setupTools();
    this.setupCanvas();
    this.attachEventListeners();
  },

  createModal() {
    this.modal = document.createElement('div');
    this.modal.className = 'egyir-modal';
    this.modal.innerHTML = `
      <div class="egyir-container">
        <div class="egyir-sidebar">
          <div class="egyir-tools" id="egyirTools"></div>
          <div class="egyir-divider"></div>
          <div class="egyir-layers">
            <h3>Layers</h3>
            <div id="egyirLayers"></div>
          </div>
        </div>
        
        <div class="egyir-main">
          <div class="egyir-header">
            <div class="egyir-title">
              <span>Egyir Editor</span>
              <span class="egyir-filename" id="egyirFilename">Untitled</span>
            </div>
            <div class="egyir-actions">
              <button class="egyir-btn" onclick="EgyirEditor.undo()">Undo</button>
              <button class="egyir-btn" onclick="EgyirEditor.redo()">Redo</button>
              <button class="egyir-btn primary" onclick="EgyirEditor.save()">Save</button>
            </div>
            <button class="egyir-close" onclick="EgyirEditor.close()">×</button>
          </div>
          
          <div class="egyir-canvas" id="egyirCanvas">
            <div class="egyir-viewport" id="egyirViewport">
              <div class="egyir-content" id="egyirContent"></div>
            </div>
          </div>
          
          <div class="egyir-zoom">
            <button class="egyir-zoom-btn" onclick="EgyirEditor.zoomOut()">−</button>
            <span class="egyir-zoom-level" id="egyirZoomLevel">100%</span>
            <button class="egyir-zoom-btn" onclick="EgyirEditor.zoomIn()">+</button>
            <button class="egyir-zoom-btn" onclick="EgyirEditor.zoomFit()">Fit</button>
          </div>
        </div>
      </div>
    `;
  },

  setupTools() {
    const toolsContainer = this.modal.querySelector('#egyirTools');
    
    Object.entries(this.tools).forEach(([key, tool]) => {
      const btn = document.createElement('button');
      btn.className = 'egyir-tool';
      btn.dataset.tool = key;
      btn.title = tool.name;
      if(key === 'select') btn.classList.add('active');
      
      btn.innerHTML = `
        <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          ${tool.icon}
        </svg>
      `;
      
      btn.addEventListener('click', () => this.selectTool(key));
      toolsContainer.appendChild(btn);
    });
  },

  setupCanvas() {
    this.canvas = this.modal.querySelector('#egyirContent');
    
    // Add default elements
    this.addElement({
      type: 'rect',
      x: 100,
      y: 100,
      width: 200,
      height: 150,
      content: 'Image Block'
    });
    
    this.addElement({
      type: 'rect',
      x: 400,
      y: 100,
      width: 300,
      height: 100,
      content: 'Text Element'
    });
    
    this.addElement({
      type: 'rect',
      x: 100,
      y: 300,
      width: 150,
      height: 150,
      content: 'Component'
    });
    
    this.renderElements();
  },

  attachEventListeners() {
    // Canvas click
    this.canvas?.addEventListener('click', (e) => {
      if(e.target === this.canvas) {
        this.deselectAll();
      }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if(!this.modal.classList.contains('active')) return;
      
      if(e.key === 'Delete' && this.selectedElement) {
        this.deleteElement(this.selectedElement);
      }
      if(e.ctrlKey && e.key === 'z') {
        e.preventDefault();
        this.undo();
      }
      if(e.ctrlKey && e.key === 'y') {
        e.preventDefault();
        this.redo();
      }
      if(e.ctrlKey && e.key === 's') {
        e.preventDefault();
        this.save();
      }
    });
  },

  selectTool(toolName) {
    this.currentTool = toolName;
    
    // Update UI
    this.modal.querySelectorAll('.egyir-tool').forEach(tool => {
      tool.classList.toggle('active', tool.dataset.tool === toolName);
    });
  },

  addElement(config) {
    const element = {
      id: `element-${Date.now()}`,
      type: config.type || 'rect',
      x: config.x || 100,
      y: config.y || 100,
      width: config.width || 200,
      height: config.height || 100,
      content: config.content || '',
      style: config.style || {}
    };
    
    this.elements.push(element);
    return element;
  },

  renderElements() {
    this.canvas.innerHTML = '';
    
    this.elements.forEach(element => {
      const el = document.createElement('div');
      el.className = 'egyir-element';
      el.id = element.id;
      el.style.left = element.x + 'px';
      el.style.top = element.y + 'px';
      el.style.width = element.width + 'px';
      el.style.height = element.height + 'px';
      
      if(element.content) {
        el.innerHTML = `<div style="color:#999;">${element.content}</div>`;
      }
      
      // Make draggable
      this.makeDraggable(el, element);
      
      // Selection
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectElement(element);
      });
      
      this.canvas.appendChild(el);
    });
    
    this.updateLayers();
  },

  makeDraggable(element, data) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    
    element.onmousedown = dragMouseDown;
    
    function dragMouseDown(e) {
      e = e || window.event;
      e.preventDefault();
      pos3 = e.clientX;
      pos4 = e.clientY;
      document.onmouseup = closeDragElement;
      document.onmousemove = elementDrag;
      element.classList.add('selected');
    }
    
    function elementDrag(e) {
      e = e || window.event;
      e.preventDefault();
      pos1 = pos3 - e.clientX;
      pos2 = pos4 - e.clientY;
      pos3 = e.clientX;
      pos4 = e.clientY;
      
      const newTop = element.offsetTop - pos2;
      const newLeft = element.offsetLeft - pos1;
      
      element.style.top = newTop + "px";
      element.style.left = newLeft + "px";
      
      // Update data
      data.x = newLeft;
      data.y = newTop;
    }
    
    function closeDragElement() {
      document.onmouseup = null;
      document.onmousemove = null;
    }
  },

  selectElement(element) {
    this.deselectAll();
    this.selectedElement = element;
    
    const el = document.getElementById(element.id);
    if(el) {
      el.classList.add('selected');
    }
  },

  deselectAll() {
    this.selectedElement = null;
    this.canvas.querySelectorAll('.egyir-element').forEach(el => {
      el.classList.remove('selected');
    });
  },

  deleteElement(element) {
    const index = this.elements.findIndex(el => el.id === element.id);
    if(index > -1) {
      this.elements.splice(index, 1);
      this.renderElements();
    }
  },

  updateLayers() {
    const layersContainer = this.modal.querySelector('#egyirLayers');
    layersContainer.innerHTML = '';
    
    this.elements.forEach(element => {
      const layer = document.createElement('div');
      layer.className = 'egyir-layer';
      layer.textContent = element.content || element.type;
      layer.onclick = () => this.selectElement(element);
      layersContainer.appendChild(layer);
    });
  },

  zoomIn() {
    this.zoomLevel = Math.min(200, this.zoomLevel + 10);
    this.updateZoom();
  },

  zoomOut() {
    this.zoomLevel = Math.max(25, this.zoomLevel - 10);
    this.updateZoom();
  },

  zoomFit() {
    this.zoomLevel = 100;
    this.updateZoom();
  },

  updateZoom() {
    const content = this.modal.querySelector('#egyirContent');
    content.style.transform = `scale(${this.zoomLevel / 100})`;
    
    const zoomDisplay = this.modal.querySelector('#egyirZoomLevel');
    zoomDisplay.textContent = `${this.zoomLevel}%`;
  },

  undo() {
    console.log('Undo action');
  },

  redo() {
    console.log('Redo action');
  },

  save() {
    const data = {
      elements: this.elements,
      timestamp: new Date().toISOString()
    };
    
    console.log('Saving:', data);
    
    // Show save confirmation
    const filename = prompt('Save as:', 'design.egyir');
    if(filename) {
      this.modal.querySelector('#egyirFilename').textContent = filename;
      alert('Design saved successfully!');
    }
  },

  open() {
    if(!this.modal) {
      this.init();
    }
    
    document.body.appendChild(this.modal);
    this.modal.classList.add('active');
  },

  close() {
    this.modal.classList.remove('active');
    setTimeout(() => {
      this.modal.remove();
    }, 300);
  }
};

// Export
window.EgyirEditor = EgyirEditor;
window.openEgyir = () => EgyirEditor.open();