// Low Stock Alerts JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFilters();
    initializeSearch();
    initializeFlashMessages();
    highlightHighPriority();
});

// ===== FILTER FUNCTIONALITY =====
function initializeFilters() {
    const filterChips = document.querySelectorAll('.filter-chip');
    const severityFilter = document.getElementById('severityFilter');
    const alertCards = document.querySelectorAll('.alert-card');
    
    // Filter by status chips
    filterChips.forEach(chip => {
        chip.addEventListener('click', function() {
            // Update active chip
            filterChips.forEach(c => c.classList.remove('active'));
            this.classList.add('active');
            
            applyFilters();
        });
    });
    
    // Filter by severity
    if (severityFilter) {
        severityFilter.addEventListener('change', applyFilters);
    }
    
    function applyFilters() {
        const activeFilter = document.querySelector('.filter-chip.active')?.getAttribute('data-filter') || 'all';
        const severityValue = severityFilter?.value || '';
        
        alertCards.forEach(card => {
            const status = card.getAttribute('data-status');
            const severity = card.getAttribute('data-severity');
            
            let showCard = true;
            
            // Apply status filter
            if (activeFilter === 'pending' && status !== 'pending') showCard = false;
            if (activeFilter === 'resolved' && status !== 'resolved') showCard = false;
            if (activeFilter === 'high' && (severity !== 'high' || status !== 'pending')) showCard = false;
            
            // Apply severity filter
            if (severityValue && severity !== severityValue) showCard = false;
            
            card.style.display = showCard ? 'block' : 'none';
        });
    }
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.getElementById('searchAlerts');
    if (!searchInput) return;
    
    const alertCards = document.querySelectorAll('.alert-card');
    
    searchInput.addEventListener('keyup', function() {
        const searchTerm = this.value.toLowerCase();
        
        alertCards.forEach(card => {
            const medicineName = card.getAttribute('data-name');
            
            if (medicineName && medicineName.includes(searchTerm)) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    });
}

// ===== HIGHLIGHT HIGH PRIORITY =====
function highlightHighPriority() {
    const highPriorityCards = document.querySelectorAll('.alert-card[data-severity="high"][data-status="pending"]');
    
    highPriorityCards.forEach(card => {
        card.style.boxShadow = '0 0 0 2px var(--danger), var(--shadow-sm)';
        
        // Add pulse animation to priority badge
        const priorityBadge = card.querySelector('.priority-badge');
        if (priorityBadge) {
            priorityBadge.style.animation = 'pulse 2s infinite';
        }
    });
}

// ===== EXPORT ALERTS =====
function exportAlerts(format) {
    showToast(`Exporting alerts as ${format.toUpperCase()}...`, 'info');
    
    // In production, this would make an API call
    setTimeout(() => {
        showToast(`Alert report exported successfully`, 'success');
    }, 1500);
}

// ===== BULK RESOLVE =====
function bulkResolveAlerts() {
    const notes = document.getElementById('bulkResolutionNotes')?.value || '';
    const createPOs = document.getElementById('createPurchaseOrders')?.checked || false;
    
    showToast('Processing bulk resolve...', 'info');
    
    // In production, this would make an AJAX call
    setTimeout(() => {
        showToast('All pending alerts have been resolved', 'success');
        
        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('bulkResolveModal'));
        if (modal) modal.hide();
        
        // Reload page after short delay
        setTimeout(() => {
            window.location.reload();
        }, 1500);
    }, 2000);
}

// ===== CONFIRM RESOLVE =====
function confirmResolve(alertId, medicineName) {
    showConfirmationDialog(
        'Resolve Alert',
        `Are you sure you want to mark "${medicineName}" as resolved?`,
        () => {
            document.getElementById(`resolve-form-${alertId}`).submit();
        }
    );
}

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm) {
    const modal = document.createElement('div');
    modal.className = 'confirmation-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>${title}</h3>
                <button class="modal-close" onclick="this.closest('.confirmation-modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <p>${message}</p>
            </div>
            <div class="modal-footer">
                <button class="btn-secondary" onclick="this.closest('.confirmation-modal').remove()">Cancel</button>
                <button class="btn-primary success" onclick="handleConfirm()">Resolve</button>
            </div>
        </div>
    `;

    // Add modal styles if not already present
    if (!document.querySelector('#modalStyles')) {
        const style = document.createElement('style');
        style.id = 'modalStyles';
        style.textContent = `
            .confirmation-modal {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0,0,0,0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 9999;
                animation: fadeIn 0.3s ease;
            }
            .confirmation-modal .modal-content {
                background: white;
                border-radius: var(--radius-lg);
                width: 90%;
                max-width: 400px;
                overflow: hidden;
                animation: slideUp 0.3s ease;
            }
            .confirmation-modal .modal-header {
                padding: 20px 24px;
                background: #F8FAFD;
                border-bottom: 1px solid var(--border-color);
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .confirmation-modal .modal-header h3 {
                font-size: 1.1rem;
                font-weight: 600;
                color: var(--text-primary);
            }
            .confirmation-modal .modal-close {
                background: none;
                border: none;
                font-size: 1.2rem;
                cursor: pointer;
                color: var(--text-light);
            }
            .confirmation-modal .modal-body {
                padding: 24px;
            }
            .confirmation-modal .modal-footer {
                padding: 20px 24px;
                border-top: 1px solid var(--border-color);
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .confirmation-modal .btn-secondary,
            .confirmation-modal .btn-primary {
                padding: 10px 20px;
                border-radius: var(--radius-md);
                font-size: 0.9rem;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.3s ease;
                border: none;
            }
            .confirmation-modal .btn-secondary {
                background: #F8FAFD;
                color: var(--text-secondary);
                border: 1px solid var(--border-color);
            }
            .confirmation-modal .btn-secondary:hover {
                background: #E9ECF0;
            }
            .confirmation-modal .btn-primary.success {
                background: var(--success);
                color: white;
            }
            .confirmation-modal .btn-primary.success:hover {
                background: #2e7d32;
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    window.handleConfirm = function() {
        if (onConfirm) onConfirm();
        modal.remove();
        delete window.handleConfirm;
    };
}

// ===== FLASH MESSAGES =====
function initializeFlashMessages() {
    // Auto-hide flash messages after 5 seconds
    setTimeout(function() {
        const flashes = document.querySelectorAll('.flash-message');
        flashes.forEach(flash => {
            flash.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                flash.remove();
            }, 300);
        });
    }, 5000);
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Reuse toast from pharmacist_dashboard.js
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    // Fallback toast
    const toast = document.createElement('div');
    toast.className = `pharmacist-toast toast-${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    if (type === 'warning') icon = 'fa-exclamation-triangle';
    
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${message}</span>
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// ===== PULSE ANIMATION =====
// Add pulse animation for high priority alerts
const style = document.createElement('style');
style.textContent = `
    @keyframes pulse {
        0% {
            opacity: 1;
        }
        50% {
            opacity: 0.6;
        }
        100% {
            opacity: 1;
        }
    }
`;
document.head.appendChild(style);

// ===== EXPORT FUNCTIONS =====
window.exportAlerts = exportAlerts;
window.bulkResolveAlerts = bulkResolveAlerts;
window.confirmResolve = confirmResolve;