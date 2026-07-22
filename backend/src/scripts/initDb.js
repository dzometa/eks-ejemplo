'use strict';

// Crea las tablas y siembra el usuario admin inicial.
// Uso: npm run init-db   (lee las variables de entorno / .env)
require('dotenv').config();

const bcrypt = require('bcryptjs');
const { pool } = require('../db');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clientes (
  id         SERIAL PRIMARY KEY,
  nombre     VARCHAR(255) NOT NULL,
  email      VARCHAR(255) NOT NULL UNIQUE,
  telefono   VARCHAR(50),
  empresa    VARCHAR(255),
  creado_por INTEGER REFERENCES usuarios(id),
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

// Espera a que la BD acepte conexiones (útil en local, donde minikube->host
// puede tardar). Reintenta varias veces antes de rendirse.
async function esperarBd(intentos = 10, esperaMs = 3000) {
  for (let i = 1; i <= intentos; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      console.log(`BD no lista (intento ${i}/${intentos}): ${err.message}`);
      if (i === intentos) throw err;
      await new Promise((r) => setTimeout(r, esperaMs));
    }
  }
}

async function main() {
  console.log('Esperando a la base de datos...');
  await esperarBd();

  console.log('Creando esquema...');
  await pool.query(SCHEMA);

  const email = (process.env.ADMIN_EMAIL || 'admin@appcapa.com').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'Admin123!';
  const hash = await bcrypt.hash(password, 10);

  // Inserta el admin solo si no existe (no pisa la password si ya está).
  await pool.query(
    `INSERT INTO usuarios (email, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (email) DO NOTHING`,
    [email, hash]
  );

  console.log(`Esquema listo. Usuario admin: ${email}`);
  await pool.end();
}

main().catch((err) => {
  console.error('Error inicializando la BD:', err.message);
  process.exit(1);
});
