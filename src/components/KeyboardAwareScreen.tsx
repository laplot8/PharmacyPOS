import React, { useEffect, useImperativeHandle, useRef } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ScrollViewInstance,
  StatusBar,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme';

interface KeyboardAwareScreenProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  backgroundColor?: string;
  /** Extra top padding added on top of the safe-area inset. Default 20. */
  topSpacing?: number;
  /** Extra bottom padding added on top of the safe-area inset. Default 16. */
  bottomSpacing?: number;
  /**
   * Add the device top inset to the scroll padding. Set false when the screen
   * already renders its own header (e.g. AppHeader) above this component —
   * otherwise content gets double top padding.
   */
  includeTopInset?: boolean;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
  showsVerticalScrollIndicator?: boolean;
  statusBarStyle?: 'default' | 'light-content' | 'dark-content';
  /** React 19 ref-as-prop (no forwardRef needed) — exposes the ScrollView. */
  ref?: React.Ref<ScrollViewInstance>;
}

/**
 * Standard keyboard-responsive form screen: KeyboardAvoidingView + ScrollView,
 * safe-area-aware padding (respects `edgeToEdgeEnabled`), and a keyboard-hide
 * listener that snaps the scroll position back to the top so a lower field's
 * auto-scroll-into-view never leaves the screen's header hidden once the
 * keyboard closes. Use this for every screen that contains text inputs —
 * see MEMORY.md "KEYBOARD-RESPONSIVE FORMS".
 */
export const KeyboardAwareScreen = ({
  children,
  contentContainerStyle,
  backgroundColor,
  topSpacing = 20,
  bottomSpacing = 16,
  includeTopInset = true,
  keyboardShouldPersistTaps = 'handled',
  showsVerticalScrollIndicator = false,
  statusBarStyle = 'dark-content',
  ref,
}: KeyboardAwareScreenProps) => {
  const { themeColors: colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const entranceOpacity = useRef(new Animated.Value(0)).current;

  useImperativeHandle(ref, () => scrollRef.current as ScrollViewInstance);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
    return () => sub.remove();
  }, []);

  // Subtle entrance: fade only, once on mount. Deliberately no translateY —
  // native TextInput (EditText on Android) doesn't reliably follow a parent
  // Animated.View's `transform`, which left inputs like OtpInput's boxes
  // rendered at a stale pre-animation position. Opacity alone doesn't have
  // this problem.
  useEffect(() => {
    Animated.timing(entranceOpacity, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [entranceOpacity]);

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: backgroundColor ?? colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar barStyle={statusBarStyle} />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: (includeTopInset ? insets.top : 0) + topSpacing,
            paddingBottom: Math.max(insets.bottom, 16) + bottomSpacing,
          },
          contentContainerStyle,
        ]}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
      >
        <Animated.View style={[styles.entrance, { opacity: entranceOpacity }]}>
          {children}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  entrance: {
    flex: 1,
  },
});
