from database.patient.db_patient import get_db_connection
from datetime import datetime

def get_billing_config():
    """Get billing configuration"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT * FROM billing_config LIMIT 1")
    config = cursor.fetchone()
    
    cursor.close()
    db.close()
    return config

def generate_bill_number():
    """Generate unique bill number"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get current config
        cursor.execute("SELECT invoice_prefix, next_invoice_number FROM billing_config LIMIT 1")
        config = cursor.fetchone()
        
        if not config:
            return "BILL-0001"
        
        # Generate bill number
        bill_number = f"{config['invoice_prefix']}-{datetime.now().strftime('%Y%m%d')}-{config['next_invoice_number']:04d}"
        
        # Update next invoice number
        cursor.execute(
            "UPDATE billing_config SET next_invoice_number = next_invoice_number + 1"
        )
        
        db.commit()
        return bill_number
        
    except Exception as e:
        db.rollback()
        return f"BILL-{int(datetime.now().timestamp())}"
    finally:
        cursor.close()
        db.close()

def create_bill(patient_id, prescription_id, pharmacist_id, items, 
                discount=0, tax_percentage=5, payment_method='Cash', 
                insurance_provider=None, insurance_claim_number=None, notes=None):
    """Create a new bill"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Generate bill number
        bill_number = generate_bill_number()
        
        # Calculate amounts
        subtotal = sum(item['quantity'] * item['unit_price'] for item in items)
        tax_amount = (subtotal - discount) * (tax_percentage / 100)
        final_amount = subtotal + tax_amount - discount
        
        # Handle prescription_id - if it's empty or invalid, set to None
        final_prescription_id = None
        if prescription_id and str(prescription_id).strip() and str(prescription_id) != 'None':
            try:
                # Check if prescription exists before using it
                cursor.execute("SELECT id FROM prescriptions WHERE id = %s", (prescription_id,))
                if cursor.fetchone():
                    final_prescription_id = prescription_id
                    print(f"Using prescription_id: {prescription_id}")
                else:
                    # Log warning but continue with NULL
                    print(f"Warning: Prescription ID {prescription_id} not found. Using NULL.")
            except Exception as e:
                print(f"Error checking prescription: {e}")
                final_prescription_id = None
        else:
            final_prescription_id = None
        
        # Create bill - WITHOUT any date column (let database use DEFAULT CURRENT_TIMESTAMP)
        cursor.execute(
            """
            INSERT INTO pharmacy_bills 
            (bill_number, patient_id, prescription_id, pharmacist_id, 
             total_amount, discount_amount, tax_amount, final_amount,
             payment_method, insurance_provider, insurance_claim_number, notes)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (bill_number, patient_id, final_prescription_id, pharmacist_id,
             subtotal, discount, tax_amount, final_amount,
             payment_method, insurance_provider, insurance_claim_number, notes)
        )
        
        bill_id = cursor.lastrowid
        print(f"Bill created with ID: {bill_id}")
        
        # Add bill items
        for item in items:
            cursor.execute(
                """
                INSERT INTO bill_items (bill_id, medicine_name, quantity, unit_price, total_price)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (bill_id, item['medicine_name'], item['quantity'], item['unit_price'], 
                 item['quantity'] * item['unit_price'])
            )
        
        # Update medicine_orders with bill_id - only if we have a valid prescription_id
        if final_prescription_id:
            cursor.execute(
                """
                UPDATE medicine_orders 
                SET bill_id = %s, status = 'Billed'
                WHERE prescription_id = %s AND patient_id = %s AND status != 'Cancelled'
                """,
                (bill_id, final_prescription_id, patient_id)
            )
            print(f"Updated medicine_orders with prescription_id: {final_prescription_id}")
        else:
            # For walk-in orders without prescription, update by patient_id and order date
            cursor.execute(
                """
                UPDATE medicine_orders 
                SET bill_id = %s, status = 'Billed'
                WHERE patient_id = %s AND bill_id IS NULL 
                AND DATE(ordered_at) = CURDATE() AND status != 'Cancelled'
                ORDER BY ordered_at DESC LIMIT 1
                """,
                (bill_id, patient_id)
            )
            print(f"Updated medicine_orders for patient_id: {patient_id}")
        
        # Deduct from inventory
        for item in items:
            cursor.execute(
                """
                UPDATE pharmacy_inventory 
                SET quantity = quantity - %s
                WHERE LOWER(medicine_name) = LOWER(%s)
                """,
                (item['quantity'], item['medicine_name'])
            )
            print(f"Deducted {item['quantity']} from inventory for {item['medicine_name']}")
        
        db.commit()
        print(f"Bill {bill_number} created successfully with ID: {bill_id}")
        return True, bill_id, bill_number
        
    except Exception as e:
        db.rollback()
        print(f"Error creating bill: {e}")
        import traceback
        traceback.print_exc()
        return False, None, str(e)
    finally:
        cursor.close()
        db.close()

def get_bill_details(bill_id):
    """Get detailed bill information"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get bill info
        cursor.execute(
            """
            SELECT 
                pb.*,
                p.name as patient_name,
                p.email as patient_email,
                p.phone as patient_phone,
                p.address as patient_address,
                p.age as patient_age,
                p.gender as patient_gender,
                ph.name as pharmacist_name,
                pr.doctor_name,
                pr.diagnosis
            FROM pharmacy_bills pb
            JOIN patients p ON pb.patient_id = p.id
            JOIN pharmacists ph ON pb.pharmacist_id = ph.id
            JOIN prescriptions pr ON pb.prescription_id = pr.id
            WHERE pb.id = %s
            """,
            (bill_id,)
        )
        
        bill = cursor.fetchone()
        
        if not bill:
            return None
        
        # Get bill items
        cursor.execute(
            """
            SELECT * FROM bill_items 
            WHERE bill_id = %s 
            ORDER BY id
            """,
            (bill_id,)
        )
        
        bill['items'] = cursor.fetchall()
        
        # Calculate summary
        bill['subtotal'] = bill['total_amount']
        bill['grand_total'] = bill['final_amount']
        
        return bill
        
    except Exception as e:
        return None
    finally:
        cursor.close()
        db.close()

def get_all_bills(date_from=None, date_to=None, status=None):
    """Get all bills with filters"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        query = """
            SELECT 
                pb.*,
                p.name as patient_name,
                ph.name as pharmacist_name,
                COUNT(bi.id) as item_count
            FROM pharmacy_bills pb
            JOIN patients p ON pb.patient_id = p.id
            JOIN pharmacists ph ON pb.pharmacist_id = ph.id
            LEFT JOIN bill_items bi ON pb.id = bi.bill_id
        """
        
        conditions = []
        params = []
        
        if date_from:
            conditions.append("DATE(pb.created_at) >= %s")
            params.append(date_from)
        
        if date_to:
            conditions.append("DATE(pb.created_at) <= %s")
            params.append(date_to)
        
        if status:
            conditions.append("pb.payment_status = %s")
            params.append(status)
        
        if conditions:
            query += " WHERE " + " AND ".join(conditions)
        
        query += " GROUP BY pb.id ORDER BY pb.created_at DESC"
        
        cursor.execute(query, tuple(params))
        bills = cursor.fetchall()
        
        return bills
        
    except Exception as e:
        return []
    finally:
        cursor.close()
        db.close()

def update_payment_status(bill_id, status, payment_method=None):
    """Update bill payment status"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        if payment_method:
            cursor.execute(
                """
                UPDATE pharmacy_bills 
                SET payment_status = %s, payment_method = %s, updated_at = NOW()
                WHERE id = %s
                """,
                (status, payment_method, bill_id)
            )
        else:
            cursor.execute(
                """
                UPDATE pharmacy_bills 
                SET payment_status = %s, updated_at = NOW()
                WHERE id = %s
                """,
                (status, bill_id)
            )
        
        db.commit()
        return True
    except Exception as e:
        db.rollback()
        return False
    finally:
        cursor.close()
        db.close()

def get_todays_sales():
    """Get today's sales summary"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            COUNT(*) as total_bills,
            COALESCE(SUM(final_amount), 0) as total_revenue,
            COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN final_amount ELSE 0 END), 0) as paid_amount,
            COALESCE(SUM(CASE WHEN payment_status = 'Pending' THEN final_amount ELSE 0 END), 0) as pending_amount
        FROM pharmacy_bills 
        WHERE DATE(created_at) = CURDATE()
    """)
    
    result = cursor.fetchone()
    cursor.close()
    db.close()
    return result

def print_bill(bill_id):
    """Generate bill print data"""
    bill = get_bill_details(bill_id)
    
    if not bill:
        return None
    
    # Format for printing
    print_data = {
        'bill_number': bill['bill_number'],
        'date': bill['created_at'].strftime('%d-%m-%Y %I:%M %p'),
        'patient': {
            'name': bill['patient_name'],
            'phone': bill['patient_phone'],
            'age_gender': f"{bill['patient_age']} yrs, {bill['patient_gender']}" if bill['patient_age'] else bill['patient_gender']
        },
        'doctor': bill['doctor_name'],
        'diagnosis': bill['diagnosis'],
        'items': bill['items'],
        'summary': {
            'subtotal': bill['subtotal'],
            'discount': bill['discount_amount'],
            'tax': bill['tax_amount'],
            'total': bill['grand_total']
        },
        'pharmacist': bill['pharmacist_name'],
        'payment_status': bill['payment_status'],
        'payment_method': bill['payment_method']
    }
    
    return print_data