// Inventory History JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFilters();
    initializeSearch();
    initializeFlashMessages();
    highlightToday();
});

// ===== FILTER BY TYPE =====
function filterByType(type) {
    // Update active chip
    const filterChips = document.querySelectorAll('.filter-chip');
    filterChips.forEach(chip => chip.classList.remove('active'));
    event.target.closest('.filter-chip').classList.add('active');
    
    const timelineItems = document.querySelectorAll('.timeline-item');
    
    timelineItems.forEach(item => {
        const itemType = item.getAttribute('data-type');
        if (type === 'all' || itemType === type) {
            item.style.display = 'block';
        } else {
            item.style.display = 'none';
        }
    });
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.getElementById('searchTransactions');
    if (!searchInput) return;
    
    searchInput.addEventListener('keyup', function() {
        const searchTerm = this.value.toLowerCase();
        const timelineItems = document.querySelectorAll('.timeline-item');
        
        timelineItems.forEach(item => {
            const medicine = item.getAttribute('data-medicine');
            const reason = item.querySelector('.transaction-reason span')?.textContent.toLowerCase() || '';
            const user = item.querySelector('.detail span')?.textContent.toLowerCase() || '';
            
            if (medicine.includes(searchTerm) || reason.includes(searchTerm) || user.includes(searchTerm)) {
                item.style.display = 'block';
            } else {
                item.style.display = 'none';
            }
        });
    });
}

// ===== HIGHLIGHT TODAY'S TRANSACTIONS =====
function highlightToday() {
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const timelineItems = document.querySelectorAll('.timeline-item');
    
    timelineItems.forEach(item => {
        const dateElement = item.querySelector('.transaction-date');
        if (dateElement && dateElement.textContent.includes(today)) {
            item.style.backgroundColor = '#f8f9ff';
        }
    });
}

// ===== EXPORT FUNCTIONS =====
function exportTransactions() {
    const medicineId = document.getElementById('medicineFilter')?.value || '';
    const dateFrom = document.getElementById('dateFrom')?.value || '';
    const dateTo = document.getElementById('dateTo')?.value || '';
    
    showToast('Generating export...', 'info');
    
    let url = '/pharmacist/inventory/history/export';
    const params = [];
    
    if (medicineId) params.push(`medicine_id=${medicineId}`);
    if (dateFrom) params.push(`date_from=${dateFrom}`);
    if (dateTo) params.push(`date_to=${dateTo}`);
    
    if (params.length > 0) {
        url += '?' + params.join('&');
    }
    
    setTimeout(() => {
        showToast('Export completed successfully', 'success');
        // In production: window.location.href = url;
    }, 2000);
}

function printReport() {
    showToast('Preparing report...', 'info');
    setTimeout(() => {
        window.print();
        showToast('Print dialog opened', 'success');
    }, 1000);
}

function showStockChart() {
    showToast('Loading stock trend chart...', 'info');
    // In production: window.open('/pharmacist/inventory/history/chart', '_blank');
    setTimeout(() => {
        showToast('Chart would open in a new window', 'success');
    }, 1500);
}

function clearFilters() {
    window.location.href = window.location.pathname;
}

function generateAuditReport() {
    showToast('Generating audit report...', 'info');
    setTimeout(() => {
        showToast('Audit report generated', 'success');
        // In production: window.open('/pharmacist/inventory/history/audit', '_blank');
    }, 2000);
}

function showMonthlySummary() {
    showToast('Loading monthly summary...', 'info');
    setTimeout(() => {
        showToast('Monthly summary would be displayed', 'success');
        // In production: window.location.href = '/pharmacist/inventory/history/monthly';
    }, 1500);
}

function exportAllTransactions() {
    showConfirmationDialog(
        'Export All Data',
        'Export ALL transaction data? This may take a moment.',
        () => {
            showToast('Exporting complete transaction history...', 'info');
            setTimeout(() => {
                showToast('All data exported successfully', 'success');
                // In production: window.location.href = '/pharmacist/inventory/history/export/all';
            }, 3000);
        }
    );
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
                <button class="btn-primary" onclick="handleConfirm()">Export</button>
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
            .confirmation-modal .btn-primary {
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
            .confirmation-modal .btn-primary {
                background: var(--primary);
                color: white;
            }
            .confirmation-modal .btn-primary:hover {
                background: var(--primary-dark);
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

// ===== EXPORT FUNCTIONS =====
window.filterByType = filterByType;
window.exportTransactions = exportTransactions;
window.printReport = printReport;
window.showStockChart = showStockChart;
window.clearFilters = clearFilters;
window.generateAuditReport = generateAuditReport;
window.showMonthlySummary = showMonthlySummary;
window.exportAllTransactions = exportAllTransactions;