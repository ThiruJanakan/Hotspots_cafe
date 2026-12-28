const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

async function testConnection() {
    console.log('Testing connection with:');
    console.log('Host:', process.env.DB_HOST);
    console.log('User:', process.env.DB_USER);
    console.log('Database:', process.env.DB_NAME);

    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME
        });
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
