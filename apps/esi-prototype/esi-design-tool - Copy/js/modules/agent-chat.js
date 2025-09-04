/* ===== Agent Chat Module ===== */

const AgentChat = {
  state: {
    chats: [],
    currentChatId: null,
    messages: [],
    isTyping: false
  },

  init() {
    this.loadHistory();
    this.attachEventListeners();
    this.setupUI();
  },

  setupUI() {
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
    
    // Send message handlers
    input?.addEventListener('keydown', (e) => {
      if(e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if(input.value.trim()) {
          this.sendMessage(input.value.trim());
        }
      }
    });
    
    sendBtn?.addEventListener('click', () => {
      if(input.value.trim()) {
        this.sendMessage(input.value.trim());
      }
    });
    
    // Toggle sidebar
    toggleBtn?.addEventListener('click', () => {
      sidebar?.classList.toggle('collapsed');
    });
    
    // New chat
    newChatBtn?.addEventListener('click', () => {
      this.startNewChat();
    });
  },

  attachEventListeners() {
    // Additional event listeners can be added here
  },

  startNewChat(initialMessage) {
    this.state.currentChatId = Date.now().toString();
    const messagesContainer = document.getElementById('agentMessages');
    
    // Clear messages and show welcome
    if (messagesContainer) {
      messagesContainer.innerHTML = `
        <div class="agent-welcome">
          <h1>How can I help you today?</h1>
        </div>
      `;
    }
    
    if(initialMessage) {
      setTimeout(() => this.sendMessage(initialMessage), 100);
    }
  },

  sendMessage(text) {
    const messagesContainer = document.getElementById('agentMessages');
    const input = document.getElementById('agentInputGPT');
    
    // Remove welcome message if exists
    const welcome = messagesContainer?.querySelector('.agent-welcome');
    if(welcome) welcome.remove();
    
    // Create message group
    const messageGroup = document.createElement('div');
    messageGroup.className = 'agent-message-group';
    
    // Add user message and typing indicator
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
    if (sendBtn) sendBtn.disabled = true;
    
    // Simulate response
    this.generateResponse(text, messageGroup);
  },

  generateResponse(query, messageGroup) {
    setTimeout(() => {
      const assistantContent = messageGroup.querySelector('.agent-message-assistant .agent-message-content');
      if (assistantContent) {
        assistantContent.innerHTML = this.getResponseForQuery(query);
      }
      
      const messagesContainer = document.getElementById('agentMessages');
      if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }
      
      // Save to history
      this.saveToHistory(query);
    }, 1500);
  },

  getResponseForQuery(query) {
    const responses = {
      'design': 'I can help you with architectural design. Would you like to explore precedents, generate concepts, or analyze specific design elements?',
      'material': 'Let me help you with material selection. Are you looking for structural materials, finishes, or sustainable options?',
      'greenhouse': 'For greenhouse designs, I can help with structural systems, environmental controls, materials selection, or energy efficiency analysis.',
      'help': 'I can assist with design generation, precedent research, material specifications, structural analysis, and AI-powered design optimization.',
      'default': `I understand you're asking about "${query}". I can help with design concepts, technical details, precedent research, and material specifications. What specific aspect would you like to explore?`
    };
    
    for(let key in responses) {
      if(query.toLowerCase().includes(key)) {
        return responses[key];
      }
    }
    
    return responses.default;
  },

  saveToHistory(message) {
    const now = new Date();
    this.state.chats.push({
      id: this.state.currentChatId || Date.now().toString(),
      title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
      timestamp: now,
      messages: [{user: message, timestamp: now}]
    });
    
    this.updateHistoryDisplay();
    this.saveToStorage();
  },

  loadHistory() {
    const stored = localStorage.getItem('esi_agent_history');
    if(stored) {
      try {
        this.state.chats = JSON.parse(stored);
      } catch(e) {
        this.state.chats = [];
      }
    }
    this.updateHistoryDisplay();
  },

  saveToStorage() {
    try {
      localStorage.setItem('esi_agent_history', JSON.stringify(this.state.chats));
    } catch(e) {
      console.log('Could not save agent history');
    }
  },

  updateHistoryDisplay() {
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
    
    this.state.chats.forEach(chat => {
      const chatDate = new Date(chat.timestamp);
      const item = document.createElement('div');
      item.className = 'agent-history-item';
      item.textContent = chat.title;
      item.onclick = () => this.loadChat(chat.id);
      
      if(chatDate >= today) {
        todayContainer.appendChild(item);
      } else if(chatDate >= yesterday) {
        yesterdayContainer.appendChild(item);
      } else if(chatDate >= weekAgo) {
        weekContainer.appendChild(item);
      }
    });
  },

  loadChat(chatId) {
    const chat = this.state.chats.find(c => c.id === chatId);
    if(chat) {
      this.state.currentChatId = chatId;
      console.log('Loading chat:', chat);
      // Implement chat loading logic here
    }
  },

  launch(initialMessage) {
    const appRoot = document.getElementById('appRoot');
    if (appRoot) {
      appRoot.classList.add('layout--agent');
      appRoot.classList.remove('layout--design', 'layout--search');
    }
    
    this.init();
    
    if(initialMessage) {
      this.startNewChat(initialMessage);
    }
  }
};

// Export
window.AgentChat = AgentChat;