// Agent Chat functionality - handles AI chat interface

let agentChats = [];
let currentChatId = null;

function launchAgentLayout(query) {
  const searchInput = document.getElementById('searchInput');
  const uploadedImages = window.uploadedImages || [];
  
  if (searchInput) {
    searchInput.value = '';
    searchInput.style.height = 'auto';
  }
  uploadedImages.length = 0;
  
  if (typeof updateUploadedImagesDisplay === 'function') updateUploadedImagesDisplay();
  if (typeof updateWordCounter === 'function') updateWordCounter();

  const appRoot = document.getElementById('appRoot');
  if (appRoot) {
    appRoot.classList.add('layout--agent');
    appRoot.classList.remove('layout--design', 'layout--search');
  }

  initializeAgentUI();

  if (query) {
    startNewChat(query);
  }
}

function initializeAgentUI() {
  const input = document.getElementById('agentInputGPT');
  const sendBtn = document.getElementById('agentSendGPT');
  const toggleBtn = document.getElementById('toggleSidebar');
  const sidebar = document.querySelector('.agent-sidebar');
  const newChatBtn = document.querySelector('.agent-new-chat');

  input?.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 200) + 'px';
    sendBtn.disabled = !input.value.trim();
  });

  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.value.trim()) {
        sendAgentMessage(input.value.trim());
      }
    }
  });

  sendBtn?.addEventListener('click', () => {
    if (input.value.trim()) {
      sendAgentMessage(input.value.trim());
    }
  });

  toggleBtn?.addEventListener('click', () => {
    sidebar?.classList.toggle('collapsed');
  });

  newChatBtn?.addEventListener('click', () => {
    startNewChat();
  });

  loadAgentHistory();
}

function startNewChat(initialMessage) {
  currentChatId = Date.now().toString();
  const messagesContainer = document.getElementById('agentMessages');

  messagesContainer.innerHTML = `
    <div class="agent-welcome">
      <h1>How can I help you today?</h1>
    </div>
  `;

  if (initialMessage) {
    setTimeout(() => sendAgentMessage(initialMessage), 100);
  }
}

function sendAgentMessage(text) {
  const messagesContainer = document.getElementById('agentMessages');
  const input = document.getElementById('agentInputGPT');

  const welcome = messagesContainer.querySelector('.agent-welcome');
  if (welcome) welcome.remove();

  const messageGroup = document.createElement('div');
  messageGroup.className = 'agent-message-group';

  messageGroup.innerHTML = `
    <div class="agent-message-user">
      <div class="agent-avatar user">U</div>
      <div class="agent-message-content">${text}</div>
    </div>
    <div class="agent-message-assistant">
      <div class="agent-avatar assistant">AI</div>
      <div class="agent-message-content">
        <div class="typing-indicator">
          <span></span><span></span><span></span>
        </div>
      </div>
    </div>
  `;

  messagesContainer.appendChild(messageGroup);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;

  input.value = '';
  input.style.height = 'auto';
  document.getElementById('agentSendGPT').disabled = true;

  setTimeout(() => {
    const assistantContent = messageGroup.querySelector('.agent-message-assistant .agent-message-content');
    assistantContent.innerHTML = generateAgentResponse(text);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    saveToAgentHistory(text);
  }, 1500);
}

function generateAgentResponse(query) {
  const responses = {
    'design': 'I can help you with architectural design. Would you like to explore precedents, generate concepts, or analyze specific design elements?',
    'material': 'Let me help you with material selection. Are you looking for structural materials, finishes, or sustainable options?',
    'default': `I understand you're asking about "${query}". I can help with design concepts, technical details, precedent research, and material specifications. What specific aspect would you like to explore?`
  };

  for (let key in responses) {
    if (query.toLowerCase().includes(key)) {
      return responses[key];
    }
  }

  return responses.default;
}

function saveToAgentHistory(message) {
  const now = new Date();
  agentChats.push({
    id: currentChatId || Date.now().toString(),
    title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
    timestamp: now,
    messages: [{ user: message, timestamp: now }]
  });

  updateAgentHistoryDisplay();
}

function loadAgentHistory() {
  const stored = localStorage.getItem('esi_agent_history');
  if (stored) {
    try {
      agentChats = JSON.parse(stored);
    } catch (e) {
      agentChats = [];
    }
  }
  updateAgentHistoryDisplay();
}

function updateAgentHistoryDisplay() {
  const todayContainer = document.getElementById('agentTodayHistory');
  const yesterdayContainer = document.getElementById('agentYesterdayHistory');
  const weekContainer = document.getElementById('agentWeekHistory');

  if (!todayContainer) return;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  todayContainer.innerHTML = '';
  yesterdayContainer.innerHTML = '';
  weekContainer.innerHTML = '';

  agentChats.forEach(chat => {
    const chatDate = new Date(chat.timestamp);
    const item = document.createElement('div');
    item.className = 'agent-history-item';
    item.textContent = chat.title;
    item.onclick = () => loadChat(chat.id);

    if (chatDate >= today) {
      todayContainer.appendChild(item);
    } else if (chatDate >= yesterday) {
      yesterdayContainer.appendChild(item);
    } else if (chatDate >= weekAgo) {
      weekContainer.appendChild(item);
    }
  });

  try {
    localStorage.setItem('esi_agent_history', JSON.stringify(agentChats));
  } catch (e) {
    console.log('Could not save agent history');
  }
}

function loadChat(chatId) {
  const chat = agentChats.find(c => c.id === chatId);
  if (chat) {
    currentChatId = chatId;
    console.log('Loading chat:', chat);
  }
}

// Legacy agent message function (for compatibility)
function sendAgentMessage_legacy(text) {
  const chat = document.getElementById('agentChat');
  const input = document.getElementById('agentInput');

  const userMsg = document.createElement('div');
  userMsg.className = 'agent-message user';
  userMsg.innerHTML = `
    <div class="message-avatar">U</div>
    <div class="message-content">
      <div class="message-text">${text}</div>
      <div class="message-time">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
    </div>
  `;
  chat.appendChild(userMsg);

  const typing = document.createElement('div');
  typing.className = 'agent-message';
  typing.innerHTML = `
    <div class="message-avatar">AI</div>
    <div class="agent-typing">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>
  `;
  chat.appendChild(typing);

  setTimeout(() => {
    typing.remove();

    const agentMsg = document.createElement('div');
    agentMsg.className = 'agent-message';
    agentMsg.innerHTML = `
      <div class="message-avatar">AI</div>
      <div class="message-content">
        <div class="message-text">I understand you're interested in "${text}". I can help you explore different design approaches, find precedents, or generate new concepts. What specific aspect would you like to focus on?</div>
        <div class="message-time">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
      </div>
    `;
    chat.appendChild(agentMsg);

    chat.scrollTop = chat.scrollHeight;
  }, 1500);

  input.value = '';
  chat.scrollTop = chat.scrollHeight;
}

// Add typing indicator CSS
const typingCSS = `
.typing-indicator {
  display: flex;
  gap: 4px;
}
.typing-indicator span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #888;
  animation: typing-bounce 1.4s infinite;
}
.typing-indicator span:nth-child(2) {
  animation-delay: 0.2s;
}
.typing-indicator span:nth-child(3) {
  animation-delay: 0.4s;
}
@keyframes typing-bounce {
  0%, 60%, 100% { transform: translateY(0); }
  30% { transform: translateY(-10px); }
}
`;

// Add typing CSS to document
const style = document.createElement('style');
style.textContent = typingCSS;
document.head.appendChild(style);

// Agent input event listeners
document.addEventListener('DOMContentLoaded', () => {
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
        sendAgentMessage_legacy(agentInput.value);
      }
    }
  });

  agentSend?.addEventListener('click', () => {
    if (agentInput.value.trim()) {
      sendAgentMessage_legacy(agentInput.value);
    }
  });
});