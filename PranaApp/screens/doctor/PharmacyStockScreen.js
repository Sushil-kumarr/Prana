import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import {
  Text,
  TextInput,
  Surface,
  Chip,
  ActivityIndicator,
  Button,
  Portal,
  Dialog,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { getMedications, updateMedication } from '../../services/api';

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

const SECTIONS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function PharmacyStockScreen({ navigation }) {
  const { isPharmacist } = useAuth();
  const [medications, setMedications] = useState([]);
  const [filteredMeds, setFilteredMeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState(null);

  // Restock modal state
  const [restockVisible, setRestockVisible] = useState(false);
  const [restockMed, setRestockMed] = useState(null);
  const [addStrips, setAddStrips] = useState('');
  const [addBoxes, setAddBoxes] = useState('');
  const [restockExpiry, setRestockExpiry] = useState('');
  const [restocking, setRestocking] = useState(false);

  // Remove stock modal state
  const [removeVisible, setRemoveVisible] = useState(false);
  const [removeMed, setRemoveMed] = useState(null);
  const [removeStrips, setRemoveStrips] = useState('');
  const [removeBoxes, setRemoveBoxes] = useState('');
  const [removeTablets, setRemoveTablets] = useState('');
  const [removeClosetQty, setRemoveClosetQty] = useState('');
  const [removing, setRemoving] = useState(false);

  const openRemoveStock = (med) => {
    setRemoveMed(med);
    setRemoveStrips('');
    setRemoveBoxes('');
    setRemoveTablets('');
    setRemoveClosetQty('');
    setRemoveVisible(true);
  };

  const handleRemoveSubmit = async () => {
    const stripsToRem = parseInt(removeStrips, 10) || 0;
    const boxesToRem = parseInt(removeBoxes, 10) || 0;
    const tabletsToRem = parseInt(removeTablets, 10) || 0;
    const closetToRem = parseInt(removeClosetQty, 10) || 0;

    if (stripsToRem <= 0 && boxesToRem <= 0 && tabletsToRem <= 0 && closetToRem <= 0) {
      Alert.alert('Enter Quantity', 'Please enter strips, boxes, tablets, or closet qty to remove.');
      return;
    }

    const currStrips = removeMed.quantityStrips ?? removeMed.quantity_strips ?? 0;
    const currBoxes = removeMed.quantityBoxes ?? removeMed.quantity_boxes ?? 0;
    const currCloset = removeMed.closetQuantity ?? removeMed.closet_quantity ?? 0;
    const tabsPerStrip = removeMed.tabletsPerStrip ?? removeMed.tablets_per_strip ?? 10;

    const stripsFromTablets = tabletsToRem > 0 ? Math.ceil(tabletsToRem / tabsPerStrip) : 0;
    const totalStripsToRem = stripsToRem + stripsFromTablets;

    if (totalStripsToRem > currStrips || boxesToRem > currBoxes || closetToRem > currCloset) {
      Alert.alert(
        'Insufficient Stock',
        `Cannot remove more than available.\nAvailable: ${currStrips} strips, ${currBoxes} boxes${currCloset > 0 ? `, ${currCloset} in closet` : ''}.`
      );
      return;
    }

    setRemoving(true);
    try {
      const newStrips = Math.max(0, currStrips - totalStripsToRem);
      const newBoxes = Math.max(0, currBoxes - boxesToRem);
      const newCloset = Math.max(0, currCloset - closetToRem);

      await updateMedication(removeMed.id || removeMed._id, {
        quantity_strips: newStrips,
        quantity_boxes: newBoxes,
        closet_quantity: newCloset,
      });
      setRemoveVisible(false);
      await fetchMedications();
      Alert.alert('Stock Updated', `Removed stock from "${removeMed.brandName}". Remaining: ${newStrips} strips.`);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to remove stock');
    } finally {
      setRemoving(false);
    }
  };

  const openRestock = (med) => {
    setRestockMed(med);
    setAddStrips('');
    setAddBoxes('');
    setRestockExpiry(med.expiryDate || '');
    setRestockVisible(true);
  };

  const handleRestockSubmit = async () => {
    const stripsToAdd = parseInt(addStrips, 10) || 0;
    const boxesToAdd = parseInt(addBoxes, 10) || 0;
    if (stripsToAdd <= 0 && boxesToAdd <= 0) {
      Alert.alert('Enter Quantity', 'Please enter strips or boxes to add.');
      return;
    }
    if (restockExpiry.trim()) {
      const exp = new Date(restockExpiry.trim() + 'T23:59:59');
      if (!isNaN(exp.getTime()) && exp < new Date()) {
        Alert.alert('Expired Medication Blocked', 'Cannot restock with an expired date.');
        return;
      }
    }
    setRestocking(true);
    try {
      const newStrips = (restockMed.quantityStrips ?? restockMed.quantity_strips ?? 0) + stripsToAdd;
      const newBoxes = (restockMed.quantityBoxes ?? restockMed.quantity_boxes ?? 0) + boxesToAdd;
      await updateMedication(restockMed.id || restockMed._id, {
        quantity_strips: newStrips,
        quantity_boxes: newBoxes,
        expiry_date: restockExpiry.trim() || undefined,
      });
      setRestockVisible(false);
      await fetchMedications();
      Alert.alert('Restocked', `Updated "${restockMed.brandName}" stock to ${newStrips} strips.`);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to restock medication');
    } finally {
      setRestocking(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchMedications();
    }, [])
  );

  const fetchMedications = async () => {
    setLoading(true);
    try {
      const data = await getMedications();
      const meds = Array.isArray(data) ? data : (data?.medications || []);
      setMedications(meds);
      setFilteredMeds(meds);
    } catch (error) {
      console.log('Error fetching medications:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterMedications = (search, section) => {
    let filtered = [...medications];

    if (section) {
      filtered = filtered.filter(
        (med) => med.section?.toUpperCase() === section
      );
    }

    if (search) {
      const query = search.toLowerCase();
      filtered = filtered.filter(
        (med) =>
          med.brandName?.toLowerCase().includes(query) ||
          (med.chemicalName || med.chemicalComposition || '').toLowerCase().includes(query)
      );
    }

    setFilteredMeds(filtered);
  };

  const handleSearch = (text) => {
    setSearchQuery(text);
    filterMedications(text, selectedSection);
  };

  const handleSectionFilter = (section) => {
    const newSection = selectedSection === section ? null : section;
    setSelectedSection(newSection);
    filterMedications(searchQuery, newSection);
  };

  const getStockColor = (qty) => {
    const quantity = qty || 0;
    if (quantity === 0) return COLORS.error;
    if (quantity < 5) return COLORS.warning;
    return COLORS.accent;
  };

  const getStockLabel = (qty) => {
    const quantity = qty || 0;
    if (quantity === 0) return 'Out of Stock';
    if (quantity < 5) return 'Low Stock';
    return 'In Stock';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ marginTop: 12, color: COLORS.textSecondary }}>
          Loading stock...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search */}
      <View style={styles.searchContainer}>
        <TextInput
          label="Search medications"
          value={searchQuery}
          onChangeText={handleSearch}
          mode="outlined"
          style={styles.searchInput}
          left={<TextInput.Icon icon="magnify" />}
          right={
            searchQuery ? (
              <TextInput.Icon
                icon="close"
                onPress={() => handleSearch('')}
              />
            ) : null
          }
          outlineColor={COLORS.textSecondary}
          activeOutlineColor={COLORS.primary}
        />
      </View>

      {/* Section Filter Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.sectionScroll}
        contentContainerStyle={styles.sectionContainer}
      >
        {SECTIONS.map((section) => (
          <TouchableOpacity
            key={section}
            onPress={() => handleSectionFilter(section)}
          >
            <Chip
              style={[
                styles.sectionChip,
                selectedSection === section && styles.sectionChipActive,
              ]}
              textStyle={[
                styles.sectionChipText,
                selectedSection === section && styles.sectionChipTextActive,
              ]}
            >
              {section}
            </Chip>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Results Count */}
      <Text style={styles.resultCount}>
        {filteredMeds.length} medication{filteredMeds.length !== 1 ? 's' : ''} found
      </Text>

      {/* Medications List */}
      {filteredMeds.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="pill-off" size={64} color={COLORS.textSecondary} />
          <Text style={styles.emptyText}>No medications found</Text>
        </View>
      ) : (
        <FlatList
          data={filteredMeds}
          keyExtractor={(item, index) => item._id || item.id || index.toString()}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          renderItem={({ item }) => {
            const qty = item.quantity || item.quantityStrips || 0;
            const stockColor = getStockColor(qty);
            const stockLabel = getStockLabel(qty);

            return (
              <Surface
                style={[styles.medCard, { borderLeftColor: stockColor, borderLeftWidth: 4 }]}
                elevation={1}
              >
                <View style={styles.medRow}>
                  <View style={styles.medInfo}>
                    <Text style={styles.medBrand}>
                      {item.brandName}{item.variant ? ` (${item.variant})` : ''}
                    </Text>
                    <Text style={styles.medChemical}>
                      {item.chemicalName || item.chemicalComposition || 'N/A'}
                    </Text>
                    <View style={styles.medMeta}>
                      <View style={[styles.badgePill, { backgroundColor: stockColor + '20' }]}>
                        <Text style={[styles.badgeText, { color: stockColor }]}>
                          {stockLabel} ({qty})
                        </Text>
                      </View>
                      {item.type ? (
                        <View style={[styles.badgePill, { backgroundColor: '#E8EAF6' }]}>
                          <Text style={[styles.badgeText, { color: COLORS.secondary }]}>
                            {item.type}
                          </Text>
                        </View>
                      ) : null}
                      {item.tabletsPerStrip ? (
                        <View style={[styles.badgePill, { backgroundColor: '#E8EAF6' }]}>
                          <Text style={[styles.badgeText, { color: COLORS.secondary }]}>
                            {item.tabletsPerStrip}/strip
                          </Text>
                        </View>
                      ) : null}
                      {item.closetNumber && item.closetNumber !== 'None' && (item.closetQuantity || 0) > 0 ? (
                        <View style={[styles.badgePill, { backgroundColor: '#FFF3E0' }]}>
                          <Text style={[styles.badgeText, { color: '#E65100' }]}>
                            Closet {item.closetNumber}: {item.closetQuantity}
                          </Text>
                        </View>
                      ) : null}
                      {item.expiryDate ? (
                        <View
                          style={[
                            styles.badgePill,
                            {
                              backgroundColor:
                                item.expiryStatus === 'expired'
                                  ? '#FFEBEE'
                                  : item.expiryStatus === 'expiring_soon'
                                    ? '#FFF3E0'
                                    : '#E8F5E9',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeText,
                              {
                                color:
                                  item.expiryStatus === 'expired'
                                    ? COLORS.error
                                    : item.expiryStatus === 'expiring_soon'
                                      ? COLORS.warning
                                      : COLORS.accent,
                              },
                            ]}
                          >
                            {item.expiryStatus === 'expired'
                              ? `EXPIRED (${item.expiryDate})`
                              : item.expiryStatus === 'expiring_soon'
                                ? `Expiring in ${item.daysToExpiry}d (${item.expiryDate})`
                                : `Exp: ${item.expiryDate}`}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    {isPharmacist() && qty === 0 && (
                      <Button
                        mode="contained-tonal"
                        icon="package-up"
                        compact
                        onPress={() => openRestock(item)}
                        style={{ marginTop: 10, alignSelf: 'flex-start', borderRadius: 8 }}
                        buttonColor="#E3F2FD"
                        textColor={COLORS.primary}
                      >
                        Restock
                      </Button>
                    )}
                  </View>
                  <View style={styles.medRight}>
                    <Text style={styles.mrpLabel}>MRP</Text>
                    <Text style={styles.mrpValue}>₹{item.mrp || 0}</Text>
                    {item.section ? (
                      <View style={[styles.badgePill, { backgroundColor: '#FFF3E0', marginTop: 6 }]}>
                        <Text style={[styles.badgeText, { color: '#E65100' }]}>
                          Sec {item.section}
                        </Text>
                      </View>
                    ) : null}
                    {isPharmacist() && qty > 0 && (
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                        <TouchableOpacity onPress={() => openRestock(item)}>
                          <Text style={{ fontSize: 12, color: COLORS.primary, fontWeight: '600' }}>
                            + Restock
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => openRemoveStock(item)}>
                          <Text style={{ fontSize: 12, color: COLORS.error, fontWeight: '600' }}>
                            - Remove
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              </Surface>
            );
          }}
        />
      )}
      {/* Restock Modal */}
      <Portal>
        <Dialog visible={restockVisible} onDismiss={() => setRestockVisible(false)}>
          <Dialog.Title>Restock {restockMed?.brandName}</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Add Strips / Units"
              value={addStrips}
              onChangeText={setAddStrips}
              mode="outlined"
              keyboardType="numeric"
              style={{ marginBottom: 10, backgroundColor: COLORS.card }}
            />
            <TextInput
              label="Add Boxes (optional)"
              value={addBoxes}
              onChangeText={setAddBoxes}
              mode="outlined"
              keyboardType="numeric"
              style={{ marginBottom: 10, backgroundColor: COLORS.card }}
            />
            <TextInput
              label="Expiry Date (YYYY-MM-DD, optional)"
              value={restockExpiry}
              onChangeText={setRestockExpiry}
              mode="outlined"
              placeholder="e.g. 2027-08-31"
              style={{ backgroundColor: COLORS.card }}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setRestockVisible(false)}>Cancel</Button>
            <Button onPress={handleRestockSubmit} loading={restocking} disabled={restocking}>
              Save Stock
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={removeVisible} onDismiss={() => setRemoveVisible(false)}>
          <Dialog.Title style={{ color: COLORS.error }}>
            Remove Stock: {removeMed?.brandName}
          </Dialog.Title>
          <Dialog.Content>
            <Text style={{ fontSize: 12, color: COLORS.textSecondary, marginBottom: 10 }}>
              Available: {removeMed?.quantityStrips ?? 0} strips, {removeMed?.quantityBoxes ?? 0} boxes
              {(removeMed?.closetQuantity || 0) > 0 ? `, ${removeMed.closetQuantity} in Closet ${removeMed.closetNumber}` : ''}
              {removeMed?.tabletsPerStrip ? ` (${removeMed.tabletsPerStrip} tabs/strip)` : ''}
            </Text>
            <TextInput
              label="Remove Strips / Units"
              value={removeStrips}
              onChangeText={setRemoveStrips}
              mode="outlined"
              keyboardType="numeric"
              style={{ marginBottom: 8, backgroundColor: COLORS.card }}
            />
            <TextInput
              label="Remove Tablets (auto-deducts strips)"
              value={removeTablets}
              onChangeText={setRemoveTablets}
              mode="outlined"
              keyboardType="numeric"
              style={{ marginBottom: 8, backgroundColor: COLORS.card }}
            />
            <TextInput
              label="Remove Boxes"
              value={removeBoxes}
              onChangeText={setRemoveBoxes}
              mode="outlined"
              keyboardType="numeric"
              style={{ marginBottom: 8, backgroundColor: COLORS.card }}
            />
            {(removeMed?.closetQuantity || 0) > 0 && (
              <TextInput
                label={`Remove from Closet ${removeMed?.closetNumber}`}
                value={removeClosetQty}
                onChangeText={setRemoveClosetQty}
                mode="outlined"
                keyboardType="numeric"
                style={{ backgroundColor: COLORS.card }}
              />
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setRemoveVisible(false)}>Cancel</Button>
            <Button
              onPress={handleRemoveSubmit}
              loading={removing}
              disabled={removing}
              textColor={COLORS.error}
            >
              Remove Stock
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  searchContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  searchInput: {
    backgroundColor: COLORS.card,
  },
  sectionScroll: {
    maxHeight: 48,
  },
  sectionContainer: {
    paddingHorizontal: 16,
    gap: 6,
    alignItems: 'center',
  },
  sectionChip: {
    backgroundColor: COLORS.card,
    height: 32,
  },
  sectionChipActive: {
    backgroundColor: COLORS.primary,
  },
  sectionChipText: {
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  sectionChipTextActive: {
    color: '#FFFFFF',
  },
  resultCount: {
    fontSize: 13,
    color: COLORS.textSecondary,
    paddingHorizontal: 16,
    paddingVertical: 8,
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
  medCard: {
    borderRadius: 10,
    padding: 14,
    backgroundColor: COLORS.card,
    marginBottom: 10,
  },
  medRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  medInfo: {
    flex: 1,
    marginRight: 12,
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
  medMeta: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 6,
    flexWrap: 'wrap',
  },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  stockChip: {
    height: 26,
  },
  stockChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  typeChip: {
    height: 26,
    backgroundColor: '#E8EAF6',
  },
  typeChipText: {
    fontSize: 11,
    color: COLORS.secondary,
  },
  medRight: {
    alignItems: 'flex-end',
  },
  mrpLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  mrpValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  sectionLabelChip: {
    marginTop: 6,
    height: 22,
    backgroundColor: '#FFF3E0',
  },
});
