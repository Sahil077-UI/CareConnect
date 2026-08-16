// Expiry Alerts JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeFilters();
    initializeSearch();
    initializeSort();
    initializeFlashMessages();
    highlightCritical();
});

// ===== FILTER FUNCTIONALITY =====
function initializeFilters() {
    const filterChips = document.querySelectorAll('.filter-chip');
    const alertCards = document.querySelectorAll('.alert-card');
    
    filterChips.forEach(chip => {
        chip.addEventListener('click', function() {
            // Update active chip
            filterChips.forEach(c => c.classList.remove('active'));
            this.classList.add('active');
            
            applyFilters();
        });
    });
    
    function applyFilters() {
        const activeFilter = document.querySelector('.filter-chip.active')?.getAttribute('data-filter') || 'all';
        
        alertCards.forEach(card => {
            const level = card.getAttribute('data-level');
            
            let showCard = true;
            
            if (activeFilter === 'expired' && level !== 'EXPIRED') showCard = false;
            if (activeFilter === 'critical' && level !== '7_DAYS') showCard = false;
            if (activeFilter === 'warning' && !['15_DAYS', '30_DAYS'].includes(level)) showCard = false;
            
            card.style.display = showCard ? 'block' : 'none';
        });
    }
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.getElementById('searchAlerts');
    if (!searchInput) return;
    
    const alertCards = document.querySelectorAll('.alert-card');
    
    searchInput.addEventListener('keyup', function() {
        const searchTerm = this.value.toLowerCase();
        
        alertCards.forEach(card => {
            const name = card.getAttribute('data-name');
            const batch = card.getAttribute('data-batch');
            
            if (name.includes(searchTerm) || batch.includes(searchTerm)) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    });
}

// ===== SORT FUNCTIONALITY =====
function initializeSort() {
    const sortSelect = document.getElementById('sortFilter');
    if (!sortSelect) return;
    
    const timelineContainer = document.querySelector('.timeline-container');
    const timelineItems = document.querySelectorAll('.timeline-item');
    
    sortSelect.addEventListener('change', function() {
        const sortBy = this.value;
        const itemsArray = Array.from(timelineItems);
        
        itemsArray.sort((a, b) => {
            const aName = a.querySelector('.medicine-name')?.textContent || '';
            const bName = b.querySelector('.medicine-name')?.textContent || '';
            
            const aDate = a.querySelector('.expiry-date')?.textContent || '';
            const bDate = b.querySelector('.expiry-date')?.textContent || '';
            
            const aDays = parseInt(a.querySelector('.days-badge')?.textContent || '0');
            const bDays = parseInt(b.querySelector('.days-badge')?.textContent || '0');
            
            if (sortBy === 'name') {
                return aName.localeCompare(bName);
            } else if (sortBy === 'expiry') {
                return new Date(aDate) - new Date(bDate);
            } else {
                return aDays - bDays;
            }
        });
        
        // Reorder DOM
        itemsArray.forEach(item => {
            timelineContainer.appendChild(item);
        });
    });
}

// ===== HIGHLIGHT CRITICAL ALERTS =====
function highlightCritical() {
    const criticalCards = document.querySelectorAll('.alert-card[data-level="EXPIRED"], .alert-card[data-level="7_DAYS"]');
    
    criticalCards.forEach(card => {
        card.classList.add('pulse');
    });
}

// ===== EXPORT FUNCTIONS =====
function exportExpiryReport() {
    showToast('Generating expiry report...', 'info');
    // In production, this would make an API call
    setTimeout(() => {
        showToast('Report generated successfully', 'success');
    }, 1500);
}

function printExpiryReport() {
    window.print();
}

// ===== BULK DISPOSE =====
function bulkDisposeExpired() {
    const notes = document.getElementById('bulkDisposalNotes')?.value || '';
    const generateReport = document.getElementById('generateBulkReport')?.checked || false;
    
    showConfirmationDialog(
        'Bulk Dispose',
        'This will dispose ALL expired medicines. Are you sure?',
        () => {
            showToast('Processing bulk disposal...', 'info');
            
            setTimeout(() => {
                showToast('All expired medicines have been disposed', 'success');
                
                const modal = bootstrap.Modal.getInstance(document.getElementById('bulkDisposeModal'));
                if (modal) modal.hide();
                
                setTimeout(() => {
                    window.location.reload();
                }, 1500);
            }, 2000);
        }
    );
}

// ===== APPLY PRIORITY SALE =====
function applyPrioritySale(medicineName, index) {
    const discount = document.getElementById(`discountPercent${index}`)?.value || 10;
    
    showToast(`Priority sale applied for ${medicineName} with ${discount}% discount`, 'success');
    
    const modal = bootstrap.Modal.getInstance(document.getElementById(`markModal${index}`));
    if (modal) modal.hide();
}

// ===== QUICK ACTION FUNCTIONS =====
function moveToFront(medicineName) {
    showToast(`${medicineName} moved to front shelf (FIFO)`, 'info');
}

function createDiscount(medicineName) {
    const discount = prompt(`Enter discount percentage for ${medicineName}:`, "10");
    if (discount) {
        showToast(`${discount}% discount applied to ${medicineName}`, 'success');
    }
}

function notifyDoctor(medicineName) {
    showToast(`Doctor notified about ${medicineName} nearing expiry`, 'info');
}

function printExpiryLabel(medicineName, batchNumber) {
    showToast(`Printing label for ${medicineName}${batchNumber ? ' (Batch: ' + batchNumber + ')' : ''}`, 'info');
}

function checkFutureExpiry() {
    const days = prompt("Check expiry for how many days in future?", "60");
    if (days) {
        showToast(`Checking expiry for next ${days} days...`, 'info');
    }
}

function generateExpiryPlan() {
    showToast('Generating expiry management action plan...', 'info');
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
                <button class="btn-danger" onclick="handleConfirm()">Confirm</button>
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
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(244, 67, 54, 0.3);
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
window.exportExpiryReport = exportExpiryReport;
window.printExpiryReport = printExpiryReport;
window.bulkDisposeExpired = bulkDisposeExpired;
window.applyPrioritySale = applyPrioritySale;
window.moveToFront = moveToFront;
window.createDiscount = createDiscount;
window.notifyDoctor = notifyDoctor;
window.printExpiryLabel = printExpiryLabel;
window.checkFutureExpiry = checkFutureExpiry;
window.generateExpiryPlan = generateExpiryPlan;