# CareConnect - AI-Enabled Hospital Management System

## 📋 Overview
CareConnect is a comprehensive, AI-enabled Hospital Management System designed to streamline healthcare operations across multiple user roles. The system provides integrated solutions for patients, doctors, pharmacists, and administrators with role-based access control, real-time notifications, and intelligent AI-powered features that enhance clinical decision-making and patient engagement.

---

## ⚡ Quick Start

```bash
# Clone the repository
git clone https://github.com/yourusername/careconnect.git
cd careconnect

# Install dependencies
pip install -r requirements.txt

# Set up database
mysql -u root -p < database.sql

# Configure environment variables
cp .env.example .env
# Edit .env with your credentials

# Run the application
python app.py

# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=hospital_management_system

# AI API Keys
GEMINI_API_KEY=your_gemini_api_key_here
OPENROUTER_API_KEY=your_openrouter_api_key_here

## 🚀 Core Features

### 👨‍⚕️ Patient Portal
- **User Registration & Authentication** - Secure signup and login with password hashing
- **Appointment Booking** - Schedule appointments with doctors, view availability, and manage bookings
- **Digital Prescriptions** - View and download prescriptions with medicine details
- **Medical Records** - Upload, view, and download medical records (PDF, images)
- **Medicine Orders** - Order prescribed medicines online with order tracking
- **Support Chat** - Real-time support ticket system
- **AI Health Assistant** - 24/7 AI-powered health chatbot
- **Dashboard** - View appointment history, health summary, and activity timeline

### 👨‍🔬 Doctor Portal
- **AI Clinical Note Analysis** - Extract medications, diagnoses, and tests from clinical notes
- **Appointment Management** - View, approve, reschedule, and cancel appointments
- **Digital Prescriptions** - Create digital prescriptions with auto-fill from AI analysis
- **Patient History** - Access complete patient medical history
- **Profile Management** - Update qualifications, experience, consultation fees, and availability
- **Calendar View** - Visual appointment scheduling with time slots
- **Patient Search** - Search and filter patients by name
- **PHI Redaction** - Automatically detect and redact Protected Health Information

### 💊 Pharmacist Portal
- **Inventory Management** - Add, update, and track medicine inventory with expiry dates
- **Order Processing** - Process medicine orders and dispense medications
- **Billing System** - Generate bills, manage payments, and print invoices
- **Supplier Management** - Manage medicine suppliers and purchase orders
- **Low Stock Alerts** - Automatic alerts for low stock and expiring medicines
- **Transaction History** - Track inventory transactions and order history

### 🛡️ Admin Portal
- **Role-Based Access Control** - Manage admin roles with granular permissions
- **User Management** - Manage patients, doctors, pharmacists, and admin accounts
- **System Settings** - Configure system parameters (registration, maintenance mode, etc.)
- **Reports & Analytics** - Generate reports on patients, appointments, prescriptions, billing
- **Audit Logs** - Track all admin activities for security compliance
- **Notifications** - Send system-wide or targeted notifications
- **Dashboard Analytics** - Real-time statistics and charts (revenue, appointments, user growth)

### 💬 Support System
- **Ticket Management** - Create and manage support tickets
- **Real-time Chat** - Patient-admin conversation system
- **Auto-assignment** - Automatic ticket assignment to available support admins
- **Ratings & Feedback** - Rate support conversations after resolution

## 🤖 AI-Powered Features

### 🏥 Landing Page AI
- **AI Symptom Checker** - Floating widget that allows visitors to input symptoms and receive preliminary AI-generated health assessments
  - Analyzes symptoms with age, gender, and duration context
  - Provides urgency levels (Emergency, Urgent, Consult Doctor, Self-care)
  - Lists possible conditions and warning signs
  - Direct link to book appointment with doctors

### 👨‍⚕️ Doctor Dashboard AI
- **AI Clinical Note Analyzer** - Intelligent medical text extraction using OpenRouter AI
  - Automatically extracts **medications** (with dosages) from clinical notes
  - Identifies **diagnoses** and medical conditions
  - Detects **lab tests and procedures** mentioned in notes
  - Generates structured JSON output with confidence scores
  - Auto-fills prescription forms from analyzed notes
  - Saves 5-7 minutes per patient documentation

### 👩‍💼 Patient Dashboard AI
- **AI Health Assistant Chatbot** - 24/7 conversational AI powered by Gemini 2.5 Flash-Lite
  - Answers health-related questions in simple, patient-friendly language
  - Provides medication information and wellness tips
  - Offers personalized health recommendations
  - Suggests questions to ask doctors
  - Always includes medical disclaimers
  - Supports 1,000+ free requests per day

## 🤖 AI Technology Stack

| **Feature** | **AI Model** | **Provider** | **Use Case** |
|:---|:---|:---|:---|
| Clinical Note Analysis | GPT-3.5-turbo | OpenRouter| Doctor's note parsing |
| Patient Health Assistant | Gemini 2.5 Flash-Lite | Google | 24/7 patient chatbot |
| Symptom Checker | Gemini 2.5 Flash-Lite | Google | Landing page triage |

## 🏗️ Architecture

### Technology Stack
- **Backend**: Python 3.11, Flask
- **Database**: MySQL 8.0
- **Frontend**: HTML5, CSS3, JavaScript, Bootstrap 5
- **AI Integration**: Google Gemini API (google-genai SDK), OpenRouter API

### Key Libraries
- **Chart.js** - Data visualization
- **DataTables** - Table management
- **FullCalendar** - Calendar views
- **AOS** - Animations
- **APScheduler** - Background tasks
- **google-genai** - Gemini AI integration

### Database Schema
The system uses a comprehensive MySQL database with the following main tables:

- **users**: patients, doctors, pharmacists, admins
- **appointments**: appointment scheduling and management
- **prescriptions**: digital prescriptions with medicines and tests
- **inventory**: pharmacy inventory with suppliers and transactions
- **billing**: invoice generation and payment tracking
- **support**: conversation system with messages and ratings
- **notifications**: system-wide notification system
- **audit_logs**: admin activity tracking
- **clinical_note_analyses**: AI analysis results storage

## 🚀 Installation & Setup

### Prerequisites
- Python 3.11+
- MySQL 8.0+
- Google Gemini API Key (free)