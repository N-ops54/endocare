
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { pool } from './config/db.js';
import { ensureDevelopmentRecords } from './config/dev-setup.js';

import {
    hisAuth,
    allowRoles
} from './middleware/his-auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load environment configuration
dotenv.config({
    path: path.join(__dirname, '..', '.env')
});

const app = express();

const PORT = process.env.PORT || 4000;
// Listen only on localhost so the app is reachable through nginx, not directly on :PORT
const HOST = process.env.HOST || '127.0.0.1';
// URL prefix the whole app (frontend + API) is served under, e.g. /endocare
const BASE_PATH = process.env.BASE_PATH || '/endocare';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// --------------------------------------------------
// 1. EXPRESS MIDDLEWARE
// --------------------------------------------------

app.use(express.json({ limit: '10mb' }));

const normalizeOrigin = (value) => {
    try {
        return new URL(value).origin;
    } catch {
        return value;
    }
};

const CORS_ORIGIN = normalizeOrigin(
    process.env.FRONTEND_URL ||
    'https://test-his-l2.amritahospitals.org'
);

app.use(cors({
    origin: CORS_ORIGIN,
    credentials: true
}));

// --------------------------------------------------
// 2. DEMO DATA
// Synthetic records only. Not real patient records.
// --------------------------------------------------

const demoOrders = [
    { orderId: 'ENDO-2026-001', patientId: 'DEMO-10245', patientName: 'Aarav Mehta', age: 46, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. R. Menon', orderDateTime: '2026-12-05T09:10:00', procedure: 'Upper GI Endoscopy', status: 'Pending', indication: 'Dyspepsia' },
    { orderId: 'ENDO-2026-002', patientId: 'DEMO-10246', patientName: 'Isha Kapoor', age: 52, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. S. Nair', orderDateTime: '2026-12-05T09:25:00', procedure: 'Colonoscopy', status: 'Pending', indication: 'Altered bowel habits' },
    { orderId: 'ENDO-2026-003', patientId: 'DEMO-10247', patientName: 'Kabir Rao', age: 38, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. R. Menon', orderDateTime: '2026-12-05T09:40:00', procedure: 'Upper GI Endoscopy', status: 'Under review', indication: 'Recurrent abdominal discomfort' },
    { orderId: 'ENDO-2026-004', patientId: 'DEMO-10248', patientName: 'Ananya Das', age: 61, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. P. Iyer', orderDateTime: '2026-12-05T09:55:00', procedure: 'Colonoscopy', status: 'Pending', indication: 'Screening' },
    { orderId: 'ENDO-2026-005', patientId: 'DEMO-10249', patientName: 'Vivaan Khanna', age: 44, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. S. Nair', orderDateTime: '2026-12-05T10:10:00', procedure: 'Upper GI Endoscopy', status: 'Draft', indication: 'Persistent reflux symptoms' },
    { orderId: 'ENDO-2026-006', patientId: 'DEMO-10250', patientName: 'Meera Joshi', age: 57, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. P. Iyer', orderDateTime: '2026-12-05T10:25:00', procedure: 'Colonoscopy', status: 'Pending', indication: 'Change in bowel pattern' },
    { orderId: 'ENDO-2026-007', patientId: 'DEMO-10251', patientName: 'Aditya Sen', age: 33, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. R. Menon', orderDateTime: '2026-12-05T10:40:00', procedure: 'Upper GI Endoscopy', status: 'Pending', indication: 'Upper abdominal pain' },
    { orderId: 'ENDO-2026-008', patientId: 'DEMO-10252', patientName: 'Diya Malhotra', age: 49, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. S. Nair', orderDateTime: '2026-12-05T10:55:00', procedure: 'Colonoscopy', status: 'Completed', indication: 'Follow-up evaluation' },
    { orderId: 'ENDO-2026-009', patientId: 'DEMO-10253', patientName: 'Reyansh Bhatia', age: 41, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. P. Iyer', orderDateTime: '2026-12-04T09:15:00', procedure: 'Upper GI Endoscopy', status: 'Pending', indication: 'Difficulty swallowing' },
    { orderId: 'ENDO-2026-010', patientId: 'DEMO-10254', patientName: 'Sara Thomas', age: 36, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. R. Menon', orderDateTime: '2026-12-04T09:35:00', procedure: 'Colonoscopy', status: 'Draft saved', indication: 'Rectal bleeding evaluation' },
    { orderId: 'ENDO-2026-011', patientId: 'DEMO-10255', patientName: 'Arjun Pillai', age: 63, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. S. Nair', orderDateTime: '2026-12-04T10:00:00', procedure: 'Upper GI Endoscopy', status: 'Pending', indication: 'Anaemia evaluation' },
    { orderId: 'ENDO-2026-012', patientId: 'DEMO-10256', patientName: 'Nisha Verma', age: 54, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. P. Iyer', orderDateTime: '2026-12-04T10:20:00', procedure: 'Colonoscopy', status: 'Under review', indication: 'Screening' },
    { orderId: 'ENDO-2026-013', patientId: 'DEMO-10257', patientName: 'Rohan Sethi', age: 29, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. R. Menon', orderDateTime: '2026-12-04T11:05:00', procedure: 'Upper GI Endoscopy', status: 'Pending', indication: 'Persistent nausea' },
    { orderId: 'ENDO-2026-014', patientId: 'DEMO-10258', patientName: 'Aditi Roy', age: 67, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. S. Nair', orderDateTime: '2026-12-03T09:05:00', procedure: 'Colonoscopy', status: 'Pending', indication: 'Follow-up screening' },
    { orderId: 'ENDO-2026-015', patientId: 'DEMO-10259', patientName: 'Ishaan Gupta', age: 47, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. P. Iyer', orderDateTime: '2026-12-03T09:30:00', procedure: 'Upper GI Endoscopy', status: 'Completed', indication: 'Reflux symptoms' },
    { orderId: 'ENDO-2026-016', patientId: 'DEMO-10260', patientName: 'Kavya Nair', age: 42, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. R. Menon', orderDateTime: '2026-12-03T10:15:00', procedure: 'Colonoscopy', status: 'Pending', indication: 'Change in bowel habits' },
    { orderId: 'ENDO-2026-017', patientId: 'DEMO-10261', patientName: 'Dev Sharma', age: 58, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. S. Nair', orderDateTime: '2026-12-02T09:20:00', procedure: 'Upper GI Endoscopy', status: 'Pending', indication: 'Upper abdominal discomfort' },
    { orderId: 'ENDO-2026-018', patientId: 'DEMO-10262', patientName: 'Tara Mukherjee', age: 51, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. P. Iyer', orderDateTime: '2026-12-02T10:05:00', procedure: 'Colonoscopy', status: 'Draft', indication: 'Screening' },
    { orderId: 'ENDO-2026-019', patientId: 'DEMO-10263', patientName: 'Neil Dutta', age: 39, gender: 'Male', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. R. Menon', orderDateTime: '2026-12-02T10:45:00', procedure: 'Upper GI Endoscopy', status: 'Pending', indication: 'Dyspepsia' },
    { orderId: 'ENDO-2026-020', patientId: 'DEMO-10264', patientName: 'Myra Chawla', age: 60, gender: 'Female', department: 'Gastroenterology and Hepatology', orderedBy: 'Dr. S. Nair', orderDateTime: '2026-12-02T11:15:00', procedure: 'Colonoscopy', status: 'Completed', indication: 'Follow-up evaluation' }
];

// --------------------------------------------------
// 3. CONFIGURATION
// --------------------------------------------------

const configured = () => Boolean(
    process.env.METAFLO_BASE_URL &&
    process.env.METAFLO_API_KEY &&
    process.env.METAFLO_API_SECRET &&
    !process.env.METAFLO_BASE_URL.includes('YOUR-AMRITA')
);

// --------------------------------------------------
// 4. NORMALIZE METAFLO ORDER DATA
// --------------------------------------------------

const normalizeGender = (value) => {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    if (/^m(ale)?$/i.test(raw)) return 'Male';
    if (/^f(emale)?$/i.test(raw)) return 'Female';
    if (/^o(ther)?$/i.test(raw)) return 'Other';
    return raw;
};

const normalizeOrder = (o) => ({
    orderId: o.orderId ?? o.order_id ?? o.name ?? o.id ?? '',
    patientId: o.patientId ?? o.patient_id ?? o.mrd_number ?? o.mrd_no ?? o.mrn ?? '',
    patientName: o.patientName ?? o.patient_name ?? o.patient?.name ?? '',
    age: o.age ?? o.patient_age ?? '',
    gender: normalizeGender(o.gender ?? o.patient_gender ?? o.sex ?? o.patient?.gender ?? o.patient?.sex ?? ''),
    department: o.department ?? o.department_name ?? o.dept ?? 'Gastroenterology and Hepatology',
    orderedBy: o.orderedBy ?? o.ordered_by_name ?? o.ordered_by ?? o.referring_doctor ?? o.practitioner_name ?? '',
    orderedById: o.orderedById ?? o.ordered_by_id ?? o.doctor_id ?? '',
    orderDateTime: o.orderDateTime ?? o.order_datetime ?? o.order_date ?? o.creation ?? '',
    procedure: o.procedure ?? o.procedure_name ?? o.service_name ?? 'UGI Endoscopy',
    status: o.status ?? o.order_status ?? 'Pending',
    indication: o.indication ?? o.reason ?? ''
});

const normalizePatient = (raw) => {
    const p = raw && typeof raw === 'object' ? raw : {};
    return {
        ...p,
        patientId: p.patientId ?? p.patient_id ?? p.mrd_number ?? p.mrd_no ?? p.mrn ?? p.name ?? '',
        patientName: p.patientName ?? p.patient_name ?? p.full_name ?? p.patient?.name ?? '',
        age: p.age ?? p.patient_age ?? p.patient?.age ?? '',
        gender: normalizeGender(p.gender ?? p.patient_gender ?? p.sex ?? p.patient?.gender ?? p.patient?.sex ?? '')
    };
};

// --------------------------------------------------
// 5. METAFLO API REQUEST
// --------------------------------------------------

async function metaflo(endpoint) {
    const apiKey = process.env.METAFLO_API_KEY;
    const apiSecret = process.env.METAFLO_API_SECRET;

    if (!apiKey || !apiSecret) {
        throw new Error('MetaFLO API Key or API Secret is missing');
    }

    const baseUrl = process.env.METAFLO_BASE_URL;

    if (!baseUrl) {
        throw new Error('METAFLO_BASE_URL is missing');
    }

    const url = new URL(endpoint, baseUrl);

    const headers = {
        Accept: 'application/json',
        Authorization: `token ${apiKey}:${apiSecret}`
    };

    console.log('MetaFLO request:', url.origin + url.pathname);

    let response;

    try {
        response = await fetch(url, {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(20000)
        });
    } catch (error) {
        console.error('MetaFLO network error:', error);

        throw new Error(
            `Could not connect to MetaFLO: ${error.cause?.code || error.message}`
        );
    }

    const responseText = await response.text();

    if (!response.ok) {
        console.error('MetaFLO HTTP error:', response.status, responseText);

        throw new Error(
            `MetaFLO returned HTTP ${response.status}: ${responseText}`
        );
    }

    try {
        return JSON.parse(responseText);
    } catch {
        throw new Error('MetaFLO returned an invalid JSON response');
    }
}

// --------------------------------------------------
// 6. EXTRACT FRAPPE RESPONSE
// --------------------------------------------------

function extractOrders(response) {
    const candidates = [
        response?.data?.orders,
        response?.message?.data?.orders,
        response?.message?.orders,
        response?.data,
        response?.message?.data,
        response?.message,
        response?.orders,
        response
    ];

    return candidates.find(Array.isArray) || [];
}

// --------------------------------------------------
// 7. HEALTH CHECK
// --------------------------------------------------

app.get('/api/health', async (req, res) => {
    try {
        const dbResult = await pool.query(`
            SELECT current_database() AS database,
                   current_user AS database_user
        `);

        return res.json({
            ok: true,
            source: configured() ? 'metaflo' : 'demo',
            metafloConfigured: configured(),
            database: {
                connected: true,
                name: dbResult.rows[0].database,
                user: dbResult.rows[0].database_user
            },
            environment: process.env.NODE_ENV || 'development',
            authentication: 'HIS employee identity middleware enabled'
        });

    } catch (error) {
        console.error('Health check failed:', error);

        return res.status(503).json({
            ok: false,
            database: {
                connected: false
            },
            error: 'Database connection failed'
        });
    }
});

// --------------------------------------------------
// HIS AUTHENTICATION
// All API routes below this point require HIS identity.
// Health check remains publicly accessible.
// --------------------------------------------------

app.use('/api', hisAuth);

// Return current logged-in user to frontend.
app.get('/api/auth/me', (req, res) => {
    return res.json({
        authenticated: true,
        user: req.user
    });
});

// Explicit role-based screen permission checks
app.get('/api/screen/doctors', allowRoles('doctor', 'administrator'), (req, res) => {
    return res.json({
        ok: true,
        screen: 'doctors',
        canFinalize: Array.isArray(req.user.roles) &&
            req.user.roles.map(r => String(r).toLowerCase()).includes('doctor'),
        canRollback: Array.isArray(req.user.roles) &&
            req.user.roles.map(r => String(r).toLowerCase()).includes('administrator'),
        user: req.user
    });
});

app.get('/api/screen/technician', allowRoles('technician', 'doctor', 'administrator'), (req, res) => {
    return res.json({
        ok: true,
        screen: 'technician',
        canFinalize: false,
        canRollback: Array.isArray(req.user.roles) &&
            req.user.roles.map(r => String(r).toLowerCase()).includes('administrator'),
        user: req.user
    });
});

// --------------------------------------------------
// 8. FILTER AND SORT ORDERS
// --------------------------------------------------

const filterAndSortOrders = (orders, fromDate, toDate) =>
    orders
        .filter((o) => {
            const day = String(o.orderDateTime || '').slice(0, 10);

            if (!day) return false;

            return (
                (!fromDate || day >= fromDate) &&
                (!toDate || day <= toDate)
            );
        })
        .sort(
            (a, b) =>
                new Date(b.orderDateTime).getTime() -
                new Date(a.orderDateTime).getTime()
        );

// --------------------------------------------------
// 9. GET ORDERS API
// --------------------------------------------------

app.get('/api/orders', async (req, res) => {
    const {
        from_date: fromDate,
        to_date: toDate
    } = req.query;

    if (fromDate && toDate && fromDate > toDate) {
        return res.status(400).json({
            error: 'from_date must be earlier than or equal to to_date'
        });
    }

    if (!configured()) {
        if (IS_PRODUCTION) {
            return res.status(503).json({
                source: 'demo',
                error: 'MetaFLO is not configured on the production server.'
            });
        }

        return res.json({
            source: 'demo',
            orders: filterAndSortOrders(
                demoOrders,
                fromDate,
                toDate
            )
        });
    }

    try {
        const endpoint =
            process.env.METAFLO_ORDERS_PATH ||
            '/api/method/get_endoscopy_orders';

        const url = new URL(endpoint, 'http://local');

        if (fromDate) {
            url.searchParams.set('from_date', fromDate);
        }

        if (toDate) {
            url.searchParams.set('to_date', toDate);
        }

        url.searchParams.set('limit', '150');

        const response = await metaflo(
            url.pathname + url.search
        );

        const rawOrders = extractOrders(response);
        const orders = rawOrders.map(normalizeOrder);

        console.log(`MetaFLO orders received: ${orders.length}`);

        return res.json({
            source: 'metaflo',
            count: orders.length,
            orders: filterAndSortOrders(
                orders,
                fromDate,
                toDate
            )
        });

    } catch (error) {
        console.error('Orders API error:', error);

        return res.status(502).json({
            source: 'metaflo',
            error: error.message
        });
    }
});

// --------------------------------------------------
// 10. GET PATIENT API
// --------------------------------------------------

app.get('/api/patients/:id', async (req, res) => {
    const patientId = req.params.id;

    if (!configured()) {
        if (IS_PRODUCTION) {
            return res.status(503).json({
                error: 'MetaFLO is not configured on the production server.'
            });
        }

        const patient = demoOrders.find(
            (o) => o.patientId === patientId
        );

        return patient
            ? res.json({
                source: 'demo',
                patient: normalizePatient(patient)
            })
            : res.status(404).json({
                error: 'Patient not found'
            });
    }

    try {
        const endpoint =
            process.env.METAFLO_PATIENT_PATH ||
            '/api/method/get_patient_details';

        const url = new URL(endpoint, 'http://local');

        url.searchParams.set('patient_id', patientId);

        const response = await metaflo(
            url.pathname + url.search
        );

        const rawPatient = response?.message?.data ?? response?.message ?? response;

        return res.json({
            source: 'metaflo',
            patient: normalizePatient(rawPatient)
        });

    } catch (error) {
        console.error('Patient API error:', error);

        return res.status(502).json({
            error: error.message,
            source: 'metaflo'
        });
    }
});

// --------------------------------------------------
// 11. POSTGRESQL DEVELOPMENT USER
// --------------------------------------------------

const developmentUserId = async (client) => {
    if (IS_PRODUCTION) {
        throw new Error(
            'Development user cannot be used in production.'
        );
    }

    let result = await client.query(
        `SELECT id
         FROM users
         WHERE his_user_id = $1
            OR email = $2
         ORDER BY
            CASE WHEN his_user_id = $1 THEN 0 ELSE 1 END
         LIMIT 1`,
        ['ENDOCARE_LOCAL_DEV', 'endocare-dev@localhost']
    );

    if (!result.rows[0]) {
        result = await client.query(
            `INSERT INTO users (
                his_user_id,
                employee_id,
                full_name,
                email,
                department_id,
                is_active
            )
            VALUES (
                'ENDOCARE_LOCAL_DEV',
                'DEV-001',
                'ENDOCARE Development User',
                'endocare-dev@localhost',
                'GASTRO',
                TRUE
            )
            ON CONFLICT (his_user_id)
            DO UPDATE SET
                is_active = TRUE,
                updated_at = NOW()
            RETURNING id`
        );
    }

    if (!result.rows[0]) {
        throw new Error(
            'Could not find or initialize the ENDOCARE development user.'
        );
    }

    return result.rows[0].id;
};

// --------------------------------------------------
// 12. REPORT STATUS AND TEMPLATE HELPERS
// --------------------------------------------------

const reportStatusFor = (draft) => {
    if (
        draft?.finalized ||
        String(draft?.status || '').toLowerCase() === 'finalized'
    ) {
        return 'finalized';
    }

    if (draft?.status === 'marked_for_review') {
        return 'in_review';
    }

    return 'draft';
};

const templateCodeFor = (procedure) =>
    /colon/i.test(String(procedure || ''))
        ? 'ENDOCARE_COLONOSCOPY'
        : 'ENDOCARE_UGI';

// --------------------------------------------------
// 13. POSTGRESQL REPORT PERSISTENCE
// --------------------------------------------------

async function persistReport(draft, authenticatedUserId = null) {
    if (!draft || !draft.orderId || !draft.patientId) {
        const error = new Error(
            'orderId and patientId are required to save a report'
        );
        error.status = 400;
        throw error;
    }

    // Production report writes require a verified HIS user.
    if (IS_PRODUCTION && !authenticatedUserId) {
        const error = new Error(
            'HIS authentication is required before saving reports.'
        );
        error.status = 401;
        throw error;
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        await client.query(
            'SELECT pg_advisory_xact_lock(hashtext($1))',
            [String(draft.orderId)]
        );

        const userId = authenticatedUserId || await developmentUserId(client);

        const userResult = await client.query(
            `SELECT id
             FROM users
             WHERE id = $1
               AND is_active = TRUE
             LIMIT 1`,
            [userId]
        );

        if (!userResult.rows[0]) {
            const error = new Error(
                'The authenticated user does not exist or is inactive.'
            );
            error.status = 403;
            throw error;
        }

        const templateResult = await client.query(
            `SELECT tv.id
             FROM report_templates rt
             JOIN template_versions tv
               ON tv.template_id = rt.id
             WHERE rt.template_code = $1
               AND rt.is_active = TRUE
               AND tv.version_number = 1
             LIMIT 1`,
            [templateCodeFor(draft.procedure)]
        );

        if (!templateResult.rows[0]) {
            throw new Error(
                'Report template metadata is not initialized.'
            );
        }

        const status = reportStatusFor(draft);

        if (
            status === 'finalized' &&
            !authenticatedUserId
        ) {
            const error = new Error(
                'Authentication required to finalize report.'
            );

            error.status = 401;
            throw error;
        }

        const existingResult = await client.query(
            `SELECT id, report_status, current_version_number
             FROM reports
             WHERE his_order_id = $1
               AND report_status <> 'cancelled'
             ORDER BY created_at DESC
             LIMIT 1
             FOR UPDATE`,
            [String(draft.orderId)]
        );

        const existing = existingResult.rows[0];

        if (existing?.report_status === 'finalized') {
            const error = new Error(
                'This report is already finalized and cannot be modified.'
            );
            error.status = 409;
            throw error;
        }

        let reportId;
        let versionNumber;

        // UPDATE EXISTING REPORT
        if (existing) {
            reportId = existing.id;

            versionNumber =
                Number(existing.current_version_number) + 1;

            await client.query(
                `UPDATE reports
                 SET patient_id = $2,
                     procedure_type = $3,
                     template_version_id = $4,
                     report_content = $5::jsonb,
                     report_status = $6::varchar(20),
                     current_version_number = $7,
                     updated_by = $8::uuid,
                     updated_at = NOW(),

                     finalized_at = CASE
                         WHEN $6::varchar(20) = 'finalized'
                         THEN NOW()
                         ELSE finalized_at
                     END,

                     finalized_by = CASE
                         WHEN $6::varchar(20) = 'finalized'
                         THEN $8::uuid
                         ELSE finalized_by
                     END

                 WHERE id = $1`,
                [
                    reportId,
                    String(draft.patientId),
                    draft.procedure || 'Upper GI Endoscopy',
                    templateResult.rows[0].id,
                    JSON.stringify(draft),
                    status,
                    versionNumber,
                    userId
                ]
            );

        } else {
            // INSERT NEW REPORT

            versionNumber = 1;

            const created = await client.query(
                `INSERT INTO reports
                    (
                        his_order_id,
                        patient_id,
                        procedure_type,
                        template_version_id,
                        report_content,
                        report_status,
                        current_version_number,
                        created_by,
                        updated_by,
                        reviewed_by,
                        finalized_by,
                        finalized_at
                    )
                 VALUES (
                    $1,
                    $2,
                    $3,
                    $4,
                    $5::jsonb,
                    $6::varchar(20),
                    1,
                    $7::uuid,
                    $7::uuid,

                    NULL,

                    CASE
                        WHEN $6::varchar(20) = 'finalized'
                        THEN $7::uuid
                        ELSE NULL
                    END,

                    CASE
                        WHEN $6::varchar(20) = 'finalized'
                        THEN NOW()
                        ELSE NULL
                    END
                 )
                 RETURNING id`,
                [
                    String(draft.orderId),
                    String(draft.patientId),
                    draft.procedure || 'Upper GI Endoscopy',
                    templateResult.rows[0].id,
                    JSON.stringify(draft),
                    status,
                    userId
                ]
            );

            reportId = created.rows[0].id;
        }

        // SAVE REPORT VERSION
        await client.query(
            `INSERT INTO report_versions
                (
                    report_id,
                    version_number,
                    report_content,
                    changed_by,
                    change_reason
                )
             VALUES ($1, $2, $3::jsonb, $4, $5)`,
            [
                reportId,
                versionNumber,
                JSON.stringify(draft),
                userId,
                existing
                    ? `Application save: ${status}`
                    : 'Initial report save'
            ]
        );

        // AUDIT LOG
        await client.query(
            `INSERT INTO audit_logs
                (user_id, report_id, action, details)
             VALUES ($1, $2, $3, $4::jsonb)`,
            [
                userId,
                reportId,
                `report_${status}`,
                JSON.stringify({
                    hisOrderId: draft.orderId,
                    versionNumber
                })
            ]
        );

        await client.query('COMMIT');

        return {
            id: reportId,
            versionNumber,
            reportStatus: status
        };

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;

    } finally {
        client.release();
    }
}

// --------------------------------------------------
// 14. GET ALL SAVED REPORTS
// --------------------------------------------------

app.get('/api/reports', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                his_order_id,
                patient_id,
                procedure_type,
                report_content,
                report_status,
                current_version_number,
                created_by,
                updated_by,
                reviewed_by,
                finalized_by,
                reopened_at,
                reopened_by,
                last_rollback_reason,
                created_at,
                updated_at,
                finalized_at
             FROM reports
             WHERE report_status <> 'cancelled'
             ORDER BY updated_at DESC`
        );

        return res.json({
            reports: result.rows.map((row) => ({
                ...row.report_content,
                _dbReportId: row.id,
                orderId: row.his_order_id,
                patientId: row.patient_id,
                procedure: row.procedure_type,
                status:
                    row.report_status === 'in_review'
                        ? 'marked_for_review'
                        : row.report_status,
                finalized: row.report_status === 'finalized',
                createdBy: row.created_by,
                updatedBy: row.updated_by,
                reviewedBy: row.reviewed_by,
                finalizedBy: row.finalized_by,
                reopenedAt: row.reopened_at,
                reopenedBy: row.reopened_by,
                lastRollbackReason: row.last_rollback_reason,
                updatedAt: row.updated_at,
                databaseVersion: row.current_version_number
            }))
        });

    } catch (error) {
        console.error(
            'PostgreSQL report list error:',
            error
        );

        return res.status(500).json({
            error: 'Unable to load saved reports from PostgreSQL'
        });
    }
});

// --------------------------------------------------
// 15. GET REPORT BY HIS ORDER ID
// --------------------------------------------------

app.get('/api/reports/order/:orderId', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                his_order_id,
                patient_id,
                procedure_type,
                report_content,
                report_status,
                current_version_number,
                created_by,
                updated_by,
                reviewed_by,
                finalized_by,
                reopened_at,
                reopened_by,
                last_rollback_reason,
                updated_at
             FROM reports
             WHERE his_order_id = $1
               AND report_status <> 'cancelled'
             ORDER BY created_at DESC
             LIMIT 1`,
            [req.params.orderId]
        );

        if (!result.rows[0]) {
            return res.status(404).json({
                error: 'Saved report not found'
            });
        }

        const row = result.rows[0];

        return res.json({
            report: {
                ...row.report_content,
                _dbReportId: row.id,
                orderId: row.his_order_id,
                patientId: row.patient_id,
                procedure: row.procedure_type,
                status:
                    row.report_status === 'in_review'
                        ? 'marked_for_review'
                        : row.report_status,
                finalized: row.report_status === 'finalized',
                createdBy: row.created_by,
                updatedBy: row.updated_by,
                reviewedBy: row.reviewed_by,
                finalizedBy: row.finalized_by,
                reopenedAt: row.reopened_at,
                reopenedBy: row.reopened_by,
                lastRollbackReason: row.last_rollback_reason,
                updatedAt: row.updated_at,
                databaseVersion: row.current_version_number
            }
        });

    } catch (error) {
        console.error(
            'PostgreSQL report retrieval error:',
            error
        );

        return res.status(500).json({
            error: 'Unable to retrieve report from PostgreSQL'
        });
    }
});

// --------------------------------------------------
// 16. SAVE / UPDATE REPORT
// --------------------------------------------------


app.post('/api/reports/draft', async (req, res) => {
    try {
        const user = req.user;

        if (!user) {
            return res.status(401).json({
                error: 'Authentication required.'
            });
        }

        const report = req.body?.report;

        if (!report) {
            return res.status(400).json({
                error: 'Report data is required.'
            });
        }

        const userRoles = Array.isArray(user.roles)
            ? user.roles.map((role) => String(role).trim().toLowerCase())
            : [];

        const isFinalized =
            report.finalized === true ||
            String(report.status || '').toLowerCase() === 'finalized';

        // Only doctors can finalize reports.
        if (
            isFinalized &&
            !userRoles.includes('doctor')
        ) {
            return res.status(403).json({
                error: 'Only doctors can finalize reports.'
            });
        }

        const result = await persistReport(
            report,
            user.id
        );

        return res.status(200).json({
            ok: true,
            user: {
                employeeId: user.employeeId,
                roles: userRoles
            },
            ...result
        });

    } catch (error) {
        console.error('PostgreSQL report save error:', error);

        return res.status(error.status || 500).json({
            error: error.message || 'Unable to save report'
        });
    }
});


// --------------------------------------------------
// 16b. EXPLICIT REVIEWER ACTION
// Populates reviewed_by only when a reviewer explicitly reviews.
// --------------------------------------------------

app.post('/api/reports/:reportId/review', allowRoles('reviewer', 'doctor'), async (req, res) => {
    const { reportId } = req.params;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const existingResult = await client.query(
            `SELECT id, his_order_id, report_status, current_version_number
             FROM reports
             WHERE id = $1
               AND report_status <> 'cancelled'
             LIMIT 1
             FOR UPDATE`,
            [reportId]
        );

        const existing = existingResult.rows[0];

        if (!existing) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Report not found.' });
        }

        if (existing.report_status === 'finalized') {
            await client.query('ROLLBACK');
            return res.status(409).json({ error: 'Cannot review an already finalized report.' });
        }

        await client.query(
            `UPDATE reports
             SET reviewed_by = $2::uuid,
                 updated_by = $2::uuid,
                 updated_at = NOW()
             WHERE id = $1`,
            [reportId, req.user.id]
        );

        await client.query(
            `INSERT INTO audit_logs (user_id, report_id, action, details)
             VALUES ($1, $2, 'report_reviewed', $3::jsonb)`,
            [
                req.user.id,
                reportId,
                JSON.stringify({
                    hisOrderId: existing.his_order_id,
                    versionNumber: existing.current_version_number,
                    reviewerEmployeeId: req.user.employeeId
                })
            ]
        );

        await client.query('COMMIT');

        return res.json({
            ok: true,
            id: reportId,
            reviewedBy: req.user.id
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Report review error:', error);
        return res.status(500).json({ error: 'Unable to record report review.' });
    } finally {
        client.release();
    }
});

// --------------------------------------------------
// 16c. ADMIN / DEV-ONLY FINALIZED REPORT ROLLBACK
// Preserves all finalized versions and audit history.
// Reopens report to 'draft' so a doctor can edit & re-finalize.
// --------------------------------------------------

app.post('/api/reports/:reportId/rollback', allowRoles('administrator'), async (req, res) => {
    const { reportId } = req.params;
    const reason = String(req.body?.reason || '').trim();

    if (!reason) {
        return res.status(400).json({
            error: 'A rollback reason is required to reopen a finalized report.'
        });
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const existingResult = await client.query(
            `SELECT
                id,
                his_order_id,
                patient_id,
                procedure_type,
                report_content,
                report_status,
                current_version_number,
                finalized_by,
                finalized_at
             FROM reports
             WHERE id = $1
               AND report_status <> 'cancelled'
             LIMIT 1
             FOR UPDATE`,
            [reportId]
        );

        const existing = existingResult.rows[0];

        if (!existing) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Report not found.' });
        }

        await client.query(
            'SELECT pg_advisory_xact_lock(hashtext($1))',
            [String(existing.his_order_id)]
        );

        if (existing.report_status !== 'finalized') {
            await client.query('ROLLBACK');
            return res.status(409).json({
                error: 'Only finalized reports can be rolled back.'
            });
        }

        const previousVersion = Number(existing.current_version_number);
        const newVersion = previousVersion + 1;
        const reopenedAt = new Date().toISOString();

        const reopenedContent = {
            ...(existing.report_content || {}),
            status: 'draft',
            finalized: false,
            reopenedFromFinalized: true,
            lastRollbackReason: reason,
            lastRollbackAt: reopenedAt,
            lastRollbackBy: req.user.employeeId,
            updatedAt: reopenedAt
        };

        // Preserve finalized_by / finalized_at until a doctor re-finalizes
        await client.query(
            `UPDATE reports
             SET report_content = $2::jsonb,
                 report_status = 'draft',
                 current_version_number = $3,
                 updated_by = $4::uuid,
                 updated_at = NOW(),
                 reopened_at = NOW(),
                 reopened_by = $4::uuid,
                 last_rollback_reason = $5
             WHERE id = $1`,
            [
                reportId,
                JSON.stringify(reopenedContent),
                newVersion,
                req.user.id,
                reason
            ]
        );

        // Append a new report version so original finalized version is preserved intact
        await client.query(
            `INSERT INTO report_versions
                (report_id, version_number, report_content, changed_by, change_reason)
             VALUES ($1, $2, $3::jsonb, $4, $5)`,
            [
                reportId,
                newVersion,
                JSON.stringify(reopenedContent),
                req.user.id,
                `Rollback from finalized (v${previousVersion}): ${reason}`
            ]
        );

        await client.query(
            `INSERT INTO audit_logs
                (user_id, report_id, action, details)
             VALUES ($1, $2, 'report_rollback', $3::jsonb)`,
            [
                req.user.id,
                reportId,
                JSON.stringify({
                    hisOrderId: existing.his_order_id,
                    previousStatus: 'finalized',
                    newStatus: 'draft',
                    previousVersion,
                    newVersion,
                    previousFinalizedBy: existing.finalized_by,
                    previousFinalizedAt: existing.finalized_at,
                    reason,
                    rollbackByEmployeeId: req.user.employeeId,
                    rollbackByRoles: req.user.roles
                })
            ]
        );

        await client.query('COMMIT');

        return res.status(200).json({
            ok: true,
            id: reportId,
            versionNumber: newVersion,
            reportStatus: 'draft',
            report: {
                ...reopenedContent,
                _dbReportId: reportId,
                orderId: existing.his_order_id,
                patientId: existing.patient_id,
                procedure: existing.procedure_type,
                reopenedAt,
                reopenedBy: req.user.id,
                lastRollbackReason: reason,
                databaseVersion: newVersion
            }
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Report rollback error:', error);
        return res.status(error.status || 500).json({
            error: error.message || 'Unable to roll back finalized report.'
        });
    } finally {
        client.release();
    }
});

// --------------------------------------------------
// 16d. REPORT AUDIT & VERSION HISTORY
// --------------------------------------------------

app.get('/api/reports/:reportId/audit', async (req, res) => {
    const { reportId } = req.params;
    try {
        const [versions, logs] = await Promise.all([
            pool.query(
                `SELECT rv.version_number, rv.change_reason, rv.created_at,
                        u.employee_id AS changed_by_employee_id, u.full_name AS changed_by_name
                 FROM report_versions rv
                 LEFT JOIN users u ON u.id = rv.changed_by
                 WHERE rv.report_id = $1
                 ORDER BY rv.version_number DESC`,
                [reportId]
            ),
            pool.query(
                `SELECT al.action, al.details, al.created_at,
                        u.employee_id AS actor_employee_id, u.full_name AS actor_name
                 FROM audit_logs al
                 LEFT JOIN users u ON u.id = al.user_id
                 WHERE al.report_id = $1
                 ORDER BY al.created_at DESC`,
                [reportId]
            )
        ]);

        return res.json({
            ok: true,
            versions: versions.rows,
            auditLogs: logs.rows
        });
    } catch (error) {
        console.error('Report audit retrieval error:', error);
        return res.status(500).json({ error: 'Unable to retrieve report audit history.' });
    }
});

// --------------------------------------------------
// 17. SERVE BUILT FRONTEND
// --------------------------------------------------

const distDir = path.join(__dirname, '..', 'dist');

if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));

    app.get(/^(?!\/api).*/, (req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
    });
}

// --------------------------------------------------
// 18. SERVER START
// --------------------------------------------------

async function startServer() {
    try {
        // Verify PostgreSQL connectivity before starting.
        const dbResult = await pool.query(`
            SELECT current_database() AS database,
                   current_user AS database_user
        `);

        console.log('PostgreSQL connected successfully.');
        console.log('Database:', dbResult.rows[0].database);
        console.log('Database user:', dbResult.rows[0].database_user);

        // Development data must never be initialized automatically
        // in production.
        if (!IS_PRODUCTION && process.env.INIT_DEMO_DATA === 'true') {
            await ensureDevelopmentRecords();

            console.log(
                'Development user and report templates initialized.'
            );
        }

    } catch (error) {
        console.error(
            'Server initialization failed:',
            error.message
        );

        process.exit(1);
    }

    // Mount the whole app under BASE_PATH (e.g. /endocare/api/..., /endocare/assets/...)
    const root = express();
    root.use(BASE_PATH, app);
    root.get('/', (req, res) => res.redirect(BASE_PATH + '/'));

    const server = root.listen(PORT, HOST, () => {
        console.log('----------------------------------------');
        console.log('ENDOCARE backend started');
        console.log(`Server: http://${HOST}:${PORT}${BASE_PATH}/`);
        console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`MetaFLO configured: ${configured()}`);
        console.log('PostgreSQL: Connected');
        console.log('----------------------------------------');
    });

    // Graceful shutdown
    const shutdown = () => {
        console.log('Shutting down ENDOCARE server...');

        server.close(async () => {
            try {
                await pool.end();

                console.log('PostgreSQL connection pool closed.');
                process.exit(0);

            } catch (error) {
                console.error('Shutdown error:', error);
                process.exit(1);
            }
        });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}

startServer();
