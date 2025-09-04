import { startNewChat, sendAgentMessage } from './agent-history.js';

export function launchAgentLayout(initialMessage) {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  
  if (window.uploadedImages) {
    window.uploadedImages.length = 0;
  }
  
  if (typeof updateUploadedImagesDisplay === 'function') {
    updateUploadedImagesDisplay();
  }
  if (typeof updateWordCounter === 'function') {
    updateWordCounter();
  }
  
  const appRoot = document.getElementById('appRoot');
  if (appRoot) {
    appRoot.classList.add('layout--agent');
    appRoot.classList.remove('layout--design', 'layout--search');
  }
  
  // Initialize agent UI
  initializeAgentUI();
  
  if(initialMessage) {
    startNewChat(initialMessage);
  }
}

export function initializeAgentUI() {
  const input = document.getElementById('agentInputGPT');
  const sendBtn = document.getElementById('agentSendGPT');
  const toggleBtn = document.getElementById('toggleSidebar');
  const sidebar = document.querySelector('.agent-sidebar');
  const newChatBtn = document.querySelector('.agent-new-chat');
  
  // Auto-resize input
  input?.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 200) + 'px';
    sendBtn.disabled = !input.value.trim();
  });
  
  // Send message
  input?.addEventListener('keydown', (e) => {
    if(e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if(input.value.trim()) {
        sendAgentMessage(input.value.trim());
      }
    }
  });
  
  sendBtn?.addEventListener('click', () => {
    if(input.value.trim()) {
      sendAgentMessage(input.value.trim());
    }
  });
  
  // Toggle sidebar
  toggleBtn?.addEventListener('click', () => {
    sidebar?.classList.toggle('collapsed');
  });
  
  // New chat
  newChatBtn?.addEventListener('click', () => {
    startNewChat();
  });
}