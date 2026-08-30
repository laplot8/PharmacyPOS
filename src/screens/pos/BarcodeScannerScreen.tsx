import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/**
 * UI-ONLY barcode scanner (Week 1): shows the camera viewfinder layout with
 * corner brackets, a subtle scan-line sweep, and a demo action. Real camera
 * scanning arrives in the phase after Week 3.
 */
export const BarcodeScannerScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const toast = useToast();
  const sweep = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(sweep, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);

  const sweepY = sweep.interpolate({ inputRange: [0, 1], outputRange: [-110, 110] });

  return (
    <View style={styles.flex}>
      <View style={styles.viewport}>
        <Pressable
          style={[styles.closeBtn, { top: insets.top + 14 }]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Close scanner"
        >
          <Icon name="close" size={20} color="#FFFFFF" />
        </Pressable>

        <View style={styles.frameWrap}>
          <View style={styles.frame}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
            <Animated.View style={[styles.sweepLine, { transform: [{ translateY: sweepY }] }]} />
          </View>
          <Text style={styles.hint}>Align the barcode within the frame</Text>
        </View>

        <View style={styles.controls}>
          <Pressable
            style={styles.simBtn}
            onPress={() => {
              toast.show('Barcode detected — real scanning ships after Week 3', 'info');
              navigation.goBack();
            }}
            accessibilityRole="button"
          >
            <Icon name="barcode" size={18} color="#FFFFFF" />
            <Text style={styles.simText}>Simulate Scan (Demo)</Text>
          </Pressable>
          <Pressable
            style={styles.cancelBtn}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#0B1120' },
  viewport: {
    flex: 1,
  },
  closeBtn: {
    position: 'absolute',
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  frameWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 260,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderColor: '#FFFFFF',
    borderWidth: 3,
  },
  topLeft: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 12 },
  topRight: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 12 },
  bottomLeft: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 12 },
  bottomRight: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 12 },
  sweepLine: {
    position: 'absolute',
    width: 220,
    height: 2,
    borderRadius: 2,
    backgroundColor: 'rgba(34, 197, 94, 0.9)',
    shadowColor: '#22C55E',
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  hint: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13.5,
    fontWeight: '500',
    marginTop: 24,
  },
  controls: {
    alignItems: 'center',
    gap: 14,
    paddingBottom: 56,
  },
  simBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#22C55E',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 22,
  },
  simText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  cancelText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 14,
    fontWeight: '600',
  },
});
