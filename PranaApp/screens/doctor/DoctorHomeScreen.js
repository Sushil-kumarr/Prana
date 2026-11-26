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

export default function DoctorHomeScreen({ navigation }) {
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
      console.log('Error fetching pending prescriptions:', error);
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
      title: 'Patient History',
      subtitle: 'Search and view records',
      icon: 'clipboard-text-clock',
      color: '#7B1FA2',
      screen: 'PatientHistory',
    },
    {
      title: 'Pharmacy Stock',
      subtitle: 'View available medications',
      icon: 'pill',
      color: '#00897B',
      screen: 'PharmacyStock',
    },
    {
      title: 'Pending Prescriptions',
      subtitle: `${pendingCount} orders pending`,
      icon: 'clipboard-list',
      color: COLORS.warning,
      screen: 'PendingPrescriptions',
      badge: pendingCount,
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
      {/* Header / Logo Section */}
      <View style={styles.headerSection}>
        <Surface style={styles.logoSurface} elevation={3}>
          <MaterialCommunityIcons
            name="stethoscope"
            size={48}
            color={COLORS.primary}
          />
        </Surface>
        <Text style={styles.clinicName}>Prana Clinic</Text>
        <Text style={styles.welcomeText}>
          Welcome, Dr. {user?.name || user?.username || 'Doctor'}
        </Text>
      </View>

      {/* Expiry Alert Banner */}
      {(expiryAlerts.expired.length > 0 || expiryAlerts.expiringSoon.length > 0) && (
        <TouchableOpacity
          onPress={() => navigation.navigate('PharmacyStock')}
          activeOpacity={0.85}
          style={{ marginBottom: 16 }}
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
              name="alert-circle"
              size={28}
              color={expiryAlerts.expired.length > 0 ? COLORS.error : COLORS.warning}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', fontSize: 14, color: COLORS.textPrimary }}>
                Medication Expiry Alert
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

      {/* Consult Patient - Main CTA */}
      <TouchableOpacity
        style={styles.consultButton}
        onPress={() => navigation.navigate('ConsultPatient')}
        activeOpacity={0.8}
      >
        <Surface style={styles.consultSurface} elevation={4}>
          <View style={styles.consultContent}>
            <View style={styles.consultIconContainer}>
              <MaterialCommunityIcons
                name="plus-circle"
                size={56}
                color="#FFFFFF"
              />
            </View>
            <Text style={styles.consultTitle}>Consult Patient</Text>
            <Text style={styles.consultSubtitle}>
              Start a new consultation
            </Text>
          </View>
        </Surface>
      </TouchableOpacity>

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
              <View style={[styles.menuIconBg, { backgroundColor: item.color + '15' }]}>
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
    marginBottom: 24,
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
  consultButton: {
    marginBottom: 24,
  },
  consultSurface: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: COLORS.primary,
  },
  consultContent: {
    alignItems: 'center',
    padding: 28,
  },
  consultIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  consultTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  consultSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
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
