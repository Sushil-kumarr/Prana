import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity,
} from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Surface,
  IconButton,
  Chip,
  Divider,
  Portal,
  Dialog,
  Paragraph,
  Snackbar,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DropDownPicker from 'react-native-dropdown-picker';
import { getMedications, createVisit, createPrescription, checkStock } from '../../services/api';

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

const MEDICATION_TYPES = [
  { label: 'Tablet', value: 'Tablet' },
  { label: 'Capsule', value: 'Capsule' },
  { label: 'Syrup', value: 'Syrup' },
  { label: 'Injection', value: 'Injection' },
  { label: 'Scalp Vein Set', value: 'Scalp' },
  { label: 'Syringe (2ml/5ml/10ml)', value: 'Syringe' },
  { label: 'Saline', value: 'Saline' },
  { label: 'IV Drip', value: 'Drip' },
  { label: 'Balm (e.g. Zandu Balm)', value: 'Balm' },
  { label: 'Bandage / Dressing', value: 'Bandage' },
  { label: 'Cream', value: 'Cream' },
  { label: 'Drops', value: 'Drops' },
  { label: 'Inhaler', value: 'Inhaler' },
  { label: 'Powder', value: 'Powder' },
  { label: 'Gel', value: 'Gel' },
  { label: 'Ointment', value: 'Ointment' },
  { label: 'Other Consumable / OTC', value: 'Other' },
];

export default function PrescriptionScreen({ route, navigation }) {
  const { patient, visitCount } = route.params;

  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');

  // Medication form states
  const [typeOpen, setTypeOpen] = useState(false);
  const [selectedType, setSelectedType] = useState(null);
  const [typeItems, setTypeItems] = useState(MEDICATION_TYPES);

  const [medOpen, setMedOpen] = useState(false);
  const [selectedMed, setSelectedMed] = useState(null);
  const [medItems, setMedItems] = useState([]);
  const [medSearchText, setMedSearchText] = useState('');

  const [quantity, setQuantity] = useState('');
  const [dosage, setDosage] = useState('');
  const [duration, setDuration] = useState('');
  const [instructions, setInstructions] = useState('');

  const [prescriptionList, setPrescriptionList] = useState([]);
  const [allMedications, setAllMedications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Warning dialog
  const [warningVisible, setWarningVisible] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');

  // Cart feedback & scroll-to-add
  const scrollViewRef = useRef(null);
  const [addSectionY, setAddSectionY] = useState(0);
  const [cartSnackVisible, setCartSnackVisible] = useState(false);
  const [cartSnackMessage, setCartSnackMessage] = useState('');

  useEffect(() => {
    fetchMedications();
  }, []);

  useEffect(() => {
    const filtered = selectedType
      ? allMedications.filter(
          (med) => (med.type || '').toLowerCase() === selectedType.toLowerCase()
        )
      : allMedications;
    setMedItems(
      filtered.map((med) => ({
        label: `${med.brandName}${med.variant ? ` (${med.variant})` : ''} (${med.chemicalName || med.chemicalComposition || ''}) - ${med.type || ''} [Stock: ${med.quantity ?? med.quantityStrips ?? 0}]`,
        value: med._id || med.id,
        brandName: med.brandName,
        chemicalName: med.chemicalName || med.chemicalComposition,
        type: med.type,
        variant: med.variant,
        mrp: med.mrp,
        quantity: med.quantity ?? med.quantityStrips ?? 0,
        section: med.section,
        expiryDate: med.expiryDate,
        expiryStatus: med.expiryStatus,
        daysToExpiry: med.daysToExpiry,
      }))
    );
    setSelectedMed(null);
  }, [selectedType, allMedications]);

  const fetchMedications = async () => {
    try {
      const data = await getMedications();
      const meds = Array.isArray(data) ? data : (data?.medications || []);
      setAllMedications(meds);
    } catch (error) {
      console.log('Error fetching medications:', error);
    }
  };

  const handleAddMedication = async () => {
    if (!selectedMed) {
      Alert.alert('Error', 'Please select a medication');
      return;
    }
    if (!quantity.trim()) {
      Alert.alert('Error', 'Please enter quantity');
      return;
    }
    if (!dosage.trim()) {
      Alert.alert('Error', 'Please enter dosage (e.g., 1-0-1)');
      return;
    }

    const selectedMedItem = medItems.find((m) => m.value === selectedMed);

    // Check stock & expiry
    try {
      const stockData = await checkStock(selectedMed);
      const expStatus = stockData?.expiryStatus || selectedMedItem?.expiryStatus;
      const expDate = stockData?.expiryDate || selectedMedItem?.expiryDate;

      if (expStatus === 'expired') {
        Alert.alert(
          'Expired Medication Blocked',
          `"${selectedMedItem?.brandName}" expired on ${expDate} and cannot be added to a prescription.`
        );
        return;
      }

      const availableQty = stockData?.quantity ?? stockData?.quantityStrips ?? selectedMedItem?.quantity ?? 0;

      if (expStatus === 'expiring_soon') {
        setWarningMessage(
          `⚠️ EXPIRING SOON\n\n"${selectedMedItem?.brandName}" will expire on ${expDate} (within 1 month). Please verify before prescribing.`
        );
        setWarningVisible(true);
      } else if (availableQty === 0) {
        setWarningMessage(
          `⚠️ OUT OF STOCK\n\n"${selectedMedItem?.brandName}" is currently out of stock (0 units available).\n\nThe medication will still be added to the prescription, but the pharmacist may not be able to dispense it.`
        );
        setWarningVisible(true);
      } else if (availableQty < parseInt(quantity)) {
        setWarningMessage(
          `⚠️ LOW STOCK\n\n"${selectedMedItem?.brandName}" has only ${availableQty} units available, but ${quantity} units were prescribed.\n\nThe medication will be added, but the pharmacist may need to adjust the quantity.`
        );
        setWarningVisible(true);
      }
    } catch (error) {
      // If stock check fails (medication not found in stock)
      setWarningMessage(
        `⚠️ MEDICATION NOT FOUND IN STOCK\n\n"${selectedMedItem?.brandName || 'Selected medication'}" was not found in the pharmacy stock.\n\nThe medication will still be added to the prescription.`
      );
      setWarningVisible(true);
    }

    const newMed = {
      medicationId: selectedMed,
      brandName: selectedMedItem?.brandName || '',
      chemicalName: selectedMedItem?.chemicalName || '',
      type: selectedMedItem?.type || selectedType || '',
      mrp: selectedMedItem?.mrp || 0,
      quantity: parseInt(quantity) || 1,
      dosage: dosage.trim(),
      duration: duration.trim(),
      instructions: instructions.trim(),
      section: selectedMedItem?.section || '',
    };

    setPrescriptionList((prev) => [...prev, newMed]);
    setCartSnackMessage(`Added "${newMed.brandName}" to prescription cart`);
    setCartSnackVisible(true);

    // Reset medication form so doctor can add another immediately
    setSelectedMed(null);
    setSelectedType(null);
    setQuantity('');
    setDosage('');
    setDuration('');
    setInstructions('');
    setMedSearchText('');
  };

  const updateCartQuantity = (index, delta) => {
    setPrescriptionList((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const nextQty = Math.max(1, (item.quantity || 1) + delta);
        return { ...item, quantity: nextQty };
      })
    );
  };

  const handleAddMore = () => {
    scrollViewRef.current?.scrollTo({ y: Math.max(0, addSectionY - 12), animated: true });
    setTimeout(() => setMedOpen(true), 250);
  };

  const removeMedication = (index) => {
    const updated = [...prescriptionList];
    updated.splice(index, 1);
    setPrescriptionList(updated);
  };

  const handleDone = async () => {
    if (!diagnosis.trim()) {
      Alert.alert('Error', 'Please enter a diagnosis');
      return;
    }
    if (prescriptionList.length === 0) {
      Alert.alert('Error', 'Please add at least one medication to the prescription');
      return;
    }

    setSubmitting(true);
    try {
      // Create the visit
      const visitData = {
        patientId: patient._id || patient.id,
        diagnosis: diagnosis.trim(),
        notes: notes.trim(),
        bp: patient.bp,
        sugar: patient.sugar,
      };
      const visitResult = await createVisit(visitData);
      const visitId = visitResult._id || visitResult.id || visitResult.visit?._id || visitResult.visit?.id;

      // Create the prescription
      const prescriptionData = {
        visitId,
        patientId: patient._id || patient.id,
        medications: prescriptionList.map((med) => ({
          medicationId: med.medicationId,
          brandName: med.brandName,
          chemicalName: med.chemicalName,
          type: med.type,
          quantity: med.quantity,
          dosage: med.dosage,
          duration: med.duration,
          instructions: med.instructions,
          mrp: med.mrp,
        })),
      };
      await createPrescription(prescriptionData);

      Alert.alert(
        'Success',
        'Consultation completed! Prescription has been sent to the pharmacist.',
        [
          {
            text: 'OK',
            onPress: () => navigation.popToTop(),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to save consultation');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
    <ScrollView ref={scrollViewRef} style={styles.container} nestedScrollEnabled={true}>
      <View style={styles.content}>
        {/* Patient Info Card */}
        <Surface style={styles.patientCard} elevation={2}>
          <View style={styles.patientHeader}>
            <MaterialCommunityIcons name="account" size={40} color={COLORS.primary} />
            <View style={styles.patientInfo}>
              <Text style={styles.patientName}>{patient.name}</Text>
              <Text style={styles.patientDetails}>
                {patient.age} yrs | {patient.gender}
              </Text>
            </View>
            {visitCount > 0 && (
              <Chip icon="history" style={styles.visitChip}>
                Visit #{visitCount + 1}
              </Chip>
            )}
          </View>
          <View style={styles.vitalsRow}>
            {patient.bp ? (
              <Chip icon="heart-pulse" style={styles.vitalChip}>
                BP: {patient.bp}
              </Chip>
            ) : null}
            {patient.sugar ? (
              <Chip icon="water" style={styles.vitalChip}>
                Sugar: {patient.sugar}
              </Chip>
            ) : null}
          </View>
        </Surface>

        {/* Diagnosis & Notes */}
        <Text style={styles.sectionTitle}>Diagnosis & Notes</Text>
        <TextInput
          label="Diagnosis *"
          value={diagnosis}
          onChangeText={setDiagnosis}
          mode="outlined"
          style={styles.input}
          multiline
          numberOfLines={3}
          outlineColor={COLORS.textSecondary}
          activeOutlineColor={COLORS.primary}
        />
        <TextInput
          label="Additional Notes"
          value={notes}
          onChangeText={setNotes}
          mode="outlined"
          style={styles.input}
          multiline
          numberOfLines={2}
          outlineColor={COLORS.textSecondary}
          activeOutlineColor={COLORS.primary}
        />

        {/* Add Medication Section */}
        <Divider style={{ marginVertical: 16 }} />
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}
          onLayout={(e) => setAddSectionY(e.nativeEvent.layout.y)}
        >
          <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Add Medication</Text>
          {prescriptionList.length > 0 && (
            <Chip icon="cart" style={{ backgroundColor: '#E3F2FD' }} textStyle={{ color: COLORS.primary, fontWeight: '600' }}>
              Cart: {prescriptionList.length}
            </Chip>
          )}
        </View>

        <View style={{ zIndex: 5000 }}>
          <DropDownPicker
            open={typeOpen}
            value={selectedType}
            items={typeItems}
            setOpen={setTypeOpen}
            setValue={setSelectedType}
            setItems={setTypeItems}
            placeholder="Medication Type"
            style={styles.dropdown}
            dropDownContainerStyle={styles.dropdownList}
            listMode="SCROLLVIEW"
            zIndex={5000}
            zIndexInverse={1000}
          />
        </View>

        <View style={{ zIndex: 4000, marginTop: 12 }}>
          <DropDownPicker
            open={medOpen}
            value={selectedMed}
            items={medItems}
            setOpen={setMedOpen}
            setValue={setSelectedMed}
            setItems={setMedItems}
            placeholder="Search medication..."
            searchable={true}
            searchPlaceholder="Type brand or chemical name..."
            onChangeSearchText={(text) => {
              setMedSearchText(text);
              if (text.trim().length >= 3) {
                const q = text.trim().toLowerCase();
                const hasMatch = medItems.some(
                  (m) =>
                    m.brandName?.toLowerCase().includes(q) ||
                    m.chemicalName?.toLowerCase().includes(q)
                );
                if (!hasMatch) {
                  setWarningMessage(
                    `⚠️ NOT AVAILABLE IN PHARMACY\n\n"${text.trim()}" was not found in the pharmacy database${selectedType ? ` under ${selectedType}` : ''}.`
                  );
                  setWarningVisible(true);
                }
              }
            }}
            style={styles.dropdown}
            dropDownContainerStyle={[styles.dropdownList, { maxHeight: 200 }]}
            listMode="SCROLLVIEW"
            zIndex={4000}
            zIndexInverse={2000}
          />
        </View>

        <View style={styles.medFormRow}>
          <TextInput
            label="Quantity"
            value={quantity}
            onChangeText={setQuantity}
            mode="outlined"
            style={[styles.input, { flex: 1, marginRight: 8 }]}
            keyboardType="numeric"
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="Dosage (e.g., 1-0-1)"
            value={dosage}
            onChangeText={setDosage}
            mode="outlined"
            style={[styles.input, { flex: 1 }]}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />
        </View>

        <View style={styles.medFormRow}>
          <TextInput
            label="Duration (e.g., 5 days)"
            value={duration}
            onChangeText={setDuration}
            mode="outlined"
            style={[styles.input, { flex: 1, marginRight: 8 }]}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="Instructions"
            value={instructions}
            onChangeText={setInstructions}
            mode="outlined"
            style={[styles.input, { flex: 1 }]}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />
        </View>

        <Button
          mode="contained-tonal"
          onPress={handleAddMedication}
          style={styles.addButton}
          icon="cart-plus"
          buttonColor="#E3F2FD"
          textColor={COLORS.primary}
        >
          Add to Prescription Cart
        </Button>

        {/* Prescription Cart */}
        {prescriptionList.length > 0 && (
          <>
            <Divider style={{ marginVertical: 16 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
                Prescription Cart ({prescriptionList.length})
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.primary }}>
                Est. ₹{prescriptionList.reduce((sum, m) => sum + (m.mrp || 0) * (m.quantity || 1), 0).toFixed(2)}
              </Text>
            </View>

            {prescriptionList.map((med, index) => (
              <Surface key={index} style={styles.prescribedItem} elevation={1}>
                <View style={styles.prescribedHeader}>
                  <View style={styles.prescribedInfo}>
                    <Text style={styles.prescribedName}>{med.brandName}</Text>
                    <Text style={styles.prescribedChemical}>
                      {med.chemicalName} | {med.type}
                    </Text>
                  </View>
                  <IconButton
                    icon="close-circle"
                    iconColor={COLORS.error}
                    size={22}
                    onPress={() => removeMedication(index)}
                  />
                </View>
                <View style={[styles.prescribedDetails, { alignItems: 'center' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#E3F2FD', borderRadius: 16 }}>
                    <IconButton
                      icon="minus"
                      size={16}
                      iconColor={COLORS.primary}
                      style={{ margin: 0, width: 28, height: 28 }}
                      onPress={() => updateCartQuantity(index, -1)}
                    />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.primary, paddingHorizontal: 4 }}>
                      Qty: {med.quantity}
                    </Text>
                    <IconButton
                      icon="plus"
                      size={16}
                      iconColor={COLORS.primary}
                      style={{ margin: 0, width: 28, height: 28 }}
                      onPress={() => updateCartQuantity(index, 1)}
                    />
                  </View>
                  <Chip style={styles.detailChip} textStyle={{ fontSize: 11 }}>
                    {med.dosage}
                  </Chip>
                  {med.duration ? (
                    <Chip style={styles.detailChip} textStyle={{ fontSize: 11 }}>
                      {med.duration}
                    </Chip>
                  ) : null}
                </View>
                {med.instructions ? (
                  <Text style={styles.prescribedInstructions}>
                    📝 {med.instructions}
                  </Text>
                ) : null}
              </Surface>
            ))}

            <Button
              mode="outlined"
              onPress={handleAddMore}
              style={{ marginTop: 6, borderColor: COLORS.primary, borderRadius: 8 }}
              icon="plus-circle-outline"
              textColor={COLORS.primary}
            >
              Add More Medications
            </Button>
          </>
        )}

        {/* Done Button */}
        <Button
          mode="contained"
          onPress={handleDone}
          style={styles.doneButton}
          contentStyle={styles.doneButtonContent}
          labelStyle={styles.doneButtonLabel}
          loading={submitting}
          disabled={submitting}
          buttonColor={COLORS.accent}
          icon="check-circle"
        >
          Done - Send to Pharmacist
        </Button>
      </View>

      {/* Warning Dialog */}
      <Portal>
        <Dialog visible={warningVisible} onDismiss={() => setWarningVisible(false)}>
          <Dialog.Title style={{ color: COLORS.warning }}>
            ⚠️ Stock Warning
          </Dialog.Title>
          <Dialog.Content>
            <Paragraph>{warningMessage}</Paragraph>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setWarningVisible(false)} textColor={COLORS.primary}>
              OK, Understood
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>

    <Snackbar
      visible={cartSnackVisible}
      onDismiss={() => setCartSnackVisible(false)}
      duration={3000}
      action={{
        label: 'Add More',
        onPress: handleAddMore,
      }}
    >
      {cartSnackMessage}
    </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  patientCard: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: COLORS.card,
    marginBottom: 16,
  },
  patientHeader: {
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
  patientDetails: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  visitChip: {
    backgroundColor: '#E8EAF6',
  },
  vitalsRow: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  vitalChip: {
    backgroundColor: '#FFF3E0',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 12,
  },
  input: {
    marginBottom: 12,
    backgroundColor: COLORS.card,
  },
  dropdown: {
    borderColor: COLORS.textSecondary,
    backgroundColor: COLORS.card,
    minHeight: 50,
  },
  dropdownList: {
    borderColor: COLORS.textSecondary,
    backgroundColor: COLORS.card,
  },
  medFormRow: {
    flexDirection: 'row',
    marginTop: 12,
  },
  addButton: {
    marginTop: 8,
    borderRadius: 8,
  },
  prescribedItem: {
    borderRadius: 10,
    padding: 12,
    backgroundColor: COLORS.card,
    marginBottom: 10,
  },
  prescribedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  prescribedInfo: {
    flex: 1,
  },
  prescribedName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  prescribedChemical: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  prescribedDetails: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 6,
  },
  detailChip: {
    backgroundColor: '#E8F5E9',
    height: 28,
  },
  prescribedInstructions: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 6,
    fontStyle: 'italic',
  },
  doneButton: {
    marginTop: 24,
    borderRadius: 10,
  },
  doneButtonContent: {
    paddingVertical: 8,
  },
  doneButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
