import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Surface,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DropDownPicker from 'react-native-dropdown-picker';
import { addMedication } from '../../services/api';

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

const CLOSETS = [
  { label: 'None (Shelf Only)', value: 'None' },
  { label: 'Closet 1 (Below Sections)', value: '1' },
  { label: 'Closet 2 (Below Sections)', value: '2' },
  { label: 'Closet 3 (Below Sections)', value: '3' },
  { label: 'Closet 4 (Below Sections)', value: '4' },
  { label: 'Closet 5 (Below Sections)', value: '5' },
  { label: 'Closet 6 (Below Sections)', value: '6' },
];

const SECTIONS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((s) => ({
  label: `Section ${s}`,
  value: s,
}));

export default function AddMedicationScreen({ navigation }) {
  const [brandName, setBrandName] = useState('');
  const [chemicalName, setChemicalName] = useState('');
  const [variant, setVariant] = useState('');
  const [mrp, setMrp] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [tabletsPerStrip, setTabletsPerStrip] = useState('10');
  const [quantityStrips, setQuantityStrips] = useState('');
  const [quantityBoxes, setQuantityBoxes] = useState('');
  const [closetQuantity, setClosetQuantity] = useState('');

  // Type dropdown
  const [typeOpen, setTypeOpen] = useState(false);
  const [selectedType, setSelectedType] = useState(null);
  const [typeItems, setTypeItems] = useState(MEDICATION_TYPES);

  // Section dropdown
  const [sectionOpen, setSectionOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState(null);
  const [sectionItems, setSectionItems] = useState(SECTIONS);

  // Closet dropdown
  const [closetOpen, setClosetOpen] = useState(false);
  const [selectedCloset, setSelectedCloset] = useState('None');
  const [closetItems, setClosetItems] = useState(CLOSETS);

  const [saving, setSaving] = useState(false);

  const checkExpiryLocal = (raw) => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    let iso = trimmed;
    const my = trimmed.match(/^(\d{1,2})[-/](\d{4})$/);
    if (my) {
      const m = parseInt(my[1], 10);
      const y = parseInt(my[2], 10);
      const lastDay = new Date(y, m, 0).getDate();
      iso = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    }
    const exp = new Date(iso + 'T23:59:59');
    if (isNaN(exp.getTime())) return 'invalid';
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.ceil((exp.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)) - 1;
    if (diffDays < 0) return 'expired';
    if (diffDays <= 30) return 'expiring_soon';
    return 'ok';
  };

  const handleSave = async () => {
    if (!brandName.trim()) {
      Alert.alert('Error', 'Brand name is required');
      return;
    }
    if (!chemicalName.trim()) {
      Alert.alert('Error', 'Chemical name / ingredients is required');
      return;
    }
    if (!selectedType) {
      Alert.alert('Error', 'Please select medication type');
      return;
    }
    if (!mrp.trim() || isNaN(parseFloat(mrp))) {
      Alert.alert('Error', 'Please enter a valid MRP');
      return;
    }
    if (!selectedSection) {
      Alert.alert('Error', 'Please select a section');
      return;
    }

    const expStatus = checkExpiryLocal(expiryDate);
    if (expStatus === 'invalid') {
      Alert.alert('Invalid Expiry Date', 'Please enter expiry date as YYYY-MM-DD or MM/YYYY (e.g. 2027-08-31 or 08/2027).');
      return;
    }
    if (expStatus === 'expired') {
      Alert.alert(
        'Expired Medication Blocked',
        'This medication is already expired and cannot be added to pharmacy stock.'
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await addMedication({
        brandName: brandName.trim(),
        chemicalName: chemicalName.trim(),
        chemicalComposition: chemicalName.trim(),
        type: selectedType,
        variant: variant.trim(),
        mrp: parseFloat(mrp),
        section: selectedSection,
        expiryDate: expiryDate.trim() || undefined,
        tabletsPerStrip: parseInt(tabletsPerStrip) || 10,
        quantity: parseInt(quantityStrips) || 0,
        quantityStrips: parseInt(quantityStrips) || 0,
        quantityBoxes: parseInt(quantityBoxes) || 0,
        closetNumber: selectedCloset,
        closetQuantity: parseInt(closetQuantity) || 0,
      });

      const successMsg = saved?.merged
        ? saved.message || `Stock added to existing "${brandName.trim()}"!`
        : 'Medication added successfully!';

      Alert.alert('Success', successMsg, [
        {
          text: 'Add Another',
          onPress: () => {
            setBrandName('');
            setChemicalName('');
            setVariant('');
            setMrp('');
            setExpiryDate('');
            setTabletsPerStrip('10');
            setQuantityStrips('');
            setQuantityBoxes('');
            setClosetQuantity('');
            setSelectedType(null);
            setSelectedSection(null);
            setSelectedCloset('None');
          },
        },
        {
          text: 'Go Back',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to add medication');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        nestedScrollEnabled={true}
      >
        <Surface style={styles.formCard} elevation={2}>
          <View style={styles.headerRow}>
            <MaterialCommunityIcons
              name="pill"
              size={28}
              color={COLORS.primary}
            />
            <Text style={styles.formTitle}>Add New Medication</Text>
          </View>

          <TextInput
            label="Brand Name *"
            value={brandName}
            onChangeText={setBrandName}
            mode="outlined"
            style={styles.input}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />

          <TextInput
            label="Chemical Name / Ingredients *"
            value={chemicalName}
            onChangeText={setChemicalName}
            mode="outlined"
            style={styles.input}
            multiline
            numberOfLines={2}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />

          <View style={{ zIndex: 5000, marginBottom: 12 }}>
            <Text style={styles.dropdownLabel}>Type *</Text>
            <DropDownPicker
              open={typeOpen}
              value={selectedType}
              items={typeItems}
              setOpen={(open) => {
                setTypeOpen(open);
                if (open) { setSectionOpen(false); setClosetOpen(false); }
              }}
              setValue={setSelectedType}
              setItems={setTypeItems}
              placeholder="Select type (Tablet, Syringe, Saline, Balm...)"
              style={styles.dropdown}
              dropDownContainerStyle={[styles.dropdownList, { maxHeight: 220 }]}
              listMode="SCROLLVIEW"
              searchable={true}
              zIndex={5000}
              zIndexInverse={1000}
            />
          </View>

          <TextInput
            label="Size / Variant (e.g. 5ml, 500ml, 24G, 25g - optional)"
            value={variant}
            onChangeText={setVariant}
            mode="outlined"
            style={styles.input}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
          />

          <View style={styles.quantityRow}>
            <TextInput
              label="MRP (₹) *"
              value={mrp}
              onChangeText={setMrp}
              mode="outlined"
              style={[styles.input, { flex: 1, marginRight: 8 }]}
              keyboardType="decimal-pad"
              outlineColor={COLORS.textSecondary}
              activeOutlineColor={COLORS.primary}
            />
            <TextInput
              label="Tablets / Units per Strip"
              value={tabletsPerStrip}
              onChangeText={setTabletsPerStrip}
              mode="outlined"
              style={[styles.input, { flex: 1 }]}
              keyboardType="numeric"
              outlineColor={COLORS.textSecondary}
              activeOutlineColor={COLORS.primary}
            />
          </View>

          <TextInput
            label="Expiry Date (YYYY-MM-DD or MM/YYYY)"
            value={expiryDate}
            onChangeText={setExpiryDate}
            mode="outlined"
            style={styles.input}
            placeholder="e.g. 2027-08-31 or 08/2027"
            left={<TextInput.Icon icon="calendar-alert" />}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
            error={checkExpiryLocal(expiryDate) === 'expired'}
          />
          {checkExpiryLocal(expiryDate) === 'expired' && (
            <Text style={{ color: COLORS.error, fontSize: 12, marginTop: -8, marginBottom: 10 }}>
              Already expired — cannot be added to stock!
            </Text>
          )}
          {checkExpiryLocal(expiryDate) === 'expiring_soon' && (
            <Text style={{ color: COLORS.warning, fontSize: 12, marginTop: -8, marginBottom: 10 }}>
              Warning: This medication expires within 1 month.
            </Text>
          )}

          <View style={{ zIndex: 4000, marginBottom: 12 }}>
            <Text style={styles.dropdownLabel}>Shelf Section (A-Z) *</Text>
            <DropDownPicker
              open={sectionOpen}
              value={selectedSection}
              items={sectionItems}
              setOpen={(open) => {
                setSectionOpen(open);
                if (open) { setTypeOpen(false); setClosetOpen(false); }
              }}
              setValue={setSelectedSection}
              setItems={setSectionItems}
              placeholder="Select section (A-Z)"
              style={styles.dropdown}
              dropDownContainerStyle={[styles.dropdownList, { maxHeight: 200 }]}
              listMode="SCROLLVIEW"
              searchable={true}
              searchPlaceholder="Search section..."
              zIndex={4000}
              zIndexInverse={2000}
            />
          </View>

          <View style={styles.quantityRow}>
            <TextInput
              label="Shelf Qty (Strips / Units)"
              value={quantityStrips}
              onChangeText={setQuantityStrips}
              mode="outlined"
              style={[styles.input, { flex: 1, marginRight: 8 }]}
              keyboardType="numeric"
              outlineColor={COLORS.textSecondary}
              activeOutlineColor={COLORS.primary}
            />
            <TextInput
              label="Shelf Qty (Boxes)"
              value={quantityBoxes}
              onChangeText={setQuantityBoxes}
              mode="outlined"
              style={[styles.input, { flex: 1 }]}
              keyboardType="numeric"
              outlineColor={COLORS.textSecondary}
              activeOutlineColor={COLORS.primary}
            />
          </View>

          <View style={{ zIndex: 3000, marginBottom: 12 }}>
            <Text style={styles.dropdownLabel}>Extra Stock Closet (Below Sections, 1-6)</Text>
            <DropDownPicker
              open={closetOpen}
              value={selectedCloset}
              items={closetItems}
              setOpen={(open) => {
                setClosetOpen(open);
                if (open) { setTypeOpen(false); setSectionOpen(false); }
              }}
              setValue={setSelectedCloset}
              setItems={setClosetItems}
              placeholder="Select closet (1-6) if extra stock"
              style={styles.dropdown}
              dropDownContainerStyle={[styles.dropdownList, { maxHeight: 200 }]}
              listMode="SCROLLVIEW"
              zIndex={3000}
              zIndexInverse={3000}
            />
          </View>

          {selectedCloset && selectedCloset !== 'None' && (
            <TextInput
              label={`Extra Qty in Closet ${selectedCloset}`}
              value={closetQuantity}
              onChangeText={setClosetQuantity}
              mode="outlined"
              style={styles.input}
              keyboardType="numeric"
              outlineColor={COLORS.textSecondary}
              activeOutlineColor={COLORS.primary}
            />
          )}

          <Button
            mode="contained"
            onPress={handleSave}
            style={styles.saveButton}
            contentStyle={styles.saveButtonContent}
            labelStyle={styles.saveButtonLabel}
            loading={saving}
            disabled={saving}
            buttonColor={COLORS.accent}
            icon="content-save"
          >
            Save Medication
          </Button>
        </Surface>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  formCard: {
    borderRadius: 12,
    padding: 20,
    backgroundColor: COLORS.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 10,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.primary,
  },
  input: {
    marginBottom: 12,
    backgroundColor: COLORS.card,
  },
  dropdownLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 4,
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
  quantityRow: {
    flexDirection: 'row',
  },
  saveButton: {
    marginTop: 8,
    borderRadius: 10,
  },
  saveButtonContent: {
    paddingVertical: 8,
  },
  saveButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
