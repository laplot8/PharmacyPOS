import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { StatusPill } from '../../components/StatusPill';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { ProgressBar } from '../../components/ProgressBar';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { prescriptions, verifyPrescription } from '../../data/store';
import { EmptyState } from '../../components/EmptyState';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/**
 * AI Prescription Assistant — UI-ONLY review screen (Week 1). Shows a staged
 * "analysis" pass over demo data and lets the pharmacist accept suggestions.
 * Real OCR + AI detection ships after Week 3.
 */
export const AiReviewScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'AiReview'>>();
  const toast = useToast();
  const rx = prescriptions.find((p) => p.id === route.params.prescriptionId);
  const [phase, setPhase] = useState<'analyzing' | 'done'>('analyzing');
  const [accepted, setAccepted] = useState<Record<number, boolean>>({});
  const pulse = useRef(new Animated.Value(0)).current;

  const SUGGESTIONS = [
    { name: 'Augmentin 625', dosage: '1 tab twice daily — 5 days', confidence: 0.96 },
    { name: 'Nexum 40', dosage: '1 capsule before breakfast — 14 days', confidence: 0.89 },
    { name: 'Panadol Extra', dosage: 'As needed for fever — max 4/day', confidence: 0.74 },
  ];

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    const timer = setTimeout(() => {
      setPhase('done');
      loop.stop();
    }, 2200);
    return () => {
      loop.stop();
      clearTimeout(timer);
    };
  }, [pulse]);

  if (!rx) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="AI Review" onBack={() => navigation.goBack()} />
        <EmptyState icon="alert-circle" title="Prescription not found" onAction={() => navigation.goBack()} actionLabel="Go back" />
      </View>
    );
  }

  const selectedCount = Object.values(accepted).filter(Boolean).length;

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader
        title="AI Analysis Review"
        subtitle={`${rx.patientName} · ${rx.doctor}`}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.body}>
        {phase === 'analyzing' ? (
          <View style={styles.analyzing}>
            <Animated.View
              style={[
                styles.pulseIcon,
                { backgroundColor: c.primaryLight, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) },
              ]}
            >
              <Icon name="verified" size={34} color={c.primary} />
            </Animated.View>
            <Text style={[styles.analyzingTitle, { color: c.text }]}>Analyzing prescription…</Text>
            <Text style={[styles.analyzingSub, { color: c.textSecondary }]}>
              OCR pass over {rx.images.length} image(s) — reading medicine names, dosages and doctor details.
            </Text>
            <View style={styles.progressWrap}>
              <ProgressBar value={0.65} />
            </View>
          </View>
        ) : (
          <>
            <View style={[styles.resultBanner, { backgroundColor: c.successLight }]}>
              <Icon name="check-circle" size={18} color={c.success} />
              <Text style={[styles.resultText, { color: c.success }]}>
                Analysis complete — {SUGGESTIONS.length} medicines detected with high confidence.
              </Text>
            </View>

            {SUGGESTIONS.map((s, i) => {
              const on = !!accepted[i];
              return (
                <Card
                  key={s.name}
                  style={on ? [styles.suggestion, styles.suggestionActive] : styles.suggestion}
                  onPress={() => setAccepted((prev) => ({ ...prev, [i]: !prev[i] }))}
                >
                  <View style={styles.suggestionTop}>
                    <Text style={[styles.suggestionName, { color: c.text }]}>{s.name}</Text>
                    <StatusPill
                      status={s.confidence >= 0.9 ? 'success' : 'warning'}
                      label={`${Math.round(s.confidence * 100)}% match`}
                      withDot={false}
                    />
                  </View>
                  <Text style={[styles.suggestionDosage, { color: c.textSecondary }]}>{s.dosage}</Text>
                  <View style={styles.confidenceWrap}>
                    <ProgressBar value={s.confidence} height={4} />
                  </View>
                  <View style={styles.acceptRow}>
                    <Icon
                      name={on ? 'check-circle' : 'plus'}
                      size={15}
                      color={on ? c.primary : c.textSecondary}
                    />
                    <Text style={[styles.acceptText, { color: on ? c.primaryDark : c.textSecondary }]}>
                      {on ? 'Accepted — add to bill' : 'Tap to accept suggestion'}
                    </Text>
                  </View>
                </Card>
              );
            })}

            <View style={[styles.disclaimer, { backgroundColor: c.warningLight }]}>
              <Icon name="alert" size={15} color="#B45309" />
              <Text style={[styles.disclaimerText, { color: c.warningText }]}>
                Pharmacist verification is mandatory. AI suggestions are never dispensed without approval.
              </Text>
            </View>

            <View style={styles.actions}>
              <Button
                title={selectedCount > 0 ? `Verify & Attach (${selectedCount})` : 'Verify Prescription'}
                onPress={() => {
                  verifyPrescription(rx.id, 'verified', 'AI Review (demo)');
                  toast.show(`${selectedCount} medicines suggested — prescription verified`);
                  navigation.replace('PrescriptionDetail', { id: rx.id });
                }}
              />
              <Button
                title="Reject Suggestions"
                variant="ghost"
                onPress={() => navigation.goBack()}
              />
            </View>
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: {
    flex: 1,
    padding: 16,
  },
  analyzing: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 24,
  },
  pulseIcon: {
    width: 84,
    height: 84,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyzingTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 18,
  },
  analyzingSub: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
  },
  progressWrap: {
    alignSelf: 'stretch',
    marginTop: 24,
  },
  resultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  resultText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 17,
  },
  suggestion: {
    marginBottom: 10,
  },
  suggestionActive: {
    borderColor: '#15803D',
    backgroundColor: '#DCFCE7',
  },
  suggestionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  suggestionName: {
    fontSize: 15,
    fontWeight: '800',
  },
  suggestionDosage: {
    fontSize: 12.5,
    marginTop: 4,
  },
  confidenceWrap: {
    marginTop: 10,
  },
  acceptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 9,
  },
  acceptText: {
    fontSize: 12,
    fontWeight: '600',
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
  },
  actions: {
    marginTop: 16,
    gap: 10,
  },
});
