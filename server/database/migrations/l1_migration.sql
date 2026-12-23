-- =========================================================
-- ENDOCARE L1 MIGRATION
-- File: server/database/migrations/l1_migration.sql
-- Apply this identical migration to BOTH:
--   1. endocare_dev
--   2. endocare_prod
-- =========================================================

-- ---------------------------------------------------------
-- 1. Ensure all required roles exist (idempotent)
-- ---------------------------------------------------------
INSERT INTO roles (role_name, description)
VALUES
    ('doctor', 'Doctor - report creation, review and finalization'),
    ('reviewer', 'Reviewer - report review'),
    ('administrator', 'Administrator / Dev Team - management and finalized report rollback'),
    ('technician', 'Technician - assigned technical workflows without finalization')
ON CONFLICT (role_name) DO NOTHING;

-- ---------------------------------------------------------
-- 2. Extend reports table for full audit & rollback lineage
-- ---------------------------------------------------------
ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id);

ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS reopened_at TIMESTAMP;

ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS reopened_by UUID REFERENCES users(id);

ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS last_rollback_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_reports_updated_by
    ON reports(updated_by);

CREATE INDEX IF NOT EXISTS idx_reports_reopened_by
    ON reports(reopened_by);

-- ---------------------------------------------------------
-- 3. Optional metadata on report_versions for action type
-- ---------------------------------------------------------
ALTER TABLE report_versions
    ADD COLUMN IF NOT EXISTS action_type VARCHAR(50) DEFAULT 'save';

-- ---------------------------------------------------------
-- 4. Case-insensitive unique indexes on users (idempotent)
--    Run duplicate check first before applying in production:
--      SELECT LOWER(his_user_id), COUNT(*) FROM users
--        WHERE his_user_id IS NOT NULL GROUP BY 1 HAVING COUNT(*) > 1;
--      SELECT LOWER(employee_id), COUNT(*) FROM users
--        WHERE employee_id IS NOT NULL GROUP BY 1 HAVING COUNT(*) > 1;
-- ---------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_his_user_id_lower
    ON users (LOWER(his_user_id))
    WHERE his_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_users_employee_id_lower
    ON users (LOWER(employee_id))
    WHERE employee_id IS NOT NULL;

-- =========================================================
-- END OF L1 MIGRATION
-- =========================================================
