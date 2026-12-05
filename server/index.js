
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: '12mb' }));

// Synthetic demonstration records only.
// These are NOT real patients or HIS records.

const demoOrders = [
    {
        orderId: 'ENDO-2026-001',
        patientId: 'DEMO-10245',
        patientName: 'Aarav Mehta',
        age: 46,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-05T09:10:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Dyspepsia'
    },
    {
        orderId: 'ENDO-2026-002',
        patientId: 'DEMO-10246',
        patientName: 'Isha Kapoor',
        age: 52,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. S. Nair',
        orderDateTime: '2026-12-05T09:25:00',
        procedure: 'Colonoscopy',
        status: 'Pending',
        indication: 'Altered bowel habits'
    },
    {
        orderId: 'ENDO-2026-003',
        patientId: 'DEMO-10247',
        patientName: 'Kabir Rao',
        age: 38,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-05T09:40:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Under review',
        indication: 'Recurrent abdominal discomfort'
    },
    {
        orderId: 'ENDO-2026-004',
        patientId: 'DEMO-10248',
        patientName: 'Ananya Das',
        age: 61,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. P. Iyer',
        orderDateTime: '2026-12-05T09:55:00',
        procedure: 'Colonoscopy',
        status: 'Pending',
        indication: 'Screening'
    },
    {
        orderId: 'ENDO-2026-005',
        patientId: 'DEMO-10249',
        patientName: 'Vivaan Khanna',
        age: 44,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. S. Nair',
        orderDateTime: '2026-12-05T10:10:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Draft',
        indication: 'Persistent reflux symptoms'
    },
    {
        orderId: 'ENDO-2026-006',
        patientId: 'DEMO-10250',
        patientName: 'Meera Joshi',
        age: 57,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. P. Iyer',
        orderDateTime: '2026-12-05T10:25:00',
        procedure: 'Colonoscopy',
        status: 'Pending',
        indication: 'Change in bowel pattern'
    },
    {
        orderId: 'ENDO-2026-007',
        patientId: 'DEMO-10251',
        patientName: 'Aditya Sen',
        age: 33,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-05T10:40:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Upper abdominal pain'
    },
    {
        orderId: 'ENDO-2026-008',
        patientId: 'DEMO-10252',
        patientName: 'Diya Malhotra',
        age: 49,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. S. Nair',
        orderDateTime: '2026-12-05T10:55:00',
        procedure: 'Colonoscopy',
        status: 'Completed',
        indication: 'Follow-up evaluation'
    },
    {
        orderId: 'ENDO-2026-009',
        patientId: 'DEMO-10253',
        patientName: 'Reyansh Bhatia',
        age: 41,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. P. Iyer',
        orderDateTime: '2026-12-04T09:15:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Difficulty swallowing'
    },
    {
        orderId: 'ENDO-2026-010',
        patientId: 'DEMO-10254',
        patientName: 'Sara Thomas',
        age: 36,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-04T09:35:00',
        procedure: 'Colonoscopy',
        status: 'Draft saved',
        indication: 'Rectal bleeding evaluation'
    },
    {
        orderId: 'ENDO-2026-011',
        patientId: 'DEMO-10255',
        patientName: 'Arjun Pillai',
        age: 63,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. S. Nair',
        orderDateTime: '2026-12-04T10:00:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Anaemia evaluation'
    },
    {
        orderId: 'ENDO-2026-012',
        patientId: 'DEMO-10256',
        patientName: 'Nisha Verma',
        age: 54,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. P. Iyer',
        orderDateTime: '2026-12-04T10:20:00',
        procedure: 'Colonoscopy',
        status: 'Under review',
        indication: 'Screening'
    },
    {
        orderId: 'ENDO-2026-013',
        patientId: 'DEMO-10257',
        patientName: 'Rohan Sethi',
        age: 29,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-04T11:05:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Persistent nausea'
    },
    {
        orderId: 'ENDO-2026-014',
        patientId: 'DEMO-10258',
        patientName: 'Aditi Roy',
        age: 67,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. S. Nair',
        orderDateTime: '2026-12-03T09:05:00',
        procedure: 'Colonoscopy',
        status: 'Pending',
        indication: 'Follow-up screening'
    },
    {
        orderId: 'ENDO-2026-015',
        patientId: 'DEMO-10259',
        patientName: 'Ishaan Gupta',
        age: 47,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. P. Iyer',
        orderDateTime: '2026-12-03T09:30:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Completed',
        indication: 'Reflux symptoms'
    },
    {
        orderId: 'ENDO-2026-016',
        patientId: 'DEMO-10260',
        patientName: 'Kavya Nair',
        age: 42,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-03T10:15:00',
        procedure: 'Colonoscopy',
        status: 'Pending',
        indication: 'Change in bowel habits'
    },
    {
        orderId: 'ENDO-2026-017',
        patientId: 'DEMO-10261',
        patientName: 'Dev Sharma',
        age: 58,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. S. Nair',
        orderDateTime: '2026-12-02T09:20:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Upper abdominal discomfort'
    },
    {
        orderId: 'ENDO-2026-018',
        patientId: 'DEMO-10262',
        patientName: 'Tara Mukherjee',
        age: 51,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. P. Iyer',
        orderDateTime: '2026-12-02T10:05:00',
        procedure: 'Colonoscopy',
        status: 'Draft',
        indication: 'Screening'
    },
    {
        orderId: 'ENDO-2026-019',
        patientId: 'DEMO-10263',
        patientName: 'Neil Dutta',
        age: 39,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-02T10:45:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Dyspepsia'
    },
    {
        orderId: 'ENDO-2026-020',
        patientId: 'DEMO-10264',
        patientName: 'Myra Chawla',
        age: 60,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. S. Nair',
        orderDateTime: '2026-12-02T11:15:00',
        procedure: 'Colonoscopy',
        status: 'Completed',
        indication: 'Follow-up evaluation'
    }
];

const configured = () =>
    Boolean(
        process.env.METAFLO_BASE_URL &&
        !process.env.METAFLO_BASE_URL.includes('YOUR-AMRITA')
    );

const normalizeOrder = (o) => ({
    orderId: o.orderId ?? o.order_id ?? o.name ?? o.id ?? '',
    patientId: o.patientId ?? o.patient_id ?? o.mrd_no ?? o.mrn ?? '',
    patientName: o.patientName ?? o.patient_name ?? o.patient?.name ?? '',
    age: o.age ?? o.patient_age ?? '',
    gender: o.gender ?? o.patient_gender ?? '',
    department:
        o.department ??
        o.department_name ??
        o.dept ??
        'Gastroenterology and Hepatology',
    orderedBy:
        o.orderedBy ??
        o.ordered_by ??
        o.referring_doctor ??
        o.practitioner_name ??
        '',
    orderDateTime:
        o.orderDateTime ??
        o.order_datetime ??
        o.order_date ??
        o.creation ??
        '',
    procedure:
        o.procedure ??
        o.procedure_name ??
        o.service_name ??
        'Upper GI Endoscopy',
    status: o.status ?? 'Pending',
    indication: o.indication ?? o.reason ?? ''
});

async function metaflo(path) {
    const headers = { Accept: 'application/json' };

    if (process.env.METAFLO_API_TOKEN) {
        headers[
            process.env.METAFLO_AUTH_HEADER || 'Authorization'
        ] = `${process.env.METAFLO_AUTH_SCHEME || 'Bearer'} ${process.env.METAFLO_API_TOKEN
            }`;
    }

    const res = await fetch(
        new URL(path, process.env.METAFLO_BASE_URL),
        { headers }
    );

    if (!res.ok) {
        throw new Error(`Metaflo returned ${res.status}`);
    }

    return res.json();
}

app.get('/api/health', (req, res) => {
    res.json({
        ok: true,
        source: configured() ? 'metaflo' : 'demo',
        metafloConfigured: configured()
    });
});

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
        const path = new URL(
            process.env.METAFLO_ORDERS_PATH ||
            '/api/endoscopy/orders',
            'http://local'
        );

        if (fromDate) {
            path.searchParams.set('from_date', fromDate);
        }

        if (toDate) {
            path.searchParams.set('to_date', toDate);
        }

        const data = await metaflo(path.pathname + path.search);

        const orders = (
            Array.isArray(data)
                ? data
                : (
                    data.orders ||
                    data.data ||
                    data.message?.data ||
                    []
                )
        ).map(normalizeOrder);

        res.json({
            source: 'metaflo',
            orders: filterAndSortOrders(
                orders,
                fromDate,
                toDate
            )
        });
    } catch (e) {
        res.status(502).json({
            error: e.message,
            source: 'metaflo'
        });
    }
});

app.get('/api/patients/:id', async (req, res) => {
    if (!configured()) {
        const p = demoOrders.find(
            (x) => x.patientId === req.params.id
        );

        return p
            ? res.json({ patient: p, source: 'demo' })
            : res.status(404).json({
                error: 'Patient not found'
            });
    }

    try {
        const path = (
            process.env.METAFLO_PATIENT_PATH ||
            '/api/patients/{id}'
        ).replace(
            '{id}',
            encodeURIComponent(req.params.id)
        );

        res.json({
            patient: await metaflo(path),
            source: 'metaflo'
        });
    } catch (e) {
        res.status(502).json({
            error: e.message
        });
    }
});

app.listen(process.env.PORT || 4000, () => {
    console.log(
        `ENDOCARE API running on http://localhost:${process.env.PORT || 4000
        }`
    );
});
