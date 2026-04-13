const fs = require('fs');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function reseed() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  try {
    const sql = fs.readFileSync('c:/Users/Janagan/Desktop/Mr.Shakers/backend/db/database_schema.sql', 'utf8');
    console.log('Resetting and Reseeding Database...');
    await connection.query(sql);
    console.log('SUCCESS: Database overhauled with 13 products and 4 categories.');
  } catch (err) {
    console.error('ERROR during migration:', err.message);
  } finally {
    await connection.end();
  }
}

reseed();
