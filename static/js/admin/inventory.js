/**
 * Inventory Management JavaScript
 * Handles inventory management functionality
 */

// Make functions globally accessible
window.editItem = null;
window.adjustStock = null;
window.viewBatches = null;
window.deleteItem = null;
window.exportInventory = null;
window.toggleAdjustmentFields = null;
window.saveAdjustment = null;
window.resetFilters = null;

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
    const inventoryTable = document.getElementById('inventoryTable');
    let dataTable;

    if (inventoryTable && typeof $ !== 'undefined') {
        // Check if table has data
        const hasData = $(inventoryTable).find('tbody tr').length > 0 &&
            $(inventoryTable).find('tbody tr:first td').length === 9;

        if (hasData) {
            dataTable = $(inventoryTable).DataTable({
                pageLength: 25,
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
                    { orderable: false, targets: [8] } // Actions column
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

            // Category filter
            $('#categoryFilter').on('change', function () {
                if (dataTable) {
                    dataTable.column(2).search($(this).val()).draw();
                }
            });

            // Status filter
            $('#statusFilter').on('change', function () {
                if (dataTable) {
                    const status = $(this).val();
                    if (status === '') {
                        dataTable.column(7).search('').draw();
                    } else {
                        dataTable.column(7).search(status, true, false).draw();
                    }
                }
            });

            // Supplier filter
            $('#supplierFilter').on('change', function () {
                if (dataTable) {
                    dataTable.column(6).search($(this).val()).draw();
                }
            });
        }
    }

    // ===== FILTER FUNCTIONS =====
    window.resetFilters = function () {
        window.location.href = window.location.pathname;
    };

    // ===== EDIT ITEM =====
    let currentItemId = null;

    window.editItem = function (itemId) {
        currentItemId = itemId;
        console.log('Edit item called with ID:', itemId);

        const editContent = document.getElementById('editInventoryContent');
        editContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading item details...</p>
            </div>
        `;

        const editModal = new bootstrap.Modal(document.getElementById('editInventoryModal'));
        editModal.show();

        fetch(`/admin/api/inventory/${itemId}`)
            .then(response => response.json())
            .then(data => {
                displayEditForm(data);
            })
            .catch(error => {
                console.error('Error:', error);
                editContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading item data
                    </div>
                `;
            });
    };

    function displayEditForm(data) {
        const editContent = document.getElementById('editInventoryContent');

        // Get categories from a data attribute or window variable
        const categories = window.categoriesList || [];

        let categoryOptions = '<option value="">Select Category</option>';
        categories.forEach(cat => {
            categoryOptions += `<option value="${cat}" ${data.category == cat ? 'selected' : ''}>${cat}</option>`;
        });
        categoryOptions += '<option value="Other" ' + (data.category == 'Other' ? 'selected' : '') + '>Other</option>';

        // Get suppliers from a data attribute or window variable
        const suppliers = window.suppliersList || [];

        let supplierOptions = '<option value="">Select Supplier</option>';
        suppliers.forEach(sup => {
            supplierOptions += `<option value="${sup.id}" ${data.supplier_id == sup.id ? 'selected' : ''}>${sup.name}</option>`;
        });

        let html = `
            <form id="editInventoryForm" action="/admin/inventory/${data.id}/edit" method="POST">
                <div class="row">
                    <div class="col-md-6 mb-3">
                        <label class="form-label">Medicine Name <span class="text-danger">*</span></label>
                        <input type="text" class="form-control" name="medicine_name" value="${data.medicine_name || ''}" required>
                    </div>
                    <div class="col-md-6 mb-3">
                        <label class="form-label">Category <span class="text-danger">*</span></label>
                        <select class="form-select" name="category" required>
                            ${categoryOptions}
                        </select>
                    </div>
                    <div class="col-md-4 mb-3">
                        <label class="form-label">Quantity <span class="text-danger">*</span></label>
                        <input type="number" class="form-control" name="quantity" value="${data.quantity || 0}" min="0" required>
                    </div>
                    <div class="col-md-4 mb-3">
                        <label class="form-label">Price (₹) <span class="text-danger">*</span></label>
                        <input type="number" step="0.01" class="form-control" name="price" value="${data.price || 0}" min="0" required>
                    </div>
                    <div class="col-md-4 mb-3">
                        <label class="form-label">Low Stock Threshold</label>
                        <input type="number" class="form-control" name="low_stock_threshold" value="${data.low_stock_threshold || 10}" min="1">
                    </div>
                    <div class="col-md-6 mb-3">
                        <label class="form-label">Batch Number</label>
                        <input type="text" class="form-control" name="batch_number" value="${data.batch_number || ''}">
                    </div>
                    <div class="col-md-6 mb-3">
                        <label class="form-label">Expiry Date</label>
                        <input type="date" class="form-control" name="expiry_date" value="${data.expiry_date ? data.expiry_date.split('T')[0] : ''}">
                    </div>
                    <div class="col-md-6 mb-3">
                        <label class="form-label">Manufacturer</label>
                        <input type="text" class="form-control" name="manufacturer" value="${data.manufacturer || ''}">
                    </div>
                    <div class="col-md-6 mb-3">
                        <label class="form-label">Supplier</label>
                        <select class="form-select" name="supplier_id">
                            ${supplierOptions}
                        </select>
                    </div>
                    <div class="col-md-6 mb-3">
                        <label class="form-label">Reorder Quantity</label>
                        <input type="number" class="form-control" name="reorder_quantity" value="${data.reorder_quantity || 50}" min="1">
                    </div>
                    <div class="col-12 mb-3">
                        <label class="form-label">Description</label>
                        <textarea class="form-control" name="description" rows="2">${data.description || ''}</textarea>
                    </div>
                </div>
                <div class="modal-footer px-0 pb-0">
                    <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                    <button type="submit" class="btn btn-warning">Update Medicine</button>
                </div>
            </form>
        `;

        editContent.innerHTML = html;

        // Handle form submission
        document.getElementById('editInventoryForm').addEventListener('submit', function (e) {
            e.preventDefault();

            const formData = new FormData(this);
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            const formAction = this.action;

            // Show loading state
            submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';
            submitBtn.disabled = true;

            // Add header to indicate AJAX request
            fetch(formAction, {
                method: 'POST',
                body: formData,
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                }
            })
                .then(response => {
                    // Check content type to determine response format
                    const contentType = response.headers.get('content-type');

                    if (contentType && contentType.includes('application/json')) {
                        // JSON response
                        return response.json().then(data => {
                            return { ok: response.ok, data: data };
                        });
                    } else {
                        // HTML response (redirect or error page)
                        return response.text().then(text => {
                            // Check if it's a redirect (status 302)
                            if (response.redirected) {
                                return { ok: true, data: { success: true, message: 'Redirecting...' }, redirected: true, url: response.url };
                            }
                            // Check if it's an error page
                            if (!response.ok) {
                                return { ok: false, data: { success: false, message: 'Server error occurred' } };
                            }
                            // HTML response but likely a success page
                            return { ok: true, data: { success: true, message: 'Update successful' } };
                        });
                    }
                })
                .then(({ ok, data, redirected, url }) => {
                    if (data.success) {
                        showNotification('Medicine updated successfully', 'success');

                        // If redirected, follow the redirect after a short delay
                        if (redirected && url) {
                            setTimeout(() => {
                                window.location.href = url;
                            }, 1500);
                        } else {
                            // Otherwise reload the page to show updated data
                            setTimeout(() => {
                                window.location.reload();
                            }, 1500);
                        }
                    } else {
                        showNotification('Error: ' + (data.message || 'Unknown error'), 'error');
                        submitBtn.innerHTML = originalText;
                        submitBtn.disabled = false;
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    showNotification('Network error - but your changes may have been saved', 'warning');

                    // Ask user if they want to reload
                    if (confirm('Connection issue. Would you like to refresh the page to see if your changes were saved?')) {
                        window.location.reload();
                    } else {
                        submitBtn.innerHTML = originalText;
                        submitBtn.disabled = false;
                    }
                });
        });
    }

    // ===== ADJUST STOCK =====
    window.adjustStock = function (itemId) {
        currentItemId = itemId;
        console.log('Adjust stock called with ID:', itemId);

        const adjustContent = document.getElementById('adjustStockContent');
        adjustContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading stock details...</p>
            </div>
        `;

        const adjustModal = new bootstrap.Modal(document.getElementById('adjustStockModal'));
        adjustModal.show();

        fetch(`/admin/api/inventory/${itemId}`)
            .then(response => response.json())
            .then(data => {
                displayAdjustForm(data);
            })
            .catch(error => {
                console.error('Error:', error);
                adjustContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading stock data
                    </div>
                `;
            });
    };

    function displayAdjustForm(data) {
        const adjustContent = document.getElementById('adjustStockContent');

        let html = `
        <div class="adjust-stock-form">
            <div class="mb-3">
                <label class="form-label">Medicine</label>
                <input type="text" class="form-control" value="${data.medicine_name}" readonly>
            </div>
            <div class="mb-3">
                <label class="form-label">Current Stock</label>
                <input type="text" class="form-control" id="adjust_current_stock" value="${data.quantity}" readonly>
                <small class="text-muted">Current quantity in stock</small>
            </div>
            <div class="mb-3">
                <label class="form-label">Adjustment Type</label>
                <select class="form-select" id="adjust_type" onchange="window.toggleAdjustmentFields()">
                    <option value="add">Add Stock</option>
                    <option value="remove">Remove Stock</option>
                    <option value="set">Set Exact Quantity</option>
                </select>
            </div>
            <div class="mb-3" id="adjust_quantity_field">
                <label class="form-label">Quantity</label>
                <input type="number" class="form-control" id="adjust_quantity" min="1" value="1">
                <small class="text-muted">Enter the quantity to add or remove</small>
            </div>
            <div class="mb-3" id="adjust_set_field" style="display: none;">
                <label class="form-label">New Quantity</label>
                <input type="number" class="form-control" id="adjust_new_quantity" min="0" value="${data.quantity}">
                <small class="text-muted">Set the exact new quantity</small>
            </div>
            <div class="mb-3">
                <label class="form-label">Reason</label>
                <textarea class="form-control" id="adjust_reason" rows="2" placeholder="e.g., New shipment, damaged goods, stock count correction..."></textarea>
            </div>
        </div>
    `;

        adjustContent.innerHTML = html;

        // Make sure the modal footer has the correct button
        const modalFooter = document.querySelector('#adjustStockModal .modal-footer');
        if (modalFooter) {
            modalFooter.innerHTML = `
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-primary" onclick="window.saveAdjustment()">Apply Adjustment</button>
        `;
        }
    }

    window.toggleAdjustmentFields = function () {
        const type = document.getElementById('adjust_type').value;
        const quantityField = document.getElementById('adjust_quantity_field');
        const setField = document.getElementById('adjust_set_field');

        if (type === 'set') {
            quantityField.style.display = 'none';
            setField.style.display = 'block';
        } else {
            quantityField.style.display = 'block';
            setField.style.display = 'none';
        }
    };

    // ===== SAVE ADJUSTMENT =====
    window.saveAdjustment = function () {
        // Validate currentItemId
        if (!currentItemId) {
            showNotification('No item selected', 'error');
            return;
        }

        // Get form elements
        const typeElement = document.getElementById('adjust_type');
        const reasonElement = document.getElementById('adjust_reason');
        const quantityElement = document.getElementById('adjust_quantity');
        const newQuantityElement = document.getElementById('adjust_new_quantity');
        const currentStockElement = document.getElementById('adjust_current_stock');

        if (!typeElement || !currentStockElement) {
            showNotification('Form not properly loaded', 'error');
            return;
        }

        const type = typeElement.value;
        const reason = reasonElement ? reasonElement.value : '';
        const currentStock = parseInt(currentStockElement.value) || 0;

        // Validate inputs based on type
        if (type === 'set') {
            if (!newQuantityElement) {
                showNotification('Form not properly loaded', 'error');
                return;
            }
            const newQuantity = newQuantityElement.value;
            if (!newQuantity || newQuantity === '') {
                showNotification('Please enter a new quantity', 'warning');
                return;
            }
            if (parseInt(newQuantity) < 0) {
                showNotification('Quantity cannot be negative', 'warning');
                return;
            }
            // No other restrictions - you can set to any value including 0
        }
        else if (type === 'remove') {
            if (!quantityElement) {
                showNotification('Form not properly loaded', 'error');
                return;
            }
            const quantity = quantityElement.value;
            if (!quantity || quantity === '') {
                showNotification('Please enter a quantity to remove', 'warning');
                return;
            }
            const removeQty = parseInt(quantity);
            if (removeQty <= 0) {
                showNotification('Please enter a quantity greater than 0', 'warning');
                return;
            }
            // Only check if we have enough stock - no threshold check
            if (removeQty > currentStock) {
                showNotification(`Cannot remove ${removeQty} units. Only ${currentStock} units available.`, 'warning');
                return;
            }
            // You CAN remove stock below threshold - this is allowed
        }
        else if (type === 'add') {
            if (!quantityElement) {
                showNotification('Form not properly loaded', 'error');
                return;
            }
            const quantity = quantityElement.value;
            if (!quantity || quantity === '') {
                showNotification('Please enter a quantity to add', 'warning');
                return;
            }
            if (parseInt(quantity) <= 0) {
                showNotification('Please enter a quantity greater than 0', 'warning');
                return;
            }
        }

        // Get submit button
        const submitBtn = document.querySelector('#adjustStockModal .btn-primary');
        if (!submitBtn) {
            showNotification('Submit button not found', 'error');
            return;
        }

        const originalText = submitBtn.innerHTML;

        // Show loading state
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing...';
        submitBtn.disabled = true;

        // Prepare data
        let data = {
            type: type,
            reason: reason
        };

        if (type === 'set') {
            data.new_quantity = parseInt(newQuantityElement.value);
        } else {
            data.quantity = parseInt(quantityElement.value);
        }

        console.log('Sending adjustment data:', data);

        // Send request
        fetch(`/admin/inventory/${currentItemId}/adjust`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify(data)
        })
            .then(response => {
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    return response.json().then(data => {
                        return { ok: response.ok, data: data };
                    });
                } else {
                    return response.text().then(text => {
                        if (response.redirected) {
                            return { ok: true, data: { success: true, message: 'Redirecting...' }, redirected: true, url: response.url };
                        }
                        if (!response.ok) {
                            return { ok: false, data: { success: false, message: 'Server error: ' + response.status } };
                        }
                        return { ok: true, data: { success: true, message: 'Stock adjusted successfully' } };
                    });
                }
            })
            .then(({ ok, data, redirected, url }) => {
                if (data.success) {
                    // Hide modal
                    const modal = bootstrap.Modal.getInstance(document.getElementById('adjustStockModal'));
                    if (modal) modal.hide();

                    showNotification(data.message || 'Stock adjusted successfully', 'success');

                    // Reload after a short delay
                    setTimeout(() => {
                        window.location.reload();
                    }, 1500);
                } else {
                    showNotification('Error: ' + (data.message || 'Failed to adjust stock'), 'error');
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showNotification('Network error - but your changes may have been saved', 'warning');

                // Ask user if they want to reload
                if (confirm('Connection issue. Would you like to refresh the page to see if your changes were saved?')) {
                    window.location.reload();
                } else {
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                }
            });
    };

    // ===== VIEW BATCHES =====
    window.viewBatches = function (itemId) {
        console.log('View batches called with ID:', itemId);

        const batchesContent = document.getElementById('batchesContent');
        batchesContent.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading batch history...</p>
            </div>
        `;

        const batchesModal = new bootstrap.Modal(document.getElementById('viewBatchesModal'));
        batchesModal.show();

        fetch(`/admin/api/inventory/${itemId}/batches`)
            .then(response => response.json())
            .then(data => {
                displayBatches(data);
            })
            .catch(error => {
                console.error('Error:', error);
                batchesContent.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading batch history
                    </div>
                `;
            });
    };

    function displayBatches(batches) {
        const batchesContent = document.getElementById('batchesContent');

        if (!batches || batches.length === 0) {
            batchesContent.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-layer-group"></i>
                    <h5>No Batch History</h5>
                    <p class="text-muted">No batch records found for this item</p>
                </div>
            `;
            return;
        }

        let html = '<table class="batch-table">';
        html += '<thead><tr><th>Batch No</th><th>Quantity</th><th>Expiry Date</th><th>Status</th></tr></thead><tbody>';

        batches.forEach(batch => {
            const daysToExpiry = batch.days_to_expiry;
            let status = 'Valid';
            let statusClass = 'text-success';

            if (daysToExpiry < 0) {
                status = 'Expired';
                statusClass = 'text-danger';
            } else if (daysToExpiry < 30) {
                status = 'Near Expiry';
                statusClass = 'text-warning';
            }

            html += `<tr>
                <td>${batch.batch_number || 'N/A'}</td>
                <td>${batch.quantity}</td>
                <td>${batch.expiry_date || 'N/A'}</td>
                <td class="${statusClass}">${status}</td>
            </tr>`;
        });

        html += '</tbody></table>';
        batchesContent.innerHTML = html;
    }

    // ===== DELETE ITEM =====
    window.deleteItem = function (itemId) {
        if (confirm('Are you sure you want to delete this item? This action cannot be undone.')) {
            fetch(`/admin/inventory/${itemId}/delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        showNotification('Item deleted successfully', 'success');
                        setTimeout(() => location.reload(), 1500);
                    } else {
                        showNotification('Error: ' + data.message, 'error');
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    showNotification('Error deleting item', 'error');
                });
        }
    };

    // ===== EXPORT INVENTORY =====
    window.exportInventory = function () {
        window.location.href = '/admin/inventory/export';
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

    console.log('Inventory page initialized');
});