CREATE DATABASE hospital_management_system;

USE hospital_management_system;

CREATE TABLE patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(15) NOT NULL,
    age INT,
    gender VARCHAR(10),
    address TEXT,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE prescriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT,
    doctor_name VARCHAR(100),
    diagnosis TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id)
);

CREATE TABLE prescription_medicines (
    id INT AUTO_INCREMENT PRIMARY KEY,
    prescription_id INT,
    medicine_name VARCHAR(100),
    dosage VARCHAR(50),
    duration VARCHAR(50),
    FOREIGN KEY (prescription_id) REFERENCES prescriptions(id)
);

CREATE TABLE medicine_orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT,
    prescription_id INT,
    status VARCHAR(20) DEFAULT 'Pending',
    ordered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE prescription_tests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    prescription_id INT,
    test_name VARCHAR(100),
    FOREIGN KEY (prescription_id) REFERENCES prescriptions(id)
);

CREATE TABLE doctors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(15),
    specialization VARCHAR(100),
    password VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    status VARCHAR(20) DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (doctor_id) REFERENCES doctors(id)
);

CREATE TABLE pharmacists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(15),
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pharmacy_inventory (
    id INT AUTO_INCREMENT PRIMARY KEY,
    medicine_name VARCHAR(100) UNIQUE,
    quantity INT NOT NULL,
    price DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE patients
ADD profile_image VARCHAR(255) DEFAULT NULL;

SET SQL_SAFE_UPDATES = 0;

UPDATE medicine_orders SET status = 'Dispensed';

UPDATE medicine_orders
SET status = 'Dispensed'
WHERE status = 'Completed';

-- Add Medical Records Table
CREATE TABLE medical_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    record_type VARCHAR(50) NOT NULL, -- 'Lab Report', 'X-Ray', 'MRI', 'Prescription', 'Other'
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    description TEXT,
    uploaded_by VARCHAR(50) DEFAULT 'Patient',
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- Also add a column to patients table for easier access
ALTER TABLE patients
ADD COLUMN has_medical_records BOOLEAN DEFAULT FALSE;

-- Add new columns for doctor profile management
ALTER TABLE doctors
ADD COLUMN consultation_fees DECIMAL(10,2) DEFAULT 500.00,
ADD COLUMN qualifications TEXT,
ADD COLUMN experience_years INT DEFAULT 0,
ADD COLUMN profile_image VARCHAR(255) DEFAULT NULL,
ADD COLUMN availability_status ENUM('Online', 'Offline', 'Vacation') DEFAULT 'Offline',
ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

CREATE TABLE doctor_working_hours (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    day_of_week INT NOT NULL, -- 0=Sunday, 1=Monday, etc.
    start_time TIME,
    end_time TIME,
    is_working BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
);

CREATE TABLE doctor_certifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    certification_name VARCHAR(255) NOT NULL,
    issuing_authority VARCHAR(255),
    issue_date DATE,
    expiry_date DATE,
    certificate_file VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
);

-- 1. Update appointments table with more status options and fields
ALTER TABLE appointments
ADD COLUMN reason TEXT,
ADD COLUMN symptoms TEXT,
ADD COLUMN notes TEXT,
ADD COLUMN appointment_type ENUM('In-person', 'Video', 'Phone') DEFAULT 'In-person',
ADD COLUMN consultation_duration INT DEFAULT 30 COMMENT 'Duration in minutes',
ADD COLUMN meeting_link VARCHAR(500),
ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
ADD COLUMN cancellation_reason TEXT,
ADD COLUMN cancellation_time TIMESTAMP NULL,
MODIFY COLUMN status ENUM('Pending', 'Approved', 'Rejected', 'Completed', 'Cancelled', 'Rescheduled', 'No-show') DEFAULT 'Pending';

-- 2. Create appointment rescheduling table
CREATE TABLE IF NOT EXISTS appointment_reschedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL,
    old_date DATE NOT NULL,
    old_time TIME NOT NULL,
    new_date DATE NOT NULL,
    new_time TIME NOT NULL,
    requested_by ENUM('Patient', 'Doctor') NOT NULL,
    reason TEXT,
    status ENUM('Pending', 'Approved', 'Rejected') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
);

-- 3. Create doctor availability/schedule table
CREATE TABLE IF NOT EXISTS doctor_schedule (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    day_of_week INT NOT NULL COMMENT '0=Sunday, 1=Monday, etc.',
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    slot_duration INT DEFAULT 30 COMMENT 'Appointment slot duration in minutes',
    max_appointments INT DEFAULT 10 COMMENT 'Max appointments per day',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
    UNIQUE KEY unique_schedule (doctor_id, day_of_week)
);

-- 4. Create appointment reminders table
CREATE TABLE IF NOT EXISTS appointment_reminders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL,
    reminder_type ENUM('24_hours', '2_hours', '30_minutes') NOT NULL,
    sent_at TIMESTAMP NULL,
    status ENUM('Pending', 'Sent', 'Failed') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
);

-- 5. Create doctor leave/absence table
CREATE TABLE IF NOT EXISTS doctor_leave (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    leave_date DATE NOT NULL,
    reason VARCHAR(255),
    is_full_day BOOLEAN DEFAULT TRUE,
    start_time TIME NULL,
    end_time TIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
);

CREATE VIEW pharmacy_dashboard_stats AS
SELECT 
    (SELECT COUNT(*) FROM medicine_orders WHERE DATE(ordered_at) = CURDATE()) as today_prescriptions,
    (SELECT COUNT(*) FROM medicine_orders WHERE status = 'Pending') as pending_orders,
    (SELECT COUNT(*) FROM pharmacy_inventory WHERE quantity <= 10) as low_stock_items,
    (SELECT COALESCE(SUM(pi.price), 0)  -- Simplified revenue calculation
     FROM medicine_orders mo
     JOIN prescriptions p ON mo.prescription_id = p.id
     JOIN prescription_medicines pm ON p.id = pm.prescription_id
     JOIN pharmacy_inventory pi ON LOWER(pm.medicine_name) = LOWER(pi.medicine_name)
     WHERE mo.status = 'Dispensed' AND DATE(mo.ordered_at) = CURDATE()) as today_revenue;
     
CREATE VIEW pharmacy_recent_activity AS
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
LIMIT 10;

ALTER TABLE medicine_orders 
ADD COLUMN quantity_dispensed INT DEFAULT 1;

-- Add threshold column for low stock alerts
ALTER TABLE pharmacy_inventory 
ADD COLUMN low_stock_threshold INT DEFAULT 10;

-- Add expiry date for medicines
ALTER TABLE pharmacy_inventory 
ADD COLUMN expiry_date DATE NULL;

-- Add batch number for tracking
ALTER TABLE pharmacy_inventory 
ADD COLUMN batch_number VARCHAR(100) NULL;

-- Create medicine dispensing log
CREATE TABLE IF NOT EXISTS medicine_dispensing_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    medicine_name VARCHAR(100) NOT NULL,
    quantity_dispensed INT NOT NULL,
    dispensed_by INT NOT NULL,  -- pharmacist_id
    dispensed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES medicine_orders(id),
    FOREIGN KEY (dispensed_by) REFERENCES pharmacists(id)
);

CREATE TABLE IF NOT EXISTS suppliers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    contact_person VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Update pharmacy_inventory table with new columns
ALTER TABLE pharmacy_inventory 
ADD COLUMN supplier_id INT NULL,
ADD COLUMN manufacturer VARCHAR(100) NULL,
ADD COLUMN reorder_quantity INT DEFAULT 50,
ADD COLUMN last_restocked DATE NULL,
ADD COLUMN is_active BOOLEAN DEFAULT TRUE,
ADD COLUMN category VARCHAR(50) DEFAULT 'General',
ADD COLUMN storage_conditions VARCHAR(100) DEFAULT 'Room Temperature',
ADD FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;

-- 3. Create inventory transaction log table
CREATE TABLE IF NOT EXISTS inventory_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    medicine_id INT NOT NULL,
    transaction_type ENUM('ADDITION', 'DEDUCTION', 'ADJUSTMENT', 'EXPIRY', 'DAMAGE') NOT NULL,
    quantity_change INT NOT NULL COMMENT 'Positive for addition, negative for deduction',
    previous_quantity INT NOT NULL,
    new_quantity INT NOT NULL,
    reason VARCHAR(255),
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    performed_by INT COMMENT 'User ID who performed the transaction',
    reference_id INT COMMENT 'Reference to order/prescription etc.',
    notes TEXT,
    FOREIGN KEY (medicine_id) REFERENCES pharmacy_inventory(id) ON DELETE CASCADE
);

-- 4. Create expiry alerts tracking table
CREATE TABLE IF NOT EXISTS expiry_alerts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    medicine_id INT NOT NULL,
    expiry_date DATE NOT NULL,
    days_until_expiry INT NOT NULL,
    alert_type ENUM('30_DAYS', '15_DAYS', '7_DAYS', 'EXPIRED') NOT NULL,
    alert_sent BOOLEAN DEFAULT FALSE,
    sent_date TIMESTAMP NULL,
    acknowledged BOOLEAN DEFAULT FALSE,
    acknowledged_by INT NULL,
    acknowledged_date TIMESTAMP NULL,
    FOREIGN KEY (medicine_id) REFERENCES pharmacy_inventory(id) ON DELETE CASCADE
);

-- 5. Create low stock alerts table
CREATE TABLE IF NOT EXISTS low_stock_alerts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    medicine_id INT NOT NULL,
    current_quantity INT NOT NULL,
    threshold_quantity INT NOT NULL,
    alert_generated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    alert_sent BOOLEAN DEFAULT FALSE,
    sent_date TIMESTAMP NULL,
    resolved BOOLEAN DEFAULT FALSE,
    resolved_by INT NULL,
    resolved_date TIMESTAMP NULL,
    resolution_notes TEXT,
    FOREIGN KEY (medicine_id) REFERENCES pharmacy_inventory(id) ON DELETE CASCADE
);

-- 6. Create purchase orders table for reordering
CREATE TABLE IF NOT EXISTS purchase_orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    supplier_id INT NOT NULL,
    total_amount DECIMAL(10,2) DEFAULT 0.00,
    status ENUM('DRAFT', 'PENDING', 'ORDERED', 'RECEIVED', 'CANCELLED') DEFAULT 'DRAFT',
    order_date DATE,
    expected_delivery DATE,
    actual_delivery DATE,
    notes TEXT,
    created_by INT COMMENT 'Pharmacist who created order',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    FOREIGN KEY (created_by) REFERENCES pharmacists(id)
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    purchase_order_id INT NOT NULL,
    medicine_name VARCHAR(100) NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(10,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
    received_quantity INT DEFAULT 0,
    notes TEXT,
    FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
);

-- 7. Add trigger for automatic low stock alerts

CREATE TRIGGER after_inventory_update
AFTER UPDATE ON pharmacy_inventory
FOR EACH ROW
BEGIN
    -- Check for low stock condition
    IF NEW.quantity <= NEW.low_stock_threshold AND OLD.quantity > NEW.low_stock_threshold THEN
        INSERT INTO low_stock_alerts (medicine_id, current_quantity, threshold_quantity)
        VALUES (NEW.id, NEW.quantity, NEW.low_stock_threshold);
    END IF;
    
    -- Log the transaction
    INSERT INTO inventory_transactions (
        medicine_id, 
        transaction_type, 
        quantity_change, 
        previous_quantity, 
        new_quantity,
        reason
    )
    VALUES (
        NEW.id,
        'ADJUSTMENT',
        NEW.quantity - OLD.quantity,
        OLD.quantity,
        NEW.quantity,
        'Inventory update'
    );
END$$

-- 8. Add trigger for new inventory additions

CREATE TRIGGER after_inventory_insert
AFTER INSERT ON pharmacy_inventory
FOR EACH ROW
BEGIN
    INSERT INTO inventory_transactions (
        medicine_id, 
        transaction_type, 
        quantity_change, 
        previous_quantity, 
        new_quantity,
        reason      
    )
    VALUES (
        NEW.id,
        'ADDITION',
        NEW.quantity,
        0,
        NEW.quantity,
        'New medicine added'
    );
END$$

CREATE TABLE IF NOT EXISTS pharmacy_bills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bill_number VARCHAR(50) UNIQUE NOT NULL,
    patient_id INT NOT NULL,
    prescription_id INT NOT NULL,
    pharmacist_id INT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10,2) DEFAULT 0.00,
    tax_amount DECIMAL(10,2) DEFAULT 0.00,
    final_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    payment_status ENUM('Pending', 'Paid', 'Partially Paid', 'Cancelled') DEFAULT 'Pending',
    payment_method ENUM('Cash', 'Card', 'UPI', 'Insurance', 'Online') DEFAULT 'Cash',
    insurance_provider VARCHAR(100),
    insurance_claim_number VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE,
    FOREIGN KEY (pharmacist_id) REFERENCES pharmacists(id) ON DELETE CASCADE
);

-- 2. Create bill items table
CREATE TABLE IF NOT EXISTS bill_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bill_id INT NOT NULL,
    medicine_name VARCHAR(100) NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(10,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
    
    FOREIGN KEY (bill_id) REFERENCES pharmacy_bills(id) ON DELETE CASCADE
);

-- 3. Create billing configuration table
CREATE TABLE IF NOT EXISTS billing_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tax_percentage DECIMAL(5,2) DEFAULT 5.00,
    discount_enabled BOOLEAN DEFAULT TRUE,
    max_discount_percentage DECIMAL(5,2) DEFAULT 20.00,
    invoice_prefix VARCHAR(10) DEFAULT 'PHAR',
    next_invoice_number INT DEFAULT 1001,
    footer_text TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default billing configuration
INSERT INTO billing_config (tax_percentage, discount_enabled, max_discount_percentage, invoice_prefix, next_invoice_number) 
VALUES (5.00, TRUE, 20.00, 'PHAR', 1001);

-- 4. Add bill_id to medicine_orders for reference
ALTER TABLE medicine_orders 
ADD COLUMN bill_id INT NULL,
ADD FOREIGN KEY (bill_id) REFERENCES pharmacy_bills(id) ON DELETE SET NULL;

-- 5. Create function to generate bill number
DELIMITER $$
CREATE FUNCTION generate_bill_number() RETURNS VARCHAR(50)
READS SQL DATA
BEGIN
    DECLARE prefix VARCHAR(10);
    DECLARE next_num INT;
    DECLARE bill_num VARCHAR(50);
    
    SELECT invoice_prefix, next_invoice_number 
    INTO prefix, next_num 
    FROM billing_config 
    LIMIT 1;
    
    SET bill_num = CONCAT(prefix, '-', DATE_FORMAT(NOW(), '%Y%m'), '-', LPAD(next_num, 4, '0'));
    
    UPDATE billing_config 
    SET next_invoice_number = next_invoice_number + 1;
    
    RETURN bill_num;
END$$
DELIMITER ;

-- ==================== ENHANCED ADMIN TABLES ====================

-- Admin roles table (pre-defined roles with permissions)
CREATE TABLE IF NOT EXISTS admin_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role_name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    permissions JSON NOT NULL COMMENT 'JSON object with permission flags',
    is_system_role BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Admin users table (with role_id)
CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(15),
    password VARCHAR(255) NOT NULL,
    role_id INT NOT NULL,
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL,
    login_attempts INT DEFAULT 0,
    is_locked BOOLEAN DEFAULT FALSE,
    locked_until TIMESTAMP NULL,
    profile_image VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES admin_roles(id)
);

-- Admin permissions log
CREATE TABLE IF NOT EXISTS admin_permission_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admin_id INT,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50) NOT NULL,
    resource_id INT,
    permission_used VARCHAR(100),
    ip_address VARCHAR(45),
    user_agent TEXT,
    performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);

-- Admin sessions (for tracking active sessions)
CREATE TABLE IF NOT EXISTS admin_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admin_id INT NOT NULL,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);

-- Insert pre-defined admin roles with permissions
INSERT INTO admin_roles (role_name, description, permissions) VALUES
(
    'Super Admin',
    'Complete system access with all privileges',
    '{
        "dashboard": {"view": true, "manage": true},
        "users": {"view": true, "create": true, "edit": true, "delete": true},
        "doctors": {"view": true, "create": true, "edit": true, "delete": true, "verify": true},
        "patients": {"view": true, "create": true, "edit": true, "delete": true, "export": true},
        "pharmacists": {"view": true, "create": true, "edit": true, "delete": true},
        "admins": {"view": true, "create": true, "edit": true, "delete": true, "assign_roles": true},
        "appointments": {"view": true, "create": true, "edit": true, "delete": true, "cancel": true},
        "prescriptions": {"view": true, "create": true, "edit": true, "delete": true},
        "inventory": {"view": true, "add": true, "edit": true, "delete": true, "manage_suppliers": true},
        "billing": {"view": true, "create": true, "edit": true, "delete": true, "refund": true},
        "reports": {"view": true, "generate": true, "export": true},
        "settings": {"view": true, "edit": true, "system": true},
        "audit_logs": {"view": true, "export": true},
        "notifications": {"view": true, "send": true, "manage": true}
    }'
),
(
    'Hospital Admin',
    'Manage hospital operations - doctors, patients, appointments',
    '{
        "dashboard": {"view": true, "manage": false},
        "users": {"view": true, "create": false, "edit": false, "delete": false},
        "doctors": {"view": true, "create": true, "edit": true, "delete": false, "verify": true},
        "patients": {"view": true, "create": true, "edit": true, "delete": false, "export": true},
        "pharmacists": {"view": true, "create": false, "edit": false, "delete": false},
        "admins": {"view": false, "create": false, "edit": false, "delete": false, "assign_roles": false},
        "appointments": {"view": true, "create": true, "edit": true, "delete": true, "cancel": true},
        "prescriptions": {"view": true, "create": false, "edit": false, "delete": false},
        "inventory": {"view": true, "add": false, "edit": false, "delete": false, "manage_suppliers": false},
        "billing": {"view": true, "create": false, "edit": false, "delete": false, "refund": false},
        "reports": {"view": true, "generate": true, "export": true},
        "settings": {"view": true, "edit": false, "system": false},
        "audit_logs": {"view": true, "export": false},
        "notifications": {"view": true, "send": true, "manage": false}
    }'
),
(
    'Pharmacy Admin',
    'Manage pharmacy operations - inventory, prescriptions, suppliers',
    '{
        "dashboard": {"view": true, "manage": false},
        "users": {"view": false, "create": false, "edit": false, "delete": false},
        "doctors": {"view": true, "create": false, "edit": false, "delete": false, "verify": false},
        "patients": {"view": true, "create": false, "edit": false, "delete": false, "export": false},
        "pharmacists": {"view": true, "create": true, "edit": true, "delete": false},
        "admins": {"view": false, "create": false, "edit": false, "delete": false, "assign_roles": false},
        "appointments": {"view": true, "create": false, "edit": false, "delete": false, "cancel": false},
        "prescriptions": {"view": true, "create": false, "edit": true, "delete": false},
        "inventory": {"view": true, "add": true, "edit": true, "delete": true, "manage_suppliers": true},
        "billing": {"view": true, "create": true, "edit": true, "delete": false, "refund": false},
        "reports": {"view": true, "generate": true, "export": true},
        "settings": {"view": true, "edit": false, "system": false},
        "audit_logs": {"view": true, "export": false},
        "notifications": {"view": true, "send": true, "manage": false}
    }'
),
(
    'Finance Admin',
    'Manage financial operations - billing, payments, reports',
    '{
        "dashboard": {"view": true, "manage": false},
        "users": {"view": false, "create": false, "edit": false, "delete": false},
        "doctors": {"view": true, "create": false, "edit": false, "delete": false, "verify": false},
        "patients": {"view": true, "create": false, "edit": false, "delete": false, "export": false},
        "pharmacists": {"view": false, "create": false, "edit": false, "delete": false},
        "admins": {"view": false, "create": false, "edit": false, "delete": false, "assign_roles": false},
        "appointments": {"view": true, "create": false, "edit": false, "delete": false, "cancel": false},
        "prescriptions": {"view": true, "create": false, "edit": false, "delete": false},
        "inventory": {"view": true, "add": false, "edit": false, "delete": false, "manage_suppliers": false},
        "billing": {"view": true, "create": true, "edit": true, "delete": true, "refund": true},
        "reports": {"view": true, "generate": true, "export": true},
        "settings": {"view": true, "edit": false, "system": false},
        "audit_logs": {"view": true, "export": true},
        "notifications": {"view": true, "send": false, "manage": false}
    }'
),
(
    'Support Admin',
    'Manage user support and basic operations',
    '{
        "dashboard": {"view": true, "manage": false},
        "users": {"view": true, "create": true, "edit": true, "delete": false},
        "doctors": {"view": true, "create": false, "edit": true, "delete": false, "verify": false},
        "patients": {"view": true, "create": true, "edit": true, "delete": false, "export": false},
        "pharmacists": {"view": true, "create": false, "edit": true, "delete": false},
        "admins": {"view": false, "create": false, "edit": false, "delete": false, "assign_roles": false},
        "appointments": {"view": true, "create": true, "edit": true, "delete": false, "cancel": true},
        "prescriptions": {"view": true, "create": false, "edit": false, "delete": false},
        "inventory": {"view": true, "add": false, "edit": false, "delete": false, "manage_suppliers": false},
        "billing": {"view": true, "create": false, "edit": false, "delete": false, "refund": false},
        "reports": {"view": true, "generate": false, "export": false},
        "settings": {"view": true, "edit": true, "system": false},
        "audit_logs": {"view": true, "export": false},
        "notifications": {"view": true, "send": true, "manage": false}
    }'
);

-- Create default Super Admin account (password: admin123)
-- You should change this password immediately after first login
INSERT INTO admins (name, email, phone, password, role_id, department) 
VALUES (
    'Super Administrator', 
    'superadmin@hospital.com', 
    '9999999999', 
    '$2b$12$L8sC6W4Xq1Zk7nQpR9tY3eTzABCDEFGHIJKLMNOPQRSTUVWXYZ012', 
    (SELECT id FROM admin_roles WHERE role_name = 'Super Admin'),
    'Administration'
);

-- Create other default admin accounts
INSERT INTO admins (name, email, phone, password, role_id, department) VALUES
(
    'Hospital Manager',
    'hospital@hospital.com',
    '8888888888',
    '$2b$12$L8sC6W4Xq1Zk7nQpR9tY3eTzABCDEFGHIJKLMNOPQRSTUVWXYZ012',
    (SELECT id FROM admin_roles WHERE role_name = 'Hospital Admin'),
    'Hospital Operations'
),
(
    'Pharmacy Manager',
    'pharmacy@hospital.com',
    '7777777777',
    '$2b$12$L8sC6W4Xq1Zk7nQpR9tY3eTzABCDEFGHIJKLMNOPQRSTUVWXYZ012',
    (SELECT id FROM admin_roles WHERE role_name = 'Pharmacy Admin'),
    'Pharmacy'
),
(
    'Finance Manager',
    'finance@hospital.com',
    '6666666666',
    '$2b$12$L8sC6W4Xq1Zk7nQpR9tY3eTzABCDEFGHIJKLMNOPQRSTUVWXYZ012',
    (SELECT id FROM admin_roles WHERE role_name = 'Finance Admin'),
    'Finance'
),
(
    'Support Manager',
    'support@hospital.com',
    '5555555555',
    '$2b$12$L8sC6W4Xq1Zk7nQpR9tY3eTzABCDEFGHIJKLMNOPQRSTUVWXYZ012',
    (SELECT id FROM admin_roles WHERE role_name = 'Support Admin'),
    'Customer Support'
);

-- Create system settings table (if not exists)
CREATE TABLE IF NOT EXISTS system_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    setting_type ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
    category VARCHAR(50) DEFAULT 'General',
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default system settings
INSERT INTO system_settings (setting_key, setting_value, setting_type, category, description) VALUES
('system_name', 'Hospital Management System', 'string', 'General', 'Name of the system'),
('hospital_name', 'City General Hospital', 'string', 'General', 'Hospital name'),
('maintenance_mode', 'false', 'boolean', 'System', 'Enable maintenance mode'),
('enable_registration', 'true', 'boolean', 'Users', 'Enable new user registration'),
('session_timeout', '30', 'number', 'Security', 'Session timeout in minutes'),
('max_login_attempts', '5', 'number', 'Security', 'Maximum failed login attempts'),
('lockout_duration', '15', 'number', 'Security', 'Lockout duration in minutes'),
('enable_audit_log', 'true', 'boolean', 'Security', 'Enable audit logging');

-- Create admin activity log table
CREATE TABLE IF NOT EXISTS admin_activity_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admin_id INT,
    activity_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
);

-- Create view for admin dashboard statistics
CREATE VIEW admin_dashboard_stats_view AS
SELECT 
    -- User counts
    (SELECT COUNT(*) FROM patients) as total_patients,
    (SELECT COUNT(*) FROM doctors) as total_doctors,
    (SELECT COUNT(*) FROM pharmacists) as total_pharmacists,
    (SELECT COUNT(*) FROM admins WHERE is_active = TRUE) as active_admins,
    
    -- Today's activity
    (SELECT COUNT(*) FROM appointments WHERE DATE(created_at) = CURDATE()) as today_appointments,
    (SELECT COUNT(*) FROM prescriptions WHERE DATE(created_at) = CURDATE()) as today_prescriptions,
    (SELECT COUNT(*) FROM medicine_orders WHERE DATE(ordered_at) = CURDATE()) as today_orders,
    (SELECT COALESCE(SUM(final_amount), 0) FROM pharmacy_bills WHERE DATE(created_at) = CURDATE()) as today_revenue,
    
    -- Pending items
    (SELECT COUNT(*) FROM appointments WHERE status = 'Pending') as pending_appointments,
    (SELECT COUNT(*) FROM medicine_orders WHERE status = 'Pending') as pending_orders,
    (SELECT COUNT(*) FROM low_stock_alerts WHERE resolved = FALSE) as low_stock_alerts,
    (SELECT COUNT(*) FROM expiry_alerts WHERE acknowledged = FALSE) as expiry_alerts,
    
    -- Weekly growth
    (SELECT COUNT(*) FROM patients WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) as new_patients_week,
    (SELECT COUNT(*) FROM appointments WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) as new_appointments_week,
    (SELECT COALESCE(SUM(final_amount), 0) FROM pharmacy_bills WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) as weekly_revenue;

UPDATE admins 
SET password = 'admin123' 
WHERE email IN (
    'superadmin@hospital.com',
    'hospital@hospital.com',
    'pharmacy@hospital.com',
    'finance@hospital.com',
    'support@hospital.com'
);

DROP VIEW IF EXISTS pharmacy_dashboard_stats;
CREATE VIEW pharmacy_dashboard_stats AS
SELECT 
    (SELECT COUNT(*) FROM medicine_orders WHERE DATE(ordered_at) = CURDATE()) as today_prescriptions,
    (SELECT COUNT(*) FROM medicine_orders WHERE status = 'Pending') as pending_orders,
    (SELECT COUNT(*) FROM pharmacy_inventory WHERE quantity <= low_stock_threshold) as low_stock_items,
    (SELECT COALESCE(SUM(final_amount), 0) FROM pharmacy_bills 
     WHERE DATE(created_at) = CURDATE()) as today_revenue;
     
DROP VIEW IF EXISTS admin_dashboard_stats_view;
CREATE VIEW admin_dashboard_stats_view AS
SELECT 
    -- User counts
    (SELECT COUNT(*) FROM patients) as total_patients,
    (SELECT COUNT(*) FROM doctors) as total_doctors,
    (SELECT COUNT(*) FROM pharmacists) as total_pharmacists,
    (SELECT COUNT(*) FROM admins WHERE is_active = TRUE) as active_admins,
    
    -- Today's activity
    (SELECT COUNT(*) FROM appointments WHERE DATE(created_at) = CURDATE()) as today_appointments,
    (SELECT COUNT(*) FROM prescriptions WHERE DATE(created_at) = CURDATE()) as today_prescriptions,
    (SELECT COUNT(*) FROM medicine_orders WHERE DATE(ordered_at) = CURDATE()) as today_orders,
    (SELECT COALESCE(SUM(final_amount), 0) FROM pharmacy_bills 
     WHERE DATE(created_at) = CURDATE()) as today_revenue,
    
    -- Pending items
    (SELECT COUNT(*) FROM appointments WHERE status = 'Pending') as pending_appointments,
    (SELECT COUNT(*) FROM medicine_orders WHERE status = 'Pending') as pending_orders,
    (SELECT COUNT(*) FROM low_stock_alerts WHERE resolved = FALSE) as low_stock_alerts,
    (SELECT COUNT(*) FROM expiry_alerts WHERE acknowledged = FALSE) as expiry_alerts,
    
    -- Weekly growth
    (SELECT COUNT(*) FROM patients WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) as new_patients_week,
    (SELECT COUNT(*) FROM appointments WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) as new_appointments_week,
    (SELECT COALESCE(SUM(final_amount), 0) FROM pharmacy_bills 
     WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) as weekly_revenue;

ALTER TABLE medicine_orders 
ADD COLUMN order_type ENUM('Prescription', 'Walk-in', 'Refill') DEFAULT 'Prescription',
ADD COLUMN urgency ENUM('Normal', 'Urgent', 'Emergency') DEFAULT 'Normal',
ADD COLUMN notes TEXT,
ADD COLUMN requested_by INT COMMENT 'Pharmacist ID who created the order',
ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    medicine_name VARCHAR(100) NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2),
    dosage_instructions VARCHAR(255),
    dispensed_quantity INT DEFAULT 0,
    status ENUM('Pending', 'Partially_Dispensed', 'Dispensed', 'Cancelled') DEFAULT 'Pending',
    FOREIGN KEY (order_id) REFERENCES medicine_orders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS dispensing_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    order_item_id INT,
    medicine_name VARCHAR(100) NOT NULL,
    quantity_dispensed INT NOT NULL,
    batch_number VARCHAR(100),
    expiry_date DATE,
    pharmacist_id INT NOT NULL,
    dispensed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    FOREIGN KEY (order_id) REFERENCES medicine_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE SET NULL,
    FOREIGN KEY (pharmacist_id) REFERENCES pharmacists(id)
);

CREATE TABLE IF NOT EXISTS system_notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    notification_type VARCHAR(50) NOT NULL DEFAULT 'Info',
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    target_user_type ENUM('All', 'Patient', 'Doctor', 'Pharmacist', 'Admin') DEFAULT 'All',
    target_user_id INT NULL,
    priority ENUM('Low', 'Medium', 'High', 'Urgent') DEFAULT 'Medium',
    is_read BOOLEAN DEFAULT FALSE,
    expires_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_target (target_user_type, target_user_id),
    INDEX idx_read (is_read),
    INDEX idx_expires (expires_at)
);

USE hospital_management_system;

-- Create support conversations table
CREATE TABLE IF NOT EXISTS support_conversations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    admin_id INT NULL,
    subject VARCHAR(255) NOT NULL,
    status ENUM('open', 'assigned', 'resolved', 'closed') DEFAULT 'open',
    priority ENUM('low', 'medium', 'high', 'urgent') DEFAULT 'medium',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    closed_at TIMESTAMP NULL,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL,
    INDEX idx_status (status),
    INDEX idx_patient (patient_id),
    INDEX idx_admin (admin_id)
);

-- Create support messages table
CREATE TABLE IF NOT EXISTS support_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    conversation_id INT NOT NULL,
    sender_type ENUM('patient', 'admin') NOT NULL,
    sender_id INT NOT NULL,
    message TEXT NOT NULL,
    attachments JSON NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES support_conversations(id) ON DELETE CASCADE,
    INDEX idx_conversation (conversation_id),
    INDEX idx_sender (sender_type, sender_id),
    INDEX idx_read (is_read)
);

-- Create support categories for common issues
CREATE TABLE IF NOT EXISTS support_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default categories
INSERT INTO support_categories (name, description) VALUES
('Appointment Issues', 'Problems with booking, rescheduling, or canceling appointments'),
('Prescription Queries', 'Questions about prescriptions, refills, or medications'),
('Billing & Payments', 'Issues related to bills, payments, or insurance'),
('Medical Records', 'Accessing or uploading medical records'),
('Technical Support', 'Problems with the website or app'),
('General Inquiry', 'General questions about hospital services'),
('Feedback', 'Suggestions or feedback about services'),
('Emergency', 'Urgent medical queries (will be prioritized)');

-- Create support ratings table
CREATE TABLE IF NOT EXISTS support_ratings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    conversation_id INT NOT NULL,
    rating INT CHECK (rating >= 1 AND rating <= 5),
    feedback TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES support_conversations(id) ON DELETE CASCADE,
    UNIQUE KEY unique_conversation_rating (conversation_id)
);

-- Add support settings to system_settings
INSERT INTO system_settings (setting_key, setting_value, setting_type, category, description) VALUES
('support_auto_assign', 'true', 'boolean', 'Support', 'Automatically assign new conversations to available admins'),
('support_working_hours', '{"start":"09:00","end":"18:00"}', 'json', 'Support', 'Support working hours'),
('support_response_time', '24', 'number', 'Support', 'Expected response time in hours'),
('support_escalation_time', '48', 'number', 'Support', 'Time in hours before escalating unresolved issues'),
('enable_chat_notifications', 'true', 'boolean', 'Support', 'Enable email notifications for new messages'),
('support_email', 'support@hospital.com', 'string', 'Support', 'Support email address');

UPDATE admin_roles 
SET permissions = JSON_SET(permissions, '$.support', JSON_OBJECT('view', true, 'respond', true, 'manage', true))
WHERE role_name = 'Super Admin';

-- Add view only permission to Support Admin role
UPDATE admin_roles 
SET permissions = JSON_SET(permissions, '$.support', JSON_OBJECT('view', true, 'respond', true, 'manage', false))
WHERE role_name = 'Support Admin';

ALTER TABLE doctors
ADD COLUMN dob DATE NULL,
ADD COLUMN gender VARCHAR(10) NULL,
ADD COLUMN address TEXT NULL,
ADD COLUMN license_number VARCHAR(100) NULL,
ADD COLUMN languages VARCHAR(255) DEFAULT 'English, Hindi',
ADD COLUMN department VARCHAR(100) NULL;
ADD COLUMN blood_group VARCHAR(5) NULL AFTER gender;

ALTER TABLE prescriptions ADD COLUMN notes TEXT NULL;
ALTER TABLE prescriptions ADD COLUMN valid_until DATE NULL;

ALTER TABLE patients
ADD COLUMN blood_group VARCHAR(5) DEFAULT NULL,
ADD COLUMN emergency_contact_name VARCHAR(100) DEFAULT NULL,
ADD COLUMN emergency_contact_phone VARCHAR(20) DEFAULT NULL,
ADD COLUMN emergency_contact_relation VARCHAR(50) DEFAULT NULL,
ADD COLUMN allergies TEXT DEFAULT NULL,
ADD COLUMN chronic_conditions TEXT DEFAULT NULL,
ADD COLUMN medications TEXT DEFAULT NULL;

-- Create sales data table for charts if not exists
CREATE TABLE IF NOT EXISTS daily_sales (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_date DATE NOT NULL,
    total_amount DECIMAL(10,2) DEFAULT 0,
    prescription_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_date (sale_date)
);

-- Create inventory categories if not exists
CREATE TABLE IF NOT EXISTS inventory_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create monthly performance table for charts
CREATE TABLE IF NOT EXISTS monthly_performance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    month_date DATE NOT NULL,
    prescription_count INT DEFAULT 0,
    revenue DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_month (month_date)
);

INSERT IGNORE INTO inventory_categories (name) VALUES 
('Antibiotics'), ('Pain Relief'), ('Cardiac'), ('Diabetes'), ('Vitamins'), ('Others');

ALTER TABLE pharmacists 
ADD COLUMN profile_image VARCHAR(255) NULL,
ADD COLUMN shift VARCHAR(20) DEFAULT 'Morning',
ADD COLUMN qualification VARCHAR(50) DEFAULT 'B.Pharm',
ADD COLUMN experience_years INT DEFAULT 0,
ADD COLUMN license_number VARCHAR(100) NULL,
ADD COLUMN is_active BOOLEAN DEFAULT TRUE;

-- View for weekly revenue trend (for main revenue chart)
CREATE VIEW weekly_revenue_view AS
SELECT 
    DATE(created_at) as sale_date,
    DAYNAME(created_at) as day_name,
    COALESCE(SUM(final_amount), 0) as daily_revenue
FROM pharmacy_bills
WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
GROUP BY DATE(created_at), DAYNAME(created_at)
ORDER BY sale_date;

-- View for appointment status distribution (for pie chart)
CREATE VIEW appointment_status_view AS
SELECT 
    status,
    COUNT(*) as count
FROM appointments
GROUP BY status;

-- View for inventory by category (for inventory chart)
CREATE VIEW inventory_by_category_view AS
SELECT 
    COALESCE(c.name, 'Uncategorized') as category_name,
    COUNT(*) as item_count,
    SUM(quantity) as total_quantity
FROM pharmacy_inventory pi
LEFT JOIN inventory_categories c ON pi.category = c.name
GROUP BY category_name;

-- View for monthly performance (for monthly chart)
CREATE VIEW monthly_performance_view AS
SELECT 
    DATE_FORMAT(month_date, '%b %Y') as month_label,
    prescription_count,
    revenue
FROM monthly_performance
WHERE month_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
ORDER BY month_date;

-- View for user distribution (for user pie chart)
CREATE VIEW user_distribution_view AS
SELECT 
    'Patients' as user_type,
    COUNT(*) as count
FROM patients
UNION ALL
SELECT 'Doctors', COUNT(*) FROM doctors
UNION ALL
SELECT 'Pharmacists', COUNT(*) FROM pharmacists
UNION ALL
SELECT 'Admins', COUNT(*) FROM admins WHERE is_active = TRUE;

DELIMITER $$
CREATE PROCEDURE populate_monthly_performance()
BEGIN
    INSERT INTO monthly_performance (month_date, prescription_count, revenue)
    SELECT 
        DATE_FORMAT(created_at, '%Y-%m-01') as month_date,
        COUNT(DISTINCT id) as prescription_count,
        COALESCE(SUM(final_amount), 0) as revenue
    FROM pharmacy_bills
    WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
    GROUP BY DATE_FORMAT(created_at, '%Y-%m-01')
    ON DUPLICATE KEY UPDATE
        prescription_count = VALUES(prescription_count),
        revenue = VALUES(revenue);
END$$
DELIMITER ;

-- Run it once to populate initial data
CALL populate_monthly_performance();

-- Create event to run it monthly (optional)
CREATE EVENT IF NOT EXISTS update_monthly_performance
ON SCHEDULE EVERY 1 MONTH
DO
CALL populate_monthly_performance();

DELIMITER $$
CREATE PROCEDURE populate_daily_sales()
BEGIN
    INSERT INTO daily_sales (sale_date, total_amount, prescription_count)
    SELECT 
        DATE(created_at) as sale_date,
        COALESCE(SUM(final_amount), 0) as total_amount,
        COUNT(DISTINCT id) as prescription_count
    FROM pharmacy_bills
    WHERE DATE(created_at) = CURDATE()
    ON DUPLICATE KEY UPDATE
        total_amount = VALUES(total_amount),
        prescription_count = VALUES(prescription_count);
END$$
DELIMITER ;

-- Create event to run it daily
CREATE EVENT IF NOT EXISTS update_daily_sales
ON SCHEDULE EVERY 1 DAY
DO
CALL populate_daily_sales();

ALTER TABLE patients ADD COLUMN dob DATE NULL AFTER age;

ALTER TABLE pharmacists 
ADD COLUMN address TEXT NULL AFTER experience_years;

ALTER TABLE suppliers
ADD COLUMN gst VARCHAR(50) NULL AFTER address,
ADD COLUMN payment_terms VARCHAR(50) DEFAULT 'Net 30' AFTER gst;

-- Trigger for low stock alerts
DELIMITER $$
CREATE TRIGGER after_low_stock_alert
AFTER INSERT ON low_stock_alerts
FOR EACH ROW
BEGIN
    DECLARE medicine_name VARCHAR(100);
    
    SELECT medicine_name INTO medicine_name 
    FROM pharmacy_inventory 
    WHERE id = NEW.medicine_id;
    
    INSERT INTO system_notifications (
        notification_type, 
        title, 
        message, 
        target_user_type, 
        priority,
        reference_id,
        reference_type
    ) VALUES (
        'Alert',
        'Low Stock Alert',
        CONCAT(medicine_name, ' is running low on stock. Current quantity: ', NEW.current_quantity),
        'Admin',
        'High',
        NEW.medicine_id,
        'inventory'
    );
END$$

-- Trigger for new appointments
CREATE TRIGGER after_appointment_insert
AFTER INSERT ON appointments
FOR EACH ROW
BEGIN
    DECLARE patient_name VARCHAR(100);
    DECLARE doctor_name VARCHAR(100);
    
    SELECT name INTO patient_name FROM patients WHERE id = NEW.patient_id;
    SELECT name INTO doctor_name FROM doctors WHERE id = NEW.doctor_id;
    
    -- Notify admin
    INSERT INTO system_notifications (
        notification_type,
        title,
        message,
        target_user_type,
        priority,
        reference_id,
        reference_type
    ) VALUES (
        'Info',
        'New Appointment Booked',
        CONCAT(patient_name, ' booked an appointment with Dr. ', doctor_name, ' on ', NEW.appointment_date),
        'Admin',
        'Medium',
        NEW.id,
        'appointment'
    );
    
    -- Notify doctor
    INSERT INTO system_notifications (
        notification_type,
        title,
        message,
        target_user_type,
        target_user_id,
        priority,
        reference_id,
        reference_type
    ) VALUES (
        'Info',
        'New Appointment',
        CONCAT('You have a new appointment with ', patient_name, ' on ', NEW.appointment_date, ' at ', NEW.appointment_time),
        'Doctor',
        NEW.doctor_id,
        'Medium',
        NEW.id,
        'appointment'
    );
    
    -- Notify patient
    INSERT INTO system_notifications (
        notification_type,
        title,
        message,
        target_user_type,
        target_user_id,
        priority,
        reference_id,
        reference_type
    ) VALUES (
        'Info',
        'Appointment Confirmation',
        CONCAT('Your appointment with Dr. ', doctor_name, ' on ', NEW.appointment_date, ' at ', NEW.appointment_time, ' has been scheduled.'),
        'Patient',
        NEW.patient_id,
        'Low',
        NEW.id,
        'appointment'
    );
END$$

-- Trigger for prescription created
CREATE TRIGGER after_prescription_insert
AFTER INSERT ON prescriptions
FOR EACH ROW
BEGIN
    DECLARE patient_name VARCHAR(100);
    
    SELECT name INTO patient_name FROM patients WHERE id = NEW.patient_id;
    
    INSERT INTO system_notifications (
        notification_type,
        title,
        message,
        target_user_type,
        target_user_id,
        priority,
        reference_id,
        reference_type
    ) VALUES (
        'Info',
        'New Prescription',
        CONCAT('Dr. ', NEW.doctor_name, ' has created a new prescription for you.'),
        'Patient',
        NEW.patient_id,
        'Medium',
        NEW.id,
        'prescription'
    );
END$$

-- Trigger for bill created
CREATE TRIGGER after_bill_insert
AFTER INSERT ON pharmacy_bills
FOR EACH ROW
BEGIN
    DECLARE patient_name VARCHAR(100);
    
    SELECT name INTO patient_name FROM patients WHERE id = NEW.patient_id;
    
    INSERT INTO system_notifications (
        notification_type,
        title,
        message,
        target_user_type,
        target_user_id,
        priority,
        reference_id,
        reference_type
    ) VALUES (
        'Info',
        'New Bill Generated',
        CONCAT('Your bill #', NEW.bill_number, ' has been generated. Amount: ₹', NEW.final_amount),
        'Patient',
        NEW.patient_id,
        'Medium',
        NEW.id,
        'bill'
    );
END$$

DELIMITER ;

ALTER TABLE system_notifications
ADD COLUMN reference_id INT NULL AFTER priority,
ADD COLUMN reference_type VARCHAR(50) NULL AFTER reference_id;

CREATE TABLE IF NOT EXISTS clinical_note_analyses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    patient_id INT,
    note_text TEXT,
    analysis_json JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    INDEX idx_doctor (doctor_id),
    INDEX idx_patient (patient_id),
    INDEX idx_created (created_at)
);