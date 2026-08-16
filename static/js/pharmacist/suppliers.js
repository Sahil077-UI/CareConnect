// Suppliers Management JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSearch();
    initializeFlashMessages();
    initializeDropdowns();
});

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.getElementById('searchSuppliers');
    if (!searchInput) return;

    const supplierCards = document.querySelectorAll('.supplier-card');
    const noResults = document.getElementById('noResults');

    searchInput.addEventListener('keyup', function() {
        const searchTerm = this.value.toLowerCase().trim();
        let visibleCount = 0;

        supplierCards.forEach(card => {
            const name = card.dataset.name || '';
            const email = card.dataset.email || '';
            const phone = card.dataset.phone || '';
            
            const matches = name.includes(searchTerm) || 
                           email.includes(searchTerm) || 
                           phone.includes(searchTerm);
            
            card.style.display = matches ? 'block' : 'none';
            if (matches) visibleCount++;
        });

        // Show/hide no results message
        if (noResults) {
            noResults.style.display = visibleCount === 0 && searchTerm !== '' ? 'block' : 'none';
        }
    });
}

// ===== SUPPLIER ACTIONS =====
function viewSupplier(supplierId) {
    const modal = new bootstrap.Modal(document.getElementById('viewSupplierModal'));
    
    // Fetch supplier details via AJAX
    fetch(`/pharmacist/api/supplier/${supplierId}`)
        .then(response => response.json())
        .then(supplier => {
            const content = document.getElementById('viewSupplierContent');
            
            const createdDate = supplier.created_at ? new Date(supplier.created_at).toLocaleDateString('en-IN', {
                day: '2-digit', month: 'short', year: 'numeric'
            }) : 'N/A';
            
            const lastOrder = supplier.last_order ? new Date(supplier.last_order).toLocaleDateString('en-IN', {
                day: '2-digit', month: 'short', year: 'numeric'
            }) : 'Never';
            
            content.innerHTML = `
                <div class="supplier-details">
                    <div class="supplier-detail-item">
                        <div class="detail-label">Company Name</div>
                        <div class="detail-value">${escapeHtml(supplier.name)}</div>
                    </div>
                    
                    ${supplier.contact_person ? `
                    <div class="supplier-detail-item">
                        <div class="detail-label">Contact Person</div>
                        <div class="detail-value">${escapeHtml(supplier.contact_person)}</div>
                    </div>
                    ` : ''}
                    
                    <div class="supplier-detail-item">
                        <div class="detail-label">Email</div>
                        <div class="detail-value">
                            ${supplier.email ? `<a href="mailto:${supplier.email}">${escapeHtml(supplier.email)}</a>` : '<span class="text-muted">Not provided</span>'}
                        </div>
                    </div>
                    
                    <div class="supplier-detail-item">
                        <div class="detail-label">Phone</div>
                        <div class="detail-value">
                            ${supplier.phone ? `<a href="tel:${supplier.phone}">${escapeHtml(supplier.phone)}</a>` : '<span class="text-muted">Not provided</span>'}
                        </div>
                    </div>
                    
                    ${supplier.address ? `
                    <div class="supplier-detail-item">
                        <div class="detail-label">Address</div>
                        <div class="detail-value">${escapeHtml(supplier.address)}</div>
                    </div>
                    ` : ''}
                    
                    <div class="supplier-detail-item">
                        <div class="detail-label">Date Added</div>
                        <div class="detail-value">${createdDate}</div>
                    </div>
                    
                    <div class="supplier-detail-item">
                        <div class="detail-label">Statistics</div>
                        <div class="detail-value">
                            <span class="badge bg-primary me-2">${supplier.medicine_count || 0} medicines</span>
                            <span class="badge bg-success">${supplier.order_count || 0} orders</span>
                            <span class="badge bg-info">₹${(supplier.total_amount || 0).toFixed(2)} total</span>
                        </div>
                    </div>
                    
                    ${supplier.last_order ? `
                    <div class="supplier-detail-item">
                        <div class="detail-label">Last Order</div>
                        <div class="detail-value">${lastOrder}</div>
                    </div>
                    ` : ''}
                </div>
            `;
            
            window.currentSupplierId = supplierId;
            modal.show();
        })
        .catch(error => {
            console.error('Error fetching supplier:', error);
            showToast('Failed to load supplier details', 'error');
        });
}

function editSupplier(supplierId) {
    const modal = new bootstrap.Modal(document.getElementById('editSupplierModal'));
    
    // Fetch supplier details via AJAX
    fetch(`/pharmacist/api/supplier/${supplierId}`)
        .then(response => response.json())
        .then(supplier => {
            const content = document.getElementById('editSupplierContent');
            
            content.innerHTML = `
                <form id="editSupplierForm" action="/pharmacist/suppliers/update/${supplierId}" method="POST">
                    <div class="form-row">
                        <div class="form-group">
                            <label class="required">Company Name</label>
                            <input type="text" class="form-control" name="name" value="${escapeHtml(supplier.name)}" required>
                        </div>
                        <div class="form-group">
                            <label>Contact Person</label>
                            <input type="text" class="form-control" name="contact_person" value="${escapeHtml(supplier.contact_person || '')}">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label>Email</label>
                            <input type="email" class="form-control" name="email" value="${escapeHtml(supplier.email || '')}">
                        </div>
                        <div class="form-group">
                            <label>Phone</label>
                            <input type="text" class="form-control" name="phone" value="${escapeHtml(supplier.phone || '')}">
                        </div>
                    </div>

                    <div class="form-group">
                        <label>Address</label>
                        <textarea class="form-control" name="address" rows="3">${escapeHtml(supplier.address || '')}</textarea>
                    </div>

                    <div class="modal-footer" style="padding: 20px 0 0 0;">
                        <button type="button" class="btn-secondary" onclick="closeEditModal()">Cancel</button>
                        <button type="submit" class="btn-primary">Update Supplier</button>
                    </div>
                </form>
            `;
            
            window.currentSupplierId = supplierId;
            modal.show();
        })
        .catch(error => {
            console.error('Error fetching supplier:', error);
            showToast('Failed to load supplier details', 'error');
        });
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function editFromView() {
    bootstrap.Modal.getInstance(document.getElementById('viewSupplierModal')).hide();
    setTimeout(() => {
        if (window.currentSupplierId) {
            editSupplier(window.currentSupplierId);
        }
    }, 500);
}

function closeEditModal() {
    bootstrap.Modal.getInstance(document.getElementById('editSupplierModal')).hide();
}

function viewSupplierHistory(supplierId) {
    showToast('Loading order history...', 'info');
    window.location.href = `/pharmacist/purchase-orders?supplier=${supplierId}`;
}

// ===== DELETE CONFIRMATION =====
function confirmDelete(supplierId, supplierName) {
    showConfirmationDialog(
        'Delete Supplier',
        `Are you sure you want to delete "${supplierName}"?\n\nThis will also remove all associated purchase orders.`,
        () => {
            showToast('Deleting supplier...', 'info');
            
            fetch(`/pharmacist/suppliers/delete/${supplierId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast(`Supplier "${supplierName}" deleted successfully`, 'success');
                    
                    // Remove from DOM
                    const supplierCard = document.querySelector(`.supplier-card[data-id="${supplierId}"]`);
                    if (supplierCard) {
                        supplierCard.remove();
                    }
                    
                    // Check if any suppliers left
                    const remaining = document.querySelectorAll('.supplier-card').length;
                    if (remaining === 0) {
                        setTimeout(() => {
                            location.reload();
                        }, 1500);
                    }
                } else {
                    showToast(data.message || 'Failed to delete supplier', 'error');
                }
            })
            .catch(error => {
                console.error('Error deleting supplier:', error);
                showToast('Failed to delete supplier', 'error');
            });
        }
    );
}

// ===== EXPORT FUNCTIONS =====
function exportSuppliers() {
    showToast('Generating supplier list...', 'info');
    window.location.href = '/pharmacist/suppliers/export';
}

function printSupplierList() {
    window.print();
}

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm) {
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
                <button class="btn-danger" id="confirmDeleteBtn">Delete</button>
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
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    document.getElementById('confirmDeleteBtn').addEventListener('click', function() {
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

// ===== DROPDOWNS =====
function initializeDropdowns() {
    // Close dropdowns when clicking outside
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.dropdown')) {
            document.querySelectorAll('.dropdown-menu.show').forEach(menu => {
                menu.classList.remove('show');
            });
        }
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

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// ===== EXPORT FUNCTIONS =====
window.viewSupplier = viewSupplier;
window.editSupplier = editSupplier;
window.editFromView = editFromView;
window.closeEditModal = closeEditModal;
window.viewSupplierHistory = viewSupplierHistory;
window.confirmDelete = confirmDelete;
window.exportSuppliers = exportSuppliers;
window.printSupplierList = printSupplierList;