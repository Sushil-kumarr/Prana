import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Text, Surface, Badge, IconButton } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { getPendingPrescriptions, getExpiryAlerts } from '../../services/api';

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

export default function PharmacistHomeScreen({ navigation }) {
  const { user, logout } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);
  const [expiryAlerts, setExpiryAlerts] = useState({ expired: [], expiringSoon: [] });
  const [refreshing, setRefreshing] = useState(false);

  const fetchPendingCount = async () => {
    try {
      const [data, alerts] = await Promise.all([
        getPendingPrescriptions(),
        getExpiryAlerts().catch(() => ({ expired: [], expiringSoon: [] })),
      ]);
      setPendingCount(Array.isArray(data) ? data.length : (data?.prescriptions?.length || 0));
      setExpiryAlerts(alerts);
    } catch (error) {
      console.log('Error fetching pending:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchPendingCount();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPendingCount();
    setRefreshing(false);
  };

  React.useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <IconButton
          icon="logout"
          iconColor={COLORS.error}
          size={24}
          onPress={logout}
        />
      ),
    });
  }, [navigation, logout]);

  const menuItems = [
    {
      title: 'Pending Orders',
      subtitle: `${pendingCount} orders waiting`,
      icon: 'clipboard-list-outline',
      color: COLORS.error,
      screen: 'PendingOrders',
      badge: pendingCount,
    },
    {
      title: 'Add Medication',
      subtitle: 'Manual entry',
      icon: 'pill',
      color: COLORS.accent,
      screen: 'AddMedication',
    },
    {
      title: 'Upload Medication',
      subtitle: 'Camera upload',
      icon: 'camera',
      color: '#7B1FA2',
      screen: 'UploadMedication',
    },
    {
      title: 'View Stock',
      subtitle: 'All inventory',
      icon: 'package-variant-closed',
      color: '#00897B',
      screen: 'ViewStock',
    },
    {
      title: 'Stock by Section',
      subtitle: 'A-Z sections',
      icon: 'format-list-bulleted-type',
      color: COLORS.warning,
      screen: 'StockBySection',
    },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header Section */}
      <View style={styles.headerSection}>
        <Surface style={styles.logoSurface} elevation={3}>
          <MaterialCommunityIcons
            name="pharmacy"
            size={48}
            color={COLORS.primary}
          />
        </Surface>
        <Text style={styles.clinicName}>Prana Pharmacy</Text>
        <Text style={styles.welcomeText}>
          Welcome, {user?.name || user?.username || 'Pharmacist'}
        </Text>
      </View>

      {/* Expiry Alert Banner */}
      {(expiryAlerts.expired.length > 0 || expiryAlerts.expiringSoon.length > 0) && (
        <TouchableOpacity
          onPress={() => navigation.navigate('ViewStock')}
          activeOpacity={0.85}
          style={{ marginBottom: 14 }}
        >
          <Surface
            style={{
              borderRadius: 12,
              padding: 14,
              backgroundColor: expiryAlerts.expired.length > 0 ? '#FFEBEE' : '#FFF3E0',
              borderLeftWidth: 4,
              borderLeftColor: expiryAlerts.expired.length > 0 ? COLORS.error : COLORS.warning,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
            elevation={2}
          >
            <MaterialCommunityIcons
              name="calendar-alert"
              size={28}
              color={expiryAlerts.expired.length > 0 ? COLORS.error : COLORS.warning}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', fontSize: 14, color: COLORS.textPrimary }}>
                Expiry Notification
              </Text>
              <Text style={{ fontSize: 12, color: COLORS.textSecondary, marginTop: 2 }}>
                {expiryAlerts.expired.length > 0 ? `${expiryAlerts.expired.length} expired` : ''}
                {expiryAlerts.expired.length > 0 && expiryAlerts.expiringSoon.length > 0 ? ' • ' : ''}
                {expiryAlerts.expiringSoon.length > 0 ? `${expiryAlerts.expiringSoon.length} expiring within 1 month` : ''}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={COLORS.textSecondary} />
          </Surface>
        </TouchableOpacity>
      )}

      {/* Pending Orders Highlight */}
      {pendingCount > 0 && (
        <TouchableOpacity
          onPress={() => navigation.navigate('PendingOrders')}
          activeOpacity={0.8}
        >
          <Surface style={styles.pendingBanner} elevation={3}>
            <View style={styles.pendingContent}>
              <MaterialCommunityIcons
                name="bell-ring"
                size={32}
                color="#FFFFFF"
              />
              <View style={styles.pendingText}>
                <Text style={styles.pendingTitle}>Pending Orders</Text>
                <Text style={styles.pendingSubtitle}>
                  {pendingCount} prescription{pendingCount !== 1 ? 's' : ''} waiting
                </Text>
              </View>
              <Badge style={styles.pendingBadge} size={28}>
                {pendingCount}
              </Badge>
            </View>
          </Surface>
        </TouchableOpacity>
      )}

      {/* Menu Grid */}
      <View style={styles.menuGrid}>
        {menuItems.map((item, index) => (
          <TouchableOpacity
            key={index}
            style={styles.menuItem}
            onPress={() => navigation.navigate(item.screen)}
            activeOpacity={0.7}
          >
            <Surface style={styles.menuSurface} elevation={2}>
              <View
                style={[
                  styles.menuIconBg,
                  { backgroundColor: item.color + '15' },
                ]}
              >
                <MaterialCommunityIcons
                  name={item.icon}
                  size={32}
                  color={item.color}
                />
                {item.badge > 0 && (
                  <Badge style={styles.badge}>{item.badge}</Badge>
                )}
              </View>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
            </Surface>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 20,
    paddingTop: 8,
  },
  logoSurface: {
    width: 88,
    height: 88,
    borderRadius: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    marginBottom: 12,
  },
  clinicName: {
    fontSize: 26,
    fontWeight: 'bold',
    color: COLORS.primary,
    letterSpacing: 0.5,
  },
  welcomeText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  pendingBanner: {
    borderRadius: 14,
    backgroundColor: COLORS.error,
    marginBottom: 20,
    overflow: 'hidden',
  },
  pendingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  pendingText: {
    flex: 1,
    marginLeft: 14,
  },
  pendingTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  pendingSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  pendingBadge: {
    backgroundColor: '#FFFFFF',
    color: COLORS.error,
    fontWeight: 'bold',
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  menuItem: {
    width: '48%',
    marginBottom: 16,
  },
  menuSurface: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    minHeight: 130,
    justifyContent: 'center',
  },
  menuIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: COLORS.error,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  menuSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
});
