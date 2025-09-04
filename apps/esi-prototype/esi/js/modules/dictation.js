// Dictation and voice functionality

let recognition = null;
let dictating = false;
let voiceOn = false;

// Initialize speech recognition
function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  
  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    
    recognition.onresult = (e) => {
      const searchInput = document.getElementById('searchInput');
      if (!searchInput) return;
      
      let transcript = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        transcript += e.results[i][0].transcript;
      }
      
      const needsSpace = searchInput.value.trim().length ? ' ' : '';
      searchInput.value = (searchInput.value + needsSpace + transcript).trim();
      
      if (typeof updateActionButton === 'function') updateActionButton();
      if (typeof updateWordCounter === 'function') updateWordCounter();
      if (typeof enforceWordLimit === 'function') enforceWordLimit();
      if (typeof autoResizeTextarea === 'function') autoResizeTextarea();
    };
    
    recognition.onend = () => {
      dictating = false;
      const btnDictate = document.getElementById('btnDictate');
      if (btnDictate) {
        btnDictate.classList.remove('toggled');
      }
    };
    
    return true;
  }
  
  return false;
}

function toggleDictation() {
  if (!recognition) return;
  
  const btnDictate = document.getElementById('btnDictate');
  
  if (dictating) {
    recognition.stop();
    dictating = false;
    btnDictate?.classList.remove('toggled');
  } else {
    recognition.start();
    dictating = true;
    btnDictate?.classList.add('toggled');
  }
}

function toggleVoiceMode() {
  voiceOn = !voiceOn;
  
  const btnVoiceMode = document.getElementById('btnVoiceMode');
  btnVoiceMode?.classList.toggle('toggled', voiceOn);
  
  if ('speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(voiceOn ? 'Voice mode on' : 'Voice mode off');
    speechSynthesis.speak(utterance);
  }
}

// Text area management
const WORD_LIMIT_CIRCLE = 50;
const WORD_LIMIT_DOCKED = 200;

function autoResizeTextarea() {
  const searchInput = document.getElementById('searchInput');
  const searchBubble = document.getElementById('searchBubble');
  
  if (!searchInput) return;
  
  searchInput.style.height = 'auto';
  searchInput.style.height = searchInput.scrollHeight + 'px';

  const lines = searchInput.value.split('\n').length;
  const hasLongText = searchInput.value.length > 30;
  searchBubble?.classList.toggle('expanded', lines > 1 || hasLongText);

  if (window.innerWidth <= 480 && searchInput.value.length > 0) {
    searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function countWords(text) {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

function updateWordCounter() {
  const searchInput = document.getElementById('searchInput');
  const wordCounter = document.getElementById('wordCounter');
  const searchWrapper = document.getElementById('searchWrapper');
  
  if (!searchInput || !wordCounter) return;
  
  const isDocked = searchWrapper?.classList.contains('docked');
  const limit = isDocked ? WORD_LIMIT_DOCKED : WORD_LIMIT_CIRCLE;
  const words = countWords(searchInput.value);

  wordCounter.textContent = `${words}/${limit}`;
  wordCounter.classList.toggle('warning', words > limit * 0.8);
  wordCounter.classList.toggle('show', words > 0);

  autoResizeTextarea();
}

function enforceWordLimit() {
  const searchInput = document.getElementById('searchInput');
  const searchWrapper = document.getElementById('searchWrapper');
  
  if (!searchInput) return;
  
  const isDocked = searchWrapper?.classList.contains('docked');
  const limit = isDocked ? WORD_LIMIT_DOCKED : WORD_LIMIT_CIRCLE;
  const words = searchInput.value.trim().split(/\s+/);

  if (words.length > limit) {
    searchInput.value = words.slice(0, limit).join(' ');
    updateWordCounter();
  }
}

// Initialize dictation event listeners
document.addEventListener('DOMContentLoaded', () => {
  const btnDictate = document.getElementById('btnDictate');
  const btnVoiceMode = document.getElementById('btnVoiceMode');
  const searchInput = document.getElementById('searchInput');
  const searchForm = document.getElementById('searchForm');
  const searchWrapper = document.getElementById('searchWrapper');
  const actionChip = document.getElementById('actionChip');
  
  // Initialize speech recognition
  const speechAvailable = initSpeechRecognition();
  
  if (!speechAvailable && btnDictate) {
    btnDictate.disabled = true;
    btnDictate.title = 'Dictation not supported';
    btnDictate.style.opacity = '0.5';
  }
  
  // Dictation button
  btnDictate?.addEventListener('click', toggleDictation);
  
  // Voice mode button
  btnVoiceMode?.addEventListener('click', toggleVoiceMode);
  
  // Text input listeners
  searchInput?.addEventListener('input', () => {
    updateActionButton();
    updateWordCounter();
    enforceWordLimit();
    autoResizeTextarea();
  });
  
  // Better mobile focus handling
  searchInput?.addEventListener('focus', () => {
    const searchBubble = document.getElementById('searchBubble');
    if (window.innerWidth <= 480 && searchBubble) {
      searchBubble.style.transform = 'scale(1.05)';
      setTimeout(() => {
        searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  });
  
  searchInput?.addEventListener('blur', () => {
    const searchBubble = document.getElementById('searchBubble');
    if (window.innerWidth <= 480 && searchBubble) {
      searchBubble.style.transform = '';
    }
  });
  
  // Keyboard handling
  searchInput?.addEventListener('keydown', (e) => {
    // Enter submits in circle mode, Shift+Enter for new line in docked mode
    if (e.key === 'Enter' && !e.shiftKey) {
      if (!searchWrapper?.classList.contains('docked')) {
        e.preventDefault();
        searchForm?.dispatchEvent(new Event('submit'));
      }
    }
  });
  
  // Form submission
  searchForm?.addEventListener('submit', e => {
    e.preventDefault();
    launchGeneration();
  });
  
  actionChip?.addEventListener('click', e => {
    e.preventDefault();
    launchGeneration();
  });
});

// Main launch function
function launchGeneration() {
  const searchInput = document.getElementById('searchInput');
  const uploadedImages = window.uploadedImages || [];
  const query = searchInput?.value.trim();
  const hasImages = uploadedImages.length > 0;

  if (!query && !hasImages) return;

  const searchMode = getSearchMode();
  
  if (searchMode === 'generate') {
    if (typeof launchGenerateLayout === 'function') launchGenerateLayout(query);
  } else if (searchMode === 'search') {
    if (typeof launchSearchLayout === 'function') launchSearchLayout(query);
  } else if (searchMode === 'agent') {
    if (typeof launchAgentLayout === 'function') launchAgentLayout(query);
  }
}

function getSearchMode() {
  const activeBtn = document.querySelector('.mode-btn.active');
  return activeBtn?.dataset.searchMode || 'generate';
}

// Mode management
function updatePlaceholder() {
  const searchInput = document.getElementById('searchInput');
  const searchMode = getSearchMode();
  
  const placeholders = {
    'generate': 'Make anything...',
    'search': 'Find anything...',
    'agent': 'Ask anything...'
  };
  
  if (searchInput) {
    searchInput.placeholder = placeholders[searchMode] || 'Make anything...';
  }
}

// Mode selector functionality
document.addEventListener('DOMContentLoaded', () => {
  const modeBtns = document.querySelectorAll('.mode-btn');
  
  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      updatePlaceholder();
    });
  });
  
  updatePlaceholder();
});

// Export functions globally
window.autoResizeTextarea = autoResizeTextarea;
window.updateWordCounter = updateWordCounter;
window.enforceWordLimit = enforceWordLimit;