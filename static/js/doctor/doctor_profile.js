// Doctor Profile JavaScript

document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded - initializing profile functions');
    initializeImagePreview();
    // Remove the call to initializeAvailabilityToggle since it doesn't exist
    // initializeAvailabilityToggle();
});

// ===== IMAGE PREVIEW =====
function initializeImagePreview() {
    const fileInput = document.getElementById('profile-image-upload');
    if (!fileInput) return;

    fileInput.addEventListener('change', function(e) {
        if (this.files && this.files[0]) {
            // Check file size (max 5MB)
            if (this.files[0].size > 5 * 1024 * 1024) {
                showToast('File size must be less than 5MB', 'error');
                this.value = '';
                return;
            }
            
            // Check file type
            if (!this.files[0].type.match('image.*')) {
                showToast('Please select an image file', 'error');
                this.value = '';
                return;
            }
            
            // Auto-submit the form
            this.form.submit();
        }
    });
}

// ===== TOGGLE AVAILABILITY =====
function toggleAvailability() {
    console.log('========== TOGGLE AVAILABILITY CALLED ==========');
    
    // Get all status elements
    const statusIndicator = document.querySelector('.status-indicator');
    const statusText = document.querySelector('.status-text');
    const sidebarStatus = document.querySelector('.profile-status');
    const toggleBtn = document.querySelector('.toggle-link');
    
    console.log('Found elements:', {
        statusIndicator: statusIndicator,
        statusText: statusText,
        sidebarStatus: sidebarStatus,
        toggleBtn: toggleBtn
    });
    
    if (!toggleBtn) {
        console.error('Toggle button not found');
        alert('Error: Toggle button not found');
        return;
    }
    
    // Get current status from text
    let currentStatus = 'Online';
    if (statusText) {
        currentStatus = statusText.textContent.trim();
        console.log('Current status from text:', currentStatus);
    }
    
    // Determine new status (cycle through options)
    let newStatus;
    if (currentStatus === 'Online') {
        newStatus = 'Offline';
    } else if (currentStatus === 'Offline') {
        newStatus = 'Vacation';
    } else if (currentStatus === 'Vacation') {
        newStatus = 'Online';
    } else {
        newStatus = 'Online';
    }
    
    console.log('Status transition:', currentStatus, '→', newStatus);
    
    // Show loading state
    const originalHtml = toggleBtn.innerHTML;
    toggleBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Updating...';
    toggleBtn.disabled = true;
    
    // Send request
    fetch('/doctor/toggle-availability', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus })
    })
    .then(response => {
        console.log('Response status:', response.status);
        return response.json();
    })
    .then(data => {
        console.log('Response data:', data);
        
        if (data.success) {
            const updatedStatus = data.status;
            console.log('Updating UI to:', updatedStatus);
            
            // Update main status indicator
            if (statusIndicator) {
                // Remove all possible status classes
                statusIndicator.classList.remove('online', 'offline', 'vacation');
                // Add the new class (lowercase)
                statusIndicator.classList.add(updatedStatus.toLowerCase());
                console.log('Updated status indicator classes:', statusIndicator.classList);
            }
            
            // Update status text
            if (statusText) {
                statusText.textContent = updatedStatus;
                console.log('Updated status text to:', statusText.textContent);
            }
            
            // Update sidebar
            if (sidebarStatus) {
                const sidebarDot = sidebarStatus.querySelector('.status-dot');
                const sidebarText = sidebarStatus.querySelector('span:last-child');
                
                if (sidebarDot) {
                    sidebarDot.classList.remove('online', 'offline', 'vacation');
                    sidebarDot.classList.add(updatedStatus.toLowerCase());
                }
                
                if (sidebarText) {
                    sidebarText.textContent = updatedStatus;
                }
            }
            
            // Force a repaint
            document.body.style.display = 'none';
            document.body.offsetHeight; // Trigger reflow
            document.body.style.display = '';
            
        } else {
            alert('Failed to update status: ' + (data.message || 'Unknown error'));
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Failed to update status. Check console for details.');
    })
    .finally(() => {
        toggleBtn.innerHTML = originalHtml;
        toggleBtn.disabled = false;
    });
}

// ===== DELETE CONFIRMATION =====
function confirmDelete() {
    return confirm('Are you sure you want to remove your profile photo?');
}

// ===== SIMPLE TOAST FUNCTION (FIXED - NO RECURSION) =====
function showToast(message, type = 'info') {
    console.log('Toast:', type, '-', message);
    
    // Remove any existing toasts
    const existingToasts = document.querySelectorAll('.doctor-toast');
    existingToasts.forEach(toast => toast.remove());
    
    // Create new toast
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
        if (toast.parentNode) {
            toast.remove();
        }
    }, 3000);
}

// ===== EXPORT FUNCTIONS =====
window.confirmDelete = confirmDelete;
window.toggleAvailability = toggleAvailability;
window.showToast = showToast;

// Add a test function
window.testStatus = function() {
    console.log('Testing status elements:');
    console.log('- Status indicator:', document.querySelector('.status-indicator'));
    console.log('- Status text:', document.querySelector('.status-text'));
    console.log('- Sidebar dot:', document.querySelector('.profile-status .status-dot'));
    console.log('- Sidebar text:', document.querySelector('.profile-status span:last-child'));
};