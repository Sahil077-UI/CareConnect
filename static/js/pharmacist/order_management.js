// Order Management JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
    initializeFilterChips();
    initializeProgressBars();
    initializeOrderActions();
});

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;

    let searchTimeout;
    
    searchInput.addEventListener('keyup', function(e) {
        clearTimeout(searchTimeout);
        const searchTerm = this.value.toLowerCase();
        
        searchTimeout = setTimeout(() => {
            filterOrdersBySearch(searchTerm);
        }, 300);
    });
}

function filterOrdersBySearch(searchTerm) {
    const orderCards = document.querySelectorAll('.order-card');
    let visibleCount = 0;
    
    orderCards.forEach(card => {
        const patientName = card.querySelector('.order-info h3')?.textContent.toLowerCase() || '';
        const orderId = card.querySelector('.order-id')?.textContent.toLowerCase() || '';
        const doctorName = card.querySelector('.detail-item:last-child .detail-value')?.textContent.toLowerCase() || '';
        
        if (patientName.includes(searchTerm) || 
            orderId.includes(searchTerm) || 
            doctorName.includes(searchTerm) ||
            searchTerm === '') {
            card.style.display = 'block';
            visibleCount++;
        } else {
            card.style.display = 'none';
        }
    });
    
    // Show/hide empty state message
    toggleEmptyState(visibleCount, searchTerm);
}

function toggleEmptyState(visibleCount, searchTerm) {
    const emptyState = document.querySelector('.empty-state');
    const ordersGrid = document.querySelector('.orders-grid');
    
    if (visibleCount === 0 && searchTerm !== '') {
        // Create temporary empty state
        let tempEmpty = document.querySelector('.temp-empty-state');
        if (!tempEmpty) {
            tempEmpty = document.createElement('div');
            tempEmpty.className = 'empty-state temp-empty-state';
            tempEmpty.innerHTML = `
                <div class="empty-icon">
                    <i class="fas fa-search"></i>
                </div>
                <h3>No Results Found</h3>
                <p>No orders match "${searchTerm}". Try a different search term.</p>
                <button class="btn-secondary" onclick="clearSearch()">
                    <i class="fas fa-times"></i> Clear Search
                </button>
            `;
            ordersGrid.appendChild(tempEmpty);
        }
    } else {
        const tempEmpty = document.querySelector('.temp-empty-state');
        if (tempEmpty) tempEmpty.remove();
    }
}

function clearSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (searchInput) {
        searchInput.value = '';
        filterOrdersBySearch('');
    }
}

// ===== FILTER CHIPS =====
function initializeFilterChips() {
    const filterChips = document.querySelectorAll('.filter-chip');
    
    filterChips.forEach(chip => {
        chip.addEventListener('click', function(e) {
            // The link will handle the navigation
            // This just adds a loading effect
            showToast('Loading orders...', 'info');
        });
    });
}

// ===== PROGRESS BARS =====
function initializeProgressBars() {
    const progressBars = document.querySelectorAll('.progress-bar-fill');
    
    progressBars.forEach(bar => {
        const width = parseInt(bar.style.width) || 0;
        if (width === 100) {
            bar.style.background = 'linear-gradient(90deg, #2E7D32, #4CAF50)';
        } else if (width > 50) {
            bar.style.background = 'linear-gradient(90deg, #1976D2, #42A5F5)';
        } else {
            bar.style.background = 'linear-gradient(90deg, #FF9800, #FFB74D)';
        }
    });
}

// ===== ORDER ACTIONS =====
function initializeOrderActions() {
    // Add click handlers for action buttons that aren't links
    document.querySelectorAll('.btn-icon.dispense').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            const orderId = this.closest('.order-actions')?.querySelector('a[href*="view_order"]')?.href.split('/').pop();
            if (orderId) {
                dispenseOrder(orderId);
            }
        });
    });
}

function dispenseOrder(orderId) {
    showConfirmationDialog(
        'Dispense Order',
        'Are you sure you want to dispense this order?',
        () => {
            showToast('Processing order...', 'info');
            window.location.href = `/pharmacist/dispense/${orderId}`;
        }
    );
}

function cancelOrder(orderId) {
    showConfirmationDialog(
        'Cancel Order',
        'Are you sure you want to cancel this order? This action cannot be undone.',
        () => {
            showToast('Cancelling order...', 'info');
            
            fetch(`/pharmacist/orders/${orderId}/cancel`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: `reason=Pharmacist initiated cancellation`
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast('Order cancelled successfully', 'success');
                    setTimeout(() => {
                        window.location.reload();
                    }, 1500);
                } else {
                    showToast(data.message || 'Failed to cancel order', 'error');
                }
            })
            .catch(error => {
                console.error('Error cancelling order:', error);
                showToast('Failed to cancel order', 'error');
            });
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
                <button class="btn-primary" id="confirmActionBtn">Confirm</button>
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
                border-radius: 12px;
                width: 90%;
                max-width: 400px;
                overflow: hidden;
                animation: slideUp 0.3s ease;
            }
            .confirmation-modal .modal-header {
                padding: 20px 24px;
                background: #F8FAFD;
                border-bottom: 1px solid #E5E9F0;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .confirmation-modal .modal-header h3 {
                font-size: 1.1rem;
                font-weight: 600;
                color: #1A2E35;
            }
            .confirmation-modal .modal-close {
                background: none;
                border: none;
                font-size: 1.2rem;
                cursor: pointer;
                color: #95A5A6;
            }
            .confirmation-modal .modal-body {
                padding: 24px;
            }
            .confirmation-modal .modal-footer {
                padding: 20px 24px;
                border-top: 1px solid #E5E9F0;
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .confirmation-modal .btn-secondary,
            .confirmation-modal .btn-primary {
                padding: 10px 20px;
                border-radius: 8px;
                font-size: 0.9rem;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.3s ease;
                border: none;
            }
            .confirmation-modal .btn-secondary {
                background: #F8FAFD;
                color: #4A5A6E;
                border: 1px solid #E5E9F0;
            }
            .confirmation-modal .btn-secondary:hover {
                background: #E9ECF0;
            }
            .confirmation-modal .btn-primary {
                background: #1976D2;
                color: white;
            }
            .confirmation-modal .btn-primary:hover {
                background: #1565C0;
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    document.getElementById('confirmActionBtn').addEventListener('click', function() {
        if (onConfirm) onConfirm();
        modal.remove();
    });

    modal.querySelector('.modal-close').addEventListener('click', () => {
        modal.remove();
    });
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Use the global showToast if available
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    // Remove existing toast
    const existingToast = document.querySelector('.pharmacist-toast');
    if (existingToast) existingToast.remove();
    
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
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}

// ===== EXPORT FUNCTIONS =====
window.dispenseOrder = dispenseOrder;
window.cancelOrder = cancelOrder;
window.clearSearch = clearSearch;