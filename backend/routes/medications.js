const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Tesseract = require('tesseract.js');
const { getDb } = require('../database');
const { authenticateToken } = require('../middleware/auth');

// Multer config for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'med-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (jpeg, jpg, png, gif, webp) are allowed.'));
    }
  }
});

router.use(authenticateToken);

// Helper to compute expiry status ('expired' | 'expiring_soon' | 'ok' | null)
function parseExpiryDate(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Support YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  // Support YYYY-MM or MM/YYYY or MM-YYYY
  const ym = trimmed.match(/^(\d{4})[-/](\d{1,2})$/);
  if (ym) {
    const y = parseInt(ym[1], 10);
    const m = parseInt(ym[2], 10);
    const lastDay = new Date(y, m, 0).getDate();
    return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }
  const my = trimmed.match(/^(\d{1,2})[-/](\d{4})$/);
  if (my) {
    const m = parseInt(my[1], 10);
    const y = parseInt(my[2], 10);
    const lastDay = new Date(y, m, 0).getDate();
    return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }
  return trimmed;
}

function getExpiryInfo(expiryDateStr) {
  const normalized = parseExpiryDate(expiryDateStr);
  if (!normalized) return { expiry_date: null, expiry_status: null, days_to_expiry: null };
  const exp = new Date(normalized + 'T23:59:59');
  if (isNaN(exp.getTime())) return { expiry_date: normalized, expiry_status: null, days_to_expiry: null };
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((exp.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)) - 1;
  let expiry_status = 'ok';
  if (diffDays < 0) expiry_status = 'expired';
  else if (diffDays <= 30) expiry_status = 'expiring_soon';
  return { expiry_date: normalized, expiry_status, days_to_expiry: diffDays };
}

function withExpiry(med) {
  if (!med) return med;
  return { ...med, ...getExpiryInfo(med.expiry_date) };
}

// GET /api/medications/expiry-alerts - Medications expired or expiring within 30 days
router.get('/expiry-alerts', (req, res) => {
  try {
    const db = getDb();
    const meds = db.prepare('SELECT * FROM medications WHERE expiry_date IS NOT NULL ORDER BY expiry_date ASC').all();
    const enriched = meds.map(withExpiry);
    const expired = enriched.filter(m => m.expiry_status === 'expired');
    const expiringSoon = enriched.filter(m => m.expiry_status === 'expiring_soon');
    res.json({ expired, expiringSoon });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/medications/sections - Get medications grouped by section A-Z
router.get('/sections', (req, res) => {
  try {
    const db = getDb();
    const medications = db.prepare(
      'SELECT * FROM medications ORDER BY section ASC, brand_name ASC'
    ).all();

    const grouped = {};
    medications.forEach(med => {
      const sec = med.section.toUpperCase();
      if (!grouped[sec]) grouped[sec] = [];
      grouped[sec].push(med);
    });

    res.json(grouped);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/medications/check-stock/:id - Check if medication is in stock
router.get('/check-stock/:id', (req, res) => {
  try {
    const db = getDb();
    const med = db.prepare('SELECT id, brand_name, variant, tablets_per_strip, quantity_strips, quantity_boxes, closet_number, closet_quantity, expiry_date, section FROM medications WHERE id = ?').get(req.params.id);

    if (!med) {
      return res.status(404).json({ error: 'Medication not found.' });
    }

    const inStock = med.quantity_strips > 0 || med.quantity_boxes > 0 || (med.closet_quantity || 0) > 0;
    const expiryInfo = getExpiryInfo(med.expiry_date);
    res.json({
      id: med.id,
      brand_name: med.brand_name,
      variant: med.variant,
      tablets_per_strip: med.tablets_per_strip,
      quantity_strips: med.quantity_strips,
      quantity_boxes: med.quantity_boxes,
      closet_number: med.closet_number,
      closet_quantity: med.closet_quantity || 0,
      section: med.section,
      in_stock: inStock,
      ...expiryInfo
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/medications - List all medications (filter by type, search by name/chemical)
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { type, search, section } = req.query;

    let query = 'SELECT * FROM medications WHERE 1=1';
    const params = [];

    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }

    if (search) {
      query += ' AND (brand_name LIKE ? OR chemical_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (section) {
      query += ' AND section = ?';
      params.push(section.toUpperCase());
    }

    query += ' ORDER BY brand_name ASC';

    const medications = db.prepare(query).all(...params);
    res.json(medications.map(withExpiry));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// GET /api/medications/:id - Get medication details
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(req.params.id);

    if (!med) {
      return res.status(404).json({ error: 'Medication not found.' });
    }

    res.json(med);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// POST /api/medications - Add medication (merges stock if same medicine already exists)
router.post('/', (req, res) => {
  try {
    const brand_name = (req.body.brand_name || req.body.brandName || '').trim();
    const chemical_name = (req.body.chemical_name || req.body.chemicalName || req.body.chemicalComposition || '').trim();
    const rawType = req.body.type;
    const type = rawType ? rawType.toLowerCase().trim() : null;
    const variant = (req.body.variant || '').trim() || null;
    const mrp = req.body.mrp;
    const section = req.body.section;
    const tablets_per_strip = parseInt(req.body.tablets_per_strip ?? req.body.tabletsPerStrip) || 10;
    const quantity_strips = parseInt(req.body.quantity_strips ?? req.body.quantityStrips ?? req.body.quantity) || 0;
    const quantity_boxes = parseInt(req.body.quantity_boxes ?? req.body.quantityBoxes) || 0;
    const closet_number = req.body.closet_number ?? req.body.closetNumber ?? null;
    const closet_quantity = parseInt(req.body.closet_quantity ?? req.body.closetQuantity) || 0;
    const rawExpiry = req.body.expiry_date ?? req.body.expiryDate ?? null;
    const expiryInfo = getExpiryInfo(rawExpiry);
    const expiry_date = expiryInfo.expiry_date;
    const image_path = req.body.image_path || req.body.imagePath || null;

    if (!brand_name || !chemical_name || !type || mrp === undefined || !section) {
      return res.status(400).json({ error: 'brand_name, chemical_name, type, mrp, and section are required.' });
    }

    if (expiryInfo.expiry_status === 'expired') {
      return res.status(400).json({
        error: `Cannot add expired medication "${brand_name}" (expired on ${expiry_date}).`
      });
    }

    const validTypes = [
      'tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops',
      'inhaler', 'powder', 'gel', 'ointment',
      'scalp', 'syringe', 'saline', 'drip', 'balm', 'bandage', 'other'
    ];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ error: `Type must be one of: ${validTypes.join(', ')}` });
    }

    const db = getDb();

    // Check if the same medication (brand + chemical + type + variant) already exists
    const existing = db.prepare(`
      SELECT * FROM medications
      WHERE LOWER(TRIM(brand_name)) = LOWER(?)
        AND LOWER(TRIM(chemical_name)) = LOWER(?)
        AND LOWER(TRIM(type)) = LOWER(?)
        AND LOWER(COALESCE(TRIM(variant), '')) = LOWER(COALESCE(?, ''))
    `).get(brand_name, chemical_name, type, variant || '');

    if (existing) {
      const newStrips = (existing.quantity_strips || 0) + quantity_strips;
      const newBoxes = (existing.quantity_boxes || 0) + quantity_boxes;
      const newClosetQty = (existing.closet_quantity || 0) + closet_quantity;
      const updatedClosetNum = closet_number && closet_number !== 'None' ? String(closet_number) : existing.closet_number;

      db.prepare(`
        UPDATE medications SET
          mrp = ?,
          section = ?,
          tablets_per_strip = ?,
          quantity_strips = ?,
          quantity_boxes = ?,
          closet_number = ?,
          closet_quantity = ?,
          expiry_date = COALESCE(?, expiry_date),
          image_path = COALESCE(?, image_path),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        mrp,
        section.toUpperCase(),
        tablets_per_strip,
        newStrips,
        newBoxes,
        updatedClosetNum,
        newClosetQty,
        expiry_date,
        image_path,
        existing.id
      );

      const updated = db.prepare('SELECT * FROM medications WHERE id = ?').get(existing.id);
      return res.status(200).json({
        ...withExpiry(updated),
        merged: true,
        message: `Added stock to existing "${updated.brand_name}". Total strips: ${updated.quantity_strips}`,
      });
    }

    const result = db.prepare(`
      INSERT INTO medications (
        brand_name, chemical_name, type, variant, mrp, section,
        tablets_per_strip, quantity_strips, quantity_boxes,
        closet_number, closet_quantity, expiry_date, image_path, added_by
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      brand_name, chemical_name, type, variant, mrp,
      section.toUpperCase(),
      tablets_per_strip, quantity_strips, quantity_boxes,
      closet_number && closet_number !== 'None' ? String(closet_number) : null,
      closet_quantity,
      expiry_date,
      image_path,
      req.user.id
    );

    const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ ...withExpiry(med), merged: false });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// Helper to parse medication details from OCR text
function parseMedicationOCR(text) {
  const lines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 1);

  // Extract MRP (e.g., MRP Rs. 45.00, M.R.P. ₹ 120, MRP 85.50)
  let mrp = null;
  const mrpRegex = /(?:m\.?\s*r\.?\s*p\.?|price)\s*[:.\-]?\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d{1,2})?)/i;
  const mrpMatch = text.match(mrpRegex);
  if (mrpMatch && mrpMatch[1]) {
    mrp = parseFloat(mrpMatch[1]);
  } else {
    const currencyMatch = text.match(/(?:₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)/i);
    if (currencyMatch && currencyMatch[1]) {
      mrp = parseFloat(currencyMatch[1]);
    }
  }

  // Extract medication type
  let type = null;
  const typeMatch = text.match(/\b(tablet|capsule|syrup|injection|cream|drops|inhaler|powder|gel|ointment)s?\b/i);
  if (typeMatch) {
    type = typeMatch[1].charAt(0).toUpperCase() + typeMatch[1].slice(1).toLowerCase();
  }

  // Extract chemical composition (lines with mg/mcg/ml/IP/BP/USP/Composition/Contains)
  const chemRegex = /(?:composition|contains|each\s+(?:film|uncoated|hard|5\s*ml|ml)|(?:ip|bp|usp)\b|\d+\s*(?:mg|mcg|g|ml|%))/i;
  const chemLines = lines.filter(l => chemRegex.test(l) && !/m\.?\s*r\.?\s*p/i.test(l));
  const chemicalName = chemLines.length > 0 ? chemLines.slice(0, 2).join(', ') : '';

  // Extract brand name (first meaningful line that isn't MRP or pure composition header)
  const brandCandidates = lines.filter(
    l =>
      !/^(?:m\.?\s*r\.?\s*p|composition|each|dosage|schedule|warning|keep|mfg|exp|batch)/i.test(l) &&
      l.length >= 3 &&
      l !== chemLines[0]
  );
  const brandName = brandCandidates.length > 0 ? brandCandidates[0] : '';

  return { brandName, chemicalName, mrp, type };
}

// POST /api/medications/upload - Upload medication image with OCR validation
router.post('/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    const filePath = req.file.path;
    let extractedText = '';
    try {
      const result = await Tesseract.recognize(filePath, 'eng');
      extractedText = (result?.data?.text || '').trim();
    } catch (ocrErr) {
      console.error('OCR error:', ocrErr.message);
    }

    const parsed = parseMedicationOCR(extractedText);
    const missing = [];
    if (!parsed.brandName) missing.push('Brand Name');
    if (!parsed.chemicalName) missing.push('Chemical Name / Composition');
    if (parsed.mrp === null || isNaN(parsed.mrp)) missing.push('Clear MRP');

    if (missing.length > 0) {
      // Do not accept picture if brand name, chemical name, or clear MRP is not visible
      try {
        fs.unlinkSync(filePath);
      } catch (e) {
        // ignore cleanup error
      }
      return res.status(400).json({
        error: `Image rejected: Clear ${missing.join(', ')} not visible in the picture. Please retake a clearer photo showing Brand Name, Chemical Composition, and MRP.`,
        missing,
        extractedText,
        ...parsed,
      });
    }

    const imagePath = '/uploads/' + req.file.filename;
    res.json({
      message: 'Image verified and uploaded successfully.',
      image_path: imagePath,
      filename: req.file.filename,
      extractedText,
      ...parsed,
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// PUT /api/medications/:id - Update medication stock/details
router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(req.params.id);

    if (!med) {
      return res.status(404).json({ error: 'Medication not found.' });
    }

    const { brand_name, chemical_name, type, mrp, section, quantity_strips, quantity_boxes, image_path } = req.body;

    db.prepare(`
      UPDATE medications SET
        brand_name = COALESCE(?, brand_name),
        chemical_name = COALESCE(?, chemical_name),
        type = COALESCE(?, type),
        mrp = COALESCE(?, mrp),
        section = COALESCE(?, section),
        quantity_strips = COALESCE(?, quantity_strips),
        quantity_boxes = COALESCE(?, quantity_boxes),
        image_path = COALESCE(?, image_path),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      brand_name || null, chemical_name || null, type || null,
      mrp !== undefined ? mrp : null,
      section ? section.toUpperCase() : null,
      quantity_strips !== undefined ? quantity_strips : null,
      quantity_boxes !== undefined ? quantity_boxes : null,
      image_path || null,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM medications WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

// DELETE /api/medications/:id - Delete medication
router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(req.params.id);

    if (!med) {
      return res.status(404).json({ error: 'Medication not found.' });
    }

    db.prepare('DELETE FROM medications WHERE id = ?').run(req.params.id);
    res.json({ message: 'Medication deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.', details: err.message });
  }
});

module.exports = router;
