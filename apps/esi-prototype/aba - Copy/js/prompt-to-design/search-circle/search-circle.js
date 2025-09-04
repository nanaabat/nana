// DOM Elements
const searchInput = document.getElementById('searchInput');
const actionChip = document.getElementById('actionChip');
const searchForm = document.getElementById('searchForm');
const searchBubble = document.getElementById('searchBubble');
const wordCounter = document.getElementById('wordCounter');
const trail = document.getElementById('trail');
const btnUpload = document.getElementById('btnUpload');
const imagePicker = document.getElementById('imagePicker');
const btnDictate = document.getElementById('btnDictate');
const btnVoiceMode = document.getElementById('btnVoiceMode');
const appRoot = document.getElementById('appRoot');
const searchWrapper = document.getElementById('searchWrapper');
const searchArea = document.getElementById('searchArea');
const toolChip = document.getElementById('toolChip');
const dropdown = document.getElementById('dropdownPanel');
const moreBtn = document.getElementById('moreBtn');
const column2 = document.getElementById('column2');
const modeItems = document.querySelectorAll('.mode-item');
const uploadedImagesContainer = document.getElementById('uploadedImagesContainer');
const uploadMoreBtn = document.getElementById('uploadMoreBtn');
const searchImagesInline = document.getElementById('searchImagesInline');
const modeBtns = document.querySelectorAll('.mode-btn');
const addPhotosBtn = document.getElementById('addPhotos');

// Word limits
const WORD_LIMIT_CIRCLE = 50; //FOR THE SEARCH BUBBLE

//mode state
let currentMode = 'design';
let searchMode = 'generate';
let chatMode = 'chat';

let uploadedImages = [];


window.searchInput = searchInput;
window.actionChip = actionChip;
window.searchForm = searchForm;
window.searchBubble = searchBubble;
window.wordCounter = wordCounter;
window.trail = trail;
window.btnUpload = btnUpload;
window.imagePicker = imagePicker;
window.btnDictate = btnDictate;
window.btnVoiceMode = btnVoiceMode;
window.appRoot = appRoot;
window.searchWrapper = searchWrapper;
window.searchArea = searchArea;
window.toolChip = toolChip;
window.dropdown = dropdown;
window.moreBtn = moreBtn;
window.column2 = column2;
window.modeItems = modeItems;
window.uploadedImagesContainer = uploadedImagesContainer;
window.uploadMoreBtn = uploadMoreBtn;
window.searchImagesInline = searchImagesInline;
window.modeBtns = modeBtns;
window.addPhotosBtn = addPhotosBtn;




// MODE BUTTONS FOR THE SEARCH CIRCLE 
modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        searchMode = btn.dataset.searchMode;
        updatePlaceholder();
    });
});

function updatePlaceholder() {
    const placeholders = {
        'generate': 'Make anything...',
        'search': 'Find anything...',
        'chat': 'Ask anything...'
    };
    searchInput.placeholder = placeholders[searchMode] || 'Make anything...';
}

function switchMode(mode) {
    if (mode !== 'design') return;
    currentMode = mode;
    modeItems.forEach(item => {
        const icon = item.querySelector('.mode-icon');
        const m = item.dataset.mode;
        if (m === mode) { icon.classList.add('active'); icon.classList.remove('inactive'); }
        else { icon.classList.remove('active'); icon.classList.add('inactive'); }
    });
}



// UPDATE ACTION BUTTON BASED ON INPUT
function updateActionButton() {
  const hasText = searchInput.value.trim().length > 0;
  const hasImages = uploadedImages.length > 0;
  const shouldShowAction = hasText || hasImages;
  const isDocked = searchWrapper.classList.contains('docked');

  if (isDocked) {
    trail.classList.remove('is-hidden');
    actionChip.classList.toggle('show', shouldShowAction);
  } else {
    actionChip.classList.toggle('show', shouldShowAction);
    trail.classList.toggle('is-hidden', shouldShowAction);
  }
}




// AUTO-RESIZE TEXTAREA AND EXPAND BUBBLE
// Event listeners
searchInput.addEventListener('input', () => {
  updateActionButton();
  updateWordCounter();
  enforceWordLimit();
  autoResizeTextarea();
});

// Better mobile focus handling
searchInput.addEventListener('focus', () => {
  if (window.innerWidth <= 480) {
    searchBubble.style.transform = 'scale(1.05)';
    setTimeout(() => {
      searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  }
});

searchInput.addEventListener('blur', () => {
  if (window.innerWidth <= 480) {
    searchBubble.style.transform = '';
  }
});

searchInput.addEventListener('keydown', (e) => {
  // Enter submits in circle mode, Shift+Enter for new line in docked mode
  if (e.key === 'Enter' && !e.shiftKey) {
    if (!searchWrapper.classList.contains('docked')) {
      e.preventDefault();
      searchForm.dispatchEvent(new Event('submit'));
    }
  }
});


function autoResizeTextarea() {
    searchInput.style.height = 'auto';
    searchInput.style.height = searchInput.scrollHeight + 'px';

    const lines = searchInput.value.split('\n').length;
    const hasLongText = searchInput.value.length > 30;
    searchBubble.classList.toggle('expanded', lines > 1 || hasLongText);

    if (window.innerWidth <= 480 && searchInput.value.length > 0) {
        searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function countWords(text) {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

function updateWordCounter() {
    const isDocked = searchWrapper.classList.contains('docked');
    const limit = isDocked ? WORD_LIMIT_DOCKED : WORD_LIMIT_CIRCLE;
    const words = countWords(searchInput.value);

    wordCounter.textContent = `${words}/${limit}`;
    wordCounter.classList.toggle('warning', words > limit * 0.8);
    wordCounter.classList.toggle('show', words > 0);

    autoResizeTextarea();
}

function enforceWordLimit() {
    const isDocked = searchWrapper.classList.contains('docked');
    const limit = isDocked ? WORD_LIMIT_DOCKED : WORD_LIMIT_CIRCLE;
    const words = searchInput.value.trim().split(/\s+/);

    if (words.length > limit) {
        searchInput.value = words.slice(0, limit).join(' ');
        updateWordCounter();
    }
}



//IMAGE UPLOAD HANDLING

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

