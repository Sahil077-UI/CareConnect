// Patient Appointments JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
    initializeModals();
});

// ===== FILTER APPOINTMENTS =====
// ===== FILTER APPOINTMENTS - FIXED VERSION =====
function filterAppointments(filter) {
    // Update active tab
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    event.target.closest('.filter-tab').classList.add('active');
    
    const rows = document.querySelectorAll('.appointment-row');
    let visibleCount = 0;
    
    rows.forEach(row => {
        const status = row.dataset.status;
        let showRow = true;
        
        if (filter === 'all') {
            showRow = true;
        } else if (filter === 'upcoming') {
            showRow = status === 'approved' || status === 'pending';
        } else if (filter === 'completed') {
            showRow = status === 'completed';
        } else if (filter === 'cancelled') {
            showRow = status === 'cancelled' || status === 'rejected';
        }
        
        row.style.display = showRow ? '' : 'none';
        if (showRow) visibleCount++;
    });
    
    // Show empty state if no rows visible
    const emptyState = document.querySelector('.empty-state');
    const table = document.querySelector('.appointments-table');
    const tableContainer = document.querySelector('.table-responsive');
    
    if (visibleCount === 0) {
        if (emptyState) {
            emptyState.style.display = 'block';
            emptyState.querySelector('h3').textContent = 'No Appointments Found';
            emptyState.querySelector('p').textContent = `No ${filter} appointments to display.`;
        }
        if (tableContainer) tableContainer.style.display = 'none';
    } else {
        if (emptyState) emptyState.style.display = 'none';
        if (tableContainer) tableContainer.style.display = 'block';
    }
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;
    
    searchInput.addEventListener('keyup', function(e) {
        const searchTerm = this.value.toLowerCase();
        const rows = document.querySelectorAll('.appointment-row');
        
        rows.forEach(row => {
            const doctorName = row.querySelector('.doctor-name')?.textContent.toLowerCase() || '';
            const specialization = row.querySelector('.specialization')?.textContent.toLowerCase() || '';
            const date = row.querySelector('.date')?.textContent.toLowerCase() || '';
            
            if (doctorName.includes(searchTerm) || 
                specialization.includes(searchTerm) || 
                date.includes(searchTerm)) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
        });
    });
}

// ===== VIEW APPOINTMENT DETAILS =====
function viewAppointment(appointmentId) {
    // In production, this would fetch appointment details from backend
    // For demo, we'll show sample details
    const modal = document.getElementById('viewAppointmentModal');
    const detailsContainer = document.getElementById('appointmentDetails');
    
    // Find the appointment row
    const row = event.target.closest('tr');
    const doctorName = row.querySelector('.doctor-name').textContent;
    const date = row.querySelector('.date').textContent;
    const time = row.querySelector('.time').textContent;
    const specialization = row.querySelector('.specialization').textContent;
    const type = row.querySelector('.appointment-type').textContent;
    const status = row.querySelector('.status-badge').textContent.trim();
    
    detailsContainer.innerHTML = `
        <div class="detail-group">
            <div class="detail-label">Doctor</div>
            <div class="detail-value">${doctorName}</div>
        </div>
        <div class="detail-group">
            <div class="detail-label">Specialization</div>
            <div class="detail-value">${specialization}</div>
        </div>
        <div class="detail-group">
            <div class="detail-label">Date & Time</div>
            <div class="detail-value">${date} at ${time}</div>
        </div>
        <div class="detail-group">
            <div class="detail-label">Appointment Type</div>
            <div class="detail-value">${type}</div>
        </div>
        <div class="detail-group">
            <div class="detail-label">Status</div>
            <div class="detail-value">
                <span class="status-badge status-${status.toLowerCase()}">${status}</span>
            </div>
        </div>
        <div class="detail-group">
            <div class="detail-label">Location</div>
            <div class="detail-value">CareConnect Hospital, Room 123</div>
        </div>
    `;
    
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeViewModal() {
    const modal = document.getElementById('viewAppointmentModal');
    modal.classList.remove('show');
    document.body.style.overflow = '';
}

// ===== CANCEL APPOINTMENT =====
function confirmCancel(event) {
    event.preventDefault();
    const form = event.target.closest('form');
    
    showConfirmationDialog(
        'Cancel Appointment',
        'Are you sure you want to cancel this appointment? This action cannot be undone.',
        () => {
            // Submit the form
            form.submit();
        },
        () => {
            // Do nothing
        }
    );
    
    return false;
}

// ===== FEEDBACK =====
let currentRating = 0;

function giveFeedback(appointmentId) {
    const modal = document.getElementById('feedbackModal');
    currentRating = 0;
    
    // Reset stars
    document.querySelectorAll('.star-rating i').forEach(star => {
        star.className = 'far fa-star';
    });
    
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeFeedbackModal() {
    const modal = document.getElementById('feedbackModal');
    modal.classList.remove('show');
    document.body.style.overflow = '';
}

function setRating(rating) {
    currentRating = rating;
    const stars = document.querySelectorAll('.star-rating i');
    
    stars.forEach((star, index) => {
        if (index < rating) {
            star.className = 'fas fa-star';
        } else {
            star.className = 'far fa-star';
        }
    });
}

function submitFeedback() {
    if (currentRating === 0) {
        showToast('Please select a rating', 'warning');
        return;
    }
    
    // In production, this would submit to backend
    showToast('Thank you for your feedback!', 'success');
    closeFeedbackModal();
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
                <button class="btn-secondary" onclick="handleCancel()">No, Keep It</button>
                <button class="btn-primary" onclick="handleConfirm()">Yes, Cancel</button>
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
    // Reuse toast from dashboard
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    // Fallback toast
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
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}

// ===== INITIALIZE MODALS =====
function initializeModals() {
    // Close modals when clicking outside
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.classList.remove('show');
                document.body.style.overflow = '';
            }
        });
    });
}

// ===== EXPORT FUNCTIONS =====
window.filterAppointments = filterAppointments;
window.viewAppointment = viewAppointment;
window.closeViewModal = closeViewModal;
window.confirmCancel = confirmCancel;
window.giveFeedback = giveFeedback;
window.closeFeedbackModal = closeFeedbackModal;
window.setRating = setRating;
window.submitFeedback = submitFeedback;