
import { testDBConnection, pool } from "./config/db.js";

async function runTest() {
    try {
        await testDBConnection();
    } finally {
        await pool.end();
    }
}

runTest();
