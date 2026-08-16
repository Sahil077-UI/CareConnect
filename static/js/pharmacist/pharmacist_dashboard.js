// Pharmacist Dashboard JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSidebar();
    updateTime();
    setInterval(updateTime, 1000);
    initializeAutoRefresh();
    initializeCharts();
    initializeSearch();
    initializeNotifications();
});

// ===== SIDEBAR FUNCTIONALITY =====
function initializeSidebar() {
    const sidebar = document.getElementById('sidebar');
    const menuToggle = document.getElementById('menuToggle');
    const sidebarClose = document.getElementById('sidebarClose');
    const overlay = document.getElementById('sidebarOverlay');

    if (menuToggle) {
        menuToggle.addEventListener('click', () => {
            sidebar.classList.add('show');
            overlay.classList.add('show');
            document.body.style.overflow = 'hidden';
        });
    }

    if (sidebarClose) {
        sidebarClose.addEventListener('click', closeSidebar);
    }

    if (overlay) {
        overlay.addEventListener('click', closeSidebar);
    }

    function closeSidebar() {
        sidebar.classList.remove('show');
        overlay.classList.remove('show');
        document.body.style.overflow = '';
    }

    // Close sidebar on window resize if in desktop mode
    window.addEventListener('resize', () => {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            overlay.classList.remove('show');
            document.body.style.overflow = '';
        }
    });
}

// ===== TIME UPDATE =====
function updateTime() {
    const timeElement = document.getElementById('currentTime');
    if (!timeElement) return;

    const now = new Date();
    const timeString = now.toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit' 
    });
    timeElement.textContent = ' | ' + timeString;
}

// ===== AUTO REFRESH =====
function initializeAutoRefresh() {
    // Auto-refresh dashboard every 5 minutes (300000 ms)
    setTimeout(function() {
        window.location.reload();
    }, 300000);
}

// ===== CHARTS INITIALIZATION =====
function initializeCharts() {
    initializeSalesChart();
    initializePrescriptionStatusChart();
    initializeInventoryChart();
    initializeMonthlyChart();
}

function initializeSalesChart() {
    const ctx = document.getElementById('salesChart')?.getContext('2d');
    if (!ctx) return;

    // Get data from the page
    let labels = [];
    let values = [];
    
    try {
        labels = JSON.parse(document.getElementById('salesLabels')?.textContent || '[]');
        values = JSON.parse(document.getElementById('salesValues')?.textContent || '[]');
    } catch (e) {
        console.error('Error parsing sales chart data:', e);
    }

    // Format labels for display
    const displayLabels = labels.map(date => {
        const d = new Date(date);
        return d.toLocaleDateString('en-US', { weekday: 'short' });
    });

    const salesChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: displayLabels,
            datasets: [{
                label: 'Sales (₹)',
                data: values,
                borderColor: '#1976D2',
                backgroundColor: 'rgba(25, 118, 210, 0.1)',
                borderWidth: 3,
                pointBackgroundColor: '#1976D2',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6,
                tension: 0.3,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#0A2942',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return '₹ ' + context.raw.toLocaleString();
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(0,0,0,0.05)'
                    },
                    ticks: {
                        callback: function(value) {
                            return '₹' + value.toLocaleString();
                        }
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });

    window.salesChart = salesChart;

    // Handle filter change
    const filter = document.getElementById('salesChartFilter');
    if (filter) {
        filter.addEventListener('change', function() {
            const days = parseInt(this.value);
            fetchSalesData(days);
        });
    }
}

function fetchSalesData(days) {
    fetch(`/pharmacist/api/sales-data?days=${days}`)
        .then(response => response.json())
        .then(data => {
            if (window.salesChart) {
                const displayLabels = data.labels.map(date => {
                    const d = new Date(date);
                    if (days <= 7) {
                        return d.toLocaleDateString('en-US', { weekday: 'short' });
                    } else if (days <= 30) {
                        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    } else {
                        return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                    }
                });
                
                window.salesChart.data.labels = displayLabels;
                window.salesChart.data.datasets[0].data = data.values;
                window.salesChart.update();
            }
        })
        .catch(error => {
            console.error('Error fetching sales data:', error);
            showToast('Failed to load sales data', 'error');
        });
}

function initializePrescriptionStatusChart() {
    const ctx = document.getElementById('prescriptionStatusChart')?.getContext('2d');
    if (!ctx) return;

    // Get status counts from hidden elements
    const dispensed = parseInt(document.getElementById('statusDispensed')?.textContent || '0');
    const processing = parseInt(document.getElementById('statusProcessing')?.textContent || '0');
    const pending = parseInt(document.getElementById('statusPending')?.textContent || '0');
    const cancelled = parseInt(document.getElementById('statusCancelled')?.textContent || '0');

    // Calculate total for percentages
    const total = dispensed + processing + pending + cancelled;
    
    // Use percentages for display
    const data = total > 0 
        ? [dispensed, processing, pending, cancelled]
        : [25, 25, 25, 25]; // Equal distribution for empty data

    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Dispensed', 'Processing', 'Pending', 'Cancelled'],
            datasets: [{
                data: data,
                backgroundColor: [
                    '#2E7D32',  // Success green
                    '#1976D2',  // Primary blue
                    '#FF9800',  // Warning orange
                    '#F44336'   // Danger red
                ],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        padding: 15,
                        font: {
                            size: 11
                        }
                    }
                },
                tooltip: {
                    backgroundColor: '#0A2942',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            const value = context.raw;
                            const percentage = total > 0 ? Math.round((value / total) * 100) : 25;
                            return context.label + ': ' + value + ' (' + percentage + '%)';
                        }
                    }
                }
            }
        }
    });
}

function initializeInventoryChart() {
    const ctx = document.getElementById('inventoryChart')?.getContext('2d');
    if (!ctx) return;

    // Get inventory category data
    let labels = [];
    let values = [];
    
    try {
        labels = JSON.parse(document.getElementById('categoryLabels')?.textContent || '[]');
        values = JSON.parse(document.getElementById('categoryValues')?.textContent || '[]');
    } catch (e) {
        console.error('Error parsing inventory chart data:', e);
    }

    // If no data, use default
    if (labels.length === 0) {
        labels = ['Antibiotics', 'Pain Relief', 'Cardiac', 'Diabetes', 'Vitamins', 'Others'];
        values = [0, 0, 0, 0, 0, 0];
    }

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Stock Count',
                data: values,
                backgroundColor: [
                    'rgba(25, 118, 210, 0.8)',
                    'rgba(66, 165, 245, 0.8)',
                    'rgba(100, 181, 246, 0.8)',
                    'rgba(144, 202, 249, 0.8)',
                    'rgba(187, 222, 251, 0.8)',
                    'rgba(227, 242, 253, 0.8)'
                ],
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#0A2942',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    padding: 12,
                    cornerRadius: 8
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(0,0,0,0.05)'
                    },
                    ticks: {
                        stepSize: 1
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

function initializeMonthlyChart() {
    const ctx = document.getElementById('monthlyChart')?.getContext('2d');
    if (!ctx) return;

    // Get monthly data
    let labels = [];
    let prescriptions = [];
    let revenue = [];
    
    try {
        labels = JSON.parse(document.getElementById('monthlyLabels')?.textContent || '[]');
        prescriptions = JSON.parse(document.getElementById('monthlyPrescriptions')?.textContent || '[]');
        revenue = JSON.parse(document.getElementById('monthlyRevenue')?.textContent || '[]');
    } catch (e) {
        console.error('Error parsing monthly chart data:', e);
    }

    // If no data, use defaults
    if (labels.length === 0) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
        labels = months;
        prescriptions = [0, 0, 0, 0, 0, 0];
        revenue = [0, 0, 0, 0, 0, 0];
    }

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Prescriptions',
                    data: prescriptions,
                    borderColor: '#1976D2',
                    backgroundColor: 'rgba(25, 118, 210, 0.1)',
                    yAxisID: 'y',
                    tension: 0.3,
                    fill: false
                },
                {
                    label: 'Revenue (₹k)',
                    data: revenue,
                    borderColor: '#2E7D32',
                    backgroundColor: 'rgba(46, 125, 50, 0.1)',
                    yAxisID: 'y1',
                    tension: 0.3,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    backgroundColor: '#0A2942',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            if (context.dataset.label === 'Revenue (₹k)') {
                                return context.dataset.label + ': ₹' + context.raw + 'k';
                            }
                            return context.dataset.label + ': ' + context.raw;
                        }
                    }
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    grid: {
                        color: 'rgba(0,0,0,0.05)'
                    },
                    title: {
                        display: true,
                        text: 'Prescriptions'
                    },
                    ticks: {
                        stepSize: 1
                    }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    grid: {
                        drawOnChartArea: false
                    },
                    title: {
                        display: true,
                        text: 'Revenue (₹k)'
                    },
                    ticks: {
                        callback: function(value) {
                            return '₹' + value + 'k';
                        }
                    }
                }
            }
        }
    });
}

// ===== NOTIFICATION HANDLER =====
function initializeNotifications() {
    const notificationBtn = document.getElementById('notificationBtn');
    if (!notificationBtn) return;

    notificationBtn.addEventListener('click', function() {
        const badge = this.querySelector('.notification-badge');
        if (badge) {
            showToast('You have ' + badge.textContent + ' alerts', 'info');
        } else {
            showToast('No new notifications', 'success');
        }
    });
}

// ===== SEARCH FUNCTIONALITY =====
function initializeSearch() {
    const searchInput = document.querySelector('.header-search input');
    if (!searchInput) return;

    let searchTimeout;

    searchInput.addEventListener('input', function(e) {
        clearTimeout(searchTimeout);
        const query = this.value.trim();
        
        if (query.length < 2) return;

        searchTimeout = setTimeout(() => {
            searchMedicines(query);
        }, 500);
    });

    searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            const query = this.value.trim();
            if (query) {
                searchMedicines(query);
            }
        }
    });
}

function searchMedicines(query) {
    showToast(`Searching for "${query}"...`, 'info');
    
    fetch(`/pharmacist/search-medicines?q=${encodeURIComponent(query)}`)
        .then(response => response.json())
        .then(data => {
            if (data.length > 0) {
                showToast(`Found ${data.length} medicines`, 'success');
                // You can redirect to inventory page with search results
                setTimeout(() => {
                    window.location.href = `/pharmacist/inventory?search=${encodeURIComponent(query)}`;
                }, 1000);
            } else {
                showToast('No medicines found', 'info');
            }
        })
        .catch(error => {
            console.error('Search error:', error);
            showToast('Error performing search', 'error');
        });
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Remove existing toast
    const existingToast = document.querySelector('.pharmacist-toast');
    if (existingToast) {
        existingToast.remove();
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
window.searchMedicines = searchMedicines;
window.showToast = showToast;