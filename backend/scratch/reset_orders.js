const db = require('../src/config/db');

async function resetOrders() {
    let connection;
    try {
        connection = await db.getConnection();
        console.log('Resetting orders database...');
        
        await connection.execute('SET FOREIGN_KEY_CHECKS = 0');
        
        console.log('Truncating order_items table...');
        await connection.execute('TRUNCATE TABLE order_items');
        
        console.log('Truncating orders table...');
        await connection.execute('TRUNCATE TABLE orders');
        
        await connection.execute('SET FOREIGN_KEY_CHECKS = 1');
        
        console.log('Orders database reset successfully. Next order ID will start at 1.');
        process.exit(0);
    } catch (error) {
        console.error('Failed to reset orders:', error);
        if (connection) await connection.execute('SET FOREIGN_KEY_CHECKS = 1');
        process.exit(1);
    } finally {
        if (connection) connection.release();
    }
}

resetOrders();
