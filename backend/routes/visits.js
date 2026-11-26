const express = require('express');
const router = express.Router();
const { getDb } = require('../database');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

// POST /api/visits - Create new visit
router.post('/', (req, res) => {
  try {
    const patient_id = req.body.patient_id || req.body.patientId;
    const { diagnosis, notes } = req.body;

    if (!patient_id) {
      return res.status(400).json({ error: 'Patient ID is required.' });
    }

    const db = getDb();

    // Verify patient exists
    const patient = db.prepare('SELECT id FROM patients WHERE id = ?').get(patient_id);
    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const result = db.prepare(
      'INSERT INTO visits (patient_id, doctor_id, diagnosis, notes) VALUES (?, ?, ?, ?)'
    ).run(patient_id, req.user.id, diagnosis || null, notes || null);

    const visit = db.prepare(`
      SELECT v.*, u.full_name as doctor_name, p.name as patient_name
      FROM visits v
      LEFT JOIN users u ON v.doctor_id = u.id
      LEFT JOIN patients p ON v.patient_id = p.id
      WHERE v.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(visit);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/visits/:id - Get visit details
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const visit = db.prepare(`
      SELECT v.*, u.full_name as doctor_name, p.name as patient_name
      FROM visits v
      LEFT JOIN users u ON v.doctor_id = u.id
      LEFT JOIN patients p ON v.patient_id = p.id
      WHERE v.id = ?
    `).get(req.params.id);

    if (!visit) {
      return res.status(404).json({ error: 'Visit not found.' });
    }

    // Get prescriptions for this visit
    const prescriptions = db.prepare(`
      SELECT * FROM prescriptions WHERE visit_id = ?
    `).all(req.params.id);

    const prescriptionsWithItems = prescriptions.map(prescription => {
      const items = db.prepare(`
        SELECT pi.*, m.brand_name, m.chemical_name, m.type as med_type, m.mrp
        FROM prescription_items pi
        LEFT JOIN medications m ON pi.medication_id = m.id
        WHERE pi.prescription_id = ?
      `).all(prescription.id);
      return { ...prescription, items };
    });

    res.json({ ...visit, prescriptions: prescriptionsWithItems });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

module.exports = router;
