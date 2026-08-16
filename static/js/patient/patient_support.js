// Patient Support JavaScript

document.addEventListener('DOMContentLoaded', function() {
    loadConversations();
    initializeAutoRefresh();
    initializeSearch();
});

let currentConversationId = null;
let refreshInterval = null;
let selectedRating = 0;

// ===== AUTO REFRESH =====
function initializeAutoRefresh() {
    // Auto-refresh every 30 seconds
    refreshInterval = setInterval(function() {
        loadConversations();
        if (currentConversationId) {
            loadMessages(currentConversationId);
        }
    }, 30000);
}

// Clean up on page unload
window.addEventListener('beforeunload', function() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
    }
});

// ===== LOAD CONVERSATIONS =====
function loadConversations() {
    fetch('/support/patient/conversations')
        .then(response => response.json())
        .then(conversations => {
            displayConversations(conversations);
            
            // Update badge for unread messages
            const unreadCount = conversations.filter(c => c.unread_count > 0).length;
            const badge = document.getElementById('supportBadge');
            if (badge) {
                if (unreadCount > 0) {
                    badge.style.display = 'inline';
                    badge.textContent = unreadCount > 9 ? '9+' : unreadCount;
                } else {
                    badge.style.display = 'none';
                }
            }
        })
        .catch(error => {
            console.error('Error loading conversations:', error);
            showToast('Failed to load conversations', 'error');
        });
}

function displayConversations(conversations) {
    const container = document.getElementById('conversationsList');
    
    if (!conversations || conversations.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="padding: 40px 20px;">
                <i class="fas fa-comment-slash" style="font-size: 2rem; margin-bottom: 12px;"></i>
                <p>No conversations yet</p>
                <small style="color: var(--text-light);">Start a new chat to get help</small>
            </div>
        `;
        return;
    }
    
    let html = '';
    conversations.forEach(conv => {
        const timeAgo = getTimeAgo(conv.last_message_time || conv.created_at);
        const unreadClass = conv.unread_count > 0 ? 'unread' : '';
        const activeClass = currentConversationId === conv.id ? 'active' : '';
        
        html += `
            <div class="conversation-item ${unreadClass} ${activeClass}" onclick="selectConversation(${conv.id})">
                <div class="conversation-avatar">
                    <i class="fas fa-headset"></i>
                </div>
                <div class="conversation-info">
                    <h4>${conv.subject}</h4>
                    <div class="conversation-preview">${conv.last_message || 'No messages yet'}</div>
                    <div class="conversation-meta">
                        <span class="conversation-time"><i class="far fa-clock"></i> ${timeAgo}</span>
                        <span class="status-badge-small ${conv.status}">${conv.status}</span>
                        ${conv.unread_count > 0 ? '<span class="unread-indicator"></span>' : ''}
                    </div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// ===== SELECT CONVERSATION =====
function selectConversation(conversationId) {
    currentConversationId = conversationId;
    
    // Show chat area, hide empty state
    document.getElementById('chatArea').style.display = 'flex';
    document.getElementById('emptyState').style.display = 'none';
    
    // Load messages
    loadMessages(conversationId);
    
    // Refresh conversations list to update active state
    loadConversations();
}

function loadMessages(conversationId) {
    fetch(`/support/patient/conversation/${conversationId}`)
        .then(response => response.json())
        .then(data => {
            displayChat(data.conversation, data.messages);
        })
        .catch(error => {
            console.error('Error loading messages:', error);
            showToast('Failed to load messages', 'error');
        });
}

function displayChat(conversation, messages) {
    // Update header
    document.getElementById('chatSubject').textContent = conversation.subject;
    const statusBadge = document.getElementById('chatStatus');
    statusBadge.textContent = conversation.status;
    statusBadge.className = `status-badge ${conversation.status}`;
    
    document.getElementById('chatTime').textContent = getTimeAgo(conversation.created_at);
    document.getElementById('chatCategory').textContent = conversation.category || 'General Inquiry';
    
    // Show/hide action buttons based on status
    const resolveBtn = document.getElementById('resolveBtn');
    const closeBtn = document.getElementById('closeBtn');
    
    if (conversation.status === 'open' || conversation.status === 'assigned') {
        resolveBtn.style.display = 'flex';
        closeBtn.style.display = 'flex';
    } else {
        resolveBtn.style.display = 'none';
        closeBtn.style.display = 'none';
    }
    
    // Enable/disable input based on conversation status
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    
    if (conversation.status === 'resolved' || conversation.status === 'closed') {
        messageInput.disabled = true;
        sendBtn.disabled = true;
        messageInput.placeholder = 'This conversation is closed';
    } else {
        messageInput.disabled = false;
        sendBtn.disabled = false;
        messageInput.placeholder = 'Type your message...';
    }
    
    // Display messages
    const messagesContainer = document.getElementById('chatMessages');
    let messagesHtml = '';
    
    messages.forEach(msg => {
        const isSent = msg.sender_type === 'patient';
        const time = new Date(msg.created_at).toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        
        messagesHtml += `
            <div class="message ${isSent ? 'sent' : 'received'}">
                <div class="message-content">
                    <div class="message-text">${escapeHtml(msg.message)}</div>
                    ${msg.attachment ? `
                        <div class="message-attachment" onclick="downloadAttachment('${msg.attachment}')">
                            <i class="fas fa-paperclip"></i>
                            <span>${msg.attachment_name}</span>
                        </div>
                    ` : ''}
                    <div class="message-time">${time}</div>
                </div>
            </div>
        `;
    });
    
    messagesContainer.innerHTML = messagesHtml;
    scrollToBottom();
}

// ===== SEND MESSAGE =====
function sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();
    
    if (!message || !currentConversationId) return;
    
    // Disable input while sending
    input.disabled = true;
    document.getElementById('sendBtn').disabled = true;
    
    fetch(`/support/patient/conversation/${currentConversationId}/message`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: message })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            input.value = '';
            loadMessages(currentConversationId);
            loadConversations(); // Refresh list to update last message
            showToast('Message sent', 'success');
        }
    })
    .catch(error => {
        console.error('Error sending message:', error);
        showToast('Failed to send message', 'error');
    })
    .finally(() => {
        input.disabled = false;
        document.getElementById('sendBtn').disabled = false;
        input.focus();
    });
}

// ===== RESOLVE CONVERSATION =====
function resolveConversation() {
    if (!confirm('Mark this conversation as resolved?')) return;
    
    fetch(`/support/patient/conversation/${currentConversationId}/resolve`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            loadMessages(currentConversationId);
            loadConversations();
            showToast('Conversation marked as resolved', 'success');
            
            // Show rating modal
            setTimeout(() => {
                openRatingModal();
            }, 500);
        }
    })
    .catch(error => {
        console.error('Error resolving conversation:', error);
        showToast('Failed to resolve conversation', 'error');
    });
}

// ===== CLOSE CONVERSATION =====
function closeConversation() {
    if (!confirm('Are you sure you want to close this conversation?')) return;
    
    fetch(`/support/patient/conversation/${currentConversationId}/close`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            loadMessages(currentConversationId);
            loadConversations();
            showToast('Conversation closed', 'success');
        }
    })
    .catch(error => {
        console.error('Error closing conversation:', error);
        showToast('Failed to close conversation', 'error');
    });
}

// ===== NEW CHAT MODAL =====
function openNewChatModal() {
    document.getElementById('newChatModal').classList.add('show');
}

function closeNewChatModal() {
    document.getElementById('newChatModal').classList.remove('show');
    document.getElementById('newChatForm').reset();
    document.getElementById('attachmentName').textContent = 'No file chosen';
}

function startNewChat(event) {
    event.preventDefault();
    
    const subject = document.getElementById('subject').value;
    const category = document.getElementById('category').value;
    const priority = document.getElementById('priority').value;
    const message = document.getElementById('message').value;
    
    if (!subject || !message) {
        showToast('Please fill in all required fields', 'warning');
        return;
    }
    
    fetch('/support/patient/new-conversation', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            subject: subject,
            category: category,
            priority: priority,
            message: message
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            closeNewChatModal();
            loadConversations();
            selectConversation(data.conversation_id);
            showToast('New conversation started', 'success');
        } else {
            showToast('Error: ' + data.error, 'error');
        }
    })
    .catch(error => {
        console.error('Error starting chat:', error);
        showToast('Failed to start conversation', 'error');
    });
}

// ===== RATING MODAL =====
function openRatingModal() {
    document.getElementById('ratingModal').classList.add('show');
}

function closeRatingModal() {
    document.getElementById('ratingModal').classList.remove('show');
    document.getElementById('ratingForm')?.reset();
    selectedRating = 0;
    document.querySelectorAll('.star-rating i').forEach(star => {
        star.className = 'far fa-star';
    });
}

function setRating(rating) {
    selectedRating = rating;
    document.getElementById('rating').value = rating;
    
    document.querySelectorAll('.star-rating i').forEach((star, index) => {
        if (index < rating) {
            star.className = 'fas fa-star';
        } else {
            star.className = 'far fa-star';
        }
    });
}

function submitRating() {
    if (selectedRating === 0) {
        showToast('Please select a rating', 'warning');
        return;
    }
    
    const feedback = document.getElementById('feedback').value;
    
    fetch(`/support/patient/conversation/${currentConversationId}/rate`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            rating: selectedRating,
            feedback: feedback
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            closeRatingModal();
            showToast('Thank you for your feedback!', 'success');
        }
    })
    .catch(error => {
        console.error('Error submitting rating:', error);
        showToast('Failed to submit rating', 'error');
    });
}

// ===== FILTER CONVERSATIONS =====
function filterConversations(filter) {
    // Update active filter
    document.querySelectorAll('.filter-chip').forEach(chip => {
        chip.classList.remove('active');
    });
    event.target.closest('.filter-chip').classList.add('active');
    
    // In production, this would filter the conversations
    showToast(`Filtering by: ${filter}`, 'info');
}

// ===== QUICK HELP =====
function quickHelp(topic) {
    let subject = '';
    let message = '';
    
    switch(topic) {
        case 'appointment':
            subject = 'Help with Appointment';
            message = 'I need assistance with my appointment. Could you please help me?';
            break;
        case 'prescription':
            subject = 'Prescription Query';
            message = 'I have a question about my prescription. Can you assist?';
            break;
        case 'billing':
            subject = 'Billing Question';
            message = 'I need help with a billing or payment issue.';
            break;
        case 'records':
            subject = 'Medical Records Access';
            message = 'I need help accessing my medical records.';
            break;
    }
    
    document.getElementById('subject').value = subject;
    document.getElementById('message').value = message;
    openNewChatModal();
}

// ===== ATTACHMENTS =====
function attachFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.jpg,.png,.doc,.docx';
    input.onchange = function(e) {
        if (this.files.length > 0) {
            showToast(`File selected: ${this.files[0].name}`, 'info');
        }
    };
    input.click();
}

function downloadAttachment(filename) {
    showToast(`Downloading ${filename}...`, 'info');
}

// ===== SEARCH =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;
    
    searchInput.addEventListener('keyup', function(e) {
        const searchTerm = this.value.toLowerCase();
        const conversations = document.querySelectorAll('.conversation-item');
        
        conversations.forEach(conv => {
            const subject = conv.querySelector('h4')?.textContent.toLowerCase() || '';
            const preview = conv.querySelector('.conversation-preview')?.textContent.toLowerCase() || '';
            
            if (subject.includes(searchTerm) || preview.includes(searchTerm)) {
                conv.style.display = 'flex';
            } else {
                conv.style.display = 'none';
            }
        });
    });
}

// ===== UTILITY FUNCTIONS =====
function scrollToBottom() {
    const messagesContainer = document.getElementById('chatMessages');
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function getTimeAgo(timestamp) {
    if (!timestamp) return '';
    
    const now = new Date();
    const past = new Date(timestamp);
    const diffMs = now - past;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return past.toLocaleDateString();
}

function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function showToast(message, type = 'info') {
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    alert(message); // Fallback
}

// ===== KEYBOARD SHORTCUTS =====
document.addEventListener('keydown', function(e) {
    // Ctrl+Enter to send message
    if (e.ctrlKey && e.key === 'Enter') {
        sendMessage();
    }
    
    // Escape to close modals
    if (e.key === 'Escape') {
        closeNewChatModal();
        closeRatingModal();
    }
});

// ===== EXPORT FUNCTIONS =====
window.selectConversation = selectConversation;
window.sendMessage = sendMessage;
window.resolveConversation = resolveConversation;
window.closeConversation = closeConversation;
window.openNewChatModal = openNewChatModal;
window.closeNewChatModal = closeNewChatModal;
window.startNewChat = startNewChat;
window.filterConversations = filterConversations;
window.quickHelp = quickHelp;
window.attachFile = attachFile;
window.downloadAttachment = downloadAttachment;
window.setRating = setRating;
window.submitRating = submitRating;
window.closeRatingModal = closeRatingModal;