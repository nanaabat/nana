let agentChats = [];
let currentChatId = null;

export function startNewChat(initialMessage) {
  currentChatId = Date.now().toString();
  const messagesContainer = document.getElementById('agentMessages');
  
  if (messagesContainer) {
    messagesContainer.innerHTML = `
      <div class="agent-welcome">
        <h1>How can I help you today?</h1>
      </div>
    `;
  }
  
  if(initialMessage) {
    setTimeout(() => sendAgentMessage(initialMessage), 100);
  }
}

export function sendAgentMessage(text) {
  const messagesContainer = document.getElementById('agentMessages');
  const input = document.getElementById('agentInputGPT');
  
  // Remove welcome message if exists
  const welcome = messagesContainer?.querySelector('.agent-welcome');
  if(welcome) welcome.remove();
  
  // Create message group
  const messageGroup = document.createElement('div');
  messageGroup.className = 'agent-message-group';
  
  // Add user message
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
  
  messagesContainer?.appendChild(messageGroup);
  if (messagesContainer) {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }
  
  // Clear input
  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }
  const sendBtn = document.getElementById('agentSendGPT');
  if (sendBtn) {
    sendBtn.disabled = true;
  }
  
  // Simulate response
  setTimeout(() => {
    const assistantContent = messageGroup.querySelector('.agent-message-assistant .agent-message-content');
    if (assistantContent) {
      assistantContent.innerHTML = generateAgentResponse(text);
    }
    if (messagesContainer) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    // Save to history
    saveToAgentHistory(text);
  }, 1500);
}

function generateAgentResponse(query) {
  const responses = {
    'design': 'I can help you with architectural design. Would you like to explore precedents, generate concepts, or analyze specific design elements?',
    'material': 'Let me help you with material selection. Are you looking for structural materials, finishes, or sustainable options?',
    'default': `I understand you're asking about "${query}". I can help with design concepts, technical details, precedent research, and material specifications. What specific aspect would you like to explore?`
  };
  
  for(let key in responses) {
    if(query.toLowerCase().includes(key)) {
      return responses[key];
    }
  }
  
  return responses.default;
}

export function saveToAgentHistory(message) {
  const now = new Date();
  agentChats.push({
    id: currentChatId || Date.now().toString(),
    title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
    timestamp: now,
    messages: [{user: message, timestamp: now}]
  });
  
  updateAgentHistoryDisplay();
}

export function loadAgentHistory() {
  const stored = localStorage.getItem('esi_agent_history');
  if(stored) {
    try {
      agentChats = JSON.parse(stored);
    } catch(e) {
      agentChats = [];
    }
  }
  updateAgentHistoryDisplay();
}

export function updateAgentHistoryDisplay() {
  const todayContainer = document.getElementById('agentTodayHistory');
  const yesterdayContainer = document.getElementById('agentYesterdayHistory');
  const weekContainer = document.getElementById('agentWeekHistory');
  
  if(!todayContainer) return;
  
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
    
    if(chatDate >= today) {
      todayContainer.appendChild(item);
    } else if(chatDate >= yesterday) {
      yesterdayContainer.appendChild(item);
    } else if(chatDate >= weekAgo) {
      weekContainer.appendChild(item);
    }
  });
  
  // Save to localStorage
  try {
    localStorage.setItem('esi_agent_history', JSON.stringify(agentChats));
  } catch(e) {
    console.log('Could not save agent history');
  }
}

export function loadChat(chatId) {
  const chat = agentChats.find(c => c.id === chatId);
  if(chat) {
    currentChatId = chatId;
    console.log('Loading chat:', chat);
  }
}