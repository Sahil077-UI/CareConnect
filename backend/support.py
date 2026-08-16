# backend/support.py
from flask import Blueprint, render_template, request, jsonify, session, flash, redirect, url_for
from database.patient.db_patient import get_db_connection
from datetime import datetime
import json
from functools import wraps

support_bp = Blueprint("support", __name__, url_prefix="/support")

# ==================== DECORATORS ====================
def get_available_support_admin():
    """Find the best available support admin to assign a conversation"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Find admins who can handle support (Support Admin role or has support.respond permission)
        cursor.execute("""
            SELECT 
                a.id, 
                a.name, 
                a.email,
                COUNT(sc.id) as active_conversations,
                MAX(sc.updated_at) as last_activity
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            LEFT JOIN support_conversations sc ON a.id = sc.admin_id AND sc.status IN ('open', 'assigned')
            WHERE a.is_active = TRUE 
            AND (
                r.role_name = 'Support Admin' 
                OR r.role_name = 'Super Admin'
                OR JSON_EXTRACT(r.permissions, '$.support.respond') = 'true'
            )
            GROUP BY a.id, a.name, a.email
            ORDER BY 
                active_conversations ASC,  -- Least busy first
                last_activity ASC NULLS LAST,  -- Then by oldest activity
                a.id ASC
            LIMIT 1
        """)
        
        return cursor.fetchone()
        
    except Exception as e:
        print(f"Error finding available admin: {e}")
        return None
    finally:
        cursor.close()
        db.close()

def patient_login_required(f):
    """Decorator to require patient login"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if "patient_id" not in session:
            return jsonify({"error": "Please login first"}), 401
        return f(*args, **kwargs)
    return decorated_function

def admin_login_required(f):
    """Decorator to require admin login"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if "admin_id" not in session:
            return jsonify({"error": "Please login as admin"}), 401
        return f(*args, **kwargs)
    return decorated_function

# ==================== PATIENT SUPPORT ROUTES ====================

@support_bp.route("/patient/new-conversation", methods=["POST"])
@patient_login_required
def new_conversation():
    """Patient starts a new support conversation"""
    data = request.get_json()
    
    subject = data.get("subject")
    message = data.get("message")
    category = data.get("category", "General Inquiry")
    priority = data.get("priority", "medium")
    
    if not subject or not message:
        return jsonify({"error": "Subject and message are required"}), 400
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Create conversation
        cursor.execute("""
            INSERT INTO support_conversations (patient_id, subject, priority, status)
            VALUES (%s, %s, %s, 'open')
        """, (session["patient_id"], subject, priority))
        
        conversation_id = cursor.lastrowid
        
        # Add first message
        cursor.execute("""
            INSERT INTO support_messages (conversation_id, sender_type, sender_id, message)
            VALUES (%s, 'patient', %s, %s)
        """, (conversation_id, session["patient_id"], message))
        
        # AUTO-ASSIGN: Find an available support admin
        # First, find admins with support role or support permissions
        cursor.execute("""
            SELECT a.id, a.name, COUNT(sc.id) as active_conversations
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            LEFT JOIN support_conversations sc ON a.id = sc.admin_id AND sc.status IN ('open', 'assigned')
            WHERE a.is_active = TRUE 
            AND (
                r.role_name = 'Support Admin' 
                OR JSON_EXTRACT(r.permissions, '$.support.respond') = 'true'
                OR r.role_name = 'Super Admin'
            )
            GROUP BY a.id, a.name
            ORDER BY active_conversations ASC
            LIMIT 1
        """)
        
        available_admin = cursor.fetchone()
        
        if available_admin:
            # Assign the conversation to this admin
            cursor.execute("""
                UPDATE support_conversations 
                SET admin_id = %s, status = 'assigned'
                WHERE id = %s
            """, (available_admin['id'], conversation_id))
            
            # Optionally, send a notification to the admin (you can implement this later)
            # send_notification_to_admin(available_admin['id'], 'New support conversation assigned')
        
        db.commit()
        
        return jsonify({
            "success": True,
            "conversation_id": conversation_id,
            "message": "Conversation started successfully",
            "assigned_to": available_admin['name'] if available_admin else None
        })
        
    except Exception as e:
        db.rollback()
        print(f"Error creating conversation: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()
        db.close()

@support_bp.route("/patient/conversations")
@patient_login_required
def get_patient_conversations():
    """Get all conversations for a patient"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            sc.*,
            a.name as admin_name,
            a.profile_image as admin_image,
            (SELECT COUNT(*) FROM support_messages WHERE conversation_id = sc.id AND is_read = FALSE AND sender_type = 'admin') as unread_count,
            (SELECT message FROM support_messages WHERE conversation_id = sc.id ORDER BY created_at DESC LIMIT 1) as last_message,
            (SELECT created_at FROM support_messages WHERE conversation_id = sc.id ORDER BY created_at DESC LIMIT 1) as last_message_time
        FROM support_conversations sc
        LEFT JOIN admins a ON sc.admin_id = a.id
        WHERE sc.patient_id = %s
        ORDER BY sc.updated_at DESC
    """, (session["patient_id"],))
    
    conversations = cursor.fetchall()
    cursor.close()
    db.close()
    
    return jsonify(conversations)


@support_bp.route("/patient/conversation/<int:conversation_id>")
@patient_login_required
def get_patient_conversation(conversation_id):
    """Get a specific conversation with all messages"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Verify conversation belongs to patient
    cursor.execute("""
        SELECT * FROM support_conversations 
        WHERE id = %s AND patient_id = %s
    """, (conversation_id, session["patient_id"]))
    
    conversation = cursor.fetchone()
    
    if not conversation:
        cursor.close()
        db.close()
        return jsonify({"error": "Conversation not found"}), 404
    
    # Get all messages
    cursor.execute("""
        SELECT 
            sm.*,
            CASE 
                WHEN sm.sender_type = 'patient' THEN p.name
                ELSE a.name
            END as sender_name,
            CASE 
                WHEN sm.sender_type = 'patient' THEN p.profile_image
                ELSE a.profile_image
            END as sender_image
        FROM support_messages sm
        LEFT JOIN patients p ON sm.sender_type = 'patient' AND sm.sender_id = p.id
        LEFT JOIN admins a ON sm.sender_type = 'admin' AND sm.sender_id = a.id
        WHERE sm.conversation_id = %s
        ORDER BY sm.created_at ASC
    """, (conversation_id,))
    
    messages = cursor.fetchall()
    
    # Mark admin messages as read
    cursor.execute("""
        UPDATE support_messages 
        SET is_read = TRUE 
        WHERE conversation_id = %s AND sender_type = 'admin' AND is_read = FALSE
    """, (conversation_id,))
    
    db.commit()
    cursor.close()
    db.close()
    
    return jsonify({
        "conversation": conversation,
        "messages": messages
    })


@support_bp.route("/patient/conversation/<int:conversation_id>/message", methods=["POST"])
@patient_login_required
def send_patient_message(conversation_id):
    """Patient sends a message in a conversation"""
    data = request.get_json()
    message = data.get("message")
    
    if not message:
        return jsonify({"error": "Message is required"}), 400
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Verify conversation belongs to patient
        cursor.execute("""
            SELECT * FROM support_conversations 
            WHERE id = %s AND patient_id = %s
        """, (conversation_id, session["patient_id"]))
        
        if not cursor.fetchone():
            return jsonify({"error": "Conversation not found"}), 404
        
        # Insert message
        cursor.execute("""
            INSERT INTO support_messages (conversation_id, sender_type, sender_id, message)
            VALUES (%s, 'patient', %s, %s)
        """, (conversation_id, session["patient_id"], message))
        
        # Update conversation status if it was resolved/closed
        cursor.execute("""
            UPDATE support_conversations 
            SET status = 'assigned', updated_at = NOW()
            WHERE id = %s AND status IN ('resolved', 'closed')
        """, (conversation_id,))
        
        db.commit()
        
        return jsonify({"success": True, "message": "Message sent successfully"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()
        db.close()


@support_bp.route("/patient/conversation/<int:conversation_id>/resolve", methods=["POST"])
@patient_login_required
def resolve_conversation(conversation_id):
    """Patient marks conversation as resolved"""
    data = request.get_json() or {}
    rating = data.get("rating")
    feedback = data.get("feedback")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Verify conversation belongs to patient
        cursor.execute("""
            SELECT * FROM support_conversations 
            WHERE id = %s AND patient_id = %s
        """, (conversation_id, session["patient_id"]))
        
        conversation = cursor.fetchone()
        if not conversation:
            return jsonify({"error": "Conversation not found"}), 404
        
        # Update conversation status
        cursor.execute("""
            UPDATE support_conversations 
            SET status = 'resolved', resolved_at = NOW()
            WHERE id = %s
        """, (conversation_id,))
        
        # Add rating if provided
        if rating and 1 <= rating <= 5:
            cursor.execute("""
                INSERT INTO support_ratings (conversation_id, rating, feedback)
                VALUES (%s, %s, %s)
            """, (conversation_id, rating, feedback))
        
        db.commit()
        
        return jsonify({"success": True, "message": "Conversation marked as resolved"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()
        db.close()

# ==================== ADMIN SUPPORT ROUTES ====================

@support_bp.route("/admin/conversations")
@admin_login_required
def get_admin_conversations():
    """Get all support conversations for admin dashboard"""
    import json
    print("\n" + "="*50)
    print("GET /admin/conversations called")
    print(f"Admin ID: {session['admin_id']}")
    
    status = request.args.get("status", "all")
    print(f"Status filter: {status}")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get current admin's role
    cursor.execute("""
        SELECT a.id, a.name, r.role_name, r.permissions
        FROM admins a
        JOIN admin_roles r ON a.role_id = r.id
        WHERE a.id = %s
    """, (session["admin_id"],))
    
    admin_info = cursor.fetchone()
    print(f"Admin info: {admin_info}")
    
    if not admin_info:
        print("Admin not found!")
        cursor.close()
        db.close()
        return jsonify({"error": "Admin not found", "conversations": [], "stats": {}}), 404
    
    is_super_admin = admin_info['role_name'] == 'Super Admin'
    has_manage_permission = False
    
    # Check if admin has manage permission
    if admin_info['permissions']:
        try:
            if isinstance(admin_info['permissions'], str):
                permissions = json.loads(admin_info['permissions'])
            else:
                permissions = admin_info['permissions']
            
            if 'support' in permissions:
                has_manage_permission = permissions['support'].get('manage', False)
        except:
            pass
    
    print(f"Is super admin: {is_super_admin}")
    print(f"Has manage permission: {has_manage_permission}")
    
    # First, let's check if there are ANY conversations at all
    cursor.execute("SELECT COUNT(*) as total FROM support_conversations")
    total_conversations = cursor.fetchone()['total']
    print(f"Total conversations in database: {total_conversations}")
    
    # Build query to get conversations
    query = """
        SELECT 
            sc.*,
            p.name as patient_name,
            p.email as patient_email,
            p.phone as patient_phone,
            p.profile_image as patient_image,
            a.name as admin_name,
            (SELECT COUNT(*) FROM support_messages WHERE conversation_id = sc.id AND is_read = FALSE AND sender_type = 'patient') as unread_count,
            (SELECT message FROM support_messages WHERE conversation_id = sc.id ORDER BY created_at DESC LIMIT 1) as last_message,
            (SELECT created_at FROM support_messages WHERE conversation_id = sc.id ORDER BY created_at DESC LIMIT 1) as last_message_time
        FROM support_conversations sc
        JOIN patients p ON sc.patient_id = p.id
        LEFT JOIN admins a ON sc.admin_id = a.id
        WHERE 1=1
    """
    
    params = []
    
    if status != "all":
        query += " AND sc.status = %s"
        params.append(status)
    
    # For support admin with manage permission, show ALL conversations
    # No additional filters needed
    
    query += " ORDER BY CASE WHEN sc.status = 'open' THEN 1 WHEN sc.status = 'assigned' THEN 2 WHEN sc.status = 'resolved' THEN 3 ELSE 4 END, sc.updated_at DESC"
    
    print(f"\nExecuting query: {query}")
    print(f"With params: {params}")
    
    cursor.execute(query, tuple(params))
    conversations = cursor.fetchall()
    print(f"Found {len(conversations)} conversations for this admin")
    
    if len(conversations) > 0:
        print("First conversation:", conversations[0])
    
    # Get statistics
    cursor.execute("""
        SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open,
            SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) as assigned,
            SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
            COALESCE(AVG(sr.rating), 0) as avg_rating
        FROM support_conversations sc
        LEFT JOIN support_ratings sr ON sc.id = sr.conversation_id
    """)
    stats = cursor.fetchone()
    print(f"Stats: {stats}")
    
    cursor.close()
    db.close()
    
    print("="*50 + "\n")
    
    return jsonify({
        "conversations": conversations,
        "stats": stats
    })


@support_bp.route("/admin/conversation/<int:conversation_id>")
@admin_login_required
def get_admin_conversation(conversation_id):
    """Get a specific conversation with all messages for admin"""
    import json
    print(f"\n=== GET /admin/conversation/{conversation_id} called ===")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Get current admin's role and permissions
    cursor.execute("""
        SELECT a.id, a.name, r.role_name, r.permissions
        FROM admins a
        JOIN admin_roles r ON a.role_id = r.id
        WHERE a.id = %s
    """, (session["admin_id"],))
    
    admin_info = cursor.fetchone()
    print(f"Admin info: {admin_info}")
    
    if not admin_info:
        cursor.close()
        db.close()
        return jsonify({"error": "Admin not found"}), 404
    
    is_super_admin = admin_info['role_name'] == 'Super Admin'
    has_manage_permission = False
    
    # Check if admin has manage permission
    if admin_info['permissions']:
        try:
            if isinstance(admin_info['permissions'], str):
                permissions = json.loads(admin_info['permissions'])
            else:
                permissions = admin_info['permissions']
            
            if 'support' in permissions:
                has_manage_permission = permissions['support'].get('manage', False)
        except Exception as e:
            print(f"Error parsing permissions: {e}")
    
    print(f"Is super admin: {is_super_admin}")
    print(f"Has manage permission: {has_manage_permission}")
    
    # Get conversation details
    cursor.execute("""
        SELECT 
            sc.*,
            p.name as patient_name,
            p.email as patient_email,
            p.phone as patient_phone,
            p.age as patient_age,
            p.gender as patient_gender,
            p.profile_image as patient_image,
            a.name as admin_name
        FROM support_conversations sc
        JOIN patients p ON sc.patient_id = p.id
        LEFT JOIN admins a ON sc.admin_id = a.id
        WHERE sc.id = %s
    """, (conversation_id,))
    
    conversation = cursor.fetchone()
    
    if not conversation:
        cursor.close()
        db.close()
        return jsonify({"error": "Conversation not found"}), 404
    
    print(f"Conversation found: ID={conversation['id']}, Status={conversation['status']}, Admin ID={conversation['admin_id']}")
    
    # Check if admin has access to this conversation
    has_access = (
        is_super_admin or 
        has_manage_permission or  # Support Admin with manage permission can view all
        conversation['admin_id'] == session["admin_id"] or 
        conversation['admin_id'] is None
    )
    
    print(f"Has access: {has_access}")
    
    if not has_access:
        cursor.close()
        db.close()
        return jsonify({"error": "You don't have access to this conversation"}), 403
    
    # Get all messages
    cursor.execute("""
        SELECT 
            sm.*,
            CASE 
                WHEN sm.sender_type = 'patient' THEN p.name
                ELSE a.name
            END as sender_name,
            CASE 
                WHEN sm.sender_type = 'patient' THEN p.profile_image
                ELSE a.profile_image
            END as sender_image
        FROM support_messages sm
        LEFT JOIN patients p ON sm.sender_type = 'patient' AND sm.sender_id = p.id
        LEFT JOIN admins a ON sm.sender_type = 'admin' AND sm.sender_id = a.id
        WHERE sm.conversation_id = %s
        ORDER BY sm.created_at ASC
    """, (conversation_id,))
    
    messages = cursor.fetchall()
    print(f"Found {len(messages)} messages")
    
    # Mark messages as read
    cursor.execute("""
        UPDATE support_messages 
        SET is_read = TRUE 
        WHERE conversation_id = %s AND sender_type = 'patient' AND is_read = FALSE
    """, (conversation_id,))
    
    db.commit()
    cursor.close()
    db.close()
    
    print("=== End get_admin_conversation ===\n")
    
    return jsonify({
        "conversation": conversation,
        "messages": messages
    })

@support_bp.route("/admin/conversation/<int:conversation_id>/assign", methods=["POST"])
@admin_login_required
def assign_conversation(conversation_id):
    """Assign conversation to current admin"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        cursor.execute("""
            UPDATE support_conversations 
            SET admin_id = %s, status = 'assigned'
            WHERE id = %s AND (admin_id IS NULL OR admin_id = %s)
        """, (session["admin_id"], conversation_id, session["admin_id"]))
        
        db.commit()
        
        return jsonify({"success": True, "message": "Conversation assigned to you"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()
        db.close()


@support_bp.route("/admin/conversation/<int:conversation_id>/message", methods=["POST"])
@admin_login_required
def send_admin_message(conversation_id):
    """Admin sends a message in a conversation"""
    import json
    print(f"\n=== POST /admin/conversation/{conversation_id}/message called ===")
    
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No data provided"}), 400
        
        message = data.get("message")
        if not message or not message.strip():
            return jsonify({"error": "Message is required"}), 400
        
        # Clean the message
        message = message.strip()
        
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)
        
        # Get current admin's role and permissions
        cursor.execute("""
            SELECT a.id, a.name, r.role_name, r.permissions
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            WHERE a.id = %s
        """, (session["admin_id"],))
        
        admin_info = cursor.fetchone()
        print(f"Admin info: {admin_info}")
        
        if not admin_info:
            cursor.close()
            db.close()
            return jsonify({"error": "Admin not found"}), 404
        
        is_super_admin = admin_info['role_name'] == 'Super Admin'
        has_respond_permission = False
        has_manage_permission = False
        
        # Check permissions
        if admin_info['permissions']:
            try:
                if isinstance(admin_info['permissions'], str):
                    permissions = json.loads(admin_info['permissions'])
                else:
                    permissions = admin_info['permissions']
                
                if 'support' in permissions:
                    has_respond_permission = permissions['support'].get('respond', False)
                    has_manage_permission = permissions['support'].get('manage', False)
            except Exception as e:
                print(f"Error parsing permissions: {e}")
        
        print(f"Is super admin: {is_super_admin}")
        print(f"Has respond permission: {has_respond_permission}")
        print(f"Has manage permission: {has_manage_permission}")
        
        # First, check if conversation exists
        cursor.execute("SELECT * FROM support_conversations WHERE id = %s", (conversation_id,))
        conversation = cursor.fetchone()
        
        if not conversation:
            cursor.close()
            db.close()
            return jsonify({"error": "Conversation not found"}), 404
        
        print(f"Conversation found: ID={conversation['id']}, Status={conversation['status']}, Admin ID={conversation['admin_id']}")
        
        # Check if admin has permission to send message
        can_send = (
            is_super_admin or 
            has_respond_permission or  # Support Admin with respond permission can send
            conversation['admin_id'] == session["admin_id"] or
            conversation['admin_id'] is None
        )
        
        print(f"Can send message: {can_send}")
        
        if not can_send:
            cursor.close()
            db.close()
            return jsonify({"error": "You don't have permission to send messages in this conversation"}), 403
        
        # Insert message
        cursor.execute("""
            INSERT INTO support_messages (conversation_id, sender_type, sender_id, message)
            VALUES (%s, 'admin', %s, %s)
        """, (conversation_id, session["admin_id"], message))
        
        message_id = cursor.lastrowid
        
        # If conversation is unassigned, assign it to this admin
        if not conversation['admin_id']:
            cursor.execute("""
                UPDATE support_conversations 
                SET admin_id = %s, status = 'assigned', updated_at = NOW()
                WHERE id = %s
            """, (session["admin_id"], conversation_id))
            print(f"Assigned conversation to admin {session['admin_id']}")
        
        # If conversation is open, change to assigned
        elif conversation['status'] == 'open':
            cursor.execute("""
                UPDATE support_conversations 
                SET status = 'assigned', updated_at = NOW()
                WHERE id = %s
            """, (conversation_id,))
            print("Updated status to assigned")
        
        db.commit()
        
        # Get the created message with details
        cursor.execute("""
            SELECT 
                sm.*,
                a.name as sender_name,
                a.profile_image as sender_image
            FROM support_messages sm
            JOIN admins a ON sm.sender_id = a.id
            WHERE sm.id = %s
        """, (message_id,))
        
        new_message = cursor.fetchone()
        cursor.close()
        db.close()
        
        print("Message sent successfully")
        print("=== End send_admin_message ===\n")
        
        return jsonify({
            "success": True, 
            "message": "Message sent successfully",
            "data": new_message
        })
        
    except Exception as e:
        print(f"Error in send_admin_message: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Server error: {str(e)}"}), 500

@support_bp.route("/admin/conversation/<int:conversation_id>/status", methods=["POST"])
@admin_login_required
def update_conversation_status(conversation_id):
    """Update conversation status"""
    data = request.get_json()
    status = data.get("status")
    
    if status not in ['open', 'assigned', 'resolved', 'closed']:
        return jsonify({"error": "Invalid status"}), 400
    
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        if status == 'resolved':
            cursor.execute("""
                UPDATE support_conversations 
                SET status = %s, resolved_at = NOW()
                WHERE id = %s
            """, (status, conversation_id))
        elif status == 'closed':
            cursor.execute("""
                UPDATE support_conversations 
                SET status = %s, closed_at = NOW()
                WHERE id = %s
            """, (status, conversation_id))
        else:
            cursor.execute("""
                UPDATE support_conversations 
                SET status = %s
                WHERE id = %s
            """, (status, conversation_id))
        
        db.commit()
        
        return jsonify({"success": True, "message": f"Status updated to {status}"})
        
    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()
        db.close()


@support_bp.route("/admin/stats")
@admin_login_required
def get_support_stats():
    """Get support statistics for admin dashboard"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    # Overall stats
    cursor.execute("""
        SELECT 
            COUNT(*) as total_conversations,
            SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open,
            SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) as assigned,
            SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
            SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed,
            AVG(TIMESTAMPDIFF(HOUR, created_at, first_response_time)) as avg_response_time,
            AVG(TIMESTAMPDIFF(HOUR, created_at, resolved_at)) as avg_resolution_time
        FROM support_conversations sc
        LEFT JOIN (
            SELECT conversation_id, MIN(created_at) as first_response_time
            FROM support_messages
            WHERE sender_type = 'admin'
            GROUP BY conversation_id
        ) fr ON sc.id = fr.conversation_id
    """)
    overall_stats = cursor.fetchone()
    
    # Daily stats for chart
    cursor.execute("""
        SELECT 
            DATE(created_at) as date,
            COUNT(*) as new_conversations,
            SUM(CASE WHEN status = 'resolved' AND DATE(resolved_at) = DATE(created_at) THEN 1 ELSE 0 END) as resolved_same_day
        FROM support_conversations
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        GROUP BY DATE(created_at)
        ORDER BY date DESC
    """)
    daily_stats = cursor.fetchall()
    
    # Top patients by conversations
    cursor.execute("""
        SELECT 
            p.id,
            p.name,
            p.email,
            COUNT(sc.id) as conversation_count,
            AVG(sr.rating) as avg_rating
        FROM patients p
        JOIN support_conversations sc ON p.id = sc.patient_id
        LEFT JOIN support_ratings sr ON sc.id = sr.conversation_id
        GROUP BY p.id
        ORDER BY conversation_count DESC
        LIMIT 10
    """)
    top_patients = cursor.fetchall()
    
    cursor.close()
    db.close()
    
    return jsonify({
        "overall": overall_stats,
        "daily": daily_stats,
        "top_patients": top_patients
    })

@support_bp.route("/admin/conversation/<int:conversation_id>/reassign", methods=["POST"])
@admin_login_required
def reassign_conversation(conversation_id):
    """Reassign a conversation to a different admin or back to pool"""
    data = request.get_json()
    new_admin_id = data.get("admin_id")
    
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        # Check if current admin has permission to reassign
        cursor.execute("""
            SELECT r.role_name
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            WHERE a.id = %s
        """, (session["admin_id"],))
        
        admin_info = cursor.fetchone()
        is_super_admin = admin_info['role_name'] == 'Super Admin' if admin_info else False
        can_manage = is_super_admin
        
        if not can_manage:
            # Check if they have manage permission
            cursor.execute("""
                SELECT JSON_EXTRACT(r.permissions, '$.support.manage') as can_manage
                FROM admins a
                JOIN admin_roles r ON a.role_id = r.id
                WHERE a.id = %s
            """, (session["admin_id"],))
            
            perm_result = cursor.fetchone()
            can_manage = perm_result and perm_result['can_manage'] == 'true'
        
        if not can_manage:
            return jsonify({"error": "You don't have permission to reassign conversations"}), 403
        
        if new_admin_id:
            # Reassign to specific admin
            cursor.execute("""
                UPDATE support_conversations 
                SET admin_id = %s, status = 'assigned', updated_at = NOW()
                WHERE id = %s
            """, (new_admin_id, conversation_id))
        else:
            # Unassign (put back in pool)
            cursor.execute("""
                UPDATE support_conversations 
                SET admin_id = NULL, status = 'open', updated_at = NOW()
                WHERE id = %s
            """, (conversation_id,))
        
        db.commit()
        
        return jsonify({
            "success": True, 
            "message": "Conversation reassigned successfully"
        })
        
    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()
        db.close()

@support_bp.route("/admin/available-admins")
@admin_login_required
def get_available_admins():
    """Get list of admins available to handle support"""
    db = get_db_connection()
    cursor = db.cursor(dictionary=True)
    
    try:
        cursor.execute("""
            SELECT 
                a.id, 
                a.name, 
                a.email,
                COUNT(sc.id) as active_conversations
            FROM admins a
            JOIN admin_roles r ON a.role_id = r.id
            LEFT JOIN support_conversations sc ON a.id = sc.admin_id AND sc.status IN ('open', 'assigned')
            WHERE a.is_active = TRUE 
            AND (
                r.role_name = 'Support Admin' 
                OR r.role_name = 'Super Admin'
                OR JSON_EXTRACT(r.permissions, '$.support.respond') = 'true'
            )
            GROUP BY a.id, a.name, a.email
            ORDER BY active_conversations ASC, a.name ASC
        """)
        
        admins = cursor.fetchall()
        return jsonify(admins)
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()
        db.close()

@support_bp.route("/admin/claim-unassigned", methods=["POST"])
@admin_login_required
def claim_unassigned_conversations():
    """Allow an admin to claim unassigned conversations"""
    db = get_db_connection()
    cursor = db.cursor()
    
    try:
        # Find unassigned conversations
        cursor.execute("""
            UPDATE support_conversations 
            SET admin_id = %s, status = 'assigned'
            WHERE admin_id IS NULL AND status = 'open'
            ORDER BY created_at ASC
            LIMIT 5  # Claim up to 5 conversations at a time
        """, (session["admin_id"],))
        
        claimed_count = cursor.rowcount
        db.commit()
        
        return jsonify({
            "success": True,
            "claimed": claimed_count
        })
        
    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()
        db.close()