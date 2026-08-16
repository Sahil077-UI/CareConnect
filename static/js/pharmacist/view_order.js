// ===== VIEW ORDER JAVASCRIPT =====

document.addEventListener('DOMContentLoaded', function() {
    initializeViewOrder();
});

function initializeViewOrder() {
    // Add print functionality
    addPrintButton();
    
    // Initialize tooltips
    initializeTooltips();
    
    // Add animation to status banner
    animateStatusBanner();
    
    // Add hover effects to table rows
    initializeTableHover();
    
    // Add copy functionality for order ID
    initializeCopyOrderId();
}

function addPrintButton() {
    const actionButtons = document.querySelector('.action-buttons');
    if (!actionButtons) return;
    
    const printButton = document.createElement('button');
    printButton.className = 'btn-action btn-secondary';
    printButton.innerHTML = '<i class="fas fa-print"></i> Print Details';
    printButton.onclick = printOrderDetails;
    
    // Insert before the last button
    const backButton = actionButtons.querySelector('.btn-secondary:last-child');
    if (backButton) {
        actionButtons.insertBefore(printButton, backButton);
    } else {
        actionButtons.appendChild(printButton);
    }
}

function printOrderDetails() {
    const printContent = document.querySelector('.order-view-container').cloneNode(true);
    
    // Remove action buttons from print
    const actionButtons = printContent.querySelector('.action-buttons');
    if (actionButtons) {
        actionButtons.remove();
    }
    
    // Create print window
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
            <head>
                <title>Order Details - Print</title>
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                <style>
                    body {
                        font-family: 'Inter', sans-serif;
                        padding: 40px;
                        color: #1E3A5F;
                    }
                    .print-header {
                        text-align: center;
                        margin-bottom: 30px;
                        padding-bottom: 20px;
                        border-bottom: 2px solid #1976D2;
                    }
                    .print-header h1 {
                        color: #1976D2;
                        margin-bottom: 5px;
                    }
                    .print-header p {
                        color: #546E7A;
                    }
                    ${document.querySelector('style')?.innerHTML || ''}
                </style>
            </head>
            <body>
                <div class="print-header">
                    <h1>CareConnect Hospital</h1>
                    <p>Pharmacy Department</p>
                </div>
                ${printContent.outerHTML}
            </body>
        </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    
    // Print after a short delay to ensure styles are loaded
    setTimeout(() => {
        printWindow.print();
    }, 500);
}

function initializeTooltips() {
    // Add tooltips to medicine rows
    const medicineRows = document.querySelectorAll('.medicines-table tbody tr');
    medicineRows.forEach(row => {
        const statusBadge = row.querySelector('.badge');
        if (statusBadge) {
            const status = statusBadge.textContent.trim().toLowerCase();
            let tooltipText = '';
            
            switch(status) {
                case 'dispensed':
                    tooltipText = 'All prescribed quantity has been dispensed';
                    break;
                case 'partial':
                    tooltipText = 'Partially dispensed, remaining quantity pending';
                    break;
                case 'pending':
                    tooltipText = 'No medicines dispensed yet';
                    break;
            }
            
            if (tooltipText) {
                statusBadge.setAttribute('title', tooltipText);
            }
        }
    });
}

function animateStatusBanner() {
    const banner = document.querySelector('.status-banner');
    if (!banner) return;
    
    // Add pulse animation to status icon
    const icon = banner.querySelector('.status-icon');
    if (icon) {
        setInterval(() => {
            icon.style.transform = 'scale(1.1)';
            setTimeout(() => {
                icon.style.transform = 'scale(1)';
            }, 200);
        }, 3000);
    }
}

function initializeTableHover() {
    const tableRows = document.querySelectorAll('.medicines-table tbody tr');
    tableRows.forEach(row => {
        row.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#F0F7FF';
            this.style.transition = 'background-color 0.3s ease';
        });
        
        row.addEventListener('mouseleave', function() {
            if (this.classList.contains('row-dispensed')) {
                this.style.backgroundColor = 'rgba(46, 125, 50, 0.05)';
            } else if (this.classList.contains('row-partial')) {
                this.style.backgroundColor = 'rgba(255, 152, 0, 0.05)';
            } else {
                this.style.backgroundColor = '';
            }
        });
    });
}

function initializeCopyOrderId() {
    const orderHeader = document.querySelector('.page-header h1');
    if (!orderHeader) return;
    
    // Extract order number
    const orderText = orderHeader.textContent;
    const orderMatch = orderText.match(/#(\d+)/);
    if (!orderMatch) return;
    
    const orderId = orderMatch[1];
    
    // Create copy button
    const copyButton = document.createElement('button');
    copyButton.className = 'btn-copy-id';
    copyButton.innerHTML = '<i class="fas fa-copy"></i>';
    copyButton.setAttribute('title', 'Copy Order ID');
    
    // Style the button
    Object.assign(copyButton.style, {
        marginLeft: '10px',
        padding: '4px 8px',
        background: 'rgba(25, 118, 210, 0.1)',
        border: '1px solid var(--border-color)',
        borderRadius: '4px',
        color: 'var(--primary)',
        cursor: 'pointer',
        fontSize: '0.9rem',
        transition: 'all 0.3s ease'
    });
    
    copyButton.addEventListener('mouseenter', function() {
        this.style.background = 'var(--primary)';
        this.style.color = 'white';
    });
    
    copyButton.addEventListener('mouseleave', function() {
        this.style.background = 'rgba(25, 118, 210, 0.1)';
        this.style.color = 'var(--primary)';
    });
    
    copyButton.addEventListener('click', function() {
        navigator.clipboard.writeText(orderId).then(() => {
            showNotification('Order ID copied to clipboard!', 'success');
        }).catch(() => {
            showNotification('Failed to copy Order ID', 'error');
        });
    });
    
    // Add button to header
    orderHeader.appendChild(copyButton);
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    
    let icon = 'info-circle';
    if (type === 'success') icon = 'check-circle';
    if (type === 'error') icon = 'times-circle';
    
    notification.innerHTML = `
        <i class="fas fa-${icon}"></i>
        <span>${message}</span>
    `;
    
    Object.assign(notification.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        padding: '12px 20px',
        background: type === 'success' ? 'var(--success)' : 
                   type === 'error' ? 'var(--danger)' : 'var(--primary)',
        color: 'white',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-lg)',
        zIndex: '9999',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        animation: 'slideIn 0.3s ease'
    });
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 3000);
}

// Add smooth scroll to top when navigating back
document.querySelectorAll('.btn-secondary').forEach(btn => {
    btn.addEventListener('click', function(e) {
        if (this.getAttribute('href')?.includes('order_management')) {
            e.preventDefault();
            document.body.style.opacity = '0.5';
            setTimeout(() => {
                window.location.href = this.href;
            }, 300);
        }
    });
});

// Initialize any charts or analytics if needed
function initializeOrderAnalytics() {
    // Add any future analytics or charts here
}

// Auto-refresh order status every 30 seconds (optional)
let refreshInterval;

function startAutoRefresh() {
    const orderId = window.location.pathname.match(/\/view-order\/(\d+)/)?.[1];
    if (!orderId) return;
    
    refreshInterval = setInterval(() => {
        fetch(`/pharmacist/api/order-status/${orderId}`)
            .then(response => response.json())
            .then(data => {
                if (data.status_changed) {
                    location.reload();
                }
            })
            .catch(error => console.error('Error checking order status:', error));
    }, 30000); // Check every 30 seconds
}

// Uncomment to enable auto-refresh
// startAutoRefresh();

// Clean up interval on page unload
window.addEventListener('beforeunload', function() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
    }
});