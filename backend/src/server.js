'use strict';

require('dotenv').config();

const express = require('express');
const cors = require('cors');

const { pool } = require('./db');
const authRoutes = require('./routes/auth');
const clientesRoutes = require('./routes/clientes');

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

app.use(cors());
app.use(express.json());

// El frontend ahora vive en su propio contenedor (nginx). Este servicio es
// únicamente la API. nginx sirve el HTML/CSS/JS y hace de proxy hacia /api.

// --- Health checks ---
// Liveness: la app responde.
app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

// Readiness: además la BD responde.
app.get('/readyz', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ready' });
  } catch (err) {
    res.status(503).json({ status: 'db-unavailable', error: err.message });
  }
});

// --- API ---
app.use('/api/auth', authRoutes);
app.use('/api/clientes', clientesRoutes);

const server = app.listen(PORT, () => {
  console.log(`Servidor escuchando en el puerto ${PORT}`);
});

// Apagado ordenado para que Kubernetes no corte conexiones a medias.
function shutdown(signal) {
  console.log(`${signal} recibido, cerrando servidor...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = app;
