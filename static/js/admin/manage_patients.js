/**
 * Manage Patients JavaScript
 * Handles patient management functionality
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
    const patientsTable = document.getElementById('patientsTable');
    let dataTable;

    if (patientsTable && typeof $ !== 'undefined') {
        dataTable = $(patientsTable).DataTable({
            pageLength: 10,
            responsive: true,
            order: [[5, 'desc']], // Sort by joined date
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
                { orderable: false, targets: [6] } // Disable sorting on actions column
            ],
            drawCallback: function () {
                console.log('DataTable redrawn - reattaching events not needed with delegation');
            }
        });

        // Link table search with header search
        const searchInput = document.getElementById('searchPatients');
        if (searchInput) {
            searchInput.addEventListener('keyup', function () {
                dataTable.search(this.value).draw();
            });
        }
    }

    // ===== AGE CALCULATION FROM DOB =====
    const dobInput = document.getElementById('patientDob');
    const ageInput = document.getElementById('patientAge');

    if (dobInput && ageInput) {
        dobInput.addEventListener('change', function () {
            if (this.value) {
                const dob = new Date(this.value);
                const today = new Date();
                let age = today.getFullYear() - dob.getFullYear();
                const monthDiff = today.getMonth() - dob.getMonth();

                if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
                    age--;
                }

                ageInput.value = age;
            } else {
                ageInput.value = '';
            }
        });
    }

    // ===== MODAL ELEMENTS =====
    const viewModal = new bootstrap.Modal(document.getElementById('viewPatientModal'));
    const viewContent = document.getElementById('viewPatientContent');
    const editModal = new bootstrap.Modal(document.getElementById('editPatientModal'));
    const editContent = document.getElementById('editPatientContent');
    const editForm = document.getElementById('editPatientForm');
    const deleteModal = new bootstrap.Modal(document.getElementById('deleteModal'));

    console.log('Modal elements initialized');

    // ===== VIEW PATIENT - USING EVENT DELEGATION =====
    $(document).on('click', '.view-patient', function (e) {
        e.preventDefault();
        const patientId = $(this).data('patient-id');
        console.log('View button clicked for patient ID:', patientId);

        // Show loading
        viewContent.innerHTML = `
            <div class="text-center py-5">
                <div class="spinner-border text-primary mb-3" role="status" style="width: 3rem; height: 3rem;">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="text-muted">Loading patient details...</p>
                <p class="small text-muted">Patient ID: ${patientId}</p>
            </div>
        `;
        viewModal.show();

        // Fetch patient details
        fetch(`/admin/api/patient/${patientId}`)
            .then(response => {
                console.log('Response status:', response.status);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                console.log('Parsed data:', data);
                if (data.success && data.patient) {
                    displayPatientDetails(data.patient);
                } else {
                    viewContent.innerHTML = `
                        <div class="alert alert-danger m-3">
                            <i class="fas fa-exclamation-circle fa-2x mb-3"></i>
                            <h5>Error Loading Patient</h5>
                            <p>${data.message || 'Patient data not found'}</p>
                            <hr>
                            <p class="mb-0 small">Patient ID: ${patientId}</p>
                        </div>
                    `;
                }
            })
            .catch(error => {
                console.error('Fetch error:', error);
                viewContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-triangle fa-2x mb-3"></i>
                        <h5>Connection Error</h5>
                        <p>Could not load patient details.</p>
                        <p class="small text-muted mb-1">Error: ${error.message}</p>
                        <p class="small text-muted mb-0">URL: /admin/api/patient/${patientId}</p>
                    </div>
                `;
            });
    });

    function displayPatientDetails(patient) {
        console.log('Displaying patient:', patient);

        // Helper function to format date
        function formatDate(dateString) {
            if (!dateString || dateString === 'null') return 'N/A';
            try {
                const date = new Date(dateString);
                if (isNaN(date.getTime())) return 'N/A';
                return date.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });
            } catch {
                return 'N/A';
            }
        }

        // Helper function to safely get value
        function getValue(value, defaultValue = 'N/A') {
            return (value !== null && value !== undefined && value !== '') ? value : defaultValue;
        }

        // Create avatar HTML
        const avatarHtml = patient.profile_image
            ? `<img src="/static/${patient.profile_image}" alt="${patient.name || 'Patient'}">`
            : `<div class="default-avatar">${patient.name ? patient.name.charAt(0).toUpperCase() : 'P'}</div>`;

        // Format patient ID
        const patientIdFormatted = patient.id ? `PAT${String(patient.id).padStart(5, '0')}` : 'N/A';

        // Build recent appointments HTML
        let appointmentsHtml = '';
        if (patient.recent_appointments && patient.recent_appointments.length > 0) {
            appointmentsHtml = '<div class="mt-3"><h6 class="section-title"><i class="fas fa-calendar-check me-2"></i>Recent Appointments</h6><div class="list-group">';
            patient.recent_appointments.forEach(function (apt) {
                const statusClass =
                    apt.status === 'Completed' ? 'success' :
                        apt.status === 'Pending' ? 'warning' :
                            apt.status === 'Approved' ? 'info' :
                                apt.status === 'Cancelled' ? 'danger' : 'secondary';

                appointmentsHtml += `
                    <div class="list-group-item d-flex justify-content-between align-items-center">
                        <div>
                            <strong>${apt.doctor_name || 'Unknown'}</strong><br>
                            <small class="text-muted">${apt.specialization || 'General'}</small>
                        </div>
                        <div class="text-end">
                            <div>${apt.appointment_date || 'N/A'} ${apt.appointment_time || ''}</div>
                            <span class="badge bg-${statusClass}">${apt.status || 'N/A'}</span>
                        </div>
                    </div>
                `;
            });
            appointmentsHtml += '</div></div>';
        }

        viewContent.innerHTML = `
            <div class="patient-detail-view">
                <div class="row">
                    <div class="col-md-4 text-center mb-4">
                        <div class="patient-detail-avatar">
                            ${avatarHtml}
                        </div>
                        <h5 class="mt-3">${getValue(patient.name)}</h5>
                        <p class="text-muted">Patient ID: #${patientIdFormatted}</p>
                        ${patient.blood_group ? `<span class="badge bg-primary">Blood Group: ${patient.blood_group}</span>` : ''}
                    </div>
                    <div class="col-md-8">
                        <div class="info-section">
                            <h6 class="section-title"><i class="fas fa-address-card me-2"></i>Personal Information</h6>
                            <table class="detail-table">
                                <tr>
                                    <th><i class="fas fa-envelope me-2"></i>Email</th>
                                    <td>${getValue(patient.email)}</td>
                                </tr>
                                <tr>
                                    <th><i class="fas fa-phone me-2"></i>Phone</th>
                                    <td>${getValue(patient.phone)}</td>
                                </tr>
                                <tr>
                                    <th><i class="fas fa-venus-mars me-2"></i>Age / Gender</th>
                                    <td>${getValue(patient.age)} years, ${getValue(patient.gender)}</td>
                                </tr>
                                <tr>
                                    <th><i class="fas fa-map-marker-alt me-2"></i>Address</th>
                                    <td>${getValue(patient.address)}</td>
                                </tr>
                                <tr>
                                    <th><i class="fas fa-calendar-plus me-2"></i>Registered On</th>
                                    <td>${formatDate(patient.created_at)}</td>
                                </tr>
                            </table>
                        </div>
                        
                        <div class="info-section mt-3">
                            <h6 class="section-title"><i class="fas fa-chart-line me-2"></i>Statistics</h6>
                            <div class="row text-center">
                                <div class="col-4">
                                    <div class="stat-badge">
                                        <h3>${patient.appointment_count || 0}</h3>
                                        <small>Appointments</small>
                                    </div>
                                </div>
                                <div class="col-4">
                                    <div class="stat-badge">
                                        <h3>${patient.prescription_count || 0}</h3>
                                        <small>Prescriptions</small>
                                    </div>
                                </div>
                                <div class="col-4">
                                    <div class="stat-badge">
                                        <h3>${patient.records_count || 0}</h3>
                                        <small>Records</small>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        ${appointmentsHtml}
                    </div>
                </div>
            </div>
        `;
    }

    // ===== EDIT PATIENT - USING EVENT DELEGATION =====
    $(document).on('click', '.edit-patient', function (e) {
        e.preventDefault();
        const patientId = $(this).data('patient-id');
        console.log('Edit button clicked for patient ID:', patientId);

        // Set form action
        if (editForm) {
            editForm.action = `/admin/api/patient/${patientId}/update`;
        }

        // Show loading
        editContent.innerHTML = `
            <div class="text-center py-5">
                <div class="spinner-border text-primary mb-3" role="status" style="width: 3rem; height: 3rem;">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="text-muted">Loading patient data...</p>
                <p class="small text-muted">Patient ID: ${patientId}</p>
            </div>
        `;
        editModal.show();

        // Fetch patient data for editing
        fetch(`/admin/api/patient/${patientId}/edit`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                console.log('Edit data received:', data);
                if (data.success && data.patient) {
                    displayEditForm(data.patient);
                } else {
                    editContent.innerHTML = `
                        <div class="alert alert-danger m-3">
                            <i class="fas fa-exclamation-circle"></i>
                            ${data.message || 'Error loading patient data'}
                        </div>
                    `;
                }
            })
            .catch(error => {
                console.error('Error fetching patient for edit:', error);
                editContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading patient data: ${error.message}
                    </div>
                `;
            });
    });

    function displayEditForm(patient) {
        editContent.innerHTML = `
            <div class="row">
                <div class="col-md-6 mb-3">
                    <label class="form-label">Full Name <span class="text-danger">*</span></label>
                    <input type="text" class="form-control" name="name" value="${patient.name || ''}" required>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Email Address <span class="text-danger">*</span></label>
                    <input type="email" class="form-control" name="email" value="${patient.email || ''}" required>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Phone Number <span class="text-danger">*</span></label>
                    <input type="tel" class="form-control" name="phone" value="${patient.phone || ''}" required>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Date of Birth</label>
                    <input type="date" class="form-control" name="dob" id="editPatientDob" value="${patient.dob || ''}">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Age</label>
                    <input type="number" class="form-control" name="age" id="editPatientAge" value="${patient.age || ''}" readonly>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Gender</label>
                    <select class="form-select" name="gender">
                        <option value="">Select Gender</option>
                        <option value="Male" ${patient.gender === 'Male' ? 'selected' : ''}>Male</option>
                        <option value="Female" ${patient.gender === 'Female' ? 'selected' : ''}>Female</option>
                        <option value="Other" ${patient.gender === 'Other' ? 'selected' : ''}>Other</option>
                    </select>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Blood Group</label>
                    <select class="form-select" name="blood_group">
                        <option value="">Select Blood Group</option>
                        <option value="A+" ${patient.blood_group === 'A+' ? 'selected' : ''}>A+</option>
                        <option value="A-" ${patient.blood_group === 'A-' ? 'selected' : ''}>A-</option>
                        <option value="B+" ${patient.blood_group === 'B+' ? 'selected' : ''}>B+</option>
                        <option value="B-" ${patient.blood_group === 'B-' ? 'selected' : ''}>B-</option>
                        <option value="O+" ${patient.blood_group === 'O+' ? 'selected' : ''}>O+</option>
                        <option value="O-" ${patient.blood_group === 'O-' ? 'selected' : ''}>O-</option>
                        <option value="AB+" ${patient.blood_group === 'AB+' ? 'selected' : ''}>AB+</option>
                        <option value="AB-" ${patient.blood_group === 'AB-' ? 'selected' : ''}>AB-</option>
                    </select>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Profile Image</label>
                    <input type="file" class="form-control" name="profile_image" accept="image/*">
                    ${patient.profile_image ?
                `<small class="text-muted d-block mt-1">Current: ${patient.profile_image}</small>` :
                ''}
                </div>
                <div class="col-12 mb-3">
                    <label class="form-label">Address</label>
                    <textarea class="form-control" name="address" rows="2">${patient.address || ''}</textarea>
                </div>
                <div class="col-12 mb-3">
                    <label class="form-label">Medical History</label>
                    <textarea class="form-control" name="medical_history" rows="3">${patient.medical_history || ''}</textarea>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Emergency Contact Name</label>
                    <input type="text" class="form-control" name="emergency_contact_name" value="${patient.emergency_contact_name || ''}">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Emergency Contact Phone</label>
                    <input type="tel" class="form-control" name="emergency_contact_phone" value="${patient.emergency_contact_phone || ''}">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Emergency Contact Relation</label>
                    <input type="text" class="form-control" name="emergency_contact_relation" value="${patient.emergency_contact_relation || ''}">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Allergies</label>
                    <input type="text" class="form-control" name="allergies" value="${patient.allergies || ''}" placeholder="e.g., Penicillin, Latex">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Chronic Conditions</label>
                    <input type="text" class="form-control" name="chronic_conditions" value="${patient.chronic_conditions || ''}" placeholder="e.g., Diabetes, Hypertension">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Current Medications</label>
                    <input type="text" class="form-control" name="medications" value="${patient.medications || ''}" placeholder="e.g., Metformin 500mg">
                </div>
            </div>
        `;

        // Add age calculation for edit form
        const editDob = document.getElementById('editPatientDob');
        const editAge = document.getElementById('editPatientAge');

        if (editDob && editAge) {
            editDob.addEventListener('change', function () {
                if (this.value) {
                    const dob = new Date(this.value);
                    const today = new Date();
                    let age = today.getFullYear() - dob.getFullYear();
                    const monthDiff = today.getMonth() - dob.getMonth();

                    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
                        age--;
                    }

                    editAge.value = age;
                }
            });
        }
    }

    // Helper function to escape HTML to prevent XSS
    function escapeHtml(text) {
        if (!text) return text;
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Handle edit form submission
    if (editForm) {
        editForm.addEventListener('submit', function (e) {
            e.preventDefault();

            const formData = new FormData(this);
            const action = this.action;

            // Show loading state on submit button
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';
            submitBtn.disabled = true;

            fetch(action, {
                method: 'POST',
                body: formData
            })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        editModal.hide();
                        showNotification('Patient updated successfully', 'success');
                        setTimeout(() => {
                            location.reload();
                        }, 1500);
                    } else {
                        showNotification(data.message || 'Error updating patient', 'error');
                        submitBtn.innerHTML = originalText;
                        submitBtn.disabled = false;
                    }
                })
                .catch(error => {
                    console.error('Error updating patient:', error);
                    showNotification('Error updating patient', 'error');
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                });
        });
    }

    // ===== DELETE PATIENT - USING EVENT DELEGATION =====
    let deletePatientId = null;
    const confirmDeleteBtn = document.getElementById('confirmDelete');

    $(document).on('click', '.delete-patient', function (e) {
        e.preventDefault();
        deletePatientId = $(this).data('patient-id');
        console.log('Delete button clicked for patient ID:', deletePatientId);
        deleteModal.show();
    });

    if (confirmDeleteBtn) {
        confirmDeleteBtn.addEventListener('click', function () {
            if (!deletePatientId) return;

            // Show loading on button
            const originalText = this.innerHTML;
            this.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Deleting...';
            this.disabled = true;

            fetch(`/admin/patients/${deletePatientId}/delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        // Remove from DOM
                        $(`.patient-card[data-patient-id="${deletePatientId}"]`).remove();
                        $(`tr[data-patient-id="${deletePatientId}"]`).remove();

                        // Update stats
                        updateStats();

                        showNotification('Patient deleted successfully', 'success');

                        // Reload if no patients left
                        const remainingCards = document.querySelectorAll('.patient-card').length;
                        if (remainingCards === 0) {
                            setTimeout(() => {
                                location.reload();
                            }, 1500);
                        }
                    } else {
                        showNotification(data.message || 'Error deleting patient', 'error');
                    }
                    deleteModal.hide();
                    deletePatientId = null;

                    // Reset button
                    this.innerHTML = originalText;
                    this.disabled = false;
                })
                .catch(error => {
                    console.error('Error deleting patient:', error);
                    showNotification('Error deleting patient', 'error');
                    deleteModal.hide();
                    deletePatientId = null;

                    // Reset button
                    this.innerHTML = originalText;
                    this.disabled = false;
                });
        });
    }

    // ===== EXPORT PATIENTS =====
    window.exportPatients = function () {
        window.location.href = '/admin/patients/export';
    };

    // ===== UPDATE STATS =====
    function updateStats() {
        fetch('/admin/api/patient-stats')
            .then(response => response.json())
            .then(data => {
                const totalEl = document.getElementById('totalPatients');
                const appointmentsEl = document.getElementById('withAppointments');
                const prescriptionsEl = document.getElementById('withPrescriptions');
                const newYearEl = document.getElementById('newThisYear');

                if (totalEl) totalEl.textContent = data.total_patients;
                if (appointmentsEl) appointmentsEl.textContent = data.with_appointments;
                if (prescriptionsEl) prescriptionsEl.textContent = data.with_prescriptions;
                if (newYearEl) newYearEl.textContent = data.new_this_year;
            })
            .catch(error => console.error('Error updating stats:', error));
    }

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

    // ===== FILTER FUNCTIONS =====
    window.applyFilters = function () {
        document.getElementById('filterForm').submit();
    };

    window.resetFilters = function () {
        window.location.href = '/admin/users/patients';
    };
});