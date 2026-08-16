// ===== DISPENSE ORDER JAVASCRIPT =====

document.addEventListener('DOMContentLoaded', function() {
    initializeDispensePage();
    
    // Auto-select batch if only one option
    document.querySelectorAll('.batch-select').forEach(select => {
        if (select.options.length === 2) { // First option is placeholder
            select.selectedIndex = 1;
        }
    });
});

function initializeDispensePage() {
    // Add warning for low stock items
    checkLowStockItems();
    
    // Initialize tooltips
    initializeTooltips();
    
    // Add batch expiry warnings
    checkBatchExpiry();
}

function validateQuantity(input) {
    const max = parseInt(input.getAttribute('data-max'));
    let value = parseInt(input.value);
    
    if (isNaN(value) || value < 1) {
        input.value = 1;
        showNotification('Quantity must be at least 1', 'warning');
    } else if (value > max) {
        input.value = max;
        showNotification(`Maximum dispense quantity is ${max} units`, 'warning');
    }
    
    // Update the card style based on quantity
    updateCardStyle(input);
}

function incrementQuantity(btn) {
    const input = btn.parentElement.querySelector('.quantity-input');
    const max = parseInt(input.getAttribute('data-max'));
    let currentValue = parseInt(input.value) || 0;
    
    if (currentValue < max) {
        input.value = currentValue + 1;
        updateCardStyle(input);
    } else {
        showNotification(`Maximum quantity is ${max}`, 'info');
    }
}

function decrementQuantity(btn) {
    const input = btn.parentElement.querySelector('.quantity-input');
    let currentValue = parseInt(input.value) || 0;
    
    if (currentValue > 1) {
        input.value = currentValue - 1;
        updateCardStyle(input);
    }
}

function updateCardStyle(input) {
    const card = input.closest('.medicine-dispense-card');
    if (!card) return;
    
    const quantity = parseInt(input.value);
    const max = parseInt(input.getAttribute('data-max'));
    
    if (quantity >= max) {
        card.classList.add('full-quantity');
        card.classList.remove('partial-quantity');
    } else if (quantity > 0) {
        card.classList.add('partial-quantity');
        card.classList.remove('full-quantity');
    } else {
        card.classList.remove('partial-quantity', 'full-quantity');
    }
}

function checkLowStockItems() {
    const stockWarnings = document.querySelectorAll('.stock-warning');
    if (stockWarnings.length > 0) {
        showNotification(`${stockWarnings.length} item(s) have insufficient stock`, 'warning');
    }
}

function checkBatchExpiry() {
    const batchSelects = document.querySelectorAll('.batch-select');
    const today = new Date();
    
    batchSelects.forEach(select => {
        Array.from(select.options).forEach(option => {
            if (option.value && option.dataset.expiry) {
                const expiryDate = new Date(option.dataset.expiry);
                const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
                
                if (daysUntilExpiry <= 30 && daysUntilExpiry > 0) {
                    option.style.color = 'var(--warning)';
                    option.innerHTML += ' ⚠️ Expiring soon';
                } else if (daysUntilExpiry <= 0) {
                    option.style.color = 'var(--danger)';
                    option.innerHTML += ' ❌ Expired';
                    option.disabled = true;
                }
            }
        });
    });
}

function initializeTooltips() {
    // Add tooltips for batch options
    document.querySelectorAll('.batch-select option').forEach(option => {
        if (option.value && option.dataset.stock) {
            const stock = parseInt(option.dataset.stock);
            if (stock < 10) {
                option.setAttribute('title', `Low stock: only ${stock} units available`);
            }
        }
    });
}

function confirmDispense() {
    // Check if any quantities are entered
    const inputs = document.querySelectorAll('input[name^="quantity_"]');
    let hasQuantity = false;
    let totalItems = 0;
    
    inputs.forEach(input => {
        const value = parseInt(input.value);
        if (value > 0) {
            hasQuantity = true;
            totalItems += value;
        }
    });
    
    if (!hasQuantity) {
        showNotification('Please enter at least one quantity to dispense', 'error');
        return false;
    }
    
    // Show summary of items to dispense
    const confirmationMessage = `Are you sure you want to dispense ${totalItems} item(s)?\nThis action cannot be undone.`;
    
    if (confirm(confirmationMessage)) {
        showNotification('Processing dispense...', 'info');
        return true;
    }
    
    return false;
}

function showNotification(message, type = 'info') {
    // Check if notification container exists, if not create it
    let container = document.querySelector('.notification-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        Object.assign(container.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: '9999',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
        });
        document.body.appendChild(container);
    }
    
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    
    let icon = 'info-circle';
    let bgColor = 'var(--primary)';
    
    if (type === 'success') {
        icon = 'check-circle';
        bgColor = 'var(--success)';
    } else if (type === 'warning') {
        icon = 'exclamation-triangle';
        bgColor = 'var(--warning)';
    } else if (type === 'error') {
        icon = 'times-circle';
        bgColor = 'var(--danger)';
    }
    
    notification.innerHTML = `
        <i class="fas fa-${icon}"></i>
        <span>${message}</span>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    Object.assign(notification.style, {
        background: bgColor,
        color: 'white',
        padding: '12px 20px',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-lg)',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        minWidth: '300px',
        animation: 'slideIn 0.3s ease',
        position: 'relative'
    });
    
    const closeBtn = notification.querySelector('.notification-close');
    Object.assign(closeBtn.style, {
        background: 'none',
        border: 'none',
        color: 'white',
        marginLeft: 'auto',
        cursor: 'pointer',
        opacity: '0.7',
        padding: '0 5px'
    });
    
    container.appendChild(notification);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.style.animation = 'slideIn 0.3s ease reverse';
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
            }, 300);
        }
    }, 5000);
}

// Add keyboard shortcuts
document.addEventListener('keydown', function(e) {
    // Ctrl + Enter to submit form
    if (e.ctrlKey && e.key === 'Enter') {
        const submitBtn = document.querySelector('.btn-confirm');
        if (submitBtn && !submitBtn.disabled) {
            submitBtn.click();
        }
    }
    
    // Escape to cancel
    if (e.key === 'Escape') {
        const cancelBtn = document.querySelector('.btn-cancel');
        if (cancelBtn) {
            cancelBtn.click();
        }
    }
});

// Warn user before leaving if changes made
let formChanged = false;

document.querySelectorAll('input[name^="quantity_"], .batch-select, .notes-textarea').forEach(element => {
    element.addEventListener('change', function() {
        formChanged = true;
    });
});

window.addEventListener('beforeunload', function(e) {
    if (formChanged) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
    }
});

// Update max quantity when batch changes
document.querySelectorAll('.batch-select').forEach(select => {
    select.addEventListener('change', function() {
        const card = this.closest('.medicine-dispense-card');
        const quantityInput = card.querySelector('.quantity-input');
        const selectedOption = this.options[this.selectedIndex];
        
        if (selectedOption && selectedOption.dataset.stock) {
            const batchStock = parseInt(selectedOption.dataset.stock);
            const remainingQty = parseInt(quantityInput.getAttribute('data-max'));
            
            // Update max based on batch stock
            const newMax = Math.min(batchStock, remainingQty);
            quantityInput.max = newMax;
            quantityInput.setAttribute('data-max', newMax);
            
            if (parseInt(quantityInput.value) > newMax) {
                quantityInput.value = newMax;
            }
            
            // Show batch info
            showNotification(`Batch stock: ${batchStock} units`, 'info');
        }
    });
});