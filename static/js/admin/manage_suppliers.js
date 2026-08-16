/**
 * Manage Suppliers JavaScript
 * Handles supplier management functionality
 */

// Make functions globally accessible
window.viewSupplier = null;
window.editSupplier = null;
window.deleteSupplier = null;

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
    const suppliersTable = document.getElementById('suppliersTable');
    let dataTable;

    if (suppliersTable && typeof $ !== 'undefined') {
        // Check if table has data
        const hasData = $(suppliersTable).find('tbody tr').length > 0 &&
            $(suppliersTable).find('tbody tr:first td').length === 7;

        if (hasData) {
            dataTable = $(suppliersTable).DataTable({
                pageLength: 10,
                responsive: true,
                order: [[0, 'asc']],
                language: {
                    search: "_INPUT_",
                    searchPlaceholder: "Search suppliers...",
                    lengthMenu: "Show _MENU_ entries",
                    info: "Showing _START_ to _END_ of _TOTAL_ entries",
                    infoEmpty: "Showing 0 to 0 of 0 entries",
                    infoFiltered: "(filtered from _MAX_ total entries)",
                    zeroRecords: "No matching suppliers found",
                    paginate: {
                        first: '<i class="fas fa-angle-double-left"></i>',
                        previous: '<i class="fas fa-angle-left"></i>',
                        next: '<i class="fas fa-angle-right"></i>',
                        last: '<i class="fas fa-angle-double-right"></i>'
                    }
                },
                columnDefs: [
                    { orderable: false, targets: [6] } // Actions column
                ]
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
        }
    }

    // ===== VARIABLES =====
    let currentSupplierId = null;

    // ===== VIEW SUPPLIER =====
    window.viewSupplier = function (supplierId) {
        currentSupplierId = supplierId;
        console.log('View supplier called with ID:', supplierId);

        const viewContent = document.getElementById('viewSupplierContent');
        viewContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading supplier details...</p>
            </div>
        `;

        const viewModal = new bootstrap.Modal(document.getElementById('viewSupplierModal'));
        viewModal.show();

        fetch(`/admin/api/supplier/${supplierId}`)
            .then(response => {
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            })
            .then(data => {
                displaySupplierDetails(data);
            })
            .catch(error => {
                console.error('Error:', error);
                viewContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading supplier details
                    </div>
                `;
            });
    };

    function displaySupplierDetails(data) {
        const viewContent = document.getElementById('viewSupplierContent');

        // Helper function to get value
        function getValue(value, defaultValue = 'N/A') {
            return (value !== null && value !== undefined && value !== '') ? value : defaultValue;
        }

        let html = `
        <div class="supplier-detail-view">
            <div class="text-center mb-4">
                <div class="supplier-detail-icon">
                    <i class="fas fa-building"></i>
                </div>
                <h4 class="mt-3">${getValue(data.name)}</h4>
            </div>
            
            <div class="detail-section">
                <h6><i class="fas fa-id-card"></i> Basic Information</h6>
                <table class="detail-table">
                    <tr>
                        <th><i class="fas fa-tag"></i> Supplier ID</th>
                        <td>#${getValue(data.id)}</td>
                    </tr>
                    <tr>
                        <th><i class="fas fa-user"></i> Contact Person</th>
                        <td>${getValue(data.contact_person)}</td>
                    </tr>
                    <tr>
                        <th><i class="fas fa-envelope"></i> Email</th>
                        <td>${getValue(data.email)}</td>
                    </tr>
                    <tr>
                        <th><i class="fas fa-phone"></i> Phone</th>
                        <td>${getValue(data.phone)}</td>
                    </tr>
                </table>
            </div>
            
            <div class="detail-section mt-3">
                <h6><i class="fas fa-file-invoice"></i> Tax & Payment Details</h6>
                <table class="detail-table">
                    <tr>
                        <th><i class="fas fa-id-card"></i> GST Number</th>
                        <td>${getValue(data.gst)}</td>
                    </tr>
                    <tr>
                        <th><i class="fas fa-clock"></i> Payment Terms</th>
                        <td>${getValue(data.payment_terms)}</td>
                    </tr>
                </table>
            </div>
            
            <div class="detail-section mt-3">
                <h6><i class="fas fa-map-marker-alt"></i> Address</h6>
                <p class="mb-0">${getValue(data.address)}</p>
            </div>
            
            <div class="detail-section mt-3">
                <h6><i class="fas fa-calendar"></i> Additional Information</h6>
                <table class="detail-table">
                    <tr>
                        <th><i class="fas fa-calendar-plus"></i> Added On</th>
                        <td>${data.created_at ? new Date(data.created_at).toLocaleDateString() : 'N/A'}</td>
                    </tr>
                    <tr>
                        <th><i class="fas fa-clock"></i> Last Updated</th>
                        <td>${data.updated_at ? new Date(data.updated_at).toLocaleDateString() : 'N/A'}</td>
                    </tr>
                </table>
            </div>
        </div>
    `;

        viewContent.innerHTML = html;
    }

    // ===== EDIT SUPPLIER =====
    window.editSupplier = function (supplierId) {
        currentSupplierId = supplierId;
        console.log('Edit supplier called with ID:', supplierId);

        const editContent = document.getElementById('editSupplierContent');
        editContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading supplier data...</p>
            </div>
        `;

        const editModal = new bootstrap.Modal(document.getElementById('editSupplierModal'));
        editModal.show();

        fetch(`/admin/api/supplier/${supplierId}/edit`)
            .then(response => response.json())
            .then(data => {
                displayEditForm(data);
            })
            .catch(error => {
                console.error('Error:', error);
                editContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading supplier data
                    </div>
                `;
            });
    };

    function displayEditForm(data) {
        const editContent = document.getElementById('editSupplierContent');

        let html = `
        <form id="editSupplierForm" action="/admin/suppliers/${data.id}/edit" method="POST">
            <div class="row">
                <div class="col-md-6 mb-3">
                    <label class="form-label">Company Name <span class="text-danger">*</span></label>
                    <input type="text" class="form-control" name="name" value="${data.name || ''}" required>
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Contact Person</label>
                    <input type="text" class="form-control" name="contact_person" value="${data.contact_person || ''}">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Email</label>
                    <input type="email" class="form-control" name="email" value="${data.email || ''}">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Phone</label>
                    <input type="tel" class="form-control" name="phone" value="${data.phone || ''}">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">GST Number</label>
                    <input type="text" class="form-control" name="gst" value="${data.gst || ''}">
                </div>
                <div class="col-md-6 mb-3">
                    <label class="form-label">Payment Terms</label>
                    <select class="form-select" name="payment_terms">
                        <option value="Net 30" ${data.payment_terms == 'Net 30' ? 'selected' : ''}>Net 30</option>
                        <option value="Net 45" ${data.payment_terms == 'Net 45' ? 'selected' : ''}>Net 45</option>
                        <option value="Net 60" ${data.payment_terms == 'Net 60' ? 'selected' : ''}>Net 60</option>
                        <option value="COD" ${data.payment_terms == 'COD' ? 'selected' : ''}>Cash on Delivery</option>
                        <option value="Advance" ${data.payment_terms == 'Advance' ? 'selected' : ''}>Advance Payment</option>
                    </select>
                </div>
                <div class="col-12 mb-3">
                    <label class="form-label">Address</label>
                    <textarea class="form-control" name="address" rows="2">${data.address || ''}</textarea>
                </div>
            </div>
            <div class="modal-footer px-0 pb-0">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-warning">Update Supplier</button>
            </div>
        </form>
    `;

        editContent.innerHTML = html;

        // Handle form submission
        document.getElementById('editSupplierForm').addEventListener('submit', function (e) {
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
                        showNotification('Supplier updated successfully', 'success');
                        setTimeout(() => location.reload(), 1500);
                    } else {
                        showNotification('Error: ' + data.message, 'error');
                        submitBtn.innerHTML = originalText;
                        submitBtn.disabled = false;
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    showNotification('Error updating supplier', 'error');
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                });
        });
    }

    // ===== DELETE SUPPLIER =====
    let deleteSupplierId = null;
    const confirmDeleteBtn = document.getElementById('confirmDelete');

    window.deleteSupplier = function (supplierId) {
        deleteSupplierId = supplierId;
        console.log('Delete supplier called with ID:', supplierId);

        const deleteModal = new bootstrap.Modal(document.getElementById('deleteModal'));
        deleteModal.show();
    };

    if (confirmDeleteBtn) {
        confirmDeleteBtn.addEventListener('click', function () {
            if (!deleteSupplierId) return;

            // Show loading on button
            const originalText = this.innerHTML;
            this.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Deleting...';
            this.disabled = true;

            fetch(`/admin/suppliers/${deleteSupplierId}/delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        showNotification('Supplier deleted successfully', 'success');
                        setTimeout(() => location.reload(), 1500);
                    } else {
                        showNotification('Error: ' + data.message, 'error');
                    }

                    // Hide modal and reset
                    const deleteModal = bootstrap.Modal.getInstance(document.getElementById('deleteModal'));
                    deleteModal.hide();
                    deleteSupplierId = null;

                    // Reset button
                    this.innerHTML = originalText;
                    this.disabled = false;
                })
                .catch(error => {
                    console.error('Error:', error);
                    showNotification('Error deleting supplier', 'error');

                    const deleteModal = bootstrap.Modal.getInstance(document.getElementById('deleteModal'));
                    deleteModal.hide();
                    deleteSupplierId = null;

                    // Reset button
                    this.innerHTML = originalText;
                    this.disabled = false;
                });
        });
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

    console.log('Manage suppliers page initialized');
});