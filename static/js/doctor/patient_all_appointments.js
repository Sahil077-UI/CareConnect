// Patient All Appointments JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFilters();
    initializeSearch();
});

// ===== FILTER APPOINTMENTS =====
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
        
        if (filter === 'upcoming') {
            showRow = status === 'approved' || status === 'pending';
        } else if (filter === 'completed') {
            showRow = status === 'completed';
        } else if (filter === 'cancelled') {
            showRow = status === 'cancelled' || status === 'rejected';
        }
        
        row.style.display = showRow ? '' : 'none';
        if (showRow) visibleCount++;
    });
    
    // Show empty message if no rows visible
    const emptyMessage = document.querySelector('.empty-state-message');
    const tableBody = document.querySelector('tbody');
    
    if (visibleCount === 0 && !document.querySelector('.empty-state')) {
        const emptyRow = document.createElement('tr');
        emptyRow.innerHTML = `
            <td colspan="7" class="empty-state">
                <i class="fas fa-calendar-times"></i>
                <h3>No Appointments Found</h3>
                <p>No ${filter} appointments to display</p>
            </td>
        `;
        tableBody.appendChild(emptyRow);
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

// ===== EXPORT TO CSV =====
function exportToCSV() {
    const appointments = [];
    const rows = document.querySelectorAll('.appointment-row');
    
    rows.forEach(row => {
        if (row.style.display !== 'none') {
            const date = row.querySelector('.date')?.textContent || '';
            const time = row.querySelector('.time')?.textContent || '';
            const doctor = row.querySelector('.doctor-name')?.textContent || '';
            const specialization = row.querySelector('.specialization')?.textContent || '';
            const type = row.querySelector('.appointment-type')?.textContent || '';
            const status = row.querySelector('.status-badge')?.textContent.trim() || '';
            
            appointments.push({
                Date: date,
                Time: time,
                Doctor: doctor,
                Specialization: specialization,
                Type: type,
                Status: status
            });
        }
    });
    
    if (appointments.length === 0) {
        alert('No appointments to export');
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
    link.setAttribute('download', `patient_appointments_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ===== VIEW FUNCTIONS =====
function viewAppointment(appointmentId) {
    window.location.href = `/doctor/appointment/${appointmentId}`;
}

function viewPatientHistory(patientId) {
    window.location.href = `/doctor/patient-history/${patientId}`;
}

// ===== EXPORT FUNCTIONS =====
window.filterAppointments = filterAppointments;
window.exportToCSV = exportToCSV;
window.viewAppointment = viewAppointment;
window.viewPatientHistory = viewPatientHistory;