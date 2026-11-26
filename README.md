# Prana Clinic & Pharmacy

Mobile app (Android & iOS) and REST API for managing clinic consultations, patient medical records, digital prescriptions, and pharmacy inventory from a shared database.

## Overview

Prana connects the doctor's consultation workflow directly to the pharmacy counter:

- **Clinic (Doctor)**: Look up returning patients by name or phone number, record vitals (BP, sugar) and diagnosis, view visit history, and send prescriptions to the pharmacy. Prescriptions check live pharmacy stock and block expired medications.
- **Pharmacy (Pharmacist)**: Receive pending prescriptions with shelf (`A–Z`) and extra closet (`1–6`) locations, dispense orders with automatic bill calculation and stock deduction, restock or remove units manually, and add inventory either by form or by photo (OCR validates that brand name, chemical composition, and MRP are legible before accepting the image).
- **Expiry Management**: Flags medications expiring within 30 days on both home screens and prevents adding or prescribing expired items.

## Stack

- **Mobile (`PranaApp/`)**: React Native, Expo, React Navigation, React Native Paper, Axios, `expo-camera`, `expo-image-picker`
- **Backend (`backend/`)**: Node.js, Express, SQLite (`better-sqlite3`), JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `tesseract.js`

## Repository Layout

```text
prana/
├── backend/
│   ├── database.js          # SQLite schema and migrations
│   ├── server.js            # Express entry point (port 3000)
│   ├── middleware/auth.js   # JWT and role-based access control
│   └── routes/
│       ├── auth.js
│       ├── patients.js
│       ├── visits.js
│       ├── medications.js
│       └── prescriptions.js
└── PranaApp/
    ├── App.js
    ├── context/AuthContext.js
    ├── navigation/AppNavigator.js
    ├── services/api.js
    └── screens/
        ├── LoginScreen.js
        ├── doctor/
        └── pharmacist/
```

## Getting Started

### Prerequisites

- Node.js 18+
- Expo Go app on Android/iOS (or Android Studio / Xcode simulator)

### 1. Backend

```bash
cd backend
npm install
npm start
```

The API listens on port `3000`. The SQLite database (`prana.db`) is created automatically on first run.

### 2. Mobile App

```bash
cd PranaApp
npm install
npx expo start
```

Scan the QR code with Expo Go on the same Wi-Fi network as the backend host, or press `a` / `i` for an emulator/simulator. `PranaApp/services/api.js` resolves the Metro host IP automatically in Expo Go.
