import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import {
  Text,
  Surface,
  Chip,
  ActivityIndicator,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getMedicationsBySection, getMedications } from '../../services/api';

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
const CLOSETS = ['1', '2', '3', '4', '5', '6'];

export default function StockBySectionScreen({ navigation }) {
  const [viewMode, setViewMode] = useState('sections'); // 'sections' | 'closets'
  const [sectionData, setSectionData] = useState({});
  const [allMedications, setAllMedications] = useState([]);
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedCloset, setSelectedCloset] = useState('1');
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await getMedications();
      const meds = Array.isArray(data) ? data : (data?.medications || []);
      setAllMedications(meds);

      // Group by section
      const grouped = {};
      SECTIONS.forEach((s) => {
        grouped[s] = [];
      });
      meds.forEach((med) => {
        const section = (med.section || '').toUpperCase();
        if (grouped[section]) {
          grouped[section].push(med);
        }
      });
      setSectionData(grouped);
    } catch (error) {
      console.log('Error fetching stock:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStockColor = (qty) => {
    const quantity = qty || 0;
    if (quantity === 0) return COLORS.error;
    if (quantity < 5) return COLORS.warning;
    return COLORS.accent;
  };

  const getSectionMeds = () => {
    if (viewMode === 'closets') {
      return allMedications.filter(
        (med) => String(med.closetNumber || '') === selectedCloset
      );
    }
    if (sectionData[selectedSection]) {
      return sectionData[selectedSection];
    }
    return allMedications.filter(
      (med) => (med.section || '').toUpperCase() === selectedSection
    );
  };

  const currentMeds = getSectionMeds();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ marginTop: 12, color: COLORS.textSecondary }}>
          Loading stock data...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* View Mode Switch: Sections (A-Z) vs Closets (1-6) */}
      <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, gap: 8, backgroundColor: COLORS.card }}>
        <TouchableOpacity
          onPress={() => setViewMode('sections')}
          style={[styles.tabItem, { flex: 1 }, viewMode === 'sections' && styles.tabItemActive]}
        >
          <Text style={[styles.tabText, viewMode === 'sections' && styles.tabTextActive]}>
            Sections (A-Z)
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setViewMode('closets')}
          style={[styles.tabItem, { flex: 1 }, viewMode === 'closets' && styles.tabItemActive]}
        >
          <Text style={[styles.tabText, viewMode === 'closets' && styles.tabTextActive]}>
            Extra Closets (1-6)
          </Text>
        </TouchableOpacity>
      </View>

      {/* Section or Closet Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabScroll}
        contentContainerStyle={styles.tabContainer}
      >
        {(viewMode === 'sections' ? SECTIONS : CLOSETS).map((key) => {
          const count =
            viewMode === 'sections'
              ? (sectionData[key] || []).length
              : allMedications.filter((m) => String(m.closetNumber || '') === key).length;
          const isActive = viewMode === 'sections' ? selectedSection === key : selectedCloset === key;

          return (
            <TouchableOpacity
              key={key}
              onPress={() => (viewMode === 'sections' ? setSelectedSection(key) : setSelectedCloset(key))}
            >
              <View
                style={[
                  styles.tabItem,
                  isActive && styles.tabItemActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    isActive && styles.tabTextActive,
                  ]}
                >
                  {viewMode === 'sections' ? key : `Closet ${key}`}
                </Text>
                {count > 0 && (
                  <Text
                    style={[
                      styles.tabCount,
                      isActive && styles.tabCountActive,
                    ]}
                  >
                    {count}
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          {viewMode === 'sections' ? `Section ${selectedSection}` : `Closet ${selectedCloset} (Extra Stock)`}
        </Text>
        <Text style={styles.sectionCount}>
          {currentMeds.length} medication{currentMeds.length !== 1 ? 's' : ''}
        </Text>
      </View>

      {/* Medications List */}
      {currentMeds.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            name="package-variant-remove"
            size={64}
            color={COLORS.textSecondary}
          />
          <Text style={styles.emptyText}>
            No medications in Section {selectedSection}
          </Text>
        </View>
      ) : (
        <FlatList
          data={currentMeds}
          keyExtractor={(item, index) => item._id || item.id || index.toString()}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          renderItem={({ item }) => {
            const qty = item.quantity || item.quantityStrips || 0;
            const stockColor = getStockColor(qty);

            return (
              <Surface
                style={[
                  styles.medCard,
                  { borderLeftColor: stockColor, borderLeftWidth: 4 },
                ]}
                elevation={1}
              >
                <View style={styles.medHeader}>
                  <Text style={styles.medBrand}>
                    {item.brandName}{item.variant ? ` (${item.variant})` : ''}
                  </Text>
                  <View style={[styles.badgePill, { backgroundColor: stockColor + '20' }]}>
                    <Text style={[styles.badgeText, { color: stockColor }]}>
                      {qty} in stock
                    </Text>
                  </View>
                </View>

                <Text style={styles.medChemical}>
                  {item.chemicalName || item.chemicalComposition || 'N/A'}
                </Text>

                <View style={styles.medDetails}>
                  {item.type ? (
                    <View style={[styles.badgePill, { backgroundColor: '#E8EAF6' }]}>
                      <Text style={[styles.badgeText, { color: COLORS.secondary }]}>
                        {item.type}
                      </Text>
                    </View>
                  ) : null}
                  <View style={[styles.badgePill, { backgroundColor: '#E8EAF6' }]}>
                    <Text style={[styles.badgeText, { color: COLORS.secondary }]}>
                      MRP: ₹{item.mrp || 0}
                    </Text>
                  </View>
                  {item.tabletsPerStrip ? (
                    <View style={[styles.badgePill, { backgroundColor: '#E8EAF6' }]}>
                      <Text style={[styles.badgeText, { color: COLORS.secondary }]}>
                        {item.tabletsPerStrip}/strip
                      </Text>
                    </View>
                  ) : null}
                  {item.quantityBoxes !== undefined ? (
                    <View style={[styles.badgePill, { backgroundColor: '#E8EAF6' }]}>
                      <Text style={[styles.badgeText, { color: COLORS.secondary }]}>
                        {item.quantityBoxes} boxes
                      </Text>
                    </View>
                  ) : null}
                  {item.closetNumber && item.closetNumber !== 'None' ? (
                    <View style={[styles.badgePill, { backgroundColor: '#FFF3E0' }]}>
                      <Text style={[styles.badgeText, { color: '#E65100' }]}>
                        Closet {item.closetNumber}: {item.closetQuantity || 0}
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
                            ? `Expiring in ${item.daysToExpiry}d`
                            : `Exp: ${item.expiryDate}`}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Surface>
            );
          }}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  tabScroll: {
    maxHeight: 56,
    backgroundColor: COLORS.card,
    elevation: 2,
  },
  tabContainer: {
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
  },
  tabItem: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    minWidth: 44,
  },
  tabItemActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  tabCount: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  tabCountActive: {
    color: 'rgba(255,255,255,0.8)',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  sectionCount: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginTop: 16,
    textAlign: 'center',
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
  medBrand: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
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
  medChemical: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  medDetails: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 6,
    flexWrap: 'wrap',
  },
  detailChip: {
    height: 26,
    backgroundColor: '#E8EAF6',
  },
});
