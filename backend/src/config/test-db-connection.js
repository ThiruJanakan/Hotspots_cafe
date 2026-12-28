const mysql = require('mysql2/promise');
const { Client } = require('pg');
const { getDbClient, buildDbConfig, buildPostgresConfig } = require('./dbConfig');

async function testConnection() {
  const dialect = getDbClient();
  console.log('Testing connection with client:', dialect);

  try {
    if (dialect === 'postgres') {
      const pgConfig = buildPostgresConfig();
      console.log('Host:', pgConfig.host);
      console.log('Port:', pgConfig.port);
      console.log('User:', pgConfig.user);
      console.log('Database:', pgConfig.database);
      console.log('SSL:', Boolean(pgConfig.ssl));

      const client = new Client(pgConfig);
      await client.connect();
      await client.query('SELECT 1');
      console.log('✅ Supabase/PostgreSQL connection successful!');
      await client.end();
      return;
    }

    const dbConfig = buildDbConfig({ pooled: false });
    console.log('Host:', dbConfig.host);
    console.log('Port:', dbConfig.port);
    console.log('User:', dbConfig.user);
    console.log('Database:', dbConfig.database);
    console.log('SSL:', Boolean(dbConfig.ssl));

    const connection = await mysql.createConnection(dbConfig);
    await connection.query('SELECT 1');
    console.log('✅ MySQL connection successful!');
    await connection.end();
  } catch (error) {
    console.error('❌ Connection failed:');
    console.error(error.code || '', error.message);
    if (error.code === 'ER_BAD_DB_ERROR' || error.code === '3D000') {
      console.log('\nTIP: Configured database does not exist. Check DB_NAME or DATABASE_URL.');
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR' || error.code === '28P01') {
      console.log('\nTIP: Access denied. Verify database username and password.');
    } else if (error.code === 'ENETUNREACH') {
      console.log('\nTIP: IPv6 unreachable. Use the Supabase Session or Transaction Pooler URI.');
    }
  }
}

testConnection();
