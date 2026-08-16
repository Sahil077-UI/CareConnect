// Create Prescription JavaScript

document.addEventListener('DOMContentLoaded', function() {
    initializeMedicineCounter();
    initializeTestCounter();
    initializeFormValidation();
});

let medicineCount = 1;
let testCount = 1;

// ===== MEDICINE FUNCTIONS =====
function addMedicine() {
    const container = document.getElementById('medicines-container');
    const count = container.children.length;
    const newId = `medicine-${count}`;
    
    const html = `
        <div class="medicine-item" id="${newId}">
            <div class="medicine-fields">
                <div class="form-group">
                    <label>Medicine Name</label>
                    <input type="text" name="medicine_name[]" class="form-control" placeholder="e.g., Amoxicillin" required>
                </div>
                <div class="form-group">
                    <label>Dosage</label>
                    <input type="text" name="dosage[]" class="form-control" placeholder="e.g., 500mg" required>
                </div>
                <div class="form-group">
                    <label>Duration</label>
                    <input type="text" name="duration[]" class="form-control" placeholder="e.g., 7 days" required>
                </div>
                <button type="button" class="btn-remove" onclick="removeMedicine('${newId}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
    
    container.insertAdjacentHTML('beforeend', html);
}

function removeMedicine(id) {
    const element = document.getElementById(id);
    if (element) {
        element.remove();
    }
}

// ===== TEST FUNCTIONS =====
function addTest() {
    const container = document.getElementById('tests-container');
    const newId = `test-${testCount}`;
    
    const div = document.createElement('div');
    div.className = 'test-item';
    div.id = newId;
    div.innerHTML = `
        <div class="test-fields">
            <div class="form-group">
                <input type="text" name="tests[]" class="form-control" placeholder="Enter test name" required>
            </div>
            <button type="button" class="btn-remove" onclick="removeTest('${newId}')">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `;
    
    container.appendChild(div);
    testCount++;
}

function removeTest(id) {
    const element = document.getElementById(id);
    if (element) {
        element.remove();
    }
}

// ===== INITIALIZE COUNTERS =====
function initializeMedicineCounter() {
    // Count existing medicine items
    medicineCount = document.querySelectorAll('.medicine-item').length;
    if (medicineCount === 0) medicineCount = 1;
}

function initializeTestCounter() {
    // Count existing test items
    testCount = document.querySelectorAll('.test-item').length;
    if (testCount === 0) testCount = 1;
}

// ===== FORM VALIDATION =====
function initializeFormValidation() {
    const form = document.getElementById('prescriptionForm');
    if (!form) return;

    form.addEventListener('submit', function(e) {
        let isValid = true;
        
        // Validate diagnosis
        const diagnosis = document.getElementById('diagnosis');
        if (!diagnosis.value.trim()) {
            showError(diagnosis, 'Diagnosis is required');
            isValid = false;
        }
        
        // Validate at least one medicine
        const medicineInputs = document.querySelectorAll('input[name="medicine_name[]"]');
        let hasMedicine = false;
        medicineInputs.forEach(input => {
            if (input.value.trim()) hasMedicine = true;
        });
        
        if (!hasMedicine) {
            showToast('Please add at least one medicine', 'warning');
            isValid = false;
        }
        
        if (!isValid) {
            e.preventDefault();
        }
    });
}

function showError(field, message) {
    field.style.borderColor = 'var(--danger)';
    
    // Remove existing error message
    const existingError = field.parentNode.querySelector('.error-message');
    if (existingError) {
        existingError.remove();
    }
    
    // Add error message
    const error = document.createElement('div');
    error.className = 'error-message';
    error.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${message}`;
    error.style.cssText = `
        color: var(--danger);
        font-size: 0.8rem;
        margin-top: 4px;
        display: flex;
        align-items: center;
        gap: 4px;
    `;
    
    field.parentNode.appendChild(error);
    
    // Clear error on input
    field.addEventListener('input', function() {
        this.style.borderColor = '';
        const errorMsg = this.parentNode.querySelector('.error-message');
        if (errorMsg) errorMsg.remove();
    }, { once: true });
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
window.addMedicine = addMedicine;
window.removeMedicine = removeMedicine;
window.addTest = addTest;
window.removeTest = removeTest;