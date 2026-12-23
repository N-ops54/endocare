import { pool } from '../config/db.js';

const MANAGED_PREFIX_ROLES = ['doctor', 'technician', 'administrator'];

// --------------------------------------------------
// DETECT ROLE FROM HIS EMPLOYEE ID PREFIX
// Case-insensitive, variable ID length:
//   mc / MC -> doctor
//   e  / E  -> technician
//   af / AF -> administrator
// --------------------------------------------------

export function getRoleFromEmployeeId(employeeId) {
    const normalized = String(employeeId || '').trim().toLowerCase();

    if (!normalized) {
        return null;
    }

    if (/^mc\d+$/.test(normalized)) {
        return 'doctor';
    }

    if (/^af\d+$/.test(normalized)) {
        return 'administrator';
    }

    if (/^e\d+$/.test(normalized)) {
        return 'technician';
    }

    return null;
}

// --------------------------------------------------
// VERIFY ACTUAL HIS SESSION COOKIE THROUGH HIS SERVICE
// Returns { employeeId, fullName, source } when verified.
// --------------------------------------------------

function parseCookieHeader(cookieHeader, name) {
    if (!cookieHeader) return null;

    for (const part of String(cookieHeader).split(';')) {
        const index = part.indexOf('=');
        if (index === -1) continue;

        const key = part.slice(0, index).trim();
        if (key === name) {
            try {
                const value = decodeURIComponent(part.slice(index + 1).trim());
                return value || null;
            } catch {
                return null;
            }
        }
    }

    return null;
}

async function resolveVerifiedHisIdentity(req) {
    const verifyUrl = String(process.env.HIS_AUTH_VERIFY_URL || '').trim();
    const cookieHeader = String(req.headers.cookie || '').trim();
    const isProduction = process.env.NODE_ENV === 'production';

    // 1. When HIS_AUTH_VERIFY_URL is configured, ALWAYS verify the real
    //    HIS session cookie server-side and never trust client headers.
    if (verifyUrl) {
        if (!cookieHeader) {
            return {
                ok: false,
                status: 401,
                error: 'HIS session cookie not found. Please log in through HIS.'
            };
        }

        let response;
        try {
            response = await fetch(verifyUrl, {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    Cookie: cookieHeader
                },
                signal: AbortSignal.timeout(8000)
            });
        } catch (error) {
            console.error('HIS session verification request failed:', error.message);
            return {
                ok: false,
                status: 502,
                error: 'Unable to reach the HIS authentication service.'
            };
        }

        if (!response.ok) {
            return {
                ok: false,
                status: 401,
                error: 'Your HIS session is invalid or expired. Please log in through HIS again.'
            };
        }

        let payload = {};
        try {
            payload = await response.json();
        } catch {
            return {
                ok: false,
                status: 502,
                error: 'HIS authentication service returned an invalid response.'
            };
        }

        const msg = payload?.message;
        const dataObj = payload?.data || (msg && typeof msg === 'object' ? msg : null);

        let employeeId = '';
        let fullName = '';

        if (typeof msg === 'string' && msg.trim()) {
            employeeId = msg.trim();
        } else if (dataObj) {
            employeeId = String(
                dataObj.employee_id ??
                dataObj.employeeId ??
                dataObj.user_id ??
                dataObj.username ??
                dataObj.name ??
                ''
            ).trim();
            fullName = String(
                dataObj.full_name ??
                dataObj.fullName ??
                dataObj.employee_name ??
                ''
            ).trim();
        } else if (typeof payload?.employee_id === 'string') {
            employeeId = payload.employee_id.trim();
            fullName = String(payload?.full_name || '').trim();
        }

        // Ignore Frappe Guest session
        if (!employeeId || employeeId.toLowerCase() === 'guest') {
            return {
                ok: false,
                status: 401,
                error: 'No active HIS login session detected. Please log in through HIS.'
            };
        }

        // If HIS returns an email like mc00166@domain, extract the employee ID prefix
        const cleanedId = employeeId.includes('@')
            ? employeeId.split('@')[0].trim()
            : employeeId;

        return {
            ok: true,
            employeeId: cleanedId,
            fullName: fullName || cleanedId,
            source: 'his-session'
        };
    }

    // 2. Cookie-based fallback when HIS_AUTH_VERIFY_URL is not configured
    const cookieEmployeeId =
        parseCookieHeader(cookieHeader, 'AHISUserName') ||
        parseCookieHeader(cookieHeader, 'report_user');

    if (cookieEmployeeId) {
        return {
            ok: true,
            employeeId: cookieEmployeeId.trim(),
            fullName: cookieEmployeeId.trim(),
            source: 'his-cookie'
        };
    }

    // 3. Development-only header fallback for automated testing / Vite proxy
    if (!isProduction) {
        const headerEmployeeId = String(
            req.headers['x-his-employee-id'] || ''
        ).trim();

        if (headerEmployeeId) {
            return {
                ok: true,
                employeeId: headerEmployeeId,
                fullName: headerEmployeeId,
                source: 'dev-header'
            };
        }
    }

    return {
        ok: false,
        status: 401,
        error: 'HIS login not detected. Please open ENDOCARE through HIS.'
    };
}

// --------------------------------------------------
// HIS AUTHENTICATION MIDDLEWARE
// --------------------------------------------------

export async function hisAuth(req, res, next) {
    const identity = await resolveVerifiedHisIdentity(req);

    if (!identity.ok) {
        return res.status(identity.status || 401).json({
            authenticated: false,
            error: identity.error
        });
    }

    const employeeId = identity.employeeId;
    const verifiedFullName = identity.fullName || employeeId;

    const mappedRole = getRoleFromEmployeeId(employeeId);

    if (!mappedRole) {
        return res.status(403).json({
            authenticated: false,
            error: 'Your HIS employee ID does not have an authorized ENDOCARE role.'
        });
    }

    const normalizedEmployeeId = employeeId.toLowerCase();

    let client;

    try {
        client = await pool.connect();
        await client.query('BEGIN');

        // Prevent simultaneous logins from creating duplicate users
        // (including mixed-case variants such as mc00166 vs MC00166).
        await client.query(
            'SELECT pg_advisory_xact_lock(hashtext($1))',
            [`his_auth:${normalizedEmployeeId}`]
        );

        // --------------------------------------------------
        // 1. Find existing employee (case-insensitive)
        // --------------------------------------------------

        let userResult = await client.query(
            `SELECT
                id,
                his_user_id,
                employee_id,
                full_name,
                is_active
             FROM users
             WHERE LOWER(employee_id) = LOWER($1)
                OR LOWER(his_user_id) = LOWER($1)
             LIMIT 1`,
            [normalizedEmployeeId]
        );

        let user = userResult.rows[0];

        // --------------------------------------------------
        // 2. Auto-register recognized employee if missing
        // --------------------------------------------------

        if (!user) {
            const insertResult = await client.query(
                `INSERT INTO users (
                    his_user_id,
                    employee_id,
                    full_name,
                    department_id,
                    is_active
                 )
                 VALUES ($1, $1, $2, 'GASTRO', TRUE)
                 ON CONFLICT (his_user_id) DO NOTHING
                 RETURNING
                    id,
                    his_user_id,
                    employee_id,
                    full_name,
                    is_active`,
                [normalizedEmployeeId, verifiedFullName]
            );

            user = insertResult.rows[0];

            if (!user) {
                userResult = await client.query(
                    `SELECT
                        id,
                        his_user_id,
                        employee_id,
                        full_name,
                        is_active
                     FROM users
                     WHERE LOWER(employee_id) = LOWER($1)
                        OR LOWER(his_user_id) = LOWER($1)
                     LIMIT 1`,
                    [normalizedEmployeeId]
                );

                user = userResult.rows[0];
            }
        } else if (
            identity.source === 'his-session' &&
            verifiedFullName &&
            verifiedFullName !== normalizedEmployeeId &&
            user.full_name !== verifiedFullName
        ) {
            // Update stored name when HIS provides a verified full name
            const updatedName = await client.query(
                `UPDATE users
                 SET full_name = $2,
                     updated_at = NOW()
                 WHERE id = $1
                 RETURNING
                    id,
                    his_user_id,
                    employee_id,
                    full_name,
                    is_active`,
                [user.id, verifiedFullName]
            );
            user = updatedName.rows[0];
        }

        if (!user) {
            await client.query('ROLLBACK');
            return res.status(500).json({
                authenticated: false,
                error: 'Unable to register your ENDOCARE account.'
            });
        }

        // --------------------------------------------------
        // 3. Check whether the employee account is active
        // --------------------------------------------------

        if (!user.is_active) {
            await client.query('ROLLBACK');
            return res.status(403).json({
                authenticated: false,
                error: 'Your ENDOCARE account is inactive. Contact the administrator.'
            });
        }

        // --------------------------------------------------
        // 4. Find existing role matching the ID prefix
        // --------------------------------------------------

        const targetRoleResult = await client.query(
            `SELECT id, LOWER(TRIM(role_name)) AS role_name
             FROM roles
             WHERE LOWER(TRIM(role_name)) = $1
             LIMIT 1`,
            [mappedRole]
        );

        if (!targetRoleResult.rows.length) {
            await client.query('ROLLBACK');
            return res.status(500).json({
                authenticated: false,
                error: `Required ENDOCARE role '${mappedRole}' is not configured in PostgreSQL.`
            });
        }

        const targetRole = targetRoleResult.rows[0];

        // --------------------------------------------------
        // 5. Synchronize prefix-based role without deleting
        //    unrelated role assignments (e.g. reviewer)
        // --------------------------------------------------

        await client.query(
            `DELETE FROM user_roles ur
             USING roles r
             WHERE ur.role_id = r.id
               AND ur.user_id = $1
               AND LOWER(TRIM(r.role_name)) = ANY($2::text[])
               AND ur.role_id <> $3`,
            [user.id, MANAGED_PREFIX_ROLES, targetRole.id]
        );

        await client.query(
            `INSERT INTO user_roles (user_id, role_id)
             VALUES ($1, $2)
             ON CONFLICT (user_id, role_id) DO NOTHING`,
            [user.id, targetRole.id]
        );

        // --------------------------------------------------
        // 6. Retrieve ALL roles assigned in PostgreSQL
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

        await client.query('COMMIT');

        // --------------------------------------------------
        // 7. Attach authenticated user to the request
        // --------------------------------------------------

        req.user = {
            id: user.id,
            hisUserId: user.his_user_id,
            employeeId: user.employee_id,
            name: user.full_name,
            role: mappedRole,
            roles
        };

        return next();

    } catch (error) {
        if (client) {
            await client.query('ROLLBACK').catch(() => { });
        }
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
                authenticated: true,
                error: 'You do not have permission to perform this action.'
            });
        }

        return next();
    };
}