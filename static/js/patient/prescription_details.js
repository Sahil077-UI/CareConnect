// Prescription Details JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Any initialization code
});

// ===== DOWNLOAD PRESCRIPTION =====
function downloadPrescription() {
    // In production, this would trigger a PDF download
    showToast('Preparing prescription for download...', 'info');
    
    // Simulate download after 1.5 seconds
    setTimeout(() => {
        showToast('Prescription downloaded successfully', 'success');
    }, 1500);
}

// ===== PRINT PRESCRIPTION =====
function printPrescription() {
    window.print();
}

// ===== ORDER MEDICINES =====
function orderMedicines(prescriptionId) {
    // Redirect to order page
    window.location.href = `/patient/order-medicine/${prescriptionId}`;
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Check if toast function exists from dashboard
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    // Fallback toast implementation
    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;
    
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
            .toast-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 20px;
                background: #1A2E35;
                color: white;
                border-radius: 8px;
                display: flex;
                align-items: center;
                gap: 10px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 9999;
                animation: slideInRight 0.3s ease;
                max-width: 300px;
            }
            .toast-success {
                background: #4CAF50;
            }
            .toast-error {
                background: #F44336;
            }
            .toast-warning {
                background: #FF9800;
            }
            .toast-info {
                background: #2196F3;
            }
            @keyframes slideInRight {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
            @keyframes slideOutRight {
                from {
                    transform: translateX(0);
                    opacity: 1;
                }
                to {
                    transform: translateX(100%);
                    opacity: 0;
                }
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
window.downloadPrescription = downloadPrescription;
window.printPrescription = printPrescription;
window.orderMedicines = orderMedicines;