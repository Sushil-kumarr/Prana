import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import {
  Text,
  Surface,
  Button,
  Chip,
  Divider,
  ActivityIndicator,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { getPrescription, dispensePrescription } from '../../services/api';

const COLORS = {
  primary: '#1565C0',
  secondary: '#0D47A1',
  accent: '#4CAF50',
  warning: '#FF9800',
  error: '#F44336',
  background: '#F5F5F5',
  card: '#FFFFFF',
  textPrimary: '#212121',
  textSecondary: '#757575',
};

export default function OrderDetailScreen({ route, navigation }) {
  const { isPharmacist } = useAuth();
  const { prescriptionId, prescription: initialPrescription } = route.params;
  const [prescription, setPrescription] = useState(initialPrescription || null);
  const [loading, setLoading] = useState(!initialPrescription);
  const [dispensing, setDispensing] = useState(false);

  useEffect(() => {
    if (prescriptionId && !initialPrescription) {
      fetchPrescription();
    }
  }, [prescriptionId]);

  const fetchPrescription = async () => {
    try {
      const data = await getPrescription(prescriptionId);
      setPrescription(data.prescription || data);
    } catch (error) {
      console.log('Error fetching prescription:', error);
      Alert.alert('Error', 'Failed to load prescription details');
    } finally {
      setLoading(false);
    }
  };

  const calculateTotal = () => {
    const medications = prescription?.medications || prescription?.items || [];
    return medications.reduce((total, med) => {
      const qty = med.quantity || 1;
      const mrp = med.mrp || med.medication?.mrp || 0;
      return total + qty * mrp;
    }, 0);
  };

  const handleDispense = async () => {
    Alert.alert(
      'Confirm Dispense',
      `Dispense all medications?\n\nTotal Bill: ₹${calculateTotal().toFixed(2)}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Dispense',
          onPress: async () => {
            setDispensing(true);
            try {
              const medications = prescription?.medications || prescription?.items || [];
              const items = medications.map((med) => ({
                medicationId: med.medicationId || med.medication?._id || med.medication?.id,
                quantity: med.quantity || 1,
              }));

              await dispensePrescription(
                prescription._id || prescription.id || prescriptionId,
                items
              );

              Alert.alert(
                'Success',
                'Prescription dispensed successfully! Stock has been updated.',
                [
                  {
                    text: 'OK',
                    onPress: () => navigation.goBack(),
                  },
                ]
              );
            } catch (error) {
              Alert.alert('Error', error.message || 'Failed to dispense prescription');
            } finally {
              setDispensing(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!prescription) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Prescription not found</Text>
      </View>
    );
  }

  const medications = prescription.medications || prescription.items || [];
  const totalBill = calculateTotal();
  const patientName = prescription.patient?.name || prescription.patientName || 'Unknown';
  const patientAge = prescription.patient?.age || '';
  const patientGender = prescription.patient?.gender || '';
  const doctorName = prescription.doctor?.name || prescription.doctorName || '';
  const diagnosis = prescription.diagnosis || prescription.visit?.diagnosis || '';

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Patient Info */}
        <Surface style={styles.patientCard} elevation={2}>
          <View style={styles.patientRow}>
            <MaterialCommunityIcons
              name="account-circle"
              size={44}
              color={COLORS.primary}
            />
            <View style={styles.patientInfo}>
              <Text style={styles.patientName}>{patientName}</Text>
              <Text style={styles.patientMeta}>
                {patientAge ? `${patientAge} yrs` : ''} 
                {patientGender ? ` | ${patientGender}` : ''}
              </Text>
              {doctorName ? (
                <Text style={styles.doctorInfo}>Prescribed by: {doctorName}</Text>
              ) : null}
            </View>
          </View>
          {diagnosis ? (
            <View style={styles.diagnosisContainer}>
              <Divider style={{ marginVertical: 10 }} />
              <Text style={styles.diagnosisLabel}>Diagnosis:</Text>
              <Text style={styles.diagnosisText}>{diagnosis}</Text>
            </View>
          ) : null}
        </Surface>

        {/* Medications List */}
        <Text style={styles.sectionTitle}>
          Prescribed Medications ({medications.length})
        </Text>

        {medications.map((med, index) => {
          const brandName = med.brandName || med.medication?.brandName || 'Medication';
          const chemicalName = med.chemicalName || med.medication?.chemicalName || med.medication?.chemicalComposition || '';
          const section = med.section || med.medication?.section || '';
          const closetNumber = med.closetNumber || med.medication?.closetNumber || '';
          const closetQty = med.closetQuantity ?? med.medication?.closetQuantity ?? 0;
          const variant = med.variant || med.medication?.variant || '';
          const qty = med.quantity || 1;
          const mrp = med.mrp || med.medication?.mrp || 0;
          const subtotal = qty * mrp;

          return (
            <Surface key={index} style={styles.medCard} elevation={1}>
              <View style={styles.medHeader}>
                <View style={styles.medInfo}>
                  <Text style={styles.medBrand}>
                    {brandName}{variant ? ` (${variant})` : ''}
                  </Text>
                  <Text style={styles.medChemical}>{chemicalName}</Text>
                </View>
                <Text style={styles.medIndex}>#{index + 1}</Text>
              </View>

              {(section || (closetNumber && closetNumber !== 'None')) ? (
                <View style={styles.sectionRow}>
                  <MaterialCommunityIcons
                    name="map-marker"
                    size={16}
                    color={COLORS.warning}
                  />
                  <Text style={styles.sectionText}>
                    {section ? `Section ${section}` : ''}
                    {closetNumber && closetNumber !== 'None' ? `  |  Closet ${closetNumber} (${closetQty} extra)` : ''}
                  </Text>
                </View>
              ) : null}

              <View style={styles.medDetails}>
                {med.dosage ? (
                  <Chip style={styles.detailChip} textStyle={{ fontSize: 11 }}>
                    {med.dosage}
                  </Chip>
                ) : null}
                {med.duration ? (
                  <Chip style={styles.detailChip} textStyle={{ fontSize: 11 }}>
                    {med.duration}
                  </Chip>
                ) : null}
              </View>

              <Divider style={{ marginVertical: 8 }} />

              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>
                  Qty: {qty} × ₹{mrp}
                </Text>
                <Text style={styles.priceValue}>₹{subtotal.toFixed(2)}</Text>
              </View>
            </Surface>
          );
        })}

        {/* Total Bill */}
        <Surface style={styles.totalCard} elevation={3}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Bill</Text>
            <Text style={styles.totalValue}>₹{totalBill.toFixed(2)}</Text>
          </View>
        </Surface>

        {/* Dispense Button (Pharmacist only) */}
        {isPharmacist() && prescription.status !== 'dispensed' && (
          <Button
            mode="contained"
            onPress={handleDispense}
            style={styles.dispenseButton}
            contentStyle={styles.dispenseButtonContent}
            labelStyle={styles.dispenseButtonLabel}
            loading={dispensing}
            disabled={dispensing}
            buttonColor={COLORS.accent}
            icon="check-circle"
          >
            Dispense All Medications
          </Button>
        )}

        {prescription.status === 'dispensed' && (
          <Surface style={styles.dispensedBanner} elevation={1}>
            <MaterialCommunityIcons
              name="check-circle"
              size={24}
              color={COLORS.accent}
            />
            <Text style={styles.dispensedText}>Already Dispensed</Text>
          </Surface>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  patientCard: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: COLORS.card,
    marginBottom: 16,
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  patientInfo: {
    flex: 1,
    marginLeft: 12,
  },
  patientName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  patientMeta: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  doctorInfo: {
    fontSize: 13,
    color: COLORS.primary,
    marginTop: 4,
    fontWeight: '500',
  },
  diagnosisContainer: {
    marginTop: 4,
  },
  diagnosisLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  diagnosisText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 12,
  },
  medCard: {
    borderRadius: 10,
    padding: 14,
    backgroundColor: COLORS.card,
    marginBottom: 10,
  },
  medHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  medInfo: {
    flex: 1,
  },
  medBrand: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  medChemical: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  medIndex: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 4,
  },
  sectionText: {
    fontSize: 13,
    color: COLORS.warning,
    fontWeight: '500',
  },
  medDetails: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 6,
  },
  detailChip: {
    backgroundColor: '#E8F5E9',
    height: 26,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  priceValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  totalCard: {
    borderRadius: 12,
    padding: 20,
    backgroundColor: COLORS.secondary,
    marginTop: 8,
    marginBottom: 16,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  totalValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  dispenseButton: {
    borderRadius: 10,
  },
  dispenseButtonContent: {
    paddingVertical: 10,
  },
  dispenseButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  dispensedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#E8F5E9',
    gap: 8,
  },
  dispensedText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.accent,
  },
});
