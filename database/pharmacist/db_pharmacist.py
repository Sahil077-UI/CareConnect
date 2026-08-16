from database.patient.db_patient import get_db_connection
from werkzeug.security import generate_password_hash, check_password_hash

def create_pharmacist(name, email, phone, password):
    db = get_db_connection()
    cursor = db.cursor()

    # check existing email
    cursor.execute(
        "SELECT id FROM pharmacists WHERE email = %s",
        (email,)
    )

    if cursor.fetchall():
        cursor.close()
        db.close()
        return False

    hashed_password = generate_password_hash(password)

    cursor.execute(
        """
        INSERT INTO pharmacists (name, email, phone, password)
        VALUES (%s, %s, %s, %s)
        """,
        (name, email, phone, hashed_password)
    )

    db.commit()
    cursor.close()
    db.close()
    return True


def authenticate_pharmacist(email, password):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        "SELECT * FROM pharmacists WHERE email = %s",
        (email,)
    )

    pharmacist = cursor.fetchone()
    cursor.close()
    db.close()

    if pharmacist and check_password_hash(pharmacist["password"], password):
        return pharmacist

    return None

def get_ordered_prescriptions():
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    query = """
    SELECT 
        mo.id AS order_id,
        mo.status,
        mo.ordered_at,
        p.id AS prescription_id,
        pa.name AS patient_name,
        p.doctor_name,
        p.diagnosis
    FROM medicine_orders mo
    JOIN prescriptions p ON mo.prescription_id = p.id
    JOIN patients pa ON mo.patient_id = pa.id
    ORDER BY mo.ordered_at DESC
    """

    cursor.execute(query)
    orders = cursor.fetchall()

    for order in orders:
        cursor.execute(
            "SELECT medicine_name, dosage, duration FROM prescription_medicines WHERE prescription_id = %s",
            (order["prescription_id"],)
        )
        order["medicines"] = cursor.fetchall()

        cursor.execute(
            "SELECT test_name FROM prescription_tests WHERE prescription_id = %s",
            (order["prescription_id"],)
        )
        order["tests"] = cursor.fetchall()

    cursor.close()
    db.close()
    return orders

def get_inventory():
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute("SELECT * FROM pharmacy_inventory ORDER BY medicine_name")
    data = cursor.fetchall()

    cursor.close()
    db.close()
    return data


def add_medicine(name, quantity, price):
    db = get_db_connection()
    cursor = db.cursor()

    cursor.execute(
        "SELECT id FROM pharmacy_inventory WHERE medicine_name = %s",
        (name,)
    )

    if cursor.fetchall():
        cursor.close()
        db.close()
        return False

    cursor.execute(
        """
        INSERT INTO pharmacy_inventory (medicine_name, quantity, price)
        VALUES (%s, %s, %s)
        """,
        (name, quantity, price)
    )

    db.commit()
    cursor.close()
    db.close()
    return True


def update_inventory(medicine_id, quantity, price):
    db = get_db_connection()
    cursor = db.cursor()

    cursor.execute(
        """
        UPDATE pharmacy_inventory
        SET quantity = %s, price = %s
        WHERE id = %s
        """,
        (quantity, price, medicine_id)
    )

    db.commit()
    cursor.close()
    db.close()

def get_order_details(order_id):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT mo.id AS order_id,
               mo.prescription_id,
               mo.status,
               p.patient_id
        FROM medicine_orders mo
        JOIN prescriptions p ON mo.prescription_id = p.id
        WHERE mo.id = %s
        """,
        (order_id,)
    )

    order = cursor.fetchone()

    if not order:
        cursor.close()
        db.close()
        return None

    cursor.execute(
        """
        SELECT medicine_name, dosage, duration
        FROM prescription_medicines
        WHERE prescription_id = %s
        """,
        (order["prescription_id"],)
    )

    order["medicines"] = cursor.fetchall()

    cursor.close()
    db.close()
    return order

def dispense_medicines(order_id, quantities):
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    try:
        # Get order
        cursor.execute(
            "SELECT status, prescription_id FROM medicine_orders WHERE id = %s",
            (order_id,)
        )
        order = cursor.fetchone()

        if not order:
            return False, "Order not found"

        if order["status"] == "Dispensed":
            return False, "Order already dispensed"


        prescription_id = order["prescription_id"]

        # Get medicines
        cursor.execute(
            """
            SELECT medicine_name
            FROM prescription_medicines
            WHERE prescription_id = %s
            """,
            (prescription_id,)
        )
        medicines = cursor.fetchall()

        # Check inventory
        for m in medicines:
            qty = quantities.get(m["medicine_name"], 0)

            cursor.execute(
                """
                SELECT quantity
                FROM pharmacy_inventory
                WHERE LOWER(medicine_name) = LOWER(%s)
                """,
                (m["medicine_name"],)
            )
            stock = cursor.fetchone()

            if not stock:
                return False, f"{m['medicine_name']} not in inventory"

            if stock["quantity"] < qty:
                return False, f"Not enough stock for {m['medicine_name']}"

        # Deduct inventory
        for m in medicines:
            qty = quantities[m["medicine_name"]]

            cursor.execute(
                """
                UPDATE pharmacy_inventory
                SET quantity = quantity - 1  -- Assuming 1 unit per medicine
                WHERE LOWER(medicine_name) = LOWER(%s)
                """,
                (m["medicine_name"],)
            )

        # Update order
        cursor.execute(
            """
            UPDATE medicine_orders
            SET status = 'Dispensed'
            WHERE id = %s

            """,
            (order_id,)
        )

        db.commit()
        return True, "Medicines dispensed successfully"

    except Exception as e:
        db.rollback()
        return False, str(e)

    finally:
        cursor.close()
        db.close()

def get_dashboard_stats(pharmacist_id):
    """Get all dashboard statistics"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    stats = {}
    
    # 1. Today's prescriptions count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medicine_orders 
        WHERE DATE(ordered_at) = CURDATE() 
    """)
    stats['today_prescriptions'] = cursor.fetchone()['count']
    
    # 2. Pending prescriptions count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medicine_orders 
        WHERE status = 'Pending'
    """)
    stats['pending_orders'] = cursor.fetchone()['count']
    
    # 3. Low stock medicines (quantity < 10)
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM pharmacy_inventory 
        WHERE quantity <= 10
    """)
    stats['low_stock'] = cursor.fetchone()['count']
    
    # 4. Total revenue today - SIMPLIFIED VERSION
    cursor.execute("""
        SELECT COALESCE(SUM(pi.price), 0) as revenue
        FROM medicine_orders mo
        JOIN prescriptions p ON mo.prescription_id = p.id
        JOIN prescription_medicines pm ON p.id = pm.prescription_id
        JOIN pharmacy_inventory pi ON LOWER(pm.medicine_name) = LOWER(pi.medicine_name)
        WHERE mo.status = 'Dispensed' 
        AND DATE(mo.ordered_at) = CURDATE()
    """)
    stats['today_revenue'] = float(cursor.fetchone()['revenue'])
    
    # 5. Total prescriptions this month
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medicine_orders 
        WHERE MONTH(ordered_at) = MONTH(CURDATE()) 
        AND YEAR(ordered_at) = YEAR(CURDATE())
    """)
    stats['monthly_prescriptions'] = cursor.fetchone()['count']
    
    # 6. Most prescribed medicines (top 5)
    cursor.execute("""
        SELECT pm.medicine_name, COUNT(*) as count
        FROM prescription_medicines pm
        JOIN medicine_orders mo ON pm.prescription_id = mo.prescription_id
        WHERE mo.status = 'Dispensed'
        GROUP BY pm.medicine_name
        ORDER BY count DESC
        LIMIT 5
    """)
    stats['top_medicines'] = cursor.fetchall()
    
    cursor.close()
    db.close()
    return stats


def get_recent_activity(limit=10):
    """Get recent dispensing activity"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            mo.id as order_id,
            pa.name as patient_name,
            mo.status,
            mo.ordered_at,
            GROUP_CONCAT(DISTINCT pm.medicine_name ORDER BY pm.medicine_name SEPARATOR ', ') as medicines,
            COUNT(DISTINCT pm.id) as medicine_count
        FROM medicine_orders mo
        JOIN prescriptions p ON mo.prescription_id = p.id
        JOIN patients pa ON mo.patient_id = pa.id
        JOIN prescription_medicines pm ON p.id = pm.prescription_id
        GROUP BY mo.id, pa.name, mo.status, mo.ordered_at
        ORDER BY mo.ordered_at DESC
        LIMIT %s
    """, (limit,))
    
    activities = cursor.fetchall()
    
    cursor.close()
    db.close()
    return activities