/**
 * Manage Roles JavaScript
 * Handles role management functionality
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

    // ===== SEARCH FUNCTIONALITY =====
    const searchInput = document.getElementById('searchRoles');
    if (searchInput) {
        searchInput.addEventListener('keyup', function() {
            const searchTerm = this.value.toLowerCase();
            const roleCards = document.querySelectorAll('.role-card:not(.add-role-card)');
            
            roleCards.forEach(card => {
                const roleName = card.querySelector('.role-title')?.textContent.toLowerCase() || '';
                const roleDesc = card.querySelector('.role-description')?.textContent.toLowerCase() || '';
                
                if (roleName.includes(searchTerm) || roleDesc.includes(searchTerm)) {
                    card.style.display = 'block';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    }

    // ===== GLOBAL VARIABLES =====
    let currentRoleId = null;
    let currentRoleName = '';

    // ===== SELECT ALL FUNCTIONALITY =====
    
    // Resource select all
    document.querySelectorAll('.resource-select-all').forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const resource = this.dataset.resource;
            const checkboxes = document.querySelectorAll(`[name^="${resource}_"]`);
            checkboxes.forEach(cb => cb.checked = this.checked);
            updateSelectAllStates();
        });
    });

    // Main select all
    const selectAllCheckbox = document.getElementById('selectAll');
    if (selectAllCheckbox) {
        selectAllCheckbox.addEventListener('change', function() {
            const checkboxes = document.querySelectorAll('.permissions-container input[type="checkbox"]:not(.resource-select-all)');
            checkboxes.forEach(cb => cb.checked = this.checked);
            
            // Update resource select all states
            document.querySelectorAll('.resource-select-all').forEach(cb => {
                cb.checked = this.checked;
            });
        });
    }

    // Update select all when individual checkboxes change
    document.addEventListener('change', function(e) {
        if (e.target.matches('.permissions-container input[type="checkbox"]:not(.resource-select-all)')) {
            updateSelectAllStates();
        }
    });

    function updateSelectAllStates() {
        document.querySelectorAll('.resource-select-all').forEach(selectAll => {
            const resource = selectAll.dataset.resource;
            const checkboxes = document.querySelectorAll(`[name^="${resource}_"]`);
            const allChecked = Array.from(checkboxes).every(cb => cb.checked);
            selectAll.checked = allChecked;
        });

        // Update main select all
        const allCheckboxes = document.querySelectorAll('.permissions-container input[type="checkbox"]:not(.resource-select-all)');
        const mainSelectAll = document.getElementById('selectAll');
        if (mainSelectAll) {
            mainSelectAll.checked = Array.from(allCheckboxes).every(cb => cb.checked);
        }
    }

    // ===== EDIT ROLE =====
    window.editRole = function(roleId) {
        currentRoleId = roleId;
        
        // Show loading state in modal
        const modalBody = document.querySelector('#editRoleModal .modal-body');
        modalBody.style.opacity = '0.5';
        
        // Fetch role details
        fetch(`/admin/api/role/${roleId}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                currentRoleName = data.role_name;
                document.getElementById('roleName').textContent = data.role_name;
                
                // Uncheck all checkboxes first
                document.querySelectorAll('.permissions-container input[type="checkbox"]').forEach(cb => cb.checked = false);
                
                // Set permissions based on data
                if (data.permissions) {
                    Object.keys(data.permissions).forEach(resource => {
                        if (data.permissions[resource] && typeof data.permissions[resource] === 'object') {
                            Object.keys(data.permissions[resource]).forEach(action => {
                                if (data.permissions[resource][action]) {
                                    const checkbox = document.querySelector(`[name="${resource}_${action}"]`);
                                    if (checkbox) checkbox.checked = true;
                                }
                            });
                        }
                    });
                }
                
                // Update resource select all states
                updateSelectAllStates();
                
                // Show modal
                modalBody.style.opacity = '1';
                const modal = new bootstrap.Modal(document.getElementById('editRoleModal'));
                modal.show();
            })
            .catch(error => {
                console.error('Error:', error);
                modalBody.style.opacity = '1';
                alert('Error loading role details: ' + error.message);
            });
    };

    // ===== SAVE PERMISSIONS =====
    window.savePermissions = function() {
        const permissions = {};
        const resources = [
            'dashboard', 'patients', 'doctors', 'pharmacists', 
            'appointments', 'inventory', 'billing', 'reports',
            'settings', 'audit_logs', 'notifications', 'support'
        ];
        
        resources.forEach(resource => {
            permissions[resource] = {};
            const checkboxes = document.querySelectorAll(`[name^="${resource}_"]`);
            checkboxes.forEach(cb => {
                const action = cb.name.replace(`${resource}_`, '');
                permissions[resource][action] = cb.checked;
            });
        });

        console.log('Saving permissions:', permissions);

        // Show loading state
        const saveBtn = event.target;
        const originalText = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
        saveBtn.disabled = true;

        fetch(`/admin/roles/${currentRoleId}/edit`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ permissions: permissions })
        })
        .then(async response => {
            const contentType = response.headers.get('content-type');
            
            // Check if response is JSON
            if (!contentType || !contentType.includes('application/json')) {
                const text = await response.text();
                console.error('Non-JSON response:', text.substring(0, 200));
                throw new Error('Server returned HTML instead of JSON. Please check server logs.');
            }
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Server error');
            }
            
            return response.json();
        })
        .then(data => {
            if (data.success) {
                // Close modal
                const modal = bootstrap.Modal.getInstance(document.getElementById('editRoleModal'));
                modal.hide();
                
                // Show success message
                alert('Permissions updated successfully!');
                location.reload();
            } else {
                alert('Error: ' + data.message);
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Failed to save permissions: ' + error.message);
        })
        .finally(() => {
            // Restore button state
            saveBtn.innerHTML = originalText;
            saveBtn.disabled = false;
        });
    };

    // ===== CREATE ROLE =====
    window.createRole = function() {
        const modal = new bootstrap.Modal(document.getElementById('createRoleModal'));
        modal.show();
    };

    // ===== DELETE ROLE =====
    window.deleteRole = function(roleId) {
        if (confirm('Are you sure you want to delete this role? This action cannot be undone.')) {
            fetch(`/admin/roles/${roleId}/delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    alert('Role deleted successfully!');
                    location.reload();
                } else {
                    alert('Error: ' + data.message);
                }
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Error deleting role');
            });
        }
    };

    // ===== REFRESH DATA =====
    window.refreshData = function() {
        location.reload();
    };

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }

    window.addEventListener('resize', handleResize);

    // ===== INITIALIZE TOOLTIPS =====
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[title]'));
    tooltipTriggerList.map(function(tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });
});