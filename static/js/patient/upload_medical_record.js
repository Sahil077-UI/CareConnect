// Upload Medical Record JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFileUpload();
    initializeTags();
    initializeCharCounter();
    initializeDragAndDrop();
    initializeFormValidation();
});

// ===== FILE UPLOAD =====
function initializeFileUpload() {
    const fileInput = document.getElementById('file');
    const fileUploadArea = document.getElementById('fileUploadArea');
    const filePreview = document.getElementById('filePreview');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');

    if (fileInput) {
        fileUploadArea.addEventListener('click', function(e) {
            if (e.target.tagName !== 'BUTTON' && !e.target.closest('.btn-remove')) {
                fileInput.click();
            }
        });

        fileInput.addEventListener('change', function() {
            if (this.files.length > 0) {
                displayFilePreview(this.files[0]);
            }
        });
    }
}

function displayFilePreview(file) {
    const fileUploadArea = document.getElementById('fileUploadArea');
    const filePreview = document.getElementById('filePreview');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    const uploadContent = document.querySelector('.upload-content');

    // Validate file size
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
        showToast('File size exceeds 10MB limit', 'error');
        return;
    }

    // Display file info
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);

    // Toggle display
    uploadContent.style.display = 'none';
    filePreview.style.display = 'flex';
    
    // Update submit button
    document.getElementById('submitBtn').disabled = false;
}

function removeFile() {
    const fileInput = document.getElementById('file');
    const filePreview = document.getElementById('filePreview');
    const uploadContent = document.querySelector('.upload-content');

    fileInput.value = '';
    uploadContent.style.display = 'block';
    filePreview.style.display = 'none';
    
    // Disable submit button
    document.getElementById('submitBtn').disabled = true;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ===== DRAG AND DROP =====
function initializeDragAndDrop() {
    const fileUploadArea = document.getElementById('fileUploadArea');
    const fileInput = document.getElementById('file');

    if (!fileUploadArea) return;

    fileUploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        fileUploadArea.classList.add('dragover');
    });

    fileUploadArea.addEventListener('dragleave', (e) => {
        e.preventDefault();
        fileUploadArea.classList.remove('dragover');
    });

    fileUploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        fileUploadArea.classList.remove('dragover');

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            fileInput.files = files;
            displayFilePreview(files[0]);
        }
    });
}

// ===== TAGS =====
let tags = [];

function initializeTags() {
    const tagInput = document.getElementById('tagInput');
    if (!tagInput) return;

    tagInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            addTag(this.value.trim());
            this.value = '';
        }
    });
}

function addTag(tagText) {
    if (!tagText || tags.includes(tagText)) return;

    tags.push(tagText);
    renderTags();
}

function removeTag(tagToRemove) {
    tags = tags.filter(tag => tag !== tagToRemove);
    renderTags();
}

function renderTags() {
    const container = document.getElementById('tagsContainer');
    if (!container) return;

    container.innerHTML = '';
    tags.forEach(tag => {
        const tagElement = document.createElement('span');
        tagElement.className = 'tag';
        tagElement.innerHTML = `
            ${tag}
            <i class="fas fa-times" onclick="removeTag('${tag}')"></i>
        `;
        container.appendChild(tagElement);
    });

    // Add hidden input for form submission
    let hiddenInput = document.getElementById('tagsInput');
    if (!hiddenInput) {
        hiddenInput = document.createElement('input');
        hiddenInput.type = 'hidden';
        hiddenInput.name = 'tags';
        hiddenInput.id = 'tagsInput';
        document.getElementById('uploadForm').appendChild(hiddenInput);
    }
    hiddenInput.value = JSON.stringify(tags);
}

// ===== CHARACTER COUNTER =====
function initializeCharCounter() {
    const description = document.getElementById('description');
    const charCount = document.getElementById('charCount');

    if (description && charCount) {
        description.addEventListener('input', function() {
            const count = this.value.length;
            charCount.textContent = count;
            
            if (count > 500) {
                charCount.style.color = 'var(--danger)';
            } else {
                charCount.style.color = 'var(--text-light)';
            }
        });
    }
}

// ===== FORM VALIDATION =====
function initializeFormValidation() {
    const form = document.getElementById('uploadForm');
    if (!form) return;

    form.addEventListener('submit', function(e) {
        e.preventDefault();

        // Validate file
        const fileInput = document.getElementById('file');
        if (!fileInput.files || fileInput.files.length === 0) {
            showToast('Please select a file to upload', 'warning');
            return;
        }

        // Validate file size
        const file = fileInput.files[0];
        if (file.size > 10 * 1024 * 1024) {
            showToast('File size exceeds 10MB limit', 'error');
            return;
        }

        // Validate record type
        const recordType = document.getElementById('record_type');
        if (!recordType.value) {
            showToast('Please select a record type', 'warning');
            return;
        }

        // Show progress modal
        showUploadProgress();
        
        // Simulate upload (in production, this would be actual form submission)
        simulateUpload();
    });
}

// ===== UPLOAD PROGRESS =====
function showUploadProgress() {
    const modal = document.getElementById('progressModal');
    modal.classList.add('show');
}

function hideUploadProgress() {
    const modal = document.getElementById('progressModal');
    modal.classList.remove('show');
}

function simulateUpload() {
    const progressFill = document.getElementById('progressFill');
    const progressStatus = document.getElementById('progressStatus');
    let progress = 0;

    const interval = setInterval(() => {
        progress += 10;
        progressFill.style.width = progress + '%';
        
        if (progress <= 30) {
            progressStatus.textContent = 'Validating file...';
        } else if (progress <= 60) {
            progressStatus.textContent = 'Uploading...';
        } else if (progress <= 90) {
            progressStatus.textContent = 'Processing...';
        }

        if (progress >= 100) {
            clearInterval(interval);
            progressStatus.textContent = 'Upload complete!';
            progressFill.style.width = '100%';
            
            setTimeout(() => {
                hideUploadProgress();
                showToast('Record uploaded successfully!', 'success');
                
                // Redirect to medical records page
                setTimeout(() => {
                    window.location.href = document.querySelector('a[href*="medical_records"]').href;
                }, 1000);
            }, 500);
        }
    }, 300);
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
window.removeFile = removeFile;
window.addTag = addTag;
window.removeTag = removeTag;