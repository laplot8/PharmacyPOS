import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';

export interface SegTab {
  key: string;
  label: string;
  count?: number;
}

interface SegmentedTabsProps {
  tabs: SegTab[];
  active: string;
  onChange: (key: string) => void;
}

export const SegmentedTabs: React.FC<SegmentedTabsProps> = ({ tabs, active, onChange }) => {
  const { themeColors: c } = useAppTheme();
  const scrollable = tabs.length > 4;

  const renderTab = (tab: SegTab) => {
    const isActive = tab.key === active;
    return (
      <Pressable
        key={tab.key}
        onPress={() => onChange(tab.key)}
        style={[
          styles.tab,
          isActive && [styles.active, { backgroundColor: c.surface }],
        ]}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
      >
        <Text
          style={[
            styles.label,
            { color: isActive ? c.primary : c.textSecondary },
            isActive && styles.activeLabel,
          ]}
          numberOfLines={1}
        >
          {tab.label}
          {typeof tab.count === 'number' ? ` (${tab.count})` : ''}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
      {scrollable ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {tabs.map(renderTab)}
        </ScrollView>
      ) : (
        <View style={styles.row}>{tabs.map(renderTab)}</View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 3,
  },
  row: {
    flexDirection: 'row',
  },
  scrollContent: {
    flexDirection: 'row',
  },
  tab: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  active: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  activeLabel: {
    fontWeight: '700',
  },
});
