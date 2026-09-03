import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppTheme } from '../../theme';
import { AppHeader } from '../../components/AppHeader';
import { Card } from '../../components/Card';
import { FAB } from '../../components/FAB';
import { EmptyState } from '../../components/EmptyState';
import { SegmentedTabs } from '../../components/SegmentedTabs';
import { AppModal } from '../../components/AppModal';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { MainStackParamList } from '../../navigation/types';
import { IconName } from '../../components/Icon';
import { useApi } from '../../api/hooks';
import { listMedicines } from '../../api/medicines.api';
import { categoriesApi, brandsApi, manufacturersApi } from '../../api/catalog.api';

type Nav = NativeStackNavigationProp<MainStackParamList>;
type Kind = 'category' | 'brand' | 'manufacturer';

const TABS = [
  { key: 'category', label: 'Categories' },
  { key: 'brand', label: 'Brands' },
  { key: 'manufacturer', label: 'Manufacturers' },
];

const API_BY_KIND = { category: categoriesApi, brand: brandsApi, manufacturer: manufacturersApi };

async function loadCatalog() {
  const [categories, brands, manufacturers, { items: medicines }] = await Promise.all([
    categoriesApi.list(),
    brandsApi.list(),
    manufacturersApi.list(),
    listMedicines({ limit: 500 }),
  ]);
  return { categories, brands, manufacturers, medicines };
}

export const CatalogScreen: React.FC = () => {
  const { themeColors: c } = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';

  const { data, loading, error, reload } = useApi(loadCatalog);

  const [tab, setTab] = useState<Kind>('category');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const counts = useMemo(
    () => ({
      category: (id: string) => data?.medicines.filter((m) => m.categoryId === id).length ?? 0,
      brand: (id: string) => data?.medicines.filter((m) => m.brandId === id).length ?? 0,
      manufacturer: (id: string) => data?.medicines.filter((m) => m.manufacturerId === id).length ?? 0,
    }),
    [data],
  );

  const openEditor = (id?: string) => {
    let existingName = '';
    let existingDesc = '';
    if (id && data) {
      const list = tab === 'category' ? data.categories : tab === 'brand' ? data.brands : data.manufacturers;
      const it = list.find((x) => x.id === id);
      existingName = it?.name ?? '';
      existingDesc = (it as { description?: string }).description ?? '';
    }
    setEditId(id);
    setName(existingName);
    setDescription(existingDesc);
    setFormError(undefined);
    setEditorOpen(true);
  };

  const save = async () => {
    if (!name.trim()) {
      setFormError('Name is required');
      return;
    }
    setSaving(true);
    try {
      const api = API_BY_KIND[tab];
      if (editId) await api.update(editId, { name: name.trim(), description: description.trim() || undefined });
      else await api.create({ name: name.trim(), description: description.trim() || undefined });
      toast.show(editId ? 'Updated' : 'Added to catalog');
      setEditorOpen(false);
      reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: c.background }]}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={[styles.flex, { backgroundColor: c.background }]}>
        <AppHeader title="Catalog" subtitle="Categories, brands & manufacturers" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle"
          title="Couldn't load catalog"
          message={error ?? 'Something went wrong. Please try again.'}
          actionLabel="Retry"
          onAction={reload}
        />
      </View>
    );
  }

  const rows =
    tab === 'category'
      ? data.categories.map((x) => ({ id: x.id, name: x.name, sub: x.description, meta: counts.category(x.id) }))
      : tab === 'brand'
        ? data.brands.map((x) => ({ id: x.id, name: x.name, sub: x.description, meta: counts.brand(x.id) }))
        : data.manufacturers.map((x) => ({ id: x.id, name: x.name, sub: undefined as string | undefined, meta: counts.manufacturer(x.id) }));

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
          error={formError}
        />
        <Input
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Short description (optional)"
        />
        <View style={styles.modalActions}>
          <Button title="Save" onPress={save} loading={saving} />
          <Button title="Cancel" variant="ghost" onPress={() => setEditorOpen(false)} disabled={saving} />
        </View>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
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
