/* ===== File Upload Module ===== */

const FileUploadManager = {
  uploadedImages: [],
  maxFileSize: 10 * 1024 * 1024, // 10MB
  allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
  
  init() {
    this.attachEventListeners();
    this.setupDragAndDrop();
  },

  attachEventListeners() {
    // Main upload button
    const btnUpload = document.getElementById('btnUpload');
    const imagePicker = document.getElementById('imagePicker');
    const uploadMoreBtn = document.getElementById('uploadMoreBtn');
    const addPhotosBtn = document.getElementById('addPhotos');
    
    btnUpload?.addEventListener('click', () => imagePicker?.click());
    uploadMoreBtn?.addEventListener('click', () => imagePicker?.click());
    addPhotosBtn?.addEventListener('click', () => imagePicker?.click());
    
    imagePicker?.addEventListener('change', (e) => {
      if(e.target.files.length > 0) {
        this.handleFileUpload(e.target.files);
      }
    });
  },

  setupDragAndDrop() {
    const dropZones = [
      document.getElementById('searchWrapper'),
      document.getElementById('uploadedImagesContainer')
    ].filter(Boolean);
    
    dropZones.forEach(zone => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.style.opacity = '0.8';
        zone.classList.add('drag-over');
      });
      
      zone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        zone.style.opacity = '1';
        zone.classList.remove('drag-over');
      });
      
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.style.opacity = '1';
        zone.classList.remove('drag-over');
        
        if(e.dataTransfer.files.length > 0) {
          this.handleFileUpload(e.dataTransfer.files);
        }
      });
    });
  },

  handleFileUpload(files) {
    for(let file of files) {
      if(!this.validateFile(file)) continue;
      
      const reader = new FileReader();
      reader.onload = (e) => {
        this.uploadedImages.push({
          src: e.target.result,
          name: file.name,
          size: file.size,
          type: file.type,
          uploadedAt: new Date()
        });
        this.updateDisplay();
      };
      
      reader.onerror = () => {
        console.error('Failed to read file:', file.name);
        this.showError(`Failed to read file: ${file.name}`);
      };
      
      reader.readAsDataURL(file);
    }
  },

  validateFile(file) {
    // Check file type
    if(!this.allowedTypes.includes(file.type)) {
      this.showError(`Invalid file type: ${file.name}. Only images are allowed.`);
      return false;
    }
    
    // Check file size
    if(file.size > this.maxFileSize) {
      this.showError(`File too large: ${file.name}. Maximum size is 10MB.`);
      return false;
    }
    
    return true;
  },

  updateDisplay() {
    this.updateMainDisplay();
    this.updateInlineDisplay();
    this.updateActionButton();
  },

  updateMainDisplay() {
    const container = document.getElementById('uploadedImagesContainer');
    if(!container) return;
    
    // Clear existing thumbnails
    const existingThumbs = container.querySelectorAll('.uploaded-thumb');
    existingThumbs.forEach(t => t.remove());
    
    // Add new thumbnails
    this.uploadedImages.forEach((img, index) => {
      const thumb = this.createThumbnail(img, index);
      const uploadMoreBtn = document.getElementById('uploadMoreBtn');
      if(uploadMoreBtn) {
        container.insertBefore(thumb, uploadMoreBtn);
      } else {
        container.appendChild(thumb);
      }
    });
    
    // Update container visibility
    if(this.uploadedImages.length > 0) {
      container.classList.add('has-images');
    } else {
      container.classList.remove('has-images');
    }
  },

  updateInlineDisplay() {
    const inlineContainer = document.getElementById('searchImagesInline');
    if(!inlineContainer) return;
    
    inlineContainer.innerHTML = '';
    
    if(this.uploadedImages.length > 0) {
      inlineContainer.classList.add('has-images');
      
      this.uploadedImages.forEach((img, index) => {
        const thumb = document.createElement('div');
        thumb.className = 'search-image-thumb';
        thumb.innerHTML = `
          <img src="${img.src}" alt="${img.name}">
          <button class="search-image-remove" data-index="${index}">×</button>
        `;
        inlineContainer.appendChild(thumb);
      });
      
      // Attach remove handlers
      inlineContainer.querySelectorAll('.search-image-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const index = parseInt(btn.dataset.index);
          this.removeImage(index);
        });
      });
    } else {
      inlineContainer.classList.remove('has-images');
    }
  },

  createThumbnail(img, index) {
    const thumb = document.createElement('div');
    thumb.className = 'uploaded-thumb';
    thumb.innerHTML = `
      <img src="${img.src}" alt="${img.name}" title="${img.name}">
      <button class="remove-btn" data-index="${index}">×</button>
    `;
    
    // Add remove handler
    const removeBtn = thumb.querySelector('.remove-btn');
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.removeImage(index);
    });
    
    // Add click handler for preview
    thumb.addEventListener('click', () => {
      this.previewImage(img);
    });
    
    return thumb;
  },

  removeImage(index) {
    this.uploadedImages.splice(index, 1);
    this.updateDisplay();
  },

  clearAll() {
    this.uploadedImages = [];
    this.updateDisplay();
  },

  previewImage(img) {
    // Create preview modal
    const modal = document.createElement('div');
    modal.className = 'image-preview-modal';
    modal.innerHTML = `
      <div class="preview-content">
        <img src="${img.src}" alt="${img.name}">
        <div class="preview-info">
          <p>${img.name}</p>
          <p>${this.formatFileSize(img.size)}</p>
        </div>
        <button class="preview-close">×</button>
      </div>
    `;
    
    modal.addEventListener('click', (e) => {
      if(e.target === modal || e.target.classList.contains('preview-close')) {
        modal.remove();
      }
    });
    
    document.body.appendChild(modal);
  },

  formatFileSize(bytes) {
    if(bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  },

  updateActionButton() {
    const hasText = document.getElementById('searchInput')?.value.trim().length > 0;
    const hasImages = this.uploadedImages.length > 0;
    const shouldShowAction = hasText || hasImages;
    
    const actionChip = document.getElementById('actionChip');
    const trail = document.getElementById('trail');
    const searchWrapper = document.getElementById('searchWrapper');
    const isDocked = searchWrapper?.classList.contains('docked');
    
    if(isDocked) {
      trail?.classList.remove('is-hidden');
      actionChip?.classList.toggle('show', shouldShowAction);
    } else {
      actionChip?.classList.toggle('show', shouldShowAction);
      trail?.classList.toggle('is-hidden', shouldShowAction);
    }
  },

  showError(message) {
    // Simple error display - can be enhanced with toast notifications
    console.error(message);
    alert(message);
  },

  getUploadedImages() {
    return this.uploadedImages;
  },

  hasImages() {
    return this.uploadedImages.length > 0;
  }
};

// Export
window.FileUploadManager = FileUploadManager;
window.uploadedImages = FileUploadManager.uploadedImages;
window.updateUploadedImagesDisplay = () => FileUploadManager.updateDisplay();