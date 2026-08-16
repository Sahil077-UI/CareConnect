// Purchase Orders Management JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFilters();
    initializeItemManagement();
    initializeFlashMessages();
    initializeDatePicker();
    initializeFormValidation();
    initializeOrderActions();
});

let itemCounter = 0;
let currentOrderId = null;

// ===== FILTER FUNCTIONALITY =====
function initializeFilters() {
    const searchInput = document.getElementById('searchOrders');
    const statusFilter = document.getElementById('statusFilter');
    const supplierChips = document.querySelectorAll('.filter-chip');
    const orderRows = document.querySelectorAll('.order-row');

    if (searchInput) {
        searchInput.addEventListener('keyup', filterOrders);
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', filterOrders);
    }

    supplierChips.forEach(chip => {
        chip.addEventListener('click', function() {
            supplierChips.forEach(c => c.classList.remove('active'));
            this.classList.add('active');
            filterOrders();
        });
    });

    function filterOrders() {
        const searchTerm = searchInput?.value.toLowerCase() || '';
        const status = statusFilter?.value || '';
        const activeSupplier = document.querySelector('.filter-chip.active')?.textContent.trim().toLowerCase().replace(' all suppliers', '') || 'all';

        orderRows.forEach(row => {
            const rowStatus = row.dataset.status;
            const rowSupplier = row.dataset.supplier || '';
            const rowNumber = row.dataset.number || '';
            
            let show = true;

            // Apply status filter
            if (status && rowStatus !== status) show = false;

            // Apply supplier filter
            if (activeSupplier !== 'all' && !rowSupplier.includes(activeSupplier)) show = false;

            // Apply search filter
            if (searchTerm && !rowNumber.includes(searchTerm) && !rowSupplier.includes(searchTerm)) show = false;

            row.style.display = show ? '' : 'none';
        });
    }
}

// ===== ORDER ITEM MANAGEMENT =====
function initializeItemManagement() {
    // Initialize with one empty item when modal opens
    const createModal = document.getElementById('createOrderModal');
    if (createModal) {
        createModal.addEventListener('shown.bs.modal', function() {
            // Clear existing items
            const tbody = document.getElementById('orderItemsBody');
            if (tbody) {
                tbody.innerHTML = '';
                itemCounter = 0;
            }
            // Add one empty item row
            addOrderItem();
        });
    }

    // Add event listeners for dynamic calculations
    document.addEventListener('input', function(e) {
        if (e.target.classList.contains('quantity-input') || e.target.classList.contains('price-input')) {
            calculateItemTotal(e.target);
            calculateOrderTotal();
        }
    });
}

function addOrderItem() {
    itemCounter++;
    const tbody = document.getElementById('orderItemsBody');
    if (!tbody) return;
    
    const row = document.createElement('tr');
    row.id = `itemRow${itemCounter}`;
    row.innerHTML = `
        <td>
            <input type="text" class="form-control medicine-input" 
                   name="medicine_name_${itemCounter}" 
                   placeholder="Enter medicine name" required>
        </td>
        <td>
            <input type="number" class="form-control quantity-input" 
                   name="quantity_${itemCounter}" 
                   value="1" min="1" required>
        </td>
        <td>
            <input type="number" class="form-control price-input" 
                   name="unit_price_${itemCounter}" 
                   step="0.01" min="0" required>
        </td>
        <td class="item-total text-center" id="itemTotal${itemCounter}">₹0.00</td>
        <td>
            <button type="button" class="btn-icon remove" onclick="removeOrderItem(${itemCounter})" title="Remove">
                <i class="fas fa-times"></i>
            </button>
        </td>
    `;
    tbody.appendChild(row);
    
    // Focus on the medicine input
    setTimeout(() => {
        row.querySelector('.medicine-input').focus();
    }, 100);
    
    updateItemCount();
}

function removeOrderItem(itemId) {
    const row = document.getElementById(`itemRow${itemId}`);
    if (row) {
        row.remove();
        calculateOrderTotal();
        updateItemCount();
    }
}

function updateItemCount() {
    const rows = document.querySelectorAll('#orderItemsBody tr').length;
    let hiddenInput = document.getElementById('itemCount');
    if (!hiddenInput) {
        hiddenInput = document.createElement('input');
        hiddenInput.type = 'hidden';
        hiddenInput.id = 'itemCount';
        hiddenInput.name = 'item_count';
        const form = document.querySelector('#createOrderModal form');
        if (form) {
            form.appendChild(hiddenInput);
        }
    }
    hiddenInput.value = rows;
}

function calculateItemTotal(input) {
    const row = input.closest('tr');
    if (!row) return 0;
    
    const quantity = parseFloat(row.querySelector('.quantity-input')?.value) || 0;
    const price = parseFloat(row.querySelector('.price-input')?.value) || 0;
    const total = quantity * price;
    
    const totalCell = row.querySelector('.item-total');
    if (totalCell) {
        totalCell.textContent = `₹${total.toFixed(2)}`;
    }
    
    return total;
}

function calculateOrderTotal() {
    let subtotal = 0;
    const rows = document.querySelectorAll('#orderItemsBody tr');
    
    rows.forEach(row => {
        const quantity = parseFloat(row.querySelector('.quantity-input')?.value) || 0;
        const price = parseFloat(row.querySelector('.price-input')?.value) || 0;
        subtotal += quantity * price;
    });
    
    const tax = subtotal * 0.05;
    const total = subtotal + tax;
    
    const subtotalEl = document.getElementById('orderSubtotal');
    const taxEl = document.getElementById('orderTax');
    const totalEl = document.getElementById('orderTotal');
    
    if (subtotalEl) subtotalEl.textContent = `₹${subtotal.toFixed(2)}`;
    if (taxEl) taxEl.textContent = `₹${tax.toFixed(2)}`;
    if (totalEl) totalEl.innerHTML = `<strong>₹${total.toFixed(2)}</strong>`;
}

// ===== FORM VALIDATION =====
function initializeFormValidation() {
    const createOrderForm = document.querySelector('#createOrderModal form');
    if (createOrderForm) {
        createOrderForm.addEventListener('submit', function(e) {
            const supplierSelect = document.getElementById('supplierSelect');
            if (!supplierSelect || !supplierSelect.value) {
                e.preventDefault();
                showToast('Please select a supplier', 'error');
                return;
            }
            
            const items = document.querySelectorAll('#orderItemsBody tr');
            if (items.length === 0) {
                e.preventDefault();
                showToast('Please add at least one item to the order', 'error');
                return;
            }
            
            // Validate each item has medicine name
            let valid = true;
            items.forEach(row => {
                const medicineInput = row.querySelector('.medicine-input');
                if (!medicineInput || !medicineInput.value.trim()) {
                    valid = false;
                    medicineInput?.classList.add('is-invalid');
                } else {
                    medicineInput?.classList.remove('is-invalid');
                }
            });
            
            if (!valid) {
                e.preventDefault();
                showToast('Please fill in all medicine names', 'error');
                return;
            }
            
            // Show loading state
            const submitBtn = e.target.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
            }
        });
    }
}

// ===== SUPPLIER FUNCTIONS =====
function loadSupplierInfo() {
    const select = document.getElementById('supplierSelect');
    if (!select) return;
    
    const selectedOption = select.options[select.selectedIndex];
    const infoCard = document.getElementById('supplierInfoCard');
    
    if (select.value) {
        const phone = selectedOption.dataset.phone || 'Not provided';
        const email = selectedOption.dataset.email || 'Not provided';
        
        document.getElementById('supplierPhone').textContent = phone;
        document.getElementById('supplierEmail').textContent = email;
        infoCard.style.display = 'block';
        
        // Fetch last order date from API
        fetchLastOrderDate(select.value);
    } else {
        infoCard.style.display = 'none';
    }
}

function fetchLastOrderDate(supplierId) {
    fetch(`/pharmacist/api/supplier/${supplierId}/last-order`)
        .then(response => response.json())
        .then(data => {
            document.getElementById('lastOrder').textContent = data.last_order || 'Never';
        })
        .catch(error => {
            console.error('Error fetching last order:', error);
            document.getElementById('lastOrder').textContent = 'Never';
        });
}

// ===== ORDER ACTIONS =====
function initializeOrderActions() {
    // Add click handlers for action buttons
    document.querySelectorAll('.btn-icon.view').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            const orderId = this.closest('tr')?.dataset.id || this.getAttribute('onclick')?.match(/\d+/)?.[0];
            if (orderId) viewOrder(parseInt(orderId));
        });
    });
}

function viewOrder(orderId) {
    currentOrderId = orderId;
    const modal = new bootstrap.Modal(document.getElementById('viewOrderModal'));
    const content = document.getElementById('viewOrderContent');
    
    // Show loading state
    content.innerHTML = '<div class="text-center py-4"><i class="fas fa-spinner fa-spin fa-2x"></i><p class="mt-2">Loading order details...</p></div>';
    modal.show();
    
    // Fetch order details via AJAX
    fetch(`/pharmacist/api/purchase-order/${orderId}`)
        .then(response => response.json())
        .then(order => {
            displayOrderDetails(order);
        })
        .catch(error => {
            console.error('Error fetching order:', error);
            content.innerHTML = '<div class="alert alert-danger">Failed to load order details</div>';
        });
}

function displayOrderDetails(order) {
    const content = document.getElementById('viewOrderContent');
    
    // Generate status tracker
    const statusSteps = ['DRAFT', 'PENDING', 'ORDERED', 'RECEIVED'];
    const currentStep = statusSteps.indexOf(order.status);
    
    let trackerHtml = '<div class="progress-tracker mb-4">';
    statusSteps.forEach((step, index) => {
        const stepClass = index < currentStep ? 'completed' : (index === currentStep ? 'active' : '');
        trackerHtml += `
            <div class="tracker-step ${stepClass}">
                <div class="tracker-circle">${index + 1}</div>
                <div class="tracker-label">${step}</div>
            </div>
        `;
    });
    trackerHtml += '</div>';
    
    // Format dates
    const orderDate = order.order_date ? new Date(order.order_date).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric'
    }) : 'N/A';
    
    const expectedDate = order.expected_delivery ? new Date(order.expected_delivery).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric'
    }) : 'Not set';
    
    // Generate items table
    let itemsHtml = '';
    let subtotal = 0;
    
    if (order.items && order.items.length > 0) {
        order.items.forEach(item => {
            const total = item.quantity * item.unit_price;
            subtotal += total;
            itemsHtml += `
                <tr>
                    <td>${item.medicine_name}</td>
                    <td class="text-center">${item.quantity}</td>
                    <td class="text-right">₹${parseFloat(item.unit_price).toFixed(2)}</td>
                    <td class="text-right">₹${total.toFixed(2)}</td>
                </tr>
            `;
        });
    } else {
        itemsHtml = '<tr><td colspan="4" class="text-center">No items found</td></tr>';
    }
    
    const tax = subtotal * 0.05;
    const total = subtotal + tax;
    
    content.innerHTML = `
        <div class="order-details">
            ${trackerHtml}
            
            <div class="details-grid">
                <div class="detail-item">
                    <span class="detail-label">Order Number</span>
                    <span class="detail-value">${order.order_number}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Supplier</span>
                    <span class="detail-value">${order.supplier_name}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Order Date</span>
                    <span class="detail-value">${orderDate}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Expected Delivery</span>
                    <span class="detail-value">${expectedDate}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Status</span>
                    <span class="detail-value">
                        <span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span>
                    </span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Created By</span>
                    <span class="detail-value">${order.created_by_name || 'Unknown'}</span>
                </div>
            </div>
            
            <h6 class="mt-4 mb-3">Order Items</h6>
            <div class="table-responsive">
                <table class="items-table">
                    <thead>
                        <tr>
                            <th>Medicine</th>
                            <th class="text-center">Quantity</th>
                            <th class="text-right">Unit Price</th>
                            <th class="text-right">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${itemsHtml}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colspan="3" class="text-right">Subtotal:</td>
                            <td class="text-right">₹${subtotal.toFixed(2)}</td>
                        </tr>
                        <tr>
                            <td colspan="3" class="text-right">Tax (5%):</td>
                            <td class="text-right">₹${tax.toFixed(2)}</td>
                        </tr>
                        <tr class="total-row">
                            <td colspan="3" class="text-right">Total:</td>
                            <td class="text-right"><strong>₹${total.toFixed(2)}</strong></td>
                        </tr>
                    </tfoot>
                </table>
            </div>
            
            ${order.notes ? `
            <div class="notes-section mt-4">
                <h6>Order Notes</h6>
                <p>${order.notes}</p>
            </div>
            ` : ''}
        </div>
    `;
}

function editOrder(orderId) {
    showToast('Edit order functionality coming soon', 'info');
}

function confirmOrder(orderId, orderNumber) {
    showConfirmationDialog(
        'Confirm Order',
        `Send order ${orderNumber} to supplier?`,
        () => {
            showToast('Processing...', 'info');
            
            fetch(`/pharmacist/purchase-order/${orderId}/confirm`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast(`Order ${orderNumber} confirmed and sent to supplier`, 'success');
                    setTimeout(() => location.reload(), 1500);
                } else {
                    showToast(data.message || 'Failed to confirm order', 'error');
                }
            })
            .catch(error => {
                console.error('Error confirming order:', error);
                showToast('Failed to confirm order', 'error');
            });
        }
    );
}

function receiveOrder(orderId) {
    currentOrderId = orderId;
    const modal = new bootstrap.Modal(document.getElementById('receiveOrderModal'));
    modal.show();
}

function receiveOrderConfirm() {
    const receivedDate = document.querySelector('#receiveOrderModal input[type="date"]')?.value || new Date().toISOString().split('T')[0];
    const notes = document.querySelector('#receiveOrderModal textarea')?.value || '';
    const updateInventory = document.querySelector('#updateInventory')?.checked || true;
    
    showConfirmationDialog(
        'Receive Order',
        'Mark this order as received? This will update inventory.',
        () => {
            showToast('Processing...', 'info');
            
            fetch(`/pharmacist/purchase-order/${currentOrderId}/receive`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    received_date: receivedDate,
                    notes: notes,
                    update_inventory: updateInventory
                })
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast('Order received successfully', 'success');
                    bootstrap.Modal.getInstance(document.getElementById('receiveOrderModal')).hide();
                    setTimeout(() => location.reload(), 1500);
                } else {
                    showToast(data.message || 'Failed to receive order', 'error');
                }
            })
            .catch(error => {
                console.error('Error receiving order:', error);
                showToast('Failed to receive order', 'error');
            });
        }
    );
}

function cancelOrder(orderId, orderNumber) {
    // Check if modal exists, if not create it
    let cancelModal = document.getElementById('cancelOrderModal');
    
    if (!cancelModal) {
        // Create the modal HTML
        const modalHTML = `
            <div class="modal fade" id="cancelOrderModal" tabindex="-1" aria-labelledby="cancelOrderModalLabel" aria-hidden="true">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header bg-danger text-white">
                            <h5 class="modal-title" id="cancelOrderModalLabel">
                                <i class="fas fa-times-circle"></i> Cancel Order
                            </h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body">
                            <p id="cancelOrderMessage">Are you sure you want to cancel this order?</p>
                            <div class="mb-3">
                                <label for="cancelReason" class="form-label">Reason for cancellation <span class="text-danger">*</span></label>
                                <textarea class="form-control" id="cancelReason" rows="3" placeholder="Please provide a reason..."></textarea>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">
                                <i class="fas fa-times"></i> Close
                            </button>
                            <button type="button" class="btn btn-danger" id="confirmCancelBtn">
                                <i class="fas fa-check"></i> Cancel Order
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Append to body
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        cancelModal = document.getElementById('cancelOrderModal');
    }
    
    // Update modal content
    document.getElementById('cancelOrderMessage').textContent = `Are you sure you want to cancel order ${orderNumber}?`;
    document.getElementById('cancelReason').value = '';
    
    // Remove any existing event listeners by cloning and replacing the button
    const oldBtn = document.getElementById('confirmCancelBtn');
    const newBtn = oldBtn.cloneNode(true);
    oldBtn.parentNode.replaceChild(newBtn, oldBtn);
    
    // Add event listener to the new button
    newBtn.addEventListener('click', function() {
        const reason = document.getElementById('cancelReason').value.trim();
        
        if (!reason) {
            showToast('Please enter a cancellation reason', 'warning');
            return;
        }
        
        // Close modal
        const modal = bootstrap.Modal.getInstance(cancelModal);
        modal.hide();
        
        // Show processing toast
        showToast('Processing cancellation...', 'info');
        
        // Send cancellation request
        fetch(`/pharmacist/purchase-order/${orderId}/cancel`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ reason: reason })
        })
        .then(response => {
            if (!response.ok) {
                return response.json().then(err => Promise.reject(err));
            }
            return response.json();
        })
        .then(data => {
            if (data.success) {
                // Update the UI immediately
                updateOrderStatus(orderId, 'CANCELLED');
                updateAllStats(data.stats);
                
                showToast(`Order ${orderNumber} cancelled successfully`, 'success');
                
                // Optional: reload after 2 seconds to ensure everything is in sync
                setTimeout(() => location.reload(), 2000);
            } else {
                showToast(data.message || 'Failed to cancel order', 'error');
            }
        })
        .catch(error => {
            console.error('Error cancelling order:', error);
            showToast(error.message || 'Failed to cancel order. Please try again.', 'error');
        });
    });
    
    // Show the modal
    const modal = new bootstrap.Modal(cancelModal);
    modal.show();
}

function updateOrderStatus(orderId, newStatus) {
    // Find the order row by ID
    const orderRow = document.querySelector(`.order-row[data-id="${orderId}"]`);
    if (!orderRow) return;
    
    // Update status badge
    const statusBadge = orderRow.querySelector('.status-badge');
    if (statusBadge) {
        statusBadge.className = `status-badge status-${newStatus.toLowerCase()}`;
        statusBadge.textContent = newStatus;
    }
    
    // Update data-status attribute
    orderRow.dataset.status = newStatus;
    
    // Disable action buttons (except view and print)
    const actionButtons = orderRow.querySelectorAll('.btn-icon');
    actionButtons.forEach(btn => {
        if (!btn.classList.contains('view') && !btn.classList.contains('print')) {
            btn.style.opacity = '0.5';
            btn.style.pointerEvents = 'none';
            btn.title = 'Order cancelled';
        }
    });
}

function updateTotalValue(newTotal) {
    // Find the total value element in stats card
    const totalValueElement = document.querySelector('.stat-icon.value + .stat-content .stat-value');
    if (totalValueElement) {
        totalValueElement.textContent = `₹${newTotal.toFixed(2)}`;
    }
    
    // Also update the summary footer if it exists
    const summaryTotal = document.querySelector('.summary-info span');
    if (summaryTotal) {
        const currentText = summaryTotal.textContent;
        const newText = currentText.replace(/₹[\d,]+\.\d{2}/, `₹${newTotal.toFixed(2)}`);
        summaryTotal.textContent = newText;
    }
}

function printOrder(orderId) {
    showToast('Preparing order for printing...', 'info');
    window.open(`/pharmacist/purchase-order/${orderId}/print`, '_blank');
}

function printCurrentOrder() {
    if (currentOrderId) {
        printOrder(currentOrderId);
    }
}

// ===== EXPORT FUNCTIONS =====
function exportOrders() {
    showToast('Generating export...', 'info');
    
    const status = document.getElementById('statusFilter')?.value || '';
    const search = document.getElementById('searchOrders')?.value || '';
    
    window.location.href = `/pharmacist/purchase-orders/export?status=${status}&search=${encodeURIComponent(search)}`;
}

function generateReorderReport() {
    showToast('Generating reorder report...', 'info');
    window.location.href = '/pharmacist/purchase-orders/reorder-report';
}

function createOrderFromSuggestions() {
    showConfirmationDialog(
        'Auto-create Order',
        'Create a purchase order from low stock suggestions?',
        () => {
            showToast('Creating order from suggestions...', 'info');
            setTimeout(() => {
                window.location.href = '/pharmacist/purchase-orders/create-from-suggestions';
            }, 1500);
        }
    );
}

// ===== FILTER BY SUPPLIER =====
function filterBySupplier(supplierName) {
    const chips = document.querySelectorAll('.filter-chip');
    chips.forEach(chip => {
        chip.classList.remove('active');
        if (chip.textContent.trim().toLowerCase() === supplierName) {
            chip.classList.add('active');
        }
    });
    
    const orderRows = document.querySelectorAll('.order-row');
    const searchTerm = document.getElementById('searchOrders')?.value.toLowerCase() || '';
    const status = document.getElementById('statusFilter')?.value || '';
    
    orderRows.forEach(row => {
        const rowSupplier = row.dataset.supplier || '';
        const rowStatus = row.dataset.status || '';
        const rowNumber = row.dataset.number || '';
        
        let show = true;
        
        if (supplierName !== 'all' && !rowSupplier.includes(supplierName)) show = false;
        if (status && rowStatus !== status) show = false;
        if (searchTerm && !rowNumber.includes(searchTerm) && !rowSupplier.includes(searchTerm)) show = false;
        
        row.style.display = show ? '' : 'none';
    });
}

// ===== DATE PICKER =====
function initializeDatePicker() {
    // Set min date for expected delivery
    const today = new Date().toISOString().split('T')[0];
    document.querySelectorAll('input[type="date"]').forEach(input => {
        input.min = today;
    });
}

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm) {
    // Remove any existing modal
    const existingModal = document.querySelector('.confirmation-modal');
    if (existingModal) existingModal.remove();
    
    const modal = document.createElement('div');
    modal.className = 'confirmation-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>${title}</h3>
                <button class="modal-close" onclick="this.closest('.confirmation-modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <p>${message}</p>
            </div>
            <div class="modal-footer">
                <button class="btn-secondary" onclick="this.closest('.confirmation-modal').remove()">Cancel</button>
                <button class="btn-primary" id="confirmActionBtn">Confirm</button>
            </div>
        </div>
    `;

    // Add modal styles if not already present
    if (!document.querySelector('#modalStyles')) {
        const style = document.createElement('style');
        style.id = 'modalStyles';
        style.textContent = `
            .confirmation-modal {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0,0,0,0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 9999;
                animation: fadeIn 0.3s ease;
            }
            .confirmation-modal .modal-content {
                background: white;
                border-radius: 12px;
                width: 90%;
                max-width: 400px;
                overflow: hidden;
                animation: slideUp 0.3s ease;
            }
            .confirmation-modal .modal-header {
                padding: 20px 24px;
                background: #F8FAFD;
                border-bottom: 1px solid #E5E9F0;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .confirmation-modal .modal-header h3 {
                font-size: 1.1rem;
                font-weight: 600;
                margin: 0;
            }
            .confirmation-modal .modal-close {
                background: none;
                border: none;
                font-size: 1.2rem;
                cursor: pointer;
                color: #95A5A6;
            }
            .confirmation-modal .modal-body {
                padding: 24px;
            }
            .confirmation-modal .modal-footer {
                padding: 20px 24px;
                border-top: 1px solid #E5E9F0;
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .confirmation-modal .btn-secondary,
            .confirmation-modal .btn-primary {
                padding: 10px 20px;
                border-radius: 8px;
                font-size: 0.9rem;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.3s ease;
                border: none;
            }
            .confirmation-modal .btn-secondary {
                background: #F8FAFD;
                color: #4A5A6E;
                border: 1px solid #E5E9F0;
            }
            .confirmation-modal .btn-secondary:hover {
                background: #E9ECF0;
            }
            .confirmation-modal .btn-primary {
                background: #1976D2;
                color: white;
            }
            .confirmation-modal .btn-primary:hover {
                background: #1565C0;
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes slideUp {
                from { transform: translateY(20px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    document.getElementById('confirmActionBtn').addEventListener('click', function() {
        if (onConfirm) onConfirm();
        modal.remove();
    });
}

// ===== FLASH MESSAGES =====
function initializeFlashMessages() {
    setTimeout(function() {
        const flashes = document.querySelectorAll('.flash-message');
        flashes.forEach(flash => {
            flash.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                flash.remove();
            }, 300);
        });
    }, 5000);
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Remove existing toast
    const existingToast = document.querySelector('.pharmacist-toast');
    if (existingToast) existingToast.remove();
    
    const toast = document.createElement('div');
    toast.className = `pharmacist-toast toast-${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    if (type === 'warning') icon = 'fa-exclamation-triangle';
    
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${message}</span>
    `;

    // Add toast styles if not already present
    if (!document.querySelector('#toastStyles')) {
        const style = document.createElement('style');
        style.id = 'toastStyles';
        style.textContent = `
            .pharmacist-toast {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 20px;
                background: #0A2942;
                color: white;
                border-radius: 8px;
                display: flex;
                align-items: center;
                gap: 10px;
                box-shadow: 0 4px 12px rgba(25, 118, 210, 0.2);
                z-index: 9999;
                animation: slideInRight 0.3s ease;
                max-width: 300px;
            }
            .pharmacist-toast.toast-success {
                background: #2E7D32;
            }
            .pharmacist-toast.toast-error {
                background: #F44336;
            }
            .pharmacist-toast.toast-warning {
                background: #FF9800;
            }
            .pharmacist-toast.toast-info {
                background: #1976D2;
            }
            @keyframes slideInRight {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0%); opacity: 1; }
            }
            @keyframes slideOutRight {
                from { transform: translateX(0%); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}

function updateAllStats(stats) {
    // Update total orders
    const totalOrdersEl = document.querySelector('.stat-icon.total + .stat-content .stat-value');
    if (totalOrdersEl) {
        totalOrdersEl.textContent = stats.total_orders;
    }
    
    // Update pending count
    const pendingCountEl = document.querySelector('.stat-icon.pending + .stat-content .stat-value');
    if (pendingCountEl) {
        pendingCountEl.textContent = stats.pending_count;
    }
    
    // Update ordered count
    const orderedCountEl = document.querySelector('.stat-icon.ordered + .stat-content .stat-value');
    if (orderedCountEl) {
        orderedCountEl.textContent = stats.ordered_count;
    }
    
    // Update received count
    const receivedCountEl = document.querySelector('.stat-icon.received + .stat-content .stat-value');
    if (receivedCountEl) {
        receivedCountEl.textContent = stats.received_count;
    }
    
    // Update total value (THIS IS THE IMPORTANT ONE - EXCLUDES CANCELLED)
    const totalValueEl = document.querySelector('.stat-icon.value + .stat-content .stat-value');
    if (totalValueEl) {
        totalValueEl.textContent = `₹${stats.total_value.toFixed(2)}`;
    }
    
    // Update notification badge
    const notificationBadge = document.querySelector('.notification-badge');
    if (notificationBadge && stats.pending_count > 0) {
        notificationBadge.textContent = stats.pending_count;
        notificationBadge.style.display = 'inline';
    } else if (notificationBadge) {
        notificationBadge.style.display = 'none';
    }
}

// ===== EXPORT FUNCTIONS =====
window.addOrderItem = addOrderItem;
window.removeOrderItem = removeOrderItem;
window.loadSupplierInfo = loadSupplierInfo;
window.viewOrder = viewOrder;
window.editOrder = editOrder;
window.confirmOrder = confirmOrder;
window.receiveOrder = receiveOrder;
window.receiveOrderConfirm = receiveOrderConfirm;
window.cancelOrder = cancelOrder;
window.printOrder = printOrder;
window.printCurrentOrder = printCurrentOrder;
window.exportOrders = exportOrders;
window.generateReorderReport = generateReorderReport;
window.createOrderFromSuggestions = createOrderFromSuggestions;
window.filterBySupplier = filterBySupplier;