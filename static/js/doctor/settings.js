// Settings JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFeeValidation();
    initializeFormHandlers();
});

// ===== FEE VALIDATION =====
function initializeFeeValidation() {
    const feeInput = document.querySelector('input[name="consultation_fees"]');
    if (!feeInput) return;

    feeInput.addEventListener('input', function() {
        let value = this.value;
        
        // Remove any non-numeric characters
        value = value.replace(/[^0-9]/g, '');
        
        // Ensure it's a number
        if (value) {
            let numValue = parseInt(value);
            
            // Apply min/max constraints
            if (numValue < 0) numValue = 0;
            if (numValue > 100000) numValue = 100000;
            
            this.value = numValue;
            
            // Visual feedback
            if (numValue >= 0) {
                this.style.borderColor = 'var(--success)';
            }
        } else {
            this.style.borderColor = 'var(--border-color)';
        }
    });

    feeInput.addEventListener('blur', function() {
        if (!this.value) {
            this.value = 0;
        }
    });
}

// ===== FORM HANDLERS =====
function initializeFormHandlers() {
    // Availability form
    const availabilityForm = document.querySelector('form[action*="update_availability"]');
    if (availabilityForm) {
        availabilityForm.addEventListener('submit', function(e) {
            const selectedStatus = this.querySelector('input[name="availability_status"]:checked');
            
            if (!selectedStatus) {
                e.preventDefault();
                showToast('Please select an availability status', 'warning');
                return false;
            }
            
            const currentStatus = document.querySelector('.status-value')?.textContent.trim();
            if (currentStatus === selectedStatus.value) {
                e.preventDefault();
                showToast(`You are already set as ${currentStatus}`, 'info');
                return false;
            }
            
            return true;
        });
    }

    // Fees form
    const feesForm = document.querySelector('form[action*="update_fees"]');
    if (feesForm) {
        feesForm.addEventListener('submit', function(e) {
            const feesInput = this.querySelector('input[name="consultation_fees"]');
            const fees = parseInt(feesInput.value);
            
            if (isNaN(fees) || fees < 0) {
                e.preventDefault();
                showToast('Please enter a valid consultation fee', 'warning');
                feesInput.focus();
                return false;
            }
            
            if (fees > 100000) {
                e.preventDefault();
                showToast('Consultation fee cannot exceed ₹100,000', 'warning');
                feesInput.focus();
                return false;
            }
            
            return true;
        });
    }
}

// ===== CONFIRMATION DIALOGS =====
function showDeactivateConfirmation() {
    showConfirmationDialog(
        'Deactivate Account',
        'Are you sure you want to deactivate your account? You can reactivate it later by contacting support.',
        () => {
            showToast('Account deactivation feature coming soon', 'info');
        }
    );
}

function showDeleteConfirmation() {
    showConfirmationDialog(
        '⚠️ Permanently Delete Account',
        'This action will permanently delete all your data including profile, appointments, and patient records.\n\nThis cannot be undone.\n\nAre you absolutely sure?',
        () => {
            // In production, this would make an API call
            showToast('Account deletion feature coming soon', 'info');
        },
        'danger'
    );
}

function showConfirmationDialog(title, message, onConfirm, type = 'default') {
    const modal = document.createElement('div');
    modal.className = `confirmation-modal ${type}`;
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
                <button class="btn-${type === 'danger' ? 'danger' : 'primary'}" onclick="handleConfirm()">
                    ${type === 'danger' ? 'Delete Account' : 'Confirm'}
                </button>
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
                background: rgba(0, 0, 0, 0.5);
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
                max-width: 450px;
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
                font-size: 1.2rem;
                font-weight: 600;
                color: var(--text-primary);
            }
            .confirmation-modal.danger .modal-header {
                border-bottom-color: var(--danger);
            }
            .confirmation-modal.danger .modal-header h3 {
                color: var(--danger);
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
            .confirmation-modal .modal-body p {
                color: var(--text-secondary);
                line-height: 1.6;
                white-space: pre-line;
            }
            .confirmation-modal .modal-footer {
                padding: 20px 24px;
                border-top: 1px solid var(--border-color);
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .confirmation-modal .btn-secondary,
            .confirmation-modal .btn-primary,
            .confirmation-modal .btn-danger {
                padding: 10px 24px;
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
                background: var(--primary);
                color: white;
            }
            .confirmation-modal .btn-primary:hover {
                background: var(--primary-dark);
                transform: translateY(-2px);
                box-shadow: var(--shadow-md);
            }
            .confirmation-modal .btn-danger {
                background: var(--danger);
                color: white;
            }
            .confirmation-modal .btn-danger:hover {
                background: #d32f2f;
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(244, 67, 54, 0.3);
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes slideUp {
                from {
                    transform: translateY(20px);
                    opacity: 0;
                }
                to {
                    transform: translateY(0);
                    opacity: 1;
                }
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
    // Check if toast function exists from dashboard
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    // Fallback toast
    const toast = document.createElement('div');
    toast.className = `doctor-toast toast-${type}`;
    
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
window.showDeactivateConfirmation = showDeactivateConfirmation;
window.showDeleteConfirmation = showDeleteConfirmation;