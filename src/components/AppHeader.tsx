import React from 'react';
import { Platform, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme';
import { Icon } from './Icon';
import { useDrawer } from '../navigation/DrawerContext';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  /** Show back button (pushed screens). Omit on drawer root screens. */
  onBack?: () => void;
  /** Right-side custom actions (rendered before the bell). */
  actions?: React.ReactNode;
  /** Notification bell with unread badge. */
  bellCount?: number;
  onBellPress?: () => void;
}

/**
 * Shared app bar for the main app: safe-area aware, menu button (opens the
 * drawer) on root screens, back button on pushed screens, optional actions
 * and notification bell with an unread badge.
 */
export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  subtitle,
  onBack,
  actions,
  bellCount = 0,
  onBellPress,
}) => {
  const { themeColors: c } = useAppTheme();
  const insets = useSafeAreaInsets();
  const drawer = useDrawer();

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: c.surface,
          borderBottomColor: c.border,
          paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) + 8 : insets.top + 8,
        },
      ]}
    >
      <View style={styles.row}>
        {onBack ? (
          <Pressable
            style={({ pressed }) => [styles.iconBtn, { borderColor: c.border }, pressed && styles.pressed]}
            onPress={onBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Icon name="arrow-left" size={20} color={c.text} />
          </Pressable>
        ) : (
          <Pressable
            style={({ pressed }) => [styles.iconBtn, { borderColor: c.border }, pressed && styles.pressed]}
            onPress={drawer.open}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Open menu"
          >
            <Icon name="menu" size={22} color={c.text} />
          </Pressable>
        )}

        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: c.textSecondary }]} numberOfLines={1}>{subtitle}</Text>
          ) : null}
        </View>

        {actions}
        {onBellPress ? (
          <Pressable
            style={({ pressed }) => [styles.iconBtn, { borderColor: c.border }, pressed && styles.pressed]}
            onPress={onBellPress}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Notifications${bellCount > 0 ? `, ${bellCount} unread` : ''}`}
          >
            <Icon name="bell" size={20} color={c.text} />
            {bellCount > 0 ? (
              <View style={[styles.badge, { backgroundColor: c.error }]}>
                <Text style={styles.badgeText}>{bellCount > 9 ? '9+' : bellCount}</Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  pressed: {
    opacity: 0.6,
  },
  titleWrap: {
    flex: 1,
    marginRight: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
});
