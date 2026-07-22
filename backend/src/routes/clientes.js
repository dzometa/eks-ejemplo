'use strict';

const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Todas las rutas de clientes requieren estar autenticado.
router.use(requireAuth);

// GET /api/clientes  -> lista de clientes (más reciente primero)
router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT id, nombre, email, telefono, empresa, creado_en
       FROM clientes ORDER BY creado_en DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error listando clientes:', err.message);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/clientes  { nombre, email, telefono?, empresa? } -> cliente creado
router.post('/', async (req, res) => {
  const { nombre, email, telefono, empresa } = req.body || {};

  if (!nombre || !email) {
    return res.status(400).json({ error: 'Nombre y email son obligatorios' });
  }

  try {
    const result = await query(
      `INSERT INTO clientes (nombre, email, telefono, empresa, creado_por)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, nombre, email, telefono, empresa, creado_en`,
      [
        nombre.trim(),
        email.toLowerCase().trim(),
        telefono ? telefono.trim() : null,
        empresa ? empresa.trim() : null,
        req.user.id,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    // 23505 = violación de unique (email duplicado)
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Ya existe un cliente con ese email' });
    }
    console.error('Error creando cliente:', err.message);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// DELETE /api/clientes/:id -> elimina un cliente
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await query('DELETE FROM clientes WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    res.json({ ok: true, id: result.rows[0].id });
  } catch (err) {
    console.error('Error eliminando cliente:', err.message);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
