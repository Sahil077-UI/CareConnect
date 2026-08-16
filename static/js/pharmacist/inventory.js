// Inventory Management JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeTabs();
    initializeSearch();
    initializeFilter();
    initializeFlashMessages();
    initializeExpiryHighlight();
});

// ===== TABS FUNCTIONALITY =====
function initializeTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            // Remove active class from all tabs
            tabBtns.forEach(b => b.classList.remove('active'));
            
            // Add active class to clicked tab
            this.classList.add('active');
            
            // Hide all tab panes
            document.querySelectorAll('.tab-pane').forEach(pane => {
                pane.style.display = 'none';
            });
            
            // Show selected tab pane
            const tabId = this.dataset.tab;
            document.getElementById(`tab-${tabId}`).style.display = 'block';
        });
    });
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;
    
    searchInput.addEventListener('keyup', function() {
        const searchTerm = this.value.toLowerCase();
        const rows = document.querySelectorAll('.inventory-row');
        
        rows.forEach(row => {
            const medicineName = row.getAttribute('data-name');
            if (medicineName && medicineName.includes(searchTerm)) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
        });
    });
}

// ===== FILTER FUNCTIONALITY =====
function initializeFilter() {
    const filterSelect = document.getElementById('statusFilter');
    if (!filterSelect) return;
    
    filterSelect.addEventListener('change', function() {
        const status = this.value;
        const rows = document.querySelectorAll('.inventory-row');
        
        rows.forEach(row => {
            const rowStatus = row.getAttribute('data-status');
            if (status === '' || rowStatus === status) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
        });
    });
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

// ===== EXPIRY HIGHLIGHT =====
function initializeExpiryHighlight() {
    // Calculate days to expiry for each item
    const expiryElements = document.querySelectorAll('.expiry-info');
    
    expiryElements.forEach(element => {
        const expiryDateStr = element.querySelector('.expiry-date')?.textContent;
        if (expiryDateStr) {
            // Parse date (format: DD MMM YYYY)
            const parts = expiryDateStr.split(' ');
            if (parts.length === 3) {
                const day = parseInt(parts[0]);
                const month = getMonthNumber(parts[1]);
                const year = parseInt(parts[2]);
                
                if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
                    const expiryDate = new Date(year, month, day);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    
                    const diffTime = expiryDate - today;
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    
                    // Update or add expiry badge
                    let badge = element.querySelector('.expiry-badge');
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'expiry-badge';
                        element.appendChild(badge);
                    }
                    
                    if (diffDays < 0) {
                        badge.className = 'expiry-badge expired';
                        badge.textContent = 'Expired';
                    } else if (diffDays <= 7) {
                        badge.className = 'expiry-badge critical';
                        badge.textContent = `${diffDays} days`;
                    } else if (diffDays <= 30) {
                        badge.className = 'expiry-badge warning';
                        badge.textContent = `${diffDays} days`;
                    } else {
                        badge.className = 'expiry-badge normal';
                        badge.textContent = `${diffDays} days`;
                    }
                }
            }
        }
    });
}

// Helper function to get month number from month name
function getMonthNumber(monthName) {
    const months = {
        'Jan': 0, 'Feb': 1, 'Mar': 2, 'Apr': 3, 'May': 4, 'Jun': 5,
        'Jul': 6, 'Aug': 7, 'Sep': 8, 'Oct': 9, 'Nov': 10, 'Dec': 11
    };
    return months[monthName] || 0;
}

// ===== FORM VALIDATION =====
function validateInventoryForm(form) {
    const medicineName = form.querySelector('[name="medicine_name"]');
    const quantity = form.querySelector('[name="quantity"]');
    const price = form.querySelector('[name="price"]');
    
    if (!medicineName.value.trim()) {
        showToast('Please enter medicine name', 'warning');
        medicineName.focus();
        return false;
    }
    
    if (!quantity.value || parseInt(quantity.value) < 0) {
        showToast('Please enter a valid quantity', 'warning');
        quantity.focus();
        return false;
    }
    
    if (!price.value || parseFloat(price.value) < 0) {
        showToast('Please enter a valid price', 'warning');
        price.focus();
        return false;
    }
    
    return true;
}

// ===== CONFIRM DELETE =====
function confirmDelete(itemName) {
    showConfirmationDialog(
        'Delete Medicine',
        `Are you sure you want to delete ${itemName} from inventory?`,
        () => {
            // In production, this would submit a form
            showToast('Item deleted successfully', 'success');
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
                <button class="btn-primary" onclick="handleConfirm()">Delete</button>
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
            .confirmation-modal .btn-primary {
                background: var(--danger);
                color: white;
            }
            .confirmation-modal .btn-primary:hover {
                background: #d32f2f;
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(244, 67, 54, 0.3);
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

// ===== EXPORT FUNCTIONS =====
window.confirmDelete = confirmDelete;
window.validateInventoryForm = validateInventoryForm;