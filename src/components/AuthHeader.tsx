import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon, IconName } from './Icon';

interface AuthHeaderProps {
  icon: IconName;
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightIcon?: IconName;
  onRightPress?: () => void;
  rightAccessibilityLabel?: string;
}

/**
 * Shared header for secondary auth screens (Forgot Password, OTP, Reset
 * Password, Change Password): a top row with a back button (and optional
 * right-corner action), then a centered icon badge + title + subtitle.
 */
export const AuthHeader: React.FC<AuthHeaderProps> = ({
  icon,
  title,
  subtitle,
  onBack,
  rightIcon,
  onRightPress,
  rightAccessibilityLabel,
}) => {
  const { themeColors: c } = useAppTheme();

  return (
    <>
      <View style={styles.topRow}>
        <Pressable
          style={({ pressed }) => [
            styles.navBtn,
            { backgroundColor: c.surface, borderColor: c.border },
            pressed && styles.navBtnPressed,
          ]}
          onPress={onBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Icon name="arrow-left" size={22} color={c.text} />
        </Pressable>
        {rightIcon && onRightPress ? (
          <Pressable
            style={({ pressed }) => [
              styles.navBtn,
              { backgroundColor: c.surface, borderColor: c.border },
              pressed && styles.navBtnPressed,
            ]}
            onPress={onRightPress}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={rightAccessibilityLabel ?? 'Action'}
          >
            <Icon name={rightIcon} size={20} color={c.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: c.primaryLight }]}>
          <Icon name={icon} size={30} color={c.primary} />
        </View>
        <Text style={[styles.title, { color: c.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>{subtitle}</Text>
        ) : null}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  navBtnPressed: {
    opacity: 0.6,
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 19,
  },
});
