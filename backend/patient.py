import mysql.connector
from flask import current_app
import os
import time
from datetime import datetime
from flask import Blueprint, render_template, request, redirect, url_for, session, flash, send_file, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from database.patient.db_medical_records import (
    add_medical_record, get_medical_records, 
    get_medical_record_by_id, delete_medical_record, get_record_types
)
from database.patient.db_patient import (
    create_patient, get_patient_by_email, get_prescriptions_by_patient,
    get_medicines_by_prescription,
    create_medicine_order, get_all_doctors, create_appointment, get_tests_by_prescription, 
    get_patient_by_id, update_patient_profile, get_medicine_orders_by_patient,
    get_patient_dashboard_stats_db, get_upcoming_appointments_db, get_all_doctors_with_details,
    get_patient_activity_timeline_db, get_patient_health_summary_db,
    get_recommended_doctors_db, get_patient_notifications_db)
from werkzeug.utils import secure_filename
from database.doctor.db_doctor import (get_appointments_by_patient, 
    get_db_connection)

patient_bp = Blueprint(
    "patient",
    __name__,
    url_prefix="/patient"
)

# ---------------- REGISTER ----------------
@patient_bp.route("/patient/register", methods=["GET", "POST"])
def patient_register():
    """Patient registration - checks if registration is enabled"""
    
    # Check if registration is enabled
    from database.admin.db_admin import get_system_setting
    if not get_system_setting("enable_registration", True):
        flash("Registration is currently disabled. Please contact the administrator.", "warning")
        return redirect(url_for("patient.patient_login"))
    
    if request.method == "POST":
        name = request.form["name"]
        email = request.form["email"]
        phone = request.form["phone"]
        age = request.form["age"]
        gender = request.form["gender"]
        address = request.form["address"]
        password = request.form["password"]

        hashed_password = generate_password_hash(password)

        try:
            create_patient(
                name, email, phone, age, gender, address, hashed_password
            )
            flash("Registration successful! Please login.", "success")
            return redirect(url_for("patient.patient_login"))

        except mysql.connector.Error:
            flash("Email already exists!", "danger")

    return render_template("patient/patient_register.html")


# ---------------- LOGIN ----------------
@patient_bp.route("/patient/login", methods=["GET", "POST"])
def patient_login():
    if request.method == "POST":
        email = request.form["email"]
        password = request.form["password"]

        patient = get_patient_by_email(email)

        if patient and check_password_hash(patient["password"], password):
            session["patient_id"] = patient["id"]
            session["patient_name"] = patient["name"]
            session["profile_image"] = patient["profile_image"]

            flash("Login successful!", "success")
            return redirect(url_for("patient.patient_dashboard"))

        flash("Invalid email or password", "danger")

    return render_template("patient/patient_login.html")


# ---------------- DASHBOARD ----------------
@patient_bp.route("/patient/dashboard")
def patient_dashboard():
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    patient_id = session["patient_id"]
    
    # Get data from database functions
    db_stats = get_patient_dashboard_stats_db(patient_id)
    
    # Process the data for template
    stats = {
        'appointments': db_stats['appointments'] or {'total_appointments': 0, 'pending': 0, 'approved': 0, 'completed': 0, 'cancelled': 0, 'today_appointments': 0},
        'prescriptions': {
            'total_prescriptions': db_stats['prescriptions']['total_prescriptions'] if db_stats['prescriptions'] else 0,
            'active': db_stats['active_prescriptions']['active_prescriptions'] if db_stats['active_prescriptions'] else 0
        },
        'medical_records': db_stats['medical_records'] or {'total_medical_records': 0, 'last_updated': None},
        'upcoming': db_stats['upcoming'] or {'upcoming_appointments': 0, 'today_appointments': 0}
    }
    
    upcoming_appointments = get_upcoming_appointments_db(patient_id)
    activity_timeline = get_patient_activity_timeline_db(patient_id)
    
    health_summary_data = get_patient_health_summary_db(patient_id)
    health_summary = {
        'common_diagnoses': health_summary_data['common_diagnoses'],
        'visit_stats': health_summary_data['visit_stats'] or {'total_visits': 0, 'first_visit': None, 'last_visit': None}
    }
    
    recommended_doctors = get_recommended_doctors_db(patient_id) or []
    
    # Get appointment trends for the last 7 days (default)
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            DATE(appointment_date) as date,
            COUNT(*) as count
        FROM appointments 
        WHERE patient_id = %s 
        AND appointment_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        GROUP BY DATE(appointment_date)
        ORDER BY date
    """, (patient_id,))
    
    appointment_trends = cursor.fetchall()
    
    # Get status counts for charts
    cursor.execute("""
        SELECT 
            SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
            SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending,
            SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) as approved,
            SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled
        FROM appointments 
        WHERE patient_id = %s
    """, (patient_id,))
    
    status_counts = cursor.fetchone()
    cursor.close()
    db.close()
    
    # Process notifications
    notifications_data = get_patient_notifications_db(patient_id)
    notifications = []
    
    for appt in notifications_data['upcoming_appointments'] or []:
        notifications.append({
            'title': 'Appointment Reminder',
            'message': f'You have an appointment with Dr. {appt["doctor_name"]} tomorrow at {appt["appointment_time"]}',
            'icon': 'calendar-check',
            'time': 'Today'
        })
    
    if notifications_data['new_prescriptions'] and notifications_data['new_prescriptions']['new_prescriptions'] > 0:
        notifications.append({
            'title': 'New Prescription',
            'message': f'You have {notifications_data["new_prescriptions"]["new_prescriptions"]} new prescription(s)',
            'icon': 'prescription-bottle',
            'time': 'This week'
        })
    
    return render_template(
        "patient/patient_dashboard.html",
        stats=stats,
        upcoming_appointments=upcoming_appointments,
        activity_timeline=activity_timeline,
        health_summary=health_summary,
        recommended_doctors=recommended_doctors,
        notifications=notifications,
        appointment_trends=appointment_trends,
        status_counts=status_counts
    )

# ===================== BOOK APPOINTMENT =====================
@patient_bp.route("/patient/book-appointment", methods=["GET", "POST"])
def book_appointment():
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))

    if request.method == "POST":
        doctor_id = request.form.get("doctor_id")
        appointment_date = request.form.get("date")
        appointment_time = request.form.get("time")
        appointment_type = request.form.get("appointment_type", "In-person")
        reason = request.form.get("reason", "")
        
        if not all([doctor_id, appointment_date, appointment_time]):
            flash("Please fill in all required fields", "danger")
            return redirect(url_for("patient.book_appointment"))
        
        try:
            from database.patient.db_patient import create_appointment
            create_appointment(
                session["patient_id"],
                doctor_id,
                appointment_date,
                appointment_time,
                appointment_type,
                reason
            )
            flash("Appointment booked successfully!", "success")
            return redirect(url_for("patient.patient_appointments"))
        except Exception as e:
            flash(f"Error booking appointment: {str(e)}", "danger")
            return redirect(url_for("patient.book_appointment"))

    # GET request - show form
    from database.patient.db_patient import get_all_doctors_with_details
    doctors = get_all_doctors_with_details()
    
    # Get patient notifications
    from database.patient.db_patient import get_patient_notifications_db
    notifications_data = get_patient_notifications_db(session["patient_id"])
    
    # Process notifications for template
    notifications = []
    for appt in notifications_data.get('upcoming_appointments', []):
        # Format time for display
        time_str = str(appt["appointment_time"]) if appt.get("appointment_time") else ""
        if hasattr(appt["appointment_time"], 'total_seconds'):
            total_seconds = int(appt["appointment_time"].total_seconds())
            hours = total_seconds // 3600
            minutes = (total_seconds % 3600) // 60
            time_str = f"{hours:02d}:{minutes:02d}"
            
        notifications.append({
            'title': 'Upcoming Appointment',
            'message': f'You have an appointment with Dr. {appt["doctor_name"]} tomorrow at {time_str}',
            'icon': 'calendar-check',
            'time': 'Tomorrow',
            'type': 'info'
        })
    
    if notifications_data.get('new_prescriptions', {}).get('new_prescriptions', 0) > 0:
        notifications.append({
            'title': 'New Prescription',
            'message': f'You have {notifications_data["new_prescriptions"]["new_prescriptions"]} new prescription(s)',
            'icon': 'prescription',
            'time': 'This week',
            'type': 'success'
        })
    
    # Get support unread count (you can implement this later)
    support_unread = 0
    
    return render_template(
        "patient/book_appointment.html",
        doctors=doctors,
        notifications=notifications,
        support_unread=support_unread
    )

@patient_bp.route("/appointments")
def patient_appointments():
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))

    appointments = get_appointments_by_patient(session["patient_id"])

    return render_template(
        "patient/patient_appointments.html",
        appointments=appointments
    )

# ===================== APPOINTMENT CALENDAR =====================
@patient_bp.route("/patient/calendar")
def patient_calendar():
    """View appointments in calendar format"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    from datetime import datetime, timedelta
    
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
               a.appointment_type, d.name as doctor_name,
               d.specialization
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.patient_id = %s 
        AND a.appointment_date BETWEEN %s AND %s
        ORDER BY a.appointment_date, a.appointment_time
    """, (session["patient_id"], first_day.date(), last_day.date()))
    
    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    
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
        "patient/patient_calendar.html",
        calendar_data=calendar_data,
        year=year,
        month=month,
        month_name=month_names[month - 1],
        today=today,
        prev_month=prev_month,
        prev_year=prev_year,
        next_month=next_month,
        next_year=next_year
    )

@patient_bp.route("/appointment/cancel/<int:appointment_id>", methods=["POST"])
def cancel_appointment(appointment_id):
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))

    db = get_db_connection()
    cursor = db.cursor()

    cursor.execute(
        """
        UPDATE appointments
        SET status = 'Cancelled'
        WHERE id = %s AND patient_id = %s AND status = 'Pending'
        """,
        (appointment_id, session["patient_id"])
    )

    db.commit()
    cursor.close()
    db.close()

    flash("Appointment cancelled", "success")
    return redirect(url_for("patient.patient_appointments"))

def get_patient_notifications(patient_id):
    """Get notifications for patient"""
    notifications = []
    
    return notifications

# ===================== LOGOUT =====================
@patient_bp.route("/patient/logout")
def patient_logout():
    session.clear()
    return redirect(url_for("home"))

# ===================== VIEW PRESCRIPTIONS =====================
@patient_bp.route("/patient/prescriptions")
def patient_prescriptions():
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))

    prescriptions = get_prescriptions_by_patient(session["patient_id"])

    return render_template(
        "patient/patient_prescriptions.html",
        prescriptions=prescriptions
    )

# ===================== VIEW PRESCRIPTION DETAILS =====================
@patient_bp.route("/patient/prescription/<int:prescription_id>")
def prescription_details(prescription_id):
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))

    # Get prescription details
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get prescription basic info
    cursor.execute("""
        SELECT p.*, d.name as doctor_name, d.specialization 
        FROM prescriptions p
        LEFT JOIN doctors d ON p.doctor_name = d.name
        WHERE p.id = %s AND p.patient_id = %s
    """, (prescription_id, session["patient_id"]))
    
    prescription = cursor.fetchone()
    
    if not prescription:
        cursor.close()
        db.close()
        flash("Prescription not found", "danger")
        return redirect(url_for("patient.patient_prescriptions"))
    
    # Get medicines - remove instructions column if it doesn't exist
    cursor.execute("""
        SELECT medicine_name, dosage, duration
        FROM prescription_medicines
        WHERE prescription_id = %s
    """, (prescription_id,))
    medicines = cursor.fetchall()
    
    # Get tests - remove instructions column if it doesn't exist
    cursor.execute("""
        SELECT test_name
        FROM prescription_tests
        WHERE prescription_id = %s
    """, (prescription_id,))
    tests = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    # Format date for display
    if prescription.get('created_at'):
        from datetime import datetime
        if isinstance(prescription['created_at'], str):
            try:
                date_obj = datetime.strptime(prescription['created_at'], '%Y-%m-%d %H:%M:%S')
                prescription_date = date_obj.strftime('%B %d, %Y')
            except:
                prescription_date = prescription['created_at']
        else:
            prescription_date = prescription['created_at'].strftime('%B %d, %Y')
    else:
        prescription_date = "Date not available"
    
    return render_template(
        "patient/prescription_details.html",
        prescription=prescription,
        medicines=medicines,
        tests=tests,
        prescription_id=prescription_id,
        doctor_name=prescription.get('doctor_name', 'Unknown'),
        specialization=prescription.get('specialization', 'General'),
        diagnosis=prescription.get('diagnosis', 'No diagnosis provided'),
        prescription_date=prescription_date,
        notes=prescription.get('notes', '')
    )

# ===================== ORDER MEDICINES =====================
@patient_bp.route("/order-medicines/<int:prescription_id>")
def order_medicines(prescription_id):
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))

    success, message = create_medicine_order(session["patient_id"], prescription_id)

    if success:
        flash("Medicine order placed successfully.", "success")
    else:
        flash(f"Error placing order: {message}", "danger")

    return redirect(url_for("patient.patient_prescriptions"))

@patient_bp.route("/patient/order-medicine/<int:prescription_id>")
def order_medicine_page(prescription_id):
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))

    medicines = get_medicines_by_prescription(prescription_id)

    return render_template(
        "patient/order_medicine.html",
        medicines=medicines,
        prescription_id=prescription_id
    )

@patient_bp.route("/medicine-orders")
def medicine_order_history():
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    patient_id = session["patient_id"]
    
    # Get orders with details
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get medicine orders with item counts and total amounts
    cursor.execute("""
        SELECT 
            mo.id,
            mo.prescription_id,
            mo.status,
            mo.order_type,
            mo.urgency,
            mo.notes,
            mo.ordered_at,
            mo.updated_at,
            COUNT(oi.id) as item_count,
            COALESCE(SUM(oi.quantity * oi.unit_price), 0) as total_amount
        FROM medicine_orders mo
        LEFT JOIN order_items oi ON mo.id = oi.order_id
        WHERE mo.patient_id = %s
        GROUP BY mo.id
        ORDER BY mo.ordered_at DESC
    """, (patient_id,))
    
    orders = cursor.fetchall()
    
    # Get notifications count for badge
    cursor.execute("""
        SELECT COUNT(*) as count FROM system_notifications 
        WHERE target_user_type IN ('All', 'Patient') 
        AND (target_user_id IS NULL OR target_user_id = %s)
        AND is_read = FALSE
    """, (patient_id,))
    notifications_count = cursor.fetchone()['count']
    
    cursor.close()
    db.close()
    
    return render_template(
        "patient/medicine_order_history.html",
        orders=orders,
        notifications=notifications_count
    )

@patient_bp.route("/patient/order/<int:order_id>/cancel", methods=["POST"])
def cancel_order(order_id):
    """Cancel a pending order"""
    if "patient_id" not in session:
        return jsonify({"success": False, "message": "Please login first"}), 401
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if order belongs to patient and is pending
        cursor.execute("""
            SELECT status FROM medicine_orders 
            WHERE id = %s AND patient_id = %s
        """, (order_id, session["patient_id"]))
        
        order = cursor.fetchone()
        
        if not order:
            return jsonify({"success": False, "message": "Order not found"}), 404
        
        if order[0] != 'Pending':
            return jsonify({"success": False, "message": "Only pending orders can be cancelled"}), 400
        
        # Update order status
        cursor.execute("""
            UPDATE medicine_orders 
            SET status = 'Cancelled' 
            WHERE id = %s
        """, (order_id,))
        
        db.commit()
        
        return jsonify({"success": True, "message": "Order cancelled successfully"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cursor.close()
        db.close()


@patient_bp.route("/patient/order/<int:order_id>/reorder", methods=["POST"])
def reorder(order_id):
    """Place a new order based on a previous order"""
    if "patient_id" not in session:
        return jsonify({"success": False, "message": "Please login first"}), 401
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get original order details
        cursor.execute("""
            SELECT prescription_id FROM medicine_orders 
            WHERE id = %s AND patient_id = %s
        """, (order_id, session["patient_id"]))
        
        order = cursor.fetchone()
        
        if not order:
            return jsonify({"success": False, "message": "Order not found"}), 404
        
        # Create new order
        from database.patient.db_patient import create_medicine_order
        success, message = create_medicine_order(session["patient_id"], order['prescription_id'])
        
        if success:
            return jsonify({"success": True, "message": "Reorder placed successfully"})
        else:
            return jsonify({"success": False, "message": message}), 400
        
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cursor.close()
        db.close()

# ===================== Patient profile =====================
@patient_bp.route("/patient/profile", methods=["GET", "POST"])
def patient_profile():
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))

    patient_id = session["patient_id"]
    
    # Get patient data from database
    patient = get_patient_by_id(patient_id)
    
    if not patient:
        flash("Patient not found", "danger")
        return redirect(url_for("patient.patient_logout"))
    
    # Get statistics
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get appointments count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM appointments 
        WHERE patient_id = %s
    """, (patient_id,))
    appointments_count = cursor.fetchone()['count']
    
    # Get prescriptions count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM prescriptions 
        WHERE patient_id = %s
    """, (patient_id,))
    prescriptions_count = cursor.fetchone()['count']
    
    # Get medical records count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medical_records 
        WHERE patient_id = %s
    """, (patient_id,))
    records_count = cursor.fetchone()['count']
    
    cursor.close()
    db.close()

    if request.method == "POST":
        name = request.form.get("name")
        phone = request.form.get("phone")
        age = request.form.get("age", type=int)
        gender = request.form.get("gender")
        address = request.form.get("address")
        blood_group = request.form.get("blood_group")
        emergency_contact_name = request.form.get("emergency_contact_name")
        emergency_contact_phone = request.form.get("emergency_contact_phone")
        emergency_contact_relation = request.form.get("emergency_contact_relation")
        allergies = request.form.get("allergies")
        chronic_conditions = request.form.get("chronic_conditions")
        medications = request.form.get("medications")

        image = request.files.get("profile_image")
        filename = patient.get("profile_image")  # Keep existing image by default

        if image and image.filename != "":
            # Validate file type
            allowed_extensions = {'png', 'jpg', 'jpeg', 'gif'}
            if '.' in image.filename and image.filename.rsplit('.', 1)[1].lower() in allowed_extensions:
                filename = secure_filename(f"patient_{patient_id}_{int(time.time())}.jpg")
                
                # Ensure directory exists
                upload_dir = os.path.join("static", "uploads", "patient_profiles")
                os.makedirs(upload_dir, exist_ok=True)
                
                upload_path = os.path.join(upload_dir, filename)
                image.save(upload_path)
                
                # Update session with new image
                session["profile_image"] = filename
            else:
                flash("Invalid file type. Allowed: PNG, JPG, JPEG, GIF", "danger")
                return redirect(url_for("patient.patient_profile"))

        # Update patient profile in database
        update_patient_profile(
            patient_id,
            name, 
            phone, 
            age, 
            gender, 
            address,
            filename,
            blood_group,
            emergency_contact_name,
            emergency_contact_phone,
            emergency_contact_relation,
            allergies,
            chronic_conditions,
            medications
        )

        flash("Profile updated successfully!", "success")
        return redirect(url_for("patient.patient_profile"))

    return render_template(
        "patient/patient_profile.html",
        patient=patient,
        appointments_count=appointments_count,
        prescriptions_count=prescriptions_count,
        records_count=records_count
    )

# ===================== MEDICAL RECORDS =====================
ALLOWED_EXTENSIONS = {'pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx'}

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@patient_bp.route("/patient/medical-records", methods=["GET"])
def medical_records():
    """View all medical records"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    records = get_medical_records(session["patient_id"])
    record_types = get_record_types()
    
    return render_template(
        "patient/medical_records.html",
        records=records,
        record_types=record_types
    )

@patient_bp.route("/patient/upload-record", methods=["GET", "POST"])
def upload_medical_record():
    """Upload new medical record"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    if request.method == "POST":
        # Check if file was uploaded
        if 'file' not in request.files:
            flash('No file selected', 'danger')
            return redirect(request.url)
        
        file = request.files['file']
        
        if file.filename == '':
            flash('No file selected', 'danger')
            return redirect(request.url)
        
        if not allowed_file(file.filename):
            flash('File type not allowed. Allowed: PDF, PNG, JPG, DOC', 'danger')
            return redirect(request.url)
        
        # Get form data
        record_type = request.form.get('record_type', 'Other')
        description = request.form.get('description', '')
        
        # Secure filename and save
        filename = secure_filename(file.filename)
        # Add timestamp to avoid filename conflicts
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        unique_filename = f"{timestamp}_{filename}"
        
        # Create patient-specific folder
        upload_dir = os.path.join('static', 'uploads', 'medical_records', str(session["patient_id"]))
        os.makedirs(upload_dir, exist_ok=True)
        
        file_path = os.path.join(upload_dir, unique_filename)
        file.save(file_path)
        
        # Save to database
        try:
            add_medical_record(
                patient_id=session["patient_id"],
                record_type=record_type,
                file_name=filename,
                file_path=f"medical_records/{session['patient_id']}/{unique_filename}",
                description=description
            )
            flash('Medical record uploaded successfully!', 'success')
            return redirect(url_for('patient.medical_records'))
            
        except Exception as e:
            flash(f'Error uploading record: {str(e)}', 'danger')
            # Clean up file if database error
            if os.path.exists(file_path):
                os.remove(file_path)
    
    # GET request - show upload form
    record_types = get_record_types()
    return render_template(
        "patient/upload_medical_record.html",
        record_types=record_types
    )

@patient_bp.route("/patient/view-record/<int:record_id>")
def view_medical_record(record_id):
    """View specific medical record - display inline if possible"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    record = get_medical_record_by_id(record_id, session["patient_id"])
    
    if not record:
        flash('Medical record not found', 'danger')
        return redirect(url_for('patient.medical_records'))
    
    # Get file extension
    file_ext = record['file_name'].split('.')[-1].lower() if '.' in record['file_name'] else ''
    
    # Check if file can be displayed inline
    viewable_extensions = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp']
    
    if file_ext in viewable_extensions:
        # Render the document viewer template
        return render_template(
            "patient/document_viewer.html",
            record=record,
            file_ext=file_ext
        )
    else:
        # For non-viewable files, show the info page
        return render_template(
            "patient/view_medical_record.html",
            record=record,
            file_ext=file_ext
        )
    
@patient_bp.route("/file/<int:record_id>")
def serve_medical_file(record_id):
    """Serve medical file directly (for embedding)"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    record = get_medical_record_by_id(record_id, session["patient_id"])
    
    if not record:
        return "File not found", 404
    
    file_path = os.path.join('static', 'uploads', record['file_path'])
    
    if os.path.exists(file_path):
        # Determine mimetype
        file_ext = record['file_name'].split('.')[-1].lower() if '.' in record['file_name'] else ''
        
        mimetype = None
        if file_ext == 'pdf':
            mimetype = 'application/pdf'
        elif file_ext == 'png':
            mimetype = 'image/png'
        elif file_ext in ['jpg', 'jpeg']:
            mimetype = 'image/jpeg'
        elif file_ext == 'gif':
            mimetype = 'image/gif'
        elif file_ext == 'bmp':
            mimetype = 'image/bmp'
        elif file_ext == 'webp':
            mimetype = 'image/webp'
        
        return send_file(file_path, mimetype=mimetype)
    else:
        return "File not found", 404

@patient_bp.route("/patient/delete-record/<int:record_id>", methods=["POST"])
def delete_record(record_id):
    """Delete medical record"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    try:
        # Get file path before deleting
        record = get_medical_record_by_id(record_id, session["patient_id"])
        
        if record:
            # Delete file from filesystem
            file_path = os.path.join('static', 'uploads', record['file_path'])
            if os.path.exists(file_path):
                os.remove(file_path)
            
            # Delete from database
            delete_medical_record(record_id, session["patient_id"])
            flash('Medical record deleted successfully', 'success')
        else:
            flash('Record not found', 'danger')
            
    except Exception as e:
        flash(f'Error deleting record: {str(e)}', 'danger')
    
    return redirect(url_for('patient.medical_records'))

@patient_bp.route("/patient/download-record/<int:record_id>")
def download_medical_record(record_id):
    """Download medical record file"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    record = get_medical_record_by_id(record_id, session["patient_id"])
    
    if not record:
        flash('Medical record not found', 'danger')
        return redirect(url_for('patient.medical_records'))
    
    file_path = os.path.join('static', 'uploads', record['file_path'])
    
    if os.path.exists(file_path):
        return send_file(file_path, as_attachment=True, download_name=record['file_name'])
    else:
        flash('File not found on server', 'danger')
        return redirect(url_for('patient.medical_records'))
    
@patient_bp.route("/support")
def patient_support():  # Function name must be patient_support
    """Patient support chat page"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    return render_template("patient/patient_support.html")

@patient_bp.route("/api/appointment-trends")
def appointment_trends_api():
    """API endpoint to get appointment trends for charts"""
    if "patient_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    
    patient_id = session["patient_id"]
    days = request.args.get('days', 7, type=int)
    
    print(f"\n========== API CALL ==========")
    print(f"Loading appointment trends for patient {patient_id}, days: {days}")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get appointment trends for the specified number of days
    cursor.execute("""
        SELECT 
            DATE(appointment_date) as date,
            COUNT(*) as count
        FROM appointments 
        WHERE patient_id = %s 
        AND appointment_date >= DATE_SUB(CURDATE(), INTERVAL %s DAY)
        GROUP BY DATE(appointment_date)
        ORDER BY date
    """, (patient_id, days))
    
    trends = cursor.fetchall()
    print(f"Found {len(trends)} days of actual data from database")
    
    # Create a dictionary of existing data
    data_dict = {}
    for item in trends:
        data_dict[item['date']] = item['count']
        print(f"Data point: {item['date']} - {item['count']} appointments")
    
    # Generate complete date range with all days
    from datetime import datetime, timedelta
    complete_data = []
    
    for i in range(days):
        date = (datetime.now() - timedelta(days=(days-1-i))).strftime('%Y-%m-%d')
        count = data_dict.get(date, 0)
        
        # For debugging
        if count > 0:
            print(f"Found data for {date}: {count} appointments")
            
        complete_data.append({
            'date': date,
            'count': count
        })
    
    print(f"Returning {len(complete_data)} days of data")
    print(f"First date: {complete_data[0]['date']}, Last date: {complete_data[-1]['date']}")
    
    cursor.close()
    db.close()
    
    return jsonify(complete_data)

@patient_bp.route("/api/doctor-availability", methods=["POST"])
def doctor_availability():
    """API endpoint to get available time slots for a doctor"""
    if "patient_id" not in session:
        return jsonify({"error": "Not authenticated"}), 401
    
    data = request.get_json()
    doctor_id = data.get('doctor_id')
    date = data.get('date')
    
    if not doctor_id or not date:
        return jsonify({"error": "Missing parameters"}), 400
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get all booked slots for this doctor on this date
        cursor.execute("""
            SELECT appointment_time 
            FROM appointments 
            WHERE doctor_id = %s 
            AND appointment_date = %s
            AND status NOT IN ('Cancelled', 'Rejected')
        """, (doctor_id, date))
        
        booked_slots = []
        for row in cursor.fetchall():
            time_val = row['appointment_time']
            # Convert timedelta to string if needed
            if hasattr(time_val, 'total_seconds'):
                total_seconds = int(time_val.total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                time_str = f"{hours:02d}:{minutes:02d}"
            else:
                time_str = str(time_val)[:5]  # Take only HH:MM part
            booked_slots.append(time_str)
        
        # Generate available slots (9 AM to 5 PM, 30 min intervals)
        all_slots = []
        
        current_hour = 9
        current_minute = 0
        
        from datetime import datetime
        today = datetime.now().date()
        now = datetime.now()
        
        while current_hour < 17 or (current_hour == 17 and current_minute == 0):
            slot_str = f"{current_hour:02d}:{current_minute:02d}"
            
            # Check if slot is in the past for today
            is_past = False
            if date == str(today):
                current_time = now.hour + (now.minute / 60)
                slot_time = current_hour + (current_minute / 60)
                if slot_time <= current_time:
                    is_past = True
            
            all_slots.append({
                'time': slot_str,
                'available': slot_str not in booked_slots and not is_past,
                'booked': slot_str in booked_slots,
                'past': is_past
            })
            
            # Add 30 minutes
            current_minute += 30
            if current_minute >= 60:
                current_hour += 1
                current_minute = 0
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": True,
            "slots": all_slots
        })
        
    except Exception as e:
        print(f"Error checking availability: {e}")
        import traceback
        traceback.print_exc()
        cursor.close()
        db.close()
        return jsonify({"success": False, "error": str(e)}), 500

# ===================== AI HEALTH ASSISTANT =====================
from config.patient_ai import PatientHealthAssistant

# Initialize the AI assistant
health_assistant = PatientHealthAssistant()

@patient_bp.route("/patient/ai-assistant")
def patient_ai_assistant():
    """AI Health Assistant chat page"""
    if "patient_id" not in session:
        return redirect(url_for("patient.patient_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    patient_id = session["patient_id"]
    patient = get_patient_by_id(patient_id)
    
    return render_template(
        "patient/ai_assistant.html",
        patient=patient,
        patient_id=patient_id,
        now=now  # ➕ Add this line
    )

@patient_bp.route("/ai-assistant/chat", methods=["POST"])
def ai_assistant_chat():
    """Handle chat messages from AI assistant"""
    if "patient_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    
    data = request.get_json()
    message = data.get('message', '')
    
    if not message:
        return jsonify({"error": "No message provided"}), 400
    
    # Get patient context
    patient = get_patient_by_id(session["patient_id"])
    context = f"Patient age: {patient.get('age', 'Unknown')}, Gender: {patient.get('gender', 'Unknown')}"
    
    # Get AI response
    result = health_assistant.get_health_response(message, context)
    return jsonify(result)

@patient_bp.route("/patient/ai-assistant/tip", methods=["GET"])
def get_daily_tip():
    """Get a daily health tip"""
    if "patient_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    
    tip = health_assistant.get_daily_health_tip()
    return jsonify({"tip": tip})

@patient_bp.route("/debug-routes")
def debug_routes():
    """Debug endpoint to see all routes"""
    from flask import current_app
    import urllib.parse
    
    routes = []
    for rule in current_app.url_map.iter_rules():
        # Show all routes, not just patient ones
        routes.append(f"{rule.endpoint:50} {rule.methods} {rule}")
    
    # Sort routes alphabetically
    routes.sort()
    
    return "<pre>" + "\n".join(routes) + "</pre>"