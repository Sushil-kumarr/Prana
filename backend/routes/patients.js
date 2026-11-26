const express = require('express');
const router = express.Router();
const { getDb } = require('../database');
const { authenticateToken } = require('../middleware/auth');

// All patient routes require authentication
router.use(authenticateToken);

// GET /api/patients - List all patients (search by name)
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { search } = req.query;

    let patients;
    if (search) {
      patients = db.prepare(`
        SELECT p.*, COUNT(v.id) as visit_count
        FROM patients p
        LEFT JOIN visits v ON p.id = v.patient_id
        WHERE p.name LIKE ? OR p.phone LIKE ?
        GROUP BY p.id
        ORDER BY p.created_at DESC
      `).all(`%${search}%`, `%${search}%`);
    } else {
      patients = db.prepare(`
        SELECT p.*, COUNT(v.id) as visit_count
        FROM patients p
        LEFT JOIN visits v ON p.id = v.patient_id
        GROUP BY p.id
        ORDER BY p.created_at DESC
      `).all();
    }

    res.json(patients);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/patients/:id - Get patient details with visit history
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);

    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const visits = db.prepare(`
      SELECT v.*, u.full_name as doctor_name
      FROM visits v
      LEFT JOIN users u ON v.doctor_id = u.id
      WHERE v.patient_id = ?
      ORDER BY v.visit_date DESC
    `).all(req.params.id);

    res.json({ ...patient, visits });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// POST /api/patients - Create new patient
router.post('/', (req, res) => {
  try {
    const { name, age, gender, phone, address, bp, sugar } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Patient name is required.' });
    }

    const db = getDb();
    const result = db.prepare(
      'INSERT INTO patients (name, age, gender, phone, address, bp, sugar) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(name, age || null, gender || null, phone || null, address || null, bp || null, sugar || null);

    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(patient);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// PUT /api/patients/:id - Update patient details
router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);

    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const { name, age, gender, phone, address, bp, sugar } = req.body;

    db.prepare(`
      UPDATE patients SET
        name = COALESCE(?, name),
        age = COALESCE(?, age),
        gender = COALESCE(?, gender),
        phone = COALESCE(?, phone),
        address = COALESCE(?, address),
        bp = COALESCE(?, bp),
        sugar = COALESCE(?, sugar)
      WHERE id = ?
    `).run(
      name || null, age || null, gender || null,
      phone || null, address || null, bp || null, sugar || null,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/patients/:id/history - Get full medical history with prescriptions
router.get('/:id/history', (req, res) => {
  try {
    const db = getDb();
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);

    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const visits = db.prepare(`
      SELECT v.*, u.full_name as doctor_name
      FROM visits v
      LEFT JOIN users u ON v.doctor_id = u.id
      WHERE v.patient_id = ?
      ORDER BY v.visit_date DESC
    `).all(req.params.id);

    // For each visit, get prescriptions and their items
    const visitsWithPrescriptions = visits.map(visit => {
      const prescriptions = db.prepare(`
        SELECT p.*
        FROM prescriptions p
        WHERE p.visit_id = ?
        ORDER BY p.created_at DESC
      `).all(visit.id);

      const prescriptionsWithItems = prescriptions.map(prescription => {
        const items = db.prepare(`
          SELECT pi.*, m.brand_name, m.chemical_name, m.type as med_type, m.mrp
          FROM prescription_items pi
          LEFT JOIN medications m ON pi.medication_id = m.id
          WHERE pi.prescription_id = ?
        `).all(prescription.id);
        return { ...prescription, items };
      });

      return { ...visit, prescriptions: prescriptionsWithItems };
    });

    res.json({ ...patient, visits: visitsWithPrescriptions });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

module.exports = router;
