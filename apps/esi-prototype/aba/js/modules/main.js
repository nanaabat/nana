



// Launch different layouts based on mode
function launchGeneration() {
    const query = searchInput.value.trim();
    const hasImages = uploadedImages.length > 0;

    if (!query && !hasImages) return;

    if (searchMode === 'generate') {
        launchGenerateLayout(query);
    } else if (searchMode === 'search') {
        launchSearchLayout(query);
    } else if (searchMode === 'agent') {
        launchAgentLayout(query);
    }
}

function launchSearchLayout(query) {
    // Add to search history
    if (query) {
        addToSearchHistory(query);
    }

    // Clear input
    searchInput.value = '';
    searchInput.style.height = 'auto';
    uploadedImages = [];
    updateUploadedImagesDisplay();
    updateWordCounter();

    // Switch layout classes
    appRoot.classList.add('layout--search');
    appRoot.classList.remove('layout--design', 'layout--agent');

    // Move search wrapper to search area and dock it
    const searchAreaSearch = document.getElementById('searchAreaSearch');
    if (searchAreaSearch && searchWrapper) {
        searchWrapper.classList.add('docked');
        searchAreaSearch.insertBefore(searchWrapper, searchAreaSearch.firstChild);

        // Update the search input to use the docked textarea
        const dockedInput = document.getElementById('searchQueryDocked');
        if (dockedInput) {
            dockedInput.value = query || '';
        }
    }

    // Update search history display
    updateSearchHistoryDisplay();

    // Initialize the search with AI analysis
    if (query) {
        initializeSearchWithAI(query);
    }
}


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

searchForm.addEventListener('submit', e => {
    e.preventDefault();
    launchGeneration();
});

actionChip.addEventListener('click', e => {
    e.preventDefault();
    launchGeneration();
});

// Upload handlers
btnUpload.addEventListener('click', () => imagePicker.click());
uploadMoreBtn.addEventListener('click', () => imagePicker.click());
addPhotosBtn?.addEventListener('click', () => imagePicker.click());

imagePicker.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleImageUpload(e.target.files);
    }
});

// Drag and drop
const dropZones = [searchWrapper, uploadedImagesContainer];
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


// Dictation
let recognition = null, dictating = false;
const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Ctor) {
    recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.onresult = e => {
        let t = '';
        for (let i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript;
        const needsSpace = searchInput.value.trim().length ? ' ' : '';
        searchInput.value = (searchInput.value + needsSpace + t).trim();
        updateActionButton();
        updateWordCounter();
        enforceWordLimit();
        autoResizeTextarea();
    };
    recognition.onend = () => { dictating = false; btnDictate.classList.remove('toggled'); };
} else {
    btnDictate.disabled = true;
    btnDictate.title = 'Dictation not supported';
    btnDictate.style.opacity = .5;
}

btnDictate.addEventListener('click', () => {
    if (!recognition) return;
    if (dictating) { recognition.stop(); dictating = false; btnDictate.classList.remove('toggled'); }
    else { recognition.start(); dictating = true; btnDictate.classList.add('toggled'); }
});

// Voice mode
let voiceOn = false;
btnVoiceMode.addEventListener('click', () => {
    voiceOn = !voiceOn;
    btnVoiceMode.classList.toggle('toggled', voiceOn);
    if ('speechSynthesis' in window) {
        speechSynthesis.speak(new SpeechSynthesisUtterance(voiceOn ? 'Voice mode on' : 'Voice mode off'));
    }
});

// Mode switching
modeItems.forEach(item => {
    item.addEventListener('click', () => { if (item.dataset.mode === 'design') switchMode('design'); });
});

// Form submission
searchForm.addEventListener('submit', e => {
    e.preventDefault();
    if (currentMode === 'design') { launchGeneration(); }
});

actionChip.addEventListener('click', e => {
    e.preventDefault();
    if (currentMode === 'design') { launchGeneration(); }
});

// Dropdown
toolChip.addEventListener('click', () => { if (currentMode === 'design') dropdown.classList.toggle('hidden'); });
moreBtn.addEventListener('click', () => { if (currentMode === 'design') column2.style.display = column2.style.display === 'none' ? 'flex' : 'none'; });
document.addEventListener('click', e => { if (!e.target.closest('#toolChip') && !e.target.closest('#dropdownPanel')) dropdown.classList.add('hidden'); });

// Scroll listener
imageScroll.addEventListener('scroll', updateCurrentImage);

// Smooth scroll
imageScroll.addEventListener('wheel', e => {
    e.preventDefault();
    const isPortrait = window.innerHeight > window.innerWidth;
    if (isPortrait && columns === 1) {
        const scrollAmount = e.deltaY > 0 ? imageScroll.clientHeight : -imageScroll.clientHeight;
        imageScroll.scrollBy({ top: scrollAmount, behavior: 'smooth' });
    } else {
        imageScroll.scrollBy({ top: e.deltaY, behavior: 'smooth' });
    }
}, { passive: false });

// Keyboard navigation
document.addEventListener('keydown', e => {
    if (!appRoot.classList.contains('layout--design')) return;
    const isPortrait = window.innerHeight > window.innerWidth;

    if (e.key === 'Escape') {
        dropdown.classList.add('hidden');
        if (activeContextOption) {
            hideContextInfo();
        } else {
            backToSearch();
        }
    }

    if (e.key === 'ArrowDown') {
        if (isPortrait && columns === 1) {
            imageScroll.scrollBy({ top: imageScroll.clientHeight, behavior: 'smooth' });
        } else {
            imageScroll.scrollBy({ top: 200, behavior: 'smooth' });
        }
    }

    if (e.key === 'ArrowUp') {
        if (isPortrait && columns === 1) {
            imageScroll.scrollBy({ top: -imageScroll.clientHeight, behavior: 'smooth' });
        } else {
            imageScroll.scrollBy({ top: -200, behavior: 'smooth' });
        }
    }

    if (e.key === '[') { setColumns(columns - 1); fillGrid(); }
    if (e.key === ']') { setColumns(columns + 1); fillGrid(); }
});


// Agent input
const agentInput = document.getElementById('agentInput');
const agentSend = document.getElementById('agentSend');

agentInput?.addEventListener('input', () => {
    agentInput.style.height = 'auto';
    agentInput.style.height = agentInput.scrollHeight + 'px';
    agentSend.disabled = !agentInput.value.trim();
});

agentInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (agentInput.value.trim()) {
            sendAgentMessage(agentInput.value);
        }
    }
});

agentSend?.addEventListener('click', () => {
    if (agentInput.value.trim()) {
        sendAgentMessage(agentInput.value);
    }
});

// Filter options in search
document.querySelectorAll('.filter-option').forEach(filter => {
    filter.addEventListener('click', () => {
        filter.classList.toggle('active');
    });
});


// Tools dropdown
toolChip.addEventListener('click', () => dropdown.classList.toggle('hidden'));
moreBtn.addEventListener('click', () => column2.style.display = column2.style.display === 'none' ? 'flex' : 'none');
document.addEventListener('click', e => {
    if (!e.target.closest('#toolChip') && !e.target.closest('#dropdownPanel'))
        dropdown.classList.add('hidden');
});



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

const imageGrid = document.getElementById('imageGrid');
const imageScroll = document.getElementById('imageScroll');
const colMinus = document.getElementById('colMinus');
const colPlus = document.getElementById('colPlus');
const optEdit = document.getElementById('optEdit');
const contextOptionBar = document.getElementById('contextOptionBar');

let currentMode = 'design';
let searchMode = 'generate';
let columns = 1;
let currentImageIndex = 0;
let uploadedImages = [];
let historyItems = [];
let activeContextOption = null;

// Word limits
const WORD_LIMIT_CIRCLE = 50;
const WORD_LIMIT_DOCKED = 200;

// Mock data with AI-generated context
const mockImages = [];
for (let i = 0; i < 14; i++) {
  mockImages.push({
    text: i === 0 ? 'Greenhouse on a cliff – Modern glass structure' : `Generated image ${i + 1} – greenhouse variant`,
    contextOptions: null
  });
}



