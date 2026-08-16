// Patient Dashboard JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeSidebar();
    initializeNotifications();
    initializeCharts();
    initializeDateTime();
    initializeEventListeners();
    initializeAppointmentActions();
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

    window.addEventListener('resize', () => {
        if (window.innerWidth > 768) {
            sidebar.classList.remove('show');
            overlay.classList.remove('show');
            document.body.style.overflow = '';
        }
    });
}

// ===== NOTIFICATIONS PANEL =====
function initializeNotifications() {
    const notificationBtn = document.getElementById('notificationBtn');
    const notificationsPanel = document.getElementById('notificationsPanel');

    if (notificationBtn && notificationsPanel) {
        notificationBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            notificationsPanel.classList.toggle('show');
        });

        document.addEventListener('click', (e) => {
            if (!notificationsPanel.contains(e.target) && !notificationBtn.contains(e.target)) {
                notificationsPanel.classList.remove('show');
            }
        });

        const markReadBtn = document.querySelector('.mark-read');
        if (markReadBtn) {
            markReadBtn.addEventListener('click', () => {
                markAllNotificationsRead();
            });
        }
    }
}

function markAllNotificationsRead() {
    fetch('/patient/notifications/mark-read', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            const notificationItems = document.querySelectorAll('.notification-item');
            notificationItems.forEach(item => {
                item.style.opacity = '0.5';
            });
            
            const badge = document.querySelector('.notification-badge');
            if (badge) {
                badge.style.display = 'none';
            }
            
            showToast('All notifications marked as read', 'success');
        }
    })
    .catch(error => {
        console.error('Error marking notifications as read:', error);
        showToast('Failed to mark notifications as read', 'error');
    });
}

// ===== CHARTS INITIALIZATION =====
let appointmentChart = null;
let statusChart = null;

function initializeCharts() {
    console.log('Initializing charts...');
    
    // Destroy existing appointment chart if it exists
    if (appointmentChart) {
        appointmentChart.destroy();
        appointmentChart = null;
    }
    
    // Destroy existing status chart if it exists
    if (statusChart) {
        statusChart.destroy();
        statusChart = null;
    }
    
    initializeAppointmentChart();
    initializeStatusChart();
    
    // Load data for default 7 days
    loadAppointmentTrends(7);
}

function initializeAppointmentChart() {
    const chartCanvas = document.getElementById('appointmentChart');
    if (!chartCanvas) {
        console.log('Appointment chart canvas not found');
        return;
    }

    const ctx = chartCanvas.getContext('2d');
    
    // Generate initial labels
    const today = new Date();
    const labels = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
    }

    try {
        appointmentChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Appointments',
                    data: [0, 0, 0, 0, 0, 0, 0],
                    borderColor: '#2A7A8C',
                    backgroundColor: 'rgba(42, 122, 140, 0.1)',
                    borderWidth: 3,
                    pointBackgroundColor: '#2A7A8C',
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
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#1A2E35',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        padding: 12,
                        cornerRadius: 8
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(0,0,0,0.05)' },
                        ticks: { stepSize: 1 }
                    },
                    x: { grid: { display: false } }
                }
            }
        });
        
        console.log('Appointment chart initialized');
    } catch (error) {
        console.error('Error creating appointment chart:', error);
    }
}

function initializeStatusChart() {
    const chartCanvas = document.getElementById('statusChart');
    if (!chartCanvas) {
        console.log('Status chart canvas not found');
        return;
    }

    // Get status counts from hidden inputs
    const completed = parseInt(document.getElementById('completedCount')?.value || '0');
    const approved = parseInt(document.getElementById('approvedCount')?.value || '0');
    const pending = parseInt(document.getElementById('pendingCount')?.value || '0');
    const cancelled = parseInt(document.getElementById('cancelledCount')?.value || '0');

    console.log('Status counts:', { completed, approved, pending, cancelled });

    const ctx = chartCanvas.getContext('2d');
    
    const hasData = completed > 0 || approved > 0 || pending > 0 || cancelled > 0;
    
    try {
        statusChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Completed', 'Approved', 'Pending', 'Cancelled'],
                datasets: [{
                    data: hasData ? [completed, approved, pending, cancelled] : [1, 1, 1, 1],
                    backgroundColor: ['#4CAF50', '#2196F3', '#FF9800', '#F44336'],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            boxWidth: 12,
                            padding: 15,
                            font: { size: 11 }
                        }
                    },
                    tooltip: {
                        backgroundColor: '#1A2E35',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        padding: 12,
                        cornerRadius: 8,
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
                                return `${label}: ${value} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
        
        console.log('Status chart initialized');
    } catch (error) {
        console.error('Error creating status chart:', error);
    }
}

function loadAppointmentTrends(days) {
    console.log('========== LOAD APPOINTMENT TRENDS ==========');
    console.log('Requested days:', days);
    console.log('Fetch URL:', `/patient/api/appointment-trends?days=${days}`);
    
    fetch(`/patient/api/appointment-trends?days=${days}`)
        .then(response => {
            console.log('Response status:', response.status);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            console.log('Raw response data length:', data.length);
            console.log('First few data points:', data.slice(0, 5));
            
            // Check if there's any non-zero data
            const hasNonZero = data.some(item => item.count > 0);
            console.log('Has non-zero data:', hasNonZero);
            
            if (!hasNonZero) {
                generateSampleChartData(days);
            } else {
                updateAppointmentChart(data, days);
            }
        })
        .catch(error => {
            console.error('Error loading appointment trends:', error);
            showToast('Using sample chart data', 'info');
            generateSampleChartData(days);
        });
}

function updateAppointmentChart(data, days) {
    if (!appointmentChart) {
        console.error('Appointment chart not initialized');
        return;
    }

    console.log('========== UPDATE APPOINTMENT CHART ==========');
    console.log('Updating chart for', days, 'days with', data.length, 'data points');

    const labels = [];
    const values = [];

    // Process the data
    data.forEach((item, index) => {
        const date = new Date(item.date);
        
        // Format label based on date range
        let label;
        if (days <= 7) {
            // For 7 days, show day names
            label = date.toLocaleDateString('en-US', { weekday: 'short' });
        } else if (days <= 14) {
            // For 14 days, show abbreviated dates
            label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        } else if (days <= 31) {
            // For 30 days, show abbreviated dates
            label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        } else {
            // For 90 days, show week ranges
            const weekNum = Math.floor(index / 7) + 1;
            label = `Week ${weekNum}`;
        }
        
        labels.push(label);
        values.push(item.count);
        
        // Log non-zero values for debugging
        if (item.count > 0) {
            console.log(`Data point ${index}: ${item.date} - ${item.count} appointments (label: ${label})`);
        }
    });

    console.log('Labels sample (first 5):', labels.slice(0, 5));
    console.log('Values sample (first 5):', values.slice(0, 5));
    console.log('Total non-zero values:', values.filter(v => v > 0).length);

    // Update the chart
    appointmentChart.data.labels = labels;
    appointmentChart.data.datasets[0].data = values;
    appointmentChart.update();
    
    // Force a redraw
    appointmentChart.resize();
    
    console.log('Chart updated with', labels.length, 'labels and', values.length, 'values');
}

function generateSampleChartData(days) {
    if (!appointmentChart) return;
    
    const labels = [];
    const values = [];
    const today = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        
        if (days <= 7) {
            labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
        } else if (days <= 14) {
            labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
        } else if (days <= 31) {
            labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
        } else {
            const month = date.toLocaleDateString('en-US', { month: 'short' });
            const weekNum = Math.floor(i / 7) + 1;
            labels.push(`${month} W${weekNum}`);
        }
        // Generate random sample data between 1 and 8
        values.push(Math.floor(Math.random() * 8) + 1);
    }
    
    appointmentChart.data.labels = labels;
    appointmentChart.data.datasets[0].data = values;
    appointmentChart.update();
    
    console.log('Sample chart data generated for', days, 'days');
}

// Update the filter event listener section
const filter = document.getElementById('appointmentChartFilter');
if (filter) {
    console.log('Filter found, current value:', filter.value);
    
    filter.addEventListener('change', function() {
        const days = parseInt(this.value);
        console.log('========== FILTER CHANGED ==========');
        console.log('Selected days:', days);
        console.log('Filter value:', this.value);
        console.log('Selected option text:', this.options[this.selectedIndex].text);
        
        // Show loading indicator
        showToast(`Loading ${days} day data...`, 'info');
        
        // Load data for selected range
        loadAppointmentTrends(days);
    });
} else {
    console.log('Filter not found');
}

// ===== DATE AND TIME =====
function initializeDateTime() {
    updateDateTime();
    setInterval(updateDateTime, 1000);
}

function updateDateTime() {
    const dateElement = document.getElementById('currentDate');
    if (!dateElement) return;

    const now = new Date();
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    };
    
    dateElement.textContent = now.toLocaleDateString('en-US', options);
}

// ===== APPOINTMENT ACTIONS =====
function initializeAppointmentActions() {
    // Cancel appointment
    document.querySelectorAll('.btn-icon[title="Cancel"]').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            const appointmentRow = this.closest('.appointment-row');
            const appointmentId = appointmentRow?.dataset.appointmentId;
            
            if (appointmentId) {
                cancelAppointment(appointmentId, appointmentRow);
            } else {
                // Fallback for demo
                showConfirmationDialog(
                    'Cancel Appointment',
                    'Are you sure you want to cancel this appointment?',
                    () => {
                        showToast('Appointment cancelled successfully', 'success');
                        appointmentRow?.remove();
                    }
                );
            }
        });
    });

    // Reschedule appointment
    document.querySelectorAll('.btn-icon[title="Reschedule"]').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            const appointmentId = this.closest('.appointment-row')?.dataset.appointmentId;
            
            if (appointmentId) {
                window.location.href = `/patient/reschedule-appointment/${appointmentId}`;
            } else {
                showToast('Reschedule feature coming soon', 'info');
            }
        });
    });

    // Join meeting
    document.querySelectorAll('.btn-icon[title="Join Meeting"]').forEach(btn => {
        btn.addEventListener('click', function(e) {
            const meetingLink = this.href;
            if (!meetingLink || meetingLink === '#') {
                e.preventDefault();
                showToast('Meeting link not available', 'warning');
            }
        });
    });
}

function cancelAppointment(appointmentId, rowElement) {
    showConfirmationDialog(
        'Cancel Appointment',
        'Are you sure you want to cancel this appointment? This action cannot be undone.',
        () => {
            showToast('Cancelling appointment...', 'info');
            
            fetch(`/patient/appointment/${appointmentId}/cancel`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast('Appointment cancelled successfully', 'success');
                    rowElement?.remove();
                    
                    // Update stats
                    updateDashboardStats();
                } else {
                    showToast(data.message || 'Failed to cancel appointment', 'error');
                }
            })
            .catch(error => {
                console.error('Error cancelling appointment:', error);
                showToast('Failed to cancel appointment', 'error');
            });
        }
    );
}

function updateDashboardStats() {
    // Refresh the page to update stats
    // In a real app, you'd make an API call to get updated stats
    setTimeout(() => {
        location.reload();
    }, 1500);
}

// ===== HEALTH TIPS =====
const healthTips = [
    "Drink at least 8 glasses of water daily to stay hydrated and help your body function optimally.",
    "Get 7-8 hours of quality sleep every night for optimal health and recovery.",
    "Take a 5-minute break every hour if you sit for long periods to improve circulation.",
    "Practice deep breathing for 5 minutes daily to reduce stress and lower blood pressure.",
    "Include colorful fruits and vegetables in every meal for essential vitamins and minerals.",
    "Walk for at least 30 minutes daily to maintain cardiovascular health.",
    "Stretch your body every morning to improve flexibility and reduce muscle tension.",
    "Limit screen time before bed for better sleep quality and eye health.",
    "Wash hands frequently to prevent infections and stay healthy.",
    "Regular check-ups can prevent serious health issues - don't skip them!",
    "Maintain a healthy weight through balanced diet and regular exercise.",
    "Limit processed foods and sugar intake for better overall health.",
    "Stay socially connected - good relationships boost mental health.",
    "Practice gratitude daily to improve mental well-being.",
    "Take your medications exactly as prescribed by your doctor."
];

function changeHealthTip() {
    const tipElement = document.querySelector('#healthTip p');
    if (!tipElement) return;

    const randomIndex = Math.floor(Math.random() * healthTips.length);
    const newTip = healthTips[randomIndex];
    
    tipElement.style.opacity = '0';
    
    setTimeout(() => {
        tipElement.textContent = newTip;
        tipElement.style.opacity = '1';
    }, 200);
    
    localStorage.setItem('lastHealthTip', newTip);
    localStorage.setItem('lastTipDate', new Date().toDateString());
}

function loadSavedHealthTip() {
    const tipElement = document.querySelector('#healthTip p');
    if (!tipElement) return;

    const lastTip = localStorage.getItem('lastHealthTip');
    const lastTipDate = localStorage.getItem('lastTipDate');
    const today = new Date().toDateString();

    if (lastTip && lastTipDate === today) {
        tipElement.textContent = lastTip;
    }
}

// ===== EVENT LISTENERS =====
function initializeEventListeners() {
    loadSavedHealthTip();

    // Search functionality
    const searchInput = document.querySelector('.header-search input');
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', function(e) {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                performSearch(this.value);
            }, 500);
        });
    }

    // User menu
    const userMenuBtn = document.querySelector('.user-menu-btn');
    if (userMenuBtn) {
        userMenuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleUserMenu();
        });
    }
}

// ===== SEARCH FUNCTIONALITY =====
function performSearch(query) {
    if (query.length < 2) return;
    
    fetch(`/patient/search?q=${encodeURIComponent(query)}`)
        .then(response => response.json())
        .then(results => {
            displaySearchResults(results);
        })
        .catch(error => {
            console.error('Search error:', error);
        });
}

function displaySearchResults(results) {
    // Implement search results display
    console.log('Search results:', results);
}

// ===== USER MENU =====
function toggleUserMenu() {
    const existingMenu = document.querySelector('.user-dropdown-menu');
    
    if (existingMenu) {
        existingMenu.remove();
        return;
    }
    
    const menu = document.createElement('div');
    menu.className = 'user-dropdown-menu';
    menu.innerHTML = `
        <a href="/patient/profile"><i class="fas fa-user"></i> My Profile</a>
        <a href="/patient/settings"><i class="fas fa-cog"></i> Settings</a>
        <a href="/patient/help"><i class="fas fa-question-circle"></i> Help</a>
        <div class="dropdown-divider"></div>
        <a href="/patient/logout"><i class="fas fa-sign-out-alt"></i> Logout</a>
    `;
    
    // Add styles
    menu.style.cssText = `
        position: absolute;
        top: 100%;
        right: 0;
        background: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        padding: 8px 0;
        min-width: 180px;
        z-index: 1000;
        animation: slideDown 0.2s ease;
    `;
    
    menu.querySelectorAll('a').forEach(link => {
        link.style.cssText = `
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 16px;
            color: #1A2E35;
            text-decoration: none;
            transition: background 0.3s;
        `;
        link.addEventListener('mouseenter', () => {
            link.style.background = '#F5F7FA';
        });
        link.addEventListener('mouseleave', () => {
            link.style.background = 'transparent';
        });
    });
    
    document.querySelector('.user-menu').appendChild(menu);
    
    // Close on click outside
    setTimeout(() => {
        document.addEventListener('click', function closeMenu(e) {
            if (!menu.contains(e.target) && !document.querySelector('.user-menu-btn').contains(e.target)) {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            }
        });
    }, 100);
}

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm) {
    const modal = document.createElement('div');
    modal.className = 'confirmation-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>${title}</h3>
                <button class="modal-close"><i class="fas fa-times"></i></button>
            </div>
            <div class="modal-body">
                <p>${message}</p>
            </div>
            <div class="modal-footer">
                <button class="btn-secondary">Cancel</button>
                <button class="btn-primary" id="confirmAction">Yes, Continue</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // Add styles
    const style = document.createElement('style');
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
            z-index: 2000;
            animation: fadeIn 0.3s ease;
        }
        .modal-content {
            background: white;
            border-radius: 12px;
            width: 90%;
            max-width: 400px;
            animation: slideUp 0.3s ease;
        }
        .modal-header {
            padding: 20px;
            border-bottom: 1px solid #E5E9F0;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .modal-header h3 {
            font-size: 1.1rem;
            font-weight: 600;
            margin: 0;
        }
        .modal-close {
            background: none;
            border: none;
            font-size: 1.2rem;
            cursor: pointer;
            color: #95A5A6;
            padding: 4px;
        }
        .modal-body {
            padding: 20px;
        }
        .modal-footer {
            padding: 20px;
            border-top: 1px solid #E5E9F0;
            display: flex;
            justify-content: flex-end;
            gap: 12px;
        }
        .btn-secondary, .btn-primary {
            padding: 8px 16px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 0.9rem;
            border: none;
        }
        .btn-secondary {
            background: #E5E9F0;
            color: #1A2E35;
        }
        .btn-primary {
            background: #2A7A8C;
            color: white;
        }
        .btn-primary:hover {
            background: #1E5F6E;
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

    // Handle confirm
    document.getElementById('confirmAction').addEventListener('click', () => {
        onConfirm();
        modal.remove();
    });

    // Handle close
    modal.querySelector('.modal-close').addEventListener('click', () => {
        modal.remove();
    });
    modal.querySelector('.btn-secondary').addEventListener('click', () => {
        modal.remove();
    });

    // Click outside to close
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// ===== TOAST NOTIFICATIONS =====
function showToast(message, type = 'info') {
    const existingToast = document.querySelector('.toast-notification');
    if (existingToast) {
        existingToast.remove();
    }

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

    // Add toast styles if not present
    if (!document.getElementById('toastStyles')) {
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
                z-index: 3000;
                animation: slideInRight 0.3s ease;
                max-width: 350px;
            }
            .toast-success { background: #4CAF50; }
            .toast-error { background: #F44336; }
            .toast-warning { background: #FF9800; }
            .toast-info { background: #2196F3; }
            @keyframes slideInRight {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOutRight {
                from { transform: translateX(0); opacity: 1; }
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

// ===== LOADING STATES =====
function showLoading(container) {
    const element = container || document.body;
    const loader = document.createElement('div');
    loader.className = 'loading-overlay';
    loader.innerHTML = `<div class="spinner"></div>`;
    
    // Add styles if not present
    if (!document.getElementById('loadingStyles')) {
        const style = document.createElement('style');
        style.id = 'loadingStyles';
        style.textContent = `
            .loading-overlay {
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(255,255,255,0.8);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 1000;
            }
            .spinner {
                width: 40px;
                height: 40px;
                border: 3px solid #E5E9F0;
                border-top-color: #2A7A8C;
                border-radius: 50%;
                animation: spin 1s linear infinite;
            }
            @keyframes spin {
                to { transform: rotate(360deg); }
            }
        `;
        document.head.appendChild(style);
    }
    
    element.appendChild(loader);
    return loader;
}

function hideLoading(loader) {
    if (loader && loader.parentNode) {
        loader.remove();
    }
}

// ===== EXPORT FUNCTIONS FOR GLOBAL USE =====
window.changeHealthTip = changeHealthTip;
window.showToast = showToast;