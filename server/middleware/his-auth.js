import { pool } from '../config/db.js';

// --------------------------------------------------
// HIS AUTHENTICATION MIDDLEWARE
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

    let client;

    try {
        client = await pool.connect();

        // --------------------------------------------------
        // 1. Find the employee in the existing users table
        // --------------------------------------------------

        const userResult = await client.query(
            `SELECT
                id,
                his_user_id,
                employee_id,
                full_name,
                is_active
             FROM users
             WHERE employee_id = $1
                OR his_user_id = $1
             LIMIT 1`,
            [employeeId]
        );

        if (!userResult.rows.length) {
            return res.status(403).json({
                authenticated: false,
                error: 'Your employee account is not registered in ENDOCARE. Contact the administrator.'
            });
        }

        const user = userResult.rows[0];

        // --------------------------------------------------
        // 2. Check whether the employee account is active
        // --------------------------------------------------

        if (!user.is_active) {
            return res.status(403).json({
                authenticated: false,
                error: 'Your ENDOCARE account is inactive. Contact the administrator.'
            });
        }

        // --------------------------------------------------
        // 3. Retrieve ALL roles assigned in PostgreSQL
        // --------------------------------------------------

        const rolesResult = await client.query(
            `SELECT
                r.id,
                LOWER(TRIM(r.role_name)) AS role_name
             FROM user_roles ur
             INNER JOIN roles r
                ON r.id = ur.role_id
             WHERE ur.user_id = $1
             ORDER BY r.role_name`,
            [user.id]
        );

        const roles = rolesResult.rows.map(
            row => row.role_name
        );

        if (roles.length === 0) {
            return res.status(403).json({
                authenticated: false,
                error: 'No ENDOCARE role is assigned to your account. Contact the administrator.'
            });
        }

        // --------------------------------------------------
        // 4. Attach authenticated user to the request
        // --------------------------------------------------

        req.user = {
            id: user.id,
            hisUserId: user.his_user_id,
            employeeId: user.employee_id,
            name: user.full_name,
            roles
        };

        return next();

    } catch (error) {
        console.error('HIS authentication error:', error);

        return res.status(500).json({
            authenticated: false,
            error: 'Unable to verify your ENDOCARE account.'
        });

    } finally {
        client?.release();
    }
}

// --------------------------------------------------
// ROLE AUTHORIZATION MIDDLEWARE
// --------------------------------------------------

export function allowRoles(...allowedRoles) {
    const normalizedAllowedRoles = allowedRoles.map(
        role => String(role).trim().toLowerCase()
    );

    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                authenticated: false,
                error: 'Authentication required.'
            });
        }

        const userRoles = Array.isArray(req.user.roles)
            ? req.user.roles.map(
                role => String(role).trim().toLowerCase()
            )
            : [];

        const hasPermission = normalizedAllowedRoles.some(
            role => userRoles.includes(role)
        );

        if (!hasPermission) {
            return res.status(403).json({
                authenticated: false,
                error: 'You do not have permission to perform this action.'
            });
        }

        return next();
    };
}