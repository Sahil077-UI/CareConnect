// Pharmacist Login JavaScript - Matching Admin Panel with Your Animation

document.addEventListener('DOMContentLoaded', function() {
    'use strict';

    // ===== PASSWORD TOGGLE - SAME AS ADMIN =====
    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('password');

    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', function() {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            
            // Toggle icon
            this.querySelector('i').classList.toggle('fa-eye');
            this.querySelector('i').classList.toggle('fa-eye-slash');
        });
    }

    // ===== REMEMBER ME CHECKBOX - SAME AS ADMIN =====
    const rememberCheckbox = document.querySelector('.remember-me input');
    const emailInput = document.getElementById('email');

    if (rememberCheckbox && emailInput) {
        // Check for saved email
        const savedEmail = localStorage.getItem('pharmacistEmail');
        if (savedEmail) {
            emailInput.value = savedEmail;
            rememberCheckbox.checked = true;
        }

        // Save email when form is submitted
        const loginForm = document.querySelector('.login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', function() {
                if (rememberCheckbox.checked) {
                    localStorage.setItem('pharmacistEmail', emailInput.value);
                } else {
                    localStorage.removeItem('pharmacistEmail');
                }
            });
        }
    }

    // ===== LAST LOGIN TIME - SAME AS ADMIN =====
    const lastLoginTime = document.getElementById('lastLoginTime');
    if (lastLoginTime) {
        const lastLogin = localStorage.getItem('lastPharmacistLogin');
        if (lastLogin) {
            const date = new Date(parseInt(lastLogin));
            const options = { 
                hour: '2-digit', 
                minute: '2-digit',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            };
            lastLoginTime.textContent = date.toLocaleDateString('en-US', options);
        }
    }

    // ===== UPDATE LAST LOGIN ON SUCCESSFUL LOGIN =====
    const flashMessages = document.querySelectorAll('.alert-success');
    if (flashMessages.length > 0) {
        localStorage.setItem('lastPharmacistLogin', Date.now().toString());
    }

    // ===== FORM VALIDATION - SAME AS ADMIN =====
    const loginForm = document.querySelector('.login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value.trim();

            if (!email || !password) {
                e.preventDefault();
                showNotification('Please fill in all fields', 'error');
                return;
            }

            if (!isValidEmail(email)) {
                e.preventDefault();
                showNotification('Please enter a valid email address', 'error');
                return;
            }

            // Add loading state to button
            const submitBtn = this.querySelector('button[type="submit"]');
            submitBtn.classList.add('loading');
            submitBtn.innerHTML = '<i class="fas fa-spinner"></i> Logging in...';
        });
    }

    // ===== EMAIL VALIDATION - SAME AS ADMIN =====
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // ===== SHOW NOTIFICATION - SAME AS ADMIN =====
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

    // ===== INPUT ANIMATIONS - SAME AS ADMIN =====
    const formInputs = document.querySelectorAll('.form-group input');
    formInputs.forEach(input => {
        input.addEventListener('focus', function() {
            this.parentElement.classList.add('focused');
        });
        
        input.addEventListener('blur', function() {
            if (!this.value) {
                this.parentElement.classList.remove('focused');
            }
        });
    });

    // ===== SYSTEM TIME UPDATER - SAME AS ADMIN =====
    function updateSystemTime() {
        const systemTimeElement = document.querySelector('.info-item:last-child span:last-child');
        if (systemTimeElement && !systemTimeElement.closest('.info-item').querySelector('.status')) {
            const now = new Date();
            const timeString = now.toLocaleTimeString('en-US', { 
                hour: '2-digit', 
                minute: '2-digit',
                second: '2-digit'
            });
            systemTimeElement.textContent = timeString;
        }
    }

    // Update time every second
    setInterval(updateSystemTime, 1000);

    // ===== BACKGROUND ANIMATION - YOUR EXACT CODE =====
    function createBackgroundAnimation() {
        const leftSide = document.querySelector('.login-left');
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

    // ===== PREVENT FORM RESUBMISSION - SAME AS ADMIN =====
    if (window.history.replaceState) {
        window.history.replaceState(null, null, window.location.href);
    }

    console.log('Pharmacist login page initialized with admin panel styling and your animation');
});