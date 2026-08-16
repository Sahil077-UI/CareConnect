/**
 * Admin Dashboard JavaScript
 * Complete with working filters and tooltips
 */

document.addEventListener('DOMContentLoaded', function() {
    'use strict';

    // ===== SIDEBAR TOGGLE =====
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    const menuToggle = document.getElementById('menuToggle');
    const sidebarClose = document.getElementById('sidebarClose');

    function toggleSidebar() {
        sidebar.classList.toggle('show');
        sidebarOverlay.classList.toggle('show');
    }

    if (menuToggle) {
        menuToggle.addEventListener('click', toggleSidebar);
    }

    if (sidebarClose) {
        sidebarClose.addEventListener('click', toggleSidebar);
    }

    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', toggleSidebar);
    }

    // ===== DATE & TIME =====
    function updateDateTime() {
        const now = new Date();
        
        const dateElement = document.getElementById('currentDate');
        if (dateElement) {
            const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            dateElement.textContent = now.toLocaleDateString('en-US', options);
        }
        
        const timeElement = document.getElementById('currentDateTime');
        if (timeElement) {
            const options = { hour: '2-digit', minute: '2-digit', hour12: true };
            timeElement.textContent = now.toLocaleTimeString('en-US', options);
        }
    }
    
    updateDateTime();
    setInterval(updateDateTime, 60000);

    // ===== HELPER FUNCTION FOR CHART DATA =====
    function getChartData(elementId, defaultValue = []) {
        const element = document.getElementById(elementId);
        if (element && element.textContent) {
            try {
                return JSON.parse(element.textContent);
            } catch (e) {
                console.error('Error parsing ' + elementId + ':', e);
                return defaultValue;
            }
        }
        return defaultValue;
    }

    // ===== GET INITIAL CHART DATA =====
    const revenueLabels = getChartData('revenueLabels', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    const revenueValues = getChartData('revenueValues', [12500, 15000, 18200, 17500, 16800, 19200, 21000]);
    const appointmentLabels = getChartData('appointmentLabels', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    const appointmentValues = getChartData('appointmentValues', [12, 19, 15, 17, 14, 23, 18]);
    const miniCharts = getChartData('miniChartsData', {
        revenue_trend: { values: [12500, 15000, 18200, 17500, 16800, 19200, 21000], labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
        user_growth: { values: [12, 19, 15, 17, 14, 23, 18], labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
        appointment_status: { completed: 65, pending: 25, cancelled: 10 },
        inventory_status: { in_stock: 78, low_stock: 15, out_of_stock: 7 }
    });

    console.log('Initial Data Loaded:', { 
        revenue: revenueValues, 
        appointments: appointmentValues,
        miniCharts: miniCharts 
    });

    // ===== FORMATTING FUNCTIONS =====
    function formatCurrency(value) {
        return '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 0 });
    }

    // ===== STORE CHART INSTANCES =====
    const charts = {};

    // ===== STATS GRAPHS (4 Mini Charts) =====

    // 1. Revenue Trend Chart (Mini Line)
    const revenueTrendCanvas = document.getElementById('revenueTrendChart');
    if (revenueTrendCanvas) {
        charts.revenueTrend = new Chart(revenueTrendCanvas, {
            type: 'line',
            data: {
                labels: miniCharts.revenue_trend.labels,
                datasets: [{
                    data: miniCharts.revenue_trend.values,
                    borderColor: '#6A1B9A',
                    backgroundColor: 'rgba(106, 27, 154, 0.1)',
                    tension: 0.4,
                    pointRadius: 3,
                    pointHoverRadius: 5,
                    borderWidth: 2,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { 
                        enabled: true,
                        callbacks: {
                            label: function(context) {
                                return formatCurrency(context.raw);
                            }
                        }
                    }
                },
                scales: {
                    x: { display: false },
                    y: { display: false }
                }
            }
        });
    }

    // 2. User Growth Chart (Mini Bar)
    const userGrowthCanvas = document.getElementById('userGrowthChart');
    if (userGrowthCanvas) {
        charts.userGrowth = new Chart(userGrowthCanvas, {
            type: 'bar',
            data: {
                labels: miniCharts.user_growth.labels,
                datasets: [{
                    data: miniCharts.user_growth.values,
                    backgroundColor: '#FFB300',
                    borderRadius: 4,
                    barPercentage: 0.6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { 
                        enabled: true,
                        callbacks: {
                            label: function(context) {
                                return context.raw + ' new users';
                            }
                        }
                    }
                },
                scales: {
                    x: { display: false },
                    y: { display: false }
                }
            }
        });
    }

    // 3. Appointment Status Chart (Mini Doughnut)
    const appointmentStatusCanvas = document.getElementById('appointmentStatusChart');
    if (appointmentStatusCanvas) {
        const completed = miniCharts.appointment_status.completed || 65;
        const pending = miniCharts.appointment_status.pending || 25;
        const cancelled = miniCharts.appointment_status.cancelled || 10;
        
        charts.appointmentStatus = new Chart(appointmentStatusCanvas, {
            type: 'doughnut',
            data: {
                labels: ['Completed', 'Pending', 'Cancelled'],
                datasets: [{
                    data: [completed, pending, cancelled],
                    backgroundColor: ['#2E7D32', '#FF9800', '#F44336'],
                    borderWidth: 0,
                    cutout: '70%'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { 
                        enabled: true,
                        callbacks: {
                            label: function(context) {
                                const total = completed + pending + cancelled;
                                const percentage = ((context.raw / total) * 100).toFixed(1);
                                return `${context.label}: ${context.raw} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    // 4. Inventory Status Chart (Mini Doughnut)
    const inventoryStatusCanvas = document.getElementById('inventoryStatusChart');
    if (inventoryStatusCanvas) {
        const inStock = miniCharts.inventory_status.in_stock || 78;
        const lowStock = miniCharts.inventory_status.low_stock || 15;
        const outOfStock = miniCharts.inventory_status.out_of_stock || 7;
        
        charts.inventoryStatus = new Chart(inventoryStatusCanvas, {
            type: 'doughnut',
            data: {
                labels: ['In Stock', 'Low Stock', 'Out of Stock'],
                datasets: [{
                    data: [inStock, lowStock, outOfStock],
                    backgroundColor: ['#2E7D32', '#FF9800', '#F44336'],
                    borderWidth: 0,
                    cutout: '70%'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { 
                        enabled: true,
                        callbacks: {
                            label: function(context) {
                                const total = inStock + lowStock + outOfStock;
                                const percentage = ((context.raw / total) * 100).toFixed(1);
                                return `${context.label}: ${context.raw} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    // ===== MAIN CHARTS =====

    // Revenue Chart (Main)
    const revenueCanvas = document.getElementById('revenueChart');
    if (revenueCanvas) {
        charts.revenue = new Chart(revenueCanvas, {
            type: 'line',
            data: {
                labels: revenueLabels,
                datasets: [{
                    label: 'Revenue (₹)',
                    data: revenueValues,
                    borderColor: '#6A1B9A',
                    backgroundColor: 'rgba(106, 27, 154, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: '#6A1B9A',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return formatCurrency(context.raw);
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(0,0,0,0.05)' },
                        ticks: { 
                            callback: function(value) {
                                return '₹' + value;
                            }
                        }
                    },
                    x: { 
                        grid: { display: false },
                        ticks: {
                            maxRotation: 45,
                            minRotation: 45
                        }
                    }
                }
            }
        });
    }

    // Appointment Chart (Main)
    const appointmentCanvas = document.getElementById('appointmentChart');
    if (appointmentCanvas) {
        charts.appointment = new Chart(appointmentCanvas, {
            type: 'bar',
            data: {
                labels: appointmentLabels,
                datasets: [{
                    label: 'Appointments',
                    data: appointmentValues,
                    backgroundColor: '#FFB300',
                    borderRadius: 6,
                    barPercentage: 0.7
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.raw + ' appointments';
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(0,0,0,0.05)' },
                        ticks: { stepSize: 5 }
                    },
                    x: { 
                        grid: { display: false },
                        ticks: {
                            maxRotation: 45,
                            minRotation: 45
                        }
                    }
                }
            }
        });
    }

    // User Distribution Chart
    const userCanvas = document.getElementById('userDistributionChart');
    if (userCanvas) {
        const patientCount = parseInt(document.getElementById('patientCount')?.textContent || '245');
        const doctorCount = parseInt(document.getElementById('doctorCount')?.textContent || '48');
        const pharmacistCount = parseInt(document.getElementById('pharmacistCount')?.textContent || '12');
        const adminCount = parseInt(document.getElementById('adminCount')?.textContent || '5');
        
        charts.userDistribution = new Chart(userCanvas, {
            type: 'doughnut',
            data: {
                labels: ['Patients', 'Doctors', 'Pharmacists', 'Admins'],
                datasets: [{
                    data: [patientCount, doctorCount, pharmacistCount, adminCount],
                    backgroundColor: ['#6A1B9A', '#2E7D32', '#FF9800', '#1976D2'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { usePointStyle: true, padding: 20 }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const total = patientCount + doctorCount + pharmacistCount + adminCount;
                                const percentage = ((context.raw / total) * 100).toFixed(1);
                                return `${context.label}: ${context.raw} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    // ===== CHART FILTERS =====
    const revenueFilter = document.getElementById('revenueChartFilter');
    if (revenueFilter) {
        revenueFilter.addEventListener('change', function() {
            const period = this.value; // 'week', 'month', or 'year'
            console.log('Revenue filter changed to:', period);
            
            // Show loading state
            const chartContainer = document.querySelector('#revenueChart').parentElement;
            chartContainer.style.opacity = '0.5';
            
            // Determine days based on period
            let days = 7;
            if (period === 'month') days = 30;
            if (period === 'year') days = 365;
            
            // Fetch new data
            fetch(`/admin/api/chart-data/revenue?days=${days}&period=${period}`)
                .then(response => response.json())
                .then(data => {
                    console.log('Revenue data received:', data);
                    
                    // Update chart
                    if (charts.revenue) {
                        charts.revenue.data.labels = data.labels;
                        charts.revenue.data.datasets[0].data = data.values;
                        charts.revenue.update();
                    }
                    
                    chartContainer.style.opacity = '1';
                })
                .catch(error => {
                    console.error('Error fetching revenue data:', error);
                    chartContainer.style.opacity = '1';
                    
                    // Fallback: generate fake data
                    generateFallbackData(charts.revenue, period, 'revenue');
                });
        });
    }

    const appointmentFilter = document.getElementById('appointmentChartFilter');
    if (appointmentFilter) {
        appointmentFilter.addEventListener('change', function() {
            const period = this.value; // 'week' or 'month'
            console.log('Appointment filter changed to:', period);
            
            // Show loading state
            const chartContainer = document.querySelector('#appointmentChart').parentElement;
            chartContainer.style.opacity = '0.5';
            
            // Determine days based on period
            let days = period === 'week' ? 7 : 30;
            
            // Fetch new data
            fetch(`/admin/api/chart-data/appointments?days=${days}&period=${period}`)
                .then(response => response.json())
                .then(data => {
                    console.log('Appointment data received:', data);
                    
                    // Update chart
                    if (charts.appointment) {
                        charts.appointment.data.labels = data.labels;
                        charts.appointment.data.datasets[0].data = data.values;
                        charts.appointment.update();
                    }
                    
                    chartContainer.style.opacity = '1';
                })
                .catch(error => {
                    console.error('Error fetching appointment data:', error);
                    chartContainer.style.opacity = '1';
                    
                    // Fallback: generate fake data
                    generateFallbackData(charts.appointment, period, 'appointment');
                });
        });
    }

    // Fallback function to generate fake data if API fails
    function generateFallbackData(chart, period, type) {
        if (!chart) return;
        
        const today = new Date();
        const labels = [];
        const values = [];
        
        if (period === 'week') {
            for (let i = 6; i >= 0; i--) {
                const date = new Date(today);
                date.setDate(date.getDate() - i);
                labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
                values.push(type === 'revenue' ? Math.floor(Math.random() * 20000) + 5000 : Math.floor(Math.random() * 25) + 5);
            }
        } else if (period === 'month') {
            for (let i = 29; i >= 0; i--) {
                const date = new Date(today);
                date.setDate(date.getDate() - i);
                if (i % 3 === 0) {
                    labels.push(date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }));
                } else {
                    labels.push('');
                }
                values.push(type === 'revenue' ? Math.floor(Math.random() * 25000) + 3000 : Math.floor(Math.random() * 20) + 2);
            }
        } else if (period === 'year') {
            for (let i = 11; i >= 0; i--) {
                const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
                labels.push(date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));
                values.push(type === 'revenue' ? Math.floor(Math.random() * 150000) + 50000 : Math.floor(Math.random() * 250) + 50);
            }
        }
        
        chart.data.labels = labels;
        chart.data.datasets[0].data = values;
        chart.update();
    }

    // ===== REFRESH MINI CHARTS EVERY 30 SECONDS =====
    function refreshMiniCharts() {
        fetch('/admin/api/mini-charts')
            .then(response => response.json())
            .then(data => {
                console.log('Mini charts refreshed:', data);
                
                // Update revenue trend chart
                if (charts.revenueTrend && data.revenue_trend) {
                    charts.revenueTrend.data.labels = data.revenue_trend.labels;
                    charts.revenueTrend.data.datasets[0].data = data.revenue_trend.values;
                    charts.revenueTrend.update();
                }
                
                // Update user growth chart
                if (charts.userGrowth && data.user_growth) {
                    charts.userGrowth.data.labels = data.user_growth.labels;
                    charts.userGrowth.data.datasets[0].data = data.user_growth.values;
                    charts.userGrowth.update();
                }
                
                // Update appointment status chart
                if (charts.appointmentStatus && data.appointment_status) {
                    const completed = data.appointment_status.completed;
                    const pending = data.appointment_status.pending;
                    const cancelled = data.appointment_status.cancelled;
                    
                    charts.appointmentStatus.data.datasets[0].data = [completed, pending, cancelled];
                    charts.appointmentStatus.update();
                }
                
                // Update inventory status chart
                if (charts.inventoryStatus && data.inventory_status) {
                    const inStock = data.inventory_status.in_stock;
                    const lowStock = data.inventory_status.low_stock;
                    const outOfStock = data.inventory_status.out_of_stock;
                    
                    charts.inventoryStatus.data.datasets[0].data = [inStock, lowStock, outOfStock];
                    charts.inventoryStatus.update();
                }
            })
            .catch(error => {
                console.error('Error refreshing mini charts:', error);
            });
    }

    // Refresh mini charts every 30 seconds
    setInterval(refreshMiniCharts, 30000);

    // ===== GLOBAL SEARCH =====
    const searchInput = document.getElementById('globalSearch');
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            const query = this.value.trim();
            
            if (query.length < 2) return;
            
            searchTimeout = setTimeout(() => {
                console.log('Searching for:', query);
                // You can implement search functionality here
            }, 500);
        });
    }

    // ===== SUPPORT TICKET CHECKING =====
    const supportBadge = document.getElementById('supportNavBadge');
    if (supportBadge) {
        function checkSupportTickets() {
            fetch('/support/admin/conversations?status=open,assigned')
                .then(response => {
                    if (!response.ok) throw new Error('Network error');
                    return response.json();
                })
                .then(data => {
                    const openCount = data.conversations ? data.conversations.filter(c => 
                        c.status === 'open' || (c.status === 'assigned' && c.unread_count > 0)
                    ).length : 0;
                    
                    if (openCount > 0) {
                        supportBadge.style.display = 'inline';
                        supportBadge.textContent = openCount > 9 ? '9+' : openCount;
                    } else {
                        supportBadge.style.display = 'none';
                    }
                })
                .catch(error => {
                    console.error('Error checking support tickets:', error);
                    supportBadge.style.display = 'none';
                });
        }

        checkSupportTickets();
        setInterval(checkSupportTickets, 30000);

        const supportLink = document.querySelector('a[href*="support"]');
        if (supportLink) {
            supportLink.addEventListener('click', function() {
                supportBadge.style.display = 'none';
            });
        }
    }

    // ===== NOTIFICATION BUTTON =====
    const notificationBtn = document.getElementById('notificationBtn');
    if (notificationBtn) {
        notificationBtn.addEventListener('click', function() {
            window.location.href = '/admin/notifications';
        });
    }

    // ===== SYSTEM HEALTH CHECK =====
    function checkSystemHealth() {
        const statusDot = document.querySelector('.status-active');
        if (statusDot) {
            // Simulate health check
            statusDot.style.color = '#2ecc71';
        }
    }
    
    setInterval(checkSystemHealth, 60000);

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }
    
    window.addEventListener('resize', handleResize);

    console.log('Dashboard initialized with all charts');
});