// Dictation Module - Handles voice input and speech recognition
class DictationModule {
  constructor() {
    this.recognition = null;
    this.dictating = false;
    this.voiceMode = false;
    this.synthesis = window.speechSynthesis;
    this.init();
  }
  
  init() {
    // Check for speech recognition support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.setupRecognition();
      this.setupEventListeners();
    } else {
      this.disableDictation();
    }
  }
  
  setupRecognition() {
    if (!this.recognition) return;
    
    this.recognition.lang = 'en-US';
    this.recognition.interimResults = true;
    this.recognition.continuous = false;
    this.recognition.maxAlternatives = 1;
    
    // Handle recognition results
    this.recognition.onresult = (event) => {
      let transcript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      
      this.appendToInput(transcript);
    };
    
    // Handle recognition end
    this.recognition.onend = () => {
      this.dictating = false;
      this.updateDictateButton();
    };
    
    // Handle errors
    this.recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      this.handleRecognitionError(event.error);
      this.dictating = false;
      this.updateDictateButton();
    };
    
    // Handle no speech detected
    this.recognition.onnomatch = () => {
      console.log('No speech was detected');
      this.showNotification('No speech detected. Please try again.');
    };
    
    // Handle audio start
    this.recognition.onaudiostart = () => {
      this.showNotification('Listening...');
    };
  }
  
  setupEventListeners() {
    const btnDictate = document.getElementById('btnDictate');
    const btnVoiceMode = document.getElementById('btnVoiceMode');
    
    if (btnDictate) {
      btnDictate.addEventListener('click', () => this.toggleDictation());
    }
    
    if (btnVoiceMode) {
      btnVoiceMode.addEventListener('click', () => this.toggleVoiceMode());
    }
  }
  
  toggleDictation() {
    if (!this.recognition) {
      this.showNotification('Speech recognition not supported in your browser');
      return;
    }
    
    if (this.dictating) {
      this.stopDictation();
    } else {
      this.startDictation();
    }
  }
  
  startDictation() {
    if (!this.recognition || this.dictating) return;
    
    try {
      this.recognition.start();
      this.dictating = true;
      this.updateDictateButton();
      
      // Auto-stop after 30 seconds to prevent timeout
      this.dictationTimeout = setTimeout(() => {
        if (this.dictating) {
          this.stopDictation();
          this.showNotification('Dictation stopped after 30 seconds');
        }
      }, 30000);
      
    } catch (error) {
      console.error('Failed to start dictation:', error);
      this.showNotification('Failed to start dictation. Please try again.');
      this.dictating = false;
      this.updateDictateButton();
    }
  }
  
  stopDictation() {
    if (!this.recognition || !this.dictating) return;
    
    try {
      this.recognition.stop();
      this.dictating = false;
      this.updateDictateButton();
      
      // Clear timeout
      if (this.dictationTimeout) {
        clearTimeout(this.dictationTimeout);
        this.dictationTimeout = null;
      }
      
    } catch (error) {
      console.error('Failed to stop dictation:', error);
    }
  }
  
  appendToInput(text) {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;
    
    // Add space if there's existing text
    const needsSpace = searchInput.value.trim().length > 0 ? ' ' : '';
    searchInput.value = (searchInput.value + needsSpace + text).trim();
    
    // Update UI
    window.ESI?.updateActionButton();
    window.ESI?.updateWordCounter();
    window.ESI?.autoResizeTextarea();
    
    // Enforce word limit
    const searchWrapper = document.getElementById('searchWrapper');
    const isDocked = searchWrapper?.classList.contains('docked');
    const limit = isDocked ? window.ESI?.config?.WORD_LIMIT_DOCKED : window.ESI?.config?.WORD_LIMIT_CIRCLE;
    
    if (limit) {
      const words = searchInput.value.trim().split(/\s+/);
      if (words.length > limit) {
        searchInput.value = words.slice(0, limit).join(' ');
        window.ESI?.updateWordCounter();
        this.showNotification(`Word limit reached (${limit} words)`);
      }
    }
  }
  
  toggleVoiceMode() {
    this.voiceMode = !this.voiceMode;
    this.updateVoiceModeButton();
    
    if (this.synthesis) {
      const message = this.voiceMode ? 'Voice mode activated' : 'Voice mode deactivated';
      this.speak(message);
    }
    
    if (this.voiceMode) {
      this.enableVoiceCommands();
    } else {
      this.disableVoiceCommands();
    }
  }
  
  enableVoiceCommands() {
    if (!this.recognition) return;
    
    // Set up continuous listening for voice commands
    this.recognition.continuous = true;
    
    // Override onresult for command processing
    const originalOnResult = this.recognition.onresult;
    this.recognition.onresult = (event) => {
      let transcript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript = event.results[i][0].transcript.toLowerCase();
          this.processVoiceCommand(transcript);
        }
      }
    };
    
    // Start listening
    try {
      this.recognition.start();
      this.showNotification('Voice commands active. Say "help" for commands.');
    } catch (error) {
      console.error('Failed to enable voice commands:', error);
    }
  }
  
  disableVoiceCommands() {
    if (!this.recognition) return;
    
    // Reset to normal mode
    this.recognition.continuous = false;
    
    // Stop if running
    if (this.dictating) {
      this.stopDictation();
    }
  }
  
  processVoiceCommand(command) {
    const commands = {
      'generate': () => this.executeGenerate(),
      'search': () => this.switchToSearch(),
      'agent': () => this.switchToAgent(),
      'clear': () => this.clearInput(),
      'upload': () => this.triggerUpload(),
      'help': () => this.showVoiceHelp(),
      'stop': () => this.toggleVoiceMode(),
      'enhance': () => this.enhanceCurrentImage(),
      'download': () => this.downloadCurrentImage(),
      'next': () => this.nextImage(),
      'previous': () => this.previousImage(),
      'back': () => window.ESI?.backToMain()
    };
    
    // Find matching command
    for (let [key, action] of Object.entries(commands)) {
      if (command.includes(key)) {
        action();
        this.speak(`Executing ${key}`);
        break;
      }
    }
  }
  
  executeGenerate() {
    const searchForm = document.getElementById('searchForm');
    if (searchForm) {
      searchForm.dispatchEvent(new Event('submit'));
    }
  }
  
  switchToSearch() {
    const searchModeBtn = document.querySelector('[data-search-mode="search"]');
    if (searchModeBtn) {
      searchModeBtn.click();
      this.speak('Switched to search mode');
    }
  }
  
  switchToAgent() {
    const agentModeBtn = document.querySelector('[data-search-mode="agent"]');
    if (agentModeBtn) {
      agentModeBtn.click();
      this.speak('Switched to agent mode');
    }
  }
  
  clearInput() {
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.value = '';
      window.ESI?.updateActionButton();
      window.ESI?.updateWordCounter();
      window.ESI?.autoResizeTextarea();
      this.speak('Input cleared');
    }
  }
  
  triggerUpload() {
    const imagePicker = document.getElementById('imagePicker');
    if (imagePicker) {
      imagePicker.click();
      this.speak('Opening file picker');
    }
  }
  
  showVoiceHelp() {
    const helpText = `Voice commands available:
    - Generate: Submit current input
    - Search: Switch to search mode
    - Agent: Switch to agent mode
    - Clear: Clear input field
    - Upload: Open image uploader
    - Next: Next image
    - Previous: Previous image
    - Enhance: Enhance current image
    - Download: Download current image
    - Back: Return to main screen
    - Stop: Disable voice mode
    - Help: Show this help`;
    
    this.speak('Voice commands: generate, search, agent, clear, upload, next, previous, enhance, download, back, stop');
    console.log(helpText);
  }
  
  enhanceCurrentImage() {
    const enhanceBtn = document.getElementById('optEnhance');
    if (enhanceBtn) {
      enhanceBtn.click();
      this.speak('Enhancing image');
    }
  }
  
  downloadCurrentImage() {
    const downloadBtn = document.getElementById('optDownload');
    if (downloadBtn) {
      downloadBtn.click();
      this.speak('Downloading image');
    }
  }
  
  nextImage() {
    const imageScroll = document.getElementById('imageScroll');
    if (imageScroll) {
      imageScroll.scrollBy({ top: imageScroll.clientHeight, behavior: 'smooth' });
      this.speak('Next image');
    }
  }
  
  previousImage() {
    const imageScroll = document.getElementById('imageScroll');
    if (imageScroll) {
      imageScroll.scrollBy({ top: -imageScroll.clientHeight, behavior: 'smooth' });
      this.speak('Previous image');
    }
  }
  
  speak(text) {
    if (!this.synthesis || !this.voiceMode) return;
    
    // Cancel any ongoing speech
    this.synthesis.cancel();
    
    // Create utterance
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 0.8;
    
    // Select voice (prefer female voice if available)
    const voices = this.synthesis.getVoices();
    const preferredVoice = voices.find(voice => 
      voice.lang.startsWith('en') && voice.name.includes('Female')
    ) || voices.find(voice => voice.lang.startsWith('en')) || voices[0];
    
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }
    
    // Speak
    this.synthesis.speak(utterance);
  }
  
  updateDictateButton() {
    const btnDictate = document.getElementById('btnDictate');
    if (!btnDictate) return;
    
    if (this.dictating) {
      btnDictate.classList.add('toggled');
      btnDictate.style.background = '#ff4444';
    } else {
      btnDictate.classList.remove('toggled');
      btnDictate.style.background = '';
    }
  }
  
  updateVoiceModeButton() {
    const btnVoiceMode = document.getElementById('btnVoiceMode');
    if (!btnVoiceMode) return;
    
    if (this.voiceMode) {
      btnVoiceMode.classList.add('toggled');
      btnVoiceMode.style.background = '#4a4af0';
    } else {
      btnVoiceMode.classList.remove('toggled');
      btnVoiceMode.style.background = '';
    }
  }
  
  disableDictation() {
    const btnDictate = document.getElementById('btnDictate');
    if (btnDictate) {
      btnDictate.disabled = true;
      btnDictate.title = 'Speech recognition not supported in your browser';
      btnDictate.style.opacity = '0.5';
    }
  }
  
  showNotification(message) {
    // Create a temporary notification
    const notification = document.createElement('div');
    notification.className = 'dictation-notification';
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0,0,0,0.8);
      color: white;
      padding: 10px 20px;
      border-radius: 20px;
      font-size: 14px;
      z-index: 10000;
      animation: fadeInOut 3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Remove after animation
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }
  
  handleRecognitionError(error) {
    const errorMessages = {
      'no-speech': 'No speech detected. Please try again.',
      'audio-capture': 'No microphone found. Please check your settings.',
      'not-allowed': 'Microphone access denied. Please allow access and try again.',
      'network': 'Network error. Please check your connection.',
      'aborted': 'Speech recognition aborted.',
      'service-not-allowed': 'Speech recognition service not allowed.',
      'bad-grammar': 'Speech recognition grammar error.'
    };
    
    const message = errorMessages[error] || `Speech recognition error: ${error}`;
    this.showNotification(message);
    
    // Disable dictation if permission denied
    if (error === 'not-allowed') {
      this.disableDictation();
    }
  }
}

// Add animation styles for notifications
const style = document.createElement('style');
style.textContent = `
  @keyframes fadeInOut {
    0% { opacity: 0; transform: translateX(-50%) translateY(10px); }
    20% { opacity: 1; transform: translateX(-50%) translateY(0); }
    80% { opacity: 1; transform: translateX(-50%) translateY(0); }
    100% { opacity: 0; transform: translateX(-50%) translateY(10px); }
  }
  
  .dictation-notification {
    pointer-events: none;
  }
`;
document.head.appendChild(style);

// Export for use in other modules
window.DictationModule = DictationModule;