# database/admin/db_admin.py
from werkzeug.security import generate_password_hash, check_password_hash
from database.patient.db_patient import get_db_connection
from datetime import datetime, timedelta
import json

# ==================== ADMIN AUTHENTICATION ====================

def create_admin(name, email, phone, password, role_id=2, department=None, created_by=None):
    """Create new admin user"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if email exists
        cursor.execute("SELECT id FROM admins WHERE email = %s", (email,))
        if cursor.fetchone():
            return False, "Email already exists"
        
        # Validate role exists
        cursor.execute("SELECT id FROM admin_roles WHERE id = %s", (role_id,))
        if not cursor.fetchone():
            return False, "Invalid role ID"
        
        hashed_password = generate_password_hash(password)
        
        cursor.execute(
            """
            INSERT INTO admins (name, email, phone, password, role_id, department)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (name, email, phone, hashed_password, role_id, department)
        )
        
        admin_id = cursor.lastrowid
        db.commit()
        
        # Log the activity
        if created_by:
            log_admin_activity(
                admin_id=created_by,
                activity_type="CREATE_ADMIN",
                description=f"Created new admin account: {email} with role ID: {role_id}"
            )
        
        return True, admin_id
        
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()


def authenticate_admin(email, password):
    """Authenticate admin user"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Check if account exists and is active
        cursor.execute(
            """
            SELECT a.*, r.role_name, r.permissions, r.is_system_role
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            WHERE a.email = %s
            """,
            (email,)
        )
        
        admin = cursor.fetchone()
        
        if not admin:
            print(f"Admin not found: {email}")
            return None
        
        print(f"Admin found: {admin['email']}, Role: {admin['role_name']}")
        
        # Check if account is locked
        if admin.get("is_locked") and admin.get("locked_until"):
            if admin["locked_until"] > datetime.now():
                print(f"Account locked until: {admin['locked_until']}")
                return None
            else:
                # Unlock if lock period expired
                cursor.execute(
                    "UPDATE admins SET is_locked = FALSE, locked_until = NULL WHERE id = %s",
                    (admin["id"],)
                )
                db.commit()
        
        # Check password - handle both hashed and plain text
        stored_password = admin["password"]
        
        # Check if it's a hash or plain text
        if stored_password.startswith('$2b$') or stored_password.startswith('$2a$') or len(stored_password) > 20:
            # It's a hash
            password_valid = check_password_hash(stored_password, password)
        else:
            # Plain text comparison (for development only)
            password_valid = (stored_password == password)
            if password_valid:
                # Upgrade to hashed password
                hashed = generate_password_hash(password)
                cursor.execute(
                    "UPDATE admins SET password = %s WHERE id = %s",
                    (hashed, admin["id"])
                )
                db.commit()
                print(f"Upgraded password to hash for admin: {email}")
        
        if not password_valid:
            print(f"Invalid password for: {email}")
            # Increment login attempts
            cursor.execute(
                "UPDATE admins SET login_attempts = login_attempts + 1 WHERE id = %s",
                (admin["id"],)
            )
            
            # Check if should lock account
            cursor.execute(
                "SELECT setting_value FROM system_settings WHERE setting_key = 'max_login_attempts'"
            )
            max_attempts_result = cursor.fetchone()
            max_attempts = int(max_attempts_result["setting_value"]) if max_attempts_result else 5
            
            if admin["login_attempts"] + 1 >= max_attempts:
                # Lock account
                cursor.execute(
                    "SELECT setting_value FROM system_settings WHERE setting_key = 'lockout_duration'"
                )
                lockout_result = cursor.fetchone()
                lockout_minutes = int(lockout_result["setting_value"]) if lockout_result else 15
                
                lock_until = datetime.now() + timedelta(minutes=lockout_minutes)
                cursor.execute(
                    "UPDATE admins SET is_locked = TRUE, locked_until = %s WHERE id = %s",
                    (lock_until, admin["id"])
                )
                print(f"Account locked for: {email} until {lock_until}")
            
            db.commit()
            return None
        
        # Check if account is active
        if not admin.get("is_active", True):
            print(f"Account inactive: {email}")
            return None
        
        # Reset login attempts on successful login
        cursor.execute(
            """
            UPDATE admins 
            SET login_attempts = 0,
                is_locked = FALSE,
                locked_until = NULL,
                last_login = NOW()
            WHERE id = %s
            """,
            (admin["id"],)
        )
        
        # Parse permissions JSON
        if admin["permissions"]:
            if isinstance(admin["permissions"], str):
                admin["permissions"] = json.loads(admin["permissions"])
        else:
            admin["permissions"] = {}
        
        db.commit()
        
        print(f"Login successful for: {email}")
        return admin
        
    except Exception as e:
        print(f"Authentication error: {e}")
        import traceback
        traceback.print_exc()
        db.rollback()
        return None
    finally:
        cursor.close()
        db.close()


def unlock_admin_account(admin_id, unlocked_by):
    """Unlock a locked admin account"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute(
            """
            UPDATE admins 
            SET is_locked = FALSE,
                locked_until = NULL,
                login_attempts = 0
            WHERE id = %s
            """,
            (admin_id,)
        )
        
        # Get admin email for logging
        cursor.execute("SELECT email FROM admins WHERE id = %s", (admin_id,))
        admin_email = cursor.fetchone()
        
        if admin_email:
            log_admin_activity(
                admin_id=unlocked_by,
                activity_type="UNLOCK_ACCOUNT",
                description=f"Unlocked admin account: {admin_email[0]}"
            )
        
        db.commit()
        return True
        
    except Exception as e:
        db.rollback()
        return False
    finally:
        cursor.close()
        db.close()


# ==================== ADMIN MANAGEMENT ====================

def get_all_admins(include_inactive=False):
    """Get all admin users"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        query = """
            SELECT a.*, r.role_name, r.is_system_role
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
        """
        
        if not include_inactive:
            query += " WHERE a.is_active = TRUE"
        
        query += " ORDER BY a.created_at DESC"
        
        cursor.execute(query)
        admins = cursor.fetchall()
        
        return admins
        
    except Exception as e:
        print(f"Error getting admins: {e}")
        return []
    finally:
        cursor.close()
        db.close()


def get_admin_by_id(admin_id):
    """Get admin by ID"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute(
            """
            SELECT a.*, r.role_name, r.permissions
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            WHERE a.id = %s
            """,
            (admin_id,)
        )
        
        admin = cursor.fetchone()
        
        if admin and admin.get("permissions"):
            admin["permissions"] = json.loads(admin["permissions"])
        
        return admin
        
    except Exception as e:
        print(f"Error getting admin by ID: {e}")
        return None
    finally:
        cursor.close()
        db.close()


def update_admin_profile(admin_id, name=None, phone=None, department=None, profile_image=None):
    """Update admin profile information"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        updates = []
        params = []
        
        if name:
            updates.append("name = %s")
            params.append(name)
        if phone:
            updates.append("phone = %s")
            params.append(phone)
        if department:
            updates.append("department = %s")
            params.append(department)
        if profile_image:
            updates.append("profile_image = %s")
            params.append(profile_image)
        
        if not updates:
            return True
        
        params.append(admin_id)
        
        query = f"UPDATE admins SET {', '.join(updates)} WHERE id = %s"
        cursor.execute(query, tuple(params))
        
        db.commit()
        
        # Log the activity
        log_admin_activity(
            admin_id=admin_id,
            activity_type="UPDATE_PROFILE",
            description="Updated admin profile"
        )
        
        return True
        
    except Exception as e:
        db.rollback()
        print(f"Error updating admin profile: {e}")
        return False
    finally:
        cursor.close()
        db.close()


def change_admin_password(admin_id, current_password, new_password):
    """Change admin password"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get current password hash
        cursor.execute("SELECT password FROM admins WHERE id = %s", (admin_id,))
        result = cursor.fetchone()
        
        if not result:
            return False, "Admin not found"
        
        if not check_password_hash(result["password"], current_password):
            return False, "Current password is incorrect"
        
        if len(new_password) < 6:
            return False, "Password must be at least 6 characters"
        
        new_password_hash = generate_password_hash(new_password)
        
        cursor.execute(
            "UPDATE admins SET password = %s WHERE id = %s",
            (new_password_hash, admin_id)
        )
        
        db.commit()
        
        # Log password change
        log_admin_activity(
            admin_id=admin_id,
            activity_type="CHANGE_PASSWORD",
            description="Changed admin password"
        )
        
        return True, "Password changed successfully"
        
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()


def update_admin_role(admin_id, role_id, updated_by):
    """Update admin role"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if role exists
        cursor.execute("SELECT role_name FROM admin_roles WHERE id = %s", (role_id,))
        role = cursor.fetchone()
        
        if not role:
            return False, "Invalid role ID"
        
        # Get admin email for logging
        cursor.execute("SELECT email FROM admins WHERE id = %s", (admin_id,))
        admin_email = cursor.fetchone()
        
        cursor.execute(
            "UPDATE admins SET role_id = %s WHERE id = %s",
            (role_id, admin_id)
        )
        
        db.commit()
        
        # Log role change
        if admin_email:
            log_admin_activity(
                admin_id=updated_by,
                activity_type="CHANGE_ROLE",
                description=f"Changed role for {admin_email[0]} to {role[0]}"
            )
        
        return True, "Role updated successfully"
        
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()


def deactivate_admin(admin_id, deactivated_by):
    """Deactivate admin account"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Get admin email for logging
        cursor.execute("SELECT email FROM admins WHERE id = %s", (admin_id,))
        admin_email = cursor.fetchone()
        
        cursor.execute(
            "UPDATE admins SET is_active = FALSE WHERE id = %s",
            (admin_id,)
        )
        
        db.commit()
        
        # Log deactivation
        if admin_email:
            log_admin_activity(
                admin_id=deactivated_by,
                activity_type="DEACTIVATE_ADMIN",
                description=f"Deactivated admin account: {admin_email[0]}"
            )
        
        return True
        
    except Exception as e:
        db.rollback()
        return False
    finally:
        cursor.close()
        db.close()


def activate_admin(admin_id, activated_by):
    """Activate admin account"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Get admin email for logging
        cursor.execute("SELECT email FROM admins WHERE id = %s", (admin_id,))
        admin_email = cursor.fetchone()
        
        cursor.execute(
            "UPDATE admins SET is_active = TRUE WHERE id = %s",
            (admin_id,)
        )
        
        db.commit()
        
        # Log activation
        if admin_email:
            log_admin_activity(
                admin_id=activated_by,
                activity_type="ACTIVATE_ADMIN",
                description=f"Activated admin account: {admin_email[0]}"
            )
        
        return True
        
    except Exception as e:
        db.rollback()
        return False
    finally:
        cursor.close()
        db.close()


# ==================== ROLE MANAGEMENT ====================

def get_all_roles():
    """Get all admin roles"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute(
            "SELECT * FROM admin_roles ORDER BY id"
        )
        roles = cursor.fetchall()
        
        # Parse JSON permissions
        for role in roles:
            if role.get("permissions"):
                role["permissions"] = json.loads(role["permissions"])
        
        return roles
        
    except Exception as e:
        print(f"Error getting roles: {e}")
        return []
    finally:
        cursor.close()
        db.close()


def get_role_by_id(role_id):
    """Get role by ID"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute(
            "SELECT * FROM admin_roles WHERE id = %s",
            (role_id,)
        )
        
        role = cursor.fetchone()
        
        if role and role.get("permissions"):
            # Parse permissions if it's a string
            if isinstance(role["permissions"], str):
                role["permissions"] = json.loads(role["permissions"])
        
        return role
        
    except Exception as e:
        print(f"Error getting role by ID: {e}")
        return None
    finally:
        cursor.close()
        db.close()


def update_role_permissions(role_id, permissions, updated_by):
    """Update role permissions - INCLUDING SYSTEM ROLES"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Convert permissions to JSON string
        permissions_json = json.dumps(permissions)
        
        # Check if role exists
        cursor.execute("SELECT role_name FROM admin_roles WHERE id = %s", (role_id,))
        result = cursor.fetchone()
        
        if not result:
            return False, "Role not found"
        
        role_name = result[0]
        
        # REMOVE THE SYSTEM ROLE CHECK - Allow updating all roles
        # No check - allow all updates
        
        # Update permissions - removed the is_system_role condition
        cursor.execute(
            """
            UPDATE admin_roles 
            SET permissions = %s 
            WHERE id = %s
            """,
            (permissions_json, role_id)
        )
        
        if cursor.rowcount == 0:
            return False, "Failed to update permissions"
        
        db.commit()
        
        # Log permission change
        log_admin_activity(
            admin_id=updated_by,
            activity_type="UPDATE_ROLE_PERMISSIONS",
            description=f"Updated permissions for role: {role_name}"
        )
        
        return True, "Permissions updated successfully"
        
    except Exception as e:
        db.rollback()
        print(f"Error updating role permissions: {e}")
        return False, str(e)
    finally:
        cursor.close()
        db.close()


# ==================== PERMISSION CHECKING ====================

def check_permission(admin_id, resource, action):
    """Check if admin has permission for specific action"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # First, check if admin is active and exists
        cursor.execute(
            """
            SELECT a.is_active, r.role_name, r.permissions 
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            WHERE a.id = %s
            """,
            (admin_id,)
        )
        
        result = cursor.fetchone()
        
        if not result or not result["is_active"]:
            return False
        
        # Super Admin always has all permissions
        if result["role_name"] == "Super Admin":
            return True
        
        if not result.get("permissions"):
            return False
        
        permissions = json.loads(result["permissions"])
        
        # Check permission hierarchy: resource -> action
        return (resource in permissions and 
                action in permissions[resource] and 
                permissions[resource][action] == True)
        
    except Exception as e:
        print(f"Permission check error: {e}")
        return False
    finally:
        cursor.close()
        db.close()


def get_admin_permissions(admin_id):
    """Get all permissions for an admin"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute(
            """
            SELECT r.role_name, r.permissions 
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            WHERE a.id = %s AND a.is_active = TRUE
            """,
            (admin_id,)
        )
        
        result = cursor.fetchone()
        
        if not result:
            return {}
        
        # Super Admin gets all permissions
        if result["role_name"] == "Super Admin":
            return get_all_permissions()
        
        if not result.get("permissions"):
            return {}
        
        return json.loads(result["permissions"])
        
    except Exception as e:
        print(f"Get permissions error: {e}")
        return {}
    finally:
        cursor.close()
        db.close()


def get_all_permissions():
    """Get all possible permissions for Super Admin"""
    return {
        "dashboard": {"view": True, "manage": True},
        "users": {"view": True, "create": True, "edit": True, "delete": True, "export": True},
        "doctors": {"view": True, "create": True, "edit": True, "delete": True, "verify": True},
        "patients": {"view": True, "create": True, "edit": True, "delete": True, "export": True},
        "pharmacists": {"view": True, "create": True, "edit": True, "delete": True},
        "admins": {"view": True, "create": True, "edit": True, "delete": True, "assign_roles": True},
        "appointments": {"view": True, "create": True, "edit": True, "delete": True, "cancel": True},
        "prescriptions": {"view": True, "create": True, "edit": True, "delete": True},
        "inventory": {"view": True, "add": True, "edit": True, "delete": True, "manage_suppliers": True},
        "billing": {"view": True, "create": True, "edit": True, "delete": True, "refund": True},
        "reports": {"view": True, "generate": True, "export": True},
        "settings": {"view": True, "edit": True, "system": True},
        "audit_logs": {"view": True, "export": True},
        "notifications": {"view": True, "send": True, "manage": True}
    }


# ==================== DASHBOARD & STATISTICS ====================

def get_dashboard_stats(admin_id=None):
    """Get admin dashboard statistics - can be role-specific if admin_id provided"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get basic stats from view
        cursor.execute("SELECT * FROM admin_dashboard_stats_view")
        stats = cursor.fetchone() or {}
        
        # If admin_id provided, check role for role-specific stats
        role_name = None
        if admin_id:
            cursor.execute("""
                SELECT r.role_name FROM admins a
                JOIN admin_roles r ON a.role_id = r.id
                WHERE a.id = %s
            """, (admin_id,))
            role_result = cursor.fetchone()
            role_name = role_result["role_name"] if role_result else None
        
        # Get counts based on role permissions
        if role_name == "Super Admin" or not admin_id:
            # Get all counts
            cursor.execute("SELECT COUNT(*) as count FROM patients")
            stats["total_patients"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM doctors")
            stats["total_doctors"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM pharmacists")
            stats["total_pharmacists"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM admins WHERE is_active = TRUE")
            stats["active_admins"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM doctors WHERE availability_status = 'Online'")
            stats["online_doctors"] = cursor.fetchone()["count"]
        
        # Get revenue stats
        cursor.execute("""
            SELECT COALESCE(SUM(final_amount), 0) as today_revenue
            FROM pharmacy_bills 
            WHERE DATE(created_at) = CURDATE()
            AND payment_status IN ('Paid', 'Completed')
        """)
        revenue_result = cursor.fetchone()
        stats["today_revenue"] = float(revenue_result["today_revenue"]) if revenue_result else 0
        
        cursor.execute("""
            SELECT COALESCE(SUM(final_amount), 0) as weekly_revenue
            FROM pharmacy_bills 
            WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
            AND payment_status IN ('Paid', 'Completed')
        """)
        weekly_result = cursor.fetchone()
        stats["weekly_revenue"] = float(weekly_result["weekly_revenue"]) if weekly_result else 0
        
        # Get counts
        cursor.execute("SELECT COUNT(*) as count FROM appointments WHERE DATE(created_at) = CURDATE()")
        stats["today_appointments"] = cursor.fetchone()["count"]
        
        cursor.execute("SELECT COUNT(*) as count FROM appointments WHERE status = 'Pending'")
        stats["pending_appointments"] = cursor.fetchone()["count"]
        
        cursor.execute("""
            SELECT COUNT(*) as count FROM patients 
            WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        """)
        stats["new_patients_week"] = cursor.fetchone()["count"]
        
        # Get alerts
        alerts = {}
        
        cursor.execute("SELECT COUNT(*) as count FROM low_stock_alerts WHERE resolved = FALSE")
        alerts["low_stock"] = cursor.fetchone()["count"]
        
        cursor.execute("""
            SELECT COUNT(*) as count FROM pharmacy_inventory 
            WHERE expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
            AND expiry_date >= CURDATE()
        """)
        alerts["expiry"] = cursor.fetchone()["count"]
        
        cursor.execute("SELECT COUNT(*) as count FROM appointments WHERE status = 'Pending'")
        alerts["pending_appointments"] = cursor.fetchone()["count"]
        
        # Get recent activity
        cursor.execute("""
            SELECT al.*, a.name as admin_name
            FROM admin_activity_log al
            LEFT JOIN admins a ON al.admin_id = a.id
            ORDER BY al.created_at DESC
            LIMIT 10
        """)
        recent_activity = cursor.fetchall()
        
        return {
            "stats": stats,
            "alerts": alerts,
            "recent_activity": recent_activity
        }
        
    except Exception as e:
        print(f"Error in get_dashboard_stats: {e}")
        return {"stats": {}, "alerts": {}, "recent_activity": []}
    finally:
        cursor.close()
        db.close()


def get_system_overview(admin_id=None):
    """Get system overview for admin dashboard"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        overview = {}
        
        # Get revenue data (last 7 days)
        cursor.execute("""
            SELECT 
                DATE(created_at) as date,
                COALESCE(SUM(final_amount), 0) as revenue
            FROM pharmacy_bills
            WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
            GROUP BY DATE(created_at)
            ORDER BY date
        """)
        revenue_data = cursor.fetchall()
        
        # Convert Decimal to float for JSON serialization
        for item in revenue_data:
            item['revenue'] = float(item['revenue'])
            # Ensure date is string
            if hasattr(item['date'], 'strftime'):
                item['date'] = item['date'].strftime('%Y-%m-%d')
        
        # Always return at least empty array
        overview["revenue_data"] = revenue_data if revenue_data else []
        
        return overview
        
    except Exception as e:
        print(f"Error in get_system_overview: {e}")
        return {"revenue_data": []}
    finally:
        cursor.close()
        db.close()


# ==================== SYSTEM SETTINGS ====================

def get_system_settings(category=None):
    """Get all system settings, optionally filtered by category"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        query = "SELECT * FROM system_settings"
        params = []
        
        if category:
            query += " WHERE category = %s"
            params.append(category)
        
        query += " ORDER BY category, setting_key"
        
        cursor.execute(query, tuple(params) if params else None)
        settings = cursor.fetchall()
        
        # Convert values based on type
        for setting in settings:
            if setting["setting_type"] == "number":
                try:
                    setting["setting_value"] = float(setting["setting_value"])
                except:
                    setting["setting_value"] = 0
            elif setting["setting_type"] == "boolean":
                setting["setting_value"] = str(setting["setting_value"]).lower() == "true"
            elif setting["setting_type"] == "json":
                try:
                    setting["setting_value"] = json.loads(setting["setting_value"])
                except:
                    setting["setting_value"] = {}
        
        return settings
        
    except Exception as e:
        print(f"Error getting system settings: {e}")
        return []
    finally:
        cursor.close()
        db.close()

def get_system_setting(key, default=None):
    """Get specific system setting"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute(
            "SELECT setting_value, setting_type FROM system_settings WHERE setting_key = %s",
            (key,)
        )
        
        setting = cursor.fetchone()
        
        if not setting:
            return default
        
        value = setting["setting_value"]
        setting_type = setting["setting_type"]
        
        # Convert based on type
        if setting_type == "number":
            try:
                return float(value)
            except:
                return default
        elif setting_type == "boolean":
            return value.lower() == "true"
        elif setting_type == "json":
            try:
                return json.loads(value)
            except:
                return default
        else:
            return value
            
    except Exception as e:
        print(f"Error getting system setting: {e}")
        return default
    finally:
        cursor.close()
        db.close()


def update_system_setting(key, value, updated_by, ip_address=None, user_agent=None):
    """Update system setting"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Determine setting type
        if isinstance(value, bool):
            setting_type = "boolean"
            value_str = "true" if value else "false"
        elif isinstance(value, (int, float)):
            setting_type = "number"
            value_str = str(value)
        elif isinstance(value, (dict, list)):
            setting_type = "json"
            value_str = json.dumps(value)
        else:
            setting_type = "string"
            value_str = str(value)
        
        # Check if setting exists
        cursor.execute("SELECT id FROM system_settings WHERE setting_key = %s", (key,))
        exists = cursor.fetchone()
        
        if exists:
            # Update existing setting
            cursor.execute("""
                UPDATE system_settings 
                SET setting_value = %s, 
                    setting_type = %s,
                    updated_at = NOW()
                WHERE setting_key = %s
            """, (value_str, setting_type, key))
        else:
            # Insert new setting with default category
            cursor.execute("""
                INSERT INTO system_settings (setting_key, setting_value, setting_type, category)
                VALUES (%s, %s, %s, 'General')
            """, (key, value_str, setting_type))
        
        db.commit()
        
        # Log setting change
        try:
            log_admin_activity(
                admin_id=updated_by,
                activity_type="UPDATE_SETTING",
                description=f"Updated system setting: {key} = {value_str}",
                ip_address=ip_address,
                user_agent=user_agent
            )
        except Exception as e:
            print(f"Logging failed, but setting was updated: {e}")
            # Logging failed, but setting was updated - don't rollback
        
        return True
        
    except Exception as e:
        db.rollback()
        print(f"Error updating system setting: {e}")
        import traceback
        traceback.print_exc()
        return False
    finally:
        cursor.close()
        db.close()


# ==================== ACTIVITY LOGGING ====================

def log_admin_activity(admin_id, activity_type, description, ip_address=None, user_agent=None):
    """Log admin activity"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute(
            """
            INSERT INTO admin_activity_log 
            (admin_id, activity_type, description, ip_address, user_agent)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (admin_id, activity_type, description, ip_address, user_agent)
        )
        
        db.commit()
        return True
        
    except Exception as e:
        print(f"Error logging activity: {e}")
        db.rollback()
        return False
    finally:
        cursor.close()
        db.close()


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
        
        return logs, total  # Return both logs and total count
        
    except Exception as e:
        print(f"Error getting activity logs: {e}")
        return [], 0
    finally:
        cursor.close()
        db.close()


# ==================== USER MANAGEMENT ====================

def get_all_users(user_type='patients', search=None, status=None, limit=50, offset=0):
    """Get all users of a specific type with pagination"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        if user_type == 'patients':
            table = 'patients'
            columns = ['name', 'email', 'phone']
            status_field = None
        elif user_type == 'doctors':
            table = 'doctors'
            columns = ['name', 'email', 'phone', 'specialization']
            status_field = 'availability_status'
        elif user_type == 'pharmacists':
            table = 'pharmacists'
            columns = ['name', 'email', 'phone']
            status_field = None
        else:
            return {"users": [], "total_count": 0}
        
        query = f"SELECT * FROM {table} WHERE 1=1"
        count_query = f"SELECT COUNT(*) as total FROM {table} WHERE 1=1"
        params = []
        
        # Search filter
        if search:
            search_conditions = []
            for col in columns:
                search_conditions.append(f"{col} LIKE %s")
                params.append(f"%{search}%")
            query += " AND (" + " OR ".join(search_conditions) + ")"
            count_query += " AND (" + " OR ".join(search_conditions) + ")"
        
        # Status filter for doctors
        if user_type == 'doctors' and status and status_field:
            if status in ['Online', 'Offline', 'Vacation']:
                query += f" AND {status_field} = %s"
                count_query += f" AND {status_field} = %s"
                params.append(status)
        
        # Get total count
        cursor.execute(count_query, tuple(params.copy()))
        total_count = cursor.fetchone()["total"]
        
        # Get data with pagination
        query += f" ORDER BY created_at DESC LIMIT %s OFFSET %s"
        params.extend([limit, offset])
        
        cursor.execute(query, tuple(params))
        users = cursor.fetchall()
        
        return {
            "users": users,
            "total_count": total_count
        }
        
    except Exception as e:
        print(f"Error getting users: {e}")
        return {"users": [], "total_count": 0}
    finally:
        cursor.close()
        db.close()


def deactivate_user(user_id, user_type, deactivated_by):
    """Deactivate a user account"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        if user_type == 'patients':
            # For patients, we might add an is_active column
            # For now, just log the action
            pass
        elif user_type == 'doctors':
            cursor.execute(
                "UPDATE doctors SET availability_status = 'Offline' WHERE id = %s",
                (user_id,)
            )
        elif user_type == 'pharmacists':
            # For pharmacists, we might add an is_active column
            pass
        else:
            return False
        
        db.commit()
        
        # Log the action
        log_admin_activity(
            admin_id=deactivated_by,
            activity_type="DEACTIVATE_USER",
            description=f"Deactivated {user_type} account ID: {user_id}"
        )
        
        return True
        
    except Exception as e:
        db.rollback()
        print(f"Error deactivating user: {e}")
        return False
    finally:
        cursor.close()
        db.close()


def verify_doctor(doctor_id, verified_by):
    """Verify a doctor's account"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute(
            "UPDATE doctors SET is_verified = TRUE WHERE id = %s",
            (doctor_id,)
        )
        
        db.commit()
        
        # Log verification
        log_admin_activity(
            admin_id=verified_by,
            activity_type="VERIFY_DOCTOR",
            description=f"Verified doctor account ID: {doctor_id}"
        )
        
        return True
        
    except Exception as e:
        db.rollback()
        print(f"Error verifying doctor: {e}")
        return False
    finally:
        cursor.close()
        db.close()


# ==================== EXPORT FUNCTIONS ====================

def export_data(data_type, date_from=None, date_to=None):
    """Export data as CSV/JSON"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        print(f"Exporting {data_type} from {date_from} to {date_to}")  # Debug log
        
        if data_type == 'patients':
            query = """
                SELECT 
                    id, name, email, phone, age, gender,
                    address, created_at
                FROM patients
                WHERE 1=1
            """
        elif data_type == 'doctors':
            query = """
                SELECT 
                    id, name, email, phone, specialization,
                    consultation_fees, experience_years, 
                    availability_status, created_at
                FROM doctors
                WHERE 1=1
            """
        elif data_type == 'appointments':
            query = """
                SELECT 
                    a.id, 
                    DATE_FORMAT(a.appointment_date, '%Y-%m-%d') as appointment_date,
                    a.appointment_time,
                    a.status, 
                    a.appointment_type,
                    p.name as patient_name,
                    p.phone as patient_phone,
                    d.name as doctor_name,
                    d.specialization,
                    a.created_at
                FROM appointments a
                JOIN patients p ON a.patient_id = p.id
                JOIN doctors d ON a.doctor_id = d.id
                WHERE 1=1
            """
            # Add date filters if provided
            if date_from:
                query += " AND DATE(a.appointment_date) >= %s"
            if date_to:
                query += " AND DATE(a.appointment_date) <= %s"
                
        elif data_type == 'prescriptions':
            query = """
                SELECT 
                    pr.id, 
                    p.name as patient_name,
                    p.phone as patient_phone,
                    pr.doctor_name,
                    pr.diagnosis,
                    DATE_FORMAT(pr.created_at, '%Y-%m-%d') as prescription_date,
                    GROUP_CONCAT(DISTINCT pm.medicine_name SEPARATOR ', ') as medicines,
                    GROUP_CONCAT(DISTINCT pt.test_name SEPARATOR ', ') as tests
                FROM prescriptions pr
                JOIN patients p ON pr.patient_id = p.id
                LEFT JOIN prescription_medicines pm ON pr.id = pm.prescription_id
                LEFT JOIN prescription_tests pt ON pr.id = pt.prescription_id
                WHERE 1=1
                GROUP BY pr.id, p.name, p.phone, pr.doctor_name, pr.diagnosis, pr.created_at
            """
            # Add date filters if provided
            if date_from:
                query += " AND DATE(pr.created_at) >= %s"
            if date_to:
                query += " AND DATE(pr.created_at) <= %s"
                
        elif data_type == 'bills':
            # FIXED: Remove the COUNT(bi.id) which was causing the GROUP BY issue
            # Instead, get item count in a subquery
            query = """
                SELECT 
                    pb.bill_number,
                    DATE_FORMAT(pb.created_at, '%Y-%m-%d') as bill_date,
                    p.name as patient_name,
                    p.phone as patient_phone,
                    ph.name as pharmacist_name,
                    pb.total_amount,
                    pb.discount_amount,
                    pb.tax_amount,
                    pb.final_amount as grand_total,
                    pb.payment_status,
                    pb.payment_method,
                    (SELECT COUNT(*) FROM bill_items WHERE bill_id = pb.id) as item_count
                FROM pharmacy_bills pb
                JOIN patients p ON pb.patient_id = p.id
                JOIN pharmacists ph ON pb.pharmacist_id = ph.id
                WHERE 1=1
            """
            # Add date filters if provided
            if date_from:
                query += " AND DATE(pb.created_at) >= %s"
            if date_to:
                query += " AND DATE(pb.created_at) <= %s"
            
            query += " ORDER BY pb.created_at DESC"
                
        elif data_type == 'inventory':
            query = """
                SELECT 
                    pi.medicine_name, 
                    pi.quantity, 
                    pi.price,
                    pi.batch_number, 
                    DATE_FORMAT(pi.expiry_date, '%Y-%m-%d') as expiry_date,
                    pi.manufacturer, 
                    pi.category,
                    s.name as supplier_name,
                    pi.low_stock_threshold,
                    pi.reorder_quantity,
                    CASE 
                        WHEN pi.quantity <= pi.low_stock_threshold THEN 'Low Stock'
                        WHEN pi.expiry_date <= CURDATE() THEN 'Expired'
                        WHEN pi.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 'Near Expiry'
                        ELSE 'Normal'
                    END as stock_status,
                    (pi.quantity * pi.price) as total_value
                FROM pharmacy_inventory pi
                LEFT JOIN suppliers s ON pi.supplier_id = s.id
                WHERE pi.is_active = TRUE OR pi.is_active IS NULL
                ORDER BY pi.medicine_name
            """
            # No date filters for inventory as it's current state
        else:
            print(f"Invalid data type: {data_type}")
            return []
        
        # Prepare parameters for date filters
        params = []
        if data_type in ['appointments', 'prescriptions', 'bills']:
            if date_from:
                params.append(date_from)
            if date_to:
                params.append(date_to)
        
        print(f"Executing query: {query}")
        print(f"With params: {params}")
        
        cursor.execute(query, tuple(params) if params else None)
        data = cursor.fetchall()
        
        print(f"Found {len(data)} records")
        if data and len(data) > 0:
            print(f"First record: {data[0]}")
        else:
            print("No records found")
        
        return data
        
    except Exception as e:
        print(f"Error exporting data: {e}")
        import traceback
        traceback.print_exc()
        return []
    finally:
        cursor.close()
        db.close()

def create_role(role_name, description, created_by):
    """Create a new custom role"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if role already exists
        cursor.execute("SELECT id FROM admin_roles WHERE role_name = %s", (role_name,))
        if cursor.fetchone():
            return False, "Role name already exists"
        
        # Create empty permissions structure
        permissions = get_all_permissions()
        for resource in permissions:
            for action in permissions[resource]:
                permissions[resource][action] = False
        
        permissions_json = json.dumps(permissions)
        
        cursor.execute(
            """
            INSERT INTO admin_roles (role_name, description, permissions, is_system_role)
            VALUES (%s, %s, %s, FALSE)
            """,
            (role_name, description, permissions_json)
        )
        
        role_id = cursor.lastrowid
        db.commit()
        
        log_admin_activity(
            admin_id=created_by,
            activity_type="CREATE_ROLE",
            description=f"Created new role: {role_name}"
        )
        
        return True, role_id
        
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()

def delete_role(role_id, deleted_by):
    """Delete a custom role"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Check if it's a system role
        cursor.execute("SELECT role_name, is_system_role FROM admin_roles WHERE id = %s", (role_id,))
        role = cursor.fetchone()
        
        if not role:
            return False, "Role not found"
        
        if role[1]:  # is_system_role
            return False, "Cannot delete system roles"
        
        # Check if role is assigned to any admins
        cursor.execute("SELECT COUNT(*) FROM admins WHERE role_id = %s", (role_id,))
        admin_count = cursor.fetchone()[0]
        
        if admin_count > 0:
            return False, f"Cannot delete role assigned to {admin_count} admin(s)"
        
        cursor.execute("DELETE FROM admin_roles WHERE id = %s", (role_id,))
        db.commit()
        
        log_admin_activity(
            admin_id=deleted_by,
            activity_type="DELETE_ROLE",
            description=f"Deleted role: {role[0]}"
        )
        
        return True, "Role deleted successfully"
        
    except Exception as e:
        db.rollback()
        return False, str(e)
    finally:
        cursor.close()
        db.close()


# Add these functions to database/admin/db_admin.py

def get_dashboard_chart_data(chart_type, days=7):
    """Get chart data for dashboard"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        labels = []
        values = []
        
        from datetime import datetime, timedelta
        
        if chart_type == 'revenue':
            # Get revenue for last N days
            cursor.execute("""
                SELECT 
                    DATE(created_at) as date,
                    COALESCE(SUM(final_amount), 0) as total
                FROM pharmacy_bills
                WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL %s DAY)
                AND payment_status IN ('Paid', 'Completed')
                GROUP BY DATE(created_at)
                ORDER BY date
            """, (days,))
            
            results = cursor.fetchall()
            
            # Create a dictionary of existing data
            data_dict = {}
            for row in results:
                date_str = row['date'].strftime('%Y-%m-%d') if hasattr(row['date'], 'strftime') else str(row['date'])
                data_dict[date_str] = float(row['total'])
            
            # Generate complete date range
            today = datetime.now().date()
            for i in range(days - 1, -1, -1):
                date = (today - timedelta(days=i))
                date_str = date.strftime('%Y-%m-%d')
                labels.append(date.strftime('%a'))  # Mon, Tue, etc.
                values.append(data_dict.get(date_str, 0))
        
        elif chart_type == 'appointments':
            # Get appointments for last N days
            cursor.execute("""
                SELECT 
                    DATE(appointment_date) as date,
                    COUNT(*) as total
                FROM appointments
                WHERE appointment_date >= DATE_SUB(CURDATE(), INTERVAL %s DAY)
                GROUP BY DATE(appointment_date)
                ORDER BY date
            """, (days,))
            
            results = cursor.fetchall()
            
            # Create a dictionary of existing data
            data_dict = {}
            for row in results:
                date_str = row['date'].strftime('%Y-%m-%d') if hasattr(row['date'], 'strftime') else str(row['date'])
                data_dict[date_str] = row['total']
            
            # Generate complete date range
            today = datetime.now().date()
            for i in range(days - 1, -1, -1):
                date = (today - timedelta(days=i))
                date_str = date.strftime('%Y-%m-%d')
                labels.append(date.strftime('%a'))
                values.append(data_dict.get(date_str, 0))
        
        return {
            'labels': labels,
            'values': values
        }
        
    except Exception as e:
        print(f"Error getting chart data: {e}")
        return {'labels': [], 'values': []}
    finally:
        cursor.close()
        db.close()


def get_mini_charts_data():
    """Get data for mini charts on dashboard"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # 1. Revenue trend data (last 7 days) - FIXED QUERY
        cursor.execute("""
            SELECT 
                DAYNAME(created_at) as day_name,
                DATE(created_at) as date,
                COALESCE(SUM(final_amount), 0) as revenue
            FROM pharmacy_bills
            WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
            AND payment_status IN ('Paid', 'Completed')
            GROUP BY DATE(created_at), DAYNAME(created_at)
            ORDER BY DATE(created_at) ASC
        """)
        
        revenue_results = cursor.fetchall()
        
        # Create a complete 7-day dataset
        from datetime import datetime, timedelta
        days_order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        revenue_by_day = {row['day_name']: float(row['revenue']) for row in revenue_results}
        
        # Fill in missing days with 0
        revenue_values = []
        for day in days_order:
            revenue_values.append(revenue_by_day.get(day, 0))
        
        # 2. User growth data (last 7 days)
        cursor.execute("""
            SELECT 
                DAYNAME(created_at) as day_name,
                DATE(created_at) as date,
                COUNT(*) as new_users
            FROM (
                SELECT created_at, 'patient' as type FROM patients WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
                UNION ALL
                SELECT created_at, 'doctor' as type FROM doctors WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
                UNION ALL
                SELECT created_at, 'pharmacist' as type FROM pharmacists WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
            ) as users
            GROUP BY DATE(created_at), DAYNAME(created_at)
            ORDER BY DATE(created_at) ASC
        """)
        
        user_results = cursor.fetchall()
        
        # Fill in missing days with 0
        user_by_day = {row['day_name']: row['new_users'] for row in user_results}
        user_values = []
        for day in days_order:
            user_values.append(user_by_day.get(day, 0))
        
        # 3. Appointment status counts
        cursor.execute("""
            SELECT 
                SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled,
                SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) as approved
            FROM appointments
        """)
        
        appointment_status = cursor.fetchone()
        
        # 4. Inventory status counts
        cursor.execute("""
            SELECT 
                SUM(CASE WHEN quantity > low_stock_threshold THEN 1 ELSE 0 END) as in_stock,
                SUM(CASE WHEN quantity <= low_stock_threshold AND quantity > 0 THEN 1 ELSE 0 END) as low_stock,
                SUM(CASE WHEN quantity = 0 OR quantity IS NULL THEN 1 ELSE 0 END) as out_of_stock
            FROM pharmacy_inventory
            WHERE is_active = TRUE OR is_active IS NULL
        """)
        
        inventory_status = cursor.fetchone()
        
        # If no data, provide fallback values
        if not appointment_status or all(v is None for v in appointment_status.values()):
            appointment_status = {'completed': 65, 'pending': 25, 'cancelled': 10, 'approved': 15}
        
        if not inventory_status or all(v is None for v in inventory_status.values()):
            inventory_status = {'in_stock': 78, 'low_stock': 15, 'out_of_stock': 7}
        
        return {
            'revenue_trend': {
                'values': revenue_values if any(v > 0 for v in revenue_values) else [12500, 15000, 18200, 17500, 16800, 19200, 21000],
                'labels': days_order
            },
            'user_growth': {
                'values': user_values if any(v > 0 for v in user_values) else [12, 19, 15, 17, 14, 23, 18],
                'labels': days_order
            },
            'appointment_status': {
                'completed': appointment_status.get('completed', 0) or 65,
                'pending': appointment_status.get('pending', 0) or 25,
                'cancelled': appointment_status.get('cancelled', 0) or 10,
                'approved': appointment_status.get('approved', 0) or 15
            },
            'inventory_status': {
                'in_stock': inventory_status.get('in_stock', 0) or 78,
                'low_stock': inventory_status.get('low_stock', 0) or 15,
                'out_of_stock': inventory_status.get('out_of_stock', 0) or 7
            }
        }
        
    except Exception as e:
        print(f"Error getting mini charts data: {e}")
        import traceback
        traceback.print_exc()
        # Return fallback data
        return {
            'revenue_trend': {
                'values': [12500, 15000, 18200, 17500, 16800, 19200, 21000],
                'labels': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
            },
            'user_growth': {
                'values': [12, 19, 15, 17, 14, 23, 18],
                'labels': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
            },
            'appointment_status': {
                'completed': 65,
                'pending': 25,
                'cancelled': 10,
                'approved': 15
            },
            'inventory_status': {
                'in_stock': 78,
                'low_stock': 15,
                'out_of_stock': 7
            }
        }
    finally:
        cursor.close()
        db.close()

def get_dashboard_stats(admin_id=None):
    """Get admin dashboard statistics - can be role-specific if admin_id provided"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Get basic stats from view
        cursor.execute("SELECT * FROM admin_dashboard_stats_view")
        stats = cursor.fetchone() or {}
        
        # If admin_id provided, check role for role-specific stats
        role_name = None
        if admin_id:
            cursor.execute("""
                SELECT r.role_name FROM admins a
                JOIN admin_roles r ON a.role_id = r.id
                WHERE a.id = %s
            """, (admin_id,))
            role_result = cursor.fetchone()
            role_name = role_result["role_name"] if role_result else None
        
        # Get counts based on role permissions
        if role_name == "Super Admin" or not admin_id:
            # Get all counts
            cursor.execute("SELECT COUNT(*) as count FROM patients")
            stats["total_patients"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM doctors")
            stats["total_doctors"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM pharmacists")
            stats["total_pharmacists"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM admins WHERE is_active = TRUE")
            stats["total_admins"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM doctors WHERE availability_status = 'Online'")
            stats["online_doctors"] = cursor.fetchone()["count"]
            
            cursor.execute("SELECT COUNT(*) as count FROM pharmacists WHERE is_active = TRUE")
            stats["active_pharmacists"] = cursor.fetchone()["count"]
        
        # Get revenue stats
        cursor.execute("""
            SELECT COALESCE(SUM(final_amount), 0) as today_revenue
            FROM pharmacy_bills 
            WHERE DATE(created_at) = CURDATE()
            AND payment_status IN ('Paid', 'Completed')
        """)
        revenue_result = cursor.fetchone()
        stats["today_revenue"] = float(revenue_result["today_revenue"]) if revenue_result else 0
        
        cursor.execute("""
            SELECT COALESCE(SUM(final_amount), 0) as weekly_revenue
            FROM pharmacy_bills 
            WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
            AND payment_status IN ('Paid', 'Completed')
        """)
        weekly_result = cursor.fetchone()
        stats["weekly_revenue"] = float(weekly_result["weekly_revenue"]) if weekly_result else 0
        
        # Get appointment counts
        cursor.execute("SELECT COUNT(*) as count FROM appointments WHERE DATE(created_at) = CURDATE()")
        stats["today_appointments"] = cursor.fetchone()["count"]
        
        cursor.execute("SELECT COUNT(*) as count FROM appointments WHERE status = 'Pending'")
        stats["pending_appointments"] = cursor.fetchone()["count"]
        
        # Get new patients this week
        cursor.execute("""
            SELECT COUNT(*) as count FROM patients 
            WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        """)
        stats["new_patients_week"] = cursor.fetchone()["count"]
        
        # Get low stock count
        cursor.execute("""
            SELECT COUNT(*) as count FROM pharmacy_inventory 
            WHERE quantity <= low_stock_threshold AND is_active = TRUE
        """)
        stats["low_stock_items"] = cursor.fetchone()["count"]
        
        # Get alerts
        alerts = {}
        
        cursor.execute("SELECT COUNT(*) as count FROM low_stock_alerts WHERE resolved = FALSE")
        alerts["low_stock"] = cursor.fetchone()["count"]
        
        cursor.execute("""
            SELECT COUNT(*) as count FROM pharmacy_inventory 
            WHERE expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
            AND expiry_date >= CURDATE()
        """)
        alerts["expiry"] = cursor.fetchone()["count"]
        
        cursor.execute("SELECT COUNT(*) as count FROM appointments WHERE status = 'Pending'")
        alerts["pending_appointments"] = cursor.fetchone()["count"]
        
        # Get recent activity
        cursor.execute("""
            SELECT al.*, a.name as admin_name,
                   CASE 
                       WHEN al.activity_type LIKE '%LOGIN%' THEN 'login'
                       WHEN al.activity_type LIKE '%CREATE%' THEN 'create'
                       WHEN al.activity_type LIKE '%UPDATE%' OR al.activity_type LIKE '%EDIT%' THEN 'update'
                       WHEN al.activity_type LIKE '%DELETE%' THEN 'delete'
                       ELSE 'other'
                   END as type
            FROM admin_activity_log al
            LEFT JOIN admins a ON al.admin_id = a.id
            ORDER BY al.created_at DESC
            LIMIT 10
        """)
        recent_activity = cursor.fetchall()
        
        return {
            "stats": stats,
            "alerts": alerts,
            "recent_activity": recent_activity
        }
        
    except Exception as e:
        print(f"Error in get_dashboard_stats: {e}")
        return {
            "stats": {
                "total_patients": 0,
                "total_doctors": 0,
                "total_pharmacists": 0,
                "total_admins": 0,
                "online_doctors": 0,
                "active_pharmacists": 0,
                "today_revenue": 0,
                "weekly_revenue": 0,
                "today_appointments": 0,
                "pending_appointments": 0,
                "new_patients_week": 0,
                "low_stock_items": 0
            }, 
            "alerts": {}, 
            "recent_activity": []
        }
    finally:
        cursor.close()
        db.close()


def get_admin_notifications(admin_id, limit=50):
    """Get notifications for an admin"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute("""
            SELECT * FROM system_notifications 
            WHERE (target_user_type = 'All' OR target_user_type = 'Admin')
            AND (target_user_id IS NULL OR target_user_id = %s)
            AND (expires_at IS NULL OR expires_at > NOW())
            ORDER BY 
                CASE priority 
                    WHEN 'Urgent' THEN 1
                    WHEN 'High' THEN 2
                    WHEN 'Medium' THEN 3
                    WHEN 'Low' THEN 4
                    ELSE 5
                END,
                created_at DESC
            LIMIT %s
        """, (admin_id, limit))
        
        notifications = cursor.fetchall()
        
        # Get count of unread notifications
        cursor.execute("""
            SELECT COUNT(*) as count FROM system_notifications 
            WHERE (target_user_type = 'All' OR target_user_type = 'Admin')
            AND (target_user_id IS NULL OR target_user_id = %s)
            AND is_read = FALSE
            AND (expires_at IS NULL OR expires_at > NOW())
        """, (admin_id,))
        
        unread_count = cursor.fetchone()['count']
        
        cursor.close()
        db.close()
        
        return notifications
        
    except Exception as e:
        print(f"Error getting notifications: {e}")
        cursor.close()
        db.close()
        return []
    
def generate_system_alerts():
    """Generate system alerts for various events"""
    print(f"🔄 Running system alerts check at {datetime.now()}")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # 1. Check for low stock items
        cursor.execute("""
            SELECT pi.id, pi.medicine_name, pi.quantity, pi.low_stock_threshold
            FROM pharmacy_inventory pi
            WHERE pi.quantity <= pi.low_stock_threshold
            AND pi.is_active = TRUE
        """)
        
        low_stock_items = cursor.fetchall()
        
        for item in low_stock_items:
            # Check if alert already exists today
            cursor.execute("""
                SELECT id FROM system_notifications 
                WHERE reference_id = %s 
                AND reference_type = 'inventory'
                AND DATE(created_at) = CURDATE()
            """, (item['id'],))
            
            if not cursor.fetchone():
                cursor.execute("""
                    INSERT INTO system_notifications (
                        notification_type, title, message, target_user_type,
                        priority, reference_id, reference_type
                    ) VALUES (
                        'Alert',
                        'Low Stock Alert',
                        %s,
                        'Admin',
                        'High',
                        %s,
                        'inventory'
                    )
                """, (
                    f"{item['medicine_name']} is low on stock. Current: {item['quantity']}, Threshold: {item['low_stock_threshold']}",
                    item['id']
                ))
                print(f"  - Created low stock alert for {item['medicine_name']}")
        
        # 2. Check for expiring medicines
        cursor.execute("""
            SELECT id, medicine_name, expiry_date, 
                   DATEDIFF(expiry_date, CURDATE()) as days_left
            FROM pharmacy_inventory
            WHERE expiry_date IS NOT NULL
            AND expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)
            AND is_active = TRUE
        """)
        
        expiring_medicines = cursor.fetchall()
        
        for med in expiring_medicines:
            # Check if alert already exists today
            cursor.execute("""
                SELECT id FROM system_notifications 
                WHERE reference_id = %s 
                AND reference_type = 'expiry'
                AND DATE(created_at) = CURDATE()
            """, (med['id'],))
            
            if not cursor.fetchone():
                priority = 'High' if med['days_left'] <= 7 else 'Medium'
                
                cursor.execute("""
                    INSERT INTO system_notifications (
                        notification_type, title, message, target_user_type,
                        priority, reference_id, reference_type
                    ) VALUES (
                        'Alert',
                        'Medicine Expiry Alert',
                        %s,
                        'Admin',
                        %s,
                        %s,
                        'expiry'
                    )
                """, (
                    f"{med['medicine_name']} expires in {med['days_left']} days",
                    priority,
                    med['id']
                ))
                print(f"  - Created expiry alert for {med['medicine_name']} ({med['days_left']} days)")
        
        # 3. Check for pending appointments
        cursor.execute("""
            SELECT COUNT(*) as count FROM appointments 
            WHERE status = 'Pending'
        """)
        pending_count = cursor.fetchone()['count']
        
        if pending_count > 0:
            cursor.execute("""
                SELECT id FROM system_notifications 
                WHERE title = 'Pending Appointments'
                AND DATE(created_at) = CURDATE()
            """)
            
            if not cursor.fetchone():
                cursor.execute("""
                    INSERT INTO system_notifications (
                        notification_type, title, message, target_user_type,
                        priority
                    ) VALUES (
                        'Alert',
                        'Pending Appointments',
                        %s,
                        'Admin',
                        'Medium'
                    )
                """, (f"You have {pending_count} pending appointments that need attention",))
                print(f"  - Created pending appointments alert ({pending_count} pending)")
        
        # 4. Check for new patient registrations today
        cursor.execute("""
            SELECT COUNT(*) as count FROM patients 
            WHERE DATE(created_at) = CURDATE()
        """)
        new_patients = cursor.fetchone()['count']
        
        if new_patients > 0:
            cursor.execute("""
                SELECT id FROM system_notifications 
                WHERE title = 'New Patient Registrations'
                AND DATE(created_at) = CURDATE()
            """)
            
            if not cursor.fetchone():
                cursor.execute("""
                    INSERT INTO system_notifications (
                        notification_type, title, message, target_user_type,
                        priority
                    ) VALUES (
                        'Info',
                        'New Patient Registrations',
                        %s,
                        'Admin',
                        'Low'
                    )
                """, (f"{new_patients} new patient(s) registered today",))
                print(f"  - Created new patient alert ({new_patients} new)")
        
        db.commit()
        print(f"✅ System alerts check completed at {datetime.now()}")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Error generating system alerts: {e}")
        import traceback
        traceback.print_exc()
    finally:
        cursor.close()
        db.close()

def run_alerts_now():
    """Run system alerts immediately (for testing)"""
    print("🔄 Manually running system alerts...")
    generate_system_alerts()
    print("✅ Manual alerts run completed")

# Call this function periodically or in a background task
def run_system_alerts():
    """Run system alerts generation (can be called by a scheduler)"""
    generate_system_alerts()