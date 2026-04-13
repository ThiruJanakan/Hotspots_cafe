const mysql = require('mysql2/promise');
require('dotenv').config();

async function clearOrders() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'mr_shakers',
        port: process.env.DB_PORT || 3306
    });

    console.log('--- Clearing Orders and Order Items ---');

    try {
        // Start transaction
        await connection.beginTransaction();

        // 1. Clear order_items (Foreign Key dependency)
        await connection.execute('DELETE FROM order_items');
        console.log('✓ order_items cleared');

        // 2. Clear orders
        await connection.execute('DELETE FROM orders');
        console.log('✓ orders cleared');

        // Optional: Reset AI counters
        await connection.execute('ALTER TABLE order_items AUTO_INCREMENT = 1');
        await connection.execute('ALTER TABLE orders AUTO_INCREMENT = 1');
        console.log('✓ ID counters reset');

        await connection.commit();
        console.log('\n--- Status: SUCCESS ---');
    } catch (error) {
        await connection.rollback();
        console.log('\n--- Status: FAILED ---');
        console.error(error);
    } finally {
        await connection.end();
    }
}

clearOrders();
