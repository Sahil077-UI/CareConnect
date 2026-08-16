# database/pharmacist/db_inventory.py
from database.patient.db_patient import get_db_connection
from datetime import datetime, timedelta

# ==================== SUPPLIER MANAGEMENT ====================

def get_all_suppliers():
    """Get all suppliers"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT * FROM suppliers ORDER BY name")
    suppliers = cursor.fetchall()
    
    cursor.close()
    db.close()
    return suppliers

def add_supplier(name, contact_person, email, phone, address):
    """Add new supplier"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute(
            """
            INSERT INTO suppliers (name, contact_person, email, phone, address)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (name, contact_person, email, phone, address)
        )
        db.commit()
        supplier_id = cursor.lastrowid
        return True, supplier_id
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

# ==================== ENHANCED INVENTORY MANAGEMENT ====================

def get_enhanced_inventory():
    """Get inventory with supplier and expiry info"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            pi.*,
            s.name as supplier_name,
            s.contact_person,
            s.phone as supplier_phone,
            DATEDIFF(pi.expiry_date, CURDATE()) as days_to_expiry,
            CASE 
                WHEN pi.quantity <= pi.low_stock_threshold THEN 'LOW'
                WHEN pi.expiry_date <= CURDATE() THEN 'EXPIRED'
                WHEN pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 'NEAR_EXPIRY'
                ELSE 'NORMAL'
            END as stock_status
        FROM pharmacy_inventory pi
        LEFT JOIN suppliers s ON pi.supplier_id = s.id
        WHERE pi.is_active = TRUE
        ORDER BY 
            CASE 
                WHEN pi.quantity <= pi.low_stock_threshold THEN 1
                WHEN pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 2
                ELSE 3
            END,
            pi.medicine_name
    """)
    
    inventory = cursor.fetchall()
    
    cursor.close()
    db.close()
    return inventory

def add_medicine_enhanced(name, quantity, price, supplier_id=None, expiry_date=None, 
                         batch_number=None, manufacturer=None, category='General',
                         low_stock_threshold=10, reorder_quantity=50):
    """Add medicine with enhanced details"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if medicine exists
        cursor.execute(
            "SELECT id FROM pharmacy_inventory WHERE LOWER(medicine_name) = LOWER(%s)",
            (name,)
        )
        
        if cursor.fetchone():
            cursor.close()
            db.close()
            return False, "Medicine already exists"
        
        # Add new medicine
        cursor.execute(
            """
            INSERT INTO pharmacy_inventory (
                medicine_name, quantity, price, supplier_id, expiry_date,
                batch_number, manufacturer, category, low_stock_threshold,
                reorder_quantity, last_restocked
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, CURDATE())
            """,
            (name, quantity, price, supplier_id, expiry_date, batch_number,
             manufacturer, category, low_stock_threshold, reorder_quantity)
        )
        
        db.commit()
        return True, "Medicine added successfully"
        
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

def update_medicine_enhanced(medicine_id, **kwargs):
    """Update medicine with enhanced details"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Build dynamic update query
        set_clauses = []
        values = []
        
        for key, value in kwargs.items():
            if key == 'quantity' and value is not None:
                # Get current quantity for logging
                cursor.execute("SELECT quantity FROM pharmacy_inventory WHERE id = %s", (medicine_id,))
                old_quantity = cursor.fetchone()[0]
                
                # Log quantity change
                cursor.execute(
                    """
                    INSERT INTO inventory_transactions 
                    (medicine_id, transaction_type, quantity_change, previous_quantity, new_quantity, reason)
                    VALUES (%s, 'ADJUSTMENT', %s, %s, %s, 'Manual adjustment')
                    """,
                    (medicine_id, value - old_quantity, old_quantity, value)
                )
            
            set_clauses.append(f"{key} = %s")
            values.append(value)
        
        values.append(medicine_id)
        
        query = f"UPDATE pharmacy_inventory SET {', '.join(set_clauses)} WHERE id = %s"
        cursor.execute(query, tuple(values))
        
        db.commit()
        return True, "Medicine updated successfully"
        
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

# ==================== ALERTS MANAGEMENT ====================

def get_low_stock_alerts():
    """Get active low stock alerts"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            la.*,
            pi.medicine_name,
            pi.low_stock_threshold,
            pi.reorder_quantity,
            s.name as supplier_name
        FROM low_stock_alerts la
        JOIN pharmacy_inventory pi ON la.medicine_id = pi.id
        LEFT JOIN suppliers s ON pi.supplier_id = s.id
        WHERE la.resolved = FALSE
        ORDER BY la.alert_generated_date DESC
    """)
    
    alerts = cursor.fetchall()
    
    cursor.close()
    db.close()
    return alerts

def get_expiry_alerts():
    """Get medicines near expiry"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            pi.id,
            pi.medicine_name,
            pi.expiry_date,
            pi.quantity,
            pi.batch_number,
            DATEDIFF(pi.expiry_date, CURDATE()) as days_to_expiry,
            CASE 
                WHEN pi.expiry_date <= CURDATE() THEN 'EXPIRED'
                WHEN pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 7 DAY) THEN '7_DAYS'
                WHEN pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 15 DAY) THEN '15_DAYS'
                WHEN pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN '30_DAYS'
                ELSE 'SAFE'
            END as alert_level
        FROM pharmacy_inventory pi
        WHERE pi.expiry_date IS NOT NULL 
        AND pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
        AND pi.quantity > 0
        ORDER BY pi.expiry_date ASC
    """)
    
    alerts = cursor.fetchall()
    
    cursor.close()
    db.close()
    return alerts

def resolve_alert(alert_id, alert_type, resolved_by, notes=None):
    """Resolve an alert (low stock or expiry)"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        if alert_type == 'low_stock':
            cursor.execute(
                """
                UPDATE low_stock_alerts 
                SET resolved = TRUE, resolved_by = %s, resolved_date = NOW(), resolution_notes = %s
                WHERE id = %s
                """,
                (resolved_by, notes, alert_id)
            )
        elif alert_type == 'expiry':
            cursor.execute(
                """
                UPDATE expiry_alerts 
                SET acknowledged = TRUE, acknowledged_by = %s, acknowledged_date = NOW()
                WHERE id = %s
                """,
                (resolved_by, alert_id)
            )
        
        db.commit()
        return True
    except Exception as e:
        db.rollback()
        return False
    finally:
        cursor.close()
        db.close()

# ==================== TRANSACTION HISTORY ====================

def get_inventory_transactions(medicine_id=None, limit=50):
    """Get inventory transaction history"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    query = """
        SELECT 
            it.*,
            pi.medicine_name,
            ph.name as performed_by_name
        FROM inventory_transactions it
        JOIN pharmacy_inventory pi ON it.medicine_id = pi.id
        LEFT JOIN pharmacists ph ON it.performed_by = ph.id
    """
    
    params = []
    
    if medicine_id:
        query += " WHERE it.medicine_id = %s"
        params.append(medicine_id)
    
    query += " ORDER BY it.transaction_date DESC LIMIT %s"
    params.append(limit)
    
    cursor.execute(query, tuple(params))
    transactions = cursor.fetchall()
    
    cursor.close()
    db.close()
    return transactions

def get_inventory_value():
    """Calculate total value of inventory"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT COALESCE(SUM(quantity * price), 0) as total_value
        FROM pharmacy_inventory
        WHERE quantity > 0
    """)
    
    result = cursor.fetchone()
    cursor.close()
    db.close()
    
    return float(result['total_value']) if result else 0

# ==================== BATCH MANAGEMENT ====================

def get_medicine_batches(medicine_name):
    """Get all batches of a medicine with expiry information"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # First, check if there are any records with batch numbers
    cursor.execute("""
        SELECT 
            id,
            medicine_name,
            batch_number,
            quantity,
            price,
            expiry_date,
            manufacturer,
            supplier_id,
            low_stock_threshold,
            reorder_quantity,
            created_at,
            last_restocked,
            DATEDIFF(expiry_date, CURDATE()) as days_to_expiry,
            CASE 
                WHEN expiry_date <= CURDATE() THEN 'EXPIRED'
                WHEN expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 'NEAR_EXPIRY'
                ELSE 'VALID'
            END as status
        FROM pharmacy_inventory
        WHERE LOWER(medicine_name) LIKE LOWER(%s) 
        ORDER BY 
            CASE 
                WHEN expiry_date <= CURDATE() THEN 3
                WHEN expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 2
                ELSE 1
            END,
            expiry_date ASC
    """, (f'%{medicine_name}%',))
    
    batches = cursor.fetchall()
    
    # Get supplier names for each batch
    for batch in batches:
        if batch.get('supplier_id'):
            cursor.execute("SELECT name FROM suppliers WHERE id = %s", (batch['supplier_id'],))
            supplier = cursor.fetchone()
            batch['supplier_name'] = supplier['name'] if supplier else None
        else:
            batch['supplier_name'] = None
        
        # Ensure days_to_expiry is an integer
        if batch['days_to_expiry'] is None:
            batch['days_to_expiry'] = 0
    
    cursor.close()
    db.close()
    return batches

# ==================== PURCHASE ORDERS ====================

def create_purchase_order(supplier_id, items, created_by, expected_delivery=None, notes=None):
    """Create a purchase order"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Generate order number
        from datetime import datetime
        date_str = datetime.now().strftime('%Y%m%d')
        
        # Get next order number
        cursor.execute("""
            SELECT COUNT(*) as count FROM purchase_orders 
            WHERE DATE(created_at) = CURDATE()
        """)
        today_count = cursor.fetchone()[0] + 1
        
        order_number = f"PO-{date_str}-{today_count:04d}"
        
        # Create purchase order
        cursor.execute("""
            INSERT INTO purchase_orders (
                order_number, supplier_id, status, order_date, 
                expected_delivery, notes, created_by, total_amount
            ) VALUES (%s, %s, 'DRAFT', CURDATE(), %s, %s, %s, 0)
        """, (order_number, supplier_id, expected_delivery, notes, created_by))
        
        order_id = cursor.lastrowid
        
        # Add items - DON'T insert total_price as it's GENERATED
        total_amount = 0
        for item in items:
            # Calculate total for this item
            total_price = item['quantity'] * item['unit_price']
            total_amount += total_price
            
            # Insert WITHOUT total_price column
            cursor.execute("""
                INSERT INTO purchase_order_items (
                    purchase_order_id, medicine_name, quantity, unit_price
                ) VALUES (%s, %s, %s, %s)
            """, (
                order_id, 
                item['medicine_name'], 
                item['quantity'], 
                item['unit_price']
            ))
        
        # Update total amount in purchase_orders
        cursor.execute("""
            UPDATE purchase_orders 
            SET total_amount = %s 
            WHERE id = %s
        """, (total_amount, order_id))
        
        db.commit()
        return True, order_id
        
    except Exception as e:
        db.rollback()
        print(f"Error creating purchase order: {e}")
        import traceback
        traceback.print_exc()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

def get_purchase_orders(status=None):
    """Get purchase orders"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    query = """
        SELECT 
            po.*,
            s.name as supplier_name,
            s.phone as supplier_phone,
            s.email as supplier_email,
            ph.name as created_by_name,
            COUNT(poi.id) as item_count
        FROM purchase_orders po
        JOIN suppliers s ON po.supplier_id = s.id
        LEFT JOIN pharmacists ph ON po.created_by = ph.id
        LEFT JOIN purchase_order_items poi ON po.id = poi.purchase_order_id
    """
    
    params = []
    if status:
        query += " WHERE po.status = %s"
        params.append(status)
    
    query += " GROUP BY po.id ORDER BY po.created_at DESC"
    
    cursor.execute(query, tuple(params))
    orders = cursor.fetchall()
    
    cursor.close()
    db.close()
    return orders