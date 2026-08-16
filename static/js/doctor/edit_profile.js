// Edit Profile JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFormValidation();
    initializeNumberInputs();
    initializeCharacterCounter();
});

// ===== FORM VALIDATION =====
function initializeFormValidation() {
    const form = document.getElementById('editProfileForm');
    if (!form) return;

    form.addEventListener('submit', function(e) {
        let isValid = true;
        const requiredFields = this.querySelectorAll('[required]');
        
        // Clear previous errors
        clearErrors();
        
        requiredFields.forEach(field => {
            if (!field.value.trim()) {
                isValid = false;
                showFieldError(field, 'This field is required');
            }
        });

        // Validate phone number
        const phoneField = document.getElementById('phone');
        if (phoneField && phoneField.value) {
            const phoneRegex = /^[0-9+\-\s()]{10,15}$/;
            if (!phoneRegex.test(phoneField.value)) {
                isValid = false;
                showFieldError(phoneField, 'Please enter a valid phone number');
            }
        }

        // Validate email if it's not disabled
        const emailField = document.getElementById('email');
        if (emailField && !emailField.disabled && emailField.value) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(emailField.value)) {
                isValid = false;
                showFieldError(emailField, 'Please enter a valid email address');
            }
        }

        // Validate experience years
        const expField = document.getElementById('experience_years');
        if (expField && expField.value) {
            const exp = parseInt(expField.value);
            if (exp < 0 || exp > 70) {
                isValid = false;
                showFieldError(expField, 'Experience must be between 0 and 70 years');
            }
        }

        // Validate consultation fees
        const feeField = document.getElementById('consultation_fees');
        if (feeField && feeField.value) {
            const fee = parseFloat(feeField.value);
            if (fee < 0) {
                isValid = false;
                showFieldError(feeField, 'Consultation fees cannot be negative');
            }
        }

        if (!isValid) {
            e.preventDefault();
            
            // Scroll to first error
            const firstError = document.querySelector('.validation-error');
            if (firstError) {
                firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    });
}

function showFieldError(field, message) {
    field.style.borderColor = 'var(--danger)';
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'validation-error';
    errorDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${message}`;
    
    field.parentNode.appendChild(errorDiv);
}

function clearErrors() {
    // Reset field borders
    document.querySelectorAll('.form-control, .form-select').forEach(field => {
        field.style.borderColor = '';
    });
    
    // Remove error messages
    document.querySelectorAll('.validation-error').forEach(el => el.remove());
}

// ===== NUMBER INPUT VALIDATION =====
function initializeNumberInputs() {
    const numberInputs = document.querySelectorAll('input[type="number"]');
    
    numberInputs.forEach(input => {
        input.addEventListener('input', function() {
            const min = parseFloat(this.getAttribute('min')) || -Infinity;
            const max = parseFloat(this.getAttribute('max')) || Infinity;
            let value = parseFloat(this.value);
            
            if (isNaN(value)) {
                this.value = '';
                return;
            }
            
            if (value < min) {
                this.value = min;
                showToast(`Minimum value is ${min}`, 'warning');
            } else if (value > max) {
                this.value = max;
                showToast(`Maximum value is ${max}`, 'warning');
            }
        });
        
        // Prevent negative values for age/experience
        if (input.id === 'experience_years' || input.id === 'age') {
            input.addEventListener('keydown', function(e) {
                if (e.key === '-' || e.key === 'e') {
                    e.preventDefault();
                }
            });
        }
    });
}

// ===== CHARACTER COUNTER FOR QUALIFICATIONS =====
function initializeCharacterCounter() {
    const textarea = document.getElementById('qualifications');
    if (!textarea) return;
    
    const counter = document.createElement('div');
    counter.className = 'character-counter';
    counter.style.cssText = `
        text-align: right;
        font-size: 0.75rem;
        color: var(--text-light);
        margin-top: 4px;
    `;
    textarea.parentNode.appendChild(counter);
    
    const updateCounter = () => {
        const count = textarea.value.length;
        counter.textContent = `${count} characters`;
        
        if (count > 1000) {
            counter.style.color = 'var(--warning)';
        } else {
            counter.style.color = 'var(--text-light)';
        }
    };
    
    textarea.addEventListener('input', updateCounter);
    updateCounter();
}

// ===== CONFIRM DISCARD CHANGES =====
function confirmDiscard() {
    const form = document.getElementById('editProfileForm');
    const inputs = form.querySelectorAll('input, textarea, select');
    let hasChanges = false;
    
    inputs.forEach(input => {
        if (input.type !== 'submit' && input.type !== 'button') {
            const originalValue = input.defaultValue;
            if (input.value !== originalValue) {
                hasChanges = true;
            }
        }
    });
    
    if (hasChanges) {
        showConfirmationDialog(
            'Discard Changes?',
            'You have unsaved changes. Are you sure you want to leave?',
            () => {
                window.location.href = document.querySelector('a[href*="doctor_profile"]').href;
            }
        );
        return false;
    }
    return true;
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
                <button class="btn-secondary" onclick="this.closest('.confirmation-modal').remove()">Stay</button>
                <button class="btn-primary" onclick="handleConfirm()">Leave</button>
            </div>
        </div>
    `;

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
window.confirmDiscard = confirmDiscard;