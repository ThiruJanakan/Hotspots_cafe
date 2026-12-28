const mysql = require('mysql2/promise');
const { buildDbConfig } = require('./dbConfig');

async function testConnection() {
    const dbConfig = buildDbConfig({ pooled: false });
    console.log('Testing connection with:');
    console.log('Host:', dbConfig.host);
    console.log('Port:', dbConfig.port);
    console.log('User:', dbConfig.user);
    console.log('Database:', dbConfig.database);
    console.log('SSL:', Boolean(dbConfig.ssl));

    try {
        const connection = await mysql.createConnection(dbConfig);
        console.log('✅ Connection successful!');
        await connection.end();
    } catch (error) {
        console.error('❌ Connection failed:');
        console.error(error.message);
        if (error.code === 'ER_BAD_DB_ERROR') {
            console.log('\nTIP: It seems the database "mr_shakers" does not exist. Please create it using the provided SQL dump.');
        } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
            console.log('\nTIP: Access denied. Please check your MySQL username and password in backend/.env.');
        }
    }
}

testConnection();
