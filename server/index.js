
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();

app.use(cors());
app.use(express.json({ limit: '12mb' }));

// --------------------------------------------------
// 1. DEMO DATA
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
// 2. CONFIGURATION
// --------------------------------------------------

const configured = () => {
    return Boolean(
        process.env.METAFLO_BASE_URL &&
        process.env.METAFLO_API_KEY &&
        process.env.METAFLO_API_SECRET &&
        !process.env.METAFLO_BASE_URL.includes('YOUR-AMRITA')
    );
};

// --------------------------------------------------
// 3. NORMALIZE METAFLO ORDER DATA
// --------------------------------------------------

const normalizeOrder = (o) => ({
    orderId: o.orderId ?? o.order_id ?? o.name ?? o.id ?? '',
    patientId: o.patientId ?? o.patient_id ?? o.mrd_number ?? o.mrd_no ?? o.mrn ?? '',
    patientName: o.patientName ?? o.patient_name ?? o.patient?.name ?? '',
    age: o.age ?? o.patient_age ?? '',
    gender: o.gender ?? o.patient_gender ?? '',
    department: o.department ?? o.department_name ?? o.dept ?? 'Gastroenterology and Hepatology',
    orderedBy: o.orderedBy ?? o.ordered_by_name ?? o.ordered_by ?? o.referring_doctor ?? o.practitioner_name ?? '',
    orderedById: o.orderedById ?? o.ordered_by_id ?? o.doctor_id ?? '',
    orderDateTime: o.orderDateTime ?? o.order_datetime ?? o.order_date ?? o.creation ?? '',
    procedure: o.procedure ?? o.procedure_name ?? o.service_name ?? 'UGI Endoscopy',
    status: o.status ?? o.order_status ?? 'Pending',
    indication: o.indication ?? o.reason ?? ''
});

// --------------------------------------------------
// 4. METAFLO API REQUEST
// Frappe token authentication
// --------------------------------------------------

async function metaflo(path) {
    const apiKey = process.env.METAFLO_API_KEY;
    const apiSecret = process.env.METAFLO_API_SECRET;

    if (!apiKey || !apiSecret) {
        throw new Error('MetaFLO API Key or API Secret is missing');
    }

    const baseUrl = process.env.METAFLO_BASE_URL;

    if (!baseUrl) {
        throw new Error('METAFLO_BASE_URL is missing');
    }

    const url = new URL(path, baseUrl);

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
// 5. EXTRACT FRAPPE RESPONSE
// Supports message.data, message.data.orders,
// message.data array and other common formats.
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

    const result = candidates.find(Array.isArray);

    return result || [];
}


// --------------------------------------------------
// 6. HEALTH CHECK
// --------------------------------------------------

app.get('/api/health', (req, res) => {
    res.json({
        ok: true,
        source: configured() ? 'metaflo' : 'demo',
        metafloConfigured: configured(),
        authentication: configured() ? 'Frappe token authentication' : 'Not configured'
    });
});

// --------------------------------------------------
// 7. FILTER AND SORT ORDERS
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
// 8. GET ORDERS API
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

    // Demo mode
    if (!configured()) {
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

        const path = new URL(endpoint, 'http://local');

        if (fromDate) {
            path.searchParams.set('from_date', fromDate);
        }

        if (toDate) {
            path.searchParams.set('to_date', toDate);
        }

        path.searchParams.set('limit', '150');

        const response = await metaflo(
            path.pathname + path.search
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
// 9. GET PATIENT API
// --------------------------------------------------

app.get('/api/patients/:id', async (req, res) => {
    const patientId = req.params.id;

    if (!configured()) {
        const patient = demoOrders.find(
            (o) => o.patientId === patientId
        );

        return patient
            ? res.json({
                source: 'demo',
                patient
            })
            : res.status(404).json({
                error: 'Patient not found'
            });
    }

    try {
        const endpoint =
            process.env.METAFLO_PATIENT_PATH ||
            '/api/method/get_patient_details';

        const path = new URL(endpoint, 'http://local');

        path.searchParams.set('patient_id', patientId);

        const response = await metaflo(
            path.pathname + path.search
        );

        return res.json({
            source: 'metaflo',
            patient: response?.message?.data ?? response?.message ?? response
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
// 9b. SERVE BUILT FRONTEND (production: run `npm run build` first)
// --------------------------------------------------

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

// --------------------------------------------------
// 10. SERVER START
// --------------------------------------------------

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
    console.log('----------------------------------------');
    console.log('ENDOCARE backend started');
    console.log(`Server: http://localhost:${PORT}`);
    console.log(`MetaFLO configured: ${configured()}`);
    console.log('----------------------------------------');
});
