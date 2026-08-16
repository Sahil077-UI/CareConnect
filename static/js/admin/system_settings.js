/**
 * System Settings JavaScript
 * Handles settings form interactions and search functionality
 */

// Make functions globally accessible
window.updateToggleLabel = null;
window.resetToDefault = null;
window.filterSettings = null;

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

    // ===== TOGGLE SWITCH LABEL UPDATE =====
    window.updateToggleLabel = function (checkbox) {
        const label = checkbox.closest('.toggle-switch')?.querySelector('.toggle-label');
        if (label) {
            label.textContent = checkbox.checked ? 'Enabled' : 'Disabled';

            // Add/remove class for color change
            if (checkbox.checked) {
                label.style.color = 'var(--success)';
            } else {
                label.style.color = 'var(--text-secondary)';
            }
        }
    };

    // Initialize all toggle labels
    document.querySelectorAll('.toggle-switch input[type="checkbox"]').forEach(checkbox => {
        updateToggleLabel(checkbox);

        // Add change event listener
        checkbox.addEventListener('change', function () {
            updateToggleLabel(this);
        });
    });

    // ===== SEARCH FUNCTIONALITY =====
    const searchInput = document.getElementById('globalSearch');
    if (searchInput) {
        searchInput.addEventListener('keyup', function (e) {
            const searchTerm = this.value.toLowerCase().trim();
            filterSettings(searchTerm);
        });
    }

    window.filterSettings = function (searchTerm) {
        const settingCards = document.querySelectorAll('.settings-card');
        let visibleCount = 0;

        if (!searchTerm) {
            // Show all cards if search is empty
            settingCards.forEach(card => {
                card.style.display = 'block';
            });
            
            // Remove empty state if exists
            const emptyState = document.querySelector('.search-empty-state');
            if (emptyState) emptyState.remove();
            return;
        }

        settingCards.forEach(card => {
            const header = card.querySelector('.settings-header')?.textContent.toLowerCase() || '';
            const settingItems = card.querySelectorAll('.setting-item');
            let cardHasMatch = false;

            // Check each setting item in the card
            settingItems.forEach(item => {
                const label = item.querySelector('.setting-info h6')?.textContent.toLowerCase() || '';
                const description = item.querySelector('.setting-info p')?.textContent.toLowerCase() || '';

                if (label.includes(searchTerm) || description.includes(searchTerm)) {
                    cardHasMatch = true;
                }
            });

            // Also check header
            if (header.includes(searchTerm)) {
                cardHasMatch = true;
            }

            if (cardHasMatch) {
                card.style.display = 'block';
                visibleCount++;
            } else {
                card.style.display = 'none';
            }
        });

        // Show/hide empty state
        const pageContent = document.querySelector('.page-content');
        let emptyState = document.querySelector('.search-empty-state');

        if (visibleCount === 0 && searchTerm) {
            if (!emptyState) {
                emptyState = document.createElement('div');
                emptyState.className = 'empty-state search-empty-state';
                emptyState.innerHTML = `
                    <i class="fas fa-search"></i>
                    <h5>No Settings Found</h5>
                    <p class="text-muted">No settings match "${searchTerm}"</p>
                `;
                pageContent.appendChild(emptyState);
            }
        } else if (emptyState) {
            emptyState.remove();
        }
    };

    // ===== RESET TO DEFAULT =====
    window.resetToDefault = function () {
        if (!canEdit) {
            showNotification('You do not have permission to edit settings', 'warning');
            return;
        }

        if (!isSuperAdmin) {
            showNotification('Only Super Admin can reset settings to default', 'warning');
            return;
        }

        if (confirm('Reset all settings to default values? This action cannot be undone.')) {
            // Show loading state on button
            const resetBtn = document.querySelector('button[onclick="resetToDefault()"]');
            const originalText = resetBtn.innerHTML;
            resetBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Resetting...';
            resetBtn.disabled = true;

            // Make API call to reset settings
            fetch('/admin/settings/reset', { 
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            })
                .then(response => {
                    if (!response.ok) {
                        throw new Error('Network response was not ok');
                    }
                    return response.json();
                })
                .then(data => {
                    if (data.success) {
                        showNotification('Settings reset to default', 'success');
                        setTimeout(() => location.reload(), 1500);
                    } else {
                        showNotification('Failed to reset settings: ' + data.message, 'error');
                        resetBtn.innerHTML = originalText;
                        resetBtn.disabled = false;
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    showNotification('Error resetting settings', 'error');
                    resetBtn.innerHTML = originalText;
                    resetBtn.disabled = false;
                });
        }
    };

    // ===== FORM SUBMISSION =====
    const settingsForm = document.getElementById('settingsForm');
    if (settingsForm) {
        settingsForm.addEventListener('submit', function (e) {
            if (!canEdit) {
                e.preventDefault();
                showNotification('You do not have permission to edit settings', 'warning');
                return;
            }

            // Show loading state on submit button
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';
            submitBtn.disabled = true;

            // Let the form submit normally - don't prevent default
            // The button will be re-enabled after page reload
        });
    }

    // ===== SHOW NOTIFICATION =====
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `alert alert-${type === 'success' ? 'success' : type === 'error' ? 'danger' : 'info'} alert-dismissible fade show position-fixed top-0 end-0 m-3`;
        notification.style.zIndex = '9999';
        notification.style.minWidth = '300px';
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'} me-2"></i>
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    // ===== UNSAVED CHANGES WARNING =====
    let formChanged = false;

    // Track changes in form inputs
    settingsForm?.querySelectorAll('input, select, textarea').forEach(input => {
        input.addEventListener('change', () => {
            formChanged = true;
        });

        input.addEventListener('input', () => {
            formChanged = true;
        });
    });

    // Warn before leaving if there are unsaved changes
    window.addEventListener('beforeunload', function (e) {
        if (formChanged && canEdit) {
            e.preventDefault();
            e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
            return e.returnValue;
        }
    });

    // Reset form changed flag after successful submission
    settingsForm?.addEventListener('submit', function () {
        formChanged = false;
    });

    // ===== RESPONSIVE HANDLING =====
    function handleResize() {
        if (window.innerWidth > 992) {
            sidebar.classList.remove('show');
            if (sidebarOverlay) sidebarOverlay.classList.remove('show');
        }
    }

    window.addEventListener('resize', handleResize);

    console.log('System settings page initialized');
});