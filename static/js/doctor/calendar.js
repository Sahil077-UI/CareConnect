// Calendar JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeModal();
    initializeKeyboardShortcuts();
    highlightToday();
});

// ===== MODAL FUNCTIONS =====
let dayModal;

function initializeModal() {
    dayModal = new bootstrap.Modal(document.getElementById('dayModal'));
}

function openDayModal(dateStr) {
    const modalDate = document.getElementById('modalDate');
    const modalBody = document.getElementById('modalBody');
    
    // Format date for display
    const date = new Date(dateStr);
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    modalDate.textContent = date.toLocaleDateString('en-US', options);
    
    // Show loading
    modalBody.innerHTML = `
        <div class="text-center py-5">
            <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading...</span>
            </div>
            <p class="mt-3 text-muted">Loading appointments...</p>
        </div>
    `;
    
    // Show modal
    dayModal.show();
    
    // Load appointments for the day
    fetch(`/doctor/calendar/day/${dateStr}`)
        .then(response => response.text())
        .then(html => {
            modalBody.innerHTML = html;
        })
        .catch(error => {
            modalBody.innerHTML = `
                <div class="text-center py-5 text-danger">
                    <i class="fas fa-exclamation-triangle fa-3x mb-3"></i>
                    <p>Error loading appointments. Please try again.</p>
                </div>
            `;
            console.error('Error loading day appointments:', error);
        });
}

function closeDayModal() {
    if (dayModal) {
        dayModal.hide();
    }
}

// ===== NAVIGATION =====
function goToToday() {
    const today = new Date();
    window.location.href = `/doctor/calendar?year=${today.getFullYear()}&month=${today.getMonth() + 1}`;
}

function viewAppointment(appointmentId) {
    window.location.href = `/doctor/appointment/${appointmentId}`;
}

// ===== KEYBOARD SHORTCUTS =====
function initializeKeyboardShortcuts() {
    document.addEventListener('keydown', function(event) {
        // Don't trigger if user is typing in an input
        if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
            return;
        }
        
        // Escape to close modal
        if (event.key === 'Escape') {
            if (dayModal && document.getElementById('dayModal').classList.contains('show')) {
                dayModal.hide();
            }
        }
        
        // Left arrow for previous month
        if (event.key === 'ArrowLeft' && !document.querySelector('.modal.show')) {
            const prevLink = document.querySelector('.nav-btn[href*="prev"]');
            if (prevLink) {
                window.location.href = prevLink.href;
            }
        }
        
        // Right arrow for next month
        if (event.key === 'ArrowRight' && !document.querySelector('.modal.show')) {
            const nextLink = document.querySelector('.nav-btn[href*="next"]');
            if (nextLink) {
                window.location.href = nextLink.href;
            }
        }
        
        // 'T' key for today
        if (event.key === 't' || event.key === 'T') {
            goToToday();
        }
    });
}

// ===== HIGHLIGHT TODAY =====
function highlightToday() {
    const today = new Date().toISOString().split('T')[0];
    const todayCell = document.querySelector(`[onclick*="${today}"]`);
    
    if (todayCell) {
        const appointmentCount = todayCell.querySelector('.appointment-badge');
        if (appointmentCount && parseInt(appointmentCount.textContent) > 0) {
            showToast(`You have ${appointmentCount.textContent} appointment(s) today`, 'info');
        }
    }
}

// ===== PRINT CALENDAR =====
function printCalendar() {
    window.print();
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
window.openDayModal = openDayModal;
window.closeDayModal = closeDayModal;
window.goToToday = goToToday;
window.viewAppointment = viewAppointment;
window.printCalendar = printCalendar;