// AI Assistant JavaScript
// Extending the patient dashboard functionality

document.addEventListener('DOMContentLoaded', function() {
    initializeAssistant();
    initializeSidebar(); // Reuse from dashboard
    initializeNotifications(); // Reuse from dashboard
    initializeEventListeners();
    loadChatHistory();
});

// ===== ASSISTANT STATE =====
let isProcessing = false;
let conversationId = generateConversationId();
let messageHistory = [];

// ===== INITIALIZATION =====
function initializeAssistant() {
    const messagesArea = document.getElementById('messagesArea');
    if (messagesArea) {
        messagesArea.scrollTop = messagesArea.scrollHeight;
    }
    
    // Focus input on load
    const messageInput = document.getElementById('messageInput');
    if (messageInput) {
        messageInput.focus();
    }
}

function initializeEventListeners() {
    const messageInput = document.getElementById('messageInput');
    if (messageInput) {
        messageInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
    }
}

// ===== MESSAGE HANDLING =====
function sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();
    
    if (!message || isProcessing) return;
    
    // Add user message to chat
    addMessage(message, 'user');
    
    // Clear input
    input.value = '';
    
    // Show typing indicator
    showTypingIndicator();
    
    // Disable input while processing
    setProcessingState(true);
    
    // Send to backend
    sendToBackend(message);
}

function sendSuggested(question) {
    const input = document.getElementById('messageInput');
    input.value = question;
    sendMessage();
}

// FIXED: addMessage function with proper timestamp handling
function addMessage(text, sender, timestamp = null) {
    const messagesArea = document.getElementById('messagesArea');
    if (!messagesArea) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    
    // FIX: Safely handle timestamp
    let timeObj;
    let timeStr;
    
    try {
        if (timestamp) {
            // If timestamp is a string, try to parse it
            if (typeof timestamp === 'string') {
                timeObj = new Date(timestamp);
            } else {
                timeObj = timestamp;
            }
            
            // Check if date is valid
            if (isNaN(timeObj.getTime())) {
                timeObj = new Date(); // Fallback to current time
            }
        } else {
            timeObj = new Date(); // Current time
        }
        
        timeStr = timeObj.toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    } catch (e) {
        console.error('Error formatting time:', e);
        timeStr = new Date().toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    }
    
    // Format message text (handle line breaks, URLs, etc.)
    const formattedText = formatMessageText(text);
    
    messageDiv.innerHTML = `
        <div class="message-avatar">
            <i class="fas ${sender === 'ai' ? 'fa-robot' : 'fa-user'}"></i>
        </div>
        <div class="message-content-wrapper">
            <div class="message-sender">${sender === 'ai' ? 'AI Assistant' : 'You'}</div>
            <div class="message-content">
                ${formattedText}
                <span class="message-time">${timeStr}</span>
            </div>
        </div>
    `;
    
    messagesArea.appendChild(messageDiv);
    messagesArea.scrollTop = messagesArea.scrollHeight;
    
    // Save to history - FIX: Only save valid timestamp
    try {
        const historyEntry = {
            text: text,
            sender: sender,
            timestamp: timeObj.toISOString() // timeObj is guaranteed to be valid now
        };
        saveMessageToHistory(historyEntry);
    } catch (e) {
        console.error('Error saving to history:', e);
        // Save without timestamp if there's an error
        saveMessageToHistory({
            text: text,
            sender: sender,
            timestamp: new Date().toISOString()
        });
    }
}

function formatMessageText(text) {
    // Convert URLs to links
    let formatted = text.replace(
        /(https?:\/\/[^\s]+)/g, 
        '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    
    // Convert line breaks to <br>
    formatted = formatted.replace(/\n/g, '<br>');
    
    return formatted;
}

function showTypingIndicator() {
    const messagesArea = document.getElementById('messagesArea');
    if (!messagesArea) return;
    
    // Remove existing typing indicator if any
    removeTypingIndicator();
    
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message ai';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-robot"></i>
        </div>
        <div class="message-content-wrapper">
            <div class="message-sender">AI Assistant</div>
            <div class="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;
    
    messagesArea.appendChild(typingDiv);
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

function removeTypingIndicator() {
    const typing = document.getElementById('typingIndicator');
    if (typing) {
        typing.remove();
    }
}

function setProcessingState(processing) {
    isProcessing = processing;
    
    const input = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    
    if (input) input.disabled = processing;
    if (sendBtn) sendBtn.disabled = processing;
}

// ===== BACKEND COMMUNICATION =====
function sendToBackend(message) {
    const csrfToken = document.getElementById('csrfToken')?.value || '';
    
    fetch('/patient/ai-assistant/chat', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken
        },
        body: JSON.stringify({ 
            message: message,
            conversation_id: conversationId,
            history: messageHistory.slice(-5) // Send last 5 messages for context
        })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
    })
    .then(data => {
        removeTypingIndicator();
        
        if (data.success) {
            // FIX: Handle timestamp from backend safely
            let responseTimestamp;
            if (data.timestamp) {
                try {
                    responseTimestamp = new Date(data.timestamp);
                    if (isNaN(responseTimestamp.getTime())) {
                        responseTimestamp = new Date();
                    }
                } catch (e) {
                    responseTimestamp = new Date();
                }
            } else {
                responseTimestamp = new Date();
            }
            
            addMessage(data.response, 'ai', responseTimestamp);
            
            // Handle any follow-up suggestions
            if (data.suggestions && data.suggestions.length > 0) {
                addSuggestions(data.suggestions);
            }
            
            // Handle any actions (appointment booking, medication refills, etc.)
            if (data.actions && data.actions.length > 0) {
                handleActions(data.actions);
            }
        } else {
            addMessage('Sorry, I encountered an error. Please try again or contact support if the issue persists.', 'ai');
            showError(data.error || 'Unknown error occurred');
        }
        
        setProcessingState(false);
    })
    .catch(error => {
        console.error('Error:', error);
        removeTypingIndicator();
        addMessage('Sorry, I encountered a connection error. Please check your internet and try again.', 'ai');
        setProcessingState(false);
        showError('Connection error. Please try again.');
    });
}

// ===== SUGGESTIONS AND ACTIONS =====
function addSuggestions(suggestions) {
    const messagesArea = document.getElementById('messagesArea');
    if (!messagesArea || !suggestions.length) return;
    
    const suggestionsDiv = document.createElement('div');
    suggestionsDiv.className = 'message ai';
    suggestionsDiv.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-robot"></i>
        </div>
        <div class="message-content-wrapper">
            <div class="message-sender">AI Assistant</div>
            <div class="suggested-grid" style="margin-top: 8px;">
                ${suggestions.map(s => `
                    <button class="suggested-btn" onclick="sendSuggested('${s.replace(/'/g, "\\'")}')">
                        <i class="fas fa-arrow-right"></i>
                        ${s}
                    </button>
                `).join('')}
            </div>
        </div>
    `;
    
    messagesArea.appendChild(suggestionsDiv);
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

function handleActions(actions) {
    actions.forEach(action => {
        switch(action.type) {
            case 'book_appointment':
                showToast('Would you like to book an appointment?', 'info');
                break;
            case 'refill_medication':
                showToast('Medication refill available', 'info');
                break;
            case 'view_records':
                // Could redirect to medical records
                break;
        }
    });
}

// ===== CHAT HISTORY =====
function generateConversationId() {
    return 'conv_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// FIXED: saveMessageToHistory with better error handling
function saveMessageToHistory(message) {
    try {
        // Validate message object
        if (!message || typeof message !== 'object') {
            console.error('Invalid message object');
            return;
        }
        
        // Ensure timestamp is valid
        if (message.timestamp) {
            try {
                const testDate = new Date(message.timestamp);
                if (isNaN(testDate.getTime())) {
                    message.timestamp = new Date().toISOString();
                }
            } catch (e) {
                message.timestamp = new Date().toISOString();
            }
        } else {
            message.timestamp = new Date().toISOString();
        }
        
        messageHistory.push(message);
        
        // Keep only last 50 messages
        if (messageHistory.length > 50) {
            messageHistory = messageHistory.slice(-50);
        }
        
        // Save to session storage
        try {
            sessionStorage.setItem('aiChatHistory', JSON.stringify({
                id: conversationId,
                messages: messageHistory,
                lastUpdated: new Date().toISOString()
            }));
        } catch (e) {
            console.error('Error saving to sessionStorage:', e);
        }
    } catch (e) {
        console.error('Error in saveMessageToHistory:', e);
    }
}

// FIXED: loadChatHistory with better error handling
function loadChatHistory() {
    try {
        const saved = sessionStorage.getItem('aiChatHistory');
        if (saved) {
            const history = JSON.parse(saved);
            
            // Validate history object
            if (!history || typeof history !== 'object') {
                sessionStorage.removeItem('aiChatHistory');
                return;
            }
            
            // Check if history is from today
            let lastUpdated;
            try {
                lastUpdated = new Date(history.lastUpdated);
                if (isNaN(lastUpdated.getTime())) {
                    throw new Error('Invalid date');
                }
            } catch (e) {
                sessionStorage.removeItem('aiChatHistory');
                return;
            }
            
            const today = new Date();
            
            if (lastUpdated.toDateString() === today.toDateString()) {
                conversationId = history.id || generateConversationId();
                messageHistory = Array.isArray(history.messages) ? history.messages : [];
                
                // Restore messages
                messageHistory.forEach(msg => {
                    if (msg && msg.text && msg.sender) {
                        try {
                            let msgDate;
                            if (msg.timestamp) {
                                msgDate = new Date(msg.timestamp);
                                if (isNaN(msgDate.getTime())) {
                                    msgDate = new Date();
                                }
                            } else {
                                msgDate = new Date();
                            }
                            addMessage(msg.text, msg.sender, msgDate);
                        } catch (e) {
                            console.error('Error restoring message:', e);
                            addMessage(msg.text, msg.sender, new Date());
                        }
                    }
                });
            } else {
                // Clear old history
                sessionStorage.removeItem('aiChatHistory');
            }
        }
    } catch (e) {
        console.error('Error loading chat history:', e);
        sessionStorage.removeItem('aiChatHistory');
    }
}

function clearConversation() {
    if (typeof window.showConfirmationDialog === 'function') {
        window.showConfirmationDialog(
            'New Conversation',
            'Are you sure you want to start a new conversation? Your chat history will be cleared.',
            () => {
                // Clear messages area
                const messagesArea = document.getElementById('messagesArea');
                if (messagesArea) {
                    messagesArea.innerHTML = '';
                    
                    // Add welcome message
                    addMessage("Hello! I'm your AI health assistant. I can help answer your health questions, explain medications, provide wellness tips, and more. How can I help you today?", 'ai');
                }
                
                // Reset conversation
                conversationId = generateConversationId();
                messageHistory = [];
                sessionStorage.removeItem('aiChatHistory');
                
                if (typeof window.showToast === 'function') {
                    window.showToast('Started new conversation', 'success');
                }
            }
        );
    } else {
        // Fallback if confirmation dialog not available
        if (confirm('Start new conversation?\n\nYour chat history will be cleared.')) {
            const messagesArea = document.getElementById('messagesArea');
            if (messagesArea) {
                messagesArea.innerHTML = '';
                addMessage("Hello! I'm your AI health assistant. I can help answer your health questions, explain medications, provide wellness tips, and more. How can I help you today?", 'ai');
            }
            conversationId = generateConversationId();
            messageHistory = [];
            sessionStorage.removeItem('aiChatHistory');
        }
    }
}

// ===== INFO PANEL =====
function toggleInfo() {
    const infoPanel = document.getElementById('infoPanel');
    if (infoPanel) {
        if (infoPanel.style.display === 'none' || !infoPanel.style.display) {
            infoPanel.style.display = 'block';
        } else {
            infoPanel.style.display = 'none';
        }
    }
}

// ===== ERROR HANDLING =====
function showError(message) {
    // Use toast from dashboard
    if (typeof window.showToast === 'function') {
        window.showToast(message, 'error');
    } else {
        console.error('Error:', message);
        alert(message); // Fallback
    }
}

// ===== TOAST FALLBACK =====
function showToast(message, type = 'info') {
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    // Fallback toast implementation
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 20px;
        background: ${type === 'error' ? '#F44336' : type === 'success' ? '#4CAF50' : '#2196F3'};
        color: white;
        border-radius: 8px;
        z-index: 9999;
        animation: slideIn 0.3s ease;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// ===== EXPORT FUNCTIONS FOR GLOBAL USE =====
window.sendMessage = sendMessage;
window.sendSuggested = sendSuggested;
window.clearConversation = clearConversation;
window.toggleInfo = toggleInfo;
window.showToast = showToast;