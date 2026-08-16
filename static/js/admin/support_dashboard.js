/**
 * Support Dashboard JavaScript
 * Handles support conversation functionality
 * Same logic as original, just formatted for purple theme
 */

// Make functions globally accessible
window.loadConversations = null;
window.selectConversation = null;
window.sendMessage = null;
window.updateConversationStatus = null;
window.handleKeyPress = null;
window.viewPatientDetails = null;

document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    // ===== SIDEBAR TOGGLE =====
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    const menuToggle = document.getElementById('menuToggle');
    const sidebarClose = document.getElementById('sidebarClose');

    function toggleSidebar() {
        sidebar.classList.toggle('show');
        sidebarOverlay.classList.toggle('show');
    }

    if (menuToggle) {
        menuToggle.addEventListener('click', toggleSidebar);
    }

    if (sidebarClose) {
        sidebarClose.addEventListener('click', toggleSidebar);
    }

    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', toggleSidebar);
    }

    // ===== DATE & TIME =====
    function updateDateTime() {
        const now = new Date();
        const timeElement = document.getElementById('currentDateTime');
        if (timeElement) {
            const options = { hour: '2-digit', minute: '2-digit', hour12: true };
            timeElement.textContent = now.toLocaleTimeString('en-US', options);
        }
    }

    updateDateTime();
    setInterval(updateDateTime, 60000);

    // ===== SUPPORT DASHBOARD VARIABLES =====
    let currentConversationId = null;
    let refreshInterval = null;

    // ===== DEFINE FUNCTIONS FIRST =====

    // Helper function for time ago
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

    function escapeHtml(text) {
        if (!text) return text;
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `alert alert-${type} alert-dismissible fade show position-fixed top-0 end-0 m-3`;
        notification.style.zIndex = '9999';
        notification.style.minWidth = '300px';
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'} me-2"></i>
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    function updateConversationCount(count) {
        const countElement = document.getElementById('conversationCount');
        if (countElement) {
            countElement.textContent = count;
        }
    }

    function displayConversations(conversations) {
        const container = document.getElementById('conversationsList');

        if (!conversations || conversations.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <p>No conversations found</p>
                </div>
            `;
            return;
        }

        let html = '';
        conversations.forEach(conv => {
            const unreadClass = conv.unread_count > 0 ? 'unread' : '';
            const timeAgo = getTimeAgo(conv.last_message_time);
            
            // Determine status class
            let statusClass = 'open';
            if (conv.status === 'assigned') statusClass = 'assigned';
            else if (conv.status === 'resolved') statusClass = 'resolved';
            else if (conv.status === 'closed') statusClass = 'closed';

            html += `
                <div class="conversation-item ${unreadClass}" onclick="selectConversation(${conv.id})">
                    ${conv.patient_image ? 
                        `<img src="/static/${conv.patient_image}" class="patient-avatar" alt="${conv.patient_name}" 
                            onerror="this.onerror=null; this.style.display='none'; this.parentNode.innerHTML+='<div class=\\'default-avatar\\'>${conv.patient_name ? conv.patient_name.charAt(0).toUpperCase() : 'P'}</div>';">` :
                        `<div class="default-avatar">${conv.patient_name ? conv.patient_name.charAt(0).toUpperCase() : 'P'}</div>`
                    }
                    <div class="conversation-info">
                        <h6>${conv.patient_name || 'Unknown'}</h6>
                        <p class="text-truncate">${conv.last_message || 'No messages'}</p>
                    </div>
                    <div class="conversation-meta">
                        <span class="status-badge ${statusClass}">${conv.status}</span>
                        ${conv.unread_count > 0 ? `<span class="unread-count">${conv.unread_count}</span>` : ''}
                        <small class="time-ago">${timeAgo}</small>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    function displayChat(conversation, messages) {
        try {
            // Update conversation subject and status
            document.getElementById('chatSubject').textContent = conversation.subject || 'Support Conversation';

            // Update status badge
            const statusText = document.getElementById('statusText');
            statusText.textContent = conversation.status || 'open';
            statusText.className = `status-badge ${conversation.status || 'open'}`;

            // Update assigned admin
            const assignedSpan = document.getElementById('assignedAdmin');
            if (assignedSpan) {
                if (conversation.admin_name) {
                    assignedSpan.innerHTML = `<i class="fas fa-check-circle text-success"></i> ${conversation.admin_name}`;
                } else {
                    assignedSpan.innerHTML = `<i class="fas fa-clock text-warning"></i> Unassigned`;
                }
            }

            // Update patient information
            document.getElementById('chatPatientName').textContent = conversation.patient_name || 'Unknown Patient';

            // Format patient info
            let patientInfo = '';
            if (conversation.patient_email) patientInfo += `📧 ${conversation.patient_email}`;
            if (conversation.patient_phone) patientInfo += ` | 📞 ${conversation.patient_phone}`;
            if (conversation.patient_age) patientInfo += ` | Age: ${conversation.patient_age}`;
            if (conversation.patient_gender) patientInfo += ` | ${conversation.patient_gender}`;
            document.getElementById('chatPatientInfo').textContent = patientInfo || 'No patient information available';

            // Update patient avatar
            const avatarContainer = document.getElementById('chatPatientAvatar');
            if (avatarContainer) {
                if (conversation.patient_image) {
                    avatarContainer.innerHTML = `<img src="/static/${conversation.patient_image}" 
                        class="patient-avatar" 
                        alt="${conversation.patient_name}"
                        onerror="this.onerror=null; this.style.display='none'; this.parentNode.innerHTML='<div class=\\'default-avatar\\'>${conversation.patient_name ? conversation.patient_name.charAt(0).toUpperCase() : 'P'}</div>';">`;
                } else {
                    avatarContainer.innerHTML = `<div class="default-avatar">${conversation.patient_name ? conversation.patient_name.charAt(0).toUpperCase() : 'P'}</div>`;
                }
            }

            // Set status select value
            const statusSelect = document.getElementById('statusSelect');
            if (statusSelect) {
                statusSelect.value = conversation.status || 'open';
            }

            // Enable/disable input based on conversation status
            const messageInput = document.getElementById('messageInput');
            const sendBtn = document.getElementById('sendBtn');

            if (messageInput && sendBtn) {
                if (conversation.status === 'resolved' || conversation.status === 'closed') {
                    messageInput.disabled = true;
                    sendBtn.disabled = true;
                    messageInput.placeholder = 'This conversation is closed';
                } else {
                    messageInput.disabled = false;
                    sendBtn.disabled = false;
                    messageInput.placeholder = 'Type your message...';
                }
            }

            // Display messages
            const messagesContainer = document.getElementById('chatMessages');
            if (!messagesContainer) return;

            let messagesHtml = '';

            if (messages && messages.length > 0) {
                messages.forEach(msg => {
                    const isAdmin = msg.sender_type === 'admin';
                    const time = new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                    const date = new Date(msg.created_at).toLocaleDateString();

                    messagesHtml += `
                        <div class="message ${isAdmin ? 'sent' : 'received'}">
                            <div class="message-content">
                                <div class="message-sender"><strong>${isAdmin ? 'Support Team' : (msg.sender_name || 'Patient')}</strong></div>
                                <div class="message-text">${escapeHtml(msg.message)}</div>
                                <div class="message-time">${date} ${time}</div>
                            </div>
                        </div>
                    `;
                });
            } else {
                messagesHtml = `
                    <div class="empty-state">
                        <i class="fas fa-comments"></i>
                        <p>No messages yet. Start the conversation!</p>
                    </div>
                `;
            }

            messagesContainer.innerHTML = messagesHtml;
            messagesContainer.scrollTop = messagesContainer.scrollHeight;

        } catch (error) {
            console.error('Error in displayChat:', error);
        }
    }

    function loadMessages(conversationId) {
        fetch(`/support/admin/conversation/${conversationId}`)
            .then(response => {
                if (!response.ok) throw new Error('Failed to load messages');
                return response.json();
            })
            .then(data => {
                displayChat(data.conversation, data.messages);
            })
            .catch(error => {
                console.error('Error loading messages:', error);
                showNotification('Failed to load messages', 'error');
            });
    }

    function loadStats() {
        fetch('/support/admin/stats')
            .then(response => response.json())
            .then(data => {
                document.getElementById('totalConversations').textContent = data.overall?.total_conversations || 0;
                document.getElementById('openConversations').textContent = (data.overall?.open || 0) + (data.overall?.assigned || 0);
                document.getElementById('resolvedConversations').textContent = data.overall?.resolved || 0;

                const avgRating = data.overall?.avg_rating ? data.overall.avg_rating.toFixed(1) : '0.0';
                document.getElementById('avgRating').textContent = avgRating;
            })
            .catch(error => {
                console.error('Error loading stats:', error);
            });
    }

    // ===== DEFINE WINDOW FUNCTIONS =====

    window.loadConversations = function () {
        const status = document.getElementById('statusFilter').value;
        const search = document.getElementById('searchInput').value;

        let url = `/support/admin/conversations?status=${status}`;
        if (search) {
            url += `&search=${encodeURIComponent(search)}`;
        }

        fetch(url)
            .then(response => {
                if (!response.ok) throw new Error('Failed to load conversations');
                return response.json();
            })
            .then(data => {
                displayConversations(data.conversations);
                updateConversationCount(data.conversations ? data.conversations.length : 0);
            })
            .catch(error => {
                console.error('Error loading conversations:', error);
                showNotification('Failed to load conversations', 'error');
            });
    };

    window.selectConversation = function (conversationId) {
        currentConversationId = conversationId;
        document.getElementById('chatContainer').style.display = 'flex';
        document.getElementById('noChatSelected').style.display = 'none';

        loadMessages(conversationId);
    };

    window.sendMessage = function () {
        const input = document.getElementById('messageInput');
        if (!input) return;

        const message = input.value.trim();

        if (!message) {
            showNotification('Please enter a message', 'warning');
            return;
        }

        if (!currentConversationId) {
            showNotification('No conversation selected', 'warning');
            return;
        }

        // Disable input while sending
        const sendBtn = document.getElementById('sendBtn');
        const originalText = sendBtn ? sendBtn.innerHTML : 'Send';
        if (sendBtn) {
            sendBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Sending...';
            sendBtn.disabled = true;
        }
        input.disabled = true;

        fetch(`/support/admin/conversation/${currentConversationId}/message`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message: message })
        })
            .then(async response => {
                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.error || 'Failed to send message');
                }
                return response.json();
            })
            .then(data => {
                if (data.success) {
                    input.value = '';
                    loadMessages(currentConversationId);
                    window.loadConversations(); // Refresh list to update last message
                } else {
                    showNotification('Error: ' + (data.error || 'Unknown error'), 'error');
                }
            })
            .catch(error => {
                console.error('Error sending message:', error);
                showNotification('Failed to send message: ' + error.message, 'error');
            })
            .finally(() => {
                // Re-enable input
                if (sendBtn) {
                    sendBtn.innerHTML = originalText;
                    sendBtn.disabled = false;
                }
                input.disabled = false;
                input.focus();
            });
    };

    window.updateConversationStatus = function () {
        const status = document.getElementById('statusSelect').value;

        if (!currentConversationId) return;

        fetch(`/support/admin/conversation/${currentConversationId}/status`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ status: status })
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showNotification('Status updated successfully', 'success');
                    window.loadConversations(); // Refresh list
                    
                    // Update status badge
                    const statusText = document.getElementById('statusText');
                    statusText.textContent = status;
                    statusText.className = `status-badge ${status}`;
                    
                    // Enable/disable input based on status
                    const messageInput = document.getElementById('messageInput');
                    const sendBtn = document.getElementById('sendBtn');
                    
                    if (messageInput && sendBtn) {
                        if (status === 'resolved' || status === 'closed') {
                            messageInput.disabled = true;
                            sendBtn.disabled = true;
                            messageInput.placeholder = 'This conversation is closed';
                        } else {
                            messageInput.disabled = false;
                            sendBtn.disabled = false;
                            messageInput.placeholder = 'Type your message...';
                        }
                    }
                } else {
                    showNotification('Failed to update status', 'error');
                }
            })
            .catch(error => {
                console.error('Error updating status:', error);
                showNotification('Error updating status', 'error');
            });
    };

    window.handleKeyPress = function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            window.sendMessage();
        }
    };

    window.viewPatientDetails = function () {
        if (!currentConversationId) {
            showNotification('No conversation selected', 'warning');
            return;
        }

        const modalContent = document.getElementById('patientDetailsContent');
        modalContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
            </div>
        `;

        const modal = new bootstrap.Modal(document.getElementById('patientDetailsModal'));
        modal.show();

        fetch(`/support/admin/conversation/${currentConversationId}`)
            .then(response => {
                if (!response.ok) throw new Error('Failed to load conversation');
                return response.json();
            })
            .then(data => {
                const patient = data.conversation;
                
                // Update view full profile button
                const viewBtn = document.getElementById('viewFullProfileBtn');
                if (viewBtn && patient.patient_id) {
                    viewBtn.href = `/admin/users/patients/${patient.patient_id}/view`;
                }

                let html = `
                    <div class="text-center mb-4">
                        ${patient.patient_image ? 
                            `<img src="/static/${patient.patient_image}" 
                                class="rounded-circle" 
                                style="width: 100px; height: 100px; object-fit: cover; border: 3px solid var(--primary);"
                                onerror="this.onerror=null; this.style.display='none'; this.parentNode.innerHTML+='<div class=\\'default-avatar mx-auto\\' style=\\'width:100px;height:100px;font-size:48px;border-radius:50%;background:var(--primary);color:white;display:flex;align-items:center;justify-content:center;\\'>${patient.patient_name ? patient.patient_name.charAt(0).toUpperCase() : 'P'}</div>';">` :
                            `<div class="default-avatar mx-auto" style="width: 100px; height: 100px; font-size: 48px; border-radius: 50%; background: var(--primary); color: white; display: flex; align-items: center; justify-content: center;">
                                ${patient.patient_name ? patient.patient_name.charAt(0).toUpperCase() : 'P'}
                            </div>`
                        }
                        <h5 class="mt-3">${patient.patient_name || 'Unknown'}</h5>
                    </div>
                    <table class="table table-bordered">
                        <tr>
                            <th style="width: 40%">Patient ID</th>
                            <td>#${patient.patient_id || 'N/A'}</td>
                        </tr>
                        <tr>
                            <th>Email</th>
                            <td>${patient.patient_email || 'N/A'}</td>
                        </tr>
                        <tr>
                            <th>Phone</th>
                            <td>${patient.patient_phone || 'N/A'}</td>
                        </tr>
                        <tr>
                            <th>Age / Gender</th>
                            <td>${patient.patient_age || '?'} years / ${patient.patient_gender || 'N/A'}</td>
                        </tr>
                    </table>
                `;

                modalContent.innerHTML = html;
            })
            .catch(error => {
                console.error('Error loading patient details:', error);
                modalContent.innerHTML = `
                    <div class="alert alert-danger">
                        <i class="fas fa-exclamation-circle"></i>
                        Failed to load patient details
                    </div>
                `;
            });
    };

    // ===== NOW CALL THE FUNCTIONS =====
    window.loadConversations();
    loadStats();

    // Auto-refresh every 30 seconds
    refreshInterval = setInterval(function () {
        if (currentConversationId) {
            loadMessages(currentConversationId);
        }
        window.loadConversations();
        loadStats();
    }, 30000);

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }

    window.addEventListener('resize', handleResize);

    // Clean up interval on page unload
    window.addEventListener('beforeunload', function () {
        if (refreshInterval) {
            clearInterval(refreshInterval);
        }
    });

    console.log('Support dashboard initialized');
});