
-- =========================================================
-- ENDOCARE POSTGRESQL DATABASE SCHEMA
-- File: database/schema.sql
-- =========================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================================================
-- 1. ROLES
-- =========================================================

CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- =========================================================
-- 2. USERS
-- =========================================================

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    his_user_id VARCHAR(100) UNIQUE,
    employee_id VARCHAR(100),
    full_name VARCHAR(200) NOT NULL,
    email VARCHAR(255),
    department_id VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_employee_id
ON users(employee_id);

CREATE INDEX IF NOT EXISTS idx_users_department
ON users(department_id);

-- =========================================================
-- 3. USER ROLES
-- =========================================================

CREATE TABLE IF NOT EXISTS user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    role_id UUID NOT NULL REFERENCES roles(id),
    created_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(user_id, role_id)
);

-- =========================================================
-- 4. REPORT TEMPLATES
-- =========================================================

CREATE TABLE IF NOT EXISTS report_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_code VARCHAR(100) NOT NULL UNIQUE,
    template_name VARCHAR(255) NOT NULL,
    procedure_type VARCHAR(150),
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =========================================================
-- 5. TEMPLATE VERSIONS
-- =========================================================

CREATE TABLE IF NOT EXISTS template_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id UUID NOT NULL REFERENCES report_templates(id),
    version_number INTEGER NOT NULL,
    template_definition JSONB NOT NULL DEFAULT '{}'::jsonb,
    print_configuration JSONB DEFAULT '{}'::jsonb,
    approval_status VARCHAR(50) DEFAULT 'draft',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(template_id, version_number)
);

-- =========================================================
-- 6. REPORTS
-- =========================================================

CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    his_order_id VARCHAR(150) NOT NULL,
    patient_id VARCHAR(150) NOT NULL,

    procedure_type VARCHAR(255),
    template_version_id UUID REFERENCES template_versions(id),

    report_content JSONB NOT NULL DEFAULT '{}'::jsonb,

    report_status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (
            report_status IN (
                'draft',
                'in_review',
                'finalized',
                'cancelled'
            )
        ),

    current_version_number INTEGER DEFAULT 1,

    created_by UUID REFERENCES users(id),
    reviewed_by UUID REFERENCES users(id),
    finalized_by UUID REFERENCES users(id),

    finalized_at TIMESTAMP,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_patient
ON reports(patient_id);

CREATE INDEX IF NOT EXISTS idx_reports_order
ON reports(his_order_id);

CREATE INDEX IF NOT EXISTS idx_reports_status
ON reports(report_status);

CREATE INDEX IF NOT EXISTS idx_reports_created
ON reports(created_at);

-- =========================================================
-- 7. REPORT VERSIONS
-- =========================================================

CREATE TABLE IF NOT EXISTS report_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    report_id UUID NOT NULL REFERENCES reports(id)
        ON DELETE CASCADE,

    version_number INTEGER NOT NULL,
    report_content JSONB NOT NULL,

    changed_by UUID REFERENCES users(id),
    change_reason TEXT,

    created_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(report_id, version_number)
);

-- =========================================================
-- 8. AUDIT LOGS
-- =========================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID REFERENCES users(id),
    report_id UUID REFERENCES reports(id),

    action VARCHAR(100) NOT NULL,
    details JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_user
ON audit_logs(user_id);

CREATE INDEX IF NOT EXISTS idx_audit_report
ON audit_logs(report_id);

CREATE INDEX IF NOT EXISTS idx_audit_created
ON audit_logs(created_at);

-- =========================================================
-- 9. INITIAL ROLE DEFINITIONS
-- =========================================================

INSERT INTO roles (role_name, description)
VALUES
    ('doctor', 'Doctor - report creation and diagnosis'),
    ('reviewer', 'Reviewer - report review'),
    ('administrator', 'Administrator - application management'),
    ('technician', 'Technician - assigned technical functions')
ON CONFLICT (role_name) DO NOTHING;

-- =========================================================
-- END OF SCHEMA
-- =========================================================
