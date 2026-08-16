/**
 * Manage Bills JavaScript
 * Handles billing management functionality
 */

// Make functions globally accessible
window.viewBill = null;
window.editBill = null;
window.refundBill = null;
window.printBill = null;
window.printCurrentBill = null;
window.savePaymentUpdate = null;
window.processRefund = null;
window.exportBills = null;
window.applyFilters = null;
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
    const billsTable = document.getElementById('billsTable');
    let dataTable;

    if (billsTable && typeof $ !== 'undefined') {
        // Check if table has data
        const hasData = $(billsTable).find('tbody tr').length > 0 &&
            $(billsTable).find('tbody tr:first td').length === 8;

        if (hasData) {
            dataTable = $(billsTable).DataTable({
                pageLength: 25,
                responsive: true,
                order: [[1, 'desc']],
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
                    { orderable: false, targets: [7] } // Actions column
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

            // Status filter
            $('#statusFilter').on('change', function () {
                if (dataTable) {
                    const status = $(this).val();
                    if (status === '') {
                        dataTable.column(6).search('').draw();
                    } else {
                        dataTable.column(6).search(status, true, false).draw();
                    }
                }
            });
        }
    }

    // ===== INITIALIZE FLATPICKR =====
    if (typeof flatpickr !== 'undefined') {
        flatpickr(".datepicker", {
            dateFormat: "Y-m-d",
            allowInput: true,
            maxDate: "today"
        });
    }

    // ===== FILTER FUNCTIONS =====
    window.applyFilters = function () {
        document.getElementById('filterForm').submit();
    };

    window.resetFilters = function () {
        window.location.href = window.location.pathname;
    };

    // ===== BILL MANAGEMENT =====
    let currentBillId = null;

    window.viewBill = function (billId) {
        currentBillId = billId;
        console.log('View bill called with ID:', billId);

        const billDetails = document.getElementById('billDetails');
        billDetails.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading bill details...</p>
            </div>
        `;

        const viewModal = new bootstrap.Modal(document.getElementById('viewBillModal'));
        viewModal.show();

        fetch(`/admin/api/bill/${billId}`)
            .then(response => {
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            })
            .then(data => {
                displayBillDetails(data);
            })
            .catch(error => {
                console.error('Error:', error);
                billDetails.innerHTML = `
                    <div class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle"></i>
                        Error loading bill details
                    </div>
                `;
            });
    };

    function displayBillDetails(data) {
        const billDetails = document.getElementById('billDetails');

        // Generate items HTML
        let itemsHtml = '';
        if (data.items && data.items.length > 0) {
            data.items.forEach(item => {
                itemsHtml += `
                    <tr>
                        <td>${item.medicine_name}</td>
                        <td class="text-center">${item.quantity}</td>
                        <td class="text-end">₹${parseFloat(item.unit_price).toFixed(2)}</td>
                        <td class="text-end">₹${parseFloat(item.total_price || item.quantity * item.unit_price).toFixed(2)}</td>
                    </tr>
                `;
            });
        }

        // Determine status class
        const statusClass = data.payment_status ? data.payment_status.toLowerCase() : 'pending';

        let html = `
            <div class="bill-detail-view">
                <div class="row">
                    <div class="col-md-6">
                        <div class="bill-detail-section">
                            <h6><i class="fas fa-file-invoice"></i> Bill Information</h6>
                            <table class="bill-detail-table">
                                <tr>
                                    <th>Bill Number</th>
                                    <td><strong>${data.bill_number || 'N/A'}</strong></td>
                                </tr>
                                <tr>
                                    <th>Date</th>
                                    <td>${data.created_at ? new Date(data.created_at).toLocaleString() : 'N/A'}</td>
                                </tr>
                                <tr>
                                    <th>Status</th>
                                    <td>
                                        <span class="status-badge status-${statusClass}">
                                            ${data.payment_status || 'N/A'}
                                        </span>
                                    </td>
                                </tr>
                                <tr>
                                    <th>Payment Method</th>
                                    <td>${data.payment_method || 'N/A'}</td>
                                </tr>
                            </table>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="bill-detail-section">
                            <h6><i class="fas fa-user"></i> Patient Information</h6>
                            <table class="bill-detail-table">
                                <tr>
                                    <th>Name</th>
                                    <td><strong>${data.patient_name || 'N/A'}</strong></td>
                                </tr>
                                <tr>
                                    <th>Email</th>
                                    <td>${data.patient_email || 'N/A'}</td>
                                </tr>
                                <tr>
                                    <th>Phone</th>
                                    <td>${data.patient_phone || 'N/A'}</td>
                                </tr>
                                <tr>
                                    <th>Doctor</th>
                                    <td>${data.doctor_name || 'N/A'}</td>
                                </tr>
                            </table>
                        </div>
                    </div>
                </div>

                <div class="bill-detail-section mt-3">
                    <h6><i class="fas fa-pills"></i> Items</h6>
                    <table class="items-table">
                        <thead>
                            <tr>
                                <th>Medicine</th>
                                <th class="text-center">Qty</th>
                                <th class="text-end">Unit Price</th>
                                <th class="text-end">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemsHtml || '<tr><td colspan="4" class="text-center">No items found</td></tr>'}
                        </tbody>
                        <tfoot>
                            <tr>
                                <th colspan="3" class="text-end">Subtotal:</th>
                                <th class="text-end">₹${parseFloat(data.total_amount || 0).toFixed(2)}</th>
                            </tr>
                            <tr>
                                <th colspan="3" class="text-end">Discount:</th>
                                <th class="text-end">₹${parseFloat(data.discount_amount || 0).toFixed(2)}</th>
                            </tr>
                            <tr>
                                <th colspan="3" class="text-end">Tax:</th>
                                <th class="text-end">₹${parseFloat(data.tax_amount || 0).toFixed(2)}</th>
                            </tr>
                            <tr>
                                <th colspan="3" class="text-end">Total:</th>
                                <th class="text-end">₹${parseFloat(data.final_amount || 0).toFixed(2)}</th>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                ${data.notes ? `
                <div class="bill-detail-section mt-3">
                    <h6><i class="fas fa-sticky-note"></i> Notes</h6>
                    <p class="mb-0">${data.notes}</p>
                </div>
                ` : ''}
            </div>
        `;

        billDetails.innerHTML = html;
    }

    window.editBill = function (billId) {
        currentBillId = billId;
        console.log('Edit bill called with ID:', billId);

        fetch(`/admin/api/bill/${billId}`)
            .then(response => response.json())
            .then(data => {
                document.getElementById('payment_status').value = data.payment_status || 'Pending';
                document.getElementById('payment_method').value = data.payment_method || 'Cash';

                const editModal = new bootstrap.Modal(document.getElementById('updatePaymentModal'));
                editModal.show();
            })
            .catch(error => {
                console.error('Error:', error);
                showNotification('Error loading bill data', 'error');
            });
    };

    window.savePaymentUpdate = function () {
        const status = document.getElementById('payment_status').value;
        const method = document.getElementById('payment_method').value;

        if (!currentBillId) {
            showNotification('No bill selected', 'error');
            return;
        }

        const submitBtn = document.querySelector('#updatePaymentModal .btn-info');
        const originalText = submitBtn.innerHTML;

        // Show loading state
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Updating...';
        submitBtn.disabled = true;

        const formData = new URLSearchParams();
        formData.append('status', status);
        formData.append('payment_method', method);

        fetch(`/admin/bills/${currentBillId}/update-payment`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formData.toString()
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    // Hide modal
                    const modal = bootstrap.Modal.getInstance(document.getElementById('updatePaymentModal'));
                    if (modal) modal.hide();

                    showNotification('Payment status updated successfully', 'success');
                    setTimeout(() => {
                        window.location.reload();
                    }, 1500);
                } else {
                    showNotification('Error: ' + (data.message || 'Failed to update payment'), 'error');
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showNotification('Error updating payment', 'error');
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            });
    };

    window.refundBill = function (billId) {
        currentBillId = billId;
        console.log('Refund bill called with ID:', billId);

        fetch(`/admin/api/bill/${billId}`)
            .then(response => response.json())
            .then(data => {
                document.getElementById('refund_amount').value = data.final_amount || 0;
                document.getElementById('refund_reason').value = '';

                const refundModal = new bootstrap.Modal(document.getElementById('refundModal'));
                refundModal.show();
            })
            .catch(error => {
                console.error('Error:', error);
                showNotification('Error loading bill data', 'error');
            });
    };

    window.processRefund = function () {
        const amount = document.getElementById('refund_amount').value;
        const reason = document.getElementById('refund_reason').value;

        if (!currentBillId) {
            showNotification('No bill selected', 'error');
            return;
        }

        if (!amount || amount <= 0) {
            showNotification('Please enter a valid refund amount', 'warning');
            return;
        }

        if (!reason || reason.trim() === '') {
            showNotification('Please enter a reason for refund', 'warning');
            return;
        }

        const submitBtn = document.querySelector('#refundModal .btn-warning');
        const originalText = submitBtn.innerHTML;

        // Show loading state
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing...';
        submitBtn.disabled = true;

        const formData = new URLSearchParams();
        formData.append('refund_amount', amount);
        formData.append('reason', reason);

        fetch(`/admin/bills/${currentBillId}/refund`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formData.toString()
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    // Hide modal
                    const modal = bootstrap.Modal.getInstance(document.getElementById('refundModal'));
                    if (modal) modal.hide();

                    showNotification(data.message || 'Refund processed successfully', 'success');

                    // Reload after a short delay to show updated status
                    setTimeout(() => {
                        window.location.reload();
                    }, 1500);
                } else {
                    showNotification('Error: ' + (data.message || 'Failed to process refund'), 'error');
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showNotification('Error processing refund', 'error');
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            });
    };

    window.printBill = function (billId) {
        window.open(`/admin/bills/${billId}/print`, '_blank');
    };

    window.printCurrentBill = function () {
        if (currentBillId) {
            printBill(currentBillId);
        }
    };

    window.exportBills = function () {
        const status = document.getElementById('statusFilter').value;
        const dateFrom = document.getElementById('dateFrom').value;
        const dateTo = document.getElementById('dateTo').value;

        let url = '/admin/bills/export';
        const params = new URLSearchParams();

        if (status) params.append('status', status);
        if (dateFrom) params.append('date_from', dateFrom);
        if (dateTo) params.append('date_to', dateTo);

        if (params.toString()) {
            url += '?' + params.toString();
        }

        window.location.href = url;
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

    console.log('Bills page initialized');
});