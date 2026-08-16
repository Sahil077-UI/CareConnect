// ===== GENERATE BILL JAVASCRIPT =====

let selectedItems = new Set();
let itemDetails = new Map(); // Store item details for form submission

document.addEventListener('DOMContentLoaded', function() {
    // Initialize selected items from checkboxes
    document.querySelectorAll('.checkbox-input:checked').forEach(checkbox => {
        const itemId = parseInt(checkbox.value);
        selectedItems.add(itemId);
        
        // Store item details
        const qtyInput = document.getElementById(`qty-${itemId}`);
        const priceInput = document.getElementById(`price-${itemId}`);
        
        if (qtyInput && priceInput) {
            itemDetails.set(itemId, {
                id: itemId,
                name: document.getElementById(`hidden-name-${itemId}`)?.value || '',
                quantity: parseInt(qtyInput.value) || 0,
                price: parseFloat(priceInput.value) || 0
            });
        }
    });
    
    // Update all item totals
    updateAllItemTotals();
    
    // Calculate initial total
    calculateTotal();
    
    // Auto-hide flash messages
    setTimeout(function() {
        document.querySelectorAll('.flash-message').forEach(alert => {
            if (alert) {
                alert.style.animation = 'slideIn 0.3s ease reverse';
                setTimeout(() => {
                    if (alert.parentElement) {
                        alert.remove();
                    }
                }, 300);
            }
        });
    }, 5000);
});

// Toggle item selection
function toggleItem(itemId) {
    const checkbox = document.getElementById(`check-${itemId}`);
    if (!checkbox) return;
    
    const item = document.getElementById(`item-${itemId}`);
    const qtyInput = document.getElementById(`qty-${itemId}`);
    const priceInput = document.getElementById(`price-${itemId}`);
    
    if (!item || !qtyInput || !priceInput) return;
    
    const qtyBtns = item.querySelectorAll('.qty-btn');
    
    if (checkbox.checked) {
        selectedItems.add(itemId);
        item.classList.add('selected');
        qtyInput.disabled = false;
        priceInput.disabled = false;
        qtyBtns.forEach(btn => {
            if (btn) btn.disabled = false;
        });
        
        // Store item details
        itemDetails.set(itemId, {
            id: itemId,
            name: document.getElementById(`hidden-name-${itemId}`)?.value || '',
            quantity: parseInt(qtyInput.value) || 0,
            price: parseFloat(priceInput.value) || 0
        });
    } else {
        selectedItems.delete(itemId);
        item.classList.remove('selected');
        qtyInput.disabled = true;
        priceInput.disabled = true;
        qtyBtns.forEach(btn => {
            if (btn) btn.disabled = true;
        });
        
        // Reset quantity to 0 when unchecked
        qtyInput.value = 0;
        const hiddenQty = document.getElementById(`hidden-qty-${itemId}`);
        if (hiddenQty) hiddenQty.value = 0;
        
        // Remove from item details
        itemDetails.delete(itemId);
    }
    
    updateItemTotal(itemId);
    calculateTotal();
}

// Update price for an item
function updatePrice(itemId) {
    const priceInput = document.getElementById(`price-${itemId}`);
    if (!priceInput) return;
    
    const price = parseFloat(priceInput.value) || 0;
    
    if (itemDetails.has(itemId)) {
        const details = itemDetails.get(itemId);
        details.price = price;
        itemDetails.set(itemId, details);
    }
    
    updateItemTotal(itemId);
    calculateTotal();
}

// Increment quantity
function incrementQuantity(itemId) {
    const input = document.getElementById(`qty-${itemId}`);
    if (!input) return;
    
    const max = parseInt(input.getAttribute('max')) || 0;
    let value = parseInt(input.value) || 0;
    
    if (value < max) {
        value++;
        input.value = value;
        const hiddenQty = document.getElementById(`hidden-qty-${itemId}`);
        if (hiddenQty) hiddenQty.value = value;
        
        // Update stored details
        if (itemDetails.has(itemId)) {
            const details = itemDetails.get(itemId);
            details.quantity = value;
            itemDetails.set(itemId, details);
        }
        
        updateItemTotal(itemId);
        calculateTotal();
    }
}

// Decrement quantity
function decrementQuantity(itemId) {
    const input = document.getElementById(`qty-${itemId}`);
    if (!input) return;
    
    let value = parseInt(input.value) || 0;
    
    if (value > 0) {
        value--;
        input.value = value;
        const hiddenQty = document.getElementById(`hidden-qty-${itemId}`);
        if (hiddenQty) hiddenQty.value = value;
        
        // Update stored details
        if (itemDetails.has(itemId)) {
            const details = itemDetails.get(itemId);
            details.quantity = value;
            itemDetails.set(itemId, details);
        }
        
        updateItemTotal(itemId);
        calculateTotal();
    }
}

// Update individual item total
function updateItemTotal(itemId) {
    const qtyInput = document.getElementById(`qty-${itemId}`);
    const priceInput = document.getElementById(`price-${itemId}`);
    const totalSpan = document.getElementById(`total-${itemId}`);
    
    if (!qtyInput || !priceInput || !totalSpan) return;
    
    const qty = parseInt(qtyInput.value) || 0;
    const price = parseFloat(priceInput.value) || 0;
    const total = qty * price;
    
    totalSpan.textContent = `₹${total.toFixed(2)}`;
}

// Update all item totals
function updateAllItemTotals() {
    document.querySelectorAll('[id^="qty-"]').forEach(input => {
        if (input && input.id) {
            const itemId = input.id.replace('qty-', '');
            if (itemId && !isNaN(parseInt(itemId))) {
                updateItemTotal(parseInt(itemId));
            }
        }
    });
}

// Calculate total bill amount
function calculateTotal() {
    let subtotal = 0;
    
    // Calculate from selected items
    selectedItems.forEach(itemId => {
        const qtyInput = document.getElementById(`qty-${itemId}`);
        const priceInput = document.getElementById(`price-${itemId}`);
        
        if (qtyInput && priceInput) {
            const qty = parseInt(qtyInput.value) || 0;
            const price = parseFloat(priceInput.value) || 0;
            subtotal += qty * price;
        }
    });
    
    // Get discount and tax
    const discountInput = document.getElementById('discount');
    const taxInput = document.getElementById('tax');
    const roundOffCheck = document.getElementById('roundOff');
    
    let discount = discountInput ? (parseFloat(discountInput.value) || 0) : 0;
    const taxPercent = taxInput ? (parseFloat(taxInput.value) || 0) : 0;
    
    // Validate discount (can't exceed subtotal)
    if (discount > subtotal) {
        discount = subtotal;
        if (discountInput) discountInput.value = discount;
        showNotification('Discount cannot exceed subtotal', 'warning');
    }
    
    // Calculate tax and total
    const taxable = subtotal - discount;
    const tax = (taxable * taxPercent) / 100;
    let total = taxable + tax;
    
    // Round off if enabled
    if (roundOffCheck && roundOffCheck.checked) {
        total = Math.round(total);
    }
    
    // Update display
    const subtotalSpan = document.getElementById('subtotal');
    const discountSpan = document.getElementById('discountDisplay');
    const taxSpan = document.getElementById('taxDisplay');
    const totalSpan = document.getElementById('total');
    const amountWordsSpan = document.getElementById('amountInWords');
    
    if (subtotalSpan) subtotalSpan.textContent = `₹${subtotal.toFixed(2)}`;
    if (discountSpan) discountSpan.textContent = `- ₹${discount.toFixed(2)}`;
    if (taxSpan) taxSpan.textContent = `₹${tax.toFixed(2)}`;
    if (totalSpan) totalSpan.textContent = `₹${total.toFixed(2)}`;
    
    // Update amount in words
    if (amountWordsSpan) amountWordsSpan.textContent = numberToWords(total);
}

// Payment method selection
function selectPaymentMethod(method) {
    document.querySelectorAll('.method-btn').forEach(btn => {
        if (btn) btn.classList.remove('active');
    });
    
    const methodBtn = document.getElementById(`method-${method}`);
    if (methodBtn) methodBtn.classList.add('active');
    
    const paymentMethodInput = document.getElementById('payment_method');
    if (paymentMethodInput) paymentMethodInput.value = method;
}

// Toggle insurance section
function toggleInsurance() {
    const insuranceSection = document.getElementById('insuranceSection');
    const insuranceToggle = document.getElementById('insuranceToggle');
    
    if (!insuranceSection || !insuranceToggle) return;
    
    if (insuranceToggle.checked) {
        insuranceSection.style.display = 'block';
        insuranceSection.style.animation = 'slideIn 0.3s ease';
    } else {
        insuranceSection.style.display = 'none';
    }
}

// Preview bill
function previewBill() {
    if (selectedItems.size === 0) {
        showNotification('Please select at least one medicine to bill', 'warning');
        return;
    }
    
    const subtotalSpan = document.getElementById('subtotal');
    const discountSpan = document.getElementById('discountDisplay');
    const taxSpan = document.getElementById('taxDisplay');
    const totalSpan = document.getElementById('total');
    const amountWordsSpan = document.getElementById('amountInWords');
    
    const subtotal = subtotalSpan ? subtotalSpan.textContent : '₹0.00';
    const discount = discountSpan ? discountSpan.textContent : '- ₹0.00';
    const tax = taxSpan ? taxSpan.textContent : '₹0.00';
    const total = totalSpan ? totalSpan.textContent : '₹0.00';
    
    const activeMethod = document.querySelector('.method-btn.active span');
    const paymentMethod = activeMethod ? activeMethod.textContent : 'Cash';
    
    // Get order details from the page
    const headerTitle = document.querySelector('.header-title p');
    let orderId = window.location.pathname.split('/').pop() || '{{ order.id }}';
    let patientName = '{{ order.patient_name }}';
    
    if (headerTitle) {
        const text = headerTitle.textContent;
        const orderMatch = text.match(/#(\d+)/);
        if (orderMatch) orderId = orderMatch[1];
        
        const patientMatch = text.match(/•\s*(.+)/);
        if (patientMatch) patientName = patientMatch[1];
    }
    
    let previewHtml = `
        <div class="text-center mb-4">
            <h4>CareConnect Hospital</h4>
            <p class="text-muted">Pharmacy Bill Preview</p>
            <hr>
        </div>
        <div class="row mb-3">
            <div class="col-6">
                <p><strong>Order #:</strong> ${orderId}</p>
                <p><strong>Patient:</strong> ${patientName}</p>
            </div>
            <div class="col-6 text-end">
                <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
                <p><strong>Payment:</strong> ${paymentMethod}</p>
            </div>
        </div>
        <table class="table table-sm">
            <thead>
                <tr>
                    <th>Medicine</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th>Total</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    selectedItems.forEach(itemId => {
        const nameInput = document.getElementById(`hidden-name-${itemId}`);
        const qtyInput = document.getElementById(`qty-${itemId}`);
        const priceInput = document.getElementById(`price-${itemId}`);
        
        if (nameInput && qtyInput && priceInput) {
            const name = nameInput.value;
            const qty = parseInt(qtyInput.value) || 0;
            const price = parseFloat(priceInput.value) || 0;
            const itemTotal = qty * price;
            
            if (qty > 0) {
                previewHtml += `
                    <tr>
                        <td>${name}</td>
                        <td>${qty}</td>
                        <td>₹${price.toFixed(2)}</td>
                        <td>₹${itemTotal.toFixed(2)}</td>
                    </tr>
                `;
            }
        }
    });
    
    previewHtml += `
            </tbody>
        </table>
        <hr>
        <div class="row">
            <div class="col-6"></div>
            <div class="col-6">
                <p class="d-flex justify-content-between">
                    <span>Subtotal:</span>
                    <span>${subtotal}</span>
                </p>
                <p class="d-flex justify-content-between">
                    <span>Discount:</span>
                    <span class="text-success">${discount}</span>
                </p>
                <p class="d-flex justify-content-between">
                    <span>Tax:</span>
                    <span>${tax}</span>
                </p>
                <hr>
                <h5 class="d-flex justify-content-between">
                    <span>Total:</span>
                    <span>${total}</span>
                </h5>
                <p class="small text-muted mt-2">${amountWordsSpan ? amountWordsSpan.textContent : 'Zero rupees only'}</p>
            </div>
        </div>
    `;
    
    const previewContent = document.getElementById('previewContent');
    if (previewContent) {
        previewContent.innerHTML = previewHtml;
        
        const previewModal = document.getElementById('previewModal');
        if (previewModal) {
            // Check if Bootstrap is available
            if (typeof bootstrap !== 'undefined') {
                const modal = new bootstrap.Modal(previewModal);
                modal.show();
            } else {
                // Fallback
                previewModal.style.display = 'block';
                previewModal.classList.add('show');
                previewModal.style.backgroundColor = 'rgba(0,0,0,0.5)';
            }
        }
    }
}

// Reset form
function resetForm() {
    if (confirm('Reset all selections and changes?')) {
        location.reload();
    }
}

// Submit bill form via AJAX
// Submit bill form via AJAX
function submitBillForm() {
    if (selectedItems.size === 0) {
        showNotification('Please select at least one medicine to bill', 'error');
        return false;
    }
    
    let hasQuantity = false;
    selectedItems.forEach(itemId => {
        const qtyInput = document.getElementById(`qty-${itemId}`);
        if (qtyInput && parseInt(qtyInput.value) > 0) {
            hasQuantity = true;
        }
    });
    
    if (!hasQuantity) {
        showNotification('Please select quantity for at least one medicine', 'error');
        return false;
    }
    
    // Show confirmation dialog
    if (!confirm('Generate bill? This will update inventory and create a permanent record.')) {
        return false;
    }
    
    // Prepare data as JSON
    const items = [];
    selectedItems.forEach(itemId => {
        const qtyInput = document.getElementById(`qty-${itemId}`);
        const priceInput = document.getElementById(`price-${itemId}`);
        const nameInput = document.getElementById(`hidden-name-${itemId}`);
        
        if (qtyInput && priceInput && nameInput) {
            const qty = parseInt(qtyInput.value);
            if (qty > 0) {
                items.push({
                    id: itemId,
                    medicine_id: itemId,
                    medicine_name: nameInput.value,
                    quantity: qty,
                    unit_price: parseFloat(priceInput.value) || 0
                });
            }
        }
    });
    
    // Get form values
    const discount = parseFloat(document.getElementById('discount')?.value) || 0;
    const tax_percentage = parseFloat(document.getElementById('tax')?.value) || 5;
    const payment_method = document.getElementById('payment_method')?.value || 'Cash';
    const notes = document.querySelector('textarea[name="notes"]')?.value || '';
    
    // Get insurance details if enabled
    let insurance_provider = null;
    let insurance_claim_number = null;
    if (document.getElementById('insuranceToggle')?.checked) {
        insurance_provider = document.querySelector('input[name="insurance_provider"]')?.value || null;
        insurance_claim_number = document.querySelector('input[name="insurance_claim_number"]')?.value || null;
    }
    
    // Get prescription ID from hidden input
    const prescription_id = document.querySelector('input[name="prescription_id"]')?.value || null;
    const order_id = document.querySelector('input[name="order_id"]')?.value || window.location.pathname.split('/').pop();
    
    // Prepare request body
    const requestBody = {
        items: items,
        discount: discount,
        tax_percentage: tax_percentage,
        payment_method: payment_method,
        insurance_provider: insurance_provider,
        insurance_claim_number: insurance_claim_number,
        notes: notes,
        prescription_id: prescription_id,
        order_id: parseInt(order_id)
    };
    
    console.log('Sending request:', requestBody);
    
    // Show loading state
    const submitBtn = document.querySelector('.btn-generate');
    if (!submitBtn) return false;
    
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';
    submitBtn.disabled = true;
    
    // Get the form action URL
    const actionUrl = `/pharmacist/bills/generate/${order_id}`;
    
    // Submit via AJAX with JSON
    fetch(actionUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'Accept': 'application/json'
        },
        body: JSON.stringify(requestBody)
    })
    .then(response => {
        console.log('Response status:', response.status);
        console.log('Response headers:', response.headers);
        
        // Check if response is JSON
        const contentType = response.headers.get('content-type');
        console.log('Content-Type:', contentType);
        
        if (contentType && contentType.includes('application/json')) {
            return response.json().then(data => {
                return {
                    status: response.status,
                    ok: response.ok,
                    data: data
                };
            });
        } else {
            // Not JSON - probably an error page
            return response.text().then(text => {
                console.error('Received HTML instead of JSON:', text.substring(0, 200));
                throw new Error('Server returned HTML instead of JSON. Status: ' + response.status);
            });
        }
    })
    .then(({status, ok, data}) => {
        console.log('Response data:', data);
        
        if (ok && data.success) {
            showNotification(data.message || 'Bill generated successfully!', 'success');
            setTimeout(() => {
                if (data.redirect_url) {
                    window.location.href = data.redirect_url;
                } else if (data.bill_id) {
                    window.location.href = `/pharmacist/bills/${data.bill_id}`;
                } else {
                    window.location.href = '/pharmacist/bills';
                }
            }, 1500);
        } else {
            showNotification(data?.error || 'Error generating bill', 'error');
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
        }
    })
    .catch(error => {
        console.error('Fetch error:', error);
        showNotification(error.message || 'Error generating bill. Please try again.', 'error');
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    });
}

// Show notification
function showNotification(message, type = 'info') {
    // Create notification container if it doesn't exist
    let container = document.querySelector('.flash-messages');
    if (!container) {
        container = document.createElement('div');
        container.className = 'flash-messages';
        container.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 9999; display: flex; flex-direction: column; gap: 10px;';
        document.body.appendChild(container);
    }
    
    const notification = document.createElement('div');
    notification.className = `flash-message flash-${type}`;
    
    let icon = 'info-circle';
    if (type === 'success') icon = 'check-circle';
    if (type === 'error') icon = 'times-circle';
    if (type === 'warning') icon = 'exclamation-triangle';
    
    notification.innerHTML = `
        <i class="fas fa-${icon}"></i>
        <span style="flex: 1;">${message}</span>
        <button class="flash-close" style="background: none; border: none; color: inherit; cursor: pointer; opacity: 0.7;">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    notification.style.cssText = `
        padding: 15px 20px;
        border-radius: 8px;
        background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#F44336' : type === 'warning' ? '#FF9800' : '#2196F3'};
        color: white;
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 300px;
        animation: slideIn 0.3s ease;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    
    container.appendChild(notification);
    
    // Add close button functionality
    const closeBtn = notification.querySelector('.flash-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', function() {
            notification.remove();
        });
    }
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.style.animation = 'slideIn 0.3s ease reverse';
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
            }, 300);
        }
    }, 5000);
}

// Convert number to words
function numberToWords(num) {
    if (num === 0) return 'Zero rupees only';
    
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    
    function convertLessThanThousand(n) {
        if (n === 0) return '';
        if (n < 10) return ones[n];
        if (n < 20) return teens[n - 10];
        if (n < 100) {
            const ten = Math.floor(n / 10);
            const one = n % 10;
            return tens[ten] + (one ? ' ' + ones[one] : '');
        }
        const hundred = Math.floor(n / 100);
        const remainder = n % 100;
        return ones[hundred] + ' Hundred' + (remainder ? ' ' + convertLessThanThousand(remainder) : '');
    }
    
    let rupees = Math.floor(num);
    let paise = Math.round((num - rupees) * 100);
    
    let result = '';
    if (rupees > 0) {
        if (rupees >= 1000) {
            let thousands = Math.floor(rupees / 1000);
            result += convertLessThanThousand(thousands) + ' Thousand ';
            rupees %= 1000;
        }
        if (rupees > 0) {
            result += convertLessThanThousand(rupees);
        }
        result += ' Rupees';
    }
    
    if (paise > 0) {
        result += ' and ' + convertLessThanThousand(paise) + ' Paise';
    }
    
    return result + ' only';
}

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    // Ctrl + Enter to submit form
    if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        submitBillForm();
    }
    
    // Ctrl + P to print preview
    if (e.ctrlKey && e.key === 'p') {
        e.preventDefault();
        previewBill();
    }
    
    // Escape to close modal
    if (e.key === 'Escape') {
        const modal = document.querySelector('.modal.show');
        if (modal) {
            if (typeof bootstrap !== 'undefined') {
                const modalInstance = bootstrap.Modal.getInstance(modal);
                if (modalInstance) {
                    modalInstance.hide();
                }
            } else {
                modal.style.display = 'none';
                modal.classList.remove('show');
            }
        }
    }
});

// Add animation styles if not present
if (!document.querySelector('#bill-animation-styles')) {
    const style = document.createElement('style');
    style.id = 'bill-animation-styles';
    style.textContent = `
        @keyframes slideIn {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
    `;
    document.head.appendChild(style);
}