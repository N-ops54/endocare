
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// --------------------------------------------------
// PostgreSQL CONNECTION
// --------------------------------------------------

if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is missing in .env');
}

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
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
