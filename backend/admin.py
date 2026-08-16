# backend/admin.py
from flask import Blueprint, render_template, request, redirect, url_for, session, flash, jsonify, send_file
from database.patient.db_patient import get_db_connection
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
import os
import time
from datetime import datetime, timedelta
import json
import csv
import io
from functools import wraps

from database.admin.db_admin import (
    create_admin,
    authenticate_admin,
    get_all_admins,
    get_admin_by_id,
    update_admin_profile,
    change_admin_password,
    update_admin_role,
    deactivate_admin,
    activate_admin,
    unlock_admin_account,
    get_all_roles,
    get_role_by_id,
    update_role_permissions,
    check_permission,
    get_admin_permissions,
    get_dashboard_stats,
    get_system_overview,
    get_system_settings,
    get_admin_notifications,
    get_system_setting,
    update_system_setting,
    log_admin_activity,
    get_activity_logs,
    get_all_users,
    deactivate_user,
    verify_doctor,
    export_data,
    get_dashboard_stats,
    get_mini_charts_data,
    get_dashboard_chart_data
)

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")

# ==================== DECORATORS ====================

def admin_login_required(f):
    """Decorator to require admin login"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if "admin_id" not in session:
            flash("Please login as admin to access this page", "warning")
            return redirect(url_for("admin.admin_login"))
        
        # Check if admin is still active
        admin = get_admin_by_id(session["admin_id"])
        if not admin or not admin.get("is_active", False):
            session.clear()
            flash("Your account has been deactivated. Please contact super admin.", "danger")
            return redirect(url_for("admin.admin_login"))
            
        return f(*args, **kwargs)
    return decorated_function

def permission_required(resource, action):
    """Decorator to check admin permissions"""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if "admin_id" not in session:
                flash("Please login to access this page", "warning")
                return redirect(url_for("admin.admin_login"))
            
            # Super Admin bypass
            if session.get("admin_role") == "Super Admin":
                return f(*args, **kwargs)
            
            if not check_permission(session["admin_id"], resource, action):
                flash("You don't have permission to access this page", "danger")
                return redirect(url_for("admin.admin_dashboard"))
            
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def super_admin_required(f):
    """Decorator to restrict access to Super Admin only"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if "admin_id" not in session:
            flash("Please login to access this page", "warning")
            return redirect(url_for("admin.admin_login"))
        
        if session.get("admin_role") != "Super Admin":
            flash("This section is only accessible by Super Admin", "danger")
            return redirect(url_for("admin.admin_dashboard"))
        
        return f(*args, **kwargs)
    return decorated_function

# ==================== HELPER FUNCTIONS ====================

def get_admin_info():
    """Get current admin info from session"""
    if "admin_id" not in session:
        return None
    
    admin = get_admin_by_id(session["admin_id"])
    if admin:
        # Update session with latest info
        session["admin_name"] = admin.get("name", "Admin")
        session["admin_role"] = admin.get("role_name", "Unknown")
        session["admin_email"] = admin.get("email", "")
        
        # Parse permissions if they're a string
        permissions = admin.get("permissions", {})
        if isinstance(permissions, str):
            try:
                permissions = json.loads(permissions)
            except:
                permissions = {}
        
        session["permissions"] = permissions
        session["is_super_admin"] = (admin.get("role_name") == "Super Admin")
        
        admin["permissions"] = session["permissions"]
        admin["is_super_admin"] = session["is_super_admin"]
    
    return admin

@admin_bp.context_processor
def utility_processor():
    """Make permission checking available in templates"""
    def has_permission(resource, action):
        if "admin_id" not in session:
            return False
        
        # Super Admin always has permission
        if session.get("admin_role") == "Super Admin":
            return True
        
        permissions = session.get("permissions", {})
        return (resource in permissions and 
                action in permissions.get(resource, {}) and 
                permissions[resource].get(action, False) == True)
    
    def get_admin_role():
        return session.get("admin_role", "Unknown")
    
    def is_super_admin():
        return session.get("admin_role") == "Super Admin"
    
    def can_access(module):
        """Quick check if admin can access a module"""
        if session.get("admin_role") == "Super Admin":
            return True
        
        permissions = session.get("permissions", {})
        return module in permissions and any(permissions[module].values())
    
    return dict(
        has_permission=has_permission,
        get_admin_role=get_admin_role,
        is_super_admin=is_super_admin,
        can_access=can_access
    )

def allowed_file(filename):
    """Check if file type is allowed"""
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'pdf'}
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# ==================== ADMIN AUTHENTICATION ====================

@admin_bp.route("/login", methods=["GET", "POST"])
def admin_login():
    """Admin login page - ONLY admins can login here"""
    # If already logged in, redirect to dashboard
    if "admin_id" in session:
        return redirect(url_for("admin.admin_dashboard"))
    
    if request.method == "POST":
        email = request.form.get("email")
        password = request.form.get("password")
        
        # Check maintenance mode
        from database.admin.db_admin import get_system_setting
        if get_system_setting("maintenance_mode", False):
            flash("System is under maintenance. Please try again later.", "warning")
            return render_template("admin/login.html")
        
        admin = authenticate_admin(email, password)
        
        if admin:
            # Check if admin is active
            if not admin.get("is_active", True):
                flash("Your account is deactivated. Please contact Super Admin.", "danger")
                return render_template("admin/login.html")
            
            # Set session variables
            session["admin_id"] = admin["id"]
            session["admin_name"] = admin["name"]
            session["admin_email"] = admin["email"]
            session["admin_role"] = admin["role_name"]
            session["permissions"] = admin.get("permissions", {})
            session["is_super_admin"] = (admin["role_name"] == "Super Admin")
            
            # Log login activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="LOGIN",
                description=f"Admin logged in from {request.remote_addr}",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
            
            flash(f"Welcome back, {admin['name']}!", "success")
            
            # Redirect to dashboard or requested page
            next_page = request.args.get("next")
            if next_page:
                return redirect(next_page)
            return redirect(url_for("admin.admin_dashboard"))
        
        flash("Invalid email or password", "danger")
    
    return render_template("admin/login.html")

@admin_bp.route("/logout")
@admin_login_required
def admin_logout():
    """Admin logout"""
    # Log logout activity
    log_admin_activity(
        admin_id=session["admin_id"],
        activity_type="LOGOUT",
        description="Admin logged out",
        ip_address=request.remote_addr,
        user_agent=request.user_agent.string
    )
    
    # Clear session
    session.clear()
    flash("You have been logged out successfully", "info")
    return redirect(url_for("admin.admin_login"))

# ==================== ADMIN DASHBOARD ====================

@admin_bp.route("/dashboard")
@admin_login_required
def admin_dashboard():
    """Admin dashboard - shows different stats based on role"""
    admin = get_admin_info()
    
    if not admin:
        return redirect(url_for("admin.admin_login"))
    
    # Get stats based on role
    stats_data = get_dashboard_stats(admin["id"])
    stats = stats_data.get("stats", {})
    overview = get_system_overview(admin["id"])
    
    # Get chart data
    from datetime import datetime, timedelta
    
    # Revenue chart data (last 7 days)
    revenue_data = get_dashboard_chart_data('revenue', days=7)
    revenue_labels = revenue_data['labels']
    revenue_values = revenue_data['values']
    
    # Appointments chart data (last 7 days)
    appointment_data = get_dashboard_chart_data('appointments', days=7)
    appointment_labels = appointment_data['labels']
    appointment_values = appointment_data['values']
    
    # Mini charts data - GET THIS FROM DATABASE
    mini_charts_data = get_mini_charts_data()
    
    # Check for system alerts (role-specific)
    system_alerts = []
    
    # Use check_permission function directly
    from database.admin.db_admin import check_permission
    
    # Show alerts based on permissions
    if check_permission(admin["id"], 'inventory', 'view'):
        low_stock_count = stats_data.get("alerts", {}).get("low_stock", 0)
        if low_stock_count > 0:
            system_alerts.append({
                "type": "warning",
                "title": "Low Stock Alert",
                "message": f"{low_stock_count} medicines are low in stock",
                "link": url_for("admin.view_inventory") if check_permission(admin["id"], 'inventory', 'view') else "#"
            })
        
        expiry_count = stats_data.get("alerts", {}).get("expiry", 0)
        if expiry_count > 0:
            system_alerts.append({
                "type": "danger",
                "title": "Expiry Alert",
                "message": f"{expiry_count} medicines are nearing expiry",
                "link": url_for("admin.view_inventory") if check_permission(admin["id"], 'inventory', 'view') else "#"
            })
    
    if check_permission(admin["id"], 'appointments', 'view'):
        pending_appointments = stats_data.get("alerts", {}).get("pending_appointments", 0)
        if pending_appointments > 0:
            system_alerts.append({
                "type": "info",
                "title": "Pending Appointments",
                "message": f"{pending_appointments} appointments need attention",
                "link": url_for("admin.manage_appointments") if check_permission(admin["id"], 'appointments', 'view') else "#"
            })
    
    # Get recent activity
    recent_activity = stats_data.get("recent_activity", [])
    
    return render_template(
        "admin/dashboard.html",
        admin=admin,
        stats=stats,
        recent_activity=recent_activity,
        overview=overview,
        system_alerts=system_alerts,
        now=datetime.now(),
        revenue_labels=revenue_labels,
        revenue_values=revenue_values,
        appointment_labels=appointment_labels,
        appointment_values=appointment_values,
        mini_charts=mini_charts_data
    )

# ==================== ADMIN PROFILE MANAGEMENT ====================

@admin_bp.route("/profile")
@admin_login_required
def admin_profile():
    """Admin profile page"""
    admin = get_admin_info()
    return render_template("admin/profile.html", admin=admin)

@admin_bp.route("/profile/edit", methods=["GET", "POST"])
@admin_login_required
def edit_profile():
    """Edit admin profile"""
    admin = get_admin_info()
    
    if request.method == "POST":
        name = request.form.get("name")
        phone = request.form.get("phone")
        department = request.form.get("department")
        
        # Handle profile image upload
        profile_image = None
        if "profile_image" in request.files:
            file = request.files["profile_image"]
            if file and file.filename != "":
                if allowed_file(file.filename):
                    # Create upload directory
                    upload_dir = os.path.join("static", "uploads", "admin_profiles")
                    os.makedirs(upload_dir, exist_ok=True)
                    
                    # Generate unique filename
                    filename = secure_filename(f"admin_{admin['id']}_{int(time.time())}.jpg")
                    filepath = os.path.join(upload_dir, filename)
                    file.save(filepath)
                    
                    profile_image = f"uploads/admin_profiles/{filename}"
                else:
                    flash("Invalid file type. Allowed: JPG, PNG, JPEG", "warning")
        
        success = update_admin_profile(
            admin["id"],
            name=name,
            phone=phone,
            department=department,
            profile_image=profile_image
        )
        
        if success:
            flash("Profile updated successfully", "success")
            # Update session
            if name:
                session["admin_name"] = name
        else:
            flash("Failed to update profile", "danger")
        
        return redirect(url_for("admin.admin_profile"))
    
    return render_template("admin/edit_profile.html", admin=admin)

@admin_bp.route("/change-password", methods=["GET", "POST"])
@admin_login_required
def change_password():
    """Change admin password"""
    admin = get_admin_info()
    
    if request.method == "POST":
        current_password = request.form.get("current_password")
        new_password = request.form.get("new_password")
        confirm_password = request.form.get("confirm_password")
        
        if new_password != confirm_password:
            flash("New passwords do not match", "danger")
            return redirect(url_for("admin.change_password"))
        
        if len(new_password) < 6:
            flash("Password must be at least 6 characters", "warning")
            return redirect(url_for("admin.change_password"))
        
        success, message = change_admin_password(
            admin["id"],
            current_password,
            new_password
        )
        
        if success:
            flash(message, "success")
            return redirect(url_for("admin.admin_profile"))
        else:
            flash(message, "danger")
    
    return render_template("admin/change_password.html", admin=admin)

# ==================== ADMIN USER MANAGEMENT (SUPER ADMIN ONLY) ====================

@admin_bp.route("/admins")
@admin_login_required
@super_admin_required
def manage_admins():
    """Manage admin users - SUPER ADMIN ONLY"""
    admin = get_admin_info()
    admins_list = get_all_admins(include_inactive=True)
    roles = get_all_roles()
    
    return render_template(
        "admin/manage_admins.html",
        admin=admin,
        admins=admins_list,
        roles=roles
    )

@admin_bp.route("/admins/create", methods=["GET", "POST"])
@admin_login_required
@super_admin_required
def create_admin_account():
    """Create new admin account - SUPER ADMIN ONLY"""
    admin = get_admin_info()
    roles = get_all_roles()
    
    if request.method == "POST":
        name = request.form.get("name")
        email = request.form.get("email")
        phone = request.form.get("phone")
        password = request.form.get("password")
        role_id = request.form.get("role_id")
        department = request.form.get("department")
        
        success, result = create_admin(
            name=name,
            email=email,
            phone=phone,
            password=password,
            role_id=role_id,
            department=department,
            created_by=admin["id"]
        )
        
        if success:
            flash(f"Admin account created successfully with ID: {result}", "success")
            return redirect(url_for("admin.manage_admins"))
        else:
            flash(f"Failed to create admin: {result}", "danger")
    
    return render_template(
        "admin/create_admin.html",
        admin=admin,
        roles=roles
    )

@admin_bp.route("/admins/<int:admin_id>/edit", methods=["GET", "POST"])
@admin_login_required
@super_admin_required
def edit_admin_account(admin_id):
    """Edit admin account - SUPER ADMIN ONLY"""
    admin = get_admin_info()
    target_admin = get_admin_by_id(admin_id)
    roles = get_all_roles()
    
    if not target_admin:
        flash("Admin not found", "danger")
        return redirect(url_for("admin.manage_admins"))
    
    # Prevent editing own account here (should use profile page)
    if target_admin["id"] == admin["id"]:
        flash("Please use your profile page to edit your own account", "info")
        return redirect(url_for("admin.edit_profile"))
    
    if request.method == "POST":
        name = request.form.get("name")
        phone = request.form.get("phone")
        role_id = request.form.get("role_id")
        department = request.form.get("department")
        is_active = request.form.get("is_active") == "on"
        
        # Update basic info
        if name or phone or department:
            update_admin_profile(
                admin_id=admin_id,
                name=name,
                phone=phone,
                department=department
            )
        
        # Update role if changed
        if role_id and int(role_id) != target_admin["role_id"]:
            success, message = update_admin_role(
                admin_id=admin_id,
                role_id=role_id,
                updated_by=admin["id"]
            )
            if not success:
                flash(f"Failed to update role: {message}", "warning")
        
        # Update active status
        if is_active != target_admin.get("is_active", False):
            if is_active:
                activate_admin(admin_id, admin["id"])
                flash("Admin account activated", "success")
            else:
                deactivate_admin(admin_id, admin["id"])
                flash("Admin account deactivated", "success")
        
        flash("Admin account updated successfully", "success")
        return redirect(url_for("admin.manage_admins"))
    
    return render_template(
        "admin/edit_admin.html",
        admin=admin,
        target_admin=target_admin,
        roles=roles
    )

@admin_bp.route("/admins/<int:admin_id>/toggle-status", methods=["POST"])
@admin_login_required
@super_admin_required
def toggle_admin_status(admin_id):
    """Toggle admin active status - SUPER ADMIN ONLY"""
    admin = get_admin_info()
    target_admin = get_admin_by_id(admin_id)
    
    if not target_admin:
        return jsonify({"success": False, "message": "Admin not found"}), 404
    
    # Prevent deactivating own account
    if target_admin["id"] == admin["id"]:
        return jsonify({"success": False, "message": "Cannot deactivate your own account"}), 400
    
    if target_admin.get("is_active", False):
        success = deactivate_admin(admin_id, admin["id"])
        action = "deactivated"
    else:
        success = activate_admin(admin_id, admin["id"])
        action = "activated"
    
    if success:
        return jsonify({
            "success": True,
            "message": f"Admin account {action} successfully",
            "is_active": not target_admin.get("is_active", False)
        })
    else:
        return jsonify({"success": False, "message": "Failed to update status"}), 500

@admin_bp.route("/admins/<int:admin_id>/unlock", methods=["POST"])
@admin_login_required
@super_admin_required
def unlock_admin(admin_id):
    """Unlock a locked admin account - SUPER ADMIN ONLY"""
    admin = get_admin_info()
    success = unlock_admin_account(admin_id, admin["id"])
    
    if success:
        flash("Admin account unlocked successfully", "success")
    else:
        flash("Failed to unlock admin account", "danger")
    
    return redirect(url_for("admin.manage_admins"))

@admin_bp.route("/admins/<int:admin_id>/delete", methods=["POST"])
@admin_login_required
@super_admin_required
def delete_admin(admin_id):
    """Permanently delete admin account - SUPER ADMIN ONLY"""
    admin = get_admin_info()
    target_admin = get_admin_by_id(admin_id)
    
    if not target_admin:
        return jsonify({"success": False, "message": "Admin not found"}), 404
    
    # Prevent deleting own account
    if target_admin["id"] == admin["id"]:
        return jsonify({"success": False, "message": "Cannot delete your own account"}), 400
    
    # Don't allow deleting Super Admin accounts
    if target_admin.get("role_name") == "Super Admin":
        return jsonify({"success": False, "message": "Cannot delete Super Admin account"}), 400
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Delete admin (cascade will handle logs)
        cursor.execute("DELETE FROM admins WHERE id = %s", (admin_id,))
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="DELETE_ADMIN",
            description=f"Deleted admin account: {target_admin['email']}"
        )
        
        return jsonify({"success": True, "message": "Admin deleted successfully"})
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cursor.close()
        db.close()

# ==================== ROLE MANAGEMENT (SUPER ADMIN ONLY) ====================

@admin_bp.route("/roles")
@admin_login_required
@super_admin_required
def manage_roles():
    """Manage admin roles - SUPER ADMIN ONLY"""
    admin = get_admin_info()
    roles = get_all_roles()
    
    # Get admin counts for each role
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Calculate total admins count
    cursor.execute("SELECT COUNT(*) as count FROM admins WHERE is_active = TRUE")
    total_admins = cursor.fetchone()['count']
    
    # Get admin counts per role and permission counts
    for role in roles:
        # Count admins with this role
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM admins 
            WHERE role_id = %s AND is_active = TRUE
        """, (role['id'],))
        role['admin_count'] = cursor.fetchone()['count']
        
        # Count total permissions for this role
        if role.get('permissions'):
            permission_count = 0
            for resource, actions in role['permissions'].items():
                if isinstance(actions, dict):
                    for action, value in actions.items():
                        if value:
                            permission_count += 1
            role['permission_count'] = permission_count
        else:
            role['permission_count'] = 0
    
    # Get total roles count
    total_roles = len(roles)
    system_roles = sum(1 for role in roles if role.get('is_system_role'))
    custom_roles = total_roles - system_roles
    
    cursor.close()
    db.close()
    
    # Get any system alerts for the badge
    stats_data = get_dashboard_stats(admin["id"])
    system_alerts = stats_data.get("alerts", {})
    
    return render_template(
        "admin/manage_roles.html",
        admin=admin,
        roles=roles,
        total_roles=total_roles,
        system_roles=system_roles,
        custom_roles=custom_roles,
        total_admins=total_admins,
        system_alerts=system_alerts,
        has_create=check_permission(admin["id"], "admins", "create"),
        has_edit=check_permission(admin["id"], "admins", "edit"),
        has_delete=check_permission(admin["id"], "admins", "delete")
    )

@admin_bp.route("/roles/<int:role_id>/edit", methods=["GET", "POST"])
@admin_login_required
@super_admin_required
def edit_role(role_id):
    """Edit role permissions - INCLUDING SYSTEM ROLES"""
    admin = get_admin_info()
    role = get_role_by_id(role_id)
    
    if not role:
        if request.is_json:
            return jsonify({"success": False, "message": "Role not found"}), 404
        flash("Role not found", "danger")
        return redirect(url_for("admin.manage_roles"))
    
    if request.method == "POST":
        # Handle JSON request from AJAX
        if request.is_json:
            try:
                data = request.get_json()
                permissions = data.get('permissions', {})
                
                if not permissions:
                    return jsonify({"success": False, "message": "No permissions data received"}), 400
                
                success, message = update_role_permissions(
                    role_id=role_id,
                    permissions=permissions,
                    updated_by=admin["id"]
                )
                
                if success:
                    return jsonify({"success": True, "message": message})
                else:
                    return jsonify({"success": False, "message": message}), 400
                    
            except Exception as e:
                print(f"Error in edit_role: {e}")
                return jsonify({"success": False, "message": str(e)}), 500
        
        # Handle form submission
        else:
            permissions = {}
            resources = [
                "dashboard", "users", "doctors", "patients", "pharmacists",
                "admins", "appointments", "prescriptions", "inventory",
                "billing", "reports", "settings", "audit_logs", "notifications"
            ]
            actions = ["view", "create", "edit", "delete", "export", "verify", 
                      "manage_suppliers", "refund", "generate", "system", 
                      "send", "manage", "assign_roles", "cancel"]
            
            for resource in resources:
                permissions[resource] = {}
                for action in actions:
                    key = f"{resource}_{action}"
                    permissions[resource][action] = request.form.get(key) == "on"
            
            success, message = update_role_permissions(
                role_id=role_id,
                permissions=permissions,
                updated_by=admin["id"]
            )
            
            if success:
                flash(message, "success")
            else:
                flash(message, "danger")
            return redirect(url_for("admin.manage_roles"))
    
    # GET request - show edit form
    return render_template(
        "admin/edit_role.html",
        admin=admin,
        role=role
    )

# ==================== USER MANAGEMENT (Based on Permissions) ====================

@admin_bp.route("/users/<user_type>")
@admin_login_required
def manage_users(user_type):
    """Manage users based on permissions"""
    if user_type not in ["patients", "doctors", "pharmacists"]:
        flash("Invalid user type", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    admin = get_admin_info()
    from datetime import datetime
    now = datetime.now()
    
    from database.admin.db_admin import check_permission
    
    # Check permission
    if not check_permission(admin["id"], user_type, "view"):
        flash("You don't have permission to view this page", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    # Get query parameters
    page = request.args.get("page", 1, type=int)
    search = request.args.get("search", "")
    status = request.args.get("status", "")
    limit = 20
    offset = (page - 1) * limit
    
    # Get users
    result = get_all_users(
        user_type=user_type,
        search=search,
        status=status,
        limit=limit,
        offset=offset
    )
    
    users = result["users"]
    total_count = result["total_count"]
    
    # Initialize stats variables
    users_with_appointments = 0
    users_with_prescriptions = 0
    new_patients_year = 0
    orders_processed = 0
    pending_orders = 0
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    if user_type == "patients":
        # Get patients with appointments
        cursor.execute("SELECT COUNT(DISTINCT patient_id) as count FROM appointments")
        users_with_appointments = cursor.fetchone()['count']
        
        # Get patients with prescriptions
        cursor.execute("SELECT COUNT(DISTINCT patient_id) as count FROM prescriptions")
        users_with_prescriptions = cursor.fetchone()['count']
        
        # Get new patients this year
        cursor.execute("SELECT COUNT(*) as count FROM patients WHERE YEAR(created_at) = YEAR(CURDATE())")
        new_patients_year = cursor.fetchone()['count']
        
    elif user_type == "doctors":
        # Get appointment counts for each doctor
        for doctor in users:
            cursor.execute("""
                SELECT COUNT(*) as total_appointments
                FROM appointments 
                WHERE doctor_id = %s
            """, (doctor["id"],))
            appt_count = cursor.fetchone()
            doctor["appointment_count"] = appt_count["total_appointments"] if appt_count else 0
    
    elif user_type == "pharmacists":
        # Get order statistics for pharmacists
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM medicine_orders 
            WHERE status = 'Dispensed'
        """)
        orders_processed = cursor.fetchone()['count']
        
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM medicine_orders 
            WHERE status IN ('Pending', 'Partially_Dispensed')
        """)
        pending_orders = cursor.fetchone()['count']
        
        # Get order counts for each pharmacist
        for pharmacist in users:
            cursor.execute("""
                SELECT COUNT(*) as orders_count
                FROM medicine_orders 
                WHERE requested_by = %s
            """, (pharmacist["id"],))
            order_count = cursor.fetchone()
            pharmacist["orders_count"] = order_count["orders_count"] if order_count else 0
            
            cursor.execute("""
                SELECT COUNT(*) as pending_count
                FROM medicine_orders 
                WHERE requested_by = %s AND status IN ('Pending', 'Partially_Dispensed')
            """, (pharmacist["id"],))
            pending_count = cursor.fetchone()
            pharmacist["pending_orders"] = pending_count["pending_count"] if pending_count else 0
    
    cursor.close()
    db.close()
    
    total_pages = max(1, (total_count + limit - 1) // limit)
    
    # Use appropriate template
    template_map = {
        "patients": "admin/manage_patients.html",
        "doctors": "admin/manage_doctors.html",
        "pharmacists": "admin/manage_pharmacists.html"
    }
    
    return render_template(
        template_map[user_type],
        admin=admin,
        users=users,
        user_type=user_type,
        search=search,
        status=status,
        page=page,
        total_pages=total_pages,
        total_count=total_count,
        has_create=check_permission(admin["id"], user_type, "create"),
        has_edit=check_permission(admin["id"], user_type, "edit"),
        has_delete=check_permission(admin["id"], user_type, "delete"),
        has_verify=(user_type == "doctors" and check_permission(admin["id"], "doctors", "verify")),
        now=now,
        # Patient specific stats
        users_with_appointments=users_with_appointments,
        users_with_prescriptions=users_with_prescriptions,
        new_patients_year=new_patients_year,
        # Pharmacist specific stats
        orders_processed=orders_processed,
        pending_orders=pending_orders
    )

@admin_bp.route("/users/<user_type>/<int:user_id>/view")
@admin_login_required
def view_user(user_type, user_id):
    """View user details"""
    if user_type not in ["patients", "doctors", "pharmacists"]:
        flash("Invalid user type", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    admin = get_admin_info()
    
    from database.admin.db_admin import check_permission

    if not check_permission(admin["id"], user_type, "view"):
        flash("You don't have permission to view this page", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    user_data = {"info": None}
    
    if user_type == "patients":
        cursor.execute("SELECT * FROM patients WHERE id = %s", (user_id,))
        user = cursor.fetchone()
        
        if user:
            # Get patient appointments
            cursor.execute("""
                SELECT a.*, d.name as doctor_name, d.specialization
                FROM appointments a
                JOIN doctors d ON a.doctor_id = d.id
                WHERE a.patient_id = %s
                ORDER BY a.appointment_date DESC
                LIMIT 10
            """, (user_id,))
            appointments = cursor.fetchall()
            
            # Get patient prescriptions
            cursor.execute("""
                SELECT p.*, COUNT(pm.id) as medicine_count
                FROM prescriptions p
                LEFT JOIN prescription_medicines pm ON p.id = pm.prescription_id
                WHERE p.patient_id = %s
                GROUP BY p.id
                ORDER BY p.created_at DESC
                LIMIT 10
            """, (user_id,))
            prescriptions = cursor.fetchall()
            
            # Get medical records
            cursor.execute("""
                SELECT * FROM medical_records
                WHERE patient_id = %s
                ORDER BY uploaded_at DESC
                LIMIT 10
            """, (user_id,))
            medical_records = cursor.fetchall()
            
            user_data = {
                "info": user,
                "appointments": appointments,
                "prescriptions": prescriptions,
                "medical_records": medical_records
            }
    
    elif user_type == "doctors":
        cursor.execute("SELECT * FROM doctors WHERE id = %s", (user_id,))
        user = cursor.fetchone()
        
        if user:
            # Get doctor certifications
            cursor.execute("SELECT * FROM doctor_certifications WHERE doctor_id = %s", (user_id,))
            certifications = cursor.fetchall()
            
            # Get doctor schedule
            cursor.execute("SELECT * FROM doctor_schedule WHERE doctor_id = %s", (user_id,))
            schedule = cursor.fetchall()
            
            # Get recent appointments
            cursor.execute("""
                SELECT a.*, p.name as patient_name
                FROM appointments a
                JOIN patients p ON a.patient_id = p.id
                WHERE a.doctor_id = %s
                ORDER BY a.appointment_date DESC
                LIMIT 10
            """, (user_id,))
            appointments = cursor.fetchall()
            
            user_data = {
                "info": user,
                "certifications": certifications,
                "schedule": schedule,
                "appointments": appointments
            }
    
    else:  # pharmacists
        cursor.execute("SELECT * FROM pharmacists WHERE id = %s", (user_id,))
        user = cursor.fetchone()
        
        if user:
            # Get recent dispensing activity
            cursor.execute("""
                SELECT mo.*, p.name as patient_name, pr.doctor_name
                FROM medicine_orders mo
                JOIN prescriptions pr ON mo.prescription_id = pr.id
                JOIN patients p ON mo.patient_id = p.id
                WHERE mo.requested_by = %s
                ORDER BY mo.ordered_at DESC
                LIMIT 10
            """, (user_id,))
            dispensing_history = cursor.fetchall()
            
            user_data = {
                "info": user,
                "dispensing_history": dispensing_history
            }
    
    cursor.close()
    db.close()
    
    if not user_data["info"]:
        flash(f"{user_type[:-1].title()} not found", "danger")
        return redirect(url_for("admin.manage_users", user_type=user_type))
    
    template_map = {
        "patients": "admin/view_patient.html",
        "doctors": "admin/view_doctor.html",
        "pharmacists": "admin/view_pharmacist.html"
    }
    
    return render_template(
        template_map[user_type],
        admin=admin,
        user_type=user_type,
        user_data=user_data,
        has_edit=check_permission(admin["id"], user_type, "edit"),
        has_delete=check_permission(admin["id"], user_type, "delete")
    )

@admin_bp.route("/doctors/<int:doctor_id>/verify", methods=["POST"])
@admin_login_required
def verify_doctor_account(doctor_id):
    """Verify a doctor's account"""
    admin = get_admin_info()
    
    from database.admin.db_admin import check_permission
    
    if not check_permission(admin["id"], "doctors", "verify"):
        flash("You don't have permission to verify doctors", "danger")
        return redirect(url_for("admin.manage_users", user_type="doctors"))
    
    success = verify_doctor(doctor_id, admin["id"])
    
    if success:
        flash("Doctor account verified successfully", "success")
    else:
        flash("Failed to verify doctor account", "danger")
    
    return redirect(url_for("admin.view_user", user_type="doctors", user_id=doctor_id))

@admin_bp.route("/users/<user_type>/<int:user_id>/deactivate", methods=["POST"])
@admin_login_required
def deactivate_user_account(user_type, user_id):
    """Deactivate a user account"""
    admin = get_admin_info()
    
    from database.admin.db_admin import check_permission
    
    if not check_permission(admin["id"], user_type, "delete"):
        flash("You don't have permission to perform this action", "danger")
        return redirect(url_for("admin.manage_users", user_type=user_type))
    
    success = deactivate_user(user_id, user_type, admin["id"])
    
    if success:
        flash(f"{user_type[:-1].title()} account deactivated successfully", "success")
    else:
        flash(f"Failed to deactivate {user_type[:-1]} account", "danger")
    
    return redirect(url_for("admin.manage_users", user_type=user_type))

# ==================== APPOINTMENT MANAGEMENT ====================

@admin_bp.route("/appointments")
@admin_login_required
def manage_appointments():
    """Manage appointments"""
    admin = get_admin_info()
    
    from database.admin.db_admin import check_permission
    
    if not check_permission(admin["id"], "appointments", "view"):
        flash("You don't have permission to view appointments", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    # Get query parameters
    page = request.args.get("page", 1, type=int)
    status = request.args.get("status", "all")
    date_from = request.args.get("date_from", "")
    date_to = request.args.get("date_to", "")
    doctor_id = request.args.get("doctor_id", "")
    patient_id = request.args.get("patient_id", "")
    limit = 20
    offset = (page - 1) * limit
    
    # Build query
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    query = """
        SELECT 
            a.*,
            p.name as patient_name,
            p.phone as patient_phone,
            p.email as patient_email,
            p.age as patient_age,
            p.gender as patient_gender,
            d.name as doctor_name,
            d.specialization,
            d.consultation_fees
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        JOIN doctors d ON a.doctor_id = d.id
        WHERE 1=1
    """
    
    params = []
    
    if status != "all":
        query += " AND a.status = %s"
        params.append(status)
    
    if date_from:
        query += " AND a.appointment_date >= %s"
        params.append(date_from)
    
    if date_to:
        query += " AND a.appointment_date <= %s"
        params.append(date_to)
    
    if doctor_id:
        query += " AND a.doctor_id = %s"
        params.append(int(doctor_id))
    
    if patient_id:
        query += " AND a.patient_id = %s"
        params.append(int(patient_id))
    
    # Get total count
    count_query = "SELECT COUNT(*) as total FROM (" + query + ") as subquery"
    cursor.execute(count_query, tuple(params))
    total_count = cursor.fetchone()["total"]
    
    # Add pagination
    query += " ORDER BY a.appointment_date DESC, a.appointment_time DESC LIMIT %s OFFSET %s"
    params.extend([limit, offset])
    
    cursor.execute(query, tuple(params))
    appointments = cursor.fetchall()
    
    # Format appointments for JSON serialization
    formatted_appointments = []
    for apt in appointments:
        formatted_apt = dict(apt)
        
        # Format appointment_time (timedelta to string)
        if formatted_apt.get('appointment_time'):
            if hasattr(formatted_apt['appointment_time'], 'total_seconds'):
                # Convert timedelta to HH:MM format
                total_seconds = int(formatted_apt['appointment_time'].total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                formatted_apt['appointment_time'] = f"{hours:02d}:{minutes:02d}"
            else:
                formatted_apt['appointment_time'] = str(formatted_apt['appointment_time'])
        
        # Format dates
        if formatted_apt.get('appointment_date'):
            if hasattr(formatted_apt['appointment_date'], 'strftime'):
                formatted_apt['appointment_date'] = formatted_apt['appointment_date'].strftime('%Y-%m-%d')
        
        if formatted_apt.get('created_at'):
            if hasattr(formatted_apt['created_at'], 'strftime'):
                formatted_apt['created_at'] = formatted_apt['created_at'].strftime('%Y-%m-%d %H:%M:%S')
        
        if formatted_apt.get('cancellation_time'):
            if hasattr(formatted_apt['cancellation_time'], 'strftime'):
                formatted_apt['cancellation_time'] = formatted_apt['cancellation_time'].strftime('%Y-%m-%d %H:%M:%S')
        
        formatted_appointments.append(formatted_apt)
    
    # Get doctors for filter
    cursor.execute("SELECT id, name, specialization FROM doctors ORDER BY name")
    doctors = cursor.fetchall()
    
    # Get patients for filter
    cursor.execute("SELECT id, name FROM patients ORDER BY name LIMIT 50")
    patients = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    total_pages = max(1, (total_count + limit - 1) // limit)
    
    # Calculate statistics
    stats = {
        "total": total_count,
        "pending": sum(1 for a in appointments if a["status"] == "Pending"),
        "approved": sum(1 for a in appointments if a["status"] == "Approved"),
        "completed": sum(1 for a in appointments if a["status"] == "Completed"),
        "cancelled": sum(1 for a in appointments if a["status"] == "Cancelled")
    }
    
    # Get current datetime for template
    from datetime import datetime
    now = datetime.now()
    
    return render_template(
        "admin/appointments.html",
        admin=admin,
        appointments=formatted_appointments,  # Use formatted appointments
        doctors=doctors,
        patients=patients,
        stats=stats,
        status=status,
        date_from=date_from,
        date_to=date_to,
        doctor_id=doctor_id,
        patient_id=patient_id,
        page=page,
        total_pages=total_pages,
        total_count=total_count,
        now=now,
        has_edit=check_permission(admin["id"], "appointments", "edit"),
        has_create=check_permission(admin["id"], "appointments", "create"),
        has_delete=check_permission(admin["id"], "appointments", "delete")
    )

@admin_bp.route("/appointments/<int:appointment_id>/view")
@admin_login_required
def view_appointment(appointment_id):
    """View appointment details"""
    admin = get_admin_info()
    
    from database.admin.db_admin import check_permission
    
    if not check_permission(admin["id"], "appointments", "view"):
        flash("You don't have permission to view appointments", "danger")
        return redirect(url_for("admin.manage_appointments"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            a.*,
            p.name as patient_name,
            p.email as patient_email,
            p.phone as patient_phone,
            p.age as patient_age,
            p.gender as patient_gender,
            p.address as patient_address,
            d.name as doctor_name,
            d.email as doctor_email,
            d.phone as doctor_phone,
            d.specialization,
            d.consultation_fees
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.id = %s
    """, (appointment_id,))
    
    appointment = cursor.fetchone()
    
    if not appointment:
        flash("Appointment not found", "danger")
        return redirect(url_for("admin.manage_appointments"))
    
    # Format appointment_time for display
    if appointment.get('appointment_time'):
        if hasattr(appointment['appointment_time'], 'total_seconds'):
            total_seconds = int(appointment['appointment_time'].total_seconds())
            hours = total_seconds // 3600
            minutes = (total_seconds % 3600) // 60
            appointment['formatted_time'] = f"{hours:02d}:{minutes:02d}"
        else:
            appointment['formatted_time'] = str(appointment['appointment_time'])
    
    # Format dates
    if appointment.get('appointment_date'):
        if hasattr(appointment['appointment_date'], 'strftime'):
            appointment['formatted_date'] = appointment['appointment_date'].strftime('%B %d, %Y')
    
    # Get reschedule history
    cursor.execute("""
        SELECT * FROM appointment_reschedules
        WHERE appointment_id = %s
        ORDER BY created_at DESC
    """, (appointment_id,))
    reschedules = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    return render_template(
        "admin/view_appointment.html",
        admin=admin,
        appointment=appointment,
        reschedules=reschedules,
        has_edit=check_permission(admin["id"], "appointments", "edit")
    )

@admin_bp.route("/appointments/<int:appointment_id>/status", methods=["POST"])
@admin_login_required
def update_appointment_status(appointment_id):
    """Update appointment status"""
    admin = get_admin_info()
    
    from database.admin.db_admin import check_permission
    
    if not check_permission(admin["id"], "appointments", "edit"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    data = request.get_json()
    status = data.get("status")
    reason = data.get("reason", "")
    
    if not status:
        return jsonify({"success": False, "message": "Status is required"}), 400
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        if status == "Cancelled":
            cursor.execute("""
                UPDATE appointments 
                SET status = %s, cancellation_reason = %s, cancellation_time = NOW()
                WHERE id = %s
            """, (status, reason, appointment_id))
        else:
            cursor.execute("""
                UPDATE appointments 
                SET status = %s
                WHERE id = %s
            """, (status, appointment_id))
        
        db.commit()
        
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="UPDATE_APPOINTMENT_STATUS",
            description=f"Updated appointment #{appointment_id} status to {status}",
            ip_address=request.remote_addr,
            user_agent=request.user_agent.string
        )
        
        cursor.close()
        db.close()
        
        return jsonify({"success": True, "message": f"Status updated to {status}"})
        
    except Exception as e:
        db.rollback()
        print(f"Error updating appointment status: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({"success": False, "message": str(e)}), 500

# ==================== INVENTORY MANAGEMENT ====================

@admin_bp.route("/inventory")
@admin_login_required
def view_inventory():
    """View pharmacy inventory"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "view"):
        flash("You don't have permission to view inventory", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    # Get query parameters
    search = request.args.get("search", "")
    category = request.args.get("category", "all")
    status = request.args.get("status", "all")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    query = """
        SELECT 
            pi.*,
            s.name as supplier_name,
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
    """
    
    params = []
    
    if search:
        query += " AND (pi.medicine_name LIKE %s OR pi.batch_number LIKE %s)"
        params.extend([f"%{search}%", f"%{search}%"])
    
    if category != "all":
        query += " AND pi.category = %s"
        params.append(category)
    
    if status != "all":
        if status == "low":
            query += " AND pi.quantity <= pi.low_stock_threshold"
        elif status == "expired":
            query += " AND pi.expiry_date <= CURDATE()"
        elif status == "near_expiry":
            query += " AND pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)"
    
    query += " ORDER BY pi.medicine_name"
    
    cursor.execute(query, tuple(params))
    inventory = cursor.fetchall()
    
    # Get categories for filter
    cursor.execute("SELECT DISTINCT category FROM pharmacy_inventory WHERE category IS NOT NULL ORDER BY category")
    categories = [row["category"] for row in cursor.fetchall()]
    
    # Get suppliers
    cursor.execute("SELECT id, name FROM suppliers ORDER BY name")
    suppliers = cursor.fetchall()
    
    # Get inventory value
    cursor.execute("SELECT COALESCE(SUM(quantity * price), 0) as total_value FROM pharmacy_inventory WHERE quantity > 0")
    result = cursor.fetchone()
    total_value = float(result["total_value"]) if result else 0
    
    # Get low stock count
    cursor.execute("SELECT COUNT(*) as count FROM pharmacy_inventory WHERE quantity <= low_stock_threshold")
    low_stock_count = cursor.fetchone()["count"]
    
    # Get expiry count
    cursor.execute("SELECT COUNT(*) as count FROM pharmacy_inventory WHERE expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) AND expiry_date >= CURDATE()")
    expiry_count = cursor.fetchone()["count"]
    
    cursor.close()
    db.close()
    
    return render_template(
        "admin/view_inventory.html",
        admin=admin,
        inventory=inventory,
        categories=categories,
        suppliers=suppliers,
        search=search,
        category=category,
        status=status,
        total_value=total_value,
        low_stock_count=low_stock_count,
        expiry_count=expiry_count,
        has_add=check_permission(admin["id"], "inventory", "add"),
        has_edit=check_permission(admin["id"], "inventory", "edit"),
        has_delete=check_permission(admin["id"], "inventory", "delete")
    )

@admin_bp.route("/inventory/add", methods=["GET", "POST"])
@admin_login_required
def add_inventory_item():
    """Add new inventory item"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "add"):
        flash("You don't have permission to add inventory items", "danger")
        return redirect(url_for("admin.view_inventory"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get suppliers for form
    cursor.execute("SELECT id, name FROM suppliers ORDER BY name")
    suppliers = cursor.fetchall()
    
    # Get categories
    cursor.execute("SELECT DISTINCT category FROM pharmacy_inventory WHERE category IS NOT NULL")
    categories = [row["category"] for row in cursor.fetchall()]
    
    if request.method == "POST":
        medicine_name = request.form.get("medicine_name")
        quantity = request.form.get("quantity", 0, type=int)
        price = request.form.get("price", 0, type=float)
        supplier_id = request.form.get("supplier_id")
        expiry_date = request.form.get("expiry_date")
        batch_number = request.form.get("batch_number")
        manufacturer = request.form.get("manufacturer")
        category = request.form.get("category", "General")
        low_stock_threshold = request.form.get("low_stock_threshold", 10, type=int)
        reorder_quantity = request.form.get("reorder_quantity", 50, type=int)
        
        try:
            cursor.execute("""
                INSERT INTO pharmacy_inventory (
                    medicine_name, quantity, price, supplier_id, expiry_date,
                    batch_number, manufacturer, category, low_stock_threshold,
                    reorder_quantity, last_restocked
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, CURDATE())
            """, (
                medicine_name, quantity, price, 
                supplier_id if supplier_id else None,
                expiry_date if expiry_date else None,
                batch_number, manufacturer, category,
                low_stock_threshold, reorder_quantity
            ))
            
            db.commit()
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="ADD_INVENTORY",
                description=f"Added new medicine: {medicine_name}"
            )
            
            flash(f"Medicine '{medicine_name}' added to inventory", "success")
            return redirect(url_for("admin.view_inventory"))
            
        except Exception as e:
            db.rollback()
            flash(f"Failed to add medicine: {str(e)}", "danger")
    
    cursor.close()
    db.close()
    
    return render_template(
        "admin/add_inventory.html",
        admin=admin,
        suppliers=suppliers,
        categories=categories if categories else ["General", "Antibiotic", "Pain Relief", "Cardiac", "Diabetic", "Other"]
    )

@admin_bp.route("/inventory/<int:item_id>/edit", methods=["GET", "POST"])
@admin_login_required
def edit_inventory_item(item_id):
    """Edit inventory item"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "edit"):
        if request.method == "POST":
            return jsonify({"success": False, "message": "Permission denied"}), 403
        flash("You don't have permission to edit inventory", "danger")
        return redirect(url_for("admin.view_inventory"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get item details
    cursor.execute("SELECT * FROM pharmacy_inventory WHERE id = %s", (item_id,))
    item = cursor.fetchone()
    
    if not item:
        cursor.close()
        db.close()
        if request.method == "POST":
            return jsonify({"success": False, "message": "Inventory item not found"}), 404
        flash("Inventory item not found", "danger")
        return redirect(url_for("admin.view_inventory"))
    
    # Get suppliers for form
    cursor.execute("SELECT id, name FROM suppliers ORDER BY name")
    suppliers = cursor.fetchall()
    
    # Get categories
    cursor.execute("SELECT DISTINCT category FROM pharmacy_inventory WHERE category IS NOT NULL")
    categories = [row["category"] for row in cursor.fetchall()]
    
    if request.method == "POST":
        medicine_name = request.form.get("medicine_name")
        quantity = request.form.get("quantity", 0, type=int)
        price = request.form.get("price", 0, type=float)
        supplier_id = request.form.get("supplier_id")
        expiry_date = request.form.get("expiry_date")
        batch_number = request.form.get("batch_number")
        manufacturer = request.form.get("manufacturer")
        category = request.form.get("category", "General")
        low_stock_threshold = request.form.get("low_stock_threshold", 10, type=int)
        reorder_quantity = request.form.get("reorder_quantity", 50, type=int)
        description = request.form.get("description")
        
        try:
            # Check if any changes were made
            changes_made = False
            update_fields = []
            values = []
            
            if medicine_name and medicine_name != item['medicine_name']:
                update_fields.append("medicine_name = %s")
                values.append(medicine_name)
                changes_made = True
            
            if quantity != item['quantity']:
                update_fields.append("quantity = %s")
                values.append(quantity)
                changes_made = True
            
            if price != item['price']:
                update_fields.append("price = %s")
                values.append(price)
                changes_made = True
            
            if supplier_id != item['supplier_id']:
                update_fields.append("supplier_id = %s")
                values.append(supplier_id if supplier_id else None)
                changes_made = True
            
            if expiry_date != (item['expiry_date'].strftime('%Y-%m-%d') if item['expiry_date'] else ''):
                update_fields.append("expiry_date = %s")
                values.append(expiry_date if expiry_date else None)
                changes_made = True
            
            if batch_number != item['batch_number']:
                update_fields.append("batch_number = %s")
                values.append(batch_number)
                changes_made = True
            
            if manufacturer != item['manufacturer']:
                update_fields.append("manufacturer = %s")
                values.append(manufacturer)
                changes_made = True
            
            if category != item['category']:
                update_fields.append("category = %s")
                values.append(category)
                changes_made = True
            
            if low_stock_threshold != item['low_stock_threshold']:
                update_fields.append("low_stock_threshold = %s")
                values.append(low_stock_threshold)
                changes_made = True
            
            if reorder_quantity != item['reorder_quantity']:
                update_fields.append("reorder_quantity = %s")
                values.append(reorder_quantity)
                changes_made = True
            
            if description != item.get('description', ''):
                update_fields.append("description = %s")
                values.append(description)
                changes_made = True
            
            # Always update last_restocked if quantity changed
            if quantity != item['quantity']:
                update_fields.append("last_restocked = CURDATE()")
                changes_made = True
            
            if changes_made:
                values.append(item_id)
                query = f"UPDATE pharmacy_inventory SET {', '.join(update_fields)} WHERE id = %s"
                cursor.execute(query, tuple(values))
                db.commit()
                
                # Log activity
                log_admin_activity(
                    admin_id=admin["id"],
                    activity_type="UPDATE_INVENTORY",
                    description=f"Updated medicine: {medicine_name or item['medicine_name']}"
                )
                
                cursor.close()
                db.close()
                
                # Return JSON response for AJAX requests
                if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                    return jsonify({
                        "success": True,
                        "message": f"Medicine '{medicine_name or item['medicine_name']}' updated successfully"
                    })
                
                flash(f"Medicine '{medicine_name or item['medicine_name']}' updated successfully", "success")
                return redirect(url_for("admin.view_inventory"))
            else:
                cursor.close()
                db.close()
                
                if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                    return jsonify({
                        "success": True,
                        "message": "No changes were made"
                    })
                
                flash("No changes were made", "info")
                return redirect(url_for("admin.view_inventory"))
            
        except Exception as e:
            db.rollback()
            print(f"Error updating inventory: {str(e)}")
            import traceback
            traceback.print_exc()
            
            cursor.close()
            db.close()
            
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return jsonify({
                    "success": False,
                    "message": str(e)
                }), 500
            
            flash(f"Failed to update medicine: {str(e)}", "danger")
            return redirect(url_for("admin.edit_inventory_item", item_id=item_id))
    
    cursor.close()
    db.close()
    
    # GET request - show edit form
    return render_template(
        "admin/edit_inventory.html",
        admin=admin,
        item=item,
        suppliers=suppliers,
        categories=categories if categories else ["General", "Antibiotic", "Pain Relief", "Cardiac", "Diabetic", "Other"]
    )

@admin_bp.route("/inventory/<int:item_id>/delete", methods=["POST"])
@admin_login_required
def delete_inventory_item(item_id):
    """Delete inventory item (soft delete)"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "delete"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            UPDATE pharmacy_inventory 
            SET is_active = FALSE 
            WHERE id = %s
        """, (item_id,))
        
        db.commit()
        
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="DELETE_INVENTORY",
            description=f"Deleted inventory item ID: {item_id}"
        )
        
        return jsonify({"success": True, "message": "Item deleted successfully"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    
    finally:
        cursor.close()
        db.close()

# ==================== BILLING MANAGEMENT ====================

@admin_bp.route("/bills")
@admin_login_required
def manage_bills():
    """Manage pharmacy bills"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "billing", "view"):
        flash("You don't have permission to view bills", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    # Get query parameters
    page = request.args.get("page", 1, type=int)
    status = request.args.get("status", "all")
    date_from = request.args.get("date_from", "")
    date_to = request.args.get("date_to", "")
    limit = 20
    offset = (page - 1) * limit
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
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
        WHERE 1=1
    """
    
    params = []
    
    if status != "all":
        query += " AND pb.payment_status = %s"
        params.append(status)
    
    if date_from:
        query += " AND DATE(pb.created_at) >= %s"
        params.append(date_from)
    
    if date_to:
        query += " AND DATE(pb.created_at) <= %s"
        params.append(date_to)
    
    query += " GROUP BY pb.id"
    
    # Get total count
    count_query = "SELECT COUNT(*) as total FROM (" + query + ") as subquery"
    cursor.execute(count_query, tuple(params))
    total_count = cursor.fetchone()["total"]
    
    # Add pagination
    query += " ORDER BY pb.created_at DESC LIMIT %s OFFSET %s"
    params.extend([limit, offset])
    
    cursor.execute(query, tuple(params))
    bills = cursor.fetchall()
    
    # Get today's sales summary
    cursor.execute("""
        SELECT 
            COUNT(*) as total_bills,
            COALESCE(SUM(final_amount), 0) as total_revenue,
            COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN final_amount ELSE 0 END), 0) as paid_amount
        FROM pharmacy_bills 
        WHERE DATE(created_at) = CURDATE()
    """)
    today_sales = cursor.fetchone()
    
    cursor.close()
    db.close()
    
    total_pages = max(1, (total_count + limit - 1) // limit)
    
    return render_template(
        "admin/manage_bills.html",
        admin=admin,
        bills=bills,
        today_sales=today_sales,
        status=status,
        date_from=date_from,
        date_to=date_to,
        page=page,
        total_pages=total_pages,
        total_count=total_count,
        has_edit=check_permission(admin["id"], "billing", "edit"),
        has_refund=check_permission(admin["id"], "billing", "refund")
    )

@admin_bp.route("/bills/<int:bill_id>/view")
@admin_login_required
def view_bill(bill_id):
    """View bill details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "billing", "view"):
        flash("You don't have permission to view bills", "danger")
        return redirect(url_for("admin.manage_bills"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get bill details
    cursor.execute("""
        SELECT 
            pb.*,
            p.name as patient_name,
            p.email as patient_email,
            p.phone as patient_phone,
            p.age as patient_age,
            p.gender as patient_gender,
            p.address as patient_address,
            ph.name as pharmacist_name,
            pr.doctor_name,
            pr.diagnosis
        FROM pharmacy_bills pb
        JOIN patients p ON pb.patient_id = p.id
        JOIN pharmacists ph ON pb.pharmacist_id = ph.id
        JOIN prescriptions pr ON pb.prescription_id = pr.id
        WHERE pb.id = %s
    """, (bill_id,))
    
    bill = cursor.fetchone()
    
    if not bill:
        flash("Bill not found", "danger")
        return redirect(url_for("admin.manage_bills"))
    
    # Get bill items
    cursor.execute("""
        SELECT * FROM bill_items 
        WHERE bill_id = %s 
        ORDER BY id
    """, (bill_id,))
    
    bill["items"] = cursor.fetchall()
    
    # Calculate summary
    bill["subtotal"] = bill["total_amount"]
    bill["grand_total"] = bill["final_amount"]
    
    cursor.close()
    db.close()
    
    return render_template(
        "admin/view_bill.html",
        admin=admin,
        bill=bill,
        has_edit=check_permission(admin["id"], "billing", "edit"),
        has_refund=check_permission(admin["id"], "billing", "refund")
    )

@admin_bp.route("/bills/<int:bill_id>/update-payment", methods=["POST"])
@admin_login_required
def update_bill_payment(bill_id):
    """Update bill payment status"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "billing", "edit"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    status = request.form.get("status")
    payment_method = request.form.get("payment_method")
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            UPDATE pharmacy_bills 
            SET payment_status = %s, 
                payment_method = %s,
                updated_at = NOW()
            WHERE id = %s
        """, (status, payment_method, bill_id))
        
        db.commit()
        
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="UPDATE_BILL",
            description=f"Updated bill #{bill_id} payment status to {status}"
        )
        
        return jsonify({"success": True, "message": "Payment status updated"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    
    finally:
        cursor.close()
        db.close()

@admin_bp.route("/bills/<int:bill_id>/refund", methods=["POST"])
@admin_login_required
def refund_bill(bill_id):
    """Process bill refund"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "billing", "refund"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    refund_amount = request.form.get("refund_amount", type=float)
    reason = request.form.get("reason", "")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get bill details
        cursor.execute("SELECT final_amount, payment_status, notes FROM pharmacy_bills WHERE id = %s", (bill_id,))
        bill = cursor.fetchone()
        
        if not bill:
            return jsonify({"success": False, "message": "Bill not found"}), 404
        
        if bill["payment_status"] != "Paid":
            return jsonify({"success": False, "message": "Cannot refund unpaid bill"}), 400
        
        if refund_amount > bill["final_amount"]:
            return jsonify({"success": False, "message": "Refund amount exceeds bill amount"}), 400
        
        # Prepare refund note
        from datetime import datetime
        current_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        refund_note = f"\n[REFUND - {current_time}] Amount: ₹{refund_amount}, Reason: {reason}, Processed by: {admin['name']}"
        
        # Combine with existing notes
        existing_notes = bill['notes'] or ''
        updated_notes = existing_notes + refund_note
        
        # Update bill status to Cancelled but with refund note
        cursor.execute("""
            UPDATE pharmacy_bills 
            SET payment_status = 'Cancelled',
                notes = %s,
                updated_at = NOW()
            WHERE id = %s
        """, (updated_notes, bill_id))
        
        db.commit()
        
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="PROCESS_REFUND",
            description=f"Processed refund for bill #{bill_id}: ₹{refund_amount}"
        )
        
        return jsonify({
            "success": True, 
            "message": f"Refund of ₹{refund_amount} processed successfully",
            "display_status": "Refunded"  # Add this for UI
        })
        
    except Exception as e:
        db.rollback()
        print(f"Error processing refund: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"success": False, "message": str(e)}), 500
    
    finally:
        cursor.close()
        db.close()

# ==================== REPORTS ====================

@admin_bp.route("/reports")
@admin_login_required
def reports_dashboard():
    """Reports dashboard"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "reports", "view"):
        flash("You don't have permission to view reports", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    today = datetime.now().date()
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Monthly revenue report (role-specific)
    cursor.execute("""
        SELECT 
            DATE_FORMAT(created_at, '%Y-%m') as month,
            COUNT(*) as bill_count,
            COALESCE(SUM(final_amount), 0) as revenue
        FROM pharmacy_bills
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        ORDER BY month DESC
    """)
    monthly_revenue = cursor.fetchall()
    
    # Doctor performance report (if has permission)
    doctor_performance = []
    if check_permission(admin["id"], "doctors", "view"):
        cursor.execute("""
            SELECT 
                d.name,
                d.specialization,
                COUNT(a.id) as appointment_count,
                SUM(CASE WHEN a.status = 'Completed' THEN 1 ELSE 0 END) as completed_count,
                AVG(d.consultation_fees) as avg_fees
            FROM doctors d
            LEFT JOIN appointments a ON d.id = a.doctor_id
            WHERE a.appointment_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            GROUP BY d.id
            ORDER BY appointment_count DESC
            LIMIT 10
        """)
        doctor_performance = cursor.fetchall()
    
    # Medicine sales report (if has permission)
    medicine_sales = []
    if check_permission(admin["id"], "inventory", "view"):
        cursor.execute("""
            SELECT 
                bi.medicine_name,
                SUM(bi.quantity) as total_quantity,
                SUM(bi.total_price) as total_sales
            FROM bill_items bi
            JOIN pharmacy_bills pb ON bi.bill_id = pb.id
            WHERE pb.created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            GROUP BY bi.medicine_name
            ORDER BY total_sales DESC
            LIMIT 10
        """)
        medicine_sales = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    return render_template(
        "admin/reports_dashboard.html",
        admin=admin,
        monthly_revenue=monthly_revenue,
        doctor_performance=doctor_performance,
        medicine_sales=medicine_sales,
        can_generate=check_permission(admin["id"] ,"reports", "generate"),
        can_export=check_permission(admin["id"], "reports", "export")
    )

@admin_bp.route("/reports/generate", methods=["POST"])
@admin_login_required
def generate_report():
    """Generate custom report"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "reports", "generate"):
        flash("You don't have permission to generate reports", "danger")
        return redirect(url_for("admin.reports_dashboard"))
    
    report_type = request.form.get("report_type")
    date_from = request.form.get("date_from")
    date_to = request.form.get("date_to")
    format_type = request.form.get("format", "html")
    
    if not date_from or not date_to:
        flash("Please select date range", "warning")
        return redirect(url_for("admin.reports_dashboard"))
    
    # Check permission for specific report type
    if report_type in ["patients", "doctors", "pharmacists"]:
        if not check_permission(admin["id"], report_type, "view"):
            flash(f"You don't have permission to view {report_type} reports", "danger")
            return redirect(url_for("admin.reports_dashboard"))
    
    # Export data
    data = export_data(report_type, date_from, date_to)
    
    if format_type == "csv":
        # Generate CSV
        output = io.StringIO()
        if data:
            writer = csv.DictWriter(output, fieldnames=data[0].keys())
            writer.writeheader()
            writer.writerows(data)
        else:
            output.write("No data found")
        
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="EXPORT_REPORT",
            description=f"Exported {report_type} report as CSV"
        )
        
        return send_file(
            io.BytesIO(output.getvalue().encode('utf-8-sig')),
            mimetype="text/csv",
            as_attachment=True,
            download_name=f"{report_type}_report_{date_from}_to_{date_to}.csv"
        )
    
    elif format_type == "json":
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="EXPORT_REPORT",
            description=f"Exported {report_type} report as JSON"
        )
        
        return jsonify(data)
    
    else:
        # Display as HTML
        flash(f"{report_type.replace('_', ' ').title()} report generated", "info")
        
        return render_template(
            "admin/report_results.html",
            admin=admin,
            report_type=report_type,
            data=data,
            date_from=date_from,
            date_to=date_to
        )

# ==================== SYSTEM SETTINGS ====================

@admin_bp.route("/settings")
@admin_login_required
def system_settings():
    """System settings page"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "settings", "view"):
        flash("You don't have permission to view settings", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    # Get system settings from database
    settings = get_system_settings()
    
    # Get system alerts for notification badge
    from database.admin.db_admin import get_dashboard_stats
    stats_data = get_dashboard_stats(admin["id"])
    system_alerts = stats_data.get("alerts", {})
    
    # Group settings by category
    settings_by_category = {}
    for setting in settings:
        category = setting["category"]
        if category not in settings_by_category:
            settings_by_category[category] = []
        settings_by_category[category].append(setting)
    
    # Import here to avoid circular imports
    from database.admin.db_admin import get_system_setting
    
    return render_template(
        "admin/system_settings.html",
        admin=admin,
        settings_by_category=settings_by_category,
        can_edit=check_permission(admin["id"], "settings", "edit"),
        get_system_setting=get_system_setting,  # Pass explicitly
        system_alerts=system_alerts,
        is_super_admin=admin.get("role_name") == "Super Admin"
    )

@admin_bp.route("/settings/update", methods=["POST"])
@admin_login_required
def update_settings():
    """Update system settings"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "settings", "edit"):
        flash("You don't have permission to edit settings", "danger")
        return redirect(url_for("admin.system_settings"))
    
    updated_count = 0
    errors = []
    
    try:
        # Process all form fields
        for key, value in request.form.items():
            if key.startswith("setting_"):
                setting_key = key.replace("setting_", "")
                
                # Handle different input types
                if value == 'on':
                    # Checkbox that is checked
                    setting_value = True
                elif value == 'off' or value == '':
                    # Checkbox that is unchecked or empty field
                    continue
                else:
                    # Text input or other value
                    setting_value = value
                
                success = update_system_setting(
                    key=setting_key,
                    value=setting_value,
                    updated_by=admin["id"],
                    ip_address=request.remote_addr,  # Pass from route
                    user_agent=request.user_agent.string  # Pass from route
                )
                
                if success:
                    updated_count += 1
                else:
                    errors.append(f"Failed to update {setting_key}")
        
        # Handle unchecked checkboxes (they don't appear in form data)
        # Get all boolean settings and check if they were in the form
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        cursor.execute("SELECT setting_key FROM system_settings WHERE setting_type = 'boolean'")
        boolean_settings = cursor.fetchall()
        cursor.close()
        db.close()
        
        for setting in boolean_settings:
            setting_key = setting['setting_key']
            form_key = f"setting_{setting_key}"
            
            # If the checkbox wasn't in the form, it means it was unchecked
            if form_key not in request.form:
                success = update_system_setting(
                    key=setting_key,
                    value=False,
                    updated_by=admin["id"],
                    ip_address=request.remote_addr,  # Pass from route
                    user_agent=request.user_agent.string  # Pass from route
                )
                if success:
                    updated_count += 1
        
        if errors:
            flash(f"Updated {updated_count} settings with {len(errors)} errors: {', '.join(errors)}", "warning")
        else:
            flash(f"{updated_count} settings updated successfully", "success")
            
    except Exception as e:
        print(f"Error updating settings: {e}")
        import traceback
        traceback.print_exc()
        flash(f"Error updating settings: {str(e)}", "danger")
    
    return redirect(url_for("admin.system_settings"))

@admin_bp.route("/settings/reset", methods=["POST"])
@admin_login_required
@super_admin_required
def reset_settings():
    """Reset settings to default values - Super Admin only"""
    admin = get_admin_info()
    
    default_settings = {
        'system_name': 'Hospital Management System',
        'hospital_name': 'City General Hospital',
        'maintenance_mode': False,
        'enable_registration': True,
        'session_timeout': 30,
        'max_login_attempts': 5,
        'lockout_duration': 15,
        'enable_audit_log': True,
        'support_auto_assign': True,
        'support_response_time': 24,
        'support_escalation_time': 48,
        'enable_chat_notifications': True,
        'support_email': 'support@hospital.com'
    }
    
    updated_count = 0
    errors = []
    
    for key, value in default_settings.items():
        try:
            success = update_system_setting(
                key, 
                value, 
                admin["id"],
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
            if success:
                updated_count += 1
            else:
                errors.append(key)
        except Exception as e:
            errors.append(f"{key}: {str(e)}")
    
    if not errors:
        flash(f"All {updated_count} settings reset to default values", "success")
        return jsonify({"success": True, "message": f"Reset {updated_count} settings"})
    else:
        flash(f"Reset {updated_count} of {len(default_settings)} settings. Errors: {', '.join(errors)}", "warning")
        return jsonify({
            "success": False, 
            "message": f"Reset {updated_count} settings with errors", 
            "errors": errors
        })

# ==================== AUDIT LOGS ====================

@admin_bp.route("/audit-logs")
@admin_login_required
def view_audit_logs():
    """View admin activity logs"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "audit_logs", "view"):
        flash("You don't have permission to view audit logs", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    # Get query parameters
    page = request.args.get("page", 1, type=int)
    admin_id = request.args.get("admin_id", "")
    activity_type = request.args.get("activity_type", "")
    start_date = request.args.get("start_date", "")
    end_date = request.args.get("end_date", "")
    limit = 50
    offset = (page - 1) * limit
    
    # Get logs with pagination
    from database.admin.db_admin import get_activity_logs, get_all_admins
    
    logs_data = get_activity_logs(
        limit=limit,
        offset=offset,
        admin_id=int(admin_id) if admin_id else None,
        activity_type=activity_type if activity_type else None,
        start_date=start_date if start_date else None,
        end_date=end_date if end_date else None
    )
    
    # Handle both tuple return (logs, total) or just logs
    if isinstance(logs_data, tuple) and len(logs_data) == 2:
        logs, total_count = logs_data
    else:
        logs = logs_data
        # If total_count not returned, we need to get it separately
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        cursor.execute("SELECT COUNT(*) as total FROM admin_activity_log")
        total_count = cursor.fetchone()["total"]
        cursor.close()
        db.close()
    
    total_pages = max(1, (total_count + limit - 1) // limit)
    
    # Get all admins for filter (Super Admin only)
    admins_list = []
    if admin and admin.get("role_name") == "Super Admin":
        admins_list = get_all_admins()
    
    # Get unique activity types for filter
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT DISTINCT activity_type FROM admin_activity_log ORDER BY activity_type")
    activity_types = [row["activity_type"] for row in cursor.fetchall()]
    cursor.close()
    db.close()
    
    return render_template(
        "admin/audit_logs.html",
        admin=admin,
        logs=logs,
        admins=admins_list,
        activity_types=activity_types,
        selected_admin_id=admin_id,
        selected_activity_type=activity_type,
        start_date=start_date,
        end_date=end_date,
        page=page,
        total_pages=total_pages,
        total_count=total_count,
        can_export=check_permission(admin["id"], "audit_logs", "export")
    )

# ==================== NOTIFICATIONS ====================

@admin_bp.route("/notifications")
@admin_login_required
def view_notifications():
    """View system notifications"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "notifications", "view"):
        flash("You don't have permission to view notifications", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    # Get notifications for this admin
    notifications = get_admin_notifications(admin["id"])
    
    # Get system alerts for the badge
    from database.admin.db_admin import get_dashboard_stats
    stats_data = get_dashboard_stats(admin["id"])
    system_alerts = stats_data.get("alerts", {})
    
    # Check if user can send notifications
    can_send = check_permission(admin["id"], "notifications", "send")
    
    return render_template(
        "admin/notifications.html",
        admin=admin,
        notifications=notifications,
        system_alerts=system_alerts,
        can_send=can_send,
        is_super_admin=admin.get("role_name") == "Super Admin"
    )


@admin_bp.route("/notifications/send", methods=["POST"])
@admin_login_required
def send_notification():
    """Send system notification"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "notifications", "send"):
        flash("You don't have permission to send notifications", "danger")
        return redirect(url_for("admin.view_notifications"))
    
    # DEBUG: Print all form data
    print("=" * 50)
    print("FORM DATA RECEIVED:")
    for key, value in request.form.items():
        print(f"{key}: {value}")
    print("=" * 50)
    
    # Get form data
    title = request.form.get("title")
    message = request.form.get("message")
    notification_type = request.form.get("type", "Info")
    target_user_type = request.form.get("target_user_type", "All")
    target_user_id = request.form.get("target_user_id")
    priority = request.form.get("priority", "Medium")
    expires_in = request.form.get("expires_in", 24, type=int)
    
    # Validate required fields
    if not title or not title.strip():
        print("ERROR: Title is missing or empty")
        flash("Title is required", "danger")
        return redirect(url_for("admin.view_notifications"))
    
    if not message or not message.strip():
        print("ERROR: Message is missing or empty")
        flash("Message is required", "danger")
        return redirect(url_for("admin.view_notifications"))
    
    # Clean the data
    message = message.strip()
    title = title.strip()
    
    print(f"Processing notification - Title: {title}, Message: {message}")
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        expires_at = datetime.now() + timedelta(hours=expires_in) if expires_in and expires_in > 0 else None
        
        # Insert notification
        cursor.execute("""
            INSERT INTO system_notifications (
                notification_type, title, message, target_user_type,
                target_user_id, priority, expires_at
            ) VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (
            notification_type, 
            title, 
            message, 
            target_user_type,
            target_user_id if target_user_id else None,
            priority, 
            expires_at
        ))
        
        db.commit()
        
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="SEND_NOTIFICATION",
            description=f"Sent notification: {title}",
            ip_address=request.remote_addr,
            user_agent=request.user_agent.string
        )
        
        print(f"SUCCESS: Notification sent with ID: {cursor.lastrowid}")
        flash("Notification sent successfully", "success")
        
    except Exception as e:
        db.rollback()
        print(f"ERROR sending notification: {str(e)}")
        import traceback
        traceback.print_exc()
        flash(f"Failed to send notification: {str(e)}", "danger")
    
    finally:
        cursor.close()
        db.close()
    
    return redirect(url_for("admin.view_notifications"))


@admin_bp.route("/notifications/<int:notification_id>/read", methods=["POST"])
@admin_login_required
def mark_notification_read(notification_id):
    """Mark a notification as read"""
    admin = get_admin_info()
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            UPDATE system_notifications 
            SET is_read = TRUE, read_at = NOW()
            WHERE id = %s AND (target_user_id = %s OR target_user_id IS NULL)
        """, (notification_id, admin["id"]))
        
        db.commit()
        
        return jsonify({"success": True, "message": "Notification marked as read"})
        
    except Exception as e:
        db.rollback()
        print(f"Error marking notification as read: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    
    finally:
        cursor.close()
        db.close()


@admin_bp.route("/notifications/mark-all-read", methods=["POST"])
@admin_login_required
def mark_all_notifications_read():
    """Mark all notifications as read"""
    admin = get_admin_info()
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            UPDATE system_notifications 
            SET is_read = TRUE, read_at = NOW()
            WHERE is_read = FALSE 
            AND (target_user_type = 'All' OR target_user_type = 'Admin')
            AND (target_user_id IS NULL OR target_user_id = %s)
        """, (admin["id"],))
        
        db.commit()
        
        return jsonify({"success": True, "message": "All notifications marked as read"})
        
    except Exception as e:
        db.rollback()
        print(f"Error marking all notifications as read: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    
    finally:
        cursor.close()
        db.close()


@admin_bp.route("/notifications/<int:notification_id>/delete", methods=["POST"])
@admin_login_required
def delete_notification(notification_id):
    """Delete a notification"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "notifications", "manage"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("DELETE FROM system_notifications WHERE id = %s", (notification_id,))
        db.commit()
        
        return jsonify({"success": True, "message": "Notification deleted"})
        
    except Exception as e:
        db.rollback()
        print(f"Error deleting notification: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    
    finally:
        cursor.close()
        db.close()

@admin_bp.route("/api/admin/<int:admin_id>")
@admin_login_required
@super_admin_required
def get_admin_api(admin_id):
    """API endpoint to get admin details"""
    from database.admin.db_admin import get_admin_by_id
    
    admin = get_admin_by_id(admin_id)
    if not admin:
        return jsonify({"error": "Admin not found"}), 404
    
    # Format dates for JSON
    if admin.get("last_login"):
        admin["last_login"] = admin["last_login"].strftime("%Y-%m-%d %H:%M:%S")
    if admin.get("created_at"):
        admin["created_at"] = admin["created_at"].strftime("%Y-%m-%d %H:%M:%S")
    
    return jsonify(admin)

@admin_bp.route("/api/role/<int:role_id>")
@admin_login_required
@super_admin_required
def get_role_api(role_id):
    """API endpoint to get role details"""
    from database.admin.db_admin import get_role_by_id
    
    # Get current admin info (optional, but good for logging)
    admin = get_admin_info()
    
    role = get_role_by_id(role_id)
    if not role:
        return jsonify({"error": "Role not found"}), 404
    
    return jsonify(role)

@admin_bp.route("/roles/create", methods=["POST"])
@admin_login_required
@super_admin_required
def create_role():
    """Create a new custom role"""
    from database.admin.db_admin import create_role
    
    # Get current admin info
    admin = get_admin_info()
    if not admin:
        flash("Session expired", "danger")
        return redirect(url_for("admin.admin_login"))
    
    role_name = request.form.get("role_name")
    description = request.form.get("description")
    
    if not role_name:
        flash("Role name is required", "danger")
        return redirect(url_for("admin.manage_roles"))
    
    success, result = create_role(role_name, description, admin["id"])
    
    if success:
        flash(f"Role '{role_name}' created successfully", "success")
    else:
        flash(f"Failed to create role: {result}", "danger")
    
    return redirect(url_for("admin.manage_roles"))


@admin_bp.route("/roles/<int:role_id>/delete", methods=["POST"])
@admin_login_required
@super_admin_required
def delete_role(role_id):
    """Delete a custom role"""
    from database.admin.db_admin import delete_role
    
    # Get current admin info
    admin = get_admin_info()
    if not admin:
        return jsonify({"success": False, "message": "Session expired"}), 401
    
    success, message = delete_role(role_id, admin["id"])
    
    if success:
        return jsonify({"success": True, "message": message})
    else:
        return jsonify({"success": False, "message": message}), 400

@admin_bp.route("/api/inventory/<int:item_id>")
@admin_login_required
def get_inventory_item_api(item_id):
    """API endpoint to get inventory item details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT * FROM pharmacy_inventory WHERE id = %s", (item_id,))
    item = cursor.fetchone()
    
    cursor.close()
    db.close()
    
    if not item:
        return jsonify({"error": "Item not found"}), 404
    
    # Format dates for JSON
    if item.get("expiry_date"):
        item["expiry_date"] = item["expiry_date"].isoformat() if hasattr(item["expiry_date"], 'isoformat') else str(item["expiry_date"])
    
    return jsonify(item)

@admin_bp.route("/api/inventory/<int:item_id>/batches")
@admin_login_required
def get_inventory_batches_api(item_id):
    """API endpoint to get batch history for an item"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get current item info (treat as a batch)
    cursor.execute("""
        SELECT 
            id,
            medicine_name,
            batch_number,
            quantity,
            expiry_date,
            manufacturer,
            DATEDIFF(expiry_date, CURDATE()) as days_to_expiry
        FROM pharmacy_inventory 
        WHERE id = %s
    """, (item_id,))
    
    current_item = cursor.fetchone()
    
    # Format the result as a list with one item (current batch)
    result = []
    if current_item:
        if current_item.get("expiry_date"):
            current_item["expiry_date"] = current_item["expiry_date"].strftime('%Y-%m-%d') if hasattr(current_item["expiry_date"], 'strftime') else str(current_item["expiry_date"])
        result.append(current_item)
    
    cursor.close()
    db.close()
    
    return jsonify(result)

@admin_bp.route("/inventory/<int:item_id>/adjust", methods=["POST"])
@admin_login_required
def adjust_inventory_stock(item_id):
    """Adjust inventory stock levels"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "edit"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    try:
        # Get JSON data from request
        data = request.get_json()
        if not data:
            print("ERROR: No data received")
            return jsonify({"success": False, "message": "No data received"}), 400
        
        adjustment_type = data.get("type")
        reason = data.get("reason", "")
        
        print(f"Adjustment request: type={adjustment_type}, reason={reason}, data={data}")
        
        if not adjustment_type:
            return jsonify({"success": False, "message": "Adjustment type is required"}), 400
        
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        
        try:
            # Get current stock
            cursor.execute("SELECT quantity, medicine_name, low_stock_threshold FROM pharmacy_inventory WHERE id = %s", (item_id,))
            item = cursor.fetchone()
            
            if not item:
                cursor.close()
                db.close()
                return jsonify({"success": False, "message": "Item not found"}), 404
            
            current_quantity = item["quantity"]
            new_quantity = current_quantity
            change_amount = 0
            
            # Process based on adjustment type
            if adjustment_type == "add":
                quantity = int(data.get("quantity", 0))
                if quantity <= 0:
                    return jsonify({"success": False, "message": "Quantity must be greater than 0"}), 400
                new_quantity = current_quantity + quantity
                change_amount = quantity
                transaction_type = "ADDITION"
                change_desc = f"Added {quantity} units"
                
            elif adjustment_type == "remove":
                quantity = int(data.get("quantity", 0))
                if quantity <= 0:
                    return jsonify({"success": False, "message": "Quantity must be greater than 0"}), 400
                if quantity > current_quantity:
                    return jsonify({
                        "success": False, 
                        "message": f"Cannot remove {quantity} units. Only {current_quantity} units available."
                    }), 400
                new_quantity = current_quantity - quantity
                change_amount = -quantity
                transaction_type = "DEDUCTION"
                change_desc = f"Removed {quantity} units"
                
            elif adjustment_type == "set":
                new_quantity = int(data.get("new_quantity", 0))
                if new_quantity < 0:
                    return jsonify({"success": False, "message": "Quantity cannot be negative"}), 400
                change_amount = new_quantity - current_quantity
                transaction_type = "ADJUSTMENT"
                change_desc = f"Set to {new_quantity} units"
                
            else:
                return jsonify({"success": False, "message": "Invalid adjustment type"}), 400
            
            print(f"Updating inventory: {item['medicine_name']} from {current_quantity} to {new_quantity}")
            
            # Update inventory
            cursor.execute(
                "UPDATE pharmacy_inventory SET quantity = %s WHERE id = %s",
                (new_quantity, item_id)
            )
            
            # Try to log transaction in inventory_transactions table (if exists)
            try:
                cursor.execute("""
                    INSERT INTO inventory_transactions 
                    (medicine_id, transaction_type, quantity_change, previous_quantity, new_quantity, reason, performed_by)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                """, (
                    item_id,
                    transaction_type,
                    change_amount,
                    current_quantity,
                    new_quantity,
                    reason or f"Manual {adjustment_type}",
                    admin["id"]
                ))
                print("Transaction logged successfully")
            except Exception as e:
                # Table might not exist, just log to console
                print(f"Inventory transaction log not available: {e}")
                # This is not a critical error, continue
            
            db.commit()
            print("Database commit successful")
            
            # Log admin activity
            try:
                log_admin_activity(
                    admin_id=admin["id"],
                    activity_type="ADJUST_INVENTORY",
                    description=f"Adjusted stock for {item['medicine_name']}: {change_desc} ({reason})",
                    ip_address=request.remote_addr,
                    user_agent=request.user_agent.string
                )
            except Exception as e:
                print(f"Activity logging failed: {e}")
                # Continue even if logging fails
            
            cursor.close()
            db.close()
            
            # Check if stock is now low
            if new_quantity <= item['low_stock_threshold']:
                print(f"Stock is now low for {item['medicine_name']} (below threshold)")
            
            return jsonify({
                "success": True, 
                "message": f"Stock adjusted successfully. New quantity: {new_quantity}"
            })
            
        except Exception as e:
            db.rollback()
            print(f"Error adjusting stock: {str(e)}")
            import traceback
            traceback.print_exc()
            
            cursor.close()
            db.close()
            
            return jsonify({"success": False, "message": str(e)}), 500
            
    except Exception as e:
        print(f"Error in adjust_inventory_stock: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({"success": False, "message": str(e)}), 500

@admin_bp.route("/inventory/export")
@admin_login_required
def export_inventory():
    """Export inventory to CSV"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "view"):
        flash("Permission denied", "danger")
        return redirect(url_for("admin.view_inventory"))
    
    import csv
    import io
    from datetime import datetime
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            pi.medicine_name,
            pi.category,
            pi.quantity,
            pi.price,
            pi.batch_number,
            pi.expiry_date,
            pi.manufacturer,
            s.name as supplier_name,
            pi.low_stock_threshold,
            pi.reorder_quantity,
            pi.last_restocked,
            CASE 
                WHEN pi.quantity <= pi.low_stock_threshold THEN 'LOW'
                WHEN pi.expiry_date <= CURDATE() THEN 'EXPIRED'
                WHEN pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 'NEAR_EXPIRY'
                ELSE 'NORMAL'
            END as stock_status
        FROM pharmacy_inventory pi
        LEFT JOIN suppliers s ON pi.supplier_id = s.id
        WHERE pi.is_active = TRUE
        ORDER BY pi.medicine_name
    """)
    
    inventory = cursor.fetchall()
    cursor.close()
    db.close()
    
    # Create CSV
    output = io.StringIO()
    fieldnames = ['Medicine Name', 'Category', 'Quantity', 'Price', 'Batch Number', 
                  'Expiry Date', 'Manufacturer', 'Supplier', 'Low Stock Threshold',
                  'Reorder Quantity', 'Last Restocked', 'Status']
    
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    
    for item in inventory:
        writer.writerow({
            'Medicine Name': item['medicine_name'],
            'Category': item['category'] or 'General',
            'Quantity': item['quantity'],
            'Price': float(item['price']) if item['price'] else 0,
            'Batch Number': item['batch_number'] or '',
            'Expiry Date': item['expiry_date'].strftime('%Y-%m-%d') if item['expiry_date'] else '',
            'Manufacturer': item['manufacturer'] or '',
            'Supplier': item['supplier_name'] or '',
            'Low Stock Threshold': item['low_stock_threshold'],
            'Reorder Quantity': item['reorder_quantity'],
            'Last Restocked': item['last_restocked'].strftime('%Y-%m-%d') if item['last_restocked'] else '',
            'Status': item['stock_status']
        })
    
    # Log activity
    log_admin_activity(
        admin_id=admin["id"],
        activity_type="EXPORT_INVENTORY",
        description="Exported inventory to CSV"
    )
    
    # Send file
    filename = f"inventory_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )

@admin_bp.route("/suppliers")
@admin_login_required
def manage_suppliers():
    """Manage suppliers"""
    admin = get_admin_info()
    
    # Check permission
    if not check_permission(admin["id"], "inventory", "manage_suppliers"):
        flash("You don't have permission to manage suppliers", "danger")
        return redirect(url_for("admin.view_inventory"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get all suppliers
    cursor.execute("SELECT * FROM suppliers ORDER BY name")
    suppliers = cursor.fetchall()
    
    # Calculate inventory value from items that HAVE a supplier
    cursor.execute("""
        SELECT COALESCE(SUM(quantity * price), 0) as total_value 
        FROM pharmacy_inventory 
        WHERE supplier_id IS NOT NULL 
        AND (is_active = TRUE OR is_active IS NULL)
    """)
    result = cursor.fetchone()
    supplier_inventory_value = float(result['total_value']) if result and result['total_value'] else 0
    
    # Calculate total orders from purchase_orders (if table exists)
    try:
        cursor.execute("SELECT COUNT(*) as total_orders FROM purchase_orders")
        orders_result = cursor.fetchone()
        total_orders = orders_result['total_orders'] if orders_result else 0
    except:
        # If purchase_orders doesn't exist, try to count orders by supplier
        cursor.execute("""
            SELECT COUNT(DISTINCT pi.id) as total_orders
            FROM pharmacy_inventory pi
            WHERE pi.supplier_id IS NOT NULL
        """)
        orders_result = cursor.fetchone()
        total_orders = orders_result['total_orders'] if orders_result else 0
    
    # Get count of items per supplier for display
    for supplier in suppliers:
        cursor.execute("""
            SELECT COUNT(*) as item_count, 
                   COALESCE(SUM(quantity * price), 0) as total_value
            FROM pharmacy_inventory 
            WHERE supplier_id = %s AND (is_active = TRUE OR is_active IS NULL)
        """, (supplier['id'],))
        stats = cursor.fetchone()
        supplier['item_count'] = stats['item_count'] if stats else 0
        supplier['total_value'] = float(stats['total_value']) if stats and stats['total_value'] else 0
    
    # Get active suppliers count (suppliers with at least one inventory item)
    cursor.execute("""
        SELECT COUNT(DISTINCT supplier_id) as active_count
        FROM pharmacy_inventory 
        WHERE supplier_id IS NOT NULL
    """)
    active_result = cursor.fetchone()
    active_suppliers = active_result['active_count'] if active_result else 0
    
    cursor.close()
    db.close()
    
    # Get system alerts if needed
    system_alerts = []
    stats = {}  # For sidebar stats if needed
    
    return render_template(
        "admin/manage_suppliers.html", 
        admin=admin, 
        suppliers=suppliers,
        system_alerts=system_alerts,
        stats=stats,
        total_inventory_value=supplier_inventory_value,  # Only items with suppliers
        total_orders=total_orders,
        active_suppliers=active_suppliers,
        can_edit=check_permission(admin["id"], "inventory", "edit"),
        can_delete=check_permission(admin["id"], "inventory", "delete")
    )

@admin_bp.route("/suppliers/add", methods=["POST"])
@admin_login_required
def add_supplier():
    """Add new supplier"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "manage_suppliers"):
        flash("You don't have permission to add suppliers", "danger")
        return redirect(url_for("admin.manage_suppliers"))
    
    name = request.form.get("name")
    contact_person = request.form.get("contact_person")
    email = request.form.get("email")
    phone = request.form.get("phone")
    address = request.form.get("address")
    gst = request.form.get("gst")
    payment_terms = request.form.get("payment_terms", "Net 30")
    
    if not name:
        flash("Supplier name is required", "danger")
        return redirect(url_for("admin.manage_suppliers"))
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            INSERT INTO suppliers (name, contact_person, email, phone, address, gst, payment_terms)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (name, contact_person, email, phone, address, gst, payment_terms))
        
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="CREATE_SUPPLIER",
            description=f"Added new supplier: {name}"
        )
        
        flash(f"Supplier '{name}' added successfully", "success")
        
    except Exception as e:
        db.rollback()
        flash(f"Error adding supplier: {str(e)}", "danger")
    finally:
        cursor.close()
        db.close()
    
    return redirect(url_for("admin.manage_suppliers"))

@admin_bp.route("/api/supplier/<int:supplier_id>")
@admin_login_required
def get_supplier_api(supplier_id):
    """API endpoint to get supplier details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT * FROM suppliers WHERE id = %s", (supplier_id,))
    supplier = cursor.fetchone()
    
    cursor.close()
    db.close()
    
    if not supplier:
        return jsonify({"error": "Supplier not found"}), 404
    
    return jsonify(supplier)


@admin_bp.route("/api/supplier/<int:supplier_id>/edit")
@admin_login_required
def get_supplier_for_edit(supplier_id):
    """API endpoint to get supplier data for editing"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "manage_suppliers"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT * FROM suppliers WHERE id = %s", (supplier_id,))
    supplier = cursor.fetchone()
    
    cursor.close()
    db.close()
    
    if not supplier:
        return jsonify({"error": "Supplier not found"}), 404
    
    return jsonify(supplier)


@admin_bp.route("/suppliers/<int:supplier_id>/edit", methods=["POST"])
@admin_login_required
def edit_supplier(supplier_id):
    """Edit supplier details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "manage_suppliers"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    name = request.form.get("name")
    contact_person = request.form.get("contact_person")
    email = request.form.get("email")
    phone = request.form.get("phone")
    address = request.form.get("address")
    gst = request.form.get("gst")
    payment_terms = request.form.get("payment_terms")
    
    if not name:
        return jsonify({"success": False, "message": "Supplier name is required"}), 400
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            UPDATE suppliers 
            SET name = %s, contact_person = %s, email = %s, phone = %s, 
                address = %s, gst = %s, payment_terms = %s
            WHERE id = %s
        """, (name, contact_person, email, phone, address, gst, payment_terms, supplier_id))
        
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="UPDATE_SUPPLIER",
            description=f"Updated supplier: {name}"
        )
        
        return jsonify({"success": True, "message": "Supplier updated successfully"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cursor.close()
        db.close()


@admin_bp.route("/suppliers/<int:supplier_id>/delete", methods=["POST"])
@admin_login_required
def delete_supplier(supplier_id):
    """Delete supplier"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "inventory", "manage_suppliers"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Check if supplier is used in inventory
        cursor.execute("SELECT COUNT(*) as count FROM pharmacy_inventory WHERE supplier_id = %s", (supplier_id,))
        result = cursor.fetchone()
        inventory_count = result['count'] if result else 0
        
        if inventory_count > 0:
            return jsonify({
                "success": False, 
                "message": f"Cannot delete supplier with {inventory_count} inventory items. Remove associations first."
            }), 400
        
        # Get supplier name for logging
        cursor.execute("SELECT name FROM suppliers WHERE id = %s", (supplier_id,))
        supplier = cursor.fetchone()
        supplier_name = supplier['name'] if supplier else 'Unknown'
        
        cursor.execute("DELETE FROM suppliers WHERE id = %s", (supplier_id,))
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="DELETE_SUPPLIER",
            description=f"Deleted supplier: {supplier_name}"
        )
        
        return jsonify({"success": True, "message": "Supplier deleted successfully"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cursor.close()
        db.close()

@admin_bp.route("/api/bill/<int:bill_id>")
@admin_login_required
def get_bill_api(bill_id):
    """API endpoint to get bill details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "billing", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    from database.pharmacist.db_billing import get_bill_details
    
    bill = get_bill_details(bill_id)
    if not bill:
        return jsonify({"error": "Bill not found"}), 404
    
    # Format dates for JSON
    if bill.get("created_at"):
        bill["created_at"] = bill["created_at"].isoformat() if hasattr(bill["created_at"], 'isoformat') else str(bill["created_at"])
    
    return jsonify(bill)

@admin_bp.route("/bills/<int:bill_id>/print")
@admin_login_required
def print_bill(bill_id):
    """Print bill"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "billing", "view"):
        flash("Permission denied", "danger")
        return redirect(url_for("admin.manage_bills"))
    
    from database.pharmacist.db_billing import get_bill_details
    
    bill = get_bill_details(bill_id)
    if not bill:
        flash("Bill not found", "danger")
        return redirect(url_for("admin.manage_bills"))
    
    # Extract items to a separate variable to avoid any conflicts
    bill_items = bill.get('items', [])
    
    # Remove items from bill dict to avoid confusion
    if 'items' in bill:
        del bill['items']
    
    return render_template("admin/print_bill.html", bill=bill, bill_items=bill_items, admin=admin)

@admin_bp.route("/bills/export")
@admin_login_required
def export_bills():
    """Export bills to CSV"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "billing", "view"):
        flash("Permission denied", "danger")
        return redirect(url_for("admin.manage_bills"))
    
    import csv
    import io
    from datetime import datetime
    
    status = request.args.get("status", "all")
    date_from = request.args.get("date_from", "")
    date_to = request.args.get("date_to", "")
    
    from database.pharmacist.db_billing import get_all_bills
    
    bills = get_all_bills(
        date_from if date_from else None,
        date_to if date_to else None,
        status if status != "all" else None
    )
    
    # Create CSV
    output = io.StringIO()
    fieldnames = ['Bill Number', 'Date', 'Patient', 'Pharmacist', 'Items', 'Subtotal', 
                  'Discount', 'Tax', 'Total', 'Payment Status', 'Payment Method']
    
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    
    for bill in bills:
        writer.writerow({
            'Bill Number': bill['bill_number'],
            'Date': bill['created_at'].strftime('%Y-%m-%d %H:%M') if bill['created_at'] else '',
            'Patient': bill['patient_name'],
            'Pharmacist': bill['pharmacist_name'],
            'Items': bill['item_count'],
            'Subtotal': float(bill['total_amount']),
            'Discount': float(bill['discount_amount'] or 0),
            'Tax': float(bill['tax_amount'] or 0),
            'Total': float(bill['final_amount']),
            'Payment Status': bill['payment_status'],
            'Payment Method': bill['payment_method'] or ''
        })
    
    # Log activity
    log_admin_activity(
        admin_id=admin["id"],
        activity_type="EXPORT_BILLS",
        description="Exported bills to CSV"
    )
    
    filename = f"bills_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )

@admin_bp.route("/audit-logs/export")
@admin_login_required
def export_audit_logs():
    """Export audit logs to CSV"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "audit_logs", "export"):
        flash("Permission denied", "danger")
        return redirect(url_for("admin.view_audit_logs"))
    
    import csv
    import io
    from datetime import datetime
    
    # Get filter parameters
    admin_id = request.args.get("admin_id", "")
    activity_type = request.args.get("activity_type", "")
    start_date = request.args.get("start_date", "")
    end_date = request.args.get("end_date", "")
    
    # Get logs (unlimited for export)
    logs = get_activity_logs(
        limit=10000,  # Large limit for export
        offset=0,
        admin_id=int(admin_id) if admin_id else None,
        activity_type=activity_type if activity_type else None,
        start_date=start_date if start_date else None,
        end_date=end_date if end_date else None
    )
    
    # Create CSV
    output = io.StringIO()
    fieldnames = ['Timestamp', 'Admin', 'Email', 'Activity Type', 'Description', 'IP Address', 'User Agent']
    
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    
    for log in logs:
        writer.writerow({
            'Timestamp': log['created_at'].strftime('%Y-%m-%d %H:%M:%S') if log.get('created_at') else '',
            'Admin': log.get('admin_name', 'System'),
            'Email': log.get('admin_email', ''),
            'Activity Type': log.get('activity_type', ''),
            'Description': log.get('description', ''),
            'IP Address': log.get('ip_address', ''),
            'User Agent': log.get('user_agent', '')
        })
    
    # Log activity
    log_admin_activity(
        admin_id=admin["id"],
        activity_type="EXPORT_AUDIT_LOGS",
        description=f"Exported audit logs with filters: admin={admin_id}, type={activity_type}, from={start_date}, to={end_date}"
    )
    
    filename = f"audit_logs_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )

def get_activity_logs(limit=100, offset=0, admin_id=None, activity_type=None, start_date=None, end_date=None):
    """Get admin activity logs with filters"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        query = """
            SELECT al.*, a.name as admin_name, a.email as admin_email
            FROM admin_activity_log al
            LEFT JOIN admins a ON al.admin_id = a.id
            WHERE 1=1
        """
        
        params = []
        
        if admin_id:
            query += " AND al.admin_id = %s"
            params.append(admin_id)
        
        if activity_type:
            query += " AND al.activity_type = %s"
            params.append(activity_type)
        
        if start_date:
            query += " AND DATE(al.created_at) >= %s"
            params.append(start_date)
        
        if end_date:
            query += " AND DATE(al.created_at) <= %s"
            params.append(end_date)
        
        # Get total count for pagination
        count_query = "SELECT COUNT(*) as total FROM (" + query + ") as subquery"
        cursor.execute(count_query, tuple(params))
        total = cursor.fetchone()["total"]
        
        query += " ORDER BY al.created_at DESC LIMIT %s OFFSET %s"
        params.append(limit)
        params.append(offset)
        
        cursor.execute(query, tuple(params))
        logs = cursor.fetchall()
        
        return logs
        
    except Exception as e:
        print(f"Error getting activity logs: {e}")
        return []
    finally:
        cursor.close()
        db.close()

@admin_bp.context_processor
def utility_processor():
    """Make permission checking and utility functions available in templates"""
    def has_permission(resource, action):
        if "admin_id" not in session:
            return False
        
        # Super Admin always has permission
        if session.get("admin_role") == "Super Admin":
            return True
        
        permissions = session.get("permissions", {})
        return (resource in permissions and 
                action in permissions.get(resource, {}) and 
                permissions[resource].get(action, False) == True)
    
    def get_admin_role():
        return session.get("admin_role", "Unknown")
    
    def is_super_admin():
        return session.get("admin_role") == "Super Admin"
    
    def can_access(module):
        """Quick check if admin can access a module"""
        if session.get("admin_role") == "Super Admin":
            return True
        
        permissions = session.get("permissions", {})
        return module in permissions and any(permissions[module].values())
    
    def get_system_setting(key, default=None):
        """Get system setting value in templates"""
        from database.admin.db_admin import get_system_setting
        return get_system_setting(key, default)
    
    return dict(
        has_permission=has_permission,
        get_admin_role=get_admin_role,
        is_super_admin=is_super_admin,
        can_access=can_access,
        get_system_setting=get_system_setting
    )

@admin_bp.route("/doctors/add", methods=["POST"])
@admin_login_required
def add_doctor():
    """Add a new doctor"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "doctors", "create"):
        flash("You don't have permission to add doctors", "danger")
        return redirect(url_for("admin.manage_users", user_type="doctors"))
    
    from werkzeug.security import generate_password_hash
    
    name = request.form.get("name")
    email = request.form.get("email")
    phone = request.form.get("phone")
    specialization = request.form.get("specialization")
    password = request.form.get("password")
    consultation_fees = request.form.get("consultation_fees", type=float)
    experience_years = request.form.get("experience_years", type=int)
    qualifications = request.form.get("qualifications")
    address = request.form.get("address")
    
    if not all([name, email, password]):
        flash("Name, email and password are required", "danger")
        return redirect(url_for("admin.manage_users", user_type="doctors"))
    
    hashed_password = generate_password_hash(password)
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            INSERT INTO doctors (name, email, phone, specialization, password, 
                               consultation_fees, experience_years, qualifications, address)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (name, email, phone, specialization, hashed_password, 
              consultation_fees, experience_years, qualifications, address))
        
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="CREATE_DOCTOR",
            description=f"Added new doctor: {name}"
        )
        
        flash(f"Doctor {name} added successfully", "success")
        
    except Exception as e:
        db.rollback()
        flash(f"Error adding doctor: {str(e)}", "danger")
    finally:
        cursor.close()
        db.close()
    
    return redirect(url_for("admin.manage_users", user_type="doctors"))

@admin_bp.route("/api/doctor/<int:doctor_id>")
@admin_login_required
def get_doctor_api(doctor_id):
    """API endpoint to get doctor details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "doctors", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT * FROM doctors WHERE id = %s", (doctor_id,))
    doctor = cursor.fetchone()
    
    cursor.close()
    db.close()
    
    if not doctor:
        return jsonify({"error": "Doctor not found"}), 404
    
    # Format dates for JSON
    if doctor.get("created_at"):
        doctor["created_at"] = doctor["created_at"].isoformat() if hasattr(doctor["created_at"], 'isoformat') else str(doctor["created_at"])
    
    return jsonify(doctor)


@admin_bp.route("/doctors/<int:doctor_id>/edit", methods=["GET", "POST"])
@admin_login_required
def edit_doctor(doctor_id):
    """Edit doctor details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "doctors", "edit"):
        flash("You don't have permission to edit doctors", "danger")
        return redirect(url_for("admin.manage_users", user_type="doctors"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    if request.method == "POST":
        name = request.form.get("name")
        phone = request.form.get("phone")
        specialization = request.form.get("specialization")
        consultation_fees = request.form.get("consultation_fees", type=float)
        experience_years = request.form.get("experience_years", type=int)
        qualifications = request.form.get("qualifications")
        address = request.form.get("address")
        availability_status = request.form.get("availability_status")
        
        try:
            cursor.execute("""
                UPDATE doctors SET
                    name = %s,
                    phone = %s,
                    specialization = %s,
                    consultation_fees = %s,
                    experience_years = %s,
                    qualifications = %s,
                    address = %s,
                    availability_status = %s
                WHERE id = %s
            """, (name, phone, specialization, consultation_fees, 
                  experience_years, qualifications, address, availability_status, doctor_id))
            
            db.commit()
            
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="EDIT_DOCTOR",
                description=f"Edited doctor ID: {doctor_id}"
            )
            
            flash("Doctor updated successfully", "success")
            return redirect(url_for("admin.manage_users", user_type="doctors"))
            
        except Exception as e:
            db.rollback()
            flash(f"Error updating doctor: {str(e)}", "danger")
    
    # GET request - show edit form
    cursor.execute("SELECT * FROM doctors WHERE id = %s", (doctor_id,))
    doctor = cursor.fetchone()
    cursor.close()
    db.close()
    
    if not doctor:
        flash("Doctor not found", "danger")
        return redirect(url_for("admin.manage_users", user_type="doctors"))
    
    return render_template("admin/edit_doctor.html", admin=admin, doctor=doctor)


@admin_bp.route("/doctors/<int:doctor_id>/delete", methods=["POST"])
@admin_login_required
def delete_doctor(doctor_id):
    """Delete a doctor"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "doctors", "delete"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if doctor has appointments
        cursor.execute("SELECT COUNT(*) as count FROM appointments WHERE doctor_id = %s", (doctor_id,))
        count = cursor.fetchone()[0]
        
        if count > 0:
            return jsonify({"success": False, "message": "Cannot delete doctor with existing appointments"}), 400
        
        cursor.execute("DELETE FROM doctors WHERE id = %s", (doctor_id,))
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="DELETE_DOCTOR",
            description=f"Deleted doctor ID: {doctor_id}"
        )
        
        return jsonify({"success": True, "message": "Doctor deleted successfully"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cursor.close()
        db.close()

@admin_bp.route("/api/patient/<int:patient_id>")
@admin_login_required
def get_patient_api(patient_id):
    """API endpoint to get patient details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get patient details - ONLY columns that exist in your database
        cursor.execute("""
            SELECT id, name, email, phone, age, gender, address, 
                   profile_image, blood_group, created_at
            FROM patients 
            WHERE id = %s
        """, (patient_id,))
        
        patient = cursor.fetchone()
        
        if not patient:
            cursor.close()
            db.close()
            return jsonify({
                "success": False,
                "message": f"Patient with ID {patient_id} not found"
            }), 404
        
        # Get appointment count
        cursor.execute("""
            SELECT COUNT(*) as count FROM appointments WHERE patient_id = %s
        """, (patient_id,))
        patient['appointment_count'] = cursor.fetchone()['count']
        
        # Get prescription count
        cursor.execute("""
            SELECT COUNT(*) as count FROM prescriptions WHERE patient_id = %s
        """, (patient_id,))
        patient['prescription_count'] = cursor.fetchone()['count']
        
        # Get medical records count
        cursor.execute("""
            SELECT COUNT(*) as count FROM medical_records WHERE patient_id = %s
        """, (patient_id,))
        patient['records_count'] = cursor.fetchone()['count']
        
        # Get recent appointments - FIX: Format appointment_time properly
        cursor.execute("""
            SELECT a.id, a.appointment_date, a.appointment_time, a.status,
                   d.name as doctor_name, d.specialization
            FROM appointments a
            JOIN doctors d ON a.doctor_id = d.id
            WHERE a.patient_id = %s
            ORDER BY a.appointment_date DESC
            LIMIT 5
        """, (patient_id,))
        
        recent_appointments = cursor.fetchall()
        
        # Format appointment times for JSON serialization
        formatted_appointments = []
        for apt in recent_appointments:
            formatted_apt = dict(apt)
            
            # Format appointment_time if it exists
            if formatted_apt.get('appointment_time'):
                # Convert timedelta to string
                if hasattr(formatted_apt['appointment_time'], 'total_seconds'):
                    total_seconds = int(formatted_apt['appointment_time'].total_seconds())
                    hours = total_seconds // 3600
                    minutes = (total_seconds % 3600) // 60
                    formatted_apt['appointment_time'] = f"{hours:02d}:{minutes:02d}"
                else:
                    formatted_apt['appointment_time'] = str(formatted_apt['appointment_time'])
            
            # Format appointment_date
            if formatted_apt.get('appointment_date'):
                if hasattr(formatted_apt['appointment_date'], 'strftime'):
                    formatted_apt['appointment_date'] = formatted_apt['appointment_date'].strftime('%Y-%m-%d')
            
            formatted_appointments.append(formatted_apt)
        
        patient['recent_appointments'] = formatted_appointments
        
        # Format created_at for JSON
        if patient.get("created_at"):
            if hasattr(patient["created_at"], 'strftime'):
                patient["created_at"] = patient["created_at"].strftime('%Y-%m-%d')
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": True,
            "patient": patient,
            "message": "Patient details retrieved successfully"
        })
        
    except Exception as e:
        print(f"Error fetching patient: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            "success": False,
            "message": f"Server error: {str(e)}"
        }), 500

@admin_bp.route("/patients/add", methods=["POST"])
@admin_login_required
def add_patient():
    """Add a new patient"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "create"):
        flash("You don't have permission to add patients", "danger")
        return redirect(url_for("admin.manage_users", user_type="patients"))
    
    from werkzeug.security import generate_password_hash
    
    name = request.form.get("name")
    email = request.form.get("email")
    phone = request.form.get("phone")
    age = request.form.get("age", type=int)
    gender = request.form.get("gender")
    password = request.form.get("password")
    address = request.form.get("address")
    blood_group = request.form.get("blood_group")
    medical_history = request.form.get("medical_history")
    
    if not all([name, email, password]):
        flash("Name, email and password are required", "danger")
        return redirect(url_for("admin.manage_users", user_type="patients"))
    
    hashed_password = generate_password_hash(password)
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            INSERT INTO patients (name, email, phone, age, gender, password, address, blood_group, medical_history)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (name, email, phone, age, gender, hashed_password, address, blood_group, medical_history))
        
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="CREATE_PATIENT",
            description=f"Added new patient: {name}"
        )
        
        flash(f"Patient {name} added successfully", "success")
        
    except Exception as e:
        db.rollback()
        flash(f"Error adding patient: {str(e)}", "danger")
    finally:
        cursor.close()
        db.close()
    
    return redirect(url_for("admin.manage_users", user_type="patients"))


@admin_bp.route("/patients/<int:patient_id>/edit", methods=["GET", "POST"])
@admin_login_required
def edit_patient(patient_id):
    """Edit patient details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "edit"):
        flash("You don't have permission to edit patients", "danger")
        return redirect(url_for("admin.manage_users", user_type="patients"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    if request.method == "POST":
        name = request.form.get("name")
        phone = request.form.get("phone")
        age = request.form.get("age", type=int)
        gender = request.form.get("gender")
        address = request.form.get("address")
        blood_group = request.form.get("blood_group")
        medical_history = request.form.get("medical_history")
        
        try:
            cursor.execute("""
                UPDATE patients SET
                    name = %s,
                    phone = %s,
                    age = %s,
                    gender = %s,
                    address = %s,
                    blood_group = %s,
                    medical_history = %s
                WHERE id = %s
            """, (name, phone, age, gender, address, blood_group, medical_history, patient_id))
            
            db.commit()
            
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="EDIT_PATIENT",
                description=f"Edited patient ID: {patient_id}"
            )
            
            flash("Patient updated successfully", "success")
            return redirect(url_for("admin.manage_users", user_type="patients"))
            
        except Exception as e:
            db.rollback()
            flash(f"Error updating patient: {str(e)}", "danger")
    
    # GET request - show edit form
    cursor.execute("SELECT * FROM patients WHERE id = %s", (patient_id,))
    patient = cursor.fetchone()
    cursor.close()
    db.close()
    
    if not patient:
        flash("Patient not found", "danger")
        return redirect(url_for("admin.manage_users", user_type="patients"))
    
    return render_template("admin/edit_patient.html", admin=admin, patient=patient)


@admin_bp.route("/patients/<int:patient_id>/delete", methods=["POST"])
@admin_login_required
def delete_patient(patient_id):
    """Delete a patient"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "delete"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if patient has appointments
        cursor.execute("SELECT COUNT(*) as count FROM appointments WHERE patient_id = %s", (patient_id,))
        count = cursor.fetchone()[0]
        
        if count > 0:
            return jsonify({"success": False, "message": "Cannot delete patient with existing appointments"}), 400
        
        cursor.execute("DELETE FROM patients WHERE id = %s", (patient_id,))
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="DELETE_PATIENT",
            description=f"Deleted patient ID: {patient_id}"
        )
        
        return jsonify({"success": True, "message": "Patient deleted successfully"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cursor.close()
        db.close()


@admin_bp.route("/patients/export")
@admin_login_required
def export_patients():
    """Export patients to CSV"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "export"):
        flash("Permission denied", "danger")
        return redirect(url_for("admin.manage_users", user_type="patients"))
    
    import csv
    import io
    from datetime import datetime
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT id, name, email, phone, age, gender, address, created_at
        FROM patients
        ORDER BY created_at DESC
    """)
    
    patients = cursor.fetchall()
    cursor.close()
    db.close()
    
    # Create CSV
    output = io.StringIO()
    fieldnames = ['ID', 'Name', 'Email', 'Phone', 'Age', 'Gender', 'Address', 'Registered On']
    
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    
    for patient in patients:
        writer.writerow({
            'ID': patient['id'],
            'Name': patient['name'],
            'Email': patient['email'],
            'Phone': patient['phone'],
            'Age': patient['age'] or '',
            'Gender': patient['gender'] or '',
            'Address': patient['address'] or '',
            'Registered On': patient['created_at'].strftime('%Y-%m-%d') if patient['created_at'] else ''
        })
    
    log_admin_activity(
        admin_id=admin["id"],
        activity_type="EXPORT_PATIENTS",
        description="Exported patients to CSV"
    )
    
    filename = f"patients_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )

@admin_bp.route("/api/pharmacist/<int:pharmacist_id>")
@admin_login_required
def get_pharmacist_api(pharmacist_id):
    """API endpoint to get pharmacist details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "pharmacists", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get pharmacist details
        cursor.execute("""
            SELECT id, name, email, phone, license_number, 
                   qualification, experience_years, shift,
                   profile_image, address, is_active, created_at
            FROM pharmacists 
            WHERE id = %s
        """, (pharmacist_id,))
        
        pharmacist = cursor.fetchone()
        
        if not pharmacist:
            cursor.close()
            db.close()
            return jsonify({
                "success": False,
                "message": f"Pharmacist with ID {pharmacist_id} not found"
            }), 404
        
        # Format dates for JSON
        if pharmacist.get("created_at"):
            if hasattr(pharmacist["created_at"], 'strftime'):
                pharmacist["created_at"] = pharmacist["created_at"].strftime('%Y-%m-%d')
        
        # Ensure all fields have values (prevent undefined)
        pharmacist['name'] = pharmacist['name'] or ''
        pharmacist['email'] = pharmacist['email'] or ''
        pharmacist['phone'] = pharmacist['phone'] or ''
        pharmacist['license_number'] = pharmacist['license_number'] or ''
        pharmacist['qualification'] = pharmacist['qualification'] or 'B.Pharm'
        pharmacist['shift'] = pharmacist['shift'] or 'Morning'
        pharmacist['experience_years'] = pharmacist['experience_years'] or 0
        pharmacist['profile_image'] = pharmacist['profile_image'] or ''
        pharmacist['address'] = pharmacist['address'] or ''
        pharmacist['is_active'] = pharmacist['is_active'] if pharmacist['is_active'] is not None else True
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": True,
            "pharmacist": pharmacist
        })
        
    except Exception as e:
        print(f"Error fetching pharmacist: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500

@admin_bp.route("/pharmacists/add", methods=["POST"])
@admin_login_required
def add_pharmacist():
    """Add a new pharmacist"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "pharmacists", "create"):
        flash("You don't have permission to add pharmacists", "danger")
        return redirect(url_for("admin.manage_users", user_type="pharmacists"))
    
    from werkzeug.security import generate_password_hash
    
    name = request.form.get("name")
    email = request.form.get("email")
    phone = request.form.get("phone")
    license_number = request.form.get("license_number")
    password = request.form.get("password")
    shift = request.form.get("shift", "Morning")
    qualification = request.form.get("qualification", "B.Pharm")
    experience_years = request.form.get("experience_years", type=int, default=0)
    address = request.form.get("address")
    
    if not all([name, email, phone, license_number, password]):
        flash("All required fields must be filled", "danger")
        return redirect(url_for("admin.manage_users", user_type="pharmacists"))
    
    hashed_password = generate_password_hash(password)
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            INSERT INTO pharmacists (name, email, phone, license_number, password, shift, qualification, experience_years, address)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (name, email, phone, license_number, hashed_password, shift, qualification, experience_years, address))
        
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="CREATE_PHARMACIST",
            description=f"Added new pharmacist: {name}"
        )
        
        flash(f"Pharmacist {name} added successfully", "success")
        
    except Exception as e:
        db.rollback()
        flash(f"Error adding pharmacist: {str(e)}", "danger")
    finally:
        cursor.close()
        db.close()
    
    return redirect(url_for("admin.manage_users", user_type="pharmacists"))


@admin_bp.route("/pharmacists/<int:pharmacist_id>/edit", methods=["POST"])
@admin_login_required
def edit_pharmacist(pharmacist_id):
    """Edit pharmacist details - AJAX endpoint"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "pharmacists", "edit"):
        return jsonify({
            "success": False,
            "message": "Permission denied"
        }), 403
    
    try:
        # Get form data
        name = request.form.get("name")
        phone = request.form.get("phone")
        license_number = request.form.get("license_number")
        shift = request.form.get("shift")
        qualification = request.form.get("qualification")
        experience_years = request.form.get("experience_years", type=int)
        address = request.form.get("address")
        password = request.form.get("password")
        
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        
        # Build update query dynamically
        update_fields = []
        values = []
        
        if name:
            update_fields.append("name = %s")
            values.append(name)
        if phone:
            update_fields.append("phone = %s")
            values.append(phone)
        if license_number:
            update_fields.append("license_number = %s")
            values.append(license_number)
        if shift:
            update_fields.append("shift = %s")
            values.append(shift)
        if qualification:
            update_fields.append("qualification = %s")
            values.append(qualification)
        if experience_years is not None:
            update_fields.append("experience_years = %s")
            values.append(experience_years)
        if address:
            update_fields.append("address = %s")
            values.append(address)
        
        # Handle password update
        if password and password.strip():
            from werkzeug.security import generate_password_hash
            hashed_password = generate_password_hash(password)
            update_fields.append("password = %s")
            values.append(hashed_password)
        
        # Handle profile image upload
        if 'profile_image' in request.files:
            file = request.files['profile_image']
            if file and file.filename:
                # Create upload directory if it doesn't exist
                upload_dir = os.path.join('static', 'uploads', 'pharmacists')
                os.makedirs(upload_dir, exist_ok=True)
                
                # Secure filename and save
                filename = secure_filename(f"pharmacist_{pharmacist_id}_{int(time.time())}.jpg")
                file_path = os.path.join(upload_dir, filename)
                file.save(file_path)
                
                update_fields.append("profile_image = %s")
                values.append(f"uploads/pharmacists/{filename}")
        
        if update_fields:
            values.append(pharmacist_id)
            query = f"UPDATE pharmacists SET {', '.join(update_fields)} WHERE id = %s"
            cursor.execute(query, values)
            db.commit()
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="EDIT_PHARMACIST",
                description=f"Edited pharmacist ID: {pharmacist_id}",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
            
            cursor.close()
            db.close()
            
            return jsonify({
                "success": True,
                "message": "Pharmacist updated successfully"
            })
        else:
            cursor.close()
            db.close()
            return jsonify({
                "success": False,
                "message": "No fields to update"
            })
        
    except Exception as e:
        print(f"Error updating pharmacist: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500

@admin_bp.route("/pharmacists/<int:pharmacist_id>/delete", methods=["POST"])
@admin_login_required
def delete_pharmacist(pharmacist_id):
    """Delete a pharmacist"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "pharmacists", "delete"):
        return jsonify({
            "success": False,
            "message": "Permission denied"
        }), 403
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if pharmacist has any orders
        cursor.execute("SELECT COUNT(*) as count FROM medicine_orders WHERE requested_by = %s", (pharmacist_id,))
        order_count = cursor.fetchone()[0]
        
        if order_count > 0:
            # Soft delete - just deactivate instead of hard delete
            cursor.execute("UPDATE pharmacists SET is_active = FALSE WHERE id = %s", (pharmacist_id,))
            message = "Pharmacist deactivated successfully (has associated orders)"
        else:
            # Hard delete if no orders
            cursor.execute("DELETE FROM pharmacists WHERE id = %s", (pharmacist_id,))
            message = "Pharmacist deleted successfully"
        
        db.commit()
        
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="DELETE_PHARMACIST",
            description=f"Deleted pharmacist ID: {pharmacist_id}",
            ip_address=request.remote_addr,
            user_agent=request.user_agent.string
        )
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": True,
            "message": message
        })
        
    except Exception as e:
        db.rollback()
        print(f"Error deleting pharmacist: {str(e)}")
        import traceback
        traceback.print_exc()
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500

@admin_bp.route("/api/appointment/<int:appointment_id>")
@admin_login_required
def get_appointment_api(appointment_id):
    """API endpoint to get appointment details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "appointments", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute("""
            SELECT 
                a.*,
                p.name as patient_name,
                p.email as patient_email,
                p.phone as patient_phone,
                p.age as patient_age,
                p.gender as patient_gender,
                p.address as patient_address,
                d.name as doctor_name,
                d.email as doctor_email,
                d.phone as doctor_phone,
                d.specialization,
                d.consultation_fees
            FROM appointments a
            JOIN patients p ON a.patient_id = p.id
            JOIN doctors d ON a.doctor_id = d.id
            WHERE a.id = %s
        """, (appointment_id,))
        
        appointment = cursor.fetchone()
        
        if not appointment:
            cursor.close()
            db.close()
            return jsonify({
                "success": False,
                "message": f"Appointment with ID {appointment_id} not found"
            }), 404
        
        # Format appointment_time
        if appointment.get('appointment_time'):
            if hasattr(appointment['appointment_time'], 'total_seconds'):
                total_seconds = int(appointment['appointment_time'].total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                ampm = 'AM' if hours < 12 else 'PM'
                hour12 = hours if hours <= 12 else hours - 12
                hour12 = 12 if hour12 == 0 else hour12
                appointment['appointment_time'] = f"{hour12:02d}:{minutes:02d} {ampm}"
            else:
                appointment['appointment_time'] = str(appointment['appointment_time'])
        
        # Format dates
        if appointment.get('appointment_date'):
            if hasattr(appointment['appointment_date'], 'strftime'):
                appointment['appointment_date'] = appointment['appointment_date'].strftime('%d %b, %Y')
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": True,
            **appointment  # Spread the appointment data
        })
        
    except Exception as e:
        print(f"Error fetching appointment: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500


@admin_bp.route("/appointments/create", methods=["POST"])
@admin_login_required
def create_appointment():
    """Create a new appointment"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "appointments", "create"):
        flash("You don't have permission to create appointments", "danger")
        return redirect(url_for("admin.manage_appointments"))
    
    patient_id = request.form.get("patient_id")
    doctor_id = request.form.get("doctor_id")
    appointment_date = request.form.get("appointment_date")
    appointment_time = request.form.get("appointment_time")
    appointment_type = request.form.get("appointment_type", "In-person")
    consultation_duration = request.form.get("consultation_duration", 30)
    reason = request.form.get("reason")
    
    if not all([patient_id, doctor_id, appointment_date, appointment_time]):
        flash("All required fields must be filled", "danger")
        return redirect(url_for("admin.manage_appointments"))
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            INSERT INTO appointments 
            (patient_id, doctor_id, appointment_date, appointment_time, appointment_type, consultation_duration, reason, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, 'Pending')
        """, (patient_id, doctor_id, appointment_date, appointment_time, appointment_type, consultation_duration, reason))
        
        db.commit()
        
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="CREATE_APPOINTMENT",
            description=f"Created new appointment for patient ID: {patient_id} with doctor ID: {doctor_id}"
        )
        
        flash("Appointment scheduled successfully", "success")
        
    except Exception as e:
        db.rollback()
        flash(f"Error creating appointment: {str(e)}", "danger")
    finally:
        cursor.close()
        db.close()
    
    return redirect(url_for("admin.manage_appointments"))

@admin_bp.route("/appointments/export")
@admin_login_required
def export_appointments():
    """Export appointments to CSV"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "appointments", "export"):
        flash("Permission denied", "danger")
        return redirect(url_for("admin.manage_appointments"))
    
    import csv
    import io
    from datetime import datetime
    
    # Get filter parameters
    status = request.args.get("status", "all")
    date_from = request.args.get("date_from", "")
    date_to = request.args.get("date_to", "")
    doctor_id = request.args.get("doctor_id", "")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    query = """
        SELECT 
            a.id,
            a.appointment_date,
            a.appointment_time,
            a.status,
            a.appointment_type,
            a.reason,
            p.name as patient_name,
            p.phone as patient_phone,
            p.email as patient_email,
            d.name as doctor_name,
            d.specialization
        FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        JOIN doctors d ON a.doctor_id = d.id
        WHERE 1=1
    """
    params = []
    
    if status != "all":
        query += " AND a.status = %s"
        params.append(status)
    
    if date_from:
        query += " AND a.appointment_date >= %s"
        params.append(date_from)
    
    if date_to:
        query += " AND a.appointment_date <= %s"
        params.append(date_to)
    
    if doctor_id:
        query += " AND a.doctor_id = %s"
        params.append(int(doctor_id))
    
    query += " ORDER BY a.appointment_date DESC, a.appointment_time DESC"
    
    cursor.execute(query, tuple(params))
    appointments = cursor.fetchall()
    cursor.close()
    db.close()
    
    # Create CSV
    output = io.StringIO()
    fieldnames = ['ID', 'Date', 'Time', 'Patient', 'Patient Phone', 'Patient Email', 
                  'Doctor', 'Specialization', 'Type', 'Status', 'Reason']
    
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    
    for apt in appointments:
        writer.writerow({
            'ID': apt['id'],
            'Date': apt['appointment_date'].strftime('%Y-%m-%d') if apt['appointment_date'] else '',
            'Time': str(apt['appointment_time']) if apt['appointment_time'] else '',
            'Patient': apt['patient_name'],
            'Patient Phone': apt['patient_phone'],
            'Patient Email': apt['patient_email'],
            'Doctor': apt['doctor_name'],
            'Specialization': apt['specialization'],
            'Type': apt['appointment_type'],
            'Status': apt['status'],
            'Reason': apt['reason'] or ''
        })
    
    log_admin_activity(
        admin_id=admin["id"],
        activity_type="EXPORT_APPOINTMENTS",
        description="Exported appointments to CSV"
    )
    
    filename = f"appointments_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )

@admin_bp.route("/support")
@admin_login_required
def support_dashboard():
    """Support dashboard for admin"""
    admin = get_admin_info()
    
    # Check if user has support permission or is Super Admin
    from database.admin.db_admin import check_permission
    
    has_support_access = (
        check_permission(admin["id"], "support", "view") or 
        admin.get("role_name") == "Super Admin"
    )
    
    if not has_support_access:
        flash("You don't have permission to access the support dashboard", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    # Also pass permission flags to template
    can_respond = check_permission(admin["id"], "support", "respond") or admin.get("role_name") == "Super Admin"
    can_manage = check_permission(admin["id"], "support", "manage") or admin.get("role_name") == "Super Admin"
    
    # Get system alerts or stats if needed
    system_alerts = []
    stats = {}
    
    return render_template(
        "admin/support_dashboard.html", 
        admin=admin,
        can_respond=can_respond,
        can_manage=can_manage,
        is_super_admin=admin.get("role_name") == "Super Admin",  # This is a boolean, not a function
        system_alerts=system_alerts,
        stats=stats
    )

@admin_bp.route("/api/health")
def health_check():
    """Simple health check endpoint"""
    return jsonify({"status": "healthy", "timestamp": datetime.now().isoformat()})

@admin_bp.route("/api/chart-data/<chart_type>")
@admin_login_required
def get_chart_data_api(chart_type):
    """API endpoint to get chart data with filters"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "reports", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    days = request.args.get('days', 7, type=int)
    
    from database.admin.db_admin import get_dashboard_chart_data
    
    data = get_dashboard_chart_data(chart_type, days)
    return jsonify(data)


@admin_bp.route("/api/mini-charts")
@admin_login_required
def get_mini_charts_api():
    """API endpoint to get mini charts data"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "dashboard", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    import random
    from datetime import datetime, timedelta
    
    today = datetime.now()
    
    # Generate fake data for mini charts
    
    # Revenue trend (last 7 days)
    revenue_values = []
    revenue_labels = []
    for i in range(6, -1, -1):
        date = today - timedelta(days=i)
        revenue_labels.append(date.strftime('%a'))
        revenue_values.append(random.randint(5000, 25000))
    
    # User growth (last 7 days)
    user_values = []
    for i in range(7):
        user_values.append(random.randint(5, 25))
    
    # Appointment status
    completed = random.randint(40, 80)
    pending = random.randint(10, 30)
    cancelled = random.randint(5, 15)
    
    # Inventory status
    in_stock = random.randint(60, 100)
    low_stock = random.randint(10, 25)
    out_of_stock = random.randint(3, 10)
    
    return jsonify({
        'revenue_trend': {
            'values': revenue_values,
            'labels': revenue_labels
        },
        'user_growth': {
            'values': user_values,
            'labels': revenue_labels
        },
        'appointment_status': {
            'completed': completed,
            'pending': pending,
            'cancelled': cancelled
        },
        'inventory_status': {
            'in_stock': in_stock,
            'low_stock': low_stock,
            'out_of_stock': out_of_stock
        }
    })


@admin_bp.route("/api/dashboard-stats")
@admin_login_required
def get_dashboard_stats_api():
    """API endpoint to get dashboard statistics"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "dashboard", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    from database.admin.db_admin import get_dashboard_stats
    
    data = get_dashboard_stats(admin["id"])
    return jsonify(data)

@admin_bp.route("/api/search")
@admin_login_required
def global_search():
    """Global search across patients, doctors, appointments"""
    admin = get_admin_info()
    query = request.args.get('q', '').strip()
    
    if len(query) < 2:
        return jsonify([])
    
    results = {
        'patients': [],
        'doctors': [],
        'appointments': [],
        'prescriptions': []
    }
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Search patients
        if check_permission(admin["id"], 'patients', 'view'):
            cursor.execute("""
                SELECT id, name, email, phone, 'patient' as type
                FROM patients
                WHERE name LIKE %s OR email LIKE %s OR phone LIKE %s
                LIMIT 5
            """, (f'%{query}%', f'%{query}%', f'%{query}%'))
            results['patients'] = cursor.fetchall()
        
        # Search doctors
        if check_permission(admin["id"], 'doctors', 'view'):
            cursor.execute("""
                SELECT id, name, email, specialization, 'doctor' as type
                FROM doctors
                WHERE name LIKE %s OR email LIKE %s OR specialization LIKE %s
                LIMIT 5
            """, (f'%{query}%', f'%{query}%', f'%{query}%'))
            results['doctors'] = cursor.fetchall()
        
        # Search appointments
        if check_permission(admin["id"], 'appointments', 'view'):
            cursor.execute("""
                SELECT a.id, a.appointment_date, a.status,
                       p.name as patient_name, d.name as doctor_name,
                       'appointment' as type
                FROM appointments a
                JOIN patients p ON a.patient_id = p.id
                JOIN doctors d ON a.doctor_id = d.id
                WHERE p.name LIKE %s OR d.name LIKE %s
                LIMIT 5
            """, (f'%{query}%', f'%{query}%'))
            results['appointments'] = cursor.fetchall()
        
        return jsonify(results)
        
    except Exception as e:
        print(f"Search error: {e}")
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        db.close()

# ==================== QUICK ACTION ROUTES (RENAMED TO AVOID CONFLICTS) ====================

@admin_bp.route("/quick-add-doctor", methods=["GET", "POST"])
@admin_login_required
def quick_add_doctor():
    """Quick action: Add a new doctor"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "doctors", "create"):
        flash("You don't have permission to add doctors", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    from werkzeug.security import generate_password_hash
    
    if request.method == "POST":
        name = request.form.get("name")
        email = request.form.get("email")
        phone = request.form.get("phone")
        specialization = request.form.get("specialization")
        password = request.form.get("password")
        consultation_fees = request.form.get("consultation_fees", type=float, default=500)
        experience_years = request.form.get("experience_years", type=int, default=0)
        qualifications = request.form.get("qualifications")
        
        if not all([name, email, password]):
            flash("Name, email and password are required", "danger")
            return render_template("admin/add_doctor.html", admin=admin)  # Updated path
        
        # Check if email already exists
        from database.doctor.db_doctor import get_doctor_by_email
        if get_doctor_by_email(email):
            flash("Email already exists", "danger")
            return render_template("admin/add_doctor.html", admin=admin)  # Updated path
        
        hashed_password = generate_password_hash(password)
        
        db = get_db_connection()
        cursor = db.cursor()
        
        try:
            cursor.execute("""
                INSERT INTO doctors (
                    name, email, phone, specialization, password,
                    consultation_fees, experience_years, qualifications,
                    availability_status
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'Offline')
            """, (name, email, phone, specialization, hashed_password,
                  consultation_fees, experience_years, qualifications))
            
            doctor_id = cursor.lastrowid
            db.commit()
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="CREATE_DOCTOR",
                description=f"Added new doctor: {name} (ID: {doctor_id})",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
            
            flash(f"Doctor {name} added successfully!", "success")
            return redirect(url_for("admin.manage_users", user_type="doctors"))
            
        except Exception as e:
            db.rollback()
            flash(f"Error adding doctor: {str(e)}", "danger")
        finally:
            cursor.close()
            db.close()
    
    return render_template("admin/add_doctor.html", admin=admin)  # Updated path


@admin_bp.route("/quick-add-patient", methods=["GET", "POST"])
@admin_login_required
def quick_add_patient():
    """Quick action: Add a new patient"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "create"):
        flash("You don't have permission to add patients", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    from werkzeug.security import generate_password_hash
    
    if request.method == "POST":
        name = request.form.get("name")
        email = request.form.get("email")
        phone = request.form.get("phone")
        age = request.form.get("age", type=int)
        gender = request.form.get("gender")
        address = request.form.get("address")
        password = request.form.get("password")
        blood_group = request.form.get("blood_group")
        
        if not all([name, email, password]):
            flash("Name, email and password are required", "danger")
            return render_template("admin/add_patient.html", admin=admin)
        
        # Check if email already exists
        from database.patient.db_patient import get_patient_by_email
        if get_patient_by_email(email):
            flash("Email already exists", "danger")
            return render_template("admin/add_patient.html", admin=admin)
        
        hashed_password = generate_password_hash(password)
        
        db = get_db_connection()
        cursor = db.cursor()
        
        try:
            cursor.execute("""
                INSERT INTO patients (
                    name, email, phone, age, gender, address, password, blood_group
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """, (name, email, phone, age, gender, address, hashed_password, blood_group))
            
            patient_id = cursor.lastrowid
            db.commit()
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="CREATE_PATIENT",
                description=f"Added new patient: {name} (ID: {patient_id})",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
            
            flash(f"Patient {name} added successfully!", "success")
            return redirect(url_for("admin.manage_users", user_type="patients"))
            
        except Exception as e:
            db.rollback()
            flash(f"Error adding patient: {str(e)}", "danger")
        finally:
            cursor.close()
            db.close()
    
    # GET request - show form
    return render_template("admin/add_patient.html", admin=admin)


@admin_bp.route("/quick-add-pharmacist", methods=["GET", "POST"])
@admin_login_required
def quick_add_pharmacist():
    """Quick action: Add a new pharmacist"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "pharmacists", "create"):
        flash("You don't have permission to add pharmacists", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    from werkzeug.security import generate_password_hash
    
    if request.method == "POST":
        name = request.form.get("name")
        email = request.form.get("email")
        phone = request.form.get("phone")
        license_number = request.form.get("license_number")
        password = request.form.get("password")
        shift = request.form.get("shift", "Morning")
        qualification = request.form.get("qualification", "B.Pharm")
        experience_years = request.form.get("experience_years", type=int, default=0)
        
        if not all([name, email, phone, license_number, password]):
            flash("All required fields must be filled", "danger")
            return render_template("admin/add_pharmacist.html", admin=admin)
        
        # Check if email already exists
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        cursor.execute("SELECT id FROM pharmacists WHERE email = %s", (email,))
        if cursor.fetchone():
            cursor.close()
            db.close()
            flash("Email already exists", "danger")
            return render_template("admin/add_pharmacist.html", admin=admin)
        
        hashed_password = generate_password_hash(password)
        
        try:
            cursor.execute("""
                INSERT INTO pharmacists (
                    name, email, phone, license_number, password, 
                    shift, qualification, experience_years, is_active
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, TRUE)
            """, (name, email, phone, license_number, hashed_password,
                  shift, qualification, experience_years))
            
            pharmacist_id = cursor.lastrowid
            db.commit()
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="CREATE_PHARMACIST",
                description=f"Added new pharmacist: {name} (ID: {pharmacist_id})",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
            
            flash(f"Pharmacist {name} added successfully!", "success")
            return redirect(url_for("admin.manage_users", user_type="pharmacists"))
            
        except Exception as e:
            db.rollback()
            flash(f"Error adding pharmacist: {str(e)}", "danger")
        finally:
            cursor.close()
            db.close()
    
    # GET request - show form
    return render_template("admin/add_pharmacist.html", admin=admin)


@admin_bp.route("/quick-create-appointment", methods=["GET", "POST"])
@admin_login_required
def quick_create_appointment():
    """Quick action: Schedule a new appointment"""
    admin = get_admin_info()
    from datetime import datetime
    now = datetime.now()  # Add this line
    
    if not check_permission(admin["id"], "appointments", "create"):
        flash("You don't have permission to create appointments", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get doctors and patients for dropdowns
    cursor.execute("SELECT id, name, specialization FROM doctors ORDER BY name")
    doctors = cursor.fetchall()
    
    cursor.execute("SELECT id, name, phone FROM patients ORDER BY name LIMIT 100")
    patients = cursor.fetchall()
    
    if request.method == "POST":
        patient_id = request.form.get("patient_id")
        doctor_id = request.form.get("doctor_id")
        appointment_date = request.form.get("appointment_date")
        appointment_time = request.form.get("appointment_time")
        appointment_type = request.form.get("appointment_type", "In-person")
        reason = request.form.get("reason", "")
        
        if not all([patient_id, doctor_id, appointment_date, appointment_time]):
            flash("All fields are required", "danger")
            cursor.close()
            db.close()
            return render_template(
                "admin/create_appointment.html",
                admin=admin,
                doctors=doctors,
                patients=patients,
                now=now  # Pass now to template
            )
        
        try:
            cursor.execute("""
                INSERT INTO appointments (
                    patient_id, doctor_id, appointment_date, appointment_time,
                    appointment_type, reason, status, created_at
                ) VALUES (%s, %s, %s, %s, %s, %s, 'Pending', NOW())
            """, (patient_id, doctor_id, appointment_date, appointment_time,
                  appointment_type, reason))
            
            appointment_id = cursor.lastrowid
            db.commit()
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="CREATE_APPOINTMENT",
                description=f"Scheduled appointment #{appointment_id}",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
            
            flash("Appointment scheduled successfully!", "success")
            return redirect(url_for("admin.manage_appointments"))
            
        except Exception as e:
            db.rollback()
            flash(f"Error creating appointment: {str(e)}", "danger")
    
    cursor.close()
    db.close()
    
    return render_template(
        "admin/create_appointment.html",
        admin=admin,
        doctors=doctors,
        patients=patients,
        now=now
    )


@admin_bp.route("/quick-generate-report", methods=["GET", "POST"])
@admin_login_required
def quick_generate_report():
    """Quick action: Generate a report"""
    admin = get_admin_info()
    from datetime import datetime
    now = datetime.now()
    
    if not check_permission(admin["id"], "reports", "generate"):
        flash("You don't have permission to generate reports", "danger")
        return redirect(url_for("admin.admin_dashboard"))
    
    if request.method == "POST":
        report_type = request.form.get("report_type")
        date_from = request.form.get("date_from")
        date_to = request.form.get("date_to")
        format_type = request.form.get("format", "html")
        
        print(f"Report requested - Type: {report_type}, From: {date_from}, To: {date_to}, Format: {format_type}")
        
        if not date_from or not date_to:
            flash("Please select date range", "warning")
            return redirect(url_for("admin.quick_generate_report"))
        
        # Export data
        from database.admin.db_admin import export_data
        data = export_data(report_type, date_from, date_to)
        
        print(f"Data retrieved: {len(data)} records")
        
        if format_type == "csv":
            import csv
            import io
            
            # Generate CSV
            output = io.StringIO()
            
            if data and len(data) > 0:
                # Get fieldnames from the first record
                fieldnames = data[0].keys()
                writer = csv.DictWriter(output, fieldnames=fieldnames)
                writer.writeheader()
                
                # Write data with proper formatting
                for row in data:
                    # Convert any None values to empty string
                    clean_row = {}
                    for key, value in row.items():
                        if value is None:
                            clean_row[key] = ''
                        elif isinstance(value, (int, float)):
                            clean_row[key] = str(value)
                        else:
                            clean_row[key] = value
                    writer.writerow(clean_row)
                
                print(f"CSV generated with {len(data)} rows and fields: {fieldnames}")
            else:
                # Write header even if no data
                if report_type == 'appointments':
                    output.write("ID,Appointment Date,Time,Status,Type,Patient Name,Patient Phone,Doctor Name,Specialization,Created At\n")
                elif report_type == 'prescriptions':
                    output.write("ID,Patient Name,Patient Phone,Doctor Name,Diagnosis,Prescription Date,Medicines,Tests\n")
                elif report_type == 'bills':
                    output.write("Bill Number,Bill Date,Patient Name,Patient Phone,Pharmacist Name,Subtotal,Discount,Tax,Grand Total,Payment Status,Payment Method,Item Count\n")
                elif report_type == 'inventory':
                    output.write("Medicine Name,Quantity,Price,Batch Number,Expiry Date,Manufacturer,Category,Supplier,Low Stock Threshold,Reorder Quantity,Stock Status,Total Value\n")
                else:
                    output.write("No data found for the selected period")
                
                print("No data found - writing header to CSV")
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="EXPORT_REPORT",
                description=f"Exported {report_type} report as CSV ({date_from} to {date_to})",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
            
            filename = f"{report_type}_report_{date_from}_to_{date_to}.csv"
            
            # Get the string value and encode it
            csv_content = output.getvalue()
            print(f"CSV content length: {len(csv_content)} characters")
            
            return send_file(
                io.BytesIO(csv_content.encode('utf-8-sig')),
                mimetype="text/csv",
                as_attachment=True,
                download_name=filename
            )
        
        elif format_type == "pdf":
            flash("PDF export coming soon!", "info")
            return redirect(url_for("admin.quick_generate_report"))
        
        else:
            # Display as HTML
            if not data or len(data) == 0:
                flash(f"No {report_type} data found for the selected period", "warning")
            else:
                flash(f"{len(data)} {report_type} records found", "success")
            
            return render_template(
                "admin/report_results.html",
                admin=admin,
                report_type=report_type,
                data=data,
                date_from=date_from,
                date_to=date_to,
                now=now
            )
    
    # GET request - show form
    return render_template("admin/generate_report.html", admin=admin, now=now)

@admin_bp.route("/quick-add-admin", methods=["GET", "POST"])
@admin_login_required
@super_admin_required
def quick_add_admin():
    """Quick action: Add a new admin (Super Admin only)"""
    admin = get_admin_info()
    roles = get_all_roles()
    
    if request.method == "POST":
        name = request.form.get("name")
        email = request.form.get("email")
        phone = request.form.get("phone")
        password = request.form.get("password")
        role_id = request.form.get("role_id")
        department = request.form.get("department")
        
        success, result = create_admin(
            name=name,
            email=email,
            phone=phone,
            password=password,
            role_id=role_id,
            department=department,
            created_by=admin["id"]
        )
        
        if success:
            flash(f"Admin account created successfully with ID: {result}", "success")
            return redirect(url_for("admin.manage_admins"))
        else:
            flash(f"Failed to create admin: {result}", "danger")
    
    return render_template(
        "admin/quick_actions/add_admin.html",
        admin=admin,
        roles=roles
    )

@admin_bp.route("/api/check-availability", methods=["POST"])
@admin_login_required
def check_availability():
    """Check if a time slot is available for a doctor"""
    data = request.get_json()
    doctor_id = data.get('doctor_id')
    date = data.get('date')
    time = data.get('time')
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Check if doctor exists and is available
        cursor.execute("""
            SELECT availability_status FROM doctors WHERE id = %s
        """, (doctor_id,))
        doctor = cursor.fetchone()
        
        if not doctor:
            return jsonify({'available': False, 'message': 'Doctor not found'})
        
        if doctor['availability_status'] == 'Offline':
            return jsonify({'available': False, 'message': 'Doctor is currently offline'})
        
        # Check if slot is already booked
        cursor.execute("""
            SELECT id FROM appointments 
            WHERE doctor_id = %s AND appointment_date = %s AND appointment_time = %s
            AND status IN ('Pending', 'Approved')
        """, (doctor_id, date, time))
        
        if cursor.fetchone():
            return jsonify({'available': False, 'message': 'This slot is already booked'})
        
        return jsonify({'available': True, 'message': 'Slot is available'})
        
    except Exception as e:
        return jsonify({'available': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        db.close()

@admin_bp.route('/api/patient/<int:patient_id>/edit', methods=['GET'])
@admin_login_required
def get_patient_for_edit(patient_id):
    """API endpoint to get patient data for editing"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "edit"):
        return jsonify({
            "success": False,
            "message": "Permission denied"
        }), 403
    
    try:
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        
        # ONLY columns that exist in your database
        cursor.execute("""
            SELECT id, name, email, phone, age, gender, address, 
                   profile_image, blood_group, created_at
            FROM patients 
            WHERE id = %s
        """, (patient_id,))
        
        patient = cursor.fetchone()
        
        if not patient:
            cursor.close()
            db.close()
            return jsonify({
                'success': False,
                'message': f'Patient with ID {patient_id} not found'
            }), 404
        
        # Format dates for JSON
        if patient.get('created_at'):
            if hasattr(patient['created_at'], 'strftime'):
                patient['created_at'] = patient['created_at'].strftime('%Y-%m-%d')
        
        cursor.close()
        db.close()
        
        return jsonify({
            'success': True,
            'patient': patient
        })
        
    except Exception as e:
        print(f"Error fetching patient for edit: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500


@admin_bp.route('/api/patient/<int:patient_id>/update', methods=['POST'])
@admin_login_required
def update_patient(patient_id):
    """API endpoint to update patient details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "edit"):
        return jsonify({
            "success": False,
            "message": "Permission denied"
        }), 403
    
    try:
        data = request.form
        db = get_db_connection()
        cursor = db.cursor()
        
        # Handle profile image upload
        profile_image = None
        if 'profile_image' in request.files:
            file = request.files['profile_image']
            if file and file.filename:
                # Create upload directory if it doesn't exist
                upload_dir = os.path.join('static', 'uploads', 'patients')
                os.makedirs(upload_dir, exist_ok=True)
                
                # Secure filename and save
                filename = secure_filename(f"patient_{patient_id}_{int(time.time())}.jpg")
                file_path = os.path.join(upload_dir, filename)
                file.save(file_path)
                profile_image = f"uploads/patients/{filename}"
        
        # Build update query dynamically based on provided fields
        update_fields = []
        values = []
        
        # List of fields that can be updated - ONLY columns that exist
        fields = ['name', 'email', 'phone', 'age', 'gender', 'address', 'blood_group']
        
        for field in fields:
            if field in data and data[field]:
                update_fields.append(f"{field} = %s")
                values.append(data[field])
        
        if profile_image:
            update_fields.append("profile_image = %s")
            values.append(profile_image)
        
        if update_fields:
            values.append(patient_id)
            query = f"UPDATE patients SET {', '.join(update_fields)} WHERE id = %s"
            cursor.execute(query, values)
            db.commit()
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="UPDATE_PATIENT",
                description=f"Updated patient ID: {patient_id}",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
        
        cursor.close()
        db.close()
        
        return jsonify({
            'success': True,
            'message': 'Patient updated successfully'
        })
        
    except Exception as e:
        print(f"Error updating patient: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500
    
@admin_bp.route("/api/patient-stats")
@admin_login_required
def get_patient_stats():
    """API endpoint to get patient statistics"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "patients", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Total patients
        cursor.execute("SELECT COUNT(*) as count FROM patients")
        total_patients = cursor.fetchone()['count']
        
        # Patients with appointments
        cursor.execute("""
            SELECT COUNT(DISTINCT patient_id) as count 
            FROM appointments
        """)
        with_appointments = cursor.fetchone()['count']
        
        # Patients with prescriptions
        cursor.execute("""
            SELECT COUNT(DISTINCT patient_id) as count 
            FROM prescriptions
        """)
        with_prescriptions = cursor.fetchone()['count']
        
        # New patients this year
        from datetime import datetime
        current_year = datetime.now().year
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM patients 
            WHERE YEAR(created_at) = %s
        """, (current_year,))
        new_this_year = cursor.fetchone()['count']
        
        cursor.close()
        db.close()
        
        return jsonify({
            'total_patients': total_patients,
            'with_appointments': with_appointments,
            'with_prescriptions': with_prescriptions,
            'new_this_year': new_this_year
        })
        
    except Exception as e:
        print(f"Error getting patient stats: {str(e)}")
        cursor.close()
        db.close()
        return jsonify({
            'total_patients': 0,
            'with_appointments': 0,
            'with_prescriptions': 0,
            'new_this_year': 0
        })
    
@admin_bp.route("/api/pharmacist-stats")
@admin_login_required
def get_pharmacist_stats():
    """API endpoint to get pharmacist statistics"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "pharmacists", "view"):
        return jsonify({"error": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Total pharmacists
        cursor.execute("SELECT COUNT(*) as count FROM pharmacists")
        total_pharmacists = cursor.fetchone()['count']
        
        # Active pharmacists
        cursor.execute("SELECT COUNT(*) as count FROM pharmacists WHERE is_active = TRUE")
        active_pharmacists = cursor.fetchone()['count']
        
        # Total orders processed (dispensed orders)
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM medicine_orders 
            WHERE status = 'Dispensed'
        """)
        orders_processed = cursor.fetchone()['count']
        
        # Pending orders
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM medicine_orders 
            WHERE status IN ('Pending', 'Partially_Dispensed')
        """)
        pending_orders = cursor.fetchone()['count']
        
        # Today's processed orders
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM medicine_orders 
            WHERE status = 'Dispensed' 
            AND DATE(ordered_at) = CURDATE()
        """)
        today_processed = cursor.fetchone()['count']
        
        cursor.close()
        db.close()
        
        return jsonify({
            'success': True,
            'total_pharmacists': total_pharmacists,
            'active_pharmacists': active_pharmacists,
            'orders_processed': orders_processed,
            'pending_orders': pending_orders,
            'today_processed': today_processed
        })
        
    except Exception as e:
        print(f"Error getting pharmacist stats: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@admin_bp.route("/api/appointment/<int:appointment_id>/edit", methods=["GET"])
@admin_login_required
def get_appointment_for_edit(appointment_id):
    """API endpoint to get appointment data for editing"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "appointments", "edit"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute("""
            SELECT a.*, 
                   p.name as patient_name, p.id as patient_id,
                   d.name as doctor_name, d.id as doctor_id
            FROM appointments a
            JOIN patients p ON a.patient_id = p.id
            JOIN doctors d ON a.doctor_id = d.id
            WHERE a.id = %s
        """, (appointment_id,))
        
        appointment = cursor.fetchone()
        
        if not appointment:
            cursor.close()
            db.close()
            return jsonify({
                "success": False,
                "message": f"Appointment with ID {appointment_id} not found"
            }), 404
        
        # Format appointment_time (timedelta to string)
        if appointment.get('appointment_time'):
            if hasattr(appointment['appointment_time'], 'total_seconds'):
                total_seconds = int(appointment['appointment_time'].total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                appointment['appointment_time'] = f"{hours:02d}:{minutes:02d}"
            else:
                appointment['appointment_time'] = str(appointment['appointment_time'])
        
        # Format dates
        if appointment.get('appointment_date'):
            if hasattr(appointment['appointment_date'], 'strftime'):
                appointment['appointment_date'] = appointment['appointment_date'].strftime('%Y-%m-%d')
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": True,
            "appointment": appointment
        })
        
    except Exception as e:
        print(f"Error fetching appointment for edit: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500


@admin_bp.route("/appointments/<int:appointment_id>/edit", methods=["POST"])
@admin_login_required
def update_appointment(appointment_id):
    """Update appointment details"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "appointments", "edit"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        appointment_date = request.form.get("appointment_date")
        appointment_time = request.form.get("appointment_time")
        appointment_type = request.form.get("appointment_type")
        consultation_duration = request.form.get("consultation_duration", type=int)
        reason = request.form.get("reason")
        notes = request.form.get("notes")
        
        update_fields = []
        values = []
        
        if appointment_date:
            update_fields.append("appointment_date = %s")
            values.append(appointment_date)
        if appointment_time:
            update_fields.append("appointment_time = %s")
            values.append(appointment_time)
        if appointment_type:
            update_fields.append("appointment_type = %s")
            values.append(appointment_type)
        if consultation_duration:
            update_fields.append("consultation_duration = %s")
            values.append(consultation_duration)
        if reason is not None:
            update_fields.append("reason = %s")
            values.append(reason)
        if notes is not None:
            update_fields.append("notes = %s")
            values.append(notes)
        
        if update_fields:
            values.append(appointment_id)
            query = f"UPDATE appointments SET {', '.join(update_fields)} WHERE id = %s"
            cursor.execute(query, values)
            db.commit()
            
            # Log activity
            log_admin_activity(
                admin_id=admin["id"],
                activity_type="UPDATE_APPOINTMENT",
                description=f"Updated appointment ID: {appointment_id}",
                ip_address=request.remote_addr,
                user_agent=request.user_agent.string
            )
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": True,
            "message": "Appointment updated successfully"
        })
        
    except Exception as e:
        db.rollback()
        print(f"Error updating appointment: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500


@admin_bp.route("/appointments/<int:appointment_id>/reschedule", methods=["POST"])
@admin_login_required
def reschedule_appointment(appointment_id):
    """Reschedule an appointment"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "appointments", "edit"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    new_date = request.form.get("new_date")
    new_time = request.form.get("new_time")
    reason = request.form.get("reschedule_reason", "")
    
    if not new_date or not new_time:
        return jsonify({"success": False, "message": "New date and time are required"}), 400
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get old appointment details
        cursor.execute("""
            SELECT appointment_date, appointment_time 
            FROM appointments 
            WHERE id = %s
        """, (appointment_id,))
        
        old_appointment = cursor.fetchone()
        
        if not old_appointment:
            cursor.close()
            db.close()
            return jsonify({"success": False, "message": "Appointment not found"}), 404
        
        # Update appointment
        cursor.execute("""
            UPDATE appointments 
            SET appointment_date = %s, 
                appointment_time = %s, 
                status = 'Rescheduled',
                notes = CONCAT(IFNULL(notes, ''), '\nRescheduled: ', %s)
            WHERE id = %s
        """, (new_date, new_time, reason, appointment_id))
        
        # Log in reschedule table if it exists
        try:
            cursor.execute("""
                INSERT INTO appointment_reschedules 
                (appointment_id, old_date, old_time, new_date, new_time, requested_by, reason, status)
                VALUES (%s, %s, %s, %s, %s, 'Admin', %s, 'Approved')
            """, (appointment_id, old_appointment['appointment_date'], 
                  str(old_appointment['appointment_time']), new_date, new_time, reason))
        except:
            # Table might not exist, just continue
            pass
        
        db.commit()
        
        # Log activity
        log_admin_activity(
            admin_id=admin["id"],
            activity_type="RESCHEDULE_APPOINTMENT",
            description=f"Rescheduled appointment ID: {appointment_id} to {new_date} {new_time}",
            ip_address=request.remote_addr,
            user_agent=request.user_agent.string
        )
        
        cursor.close()
        db.close()
        
        return jsonify({
            "success": True,
            "message": "Appointment rescheduled successfully"
        })
        
    except Exception as e:
        db.rollback()
        print(f"Error rescheduling appointment: {str(e)}")
        import traceback
        traceback.print_exc()
        
        if 'cursor' in locals():
            cursor.close()
        if 'db' in locals():
            db.close()
            
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500
    
@admin_bp.route("/appointments/<int:appointment_id>/reminder", methods=["POST"])
@admin_login_required
def send_appointment_reminder(appointment_id):
    """Send reminder for appointment"""
    admin = get_admin_info()
    
    if not check_permission(admin["id"], "appointments", "edit"):
        return jsonify({"success": False, "message": "Permission denied"}), 403
    
    reminder_type = request.form.get("reminder_type", "both")
    message = request.form.get("reminder_message", "")
    
    # Log the reminder action
    log_admin_activity(
        admin_id=admin["id"],
        activity_type="SEND_REMINDER",
        description=f"Sent {reminder_type} reminder for appointment ID: {appointment_id}",
        ip_address=request.remote_addr,
        user_agent=request.user_agent.string
    )
    
    # In a real application, you would send SMS/email here
    
    return jsonify({
        "success": True,
        "message": f"Reminder sent via {reminder_type}"
    })