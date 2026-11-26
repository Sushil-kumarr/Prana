import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

import LoginScreen from '../screens/LoginScreen';

// Doctor screens
import DoctorHomeScreen from '../screens/doctor/DoctorHomeScreen';
import ConsultPatientScreen from '../screens/doctor/ConsultPatientScreen';
import PrescriptionScreen from '../screens/doctor/PrescriptionScreen';
import PatientHistoryScreen from '../screens/doctor/PatientHistoryScreen';
import PharmacyStockScreen from '../screens/doctor/PharmacyStockScreen';

// Pharmacist screens
import PharmacistHomeScreen from '../screens/pharmacist/PharmacistHomeScreen';
import PendingOrdersScreen from '../screens/pharmacist/PendingOrdersScreen';
import OrderDetailScreen from '../screens/pharmacist/OrderDetailScreen';
import AddMedicationScreen from '../screens/pharmacist/AddMedicationScreen';
import UploadMedicationScreen from '../screens/pharmacist/UploadMedicationScreen';
import StockBySectionScreen from '../screens/pharmacist/StockBySectionScreen';

const COLORS = {
  primary: '#1565C0',
  secondary: '#0D47A1',
  background: '#F5F5F5',
  card: '#FFFFFF',
  textSecondary: '#757575',
};

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const screenOptions = {
  headerStyle: {
    backgroundColor: COLORS.primary,
  },
  headerTintColor: '#FFFFFF',
  headerTitleStyle: {
    fontWeight: 'bold',
  },
};

function DoctorTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: {
          backgroundColor: COLORS.card,
          paddingBottom: 4,
          height: 60,
        },
        ...screenOptions,
      }}
    >
      <Tab.Screen
        name="DoctorHome"
        component={DoctorHomeScreen}
        options={{
          title: 'Prana Clinic',
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="PatientHistory"
        component={PatientHistoryScreen}
        options={{
          title: 'Patient History',
          tabBarLabel: 'History',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="clipboard-text-clock" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="PharmacyStock"
        component={PharmacyStockScreen}
        options={{
          title: 'Pharmacy Stock',
          tabBarLabel: 'Stock',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="pill" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function DoctorNavigator() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="DoctorTabs"
        component={DoctorTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ConsultPatient"
        component={ConsultPatientScreen}
        options={{ title: 'Consult Patient' }}
      />
      <Stack.Screen
        name="Prescription"
        component={PrescriptionScreen}
        options={{ title: 'Write Prescription' }}
      />
      <Stack.Screen
        name="PendingPrescriptions"
        component={PendingOrdersScreen}
        options={{ title: 'Pending Prescriptions' }}
      />
      <Stack.Screen
        name="OrderDetail"
        component={OrderDetailScreen}
        options={{ title: 'Prescription Details' }}
      />
    </Stack.Navigator>
  );
}

function PharmacistTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: {
          backgroundColor: COLORS.card,
          paddingBottom: 4,
          height: 60,
        },
        ...screenOptions,
      }}
    >
      <Tab.Screen
        name="PharmacistHome"
        component={PharmacistHomeScreen}
        options={{
          title: 'Prana Pharmacy',
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="pharmacy" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="PendingOrders"
        component={PendingOrdersScreen}
        options={{
          title: 'Pending Orders',
          tabBarLabel: 'Orders',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="clipboard-list-outline" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="ViewStock"
        component={PharmacyStockScreen}
        options={{
          title: 'All Stock',
          tabBarLabel: 'Stock',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="package-variant-closed" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function PharmacistNavigator() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="PharmacistTabs"
        component={PharmacistTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="OrderDetail"
        component={OrderDetailScreen}
        options={{ title: 'Order Details' }}
      />
      <Stack.Screen
        name="AddMedication"
        component={AddMedicationScreen}
        options={{ title: 'Add Medication' }}
      />
      <Stack.Screen
        name="UploadMedication"
        component={UploadMedicationScreen}
        options={{ title: 'Upload Medication Photo' }}
      />
      <Stack.Screen
        name="StockBySection"
        component={StockBySectionScreen}
        options={{ title: 'Stock by Section (A-Z)' }}
      />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { isAuthenticated, isDoctor, isPharmacist, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {!isAuthenticated ? (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
        </Stack.Navigator>
      ) : isDoctor() ? (
        <DoctorNavigator />
      ) : isPharmacist() ? (
        <PharmacistNavigator />
      ) : (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
