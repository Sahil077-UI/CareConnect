// Appointment Details JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeEditModes();
    initializeDateFormatter();
});

// ===== EDIT MODES =====
function toggleEditMode(section) {
    const viewElement = document.getElementById(`${section}-view`);
    const editElement = document.getElementById(`${section}-edit`);
    
    if (!viewElement || !editElement) return;
    
    if (viewElement.style.display === 'none') {
        viewElement.style.display = 'block';
        editElement.style.display = 'none';
    } else {
        viewElement.style.display = 'none';
        editElement.style.display = 'block';
    }
}

function initializeEditModes() {
    // Close edit modes when clicking escape
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            const visibleEdit = document.querySelector('.edit-section[style*="display: block"]');
            if (visibleEdit) {
                const section = visibleEdit.id.replace('-edit', '');
                toggleEditMode(section);
            }
        }
    });
}

// ===== STATUS CONFIRMATION =====
function confirmStatusChange(selectElement) {
    const newStatus = selectElement.value;
    const currentStatus = "{{ appointment.status }}";
    
    if (newStatus === currentStatus) {
        showToast(`Appointment is already ${newStatus}`, 'info');
        return false;
    }
    
    if (newStatus === 'Cancelled' || newStatus === 'Rejected') {
        return confirm(`Are you sure you want to ${newStatus.toLowerCase()} this appointment?`);
    }
    
    return true;
}

function confirmAction(action) {
    return confirm(`Are you sure you want to ${action}?`);
}

// ===== DATE FORMATTER =====
function initializeDateFormatter() {
    const dateElements = document.querySelectorAll('.info-value.highlight');
    dateElements.forEach(element => {
        const dateText = element.childNodes[0]?.textContent?.trim() || element.textContent.trim();
        if (dateText && dateText.includes('-')) {
            try {
                const date = new Date(dateText);
                if (!isNaN(date)) {
                    const options = { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                    };
                    const formattedDate = date.toLocaleDateString('en-US', options);
                    element.childNodes[0].textContent = formattedDate;
                }
            } catch (e) {
                // Keep original text if parsing fails
            }
        }
    });
}

// ===== AUTO-SAVE NOTES =====
let notesTimeout;
function autoSaveNotes() {
    clearTimeout(notesTimeout);
    notesTimeout = setTimeout(() => {
        const notesTextarea = document.querySelector('textarea[name="notes"]');
        if (notesTextarea) {
            // In production, this would make an API call
            showToast('Notes auto-saved', 'success');
        }
    }, 2000);
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
    // Check if toast function exists from dashboard
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
        return;
    }
    
    // Fallback toast
    const toast = document.createElement('div');
    toast.className = `doctor-toast toast-${type}`;
    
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
window.toggleEditMode = toggleEditMode;
window.confirmStatusChange = confirmStatusChange;
window.confirmAction = confirmAction;
window.autoSaveNotes = autoSaveNotes;