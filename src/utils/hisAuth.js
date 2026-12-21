
const COOKIE_NAMES = ['AHISUserName', 'report_user'];

// Read employee ID from the HIS browser cookie.
function readCookie(name) {
    if (typeof document === 'undefined' || !document.cookie) {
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
            } catch {
                return null;
            }
        }
    }

    return null;
}

// Get the current HIS employee ID.
export function getCurrentEmployeeId() {
    for (const cookieName of COOKIE_NAMES) {
        const value = readCookie(cookieName);

        if (value && value.trim()) {
            return value.trim();
        }
    }

    return null;
}

// Map employee ID prefix to ENDOCARE role.
export function getRoleFromEmployeeId(employeeId) {
    const id = String(employeeId || '').trim().toLowerCase();

    if (!id) return null;

    if (id.startsWith('mc')) return 'doctor';

    if (id.startsWith('af')) return 'administrator';

    if (id.startsWith('e')) return 'technician';

    // Reject unknown employee ID prefixes.
    return null;
}

// Build authentication headers for backend API requests.
export function getAuthHeaders() {
    const employeeId = getCurrentEmployeeId();

    if (!employeeId) {
        throw new Error(
            'HIS login not detected. Please open ENDOCARE through HIS.'
        );
    }

    const role = getRoleFromEmployeeId(employeeId);

    if (!role) {
        throw new Error(
            'Invalid HIS employee ID. Please contact the administrator.'
        );
    }

    return {
        'X-HIS-Employee-ID': employeeId
    };
}

// Authenticated fetch wrapper.
export async function hisFetch(url, options = {}) {
    const headers = {
        ...getAuthHeaders(),
        ...(options.headers || {})
    };

    return fetch(url, {
        ...options,
        headers,
        credentials: 'same-origin'
    });
}
