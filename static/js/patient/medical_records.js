// Medical Records JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
});

// ===== FILTER RECORDS =====
function filterRecords(filter) {
    const records = document.querySelectorAll('.record-card');
    let visibleCount = 0;
    
    records.forEach(record => {
        const type = record.dataset.type;
        let showRecord = true;
        
        if (filter === 'lab') {
            showRecord = type.includes('lab') || type.includes('blood');
        } else if (filter === 'imaging') {
            showRecord = type.includes('x-ray') || type.includes('mri') || type.includes('ct') || type.includes('ultrasound');
        } else if (filter === 'prescription') {
            showRecord = type.includes('prescription');
        } else if (filter === 'other') {
            showRecord = !(type.includes('lab') || type.includes('blood') || 
                          type.includes('x-ray') || type.includes('mri') || 
                          type.includes('ct') || type.includes('ultrasound') || 
                          type.includes('prescription'));
        }
        
        record.style.display = showRecord ? 'block' : 'none';
        if (showRecord) visibleCount++;
    });
    
    // Show empty state if no records visible
    const container = document.getElementById('recordsContainer');
    const emptyState = container.querySelector('.empty-state');
    
    if (visibleCount === 0 && !emptyState) {
        const tempEmpty = document.createElement('div');
        tempEmpty.className = 'empty-state';
        tempEmpty.innerHTML = `
            <div class="empty-icon">
                <i class="fas fa-file-medical-alt"></i>
            </div>
            <h3>No Records Found</h3>
            <p>No records match the selected filter.</p>
        `;
        container.appendChild(tempEmpty);
    } else if (visibleCount > 0) {
        const tempEmpty = container.querySelector('.empty-state:not(.permanent)');
        if (tempEmpty) tempEmpty.remove();
    }
}

// ===== TOGGLE VIEW =====
function toggleView(view) {
    const container = document.getElementById('recordsContainer');
    const gridBtn = document.querySelector('.view-btn:first-child');
    const listBtn = document.querySelector('.view-btn:last-child');
    
    if (view === 'grid') {
        container.classList.remove('list-view');
        container.classList.add('grid-view');
        gridBtn.classList.add('active');
        listBtn.classList.remove('active');
        localStorage.setItem('recordsView', 'grid');
    } else {
        container.classList.remove('grid-view');
        container.classList.add('list-view');
        listBtn.classList.add('active');
        gridBtn.classList.remove('active');
        localStorage.setItem('recordsView', 'list');
    }
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;
    
    searchInput.addEventListener('keyup', function(e) {
        const searchTerm = this.value.toLowerCase();
        const records = document.querySelectorAll('.record-card');
        
        records.forEach(record => {
            const title = record.querySelector('.record-title')?.textContent.toLowerCase() || '';
            const description = record.querySelector('.record-description')?.textContent.toLowerCase() || '';
            const type = record.querySelector('.record-type-badge')?.textContent.toLowerCase() || '';
            
            if (title.includes(searchTerm) || description.includes(searchTerm) || type.includes(searchTerm)) {
                record.style.display = 'block';
            } else {
                record.style.display = 'none';
            }
        });
    });
}

// ===== CONFIRM DELETE =====
function confirmDelete(event) {
    event.preventDefault();
    const form = event.target.closest('form');
    
    showConfirmationDialog(
        'Delete Record',
        'Are you sure you want to delete this medical record? This action cannot be undone.',
        () => {
            form.submit();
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
                <button class="btn-secondary" onclick="handleCancel()">Cancel</button>
                <button class="btn-primary" onclick="handleConfirm()">Delete</button>
            </div>
        </div>
    `;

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

// ===== LOAD SAVED VIEW PREFERENCE =====
function loadViewPreference() {
    const savedView = localStorage.getItem('recordsView');
    if (savedView) {
        toggleView(savedView);
    }
}

// Load view preference on page load
document.addEventListener('DOMContentLoaded', function() {
    loadViewPreference();
});

// ===== EXPORT FUNCTIONS =====
window.filterRecords = filterRecords;
window.toggleView = toggleView;
window.confirmDelete = confirmDelete;