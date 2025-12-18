// src/db.js
const { Pool } = require('pg');

const pool = new Pool({
  host: '10.0.3.191',        // fleetmind-db IP
  port: 5432,
  database: 'fleetmind',
  user: 'postgres',
  password: 'Jkjlknnt4003.', // ČIA TURI BŪTI PAPRASTAS STRING
});

pool.on('error', (err) => {
  console.error('Unexpected PG pool error:', err);
});

module.exports = pool;
