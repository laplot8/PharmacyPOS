import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInputInstance, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { SegmentedTabs } from '../../components/SegmentedTabs';
import { SelectField } from '../../components/SelectField';
import { SelectModal } from '../../components/SelectModal';
import { KeyboardAwareScreen } from '../../components/KeyboardAwareScreen';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { customers, prescriptions } from '../../data/store';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/**
 * Add Prescription (Camera / Upload) — UI-ONLY capture step in Week 1.
 * The "Analyze with AI" action routes to the AI Review demo screen; real
 * OCR + AI verification ships after Week 3.
 */
export const PrescriptionAddScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const toast = useToast();

  const [source, setSource] = useState<'camera' | 'upload'>('camera');
  const [captured, setCaptured] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [doctor, setDoctor] = useState('');
  const [notes, setNotes] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const doctorRef = useRef<TextInputInstance>(null);

  const patientName = useMemo(() => {
    const found = customers.find((cu) => cu.id === patientId);
    return found?.name ?? walkInName;
  }, [patientId, walkInName]);

  const canReview = !!patientName.trim() && !!doctor.trim() && captured;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="New Prescription" onBack={() => navigation.goBack()} />
      <KeyboardAwareScreen topSpacing={12} bottomSpacing={24} includeTopInset={false}>
        <Card style={styles.card}>
          <SegmentedTabs
            tabs={[
              { key: 'camera', label: 'Camera' },
              { key: 'upload', label: 'Upload' },
            ]}
            active={source}
            onChange={(k) => {
              setSource(k as 'camera' | 'upload');
              setCaptured(false);
            }}
          />

          <View style={styles.captureWrap}>
            {source === 'camera' ? (
              <View style={[styles.viewfinder, { borderColor: c.border }]}>
                <View style={[styles.corner, styles.tl]} />
                <View style={[styles.corner, styles.tr]} />
                <View style={[styles.corner, styles.bl]} />
                <View style={[styles.corner, styles.br]} />
                <Icon name="camera" size={34} color={c.textDisabled} />
                <Text style={[styles.captureHint, { color: c.textSecondary }]}>
                  {captured ? 'rx-capture-1.jpg attached' : 'Center the prescription page'}
                </Text>
              </View>
            ) : (
              <View style={[styles.dropzone, { borderColor: c.primary }]}>
                <Icon name="upload" size={30} color={c.primary} />
                <Text style={[styles.dropText, { color: c.text }]}>
                  {captured ? 'rx-upload-1.jpg attached' : 'Tap to choose a file'}
                </Text>
                <Text style={[styles.dropHint, { color: c.textSecondary }]}>JPG or PNG · max 10 MB</Text>
              </View>
            )}

            <View style={styles.captureActions}>
              {source === 'camera' ? (
                <Button
                  title={captured ? 'Retake Photo' : 'Capture Photo'}
                  variant={captured ? 'outline' : 'primary'}
                  onPress={() => {
                    setCaptured((v) => !v);
                    if (!captured) toast.show('Photo captured (demo)');
                  }}
                />
              ) : (
                <Button
                  title={captured ? 'Remove File' : 'Choose from Gallery'}
                  variant={captured ? 'outline' : 'primary'}
                  onPress={() => {
                    setCaptured((v) => !v);
                    if (!captured) toast.show('File attached (demo)');
                  }}
                />
              )}
            </View>
          </View>
        </Card>

        <Card style={styles.card}>
          <SelectField
            label="Registered Patient"
            value={patientId ? patientsLabel(patientId) : undefined}
            placeholder="Search registered customers"
            onPress={() => setPickerOpen(true)}
            leftIcon="user"
          />
          <Input
            label="Walk-in Patient Name"
            value={walkInName}
            onChangeText={setWalkInName}
            placeholder="Only if not registered"
            returnKeyType="next"
            onSubmitEditing={() => doctorRef.current?.focus()}
            submitBehavior="submit"
          />
          <Input
            ref={doctorRef}
            label="Prescribed By (Doctor)"
            required
            value={doctor}
            onChangeText={setDoctor}
            placeholder="e.g. Dr. Kamran Siddiqui"
            leftIcon="medical"
          />
          <Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Visible symptoms, instructions..." multiline style={styles.multiline} />
        </Card>

        <View style={[styles.aiNote, { backgroundColor: c.infoLight }]}>
          <Icon name="verified" size={16} color={c.info} />
          <Text style={[styles.aiNoteText, { color: c.info }]}>
            The AI assistant reads the prescription and suggests medicines automatically.
            Full OCR + verification ships after Week 3 — review the demo now.
          </Text>
        </View>

        <Button
          title="Analyze with AI Assistant"
          disabled={!canReview}
          onPress={() => {
            if (!canReview) {
              toast.show('Capture the prescription, patient and doctor first', 'error');
              return;
            }
            // Create a pending demo prescription then open the AI review.
            const rx = {
              id: `RX-${Date.now().toString(36)}`,
              patientName: patientName.trim(),
              customerId: patientId || undefined,
              doctor: doctor.trim(),
              date: new Date().toISOString(),
              source,
              status: 'pending' as const,
              items: [],
              notes: notes.trim() || undefined,
              images: [source === 'camera' ? 'rx-capture-1.jpg' : 'rx-upload-1.jpg'],
            };
            prescriptions.unshift(rx);
            navigation.replace('AiReview', { prescriptionId: rx.id });
          }}
        />
      </KeyboardAwareScreen>

      <SelectModal
        visible={pickerOpen}
        title="Patient"
        options={customers.map((cu) => ({ id: cu.id, label: cu.name, sub: cu.phone }))}
        selectedId={patientId}
        onSelect={setPatientId}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
};

const patientsLabel = (id: string) => {
  const found = customers.find((cu) => cu.id === id);
  return found ? `${found.name} · ${found.phone}` : undefined;
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    padding: 16,
    marginBottom: 14,
  },
  captureWrap: {
    marginTop: 14,
  },
  viewfinder: {
    height: 190,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  corner: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderColor: '#15803D',
    borderWidth: 2.5,
  },
  tl: { top: 10, left: 10, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 9 },
  tr: { top: 10, right: 10, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 9 },
  bl: { bottom: 10, left: 10, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 9 },
  br: { bottom: 10, right: 10, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 9 },
  captureHint: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  dropzone: {
    height: 190,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(21, 128, 61, 0.04)',
  },
  dropText: {
    fontSize: 14,
    fontWeight: '700',
  },
  dropHint: {
    fontSize: 11.5,
  },
  captureActions: {
    marginTop: 12,
  },
  multiline: {
    height: 72,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  aiNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  aiNoteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
});
