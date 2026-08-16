// Patient Prescriptions JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
});

// ===== FILTER PRESCRIPTIONS =====
function filterPrescriptions(filter) {
    // Update active tab
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    event.target.closest('.filter-tab').classList.add('active');
    
    const cards = document.querySelectorAll('.prescription-card');
    let visibleCount = 0;
    
    cards.forEach(card => {
        const isOrdered = card.dataset.ordered === 'true';
        let showCard = true;
        
        if (filter === 'active') {
            showCard = !isOrdered;
        } else if (filter === 'ordered') {
            showCard = isOrdered;
        }
        
        card.style.display = showCard ? 'block' : 'none';
        if (showCard) visibleCount++;
    });
    
    // Show/hide empty message if needed
    const container = document.querySelector('.prescriptions-container');
    const emptyState = document.querySelector('.empty-state');
    
    if (visibleCount === 0 && !emptyState) {
        // Create and show temporary empty message
        const tempEmpty = document.createElement('div');
        tempEmpty.className = 'empty-state';
        tempEmpty.innerHTML = `
            <div class="empty-icon">
                <i class="fas fa-prescription"></i>
            </div>
            <h3>No Prescriptions Found</h3>
            <p>No prescriptions match the selected filter.</p>
        `;
        container.appendChild(tempEmpty);
    } else if (visibleCount > 0) {
        // Remove temporary empty message if exists
        const tempEmpty = container.querySelector('.empty-state:not(.permanent)');
        if (tempEmpty) tempEmpty.remove();
    }
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;
    
    searchInput.addEventListener('keyup', function(e) {
        const searchTerm = this.value.toLowerCase();
        const cards = document.querySelectorAll('.prescription-card');
        
        cards.forEach(card => {
            const doctorName = card.querySelector('.doctor-info h3')?.textContent.toLowerCase() || '';
            const diagnosis = card.querySelector('.diagnosis-section p')?.textContent.toLowerCase() || '';
            const date = card.querySelector('.prescription-date')?.textContent.toLowerCase() || '';
            
            if (doctorName.includes(searchTerm) || 
                diagnosis.includes(searchTerm) || 
                date.includes(searchTerm)) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    });
}

// ===== DOWNLOAD PRESCRIPTION =====
function downloadPrescription(id) {
    // In production, this would trigger a download
    showToast('Downloading prescription...', 'info');
    
    // Simulate download after 1 second
    setTimeout(() => {
        showToast('Prescription downloaded successfully', 'success');
    }, 1000);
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
window.filterPrescriptions = filterPrescriptions;
window.downloadPrescription = downloadPrescription;