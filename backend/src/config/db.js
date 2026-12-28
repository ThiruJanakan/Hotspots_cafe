const mysql = require('mysql2/promise');
const { buildDbConfig } = require('./dbConfig');

const pool = mysql.createPool(buildDbConfig({ pooled: true }));

module.exports = pool;
