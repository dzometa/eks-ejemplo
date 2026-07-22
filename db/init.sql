-- Esquema de la base de datos "appcapa" para PostgreSQL en el EC2.
-- Ejecutar en el servidor con:
--   psql -U appuser -d appcapa -f init.sql
-- (o pegarlo dentro de psql). El usuario admin se crea mejor con
-- `npm run init-db` porque hashea la contraseña con bcrypt.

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

CREATE INDEX IF NOT EXISTS idx_clientes_creado_en ON clientes (creado_en DESC);
