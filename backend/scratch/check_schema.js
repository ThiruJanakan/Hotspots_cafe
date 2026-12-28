const db = require('../src/config/db');

async function checkSchema() {
    try {
        console.log('Checking orders table schema...');
        const [rows] = await db.execute('SHOW COLUMNS FROM orders');
        console.table(rows);
        process.exit(0);
    } catch (error) {
        console.error('Failed to check schema:', error);
        process.exit(1);
    }
}

checkSchema();
