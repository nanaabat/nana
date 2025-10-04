class AttachmentManager {
  constructor() {
    this.attachments = [];
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.createAttachmentContainer();
  }

  // enhanced-bubble-ui.js
  createAttachmentContainer() {
    // The big circle wrapper
    const searchCircle = document.getElementById('searchCircle');
    if (!searchCircle) return;

    // If a container already exists, do nothing
    if (document.getElementById('attachmentContainer')) return;

    const container = document.createElement('div');
    container.className = 'attachment-container'; // uses existing styles
    container.id = 'attachmentContainer';

    // Insert AFTER the circle, so it is visually outside the search bar
    searchCircle.parentNode.insertBefore(container, searchCircle.nextSibling);
  }


  setupEventListeners() {
    // Camera/Upload button
    const btnUpload = document.getElementById('btnUpload');
    const imagePicker = document.getElementById('imagePicker');

    btnUpload?.addEventListener('click', () => {
      imagePicker?.click();
    });

    imagePicker?.addEventListener('change', (e) => {
      this.handleFiles(e.target.files);
    });

    // Plus button attachments
    const addPhotosBtn = document.getElementById('addPhotos');
    addPhotosBtn?.addEventListener('click', () => {
      imagePicker?.click();
    });

    // Drag and drop
    this.setupDragAndDrop();
  }

  setupDragAndDrop() {
    const searchBubble = document.getElementById('searchBubble');
    if (!searchBubble) return;

    searchBubble.addEventListener('dragover', (e) => {
      e.preventDefault();
      searchBubble.style.background = 'rgba(74, 74, 240, 0.1)';
    });

    searchBubble.addEventListener('dragleave', () => {
      searchBubble.style.background = '';
    });

    searchBubble.addEventListener('drop', (e) => {
      e.preventDefault();
      searchBubble.style.background = '';
      this.handleFiles(e.dataTransfer.files);
    });
  }

  handleFiles(files) {
    const container = document.getElementById('attachmentContainer');
    if (!container) return;

    Array.from(files).forEach(file => {
      // Skip video files
      if (file.type.startsWith('video/')) {
        alert('Video files are not supported');
        return;
      }

      const reader = new FileReader();

      if (file.type.startsWith('image/')) {
        reader.onload = (e) => {
          this.addImageAttachment(e.target.result, file.name);
        };
        reader.readAsDataURL(file);
      } else {
        // Handle documents
        this.addDocumentAttachment(file);
      }
    });
  }

  addImageAttachment(src, name) {
    const container = document.getElementById('attachmentContainer');
    const id = Date.now() + Math.random();

    const attachment = {
      id,
      type: 'image',
      src,
      name
    };

    this.attachments.push(attachment);

    const element = document.createElement('div');
    element.className = 'attachment-item image';
    element.dataset.id = id;
    element.innerHTML = `
          <img src="${src}" alt="${name}">
          <button class="attachment-remove" onclick="attachmentManager.remove(${id})">×</button>
        `;

    element.addEventListener('click', (e) => {
      if (!e.target.classList.contains('attachment-remove')) {
        this.preview(src);
      }
    });

    container.appendChild(element);
    container.classList.add('has-attachments');
    this.updateActionButton();
  }

  addDocumentAttachment(file) {
    const container = document.getElementById('attachmentContainer');
    const id = Date.now() + Math.random();

    const attachment = {
      id,
      type: 'document',
      file,
      name: file.name,
      size: this.formatFileSize(file.size)
    };

    this.attachments.push(attachment);

    const extension = file.name.split('.').pop().toLowerCase();
    const element = document.createElement('div');
    element.className = 'attachment-item document';
    element.dataset.id = id;
    element.innerHTML = `
          <div class="document-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#999" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
            </svg>
          </div>
          <div class="document-info">
            <div class="document-name">${file.name}</div>
            <div class="document-size">${attachment.size}</div>
          </div>
          <span class="file-badge ${extension}">${extension}</span>
          <button class="attachment-remove" onclick="attachmentManager.remove(${id})">×</button>
        `;

    container.appendChild(element);
    container.classList.add('has-attachments');
    this.updateActionButton();
  }

  remove(id) {
    this.attachments = this.attachments.filter(a => a.id !== id);
    const element = document.querySelector(`[data-id="${id}"]`);
    element?.remove();

    const container = document.getElementById('attachmentContainer');
    if (this.attachments.length === 0) {
      container?.classList.remove('has-attachments');
    }
    this.updateActionButton();
  }

  preview(src) {
    const modal = document.getElementById('attachmentPreviewModal');
    const img = document.getElementById('previewImage');
    if (modal && img) {
      img.src = src;
      modal.classList.add('active');
    }
  }

  formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return Math.round(bytes / 1024) + ' KB';
    return Math.round(bytes / 1048576 * 10) / 10 + ' MB';
  }

  u// enhanced-bubble-ui.js
  updateActionButton() {
    const actionChip = document.getElementById('actionChip');
    const searchInput = document.getElementById('searchInput');
    const hasText = searchInput?.value.trim().length > 0;

    const container = document.getElementById('attachmentContainer');
    const hasAttachments = !!container && container.classList.contains('has-attachments');

    if (actionChip) {
      if (hasText || hasAttachments) actionChip.classList.add('show');
      else actionChip.classList.remove('show');
    }
  }

}

// Voice Mode Manager
class VoiceManager {
  constructor() {
    this.voiceMode = false;
    this.recognition = null;
    this.synthesis = window.speechSynthesis;
    this.init();
  }

  init() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US';

      this.recognition.onresult = (event) => {
        this.handleSpeechResult(event);
      };

      this.recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        this.stopVoiceMode();
      };
    }

    this.setupEventListeners();
  }

  setupEventListeners() {
    const btnVoiceMode = document.getElementById('btnVoiceMode');
    const btnDictate = document.getElementById('btnDictate');

    btnVoiceMode?.addEventListener('click', () => {
      this.toggleVoiceMode();
    });

    btnDictate?.addEventListener('click', () => {
      this.toggleDictation();
    });
  }

  toggleVoiceMode() {
    const btn = document.getElementById('btnVoiceMode');
    const indicator = document.getElementById('voiceIndicator');

    if (this.voiceMode) {
      this.stopVoiceMode();
    } else {
      this.startVoiceMode();
    }
  }

  startVoiceMode() {
    if (!this.recognition) {
      alert('Voice mode is not supported in your browser');
      return;
    }

    this.voiceMode = true;
    const btn = document.getElementById('btnVoiceMode');
    const indicator = document.getElementById('voiceIndicator');

    btn?.classList.add('active');
    indicator?.classList.add('active');

    this.recognition.start();
    this.speak('Voice mode activated. Start speaking...');
  }

  stopVoiceMode() {
    this.voiceMode = false;
    const btn = document.getElementById('btnVoiceMode');
    const indicator = document.getElementById('voiceIndicator');

    btn?.classList.remove('active');
    indicator?.classList.remove('active');

    if (this.recognition) {
      this.recognition.stop();
    }

    this.speak('Voice mode deactivated');
  }

  toggleDictation() {
    const btn = document.getElementById('btnDictate');

    if (btn?.classList.contains('recording')) {
      this.stopDictation();
    } else {
      this.startDictation();
    }
  }

  startDictation() {
    if (!this.recognition) {
      alert('Dictation is not supported in your browser');
      return;
    }

    const btn = document.getElementById('btnDictate');
    btn?.classList.add('recording');

    // Add recording indicator
    const indicator = document.createElement('div');
    indicator.className = 'dictation-indicator';
    btn?.appendChild(indicator);

    this.recognition.start();
  }

  stopDictation() {
    const btn = document.getElementById('btnDictate');
    btn?.classList.remove('recording');

    // Remove recording indicator
    const indicator = btn?.querySelector('.dictation-indicator');
    indicator?.remove();

    if (this.recognition) {
      this.recognition.stop();
    }
  }

  handleSpeechResult(event) {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;

    let transcript = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }

    // Add to search input
    if (searchInput.value && !searchInput.value.endsWith(' ')) {
      searchInput.value += ' ';
    }
    searchInput.value += transcript;

    // Update UI
    window.updateCircleSize?.();
    window.updateActionButton?.();
  }

  speak(text) {
    if (this.synthesis) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 0.8;
      this.synthesis.speak(utterance);
    }
  }
}

// Initialize managers
let attachmentManager, voiceManager;

document.addEventListener('DOMContentLoaded', () => {
  attachmentManager = new AttachmentManager();
  voiceManager = new VoiceManager();

  // Make globally accessible
  window.attachmentManager = attachmentManager;
  window.voiceManager = voiceManager;
});

// Preview functions
function closePreview() {
  const modal = document.getElementById('attachmentPreviewModal');
  modal?.classList.remove('active');
}

// Close preview on escape or click outside
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closePreview();
  }
});

document.getElementById('attachmentPreviewModal')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) {
    closePreview();
  }
});