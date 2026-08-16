// Landing Page JavaScript
// ===== AI SYMPTOM CHECKER =====
// Make sure functions are globally available
window.openSymptomChecker = function() {
    console.log('Opening symptom checker...');
    const modal = document.getElementById('symptomModal');
    if (modal) {
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    } else {
        console.error('Modal not found!');
    }
};

window.closeSymptomChecker = function() {
    console.log('Closing symptom checker...');
    const modal = document.getElementById('symptomModal');
    if (modal) {
        modal.classList.remove('show');
        document.body.style.overflow = '';
        
        // Reset form
        const symptomInput = document.getElementById('symptomInput');
        const symptomAge = document.getElementById('symptomAge');
        const symptomGender = document.getElementById('symptomGender');
        const symptomDuration = document.getElementById('symptomDuration');
        const resultsContainer = document.getElementById('resultsContainer');
        const checkBtn = document.getElementById('checkSymptomsBtn');
        const loadingSpinner = document.getElementById('loadingSpinner');
        
        if (symptomInput) symptomInput.value = '';
        if (symptomAge) symptomAge.value = '';
        if (symptomGender) symptomGender.value = '';
        if (symptomDuration) symptomDuration.value = '';
        if (resultsContainer) {
            resultsContainer.style.display = 'none';
            resultsContainer.innerHTML = '';
        }
        if (checkBtn) checkBtn.style.display = 'flex';
        if (loadingSpinner) loadingSpinner.style.display = 'none';
    }
};

window.checkSymptoms = async function() {
    console.log('Checking symptoms...');
    
    const symptomInput = document.getElementById('symptomInput');
    const checkBtn = document.getElementById('checkSymptomsBtn');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const resultsContainer = document.getElementById('resultsContainer');
    
    if (!symptomInput) {
        console.error('Symptom input not found');
        return;
    }
    
    const symptoms = symptomInput.value.trim();
    
    if (!symptoms) {
        alert('Please describe your symptoms');
        return;
    }
    
    if (symptoms.length < 10) {
        alert('Please provide more detail about your symptoms');
        return;
    }
    
    // Show loading, hide button
    if (checkBtn) checkBtn.style.display = 'none';
    if (loadingSpinner) loadingSpinner.style.display = 'block';
    if (resultsContainer) {
        resultsContainer.style.display = 'none';
        resultsContainer.innerHTML = '';
    }
    
    // Get optional fields
    const age = document.getElementById('symptomAge')?.value || '';
    const gender = document.getElementById('symptomGender')?.value || '';
    const duration = document.getElementById('symptomDuration')?.value || '';
    
    try {
        console.log('Sending request to /api/quick-check');
        
        const response = await fetch('/api/quick-check', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                symptoms: symptoms,
                age: age,
                gender: gender,
                duration: duration
            })
        });
        
        console.log('Response status:', response.status);
        
        const data = await response.json();
        console.log('Response data:', data);
        
        // Hide loading
        if (loadingSpinner) loadingSpinner.style.display = 'none';
        
        if (data.success) {
            displayDetailedResults(data.quick_analysis);
        } else {
            alert('Error: ' + (data.error || 'Unknown error'));
            if (checkBtn) checkBtn.style.display = 'flex';
        }
    } catch (error) {
        console.error('Symptom checker error:', error);
        
        // Hide loading, show button
        if (loadingSpinner) loadingSpinner.style.display = 'none';
        if (checkBtn) checkBtn.style.display = 'flex';
        
        alert('Error connecting to AI service. Please try again.');
    }
};

// Helper function for displaying results (keep inside window for access)
function displayDetailedResults(analysis) {
    console.log('Displaying results:', analysis);
    
    const resultsContainer = document.getElementById('resultsContainer');
    const checkBtn = document.getElementById('checkSymptomsBtn');
    
    if (!resultsContainer) {
        console.error('Results container not found');
        return;
    }
    
    // Determine urgency class and text
    let urgencyClass = '';
    let urgencyText = '';
    
    switch(analysis.urgency) {
        case 'emergency':
            urgencyClass = 'urgency-emergency';
            urgencyText = '🚨 EMERGENCY - Seek immediate care';
            break;
        case 'urgent':
            urgencyClass = 'urgency-urgent';
            urgencyText = '⚠️ URGENT - See a doctor today';
            break;
        case 'consult-doctor':
            urgencyClass = 'urgency-consult';
            urgencyText = '👨‍⚕️ Consult a doctor';
            break;
        default:
            urgencyClass = 'urgency-self';
            urgencyText = '🏠 Self-care recommended';
    }
    
    // Build HTML
    let html = `
        <div class="urgency-badge ${urgencyClass}">${urgencyText}</div>
        
        <div class="conditions-list">
            <h4 style="margin-bottom: 12px; color: var(--text-primary);">Possible conditions to discuss with your doctor:</h4>
            ${analysis.possible_conditions.map(condition => `
                <div class="condition-item">
                    <div class="condition-name">${condition}</div>
                </div>
            `).join('')}
        </div>
    `;
    
    if (analysis.warning_signs && analysis.warning_signs !== 'None' && analysis.warning_signs !== '') {
        html += `
            <div class="warning-box">
                <h4><i class="fas fa-exclamation-triangle"></i> Warning Signs</h4>
                <p>${analysis.warning_signs}</p>
            </div>
        `;
    }
    
    html += `
        <div class="advice-box">
            <h4><i class="fas fa-lightbulb"></i> Quick Advice</h4>
            <p>${analysis.brief_advice}</p>
        </div>
        
        <div class="disclaimer-small" style="margin-top: 15px; font-size: 0.8rem; color: var(--text-light); text-align: center;">
            <i class="fas fa-info-circle"></i> This is for educational purposes only. Always consult a healthcare professional.
        </div>
    `;
    
    resultsContainer.innerHTML = html;
    resultsContainer.style.display = 'block';
    
    // Show check button again
    if (checkBtn) checkBtn.style.display = 'flex';
    
    // Scroll to results
    resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Initialize event listeners when page loads
document.addEventListener('DOMContentLoaded', function() {
    console.log('AI Symptom Checker initializing...');
    
    // Get elements
    const modal = document.getElementById('symptomModal');
    const closeButton = document.querySelector('.modal-close');
    
    if (modal) {
        // Close when clicking outside modal
        modal.addEventListener('click', function(event) {
            if (event.target === modal) {
                window.closeSymptomChecker();
            }
        });
    }
    
    // Close button
    if (closeButton) {
        closeButton.addEventListener('click', window.closeSymptomChecker);
    }
    
    // Close with Escape key
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            const modal = document.getElementById('symptomModal');
            if (modal && modal.classList.contains('show')) {
                window.closeSymptomChecker();
            }
        }
    });
    
    console.log('AI Symptom Checker initialized successfully');
});

document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    // ===== INITIALIZE AOS =====
    AOS.init({
        duration: 1000,
        once: true,
        offset: 100,
        easing: 'ease-in-out'
    });

    // ===== PRELOADER =====
    const preloader = document.getElementById('preloader');
    if (preloader) {
        window.addEventListener('load', function () {
            preloader.classList.add('fade-out');
            setTimeout(() => {
                preloader.style.display = 'none';
            }, 500);
        });
    }

    // ===== NAVBAR SCROLL EFFECT =====
    const navbar = document.getElementById('navbar');
    const backToTop = document.getElementById('backToTop');

    window.addEventListener('scroll', function () {
        if (window.scrollY > 100) {
            navbar.classList.add('scrolled');
            backToTop.classList.add('show');
        } else {
            navbar.classList.remove('scrolled');
            backToTop.classList.remove('show');
        }
    });

    // ===== MOBILE MENU TOGGLE =====
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');

    if (navToggle) {
        navToggle.addEventListener('click', function () {
            navMenu.classList.toggle('active');
            this.querySelector('i').classList.toggle('fa-bars');
            this.querySelector('i').classList.toggle('fa-times');
        });
    }

    // Close mobile menu when clicking a link
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            navMenu.classList.remove('active');
            navToggle.querySelector('i').classList.add('fa-bars');
            navToggle.querySelector('i').classList.remove('fa-times');
        });
    });

    // ===== ACTIVE NAVIGATION HIGHLIGHT =====
    const sections = document.querySelectorAll('section');
    const navLinks = document.querySelectorAll('.nav-link');

    window.addEventListener('scroll', () => {
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.clientHeight;
            if (pageYOffset >= sectionTop - 200) {
                current = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
            }
        });
    });

    // ===== HERO SLIDER =====
    let currentSlide = 0;
    const slides = document.querySelectorAll('.slide');
    const dots = document.querySelectorAll('.slider-dots .dot');

    function showSlide(index) {
        if (index < 0) index = slides.length - 1;
        if (index >= slides.length) index = 0;

        slides.forEach(slide => slide.classList.remove('active'));
        dots.forEach(dot => dot.classList.remove('active'));

        slides[index].classList.add('active');
        dots[index].classList.add('active');

        currentSlide = index;
    }

    window.nextSlide = function () {
        showSlide(currentSlide + 1);
    };

    window.prevSlide = function () {
        showSlide(currentSlide - 1);
    };

    window.currentSlide = function (index) {
        showSlide(index);
    };

    // Auto slide
    let slideInterval = setInterval(nextSlide, 5000);

    // Pause on hover
    const slider = document.getElementById('heroSlider');
    if (slider) {
        slider.addEventListener('mouseenter', () => {
            clearInterval(slideInterval);
        });

        slider.addEventListener('mouseleave', () => {
            slideInterval = setInterval(nextSlide, 5000);
        });
    }

    // ===== STATS COUNTER =====
    const statNumbers = document.querySelectorAll('.stat-number');

    function animateStats() {
        statNumbers.forEach(stat => {
            const target = parseInt(stat.getAttribute('data-target'));
            const current = parseInt(stat.innerText);
            const increment = target / 50;

            if (current < target) {
                stat.innerText = Math.ceil(current + increment);
                setTimeout(animateStats, 30);
            } else {
                stat.innerText = target;
            }
        });
    }

    // Trigger stats animation when about section is in view
    const aboutSection = document.getElementById('about');
    if (aboutSection) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    animateStats();
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });

        observer.observe(aboutSection);
    }

    // ===== TESTIMONIALS SLIDER =====
    let currentTestimonial = 0;
    const testimonialWrapper = document.getElementById('testimonialWrapper');
    const testimonialCards = document.querySelectorAll('.testimonial-card');
    const testimonialDots = document.querySelectorAll('.testimonials-dots .dot');

    if (testimonialWrapper) {
        window.nextTestimonial = function () {
            if (currentTestimonial < testimonialCards.length - 1) {
                currentTestimonial++;
            } else {
                currentTestimonial = 0;
            }
            updateTestimonial();
        };

        window.prevTestimonial = function () {
            if (currentTestimonial > 0) {
                currentTestimonial--;
            } else {
                currentTestimonial = testimonialCards.length - 1;
            }
            updateTestimonial();
        };

        window.currentTestimonial = function (index) {
            currentTestimonial = index;
            updateTestimonial();
        };

        function updateTestimonial() {
            testimonialWrapper.style.transform = `translateX(-${currentTestimonial * 100}%)`;
            testimonialDots.forEach((dot, index) => {
                dot.classList.toggle('active', index === currentTestimonial);
            });
        }
    }

    // ===== SMOOTH SCROLL =====
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');

            // Handle back-to-top button (href="#")
            if (href === '#') {
                e.preventDefault();
                window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                });
                return;
            }

            // Handle other anchor links (href="#section-id")
            e.preventDefault();

            // If it's the home link, scroll to top
            if (href === '#home') {
                window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                });
                return;
            }

            // For other sections
            const targetId = href.substring(1); // Remove the '#'
            const target = document.getElementById(targetId);

            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // ===== QUICK APPOINTMENT FORM =====
    const quickAppointmentForm = document.getElementById('quickAppointmentForm');
    if (quickAppointmentForm) {
        quickAppointmentForm.addEventListener('submit', function (e) {
            e.preventDefault();

            // Show success message
            showToast('Appointment request sent successfully! We will contact you shortly.', 'success');

            // Reset form
            this.reset();
        });
    }

    // ===== TOAST NOTIFICATION =====
    function showToast(message, type = 'info') {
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
        if (!document.getElementById('toastStyles')) {
            const style = document.createElement('style');
            style.id = 'toastStyles';
            style.textContent = `
                .toast-notification {
                    position: fixed;
                    top: 100px;
                    right: 20px;
                    padding: 12px 20px;
                    background: #264653;
                    color: white;
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                    z-index: 9999;
                    animation: slideInRight 0.3s ease;
                    max-width: 350px;
                }
                .toast-success { background: #2E7D32; }
                .toast-error { background: #F44336; }
                .toast-warning { background: #FF9800; }
                .toast-info { background: #1976D2; }
                @keyframes slideInRight {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOutRight {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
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
        }, 5000);
    }

    // ===== PARALLAX EFFECT =====
    window.addEventListener('scroll', () => {
        const scrolled = window.pageYOffset;
        const hero = document.querySelector('.hero');
        if (hero) {
            hero.style.transform = `translateY(${scrolled * 0.5}px)`;
        }
    });

    // ===== DROPDOWN FOR TOUCH DEVICES =====
    if ('ontouchstart' in window) {
        const dropdown = document.querySelector('.dropdown');
        if (dropdown) {
            dropdown.addEventListener('click', function (e) {
                e.stopPropagation();
                this.querySelector('.dropdown-menu').classList.toggle('show');
            });
        }
    }

    // ===== FORM INPUT ANIMATION =====
    document.querySelectorAll('.form-group input, .form-group select').forEach(field => {
        field.addEventListener('focus', function () {
            this.parentElement.classList.add('focused');
        });

        field.addEventListener('blur', function () {
            if (!this.value) {
                this.parentElement.classList.remove('focused');
            }
        });
    });

    console.log('Landing page initialized successfully!');

    
});