# database/pharmacist/db_order_management.py

from database.patient.db_patient import get_db_connection
from datetime import datetime

def create_order(patient_id, pharmacist_id, order_type='Prescription', 
                 prescription_id=None, urgency='Normal', notes=None):
    """
    Create a new medicine order
    Returns: (success, order_id, message)
    """
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Verify patient exists
        cursor.execute("SELECT id, name FROM patients WHERE id = %s", (patient_id,))
        patient = cursor.fetchone()
        if not patient:
            return False, None, "Patient not found"
        
        # Create the order
        cursor.execute("""
            INSERT INTO medicine_orders 
            (patient_id, prescription_id, status, order_type, urgency, notes, requested_by)
            VALUES (%s, %s, 'Pending', %s, %s, %s, %s)
        """, (patient_id, prescription_id, order_type, urgency, notes, pharmacist_id))
        
        order_id = cursor.lastrowid
        db.commit()
        
        return True, order_id, f"Order created successfully for {patient['name']}"
        
    except Exception as e:
        db.rollback()
        return False, None, str(e)
    finally:
        cursor.close()
        db.close()

def add_order_items(order_id, items):
    """
    Add items to an order with better case-insensitive matching
    """
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        print(f"=== ADDING ITEMS TO ORDER {order_id} ===")
        successful_items = []
        failed_items = []
        
        for item in items:
            medicine_name = item['medicine_name'].strip().lower()
            print(f"Processing item: {medicine_name}")
            
            # Case-insensitive search
            cursor.execute("""
                SELECT id, medicine_name, price, quantity 
                FROM pharmacy_inventory 
                WHERE LOWER(medicine_name) = LOWER(%s)
                AND (expiry_date >= CURDATE() OR expiry_date IS NULL)
                LIMIT 1
            """, (medicine_name,))
            
            inventory_item = cursor.fetchone()
            
            if not inventory_item:
                print(f"Medicine '{medicine_name}' not found in inventory")
                failed_items.append(medicine_name)
                continue
            
            print(f"Found matching medicine: {inventory_item['medicine_name']} (ID: {inventory_item['id']})")
            
            # Insert into order_items with the exact name from inventory
            cursor.execute("""
                INSERT INTO order_items 
                (order_id, medicine_name, quantity, dosage_instructions, unit_price, status, dispensed_quantity)
                VALUES (%s, %s, %s, %s, %s, 'Pending', 0)
            """, (
                order_id, 
                inventory_item['medicine_name'],  # Use the actual name from inventory
                item['quantity'], 
                item.get('dosage_instructions', ''), 
                inventory_item['price']
            ))
            
            successful_items.append(inventory_item['medicine_name'])
            print(f"Added {inventory_item['medicine_name']} to order {order_id}")
        
        db.commit()
        
        message = f"Added {len(successful_items)} items to order {order_id}"
        if successful_items:
            message += f": {', '.join(successful_items)}"
        if failed_items:
            message += f". Failed to add: {', '.join(failed_items)}"
        
        print(message)
        return True, message
        
    except Exception as e:
        db.rollback()
        print(f"Error adding items: {e}")
        import traceback
        traceback.print_exc()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

def get_orders_for_dispensing(status=None, order_type=None):
    """Get orders ready for dispensing"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        query = """
            SELECT 
                mo.id,
                mo.patient_id,
                mo.prescription_id,
                mo.status,
                mo.order_type,
                mo.urgency,
                mo.notes,
                mo.ordered_at,
                mo.requested_by,
                p.name as patient_name,
                p.age,
                p.gender,
                p.phone as patient_phone,
                ph.name as pharmacist_name,
                pr.doctor_name,
                pr.diagnosis,
                pr.created_at as prescription_date,
                COUNT(DISTINCT oi.id) as total_items,
                SUM(CASE WHEN oi.status = 'Dispensed' OR oi.dispensed_quantity >= oi.quantity THEN 1 ELSE 0 END) as dispensed_items
            FROM medicine_orders mo
            JOIN patients p ON mo.patient_id = p.id
            LEFT JOIN pharmacists ph ON mo.requested_by = ph.id
            LEFT JOIN prescriptions pr ON mo.prescription_id = pr.id
            LEFT JOIN order_items oi ON mo.id = oi.order_id
            WHERE 1=1
        """
        
        params = []
        
        if status:
            if status == 'Pending':
                query += " AND mo.status IN ('Pending', 'Partially_Dispensed')"
            else:
                query += " AND mo.status = %s"
                params.append(status)
        else:
            # Show all non-cancelled orders by default
            query += " AND mo.status != 'Cancelled'"
        
        if order_type:
            query += " AND mo.order_type = %s"
            params.append(order_type)
        
        query += " GROUP BY mo.id ORDER BY "
        query += "CASE mo.urgency "
        query += "WHEN 'Emergency' THEN 1 "
        query += "WHEN 'Urgent' THEN 2 "
        query += "WHEN 'Normal' THEN 3 "
        query += "END, mo.ordered_at DESC"
        
        print(f"Executing query: {query}")
        print(f"With params: {params}")
        
        cursor.execute(query, tuple(params) if params else None)
        orders = cursor.fetchall()
        
        # Get order items for each order
        for order in orders:
            cursor.execute("""
                SELECT 
                    oi.id,
                    oi.medicine_name,
                    oi.quantity,
                    oi.unit_price,
                    oi.dosage_instructions,
                    oi.dispensed_quantity,
                    oi.status as item_status,
                    pi.quantity as available_stock,
                    pi.batch_number,
                    pi.expiry_date,
                    pi.manufacturer
                FROM order_items oi
                LEFT JOIN pharmacy_inventory pi ON LOWER(oi.medicine_name) = LOWER(pi.medicine_name)
                WHERE oi.order_id = %s
            """, (order['id'],))
            
            order['items'] = cursor.fetchall()
            
            # Calculate totals based on actual items
            order['total_items'] = len(order['items'])
            order['dispensed_items'] = sum(1 for item in order['items'] 
                                          if item.get('dispensed_quantity', 0) >= item.get('quantity', 0))
        
        cursor.close()
        db.close()
        return orders
        
    except Exception as e:
        print(f"Error in get_orders_for_dispensing: {e}")
        import traceback
        traceback.print_exc()
        cursor.close()
        db.close()
        return []

def get_order_details(order_id):
    """Get detailed order information including items"""
    print(f"\n{'='*60}")
    print(f"🔍 DEBUG: get_order_details({order_id}) - START")
    print(f"{'='*60}")
    
    db = None
    cursor = None
    
    try:
        # Step 1: Get database connection
        print(f"\n[STEP 1] Getting database connection...")
        db = get_db_connection()
        if not db:
            print("❌ ERROR: Failed to get database connection")
            return None
        print("✅ Database connection successful")
        
        # Step 2: Create cursor
        print(f"\n[STEP 2] Creating cursor...")
        cursor = db.cursor(dictionary=True)
        print("✅ Cursor created successfully")
        
        # Step 3: First, check if order exists in medicine_orders (basic check)
        print(f"\n[STEP 3] Checking if order {order_id} exists in medicine_orders...")
        cursor.execute("SELECT * FROM medicine_orders WHERE id = %s", (order_id,))
        basic_order = cursor.fetchone()
        
        if not basic_order:
            print(f"❌ Order {order_id} does NOT exist in medicine_orders table")
            
            # List all available orders for debugging
            cursor.execute("SELECT id, status, patient_id, order_type FROM medicine_orders ORDER BY id")
            all_orders = cursor.fetchall()
            print(f"Available orders in database: {[o['id'] for o in all_orders]}")
            
            cursor.close()
            db.close()
            return None
        
        print(f"✅ Order {order_id} found in medicine_orders")
        print(f"   - Status: {basic_order.get('status')}")
        print(f"   - Patient ID: {basic_order.get('patient_id')}")
        print(f"   - Order Type: {basic_order.get('order_type')}")
        print(f"   - Urgency: {basic_order.get('urgency')}")
        
        # Step 4: Get full order details with joins
        print(f"\n[STEP 4] Getting full order details with joins...")
        query = """
            SELECT 
                mo.id,
                mo.patient_id,
                mo.prescription_id,
                mo.status,
                mo.order_type,
                mo.urgency,
                mo.notes,
                mo.ordered_at,
                mo.requested_by,
                p.name as patient_name,
                p.age,
                p.gender,
                p.phone as patient_phone,
                p.email as patient_email,
                p.address as patient_address,
                ph.name as pharmacist_name,
                pr.doctor_name,
                pr.diagnosis,
                pr.created_at as prescription_date
            FROM medicine_orders mo
            LEFT JOIN patients p ON mo.patient_id = p.id
            LEFT JOIN pharmacists ph ON mo.requested_by = ph.id
            LEFT JOIN prescriptions pr ON mo.prescription_id = pr.id
            WHERE mo.id = %s
        """
        print(f"Executing query with order_id={order_id}")
        cursor.execute(query, (order_id,))
        
        order = cursor.fetchone()
        
        if not order:
            print("⚠️ Full details query returned None, using basic order data")
            # Create order dict from basic_order
            order = dict(basic_order)
            order['patient_name'] = None
            order['age'] = None
            order['gender'] = None
            order['patient_phone'] = None
            order['patient_email'] = None
            order['patient_address'] = None
            order['pharmacist_name'] = None
            order['doctor_name'] = None
            order['diagnosis'] = None
            order['prescription_date'] = None
        else:
            print("✅ Full order details retrieved")
        
        # Step 5: Get patient details separately if not in order
        if not order.get('patient_name') and order.get('patient_id'):
            print(f"\n[STEP 5] Getting patient details separately for patient_id: {order['patient_id']}")
            cursor.execute("""
                SELECT name, age, gender, phone, email, address 
                FROM patients WHERE id = %s
            """, (order['patient_id'],))
            patient = cursor.fetchone()
            if patient:
                print(f"✅ Found patient: {patient.get('name')}")
                order['patient_name'] = patient['name']
                order['age'] = patient['age']
                order['gender'] = patient['gender']
                order['patient_phone'] = patient['phone']
                order['patient_email'] = patient['email']
                order['patient_address'] = patient['address']
            else:
                print(f"⚠️ Patient ID {order['patient_id']} not found!")
        
        # Step 6: Get order items
        print(f"\n[STEP 6] Getting order items for order_id: {order_id}")
        items_query = """
            SELECT 
                oi.id,
                oi.order_id,
                oi.medicine_name,
                oi.quantity,
                oi.unit_price,
                oi.dosage_instructions,
                oi.dispensed_quantity,
                oi.status as item_status,
                pi.id as inventory_id,
                pi.quantity as available_stock,
                pi.batch_number,
                pi.expiry_date,
                pi.manufacturer,
                pi.price as current_price
            FROM order_items oi
            LEFT JOIN pharmacy_inventory pi ON LOWER(oi.medicine_name) = LOWER(pi.medicine_name)
            WHERE oi.order_id = %s
            ORDER BY oi.id
        """
        print(f"Executing items query...")
        cursor.execute(items_query, (order_id,))
        
        items = cursor.fetchall()
        print(f"Found {len(items)} items for order {order_id}")
        
        # If no items found, try to check if order_items table exists and has any records
        if len(items) == 0:
            print("⚠️ No items found in order_items table!")
            cursor.execute("SHOW TABLES LIKE 'order_items'")
            if cursor.fetchone():
                cursor.execute("SELECT COUNT(*) as count FROM order_items")
                total_items = cursor.fetchone()['count']
                print(f"order_items table exists with {total_items} total records")
                
                # Check if there are items for this specific order
                cursor.execute("SELECT COUNT(*) as count FROM order_items WHERE order_id = %s", (order_id,))
                order_item_count = cursor.fetchone()['count']
                print(f"Items for order {order_id}: {order_item_count}")
            else:
                print("❌ order_items table does NOT exist!")
        
        # Step 7: Process items
        print(f"\n[STEP 7] Processing {len(items)} items...")
        processed_items = []
        for i, item in enumerate(items):
            print(f"\n  Item {i+1}: {item.get('medicine_name', 'Unknown')}")
            
            # Ensure numeric values with error handling
            try:
                item['quantity'] = int(item.get('quantity') or 0)
            except (ValueError, TypeError):
                item['quantity'] = 0
                print(f"    ⚠️ Error converting quantity, using 0")
            
            try:
                item['dispensed_quantity'] = int(item.get('dispensed_quantity') or 0)
            except (ValueError, TypeError):
                item['dispensed_quantity'] = 0
                print(f"    ⚠️ Error converting dispensed_quantity, using 0")
            
            try:
                item['unit_price'] = float(item.get('unit_price') or 0)
            except (ValueError, TypeError):
                item['unit_price'] = 0
                print(f"    ⚠️ Error converting unit_price, using 0")
            
            try:
                item['available_stock'] = int(item.get('available_stock') or 0)
            except (ValueError, TypeError):
                item['available_stock'] = 0
                print(f"    ⚠️ Error converting available_stock, using 0")
            
            # Set dispense status
            if item['dispensed_quantity'] >= item['quantity']:
                item['dispense_status'] = 'Completed'
                print(f"    ✅ Status: Completed")
            elif item['dispensed_quantity'] > 0:
                item['dispense_status'] = 'Partial'
                print(f"    ⚠️ Status: Partial")
            else:
                item['dispense_status'] = 'Pending'
                print(f"    ⏳ Status: Pending")
            
            processed_items.append(item)
        
        order['items'] = processed_items
        
        # Step 8: Calculate totals
        print(f"\n[STEP 8] Calculating totals...")
        total_items = len(processed_items)
        dispensed_items = sum(1 for item in processed_items if item.get('dispensed_quantity', 0) >= item.get('quantity', 0))
        total_amount = sum(float(item.get('unit_price', 0)) * int(item.get('quantity', 0)) for item in processed_items)
        dispensed_amount = sum(float(item.get('unit_price', 0)) * int(item.get('dispensed_quantity', 0)) for item in processed_items)
        
        order['total_items'] = total_items
        order['dispensed_items'] = dispensed_items
        order['total_amount'] = total_amount
        order['dispensed_amount'] = dispensed_amount
        
        print(f"  - total_items: {total_items}")
        print(f"  - dispensed_items: {dispensed_items}")
        print(f"  - total_amount: {total_amount}")
        print(f"  - dispensed_amount: {dispensed_amount}")
        
        # Step 9: Get dispensing history
        print(f"\n[STEP 9] Getting dispensing history...")
        try:
            history_query = """
                SELECT 
                    dl.*,
                    ph.name as dispensed_by_name
                FROM dispensing_log dl
                LEFT JOIN pharmacists ph ON dl.pharmacist_id = ph.id
                WHERE dl.order_id = %s
                ORDER BY dl.dispensed_at DESC
            """
            cursor.execute(history_query, (order_id,))
            order['dispensing_history'] = cursor.fetchall()
            print(f"Found {len(order['dispensing_history'])} dispensing records")
        except Exception as e:
            print(f"⚠️ Error getting dispensing history: {e}")
            order['dispensing_history'] = []
        
        # Step 10: Get available batches for each medicine
        print(f"\n[STEP 10] Getting available batches...")
        for item in order['items']:
            if item['quantity'] > item['dispensed_quantity']:
                try:
                    batch_query = """
                        SELECT 
                            id,
                            medicine_name,
                            quantity,
                            price,
                            batch_number,
                            expiry_date,
                            manufacturer,
                            low_stock_threshold
                        FROM pharmacy_inventory
                        WHERE LOWER(medicine_name) = LOWER(%s)
                        AND quantity > 0
                        AND (expiry_date >= CURDATE() OR expiry_date IS NULL)
                        ORDER BY expiry_date ASC
                    """
                    cursor.execute(batch_query, (item['medicine_name'],))
                    item['available_batches'] = cursor.fetchall()
                    print(f"  - {item['medicine_name']}: {len(item['available_batches'])} batches available")
                except Exception as e:
                    print(f"  ⚠️ Error getting batches for {item['medicine_name']}: {e}")
                    item['available_batches'] = []
            else:
                item['available_batches'] = []
        
        print(f"\n{'='*60}")
        print(f"✅ SUCCESS: Order {order_id} details retrieved")
        print(f"{'='*60}")
        
        cursor.close()
        db.close()
        return order
        
    except Exception as e:
        print(f"\n{'='*60}")
        print(f"❌ CRITICAL ERROR in get_order_details: {e}")
        print(f"{'='*60}")
        import traceback
        traceback.print_exc()
        
        # Clean up
        try:
            if cursor:
                cursor.close()
            if db:
                db.close()
        except:
            pass
        
        return None

def get_available_inventory_for_medicine(medicine_name):
    """Get available inventory details for a medicine with batch information"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            id,
            medicine_name,
            quantity,
            price,
            batch_number,
            expiry_date,
            manufacturer,
            low_stock_threshold
        FROM pharmacy_inventory
        WHERE LOWER(medicine_name) = LOWER(%s)
        AND quantity > 0
        AND (expiry_date >= CURDATE() OR expiry_date IS NULL)
        ORDER BY expiry_date ASC
    """, (medicine_name,))
    
    inventory = cursor.fetchall()
    cursor.close()
    db.close()
    return inventory

def process_dispense(order_id, pharmacist_id, dispensed_items):
    """
    Process medicine dispensing
    dispensed_items: list of dicts with keys: order_item_id, quantity, batch_number, notes
    """
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Start transaction
        db.start_transaction()
        
        # Verify order exists and is not completed
        cursor.execute("SELECT status FROM medicine_orders WHERE id = %s", (order_id,))
        order = cursor.fetchone()
        if not order:
            return False, "Order not found"
        
        if order['status'] == 'Cancelled':
            return False, "Cannot dispense cancelled order"
        
        all_items_dispensed = True
        dispensed_count = 0
        
        for item in dispensed_items:
            order_item_id = item['order_item_id']
            quantity = item['quantity']
            batch_number = item.get('batch_number')
            notes = item.get('notes', '')
            
            # Get order item details
            cursor.execute("""
                SELECT oi.*, 
                       pi.id as inventory_id, 
                       pi.quantity as available_stock,
                       pi.batch_number as inventory_batch,
                       pi.expiry_date
                FROM order_items oi
                LEFT JOIN pharmacy_inventory pi ON LOWER(oi.medicine_name) = LOWER(pi.medicine_name) 
                    AND (pi.batch_number = %s OR %s IS NULL OR %s = '')
                    AND pi.expiry_date >= CURDATE()
                WHERE oi.id = %s
                LIMIT 1
            """, (batch_number, batch_number, batch_number, order_item_id))
            
            order_item = cursor.fetchone()

            print(f"DEBUG - order_item query result: {order_item}")
            if order_item:
                print(f"DEBUG - medicine_name: {order_item.get('medicine_name')}")
                print(f"DEBUG - inventory_id: {order_item.get('inventory_id')}")
                print(f"DEBUG - available_stock: {order_item.get('available_stock')}")
            else:
                print(f"DEBUG - No order_item found for ID {order_item_id}")
            
            if not order_item:
                raise Exception(f"Order item {order_item_id} not found or no available stock")
            
            if not order_item['inventory_id']:
                raise Exception(f"No inventory found for {order_item['medicine_name']}")
            
            if quantity > order_item['available_stock']:
                raise Exception(f"Insufficient stock for {order_item['medicine_name']}. Available: {order_item['available_stock']}")
            
            if order_item['dispensed_quantity'] + quantity > order_item['quantity']:
                raise Exception(f"Cannot dispense more than ordered quantity for {order_item['medicine_name']}")
            
            # Update inventory (deduct from the specific batch if batch number provided)
            cursor.execute("""
                UPDATE pharmacy_inventory 
                SET quantity = quantity - %s,
                    last_restocked = CURDATE()
                WHERE id = %s
            """, (quantity, order_item['inventory_id']))
            
            # Update order item
            cursor.execute("""
                UPDATE order_items 
                SET dispensed_quantity = dispensed_quantity + %s,
                    status = CASE 
                        WHEN dispensed_quantity + %s >= quantity THEN 'Dispensed'
                        ELSE 'Partially_Dispensed'
                    END
                WHERE id = %s
            """, (quantity, quantity, order_item_id))
            
            # Log dispensing
            cursor.execute("""
                INSERT INTO dispensing_log 
                (order_id, order_item_id, medicine_name, quantity_dispensed, 
                 batch_number, pharmacist_id, notes)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
            """, (order_id, order_item_id, order_item['medicine_name'], 
                  quantity, batch_number or order_item['inventory_batch'], 
                  pharmacist_id, notes))
            
            # Insert into inventory_transactions for tracking
            cursor.execute("""
                INSERT INTO inventory_transactions 
                (medicine_id, transaction_type, quantity_change, previous_quantity, 
                 new_quantity, reason, performed_by, reference_id)
                VALUES (%s, 'DEDUCTION', %s, %s, %s, %s, %s, %s)
            """, (order_item['inventory_id'], -quantity, 
                  order_item['available_stock'] + quantity,
                  order_item['available_stock'],
                  f"Dispensed for order #{order_id}", pharmacist_id, order_id))
            
            # Check if this item is fully dispensed
            cursor.execute("""
                SELECT status FROM order_items WHERE id = %s
            """, (order_item_id,))
            updated_item = cursor.fetchone()
            
            if updated_item['status'] != 'Dispensed':
                all_items_dispensed = False
            
            dispensed_count += 1
        
        # Update order status
        new_status = 'Dispensed' if all_items_dispensed else 'Partially_Dispensed'
        cursor.execute("""
            UPDATE medicine_orders 
            SET status = %s 
            WHERE id = %s
        """, (new_status, order_id))
        
        db.commit()
        
        # Check low stock after dispensing
        check_low_stock_after_dispense(cursor, order_id)
        
        return True, f"Dispensing completed. {dispensed_count} items processed. Order status: {new_status}"
        
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

def check_low_stock_after_dispense(cursor, order_id):
    """Check if any medicines are now low in stock after dispensing"""
    cursor.execute("""
        SELECT DISTINCT oi.medicine_name
        FROM order_items oi
        WHERE oi.order_id = %s
    """, (order_id,))
    
    medicines = cursor.fetchall()
    
    for med in medicines:
        cursor.execute("""
            SELECT id, quantity, low_stock_threshold
            FROM pharmacy_inventory
            WHERE LOWER(medicine_name) = LOWER(%s)
        """, (med['medicine_name'],))
        
        inventory = cursor.fetchone()
        
        if inventory and inventory['quantity'] <= inventory['low_stock_threshold']:
            # Check if alert already exists
            cursor.execute("""
                SELECT id FROM low_stock_alerts 
                WHERE medicine_id = %s AND resolved = FALSE
            """, (inventory['id'],))
            
            if not cursor.fetchone():
                cursor.execute("""
                    INSERT INTO low_stock_alerts 
                    (medicine_id, current_quantity, threshold_quantity)
                    VALUES (%s, %s, %s)
                """, (inventory['id'], inventory['quantity'], inventory['low_stock_threshold']))

def update_order_urgency(order_id, urgency):
    """Update order urgency level"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            UPDATE medicine_orders 
            SET urgency = %s 
            WHERE id = %s
        """, (urgency, order_id))
        
        db.commit()
        return True, "Order urgency updated"
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

def cancel_order(order_id, reason):
    """Cancel an order"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if order can be cancelled
        cursor.execute("""
            SELECT status FROM medicine_orders WHERE id = %s
        """, (order_id,))
        
        order = cursor.fetchone()
        if not order:
            return False, "Order not found"
        
        if order[0] not in ['Pending', 'Partially_Dispensed']:
            return False, f"Order cannot be cancelled (status: {order[0]})"
        
        cursor.execute("""
            UPDATE medicine_orders 
            SET status = 'Cancelled', 
                notes = CONCAT(IFNULL(notes, ''), '\nCancelled: ', %s)
            WHERE id = %s
        """, (reason, order_id))
        
        db.commit()
        return True, "Order cancelled successfully"
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

def search_patients(search_term):
    """Search patients by name or phone"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT id, name, phone, email, age, gender
        FROM patients
        WHERE name LIKE %s OR phone LIKE %s
        ORDER BY name
        LIMIT 20
    """, (f'%{search_term}%', f'%{search_term}%'))
    
    patients = cursor.fetchall()
    cursor.close()
    db.close()
    return patients

def get_recent_orders(limit=10):
    """Get recent orders for dashboard"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            mo.id,
            mo.status,
            mo.urgency,
            mo.order_type,
            mo.ordered_at,
            p.name as patient_name,
            COUNT(oi.id) as item_count,
            SUM(CASE WHEN oi.status = 'Dispensed' THEN 1 ELSE 0 END) as dispensed_count
        FROM medicine_orders mo
        JOIN patients p ON mo.patient_id = p.id
        LEFT JOIN order_items oi ON mo.id = oi.order_id
        GROUP BY mo.id
        ORDER BY mo.ordered_at DESC
        LIMIT %s
    """, (limit,))
    
    orders = cursor.fetchall()
    cursor.close()
    db.close()
    return orders

def get_order_statistics():
    """Get order statistics for dashboard"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute("""
            SELECT 
                COUNT(*) as total_orders,
                SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending_orders,
                SUM(CASE WHEN status = 'Partially_Dispensed' THEN 1 ELSE 0 END) as partial_orders,
                SUM(CASE WHEN status = 'Dispensed' THEN 1 ELSE 0 END) as completed_orders,
                SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
                SUM(CASE WHEN urgency = 'Emergency' THEN 1 ELSE 0 END) as emergency_orders,
                SUM(CASE WHEN DATE(ordered_at) = CURDATE() THEN 1 ELSE 0 END) as today_orders
            FROM medicine_orders
        """)
        
        stats = cursor.fetchone()
        cursor.close()
        db.close()
        return stats
        
    except Exception as e:
        print(f"Error getting order statistics: {e}")
        cursor.close()
        db.close()
        return {
            'total_orders': 0,
            'pending_orders': 0,
            'partial_orders': 0,
            'completed_orders': 0,
            'cancelled_orders': 0,
            'emergency_orders': 0,
            'today_orders': 0
        }