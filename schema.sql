-- PostgreSQL Schema Definition for Citizen Grievance Portal

-- 1. DEPARTMENTS TABLE
CREATE TABLE IF NOT EXISTS departments (
    id VARCHAR(128) PRIMARY KEY,
    code VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    sla_hours INTEGER NOT NULL DEFAULT 48,
    head_officer_name VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. USERS TABLE (Primary user identity & auth)
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(128) PRIMARY KEY,
    username VARCHAR(128) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    role VARCHAR(64) NOT NULL DEFAULT 'CITIZEN',
    department_id VARCHAR(128) REFERENCES departments(id) ON DELETE SET NULL,
    department_name VARCHAR(128),
    ward_jurisdiction VARCHAR(128),
    security_question VARCHAR(255),
    security_answer_hash VARCHAR(255),
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP WITH TIME ZONE,
    data JSONB
);

-- 3. USER_ACCOUNTS TABLE (Legacy compat & secondary accounts index)
CREATE TABLE IF NOT EXISTS user_accounts (
    id VARCHAR(128) PRIMARY KEY,
    username VARCHAR(128) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    role VARCHAR(64) NOT NULL DEFAULT 'CITIZEN',
    security_question VARCHAR(255),
    security_answer_hash VARCHAR(255),
    is_blocked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP WITH TIME ZONE
);

-- 4. ROLE-SPECIFIC PROFILES
CREATE TABLE IF NOT EXISTS citizens (
    id VARCHAR(128) PRIMARY KEY REFERENCES user_accounts(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    preferred_language VARCHAR(10) DEFAULT 'en',
    data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS officers (
    id VARCHAR(128) PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    department VARCHAR(128),
    ward_jurisdiction VARCHAR(128),
    data JSONB
);

CREATE TABLE IF NOT EXISTS admins (
    id VARCHAR(128) PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    department VARCHAR(128),
    ward_jurisdiction VARCHAR(128),
    data JSONB
);

-- 5. GRIEVANCES TABLE
CREATE TABLE IF NOT EXISTS grievances (
    id VARCHAR(128) PRIMARY KEY,
    tracking_code VARCHAR(64) UNIQUE NOT NULL,
    user_id VARCHAR(128) REFERENCES users(id) ON DELETE SET NULL,
    citizen_name VARCHAR(255) NOT NULL,
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    ward VARCHAR(128) NOT NULL,
    city VARCHAR(128) DEFAULT 'Mumbai',
    pincode VARCHAR(20),
    category VARCHAR(128) NOT NULL,
    description TEXT NOT NULL,
    urgency VARCHAR(32) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(64) NOT NULL DEFAULT 'PENDING',
    department_id VARCHAR(128) REFERENCES departments(id) ON DELETE SET NULL,
    assigned_department VARCHAR(255),
    assigned_officer_id VARCHAR(128) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    data JSONB NOT NULL
);

-- 6. LOGS TABLE (Grievance and system activity logs)
CREATE TABLE IF NOT EXISTS logs (
    id VARCHAR(128) PRIMARY KEY,
    grievance_id VARCHAR(128) REFERENCES grievances(id) ON DELETE CASCADE,
    user_id VARCHAR(128) REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(255) NOT NULL,
    action VARCHAR(128) NOT NULL,
    details TEXT,
    ip_address VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    previous_state JSONB,
    new_state JSONB
);

-- 7. AUDIT_LOGS TABLE (Legacy audit logs sync)
CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(128) PRIMARY KEY,
    grievance_id VARCHAR(128) REFERENCES grievances(id) ON DELETE CASCADE,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actor_name VARCHAR(255) NOT NULL,
    action VARCHAR(128) NOT NULL,
    details TEXT,
    previous_state JSONB,
    new_state JSONB
);

-- 8. WORK_REPORTS TABLE
CREATE TABLE IF NOT EXISTS work_reports (
    id VARCHAR(128) PRIMARY KEY,
    officer_id VARCHAR(128),
    grievance_id VARCHAR(128) REFERENCES grievances(id) ON DELETE CASCADE,
    report_text TEXT NOT NULL,
    status VARCHAR(64) DEFAULT 'RESOLVED',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    data JSONB
);

-- INDEXES FOR HIGH-PERFORMANCE LOOKUPS AND FILTERS
CREATE INDEX IF NOT EXISTS idx_departments_code ON departments(code);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_dept ON users(department_id);

CREATE INDEX IF NOT EXISTS idx_grievances_tracking ON grievances(tracking_code);
CREATE INDEX IF NOT EXISTS idx_grievances_user ON grievances(user_id);
CREATE INDEX IF NOT EXISTS idx_grievances_category ON grievances(category);
CREATE INDEX IF NOT EXISTS idx_grievances_status ON grievances(status);
CREATE INDEX IF NOT EXISTS idx_grievances_ward ON grievances(ward);
CREATE INDEX IF NOT EXISTS idx_grievances_dept ON grievances(department_id);
CREATE INDEX IF NOT EXISTS idx_grievances_officer ON grievances(assigned_officer_id);

CREATE INDEX IF NOT EXISTS idx_logs_grievance ON logs(grievance_id);
CREATE INDEX IF NOT EXISTS idx_logs_user ON logs(user_id);
CREATE INDEX IF NOT EXISTS idx_logs_created_at ON logs(created_at);
