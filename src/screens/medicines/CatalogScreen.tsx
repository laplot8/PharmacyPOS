import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { FAB } from '../../components/FAB';
import { SegmentedTabs } from '../../components/SegmentedTabs';
import { AppModal } from '../../components/AppModal';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { brands, categories, medicines, manufacturers, upsertCatalogItem } from '../../data/store';
import { IconName } from '../../components/Icon';

type Nav = NativeStackNavigationProp<MainStackParamList>;
type Kind = 'category' | 'brand' | 'manufacturer';

const TABS = [
  { key: 'category', label: 'Categories' },
  { key: 'brand', label: 'Brands' },
  { key: 'manufacturer', label: 'Manufacturers' },
];

export const CatalogScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<Kind>('category');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | undefined>();

  const counts = useMemo(
    () => ({
      category: (id: string) => medicines.filter((m) => m.categoryId === id).length,
      brand: (id: string) => medicines.filter((m) => m.brandId === id).length,
      manufacturer: (id: string) => medicines.filter((m) => m.manufacturerId === id).length,
    }),
    [],
  );

  const openEditor = (id?: string) => {
    let existingName = '';
    let existingDesc = '';
    if (id) {
      if (tab === 'category') {
        const it = categories.find((x) => x.id === id);
        existingName = it?.name ?? '';
        existingDesc = it?.description ?? '';
      } else if (tab === 'brand') {
        const it = brands.find((x) => x.id === id);
        existingName = it?.name ?? '';
        existingDesc = it?.description ?? '';
      } else {
        const it = manufacturers.find((x) => x.id === id);
        existingName = it?.name ?? '';
        existingDesc = it?.country ?? '';
      }
    }
    setEditId(id);
    setName(existingName);
    setDescription(existingDesc);
    setError(undefined);
    setEditorOpen(true);
  };

  const save = () => {
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    upsertCatalogItem(tab, { id: editId, name: name.trim(), description: description.trim() || undefined });
    toast.show(editId ? 'Updated' : 'Added to catalog');
    setEditorOpen(false);
  };

  const rows =
    tab === 'category'
      ? categories.map((x) => ({ id: x.id, name: x.name, sub: x.description, meta: counts.category(x.id) }))
      : tab === 'brand'
        ? brands.map((x) => ({ id: x.id, name: x.name, sub: x.description, meta: counts.brand(x.id) }))
        : manufacturers.map((x) => ({ id: x.id, name: x.name, sub: x.country, meta: counts.manufacturer(x.id) }));

  const icons: Record<Kind, IconName> = { category: 'tag', brand: 'verified', manufacturer: 'store' };
  const entityLabel = tab === 'category' ? 'Category' : tab === 'brand' ? 'Brand' : 'Manufacturer';

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <AppHeader title="Catalog" subtitle="Categories, brands & manufacturers" onBack={() => navigation.goBack()} />
      <View style={styles.tabs}>
        <SegmentedTabs tabs={TABS} active={tab} onChange={(k) => setTab(k as Kind)} />
      </View>

      <View style={styles.list}>
        {rows.map((row) => (
          <Pressable key={row.id} onPress={() => (isAdmin ? openEditor(row.id) : undefined)} accessibilityRole={isAdmin ? 'button' : 'text'}>
            <Card style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: c.primaryLight }]}>
                <Icon name={icons[tab]} size={18} color={c.primary} />
              </View>
              <View style={styles.rowTexts}>
                <Text style={[styles.rowName, { color: c.text }]} numberOfLines={1}>{row.name}</Text>
                {row.sub ? (
                  <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={1}>{row.sub}</Text>
                ) : null}
              </View>
              <Text style={[styles.rowMeta, { color: c.textSecondary }]}>{row.meta} items</Text>
              {isAdmin ? <Icon name="edit" size={16} color={c.textDisabled} /> : null}
            </Card>
          </Pressable>
        ))}
      </View>

      {isAdmin ? <FAB onPress={() => openEditor()} label="Add" /> : null}

      <AppModal visible={editorOpen} onClose={() => setEditorOpen(false)}>
        <Text style={[styles.modalTitle, { color: c.text }]}>
          {editId ? `Edit ${entityLabel}` : `New ${entityLabel}`}
        </Text>
        <Input
          label="Name"
          required
          value={name}
          onChangeText={setName}
          placeholder={`${entityLabel} name`}
          error={error}
        />
        <Input
          label={tab === 'manufacturer' ? 'Country' : 'Description'}
          value={description}
          onChangeText={setDescription}
          placeholder={tab === 'manufacturer' ? 'e.g. Pakistan' : 'Short description (optional)'}
        />
        <View style={styles.modalActions}>
          <Button title="Save" onPress={save} />
          <Button title="Cancel" variant="ghost" onPress={() => setEditorOpen(false)} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabs: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  list: {
    padding: 16,
    paddingBottom: 110,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTexts: {
    flex: 1,
  },
  rowName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  rowMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  modalActions: {
    gap: 8,
    marginTop: 4,
  },
});
