import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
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
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { uploadMedicationImage, addMedication } from '../../services/api';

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

const SECTIONS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((s) => ({
  label: `Section ${s}`,
  value: s,
}));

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

export default function UploadMedicationScreen({ navigation }) {
  const [imageUri, setImageUri] = useState(null);
  const [imagePath, setImagePath] = useState(null);
  const [extractedText, setExtractedText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form fields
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

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [validationError, setValidationError] = useState('');

  const takePhoto = async () => {
    if (!cameraPermission?.granted) {
      const permission = await requestCameraPermission();
      if (!permission.granted) {
        Alert.alert(
          'Permission Required',
          'Camera permission is needed to take photos'
        );
        return;
      }
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]) {
        setImageUri(result.assets[0].uri);
        processImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]) {
        setImageUri(result.assets[0].uri);
        processImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const processImage = async (uri) => {
    setUploading(true);
    setValidationError('');
    setImagePath(null);
    try {
      const response = await uploadMedicationImage(uri);

      // Pre-fill form with extracted data
      if (response.image_path) setImagePath(response.image_path);
      if (response.brandName) setBrandName(response.brandName);
      if (response.chemicalName || response.chemicalComposition) {
        setChemicalName(response.chemicalName || response.chemicalComposition);
      }
      if (response.mrp !== undefined && response.mrp !== null) setMrp(response.mrp.toString());
      if (response.type) setSelectedType(response.type);
      if (response.extractedText) setExtractedText(response.extractedText);

      // Validation check
      if (!response.brandName || (!response.chemicalName && !response.chemicalComposition) || !response.mrp) {
        setValidationError(
          'Clear brand name, chemical composition, and MRP must be visible in the image.'
        );
      }
    } catch (error) {
      console.log('Upload/extract error:', error);
      const errMsg =
        error.message ||
        'Image rejected: Clear brand name, chemical composition, and MRP must be visible in the image.';
      setImageUri(null);
      setImagePath(null);
      setExtractedText(error.data?.extractedText || '');
      setValidationError(errMsg);
      Alert.alert('Image Rejected', errMsg);
    } finally {
      setUploading(false);
    }
  };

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
      Alert.alert('Validation Error', 'Brand name is required');
      return;
    }
    if (!chemicalName.trim()) {
      Alert.alert('Validation Error', 'Chemical name / composition is required');
      return;
    }
    if (!mrp.trim() || isNaN(parseFloat(mrp))) {
      Alert.alert('Validation Error', 'Valid MRP is required');
      return;
    }
    if (!selectedSection) {
      Alert.alert('Validation Error', 'Please select a section');
      return;
    }

    const expStatus = checkExpiryLocal(expiryDate);
    if (expStatus === 'invalid') {
      Alert.alert('Invalid Expiry Date', 'Please enter expiry date as YYYY-MM-DD or MM/YYYY.');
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
        type: selectedType || 'Tablet',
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
        imagePath: imagePath || undefined,
      });

      const successMsg = saved?.merged
        ? saved.message || `Stock added to existing "${brandName.trim()}"!`
        : 'Medication saved successfully!';

      Alert.alert('Success', successMsg, [
        {
          text: 'Upload Another',
          onPress: () => {
            setImageUri(null);
            setImagePath(null);
            setExtractedText('');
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
            setValidationError('');
          },
        },
        {
          text: 'Go Back',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to save medication');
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
        {/* Image Capture Section */}
        <Surface style={styles.captureCard} elevation={2}>
          <Text style={styles.sectionTitle}>Capture Medication Image</Text>

          <View style={styles.buttonRow}>
            <Button
              mode="contained"
              onPress={takePhoto}
              icon="camera"
              style={[styles.captureButton, { marginRight: 8 }]}
              buttonColor={COLORS.primary}
              loading={uploading}
              disabled={uploading}
            >
              Camera
            </Button>
            <Button
              mode="contained-tonal"
              onPress={pickImage}
              icon="image"
              style={styles.captureButton}
              loading={uploading}
              disabled={uploading}
            >
              Gallery
            </Button>
          </View>

          {/* Image Preview */}
          {imageUri && (
            <View style={styles.imagePreviewContainer}>
              <Image
                source={{ uri: imageUri }}
                style={styles.imagePreview}
                resizeMode="contain"
              />
            </View>
          )}

          {/* Extracted Text */}
          {extractedText ? (
            <Surface style={styles.extractedCard} elevation={1}>
              <Text style={styles.extractedLabel}>Extracted Text:</Text>
              <Text style={styles.extractedText}>{extractedText}</Text>
            </Surface>
          ) : null}

          {/* Validation Error */}
          {validationError ? (
            <Surface style={styles.errorCard} elevation={1}>
              <MaterialCommunityIcons
                name="alert-circle"
                size={20}
                color={COLORS.error}
              />
              <Text style={styles.errorText}>{validationError}</Text>
            </Surface>
          ) : null}
        </Surface>

        {/* Form Section */}
        <Surface style={styles.formCard} elevation={2}>
          <Text style={styles.sectionTitle}>Medication Details</Text>

          <TextInput
            label="Brand Name *"
            value={brandName}
            onChangeText={setBrandName}
            mode="outlined"
            style={styles.input}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
            error={!brandName.trim() && validationError}
          />

          <TextInput
            label="Chemical Name / Composition *"
            value={chemicalName}
            onChangeText={setChemicalName}
            mode="outlined"
            style={styles.input}
            multiline
            numberOfLines={2}
            outlineColor={COLORS.textSecondary}
            activeOutlineColor={COLORS.primary}
            error={!chemicalName.trim() && validationError}
          />

          <View style={{ zIndex: 5000, marginBottom: 12 }}>
            <DropDownPicker
              open={typeOpen}
              value={selectedType}
              items={typeItems}
              setOpen={(open) => {
                setTypeOpen(open);
                if (open) setSectionOpen(false);
              }}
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

          <TextInput
            label="Size / Variant (e.g. 5ml, 500ml, 24G - optional)"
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
              error={(!mrp.trim() || isNaN(parseFloat(mrp))) && validationError}
            />
            <TextInput
              label="Tablets per Strip"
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
              placeholder="Select Section (A-Z)"
              style={styles.dropdown}
              dropDownContainerStyle={[styles.dropdownList, { maxHeight: 200 }]}
              listMode="SCROLLVIEW"
              searchable={true}
              zIndex={4000}
              zIndexInverse={2000}
            />
          </View>

          <View style={styles.quantityRow}>
            <TextInput
              label="Shelf Qty (Strips)"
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
              placeholder="Extra Stock Closet (1-6)"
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
  captureCard: {
    borderRadius: 12,
    padding: 20,
    backgroundColor: COLORS.card,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 16,
  },
  buttonRow: {
    flexDirection: 'row',
  },
  captureButton: {
    flex: 1,
    borderRadius: 8,
  },
  imagePreviewContainer: {
    marginTop: 16,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: COLORS.background,
  },
  imagePreview: {
    width: '100%',
    height: 250,
  },
  extractedCard: {
    marginTop: 12,
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#E8F5E9',
  },
  extractedLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  extractedText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  errorCard: {
    marginTop: 12,
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#FFEBEE',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.error,
  },
  formCard: {
    borderRadius: 12,
    padding: 20,
    backgroundColor: COLORS.card,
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
