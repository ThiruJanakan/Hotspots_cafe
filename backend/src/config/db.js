const mysql = require('mysql2/promise');
const { getDbClient, buildDbConfig, buildPostgresConfig } = require('./dbConfig');
const { createPgAdapter } = require('./pgAdapter');

const activeClient = getDbClient();

const db =
  activeClient === 'postgres'
    ? createPgAdapter(buildPostgresConfig())
    : mysql.createPool(buildDbConfig({ pooled: true }));

db.dialect = activeClient;

module.exports = db;
