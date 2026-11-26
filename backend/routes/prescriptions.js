const express = require('express');
const router = express.Router();
const { getDb } = require('../database');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

router.use(authenticateToken);

// GET /api/prescriptions/pending - Get all pending prescriptions for pharmacist
router.get('/pending', (req, res) => {
  try {
    const db = getDb();
    const prescriptions = db.prepare(`
      SELECT p.*, pt.name as patient_name, pt.age as patient_age, pt.gender as patient_gender,
             pt.bp as patient_bp, pt.sugar as patient_sugar, pt.address as patient_address,
             u.full_name as doctor_name, v.diagnosis
      FROM prescriptions p
      LEFT JOIN patients pt ON p.patient_id = pt.id
      LEFT JOIN users u ON p.doctor_id = u.id
      LEFT JOIN visits v ON p.visit_id = v.id
      WHERE p.status = 'pending'
      ORDER BY p.created_at DESC
    `).all();

    const result = prescriptions.map(prescription => {
      const items = db.prepare(`
        SELECT pi.*, m.brand_name, m.chemical_name, m.type as med_type, m.variant, m.mrp, m.section,
               m.tablets_per_strip, m.closet_number, m.closet_quantity,
               m.quantity_strips as stock_strips, m.quantity_boxes as stock_boxes
        FROM prescription_items pi
        LEFT JOIN medications m ON pi.medication_id = m.id
        WHERE pi.prescription_id = ?
      `).all(prescription.id);
      return { ...prescription, items };
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/prescriptions - List prescriptions (filter by status)
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { status, patient_id } = req.query;

    let query = `
      SELECT p.*, pt.name as patient_name, u.full_name as doctor_name
      FROM prescriptions p
      LEFT JOIN patients pt ON p.patient_id = pt.id
      LEFT JOIN users u ON p.doctor_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ' AND p.status = ?';
      params.push(status);
    }

    if (patient_id) {
      query += ' AND p.patient_id = ?';
      params.push(patient_id);
    }

    query += ' ORDER BY p.created_at DESC';

    const prescriptions = db.prepare(query).all(...params);

    const result = prescriptions.map(prescription => {
      const items = db.prepare(`
        SELECT pi.*, m.brand_name, m.chemical_name, m.type as med_type, m.mrp
        FROM prescription_items pi
        LEFT JOIN medications m ON pi.medication_id = m.id
        WHERE pi.prescription_id = ?
      `).all(prescription.id);
      return { ...prescription, items };
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/prescriptions/:id - Get prescription details with items
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const prescription = db.prepare(`
      SELECT p.*, pt.name as patient_name, pt.age as patient_age, pt.gender as patient_gender,
             pt.bp as patient_bp, pt.sugar as patient_sugar, pt.address as patient_address,
             u.full_name as doctor_name, v.diagnosis
      FROM prescriptions p
      LEFT JOIN patients pt ON p.patient_id = pt.id
      LEFT JOIN users u ON p.doctor_id = u.id
      LEFT JOIN visits v ON p.visit_id = v.id
      WHERE p.id = ?
    `).get(req.params.id);

    if (!prescription) {
      return res.status(404).json({ error: 'Prescription not found.' });
    }

    const items = db.prepare(`
      SELECT pi.*, m.brand_name, m.chemical_name, m.type as med_type, m.variant, m.mrp, m.section,
             m.tablets_per_strip, m.closet_number, m.closet_quantity,
             m.quantity_strips as stock_strips, m.quantity_boxes as stock_boxes
      FROM prescription_items pi
      LEFT JOIN medications m ON pi.medication_id = m.id
      WHERE pi.prescription_id = ?
    `).all(req.params.id);

    res.json({ ...prescription, items });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// POST /api/prescriptions - Create prescription with items
router.post('/', (req, res) => {
  try {
    const visit_id = req.body.visit_id || req.body.visitId;
    const patient_id = req.body.patient_id || req.body.patientId;
    const rawItems = req.body.items || req.body.medications;
    const items = Array.isArray(rawItems)
      ? rawItems.map(it => ({
          ...it,
          medication_id: it.medication_id || it.medicationId,
        }))
      : rawItems;

    if (!patient_id || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'patient_id and items array are required.' });
    }

    const db = getDb();

    // Verify patient exists
    const patient = db.prepare('SELECT id FROM patients WHERE id = ?').get(patient_id);
    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    // Verify visit exists if provided
    if (visit_id) {
      const visit = db.prepare('SELECT id FROM visits WHERE id = ?').get(visit_id);
      if (!visit) {
        return res.status(404).json({ error: 'Visit not found.' });
      }
    }

    // Create prescription in a transaction
    const createPrescription = db.transaction(() => {
      const presResult = db.prepare(`
        INSERT INTO prescriptions (visit_id, patient_id, doctor_id, status, total_bill)
        VALUES (?, ?, ?, 'pending', 0)
      `).run(visit_id || null, patient_id, req.user.id);

      const prescriptionId = presResult.lastInsertRowid;
      let totalBill = 0;

      for (const item of items) {
        if (!item.medication_id || !item.quantity) {
          throw new Error('Each item must have medication_id and quantity.');
        }

        // Get medication for price & expiry check
        const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(item.medication_id);
        if (!med) {
          throw new Error(`Medication with id ${item.medication_id} not found.`);
        }
        if (med.expiry_date) {
          const exp = new Date(med.expiry_date + 'T23:59:59');
          if (!isNaN(exp.getTime()) && exp < new Date()) {
            throw new Error(`Cannot prescribe expired medication "${med.brand_name}" (expired on ${med.expiry_date}).`);
          }
        }

        const price = item.price !== undefined ? item.price : med.mrp * item.quantity;
        totalBill += price;

        db.prepare(`
          INSERT INTO prescription_items (prescription_id, medication_id, quantity, dosage, duration, instructions, price)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          prescriptionId,
          item.medication_id,
          item.quantity,
          item.dosage || null,
          item.duration || null,
          item.instructions || null,
          price
        );
      }

      // Update total bill
      db.prepare('UPDATE prescriptions SET total_bill = ? WHERE id = ?').run(totalBill, prescriptionId);

      return prescriptionId;
    });

    const prescriptionId = createPrescription();

    // Fetch the created prescription
    const prescription = db.prepare(`
      SELECT p.*, pt.name as patient_name, u.full_name as doctor_name
      FROM prescriptions p
      LEFT JOIN patients pt ON p.patient_id = pt.id
      LEFT JOIN users u ON p.doctor_id = u.id
      WHERE p.id = ?
    `).get(prescriptionId);

    const prescriptionItems = db.prepare(`
      SELECT pi.*, m.brand_name, m.chemical_name, m.type as med_type, m.mrp
      FROM prescription_items pi
      LEFT JOIN medications m ON pi.medication_id = m.id
      WHERE pi.prescription_id = ?
    `).all(prescriptionId);

    res.status(201).json({ ...prescription, items: prescriptionItems });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// PUT /api/prescriptions/:id/dispense - Pharmacist dispenses prescription
router.put('/:id/dispense', authorizeRole('pharmacist'), (req, res) => {
  try {
    const db = getDb();
    const prescription = db.prepare('SELECT * FROM prescriptions WHERE id = ?').get(req.params.id);

    if (!prescription) {
      return res.status(404).json({ error: 'Prescription not found.' });
    }

    if (prescription.status === 'dispensed') {
      return res.status(400).json({ error: 'Prescription already dispensed.' });
    }

    if (prescription.status === 'cancelled') {
      return res.status(400).json({ error: 'Cannot dispense a cancelled prescription.' });
    }

    const items = db.prepare(`
      SELECT pi.*, m.brand_name, m.quantity_strips as stock_strips, m.quantity_boxes as stock_boxes,
             m.closet_quantity as stock_closet
      FROM prescription_items pi
      LEFT JOIN medications m ON pi.medication_id = m.id
      WHERE pi.prescription_id = ?
    `).all(req.params.id);

    // Check stock availability
    for (const item of items) {
      const totalStock = (item.stock_strips || 0) + (item.stock_closet || 0) + (item.stock_boxes || 0) * 10;
      if (totalStock < item.quantity) {
        return res.status(400).json({
          error: `Insufficient stock for ${item.brand_name}. Available: ${totalStock}, Required: ${item.quantity}`
        });
      }
    }

    // Dispense in a transaction
    const dispense = db.transaction(() => {
      let totalBill = 0;

      for (const item of items) {
        let remaining = item.quantity;

        // Subtract from shelf strips first, then extra closet stock, then boxes
        const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(item.medication_id);
        let newStrips = med.quantity_strips || 0;
        let newCloset = med.closet_quantity || 0;
        let newBoxes = med.quantity_boxes || 0;

        if (newStrips >= remaining) {
          newStrips -= remaining;
          remaining = 0;
        } else {
          remaining -= newStrips;
          newStrips = 0;
          if (newCloset >= remaining) {
            newCloset -= remaining;
            remaining = 0;
          } else {
            remaining -= newCloset;
            newCloset = 0;
            const boxesNeeded = Math.ceil(remaining / 10);
            newBoxes -= boxesNeeded;
            const stripsFromBoxes = boxesNeeded * 10;
            newStrips = stripsFromBoxes - remaining;
            remaining = 0;
          }
        }

        db.prepare(
          'UPDATE medications SET quantity_strips = ?, closet_quantity = ?, quantity_boxes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(newStrips, newCloset, newBoxes, item.medication_id);

        totalBill += item.price || 0;
      }

      // Update prescription status and total bill
      db.prepare(
        'UPDATE prescriptions SET status = ?, total_bill = ? WHERE id = ?'
      ).run('dispensed', totalBill, req.params.id);
    });

    dispense();

    // Fetch updated prescription
    const updated = db.prepare(`
      SELECT p.*, pt.name as patient_name, u.full_name as doctor_name
      FROM prescriptions p
      LEFT JOIN patients pt ON p.patient_id = pt.id
      LEFT JOIN users u ON p.doctor_id = u.id
      WHERE p.id = ?
    `).get(req.params.id);

    const updatedItems = db.prepare(`
      SELECT pi.*, m.brand_name, m.chemical_name, m.type as med_type, m.mrp,
             m.quantity_strips as stock_strips, m.quantity_boxes as stock_boxes
      FROM prescription_items pi
      LEFT JOIN medications m ON pi.medication_id = m.id
      WHERE pi.prescription_id = ?
    `).all(req.params.id);

    res.json({ ...updated, items: updatedItems, message: 'Prescription dispensed successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

module.exports = router;
