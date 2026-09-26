import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme';
import { Icon, IconName } from './Icon';
import { Button } from './Button';

export type ConfirmModalVariant = 'danger' | 'warning' | 'primary' | 'info';

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  variant?: ConfirmModalVariant;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  icon?: IconName;
}

const VARIANT_COLORS: Record<ConfirmModalVariant, { bg: string; fg: string; btnBg: string }> = {
  danger: { bg: '#FEE2E2', fg: '#DC2626', btnBg: '#DC2626' },
  warning: { bg: '#FEF3C7', fg: '#D97706', btnBg: '#D97706' },
  primary: { bg: '#DCFCE7', fg: '#15803D', btnBg: '#15803D' },
  info: { bg: '#E0F2FE', fg: '#0284C7', btnBg: '#0284C7' },
};

const VARIANT_ICONS: Record<ConfirmModalVariant, IconName> = {
  danger: 'logout',
  warning: 'alert',
  primary: 'check-circle',
  info: 'info',
};

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  visible,
  title,
  message,
  variant = 'danger',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
  icon,
}) => {
  const { themeColors: c } = useAppTheme();
  const insets = useSafeAreaInsets();

  const variantStyle = VARIANT_COLORS[variant];
  const activeIcon = icon ?? VARIANT_ICONS[variant];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View
        style={[
          styles.backdrop,
          {
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 20,
          },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Close modal" />

        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.iconWrap, { backgroundColor: variantStyle.bg }]}>
            <Icon name={activeIcon} size={28} color={variantStyle.fg} />
          </View>

          <Text style={[styles.title, { color: c.text }]}>{title}</Text>
          <Text style={[styles.message, { color: c.textSecondary }]}>{message}</Text>

          <View style={styles.actionRow}>
            {/* Cancel Button — Always Neutral Gray */}
            <Pressable
              onPress={onCancel}
              disabled={loading}
              style={({ pressed }) => [
                styles.cancelBtn,
                { backgroundColor: c.surfaceAlt, borderColor: c.border, opacity: pressed ? 0.8 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={cancelText}
            >
              <Text style={[styles.cancelBtnText, { color: c.textSecondary }]}>{cancelText}</Text>
            </Pressable>

            {/* Action Button — Colored according to action variant (Red, Yellow, Green, Blue) */}
            <View style={styles.actionBtnWrap}>
              <Button
                title={confirmText}
                onPress={onConfirm}
                loading={loading}
                style={{ backgroundColor: variantStyle.btnBg }}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 16,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  message: {
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  actionBtnWrap: {
    flex: 1.2,
  },
});
