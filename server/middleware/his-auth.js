
import { pool } from '../config/db.js';

// --------------------------------------------------
// 1. EMPLOYEE ID TO ROLE MAPPING
// --------------------------------------------------

export function getRoleFromEmployeeId(employeeId) {
    const id = String(employeeId || '').trim().toLowerCase();

    if (!id) return null;

    if (id.startsWith('mc')) return 'doctor';

    if (id.startsWith('af')) return 'administrator';

    return 'technician';
}

// --------------------------------------------------
// 2. HIS AUTHENTICATION MIDDLEWARE
// --------------------------------------------------

export async function hisAuth(req, res, next) {
    const employeeId = String(
        req.headers['x-his-employee-id'] || ''
    ).trim();

    if (!employeeId) {
        return res.status(401).json({
            authenticated: false,
            error: 'HIS login not detected. Please open ENDOCARE through HIS.'
        });
    }

    const roleName = getRoleFromEmployeeId(employeeId);

    if (!roleName) {
        return res.status(401).json({
            authenticated: false,
            error: 'Invalid HIS employee ID.'
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query('BEGIN');

        // --------------------------------------------------
        // 1. Retrieve or create mapped role
        // --------------------------------------------------

        await client.query(
            `INSERT INTO roles (role_name, description)
             VALUES ($1, $2)
             ON CONFLICT (role_name) DO NOTHING`,
            [
                roleName,
                `Automatically mapped ENDOCARE ${roleName} role`
            ]
        );

        const roleResult = await client.query(
            `SELECT id, role_name
             FROM roles
             WHERE role_name = $1`,
            [roleName]
        );

        if (!roleResult.rows.length) {
            throw new Error(`Role not found: ${roleName}`);
        }

        const roleId = roleResult.rows[0].id;

        // --------------------------------------------------
        // 2. Retrieve existing employee
        // --------------------------------------------------

        let userResult = await client.query(
            `SELECT
                id,
                his_user_id,
                employee_id,
                full_name,
                is_active
             FROM users
             WHERE his_user_id = $1
             FOR UPDATE`,
            [employeeId]
        );

        let user;

        if (userResult.rows.length) {
            user = userResult.rows[0];

            // Never automatically reactivate inactive employees.
            if (!user.is_active) {
                await client.query('ROLLBACK');

                return res.status(403).json({
                    authenticated: false,
                    error: 'Your ENDOCARE account is inactive. Contact the administrator.'
                });
            }

        } else {
            // --------------------------------------------------
            // 3. Create new employee
            // --------------------------------------------------

            userResult = await client.query(
                `INSERT INTO users (
                    his_user_id,
                    employee_id,
                    full_name,
                    is_active
                )
                VALUES ($1, $1, $1, TRUE)
                ON CONFLICT (his_user_id)
                DO NOTHING
                RETURNING
                    id,
                    his_user_id,
                    employee_id,
                    full_name,
                    is_active`,
                [employeeId]
            );

            if (userResult.rows.length) {
                user = userResult.rows[0];
            } else {
                // Handle a concurrent first-login insertion.
                userResult = await client.query(
                    `SELECT
                        id,
                        his_user_id,
                        employee_id,
                        full_name,
                        is_active
                     FROM users
                     WHERE his_user_id = $1
                     FOR UPDATE`,
                    [employeeId]
                );

                user = userResult.rows[0];
            }

            if (!user || !user.is_active) {
                await client.query('ROLLBACK');

                return res.status(403).json({
                    authenticated: false,
                    error: 'Employee account is inactive or unavailable.'
                });
            }
        }

        // --------------------------------------------------
        // 4. Synchronize only the prefix-derived role
        // --------------------------------------------------

        await client.query(
            `DELETE FROM user_roles
             WHERE user_id = $1
               AND role_id <> $2`,
            [user.id, roleId]
        );

        await client.query(
            `INSERT INTO user_roles (
                user_id,
                role_id
            )
            VALUES ($1, $2)
            ON CONFLICT (user_id, role_id) DO NOTHING`,
            [user.id, roleId]
        );

        await client.query('COMMIT');

        // --------------------------------------------------
        // 5. Attach authenticated employee to request
        // --------------------------------------------------

        req.user = {
            id: user.id,
            employeeId: user.employee_id,
            name: user.full_name,
            role: roleName
        };

        return next();

    } catch (error) {
        if (client) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error(
                    'HIS authentication rollback failed:',
                    rollbackError
                );
            }
        }

        console.error('HIS authentication error:', error);

        return res.status(500).json({
            authenticated: false,
            error: 'Unable to map HIS employee to ENDOCARE user.'
        });

    } finally {
        client?.release();
    }
}

// --------------------------------------------------
// 3. ROLE AUTHORIZATION MIDDLEWARE
// --------------------------------------------------

export function allowRoles(...allowedRoles) {
    return (req, res, next) => {

        if (!req.user) {
            return res.status(401).json({
                error: 'Authentication required.'
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                error: 'You do not have permission to perform this action.'
            });
        }

        return next();
    };
}
