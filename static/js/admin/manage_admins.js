/**
 * Manage Administrators JavaScript
 * Handles admin management functionality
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
            const options = { 
                hour: '2-digit', 
                minute: '2-digit', 
                hour12: true,
            };
            timeElement.textContent = now.toLocaleString('en-US', options);
        }
    }

    updateDateTime();
    setInterval(updateDateTime, 1000);

    // ===== INITIALIZE DATATABLE =====
    const adminsTable = document.getElementById('adminsTable');
    let dataTable;

    if (adminsTable && typeof $ !== 'undefined') {
        dataTable = $(adminsTable).DataTable({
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

        // Custom search
        $('#searchInput').on('keyup', function() {
            if (dataTable) {
                dataTable.search($(this).val()).draw();
            }
        });

        // Role filter
        $('#roleFilter').on('change', function() {
            if (dataTable) {
                var role = $(this).val();
                dataTable.column(2).search(role).draw();
            }
        });

        // Status filter
        $('#statusFilter').on('change', function() {
            if (dataTable) {
                var status = $(this).val();
                if (status === '') {
                    dataTable.column(6).search('').draw();
                } else {
                    dataTable.column(6).search(status, true, false).draw();
                }
            }
        });

        // Link table search with header search
        const searchInput = document.getElementById('searchAdmins');
        if (searchInput) {
            searchInput.addEventListener('keyup', function () {
                if (dataTable) {
                    dataTable.search(this.value).draw();
                }
            });
        }
    }

    // ===== FILTER FUNCTIONS =====
    window.applyFilters = function() {
        if (dataTable) {
            dataTable.draw();
        }
    };

    window.resetFilters = function() {
        $('#searchInput').val('');
        $('#roleFilter').val('');
        $('#statusFilter').val('');
        if (dataTable) {
            dataTable.search('').columns().search('').draw();
        }
    };

    // ===== VIEW ADMIN =====
    window.viewAdmin = function(adminId) {
        const viewContent = document.getElementById('viewAdminDetails');
        
        // Show loading
        viewContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading admin details...</p>
            </div>
        `;
        
        // Show modal
        const viewModal = new bootstrap.Modal(document.getElementById('viewAdminModal'));
        viewModal.show();
        
        // Fetch admin details
        fetch(`/admin/api/admin/${adminId}`)
            .then(response => response.json())
            .then(data => {
                let roleClass = 'role-' + (data.role_name || '').toLowerCase().replace(/\s+/g, '-');
                
                let statusHtml = '';
                if (data.is_locked) {
                    statusHtml = '<span class="status-badge status-locked"><i class="fas fa-lock"></i> Locked</span>';
                } else if (data.is_active) {
                    statusHtml = '<span class="status-badge status-active"><i class="fas fa-check-circle"></i> Active</span>';
                } else {
                    statusHtml = '<span class="status-badge status-inactive"><i class="fas fa-times-circle"></i> Inactive</span>';
                }
                
                let avatarHtml = data.profile_image 
                    ? `<img src="/static/${data.profile_image}" class="admin-detail-avatar" alt="${data.name}">`
                    : `<div class="default-avatar large">${data.name ? data.name.charAt(0).toUpperCase() : 'A'}</div>`;
                
                let html = `
                    <div class="text-center mb-3">
                        <div class="admin-detail-avatar mx-auto">
                            ${avatarHtml}
                        </div>
                        <h5 class="mt-2">${data.name || 'N/A'}</h5>
                        <span class="role-badge ${roleClass}">${data.role_name || 'N/A'}</span>
                    </div>
                    <table class="detail-table">
                        <tr>
                            <th><i class="fas fa-envelope me-2"></i>Email</th>
                            <td>${data.email || 'N/A'}</td>
                        </tr>
                        <tr>
                            <th><i class="fas fa-phone me-2"></i>Phone</th>
                            <td>${data.phone || 'N/A'}</td>
                        </tr>
                        <tr>
                            <th><i class="fas fa-building me-2"></i>Department</th>
                            <td>${data.department || 'N/A'}</td>
                        </tr>
                        <tr>
                            <th><i class="fas fa-flag me-2"></i>Status</th>
                            <td>${statusHtml}</td>
                        </tr>
                        <tr>
                            <th><i class="fas fa-history me-2"></i>Last Login</th>
                            <td>${data.last_login || 'Never'}</td>
                        </tr>
                        <tr>
                            <th><i class="fas fa-calendar-plus me-2"></i>Created At</th>
                            <td>${data.created_at || 'N/A'}</td>
                        </tr>
                    </table>
                `;
                viewContent.innerHTML = html;
            })
            .catch(error => {
                console.error('Error:', error);
                viewContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading admin details
                    </div>
                `;
            });
    };

    // ===== EDIT ADMIN =====
    window.editAdmin = function(adminId) {
        // Fetch admin details
        fetch(`/admin/api/admin/${adminId}`)
            .then(response => response.json())
            .then(data => {
                document.getElementById('edit_name').value = data.name || '';
                document.getElementById('edit_email').value = data.email || '';
                document.getElementById('edit_phone').value = data.phone || '';
                document.getElementById('edit_role_id').value = data.role_id || '';
                document.getElementById('edit_department').value = data.department || '';
                document.getElementById('edit_is_active').checked = data.is_active == 1;
                
                // Set form action
                document.getElementById('editAdminForm').action = `/admin/admins/${adminId}/edit`;
                
                new bootstrap.Modal(document.getElementById('editAdminModal')).show();
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Error loading admin data');
            });
    };

    // ===== TOGGLE STATUS =====
    window.toggleStatus = function(adminId) {
        if (confirm('Are you sure you want to toggle this admin account status?')) {
            fetch(`/admin/admins/${adminId}/toggle-status`, {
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
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Error toggling status');
            });
        }
    };

    // ===== UNLOCK ADMIN =====
    window.unlockAdmin = function(adminId) {
        if (confirm('Unlock this admin account?')) {
            fetch(`/admin/admins/${adminId}/unlock`, {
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
                    alert('Error: ' + (data.message || 'Could not unlock admin'));
                }
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Error unlocking admin');
            });
        }
    };

    // ===== DELETE ADMIN =====
    window.deleteAdmin = function(adminId) {
        if (confirm('Are you sure you want to permanently delete this admin account? This action cannot be undone.')) {
            fetch(`/admin/admins/${adminId}/delete`, {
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
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Error deleting admin');
            });
        }
    };

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }

    window.addEventListener('resize', handleResize);
});