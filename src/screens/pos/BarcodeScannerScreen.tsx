import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Camera, useCameraDevice, useCameraPermission, useCodeScanner, Code } from 'react-native-vision-camera';
import { Icon } from '../../components/Icon';
import { MainStackParamList } from '../../navigation/types';
import { useAppTheme } from '../../theme';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/** EAN-13/EAN-8/UPC cover virtually every real pharmacy product barcode; the rest are included cheaply since ML Kit scans them all in one pass. */
const CODE_TYPES = ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128', 'code-39', 'qr'] as const;

/**
 * Real barcode scanning: react-native-vision-camera's built-in code scanner (Google ML Kit on
 * Android, AVFoundation/Vision on iOS — no separate ML Kit package needed, VisionCamera wraps it).
 * Always offers a manual-entry fallback below the viewfinder — for a device with no camera, a
 * denied permission, a damaged/faded barcode, or just a cashier who finds typing faster than
 * lining up the frame. Neither path is the "real" one; both are equally supported.
 */
export const BarcodeScannerScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<MainStackParamList, 'BarcodeScanner'>>();

  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const [scanned, setScanned] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [requesting, setRequesting] = useState(false);
  const lockRef = useRef(false);

  useEffect(() => {
    if (!hasPermission) {
      setRequesting(true);
      requestPermission().finally(() => setRequesting(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitCode = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      if (lockRef.current) return;
      lockRef.current = true;
      if (route.params?.returnScreen) {
        navigation.navigate({
          name: route.params.returnScreen,
          params: { scannedBarcode: trimmed },
          merge: true,
        } as any);
      } else {
        route.params?.onScanned?.(trimmed);
        navigation.goBack();
      }
    },
    [navigation, route.params],
  );

  const codeScanner = useCodeScanner({
    codeTypes: [...CODE_TYPES],
    onCodeScanned: (codes: Code[]) => {
      if (scanned || lockRef.current) return;
      const value = codes.find((code) => !!code.value)?.value;
      if (!value) return;
      setScanned(true);
      submitCode(value);
    },
  });

  const canUseCamera = hasPermission && device != null;

  return (
    <View style={styles.flex}>
      <View style={styles.viewport}>
        {canUseCamera ? (
          <Camera style={StyleSheet.absoluteFill} device={device} isActive={!scanned} codeScanner={codeScanner} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.noCameraFill]}>
            {requesting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Icon name="camera" size={32} color="rgba(255,255,255,0.5)" />
                <Text style={styles.noCameraText}>
                  {hasPermission ? 'No camera available on this device' : 'Camera permission was not granted'}
                </Text>
                {!hasPermission ? (
                  <Pressable style={styles.grantBtn} onPress={requestPermission} accessibilityRole="button">
                    <Text style={styles.grantBtnText}>Grant Camera Access</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        )}

        <Pressable
          style={[styles.closeBtn, { top: insets.top + 14 }]}
          onPress={() => navigation.goBack()}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="Close scanner"
        >
          <Icon name="close" size={20} color="#FFFFFF" />
        </Pressable>

        {canUseCamera ? (
          <View style={styles.frameWrap} pointerEvents="none">
            <View style={styles.frame}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>
            <Text style={styles.hint}>Align the barcode within the frame</Text>
          </View>
        ) : null}

        <View style={[styles.manualWrap, { paddingBottom: insets.bottom + 20 }]}>
          <View style={[styles.manualRow, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Icon name="barcode" size={18} color={c.textSecondary} />
            <TextInput
              style={[styles.manualInput, { color: c.text }]}
              value={manualCode}
              onChangeText={setManualCode}
              placeholder="Or type the barcode manually"
              placeholderTextColor={c.textDisabled}
              keyboardType="number-pad"
              returnKeyType="done"
              onSubmitEditing={() => submitCode(manualCode)}
            />
            <Pressable
              onPress={() => submitCode(manualCode)}
              disabled={!manualCode.trim()}
              style={manualCode.trim() ? styles.manualSubmit : [styles.manualSubmit, styles.manualSubmitDisabled]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Submit barcode"
            >
              <Icon name="arrow-right" size={18} color={c.primary} />
            </Pressable>
          </View>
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
  noCameraFill: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 32,
  },
  noCameraText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13.5,
    textAlign: 'center',
  },
  grantBtn: {
    marginTop: 8,
    backgroundColor: '#22C55E',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 18,
  },
  grantBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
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
  hint: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13.5,
    fontWeight: '500',
    marginTop: 24,
  },
  manualWrap: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  manualInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  manualSubmit: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualSubmitDisabled: {
    opacity: 0.4,
  },
});
