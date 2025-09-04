let recognition = null;
let dictating = false;
let voiceOn = false;

export function setupVoiceControls() {
  const btnDictate = document.getElementById('btnDictate');
  const btnVoiceMode = document.getElementById('btnVoiceMode');
  const searchInput = document.getElementById('searchInput');
  
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(Ctor) {
    recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    
    recognition.onresult = e => {
      let t = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        t += e.results[i][0].transcript;
      }
      const needsSpace = searchInput.value.trim().length ? ' ' : '';
      searchInput.value = (searchInput.value + needsSpace + t).trim();
      
      if (typeof updateActionButton === 'function') {
        updateActionButton();
      }
      if (typeof updateWordCounter === 'function') {
        updateWordCounter();
      }
      if (typeof enforceWordLimit === 'function') {
        enforceWordLimit();
      }
      if (typeof autoResizeTextarea === 'function') {
        autoResizeTextarea();
      }
    };
    
    recognition.onend = () => { 
      dictating = false; 
      btnDictate?.classList.remove('toggled');
    };
  } else {
    if (btnDictate) {
      btnDictate.disabled = true;
      btnDictate.title = 'Dictation not supported';
      btnDictate.style.opacity = '0.5';
    }
  }
  
  btnDictate?.addEventListener('click', () => {
    if(!recognition) return;
    if(dictating) {
      recognition.stop();
      dictating = false;
      btnDictate.classList.remove('toggled');
    } else {
      recognition.start();
      dictating = true;
      btnDictate.classList.add('toggled');
    }
  });
  
  // Voice mode
  btnVoiceMode?.addEventListener('click', () => {
    voiceOn = !voiceOn;
    btnVoiceMode.classList.toggle('toggled', voiceOn);
    if('speechSynthesis' in window) {
      speechSynthesis.speak(new SpeechSynthesisUtterance(voiceOn ? 'Voice mode on' : 'Voice mode off'));
    }
  });
}