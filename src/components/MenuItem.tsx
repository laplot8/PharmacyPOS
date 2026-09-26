import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon, IconName } from './Icon';

interface MenuItemProps {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  danger?: boolean;
}

/** Settings-style row: leading icon in tinted circle, title/subtitle,
 * chevron (or custom `right` node). */
export const MenuItem: React.FC<MenuItemProps> = ({ icon, title, subtitle, onPress, right, danger }) => {
  const { themeColors: c } = useAppTheme();
  const fg = danger ? c.error : c.text;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={[styles.iconWrap, { backgroundColor: danger ? c.errorLight : c.primaryLight }]}>
        <Icon name={icon} size={19} color={danger ? c.error : c.primary} />
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { color: fg }]} numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: c.textSecondary }]} numberOfLines={1}>{subtitle}</Text>
        ) : null}
      </View>
      {right ?? <Icon name="chevron-right" size={18} color={c.textDisabled} />}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  pressed: {
    backgroundColor: 'rgba(21, 128, 61, 0.06)',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 12.5,
    marginTop: 1,
  },
});
