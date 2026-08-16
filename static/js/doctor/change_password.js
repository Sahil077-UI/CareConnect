// Change Password JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializePasswordToggle();
    initializePasswordStrength();
    initializePasswordMatch();
    initializeFormValidation();
});

// ===== PASSWORD VISIBILITY TOGGLE =====
function initializePasswordToggle() {
    document.querySelectorAll('.toggle-password').forEach(button => {
        button.addEventListener('click', function() {
            const targetId = this.getAttribute('data-target');
            const passwordInput = document.getElementById(targetId);
            const icon = this.querySelector('i');
            
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                icon.classList.remove('fa-eye');
                icon.classList.add('fa-eye-slash');
            } else {
                passwordInput.type = 'password';
                icon.classList.remove('fa-eye-slash');
                icon.classList.add('fa-eye');
            }
        });
    });
}

// ===== PASSWORD STRENGTH CHECKER =====
function initializePasswordStrength() {
    const passwordInput = document.getElementById('new_password');
    const strengthMeter = document.getElementById('strengthMeter');
    const strengthText = document.getElementById('strengthText');
    
    // Requirement elements
    const reqLength = document.getElementById('reqLength');
    const reqUppercase = document.getElementById('reqUppercase');
    const reqLowercase = document.getElementById('reqLowercase');
    const reqNumber = document.getElementById('reqNumber');
    const reqSpecial = document.getElementById('reqSpecial');

    passwordInput.addEventListener('input', function() {
        const password = this.value;
        
        // Check requirements
        const hasLength = password.length >= 8;
        const hasUppercase = /[A-Z]/.test(password);
        const hasLowercase = /[a-z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
        
        // Update requirement indicators
        updateRequirement(reqLength, hasLength);
        updateRequirement(reqUppercase, hasUppercase);
        updateRequirement(reqLowercase, hasLowercase);
        updateRequirement(reqNumber, hasNumber);
        updateRequirement(reqSpecial, hasSpecial);
        
        // Calculate strength
        let score = 0;
        if (hasLength) score += 1;
        if (hasUppercase) score += 1;
        if (hasLowercase) score += 1;
        if (hasNumber) score += 1;
        if (hasSpecial) score += 1;
        
        // Update strength meter
        let strengthPercent = (score / 5) * 100;
        let color, text;
        
        if (score >= 4 && password.length >= 10) {
            color = 'var(--success)';
            text = 'Strong password';
        } else if (score >= 3) {
            color = 'var(--warning)';
            text = 'Medium strength';
        } else {
            color = 'var(--danger)';
            text = 'Weak password';
        }
        
        strengthMeter.style.width = strengthPercent + '%';
        strengthMeter.style.backgroundColor = color;
        strengthText.textContent = text;
        strengthText.style.color = color;
        
        // Update password input border
        if (password.length > 0) {
            if (score >= 3) {
                passwordInput.classList.add('valid');
                passwordInput.classList.remove('invalid');
            } else {
                passwordInput.classList.add('invalid');
                passwordInput.classList.remove('valid');
            }
        } else {
            passwordInput.classList.remove('valid', 'invalid');
        }
        
        // Trigger validation check
        validateForm();
    });
}

function updateRequirement(element, condition) {
    const icon = element.querySelector('i');
    if (condition) {
        element.classList.add('met');
        icon.classList.remove('fa-circle');
        icon.classList.add('fa-check-circle');
    } else {
        element.classList.remove('met');
        icon.classList.remove('fa-check-circle');
        icon.classList.add('fa-circle');
    }
}

// ===== PASSWORD MATCH CHECK =====
function initializePasswordMatch() {
    const newPassword = document.getElementById('new_password');
    const confirmPassword = document.getElementById('confirm_password');
    const matchIndicator = document.getElementById('passwordMatchIndicator');
    
    function checkMatch() {
        if (!confirmPassword.value) {
            matchIndicator.style.display = 'none';
            confirmPassword.classList.remove('valid', 'invalid');
            return;
        }
        
        matchIndicator.style.display = 'flex';
        
        if (newPassword.value === confirmPassword.value) {
            matchIndicator.className = 'password-match-indicator match';
            matchIndicator.innerHTML = '<i class="fas fa-check-circle"></i> <span>Passwords match</span>';
            confirmPassword.classList.add('valid');
            confirmPassword.classList.remove('invalid');
        } else {
            matchIndicator.className = 'password-match-indicator no-match';
            matchIndicator.innerHTML = '<i class="fas fa-exclamation-circle"></i> <span>Passwords do not match</span>';
            confirmPassword.classList.add('invalid');
            confirmPassword.classList.remove('valid');
        }
    }
    
    newPassword.addEventListener('input', checkMatch);
    confirmPassword.addEventListener('input', checkMatch);
}

// ===== FORM VALIDATION =====
function initializeFormValidation() {
    const form = document.getElementById('passwordForm');
    const submitBtn = document.getElementById('submitBtn');
    
    function validateForm() {
        const currentPassword = document.getElementById('current_password').value;
        const newPassword = document.getElementById('new_password').value;
        const confirmPassword = document.getElementById('confirm_password').value;
        
        // Check if all fields are filled
        if (!currentPassword || !newPassword || !confirmPassword) {
            submitBtn.disabled = true;
            return;
        }
        
        // Check password strength
        const hasLength = newPassword.length >= 8;
        const hasUppercase = /[A-Z]/.test(newPassword);
        const hasLowercase = /[a-z]/.test(newPassword);
        const hasNumber = /[0-9]/.test(newPassword);
        const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(newPassword);
        
        const isStrong = hasLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;
        
        // Check if passwords match
        const passwordsMatch = newPassword === confirmPassword;
        
        // Enable submit button only if all conditions are met
        submitBtn.disabled = !(isStrong && passwordsMatch && newPassword !== currentPassword);
    }
    
    // Add input listeners
    document.getElementById('current_password').addEventListener('input', validateForm);
    document.getElementById('new_password').addEventListener('input', validateForm);
    document.getElementById('confirm_password').addEventListener('input', validateForm);
    
    // Form submission validation
    form.addEventListener('submit', function(e) {
        const currentPassword = document.getElementById('current_password').value;
        const newPassword = document.getElementById('new_password').value;
        const confirmPassword = document.getElementById('confirm_password').value;
        
        if (newPassword === currentPassword) {
            e.preventDefault();
            showToast('New password must be different from current password', 'warning');
        }
        
        if (newPassword !== confirmPassword) {
            e.preventDefault();
            showToast('Passwords do not match', 'error');
        }
    });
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

// ===== INITIAL VALIDATION =====
window.validateForm = function() {
    // This will be called from the form
};