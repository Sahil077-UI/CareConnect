// Bills Management JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFilters();
    initializeFlashMessages();
});

let currentBillId = null;

// ===== PAYMENT MODAL =====
function showPaymentModal(billId) {
    currentBillId = billId;
    const modal = new bootstrap.Modal(document.getElementById('paymentModal'));
    const content = document.getElementById('paymentModalContent');
    
    // In production, fetch bill details via AJAX
    content.innerHTML = getPaymentForm(billId);
    modal.show();
}

function getPaymentForm(billId) {
    // Sample data - in production, this would come from API
    return `
        <form onsubmit="event.preventDefault(); processPayment(${billId});">
            <div class="bill-details">
                <div class="bill-detail-item">
                    <span class="detail-label">Bill Number</span>
                    <span class="detail-value">BILL-2024-00${billId}</span>
                </div>
                <div class="bill-detail-item">
                    <span class="detail-label">Patient Name</span>
                    <span class="detail-value">John Doe</span>
                </div>
                <div class="bill-detail-item">
                    <span class="detail-label">Total Amount</span>
                    <span class="detail-value amount">₹1,250.00</span>
                </div>
            </div>
            
            <div class="form-group">
                <label class="required">Payment Method</label>
                <select class="form-select" name="payment_method" required>
                    <option value="Cash" selected>Cash</option>
                    <option value="Card">Card</option>
                    <option value="UPI">UPI</option>
                    <option value="Online">Online Transfer</option>
                </select>
            </div>
            
            <div class="form-group">
                <label>Payment Reference (Optional)</label>
                <input type="text" class="form-control" placeholder="Transaction ID / Reference number">
            </div>
            
            <div class="alert alert-success">
                <i class="fas fa-check-circle me-2"></i>
                Marking as paid will update inventory and close this bill.
            </div>
            
            <div class="modal-footer" style="padding: 20px 0 0 0;">
                <button type="button" class="btn-secondary" onclick="closePaymentModal()">Cancel</button>
                <button type="submit" class="btn-success">Confirm Payment</button>
            </div>
        </form>
    `;
}

function processPayment(billId) {
    showToast('Processing payment...', 'info');
    
    setTimeout(() => {
        showToast('Payment recorded successfully', 'success');
        closePaymentModal();
        setTimeout(() => {
            location.reload();
        }, 1500);
    }, 2000);
}

function closePaymentModal() {
    bootstrap.Modal.getInstance(document.getElementById('paymentModal')).hide();
}

// ===== CANCEL BILL =====
function cancelBill(billId) {
    showConfirmationDialog(
        'Cancel Bill',
        'Are you sure you want to cancel this bill? This action cannot be undone.',
        () => {
            showToast('Bill cancelled successfully', 'success');
            setTimeout(() => {
                location.reload();
            }, 1500);
        }
    );
}

// ===== FILTER FUNCTIONALITY =====
function initializeFilters() {
    const filterForm = document.querySelector('.filter-form');
    if (!filterForm) return;
    
    filterForm.addEventListener('submit', function(e) {
        // Form will submit normally
        showToast('Applying filters...', 'info');
    });
}

// ===== EXPORT FUNCTIONS =====
function exportBills() {
    showToast('Generating export...', 'info');
    setTimeout(() => {
        showToast('Bills exported successfully', 'success');
    }, 2000);
}

function printBills() {
    showToast('Preparing print view...', 'info');
    setTimeout(() => {
        window.print();
        showToast('Print dialog opened', 'success');
    }, 1000);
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
                <button class="btn-danger" onclick="handleConfirm()">Cancel Bill</button>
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
                border-radius: var(--radius-lg);
                width: 90%;
                max-width: 400px;
                overflow: hidden;
                animation: slideUp 0.3s ease;
            }
            .confirmation-modal .modal-header {
                padding: 20px 24px;
                background: #F8FAFD;
                border-bottom: 1px solid var(--border-color);
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .confirmation-modal .modal-header h3 {
                font-size: 1.1rem;
                font-weight: 600;
                color: var(--text-primary);
            }
            .confirmation-modal .modal-close {
                background: none;
                border: none;
                font-size: 1.2rem;
                cursor: pointer;
                color: var(--text-light);
            }
            .confirmation-modal .modal-body {
                padding: 24px;
            }
            .confirmation-modal .modal-footer {
                padding: 20px 24px;
                border-top: 1px solid var(--border-color);
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .confirmation-modal .btn-secondary,
            .confirmation-modal .btn-danger {
                padding: 10px 20px;
                border-radius: var(--radius-md);
                font-size: 0.9rem;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.3s ease;
                border: none;
            }
            .confirmation-modal .btn-secondary {
                background: #F8FAFD;
                color: var(--text-secondary);
                border: 1px solid var(--border-color);
            }
            .confirmation-modal .btn-secondary:hover {
                background: #E9ECF0;
            }
            .confirmation-modal .btn-danger {
                background: var(--danger);
                color: white;
            }
            .confirmation-modal .btn-danger:hover {
                background: #d32f2f;
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes slideUp {
                from {
                    transform: translateY(20px);
                    opacity: 0;
                }
                to {
                    transform: translateY(0);
                    opacity: 1;
                }
            }
        `;
        document.head.appendChild(style);
    }

    document.body.appendChild(modal);

    window.handleConfirm = function() {
        if (onConfirm) onConfirm();
        modal.remove();
        delete window.handleConfirm;
    };
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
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

// Add this function to your bills.js file

function emailBill(billId) {
    showToast('Opening email client...', 'info');
    
    // In production, this would open an email modal or redirect to email page
    setTimeout(() => {
        showToast('Email feature coming soon', 'warning');
    }, 1000);
}

// ===== PRINT STYLES =====
const printStyles = document.createElement('style');
printStyles.textContent = `
    @media print {
        .sidebar, .main-header, .breadcrumb, .page-header .header-actions,
        .filter-card, .summary-actions, .action-buttons, .btn-icon,
        .flash-container, .btn-primary, .btn-secondary, .btn-outline {
            display: none !important;
        }
        
        .main-content {
            margin-left: 0 !important;
            width: 100% !important;
        }
        
        .bills-table {
            font-size: 10pt;
        }
        
        .status-badge {
            border: 1px solid #000 !important;
            color: #000 !important;
            background: transparent !important;
        }
        
        .bill-row[data-status="paid"] {
            border-left: 2px solid #000 !important;
        }
    }
`;
document.head.appendChild(printStyles);

// ===== EXPORT FUNCTIONS =====
window.showPaymentModal = showPaymentModal;
window.closePaymentModal = closePaymentModal;
window.processPayment = processPayment;
window.cancelBill = cancelBill;
window.exportBills = exportBills;
window.printBills = printBills;