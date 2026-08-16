// Doctor Dashboard JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSidebar();
    initializeDateTime();
    initializeNotifications();
    initializeSearch();
});

// ===== SIDEBAR FUNCTIONALITY =====
function initializeSidebar() {
    const sidebar = document.getElementById('sidebar');
    const menuToggle = document.getElementById('menuToggle');
    const sidebarClose = document.getElementById('sidebarClose');
    const overlay = document.getElementById('sidebarOverlay');

    if (menuToggle) {
        menuToggle.addEventListener('click', () => {
            sidebar.classList.add('show');
            overlay.classList.add('show');
            document.body.style.overflow = 'hidden';
        });
    }

    if (sidebarClose) {
        sidebarClose.addEventListener('click', closeSidebar);
    }

    if (overlay) {
        overlay.addEventListener('click', closeSidebar);
    }

    function closeSidebar() {
        sidebar.classList.remove('show');
        overlay.classList.remove('show');
        document.body.style.overflow = '';
    }

    // Close sidebar on window resize if in desktop mode
    window.addEventListener('resize', () => {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            overlay.classList.remove('show');
            document.body.style.overflow = '';
        }
    });
}

// ===== DATE TIME FUNCTIONALITY =====
function initializeDateTime() {
    updateDateTime();
    setInterval(updateDateTime, 60000); // Update every minute
}

function updateDateTime() {
    const dateElement = document.getElementById('currentDate');
    if (!dateElement) return;

    const now = new Date();
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    };
    
    dateElement.textContent = now.toLocaleDateString('en-US', options);
}

// ===== NOTIFICATIONS PANEL =====
function initializeNotifications() {
    const notificationBtn = document.getElementById('notificationBtn');
    
    if (notificationBtn) {
        notificationBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            showNotificationsPanel();
        });
    }
}

function showNotificationsPanel() {
    // Create notifications panel if it doesn't exist
    let panel = document.querySelector('.notifications-dropdown');
    
    if (!panel) {
        panel = document.createElement('div');
        panel.className = 'notifications-dropdown';
        panel.innerHTML = `
            <div class="notifications-header">
                <h4>Notifications</h4>
                <button class="mark-read" onclick="markAllRead()">Mark all as read</button>
            </div>
            <div class="notifications-list-dropdown">
                <div class="notification-item unread">
                    <i class="fas fa-calendar-check"></i>
                    <div class="notification-content">
                        <p>New appointment request from John Smith</p>
                        <span class="time">5 min ago</span>
                    </div>
                </div>
                <div class="notification-item unread">
                    <i class="fas fa-prescription"></i>
                    <div class="notification-content">
                        <p>Prescription refill request for Emily Johnson</p>
                        <span class="time">25 min ago</span>
                    </div>
                </div>
                <div class="notification-item">
                    <i class="fas fa-user-md"></i>
                    <div class="notification-content">
                        <p>Upcoming appointment in 30 minutes</p>
                        <span class="time">1 hour ago</span>
                    </div>
                </div>
            </div>
            <div class="notifications-footer">
                <a href="#">View all notifications</a>
            </div>
        `;

        // Add styles for dropdown
        const style = document.createElement('style');
        style.textContent = `
            .notifications-dropdown {
                position: absolute;
                top: 70px;
                right: 20px;
                width: 360px;
                background: white;
                border-radius: 12px;
                box-shadow: 0 10px 40px rgba(0,0,0,0.15);
                z-index: 1000;
                animation: slideDown 0.3s ease;
            }
            .notifications-header {
                padding: 16px 20px;
                border-bottom: 1px solid #E0E7E0;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .notifications-header h4 {
                font-size: 1rem;
                font-weight: 600;
                color: #1E2E1E;
            }
            .mark-read {
                background: none;
                border: none;
                color: #2E7D32;
                font-size: 0.8rem;
                cursor: pointer;
            }
            .notifications-list-dropdown {
                max-height: 300px;
                overflow-y: auto;
            }
            .notification-item {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 12px 20px;
                border-bottom: 1px solid #E0E7E0;
                cursor: pointer;
                transition: background 0.3s ease;
            }
            .notification-item:hover {
                background: #F8FAFD;
            }
            .notification-item.unread {
                background: rgba(46, 125, 50, 0.05);
            }
            .notification-item i {
                width: 32px;
                height: 32px;
                border-radius: 50%;
                background: #F0F4F8;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #2E7D32;
            }
            .notification-content {
                flex: 1;
            }
            .notification-content p {
                font-size: 0.85rem;
                margin-bottom: 2px;
                color: #1E2E1E;
            }
            .notification-content .time {
                font-size: 0.7rem;
                color: #7B8A7B;
            }
            .notifications-footer {
                padding: 12px 20px;
                border-top: 1px solid #E0E7E0;
                text-align: center;
            }
            .notifications-footer a {
                color: #2E7D32;
                text-decoration: none;
                font-size: 0.85rem;
            }
            @keyframes slideDown {
                from {
                    opacity: 0;
                    transform: translateY(-10px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }
        `;
        document.head.appendChild(style);
        document.body.appendChild(panel);

        // Close when clicking outside
        document.addEventListener('click', function closePanel(e) {
            if (!panel.contains(e.target) && !notificationBtn.contains(e.target)) {
                panel.remove();
                document.removeEventListener('click', closePanel);
            }
        });
    } else {
        panel.remove();
    }
}

// ===== MARK ALL NOTIFICATIONS AS READ =====
function markAllRead() {
    const unreadItems = document.querySelectorAll('.notification-item.unread');
    unreadItems.forEach(item => {
        item.classList.remove('unread');
    });
    
    // Update badge
    const badge = document.querySelector('.notification-badge');
    if (badge) {
        badge.style.display = 'none';
    }
    
    showToast('All notifications marked as read', 'success');
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;

    let searchTimeout;

    searchInput.addEventListener('input', function(e) {
        clearTimeout(searchTimeout);
        const query = this.value.trim();
        
        if (query.length < 2) return;

        searchTimeout = setTimeout(() => {
            performSearch(query);
        }, 500);
    });
}

function performSearch(query) {
    // In production, this would make an API call
    console.log('Searching for:', query);
    showToast(`Searching for "${query}"...`, 'info');
}

// ===== PATIENT VIEW FUNCTION =====
function viewPatient(patientId) {
    // In production, this would navigate to patient details page
    showToast(`Loading patient #${patientId} details...`, 'info');
    
    // Simulate navigation after 1 second
    setTimeout(() => {
        window.location.href = `/doctor/patient/${patientId}`;
    }, 1000);
}

// ===== APPOINTMENT ACTIONS =====
function approveAppointment(appointmentId) {
    showConfirmationDialog(
        'Approve Appointment',
        'Are you sure you want to approve this appointment?',
        () => {
            // In production, this would make an API call
            showToast('Appointment approved successfully', 'success');
            
            // Update UI (for demo)
            const row = document.querySelector(`[data-appointment-id="${appointmentId}"]`);
            if (row) {
                const statusBadge = row.querySelector('.status-badge');
                statusBadge.className = 'status-badge status-confirmed';
                statusBadge.textContent = 'Confirmed';
            }
        }
    );
}

function rejectAppointment(appointmentId) {
    showConfirmationDialog(
        'Reject Appointment',
        'Are you sure you want to reject this appointment?',
        () => {
            showToast('Appointment rejected', 'info');
        }
    );
}

function completeAppointment(appointmentId) {
    showConfirmationDialog(
        'Complete Appointment',
        'Mark this appointment as completed?',
        () => {
            showToast('Appointment marked as completed', 'success');
        }
    );
}

// ===== PRESCRIPTION ACTIONS =====
function createPrescription(patientId) {
    window.location.href = `/doctor/create-prescription/${patientId}`;
}

function viewPrescription(prescriptionId) {
    window.location.href = `/doctor/prescription/${prescriptionId}`;
}

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm, onCancel) {
    // Create modal element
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
                <button class="btn-secondary" onclick="handleCancel()">Cancel</button>
                <button class="btn-primary" onclick="handleConfirm()">Confirm</button>
            </div>
        </div>
    `;

    // Add modal styles if not already present
    if (!document.querySelector('#modalStyles')) {
        const style = document.createElement('style');
        style.id = 'modalStyles';
        style.textContent = `
            .confirmation-modal {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0,0,0,0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 9999;
                animation: fadeIn 0.3s ease;
            }
            .confirmation-modal .modal-content {
                background: white;
                border-radius: 12px;
                width: 90%;
                max-width: 400px;
                overflow: hidden;
                animation: slideUp 0.3s ease;
            }
            .confirmation-modal .modal-header {
                padding: 16px 20px;
                background: #F8FAFD;
                border-bottom: 1px solid #E0E7E0;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .confirmation-modal .modal-header h3 {
                font-size: 1.1rem;
                font-weight: 600;
                color: #1E2E1E;
            }
            .confirmation-modal .modal-close {
                background: none;
                border: none;
                font-size: 1.2rem;
                cursor: pointer;
                color: #7B8A7B;
            }
            .confirmation-modal .modal-body {
                padding: 20px;
                color: #4A5A4A;
            }
            .confirmation-modal .modal-footer {
                padding: 16px 20px;
                border-top: 1px solid #E0E7E0;
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .confirmation-modal .btn-secondary {
                padding: 8px 16px;
                border: 1px solid #E0E7E0;
                background: white;
                border-radius: 8px;
                cursor: pointer;
                color: #4A5A4A;
                transition: all 0.3s ease;
            }
            .confirmation-modal .btn-secondary:hover {
                background: #F8FAFD;
            }
            .confirmation-modal .btn-primary {
                padding: 8px 16px;
                background: #2E7D32;
                color: white;
                border: none;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            .confirmation-modal .btn-primary:hover {
                background: #1B5E20;
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes slideUp {
                from { 
                    transform: translateY(20px);
                    opacity: 0;
                }
                to { 
                    transform: translateY(0);
                    opacity: 1;
                }
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    // Handle confirm
    window.handleConfirm = function() {
        if (onConfirm) onConfirm();
        modal.remove();
        delete window.handleConfirm;
        delete window.handleCancel;
    };

    // Handle cancel
    window.handleCancel = function() {
        if (onCancel) onCancel();
        modal.remove();
        delete window.handleConfirm;
        delete window.handleCancel;
    };
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Remove existing toast if any
    const existingToast = document.querySelector('.doctor-toast');
    if (existingToast) {
        existingToast.remove();
    }

    // Create toast element
    const toast = document.createElement('div');
    toast.className = `doctor-toast toast-${type}`;
    
    // Set icon based on type
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    if (type === 'warning') icon = 'fa-exclamation-triangle';
    
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${message}</span>
    `;

    // Add toast styles if not already present
    if (!document.querySelector('#toastStyles')) {
        const style = document.createElement('style');
        style.id = 'toastStyles';
        style.textContent = `
            .doctor-toast {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 20px;
                background: #1B3B1B;
                color: white;
                border-radius: 8px;
                display: flex;
                align-items: center;
                gap: 10px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 9999;
                animation: slideInRight 0.3s ease;
                max-width: 300px;
            }
            .doctor-toast.toast-success {
                background: #2E7D32;
            }
            .doctor-toast.toast-error {
                background: #F44336;
            }
            .doctor-toast.toast-warning {
                background: #FF9800;
            }
            .doctor-toast.toast-info {
                background: #1976D2;
            }
            @keyframes slideInRight {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
            @keyframes slideOutRight {
                from {
                    transform: translateX(0);
                    opacity: 1;
                }
                to {
                    transform: translateX(100%);
                    opacity: 0;
                }
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(toast);

    // Remove toast after 3 seconds
    setTimeout(() => {
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}

// ===== PATIENT HISTORY FUNCTIONS =====

// View patient history by ID
function viewPatientHistory(patientId) {
    console.log('========== VIEW PATIENT HISTORY CALLED ==========');
    console.log('Patient ID received:', patientId);
    console.log('Type of patientId:', typeof patientId);
    
    if (patientId) {
        // Show loading state
        showToast('Loading patient history...', 'info');
        
        // Construct and log the URL
        const url = `/doctor/patient-history/${patientId}`;
        console.log('Redirecting to:', url);
        
        // Redirect to patient history page
        window.location.href = url;
    } else {
        console.error('Patient ID is null or undefined');
        showToast('Patient ID not found', 'error');
        alert('Error: Patient ID not found');
    }
}

// Open patient search modal
function openPatientSearch() {
    // Check if modal exists
    let modal = document.getElementById('patientSearchModal');
    
    if (!modal) {
        // Create modal if it doesn't exist
        createPatientSearchModal();
    } else {
        // Show existing modal
        const bsModal = new bootstrap.Modal(modal);
        bsModal.show();
        
        // Focus on search input
        setTimeout(() => {
            const searchInput = document.getElementById('patientSearchInput');
            if (searchInput) {
                searchInput.focus();
                searchInput.value = ''; // Clear previous search
            }
            document.getElementById('searchResults').innerHTML = ''; // Clear previous results
        }, 500);
    }
}

// Create patient search modal
function createPatientSearchModal() {
    // Create modal HTML
    const modalHTML = `
        <div class="modal fade" id="patientSearchModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Search Patient</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="mb-3">
                            <label class="form-label">Enter Patient Name</label>
                            <input type="text" class="form-control" id="patientSearchInput" 
                                   placeholder="e.g., John Smith" autocomplete="off">
                        </div>
                        <div id="searchResults" class="search-results">
                            <!-- Search results will appear here -->
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Add modal to body
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Add search functionality
    document.getElementById('patientSearchInput').addEventListener('input', function(e) {
        const query = e.target.value.trim();
        if (query.length < 2) {
            document.getElementById('searchResults').innerHTML = '';
            return;
        }
        
        // Search patients via AJAX
        fetch(`/doctor/search-patients?q=${encodeURIComponent(query)}`)
            .then(response => response.json())
            .then(patients => {
                displaySearchResults(patients);
            })
            .catch(error => {
                console.error('Error searching patients:', error);
                document.getElementById('searchResults').innerHTML = '<p class="text-danger">Error searching patients</p>';
            });
    });
    
    // Show the modal
    const modal = new bootstrap.Modal(document.getElementById('patientSearchModal'));
    modal.show();
}

// Display search results
function displaySearchResults(patients) {
    const resultsDiv = document.getElementById('searchResults');
    
    if (!resultsDiv) return;
    
    if (patients.length === 0) {
        resultsDiv.innerHTML = '<p class="text-muted text-center">No patients found</p>';
        return;
    }
    
    let html = '<div class="list-group">';
    patients.forEach(patient => {
        html += `
            <a href="#" class="list-group-item list-group-item-action" 
               onclick="viewPatientHistory(${patient.id}); return false;">
                <div class="d-flex justify-content-between align-items-center">
                    <div>
                        <strong>${patient.name}</strong><br>
                        <small class="text-muted">
                            ${patient.age || '?'} years, ${patient.gender || 'N/A'} 
                            | ${patient.phone || 'No phone'}
                        </small>
                    </div>
                    <i class="fas fa-chevron-right"></i>
                </div>
            </a>
        `;
    });
    html += '</div>';
    
    resultsDiv.innerHTML = html;
}

// ===== PRESCRIPTION FUNCTIONS =====

// Open prescription modal
function openPrescriptionModal() {
    // First search for patient, then create prescription
    openPatientSearch();
    
    // In a real app, you might want to modify this to directly create prescription
    showToast('Please search and select a patient first', 'info');
}

// ===== OTHER FUNCTIONS =====

// View appointment details
function viewAppointment(appointmentId) {
    window.location.href = `/doctor/appointment/${appointmentId}`;
}

// View prescription details
function viewPrescription(prescriptionId) {
    window.location.href = `/doctor/prescription/${prescriptionId}`;
}

// Refill prescription
function refillPrescription(prescriptionId) {
    if (confirm('Request prescription refill?')) {
        fetch(`/doctor/prescription/${prescriptionId}/refill`, {
            method: 'POST'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast('Refill request sent to pharmacy', 'success');
            } else {
                showToast('Error requesting refill', 'error');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            showToast('Error requesting refill', 'error');
        });
    }
}

// View medical record
function viewRecord(recordId) {
    window.location.href = `/doctor/record/${recordId}`;
}

// Download medical record
function downloadRecord(recordId) {
    window.location.href = `/doctor/record/${recordId}/download`;
}

// Upload medical record
function uploadRecord(patientId) {
    window.location.href = `/doctor/patient/${patientId}/upload-record`;
}

// View all appointments
function viewAllAppointments(patientId) {
    window.location.href = `/doctor/patient/${patientId}/appointments`;
}

// View all prescriptions
function viewAllPrescriptions(patientId) {
    window.location.href = `/doctor/patient/${patientId}/prescriptions`;
}

// ===== LOADING STATES =====
function showLoading(container) {
    const element = container || document.body;
    const loader = document.createElement('div');
    loader.className = 'doctor-loading-overlay';
    loader.innerHTML = `
        <div class="spinner"></div>
    `;
    
    const style = document.createElement('style');
    style.textContent = `
        .doctor-loading-overlay {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(255,255,255,0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
        }
        .spinner {
            width: 40px;
            height: 40px;
            border: 3px solid #E0E7E0;
            border-top-color: #2E7D32;
            border-radius: 50%;
            animation: spin 1s linear infinite;
        }
        @keyframes spin {
            to { transform: rotate(360deg); }
        }
    `;
    
    document.head.appendChild(style);
    element.appendChild(loader);
    
    return loader;
}

function hideLoading(loader) {
    if (loader && loader.parentNode) {
        loader.remove();
    }
}

// Check if function is available globally
console.log('viewPatientHistory available:', typeof viewPatientHistory);
console.log('openPatientSearch available:', typeof openPatientSearch);

// ===== EXPORT FUNCTIONS FOR GLOBAL USE =====
window.viewPatient = viewPatient;
window.approveAppointment = approveAppointment;
window.rejectAppointment = rejectAppointment;
window.completeAppointment = completeAppointment;
window.createPrescription = createPrescription;
window.viewPrescription = viewPrescription;
window.markAllRead = markAllRead;
window.showToast = showToast;