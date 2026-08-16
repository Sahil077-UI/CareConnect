// Calendar Day View JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeAppointmentBlocks();
    initializeKeyboardNavigation();
    highlightCurrentTime();
});

// ===== APPOINTMENT BLOCKS =====
function initializeAppointmentBlocks() {
    const blocks = document.querySelectorAll('.appointment-block');
    
    blocks.forEach(block => {
        // Add click handler (already in onclick attribute)
        
        // Add hover effect for more details
        block.addEventListener('mouseenter', function() {
            this.style.zIndex = '20';
        });
        
        block.addEventListener('mouseleave', function() {
            this.style.zIndex = '1';
        });
    });
}

// ===== KEYBOARD NAVIGATION =====
function initializeKeyboardNavigation() {
    document.addEventListener('keydown', function(event) {
        // Don't trigger if user is typing in an input
        if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
            return;
        }
        
        // Left arrow for previous day
        if (event.key === 'ArrowLeft') {
            const prevLink = document.querySelector('a[href*="prev_date"]');
            if (prevLink) {
                window.location.href = prevLink.href;
            }
        }
        
        // Right arrow for next day
        if (event.key === 'ArrowRight') {
            const nextLink = document.querySelector('a[href*="next_date"]');
            if (nextLink) {
                window.location.href = nextLink.href;
            }
        }
        
        // 'T' key for today
        if (event.key === 't' || event.key === 'T') {
            goToToday();
        }
    });
}

// ===== HIGHLIGHT CURRENT TIME =====
function highlightCurrentTime() {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Only show if within business hours (8 AM - 8 PM)
    if (currentHour >= 8 && currentHour < 20) {
        const timeline = document.querySelector('.appointments-timeline');
        if (!timeline) return;
        
        const currentTimeMarker = document.createElement('div');
        currentTimeMarker.className = 'current-time-marker';
        currentTimeMarker.style.cssText = `
            position: absolute;
            left: 0;
            right: 0;
            top: ${((currentHour - 8) * 60 + currentMinute) * 2}px;
            border-top: 2px solid var(--danger);
            z-index: 100;
            pointer-events: none;
        `;
        
        // Add time label
        const timeLabel = document.createElement('span');
        timeLabel.style.cssText = `
            position: absolute;
            left: -60px;
            top: -10px;
            background: var(--danger);
            color: white;
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 0.7rem;
            font-weight: 600;
        `;
        timeLabel.textContent = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;
        
        currentTimeMarker.appendChild(timeLabel);
        timeline.appendChild(currentTimeMarker);
    }
}

// ===== GO TO TODAY =====
function goToToday() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    window.location.href = `/doctor/calendar/day/${dateStr}`;
}

// ===== CONFIRM COMPLETION =====
function confirmComplete() {
    return confirm('Mark this appointment as completed?');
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
window.goToToday = goToToday;
window.confirmComplete = confirmComplete;