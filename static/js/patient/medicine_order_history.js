// Medicine Order History JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
    initializeFilterTabs();
    loadOrderStats();
});

// ===== INITIALIZATION =====
function initializeFilterTabs() {
    // Add click handlers to filter tabs
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', function(e) {
            const filter = this.getAttribute('onclick')?.match(/'([^']+)'/)?.[1] || 'all';
            filterOrders(filter);
        });
    });
}

// ===== FILTER ORDERS =====
function filterOrders(filter) {
    // Update active tab
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.classList.remove('active');
        // Check if this tab has the matching filter
        if (tab.getAttribute('onclick')?.includes(`'${filter}'`)) {
            tab.classList.add('active');
        }
    });
    
    const rows = document.querySelectorAll('.order-row');
    let visibleCount = 0;
    
    rows.forEach(row => {
        const status = row.dataset.status?.toLowerCase() || '';
        let showRow = true;
        
        if (filter === 'pending') {
            showRow = status === 'pending';
        } else if (filter === 'dispensed') {
            showRow = status === 'dispensed' || status === 'completed';
        } else if (filter === 'cancelled') {
            showRow = status === 'cancelled';
        } else if (filter === 'partial') {
            showRow = status === 'partially_dispensed';
        }
        
        row.style.display = showRow ? '' : 'none';
        if (showRow) visibleCount++;
    });
    
    // Show/hide empty state message
    toggleEmptyState(filter, visibleCount);
}

function toggleEmptyState(filter, visibleCount) {
    const container = document.querySelector('.orders-card');
    if (!container) return;
    
    // Remove any existing dynamic empty state
    const existingEmpty = container.querySelector('.empty-state-dynamic');
    if (existingEmpty) existingEmpty.remove();
    
    if (visibleCount === 0) {
        const emptyState = document.createElement('div');
        emptyState.className = 'empty-state empty-state-dynamic';
        
        let message = '';
        let icon = 'fa-pills';
        
        switch(filter) {
            case 'pending':
                message = 'No pending orders found';
                icon = 'fa-clock';
                break;
            case 'dispensed':
                message = 'No dispensed orders found';
                icon = 'fa-check-circle';
                break;
            case 'cancelled':
                message = 'No cancelled orders found';
                icon = 'fa-times-circle';
                break;
            default:
                message = 'No orders found';
                icon = 'fa-pills';
        }
        
        emptyState.innerHTML = `
            <div class="empty-icon">
                <i class="fas ${icon}"></i>
            </div>
            <h3>${message}</h3>
            <p>Try changing your filter or place a new order.</p>
            <a href="/patient/prescriptions" class="btn-primary">
                <i class="fas fa-prescription"></i>
                View Prescriptions
            </a>
        `;
        
        container.appendChild(emptyState);
    }
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;
    
    let searchTimeout;
    
    searchInput.addEventListener('keyup', function(e) {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            performSearch(this.value);
        }, 300);
    });
}

function performSearch(searchTerm) {
    searchTerm = searchTerm.toLowerCase().trim();
    const rows = document.querySelectorAll('.order-row');
    let visibleCount = 0;
    
    rows.forEach(row => {
        const orderId = row.querySelector('.order-id')?.textContent.toLowerCase() || '';
        const prescriptionId = row.querySelector('.prescription-id')?.textContent.toLowerCase() || '';
        const date = row.querySelector('.order-date')?.textContent.toLowerCase() || '';
        const items = row.querySelector('.item-count')?.textContent.toLowerCase() || '';
        
        const matches = orderId.includes(searchTerm) || 
                       prescriptionId.includes(searchTerm) || 
                       date.includes(searchTerm) ||
                       items.includes(searchTerm);
        
        if (matches) {
            row.style.display = '';
            visibleCount++;
        } else {
            row.style.display = 'none';
        }
    });
    
    // Get current active filter
    const activeTab = document.querySelector('.filter-tab.active');
    const currentFilter = activeTab?.getAttribute('onclick')?.match(/'([^']+)'/)?.[1] || 'all';
    
    // If no results and search term exists, show message
    if (visibleCount === 0 && searchTerm.length > 0) {
        showNoSearchResults(searchTerm);
    } else {
        // Remove any existing no-results message
        const existingMsg = document.querySelector('.no-search-results');
        if (existingMsg) existingMsg.remove();
    }
}

function showNoSearchResults(searchTerm) {
    const container = document.querySelector('.orders-card');
    if (!container) return;
    
    // Remove existing message
    const existingMsg = document.querySelector('.no-search-results');
    if (existingMsg) existingMsg.remove();
    
    const noResults = document.createElement('div');
    noResults.className = 'empty-state no-search-results';
    noResults.innerHTML = `
        <div class="empty-icon">
            <i class="fas fa-search"></i>
        </div>
        <h3>No Results Found</h3>
        <p>No orders match "${searchTerm}"</p>
        <button class="btn-secondary" onclick="clearSearch()">
            <i class="fas fa-times"></i> Clear Search
        </button>
    `;
    
    container.appendChild(noResults);
}

function clearSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (searchInput) {
        searchInput.value = '';
        performSearch('');
        
        // Reset to current filter
        const activeTab = document.querySelector('.filter-tab.active');
        if (activeTab) {
            const filter = activeTab.getAttribute('onclick')?.match(/'([^']+)'/)?.[1] || 'all';
            filterOrders(filter);
        }
    }
}

// ===== LOAD ORDER STATISTICS =====
function loadOrderStats() {
    // Stats are already loaded from backend
    // This function can be used to update stats dynamically if needed
}

// ===== TRACK ORDER =====
function trackOrder(orderId) {
    const modal = document.getElementById('trackOrderModal');
    if (!modal) return;
    
    document.getElementById('trackOrderId').textContent = orderId;
    modal.classList.add('show');
    
    // Fetch real tracking data if available
    fetch(`/patient/order/${orderId}/track`)
        .then(response => response.json())
        .then(data => {
            updateTrackingModal(data);
        })
        .catch(error => {
            console.error('Error fetching tracking data:', error);
            // Use mock data as fallback
        });
}

function updateTrackingModal(data) {
    // Update tracking steps based on order status
    const steps = document.querySelectorAll('.tracking-step');
    if (!steps.length) return;
    
    // Reset all steps
    steps.forEach(step => {
        step.classList.remove('completed', 'active');
    });
    
    // Update based on status
    const status = data.status?.toLowerCase() || '';
    
    if (status === 'pending') {
        steps[0]?.classList.add('completed');
        steps[1]?.classList.add('active');
    } else if (status === 'dispensed') {
        steps[0]?.classList.add('completed');
        steps[1]?.classList.add('completed');
        steps[2]?.classList.add('completed');
        steps[3]?.classList.add('active');
    } else if (status === 'completed') {
        steps.forEach(step => step.classList.add('completed'));
    }
}

function closeTrackModal() {
    document.getElementById('trackOrderModal')?.classList.remove('show');
}

// ===== CANCEL ORDER =====
function cancelOrder(orderId) {
    showConfirmationDialog(
        'Cancel Order',
        'Are you sure you want to cancel this order? This action cannot be undone.',
        () => {
            // Show loading state
            showToast('Cancelling order...', 'info');
            
            // Make API call to cancel order
            fetch(`/patient/order/${orderId}/cancel`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast('Order cancelled successfully', 'success');
                    
                    // Update UI
                    const row = document.querySelector(`.order-row[data-order-id="${orderId}"]`) || 
                               event?.target?.closest('.order-row');
                    
                    if (row) {
                        row.dataset.status = 'cancelled';
                        const statusCell = row.querySelector('.status-badge');
                        if (statusCell) {
                            statusCell.className = 'status-badge status-cancelled';
                            statusCell.innerHTML = '<i class="fas fa-times-circle"></i> Cancelled';
                        }
                        
                        // Disable action buttons
                        const buttons = row.querySelectorAll('.action-btn');
                        buttons.forEach(btn => {
                            if (btn.classList.contains('cancel-btn')) {
                                btn.disabled = true;
                                btn.style.opacity = '0.5';
                            }
                        });
                    }
                    
                    // Reload after 2 seconds to refresh data
                    setTimeout(() => location.reload(), 2000);
                } else {
                    showToast(data.message || 'Failed to cancel order', 'error');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showToast('Failed to cancel order', 'error');
            });
        }
    );
}

// ===== REORDER =====
function reorder(orderId) {
    showConfirmationDialog(
        'Place Reorder',
        'Create a new order with the same items?',
        () => {
            showToast('Processing reorder...', 'info');
            
            fetch(`/patient/order/${orderId}/reorder`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast('Reorder placed successfully!', 'success');
                    
                    // Redirect to new order or refresh
                    setTimeout(() => {
                        window.location.href = '/patient/medicine-orders';
                    }, 1500);
                } else {
                    showToast(data.message || 'Failed to place reorder', 'error');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showToast('Failed to place reorder', 'error');
            });
        }
    );
}

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm, onCancel) {
    // Remove any existing modal
    const existingModal = document.querySelector('.confirmation-modal');
    if (existingModal) existingModal.remove();
    
    const modal = document.createElement('div');
    modal.className = 'confirmation-modal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 400px;">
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
                <button class="btn-secondary" onclick="handleCancel()">Cancel</button>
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
                overflow: hidden;
                animation: slideUp 0.3s ease;
            }
            .confirmation-modal .modal-header {
                padding: 16px 20px;
                background: #F8FAFD;
                border-bottom: 1px solid #E5E9F0;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .confirmation-modal .modal-header h3 {
                font-size: 1.1rem;
                font-weight: 600;
                margin: 0;
            }
            .confirmation-modal .modal-close {
                background: none;
                border: none;
                font-size: 1.2rem;
                cursor: pointer;
                color: #95A5A6;
            }
            .confirmation-modal .modal-body {
                padding: 20px;
            }
            .confirmation-modal .modal-footer {
                padding: 16px 20px;
                border-top: 1px solid #E5E9F0;
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .confirmation-modal .btn-secondary {
                padding: 10px 20px;
                border: 1px solid #E5E9F0;
                background: white;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            .confirmation-modal .btn-secondary:hover {
                background: #F8FAFD;
            }
            .confirmation-modal .btn-primary {
                padding: 10px 20px;
                background: #2A7A8C;
                color: white;
                border: none;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            .confirmation-modal .btn-primary:hover {
                background: #1E5F6E;
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes slideUp {
                from { transform: translateY(20px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    // Handle confirm button click
    document.getElementById('confirmActionBtn').addEventListener('click', function() {
        if (onConfirm) onConfirm();
        modal.remove();
    });

    // Handle cancel
    window.handleCancel = function() {
        if (onCancel) onCancel();
        modal.remove();
        delete window.handleCancel;
    };
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Remove existing toast
    const existingToast = document.querySelector('.toast-notification');
    if (existingToast) existingToast.remove();

    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    if (type === 'warning') icon = 'fa-exclamation-triangle';
    
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${message}</span>
    `;

    // Add toast styles if not present
    if (!document.querySelector('#toastStyles')) {
        const style = document.createElement('style');
        style.id = 'toastStyles';
        style.textContent = `
            .toast-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 20px;
                background: #2A7A8C;
                color: white;
                border-radius: 8px;
                display: flex;
                align-items: center;
                gap: 10px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 10000;
                animation: slideInRight 0.3s ease;
                max-width: 350px;
            }
            .toast-notification.toast-success {
                background: #27AE60;
            }
            .toast-notification.toast-error {
                background: #E74C3C;
            }
            .toast-notification.toast-warning {
                background: #F39C12;
            }
            .toast-notification.toast-info {
                background: #3498DB;
            }
            @keyframes slideInRight {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}

// ===== EXPORT FUNCTIONS =====
window.filterOrders = filterOrders;
window.trackOrder = trackOrder;
window.closeTrackModal = closeTrackModal;
window.cancelOrder = cancelOrder;
window.reorder = reorder;
window.clearSearch = clearSearch;