import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { AppModal } from './AppModal';
import { Icon } from './Icon';
import { SearchInput } from './SearchInput';

export interface SelectOption {
  id: string;
  label: string;
  sub?: string;
  meta?: string;
}

interface SelectModalProps {
  visible: boolean;
  title: string;
  options: SelectOption[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** Searchable single-select picker rendered inside an AppModal. */
export const SelectModal: React.FC<SelectModalProps> = ({
  visible, title, options, selectedId, onSelect, onClose,
}) => {
  const { themeColors: c } = useAppTheme();
  const [query, setQuery] = useState('');

  const filtered = options.filter((o) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      o.label.toLowerCase().includes(q) ||
      (o.sub ?? '').toLowerCase().includes(q) ||
      (o.meta ?? '').toLowerCase().includes(q)
    );
  });

  const handleSelect = (id: string) => {
    onSelect(id);
    onClose();
  };

  return (
    <AppModal visible={visible} onClose={onClose}>
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: c.text }]}>{title}</Text>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Icon name="close" size={20} color={c.textSecondary} />
          </Pressable>
        </View>
        <SearchInput value={query} onChangeText={setQuery} placeholder={`Search ${title.toLowerCase()}...`} />
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          style={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const selected = item.id === selectedId;
            return (
              <Pressable
                onPress={() => handleSelect(item.id)}
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: selected ? c.primaryLight : pressed ? c.surfaceAlt : 'transparent' },
                ]}
                accessibilityRole="button"
              >
                <View style={styles.rowText}>
                  <Text style={[styles.label, { color: c.text }]} numberOfLines={1}>{item.label}</Text>
                  {item.sub ? (
                    <Text style={[styles.sub, { color: c.textSecondary }]} numberOfLines={1}>{item.sub}</Text>
                  ) : null}
                </View>
                {item.meta ? (
                  <Text style={[styles.meta, { color: c.textSecondary }]}>{item.meta}</Text>
                ) : null}
                {selected ? <Icon name="check" size={18} color={c.primary} /> : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: c.textSecondary }]}>No matches found</Text>
          }
        />
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  content: {
    maxHeight: 480,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  list: {
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    gap: 10,
  },
  rowText: {
    flex: 1,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  sub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  meta: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 14,
  },
});
