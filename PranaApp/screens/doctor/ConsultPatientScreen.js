import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Surface,
  Badge,
  Divider,
  List,
  Chip,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DropDownPicker from 'react-native-dropdown-picker';
import { getPatients, createPatient, updatePatient, getPatientHistory } from '../../services/api';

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

export default function ConsultPatientScreen({ navigation }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [bp, setBp] = useState('');
  const [sugar, setSugar] = useState('');
  const [address, setAddress] = useState('');

  // Gender dropdown
  const [genderOpen, setGenderOpen] = useState(false);
  const [gender, setGender] = useState(null);
  const [genderItems, setGenderItems] = useState([
    { label: 'Male', value: 'Male' },
    { label: 'Female', value: 'Female' },
    { label: 'Other', value: 'Other' },
  ]);

  const [searchResults, setSearchResults] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [visitCount, setVisitCount] = useState(0);
  const [patientHistory, setPatientHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    const query = name.trim() || phone.trim();
    if (!query) {
      Alert.alert('Error', 'Please enter a patient name or phone number to search');
      return;
    }

    setSearching(true);
    try {
      const data = await getPatients(query);
      const patients = Array.isArray(data) ? data : (data?.patients || []);
      setSearchResults(patients);

      if (patients.length === 0) {
        Alert.alert('Not Found', 'No existing patient found. You can create a new record.');
      }
    } catch (error) {
      console.log('Search error:', error);
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const clearSelectedPatient = () => {
    setSelectedPatient(null);
    setVisitCount(0);
    setPatientHistory([]);
    setShowHistory(false);
  };

  const selectPatient = async (patient) => {
    setSelectedPatient(patient);
    setName(patient.name || '');
    setPhone(patient.phone || '');
    setAge(patient.age?.toString() || '');
    setGender(patient.gender || null);
    setBp(patient.bp || '');
    setSugar(patient.sugar?.toString() || '');
    setAddress(patient.address || '');
    setSearchResults([]);

    // Fetch patient history
    try {
      const history = await getPatientHistory(patient._id || patient.id);
      const visits = Array.isArray(history) ? history : (history?.visits || []);
      setPatientHistory(visits);
      setVisitCount(visits.length);
    } catch (error) {
      console.log('Error fetching history:', error);
      setPatientHistory([]);
      setVisitCount(0);
    }
  };

  const handleStartConsultation = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Patient name is required');
      return;
    }
    if (!age.trim()) {
      Alert.alert('Error', 'Patient age is required');
      return;
    }
    if (!gender) {
      Alert.alert('Error', 'Please select patient gender');
      return;
    }

    setLoading(true);
    try {
      let patientId = selectedPatient?._id || selectedPatient?.id;

      // Create new patient if not existing, otherwise update any missing/changed details
      if (!patientId) {
        const newPatient = await createPatient({
          name: name.trim(),
          phone: phone.trim(),
          age: parseInt(age),
          gender,
          bp: bp.trim(),
          sugar: sugar.trim(),
          address: address.trim(),
        });
        patientId = newPatient._id || newPatient.id || newPatient.patient?._id || newPatient.patient?.id;
        setSelectedPatient(newPatient.patient || newPatient);
      } else {
        await updatePatient(patientId, {
          name: name.trim(),
          phone: phone.trim(),
          age: parseInt(age),
          gender,
          bp: bp.trim(),
          sugar: sugar.trim(),
          address: address.trim(),
        });
      }

      navigation.navigate('Prescription', {
        patient: {
          _id: patientId,
          id: patientId,
          name: name.trim(),
          phone: phone.trim(),
          age: parseInt(age),
          gender,
          bp: bp.trim(),
          sugar: sugar.trim(),
          address: address.trim(),
        },
        visitCount,
      });
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to process patient');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} nestedScrollEnabled={true}>
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Patient Information</Text>

        {/* Name + Search */}
        <View style={styles.searchRow}>
          <TextInput
            label="Patient Name *"
            value={name}
            onChangeText={setName}
            mode="outlined"
            style={styles.searchInput}
            left={<TextInput.Icon icon="account" />}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />
          <Button
            mode="contained"
            onPress={handleSearch}
            loading={searching}
            disabled={searching}
            style={styles.searchButton}
            buttonColor={COLORS.secondary}
            compact
          >
            Search
          </Button>
        </View>

        {/* Search Results */}
        {searchResults.length > 0 && (
          <Surface style={styles.resultsCard} elevation={2}>
            <Text style={styles.resultsTitle}>
              Matching Patients ({searchResults.length}) — tap to select or ignore to add new
            </Text>
            {searchResults.map((patient, index) => (
              <TouchableOpacity
                key={patient._id || patient.id || index}
                onPress={() => selectPatient(patient)}
                style={styles.resultItem}
              >
                <View style={styles.resultInfo}>
                  <Text style={styles.resultName}>{patient.name}</Text>
                  <Text style={styles.resultDetails}>
                    {patient.age} yrs | {patient.gender}
                    {patient.phone ? ` | 📱 ${patient.phone}` : ''}
                    {patient.visitCount ? ` | ${patient.visitCount} visits` : ''}
                  </Text>
                  {patient.address ? (
                    <Text style={styles.resultDetails} numberOfLines={1}>
                      📍 {patient.address}
                    </Text>
                  ) : null}
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={24}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            ))}
          </Surface>
        )}

        {/* Selected Existing Patient Banner */}
        {selectedPatient && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={{ fontSize: 13, color: COLORS.primary, fontWeight: '600' }}>
              Existing patient selected
            </Text>
            <Button mode="text" compact onPress={clearSelectedPatient} textColor={COLORS.error}>
              Treat as New Patient
            </Button>
          </View>
        )}

        {/* Visit Count Badge */}
        {selectedPatient && visitCount > 0 && (
          <Surface style={styles.visitBadgeCard} elevation={1}>
            <MaterialCommunityIcons
              name="history"
              size={24}
              color={COLORS.primary}
            />
            <Text style={styles.visitBadgeText}>
              Visited <Text style={{ fontWeight: 'bold' }}>{visitCount}</Text> times
            </Text>
            <Badge style={styles.visitCountBadge}>{visitCount}</Badge>
          </Surface>
        )}

        {/* Phone Number */}
        <TextInput
          label="Phone Number (helps identify same-name patients)"
          value={phone}
          onChangeText={setPhone}
          mode="outlined"
          style={styles.input}
          keyboardType="phone-pad"
          left={<TextInput.Icon icon="phone" />}
          outlineColor={COLORS.textSecondary}
          activeOutlineColor={COLORS.primary}
        />

        {/* Patient Form Fields */}
        <View style={styles.formRow}>
          <TextInput
            label="Age *"
            value={age}
            onChangeText={setAge}
            mode="outlined"
            style={[styles.input, styles.halfInput]}
            keyboardType="numeric"
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />
          <View style={[styles.halfInput, { zIndex: 3000 }]}>
            <DropDownPicker
              open={genderOpen}
              value={gender}
              items={genderItems}
              setOpen={setGenderOpen}
              setValue={setGender}
              setItems={setGenderItems}
              placeholder="Gender *"
              style={styles.dropdown}
              dropDownContainerStyle={styles.dropdownContainer}
              listMode="SCROLLVIEW"
              zIndex={3000}
              zIndexInverse={1000}
            />
          </View>
        </View>

        <View style={styles.formRow}>
          <TextInput
            label="BP (e.g., 120/80)"
            value={bp}
            onChangeText={setBp}
            mode="outlined"
            style={[styles.input, styles.halfInput]}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="Sugar (mg/dL)"
            value={sugar}
            onChangeText={setSugar}
            mode="outlined"
            style={[styles.input, styles.halfInput]}
            keyboardType="numeric"
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />
        </View>

        <TextInput
          label="Address"
          value={address}
          onChangeText={setAddress}
          mode="outlined"
          style={styles.input}
          multiline
          numberOfLines={2}
          outlineColor={COLORS.textSecondary}
          activeOutlineColor={COLORS.primary}
        />

        {/* Previous Visit History */}
        {patientHistory.length > 0 && (
          <Surface style={styles.historyCard} elevation={1}>
            <TouchableOpacity
              style={styles.historyHeader}
              onPress={() => setShowHistory(!showHistory)}
            >
              <Text style={styles.historyTitle}>
                Previous Visit History ({patientHistory.length})
              </Text>
              <MaterialCommunityIcons
                name={showHistory ? 'chevron-up' : 'chevron-down'}
                size={24}
                color={COLORS.primary}
              />
            </TouchableOpacity>

            {showHistory && (
              <View style={styles.historyList}>
                {patientHistory.map((visit, index) => (
                  <View key={visit._id || index} style={styles.historyItem}>
                    <Divider style={{ marginBottom: 8 }} />
                    <View style={styles.historyItemHeader}>
                      <Chip
                        icon="calendar"
                        style={styles.dateChip}
                        textStyle={{ fontSize: 11 }}
                      >
                        {new Date(visit.date || visit.createdAt).toLocaleDateString()}
                      </Chip>
                    </View>
                    {visit.diagnosis && (
                      <Text style={styles.historyDiagnosis}>
                        Diagnosis: {visit.diagnosis}
                      </Text>
                    )}
                    {visit.notes && (
                      <Text style={styles.historyNotes}>Notes: {visit.notes}</Text>
                    )}
                    {visit.prescriptions?.length > 0 && (
                      <View style={styles.historyMeds}>
                        <Text style={styles.historyMedsTitle}>Medications:</Text>
                        {visit.prescriptions.flatMap((rx) => rx.items || [rx]).map((item, idx) => (
                          <Text key={idx} style={styles.historyMedItem}>
                            • {item.brandName || item.medication?.brandName || 'Medication'}{' '}
                            {item.quantity ? `(Qty: ${item.quantity})` : ''}{' '}
                            {item.dosage ? `(${item.dosage})` : ''}{' '}
                            {item.duration ? `- ${item.duration}` : ''}
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}
          </Surface>
        )}

        {/* Start Consultation Button */}
        <Button
          mode="contained"
          onPress={handleStartConsultation}
          style={styles.startButton}
          contentStyle={styles.startButtonContent}
          labelStyle={styles.startButtonLabel}
          loading={loading}
          disabled={loading}
          buttonColor={COLORS.accent}
          icon="stethoscope"
        >
          Start Consultation
        </Button>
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
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 16,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginRight: 8,
    backgroundColor: COLORS.card,
  },
  searchButton: {
    marginTop: 6,
    borderRadius: 8,
  },
  resultsCard: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    backgroundColor: COLORS.card,
  },
  resultsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    marginBottom: 4,
  },
  resultInfo: {
    flex: 1,
  },
  resultName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  resultDetails: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  visitBadgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#E3F2FD',
    marginBottom: 16,
  },
  visitBadgeText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: COLORS.primary,
  },
  visitCountBadge: {
    backgroundColor: COLORS.primary,
  },
  formRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  input: {
    marginBottom: 12,
    backgroundColor: COLORS.card,
  },
  halfInput: {
    width: '48%',
  },
  dropdown: {
    borderColor: COLORS.textSecondary,
    backgroundColor: COLORS.card,
    minHeight: 56,
  },
  dropdownContainer: {
    borderColor: COLORS.textSecondary,
    backgroundColor: COLORS.card,
  },
  historyCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    marginTop: 8,
    backgroundColor: COLORS.card,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
  },
  historyList: {
    marginTop: 8,
  },
  historyItem: {
    marginBottom: 12,
  },
  historyItemHeader: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  dateChip: {
    height: 28,
    backgroundColor: '#E8EAF6',
  },
  historyDiagnosis: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '500',
    marginBottom: 2,
  },
  historyNotes: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  historyMeds: {
    marginTop: 4,
  },
  historyMedsTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  historyMedItem: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 8,
  },
  startButton: {
    marginTop: 16,
    borderRadius: 10,
  },
  startButtonContent: {
    paddingVertical: 8,
  },
  startButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
