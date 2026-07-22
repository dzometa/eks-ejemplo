'use strict';

const { Pool } = require('pg');

// Pool de conexiones a PostgreSQL (instancia EC2).
// Los valores vienen de variables de entorno: en local desde .env,
// en Kubernetes desde el Secret/ConfigMap montados como env.
const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  // En local (minikube -> host) la conexión al Postgres del host puede ser lenta.
  // Ampliamos el margen para no abortar prematuramente.
  connectionTimeoutMillis: parseInt(process.env.DB_CONNECT_TIMEOUT_MS || '15000', 10),
});

pool.on('error', (err) => {
  console.error('Error inesperado en el pool de PostgreSQL:', err.message);
});

// Helper para lanzar queries: query('SELECT ...', [params])
async function query(text, params) {
  return pool.query(text, params);
}

module.exports = { pool, query };
