// Patient Profile JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeProfileForm();
    initializeImagePreview();
    initializeEmergencyContact();
});

// ===== PROFILE FORM INITIALIZATION =====
function initializeProfileForm() {
    const form = document.getElementById('profileForm');
    if (!form) return;

    // Form validation
    const inputs = form.querySelectorAll('input[required]');
    inputs.forEach(input => {
        input.addEventListener('input', function() {
            validateField(this);
        });
    });

    // Auto-save draft functionality
    let autoSaveTimer;
    form.addEventListener('input', function() {
        clearTimeout(autoSaveTimer);
        autoSaveTimer = setTimeout(() => {
            saveDraft();
        }, 2000);
    });
}

// ===== FIELD VALIDATION =====
function validateField(field) {
    const isValid = field.checkValidity();
    
    if (isValid) {
        field.classList.remove('invalid');
        field.classList.add('valid');
    } else {
        field.classList.remove('valid');
        field.classList.add('invalid');
    }
}

// ===== IMAGE PREVIEW =====
function initializeImagePreview() {
    const fileInput = document.getElementById('fileInput');
    if (!fileInput) return;

    fileInput.addEventListener('change', function(e) {
        previewImage(this);
    });
}

function previewImage(input) {
    const preview = document.getElementById('profileImage');
    if (!preview) return;

    if (input.files && input.files[0]) {
        const reader = new FileReader();
        
        reader.onload = function(e) {
            preview.src = e.target.result;
            
            // Show success toast
            showToast('Profile picture updated', 'success');
        }
        
        reader.readAsDataURL(input.files[0]);
    }
}

// ===== EMERGENCY CONTACT MODAL =====
function initializeEmergencyContact() {
    // Close modal when clicking outside
    const modal = document.getElementById('emergencyModal');
    if (!modal) return;

    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            hideEmergencyModal();
        }
    });
}

function showEmergencyModal() {
    const modal = document.getElementById('emergencyModal');
    if (!modal) return;

    // Populate modal with current values
    document.getElementById('modal_emergency_name').value = 
        document.getElementById('emergency_name').value;
    document.getElementById('modal_emergency_phone').value = 
        document.getElementById('emergency_phone').value;
    document.getElementById('modal_emergency_relation').value = 
        document.getElementById('emergency_relation').value;

    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

function hideEmergencyModal() {
    const modal = document.getElementById('emergencyModal');
    if (!modal) return;

    modal.classList.remove('show');
    document.body.style.overflow = '';
}

function updateEmergencyContact() {
    // Update form fields
    document.getElementById('emergency_name').value = 
        document.getElementById('modal_emergency_name').value;
    document.getElementById('emergency_phone').value = 
        document.getElementById('modal_emergency_phone').value;
    document.getElementById('emergency_relation').value = 
        document.getElementById('modal_emergency_relation').value;

    // Update emergency card
    updateEmergencyCard();
    
    hideEmergencyModal();
    showToast('Emergency contact updated', 'success');
}

function updateEmergencyCard() {
    const card = document.querySelector('.emergency-contact-card .contact-info');
    if (!card) return;

    const name = document.getElementById('emergency_name').value || 'Not set';
    const phone = document.getElementById('emergency_phone').value || 'Not set';
    const relation = document.getElementById('emergency_relation').value || 'Not set';

    card.innerHTML = `
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Phone:</strong> ${phone}</p>
        <p><strong>Relation:</strong> ${relation}</p>
    `;
}

// ===== AUTO-SAVE DRAFT =====
function saveDraft() {
    const form = document.getElementById('profileForm');
    if (!form) return;

    const formData = new FormData(form);
    const data = {};
    
    formData.forEach((value, key) => {
        data[key] = value;
    });

    // Save to localStorage
    localStorage.setItem('profileDraft', JSON.stringify(data));
    
    // Show auto-save indicator
    showAutoSaveIndicator();
}

function showAutoSaveIndicator() {
    let indicator = document.querySelector('.auto-save-indicator');
    
    if (!indicator) {
        indicator = document.createElement('div');
        indicator.className = 'auto-save-indicator';
        indicator.innerHTML = '<i class="fas fa-check"></i> Draft saved';
        
        const style = document.createElement('style');
        style.textContent = `
            .auto-save-indicator {
                position: fixed;
                bottom: 20px;
                right: 20px;
                background: var(--success);
                color: white;
                padding: 8px 16px;
                border-radius: 20px;
                font-size: 0.85rem;
                display: flex;
                align-items: center;
                gap: 8px;
                animation: slideIn 0.3s ease;
                z-index: 1000;
            }
        `;
        document.head.appendChild(style);
        document.body.appendChild(indicator);
    }

    // Show indicator
    indicator.style.opacity = '1';

    // Hide after 2 seconds
    setTimeout(() => {
        indicator.style.opacity = '0';
        setTimeout(() => {
            if (indicator.parentNode) {
                indicator.remove();
            }
        }, 300);
    }, 2000);
}

// ===== LOAD DRAFT =====
function loadDraft() {
    const draft = localStorage.getItem('profileDraft');
    if (!draft) return;

    const data = JSON.parse(draft);
    const form = document.getElementById('profileForm');
    
    // Ask user if they want to load draft
    showConfirmationDialog(
        'Load Draft',
        'You have an unsaved draft. Would you like to load it?',
        () => {
            // Populate form with draft data
            Object.keys(data).forEach(key => {
                const field = form.querySelector(`[name="${key}"]`);
                if (field) {
                    field.value = data[key];
                }
            });
            showToast('Draft loaded successfully', 'success');
        },
        () => {
            // Clear draft
            localStorage.removeItem('profileDraft');
        }
    );
}

// ===== RESET FORM =====
function resetForm() {
    showConfirmationDialog(
        'Reset Form',
        'Are you sure you want to reset all changes?',
        () => {
            document.getElementById('profileForm').reset();
            localStorage.removeItem('profileDraft');
            showToast('Form reset successfully', 'info');
        }
    );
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
                <button class="btn-secondary" onclick="handleCancel()">Cancel</button>
                <button class="btn-primary" onclick="handleConfirm()">Confirm</button>
            </div>
        </div>
    `;

    // Add styles if not already present
    if (!document.querySelector('#confirmationStyles')) {
        const style = document.createElement('style');
        style.id = 'confirmationStyles';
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
                z-index: 3000;
                animation: fadeIn 0.3s ease;
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    // Handle confirm
    window.handleConfirm = function() {
        if (onConfirm) onConfirm();
        modal.remove();
        delete window.handleConfirm;
        delete window.handleCancel;
    };

    // Handle cancel
    window.handleCancel = function() {
        if (onCancel) onCancel();
        modal.remove();
        delete window.handleConfirm;
        delete window.handleCancel;
    };
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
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

    // Add toast styles if not already present
    if (!document.querySelector('#toastStyles')) {
        const style = document.createElement('style');
        style.id = 'toastStyles';
        style.textContent = `
            .toast-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 20px;
                background: #1A2E35;
                color: white;
                border-radius: 8px;
                display: flex;
                align-items: center;
                gap: 10px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 4000;
                animation: slideInRight 0.3s ease;
                max-width: 300px;
            }
            .toast-success {
                background: #4CAF50;
            }
            .toast-error {
                background: #F44336;
            }
            .toast-warning {
                background: #FF9800;
            }
            .toast-info {
                background: #2196F3;
            }
            @keyframes slideInRight {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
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
window.showEmergencyModal = showEmergencyModal;
window.hideEmergencyModal = hideEmergencyModal;
window.updateEmergencyContact = updateEmergencyContact;
window.resetForm = resetForm;
window.previewImage = previewImage;

// Check for draft on load
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        loadDraft();
    }, 500);
});