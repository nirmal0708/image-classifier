// API Base URL
const API_URL = '';

// DOM Elements
const apiSettingsBtn = document.getElementById('api-settings-btn');
const apiModal = document.getElementById('api-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const geminiKeyInput = document.getElementById('gemini-key-input');
const keyStatus = document.getElementById('key-status');
const saveKeyBtn = document.getElementById('save-key-btn');
const clearKeyBtn = document.getElementById('clear-key-btn');

// File Upload
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const browseBtn = document.getElementById('browse-btn');
const fileInfo = document.getElementById('file-info');
const selectedFileName = document.getElementById('selected-file-name');
const clearFileBtn = document.getElementById('clear-file');

// Quick Paste
const togglePasteBtn = document.getElementById('toggle-paste-btn');
const pasteFormContainer = document.getElementById('paste-form-container');
const pasteTitle = document.getElementById('paste-title');
const pasteContent = document.getElementById('paste-content');
const cancelPasteBtn = document.getElementById('cancel-paste-btn');
const submitPasteBtn = document.getElementById('submit-paste-btn');

// Documents List
const documentsListContainer = document.getElementById('documents-list-container');
const docCountBadge = document.getElementById('doc-count-badge');

// Chat
const systemStatusIndicator = document.getElementById('system-status-indicator');
const chatMessagesContainer = document.getElementById('chat-messages-container');
const chatInputTextarea = document.getElementById('chat-input-textarea');
const sendChatBtn = document.getElementById('send-chat-btn');
const chatLoader = document.getElementById('chat-loader');
const clearChatBtn = document.getElementById('clear-chat-btn');

// State Variables
let geminiApiKey = localStorage.getItem('gemini_api_key') || '';

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
  initApiSettings();
  fetchDocuments();
  fetchChatHistory();
  setupEventListeners();
});

// Setup Events
function setupEventListeners() {
  // Modal Event Listeners
  apiSettingsBtn.addEventListener('click', () => {
    geminiKeyInput.value = geminiApiKey;
    updateKeyStatusDisplay();
    apiModal.style.display = 'flex';
  });

  closeModalBtn.addEventListener('click', () => {
    apiModal.style.display = 'none';
  });

  saveKeyBtn.addEventListener('click', () => {
    geminiApiKey = geminiKeyInput.value.trim();
    localStorage.setItem('gemini_api_key', geminiApiKey);
    apiModal.style.display = 'none';
    updateSystemStatus();
  });

  clearKeyBtn.addEventListener('click', () => {
    geminiApiKey = '';
    localStorage.removeItem('gemini_api_key');
    geminiKeyInput.value = '';
    updateKeyStatusDisplay();
    updateSystemStatus();
  });

  // File Drag & Drop Event Listeners
  browseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  dropZone.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', handleFileSelect);

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      fileInput.files = e.dataTransfer.files;
      handleFileSelect();
    }
  });

  clearFileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    clearFileInput();
  });

  // Quick Paste Form Event Listeners
  togglePasteBtn.addEventListener('click', () => {
    pasteFormContainer.style.display = 'flex';
    togglePasteBtn.style.display = 'none';
  });

  cancelPasteBtn.addEventListener('click', () => {
    resetPasteForm();
  });

  submitPasteBtn.addEventListener('click', handleQuickPasteSubmit);

  // Chat Send Event Listeners
  sendChatBtn.addEventListener('click', handleSendChat);
  chatInputTextarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendChat();
    }
  });

  clearChatBtn.addEventListener('click', handleClearChatHistory);
}

// Initialize and set API display status
function initApiSettings() {
  updateSystemStatus();
}

function updateSystemStatus() {
  if (geminiApiKey) {
    systemStatusIndicator.innerText = 'Ready • Online Gemini Enabled';
    systemStatusIndicator.style.color = 'var(--color-success)';
  } else {
    systemStatusIndicator.innerText = 'Ready • Offline Sandbox Mode';
    systemStatusIndicator.style.color = 'var(--text-muted)';
  }
}

function updateKeyStatusDisplay() {
  const dot = keyStatus.querySelector('.status-dot');
  const label = keyStatus.querySelector('.status-label');
  if (geminiKeyInput.value.trim() !== '') {
    dot.className = 'status-dot online';
    label.innerText = 'Gemini Key Configured';
  } else {
    dot.className = 'status-dot offline';
    label.innerText = 'No Key Set (Using Local Mock Model)';
  }
}

// Fetch documents from server
async function fetchDocuments() {
  try {
    const response = await fetch(`${API_URL}/api/documents`);
    const data = await response.json();
    if (data.success) {
      renderDocumentsList(data.documents);
    }
  } catch (error) {
    console.error('Error fetching documents:', error);
  }
}

// Render uploaded document elements in the sidebar list
function renderDocumentsList(documents) {
  documentsListContainer.innerHTML = '';
  docCountBadge.innerText = `${documents.length} Docs`;
  
  if (documents.length === 0) {
    documentsListContainer.innerHTML = `<div class="placeholder-text">No documents uploaded yet.</div>`;
    return;
  }

  documents.forEach(doc => {
    const item = document.createElement('div');
    item.className = 'doc-item';
    item.innerHTML = `
      <div class="doc-info">
        <span class="doc-title" title="${escapeHtml(doc.title)}">${escapeHtml(doc.title)}</span>
        <span class="doc-snippet" title="${escapeHtml(doc.content)}">${escapeHtml(doc.content)}</span>
      </div>
      <button class="delete-doc-btn" data-id="${doc.id}">🗑</button>
    `;
    
    item.querySelector('.delete-doc-btn').addEventListener('click', () => handleDeleteDocument(doc.id));
    documentsListContainer.appendChild(item);
  });
}

// Handle file loading and posting to server
async function handleFileSelect() {
  const file = fileInput.files[0];
  if (!file) return;

  selectedFileName.innerText = file.name;
  fileInfo.style.display = 'flex';
  document.querySelector('.drop-zone-content').style.display = 'none';

  const reader = new FileReader();
  reader.onload = async function(e) {
    const textContent = e.target.result;
    await uploadDocument(file.name.replace(/\.[^/.]+$/, ""), textContent);
    clearFileInput();
  };
  reader.readAsText(file);
}

function clearFileInput() {
  fileInput.value = '';
  fileInfo.style.display = 'none';
  document.querySelector('.drop-zone-content').style.display = 'block';
}

// Add custom paste document
async function handleQuickPasteSubmit() {
  const title = pasteTitle.value.trim();
  const content = pasteContent.value.trim();

  if (!title || !content) {
    alert('Please provide both a title and text content.');
    return;
  }

  await uploadDocument(title, content);
  resetPasteForm();
}

function resetPasteForm() {
  pasteTitle.value = '';
  pasteContent.value = '';
  pasteFormContainer.style.display = 'none';
  togglePasteBtn.style.display = 'block';
}

// API Post upload document
async function uploadDocument(title, content) {
  try {
    const response = await fetch(`${API_URL}/api/documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content })
    });
    const data = await response.json();
    if (data.success) {
      await fetchDocuments();
    } else {
      alert('Error uploading document: ' + data.error);
    }
  } catch (error) {
    console.error('Error posting document:', error);
  }
}

// Delete document
async function handleDeleteDocument(id) {
  if (!confirm('Are you sure you want to delete this document? The chatbot will no longer use it as context.')) {
    return;
  }
  try {
    const response = await fetch(`${API_URL}/api/documents/${id}`, {
      method: 'DELETE'
    });
    const data = await response.json();
    if (data.success) {
      await fetchDocuments();
    } else {
      alert('Error deleting document: ' + data.error);
    }
  } catch (error) {
    console.error('Error deleting document:', error);
  }
}

// Fetch chat message history from DB
async function fetchChatHistory() {
  try {
    const response = await fetch(`${API_URL}/api/chat/history`);
    const data = await response.json();
    if (data.success && data.history.length > 0) {
      // Clear initial welcome message if history exists
      chatMessagesContainer.innerHTML = '';
      data.history.forEach(msg => {
        appendMessage(msg.role, msg.content, msg.retrieved_sources);
      });
      scrollChatToBottom();
    }
  } catch (error) {
    console.error('Error fetching chat history:', error);
  }
}

// Send chat query to server
async function handleSendChat() {
  const message = chatInputTextarea.value.trim();
  if (!message) return;

  chatInputTextarea.value = '';
  
  // Render user query immediately
  appendMessage('user', message);
  scrollChatToBottom();

  // Block UI
  sendChatBtn.disabled = true;
  chatLoader.style.display = 'inline-block';
  chatInputTextarea.disabled = true;

  try {
    const response = await fetch(`${API_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        apiKey: geminiApiKey
      })
    });
    const data = await response.json();
    if (data.success) {
      appendMessage('assistant', data.response, data.sources);
      scrollChatToBottom();
    } else {
      appendMessage('assistant', `⚠️ Failed to fetch response: ${data.error}`);
    }
  } catch (error) {
    appendMessage('assistant', '⚠️ Unable to connect to the backend server. Please verify the backend logs.');
  } finally {
    sendChatBtn.disabled = false;
    chatLoader.style.display = 'none';
    chatInputTextarea.disabled = false;
    chatInputTextarea.focus();
  }
}

// Clear chat history
async function handleClearChatHistory() {
  if (!confirm('Purge all message logs from the local database?')) return;
  try {
    const response = await fetch(`${API_URL}/api/chat/clear`, {
      method: 'POST'
    });
    const data = await response.json();
    if (data.success) {
      chatMessagesContainer.innerHTML = `
        <div class="message assistant">
          <div class="message-avatar">🤖</div>
          <div class="message-content">
            <p>Chat logs purged successfully. Ask me any question to start a new thread!</p>
          </div>
        </div>
      `;
    }
  } catch (error) {
    console.error('Error purging chat:', error);
  }
}

// Append message block to thread
function appendMessage(role, content, sources = null) {
  const msgDiv = document.createElement('div');
  msgDiv.className = `message ${role}`;
  
  const avatar = role === 'assistant' ? '🤖' : '👤';
  
  // Simple paragraph formatter
  let formattedContent = content
    .split('\n\n')
    .map(para => `<p>${escapeHtml(para).replace(/\n/g, '<br>')}</p>`)
    .join('');

  // Bold markdown support
  formattedContent = formattedContent.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  let sourcesHtml = '';
  if (role === 'assistant' && sources && sources.length > 0) {
    const uniqueId = `toggle-${Math.random().toString(36).substr(2, 9)}`;
    sourcesHtml = `
      <div class="message-sources">
        <button class="sources-toggle" onclick="toggleSourcesVisibility('${uniqueId}')">
          Retrieved Sources (${sources.length})
        </button>
        <div class="sources-list" id="${uniqueId}" style="display: none;">
          ${sources.map(src => `
            <div class="source-cite-card">
              <div class="cite-header">
                <span>📄 ${escapeHtml(src.title)}</span>
                <span>Match score: ${(src.score * 100).toFixed(0)}%</span>
              </div>
              <div class="cite-text">"${escapeHtml(src.content)}"</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  msgDiv.innerHTML = `
    <div class="message-avatar">${avatar}</div>
    <div class="message-content">
      ${formattedContent}
      ${sourcesHtml}
    </div>
  `;

  chatMessagesContainer.appendChild(msgDiv);
}

// Toggle helper for citations list (exposed globally)
window.toggleSourcesVisibility = function(elementId) {
  const listEl = document.getElementById(elementId);
  const toggleBtn = listEl.previousElementSibling;
  
  if (listEl.style.display === 'none') {
    listEl.style.display = 'flex';
    toggleBtn.classList.add('active');
  } else {
    listEl.style.display = 'none';
    toggleBtn.classList.remove('active');
  }
};

function scrollChatToBottom() {
  chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
}

function escapeHtml(text) {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
