// Qualifications JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFileUpload();
    initializeDateValidation();
    initializeSearch();
});

// ===== FILE UPLOAD =====
function initializeFileUpload() {
    const fileInput = document.getElementById('certificate_file');
    const filePreview = document.getElementById('filePreview');
    const fileName = document.getElementById('fileName');
    const uploadContent = document.querySelector('.upload-content');

    if (!fileInput) return;

    fileInput.addEventListener('change', function(e) {
        if (this.files && this.files[0]) {
            const file = this.files[0];
            
            // Validate file size (5MB)
            if (file.size > 5 * 1024 * 1024) {
                showToast('File size must be less than 5MB', 'error');
                this.value = '';
                return;
            }
            
            // Validate file type
            const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
            if (!allowedTypes.includes(file.type)) {
                showToast('Only PDF, JPG, and PNG files are allowed', 'error');
                this.value = '';
                return;
            }
            
            // Show preview
            fileName.textContent = file.name;
            filePreview.style.display = 'flex';
            uploadContent.style.display = 'none';
        }
    });

    // Click on upload area
    const uploadArea = document.getElementById('fileUploadArea');
    if (uploadArea) {
        uploadArea.addEventListener('click', function(e) {
            if (!e.target.closest('.btn-remove')) {
                fileInput.click();
            }
        });
    }
}

function removeFile() {
    const fileInput = document.getElementById('certificate_file');
    const filePreview = document.getElementById('filePreview');
    const uploadContent = document.querySelector('.upload-content');

    if (fileInput) {
        fileInput.value = '';
    }
    if (filePreview) {
        filePreview.style.display = 'none';
    }
    if (uploadContent) {
        uploadContent.style.display = 'block';
    }
}

// ===== DATE VALIDATION =====
function initializeDateValidation() {
    const issueDateInput = document.getElementById('issue_date');
    const expiryDateInput = document.getElementById('expiry_date');
    
    if (!issueDateInput || !expiryDateInput) return;

    // Set today's date as max for issue date
    const today = new Date().toISOString().split('T')[0];
    issueDateInput.max = today;
    
    issueDateInput.addEventListener('change', function() {
        if (this.value) {
            expiryDateInput.min = this.value;
        }
    });

    expiryDateInput.addEventListener('change', function() {
        if (this.value && issueDateInput.value) {
            const issueDate = new Date(issueDateInput.value);
            const expiryDate = new Date(this.value);
            
            if (expiryDate < issueDate) {
                showToast('Expiry date cannot be before issue date', 'warning');
                this.value = '';
            }
        }
    });
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;

    searchInput.addEventListener('keyup', function(e) {
        const searchTerm = this.value.toLowerCase();
        const certCards = document.querySelectorAll('.certification-card');

        certCards.forEach(card => {
            const title = card.querySelector('h3')?.textContent.toLowerCase() || '';
            const authority = card.querySelector('.issuing-authority')?.textContent.toLowerCase() || '';
            
            if (title.includes(searchTerm) || authority.includes(searchTerm)) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    });
}

// ===== CONFIRM DELETE =====
function confirmDelete(event, certName) {
    event.preventDefault();
    const link = event.target.closest('a');
    
    showConfirmationDialog(
        'Delete Certification',
        `Are you sure you want to delete "${certName}"? This action cannot be undone.`,
        () => {
            window.location.href = link.href;
        }
    );
    
    return false;
}

// ===== RESET FORM =====
function resetForm() {
    const form = document.getElementById('certificationForm');
    if (form) {
        form.reset();
        removeFile();
        showToast('Form cleared', 'info');
    }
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
window.removeFile = removeFile;
window.resetForm = resetForm;
window.confirmDelete = confirmDelete;