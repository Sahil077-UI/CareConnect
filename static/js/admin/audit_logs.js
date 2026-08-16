/**
 * Audit Logs JavaScript
 * Handles audit log filtering and export functionality
 */

// Make functions globally accessible
window.applyFilters = null;
window.resetFilters = null;
window.refreshLogs = null;
window.exportLogs = null;

document.addEventListener('DOMContentLoaded', function () {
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
        const timeElement = document.getElementById('currentDateTime');
        if (timeElement) {
            const options = { hour: '2-digit', minute: '2-digit', hour12: true };
            timeElement.textContent = now.toLocaleTimeString('en-US', options);
        }
    }

    updateDateTime();
    setInterval(updateDateTime, 60000);

    // ===== INITIALIZE FLATPICKR =====
    if (typeof flatpickr !== 'undefined') {
        flatpickr(".datepicker", {
            dateFormat: "Y-m-d",
            maxDate: "today",
            allowInput: true
        });
    }

    // ===== FILTER FUNCTIONS =====
    window.applyFilters = function () {
        document.getElementById('filterForm').submit();
    };

    window.resetFilters = function () {
        window.location.href = window.location.pathname;
    };

    window.refreshLogs = function () {
        window.location.reload();
    };

    window.exportLogs = function () {
        const adminId = document.getElementById('adminFilter')?.value || '';
        const activityType = document.getElementById('activityFilter')?.value || '';
        const startDate = document.getElementById('startDate')?.value || '';
        const endDate = document.getElementById('endDate')?.value || '';

        const params = new URLSearchParams();
        if (adminId) params.append('admin_id', adminId);
        if (activityType) params.append('activity_type', activityType);
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);

        window.location.href = `/admin/audit-logs/export?${params.toString()}`;
    };

    // ===== GLOBAL SEARCH =====
    const searchInput = document.getElementById('globalSearch');
    if (searchInput) {
        searchInput.addEventListener('keyup', function (e) {
            if (e.key === 'Enter') {
                const searchTerm = this.value.toLowerCase();
                filterLogsBySearch(searchTerm);
            }
        });
    }

    function filterLogsBySearch(searchTerm) {
        const logCards = document.querySelectorAll('.log-card');
        let visibleCount = 0;

        logCards.forEach(card => {
            const description = card.querySelector('.log-description')?.textContent.toLowerCase() || '';
            const userName = card.querySelector('.user-name')?.textContent.toLowerCase() || '';
            const activityType = card.querySelector('.log-badge')?.textContent.toLowerCase() || '';
            const ipAddress = card.querySelector('.log-ip')?.textContent.toLowerCase() || '';

            if (description.includes(searchTerm) || 
                userName.includes(searchTerm) || 
                activityType.includes(searchTerm) || 
                ipAddress.includes(searchTerm)) {
                card.style.display = 'flex';
                visibleCount++;
            } else {
                card.style.display = 'none';
            }
        });

        // Update logs count if element exists
        const logsCountEl = document.querySelector('.logs-count');
        if (logsCountEl) {
            logsCountEl.textContent = `${visibleCount} entries`;
        }

        // Show empty state if no logs visible
        const logsList = document.getElementById('logsList');
        const emptyState = logsList?.querySelector('.empty-state');
        
        if (visibleCount === 0 && emptyState) {
            emptyState.style.display = 'block';
        } else if (visibleCount === 0 && logsList) {
            // Create empty state if it doesn't exist
            const newEmptyState = document.createElement('div');
            newEmptyState.className = 'empty-state';
            newEmptyState.innerHTML = `
                <i class="fas fa-history"></i>
                <h5>No Matching Logs Found</h5>
                <p class="text-muted">Try a different search term</p>
            `;
            logsList.innerHTML = '';
            logsList.appendChild(newEmptyState);
        }
    }

    // ===== AUTO-REFRESH =====
    // Auto-refresh every 5 minutes (300000 ms)
    setTimeout(function () {
        refreshLogs();
    }, 300000);

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }

    window.addEventListener('resize', handleResize);

    console.log('Audit logs page initialized');
});