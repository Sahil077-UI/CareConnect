/**
 * Manage Pharmacists JavaScript
 * Handles pharmacist management functionality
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
    const pharmacistsTable = document.getElementById('pharmacistsTable');
    let dataTable;

    if (pharmacistsTable && typeof $ !== 'undefined') {
        dataTable = $(pharmacistsTable).DataTable({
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
            ],
            drawCallback: function() {
                console.log('DataTable redrawn');
            }
        });

        // Link table search with header search
        const searchInput = document.getElementById('searchPharmacists');
        if (searchInput) {
            searchInput.addEventListener('keyup', function () {
                if (dataTable) {
                    dataTable.search(this.value).draw();
                }
            });
        }
    }

    // ===== REFRESH STATS =====
    function refreshStats() {
        fetch('/admin/api/pharmacist-stats')
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    // Update stats cards if they have IDs
                    const totalElement = document.getElementById('totalPharmacists');
                    const ordersElement = document.getElementById('ordersProcessed');
                    const pendingElement = document.getElementById('pendingOrders');
                    const activeElement = document.getElementById('activePharmacists');
                    
                    if (totalElement) totalElement.textContent = data.total_pharmacists;
                    if (ordersElement) ordersElement.textContent = data.orders_processed;
                    if (pendingElement) pendingElement.textContent = data.pending_orders;
                    if (activeElement) activeElement.textContent = data.active_pharmacists;
                    
                    console.log('Stats refreshed:', data);
                }
            })
            .catch(error => console.error('Error refreshing stats:', error));
    }

    // Refresh stats every 30 seconds
    setInterval(refreshStats, 30000);

    // ===== VIEW PHARMACIST =====
    window.viewPharmacist = function(pharmacistId) {
        console.log('Viewing pharmacist:', pharmacistId);
        
        // Show loading state
        const viewContent = document.getElementById('viewPharmacistContent');
        viewContent.innerHTML = `
            <div class="text-center py-5">
                <div class="spinner-border text-primary mb-3" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="text-muted">Loading pharmacist details...</p>
            </div>
        `;
        
        // Show modal
        const viewModal = new bootstrap.Modal(document.getElementById('viewPharmacistModal'));
        viewModal.show();
        
        // Fetch pharmacist data
        fetch(`/admin/api/pharmacist/${pharmacistId}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                if (!data.success) {
                    throw new Error(data.message || 'Failed to load pharmacist data');
                }
                
                const p = data.pharmacist;
                
                // Create avatar HTML
                let avatarHtml;
                if (p.profile_image) {
                    avatarHtml = `<img src="/static/${p.profile_image}" class="img-fluid rounded-circle mb-3" style="width: 150px; height: 150px; object-fit: cover;" alt="${p.name || ''}">`;
                } else {
                    const initial = p.name ? p.name.charAt(0).toUpperCase() : 'P';
                    avatarHtml = `<div class="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center mx-auto mb-3" style="width: 150px; height: 150px; font-size: 48px;">${initial}</div>`;
                }
                
                // Status badge
                const statusBadge = p.is_active ? 
                    '<span class="badge bg-success">Active</span>' : 
                    '<span class="badge bg-danger">Inactive</span>';
                
                // Format date
                const joinedDate = p.created_at ? new Date(p.created_at).toLocaleDateString() : 'N/A';
                
                // Build HTML
                const html = `
                    <div class="row">
                        <div class="col-md-4 text-center">
                            ${avatarHtml}
                            <h5 class="mt-2">${escapeHtml(p.name) || 'N/A'}</h5>
                            <p class="text-muted">License: ${escapeHtml(p.license_number) || 'N/A'}</p>
                        </div>
                        <div class="col-md-8">
                            <div class="info-section">
                                <h6 class="section-title"><i class="fas fa-address-card me-2"></i>Personal Information</h6>
                                <table class="detail-table">
                                    <tr>
                                        <th><i class="fas fa-envelope me-2"></i>Email</th>
                                        <td>${escapeHtml(p.email) || 'N/A'}</td>
                                    </tr>
                                    <tr>
                                        <th><i class="fas fa-phone me-2"></i>Phone</th>
                                        <td>${escapeHtml(p.phone) || 'N/A'}</td>
                                    </tr>
                                    <tr>
                                        <th><i class="fas fa-graduation-cap me-2"></i>Qualification</th>
                                        <td>${escapeHtml(p.qualification) || 'B.Pharm'}</td>
                                    </tr>
                                    <tr>
                                        <th><i class="fas fa-briefcase me-2"></i>Experience</th>
                                        <td>${p.experience_years || 0} years</td>
                                    </tr>
                                    <tr>
                                        <th><i class="fas fa-clock me-2"></i>Shift</th>
                                        <td>${escapeHtml(p.shift) || 'Morning'}</td>
                                    </tr>
                                    <tr>
                                        <th><i class="fas fa-flag me-2"></i>Status</th>
                                        <td>${statusBadge}</td>
                                    </tr>
                                    <tr>
                                        <th><i class="fas fa-calendar-plus me-2"></i>Joined On</th>
                                        <td>${joinedDate}</td>
                                    </tr>
                                </table>
                            </div>
                            
                            <div class="info-section mt-3">
                                <h6 class="section-title"><i class="fas fa-chart-line me-2"></i>Statistics</h6>
                                <div class="row text-center">
                                    <div class="col-6">
                                        <div class="stat-badge">
                                            <h3>${p.orders_count || 0}</h3>
                                            <small>Orders Processed</small>
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="stat-badge">
                                            <h3>${p.pending_orders || 0}</h3>
                                            <small>Pending Orders</small>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
                
                viewContent.innerHTML = html;
            })
            .catch(error => {
                console.error('Error:', error);
                viewContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle fa-2x mb-3"></i>
                        <h5>Error Loading Pharmacist</h5>
                        <p>${error.message}</p>
                    </div>
                `;
            });
    };

    // ===== EDIT PHARMACIST =====
    window.editPharmacist = function(pharmacistId) {
        console.log('Editing pharmacist:', pharmacistId);
        
        // Show loading state
        const editContent = document.getElementById('editPharmacistContent');
        editContent.innerHTML = `
            <div class="text-center py-5">
                <div class="spinner-border text-primary mb-3" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="text-muted">Loading pharmacist data...</p>
            </div>
        `;
        
        // Show modal
        const editModal = new bootstrap.Modal(document.getElementById('editPharmacistModal'));
        editModal.show();
        
        // Fetch pharmacist data
        fetch(`/admin/api/pharmacist/${pharmacistId}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                if (!data.success) {
                    throw new Error(data.message || 'Failed to load pharmacist data');
                }
                
                const p = data.pharmacist;
                
                // Create edit form with existing data
                const html = `
                    <form id="editPharmacistForm" action="/admin/pharmacists/${pharmacistId}/edit" method="POST" enctype="multipart/form-data">
                        <div class="row">
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Full Name *</label>
                                <input type="text" class="form-control" name="name" value="${escapeHtml(p.name) || ''}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">License Number *</label>
                                <input type="text" class="form-control" name="license_number" value="${escapeHtml(p.license_number) || ''}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Email *</label>
                                <input type="email" class="form-control" name="email" value="${escapeHtml(p.email) || ''}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Phone *</label>
                                <input type="tel" class="form-control" name="phone" value="${escapeHtml(p.phone) || ''}" required>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Password (leave blank to keep current)</label>
                                <input type="password" class="form-control" name="password" placeholder="Enter new password">
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Shift</label>
                                <select class="form-select" name="shift">
                                    <option value="Morning" ${p.shift === 'Morning' ? 'selected' : ''}>Morning</option>
                                    <option value="Evening" ${p.shift === 'Evening' ? 'selected' : ''}>Evening</option>
                                    <option value="Night" ${p.shift === 'Night' ? 'selected' : ''}>Night</option>
                                </select>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Qualification</label>
                                <select class="form-select" name="qualification">
                                    <option value="D.Pharm" ${p.qualification === 'D.Pharm' ? 'selected' : ''}>D.Pharm</option>
                                    <option value="B.Pharm" ${p.qualification === 'B.Pharm' ? 'selected' : ''}>B.Pharm</option>
                                    <option value="M.Pharm" ${p.qualification === 'M.Pharm' ? 'selected' : ''}>M.Pharm</option>
                                    <option value="Pharm.D" ${p.qualification === 'Pharm.D' ? 'selected' : ''}>Pharm.D</option>
                                </select>
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Experience (Years)</label>
                                <input type="number" class="form-control" name="experience_years" value="${p.experience_years || 0}" min="0">
                            </div>
                            <div class="col-md-6 mb-3">
                                <label class="form-label">Profile Image</label>
                                <input type="file" class="form-control" name="profile_image" accept="image/*">
                                ${p.profile_image ? 
                                    `<small class="text-muted d-block mt-1">Current: ${p.profile_image}</small>` : 
                                    ''}
                            </div>
                            <div class="col-12 mb-3">
                                <label class="form-label">Address</label>
                                <textarea class="form-control" name="address" rows="2">${escapeHtml(p.address) || ''}</textarea>
                            </div>
                        </div>
                        <div class="modal-footer px-0 pb-0">
                            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                            <button type="submit" class="btn btn-warning">Update Pharmacist</button>
                        </div>
                    </form>
                `;
                
                editContent.innerHTML = html;
                
                // Handle form submission
                document.getElementById('editPharmacistForm').addEventListener('submit', function(e) {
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
                    .then(response => response.json())
                    .then(data => {
                        if (data.success) {
                            // Close modal
                            bootstrap.Modal.getInstance(document.getElementById('editPharmacistModal')).hide();
                            // Show success message
                            showNotification('Pharmacist updated successfully', 'success');
                            // Reload after short delay
                            setTimeout(() => location.reload(), 1500);
                        } else {
                            showNotification('Error: ' + (data.message || 'Unknown error'), 'error');
                            submitBtn.innerHTML = originalText;
                            submitBtn.disabled = false;
                        }
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        showNotification('Error updating pharmacist', 'error');
                        submitBtn.innerHTML = originalText;
                        submitBtn.disabled = false;
                    });
                });
            })
            .catch(error => {
                console.error('Error:', error);
                editContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading pharmacist data: ${error.message}
                    </div>
                `;
            });
    };

    // ===== DELETE PHARMACIST =====
    window.deletePharmacist = function(pharmacistId) {
        if (confirm('Are you sure you want to delete this pharmacist? This action cannot be undone.')) {
            const deleteBtn = event.target;
            const originalText = deleteBtn.innerHTML;
            
            // Show loading state
            deleteBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
            deleteBtn.disabled = true;
            
            fetch(`/admin/pharmacists/${pharmacistId}/delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showNotification(data.message || 'Pharmacist deleted successfully', 'success');
                    setTimeout(() => location.reload(), 1500);
                } else {
                    showNotification('Error: ' + (data.message || 'Unknown error'), 'error');
                    deleteBtn.innerHTML = originalText;
                    deleteBtn.disabled = false;
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showNotification('Error deleting pharmacist', 'error');
                deleteBtn.innerHTML = originalText;
                deleteBtn.disabled = false;
            });
        }
    };

    // ===== SHOW NOTIFICATION =====
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `alert alert-${type === 'success' ? 'success' : 'danger'} alert-dismissible fade show position-fixed top-0 end-0 m-3`;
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

    // ===== HELPER FUNCTION TO ESCAPE HTML =====
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }

    window.addEventListener('resize', handleResize);

    // ===== SEARCH AND FILTER FUNCTIONS =====
    window.applyFilters = function() {
        document.getElementById('filterForm').submit();
    };

    window.resetFilters = function() {
        window.location.href = '/admin/users/pharmacists';
    };
});