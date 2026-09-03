import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon } from './Icon';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  right?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, subtitle, actionLabel, onAction, right }) => {
  const { themeColors: c } = useAppTheme();
  return (
    <View style={styles.row}>
      <View style={styles.textContainer}>
        <Text style={[styles.title, { color: c.text }]}>{title}</Text>
        {Boolean(subtitle) && <Text style={[styles.subtitle, { color: c.textSecondary }]}>{subtitle}</Text>}
      </View>
      {right ? (
        right
      ) : actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={6} accessibilityRole="button">
          <View style={styles.actionRow}>
            <Text style={[styles.action, { color: c.primary }]}>{actionLabel}</Text>
            <Icon name="chevron-right" size={14} color={c.primary} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  action: {
    fontSize: 13,
    fontWeight: '700',
  },
});
