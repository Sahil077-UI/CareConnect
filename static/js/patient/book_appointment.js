// Book Appointment JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeCalendar();
    initializeFormSteps();
    initializeFilters();
    loadSavedSelection();
    
    // Initialize time slots if date is already selected
    const savedDate = document.getElementById('selectedDate')?.value;
    if (savedDate) {
        loadTimeSlots(savedDate);
    }
});

// ===== FORM STEPS =====
let currentStep = 1;
let selectedDoctor = null;
let selectedDate = null;
let selectedTime = null;

function initializeFormSteps() {
    updateStepIndicators();
}

function nextStep() {
    if (validateStep(currentStep)) {
        if (currentStep < 3) {
            currentStep++;
            updateStepDisplay();
            updateStepIndicators();
            
            // Load step-specific data
            if (currentStep === 2) {
                loadStep2Data();
            } else if (currentStep === 3) {
                loadStep3Data();
            }
        }
    }
}

function previousStep() {
    if (currentStep > 1) {
        currentStep--;
        updateStepDisplay();
        updateStepIndicators();
    }
}

function updateStepDisplay() {
    // Hide all steps
    document.querySelectorAll('.form-step').forEach(step => {
        step.classList.remove('active');
    });
    
    // Show current step
    document.getElementById(`step${currentStep}`).classList.add('active');
    
    // Update navigation buttons
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const submitBtn = document.getElementById('submitBtn');
    
    if (currentStep === 1) {
        prevBtn.style.display = 'none';
        nextBtn.style.display = 'flex';
        submitBtn.style.display = 'none';
    } else if (currentStep === 2) {
        prevBtn.style.display = 'flex';
        nextBtn.style.display = 'flex';
        submitBtn.style.display = 'none';
    } else if (currentStep === 3) {
        prevBtn.style.display = 'flex';
        nextBtn.style.display = 'none';
        submitBtn.style.display = 'flex';
    }
}

function updateStepIndicators() {
    document.querySelectorAll('.progress-step').forEach((step, index) => {
        const stepNum = index + 1;
        step.classList.remove('active', 'completed');
        
        if (stepNum < currentStep) {
            step.classList.add('completed');
        } else if (stepNum === currentStep) {
            step.classList.add('active');
        }
    });
}

function validateStep(step) {
    switch(step) {
        case 1:
            if (!selectedDoctor) {
                showToast('Please select a doctor', 'warning');
                return false;
            }
            return true;
        case 2:
            if (!selectedDate) {
                showToast('Please select a date', 'warning');
                return false;
            }
            if (!selectedTime) {
                showToast('Please select a time slot', 'warning');
                return false;
            }
            return true;
        default:
            return true;
    }
}

// ===== DOCTOR SELECTION =====
function selectDoctor(doctorId) {
    // Remove selection from all doctors
    document.querySelectorAll('.doctor-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    // Add selection to clicked doctor
    const doctorCard = document.querySelector(`[data-doctor-id="${doctorId}"]`);
    if (doctorCard) {
        doctorCard.classList.add('selected');
        
        // Find doctor data
        const doctorName = doctorCard.querySelector('h3')?.textContent.replace('Dr. ', '') || 'Doctor';
        const specialization = doctorCard.querySelector('.specialization')?.textContent || 'General Physician';
        const feeElement = doctorCard.querySelector('.fee-amount');
        const fee = feeElement ? feeElement.textContent.replace('₹', '') : '500';
        
        selectedDoctor = {
            id: doctorId,
            name: doctorName,
            specialization: specialization,
            fee: fee
        };
        
        document.getElementById('selectedDoctor').value = doctorId;
        showToast(`Dr. ${doctorName} selected`, 'success');
        
        // Auto-save selection
        saveSelection();
    }
}

// ===== FILTER DOCTORS =====
function initializeFilters() {
    const specializationFilter = document.getElementById('specializationFilter');
    const availabilityFilter = document.getElementById('availabilityFilter');
    const searchInput = document.getElementById('doctorSearch');
    
    if (specializationFilter) {
        specializationFilter.addEventListener('change', filterDoctors);
    }
    if (availabilityFilter) {
        availabilityFilter.addEventListener('change', filterDoctors);
    }
    if (searchInput) {
        searchInput.addEventListener('keyup', filterDoctors);
    }
}

function filterDoctors() {
    const specialization = document.getElementById('specializationFilter')?.value || 'all';
    const availability = document.getElementById('availabilityFilter')?.value || 'all';
    const searchTerm = document.getElementById('doctorSearch')?.value.toLowerCase() || '';
    
    const doctorCards = document.querySelectorAll('.doctor-card');
    let visibleCount = 0;
    
    doctorCards.forEach(card => {
        let showCard = true;
        
        // Filter by specialization
        if (specialization !== 'all') {
            const cardSpecialization = card.dataset.specialization;
            if (cardSpecialization !== specialization) {
                showCard = false;
            }
        }
        
        // Filter by availability
        if (availability !== 'all' && showCard) {
            const cardAvailability = card.dataset.availability;
            if (availability === 'available' && cardAvailability !== 'available') {
                showCard = false;
            }
            if (availability === 'today') {
                // This would need actual logic in production
                // For now, just show available doctors
                if (cardAvailability !== 'available') {
                    showCard = false;
                }
            }
        }
        
        // Filter by search term
        if (searchTerm && showCard) {
            const doctorName = card.dataset.name || '';
            if (!doctorName.includes(searchTerm)) {
                showCard = false;
            }
        }
        
        card.style.display = showCard ? 'block' : 'none';
        if (showCard) visibleCount++;
    });
    
    // Show/hide no results message
    const noDoctorsMsg = document.querySelector('.no-doctors');
    if (noDoctorsMsg) {
        noDoctorsMsg.style.display = visibleCount === 0 ? 'block' : 'none';
    }
}

// ===== CALENDAR =====
let currentDate = new Date();

function initializeCalendar() {
    renderCalendar();
    
    // Add event listeners for month navigation
    const prevBtn = document.querySelector('.calendar-nav:first-child');
    const nextBtn = document.querySelector('.calendar-nav:last-child');
    
    if (prevBtn) {
        prevBtn.addEventListener('click', () => changeMonth(-1));
    }
    if (nextBtn) {
        nextBtn.addEventListener('click', () => changeMonth(1));
    }
}

function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    // Update month display
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];
    document.getElementById('currentMonth').textContent = `${monthNames[month]} ${year}`;
    
    // Get first day of month and total days
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    // Clear calendar
    const calendar = document.getElementById('calendar');
    calendar.innerHTML = '';
    
    // Add weekday headers
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    weekdays.forEach(day => {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-weekday';
        dayElement.textContent = day;
        calendar.appendChild(dayElement);
    });
    
    // Add empty cells for days before month starts
    for (let i = 0; i < firstDay; i++) {
        const emptyDay = document.createElement('div');
        emptyDay.className = 'calendar-day disabled';
        calendar.appendChild(emptyDay);
    }
    
    // Add days of month
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 30); // Allow booking up to 30 days ahead
    maxDate.setHours(0, 0, 0, 0);
    
    for (let d = 1; d <= daysInMonth; d++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';
        dayElement.textContent = d;
        
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        dayElement.dataset.date = dateStr;
        
        // Check if date is valid for booking
        const dateObj = new Date(year, month, d);
        dateObj.setHours(0, 0, 0, 0);
        
        if (dateObj < today || dateObj > maxDate) {
            dayElement.classList.add('disabled');
        } else {
            if (dateObj.toDateString() === today.toDateString()) {
                dayElement.classList.add('today');
            }
            
            dayElement.addEventListener('click', function() {
                if (!this.classList.contains('disabled')) {
                    selectDate(this.dataset.date);
                }
            });
        }
        
        calendar.appendChild(dayElement);
    }
    
    // Highlight selected date if any
    if (selectedDate) {
        const selectedDay = document.querySelector(`[data-date="${selectedDate}"]`);
        if (selectedDay) {
            selectedDay.classList.add('selected');
        }
    }
}

function changeMonth(delta) {
    currentDate.setMonth(currentDate.getMonth() + delta);
    renderCalendar();
}

function selectDate(dateStr) {
    // Remove selection from all days
    document.querySelectorAll('.calendar-day').forEach(day => {
        day.classList.remove('selected');
    });
    
    // Add selection to clicked day
    const selectedDay = document.querySelector(`[data-date="${dateStr}"]`);
    if (selectedDay) {
        selectedDay.classList.add('selected');
    }
    
    selectedDate = dateStr;
    document.getElementById('selectedDate').value = dateStr;
    
    // Format date for display
    const dateObj = new Date(dateStr);
    const formattedDate = dateObj.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
    document.getElementById('confirmDate').textContent = formattedDate;
    
    // Load available time slots
    loadTimeSlots(dateStr);
    
    // Auto-save selection
    saveSelection();
}

// ===== TIME SLOTS =====
function loadTimeSlots(date) {
    const timeSlotsContainer = document.getElementById('timeSlots');
    if (!timeSlotsContainer) return;
    
    // Clear previous slots
    timeSlotsContainer.innerHTML = '';
    
    // Check if doctor is selected
    if (!selectedDoctor) {
        timeSlotsContainer.innerHTML = `
            <div class="no-slots-message">
                <i class="fas fa-user-md"></i>
                <p>Please select a doctor first</p>
            </div>
        `;
        return;
    }
    
    // Show loading
    timeSlotsContainer.innerHTML = `
        <div class="loading-slots">
            <i class="fas fa-spinner fa-spin"></i>
            <p>Loading available slots...</p>
        </div>
    `;
    
    // Fetch real availability from backend
    fetch('/patient/api/doctor-availability', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            doctor_id: selectedDoctor.id,
            date: date
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success && data.slots) {
            displayTimeSlots(data.slots);
        } else {
            timeSlotsContainer.innerHTML = `
                <div class="no-slots-message">
                    <i class="fas fa-exclamation-circle"></i>
                    <p>Error loading slots. Please try again.</p>
                </div>
            `;
        }
    })
    .catch(error => {
        console.error('Error loading slots:', error);
        timeSlotsContainer.innerHTML = `
            <div class="no-slots-message">
                <i class="fas fa-exclamation-circle"></i>
                <p>Error loading slots. Please try again.</p>
            </div>
        `;
    });
}

function displayTimeSlots(slots) {
    const timeSlotsContainer = document.getElementById('timeSlots');
    timeSlotsContainer.innerHTML = '';
    
    const availableSlots = slots.filter(slot => slot.available);
    
    if (availableSlots.length === 0) {
        timeSlotsContainer.innerHTML = `
            <div class="no-slots-message">
                <i class="fas fa-clock"></i>
                <p>No available slots for this date</p>
            </div>
        `;
        return;
    }
    
    availableSlots.forEach(slot => {
        const slotElement = document.createElement('div');
        slotElement.className = 'time-slot';
        slotElement.textContent = slot.time;
        slotElement.dataset.time = slot.time;
        
        slotElement.addEventListener('click', function() {
            selectTimeSlot(this, slot.time);
        });
        
        timeSlotsContainer.appendChild(slotElement);
    });
    
    // Highlight previously selected time if any
    if (selectedTime) {
        const selectedSlot = document.querySelector(`.time-slot[data-time="${selectedTime}"]`);
        if (selectedSlot) {
            selectedSlot.classList.add('selected');
        }
    }
}

function generateTimeSlots(date) {
    const slots = [];
    const startHour = 9; // 9 AM
    const endHour = 17; // 5 PM
    
    // Check if selected date is today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedDate = new Date(date);
    selectedDate.setHours(0, 0, 0, 0);
    const isToday = selectedDate.toDateString() === today.toDateString();
    
    // Current hour for today's slots
    const currentHour = new Date().getHours();
    
    for (let hour = startHour; hour < endHour; hour++) {
        for (let minute of [0, 30]) {
            const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
            
            // Check if slot is in the past (for today only)
            let isPast = false;
            if (isToday) {
                const slotHour = hour + (minute / 60);
                isPast = slotHour <= currentHour;
            }
            
            // Randomly mark some slots as booked for demo (but not past slots)
            const isBooked = !isPast && Math.random() > 0.7;
            
            slots.push({
                time: timeString,
                booked: isBooked || isPast,
                past: isPast
            });
        }
    }
    
    return slots;
}

function selectTimeSlot(element, timeString) {
    // Remove selection from all slots
    document.querySelectorAll('.time-slot').forEach(slot => {
        slot.classList.remove('selected');
    });
    
    // Add selection to clicked slot
    element.classList.add('selected');
    selectedTime = timeString;
    document.getElementById('selectedTime').value = timeString;
    
    // Update summary
    document.getElementById('confirmTime').textContent = timeString;
    
    // Auto-save selection
    saveSelection();
    
    showToast(`Time slot ${timeString} selected`, 'success');
}

// ===== STEP 2 DATA LOADING =====
function loadStep2Data() {
    if (!selectedDoctor) return;
    
    const infoContainer = document.getElementById('selectedDoctorInfo');
    if (infoContainer) {
        infoContainer.innerHTML = `
            <div class="selected-doctor-avatar">
                <i class="fas fa-user-md"></i>
            </div>
            <div class="selected-doctor-details">
                <h4>Dr. ${selectedDoctor.name}</h4>
                <p>${selectedDoctor.specialization}</p>
            </div>
            <button type="button" class="change-doctor" onclick="changeDoctor()">
                <i class="fas fa-sync-alt"></i> Change
            </button>
        `;
    }
    
    // If date was previously selected, reload time slots
    if (selectedDate) {
        loadTimeSlots(selectedDate);
    }
}

function changeDoctor() {
    currentStep = 1;
    selectedDoctor = null;
    selectedDate = null;
    selectedTime = null;
    document.getElementById('selectedDoctor').value = '';
    document.getElementById('selectedDate').value = '';
    document.getElementById('selectedTime').value = '';
    updateStepDisplay();
    updateStepIndicators();
    saveSelection();
}

// ===== STEP 3 DATA LOADING =====
function loadStep3Data() {
    if (selectedDoctor) {
        document.getElementById('confirmDoctor').textContent = `Dr. ${selectedDoctor.name} (${selectedDoctor.specialization})`;
        document.getElementById('consultationFee').textContent = `₹${selectedDoctor.fee}`;
        document.getElementById('totalAmount').textContent = `₹${selectedDoctor.fee}`;
        
        // Update fee when appointment type changes
        document.getElementById('appointmentType').addEventListener('change', updateTotalFee);
    }
    
    if (selectedDate) {
        const dateObj = new Date(selectedDate);
        const formattedDate = dateObj.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        document.getElementById('confirmDate').textContent = formattedDate;
    }
    
    if (selectedTime) {
        document.getElementById('confirmTime').textContent = selectedTime;
    }
}

function updateTotalFee() {
    const type = document.getElementById('appointmentType').value;
    let fee = parseInt(selectedDoctor.fee);
    
    // Adjust fee based on appointment type
    if (type === 'Video') {
        fee = fee; // Same as in-person
    } else if (type === 'Phone') {
        fee = Math.round(fee * 0.8); // 20% discount for phone consultation
    }
    
    document.getElementById('consultationFee').textContent = `₹${fee}`;
    document.getElementById('totalAmount').textContent = `₹${fee}`;
}

// ===== SAVE/LOAD SELECTION =====
function saveSelection() {
    const selection = {
        doctor: selectedDoctor,
        date: selectedDate,
        time: selectedTime,
        step: currentStep
    };
    sessionStorage.setItem('appointmentDraft', JSON.stringify(selection));
}

function loadSavedSelection() {
    const saved = sessionStorage.getItem('appointmentDraft');
    if (saved) {
        try {
            const selection = JSON.parse(saved);
            
            // Only restore if there's meaningful data
            if (selection.doctor || selection.date || selection.time) {
                showConfirmationDialog(
                    'Restore Draft',
                    'You have an incomplete appointment booking. Would you like to continue?',
                    () => {
                        if (selection.doctor) {
                            selectedDoctor = selection.doctor;
                            selectDoctor(selection.doctor.id);
                        }
                        if (selection.date) {
                            selectedDate = selection.date;
                            document.getElementById('selectedDate').value = selection.date;
                        }
                        if (selection.time) {
                            selectedTime = selection.time;
                            document.getElementById('selectedTime').value = selection.time;
                        }
                        if (selection.step) {
                            currentStep = selection.step;
                            updateStepDisplay();
                            updateStepIndicators();
                            
                            if (currentStep === 2) loadStep2Data();
                            if (currentStep === 3) loadStep3Data();
                        }
                        
                        // Refresh calendar and time slots
                        renderCalendar();
                        if (selectedDate) {
                            loadTimeSlots(selectedDate);
                        }
                    },
                    () => {
                        sessionStorage.removeItem('appointmentDraft');
                    }
                );
            }
        } catch (e) {
            console.error('Error loading saved selection:', e);
            sessionStorage.removeItem('appointmentDraft');
        }
    }
}

// Auto-save on changes
document.addEventListener('click', function() {
    saveSelection();
});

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
                z-index: 4000;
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

// ===== CONFIRMATION DIALOG =====
function showConfirmationDialog(title, message, onConfirm, onCancel) {
    // Create modal element
    const modal = document.createElement('div');
    modal.className = 'confirmation-modal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 400px;">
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
                <button class="btn-secondary" onclick="handleCancel()">No</button>
                <button class="btn-primary" onclick="handleConfirm()">Yes</button>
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
                z-index: 5000;
                animation: fadeIn 0.3s ease;
            }
            .confirmation-modal .modal-content {
                background: white;
                border-radius: 12px;
                overflow: hidden;
                animation: slideUp 0.3s ease;
            }
            .confirmation-modal .modal-header {
                padding: 16px 20px;
                background: #F8FAFD;
                border-bottom: 1px solid #E5E9F0;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .confirmation-modal .modal-header h3 {
                font-size: 1.1rem;
                font-weight: 600;
            }
            .confirmation-modal .modal-close {
                background: none;
                border: none;
                font-size: 1.2rem;
                cursor: pointer;
                color: #95A5A6;
            }
            .confirmation-modal .modal-body {
                padding: 20px;
            }
            .confirmation-modal .modal-footer {
                padding: 16px 20px;
                border-top: 1px solid #E5E9F0;
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .confirmation-modal .btn-secondary {
                padding: 8px 16px;
                border: 1px solid #E5E9F0;
                background: white;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            .confirmation-modal .btn-secondary:hover {
                background: #F8FAFD;
            }
            .confirmation-modal .btn-primary {
                padding: 8px 16px;
                background: #2A7A8C;
                color: white;
                border: none;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            .confirmation-modal .btn-primary:hover {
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
    }

    document.body.appendChild(modal);

    // Handle confirm
    window.handleConfirm = function() {
        if (onConfirm) onConfirm();
        modal.remove();
        delete window.handleConfirm;
        delete window.handleCancel;
    };

    // Handle cancel
    window.handleCancel = function() {
        if (onCancel) onCancel();
        modal.remove();
        delete window.handleConfirm;
        delete window.handleCancel;
    };
}

// ===== FORM SUBMISSION =====
document.getElementById('appointmentForm')?.addEventListener('submit', function(e) {
    if (!validateStep(3)) {
        e.preventDefault();
    } else {
        // Clear draft on successful submission
        sessionStorage.removeItem('appointmentDraft');
    }
});

// ===== EXPORT FUNCTIONS =====
window.selectDoctor = selectDoctor;
window.filterDoctors = filterDoctors;
window.changeMonth = changeMonth;
window.previousStep = previousStep;
window.nextStep = nextStep;
window.changeDoctor = changeDoctor;
window.showToast = showToast;