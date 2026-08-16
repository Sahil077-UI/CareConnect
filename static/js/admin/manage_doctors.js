/**
 * Manage Doctors JavaScript
 * Handles doctor management functionality
 */

document.addEventListener('DOMContentLoaded', function() {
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
    const doctorsTable = document.getElementById('doctorsTable');
    let dataTable;

    if (doctorsTable && typeof $ !== 'undefined') {
        dataTable = $(doctorsTable).DataTable({
            pageLength: 10,
            responsive: true,
            order: [[0, 'desc']],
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
                { orderable: false, targets: [7] }
            ]
        });

        // Link table search with header search
        const searchInput = document.getElementById('searchDoctors');
        if (searchInput) {
            searchInput.addEventListener('keyup', function() {
                dataTable.search(this.value).draw();
            });
        }
    }

    // ===== VIEW DOCTOR - Using same logic as before =====
    window.viewDoctor = function(doctorId) {
        console.log('View doctor called with ID:', doctorId);
        
        // Show loading in modal
        const viewContent = document.getElementById('viewDoctorContent');
        viewContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading doctor details...</p>
            </div>
        `;
        
        // Show modal
        const viewModal = new bootstrap.Modal(document.getElementById('viewDoctorModal'));
        viewModal.show();
        
        // Fetch doctor details - same as before
        fetch(`/admin/api/doctor/${doctorId}`)
            .then(response => response.json())
            .then(data => {
                let html = `
                    <div class="row">
                        <div class="col-md-4 text-center">
                            ${data.profile_image ? 
                                `<img src="/static/${data.profile_image}" class="img-fluid rounded-circle mb-3" style="width: 150px; height: 150px; object-fit: cover;">` : 
                                `<div class="rounded-circle bg-info text-white d-flex align-items-center justify-content-center mx-auto mb-3" style="width: 150px; height: 150px; font-size: 48px;">${data.name.charAt(0)}</div>`
                            }
                            <h5>Dr. ${data.name}</h5>
                            <p class="text-muted">${data.specialization || 'General'}</p>
                        </div>
                        <div class="col-md-8">
                            <table class="table table-bordered">
                                <tr>
                                    <th style="width: 40%">Email</th>
                                    <td>${data.email}</td>
                                </tr>
                                <tr>
                                    <th>Phone</th>
                                    <td>${data.phone || 'N/A'}</td>
                                </tr>
                                <tr>
                                    <th>Experience</th>
                                    <td>${data.experience_years || 0} years</td>
                                </tr>
                                <tr>
                                    <th>Qualifications</th>
                                    <td>${data.qualifications || 'N/A'}</td>
                                </tr>
                                <tr>
                                    <th>Consultation Fees</th>
                                    <td>₹${parseFloat(data.consultation_fees || 0).toFixed(2)}</td>
                                </tr>
                                <tr>
                                    <th>Status</th>
                                    <td>
                                        <span class="badge ${data.availability_status == 'Online' ? 'bg-success' : data.availability_status == 'Offline' ? 'bg-danger' : 'bg-secondary'}">
                                            ${data.availability_status || 'Unknown'}
                                        </span>
                                    </td>
                                </tr>
                                <tr>
                                    <th>Address</th>
                                    <td>${data.address || 'N/A'}</td>
                                </tr>
                            </table>
                        </div>
                    </div>
                `;
                document.getElementById('viewDoctorContent').innerHTML = html;
            })
            .catch(error => {
                console.error('Error:', error);
                document.getElementById('viewDoctorContent').innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading doctor details
                    </div>
                `;
            });
    };

    // ===== EDIT DOCTOR - Using same logic as view_doctor =====
    window.editDoctor = function(doctorId) {
        console.log('Edit doctor called with ID:', doctorId);
        
        // Show loading in modal
        const editContent = document.getElementById('editDoctorContent');
        editContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading doctor data for editing...</p>
            </div>
        `;
        
        // Show modal
        const editModal = new bootstrap.Modal(document.getElementById('editDoctorModal'));
        editModal.show();
        
        // Fetch doctor data for editing - same pattern as view
        fetch(`/admin/api/doctor/${doctorId}`)
            .then(response => response.json())
            .then(data => {
                let html = `
                    <form id="editDoctorForm" action="/admin/doctors/${doctorId}/edit" method="POST" enctype="multipart/form-data">
                        <div class="row">
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Full Name *</label>
                                <input type="text" class="form-control" name="name" value="${data.name}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Specialization *</label>
                                <select class="form-select" name="specialization" required>
                                    <option value="">Select Specialization</option>
                                    <option value="Cardiology" ${data.specialization == 'Cardiology' ? 'selected' : ''}>Cardiology</option>
                                    <option value="Neurology" ${data.specialization == 'Neurology' ? 'selected' : ''}>Neurology</option>
                                    <option value="Orthopedics" ${data.specialization == 'Orthopedics' ? 'selected' : ''}>Orthopedics</option>
                                    <option value="Pediatrics" ${data.specialization == 'Pediatrics' ? 'selected' : ''}>Pediatrics</option>
                                    <option value="Dermatology" ${data.specialization == 'Dermatology' ? 'selected' : ''}>Dermatology</option>
                                    <option value="Gynecology" ${data.specialization == 'Gynecology' ? 'selected' : ''}>Gynecology</option>
                                    <option value="Ophthalmology" ${data.specialization == 'Ophthalmology' ? 'selected' : ''}>Ophthalmology</option>
                                    <option value="ENT" ${data.specialization == 'ENT' ? 'selected' : ''}>ENT</option>
                                </select>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Email *</label>
                                <input type="email" class="form-control" name="email" value="${data.email}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Phone *</label>
                                <input type="tel" class="form-control" name="phone" value="${data.phone || ''}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Password (leave blank to keep current)</label>
                                <input type="password" class="form-control" name="password" placeholder="Enter new password">
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Consultation Fees (₹) *</label>
                                <input type="number" class="form-control" name="consultation_fees" value="${data.consultation_fees || 500}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Experience (Years) *</label>
                                <input type="number" class="form-control" name="experience_years" value="${data.experience_years || 0}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Qualifications *</label>
                                <input type="text" class="form-control" name="qualifications" value="${data.qualifications || ''}" required>
                            </div>
                            <div class="col-12 mb-3">
                                <label class="form-label">Address</label>
                                <textarea class="form-control" name="address" rows="2">${data.address || ''}</textarea>
                            </div>
                        </div>
                        <div class="modal-footer px-0 pb-0">
                            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                            <button type="submit" class="btn btn-warning">Update Doctor</button>
                        </div>
                    </form>
                `;
                document.getElementById('editDoctorContent').innerHTML = html;
                
                // Handle form submission
                document.getElementById('editDoctorForm').addEventListener('submit', function(e) {
                    e.preventDefault();
                    
                    const formData = new FormData(this);
                    
                    fetch(this.action, {
                        method: 'POST',
                        body: formData
                    })
                    .then(response => response.json())
                    .then(data => {
                        if (data.success) {
                            alert('Doctor updated successfully');
                            location.reload();
                        } else {
                            alert('Error: ' + data.message);
                        }
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        alert('Error updating doctor');
                    });
                });
            })
            .catch(error => {
                console.error('Error:', error);
                document.getElementById('editDoctorContent').innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading doctor data
                    </div>
                `;
            });
    };

    // ===== DELETE DOCTOR - Using same logic as before =====
    window.deleteDoctor = function(doctorId) {
        if (confirm('Are you sure you want to delete this doctor?')) {
            fetch(`/admin/doctors/${doctorId}/delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    location.reload();
                } else {
                    alert('Error: ' + data.message);
                }
            });
        }
    };

    // ===== SEARCH AND FILTER FUNCTIONS =====
    window.applySearch = function() {
        const search = document.getElementById('searchInput').value;
        window.location.href = "{{ url_for('admin.manage_users', user_type='doctors') }}?search=" + encodeURIComponent(search);
    };

    window.applyFilter = function() {
        const specialization = document.getElementById('specializationFilter').value;
        window.location.href = "{{ url_for('admin.manage_users', user_type='doctors') }}?status=" + encodeURIComponent(specialization);
    };

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }

    window.addEventListener('resize', handleResize);

    // ===== ENTER KEY FOR SEARCH =====
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                applySearch();
            }
        });
    }
});