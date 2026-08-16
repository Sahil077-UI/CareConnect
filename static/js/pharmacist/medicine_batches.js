// Medicine Batches Management JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
    initializeFlashMessages();
    initializeBatchCards();
    initializeBatchActions();
});

let currentBatchId = null;

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;

    searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            const query = this.value.trim();
            if (query) {
                window.location.href = `/pharmacist/inventory/batches?medicine=${encodeURIComponent(query)}`;
            }
        }
    });
}

// ===== BATCH FUNCTIONS =====
function initializeBatchActions() {
    // Add any batch action initializations here
}

function viewBatch(batchId) {
    currentBatchId = batchId;
    const modal = new bootstrap.Modal(document.getElementById('batchDetailsModal'));
    const content = document.getElementById('batchDetailsContent');
    
    // Show loading state
    content.innerHTML = '<div class="text-center py-4"><i class="fas fa-spinner fa-spin fa-2x"></i><p class="mt-2">Loading batch details...</p></div>';
    modal.show();
    
    // Fetch batch details via AJAX
    fetch(`/pharmacist/api/batch/${batchId}`)
        .then(response => response.json())
        .then(batch => {
            displayBatchDetails(batch);
        })
        .catch(error => {
            console.error('Error fetching batch:', error);
            content.innerHTML = '<div class="alert alert-danger">Failed to load batch details</div>';
        });
}

function displayBatchDetails(batch) {
    const content = document.getElementById('batchDetailsContent');
    
    const expiryDate = batch.expiry_date ? new Date(batch.expiry_date).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric'
    }) : 'No expiry';
    
    const createdDate = batch.created_at ? new Date(batch.created_at).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric'
    }) : 'N/A';
    
    let statusClass = 'valid';
    let statusText = 'Valid';
    
    if (batch.status === 'EXPIRED') {
        statusClass = 'expired';
        statusText = 'Expired';
    } else if (batch.status === 'NEAR_EXPIRY') {
        statusClass = 'near';
        statusText = 'Near Expiry';
    }
    
    content.innerHTML = `
        <div class="batch-details">
            <table class="table table-sm table-borderless">
                <tr>
                    <td><strong>Medicine:</strong></td>
                    <td>${escapeHtml(batch.medicine_name)}</td>
                </tr>
                <tr>
                    <td><strong>Batch Number:</strong></td>
                    <td class="batch-number">${escapeHtml(batch.batch_number || 'N/A')}</td>
                </tr>
                <tr>
                    <td><strong>Quantity:</strong></td>
                    <td>${batch.quantity} units</td>
                </tr>
                <tr>
                    <td><strong>Price per Unit:</strong></td>
                    <td>₹${parseFloat(batch.price || 0).toFixed(2)}</td>
                </tr>
                <tr>
                    <td><strong>Expiry Date:</strong></td>
                    <td class="text-${statusClass}">${expiryDate}</td>
                </tr>
                <tr>
                    <td><strong>Days Left:</strong></td>
                    <td class="text-${statusClass}">
                        ${batch.days_to_expiry !== undefined ? batch.days_to_expiry : 'N/A'} days
                        ${batch.days_to_expiry < 0 ? ' (Expired)' : ''}
                    </td>
                </tr>
                <tr>
                    <td><strong>Status:</strong></td>
                    <td><span class="status-badge status-${statusClass}">${statusText}</span></td>
                </tr>
                ${batch.manufacturer ? `
                <tr>
                    <td><strong>Manufacturer:</strong></td>
                    <td>${escapeHtml(batch.manufacturer)}</td>
                </tr>
                ` : ''}
                ${batch.supplier_name ? `
                <tr>
                    <td><strong>Supplier:</strong></td>
                    <td>${escapeHtml(batch.supplier_name)}</td>
                </tr>
                ` : ''}
                <tr>
                    <td><strong>Added to System:</strong></td>
                    <td>${createdDate}</td>
                </tr>
                <tr>
                    <td><strong>Low Stock Threshold:</strong></td>
                    <td>${batch.low_stock_threshold || 10} units</td>
                </tr>
                <tr>
                    <td><strong>Reorder Quantity:</strong></td>
                    <td>${batch.reorder_quantity || 50} units</td>
                </tr>
            </table>
            
            ${batch.status === 'VALID' ? `
            <div class="alert alert-success mt-3">
                <i class="fas fa-check-circle me-2"></i>
                <strong>FIFO Status:</strong> This batch is valid and ready for use.
            </div>
            ` : batch.status === 'NEAR_EXPIRY' ? `
            <div class="alert alert-warning mt-3">
                <i class="fas fa-exclamation-triangle me-2"></i>
                <strong>FIFO Status:</strong> Use this batch first - expiring soon!
            </div>
            ` : `
            <div class="alert alert-danger mt-3">
                <i class="fas fa-times-circle me-2"></i>
                <strong>FIFO Status:</strong> This batch has expired and should be disposed.
            </div>
            `}
        </div>
    `;
}

function adjustBatch(batchId) {
    currentBatchId = batchId;
    const modal = new bootstrap.Modal(document.getElementById('adjustBatchModal'));
    const content = document.getElementById('adjustBatchContent');
    
    // Show loading state
    content.innerHTML = '<div class="text-center py-4"><i class="fas fa-spinner fa-spin fa-2x"></i><p class="mt-2">Loading batch details...</p></div>';
    modal.show();
    
    // Fetch batch details via AJAX
    fetch(`/pharmacist/api/batch/${batchId}`)
        .then(response => response.json())
        .then(batch => {
            displayAdjustBatchForm(batch);
        })
        .catch(error => {
            console.error('Error fetching batch:', error);
            content.innerHTML = '<div class="alert alert-danger">Failed to load batch details</div>';
        });
}

function displayAdjustBatchForm(batch) {
    const content = document.getElementById('adjustBatchContent');
    
    content.innerHTML = `
        <form id="adjustBatchForm" onsubmit="event.preventDefault(); saveBatchAdjustment();">
            <div class="mb-3">
                <label class="form-label">Medicine</label>
                <input type="text" class="form-control" value="${escapeHtml(batch.medicine_name)}" readonly>
            </div>
            
            <div class="mb-3">
                <label class="form-label">Batch Number</label>
                <input type="text" class="form-control" value="${escapeHtml(batch.batch_number || 'N/A')}" readonly>
            </div>
            
            <div class="mb-3">
                <label class="form-label">Current Quantity</label>
                <input type="text" class="form-control" value="${batch.quantity} units" readonly>
            </div>
            
            <div class="mb-3">
                <label class="form-label">Adjustment Type</label>
                <select class="form-select" id="adjustmentType" onchange="toggleAdjustmentFields()">
                    <option value="add">Add Stock</option>
                    <option value="remove">Remove Stock</option>
                    <option value="set">Set Exact Quantity</option>
                </select>
            </div>
            
            <div class="mb-3" id="adjustQuantityField">
                <label class="form-label">Quantity</label>
                <input type="number" class="form-control" id="adjustQuantity" min="1" value="1">
            </div>
            
            <div class="mb-3" id="adjustSetField" style="display: none;">
                <label class="form-label">New Quantity</label>
                <input type="number" class="form-control" id="adjustNewQuantity" min="0" value="${batch.quantity}">
            </div>
            
            <div class="mb-3">
                <label class="form-label">Reason for Adjustment</label>
                <select class="form-select" id="adjustReason">
                    <option value="">Select a reason</option>
                    <option value="New Stock">New Stock Received</option>
                    <option value="Damaged Goods">Damaged Goods</option>
                    <option value="Return to Supplier">Return to Supplier</option>
                    <option value="Inventory Correction">Inventory Correction</option>
                    <option value="Sold">Sold</option>
                    <option value="Expired">Expired - Disposed</option>
                </select>
            </div>
            
            <div class="mb-3">
                <label class="form-label">Notes</label>
                <textarea class="form-control" id="adjustNotes" rows="2" placeholder="Add any additional notes..."></textarea>
            </div>
            
            <div class="modal-footer" style="padding: 20px 0 0 0;">
                <button type="button" class="btn-secondary" onclick="closeAdjustModal()">Cancel</button>
                <button type="submit" class="btn-primary">Save Adjustment</button>
            </div>
        </form>
    `;
}

function toggleAdjustmentFields() {
    const type = document.getElementById('adjustmentType').value;
    const quantityField = document.getElementById('adjustQuantityField');
    const setField = document.getElementById('adjustSetField');
    
    if (type === 'set') {
        quantityField.style.display = 'none';
        setField.style.display = 'block';
    } else {
        quantityField.style.display = 'block';
        setField.style.display = 'none';
    }
}

function saveBatchAdjustment() {
    const type = document.getElementById('adjustmentType').value;
    const reason = document.getElementById('adjustReason').value;
    const notes = document.getElementById('adjustNotes').value;
    
    let data = {
        type: type,
        reason: reason,
        notes: notes
    };
    
    if (type === 'set') {
        data.new_quantity = document.getElementById('adjustNewQuantity').value;
        if (!data.new_quantity || data.new_quantity < 0) {
            showToast('Please enter a valid quantity', 'warning');
            return;
        }
    } else {
        data.quantity = document.getElementById('adjustQuantity').value;
        if (!data.quantity || data.quantity < 1) {
            showToast('Please enter a valid quantity', 'warning');
            return;
        }
    }
    
    if (!reason) {
        showToast('Please select a reason for adjustment', 'warning');
        return;
    }
    
    showToast('Processing adjustment...', 'info');
    
    fetch(`/pharmacist/batch/${currentBatchId}/adjust`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast('Batch adjusted successfully', 'success');
            closeAdjustModal();
            setTimeout(() => location.reload(), 1500);
        } else {
            showToast(data.message || 'Failed to adjust batch', 'error');
        }
    })
    .catch(error => {
        console.error('Error adjusting batch:', error);
        showToast('Failed to adjust batch', 'error');
    });
}

function closeAdjustModal() {
    bootstrap.Modal.getInstance(document.getElementById('adjustBatchModal')).hide();
}

function disposeBatch(batchId, batchNumber) {
    showConfirmationDialog(
        'Dispose Batch',
        `Are you sure you want to dispose batch ${batchNumber}?\n\nThis will remove it from inventory permanently.`,
        () => {
            showToast('Processing disposal...', 'info');
            
            fetch(`/pharmacist/batch/${batchId}/dispose`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast(`Batch ${batchNumber} disposed successfully`, 'success');
                    setTimeout(() => location.reload(), 1500);
                } else {
                    showToast(data.message || 'Failed to dispose batch', 'error');
                }
            })
            .catch(error => {
                console.error('Error disposing batch:', error);
                showToast('Failed to dispose batch', 'error');
            });
        }
    );
}

function printBatchLabel(batchId) {
    showToast('Preparing batch label...', 'info');
    window.open(`/pharmacist/batch/${batchId}/label`, '_blank');
}

function useOldestBatch() {
    const medicineName = document.querySelector('.medicine-title h2')?.textContent;
    if (!medicineName) {
        showToast('No medicine selected', 'warning');
        return;
    }
    
    showToast('Applying FIFO (First In, First Out) priority...', 'info');
    
    fetch(`/pharmacist/batches/use-oldest?medicine=${encodeURIComponent(medicineName)}`, {
        method: 'POST'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast('Oldest batch marked for priority use', 'success');
        } else {
            showToast(data.message || 'Failed to apply FIFO', 'error');
        }
    })
    .catch(error => {
        console.error('Error applying FIFO:', error);
        showToast('Failed to apply FIFO', 'error');
    });
}

function disposeExpiredBatches() {
    const medicineName = document.querySelector('.medicine-title h2')?.textContent;
    if (!medicineName) {
        showToast('No medicine selected', 'warning');
        return;
    }
    
    showConfirmationDialog(
        'Dispose Expired Batches',
        'Are you sure you want to dispose ALL expired batches?\n\nThis action cannot be undone.',
        () => {
            showToast('Processing disposal...', 'info');
            
            fetch(`/pharmacist/batches/dispose-expired?medicine=${encodeURIComponent(medicineName)}`, {
                method: 'POST'
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast(`${data.count || 0} expired batches disposed successfully`, 'success');
                    setTimeout(() => location.reload(), 1500);
                } else {
                    showToast(data.message || 'Failed to dispose expired batches', 'error');
                }
            })
            .catch(error => {
                console.error('Error disposing expired batches:', error);
                showToast('Failed to dispose expired batches', 'error');
            });
        }
    );
}

function printBatchReport() {
    const medicineName = document.querySelector('.medicine-title h2')?.textContent;
    if (!medicineName) {
        showToast('No medicine selected', 'warning');
        return;
    }
    
    showToast('Generating batch report...', 'info');
    window.open(`/pharmacist/batches/report?medicine=${encodeURIComponent(medicineName)}`, '_blank');
}

// ===== HELPER FUNCTIONS =====
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===== INITIALIZATION =====
function initializeBatchCards() {
    // Add pulse animation to near-expiry batches
    const nearExpiryCards = document.querySelectorAll('.batch-near-expiry');
    nearExpiryCards.forEach(card => {
        card.style.animation = 'pulse 2s infinite';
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
                <button class="btn-danger" id="confirmActionBtn">Dispose</button>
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
            .confirmation-modal .btn-danger {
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
            .confirmation-modal .btn-danger {
                background: #F44336;
                color: white;
            }
            .confirmation-modal .btn-danger:hover {
                background: #D32F2F;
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

// ===== EXPORT FUNCTIONS =====
window.viewBatch = viewBatch;
window.adjustBatch = adjustBatch;
window.disposeBatch = disposeBatch;
window.printBatchLabel = printBatchLabel;
window.useOldestBatch = useOldestBatch;
window.disposeExpiredBatches = disposeExpiredBatches;
window.printBatchReport = printBatchReport;
window.saveBatchAdjustment = saveBatchAdjustment;
window.closeAdjustModal = closeAdjustModal;
window.toggleAdjustmentFields = toggleAdjustmentFields;