/**
 * Manage Appointments JavaScript
 * Handles appointment management functionality
 */

document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    // ===== SIDEBAR TOGGLE =====
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    const menuToggle = document.getElementById('menuToggle');
    const sidebarClose = document.getElementById('sidebarClose');

    function toggleSidebar() {
        sidebar.classList.toggle('show');
        sidebarOverlay.classList.toggle('show');
    }

    if (menuToggle) {
        menuToggle.addEventListener('click', toggleSidebar);
    }

    if (sidebarClose) {
        sidebarClose.addEventListener('click', toggleSidebar);
    }

    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', toggleSidebar);
    }

    // ===== DATE & TIME =====
    function updateDateTime() {
        const now = new Date();
        const timeElement = document.getElementById('currentDateTime');
        if (timeElement) {
            const options = { hour: '2-digit', minute: '2-digit', hour12: true };
            timeElement.textContent = now.toLocaleTimeString('en-US', options);
        }
    }

    updateDateTime();
    setInterval(updateDateTime, 60000);

    // ===== INITIALIZE DATATABLE =====
    const appointmentsTable = document.getElementById('appointmentsTable');
    let dataTable;

    if (appointmentsTable && typeof $ !== 'undefined') {
        // Check if table has data rows
        const hasData = $(appointmentsTable).find('tbody tr').length > 0 &&
            $(appointmentsTable).find('tbody tr:first td').length === 7;

        if (hasData) {
            dataTable = $(appointmentsTable).DataTable({
                pageLength: 10,
                responsive: true,
                order: [[3, 'desc']],
                language: {
                    search: "_INPUT_",
                    searchPlaceholder: "Search records...",
                    lengthMenu: "Show _MENU_ entries",
                    info: "Showing _START_ to _END_ of _TOTAL_ entries",
                    infoEmpty: "Showing 0 to 0 of 0 entries",
                    infoFiltered: "(filtered from _MAX_ total entries)",
                    zeroRecords: "No matching records found",
                    paginate: {
                        first: '<i class="fas fa-angle-double-left"></i>',
                        previous: '<i class="fas fa-angle-left"></i>',
                        next: '<i class="fas fa-angle-right"></i>',
                        last: '<i class="fas fa-angle-double-right"></i>'
                    }
                },
                columnDefs: [
                    { orderable: false, targets: [6] },
                    { type: 'date', targets: [3] } // Date & Time column
                ],
                // Add this to handle empty tables gracefully
                drawCallback: function (settings) {
                    console.log('DataTable redrawn with', settings.fnRecordsDisplay(), 'rows');
                }
            });

            // Link table search with header search
            const searchInput = document.getElementById('globalSearch');
            if (searchInput) {
                searchInput.addEventListener('keyup', function () {
                    if (dataTable) {
                        dataTable.search(this.value).draw();
                    }
                });
            }
        } else {
            console.log('Table has no data or incorrect column count, skipping DataTable initialization');
        }
    }

    // ===== VIEW TOGGLE =====
    const listViewBtn = document.getElementById('listViewBtn');
    const calendarViewBtn = document.getElementById('calendarViewBtn');
    const listView = document.getElementById('listView');
    const calendarView = document.getElementById('calendarView');

    if (listViewBtn && calendarViewBtn) {
        listViewBtn.addEventListener('click', function () {
            listViewBtn.classList.add('active');
            calendarViewBtn.classList.remove('active');
            listView.style.display = 'block';
            calendarView.style.display = 'none';

            // Refresh calendar if needed
            if (calendar) {
                setTimeout(() => calendar.updateSize(), 100);
            }
        });

        calendarViewBtn.addEventListener('click', function () {
            calendarViewBtn.classList.add('active');
            listViewBtn.classList.remove('active');
            listView.style.display = 'none';
            calendarView.style.display = 'block';

            // Initialize calendar if not already done
            if (!window.calendarInitialized) {
                initCalendar();
                window.calendarInitialized = true;
            } else if (calendar) {
                calendar.updateSize();
            }
        });
    }

    // ===== CALENDAR INITIALIZATION =====
    let calendar;

    function initCalendar() {
        const calendarEl = document.getElementById('calendar');
        if (!calendarEl) return;

        // Fetch appointments data from JSON script
        let appointments = [];
        try {
            const dataElement = document.getElementById('appointmentsData');
            if (dataElement && dataElement.textContent) {
                appointments = JSON.parse(dataElement.textContent);
            }
        } catch (e) {
            console.error('Error parsing appointments data:', e);
        }

        calendar = new FullCalendar.Calendar(calendarEl, {
            initialView: 'dayGridMonth',
            headerToolbar: {
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay'
            },
            events: appointments.map(apt => ({
                id: apt.id,
                title: `${apt.patient_name} - Dr. ${apt.doctor_name}`,
                start: apt.appointment_date ? apt.appointment_date + 'T' + (apt.appointment_time || '09:00') : null,
                end: apt.appointment_date ? calculateEndTime(apt.appointment_date, apt.appointment_time, apt.consultation_duration) : null,
                className: apt.status ? apt.status.toLowerCase() : '',
                extendedProps: {
                    patient: apt.patient_name,
                    doctor: apt.doctor_name,
                    status: apt.status,
                    type: apt.appointment_type
                }
            })).filter(event => event.start),
            eventClick: function (info) {
                viewAppointment(info.event.id);
            },
            eventDidMount: function (info) {
                // Add tooltip
                $(info.el).tooltip({
                    title: `${info.event.title} (${info.event.extendedProps.status})`,
                    placement: 'top',
                    trigger: 'hover',
                    container: 'body'
                });
            }
        });

        calendar.render();
    }

    function calculateEndTime(date, time, duration) {
        if (!date || !time || !duration) return null;

        const startTime = new Date(date + 'T' + time);
        const endTime = new Date(startTime.getTime() + duration * 60000);
        return endTime.toISOString();
    }

    // ===== FILTER FUNCTIONS =====
    window.resetFilters = function () {
        window.location.href = "{{ url_for('admin.manage_appointments') }}";
    };

    // ===== VIEW APPOINTMENT =====
    window.viewAppointment = function (appointmentId) {
        console.log('View appointment called with ID:', appointmentId);

        const viewContent = document.getElementById('viewAppointmentContent');
        viewContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading appointment details...</p>
            </div>
        `;

        const viewModal = new bootstrap.Modal(document.getElementById('viewAppointmentModal'));
        viewModal.show();

        fetch(`/admin/api/appointment/${appointmentId}`)
            .then(response => {
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            })
            .then(data => {
                displayAppointmentDetails(data);
            })
            .catch(error => {
                console.error('Error:', error);
                viewContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading appointment details
                    </div>
                `;
            });
    };

    function displayAppointmentDetails(data) {
        const viewContent = document.getElementById('viewAppointmentContent');

        // Helper function to format date
        function formatDate(dateString) {
            if (!dateString) return 'N/A';
            try {
                const date = new Date(dateString);
                return date.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });
            } catch {
                return 'N/A';
            }
        }

        // Helper function to get value
        function getValue(value, defaultValue = 'N/A') {
            return (value !== null && value !== undefined && value !== '') ? value : defaultValue;
        }

        // Create status badge class
        const statusClass = data.status ? data.status.toLowerCase() : 'pending';

        let html = `
            <div class="appointment-detail-view">
                <div class="row">
                    <div class="col-md-6">
                        <div class="detail-section">
                            <h6><i class="fas fa-user"></i> Patient Information</h6>
                            <table class="detail-table">
                                <tr>
                                    <th>Name</th>
                                    <td>${getValue(data.patient_name)}</td>
                                </tr>
                                <tr>
                                    <th>Age/Gender</th>
                                    <td>${getValue(data.patient_age)}y, ${getValue(data.patient_gender)}</td>
                                </tr>
                                <tr>
                                    <th>Phone</th>
                                    <td>${getValue(data.patient_phone)}</td>
                                </tr>
                                <tr>
                                    <th>Email</th>
                                    <td>${getValue(data.patient_email)}</td>
                                </tr>
                            </table>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="detail-section">
                            <h6><i class="fas fa-user-md"></i> Doctor Information</h6>
                            <table class="detail-table">
                                <tr>
                                    <th>Name</th>
                                    <td>Dr. ${getValue(data.doctor_name)}</td>
                                </tr>
                                <tr>
                                    <th>Specialization</th>
                                    <td>${getValue(data.specialization)}</td>
                                </tr>
                                <tr>
                                    <th>Phone</th>
                                    <td>${getValue(data.doctor_phone)}</td>
                                </tr>
                                <tr>
                                    <th>Email</th>
                                    <td>${getValue(data.doctor_email)}</td>
                                </tr>
                            </table>
                        </div>
                    </div>
                </div>
                
                <div class="detail-section mt-3">
                    <h6><i class="fas fa-calendar-check"></i> Appointment Details</h6>
                    <table class="detail-table">
                        <tr>
                            <th>Date</th>
                            <td>${formatDate(data.appointment_date)}</td>
                        </tr>
                        <tr>
                            <th>Time</th>
                            <td>${getValue(data.appointment_time)}</td>
                        </tr>
                        <tr>
                            <th>Type</th>
                            <td>${getValue(data.appointment_type)}</td>
                        </tr>
                        <tr>
                            <th>Duration</th>
                            <td>${getValue(data.consultation_duration)} minutes</td>
                        </tr>
                        <tr>
                            <th>Status</th>
                            <td>
                                <span class="status-badge status-${statusClass}">
                                    ${getValue(data.status)}
                                </span>
                            </td>
                        </tr>
                        <tr>
                            <th>Reason</th>
                            <td>${getValue(data.reason)}</td>
                        </tr>
                        <tr>
                            <th>Notes</th>
                            <td>${getValue(data.notes)}</td>
                        </tr>
                    </table>
                </div>
            </div>
        `;

        viewContent.innerHTML = html;
    }

    // ===== EDIT APPOINTMENT =====
    window.editAppointment = function (appointmentId) {
        console.log('Edit appointment called with ID:', appointmentId);

        const editContent = document.getElementById('editAppointmentContent');
        if (!editContent) {
            console.error('Edit content element not found');
            return;
        }

        editContent.innerHTML = `
        <div class="text-center py-4">
            <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading...</span>
            </div>
            <p class="mt-2">Loading appointment data...</p>
        </div>
    `;

        const editModal = new bootstrap.Modal(document.getElementById('editAppointmentModal'));
        editModal.show();

        console.log('Fetching from:', `/admin/api/appointment/${appointmentId}/edit`);

        fetch(`/admin/api/appointment/${appointmentId}/edit`)
            .then(response => {
                console.log('Response status:', response.status);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                console.log('Received data:', data);
                if (data.success && data.appointment) {
                    displayEditForm(data.appointment);
                } else {
                    throw new Error(data.message || 'Failed to load appointment data');
                }
            })
            .catch(error => {
                console.error('Error details:', error);
                editContent.innerHTML = `
                <div class="alert alert-danger m-3">
                    <i class="fas fa-exclamation-circle fa-2x mb-3"></i>
                    <h5>Error Loading Appointment</h5>
                    <p>${error.message}</p>
                    <p class="small text-muted mt-3">Please check the console for more details.</p>
                </div>
            `;
            });
    };

    function displayEditForm(data) {
        console.log('Displaying edit form for:', data);
        const editContent = document.getElementById('editAppointmentContent');
        const appointment = data.appointment || data; // Handle both formats

        // Format time properly
        let timeValue = appointment.appointment_time || '';
        // Remove AM/PM if present and convert to 24-hour format for input
        if (timeValue.includes('AM') || timeValue.includes('PM')) {
            const timeParts = timeValue.match(/(\d+):(\d+)/);
            if (timeParts) {
                let hours = parseInt(timeParts[1]);
                const minutes = timeParts[2];
                if (timeValue.includes('PM') && hours < 12) hours += 12;
                if (timeValue.includes('AM') && hours === 12) hours = 0;
                timeValue = `${hours.toString().padStart(2, '0')}:${minutes}`;
            }
        }

        // Format date for input
        let dateValue = appointment.appointment_date || '';
        // If date is in format like "15 Mar, 2026", convert to YYYY-MM-DD
        if (dateValue.includes(',')) {
            try {
                const date = new Date(dateValue);
                dateValue = date.toISOString().split('T')[0];
            } catch (e) {
                console.error('Error parsing date:', e);
            }
        }

        let html = `
        <form id="editAppointmentForm" action="/admin/appointments/${appointment.id}/edit" method="POST">
            <div class="row">
                <div class="col-md-6 mb-3">
                    <label class="form-label">Patient</label>
                    <input type="text" class="form-control" value="${escapeHtml(appointment.patient_name || '')}" readonly disabled>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Doctor</label>
                    <input type="text" class="form-control" value="Dr. ${escapeHtml(appointment.doctor_name || '')}" readonly disabled>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Date <span class="text-danger">*</span></label>
                    <input type="date" class="form-control" name="appointment_date" value="${dateValue || ''}" required>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Time <span class="text-danger">*</span></label>
                    <input type="time" class="form-control" name="appointment_time" value="${timeValue || ''}" required>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Type <span class="text-danger">*</span></label>
                    <select class="form-select" name="appointment_type" required>
                        <option value="In-person" ${appointment.appointment_type == 'In-person' ? 'selected' : ''}>In-person</option>
                        <option value="Video" ${appointment.appointment_type == 'Video' ? 'selected' : ''}>Video</option>
                        <option value="Phone" ${appointment.appointment_type == 'Phone' ? 'selected' : ''}>Phone</option>
                    </select>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Duration <span class="text-danger">*</span></label>
                    <select class="form-select" name="consultation_duration" required>
                        <option value="15" ${appointment.consultation_duration == 15 ? 'selected' : ''}>15 minutes</option>
                        <option value="30" ${appointment.consultation_duration == 30 ? 'selected' : ''}>30 minutes</option>
                        <option value="45" ${appointment.consultation_duration == 45 ? 'selected' : ''}>45 minutes</option>
                        <option value="60" ${appointment.consultation_duration == 60 ? 'selected' : ''}>60 minutes</option>
                    </select>
                </div>
                <div class="col-12 mb-3">
                    <label class="form-label">Reason / Symptoms</label>
                    <textarea class="form-control" name="reason" rows="3">${escapeHtml(appointment.reason || '')}</textarea>
                </div>
                <div class="col-12 mb-3">
                    <label class="form-label">Notes</label>
                    <textarea class="form-control" name="notes" rows="2">${escapeHtml(appointment.notes || '')}</textarea>
                </div>
            </div>
            <div class="modal-footer px-0 pb-0">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-warning">Update Appointment</button>
            </div>
        </form>
    `;

        editContent.innerHTML = html;

        // Handle form submission
        document.getElementById('editAppointmentForm').addEventListener('submit', function (e) {
            e.preventDefault();

            const formData = new FormData(this);
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;

            // Show loading state
            submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';
            submitBtn.disabled = true;

            fetch(this.action, {
                method: 'POST',
                body: formData
            })
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP error! status: ${response.status}`);
                    }
                    return response.json();
                })
                .then(data => {
                    if (data.success) {
                        // Close modal
                        bootstrap.Modal.getInstance(document.getElementById('editAppointmentModal')).hide();
                        showNotification('Appointment updated successfully', 'success');
                        setTimeout(() => location.reload(), 1500);
                    } else {
                        showNotification('Error: ' + (data.message || 'Unknown error'), 'error');
                        submitBtn.innerHTML = originalText;
                        submitBtn.disabled = false;
                    }
                })
                .catch(error => {
                    console.error('Error updating appointment:', error);
                    showNotification('Error updating appointment: ' + error.message, 'error');
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                });
        });
    }

    // Helper function to escape HTML
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ===== UPDATE STATUS =====
    window.updateStatus = function (appointmentId, status) {
        let message = `Are you sure you want to mark this appointment as ${status}?`;
        if (status === 'Cancelled') {
            const reason = prompt('Please provide a reason for cancellation:');
            if (reason === null) return; // User cancelled
            updateStatusWithReason(appointmentId, status, reason);
        } else {
            if (confirm(message)) {
                fetch(`/admin/appointments/${appointmentId}/status`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ status: status })
                })
                    .then(response => {
                        if (!response.ok) throw new Error('Network response was not ok');
                        return response.json();
                    })
                    .then(data => {
                        if (data.success) {
                            showNotification(`Appointment marked as ${status}`, 'success');
                            setTimeout(() => location.reload(), 1500);
                        } else {
                            showNotification('Error: ' + data.message, 'error');
                        }
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        showNotification('Error updating status', 'error');
                    });
            }
        }
    };

    function updateStatusWithReason(appointmentId, status, reason) {
        fetch(`/admin/appointments/${appointmentId}/status`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ status: status, reason: reason })
        })
            .then(response => {
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            })
            .then(data => {
                if (data.success) {
                    showNotification(`Appointment marked as ${status}`, 'success');
                    setTimeout(() => location.reload(), 1500);
                } else {
                    showNotification('Error: ' + data.message, 'error');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showNotification('Error updating status', 'error');
            });
    }

    // ===== SEND REMINDER =====
    window.sendReminder = function (appointmentId) {
        const modal = new bootstrap.Modal(document.getElementById('reminderModal'));

        // Set appointment ID
        document.getElementById('reminder_id').value = appointmentId;
        document.getElementById('reminder_appointment').textContent = '#' + appointmentId;

        modal.show();

        // Handle form submission
        const form = document.getElementById('reminderForm');
        form.onsubmit = function (e) {
            e.preventDefault();

            const formData = new FormData(this);

            fetch(`/admin/appointments/${appointmentId}/reminder`, {
                method: 'POST',
                body: formData
            })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        modal.hide();
                        showNotification('Reminder sent successfully', 'success');
                    } else {
                        showNotification('Error: ' + data.message, 'error');
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    showNotification('Error sending reminder', 'error');
                });
        };
    };

    // ===== RESCHEDULE APPOINTMENT =====
    window.rescheduleAppointment = function (appointmentId) {
        const modal = new bootstrap.Modal(document.getElementById('rescheduleModal'));

        // Set appointment ID
        document.getElementById('reschedule_id').value = appointmentId;
        document.getElementById('reschedule_appointment').textContent = '#' + appointmentId;

        // Set min date to today
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('reschedule_date').setAttribute('min', today);

        modal.show();

        // Handle form submission
        const form = document.getElementById('rescheduleForm');
        // Remove any existing event listener
        const newForm = form.cloneNode(true);
        form.parentNode.replaceChild(newForm, form);

        newForm.addEventListener('submit', function (e) {
            e.preventDefault();

            const formData = new FormData(this);

            fetch(`/admin/appointments/${appointmentId}/reschedule`, {
                method: 'POST',
                body: formData
            })
                .then(response => {
                    if (!response.ok) throw new Error('Network response was not ok');
                    return response.json();
                })
                .then(data => {
                    if (data.success) {
                        modal.hide();
                        showNotification('Appointment rescheduled successfully', 'success');
                        setTimeout(() => location.reload(), 1500);
                    } else {
                        showNotification('Error: ' + data.message, 'error');
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    showNotification('Error rescheduling appointment', 'error');
                });
        });
    };

    // ===== SHOW NOTIFICATION =====
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `alert alert-${type} alert-dismissible fade show position-fixed top-0 end-0 m-3`;
        notification.style.zIndex = '9999';
        notification.style.minWidth = '300px';
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'} me-2"></i>
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }

    window.addEventListener('resize', handleResize);

    // ===== SUPPORT TICKET CHECKING =====
    const supportBadge = document.getElementById('supportNavBadge');
    if (supportBadge) {
        function checkSupportTickets() {
            fetch('/support/admin/conversations?status=open,assigned')
                .then(response => response.json())
                .then(data => {
                    const openCount = data.conversations ? data.conversations.filter(c =>
                        c.status === 'open' || (c.status === 'assigned' && c.unread_count > 0)
                    ).length : 0;

                    if (openCount > 0) {
                        supportBadge.style.display = 'inline';
                        supportBadge.textContent = openCount > 9 ? '9+' : openCount;
                    } else {
                        supportBadge.style.display = 'none';
                    }
                })
                .catch(error => {
                    console.error('Error checking support tickets:', error);
                    supportBadge.style.display = 'none';
                });
        }

        checkSupportTickets();
        setInterval(checkSupportTickets, 30000);
    }

    // ===== EXPORT APPOINTMENTS =====
    window.exportAppointments = function () {
        window.location.href = '/admin/appointments/export';
    };

    console.log('Appointments page initialized');
});