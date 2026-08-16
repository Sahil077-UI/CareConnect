// ===== CREATE ORDER JAVASCRIPT =====

let itemCount = 0;

// Initialize with one item row on page load
document.addEventListener('DOMContentLoaded', function() {
    addItemRow();
    
    // Close search results when clicking outside
    document.addEventListener('click', function(e) {
        if (!e.target.classList.contains('medicine-input')) {
            document.querySelectorAll('.search-results').forEach(el => {
                el.style.display = 'none';
            });
        }
    });
    
    // Form validation
    const orderForm = document.getElementById('orderForm');
    if (orderForm) {
        orderForm.addEventListener('submit', validateForm);
    }
});

function addItemRow() {
    itemCount++;
    const container = document.getElementById('itemsContainer');
    
    const newRow = document.createElement('div');
    newRow.className = 'item-row';
    newRow.id = `itemRow${itemCount}`;
    newRow.innerHTML = `
        <div class="row align-items-end">
            <div class="col-md-5">
                <label class="form-label">Medicine Name <span class="text-danger">*</span></label>
                <div class="medicine-search">
                    <input type="text" 
                           name="medicine_name[]" 
                           class="form-control medicine-input" 
                           placeholder="Type to search medicine..."
                           onkeyup="searchMedicine(this, ${itemCount})"
                           autocomplete="off"
                           required>
                    <div class="search-results" id="searchResults${itemCount}"></div>
                </div>
                <input type="hidden" name="medicine_id[]" id="medicineId${itemCount}">
            </div>
            <div class="col-md-2">
                <label class="form-label">Quantity <span class="text-danger">*</span></label>
                <input type="number" 
                       name="quantity[]" 
                       class="form-control" 
                       min="1" 
                       value="1" 
                       onchange="validateQuantity(this)"
                       required>
            </div>
            <div class="col-md-4">
                <label class="form-label">Instructions</label>
                <input type="text" 
                       name="instructions[]" 
                       class="form-control" 
                       placeholder="e.g., After meals">
            </div>
            <div class="col-md-1">
                <button type="button" class="btn-remove-item" onclick="removeItemRow(${itemCount})" title="Remove Item">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
        <div class="row">
            <div class="col-12">
                <small class="stock-info" id="stockInfo${itemCount}"></small>
            </div>
        </div>
    `;
    
    container.appendChild(newRow);
    
    // Add animation class
    newRow.style.animation = 'slideIn 0.3s ease';
}

function removeItemRow(rowId) {
    const row = document.getElementById(`itemRow${rowId}`);
    const totalRows = document.querySelectorAll('.item-row').length;
    
    if (totalRows > 1) {
        // Add fade out animation
        row.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => {
            row.remove();
        }, 200);
    } else {
        showNotification('At least one medicine is required', 'warning');
    }
}

function searchMedicine(input, rowId) {
    const searchTerm = input.value.trim();
    const resultsDiv = document.getElementById(`searchResults${rowId}`);
    
    if (searchTerm.length < 2) {
        resultsDiv.style.display = 'none';
        return;
    }
    
    // Show loading state
    resultsDiv.innerHTML = '<div class="search-result-item"><i class="fas fa-spinner fa-spin"></i> Searching...</div>';
    resultsDiv.style.display = 'block';
    
    // AJAX call to search medicines
    fetch(`/pharmacist/search-medicines?q=${encodeURIComponent(searchTerm)}`)
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => {
            resultsDiv.innerHTML = '';
            
            if (data.length > 0) {
                data.forEach(medicine => {
                    const item = document.createElement('div');
                    item.className = 'search-result-item';
                    
                    const stockStatus = medicine.quantity <= medicine.low_stock_threshold ? 
                        '<span class="stock-warning"><i class="fas fa-exclamation-triangle"></i> Low Stock!</span>' : 
                        '';
                    
                    item.innerHTML = `
                        <div class="medicine-name">${escapeHtml(medicine.medicine_name)}</div>
                        <div class="stock-info">
                            <span><i class="fas fa-boxes"></i> Stock: ${medicine.quantity}</span>
                            <span><i class="fas fa-rupee-sign"></i> ₹${medicine.price}</span>
                            ${medicine.batch_no ? `<span><i class="fas fa-tag"></i> Batch: ${medicine.batch_no}</span>` : ''}
                        </div>
                        ${stockStatus}
                    `;
                    
                    item.onclick = function() {
                        selectMedicine(rowId, medicine);
                    };
                    
                    resultsDiv.appendChild(item);
                });
            } else {
                resultsDiv.innerHTML = '<div class="search-result-item"><i class="fas fa-exclamation-circle"></i> No medicines found</div>';
            }
            
            resultsDiv.style.display = 'block';
        })
        .catch(error => {
            console.error('Error:', error);
            resultsDiv.innerHTML = '<div class="search-result-item"><i class="fas fa-exclamation-triangle"></i> Error searching medicines</div>';
        });
}

function selectMedicine(rowId, medicine) {
    const row = document.getElementById(`itemRow${rowId}`);
    const input = row.querySelector('.medicine-input');
    const medicineId = document.getElementById(`medicineId${rowId}`);
    const stockInfo = document.getElementById(`stockInfo${rowId}`);
    
    input.value = medicine.medicine_name;
    medicineId.value = medicine.id;
    
    // Format stock information
    let stockHtml = `
        <i class="fas fa-boxes"></i> Available: ${medicine.quantity} units | 
        <i class="fas fa-rupee-sign"></i> Price: ₹${medicine.price}
    `;
    
    if (medicine.expiry_date) {
        const expiryDate = new Date(medicine.expiry_date).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
        stockHtml += ` | <i class="fas fa-calendar"></i> Expires: ${expiryDate}`;
    }
    
    if (medicine.batch_no) {
        stockHtml += ` | <i class="fas fa-tag"></i> Batch: ${medicine.batch_no}`;
    }
    
    // Check if stock is low
    if (medicine.quantity <= medicine.low_stock_threshold) {
        stockHtml += `<br><span class="stock-warning"><i class="fas fa-exclamation-triangle"></i> ⚠️ Low stock! Consider reordering.</span>`;
    }
    
    stockInfo.innerHTML = stockHtml;
    
    // Hide search results
    document.getElementById(`searchResults${rowId}`).style.display = 'none';
    
    // Update quantity max attribute
    const qtyInput = row.querySelector('input[name="quantity[]"]');
    if (qtyInput) {
        qtyInput.max = medicine.quantity;
        qtyInput.setAttribute('data-max', medicine.quantity);
        
        // Validate current quantity
        validateQuantity(qtyInput);
    }
    
    // Show success notification
    showNotification(`Selected: ${medicine.medicine_name}`, 'success');
}

function validateQuantity(input) {
    const value = parseInt(input.value);
    const max = parseInt(input.getAttribute('data-max')) || Infinity;
    
    if (value > max) {
        input.value = max;
        showNotification(`Maximum available quantity is ${max}`, 'warning');
    }
    
    if (value < 1) {
        input.value = 1;
    }
}

function validateForm(event) {
    const medicineIds = document.querySelectorAll('input[name="medicine_id[]"]');
    let hasEmptyMedicine = false;
    
    medicineIds.forEach(id => {
        if (!id.value) {
            hasEmptyMedicine = true;
            // Find the parent row and highlight it
            const row = id.closest('.item-row');
            row.style.borderColor = 'var(--danger)';
            setTimeout(() => {
                row.style.borderColor = '';
            }, 2000);
        }
    });
    
    if (hasEmptyMedicine) {
        event.preventDefault();
        showNotification('Please select medicines from the search results', 'error');
        return false;
    }
    
    return true;
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    
    // Set icon based on type
    let icon = 'info-circle';
    if (type === 'success') icon = 'check-circle';
    if (type === 'warning') icon = 'exclamation-triangle';
    if (type === 'error') icon = 'times-circle';
    
    notification.innerHTML = `
        <i class="fas fa-${icon}"></i>
        <span>${message}</span>
    `;
    
    // Style the notification
    Object.assign(notification.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        padding: '12px 20px',
        background: type === 'success' ? 'var(--success)' : 
                   type === 'warning' ? 'var(--warning)' : 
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
    
    // Remove notification after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 3000);
}

// Utility function to escape HTML
function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Add keyboard support for search results
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        document.querySelectorAll('.search-results').forEach(el => {
            el.style.display = 'none';
        });
    }
});