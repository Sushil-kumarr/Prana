const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'prana.db');
let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initializeDatabase() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('doctor', 'pharmacist')),
      full_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      age INTEGER,
      gender TEXT,
      phone TEXT,
      address TEXT,
      bp TEXT,
      sugar TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patients(id),
      doctor_id INTEGER NOT NULL REFERENCES users(id),
      visit_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      diagnosis TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS medications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      brand_name TEXT NOT NULL,
      chemical_name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN (
        'tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops',
        'inhaler', 'powder', 'gel', 'ointment',
        'scalp', 'syringe', 'saline', 'drip', 'balm', 'bandage', 'other'
      )),
      variant TEXT,
      mrp REAL NOT NULL,
      section TEXT NOT NULL,
      tablets_per_strip INTEGER DEFAULT 10,
      quantity_strips INTEGER DEFAULT 0,
      quantity_boxes INTEGER DEFAULT 0,
      closet_number TEXT,
      closet_quantity INTEGER DEFAULT 0,
      image_path TEXT,
      added_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS prescriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER REFERENCES visits(id),
      patient_id INTEGER NOT NULL REFERENCES patients(id),
      doctor_id INTEGER NOT NULL REFERENCES users(id),
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'dispensed', 'cancelled')),
      total_bill REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS prescription_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prescription_id INTEGER NOT NULL REFERENCES prescriptions(id),
      medication_id INTEGER NOT NULL REFERENCES medications(id),
      quantity INTEGER NOT NULL,
      dosage TEXT,
      duration TEXT,
      instructions TEXT,
      price REAL
    );
  `);

  // Ensure phone column exists on older databases
  try {
    db.exec('ALTER TABLE patients ADD COLUMN phone TEXT');
  } catch (e) {
    // Column already exists
  }

  // Migrate medications table if missing new types or new columns
  try {
    const medTable = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='medications'").get();
    if (medTable && (!medTable.sql.includes('syringe') || !medTable.sql.includes('tablets_per_strip') || !medTable.sql.includes('closet_number'))) {
      db.pragma('foreign_keys = OFF');
      db.exec(`
        CREATE TABLE medications_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          brand_name TEXT NOT NULL,
          chemical_name TEXT NOT NULL,
          type TEXT NOT NULL CHECK(type IN (
            'tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops',
            'inhaler', 'powder', 'gel', 'ointment',
            'scalp', 'syringe', 'saline', 'drip', 'balm', 'bandage', 'other'
          )),
          variant TEXT,
          mrp REAL NOT NULL,
          section TEXT NOT NULL,
          tablets_per_strip INTEGER DEFAULT 10,
          quantity_strips INTEGER DEFAULT 0,
          quantity_boxes INTEGER DEFAULT 0,
          closet_number TEXT,
          closet_quantity INTEGER DEFAULT 0,
          expiry_date TEXT,
          image_path TEXT,
          added_by INTEGER REFERENCES users(id),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO medications_new (id, brand_name, chemical_name, type, mrp, section, quantity_strips, quantity_boxes, image_path, added_by, created_at, updated_at)
        SELECT id, brand_name, chemical_name, type, mrp, section, quantity_strips, quantity_boxes, image_path, added_by, created_at, updated_at FROM medications;
        DROP TABLE medications;
        ALTER TABLE medications_new RENAME TO medications;
      `);
      db.pragma('foreign_keys = ON');
      console.log('Migrated medications table with new types, tablets_per_strip, and closet fields');
    }
  } catch (e) {
    console.error('Medications migration error:', e.message);
  }

  // Ensure expiry_date column exists on older databases
  try {
    db.exec('ALTER TABLE medications ADD COLUMN expiry_date TEXT');
  } catch (e) {
    // Column already exists
  }

  // Seed default users
  const existingDoctor = db.prepare('SELECT id FROM users WHERE username = ?').get('doctor');
  if (!existingDoctor) {
    const hashedPassword = bcrypt.hashSync('prana123', 10);
    db.prepare(
      'INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)'
    ).run('doctor', hashedPassword, 'doctor', 'Default Doctor');
    console.log('Seeded default doctor user');
  }

  const existingPharmacist = db.prepare('SELECT id FROM users WHERE username = ?').get('pharmacist');
  if (!existingPharmacist) {
    const hashedPassword = bcrypt.hashSync('prana123', 10);
    db.prepare(
      'INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)'
    ).run('pharmacist', hashedPassword, 'pharmacist', 'Default Pharmacist');
    console.log('Seeded default pharmacist user');
  }

  console.log('Database initialized successfully');
}

module.exports = { getDb, initializeDatabase };
