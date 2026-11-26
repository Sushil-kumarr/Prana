import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import {
  Text,
  TextInput,
  Surface,
  Chip,
  Divider,
  ActivityIndicator,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getPatients, getPatientHistory } from '../../services/api';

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

export default function PatientHistoryScreen({ navigation }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientHistory, setPatientHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchPatients();
    }, [])
  );

  const fetchPatients = async (search = '') => {
    setLoading(true);
    try {
      const data = await getPatients(search);
      const list = Array.isArray(data) ? data : (data?.patients || []);
      setPatients(list);
    } catch (error) {
      console.log('Error fetching patients:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (text) => {
    setSearchQuery(text);
    if (text.length >= 2) {
      fetchPatients(text);
    } else if (text.length === 0) {
      fetchPatients();
    }
  };

  const viewPatientHistory = async (patient) => {
    setSelectedPatient(patient);
    setHistoryLoading(true);
    try {
      const data = await getPatientHistory(patient._id || patient.id);
      const visits = Array.isArray(data) ? data : (data?.visits || []);
      setPatientHistory(visits);
    } catch (error) {
      console.log('Error fetching history:', error);
      setPatientHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const goBack = () => {
    setSelectedPatient(null);
    setPatientHistory([]);
  };

  if (selectedPatient) {
    return (
      <View style={styles.container}>
        {/* Patient Detail Header */}
        <Surface style={styles.detailHeader} elevation={2}>
          <TouchableOpacity onPress={goBack} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.primary} />
            <Text style={styles.backText}>Back to List</Text>
          </TouchableOpacity>
          <View style={styles.detailPatientInfo}>
            <MaterialCommunityIcons name="account-circle" size={48} color={COLORS.primary} />
            <View style={styles.detailPatientText}>
              <Text style={styles.detailName}>{selectedPatient.name}</Text>
              <Text style={styles.detailMeta}>
                {selectedPatient.age} yrs | {selectedPatient.gender}
                {selectedPatient.address ? ` | ${selectedPatient.address}` : ''}
              </Text>
            </View>
          </View>
        </Surface>

        <Text style={styles.historyTitle}>
          Visit History ({patientHistory.length} visits)
        </Text>

        {historyLoading ? (
          <ActivityIndicator style={{ marginTop: 40 }} size="large" color={COLORS.primary} />
        ) : patientHistory.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="clipboard-text-off" size={64} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>No visit history found</Text>
          </View>
        ) : (
          <FlatList
            data={patientHistory}
            keyExtractor={(item, index) => item._id || item.id || index.toString()}
            contentContainerStyle={{ padding: 16 }}
            renderItem={({ item }) => (
              <Surface style={styles.visitCard} elevation={1}>
                <View style={styles.visitHeader}>
                  <Chip icon="calendar" style={styles.dateChip}>
                    {new Date(item.date || item.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Chip>
                </View>

                {item.bp && (
                  <View style={styles.vitalsRow}>
                    <Chip icon="heart-pulse" style={styles.vitalChip} textStyle={{ fontSize: 11 }}>
                      BP: {item.bp}
                    </Chip>
                    {item.sugar && (
                      <Chip icon="water" style={styles.vitalChip} textStyle={{ fontSize: 11 }}>
                        Sugar: {item.sugar}
                      </Chip>
                    )}
                  </View>
                )}

                {item.diagnosis && (
                  <View style={styles.diagnosisSection}>
                    <Text style={styles.diagnosisLabel}>Diagnosis:</Text>
                    <Text style={styles.diagnosisText}>{item.diagnosis}</Text>
                  </View>
                )}

                {item.notes && (
                  <View style={styles.notesSection}>
                    <Text style={styles.notesLabel}>Notes:</Text>
                    <Text style={styles.notesText}>{item.notes}</Text>
                  </View>
                )}

                {(item.prescriptions?.length > 0 || item.medications?.length > 0) && (
                  <View style={styles.medsSection}>
                    <Text style={styles.medsLabel}>Medications:</Text>
                    {(item.prescriptions
                      ? item.prescriptions.flatMap((rx) => rx.items || [rx])
                      : item.medications || []
                    ).map((rx, idx) => (
                      <View key={idx} style={styles.medItem}>
                        <Text style={styles.medName}>
                          • {rx.brandName || rx.medication?.brandName || 'Medication'}
                        </Text>
                        <Text style={styles.medDetails}>
                          {rx.dosage ? `Dosage: ${rx.dosage}` : ''}
                          {rx.duration ? ` | Duration: ${rx.duration}` : ''}
                          {rx.quantity ? ` | Qty: ${rx.quantity}` : ''}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </Surface>
            )}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          label="Search patients by name or phone"
          value={searchQuery}
          onChangeText={handleSearch}
          mode="outlined"
          style={styles.searchInput}
          left={<TextInput.Icon icon="magnify" />}
          right={
            searchQuery ? (
              <TextInput.Icon
                icon="close"
                onPress={() => {
                  setSearchQuery('');
                  fetchPatients();
                }}
              />
            ) : null
          }
          outlineColor={COLORS.textSecondary}
          activeOutlineColor={COLORS.primary}
        />
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color={COLORS.primary} />
      ) : patients.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="account-search" size={64} color={COLORS.textSecondary} />
          <Text style={styles.emptyText}>No patients found</Text>
          <Text style={styles.emptySubtext}>Try a different search term</Text>
        </View>
      ) : (
        <FlatList
          data={patients}
          keyExtractor={(item, index) => item._id || item.id || index.toString()}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => viewPatientHistory(item)}>
              <Surface style={styles.patientCard} elevation={1}>
                <View style={styles.patientRow}>
                  <View style={styles.patientIconBg}>
                    <MaterialCommunityIcons
                      name="account"
                      size={28}
                      color={COLORS.primary}
                    />
                  </View>
                  <View style={styles.patientInfo}>
                    <Text style={styles.patientName}>{item.name}</Text>
                    <Text style={styles.patientMeta}>
                      {item.age} yrs | {item.gender}
                      {item.phone ? ` | 📱 ${item.phone}` : ''}
                    </Text>
                    {item.address ? (
                      <Text style={styles.patientMeta} numberOfLines={1}>
                        📍 {item.address}
                      </Text>
                    ) : null}
                  </View>
                  {(item.visitCount || item.visits?.length) ? (
                    <Chip style={styles.countChip}>
                      {item.visitCount || item.visits?.length} visits
                    </Chip>
                  ) : null}
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={24}
                    color={COLORS.textSecondary}
                  />
                </View>
              </Surface>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  searchContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  searchInput: {
    backgroundColor: COLORS.card,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    color: COLORS.textSecondary,
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  patientCard: {
    borderRadius: 10,
    padding: 14,
    backgroundColor: COLORS.card,
    marginBottom: 10,
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  patientIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  patientInfo: {
    flex: 1,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  patientMeta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  countChip: {
    marginRight: 8,
    backgroundColor: '#E8F5E9',
    height: 28,
  },

  // Detail View
  detailHeader: {
    padding: 16,
    backgroundColor: COLORS.card,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  backText: {
    fontSize: 15,
    color: COLORS.primary,
    marginLeft: 6,
    fontWeight: '500',
  },
  detailPatientInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailPatientText: {
    marginLeft: 12,
  },
  detailName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  detailMeta: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    padding: 16,
    paddingBottom: 4,
  },
  visitCard: {
    borderRadius: 12,
    padding: 14,
    backgroundColor: COLORS.card,
    marginBottom: 12,
  },
  visitHeader: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  dateChip: {
    backgroundColor: '#E8EAF6',
  },
  vitalsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  vitalChip: {
    backgroundColor: '#FFF3E0',
  },
  diagnosisSection: {
    marginBottom: 6,
  },
  diagnosisLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  diagnosisText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  notesSection: {
    marginBottom: 6,
  },
  notesLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  notesText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  medsSection: {
    marginTop: 6,
  },
  medsLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  medItem: {
    marginLeft: 8,
    marginBottom: 4,
  },
  medName: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  medDetails: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginLeft: 12,
  },
});
