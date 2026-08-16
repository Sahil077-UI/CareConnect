from flask import Blueprint, render_template, request, redirect, url_for, session, flash, send_from_directory, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
import os
import time
import json

from database.doctor.db_doctor import (
    create_doctor,
    get_doctor_by_email,
    get_appointments_by_doctor,
    update_appointment_status,
    get_patient_by_id,
    get_patient_appointments,
    get_patient_prescriptions,
    create_prescription,
    add_prescription_medicines,
    add_prescription_tests,
    get_doctor_complete_profile,
    update_doctor_profile,
    update_doctor_password,
    update_doctor_image,
    delete_doctor_image,
    update_availability_status,
    update_consultation_fees,
    get_doctor_certifications,
    add_doctor_certification,
    delete_doctor_certification,
    get_appointment_by_id, 
    update_appointment_with_details,
    get_db_connection,
    get_appointments_by_doctor_with_filters
)

doctor_bp = Blueprint("doctor", __name__)

def file_exists(filepath):
    return os.path.exists(filepath)

# Register it as a template filter
@doctor_bp.app_template_filter('file_exists')
def file_exists_filter(filepath):
    return os.path.exists(filepath)

@doctor_bp.route('/uploads/doctors/<int:doctor_id>/<filename>')
def serve_doctor_image(doctor_id, filename):
    """Serve doctor profile images"""
    if "doctor_id" not in session or session["doctor_id"] != doctor_id:
        return "Unauthorized", 403
    
    upload_dir = os.path.join('static', 'uploads', 'doctors', str(doctor_id))
    return send_from_directory(upload_dir, filename)

# ===================== DOCTOR REGISTER =====================
@doctor_bp.route("/doctor/register", methods=["GET", "POST"])
def doctor_register():
    """Doctor registration - checks if registration is enabled"""
    
    # Check if registration is enabled
    from database.admin.db_admin import get_system_setting
    if not get_system_setting("enable_registration", True):
        flash("Registration is currently disabled. Please contact the administrator.", "warning")
        return redirect(url_for("doctor.doctor_login"))
    
    if request.method == "POST":
        name = request.form["name"]
        email = request.form["email"]
        phone = request.form["phone"]
        specialization = request.form["specialization"]
        password = generate_password_hash(request.form["password"])

        try:
            create_doctor(name, email, phone, specialization, password)
            flash("Doctor registered successfully. Please login.", "success")
            return redirect(url_for("doctor.doctor_login"))
        except Exception:
            flash("Email already exists.", "danger")

    return render_template("doctor/doctor_register.html")

# ===================== DOCTOR LOGIN =====================
@doctor_bp.route("/doctor/login", methods=["GET", "POST"])
def doctor_login():
    if request.method == "POST":
        email = request.form["email"]
        password = request.form["password"]

        doctor = get_doctor_by_email(email)

        if doctor and check_password_hash(doctor["password"], password):
            session["doctor_id"] = doctor["id"]
            session["doctor_name"] = doctor["name"]
            flash("Login successful", "success")
            return redirect(url_for("doctor.doctor_dashboard"))

        flash("Invalid email or password", "danger")

    return render_template("doctor/doctor_login.html")


# ===================== DOCTOR DASHBOARD =====================
@doctor_bp.route("/doctor/dashboard")
def doctor_dashboard():
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime, timedelta
    now = datetime.now()
    doctor_id = session["doctor_id"]
    
    # Get database connection
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get today's appointments count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM appointments 
        WHERE doctor_id = %s 
        AND appointment_date = CURDATE()
    """, (doctor_id,))
    today_appointments = cursor.fetchone()['count'] or 0
    
    # Get pending appointments count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM appointments 
        WHERE doctor_id = %s 
        AND status = 'Pending'
    """, (doctor_id,))
    pending_appointments = cursor.fetchone()['count'] or 0
    
    # Get total patients count (unique patients who have appointments with this doctor)
    cursor.execute("""
        SELECT COUNT(DISTINCT patient_id) as count 
        FROM appointments 
        WHERE doctor_id = %s
    """, (doctor_id,))
    total_patients = cursor.fetchone()['count'] or 0
    
    # Get completed appointments today
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM appointments 
        WHERE doctor_id = %s 
        AND appointment_date = CURDATE()
        AND status = 'Completed'
    """, (doctor_id,))
    completed_today = cursor.fetchone()['count'] or 0
    
    # Get today's schedule (upcoming appointments for today)
    cursor.execute("""
        SELECT 
            a.id,
            a.appointment_date,
            a.appointment_time,
            a.status,
            a.appointment_type,
            p.id as patient_id,
            p.name as patient_name,
            p.age as patient_age,
            p.gender as patient_gender
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        WHERE a.doctor_id = %s 
        AND a.appointment_date = CURDATE()
        ORDER BY a.appointment_time ASC
        LIMIT 5
    """, (doctor_id,))
    today_schedule = cursor.fetchall()
    
    # Get recent patients
    cursor.execute("""
        SELECT DISTINCT 
            p.id,
            p.name,
            p.age,
            p.gender,
            p.profile_image,
            MAX(a.appointment_date) as last_visit,
            MAX(a.appointment_time) as last_visit_time
        FROM patients p
        JOIN appointments a ON p.id = a.patient_id
        WHERE a.doctor_id = %s
        GROUP BY p.id, p.name, p.age, p.gender, p.profile_image
        ORDER BY last_visit DESC
        LIMIT 5
    """, (doctor_id,))
    recent_patients = cursor.fetchall()
    
    # Get doctor's profile information
    cursor.execute("""
        SELECT 
            specialization,
            experience_years,
            consultation_fees,
            qualifications,
            profile_image,
            availability_status
        FROM doctors 
        WHERE id = %s
    """, (doctor_id,))
    doctor_profile = cursor.fetchone()
    
    # Get notifications (appointment requests, etc.)
    cursor.execute("""
        SELECT 
            a.id,
            a.status,
            a.appointment_date,
            a.appointment_time,
            a.created_at,
            p.name as patient_name,
            'appointment_request' as notification_type
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        WHERE a.doctor_id = %s 
        AND a.status = 'Pending'
        AND a.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
        ORDER BY a.created_at DESC
        LIMIT 5
    """, (doctor_id,))
    notifications = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    # Format time for display
    for appointment in today_schedule:
        if appointment['appointment_time']:
            if isinstance(appointment['appointment_time'], timedelta):
                total_seconds = int(appointment['appointment_time'].total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                ampm = 'AM' if hours < 12 else 'PM'
                hour12 = hours if hours <= 12 else hours - 12
                hour12 = 12 if hour12 == 0 else hour12
                appointment['formatted_time'] = f"{hour12:02d}:{minutes:02d} {ampm}"
            else:
                appointment['formatted_time'] = str(appointment['appointment_time'])
    
    # Format last visit for recent patients
    for patient in recent_patients:
        if patient['last_visit']:
            if patient['last_visit'] == datetime.now().date():
                patient['last_visit_text'] = "Today"
            elif patient['last_visit'] == (datetime.now().date() - timedelta(days=1)):
                patient['last_visit_text'] = "Yesterday"
            else:
                days_ago = (datetime.now().date() - patient['last_visit']).days
                patient['last_visit_text'] = f"{days_ago} days ago"
    
    return render_template(
        "doctor/doctor_dashboard.html",
        now=now,
        stats={
            'today_appointments': today_appointments,
            'pending_appointments': pending_appointments,
            'total_patients': total_patients,
            'completed_today': completed_today,
            'completion_percentage': round((completed_today / today_appointments * 100) if today_appointments > 0 else 0)
        },
        today_schedule=today_schedule,
        recent_patients=recent_patients,
        doctor_profile=doctor_profile,
        notifications=notifications
    )

# ===================== MANAGE APPOINTMENTS =====================
@doctor_bp.route("/doctor/appointments")
def doctor_appointments():
    """View and manage appointments with filters"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime, timedelta
    now = datetime.now()  # Add this line
    
    # Get filter parameters
    status_filter = request.args.get('status', 'All')
    date_filter = request.args.get('date_filter', 'upcoming')
    custom_date = request.args.get('custom_date', '')
    
    # Use the enhanced function with filters
    appointments = get_appointments_by_doctor_with_filters(
        session["doctor_id"],
        status_filter if status_filter != 'All' else None,
        date_filter,
        custom_date if custom_date else None
    )
    
    # Get all appointments for statistics
    all_appointments = get_appointments_by_doctor(session["doctor_id"])
    
    # Calculate statistics
    total = len(all_appointments)
    pending = len([a for a in all_appointments if a['status'] == 'Pending'])
    approved = len([a for a in all_appointments if a['status'] == 'Approved'])
    completed = len([a for a in all_appointments if a['status'] == 'Completed'])
    cancelled = len([a for a in all_appointments if a['status'] == 'Cancelled'])
    
    # Today's appointments
    today_count = len([a for a in all_appointments 
                      if str(a['appointment_date']) == str(now.date())])
    
    # Tomorrow's appointments
    tomorrow = now.date() + timedelta(days=1)
    tomorrow_count = len([a for a in all_appointments 
                         if str(a['appointment_date']) == str(tomorrow)])
    
    stats = {
        'overall': {
            'total_appointments': total,
            'pending': pending,
            'approved': approved,
            'completed': completed,
            'cancelled': cancelled,
            'today': today_count,
            'tomorrow': tomorrow_count
        }
    }
    
    # Format appointment times for display
    for appointment in appointments:
        if appointment.get('appointment_time'):
            if isinstance(appointment['appointment_time'], timedelta):
                total_seconds = int(appointment['appointment_time'].total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                ampm = 'AM' if hours < 12 else 'PM'
                hour12 = hours if hours <= 12 else hours - 12
                hour12 = 12 if hour12 == 0 else hour12
                appointment['formatted_time'] = f"{hour12:02d}:{minutes:02d} {ampm}"
            else:
                appointment['formatted_time'] = str(appointment['appointment_time'])
    
    return render_template(
        "doctor/appointments.html",
        appointments=appointments,
        status_filter=status_filter,
        date_filter=date_filter,
        custom_date=custom_date,
        stats=stats,
        now=now
    )

# ===================== VIEW APPOINTMENT DETAILS =====================

@doctor_bp.route("/doctor/appointment/<int:appointment_id>")
def view_appointment(appointment_id):
    """View detailed appointment information"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    # Import datetime if not already imported
    from datetime import datetime
    now = datetime.now()  # Add this line
    
    # Get appointment details
    appointment = get_appointment_by_id(appointment_id)
    
    if not appointment or appointment['doctor_id'] != session["doctor_id"]:
        flash("Appointment not found or access denied", "danger")
        return redirect(url_for("doctor.doctor_appointments"))
    
    # Calculate patient age if birthdate is available
    if appointment.get('patient_dob'):
        from dateutil.relativedelta import relativedelta
        try:
            dob = datetime.strptime(str(appointment['patient_dob']), '%Y-%m-%d')
            age = relativedelta(datetime.now(), dob).years
            appointment['patient_age'] = age
        except:
            appointment['patient_age'] = None
    
    # Format dates for display
    if appointment.get('appointment_date'):
        try:
            appointment_date = datetime.strptime(str(appointment['appointment_date']), '%Y-%m-%d')
            appointment['formatted_date'] = appointment_date.strftime('%A, %B %d, %Y')
            appointment['day_of_week'] = appointment_date.strftime('%A')
        except:
            appointment['formatted_date'] = str(appointment['appointment_date'])
            appointment['day_of_week'] = ''
    
    # Calculate time until appointment
    if appointment.get('appointment_date') and appointment.get('appointment_time'):
        try:
            apt_datetime = datetime.strptime(
                f"{appointment['appointment_date']} {appointment['appointment_time']}",
                '%Y-%m-%d %H:%M:%S'
            )
            time_until = apt_datetime - datetime.now()
            
            if time_until.days < 0:
                appointment['time_until'] = "Past appointment"
            elif time_until.days == 0:
                hours = time_until.seconds // 3600
                if hours > 0:
                    appointment['time_until'] = f"In {hours} hour{'s' if hours > 1 else ''}"
                else:
                    minutes = time_until.seconds // 60
                    appointment['time_until'] = f"In {minutes} minute{'s' if minutes > 1 else ''}"
            else:
                appointment['time_until'] = f"In {time_until.days} day{'s' if time_until.days > 1 else ''}"
        except:
            appointment['time_until'] = ""
    
    return render_template(
        "doctor/appointment_details.html",
        appointment=appointment,
        datetime=datetime,
        now=now  # Add this line
    )

# ===================== APPOINTMENT CALENDAR =====================

@doctor_bp.route("/doctor/appointment/calendar")
def appointment_calendar():
    """View appointments in calendar format"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    # Import datetime
    from datetime import datetime, timedelta, time
    now = datetime.now()  # Add this line
    
    # Get year and month from query parameters
    today = datetime.now()
    try:
        year = int(request.args.get('year', today.year))
        month = int(request.args.get('month', today.month))
    except ValueError:
        year = today.year
        month = today.month
    
    # Validate month and year
    if month < 1 or month > 12:
        month = today.month
    if year < 2000 or year > 2100:
        year = today.year
    
    # Calculate first and last day of month
    first_day = datetime(year, month, 1)
    if month == 12:
        last_day = datetime(year + 1, 1, 1) - timedelta(days=1)
    else:
        last_day = datetime(year, month + 1, 1) - timedelta(days=1)
    
    # Get appointments for the month
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT a.id, a.appointment_date, a.appointment_time, a.status, 
               a.appointment_type, p.name as patient_name,
               p.age as patient_age, p.gender as patient_gender
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        WHERE a.doctor_id = %s 
        AND a.appointment_date BETWEEN %s AND %s
        ORDER BY a.appointment_date, a.appointment_time
    """, (session["doctor_id"], first_day.date(), last_day.date()))
    
    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    
    # Convert timedelta to formatted time string for each appointment
    for apt in appointments:
        if apt['appointment_time']:
            # Check if it's a timedelta (MySQL returns time as timedelta)
            if isinstance(apt['appointment_time'], timedelta):
                # Convert timedelta to hours:minutes string
                total_seconds = int(apt['appointment_time'].total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                apt['time_str'] = f"{hours:02d}:{minutes:02d}"
            elif isinstance(apt['appointment_time'], time):
                # It's already a time object
                apt['time_str'] = apt['appointment_time'].strftime('%H:%M')
            elif isinstance(apt['appointment_time'], str):
                # It's already a string
                apt['time_str'] = apt['appointment_time'][:5] if len(apt['appointment_time']) >= 5 else apt['appointment_time']
            else:
                # Fallback: convert to string
                apt['time_str'] = str(apt['appointment_time'])
        else:
            apt['time_str'] = ''
    
    # Organize appointments by date
    appointments_by_date = {}
    for apt in appointments:
        date_str = str(apt['appointment_date'])
        if date_str not in appointments_by_date:
            appointments_by_date[date_str] = []
        appointments_by_date[date_str].append(apt)
    
    # Calculate calendar grid
    calendar_data = []
    
    # Get day of week for first day (0=Monday, 6=Sunday)
    first_weekday = first_day.weekday()
    
    # Add empty cells for days before first day of month
    for i in range(first_weekday):
        calendar_data.append({'day': None, 'appointments': []})
    
    # Add days of month
    current_date = first_day
    while current_date <= last_day:
        date_str = current_date.strftime('%Y-%m-%d')
        day_appointments = appointments_by_date.get(date_str, [])
        calendar_data.append({
            'day': current_date.day,
            'date': current_date.date(),
            'is_today': current_date.date() == today.date(),
            'is_past': current_date.date() < today.date(),
            'appointments': day_appointments
        })
        current_date += timedelta(days=1)
    
    # Calculate previous and next month/year
    if month == 1:
        prev_month = 12
        prev_year = year - 1
    else:
        prev_month = month - 1
        prev_year = year
    
    if month == 12:
        next_month = 1
        next_year = year + 1
    else:
        next_month = month + 1
        next_year = year
    
    # Month names
    month_names = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ]
    
    return render_template(
        "doctor/appointment_calendar.html",
        calendar_data=calendar_data,
        year=year,
        month=month,
        month_name=month_names[month - 1],
        today=today,
        now=now,  # Add this line
        prev_month=prev_month,
        prev_year=prev_year,
        next_month=next_month,
        next_year=next_year,
        appointments_by_date=appointments_by_date
    )

@doctor_bp.route("/doctor/appointment/calendar/day/<string:date_str>")
def calendar_day_view(date_str):
    """View appointments for a specific day"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    # Import datetime
    from datetime import datetime, timedelta, time
    
    try:
        date = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        flash("Invalid date format", "danger")
        return redirect(url_for("doctor.appointment_calendar"))
    
    # Get appointments for the day
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT a.id, a.appointment_date, a.appointment_time, a.status, 
               a.appointment_type, a.reason, a.consultation_duration,
               p.name as patient_name, p.phone as patient_phone,
               p.email as patient_email, p.age as patient_age,
               p.gender as patient_gender, p.address as patient_address
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        WHERE a.doctor_id = %s 
        AND a.appointment_date = %s
        ORDER BY a.appointment_time
    """, (session["doctor_id"], date))
    
    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    
    # Format times for each appointment and extract hour/minute for positioning
    for apt in appointments:
        if apt['appointment_time']:
            # Handle different time formats
            time_obj = apt['appointment_time']
            
            # Extract hour and minute
            if isinstance(time_obj, timedelta):
                # Convert timedelta to hours:minutes
                total_seconds = int(time_obj.total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                apt['hour'] = hours
                apt['minute'] = minutes
                apt['time_str'] = f"{hours:02d}:{minutes:02d}"
            elif isinstance(time_obj, time):
                # It's a time object
                apt['hour'] = time_obj.hour
                apt['minute'] = time_obj.minute
                apt['time_str'] = time_obj.strftime('%H:%M')
            elif isinstance(time_obj, str):
                # It's a string
                if ':' in time_obj:
                    parts = time_obj.split(':')
                    apt['hour'] = int(parts[0])
                    apt['minute'] = int(parts[1]) if len(parts) > 1 else 0
                    apt['time_str'] = time_obj[:5] if len(time_obj) >= 5 else time_obj
                else:
                    apt['hour'] = 0
                    apt['minute'] = 0
                    apt['time_str'] = time_obj
            else:
                # Fallback
                apt['hour'] = 0
                apt['minute'] = 0
                apt['time_str'] = str(time_obj)
            
            # Format for display (12-hour format with AM/PM)
            hour_12 = apt['hour'] % 12
            hour_12 = 12 if hour_12 == 0 else hour_12
            ampm = "AM" if apt['hour'] < 12 else "PM"
            apt['display_time'] = f"{hour_12:02d}:{apt['minute']:02d} {ampm}"
        else:
            apt['hour'] = 0
            apt['minute'] = 0
            apt['time_str'] = ''
            apt['display_time'] = ''
    
    # Format date for display
    formatted_date = date.strftime('%A, %B %d, %Y')
    
    return render_template(
        "doctor/calendar_day_view.html",
        date=date,
        formatted_date=formatted_date,
        appointments=appointments,
        appointment_count=len(appointments)
    )

@doctor_bp.route("/doctor/appointment/<int:appointment_id>/update-details", methods=["POST"])
def update_appointment_details(appointment_id):
    """Update appointment details"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    notes = request.form.get("notes", "")
    consultation_duration = request.form.get("consultation_duration")
    appointment_type = request.form.get("appointment_type")
    meeting_link = request.form.get("meeting_link", "")
    symptoms = request.form.get("symptoms", "")
    reason = request.form.get("reason", "")
    
    data = {
        'notes': notes,
        'symptoms': symptoms,
        'reason': reason
    }
    
    if consultation_duration:
        data['consultation_duration'] = int(consultation_duration)
    
    if appointment_type:
        data['appointment_type'] = appointment_type
    
    if meeting_link:
        data['meeting_link'] = meeting_link
    
    success = update_appointment_with_details(appointment_id, session["doctor_id"], data)
    
    if success:
        flash("Appointment details updated successfully", "success")
    else:
        flash("Failed to update appointment details", "danger")
    
    return redirect(url_for("doctor.view_appointment", appointment_id=appointment_id))

@doctor_bp.route("/doctor/appointment/<int:appointment_id>/notes", methods=["POST"])
def update_appointment_notes(appointment_id):
    """Update appointment notes"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    notes = request.form.get("notes", "")
    
    data = {'notes': notes}
    
    success = update_appointment_with_details(appointment_id, session["doctor_id"], data)
    
    if success:
        flash("Notes updated successfully", "success")
    else:
        flash("Failed to update notes", "danger")
    
    return redirect(url_for("doctor.view_appointment", appointment_id=appointment_id))

# ===================== RESCHEDULE REQUESTS =====================

@doctor_bp.route("/doctor/reschedule-requests")
def reschedule_requests():
    """View reschedule requests"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    # Import datetime
    from datetime import datetime
    
    # For now, return empty list (you'll implement the actual function later)
    requests = []  # Replace with: get_reschedule_requests(session["doctor_id"])
    
    # Count reschedule requests
    reschedule_count = len(requests)
    
    return render_template(
        "doctor/reschedule_requests.html",  # You'll need to create this template
        requests=requests,
        reschedule_count=reschedule_count,
        datetime=datetime
    )

# ===================== UPDATE APPOINTMENT STATUS =====================
@doctor_bp.route("/doctor/update-appointment/<int:appointment_id>", methods=["POST"])
def update_appointment(appointment_id):
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))

    status = request.form["status"]
    update_appointment_status(
        appointment_id,
        session["doctor_id"],
        status
    )

    flash("Appointment status updated", "success")
    return redirect(url_for("doctor.doctor_appointments"))


# ===================== VIEW PATIENT HISTORY =====================
@doctor_bp.route("/doctor/patient-history/<int:patient_id>")
def patient_history(patient_id):
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))

    from datetime import datetime
    now = datetime.now()

    # Get patient details
    patient = get_patient_by_id(patient_id)
    
    if not patient:
        flash("Patient not found", "danger")
        return redirect(url_for("doctor.doctor_dashboard"))
    
    # Get appointments
    appointments = get_patient_appointments(patient_id)
    
    # Get prescriptions
    prescriptions = get_patient_prescriptions(patient_id)
    
    # Get medical records
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT * FROM medical_records 
        WHERE patient_id = %s 
        ORDER BY uploaded_at DESC
    """, (patient_id,))
    medical_records = cursor.fetchall()
    
    # Get bills (if any)
    cursor.execute("""
        SELECT pb.*, COUNT(bi.id) as item_count
        FROM pharmacy_bills pb
        LEFT JOIN bill_items bi ON pb.id = bi.bill_id
        WHERE pb.patient_id = %s
        GROUP BY pb.id
        ORDER BY pb.created_at DESC
    """, (patient_id,))
    bills = cursor.fetchall()
    
    cursor.close()
    db.close()

    return render_template(
        "doctor/patient_history.html",
        patient=patient,
        patient_id=patient_id,
        appointments=appointments,
        prescriptions=prescriptions,
        medical_records=medical_records,
        bills=bills,
        now=now
    )

@doctor_bp.route("/doctor/search-patients")
def search_patients():
    """Search patients by name"""
    if "doctor_id" not in session:
        return jsonify([])
    
    query = request.args.get('q', '')
    if len(query) < 2:
        return jsonify([])
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Search patients that have appointments with this doctor
    cursor.execute("""
        SELECT DISTINCT 
            p.id, p.name, p.age, p.gender, p.email, p.phone
        FROM patients p
        JOIN appointments a ON p.id = a.patient_id
        WHERE a.doctor_id = %s 
        AND p.name LIKE %s
        ORDER BY p.name
        LIMIT 10
    """, (session["doctor_id"], f"%{query}%"))
    
    patients = cursor.fetchall()
    cursor.close()
    db.close()
    
    return jsonify(patients)


# ===================== CREATE DIGITAL PRESCRIPTION =====================
@doctor_bp.route("/doctor/create-prescription/<int:patient_id>", methods=["GET", "POST"])
def create_prescription_view(patient_id):
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    # Get patient information
    from database.doctor.db_doctor import get_patient_info
    patient = get_patient_info(patient_id)
    
    if not patient:
        flash("Patient not found", "danger")
        return redirect(url_for("doctor.doctor_appointments"))

    if request.method == "POST":
        diagnosis = request.form.get("diagnosis", "")
        
        # Get medicines (remove instructions)
        medicine_names = request.form.getlist("medicine_name[]")
        dosages = request.form.getlist("dosage[]")
        durations = request.form.getlist("duration[]")
        
        # Filter out empty medicine names
        valid_medicine_names = []
        valid_dosages = []
        valid_durations = []
        
        for i in range(len(medicine_names)):
            if medicine_names[i].strip():
                valid_medicine_names.append(medicine_names[i])
                valid_dosages.append(dosages[i] if i < len(dosages) else '')
                valid_durations.append(durations[i] if i < len(durations) else '')
        
        # Get tests
        test_names = request.form.getlist("tests[]")
        tests = [test for test in test_names if test.strip()]
        
        # Validate at least one medicine
        if not valid_medicine_names:
            flash("Please add at least one medicine", "danger")
            return render_template(
                "doctor/create_prescription.html",
                patient_id=patient_id,
                patient=patient,
                now=now
            )
        
        try:
            # Create prescription
            prescription_id = create_prescription(
                patient_id,
                session["doctor_name"],
                diagnosis
            )
            
            # Add medicines (without instructions)
            add_prescription_medicines(
                prescription_id, 
                valid_medicine_names, 
                valid_dosages, 
                valid_durations
            )
            
            # Add tests
            if tests:
                add_prescription_tests(prescription_id, tests)
            
            flash("Prescription created successfully", "success")
            return redirect(url_for("doctor.view_prescription", prescription_id=prescription_id))
            
        except Exception as e:
            flash(f"Error creating prescription: {str(e)}", "danger")
            return render_template(
                "doctor/create_prescription.html",
                patient_id=patient_id,
                patient=patient,
                now=now
            )
    
    return render_template(
        "doctor/create_prescription.html",
        patient_id=patient_id,
        patient=patient,
        now=now
    )

# ===================== DOCTOR PROFILE MANAGEMENT =====================

@doctor_bp.route("/doctor/profile")
def doctor_profile():
    """View doctor profile"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    doctor = get_doctor_complete_profile(session["doctor_id"])
    
    certifications = get_doctor_certifications(session["doctor_id"])
    
    return render_template(
        "doctor/doctor_profile.html",
        doctor=doctor,
        certifications=certifications,
        now=now
    )

@doctor_bp.route("/doctor/toggle-availability", methods=["POST"])
def toggle_availability():
    """Toggle doctor's availability status"""
    print("Toggle availability route called")
    print("Session doctor_id:", session.get("doctor_id"))
    
    if "doctor_id" not in session:
        return jsonify({"success": False, "message": "Not logged in"}), 401
    
    try:
        data = request.get_json()
        print("Received data:", data)
        
        if not data:
            return jsonify({"success": False, "message": "No data received"}), 400
            
        new_status = data.get('status')
        print("Status to set:", new_status)
        
        # Validate status
        if new_status not in ["Online", "Offline", "Vacation"]:
            return jsonify({"success": False, "message": f"Invalid status: {new_status}"}), 400
        
        # Update in database
        from database.doctor.db_doctor import update_availability_status
        success = update_availability_status(session["doctor_id"], new_status)
        print("Update success:", success)
        
        if success:
            # Update session
            session['availability_status'] = new_status
            return jsonify({
                "success": True, 
                "message": f"Status updated to {new_status}",
                "status": new_status
            })
        else:
            # If update failed but status might be the same, get current status
            from database.doctor.db_doctor import get_doctor_by_id
            doctor = get_doctor_by_id(session["doctor_id"])
            current_status = doctor.get('availability_status') if doctor else new_status
            
            return jsonify({
                "success": True,
                "message": f"Status is {current_status}",
                "status": current_status
            })
            
    except Exception as e:
        print("Error in toggle_availability:", str(e))
        import traceback
        traceback.print_exc()
        return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500


@doctor_bp.route("/doctor/profile/edit", methods=["GET", "POST"])
def edit_profile():
    """Edit doctor profile details"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    # First, update any NULL fields with defaults before loading the profile
    from database.doctor.db_doctor import update_doctor_defaults_if_needed
    update_doctor_defaults_if_needed(session["doctor_id"])
    
    # Now get the complete profile with all fields populated
    doctor = get_doctor_complete_profile(session["doctor_id"])
    
    if request.method == "POST":
        # Get all form fields
        name = request.form.get("name")
        phone = request.form.get("phone")
        specialization = request.form.get("specialization")
        consultation_fees = request.form.get("consultation_fees", type=float)
        experience_years = request.form.get("experience_years", type=int)
        qualifications = request.form.get("qualifications")
        
        # Personal information fields
        dob = request.form.get("dob")
        gender = request.form.get("gender")
        blood_group = request.form.get("blood_group")
        address = request.form.get("address")
        
        # Professional information fields
        license_number = request.form.get("license_number")
        languages = request.form.get("languages")
        department = request.form.get("department")
        
        # Validate required fields
        if not name or not phone or not specialization:
            flash("Please fill in all required fields", "danger")
            return redirect(url_for("doctor.edit_profile"))
        
        try:
            # Convert empty strings to None for optional fields
            dob = dob if dob else None
            gender = gender if gender else None
            blood_group = blood_group if blood_group else None
            address = address if address else None
            license_number = license_number if license_number else None
            languages = languages if languages else "English, Hindi"
            department = department if department else "General Medicine"
            
            # Set default values for numeric fields if not provided
            if not consultation_fees:
                consultation_fees = 500.00
            if not experience_years:
                experience_years = 0
            
            update_doctor_profile(
                session["doctor_id"],
                name,
                phone,
                specialization,
                consultation_fees,
                experience_years,
                qualifications,
                dob,
                gender,
                address,
                license_number,
                languages,
                department,
                blood_group
            )
            flash("Profile updated successfully!", "success")
            return redirect(url_for("doctor.doctor_profile"))
        except Exception as e:
            flash(f"Error updating profile: {str(e)}", "danger")
            return redirect(url_for("doctor.edit_profile"))
    
    return render_template(
        "doctor/edit_profile.html", 
        doctor=doctor,
        now=now
    )

@doctor_bp.route("/doctor/prescription/<int:prescription_id>")
def view_prescription(prescription_id):
    """View prescription details"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime, timedelta
    now = datetime.now()
    
    # Get prescription details
    from database.doctor.db_doctor import get_prescription_by_id, get_prescription_medicines, get_prescription_tests
    prescription = get_prescription_by_id(prescription_id, session["doctor_id"])
    
    if not prescription:
        flash("Prescription not found or access denied", "danger")
        return redirect(url_for("doctor.doctor_appointments"))
    
    # Get medicines and tests
    medicines = get_prescription_medicines(prescription_id)
    tests = get_prescription_tests(prescription_id)
    
    # Add to prescription object for template
    prescription['tests'] = tests
    
    # Set valid until (30 days from creation if not set)
    if not prescription.get('valid_until'):
        if prescription.get('created_at'):
            prescription['valid_until'] = prescription['created_at'] + timedelta(days=30)
        else:
            prescription['valid_until'] = now + timedelta(days=30)
    
    return render_template(
        "doctor/prescription_details.html",
        prescription=prescription,
        medicines=medicines,
        tests=tests,
        now=now
    )

@doctor_bp.route("/doctor/change-password", methods=["GET", "POST"])
def change_password():
    """Change doctor password"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    if request.method == "POST":
        current_password = request.form.get("current_password")
        new_password = request.form.get("new_password")
        confirm_password = request.form.get("confirm_password")
        
        # Get doctor to verify current password
        doctor = get_doctor_by_email(session.get("doctor_email", ""))
        
        if not doctor or not check_password_hash(doctor["password"], current_password):
            flash("Current password is incorrect", "danger")
            return redirect(url_for("doctor.change_password"))
        
        if new_password != confirm_password:
            flash("New passwords do not match", "danger")
            return redirect(url_for("doctor.change_password"))
        
        if len(new_password) < 6:
            flash("Password must be at least 6 characters", "danger")
            return redirect(url_for("doctor.change_password"))
        
        try:
            new_password_hash = generate_password_hash(new_password)
            update_doctor_password(session["doctor_id"], new_password_hash)
            flash("Password changed successfully!", "success")
            return redirect(url_for("doctor.doctor_profile"))
        except Exception as e:
            flash(f"Error changing password: {str(e)}", "danger")
    
    return render_template("doctor/change_password.html", now=now)

@doctor_bp.route("/doctor/profile/upload-image", methods=["POST"])
def upload_profile_image():
    """Upload profile image"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    if 'profile_image' not in request.files:
        flash("No file selected", "danger")
        return redirect(url_for("doctor.doctor_profile"))
    
    file = request.files['profile_image']
    
    if file.filename == '':
        flash("No file selected", "danger")
        return redirect(url_for("doctor.doctor_profile"))
    
    if file and allowed_file(file.filename):
        # Create upload directory if it doesn't exist
        upload_dir = os.path.join('static', 'uploads', 'doctors', str(session["doctor_id"]))
        os.makedirs(upload_dir, exist_ok=True)
        
        # Generate unique filename
        filename = secure_filename(f"profile_{session['doctor_id']}_{int(time.time())}.jpg")
        filepath = os.path.join(upload_dir, filename)
        
        # Save file
        file.save(filepath)
        
        # Update database with relative path
        db_filepath = os.path.join('uploads', 'doctors', str(session["doctor_id"]), filename)
        update_doctor_image(session["doctor_id"], db_filepath)
        
        flash("Profile image updated successfully!", "success")
    else:
        flash("Invalid file type. Allowed: JPG, PNG, JPEG", "danger")
    
    return redirect(url_for("doctor.doctor_profile"))


@doctor_bp.route("/doctor/profile/delete-image")
def delete_profile_image():
    """Delete profile image"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    delete_doctor_image(session["doctor_id"])
    flash("Profile image removed", "success")
    return redirect(url_for("doctor.doctor_profile"))


@doctor_bp.route("/doctor/qualifications", methods=["GET", "POST"])
def manage_qualifications():
    """Manage doctor qualifications/certifications"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    today_date = now.date()  # This is a date object
    
    if request.method == "POST":
        certification_name = request.form.get("certification_name")
        issuing_authority = request.form.get("issuing_authority")
        issue_date = request.form.get("issue_date")
        expiry_date = request.form.get("expiry_date")
        
        # Handle certificate file upload
        certificate_file = None
        if 'certificate_file' in request.files:
            file = request.files['certificate_file']
            if file and file.filename != '' and allowed_file(file.filename):
                upload_dir = os.path.join('static', 'uploads', 'certificates', str(session["doctor_id"]))
                os.makedirs(upload_dir, exist_ok=True)
                
                filename = secure_filename(f"{certification_name}_{int(time.time())}.pdf")
                filepath = os.path.join(upload_dir, filename)
                file.save(filepath)
                
                certificate_file = os.path.join('uploads', 'certificates', str(session["doctor_id"]), filename)
        
        try:
            add_doctor_certification(
                session["doctor_id"],
                certification_name,
                issuing_authority,
                issue_date,
                expiry_date if expiry_date else None,
                certificate_file
            )
            flash("Certification added successfully!", "success")
        except Exception as e:
            flash(f"Error adding certification: {str(e)}", "danger")
    
    certifications = get_doctor_certifications(session["doctor_id"])
    return render_template(
        "doctor/qualifications.html", 
        certifications=certifications,
        today_date=today_date,  # Pass date object
        now=now  # Pass datetime object
    )

@doctor_bp.route("/doctor/qualifications/delete/<int:cert_id>")
def delete_certification(cert_id):
    """Delete a certification"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    success = delete_doctor_certification(cert_id, session["doctor_id"])
    
    if success:
        flash("Certification deleted successfully!", "success")
    else:
        flash("Failed to delete certification", "danger")
    
    return redirect(url_for("doctor.manage_qualifications"))


@doctor_bp.route("/doctor/settings", methods=["GET", "POST"])
def doctor_settings():
    """Doctor settings page"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    doctor = get_doctor_complete_profile(session["doctor_id"])
    
    if request.method == "POST":
        action = request.form.get("action")
        
        if action == "update_availability":
            status = request.form.get("availability_status")
            if status in ["Online", "Offline", "Vacation"]:
                update_availability_status(session["doctor_id"], status)
                flash(f"Availability updated to {status}", "success")
        
        elif action == "update_fees":
            fees = request.form.get("consultation_fees", type=float)
            if fees and fees > 0:
                update_consultation_fees(session["doctor_id"], fees)
                flash(f"Consultation fees updated to ₹{fees}", "success")
            else:
                flash("Invalid consultation fee amount", "danger")
        
        return redirect(url_for("doctor.doctor_settings"))
    
    return render_template(
        "doctor/settings.html", 
        doctor=doctor,
        now=now  # Add this line
    )


# Helper function for file uploads
def allowed_file(filename):
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'pdf'}
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


# ===================== DOCTOR LOGOUT =====================
@doctor_bp.route("/doctor/logout")
def doctor_logout():
    session.clear()
    return redirect(url_for("home"))

@doctor_bp.route("/doctor/api/patient/<int:patient_id>")
def api_get_patient(patient_id):
    """API endpoint to get patient info"""
    if "doctor_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    
    from database.doctor.db_doctor import get_patient_info
    patient = get_patient_info(patient_id)
    
    if patient:
        return jsonify(patient)
    else:
        return jsonify({"error": "Patient not found"}), 404

# ===================== PATIENT HISTORY ADDITIONAL ROUTES =====================

@doctor_bp.route("/doctor/patient/<int:patient_id>/appointments")
def patient_all_appointments(patient_id):
    """View all appointments for a specific patient"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT a.*, d.name as doctor_name, d.specialization
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.patient_id = %s
        ORDER BY a.appointment_date DESC, a.appointment_time DESC
    """, (patient_id,))
    
    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    
    return render_template(
        "doctor/patient_all_appointments.html",
        appointments=appointments,
        patient_id=patient_id,
        now=now
    )

@doctor_bp.route("/doctor/patient/<int:patient_id>/prescriptions")
def patient_all_prescriptions(patient_id):
    """View all prescriptions for a specific patient"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    prescriptions = get_patient_prescriptions(patient_id)
    
    return render_template(
        "doctor/patient_all_prescriptions.html",
        prescriptions=prescriptions,
        patient_id=patient_id,
        now=now
    )

@doctor_bp.route("/doctor/medical-record/<int:record_id>")
def view_medical_record(record_id):
    """View medical record details"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from database.patient.db_medical_records import get_medical_record_by_id
    
    record = get_medical_record_by_id(record_id, session.get("patient_id"))
    
    if not record:
        flash("Medical record not found", "danger")
        return redirect(request.referrer or url_for("doctor.doctor_dashboard"))
    
    return render_template(
        "doctor/view_medical_record.html",
        record=record
    )

@doctor_bp.route("/doctor/medical-record/<int:record_id>/download")
def download_medical_record(record_id):
    """Download medical record"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from database.patient.db_medical_records import get_medical_record_by_id
    from flask import send_file
    
    record = get_medical_record_by_id(record_id, session.get("patient_id"))
    
    if not record:
        flash("Medical record not found", "danger")
        return redirect(request.referrer or url_for("doctor.doctor_dashboard"))
    
    file_path = os.path.join('static', 'uploads', record['file_path'])
    
    if os.path.exists(file_path):
        return send_file(file_path, as_attachment=True, download_name=record['file_name'])
    else:
        flash("File not found on server", "danger")
        return redirect(request.referrer or url_for("doctor.doctor_dashboard"))

@doctor_bp.route("/doctor/patient/<int:patient_id>/upload-record", methods=["GET", "POST"])
def upload_patient_record(patient_id):
    """Upload medical record for patient"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    from database.patient.db_medical_records import add_medical_record, get_record_types
    
    if request.method == "POST":
        if 'file' not in request.files:
            flash('No file selected', 'danger')
            return redirect(request.url)
        
        file = request.files['file']
        
        if file.filename == '':
            flash('No file selected', 'danger')
            return redirect(request.url)
        
        # Get form data
        record_type = request.form.get('record_type', 'Other')
        description = request.form.get('description', '')
        
        # Secure filename
        filename = secure_filename(file.filename)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        unique_filename = f"{timestamp}_{filename}"
        
        # Create patient-specific folder
        upload_dir = os.path.join('static', 'uploads', 'medical_records', str(patient_id))
        os.makedirs(upload_dir, exist_ok=True)
        
        file_path = os.path.join(upload_dir, unique_filename)
        file.save(file_path)
        
        # Save to database
        try:
            add_medical_record(
                patient_id=patient_id,
                record_type=record_type,
                file_name=filename,
                file_path=f"medical_records/{patient_id}/{unique_filename}",
                description=description,
                uploaded_by='Doctor'
            )
            flash('Medical record uploaded successfully!', 'success')
            return redirect(url_for('doctor.patient_history', patient_id=patient_id))
            
        except Exception as e:
            flash(f'Error uploading record: {str(e)}', 'danger')
            if os.path.exists(file_path):
                os.remove(file_path)
    
    record_types = get_record_types()
    return render_template(
        "doctor/upload_medical_record.html",
        patient_id=patient_id,
        record_types=record_types
    )

@doctor_bp.route("/doctor/prescription-refill/<int:prescription_id>")
def prescription_refill(prescription_id):
    """Create a new prescription based on an existing one"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from database.doctor.db_doctor import get_prescription_by_id, get_prescription_medicines, get_prescription_tests
    
    # Get the original prescription
    prescription = get_prescription_by_id(prescription_id, session["doctor_id"])
    
    if not prescription:
        flash("Prescription not found", "danger")
        return redirect(url_for("doctor.doctor_dashboard"))
    
    # Redirect to create prescription page with pre-filled data
    return redirect(url_for(
        "doctor.create_prescription_view", 
        patient_id=prescription['patient_id'],
        refill=prescription_id
    ))

@doctor_bp.route("/doctor/patient-search")
def patient_search_results():
    """Search patients and show results"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    query = request.args.get('q', '')
    
    if not query or len(query) < 2:
        flash("Please enter at least 2 characters to search", "warning")
        return redirect(url_for("doctor.doctor_dashboard"))
    
    from database.doctor.db_doctor import search_patients_by_name
    patients = search_patients_by_name(session["doctor_id"], query)
    
    return render_template(
        "doctor/patient_search_results.html",
        patients=patients,
        query=query
    )

# ===================== AI-POWERED CLINICAL NOTE ANALYSIS =====================
from config.medical_ai import MedicalAIExtractor

# Initialize once (could be done at module level)
medical_ai = MedicalAIExtractor()

# Your existing routes can stay the same - just change the implementation
@doctor_bp.route("/doctor/analyze-clinical-note", methods=["POST"])
def analyze_clinical_note():
    if "doctor_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    
    data = request.get_json()
    clinical_note = data.get('note', '')
    
    if len(clinical_note) < 10:
        return jsonify({"error": "Note too short"}), 400
    
    # Use OpenMed instead of AWS
    analysis_result = medical_ai.analyze_clinical_note(clinical_note)
    
    if analysis_result:
        return jsonify({"success": True, "analysis": analysis_result})
    else:
        return jsonify({"error": "Analysis failed"}), 500
    
@doctor_bp.route("/doctor/patient/<int:patient_id>/ai-insights")
def patient_ai_insights(patient_id):
    """AI-powered insights page for patient"""
    if "doctor_id" not in session:
        return redirect(url_for("doctor.doctor_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    # Get patient details
    patient = get_patient_by_id(patient_id)
    
    if not patient:
        flash("Patient not found", "danger")
        return redirect(url_for("doctor.doctor_dashboard"))
    
    return render_template(
        "doctor/patient_ai_insights.html",
        patient=patient,
        patient_id=patient_id,
        now=now
    )