from database.patient.db_patient import get_db_connection


# ===================== DOCTOR AUTH =====================

def create_doctor(name, email, phone, specialization, password):
    db = get_db_connection()
    cursor = db.cursor()

    cursor.execute(
        """
        INSERT INTO doctors (name, email, phone, specialization, password)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (name, email, phone, specialization, password)
    )

    db.commit()
    cursor.close()
    db.close()


def get_doctor_by_email(email):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        "SELECT * FROM doctors WHERE email = %s",
        (email,)
    )

    doctor = cursor.fetchone()
    cursor.close()
    db.close()
    return doctor


def get_doctor_by_id(doctor_id):
    """Get doctor basic info by ID"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute(
        "SELECT id, name, email, phone, specialization, availability_status FROM doctors WHERE id = %s",
        (doctor_id,)
    )
    
    doctor = cursor.fetchone()
    cursor.close()
    db.close()
    
    print(f"get_doctor_by_id returned: {doctor}")  # Debug print
    return doctor

# ===================== DOCTOR PROFILE MANAGEMENT =====================

def get_doctor_complete_profile(doctor_id):
    """Get complete doctor profile with all details and certifications"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Check if blood_group column exists
    cursor.execute("SHOW COLUMNS FROM doctors LIKE 'blood_group'")
    blood_group_exists = cursor.fetchone()
    
    # Get doctor basic info with all columns
    if blood_group_exists:
        cursor.execute(
            """
            SELECT id, name, email, phone, specialization, 
                   consultation_fees, qualifications, experience_years,
                   profile_image, availability_status, created_at, updated_at,
                   dob, gender, address, license_number, languages, department,
                   blood_group
            FROM doctors 
            WHERE id = %s
            """,
            (doctor_id,)
        )
    else:
        cursor.execute(
            """
            SELECT id, name, email, phone, specialization, 
                   consultation_fees, qualifications, experience_years,
                   profile_image, availability_status, created_at, updated_at,
                   dob, gender, address, license_number, languages, department
            FROM doctors 
            WHERE id = %s
            """,
            (doctor_id,)
        )
    
    doctor = cursor.fetchone()
    
    # Get doctor certifications
    if doctor:
        cursor.execute(
            """
            SELECT id, certification_name, issuing_authority, 
                   issue_date, expiry_date, certificate_file
            FROM doctor_certifications 
            WHERE doctor_id = %s
            ORDER BY issue_date DESC
            """,
            (doctor_id,)
        )
        certifications = cursor.fetchall()
        
        # Map fields for template compatibility
        doctor['certifications'] = certifications
        doctor['qualifications_list'] = []  # Add this for backward compatibility
        
        # If you want to also maintain compatibility with the old structure
        for cert in certifications:
            doctor['qualifications_list'].append({
                'degree': cert['certification_name'],
                'institution': cert['issuing_authority'],
                'year': cert['issue_date'].year if cert['issue_date'] else None,
                'certificate_file': cert['certificate_file']
            })
    
    cursor.close()
    db.close()
    return doctor

def update_doctor_defaults_if_needed(doctor_id):
    """Update a specific doctor's NULL fields with defaults if needed"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute("""
        UPDATE doctors 
        SET 
            languages = COALESCE(languages, 'English, Hindi'),
            department = COALESCE(department, 'General Medicine'),
            availability_status = COALESCE(availability_status, 'Offline'),
            consultation_fees = COALESCE(consultation_fees, 500.00),
            experience_years = COALESCE(experience_years, 0)
        WHERE id = %s AND (
            languages IS NULL OR
            department IS NULL OR
            availability_status IS NULL OR
            consultation_fees IS NULL OR
            experience_years IS NULL
        )
    """, (doctor_id,))
    
    updated = cursor.rowcount > 0
    db.commit()
    cursor.close()
    db.close()
    
    if updated:
        print(f"Updated defaults for doctor ID: {doctor_id}")
    
    return updated


def update_doctor_profile(doctor_id, name, phone, specialization, 
                         consultation_fees, experience_years, qualifications,
                         dob=None, gender=None, address=None, 
                         license_number=None, languages=None, department=None,
                         blood_group=None):
    """Update doctor's personal details with all fields including blood group"""
    db = get_db_connection()
    cursor = db.cursor()
    
    # First check if blood_group column exists
    cursor.execute("SHOW COLUMNS FROM doctors LIKE 'blood_group'")
    blood_group_exists = cursor.fetchone()
    
    if blood_group_exists:
        query = """
            UPDATE doctors 
            SET name = %s, phone = %s, specialization = %s,
                consultation_fees = %s, experience_years = %s, 
                qualifications = %s, dob = %s, gender = %s,
                address = %s, license_number = %s, languages = %s,
                department = %s, blood_group = %s, updated_at = CURRENT_TIMESTAMP
            WHERE id = %s
        """
        params = (name, phone, specialization, consultation_fees, 
                 experience_years, qualifications, dob, gender,
                 address, license_number, languages, department, 
                 blood_group, doctor_id)
    else:
        query = """
            UPDATE doctors 
            SET name = %s, phone = %s, specialization = %s,
                consultation_fees = %s, experience_years = %s, 
                qualifications = %s, dob = %s, gender = %s,
                address = %s, license_number = %s, languages = %s,
                department = %s, updated_at = CURRENT_TIMESTAMP
            WHERE id = %s
        """
        params = (name, phone, specialization, consultation_fees, 
                 experience_years, qualifications, dob, gender,
                 address, license_number, languages, department, doctor_id)
    
    cursor.execute(query, params)
    
    db.commit()
    cursor.close()
    db.close()
    return True


def update_doctor_password(doctor_id, new_password_hash):
    """Update doctor's password"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute(
        "UPDATE doctors SET password = %s WHERE id = %s",
        (new_password_hash, doctor_id)
    )
    
    db.commit()
    cursor.close()
    db.close()
    return True


def update_doctor_image(doctor_id, image_path):
    """Update doctor's profile image path"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute(
        "UPDATE doctors SET profile_image = %s WHERE id = %s",
        (image_path, doctor_id)
    )
    
    db.commit()
    cursor.close()
    db.close()
    return True


def delete_doctor_image(doctor_id):
    """Remove doctor's profile image"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute(
        "UPDATE doctors SET profile_image = NULL WHERE id = %s",
        (doctor_id,)
    )
    
    db.commit()
    cursor.close()
    db.close()
    return True


def update_availability_status(doctor_id, status):
    """Update doctor's availability status"""
    print(f"Updating doctor {doctor_id} status to {status}")
    
    # Validate status
    if status not in ("Online", "Offline", "Vacation"):
        print(f"Invalid status: {status}")
        return False
    
    db = None
    cursor = None
    try:
        db = get_db_connection()
        cursor = db.cursor()
        
        # First, check if doctor exists
        cursor.execute("SELECT id, availability_status FROM doctors WHERE id = %s", (doctor_id,))
        doctor = cursor.fetchone()
        print(f"Doctor before update: {doctor}")
        
        if not doctor:
            print(f"Doctor with id {doctor_id} not found")
            return False
        
        # Perform update
        cursor.execute(
            "UPDATE doctors SET availability_status = %s WHERE id = %s",
            (status, doctor_id)
        )
        
        db.commit()
        
        affected_rows = cursor.rowcount
        print(f"Rows affected: {affected_rows}")
        
        # Verify the update
        cursor.execute("SELECT availability_status FROM doctors WHERE id = %s", (doctor_id,))
        new_status = cursor.fetchone()
        print(f"New status in DB: {new_status}")
        
        return affected_rows > 0
    except Exception as e:
        print(f"Error updating availability: {e}")
        import traceback
        traceback.print_exc()
        if db:
            db.rollback()
        return False
    finally:
        if cursor:
            cursor.close()
        if db:
            db.close()


def update_consultation_fees(doctor_id, fees):
    """Update consultation fees"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute(
        "UPDATE doctors SET consultation_fees = %s WHERE id = %s",
        (fees, doctor_id)
    )
    
    db.commit()
    cursor.close()
    db.close()
    return True


# ===================== DOCTOR QUALIFICATIONS/CERTIFICATIONS =====================

def get_doctor_certifications(doctor_id):
    """Get all certifications for a doctor"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute(
        """
        SELECT id, certification_name, issuing_authority, 
               issue_date, expiry_date, certificate_file, created_at
        FROM doctor_certifications 
        WHERE doctor_id = %s 
        ORDER BY issue_date DESC
        """,
        (doctor_id,)
    )
    
    certifications = cursor.fetchall()
    cursor.close()
    db.close()
    return certifications


def add_doctor_certification(doctor_id, certification_name, issuing_authority, 
                           issue_date, expiry_date, certificate_file=None):
    """Add a new certification for doctor"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute(
        """
        INSERT INTO doctor_certifications 
        (doctor_id, certification_name, issuing_authority, 
         issue_date, expiry_date, certificate_file)
        VALUES (%s, %s, %s, %s, %s, %s)
        """,
        (doctor_id, certification_name, issuing_authority, 
         issue_date, expiry_date, certificate_file)
    )
    
    cert_id = cursor.lastrowid
    db.commit()
    cursor.close()
    db.close()
    return cert_id


def delete_doctor_certification(cert_id, doctor_id):
    """Delete a certification (with verification of ownership)"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute(
        "DELETE FROM doctor_certifications WHERE id = %s AND doctor_id = %s",
        (cert_id, doctor_id)
    )
    
    affected_rows = cursor.rowcount
    db.commit()
    cursor.close()
    db.close()
    return affected_rows > 0


def update_certification_file(cert_id, doctor_id, file_path):
    """Update certificate file path for a certification"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute(
        """
        UPDATE doctor_certifications 
        SET certificate_file = %s 
        WHERE id = %s AND doctor_id = %s
        """,
        (file_path, cert_id, doctor_id)
    )
    
    db.commit()
    cursor.close()
    db.close()
    return True


# ===================== HELPER FUNCTIONS =====================

def get_doctor_by_id_complete(doctor_id):
    """Get doctor basic info with profile image for display"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute(
        """
        SELECT id, name, specialization, profile_image, availability_status
        FROM doctors 
        WHERE id = %s
        """,
        (doctor_id,)
    )
    
    doctor = cursor.fetchone()
    cursor.close()
    db.close()
    return doctor

def get_all_doctors():
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        "SELECT id, name, specialization FROM doctors"
    )

    doctors = cursor.fetchall()
    cursor.close()
    db.close()
    return doctors


# ===================== APPOINTMENTS =====================

def create_appointment(patient_id, doctor_id, appointment_date, appointment_time):
    db = get_db_connection()
    cursor = db.cursor()

    cursor.execute(
        """
        INSERT INTO appointments
        (patient_id, doctor_id, appointment_date, appointment_time)
        VALUES (%s, %s, %s, %s)
        """,
        (patient_id, doctor_id, appointment_date, appointment_time)
    )

    db.commit()
    cursor.close()
    db.close()


def get_appointments_by_doctor(doctor_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT a.id, a.patient_id, a.appointment_date, a.appointment_time, a.status,
               p.name AS patient_name,
               p.phone AS patient_phone
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        WHERE a.doctor_id = %s
        ORDER BY a.appointment_date DESC
        """,
        (doctor_id,)
    )

    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    return appointments


def update_appointment_status(appointment_id, doctor_id, status):
    if status not in ("Approved", "Rejected", "Completed", "Cancelled"):
        return False

    db = get_db_connection()
    cursor = db.cursor()

    cursor.execute(
        """
        UPDATE appointments
        SET status = %s
        WHERE id = %s AND doctor_id = %s
        """,
        (status, appointment_id, doctor_id)
    )

    db.commit()
    cursor.close()
    db.close()
    return True


def get_appointments_by_patient(patient_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT a.id, a.appointment_date, a.appointment_time, a.status,
               d.name AS doctor_name,
               d.specialization
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.patient_id = %s
        ORDER BY a.appointment_date DESC
        """,
        (patient_id,)
    )

    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    return appointments

# ===================== ENHANCED APPOINTMENT FUNCTIONS =====================

def get_appointments_by_doctor_with_details(doctor_id, status=None, date_filter=None):
    """Get appointments with detailed information"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    query = """
        SELECT a.id, a.patient_id, a.appointment_date, a.appointment_time, 
               a.status, a.reason, a.symptoms, a.notes, a.appointment_type,
               a.consultation_duration, a.meeting_link, a.created_at,
               p.name AS patient_name,
               p.phone AS patient_phone,
               p.email AS patient_email,
               p.age AS patient_age,
               p.gender AS patient_gender
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        WHERE a.doctor_id = %s
    """
    
    params = [doctor_id]
    
    if status and status != 'All':
        query += " AND a.status = %s"
        params.append(status)
    
    if date_filter:
        if date_filter == 'today':
            query += " AND a.appointment_date = CURDATE()"
        elif date_filter == 'tomorrow':
            query += " AND a.appointment_date = DATE_ADD(CURDATE(), INTERVAL 1 DAY)"
        elif date_filter == 'week':
            query += " AND a.appointment_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)"
        elif date_filter == 'past':
            query += " AND a.appointment_date < CURDATE()"
        elif date_filter == 'upcoming':
            query += " AND a.appointment_date >= CURDATE()"
    
    query += " ORDER BY a.appointment_date DESC, a.appointment_time DESC"
    
    cursor.execute(query, tuple(params))
    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    return appointments

def get_appointments_by_doctor_with_filters(doctor_id, status=None, date_filter=None, custom_date=None):
    """Get appointments with filters"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    query = """
        SELECT a.id, a.patient_id, a.appointment_date, a.appointment_time, a.status,
               p.name AS patient_name,
               p.phone AS patient_phone,
               p.email AS patient_email,
               p.age AS patient_age,
               p.gender AS patient_gender
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        WHERE a.doctor_id = %s
    """
    
    params = [doctor_id]
    
    # Status filter
    if status and status != 'All':
        query += " AND a.status = %s"
        params.append(status)
    
    # Date filters
    if date_filter:
        if date_filter == 'today':
            query += " AND a.appointment_date = CURDATE()"
        elif date_filter == 'tomorrow':
            query += " AND a.appointment_date = DATE_ADD(CURDATE(), INTERVAL 1 DAY)"
        elif date_filter == 'past':
            query += " AND a.appointment_date < CURDATE()"
        elif date_filter == 'upcoming':
            query += " AND a.appointment_date >= CURDATE()"
        elif date_filter == 'week':
            query += " AND a.appointment_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)"
    
    # Custom date filter
    if custom_date:
        query += " AND a.appointment_date = %s"
        params.append(custom_date)
    
    query += " ORDER BY a.appointment_date DESC, a.appointment_time DESC"
    
    cursor.execute(query, tuple(params))
    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    return appointments

def get_appointment_by_id(appointment_id):
    """Get detailed appointment information"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT a.*, 
               p.name AS patient_name, p.phone AS patient_phone, 
               p.email AS patient_email, p.age AS patient_age,
               p.gender AS patient_gender, p.address AS patient_address,
               d.name AS doctor_name, d.specialization AS doctor_specialization,
               d.consultation_fees
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.id = %s
    """, (appointment_id,))
    
    appointment = cursor.fetchone()
    cursor.close()
    db.close()
    return appointment


def update_appointment_with_details(appointment_id, doctor_id, data):
    """Update appointment with detailed information"""
    db = get_db_connection()
    cursor = db.cursor()
    
    query = "UPDATE appointments SET "
    updates = []
    params = []
    
    if 'status' in data:
        updates.append("status = %s")
        params.append(data['status'])
    
    if 'reason' in data:
        updates.append("reason = %s")
        params.append(data['reason'])
    
    if 'notes' in data:
        updates.append("notes = %s")
        params.append(data['notes'])
    
    if 'appointment_type' in data:
        updates.append("appointment_type = %s")
        params.append(data['appointment_type'])
    
    if 'consultation_duration' in data:
        updates.append("consultation_duration = %s")
        params.append(data['consultation_duration'])
    
    if 'meeting_link' in data:
        updates.append("meeting_link = %s")
        params.append(data['meeting_link'])
    
    if 'cancellation_reason' in data:
        updates.append("cancellation_reason = %s, cancellation_time = NOW()")
        params.append(data['cancellation_reason'])
    
    query += ", ".join(updates)
    query += " WHERE id = %s AND doctor_id = %s"
    params.extend([appointment_id, doctor_id])
    
    cursor.execute(query, tuple(params))
    db.commit()
    cursor.close()
    db.close()
    return cursor.rowcount > 0


def get_appointment_statistics(doctor_id):
    """Get appointment statistics for doctor"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            COUNT(*) as total_appointments,
            SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending,
            SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) as approved,
            SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
            SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled,
            SUM(CASE WHEN appointment_date = CURDATE() THEN 1 ELSE 0 END) as today,
            SUM(CASE WHEN appointment_date = DATE_ADD(CURDATE(), INTERVAL 1 DAY) THEN 1 ELSE 0 END) as tomorrow
        FROM appointments 
        WHERE doctor_id = %s
    """, (doctor_id,))
    
    stats = cursor.fetchone()
    
    # Get monthly statistics
    cursor.execute("""
        SELECT 
            DATE_FORMAT(appointment_date, '%Y-%m') as month,
            COUNT(*) as count,
            SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed
        FROM appointments 
        WHERE doctor_id = %s 
        AND appointment_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(appointment_date, '%Y-%m')
        ORDER BY month DESC
    """, (doctor_id,))
    
    monthly_stats = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    return {
        'overall': stats,
        'monthly': monthly_stats
    }


def check_doctor_availability(doctor_id, date, time):
    """Check if doctor is available at given date and time"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Check if doctor is on leave
    cursor.execute("""
        SELECT * FROM doctor_leave 
        WHERE doctor_id = %s AND leave_date = %s
        AND (is_full_day = 1 OR (%s BETWEEN start_time AND end_time))
    """, (doctor_id, date, time))
    
    if cursor.fetchone():
        cursor.close()
        db.close()
        return False
    
    # Check if appointment already exists at this time
    cursor.execute("""
        SELECT * FROM appointments 
        WHERE doctor_id = %s AND appointment_date = %s 
        AND appointment_time = %s AND status IN ('Approved', 'Pending')
    """, (doctor_id, date, time))
    
    if cursor.fetchone():
        cursor.close()
        db.close()
        return False
    
    cursor.close()
    db.close()
    return True


def get_available_time_slots(doctor_id, date):
    """Get available time slots for a doctor on a specific date"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get doctor's schedule for the day of week
    day_of_week = date.weekday()  # 0=Monday, 6=Sunday
    
    cursor.execute("""
        SELECT * FROM doctor_schedule 
        WHERE doctor_id = %s AND day_of_week = %s AND is_available = 1
    """, (doctor_id, day_of_week))
    
    schedule = cursor.fetchone()
    
    if not schedule:
        cursor.close()
        db.close()
        return []
    
    # Get existing appointments for the day
    cursor.execute("""
        SELECT appointment_time FROM appointments 
        WHERE doctor_id = %s AND appointment_date = %s 
        AND status IN ('Approved', 'Pending')
    """, (doctor_id, date))
    
    booked_times = [row['appointment_time'] for row in cursor.fetchall()]
    
    # Generate time slots
    slots = []
    current_time = schedule['start_time']
    end_time = schedule['end_time']
    slot_duration = schedule['slot_duration'] or 30
    
    while current_time < end_time:
        if current_time not in booked_times:
            slots.append(current_time.strftime('%H:%M') if hasattr(current_time, 'strftime') else str(current_time))
        
        # Add slot duration
        current_hour = int(str(current_time).split(':')[0])
        current_minute = int(str(current_time).split(':')[1])
        
        current_minute += slot_duration
        if current_minute >= 60:
            current_hour += 1
            current_minute -= 60
        
        current_time = f"{current_hour:02d}:{current_minute:02d}"
    
    cursor.close()
    db.close()
    return slots


def create_appointment_reschedule_request(appointment_id, old_date, old_time, 
                                         new_date, new_time, requested_by, reason):
    """Create appointment reschedule request"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute("""
        INSERT INTO appointment_reschedules 
        (appointment_id, old_date, old_time, new_date, new_time, requested_by, reason)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
    """, (appointment_id, old_date, old_time, new_date, new_time, requested_by, reason))
    
    reschedule_id = cursor.lastrowid
    
    # Update appointment status to Rescheduled
    cursor.execute("""
        UPDATE appointments SET status = 'Rescheduled' WHERE id = %s
    """, (appointment_id,))
    
    db.commit()
    cursor.close()
    db.close()
    return reschedule_id


def get_reschedule_requests(doctor_id):
    """Get reschedule requests for doctor"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT ar.*, 
               a.patient_id, a.doctor_id, a.appointment_date, a.appointment_time,
               p.name AS patient_name, p.phone AS patient_phone
        FROM appointment_reschedules ar
        JOIN appointments a ON ar.appointment_id = a.id
        JOIN patients p ON a.patient_id = p.id
        WHERE a.doctor_id = %s AND ar.status = 'Pending'
        ORDER BY ar.created_at DESC
    """, (doctor_id,))
    
    requests = cursor.fetchall()
    cursor.close()
    db.close()
    return requests


def update_reschedule_request(request_id, doctor_id, status):
    """Update reschedule request status"""
    db = get_db_connection()
    cursor = db.cursor()
    
    # Get appointment details
    cursor.execute("""
        SELECT ar.appointment_id, ar.new_date, ar.new_time
        FROM appointment_reschedules ar
        JOIN appointments a ON ar.appointment_id = a.id
        WHERE ar.id = %s AND a.doctor_id = %s
    """, (request_id, doctor_id))
    
    result = cursor.fetchone()
    
    if not result:
        cursor.close()
        db.close()
        return False
    
    appointment_id, new_date, new_time = result
    
    # Update reschedule request
    cursor.execute("""
        UPDATE appointment_reschedules 
        SET status = %s 
        WHERE id = %s
    """, (status, request_id))
    
    # If approved, update appointment
    if status == 'Approved':
        cursor.execute("""
            UPDATE appointments 
            SET appointment_date = %s, appointment_time = %s, status = 'Approved'
            WHERE id = %s
        """, (new_date, new_time, appointment_id))
    
    # If rejected, revert appointment status
    elif status == 'Rejected':
        cursor.execute("""
            UPDATE appointments 
            SET status = 'Approved'
            WHERE id = %s
        """, (appointment_id,))
    
    db.commit()
    cursor.close()
    db.close()
    return True

# ===================== Patient Details =====================

def get_patient_by_id(patient_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        "SELECT id, name, email, phone, age, gender, address FROM patients WHERE id=%s",
        (patient_id,)
    )

    patient = cursor.fetchone()
    cursor.close()
    db.close()
    return patient

def get_patient_appointments(patient_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT appointment_date, appointment_time, status
        FROM appointments
        WHERE patient_id = %s
        ORDER BY appointment_date DESC
        """,
        (patient_id,)
    )

    data = cursor.fetchall()
    cursor.close()
    db.close()
    return data

def get_patient_prescriptions(patient_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT id, doctor_name, diagnosis, created_at
        FROM prescriptions
        WHERE patient_id = %s
        ORDER BY created_at DESC
        """,
        (patient_id,)
    )

    prescriptions = cursor.fetchall()
    cursor.close()
    db.close()
    return prescriptions

# ===================== DIGITAL PRESCRIPTIONS =====================

def create_prescription(patient_id, doctor_name, diagnosis):
    db = get_db_connection()
    cursor = db.cursor()

    cursor.execute(
        """
        INSERT INTO prescriptions (patient_id, doctor_name, diagnosis)
        VALUES (%s, %s, %s)
        """,
        (patient_id, doctor_name, diagnosis)
    )

    prescription_id = cursor.lastrowid
    db.commit()
    cursor.close()
    db.close()

    return prescription_id


def add_prescription_medicines(prescription_id, medicines, dosages, durations):
    """Add medicines to a prescription"""
    db = get_db_connection()
    cursor = db.cursor()

    for i in range(len(medicines)):
        if medicines[i].strip():
            cursor.execute(
                """
                INSERT INTO prescription_medicines
                (prescription_id, medicine_name, dosage, duration)
                VALUES (%s, %s, %s, %s)
                """,
                (prescription_id, medicines[i], dosages[i], durations[i])
            )

    db.commit()
    cursor.close()
    db.close()


def add_prescription_tests(prescription_id, tests):
    db = get_db_connection()
    cursor = db.cursor()

    for test in tests:
        if test.strip():
            cursor.execute(
                """
                INSERT INTO prescription_tests (prescription_id, test_name)
                VALUES (%s, %s)
                """,
                (prescription_id, test)
            )

    db.commit()
    cursor.close()
    db.close()

# ===================== PRESCRIPTION MANAGEMENT =====================

def get_prescription_by_id(prescription_id, doctor_id=None):
    """Get prescription details by ID"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    query = """
        SELECT p.*, 
               pt.name as patient_name, pt.age as patient_age, 
               pt.gender as patient_gender, pt.email as patient_email, pt.phone as patient_phone,
               d.name as doctor_name, d.specialization as doctor_specialization,
               d.license_number as doctor_license
        FROM prescriptions p
        JOIN patients pt ON p.patient_id = pt.id
        JOIN doctors d ON d.name = p.doctor_name
        WHERE p.id = %s
    """
    params = [prescription_id]
    
    # If doctor_id is provided, verify ownership
    if doctor_id:
        query += " AND d.id = %s"
        params.append(doctor_id)
    
    cursor.execute(query, tuple(params))
    prescription = cursor.fetchone()
    
    cursor.close()
    db.close()
    return prescription

def get_prescription_medicines(prescription_id):
    """Get medicines for a prescription"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT id, medicine_name, dosage, duration
        FROM prescription_medicines
        WHERE prescription_id = %s
        ORDER BY id
    """, (prescription_id,))
    
    medicines = cursor.fetchall()
    cursor.close()
    db.close()
    return medicines

def get_prescription_tests(prescription_id):
    """Get tests for a prescription"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT id, test_name
        FROM prescription_tests
        WHERE prescription_id = %s
        ORDER BY id
    """, (prescription_id,))
    
    tests = cursor.fetchall()
    cursor.close()
    db.close()
    return tests

def update_prescription(prescription_id, doctor_id, diagnosis, notes=None, valid_until=None):
    """Update prescription details"""
    db = get_db_connection()
    cursor = db.cursor()
    
    query = "UPDATE prescriptions SET diagnosis = %s"
    params = [diagnosis]
    
    if notes is not None:
        query += ", notes = %s"
        params.append(notes)
    
    if valid_until is not None:
        query += ", valid_until = %s"
        params.append(valid_until)
    
    query += " WHERE id = %s AND doctor_name = (SELECT name FROM doctors WHERE id = %s)"
    params.extend([prescription_id, doctor_id])
    
    cursor.execute(query, tuple(params))
    db.commit()
    affected = cursor.rowcount
    cursor.close()
    db.close()
    return affected > 0

def delete_prescription_medicine(medicine_id, doctor_id):
    """Delete a medicine from prescription"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute("""
        DELETE pm FROM prescription_medicines pm
        JOIN prescriptions p ON pm.prescription_id = p.id
        WHERE pm.id = %s AND p.doctor_name = (SELECT name FROM doctors WHERE id = %s)
    """, (medicine_id, doctor_id))
    
    db.commit()
    affected = cursor.rowcount
    cursor.close()
    db.close()
    return affected > 0

def delete_prescription_test(test_id, doctor_id):
    """Delete a test from prescription"""
    db = get_db_connection()
    cursor = db.cursor()
    
    cursor.execute("""
        DELETE pt FROM prescription_tests pt
        JOIN prescriptions p ON pt.prescription_id = p.id
        WHERE pt.id = %s AND p.doctor_name = (SELECT name FROM doctors WHERE id = %s)
    """, (test_id, doctor_id))
    
    db.commit()
    affected = cursor.rowcount
    cursor.close()
    db.close()
    return affected > 0

def get_patient_info(patient_id):
    """Get complete patient information"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT id, name, email, phone, age, gender, address, profile_image
        FROM patients
        WHERE id = %s
    """, (patient_id,))
    
    patient = cursor.fetchone()
    cursor.close()
    db.close()
    return patient

def search_patients_by_name(doctor_id, query):
    """Search patients by name for a specific doctor"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT DISTINCT p.id, p.name, p.email, p.phone, p.age, p.gender
        FROM patients p
        JOIN appointments a ON p.id = a.patient_id
        WHERE a.doctor_id = %s 
        AND p.name LIKE %s
        ORDER BY p.name
        LIMIT 20
    """, (doctor_id, f"%{query}%"))
    
    patients = cursor.fetchall()
    cursor.close()
    db.close()
    return patients