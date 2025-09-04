// File upload handling - manages image uploads and display

let uploadedImages = [];
window.uploadedImages = uploadedImages;

function handleImageUpload(files) {
  for (let file of files) {
    if (!file.type.startsWith('image/')) continue;

    const reader = new FileReader();
    reader.onload = (e) => {
      uploadedImages.push({
        src: e.target.result,
        name: file.name
      });
      updateUploadedImagesDisplay();
    };
    reader.readAsDataURL(file);
  }
}

function updateUploadedImagesDisplay() {
  const uploadedImagesContainer = document.getElementById('uploadedImagesContainer');
  const uploadMoreBtn = document.getElementById('uploadMoreBtn');
  
  if (!uploadedImagesContainer) return;
  
  const existingThumbs = uploadedImagesContainer.querySelectorAll('.uploaded-thumb');
  existingThumbs.forEach(t => t.remove());

  uploadedImages.forEach((img, index) => {
    const thumb = document.createElement('div');
    thumb.className = 'uploaded-thumb';
    thumb.innerHTML = `
      <img src="${img.src}" alt="${img.name}">
      <button class="remove-btn" data-index="${index}">×</button>
    `;
    uploadedImagesContainer.insertBefore(thumb, uploadMoreBtn);
  });

  if (uploadedImages.length > 0) {
    uploadedImagesContainer.classList.add('has-images');
  } else {
    uploadedImagesContainer.classList.remove('has-images');
  }

  uploadedImagesContainer.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const index = parseInt(btn.dataset.index);
      uploadedImages.splice(index, 1);
      updateUploadedImagesDisplay();
      updateActionButton();
    });
  });

  updateInlineImages();
  updateActionButton();
}

function updateInlineImages() {
  const searchImagesInline = document.getElementById('searchImagesInline');
  if (!searchImagesInline) return;

  searchImagesInline.innerHTML = '';

  if (uploadedImages.length > 0) {
    searchImagesInline.classList.add('has-images');

    uploadedImages.forEach((img, index) => {
      const thumb = document.createElement('div');
      thumb.className = 'search-image-thumb';
      thumb.innerHTML = `
        <img src="${img.src}" alt="${img.name}">
        <button class="search-image-remove" data-index="${index}">×</button>
      `;
      searchImagesInline.appendChild(thumb);
    });

    searchImagesInline.querySelectorAll('.search-image-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const index = parseInt(btn.dataset.index);
        uploadedImages.splice(index, 1);
        updateUploadedImagesDisplay();
      });
    });
  } else {
    searchImagesInline.classList.remove('has-images');
  }
}

function updateActionButton() {
  const searchInput = document.getElementById('searchInput');
  const actionChip = document.getElementById('actionChip');
  const trail = document.getElementById('trail');
  const searchWrapper = document.getElementById('searchWrapper');
  
  if (!searchInput || !actionChip) return;
  
  const hasText = searchInput.value.trim().length > 0;
  const hasImages = uploadedImages.length > 0;
  const shouldShowAction = hasText || hasImages;
  const isDocked = searchWrapper?.classList.contains('docked');

  if (isDocked) {
    trail?.classList.remove('is-hidden');
    actionChip.classList.toggle('show', shouldShowAction);
  } else {
    actionChip.classList.toggle('show', shouldShowAction);
    trail?.classList.toggle('is-hidden', shouldShowAction);
  }
}

// Initialize upload event listeners
document.addEventListener('DOMContentLoaded', () => {
  const btnUpload = document.getElementById('btnUpload');
  const imagePicker = document.getElementById('imagePicker');
  const uploadMoreBtn = document.getElementById('uploadMoreBtn');
  const addPhotosBtn = document.getElementById('addPhotos');
  const searchWrapper = document.getElementById('searchWrapper');
  const uploadedImagesContainer = document.getElementById('uploadedImagesContainer');

  // Upload button handlers
  btnUpload?.addEventListener('click', () => imagePicker?.click());
  uploadMoreBtn?.addEventListener('click', () => imagePicker?.click());
  addPhotosBtn?.addEventListener('click', () => imagePicker?.click());

  imagePicker?.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleImageUpload(e.target.files);
    }
  });

  // Drag and drop
  const dropZones = [searchWrapper, uploadedImagesContainer].filter(Boolean);
  
  dropZones.forEach(zone => {
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.style.opacity = '0.8';
    });

    zone.addEventListener('dragleave', (e) => {
      e.preventDefault();
      zone.style.opacity = '1';
    });

    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.style.opacity = '1';
      if (e.dataTransfer.files.length > 0) {
        handleImageUpload(e.dataTransfer.files);
      }
    });
  });
});

// Export functions globally
window.updateUploadedImagesDisplay = updateUploadedImagesDisplay;
window.updateActionButton = updateActionButton;