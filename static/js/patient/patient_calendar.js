// Patient Calendar JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeCalendar();
});

// ===== CALENDAR VIEW =====
function changeView(view) {
    // Update active button
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.closest('.view-btn').classList.add('active');
    
    // In production, this would reload the calendar in different view
    showToast(`Switching to ${view} view`, 'info');
}

// ===== DAY MODAL =====
function showDayAppointments(day) {
    const modal = document.getElementById('dayViewModal');
    const modalDate = document.getElementById('modalDayDate');
    const modalBody = document.getElementById('dayAppointmentsList');
    
    // Get month and year from the page
    const monthName = document.querySelector('.month-name').textContent;
    const year = document.querySelector('.year').textContent;
    
    modalDate.textContent = `${day} ${monthName} ${year}`;
    
    // Find all appointments for this day
    const appointments = getAppointmentsForDay(day);
    
    if (appointments.length > 0) {
        let html = '<div class="day-appointments-list">';
        appointments.forEach(apt => {
            html += `
                <div class="day-appointment-item" onclick="viewAppointment(${apt.id})">
                    <div class="appointment-time">
                        <i class="fas fa-clock"></i>
                        ${apt.time}
                    </div>
                    <div class="appointment-info">
                        <span class="doctor-name">Dr. ${apt.doctor}</span>
                        <span class="specialty">${apt.specialty}</span>
                    </div>
                    <span class="status-badge status-${apt.status.toLowerCase()}">${apt.status}</span>
                </div>
            `;
        });
        html += '</div>';
        modalBody.innerHTML = html;
    } else {
        modalBody.innerHTML = `
            <div class="no-appointments-day">
                <i class="far fa-calendar-times"></i>
                <p>No appointments scheduled for this day</p>
            </div>
        `;
    }
    
    modal.classList.add('show');
}

function closeDayModal() {
    document.getElementById('dayViewModal').classList.remove('show');
}

// ===== APPOINTMENT DETAILS =====
function viewAppointment(appointmentId) {
    const modal = document.getElementById('appointmentModal');
    const modalBody = document.getElementById('appointmentDetails');
    
    // In production, this would fetch appointment details from backend
    // For demo, show sample details
    modalBody.innerHTML = `
        <div class="appointment-detail-card">
            <div class="detail-row">
                <span class="detail-label">Doctor:</span>
                <span class="detail-value">Dr. Sarah Johnson</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Specialization:</span>
                <span class="detail-value">Cardiologist</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Date:</span>
                <span class="detail-value">March 15, 2026</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Time:</span>
                <span class="detail-value">10:30 AM</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Status:</span>
                <span class="detail-value">
                    <span class="status-badge status-approved">Approved</span>
                </span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Location:</span>
                <span class="detail-value">Room 302, 3rd Floor</span>
            </div>
        </div>
    `;
    
    modal.classList.add('show');
}

function closeAppointmentModal() {
    document.getElementById('appointmentModal').classList.remove('show');
}

// ===== HELPER FUNCTIONS =====
function getAppointmentsForDay(day) {
    // This is a mock function - in production, this would come from backend
    // For demo, return some sample appointments
    return [
        {
            id: 1,
            time: '10:30 AM',
            doctor: 'Sarah Johnson',
            specialty: 'Cardiologist',
            status: 'Approved'
        },
        {
            id: 2,
            time: '02:00 PM',
            doctor: 'Michael Chen',
            specialty: 'Dermatologist',
            status: 'Pending'
        }
    ];
}

// ===== CALENDAR INITIALIZATION =====
function initializeCalendar() {
    // Add click handlers to appointment chips
    document.querySelectorAll('.appointment-chip').forEach(chip => {
        chip.addEventListener('click', function(e) {
            e.stopPropagation();
            // In production, get appointment ID from data attribute
            viewAppointment(1);
        });
    });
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
window.changeView = changeView;
window.showDayAppointments = showDayAppointments;
window.closeDayModal = closeDayModal;
window.viewAppointment = viewAppointment;
window.closeAppointmentModal = closeAppointmentModal;