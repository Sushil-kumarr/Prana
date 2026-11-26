const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb } = require('../database');
const { JWT_SECRET, authenticateToken, authorizeRole } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        full_name: user.full_name
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// POST /api/auth/register
router.post('/register', authenticateToken, authorizeRole('doctor'), (req, res) => {
  try {
    const { username, password, role, full_name } = req.body;

    if (!username || !password || !role) {
      return res.status(400).json({ error: 'Username, password, and role are required.' });
    }

    if (!['doctor', 'pharmacist'].includes(role)) {
      return res.status(400).json({ error: 'Role must be "doctor" or "pharmacist".' });
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return res.status(409).json({ error: 'Username already exists.' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = db.prepare(
      'INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)'
    ).run(username, hashedPassword, role, full_name || null);

    res.status(201).json({
      message: 'User registered successfully.',
      user: { id: result.lastInsertRowid, username, role, full_name }
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

module.exports = router;
