// Patient History JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
});

// ===== VIEW FUNCTIONS =====
function viewAppointment(appointmentId) {
    window.location.href = `/doctor/appointment/${appointmentId}`;
}

function viewPrescription(prescriptionId) {
    window.location.href = `/doctor/prescription/${prescriptionId}`;
}

function viewRecord(recordId) {
    window.location.href = `/doctor/medical-record/${recordId}`;
}

function downloadRecord(recordId) {
    window.location.href = `/doctor/medical-record/${recordId}/download`;
}

function refillPrescription(prescriptionId) {
    if (confirm('Request prescription refill?')) {
        window.location.href = `/doctor/prescription-refill/${prescriptionId}`;
    }
}

function viewAllAppointments(patientId) {
    window.location.href = `/doctor/patient/${patientId}/appointments`;
}

function viewAllPrescriptions(patientId) {
    window.location.href = `/doctor/patient/${patientId}/prescriptions`;
}

function uploadRecord(patientId) {
    window.location.href = `/doctor/patient/${patientId}/upload-record`;
}

// ===== UPLOAD RECORD =====
function uploadRecord(patientId) {
    window.location.href = `/doctor/patient/${patientId}/upload-record`;
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.getElementById('patientSearch');
    if (!searchInput) return;

    searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            const query = this.value.trim();
            if (query) {
                searchPatient(query);
            }
        }
    });
}

function searchPatient(query) {
    showToast(`Searching for "${query}"...`, 'info');
    // In production, redirect to search results
    setTimeout(() => {
        window.location.href = `/doctor/patient-search?q=${encodeURIComponent(query)}`;
    }, 500);
}

// ===== PRINT FUNCTION =====
function printHistory() {
    window.print();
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
                <button class="btn-primary" onclick="handleConfirm()">Confirm</button>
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
window.viewAppointment = viewAppointment;
window.viewPrescription = viewPrescription;
window.viewRecord = viewRecord;
window.downloadRecord = downloadRecord;
window.viewAllAppointments = viewAllAppointments;
window.viewAllPrescriptions = viewAllPrescriptions;
window.refillPrescription = refillPrescription;
window.uploadRecord = uploadRecord;
window.printHistory = printHistory;