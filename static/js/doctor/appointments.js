// Doctor Appointments JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeStatusDropdowns();
    initializeAutoRefresh();
    initializeDateFormatter();
});

// ===== STATUS DROPDOWN HANDLING =====
function initializeStatusDropdowns() {
    const statusSelects = document.querySelectorAll('.status-select');
    
    statusSelects.forEach(select => {
        // Store original value
        select.dataset.original = select.value;
        
        select.addEventListener('change', function() {
            const appointmentId = this.dataset.appointmentId;
            const newStatus = this.value;
            const oldStatus = this.dataset.original;
            
            // Confirmation for critical status changes
            if (newStatus === 'Cancelled' || newStatus === 'Rejected') {
                showConfirmationDialog(
                    'Confirm Status Change',
                    `Are you sure you want to mark this appointment as ${newStatus.toLowerCase()}?`,
                    () => updateAppointmentStatus(appointmentId, newStatus),
                    () => {
                        // Revert to original value
                        this.value = oldStatus;
                    }
                );
            } else {
                updateAppointmentStatus(appointmentId, newStatus);
            }
        });
    });
}

function updateAppointmentStatus(appointmentId, status) {
    // Show loading state
    const form = document.getElementById(`status-form-${appointmentId}`);
    const statusInput = document.getElementById(`status-input-${appointmentId}`);
    
    if (form && statusInput) {
        statusInput.value = status;
        form.submit();
    }
}

// ===== AUTO-REFRESH FOR PENDING APPOINTMENTS =====
function initializeAutoRefresh() {
    // Check if we're on pending filter
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('status') === 'Pending') {
        // Auto-refresh every 30 seconds
        setTimeout(function() {
            window.location.reload();
        }, 30000);
        
        // Show indicator
        showToast('Auto-refresh enabled for pending appointments', 'info');
    }
}

// ===== DATE FORMATTER =====
function initializeDateFormatter() {
    const dateCells = document.querySelectorAll('.datetime-cell .date');
    
    dateCells.forEach(cell => {
        const dateText = cell.textContent.trim();
        const date = new Date(dateText);
        
        if (!isNaN(date)) {
            const options = { 
                weekday: 'short', 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
            };
            const formattedDate = date.toLocaleDateString('en-US', options);
            cell.textContent = formattedDate;
        }
    });
}

// ===== EXPORT TO CSV =====
function exportToCSV() {
    const appointments = [];
    const rows = document.querySelectorAll('.appointment-row');
    
    rows.forEach(row => {
        const patient = row.querySelector('.patient-info h4')?.textContent || '';
        const date = row.querySelector('.datetime-cell .date')?.textContent || '';
        const time = row.querySelector('.datetime-cell .time')?.textContent || '';
        const type = row.querySelector('.appointment-type')?.textContent || 'Not specified';
        const status = row.querySelector('.status-badge')?.textContent.trim() || '';
        const phone = row.querySelector('.phone')?.textContent.replace(/[^0-9+]/g, '') || '';
        const email = row.querySelector('.email')?.textContent.replace(' ', '') || '';
        
        appointments.push({
            Patient: patient,
            Date: date,
            Time: time,
            Type: type,
            Status: status,
            Phone: phone,
            Email: email
        });
    });
    
    if (appointments.length === 0) {
        showToast('No appointments to export', 'warning');
        return;
    }
    
    // Convert to CSV
    const headers = Object.keys(appointments[0]);
    const csvContent = [
        headers.join(','),
        ...appointments.map(row => headers.map(header => `"${row[header]}"`).join(','))
    ].join('\n');
    
    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `appointments_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('Appointments exported successfully', 'success');
}

// ===== PRINT SCHEDULE =====
function printSchedule() {
    window.print();
}

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm, onCancel) {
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
                <button class="btn-secondary" onclick="handleCancel()">No, Go Back</button>
                <button class="btn-primary" onclick="handleConfirm()">Yes, Proceed</button>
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

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Reuse toast from doctor dashboard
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

// ===== FILTER FORM SUBMISSION =====
function applyFilters() {
    const form = document.querySelector('.filter-form');
    if (form) {
        form.submit();
    }
}

function resetFilters() {
    window.location.href = window.location.pathname;
}

// ===== EXPORT FUNCTIONS =====
window.exportToCSV = exportToCSV;
window.printSchedule = printSchedule;
window.applyFilters = applyFilters;
window.resetFilters = resetFilters;