from flask import Blueprint, render_template, request, redirect, url_for, session, flash, jsonify, send_file
from datetime import datetime

# Database connection
from database.patient.db_patient import get_db_connection, get_patient_by_id

# Pharmacist authentication and basic functions
from database.pharmacist.db_pharmacist import (
    create_pharmacist,
    authenticate_pharmacist,
    get_dashboard_stats,
    get_recent_activity,
    get_ordered_prescriptions,
    get_inventory,
    add_medicine,
    update_inventory,
    dispense_medicines
    # Note: get_order_details is NOT imported from here!
)

# Order management functions - THIS IS THE ONLY PLACE get_order_details COMES FROM
from database.pharmacist.db_order_management import (
    create_order as create_new_order,
    add_order_items,
    get_orders_for_dispensing,
    get_order_details, 
    process_dispense,
    get_available_inventory_for_medicine,
    update_order_urgency,
    cancel_order,
    search_patients,
    get_recent_orders,
    get_order_statistics
)

# Inventory management functions
from database.pharmacist.db_inventory import (
    get_enhanced_inventory,
    add_medicine_enhanced,
    get_inventory_value,
    update_medicine_enhanced,
    get_low_stock_alerts,
    get_expiry_alerts,
    resolve_alert,
    get_inventory_transactions,
    get_all_suppliers,
    add_supplier,
    get_medicine_batches,
    get_purchase_orders,
    create_purchase_order
)

# Billing functions
from database.pharmacist.db_billing import (
    create_bill,
    get_bill_details,
    get_all_bills,
    update_payment_status,
    get_todays_sales,
    print_bill,
    get_billing_config
)

pharmacist_bp = Blueprint(
    "pharmacist",
    __name__,
    url_prefix="/pharmacist"
)

# ---------------- REGISTER ----------------
@pharmacist_bp.route("/register", methods=["GET", "POST"])
def pharmacist_register():
    """Pharmacist registration - checks if registration is enabled"""
    
    # Check if registration is enabled
    from database.admin.db_admin import get_system_setting
    if not get_system_setting("enable_registration", True):
        flash("Registration is currently disabled. Please contact the administrator.", "warning")
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    if request.method == "POST":
        name = request.form["name"]
        email = request.form["email"]
        phone = request.form["phone"]
        password = request.form["password"]

        success = create_pharmacist(name, email, phone, password)

        if success:
            flash("Pharmacist registered successfully", "success")
            return redirect(url_for("pharmacist.pharmacist_login"))
        else:
            flash("Email already exists", "danger")

    return render_template("pharmacist/register.html")


# ---------------- LOGIN ----------------
@pharmacist_bp.route("/login", methods=["GET", "POST"])
def pharmacist_login():
    if request.method == "POST":
        email = request.form["email"]
        password = request.form["password"]

        pharmacist = authenticate_pharmacist(email, password)

        if pharmacist:
            session["pharmacist_id"] = pharmacist["id"]
            session["pharmacist_name"] = pharmacist["name"]
            return redirect(url_for("pharmacist.pharmacist_dashboard"))
        else:
            flash("Invalid email or password", "danger")

    return render_template("pharmacist/login.html")


# ---------------- DASHBOARD ----------------
@pharmacist_bp.route("/dashboard")
def pharmacist_dashboard():
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    from datetime import datetime, timedelta
    import json
    
    pharmacist_id = session["pharmacist_id"]
    current_date = datetime.now()
    
    # Get dashboard stats from database
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # 1. Today's prescriptions count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medicine_orders 
        WHERE DATE(ordered_at) = CURDATE()
    """)
    today_prescriptions = cursor.fetchone()['count'] or 0
    
    # 2. Pending orders count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medicine_orders 
        WHERE status IN ('Pending', 'Partially_Dispensed')
    """)
    pending_orders = cursor.fetchone()['count'] or 0
    
    # 3. Low stock items count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM pharmacy_inventory 
        WHERE quantity <= low_stock_threshold AND is_active = TRUE
    """)
    low_stock = cursor.fetchone()['count'] or 0
    
    # 4. Today's revenue
    cursor.execute("""
        SELECT COALESCE(SUM(final_amount), 0) as revenue
        FROM pharmacy_bills 
        WHERE DATE(created_at) = CURDATE() 
        AND payment_status = 'Paid'
    """)
    today_revenue = float(cursor.fetchone()['revenue'] or 0)
    
    # 5. Monthly prescriptions count
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medicine_orders 
        WHERE MONTH(ordered_at) = MONTH(CURDATE()) 
        AND YEAR(ordered_at) = YEAR(CURDATE())
    """)
    monthly_prescriptions = cursor.fetchone()['count'] or 0
    
    # 6. Top medicines
    cursor.execute("""
        SELECT 
            pm.medicine_name, 
            COUNT(*) as count
        FROM prescription_medicines pm
        JOIN medicine_orders mo ON pm.prescription_id = mo.prescription_id
        WHERE mo.status = 'Dispensed'
        AND mo.ordered_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        GROUP BY pm.medicine_name
        ORDER BY count DESC
        LIMIT 5
    """)
    top_medicines = cursor.fetchall()
    
    # 7. Recent activity
    cursor.execute("""
        SELECT 
            mo.id as order_id,
            p.name as patient_name,
            mo.status,
            mo.ordered_at,
            GROUP_CONCAT(DISTINCT pm.medicine_name ORDER BY pm.medicine_name SEPARATOR ', ') as medicines,
            COUNT(DISTINCT pm.id) as medicine_count
        FROM medicine_orders mo
        JOIN patients p ON mo.patient_id = p.id
        JOIN prescriptions pr ON mo.prescription_id = pr.id
        JOIN prescription_medicines pm ON pr.id = pm.prescription_id
        GROUP BY mo.id, p.name, mo.status, mo.ordered_at
        ORDER BY mo.ordered_at DESC
        LIMIT 10
    """)
    recent_activity = cursor.fetchall()
    
    # 8. Low stock alerts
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
        LIMIT 3
    """)
    low_stock_alerts = cursor.fetchall()
    
    # 9. Expiry alerts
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
            END as alert_level
        FROM pharmacy_inventory pi
        WHERE pi.expiry_date IS NOT NULL 
        AND pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
        AND pi.quantity > 0
        ORDER BY pi.expiry_date ASC
        LIMIT 3
    """)
    expiry_alerts = cursor.fetchall()
    
    # 10. Sales data for chart (last 7 days)
    cursor.execute("""
        SELECT 
            DATE(created_at) as date,
            COALESCE(SUM(final_amount), 0) as total
        FROM pharmacy_bills 
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        AND payment_status = 'Paid'
        GROUP BY DATE(created_at)
        ORDER BY date
    """)
    sales_data = cursor.fetchall()
    
    # Create complete 7-day sales data (fill missing days with 0)
    sales_by_date = {row['date'].strftime('%Y-%m-%d'): float(row['total']) for row in sales_data}
    sales_labels = []
    sales_values = []
    
    for i in range(6, -1, -1):
        date = (current_date - timedelta(days=i)).strftime('%Y-%m-%d')
        sales_labels.append(date)
        sales_values.append(sales_by_date.get(date, 0))
    
    # 11. Prescription status counts
    cursor.execute("""
        SELECT 
            status,
            COUNT(*) as count
        FROM medicine_orders
        WHERE ordered_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        GROUP BY status
    """)
    status_counts = cursor.fetchall()
    
    status_data = {
        'Dispensed': 0,
        'Processing': 0,
        'Pending': 0,
        'Cancelled': 0
    }
    
    for row in status_counts:
        if row['status'] == 'Dispensed':
            status_data['Dispensed'] = row['count']
        elif row['status'] in ['Pending', 'Partially_Dispensed']:
            status_data['Pending'] += row['count']
        elif row['status'] == 'Cancelled':
            status_data['Cancelled'] = row['count']
        else:
            status_data['Processing'] += row['count']
    
    total_orders = sum(status_data.values())
    status_percentages = {
        'Dispensed': round((status_data['Dispensed'] / total_orders * 100) if total_orders > 0 else 0),
        'Processing': round((status_data['Processing'] / total_orders * 100) if total_orders > 0 else 0),
        'Pending': round((status_data['Pending'] / total_orders * 100) if total_orders > 0 else 0),
        'Cancelled': round((status_data['Cancelled'] / total_orders * 100) if total_orders > 0 else 0)
    }
    
    # 12. Inventory by category
    cursor.execute("""
        SELECT 
            COALESCE(category, 'Others') as category,
            COUNT(*) as count
        FROM pharmacy_inventory
        WHERE is_active = TRUE
        GROUP BY category
        ORDER BY count DESC
    """)
    inventory_by_category = cursor.fetchall()
    
    category_labels = []
    category_values = []
    for row in inventory_by_category:
        category_labels.append(row['category'])
        category_values.append(row['count'])
    
    # 13. Monthly performance (last 6 months) - FIXED VERSION
    cursor.execute("""
        SELECT 
            DATE_FORMAT(created_at, '%Y-%m') as month,
            COUNT(DISTINCT id) as prescriptions,
            COALESCE(SUM(final_amount), 0) as revenue
        FROM pharmacy_bills
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        AND payment_status = 'Paid'
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        ORDER BY month
    """)
    monthly_data = cursor.fetchall()

    # Create a dictionary of existing data
    monthly_dict = {}
    for row in monthly_data:
        monthly_dict[row['month']] = {
            'prescriptions': row['prescriptions'],
            'revenue': float(row['revenue'])
        }

    # Generate complete 6-month data
    monthly_labels = []
    monthly_prescriptions_data = []
    monthly_revenue_data = []

    month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

    # Generate last 6 months including current month
    for i in range(5, -1, -1):
        # Calculate month date (going back i months from current date)
        month_date = current_date.replace(day=1) - timedelta(days=30 * i)
        month_key = month_date.strftime('%Y-%m')
        month_name = month_names[month_date.month - 1]
        
        # Add year for better identification (e.g., "Jan '24")
        year_short = month_date.strftime('%y')
        display_name = f"{month_name} '{year_short}"
        
        monthly_labels.append(display_name)
        
        # Get data or use 0
        month_data = monthly_dict.get(month_key, {'prescriptions': 0, 'revenue': 0})
        monthly_prescriptions_data.append(month_data['prescriptions'])
        monthly_revenue_data.append(round(month_data['revenue'] / 1000, 1))  # Convert to thousands
    
    cursor.close()
    db.close()
    
    stats = {
        'today_prescriptions': today_prescriptions,
        'pending_orders': pending_orders,
        'low_stock': low_stock,
        'today_revenue': today_revenue,
        'monthly_prescriptions': monthly_prescriptions,
        'top_medicines': top_medicines
    }
    
    return render_template(
        "pharmacist/dashboard.html",
        stats=stats,
        recent_activity=recent_activity,
        pharmacist_name=session.get("pharmacist_name", "Pharmacist"),
        current_date=current_date,
        low_stock_alerts=low_stock_alerts,
        expiry_alerts=expiry_alerts,
        sales_labels=sales_labels,
        sales_values=sales_values,
        status_percentages=status_percentages,
        status_data=status_data,
        category_labels=category_labels,
        category_values=category_values,
        monthly_labels=monthly_labels,
        monthly_prescriptions_data=monthly_prescriptions_data,
        monthly_revenue_data=monthly_revenue_data
    )

# ---------------- LOGOUT ----------------
@pharmacist_bp.route("/logout")
def pharmacist_logout():
    session.clear()
    return redirect(url_for("pharmacist.pharmacist_login"))

@pharmacist_bp.route("/prescriptions")
def view_prescriptions():
    orders = get_ordered_prescriptions()
    return render_template(
        "pharmacist/view_prescriptions.html",
        orders=orders
    )

# ---------------- INVENTORY ----------------
@pharmacist_bp.route("/inventory", methods=["GET", "POST"])
def manage_inventory():
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    # POST request - Add new medicine
    if request.method == "POST":
        name = request.form["medicine_name"]
        quantity = request.form["quantity"]
        price = request.form["price"]
        
        # Check if enhanced fields are present
        supplier_id = request.form.get("supplier_id") or None
        expiry_date = request.form.get("expiry_date") or None
        batch_number = request.form.get("batch_number") or None
        manufacturer = request.form.get("manufacturer") or None
        category = request.form.get("category", "General")
        low_stock_threshold = int(request.form.get("low_stock_threshold", 10))
        reorder_quantity = int(request.form.get("reorder_quantity", 50))
        
        # Try enhanced add first, fall back to basic add
        try:
            from database.pharmacist.db_inventory import add_medicine_enhanced
            success, message = add_medicine_enhanced(
                name, int(quantity), float(price), supplier_id, expiry_date,
                batch_number, manufacturer, category, 
                low_stock_threshold, reorder_quantity
            )
        except ImportError:
            # Fall back to original function
            from database.pharmacist.db_pharmacist import add_medicine
            success = add_medicine(name, quantity, price)
            message = "Medicine added successfully" if success else "Medicine already exists"
        
        if success:
            flash(message, "success")
        else:
            flash(message, "warning" if "already exists" in message else "danger")
        
        return redirect(url_for("pharmacist.manage_inventory"))

    # GET request - Display inventory
    try:
        # Try to get enhanced inventory
        from database.pharmacist.db_inventory import (
            get_enhanced_inventory, 
            get_all_suppliers,
            get_low_stock_alerts,
            get_expiry_alerts
        )
        
        inventory = get_enhanced_inventory()
        suppliers = get_all_suppliers()
        low_stock_alerts = get_low_stock_alerts()
        expiry_alerts = get_expiry_alerts()
        total_value = get_inventory_value()
        
        categories = ['General', 'Antibiotic', 'Pain Relief', 'Cardiac', 'Diabetic', 'Other']
        
    except ImportError:
        # Fall back to basic inventory if enhanced modules not available
        from database.pharmacist.db_pharmacist import get_inventory
        inventory = get_inventory()
        suppliers = []
        low_stock_alerts = []
        expiry_alerts = []
        categories = ['General']
        
        # Convert basic inventory to enhanced format
        for item in inventory:
            item['stock_status'] = 'NORMAL'
            item['supplier_name'] = None
            item['manufacturer'] = None
            item['batch_number'] = None
            item['expiry_date'] = None
            item['low_stock_threshold'] = 10
            item['reorder_quantity'] = 50
            item['category'] = 'General'

    return render_template(
        "pharmacist/inventory.html",  # Use the existing template
        inventory=inventory,
        suppliers=suppliers,
        low_stock_alerts=low_stock_alerts,
        expiry_alerts=expiry_alerts,
        categories=['General', 'Antibiotic', 'Pain Relief', 'Cardiac', 'Diabetic', 'Other'],
        total_value=total_value 
    )

@pharmacist_bp.route("/inventory/update/<int:medicine_id>", methods=["POST"])
def update_inventory_item(medicine_id):
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    # Try enhanced update first
    try:
        from database.pharmacist.db_inventory import update_medicine_enhanced
        
        update_data = {}
        
        # Collect all possible fields
        if 'quantity' in request.form:
            update_data['quantity'] = int(request.form['quantity'])
        if 'price' in request.form:
            update_data['price'] = float(request.form['price'])
        if 'supplier_id' in request.form and request.form['supplier_id']:
            update_data['supplier_id'] = request.form['supplier_id']
        if 'expiry_date' in request.form and request.form['expiry_date']:
            update_data['expiry_date'] = request.form['expiry_date']
        if 'batch_number' in request.form:
            update_data['batch_number'] = request.form['batch_number']
        if 'manufacturer' in request.form:
            update_data['manufacturer'] = request.form['manufacturer']
        if 'category' in request.form:
            update_data['category'] = request.form['category']
        if 'low_stock_threshold' in request.form:
            update_data['low_stock_threshold'] = int(request.form['low_stock_threshold'])
        if 'reorder_quantity' in request.form:
            update_data['reorder_quantity'] = int(request.form['reorder_quantity'])
        
        success, message = update_medicine_enhanced(medicine_id, **update_data)
        
    except ImportError:
        # Fall back to original update
        from database.pharmacist.db_pharmacist import update_inventory
        
        quantity = request.form["quantity"]
        price = request.form["price"]
        
        update_inventory(medicine_id, quantity, price)
        success = True
        message = "Inventory updated"
    
    if success:
        flash(message, "success")
    else:
        flash(f"Error: {message}", "danger")
    
    return redirect(url_for("pharmacist.manage_inventory"))

# ---------------- DISPENSE VIEW ----------------
@pharmacist_bp.route("/dispense/<int:order_id>")
def dispense_view(order_id):
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))

    order = get_order_details(order_id)
    if not order:
        flash("Order not found", "danger")
        return redirect(url_for("pharmacist.view_prescriptions"))

    return render_template(
        "pharmacist/dispense.html",
        order=order
    )


# ---------------- DISPENSE ACTION ----------------
@pharmacist_bp.route("/dispense/<int:order_id>/confirm", methods=["POST"])
def dispense_confirm(order_id):
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))

    quantities = {}

    for key, value in request.form.items():
        if key.startswith("quantity_"):
            medicine = key.replace("quantity_", "")
            quantities[medicine] = int(value)

    success, message = dispense_medicines(order_id, quantities)

    flash(message, "success" if success else "danger")
    return redirect(url_for("pharmacist.view_prescriptions"))

# ==================== ENHANCED INVENTORY ROUTES ====================

@pharmacist_bp.route("/inventory/update/<int:medicine_id>", methods=["POST"])
def update_inventory_item_enhanced(medicine_id):
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    update_data = {}
    
    # Collect all possible fields
    fields = ['quantity', 'price', 'supplier_id', 'expiry_date', 'batch_number',
              'manufacturer', 'category', 'low_stock_threshold', 'reorder_quantity']
    
    for field in fields:
        if field in request.form and request.form[field]:
            if field in ['quantity', 'low_stock_threshold', 'reorder_quantity']:
                update_data[field] = int(request.form[field])
            elif field == 'price':
                update_data[field] = float(request.form[field])
            else:
                update_data[field] = request.form[field]
    
    success, message = update_medicine_enhanced(medicine_id, **update_data)
    
    if success:
        flash("Inventory updated successfully", "success")
    else:
        flash(f"Error: {message}", "danger")
    
    return redirect(url_for("pharmacist.manage_inventory_enhanced"))

# ==================== ALERTS ROUTES ====================

@pharmacist_bp.route("/alerts/low-stock")
def view_low_stock_alerts():
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    alerts = get_low_stock_alerts()
    
    return render_template(
        "pharmacist/alerts_low_stock.html",
        alerts=alerts
    )

@pharmacist_bp.route("/alerts/expiry")
def view_expiry_alerts():
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    alerts = get_expiry_alerts()
    
    return render_template(
        "pharmacist/alerts_expiry.html",
        alerts=alerts
    )

@pharmacist_bp.route("/alert/resolve/<int:alert_id>/<alert_type>", methods=["POST"])
def resolve_alert_route(alert_id, alert_type):
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    notes = request.form.get("resolution_notes", "")
    
    success = resolve_alert(alert_id, alert_type, session["pharmacist_id"], notes)
    
    if success:
        flash("Alert resolved successfully", "success")
    else:
        flash("Failed to resolve alert", "danger")
    
    if alert_type == 'low_stock':
        return redirect(url_for("pharmacist.view_low_stock_alerts"))
    else:
        return redirect(url_for("pharmacist.view_expiry_alerts"))

# ==================== TRANSACTION HISTORY ====================

@pharmacist_bp.route("/inventory/history")
def inventory_history():
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    medicine_id = request.args.get('medicine_id', type=int)
    
    transactions = get_inventory_transactions(medicine_id)
    inventory = get_enhanced_inventory()
    
    # Calculate medicine counts for statistics - FIXED QUERY
    top_medicines = []  # CHANGE: Create a list instead of dict
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            pi.medicine_name, 
            COUNT(it.id) as count 
        FROM inventory_transactions it
        JOIN pharmacy_inventory pi ON it.medicine_id = pi.id
        GROUP BY pi.medicine_name, it.medicine_id 
        ORDER BY count DESC
        LIMIT 5  # ADD THIS: Get only top 5
    """)
    
    top_medicines = cursor.fetchall()  # CHANGE: Directly get the list
    
    cursor.close()
    db.close()
    
    return render_template(
        "pharmacist/inventory_history.html",
        transactions=transactions,
        inventory=inventory,
        selected_medicine=medicine_id,
        top_medicines=top_medicines  # CHANGE: Pass top_medicines instead of medicine_counts
    )

# ==================== SUPPLIER MANAGEMENT ====================
@pharmacist_bp.route("/suppliers", methods=["GET", "POST"])
def manage_suppliers():
    """Manage suppliers"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    pharmacist_id = session["pharmacist_id"]
    
    # Handle POST request - Add new supplier
    if request.method == "POST":
        name = request.form.get("name")
        contact_person = request.form.get("contact_person", "")
        email = request.form.get("email", "")
        phone = request.form.get("phone", "")
        address = request.form.get("address", "")
        
        if not name:
            flash("Supplier name is required", "danger")
            return redirect(url_for("pharmacist.manage_suppliers"))
        
        # Add supplier to database
        from database.pharmacist.db_inventory import add_supplier
        success, result = add_supplier(name, contact_person, email, phone, address)
        
        if success:
            flash(f"Supplier '{name}' added successfully", "success")
            
            # Log the activity
            from database.admin.db_admin import log_admin_activity
            log_admin_activity(
                admin_id=pharmacist_id,
                activity_type="ADD_SUPPLIER",
                description=f"Added new supplier: {name}"
            )
        else:
            flash(f"Error adding supplier: {result}", "danger")
        
        return redirect(url_for("pharmacist.manage_suppliers"))
    
    # GET request - Display all suppliers
    from database.pharmacist.db_inventory import get_all_suppliers
    suppliers = get_all_suppliers()
    
    # Get additional statistics for each supplier
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Calculate supplier statistics
    for supplier in suppliers:
        # Get medicine count for this supplier
        cursor.execute("""
            SELECT COUNT(*) as medicine_count 
            FROM pharmacy_inventory 
            WHERE supplier_id = %s AND is_active = TRUE
        """, (supplier['id'],))
        result = cursor.fetchone()
        supplier['medicine_count'] = result['medicine_count'] if result else 0
        
        # Get order count for this supplier
        cursor.execute("""
            SELECT COUNT(*) as order_count 
            FROM purchase_orders 
            WHERE supplier_id = %s
        """, (supplier['id'],))
        result = cursor.fetchone()
        supplier['order_count'] = result['order_count'] if result else 0
        
        # Get total purchase amount for this supplier
        cursor.execute("""
            SELECT COALESCE(SUM(total_amount), 0) as total_amount 
            FROM purchase_orders 
            WHERE supplier_id = %s AND status IN ('RECEIVED', 'ORDERED')
        """, (supplier['id'],))
        result = cursor.fetchone()
        supplier['total_amount'] = float(result['total_amount']) if result else 0
        
        # Get last order date
        cursor.execute("""
            SELECT MAX(created_at) as last_order 
            FROM purchase_orders 
            WHERE supplier_id = %s
        """, (supplier['id'],))
        result = cursor.fetchone()
        supplier['last_order'] = result['last_order'] if result else None
    
    cursor.close()
    db.close()
    
    return render_template(
        "pharmacist/suppliers.html",
        suppliers=suppliers,
        pharmacist_name=session.get("pharmacist_name", "Pharmacist")
    )

@pharmacist_bp.route("/api/supplier/<int:supplier_id>")
def get_supplier_api(supplier_id):
    """API endpoint to get supplier details"""
    if "pharmacist_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT * FROM suppliers WHERE id = %s", (supplier_id,))
    supplier = cursor.fetchone()
    
    if not supplier:
        cursor.close()
        db.close()
        return jsonify({"error": "Supplier not found"}), 404
    
    # Get statistics
    cursor.execute("""
        SELECT COUNT(*) as medicine_count 
        FROM pharmacy_inventory 
        WHERE supplier_id = %s AND is_active = TRUE
    """, (supplier_id,))
    result = cursor.fetchone()
    supplier['medicine_count'] = result['medicine_count'] if result else 0
    
    cursor.execute("""
        SELECT COUNT(*) as order_count 
        FROM purchase_orders 
        WHERE supplier_id = %s
    """, (supplier_id,))
    result = cursor.fetchone()
    supplier['order_count'] = result['order_count'] if result else 0
    
    cursor.execute("""
        SELECT COALESCE(SUM(total_amount), 0) as total_amount 
        FROM purchase_orders 
        WHERE supplier_id = %s AND status = 'RECEIVED'
    """, (supplier_id,))
    result = cursor.fetchone()
    supplier['total_amount'] = float(result['total_amount']) if result else 0
    
    cursor.execute("""
        SELECT MAX(created_at) as last_order 
        FROM purchase_orders 
        WHERE supplier_id = %s
    """, (supplier_id,))
    result = cursor.fetchone()
    supplier['last_order'] = result['last_order'] if result else None
    
    cursor.close()
    db.close()
    
    return jsonify(supplier)


@pharmacist_bp.route("/suppliers/update/<int:supplier_id>", methods=["POST"])
def update_supplier(supplier_id):
    """Update supplier details"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    name = request.form.get("name")
    contact_person = request.form.get("contact_person", "")
    email = request.form.get("email", "")
    phone = request.form.get("phone", "")
    address = request.form.get("address", "")
    
    if not name:
        flash("Supplier name is required", "danger")
        return redirect(url_for("pharmacist.manage_suppliers"))
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            UPDATE suppliers 
            SET name = %s, contact_person = %s, email = %s, 
                phone = %s, address = %s, updated_at = NOW()
            WHERE id = %s
        """, (name, contact_person, email, phone, address, supplier_id))
        
        db.commit()
        flash("Supplier updated successfully", "success")
        
    except Exception as e:
        db.rollback()
        flash(f"Error updating supplier: {str(e)}", "danger")
    
    finally:
        cursor.close()
        db.close()
    
    return redirect(url_for("pharmacist.manage_suppliers"))


@pharmacist_bp.route("/suppliers/delete/<int:supplier_id>", methods=["POST"])
def delete_supplier(supplier_id):
    """Delete a supplier"""
    if "pharmacist_id" not in session:
        return jsonify({"success": False, "message": "Unauthorized"}), 401
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if supplier has any inventory
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM pharmacy_inventory 
            WHERE supplier_id = %s
        """, (supplier_id,))
        inventory_count = cursor.fetchone()[0]
        
        if inventory_count > 0:
            return jsonify({
                "success": False, 
                "message": "Cannot delete supplier with existing inventory"
            }), 400
        
        # Check if supplier has any purchase orders
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM purchase_orders 
            WHERE supplier_id = %s
        """, (supplier_id,))
        order_count = cursor.fetchone()[0]
        
        if order_count > 0:
            return jsonify({
                "success": False, 
                "message": "Cannot delete supplier with existing purchase orders"
            }), 400
        
        # Delete supplier
        cursor.execute("DELETE FROM suppliers WHERE id = %s", (supplier_id,))
        db.commit()
        
        # Log activity
        from database.admin.db_admin import log_admin_activity
        log_admin_activity(
            admin_id=session["pharmacist_id"],
            activity_type="DELETE_SUPPLIER",
            description=f"Deleted supplier ID: {supplier_id}"
        )
        
        return jsonify({"success": True, "message": "Supplier deleted successfully"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    
    finally:
        cursor.close()
        db.close()


@pharmacist_bp.route("/suppliers/export")
def export_suppliers():
    """Export suppliers to CSV"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    import csv
    import io
    from datetime import datetime
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            s.*,
            COUNT(DISTINCT pi.id) as medicine_count,
            COUNT(DISTINCT po.id) as order_count,
            COALESCE(SUM(po.total_amount), 0) as total_purchase
        FROM suppliers s
        LEFT JOIN pharmacy_inventory pi ON s.id = pi.supplier_id AND pi.is_active = TRUE
        LEFT JOIN purchase_orders po ON s.id = po.supplier_id
        GROUP BY s.id
        ORDER BY s.name
    """)
    
    suppliers = cursor.fetchall()
    cursor.close()
    db.close()
    
    # Create CSV
    output = io.StringIO()
    fieldnames = ['ID', 'Company Name', 'Contact Person', 'Email', 'Phone', 
                  'Address', 'Medicine Count', 'Order Count', 'Total Purchase', 
                  'Created At', 'Last Updated']
    
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    
    for supplier in suppliers:
        writer.writerow({
            'ID': supplier['id'],
            'Company Name': supplier['name'],
            'Contact Person': supplier.get('contact_person', ''),
            'Email': supplier.get('email', ''),
            'Phone': supplier.get('phone', ''),
            'Address': supplier.get('address', ''),
            'Medicine Count': supplier.get('medicine_count', 0),
            'Order Count': supplier.get('order_count', 0),
            'Total Purchase': supplier.get('total_purchase', 0),
            'Created At': supplier['created_at'].strftime('%Y-%m-%d %H:%M:%S') if supplier.get('created_at') else '',
            'Last Updated': supplier['updated_at'].strftime('%Y-%m-%d %H:%M:%S') if supplier.get('updated_at') else ''
        })
    
    # Log activity
    from database.admin.db_admin import log_admin_activity
    log_admin_activity(
        admin_id=session["pharmacist_id"],
        activity_type="EXPORT_SUPPLIERS",
        description="Exported suppliers list to CSV"
    )
    
    filename = f"suppliers_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )

# ==================== BATCH MANAGEMENT ====================

@pharmacist_bp.route("/inventory/batches")
def view_medicine_batches():
    """View medicine batches with expiry information"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    medicine_name = request.args.get('medicine', '')
    
    batches = []
    if medicine_name:
        from database.pharmacist.db_inventory import get_medicine_batches
        batches = get_medicine_batches(medicine_name)
        print(f"Found {len(batches)} batches for {medicine_name}")  # Debug log
    
    return render_template(
        "pharmacist/medicine_batches.html",
        batches=batches,
        medicine_name=medicine_name
    )

# ==================== PURCHASE ORDERS ====================
@pharmacist_bp.route("/purchase-orders", methods=["GET", "POST"])
def manage_purchase_orders():
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    from datetime import datetime
    now = datetime.now()
    
    if request.method == "POST":
        # Handle form submission
        supplier_id = request.form.get("supplier_id")
        expected_delivery = request.form.get("expected_delivery")
        notes = request.form.get("notes", "")
        
        if not supplier_id:
            flash("Please select a supplier", "danger")
            return redirect(url_for("pharmacist.manage_purchase_orders"))
        
        # Parse items from form
        items = []
        item_count = 0
        
        # Get all form fields
        for key, value in request.form.items():
            if key.startswith('medicine_name_'):
                item_index = key.replace('medicine_name_', '')
                if value.strip():  # Only add if medicine name is not empty
                    quantity = request.form.get(f'quantity_{item_index}', 0, type=int)
                    unit_price = request.form.get(f'unit_price_{item_index}', 0, type=float)
                    
                    if quantity > 0 and unit_price > 0:
                        items.append({
                            'medicine_name': value.strip(),
                            'quantity': quantity,
                            'unit_price': unit_price
                        })
                        item_count += 1
        
        if not items:
            flash("Please add at least one item to the order", "danger")
            return redirect(url_for("pharmacist.manage_purchase_orders"))
        
        # Create purchase order
        from database.pharmacist.db_inventory import create_purchase_order
        success, result = create_purchase_order(
            supplier_id=supplier_id,
            items=items,
            created_by=session["pharmacist_id"],
            expected_delivery=expected_delivery,
            notes=notes
        )
        
        if success:
            flash(f"Purchase order created successfully. Order ID: {result}", "success")
            
            # Log activity
            from database.admin.db_admin import log_admin_activity
            log_admin_activity(
                admin_id=session["pharmacist_id"],
                activity_type="CREATE_PURCHASE_ORDER",
                description=f"Created purchase order #{result}"
            )
        else:
            flash(f"Error creating purchase order: {result}", "danger")
        
        return redirect(url_for("pharmacist.manage_purchase_orders"))
    
    # GET request - display purchase orders
    from database.pharmacist.db_inventory import get_purchase_orders, get_all_suppliers
    from database.pharmacist.db_inventory import get_low_stock_alerts
    
    orders = get_purchase_orders()
    suppliers = get_all_suppliers()
    low_stock_items = get_low_stock_alerts()  # For reorder suggestions
    
    # Get additional statistics for each order
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Initialize stats counters
    pending_count = 0
    ordered_count = 0
    received_count = 0
    cancelled_count = 0
    total_value = 0
    total_orders = len(orders)
    
    for order in orders:
        # Get item count and total amount for each order
        cursor.execute("""
            SELECT COUNT(*) as item_count,
                   COALESCE(SUM(total_price), 0) as total_amount
            FROM purchase_order_items
            WHERE purchase_order_id = %s
        """, (order['id'],))
        result = cursor.fetchone()
        order['item_count'] = result['item_count'] if result else 0
        order['total_amount'] = float(result['total_amount']) if result and result['total_amount'] else 0
        
        # Count orders by status
        status = order.get('status', '').upper()
        if status == 'PENDING':
            pending_count += 1
        elif status == 'ORDERED':
            ordered_count += 1
        elif status == 'RECEIVED':
            received_count += 1
        elif status == 'CANCELLED':
            cancelled_count += 1
        
        # Calculate total value (EXCLUDE cancelled orders)
        if status != 'CANCELLED':
            total_value += order['total_amount']
    
    cursor.close()
    db.close()
    
    # Check for URL parameters for pre-filling
    medicine_name = request.args.get('medicine', '')
    quantity = request.args.get('quantity', 1, type=int)
    supplier_id = request.args.get('supplier', '')
    
    return render_template(
        "pharmacist/purchase_orders.html",
        orders=orders,
        suppliers=suppliers,
        low_stock_items=low_stock_items[:5] if low_stock_items else [],
        medicine_name=medicine_name,
        quantity=quantity,
        supplier_id=supplier_id,
        current_date=now,
        now=now,
        total_orders=total_orders,
        pending_count=pending_count,
        ordered_count=ordered_count,
        received_count=received_count,
        cancelled_count=cancelled_count,
        total_value=total_value
    )

@pharmacist_bp.route("/bills")
def view_bills():
    """View all bills"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    date_from = request.args.get('date_from')
    date_to = request.args.get('date_to')
    status = request.args.get('status')
    
    bills = get_all_bills(date_from, date_to, status)
    todays_sales = get_todays_sales()
    
    return render_template(
        "pharmacist/bills.html",
        bills=bills,
        todays_sales=todays_sales,
        date_from=date_from,
        date_to=date_to,
        status=status
    )

@pharmacist_bp.route("/bills/generate/<int:order_id>", methods=["GET", "POST"])
def generate_bill(order_id):
    """Generate bill for an order"""
    print(f"\n{'='*60}")
    print(f"GENERATE BILL CALLED - Order ID: {order_id}")
    print(f"Method: {request.method}")
    print(f"Headers: {dict(request.headers)}")
    print(f"Is JSON: {request.is_json}")
    print(f"X-Requested-With: {request.headers.get('X-Requested-With')}")
    print(f"{'='*60}\n")
    
    # Check authentication
    if "pharmacist_id" not in session:
        print("User not authenticated")
        if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
            return jsonify({'success': False, 'error': 'Not authenticated'}), 401
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    # IMPORT THE CORRECT FUNCTION
    from database.pharmacist.db_order_management import get_order_details
    order = get_order_details(order_id)
    
    if not order:
        print(f"Order {order_id} not found")
        if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
            return jsonify({'success': False, 'error': 'Order not found'}), 404
        flash("Order not found", "danger")
        return redirect(url_for("pharmacist.view_prescriptions"))
    
    if request.method == "POST":
        # Check if it's an AJAX request
        is_ajax = request.headers.get('X-Requested-With') == 'XMLHttpRequest'
        print(f"Is AJAX: {is_ajax}")
        
        try:
            # Extract form data
            items = []
            
            # Check if we're getting JSON data from AJAX
            if request.is_json:
                print("Processing JSON request")
                data = request.get_json()
                print(f"Received data: {data}")
                
                items = data.get('items', [])
                discount = float(data.get('discount', 0))
                tax_percentage = float(data.get('tax_percentage', 5))
                payment_method = data.get('payment_method', 'Cash')
                insurance_provider = data.get('insurance_provider')
                insurance_claim_number = data.get('insurance_claim_number')
                notes = data.get('notes')
                prescription_id = data.get('prescription_id')
            else:
                print("Processing form request")
                # Get quantities from form (traditional form submission)
                medicine_names = request.form.getlist("medicine_name[]")
                quantities = request.form.getlist("quantity[]")
                prices = request.form.getlist("price[]")
                
                print(f"Medicine names: {medicine_names}")
                print(f"Quantities: {quantities}")
                print(f"Prices: {prices}")
                
                for i in range(len(medicine_names)):
                    if int(quantities[i]) > 0:
                        items.append({
                            'medicine_name': medicine_names[i],
                            'quantity': int(quantities[i]),
                            'unit_price': float(prices[i])
                        })
                
                # Get other billing details
                discount = float(request.form.get("discount", 0))
                tax_percentage = float(request.form.get("tax_percentage", 5))
                payment_method = request.form.get("payment_method", "Cash")
                insurance_provider = request.form.get("insurance_provider")
                insurance_claim_number = request.form.get("insurance_claim_number")
                notes = request.form.get("notes")
                prescription_id = request.form.get("prescription_id")
            
            print(f"Items to bill: {items}")
            print(f"Discount: {discount}, Tax: {tax_percentage}, Payment: {payment_method}")
            print(f"Prescription ID: {prescription_id}")
            
            if not items:
                print("No items selected")
                if is_ajax:
                    return jsonify({
                        'success': False,
                        'error': 'Please select at least one medicine'
                    }), 400
                else:
                    flash("Please select at least one medicine", "warning")
                    return redirect(url_for("pharmacist.generate_bill", order_id=order_id))
            
            # Handle prescription_id - if it's empty string or None, set to None
            if prescription_id in (None, '', 'None', 'null'):
                prescription_id = None
                print("Prescription ID set to None")
            else:
                try:
                    prescription_id = int(prescription_id)
                    print(f"Prescription ID converted to int: {prescription_id}")
                except (ValueError, TypeError):
                    prescription_id = None
                    print("Prescription ID conversion failed, set to None")
            
            # Create bill
            from database.pharmacist.db_billing import create_bill
            print("Calling create_bill function...")
            
            success, bill_id, bill_number = create_bill(
                patient_id=order['patient_id'],
                prescription_id=prescription_id,
                pharmacist_id=session["pharmacist_id"],
                items=items,
                discount=discount,
                tax_percentage=tax_percentage,
                payment_method=payment_method,
                insurance_provider=insurance_provider,
                insurance_claim_number=insurance_claim_number,
                notes=notes
            )
            
            print(f"create_bill result - Success: {success}, Bill ID: {bill_id}, Message: {bill_number}")
            
            if success:
                if is_ajax:
                    # Return JSON response - NO REDIRECT
                    response_data = {
                        'success': True,
                        'message': f'Bill generated successfully! Bill Number: {bill_number}',
                        'bill_id': bill_id,
                        'redirect_url': url_for('pharmacist.view_bill', bill_id=bill_id)
                    }
                    print(f"Sending JSON response: {response_data}")
                    return jsonify(response_data)
                else:
                    flash(f"Bill generated successfully! Bill Number: {bill_number}", "success")
                    return redirect(url_for("pharmacist.view_bill", bill_id=bill_id))
            else:
                if is_ajax:
                    # Return JSON response with error - NO REDIRECT
                    response_data = {
                        'success': False,
                        'error': bill_number  # bill_number contains error message on failure
                    }
                    print(f"Sending JSON error response: {response_data}")
                    return jsonify(response_data), 400
                else:
                    flash(f"Error generating bill: {bill_number}", "danger")
                    return redirect(url_for("pharmacist.generate_bill", order_id=order_id))
                    
        except Exception as e:
            import traceback
            traceback.print_exc()
            print(f"Exception in generate_bill: {str(e)}")
            
            # IMPORTANT: Check for AJAX here too
            if is_ajax:
                # Return JSON response with error - NO REDIRECT
                return jsonify({
                    'success': False,
                    'error': str(e)
                }), 500
            else:
                flash(f"Error generating bill: {str(e)}", "danger")
                return redirect(url_for("pharmacist.generate_bill", order_id=order_id))
    
    # GET request - show the form
    print(f"GET request - rendering template for order {order_id}")
    
    # Get pending orders count for the notification badge
    from database.patient.db_patient import get_db_connection
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medicine_orders 
        WHERE status IN ('Pending', 'Partially_Dispensed')
    """)
    pending_count = cursor.fetchone()['count'] or 0
    cursor.close()
    db.close()
    
    # Get billing configuration
    from database.pharmacist.db_billing import get_billing_config
    billing_config = get_billing_config()
    
    return render_template(
        "pharmacist/generate_bill.html",
        order=order,
        billing_config=billing_config,
        pending_count=pending_count
    )

@pharmacist_bp.route("/debug/bill-table")
def debug_bill_table():
    """Debug route to check pharmacy_bills table structure"""
    try:
        from database.patient.db_patient import get_db_connection
        db = get_db_connection()
        cursor = db.cursor()
        
        # Get table structure
        cursor.execute("DESCRIBE pharmacy_bills")
        columns = cursor.fetchall()
        
        # Get create table statement
        cursor.execute("SHOW CREATE TABLE pharmacy_bills")
        create_table = cursor.fetchone()
        
        cursor.close()
        db.close()
        
        return {
            'columns': columns,
            'create_table': create_table[1] if create_table else None
        }
    except Exception as e:
        return {'error': str(e)}

@pharmacist_bp.route("/bills/<int:bill_id>")
def view_bill(bill_id):
    """View bill details"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    bill = get_bill_details(bill_id)
    
    if not bill:
        flash("Bill not found", "danger")
        return redirect(url_for("pharmacist.view_bills"))
    
    return render_template(
        "pharmacist/view_bill.html",
        bill=bill
    )

@pharmacist_bp.route("/print-bill/<int:bill_id>")
def print_bill_route(bill_id):
    """Print bill"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    bill_data = print_bill(bill_id)
    
    if not bill_data:
        flash("Bill not found", "danger")
        return redirect(url_for("pharmacist.view_bills"))
    
    return render_template(
        "pharmacist/print_bill.html",
        bill=bill_data
    )

@pharmacist_bp.route("/bills/<int:bill_id>/update-payment", methods=["POST"])
def update_bill_payment(bill_id):
    """Update payment status"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    status = request.form.get("status")
    payment_method = request.form.get("payment_method")
    
    if update_payment_status(bill_id, status, payment_method):
        flash("Payment status updated successfully", "success")
    else:
        flash("Error updating payment status", "danger")
    
    return redirect(url_for("pharmacist.view_bill", bill_id=bill_id))

@pharmacist_bp.route("/bills/today")
def todays_bills():
    """View today's bills"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    bills = get_all_bills(date_from=datetime.now().strftime('%Y-%m-%d'))
    todays_sales = get_todays_sales()
    
    return render_template(
        "pharmacist/bills.html",
        bills=bills,
        todays_sales=todays_sales,
        date_from=datetime.now().strftime('%Y-%m-%d'),
        show_today_only=True
    )

@pharmacist_bp.route("/orders")
def order_management():
    """Manage and view orders"""
    print(f"\n{'='*50}")
    print(f"ORDER MANAGEMENT ROUTE CALLED")
    print(f"{'='*50}")
    
    if "pharmacist_id" not in session:
        print("No pharmacist_id in session, redirecting to login")
        flash("Please login to continue", "warning")
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    pharmacist_id = session["pharmacist_id"]
    print(f"Pharmacist ID: {pharmacist_id}")
    
    # Get filter parameters
    status = request.args.get('status')
    order_type = request.args.get('order_type')
    search = request.args.get('search')
    
    print(f"Filters - Status: {status}, Type: {order_type}, Search: {search}")
    
    # Get orders with details
    from database.pharmacist.db_order_management import get_orders_for_dispensing
    orders = get_orders_for_dispensing(status, order_type)
    print(f"Found {len(orders)} orders from database")
    
    # Calculate counts for stats
    pending_count = len([o for o in orders if o['status'] == 'Pending'])
    partial_count = len([o for o in orders if o['status'] == 'Partially_Dispensed'])
    dispensed_count = len([o for o in orders if o['status'] == 'Dispensed'])
    cancelled_count = len([o for o in orders if o['status'] == 'Cancelled'])
    
    # Get today's dispensed count
    from datetime import datetime, date
    today = date.today()
    dispensed_today_count = len([o for o in orders if o['status'] == 'Dispensed' and 
                                 o.get('ordered_at') and 
                                 o['ordered_at'].date() == today])
    
    total_orders_count = len(orders)
    
    # Filter by search if provided
    if search:
        search_lower = search.lower()
        orders = [o for o in orders if search_lower in o.get('patient_name', '').lower()]
        print(f"After search filter: {len(orders)} orders")
    
    # Get order statistics for charts (if needed)
    from database.pharmacist.db_order_management import get_order_statistics
    order_stats = get_order_statistics()
    
    return render_template(
        "pharmacist/order_management.html",
        orders=orders,
        pending_count=pending_count,
        partial_count=partial_count,
        dispensed_today_count=dispensed_today_count,
        total_orders_count=total_orders_count,
        status=status,
        order_type=order_type,
        search=search,
        order_stats=order_stats
    )

@pharmacist_bp.route("/orders/create", methods=["GET", "POST"])
def create_order():
    """Create a new order"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    if request.method == "POST":
        patient_id = request.form.get("patient_id")
        order_type = request.form.get("order_type", "Prescription")
        prescription_id = request.form.get("prescription_id")
        urgency = request.form.get("urgency", "Normal")
        notes = request.form.get("notes")
        
        # Get medicine data from form
        medicine_names = request.form.getlist("medicine_name[]")
        quantities = request.form.getlist("quantity[]")
        instructions = request.form.getlist("instructions[]")
        
        # Create the order
        success, order_id, message = create_new_order(
            patient_id=patient_id,
            pharmacist_id=session["pharmacist_id"],
            order_type=order_type,
            prescription_id=prescription_id if prescription_id else None,
            urgency=urgency,
            notes=notes
        )
        
        if success:
            # Add items to order
            items = []
            for i in range(len(medicine_names)):
                if medicine_names[i].strip():
                    items.append({
                        'medicine_name': medicine_names[i],
                        'quantity': int(quantities[i]),
                        'dosage_instructions': instructions[i] if i < len(instructions) else ''
                    })
            
            if items:
                item_success, item_message = add_order_items(order_id, items)
                if not item_success:
                    flash(f"Order created but items failed: {item_message}", "warning")
                else:
                    flash(f"Order created successfully with items!", "success")
            else:
                flash("Order created but no items were added!", "warning")
            
            return redirect(url_for("pharmacist.view_order", order_id=order_id))
        else:
            flash(f"Error creating order: {message}", "danger")
    
    # Get patients for dropdown
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT id, name, phone FROM patients ORDER BY name")
    patients = cursor.fetchall()
    
    # Calculate pending orders count for the notification badge
    cursor.execute("""
        SELECT COUNT(*) as count 
        FROM medicine_orders 
        WHERE status IN ('Pending', 'Partially_Dispensed')
    """)
    pending_count = cursor.fetchone()['count'] or 0
    
    cursor.close()
    db.close()
    
    return render_template(
        "pharmacist/create_order.html",
        patients=patients,
        pending_count=pending_count  # Add this line
    )

@pharmacist_bp.route("/purchase-order/<int:order_id>/cancel", methods=["POST"])
def cancel_purchase_order(order_id):
    """Cancel a purchase order"""
    if "pharmacist_id" not in session:
        return jsonify({"success": False, "message": "Unauthorized"}), 401
    
    data = request.get_json()
    reason = data.get('reason', 'No reason provided')
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Check if order exists and can be cancelled
        cursor.execute("""
            SELECT status, total_amount FROM purchase_orders WHERE id = %s
        """, (order_id,))
        
        order = cursor.fetchone()
        if not order:
            return jsonify({"success": False, "message": "Order not found"}), 404
        
        # Only allow cancellation of DRAFT or PENDING orders
        if order['status'] not in ['DRAFT', 'PENDING']:
            return jsonify({
                "success": False, 
                "message": f"Cannot cancel order with status '{order['status']}'"
            }), 400
        
        # Update order status to CANCELLED
        cursor.execute("""
            UPDATE purchase_orders 
            SET status = 'CANCELLED', 
                notes = CONCAT(IFNULL(notes, ''), '\nCancelled: ', %s)
            WHERE id = %s
        """, (reason, order_id))
        
        db.commit()
        
        # Get updated totals for all orders (EXCLUDING CANCELLED)
        cursor.execute("""
            SELECT 
                COUNT(*) as total_orders,
                SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) as pending_count,
                SUM(CASE WHEN status = 'ORDERED' THEN 1 ELSE 0 END) as ordered_count,
                SUM(CASE WHEN status = 'RECEIVED' THEN 1 ELSE 0 END) as received_count,
                COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN total_amount ELSE 0 END), 0) as total_value
            FROM purchase_orders
        """)
        stats = cursor.fetchone()
        
        # Log activity
        from database.admin.db_admin import log_admin_activity
        log_admin_activity(
            admin_id=session["pharmacist_id"],
            activity_type="CANCEL_PURCHASE_ORDER",
            description=f"Cancelled purchase order #{order_id}. Reason: {reason}"
        )
        
        return jsonify({
            "success": True, 
            "message": "Order cancelled successfully",
            "stats": {
                "total_orders": stats['total_orders'],
                "pending_count": stats['pending_count'],
                "ordered_count": stats['ordered_count'],
                "received_count": stats['received_count'],
                "total_value": float(stats['total_value']) if stats['total_value'] else 0
            },
            "order_id": order_id
        })
        
    except Exception as e:
        db.rollback()
        print(f"Error cancelling order: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cursor.close()
        db.close()

@pharmacist_bp.route("/orders/<int:order_id>")
def view_order(order_id):
    """View order details"""
    print(f"\n{'='*50}")
    print(f"VIEW ORDER ROUTE CALLED for order_id: {order_id}")
    print(f"{'='*50}")
    
    if "pharmacist_id" not in session:
        print("No pharmacist_id in session")
        flash("Please login to continue", "warning")
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    try:
        print(f"Calling get_order_details({order_id})...")
        order = get_order_details(order_id)
        
        if not order:
            print(f"Order {order_id} not found")
            flash("Order not found", "danger")
            return redirect(url_for("pharmacist.order_management"))
        
        # Get pending orders count for the notification badge
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM medicine_orders 
            WHERE status IN ('Pending', 'Partially_Dispensed')
        """)
        pending_count = cursor.fetchone()['count'] or 0
        cursor.close()
        db.close()
        
        print(f"Order found - Rendering template with pending_count: {pending_count}")
        return render_template(
            "pharmacist/view_order.html",
            order=order,
            pending_count=pending_count  # Add this line
        )
        
    except Exception as e:
        print(f"Error in view_order: {e}")
        import traceback
        traceback.print_exc()
        flash(f"Error viewing order: {str(e)}", "danger")
        return redirect(url_for("pharmacist.order_management"))

@pharmacist_bp.route("/orders/<int:order_id>/dispense")
def dispense_order(order_id):
    """Show dispense form for an order"""
    print(f"\n{'='*50}")
    print(f"DISPENSE ORDER ROUTE CALLED for order_id: {order_id}")
    print(f"{'='*50}")
    
    if "pharmacist_id" not in session:
        print("No pharmacist_id in session")
        flash("Please login to continue", "warning")
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    try:
        # Get order details - using the correct function from db_order_management
        print(f"Calling get_order_details({order_id})...")
        order = get_order_details(order_id)
        
        if not order:
            print(f"Order {order_id} not found")
            flash("Order not found", "danger")
            return redirect(url_for("pharmacist.order_management"))
        
        print(f"Order found - Type: {order.get('order_type')}, Status: {order.get('status')}")
        
        # Check if order can be dispensed
        if order['status'] in ['Dispensed', 'Cancelled']:
            print(f"Order {order_id} cannot be dispensed (status: {order['status']})")
            flash(f"This order has been {order['status'].lower()} and cannot be dispensed", "warning")
            return redirect(url_for("pharmacist.view_order", order_id=order_id))
        
        # Check if order has items
        if not order.get('items') or len(order['items']) == 0:
            print(f"Order {order_id} has no items")
            flash("This order has no items to dispense", "warning")
            return redirect(url_for("pharmacist.order_management"))
        
        print(f"Processing {len(order['items'])} items for dispensing")
        
        # Get pending orders count for the notification badge
        from database.patient.db_patient import get_db_connection
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM medicine_orders 
            WHERE status IN ('Pending', 'Partially_Dispensed')
        """)
        pending_count = cursor.fetchone()['count'] or 0
        cursor.close()
        db.close()
        
        # Get available batches for each medicine that needs dispensing
        for item in order['items']:
            remaining = item['quantity'] - item['dispensed_quantity']
            print(f"Item: {item['medicine_name']}, Ordered: {item['quantity']}, Dispensed: {item['dispensed_quantity']}, Remaining: {remaining}")
            
            if remaining > 0:
                # Get available batches for this medicine
                from database.pharmacist.db_order_management import get_available_inventory_for_medicine
                item['available_batches'] = get_available_inventory_for_medicine(item['medicine_name'])
                print(f"Found {len(item['available_batches'])} batches for {item['medicine_name']}")
            else:
                item['available_batches'] = []
        
        return render_template(
            "pharmacist/dispense_order.html",
            order=order,
            pending_count=pending_count  # Add this line
        )
        
    except Exception as e:
        print(f"Error in dispense_order: {e}")
        import traceback
        traceback.print_exc()
        flash(f"An error occurred: {str(e)}", "danger")
        return redirect(url_for("pharmacist.order_management"))

@pharmacist_bp.route("/orders/<int:order_id>/dispense", methods=["POST"])
def process_dispense_route(order_id):
    """Process medicine dispensing"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    print(f"\n{'='*50}")
    print(f"PROCESS DISPENSE ROUTE CALLED for order_id: {order_id}")
    print(f"{'='*50}")
    
    # Process dispense
    dispensed_items = []
    
    for key, value in request.form.items():
        if key.startswith("quantity_") and int(value) > 0:
            item_id = int(key.replace("quantity_", ""))
            batch = request.form.get(f"batch_{item_id}")
            
            dispensed_items.append({
                'order_item_id': item_id,
                'quantity': int(value),
                'batch_number': batch if batch else None,
                'notes': request.form.get("notes", "")
            })
    
    if not dispensed_items:
        flash("Please specify quantities to dispense", "warning")
        return redirect(url_for("pharmacist.dispense_order", order_id=order_id))
    
    print(f"Dispensed items: {dispensed_items}")
    
    # Import the function here to avoid circular imports
    from database.pharmacist.db_order_management import process_dispense
    
    success, message = process_dispense(
        order_id=order_id,
        pharmacist_id=session["pharmacist_id"],
        dispensed_items=dispensed_items
    )
    
    if success:
        flash(message, "success")
    else:
        flash(f"Error: {message}", "danger")
    
    return redirect(url_for("pharmacist.view_order", order_id=order_id))

@pharmacist_bp.route("/search-medicines")
def search_medicines():
    """AJAX endpoint for medicine search"""
    if "pharmacist_id" not in session:
        return jsonify([])
    
    query = request.args.get('q', '')
    
    if len(query) < 2:
        return jsonify([])
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute("""
            SELECT 
                id,
                medicine_name,
                quantity,
                price,
                batch_number,
                expiry_date,
                manufacturer,
                low_stock_threshold,
                CASE 
                    WHEN quantity <= low_stock_threshold THEN 'low'
                    WHEN expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 'expiring'
                    ELSE 'normal'
                END as status
            FROM pharmacy_inventory
            WHERE LOWER(medicine_name) LIKE LOWER(%s)
            AND quantity > 0
            AND (expiry_date >= CURDATE() OR expiry_date IS NULL)
            ORDER BY 
                CASE 
                    WHEN quantity <= low_stock_threshold THEN 1
                    ELSE 2
                END,
                medicine_name
            LIMIT 10
        """, (f"%{query}%",))
        
        medicines = cursor.fetchall()
        
        # Format dates for JSON
        for med in medicines:
            if med['expiry_date']:
                med['expiry_date'] = med['expiry_date'].strftime('%Y-%m-%d')
        
        return jsonify(medicines)
        
    except Exception as e:
        print(f"Error searching medicines: {e}")
        return jsonify([])
    finally:
        cursor.close()
        db.close()

@pharmacist_bp.route("/orders/<int:order_id>/update-urgency", methods=["POST"])
def update_order_urgency_route(order_id):
    """Update order urgency"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    urgency = request.form.get("urgency")
    
    success, message = update_order_urgency(order_id, urgency)
    
    if success:
        flash(message, "success")
    else:
        flash(message, "danger")
    
    return redirect(url_for("pharmacist.view_order", order_id=order_id))

@pharmacist_bp.route("/orders/<int:order_id>/cancel", methods=["POST"])
def cancel_order_route(order_id):
    """Cancel an order"""
    if "pharmacist_id" not in session:
        return redirect(url_for("pharmacist.pharmacist_login"))
    
    reason = request.form.get("reason", "No reason provided")
    
    success, message = cancel_order(order_id, reason)
    
    if success:
        flash(message, "success")
    else:
        flash(message, "danger")
    
    return redirect(url_for("pharmacist.order_management"))

@pharmacist_bp.route("/debug-inventory/<medicine_name>")
def debug_inventory(medicine_name):
    """Debug route to check inventory for a medicine"""
    if "pharmacist_id" not in session:
        return "Not logged in"
    
    from database.patient.db_patient import get_db_connection
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    output = []
    output.append(f"<h2>Inventory Check for: {medicine_name}</h2>")
    
    # Check pharmacy_inventory
    cursor.execute("""
        SELECT * FROM pharmacy_inventory 
        WHERE LOWER(medicine_name) LIKE LOWER(%s)
    """, (f'%{medicine_name}%',))
    
    inventory_items = cursor.fetchall()
    output.append(f"<h3>pharmacy_inventory results ({len(inventory_items)}):</h3>")
    for item in inventory_items:
        output.append(f"<pre>{item}</pre>")
    
    # Check order_items for order 14
    cursor.execute("""
        SELECT oi.*, pi.quantity as inventory_quantity
        FROM order_items oi
        LEFT JOIN pharmacy_inventory pi ON LOWER(oi.medicine_name) = LOWER(pi.medicine_name)
        WHERE oi.order_id = 14
    """)
    
    order_items = cursor.fetchall()
    output.append(f"<h3>order_items for order 14:</h3>")
    for item in order_items:
        output.append(f"<pre>{item}</pre>")
    
    cursor.close()
    db.close()
    
    return "<br>".join(output)

@pharmacist_bp.route("/api/sales-data")
def sales_data_api():
    """API endpoint to get sales data for charts"""
    if "pharmacist_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    
    days = request.args.get('days', 7, type=int)
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            DATE(created_at) as date,
            COALESCE(SUM(final_amount), 0) as total
        FROM pharmacy_bills 
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL %s DAY)
        AND payment_status = 'Paid'
        GROUP BY DATE(created_at)
        ORDER BY date
    """, (days,))
    
    sales_data = cursor.fetchall()
    cursor.close()
    db.close()
    
    from datetime import datetime, timedelta
    sales_by_date = {row['date'].strftime('%Y-%m-%d'): float(row['total']) for row in sales_data}
    
    labels = []
    values = []
    today = datetime.now()
    
    for i in range(days - 1, -1, -1):
        date = (today - timedelta(days=i)).strftime('%Y-%m-%d')
        labels.append(date)
        values.append(sales_by_date.get(date, 0))
    
    return jsonify({'labels': labels, 'values': values})

@pharmacist_bp.route("/api/supplier/<int:supplier_id>/last-order")
def get_supplier_last_order(supplier_id):
    """API endpoint to get supplier's last order date"""
    if "pharmacist_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT MAX(created_at) as last_order
        FROM purchase_orders
        WHERE supplier_id = %s
    """, (supplier_id,))
    
    result = cursor.fetchone()
    cursor.close()
    db.close()
    
    if result and result['last_order']:
        from datetime import datetime
        days_ago = (datetime.now() - result['last_order']).days
        if days_ago == 0:
            last_order = "Today"
        elif days_ago == 1:
            last_order = "Yesterday"
        elif days_ago < 7:
            last_order = f"{days_ago} days ago"
        elif days_ago < 30:
            weeks = days_ago // 7
            last_order = f"{weeks} week{'s' if weeks > 1 else ''} ago"
        elif days_ago < 365:
            months = days_ago // 30
            last_order = f"{months} month{'s' if months > 1 else ''} ago"
        else:
            years = days_ago // 365
            last_order = f"{years} year{'s' if years > 1 else ''} ago"
    else:
        last_order = "Never"
    
    return jsonify({"last_order": last_order})
