import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

// Automatically use the Metro bundler host IP when running in Expo Go on a physical device,
// falling back to 10.0.2.2 (Android emulator) or localhost (iOS simulator / web).
const getBaseUrl = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    Constants.manifest?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:3000/api`;
    }
  }

  return Platform.select({
    android: 'http://10.0.2.2:3000/api',
    ios: 'http://localhost:3000/api',
    default: 'http://192.168.1.10:3000/api',
  });
};

const BASE_URL = getBaseUrl();

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error reading auth token:', error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      if (status === 401) {
        // Token expired or invalid - will be handled by AuthContext
        AsyncStorage.removeItem('authToken');
        AsyncStorage.removeItem('userData');
      }
      return Promise.reject({
        status,
        message: data?.error || data?.message || 'Server error occurred',
        data,
      });
    } else if (error.request) {
      return Promise.reject({
        status: 0,
        message: 'Network error - please check your connection',
      });
    }
    return Promise.reject({
      status: -1,
      message: error.message || 'An unexpected error occurred',
    });
  }
);

// ============ DATA NORMALIZERS ============
const normalizeMedication = (med) => {
  if (!med || typeof med !== 'object') return med;
  return {
    ...med,
    brandName: med.brandName ?? med.brand_name ?? '',
    chemicalName: med.chemicalName ?? med.chemical_name ?? '',
    chemicalComposition: med.chemicalComposition ?? med.chemical_name ?? '',
    variant: med.variant ?? '',
    tabletsPerStrip: med.tabletsPerStrip ?? med.tablets_per_strip ?? 10,
    quantityStrips: med.quantityStrips ?? med.quantity_strips ?? 0,
    quantityBoxes: med.quantityBoxes ?? med.quantity_boxes ?? 0,
    closetNumber: med.closetNumber ?? med.closet_number ?? null,
    closetQuantity: med.closetQuantity ?? med.closet_quantity ?? 0,
    expiryDate: med.expiryDate ?? med.expiry_date ?? null,
    expiryStatus: med.expiryStatus ?? med.expiry_status ?? null,
    daysToExpiry: med.daysToExpiry ?? med.days_to_expiry ?? null,
    quantity: med.quantity ?? ((med.quantity_strips ?? 0) + (med.closet_quantity ?? 0)),
    inStock: med.inStock ?? med.in_stock ?? ((med.quantity_strips || 0) > 0 || (med.quantity_boxes || 0) > 0 || (med.closet_quantity || 0) > 0),
    imagePath: med.imagePath ?? med.image_path ?? null,
    createdAt: med.createdAt ?? med.created_at,
  };
};

const normalizePatient = (p) => {
  if (!p || typeof p !== 'object') return p;
  return {
    ...p,
    visitCount: p.visitCount ?? p.visit_count ?? (Array.isArray(p.visits) ? p.visits.length : 0),
    createdAt: p.createdAt ?? p.created_at,
    visits: Array.isArray(p.visits)
      ? p.visits.map((v) => ({
          ...v,
          date: v.date ?? v.visit_date ?? v.created_at,
          createdAt: v.createdAt ?? v.visit_date ?? v.created_at,
          doctorName: v.doctorName ?? v.doctor_name,
          prescriptions: Array.isArray(v.prescriptions)
            ? v.prescriptions.map(normalizePrescription)
            : [],
        }))
      : undefined,
  };
};

const normalizePrescriptionItem = (item) => {
  if (!item || typeof item !== 'object') return item;
  return {
    ...item,
    medicationId: item.medicationId ?? item.medication_id,
    brandName: item.brandName ?? item.brand_name ?? '',
    chemicalName: item.chemicalName ?? item.chemical_name ?? '',
    type: item.type ?? item.med_type ?? '',
    variant: item.variant ?? '',
    tabletsPerStrip: item.tabletsPerStrip ?? item.tablets_per_strip ?? 10,
    closetNumber: item.closetNumber ?? item.closet_number ?? null,
    closetQuantity: item.closetQuantity ?? item.closet_quantity ?? 0,
    stockStrips: item.stockStrips ?? item.stock_strips ?? 0,
    stockBoxes: item.stockBoxes ?? item.stock_boxes ?? 0,
  };
};

const normalizePrescription = (rx) => {
  if (!rx || typeof rx !== 'object') return rx;
  const items = Array.isArray(rx.items)
    ? rx.items.map(normalizePrescriptionItem)
    : Array.isArray(rx.medications)
      ? rx.medications.map(normalizePrescriptionItem)
      : [];
  return {
    ...rx,
    patientName: rx.patientName ?? rx.patient_name ?? 'Unknown',
    patient: rx.patient ?? (rx.patient_name ? {
      name: rx.patient_name,
      age: rx.patient_age,
      gender: rx.patient_gender,
      bp: rx.patient_bp,
      sugar: rx.patient_sugar,
      address: rx.patient_address,
    } : undefined),
    doctorName: rx.doctorName ?? rx.doctor_name ?? '',
    totalBill: rx.totalBill ?? rx.total_bill ?? 0,
    createdAt: rx.createdAt ?? rx.created_at,
    items,
    medications: items,
  };
};

// ============ AUTH ============

export const login = async (username, password) => {
  const response = await api.post('/auth/login', { username, password });
  const data = response.data;
  if (data?.user) {
    data.user = {
      ...data.user,
      name: data.user.name ?? data.user.full_name ?? data.user.username,
    };
  }
  return data;
};

// ============ PATIENTS ============

export const getPatients = async (search = '') => {
  const response = await api.get('/patients', {
    params: search ? { search } : {},
  });
  return Array.isArray(response.data) ? response.data.map(normalizePatient) : response.data;
};

export const getPatient = async (id) => {
  const response = await api.get(`/patients/${id}`);
  return normalizePatient(response.data);
};

export const createPatient = async (data) => {
  const response = await api.post('/patients', data);
  return normalizePatient(response.data);
};

export const updatePatient = async (id, data) => {
  const response = await api.put(`/patients/${id}`, data);
  return normalizePatient(response.data);
};

export const getPatientHistory = async (id) => {
  const response = await api.get(`/patients/${id}/history`);
  return normalizePatient(response.data);
};

// ============ VISITS ============

export const createVisit = async (data) => {
  const response = await api.post('/visits', data);
  return response.data;
};

// ============ MEDICATIONS ============

export const getMedications = async (filters = {}) => {
  const response = await api.get('/medications', { params: filters });
  return Array.isArray(response.data) ? response.data.map(normalizeMedication) : response.data;
};

export const getMedicationsBySection = async () => {
  const response = await api.get('/medications/sections');
  const data = response.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const normalized = {};
    Object.keys(data).forEach((sec) => {
      normalized[sec] = Array.isArray(data[sec]) ? data[sec].map(normalizeMedication) : data[sec];
    });
    return normalized;
  }
  return data;
};

export const addMedication = async (data) => {
  const response = await api.post('/medications', data);
  return normalizeMedication(response.data);
};

export const uploadMedicationImage = async (imageUri) => {
  const formData = new FormData();
  const filename = imageUri.split('/').pop() || 'medication.jpg';
  const match = /\.(\w+)$/.exec(filename);
  const type = match ? `image/${match[1]}` : 'image/jpeg';

  formData.append('image', {
    uri: imageUri,
    name: filename,
    type,
  });

  const response = await api.post('/medications/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 45000,
  });
  return response.data;
};

export const updateMedication = async (id, data) => {
  const response = await api.put(`/medications/${id}`, data);
  return normalizeMedication(response.data);
};

export const checkStock = async (id) => {
  const response = await api.get(`/medications/check-stock/${id}`);
  return normalizeMedication(response.data);
};

export const getExpiryAlerts = async () => {
  const response = await api.get('/medications/expiry-alerts');
  return {
    expired: Array.isArray(response.data?.expired) ? response.data.expired.map(normalizeMedication) : [],
    expiringSoon: Array.isArray(response.data?.expiringSoon) ? response.data.expiringSoon.map(normalizeMedication) : [],
  };
};

// ============ PRESCRIPTIONS ============

export const createPrescription = async (data) => {
  const response = await api.post('/prescriptions', data);
  return normalizePrescription(response.data);
};

export const getPendingPrescriptions = async () => {
  const response = await api.get('/prescriptions/pending');
  return Array.isArray(response.data) ? response.data.map(normalizePrescription) : response.data;
};

export const dispensePrescription = async (id, items) => {
  const response = await api.put(`/prescriptions/${id}/dispense`, { items });
  return normalizePrescription(response.data);
};

export const getPrescription = async (id) => {
  const response = await api.get(`/prescriptions/${id}`);
  return normalizePrescription(response.data);
};

export default api;
