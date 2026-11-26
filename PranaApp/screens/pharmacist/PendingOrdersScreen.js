import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import {
  Text,
  Surface,
  Chip,
  ActivityIndicator,
  Divider,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getPendingPrescriptions } from '../../services/api';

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

export default function PendingOrdersScreen({ navigation }) {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchPending();
    }, [])
  );

  const fetchPending = async () => {
    try {
      const data = await getPendingPrescriptions();
      const list = Array.isArray(data) ? data : (data?.prescriptions || []);
      setPrescriptions(list);
    } catch (error) {
      console.log('Error fetching pending:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPending();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ marginTop: 12, color: COLORS.textSecondary }}>
          Loading orders...
        </Text>
      </View>
    );
  }

  if (prescriptions.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <MaterialCommunityIcons
          name="clipboard-check"
          size={80}
          color={COLORS.accent}
        />
        <Text style={styles.emptyTitle}>All Caught Up!</Text>
        <Text style={styles.emptySubtext}>No pending prescriptions</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={prescriptions}
      keyExtractor={(item, index) => item._id || item.id || index.toString()}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      renderItem={({ item }) => {
        const medCount = item.medications?.length || item.items?.length || 0;
        const patientName = item.patient?.name || item.patientName || 'Unknown';
        const doctorName = item.doctor?.name || item.doctorName || 'Dr.';
        const date = new Date(item.createdAt || item.date).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

        return (
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('OrderDetail', {
                prescriptionId: item._id || item.id,
                prescription: item,
              })
            }
            activeOpacity={0.7}
          >
            <Surface style={styles.orderCard} elevation={2}>
              <View style={styles.orderHeader}>
                <View style={styles.orderInfo}>
                  <View style={styles.patientRow}>
                    <MaterialCommunityIcons
                      name="account"
                      size={20}
                      color={COLORS.primary}
                    />
                    <Text style={styles.patientName}>{patientName}</Text>
                  </View>
                  <View style={styles.doctorRow}>
                    <MaterialCommunityIcons
                      name="stethoscope"
                      size={16}
                      color={COLORS.textSecondary}
                    />
                    <Text style={styles.doctorName}>{doctorName}</Text>
                  </View>
                </View>
                <Chip
                  icon="clock-outline"
                  style={styles.pendingChip}
                  textStyle={styles.pendingChipText}
                >
                  Pending
                </Chip>
              </View>

              <Divider style={{ marginVertical: 10 }} />

              <View style={styles.orderFooter}>
                <View style={styles.footerItem}>
                  <MaterialCommunityIcons
                    name="calendar"
                    size={16}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.footerText}>{date}</Text>
                </View>
                <View style={styles.footerItem}>
                  <MaterialCommunityIcons
                    name="pill"
                    size={16}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.footerText}>
                    {medCount} item{medCount !== 1 ? 's' : ''}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={24}
                  color={COLORS.textSecondary}
                />
              </View>
            </Surface>
          </TouchableOpacity>
        );
      }}
    />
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 40,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.accent,
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  orderCard: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: COLORS.card,
    marginBottom: 12,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  orderInfo: {
    flex: 1,
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  patientName: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  doctorName: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  pendingChip: {
    backgroundColor: '#FFF3E0',
    height: 28,
  },
  pendingChipText: {
    fontSize: 11,
    color: COLORS.warning,
    fontWeight: '600',
  },
  orderFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: 16,
  },
  footerText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
