// Order Medicine JavaScript

document.addEventListener('DOMContentLoaded', function() {
    calculateTotals();
});

// ===== QUANTITY CONTROLS =====
function increaseQty(btn) {
    const input = btn.previousElementSibling;
    const currentValue = parseInt(input.value);
    if (currentValue < 10) {
        input.value = currentValue + 1;
        updateRowTotal(input);
    }
}

function decreaseQty(btn) {
    const input = btn.nextElementSibling;
    const currentValue = parseInt(input.value);
    if (currentValue > 1) {
        input.value = currentValue - 1;
        updateRowTotal(input);
    }
}

function updateTotal(input) {
    updateRowTotal(input);
}

function updateRowTotal(input) {
    const row = input.closest('tr');
    const priceCell = row.querySelector('.price');
    const totalCell = row.querySelector('.total-price');
    
    const price = parseFloat(priceCell.textContent.replace('₹', ''));
    const quantity = parseInt(input.value);
    const total = price * quantity;
    
    totalCell.textContent = `₹${total}`;
    
    calculateTotals();
}

function calculateTotals() {
    const totalCells = document.querySelectorAll('.total-price');
    let subtotal = 0;
    
    totalCells.forEach(cell => {
        const value = parseFloat(cell.textContent.replace('₹', ''));
        subtotal += value;
    });
    
    const deliveryCharge = 50;
    const grandTotal = subtotal + deliveryCharge;
    
    document.querySelector('.subtotal').textContent = `₹${subtotal}`;
    document.querySelector('.grand-total').textContent = `₹${grandTotal}`;
}

// ===== ADDRESS MANAGEMENT =====
function editAddress() {
    // In production, this would open an address modal
    showToast('Address change feature coming soon', 'info');
}

// ===== ORDER CONFIRMATION =====
function confirmOrder(event) {
    event.preventDefault();
    
    const paymentMethod = document.querySelector('input[name="payment"]:checked');
    if (!paymentMethod) {
        showToast('Please select a payment method', 'warning');
        return false;
    }
    
    showConfirmationDialog(
        'Confirm Order',
        'Are you sure you want to place this order?',
        () => {
            // Submit the order
            window.location.href = event.target.href;
        },
        () => {
            // Do nothing
        }
    );
    
    return false;
}

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm, onCancel) {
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
                <button class="btn-secondary" onclick="handleCancel()">No, Review</button>
                <button class="btn-primary" onclick="handleConfirm()">Yes, Place Order</button>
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

    window.handleConfirm = function() {
        if (onConfirm) onConfirm();
        modal.remove();
        delete window.handleConfirm;
        delete window.handleCancel;
    };

    window.handleCancel = function() {
        if (onCancel) onCancel();
        modal.remove();
        delete window.handleConfirm;
        delete window.handleCancel;
    };
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Check if toast function exists from dashboard
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    // Fallback toast implementation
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

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// ===== EXPORT FUNCTIONS =====
window.increaseQty = increaseQty;
window.decreaseQty = decreaseQty;
window.updateTotal = updateTotal;
window.editAddress = editAddress;
window.confirmOrder = confirmOrder;