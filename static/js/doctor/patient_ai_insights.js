// AI Clinical Insights JavaScript
// Extending the doctor dashboard functionality

document.addEventListener('DOMContentLoaded', function() {
    initializeTextareaCounter();
    initializeSidebar(); // Reuse from dashboard
    initializeNotifications(); // Reuse from dashboard
    
    // Check if there's any saved note in session storage
    loadSavedNote();
});

// ===== TEXTAREA COUNTER =====
function initializeTextareaCounter() {
    const textarea = document.getElementById('clinicalNote');
    const charCount = document.getElementById('charCount');
    
    if (textarea && charCount) {
        // Update counter on input
        textarea.addEventListener('input', function() {
            const count = this.value.length;
            charCount.textContent = `${count} characters`;
            
            // Visual feedback for minimum length
            if (count > 0 && count < 10) {
                charCount.style.color = 'var(--warning)';
            } else if (count >= 10) {
                charCount.style.color = 'var(--success)';
            } else {
                charCount.style.color = 'var(--text-light)';
            }
        });
    }
}

// ===== NOTE ANALYSIS =====
function analyzeNote() {
    const note = document.getElementById('clinicalNote').value.trim();
    
    if (!note) {
        showToast('Please enter clinical notes to analyze', 'warning');
        return;
    }
    
    if (note.length < 10) {
        showToast('Please enter at least 10 characters', 'warning');
        return;
    }
    
    // Save note to session storage
    sessionStorage.setItem('clinicalNote', note);
    
    // Show loading, hide empty state and results
    document.getElementById('analyzeBtn').disabled = true;
    document.getElementById('loading').style.display = 'block';
    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('results').innerHTML = '';
    
    // Get patient ID from hidden input
    const patientId = document.getElementById('patientId').value;
    
    // Make API call
    fetch('/doctor/analyze-clinical-note', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            note: note,
            patient_id: patientId
        })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
    })
    .then(data => {
        document.getElementById('analyzeBtn').disabled = false;
        document.getElementById('loading').style.display = 'none';
        
        if (data.success) {
            displayResults(data.analysis);
            showToast('Analysis complete!', 'success');
        } else {
            showToast('Error: ' + (data.error || 'Unknown error occurred'), 'error');
            document.getElementById('emptyState').style.display = 'block';
        }
    })
    .catch(error => {
        console.error('Error:', error);
        document.getElementById('analyzeBtn').disabled = false;
        document.getElementById('loading').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        showToast('Connection error. Please try again.', 'error');
    });
}

// ===== DISPLAY RESULTS =====
function displayResults(analysis) {
    const resultsDiv = document.getElementById('results');
    let html = '<div class="results-grid">';
    
    let hasResults = false;
    
    // Medications
    if (analysis.medications && analysis.medications.length > 0) {
        hasResults = true;
        html += `
            <div class="result-card">
                <h3>
                    <i class="fas fa-pills"></i> 
                    Medications (${analysis.medications.length})
                    <span class="badge ai-badge" style="margin-left: auto;">AI Detected</span>
                </h3>
                <div class="entity-list">
        `;
        
        analysis.medications.forEach(med => {
            const confidence = Math.round(med.confidence * 100);
            html += `
                <div class="entity-item">
                    <span class="entity-name">${escapeHtml(med.text)}</span>
                    <span class="entity-confidence">Confidence: ${confidence}%</span>
                    <div class="confidence-bar">
                        <div class="confidence-fill" style="width: ${confidence}%"></div>
                    </div>
                </div>
            `;
        });
        
        html += `</div></div>`;
    }
    
    // Diagnoses
    if (analysis.diagnoses && analysis.diagnoses.length > 0) {
        hasResults = true;
        html += `
            <div class="result-card">
                <h3>
                    <i class="fas fa-stethoscope"></i> 
                    Diagnoses (${analysis.diagnoses.length})
                    <span class="badge ai-badge" style="margin-left: auto;">AI Detected</span>
                </h3>
                <div class="entity-list">
        `;
        
        analysis.diagnoses.forEach(diag => {
            const confidence = Math.round(diag.confidence * 100);
            html += `
                <div class="entity-item">
                    <span class="entity-name">${escapeHtml(diag.text)}</span>
                    <span class="entity-confidence">Confidence: ${confidence}%</span>
                    <div class="confidence-bar">
                        <div class="confidence-fill" style="width: ${confidence}%"></div>
                    </div>
                </div>
            `;
        });
        
        html += `</div></div>`;
    }
    
    // Tests
    if (analysis.tests && analysis.tests.length > 0) {
        hasResults = true;
        html += `
            <div class="result-card">
                <h3>
                    <i class="fas fa-flask"></i> 
                    Tests (${analysis.tests.length})
                    <span class="badge ai-badge" style="margin-left: auto;">AI Detected</span>
                </h3>
                <div class="entity-list">
        `;
        
        analysis.tests.forEach(test => {
            html += `
                <div class="entity-item">
                    <span class="entity-name">${escapeHtml(test.text)}</span>
                </div>
            `;
        });
        
        html += `</div></div>`;
    }
    
    html += '</div>';
    
    if (!hasResults) {
        html = `
            <div class="empty-state">
                <div class="empty-state-icon">
                    <i class="fas fa-robot"></i>
                </div>
                <h3>No Medical Entities Found</h3>
                <p>The AI couldn't find any medications, diagnoses, or tests in the text.</p>
                <div class="example-notes">
                    <h4><i class="fas fa-lightbulb"></i> Tips for better results:</h4>
                    <ul>
                        <li><i class="fas fa-check-circle"></i> Use complete sentences</li>
                        <li><i class="fas fa-check-circle"></i> Include specific medication names and dosages</li>
                        <li><i class="fas fa-check-circle"></i> Mention diagnoses with standard medical terms</li>
                        <li><i class="fas fa-check-circle"></i> List any recommended tests or procedures</li>
                    </ul>
                </div>
            </div>
        `;
    }
    
    resultsDiv.innerHTML = html;
    
    // Scroll to results
    resultsDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ===== UTILITY FUNCTIONS =====
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function loadSavedNote() {
    const savedNote = sessionStorage.getItem('clinicalNote');
    if (savedNote) {
        document.getElementById('clinicalNote').value = savedNote;
        // Trigger counter update
        const event = new Event('input');
        document.getElementById('clinicalNote').dispatchEvent(event);
    }
}

// ===== SHOW TOAST (reuse from dashboard) =====
function showToast(message, type = 'info') {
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

// ===== CLEAR NOTE =====
function clearNote() {
    if (confirm('Clear the clinical note?')) {
        document.getElementById('clinicalNote').value = '';
        sessionStorage.removeItem('clinicalNote');
        
        // Trigger counter update
        const event = new Event('input');
        document.getElementById('clinicalNote').dispatchEvent(event);
        
        // Reset UI
        document.getElementById('results').innerHTML = '';
        document.getElementById('emptyState').style.display = 'block';
        
        showToast('Note cleared', 'info');
    }
}

// ===== EXPORT FUNCTIONS =====
window.analyzeNote = analyzeNote;
window.clearNote = clearNote;
window.showToast = showToast;