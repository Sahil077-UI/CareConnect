import mysql.connector
import os
import tempfile
from dotenv import load_dotenv
from datetime import datetime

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

def add_medical_record(patient_id, record_type, file_name, file_path, description, uploaded_by="Patient"):
    """Add a new medical record to database"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute(
            """
            INSERT INTO medical_records 
            (patient_id, record_type, file_name, file_path, description, uploaded_by)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (patient_id, record_type, file_name, file_path, description, uploaded_by)
        )
        
        # Update patient flag
        cursor.execute(
            "UPDATE patients SET has_medical_records = TRUE WHERE id = %s",
            (patient_id,)
        )
        
        db.commit()
        record_id = cursor.lastrowid
        return record_id
        
    except mysql.connector.Error as err:
        db.rollback()
        raise err
    finally:
        cursor.close()
        db.close()

def get_medical_records(patient_id):
    """Get all medical records for a patient"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute(
        """
        SELECT * FROM medical_records 
        WHERE patient_id = %s 
        ORDER BY uploaded_at DESC
        """,
        (patient_id,)
    )
    
    records = cursor.fetchall()
    cursor.close()
    db.close()
    return records

def get_medical_record_by_id(record_id, patient_id=None):
    """Get specific medical record"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    if patient_id:
        cursor.execute(
            "SELECT * FROM medical_records WHERE id = %s AND patient_id = %s",
            (record_id, patient_id)
        )
    else:
        cursor.execute(
            "SELECT * FROM medical_records WHERE id = %s",
            (record_id,)
        )
    
    record = cursor.fetchone()
    cursor.close()
    db.close()
    return record

def delete_medical_record(record_id, patient_id):
    """Delete a medical record"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute(
            "DELETE FROM medical_records WHERE id = %s AND patient_id = %s",
            (record_id, patient_id)
        )
        
        # Check if patient still has records
        cursor.execute(
            "SELECT COUNT(*) as count FROM medical_records WHERE patient_id = %s",
            (patient_id,)
        )
        count = cursor.fetchone()[0]
        
        if count == 0:
            cursor.execute(
                "UPDATE patients SET has_medical_records = FALSE WHERE id = %s",
                (patient_id,)
            )
        
        db.commit()
        return True
        
    except mysql.connector.Error as err:
        db.rollback()
        raise err
    finally:
        cursor.close()
        db.close()

def get_record_types():
    """Get list of predefined record types"""
    return [
        'Lab Report',
        'Blood Test',
        'X-Ray',
        'MRI Scan',
        'CT Scan',
        'Ultrasound',
        'ECG Report',
        'Prescription',
        'Doctor Note',
        'Vaccination Record',
        'Other'
    ]