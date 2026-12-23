
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// --------------------------------------------------
// ENVIRONMENT-BASED DATABASE SELECTION
//   NODE_ENV=production  -> DATABASE_URL_PROD (endocare_prod)
//   NODE_ENV=development -> DATABASE_URL_DEV  (endocare_dev)
// Falls back to DATABASE_URL for backwards compatibility.
// --------------------------------------------------

export const ACTIVE_ENV =
    process.env.NODE_ENV === 'production' ? 'production' : 'development';

function resolveConnectionString() {
    if (ACTIVE_ENV === 'production') {
        return process.env.DATABASE_URL_PROD || process.env.DATABASE_URL;
    }

    return process.env.DATABASE_URL_DEV || process.env.DATABASE_URL;
}

const connectionString = resolveConnectionString();

// --------------------------------------------------
// PostgreSQL CONNECTION
// --------------------------------------------------

if (!connectionString) {
    console.error(
        `Missing database connection string for ${ACTIVE_ENV}. ` +
        `Set ${ACTIVE_ENV === 'production' ? 'DATABASE_URL_PROD' : 'DATABASE_URL_DEV'} or DATABASE_URL in .env`
    );
}

export const pool = new Pool({
    connectionString,
    ssl: false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

// --------------------------------------------------
// CONNECTION EVENTS
// --------------------------------------------------

pool.on('connect', () => {
    console.log('PostgreSQL client connected');
});

pool.on('error', (err) => {
    console.error('PostgreSQL pool error:', err.message);
});

// --------------------------------------------------
// TEST DATABASE CONNECTION
// --------------------------------------------------

export async function testDBConnection() {
    try {
        const result = await pool.query(`
            SELECT
                current_database() AS database,
                current_user AS username,
                NOW() AS connected_at
        `);

        console.log('================================');
        console.log('PostgreSQL connection successful!');
        console.log('Database:', result.rows[0].database);
        console.log('User:', result.rows[0].username);
        console.log('Time:', result.rows[0].connected_at);
        console.log('================================');

        return true;

    } catch (error) {
        console.error(
            'PostgreSQL connection failed:',
            error.message
        );

        return false;
    }
}

// --------------------------------------------------
// CLOSE DATABASE CONNECTION
// --------------------------------------------------

export async function closeDBConnection() {
    await pool.end();
    console.log('PostgreSQL connection pool closed');
}
