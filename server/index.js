
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: '12mb' }));

// ==================================================
// 1. MOCK DATABASE
// ==================================================

const demoOrders = [
    {
        orderId: 'ENDO-2026-001',
        patientId: 'HSP-10245',
        patientName: 'Aarav Mehta',
        age: 46,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-03T10:30:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Abdominal discomfort'
    },
    {
        orderId: 'ENDO-2026-002',
        patientId: 'HSP-10246',
        patientName: 'Isha Kapoor',
        age: 52,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. S. Nair',
        orderDateTime: '2026-12-03T10:45:00',
        procedure: 'Colonoscopy',
        status: 'Draft saved',
        indication: 'Altered bowel habits'
    },
    {
        orderId: 'ENDO-2026-003',
        patientId: 'HSP-10247',
        patientName: 'Kabir Rao',
        age: 38,
        gender: 'Male',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. R. Menon',
        orderDateTime: '2026-12-03T11:00:00',
        procedure: 'Upper GI Endoscopy',
        status: 'Pending',
        indication: 'Dyspepsia'
    },
    {
        orderId: 'ENDO-2026-004',
        patientId: 'HSP-10248',
        patientName: 'Ananya Das',
        age: 61,
        gender: 'Female',
        department: 'Gastroenterology and Hepatology',
        orderedBy: 'Dr. P. Iyer',
        orderDateTime: '2026-12-03T11:15:00',
        procedure: 'Colonoscopy',
        status: 'Pending',
        indication: 'Screening'
    }
];

// ==================================================
// 2. METAFLO CONFIGURATION
// ==================================================

const isMetaFLOConfigured = () => {
    return Boolean(
        process.env.METAFLO_BASE_URL &&
        process.env.METAFLO_API_TOKEN
    );
};

// ==================================================
// 3. NORMALIZE METAFLO RESPONSE
// ==================================================

const normalizeOrder = (o) => ({
    orderId:
        o.orderId ??
        o.order_id ??
        o.id ??
        '',

    patientId:
        o.patientId ??
        o.patient_id ??
        o.mrd_number ??
        '',

    patientName:
        o.patientName ??
        o.patient_name ??
        o.full_name ??
        '',

    age:
        o.age ??
        o.patient_age ??
        '',

    gender:
        o.gender ??
        o.patient_gender ??
        '',

    department:
        o.department ??
        o.department_name ??
        o.speciality_name ??
        'Gastroenterology and Hepatology',

    orderedBy:
        o.orderedBy ??
        o.ordered_by_name ??
        o.ordered_by ??
        '',

    orderDateTime:
        o.orderDateTime ??
        o.order_datetime ??
        o.ordered_date_time ??
        '',

    procedure:
        o.procedure ??
        o.procedure_name ??
        o.service_name ??
        '',

    status:
        o.status ??
        o.order_status ??
        'Pending',

    indication:
        o.indication ??
        o.reason ??
        ''
});

// ==================================================
// 4. METAFLO API REQUEST
// ==================================================

async function metaflo(path) {

    const headers = {
        Accept: 'application/json'
    };

    if (process.env.METAFLO_API_TOKEN) {
        headers[
            process.env.METAFLO_AUTH_HEADER || 'Authorization'
        ] = `${process.env.METAFLO_AUTH_SCHEME || 'Bearer'
            } ${process.env.METAFLO_API_TOKEN}`;
    }

    const response = await fetch(
        new URL(path, process.env.METAFLO_BASE_URL),
        { headers }
    );

    if (!response.ok) {
        throw new Error(
            `MetaFLO API error: ${response.status}`
        );
    }

    return response.json();
}

// ==================================================
// 5. DATE FILTERING AND NEWEST-FIRST SORTING
// ==================================================

const filterAndSortOrders = (
    orders,
    fromDate,
    toDate
) => {

    return orders
        .filter((order) => {

            const orderDate = String(
                order.orderDateTime || ''
            ).slice(0, 10);

            if (!orderDate) return false;

            const afterStart =
                !fromDate || orderDate >= fromDate;

            const beforeEnd =
                !toDate || orderDate <= toDate;

            return afterStart && beforeEnd;
        })

        .sort((a, b) => {

            return (
                new Date(b.orderDateTime).getTime() -
                new Date(a.orderDateTime).getTime()
            );

        });
};

// ==================================================
// 6. ROOT ROUTE
// ==================================================

app.get('/', (req, res) => {

    res.send(`
    <html>
      <head>
        <title>ENDOCARE API</title>
      </head>

      <body style="font-family: Arial; padding: 30px;">

        <h1>ENDOCARE Backend API</h1>

        <p>Backend server is running successfully.</p>

        <h3>Available API endpoints</h3>

        <ul>
          <li>
            <a href="/api/health">Health Check</a>
          </li>

          <li>
            <a href="/api/orders">Get Orders</a>
          </li>
        </ul>

        <p>Server Port: ${process.env.PORT || 4000}</p>

        <p>Data Source: ${isMetaFLOConfigured() ? 'MetaFLO' : 'Mock Database'
        }</p>

      </body>
    </html>
  `);

});

// ==================================================
// 7. HEALTH CHECK API
// ==================================================

app.get('/api/health', (req, res) => {

    res.json({

        success: true,

        message: 'ENDOCARE backend is running',

        source: isMetaFLOConfigured()
            ? 'metaflo'
            : 'demo',

        metafloConfigured: isMetaFLOConfigured()

    });

});

// ==================================================
// 8. GET ORDERS API
// ==================================================

app.get('/api/orders', async (req, res) => {

    const {
        from_date: fromDate,
        to_date: toDate
    } = req.query;

    // Validate date format

    const validDate = (date) =>
        !date || /^\d{4}-\d{2}-\d{2}$/.test(date);

    if (!validDate(fromDate) || !validDate(toDate)) {

        return res.status(400).json({

            success: false,

            error: 'Dates must use YYYY-MM-DD format'

        });

    }

    if (fromDate && toDate && fromDate > toDate) {

        return res.status(400).json({

            success: false,

            error: 'from_date cannot be later than to_date'

        });

    }

    // ----------------------------------------------
    // MOCK DATABASE MODE
    // ----------------------------------------------

    if (!isMetaFLOConfigured()) {

        const filteredOrders = filterAndSortOrders(
            demoOrders,
            fromDate,
            toDate
        );

        return res.json({

            success: true,

            source: 'demo',

            totalRecords: filteredOrders.length,

            orders: filteredOrders

        });

    }

    // ----------------------------------------------
    // METAFLO API MODE
    // ----------------------------------------------

    try {

        const apiPath =
            process.env.METAFLO_ORDERS_PATH ||
            '/api/method/get_endoscopy_orders';

        const url = new URL(
            apiPath,
            process.env.METAFLO_BASE_URL
        );

        if (fromDate) {
            url.searchParams.set('from_date', fromDate);
        }

        if (toDate) {
            url.searchParams.set('to_date', toDate);
        }

        const data = await metaflo(
            url.pathname + url.search
        );

        const rawOrders = Array.isArray(data)
            ? data
            : (
                data.orders ||
                data.data ||
                data.message?.data ||
                []
            );

        const orders = rawOrders.map(normalizeOrder);

        const filteredOrders = filterAndSortOrders(
            orders,
            fromDate,
            toDate
        );

        return res.json({

            success: true,

            source: 'metaflo',

            totalRecords: filteredOrders.length,

            orders: filteredOrders

        });

    } catch (error) {

        console.error(
            'MetaFLO API Error:',
            error.message
        );

        return res.status(502).json({

            success: false,

            source: 'metaflo',

            error: error.message

        });

    }

});

// ==================================================
// 9. GET PATIENT DETAILS API
// ==================================================

app.get('/api/patients/:id', async (req, res) => {

    const patientId = req.params.id;

    // MOCK DATABASE MODE

    if (!isMetaFLOConfigured()) {

        const patient = demoOrders.find(
            (order) => order.patientId === patientId
        );

        if (!patient) {

            return res.status(404).json({

                success: false,

                error: 'Patient not found'

            });

        }

        return res.json({

            success: true,

            source: 'demo',

            patient

        });

    }

    // METAFLO MODE

    try {

        const patientPath = (
            process.env.METAFLO_PATIENT_PATH ||
            '/api/patients/{id}'
        ).replace(
            '{id}',
            encodeURIComponent(patientId)
        );

        const patient = await metaflo(patientPath);

        return res.json({

            success: true,

            source: 'metaflo',

            patient

        });

    } catch (error) {

        console.error(
            'Patient API Error:',
            error.message
        );

        return res.status(502).json({

            success: false,

            error: error.message

        });

    }

});

// ==================================================
// 10. START BACKEND SERVER
// ==================================================

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {

    console.log('----------------------------------');

    console.log(' ENDOCARE BACKEND STARTED');

    console.log(` http://localhost:${PORT}`);

    console.log(
        ` Data Source: ${isMetaFLOConfigured() ? 'MetaFLO' : 'Mock Database'
        }`
    );

    console.log('----------------------------------');

});
