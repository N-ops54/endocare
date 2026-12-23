const COOKIE_NAMES = [
    'AHISUserName',
    'report_user'
];

// --------------------------------------------------
// READ COOKIE
// --------------------------------------------------

function readCookie(name) {
    if (
        typeof document === 'undefined' ||
        !document.cookie
    ) {
        return null;
    }

    const cookies = document.cookie.split(';');

    for (const raw of cookies) {
        const index = raw.indexOf('=');

        if (index === -1) continue;

        const key = raw.slice(0, index).trim();

        if (key === name) {
            try {
                const value = decodeURIComponent(
                    raw.slice(index + 1).trim()
                );

                return value || null;

            } catch (error) {
                console.error(
                    `Unable to decode ${name} cookie:`,
                    error
                );

                return null;
            }
        }
    }

    return null;
}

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
// GET CURRENT HIS EMPLOYEE ID
// --------------------------------------------------

export function getCurrentEmployeeId() {
    for (const cookieName of COOKIE_NAMES) {
        const value = readCookie(cookieName);

        if (value && value.trim()) {
            return value.trim();
        }
    }

    return null;
}

// --------------------------------------------------
// AUTHENTICATION HEADERS
// --------------------------------------------------

export function getAuthHeaders() {
    const employeeId = getCurrentEmployeeId();

    // Always allow the request to proceed with credentials: 'same-origin'
    // so an HttpOnly HIS session cookie can still be verified server-side.
    if (!employeeId) {
        return {};
    }

    return {
        'X-HIS-Employee-ID': employeeId
    };
}

// --------------------------------------------------
// AUTHENTICATED FETCH
// --------------------------------------------------

export async function hisFetch(url, options = {}) {
    const authHeaders = getAuthHeaders();

    const headers = {
        ...authHeaders,
        ...(options.headers || {})
    };

    return fetch(url, {
        ...options,
        headers,
        credentials: 'same-origin'
    });
}