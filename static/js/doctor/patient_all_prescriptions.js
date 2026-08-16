// Patient All Prescriptions JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
    initializeFilters();
});

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.getElementById('prescriptionSearch');
    if (!searchInput) return;
    
    searchInput.addEventListener('keyup', function(e) {
        const searchTerm = this.value.toLowerCase();
        const cards = document.querySelectorAll('.prescription-card');
        
        cards.forEach(card => {
            const id = card.querySelector('.prescription-meta h3')?.textContent.toLowerCase() || '';
            const diagnosis = card.querySelector('.diagnosis p')?.textContent.toLowerCase() || '';
            const doctor = card.querySelector('.doctor-info span')?.textContent.toLowerCase() || '';
            
            if (id.includes(searchTerm) || 
                diagnosis.includes(searchTerm) || 
                doctor.includes(searchTerm)) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    });
}

// ===== FILTER PRESCRIPTIONS =====
function filterPrescriptions(filter) {
    // Update active tab
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    event.target.closest('.filter-tab').classList.add('active');
    
    const cards = document.querySelectorAll('.prescription-card');
    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    cards.forEach(card => {
        const dateStr = card.dataset.date;
        const isValid = card.dataset.valid === 'true';
        let showCard = true;
        
        if (filter === 'recent') {
            const cardDate = new Date(dateStr);
            showCard = cardDate >= thirtyDaysAgo;
        } else if (filter === 'valid') {
            showCard = isValid;
        } else if (filter === 'expired') {
            showCard = !isValid;
        }
        
        card.style.display = showCard ? 'block' : 'none';
    });
}

// ===== EXPORT FUNCTIONS =====
function exportToPDF() {
    showToast('Generating PDF...', 'info');
    // In production, this would call a backend endpoint
    setTimeout(() => {
        showToast('PDF generated successfully', 'success');
    }, 2000);
}

function exportToCSV() {
    const prescriptions = [];
    const cards = document.querySelectorAll('.prescription-card');
    
    cards.forEach(card => {
        if (card.style.display !== 'none') {
            const id = card.querySelector('.prescription-meta h3')?.textContent || '';
            const date = card.querySelector('.prescription-date')?.textContent.trim() || '';
            const doctor = card.querySelector('.doctor-info span')?.textContent || '';
            const diagnosis = card.querySelector('.diagnosis p')?.textContent || '';
            
            prescriptions.push({
                'Prescription ID': id,
                'Date': date,
                'Doctor': doctor,
                'Diagnosis': diagnosis
            });
        }
    });
    
    if (prescriptions.length === 0) {
        showToast('No prescriptions to export', 'warning');
        return;
    }
    
    // Convert to CSV
    const headers = Object.keys(prescriptions[0]);
    const csvContent = [
        headers.join(','),
        ...prescriptions.map(row => headers.map(header => `"${row[header]}"`).join(','))
    ].join('\n');
    
    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `patient_prescriptions_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('CSV exported successfully', 'success');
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
window.filterPrescriptions = filterPrescriptions;
window.exportToPDF = exportToPDF;
window.exportToCSV = exportToCSV;