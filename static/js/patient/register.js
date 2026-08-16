// Patient Registration JavaScript with Confirm Password

document.addEventListener('DOMContentLoaded', function() {
    'use strict';

    // ===== PASSWORD TOGGLE FOR BOTH FIELDS =====
    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('password');
    
    const toggleConfirmPassword = document.getElementById('toggleConfirmPassword');
    const confirmPasswordInput = document.getElementById('confirm_password');

    // Toggle password visibility
    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', function() {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            
            // Toggle icon
            const icon = this.querySelector('i');
            icon.classList.toggle('fa-eye');
            icon.classList.toggle('fa-eye-slash');
        });
    }

    // Toggle confirm password visibility
    if (toggleConfirmPassword && confirmPasswordInput) {
        toggleConfirmPassword.addEventListener('click', function() {
            const type = confirmPasswordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            confirmPasswordInput.setAttribute('type', type);
            
            // Toggle icon
            const icon = this.querySelector('i');
            icon.classList.toggle('fa-eye');
            icon.classList.toggle('fa-eye-slash');
        });
    }

    // ===== PASSWORD MATCH VALIDATION =====
    const passwordMatchIndicator = document.getElementById('passwordMatchIndicator');
    const passwordMatchMessage = document.getElementById('passwordMatchMessage');
    const checkIcon = passwordMatchIndicator?.querySelector('.fa-check-circle');
    const timesIcon = passwordMatchIndicator?.querySelector('.fa-times-circle');
    const submitBtn = document.getElementById('submitBtn');

    function validatePasswordMatch() {
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;
        
        if (!confirmPassword) {
            // No confirm password yet
            if (checkIcon) checkIcon.style.display = 'none';
            if (timesIcon) timesIcon.style.display = 'none';
            if (passwordMatchMessage) {
                passwordMatchMessage.textContent = '';
                passwordMatchMessage.className = 'password-match-message';
            }
            return false;
        }
        
        if (password === confirmPassword) {
            // Passwords match
            if (checkIcon) {
                checkIcon.style.display = 'inline-block';
                timesIcon.style.display = 'none';
            }
            if (passwordMatchMessage) {
                passwordMatchMessage.textContent = '✓ Passwords match';
                passwordMatchMessage.className = 'password-match-message match';
            }
            return true;
        } else {
            // Passwords don't match
            if (checkIcon) {
                checkIcon.style.display = 'none';
                timesIcon.style.display = 'inline-block';
            }
            if (passwordMatchMessage) {
                passwordMatchMessage.textContent = '✗ Passwords do not match';
                passwordMatchMessage.className = 'password-match-message no-match';
            }
            return false;
        }
    }

    // Add password strength indicator
    function checkPasswordStrength(password) {
        if (!password) return '';
        
        let strength = 0;
        
        // Length check
        if (password.length >= 8) strength += 1;
        if (password.length >= 12) strength += 1;
        
        // Character variety checks
        if (/[a-z]/.test(password)) strength += 1;
        if (/[A-Z]/.test(password)) strength += 1;
        if (/[0-9]/.test(password)) strength += 1;
        if (/[^a-zA-Z0-9]/.test(password)) strength += 1;
        
        // Normalize to 0-3 scale
        if (strength <= 2) return 'weak';
        if (strength <= 4) return 'medium';
        return 'strong';
    }

    // Create password strength element if it doesn't exist
    function createPasswordStrengthElement() {
        if (!document.querySelector('.password-strength') && passwordInput) {
            const strengthDiv = document.createElement('div');
            strengthDiv.className = 'password-strength';
            strengthDiv.innerHTML = '<div class="password-strength-bar"></div>';
            passwordInput.parentElement.appendChild(strengthDiv);
        }
    }
    createPasswordStrengthElement();

    // Update password strength
    function updatePasswordStrength() {
        const strengthBar = document.querySelector('.password-strength-bar');
        const strengthContainer = document.querySelector('.password-strength');
        
        if (!strengthBar || !strengthContainer || !passwordInput) return;
        
        const password = passwordInput.value;
        
        if (password) {
            strengthContainer.classList.add('show');
            const strength = checkPasswordStrength(password);
            
            // Remove existing classes
            strengthBar.classList.remove('weak', 'medium', 'strong');
            
            // Add appropriate class
            strengthBar.classList.add(strength);
        } else {
            strengthContainer.classList.remove('show');
        }
    }

    // Add event listeners for password fields
    if (passwordInput && confirmPasswordInput) {
        passwordInput.addEventListener('input', function() {
            validatePasswordMatch();
            updatePasswordStrength();
        });
        
        confirmPasswordInput.addEventListener('input', validatePasswordMatch);
    }

    // ===== FORM VALIDATION =====
    const registerForm = document.getElementById('registerForm');
    
    if (registerForm) {
        registerForm.addEventListener('submit', function(e) {
            const name = document.getElementById('name').value.trim();
            const email = document.getElementById('email').value.trim();
            const phone = document.getElementById('phone').value.trim();
            const password = passwordInput.value.trim();
            const confirmPassword = confirmPasswordInput.value.trim();
            const terms = document.querySelector('input[name="terms"]').checked;

            // Validation
            if (!name || !email || !phone || !password || !confirmPassword) {
                e.preventDefault();
                showNotification('Please fill in all required fields', 'error');
                return;
            }

            if (!isValidEmail(email)) {
                e.preventDefault();
                showNotification('Please enter a valid email address', 'error');
                return;
            }

            if (!isValidPhone(phone)) {
                e.preventDefault();
                showNotification('Please enter a valid phone number', 'error');
                return;
            }

            if (password.length < 6) {
                e.preventDefault();
                showNotification('Password must be at least 6 characters', 'warning');
                return;
            }

            if (password !== confirmPassword) {
                e.preventDefault();
                showNotification('Passwords do not match', 'error');
                return;
            }

            if (!terms) {
                e.preventDefault();
                showNotification('Please accept the Terms of Service', 'warning');
                return;
            }

            // Add loading state to button
            const submitBtn = this.querySelector('button[type="submit"]');
            submitBtn.classList.add('loading');
            submitBtn.innerHTML = '<i class="fas fa-spinner"></i> Creating Account...';
        });
    }

    // ===== EMAIL VALIDATION =====
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // ===== PHONE VALIDATION =====
    function isValidPhone(phone) {
        const phoneRegex = /^[\d\s\+\-\(\)]{10,}$/;
        return phoneRegex.test(phone);
    }

    // ===== SHOW NOTIFICATION =====
    function showNotification(message, type = 'info') {
        // Remove existing notification
        const existingNotification = document.querySelector('.custom-notification');
        if (existingNotification) {
            existingNotification.remove();
        }

        // Create notification element
        const notification = document.createElement('div');
        notification.className = `custom-notification notification-${type}`;
        
        let icon = 'fa-info-circle';
        if (type === 'success') icon = 'fa-check-circle';
        if (type === 'error') icon = 'fa-exclamation-circle';
        if (type === 'warning') icon = 'fa-exclamation-triangle';
        
        notification.innerHTML = `
            <i class="fas ${icon}"></i>
            <span>${message}</span>
        `;

        // Add styles if not already present
        if (!document.getElementById('notificationStyles')) {
            const style = document.createElement('style');
            style.id = 'notificationStyles';
            style.textContent = `
                .custom-notification {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    padding: 15px 20px;
                    background: var(--primary);
                    color: white;
                    border-radius: var(--radius-md);
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    box-shadow: var(--shadow-lg);
                    z-index: 9999;
                    animation: slideInRight 0.3s ease;
                    max-width: 350px;
                }
                .notification-success { background: var(--success); }
                .notification-error { background: var(--danger); }
                .notification-warning { background: var(--warning); }
                .notification-info { background: var(--primary); }
                @keyframes slideInRight {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0%); opacity: 1; }
                }
                @keyframes slideOutRight {
                    from { transform: translateX(0%); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }

        document.body.appendChild(notification);

        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, 3000);
    }

    // ===== INPUT ANIMATIONS =====
    const formInputs = document.querySelectorAll('.form-group input, .form-group select, .form-group textarea');
    
    formInputs.forEach(input => {
        // Check if input has value on load
        if (input.value) {
            input.parentElement.classList.add('filled');
        }

        // Add focus effects
        input.addEventListener('focus', function() {
            this.parentElement.classList.add('focused');
        });
        
        input.addEventListener('blur', function() {
            this.parentElement.classList.remove('focused');
            if (this.value) {
                this.parentElement.classList.add('filled');
            } else {
                this.parentElement.classList.remove('filled');
            }
        });
    });

    // ===== BACKGROUND ANIMATION - YOUR EXACT CODE =====
    function createBackgroundAnimation() {
        const leftSide = document.querySelector('.register-left');
        if (!leftSide) return;

        const icons = ['fa-heartbeat', 'fa-stethoscope', 'fa-syringe', 'fa-pills', 'fa-hospital'];
        
        for (let i = 0; i < 10; i++) {
            const icon = document.createElement('i');
            icon.className = `fas ${icons[Math.floor(Math.random() * icons.length)]} floating-icon`;
            icon.style.cssText = `
                position: absolute;
                left: ${Math.random() * 100}%;
                top: ${Math.random() * 100}%;
                font-size: ${Math.random() * 30 + 20}px;
                color: rgba(255,255,255,0.1);
                transform: rotate(${Math.random() * 360}deg);
                animation: float ${Math.random() * 10 + 10}s linear infinite;
                animation-delay: -${Math.random() * 10}s;
                z-index: 1;
            `;
            leftSide.appendChild(icon);
        }

        // Add animation style
        if (!document.getElementById('floatAnimation')) {
            const style = document.createElement('style');
            style.id = 'floatAnimation';
            style.textContent = `
                @keyframes float {
                    from { transform: translateY(100vh) rotate(0deg); }
                    to { transform: translateY(-100vh) rotate(360deg); }
                }
            `;
            document.head.appendChild(style);
        }
    }

    // Call the animation function
    createBackgroundAnimation();

    // ===== PREVENT FORM RESUBMISSION ON PAGE REFRESH =====
    if (window.history.replaceState) {
        window.history.replaceState(null, null, window.location.href);
    }

    console.log('Patient registration page initialized with confirm password');
});