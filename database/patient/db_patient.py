import mysql.connector
import os
import tempfile
from dotenv import load_dotenv

load_dotenv()

def get_db_connection():
    ssl_ca = os.getenv("DB_SSL_CA")

    if ssl_ca and "BEGIN CERTIFICATE" in ssl_ca:
        ca_file = tempfile.NamedTemporaryFile(
            mode="w",
            suffix=".pem",
            delete=False
        )
        ca_file.write(ssl_ca.replace("\\n", "\n"))
        ca_file.close()
        ssl_ca = ca_file.name

    return mysql.connector.connect(
        host=os.getenv("DB_HOST"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        port=int(os.getenv("DB_PORT", 3306)),
        database=os.getenv("DB_NAME"),
        ssl_ca=ssl_ca
    )

def create_patient(name, email, phone, age, gender, address, hashed_password):
    db = get_db_connection()
    cursor = db.cursor()
    cursor.execute(
        """
        INSERT INTO patients 
        (name, email, phone, age, gender, address, password)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """,
        (name, email, phone, age, gender, address, hashed_password)
    )
    db.commit()
    cursor.close()
    db.close()


def get_patient_by_email(email):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    cursor.execute(
        "SELECT * FROM patients WHERE email = %s",
        (email,)
    )
    patient = cursor.fetchone()
    cursor.close()
    db.close()
    return patient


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


def create_appointment(patient_id, doctor_id, appointment_date, appointment_time, appointment_type='In-person', reason=''):
    """Create a new appointment"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if slot is available
        cursor.execute("""
            SELECT id FROM appointments 
            WHERE doctor_id = %s 
            AND appointment_date = %s 
            AND appointment_time = %s
            AND status NOT IN ('Cancelled', 'Rejected')
        """, (doctor_id, appointment_date, appointment_time))
        
        if cursor.fetchone():
            raise Exception("This time slot is already booked")
        
        # Create appointment
        cursor.execute("""
            INSERT INTO appointments 
            (patient_id, doctor_id, appointment_date, appointment_time, appointment_type, reason, status)
            VALUES (%s, %s, %s, %s, %s, %s, 'Pending')
        """, (patient_id, doctor_id, appointment_date, appointment_time, appointment_type, reason))
        
        appointment_id = cursor.lastrowid
        db.commit()
        
        # Try to create notification (if table exists)
        try:
            cursor.execute("""
                INSERT INTO system_notifications 
                (notification_type, title, message, target_user_type, target_user_id, priority)
                VALUES ('Appointment', 'Appointment Booked', 
                        CONCAT('Your appointment has been booked successfully for ', %s, ' at ', %s),
                        'Patient', %s, 'Medium')
            """, (appointment_date, appointment_time, patient_id))
            db.commit()
        except:
            # Notifications table might not exist, just continue
            pass
        
        cursor.close()
        db.close()
        return appointment_id
        
    except Exception as e:
        db.rollback()
        cursor.close()
        db.close()
        raise e


def get_prescriptions_by_patient(patient_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        "SELECT * FROM prescriptions WHERE patient_id = %s",
        (patient_id,)
    )
    prescriptions = cursor.fetchall()

    cursor.close()
    db.close()
    return prescriptions


def get_medicines_by_prescription(prescription_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT medicine_name, dosage, duration
        FROM prescription_medicines
        WHERE prescription_id = %s
        """,
        (prescription_id,)
    )

    medicines = cursor.fetchall()
    cursor.close()
    db.close()
    return medicines


def create_medicine_order(patient_id, prescription_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Check if order already exists
        cursor.execute(
            "SELECT id FROM medicine_orders WHERE patient_id = %s AND prescription_id = %s",
            (patient_id, prescription_id)
        )
        existing = cursor.fetchone()
        
        if existing:
            cursor.close()
            db.close()
            return False, "Order already exists"
        
        # Get medicines from prescription
        cursor.execute("""
            SELECT medicine_name, dosage, duration 
            FROM prescription_medicines 
            WHERE prescription_id = %s
        """, (prescription_id,))
        
        medicines = cursor.fetchall()
        
        if not medicines:
            cursor.close()
            db.close()
            return False, "No medicines in prescription"
        
        # Get prices from inventory
        for medicine in medicines:
            cursor.execute("""
                SELECT price FROM pharmacy_inventory 
                WHERE LOWER(medicine_name) = LOWER(%s) 
                LIMIT 1
            """, (medicine['medicine_name'],))
            
            price_data = cursor.fetchone()
            medicine['price'] = price_data['price'] if price_data else 0
        
        # Create the order
        cursor.execute("""
            INSERT INTO medicine_orders (patient_id, prescription_id, status, order_type)
            VALUES (%s, %s, 'Pending', 'Prescription')
        """, (patient_id, prescription_id))
        
        order_id = cursor.lastrowid
        
        # Add items to order_items table
        successful_items = 0
        for medicine in medicines:
            # Default quantity to 1 if not specified
            quantity = 1
            
            cursor.execute("""
                INSERT INTO order_items 
                (order_id, medicine_name, quantity, unit_price, dosage_instructions, dispensed_quantity, status)
                VALUES (%s, %s, %s, %s, %s, 0, 'Pending')
            """, (
                order_id,
                medicine['medicine_name'],
                quantity,
                medicine['price'],
                f"{medicine['dosage']} - {medicine['duration']}"
            ))
            successful_items += 1
        
        db.commit()
        cursor.close()
        db.close()
        
        return True, f"Order created with {successful_items} items"
        
    except Exception as e:
        db.rollback()
        cursor.close()
        db.close()
        return False, str(e)

def get_medicine_orders_by_patient(patient_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT mo.id,
               mo.prescription_id,
               mo.status,
               mo.ordered_at
        FROM medicine_orders mo
        WHERE mo.patient_id = %s
        ORDER BY mo.ordered_at DESC
        """,
        (patient_id,)
    )

    orders = cursor.fetchall()
    cursor.close()
    db.close()
    return orders
# ===================== PRESCRIPTION TESTS =====================


def add_tests_to_prescription(prescription_id, tests):
    """
    tests -> list of test names
    """
    db = get_db_connection()
    cursor = db.cursor()

    for test_name in tests:
        if test_name.strip():  # avoid empty input
            cursor.execute(
                """
                INSERT INTO prescription_tests (prescription_id, test_name)
                VALUES (%s, %s)
                """,
                (prescription_id, test_name)
            )

    db.commit()
    cursor.close()
    db.close()


def get_tests_by_prescription(prescription_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT test_name
        FROM prescription_tests
        WHERE prescription_id = %s
        """,
        (prescription_id,)
    )

    tests = cursor.fetchall()
    cursor.close()
    db.close()
    return tests

# ===================== Patient Profile =====================


def get_patient_by_id(patient_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """SELECT id, name, email, phone, age, gender, address, 
                 profile_image, blood_group, emergency_contact_name,
                 emergency_contact_phone, emergency_contact_relation,
                 allergies, chronic_conditions, medications, created_at
          FROM patients WHERE id = %s""",
        (patient_id,)
    )

    patient = cursor.fetchone()
    cursor.close()
    db.close()
    return patient

def update_patient_profile(patient_id, name, phone, age, gender, address, 
                          profile_image=None, blood_group=None,
                          emergency_contact_name=None, emergency_contact_phone=None,
                          emergency_contact_relation=None, allergies=None,
                          chronic_conditions=None, medications=None):
    db = get_db_connection()
    cursor = db.cursor()

    if profile_image:
        cursor.execute(
            """
            UPDATE patients
            SET name=%s, phone=%s, age=%s, gender=%s, address=%s, 
                profile_image=%s, blood_group=%s, emergency_contact_name=%s,
                emergency_contact_phone=%s, emergency_contact_relation=%s,
                allergies=%s, chronic_conditions=%s, medications=%s
            WHERE id=%s
            """,
            (name, phone, age, gender, address, profile_image, 
             blood_group, emergency_contact_name, emergency_contact_phone,
             emergency_contact_relation, allergies, chronic_conditions,
             medications, patient_id)
        )
    else:
        cursor.execute(
            """
            UPDATE patients
            SET name=%s, phone=%s, age=%s, gender=%s, address=%s,
                blood_group=%s, emergency_contact_name=%s,
                emergency_contact_phone=%s, emergency_contact_relation=%s,
                allergies=%s, chronic_conditions=%s, medications=%s
            WHERE id=%s
            """,
            (name, phone, age, gender, address, 
             blood_group, emergency_contact_name, emergency_contact_phone,
             emergency_contact_relation, allergies, chronic_conditions,
             medications, patient_id)
        )

    db.commit()
    cursor.close()
    db.close()

# Add these to db_patient.py

def get_patient_dashboard_stats_db(patient_id):
    """Database function for patient dashboard stats"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Total appointments
    cursor.execute("""
        SELECT 
            COUNT(*) as total_appointments,
            SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending,
            SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) as approved,
            SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
            SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled,
            SUM(CASE WHEN appointment_date = CURDATE() THEN 1 ELSE 0 END) as today_appointments
        FROM appointments 
        WHERE patient_id = %s
    """, (patient_id,))
    appointment_stats = cursor.fetchone()
    
    # Total prescriptions
    cursor.execute("""
        SELECT COUNT(*) as total_prescriptions
        FROM prescriptions 
        WHERE patient_id = %s
    """, (patient_id,))
    prescription_stats = cursor.fetchone()
    
    # Total medical records
    cursor.execute("""
        SELECT COUNT(*) as total_medical_records,
               MAX(uploaded_at) as last_updated
        FROM medical_records 
        WHERE patient_id = %s
    """, (patient_id,))
    record_stats = cursor.fetchone()
    
    # Upcoming appointments
    cursor.execute("""
        SELECT COUNT(*) as upcoming_appointments
        FROM appointments 
        WHERE patient_id = %s 
        AND appointment_date >= CURDATE()
        AND status IN ('Approved', 'Pending')
    """, (patient_id,))
    upcoming_stats = cursor.fetchone()
    
    # Active prescriptions (last 30 days)
    cursor.execute("""
        SELECT COUNT(*) as active_prescriptions
        FROM prescriptions 
        WHERE patient_id = %s
        AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
    """, (patient_id,))
    active_prescriptions = cursor.fetchone()
    
    cursor.close()
    db.close()
    
    return {
        'appointments': appointment_stats,
        'prescriptions': prescription_stats,
        'medical_records': record_stats,
        'upcoming': upcoming_stats,
        'active_prescriptions': active_prescriptions
    }


def get_upcoming_appointments_db(patient_id, limit=5):
    """Database function for upcoming appointments"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT a.id, a.appointment_date, a.appointment_time, a.status, 
               a.meeting_link, a.appointment_type,
               d.name AS doctor_name, 
               d.specialization,
               d.profile_image
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.patient_id = %s 
        AND a.appointment_date >= CURDATE()
        AND a.status IN ('Approved', 'Pending')
        ORDER BY a.appointment_date ASC, a.appointment_time ASC
        LIMIT %s
    """, (patient_id, limit))
    
    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    return appointments


def get_patient_activity_timeline_db(patient_id, limit=10):
    """Database function for activity timeline"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        (SELECT 
            'appointment' as activity_type,
            id as activity_id,
            appointment_date as activity_date,
            appointment_time as activity_time,
            CONCAT('Appointment with Dr. ', 
                   (SELECT name FROM doctors WHERE id = appointments.doctor_id)) as description,
            status,
            created_at
        FROM appointments 
        WHERE patient_id = %s)
        
        UNION ALL
        
        (SELECT 
            'prescription' as activity_type,
            id as activity_id,
            created_at as activity_date,
            NULL as activity_time,
            CONCAT('New prescription - ', diagnosis) as description,
            'Completed' as status,
            created_at
        FROM prescriptions 
        WHERE patient_id = %s)
        
        UNION ALL
        
        (SELECT 
            'medical_record' as activity_type,
            id as activity_id,
            uploaded_at as activity_date,
            NULL as activity_time,
            CONCAT('Uploaded ', record_type, ' - ', description) as description,
            'Completed' as status,
            uploaded_at
        FROM medical_records 
        WHERE patient_id = %s)
        
        ORDER BY created_at DESC
        LIMIT %s
    """, (patient_id, patient_id, patient_id, limit))
    
    timeline = cursor.fetchall()
    cursor.close()
    db.close()
    return timeline


def get_patient_health_summary_db(patient_id):
    """Database function for health summary"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT diagnosis, COUNT(*) as frequency
        FROM prescriptions 
        WHERE patient_id = %s
        GROUP BY diagnosis
        ORDER BY frequency DESC
        LIMIT 3
    """, (patient_id,))
    common_diagnoses = cursor.fetchall()
    
    cursor.execute("""
        SELECT 
            COUNT(*) as total_visits,
            MIN(appointment_date) as first_visit,
            MAX(appointment_date) as last_visit
        FROM appointments 
        WHERE patient_id = %s 
        AND status = 'Completed'
    """, (patient_id,))
    visit_stats = cursor.fetchone()
    
    cursor.close()
    db.close()
    
    return {
        'common_diagnoses': common_diagnoses,
        'visit_stats': visit_stats
    }


def get_recommended_doctors_db(patient_id):
    """Database function for recommended doctors"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT d.specialization, COUNT(*) as visit_count
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.patient_id = %s
        GROUP BY d.specialization
        ORDER BY visit_count DESC
        LIMIT 1
    """, (patient_id,))
    
    favorite_specialization = cursor.fetchone()
    
    if favorite_specialization and favorite_specialization['visit_count'] > 0:
        cursor.execute("""
            SELECT d.id, d.name, d.specialization, 
                   d.profile_image, d.availability_status,
                   AVG(CASE WHEN a.status = 'Completed' THEN 1 ELSE 0 END) as rating
            FROM doctors d
            LEFT JOIN appointments a ON d.id = a.doctor_id
            WHERE d.specialization = %s
            AND d.id NOT IN (
                SELECT doctor_id 
                FROM appointments 
                WHERE patient_id = %s
            )
            GROUP BY d.id
            LIMIT 3
        """, (favorite_specialization['specialization'], patient_id))
    else:
        cursor.execute("""
            SELECT d.id, d.name, d.specialization, 
                   d.profile_image, d.availability_status,
                   COUNT(a.id) as appointment_count
            FROM doctors d
            LEFT JOIN appointments a ON d.id = a.doctor_id
            WHERE a.status = 'Completed'
            GROUP BY d.id
            ORDER BY appointment_count DESC
            LIMIT 3
        """)
    
    recommended_doctors = cursor.fetchall()
    cursor.close()
    db.close()
    return recommended_doctors


def get_patient_notifications_db(patient_id):
    """Database function for notifications"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    notifications_data = []
    
    cursor.execute("""
        SELECT a.id, d.name as doctor_name, a.appointment_date, a.appointment_time
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.patient_id = %s
        AND a.appointment_date = DATE_ADD(CURDATE(), INTERVAL 1 DAY)
        AND a.status = 'Approved'
    """, (patient_id,))
    
    upcoming_appts = cursor.fetchall()
    
    cursor.execute("""
        SELECT COUNT(*) as new_prescriptions
        FROM prescriptions 
        WHERE patient_id = %s
        AND created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
    """, (patient_id,))
    
    new_pres = cursor.fetchone()
    
    cursor.close()
    db.close()
    
    return {
        'upcoming_appointments': upcoming_appts,
        'new_prescriptions': new_pres
    }

def get_all_doctors_with_details():
    """Get all doctors with their details for appointment booking"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Remove the is_active condition since the column doesn't exist
        cursor.execute("""
            SELECT 
                id, name, email, phone, specialization, 
                consultation_fees, experience_years, qualifications,
                profile_image, availability_status,
                COALESCE((
                    SELECT COUNT(*) FROM appointments 
                    WHERE doctor_id = doctors.id AND status = 'Completed'
                ), 0) as patients_count
            FROM doctors
            ORDER BY name
        """)
        
        doctors = cursor.fetchall()
        
        # Format data for template
        for doctor in doctors:
            # Set default values for missing data
            if not doctor.get('consultation_fees'):
                doctor['consultation_fees'] = 500
            if not doctor.get('experience_years'):
                doctor['experience_years'] = 5
            if not doctor.get('availability_status'):
                doctor['availability_status'] = 'Available'
            if not doctor.get('patients_count'):
                doctor['patients_count'] = 0
            
            # Format profile image path
            if doctor.get('profile_image'):
                # Check if it's already a full path
                if not doctor['profile_image'].startswith('uploads/'):
                    doctor['profile_image'] = f"uploads/doctors/{doctor['id']}/{doctor['profile_image']}"
            
            # Generate rating (you can implement actual rating system later)
            doctor['rating'] = 4.5
            doctor['rating_stars'] = 4
            
        cursor.close()
        db.close()
        return doctors
        
    except Exception as e:
        print(f"Error getting doctors: {e}")
        import traceback
        traceback.print_exc()
        cursor.close()
        db.close()
        return []