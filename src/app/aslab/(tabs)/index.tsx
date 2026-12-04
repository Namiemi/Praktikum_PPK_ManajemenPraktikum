import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorState } from '@/components/error-state';
import { AsistenAvatar } from '@/components/icons/asisten-avatar';
import {
  CalendarIcon,
  CardCornerLeafOrnament,
  ClipboardListIcon,
  ClockIcon,
  FileTextIcon,
  MapPinIcon,
  PilihPeranWaveTop,
  PlusIcon,
  UsersIcon,
} from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import { usePraktikum } from '@/context/praktikum-context';

type AslabStackRoute =
  | '/aslab/kelas'
  | '/aslab/ruangan'
  | '/aslab/import-praktikan'
  | '/aslab/import-asprak'
  | '/aslab/dashboard'
  | '/aslab/keuangan'
  | '/aslab/konfigurasi-denda';

interface GridMenuItem {
  id: string;
  label: string;
  route: AslabStackRoute;
  renderIcon: () => React.ReactNode;
}

const GRID_MENUS: readonly GridMenuItem[] = [
  {
    id: 'kelas',
    label: 'Kelas',
    route: '/aslab/kelas',
    renderIcon: () => <UsersIcon size={22} color="#2D3E2D" />,
  },
  {
    id: 'ruangan',
    label: 'Ruangan Lab',
    route: '/aslab/ruangan',
    renderIcon: () => <MapPinIcon size={22} color="#2D3E2D" />,
  },
  {
    id: 'import-praktikan',
    label: 'Import Praktikan',
    route: '/aslab/import-praktikan',
    renderIcon: () => <PlusIcon size={22} color="#2D3E2D" />,
  },
  {
    id: 'import-asprak',
    label: 'Import Asprak',
    route: '/aslab/import-asprak',
    renderIcon: () => <FileTextIcon size={22} color="#2D3E2D" />,
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    route: '/aslab/dashboard',
    renderIcon: () => <CalendarIcon size={22} color="#2D3E2D" />,
  },
  {
    id: 'keuangan',
    label: 'Keuangan',
    route: '/aslab/keuangan',
    renderIcon: () => <ClipboardListIcon size={22} color="#2D3E2D" />,
  },
  {
    id: 'konfigurasi-denda',
    label: 'Atur Denda',
    route: '/aslab/konfigurasi-denda',
    renderIcon: () => <ClockIcon size={22} color="#2D3E2D" />,
  },
];

export default function AslabBerandaScreen() {
  const {
    currentUser,
    kelasList,
    laboratoriumList,
    konfigurasiDenda,
    loading,
    error,
    retry,
  } = usePraktikum();

  if (loading) return <LoadingState pesan="Memuat beranda Aslab..." />;
  if (error) return <ErrorState pesan={error} onRetry={retry} />;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.waveTopWrapper} pointerEvents="none">
        <PilihPeranWaveTop width="100%" height={175} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileCard}>
          <View style={styles.profileRow}>
            <AsistenAvatar
              userId={currentUser?.id}
              nama={currentUser?.nama}
              size={50}
            />
            <View style={styles.profileInfo}>
              <Text style={styles.greeting}>Selamat bertugas,</Text>
              <Text style={styles.name} numberOfLines={1}>
                {currentUser?.nama ?? 'Aslab'}
              </Text>
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>Asisten Laboratorium</Text>
              </View>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{kelasList.length}</Text>
              <Text style={styles.statLabel}>Kelas</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{laboratoriumList.length}</Text>
              <Text style={styles.statLabel}>Ruangan</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>
                Rp {konfigurasiDenda.nominalDenda.toLocaleString('id-ID')}
              </Text>
              <Text style={styles.statLabel}>
                Denda · {konfigurasiDenda.gracePeriodMenit} mnt
              </Text>
            </View>
          </View>

          <View style={styles.cornerOrnament} pointerEvents="none">
            <CardCornerLeafOrnament width={72} height={72} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Menu Manajemen</Text>
        <View style={styles.grid}>
          {GRID_MENUS.map((item) => (
            <Pressable
              key={item.id}
              style={({ pressed }) => [
                styles.gridItem,
                pressed && styles.pressed,
              ]}
              onPress={() => router.push(item.route)}
              accessibilityRole="button"
              accessibilityLabel={item.label}
            >
              <View style={styles.iconCircle}>{item.renderIcon()}</View>
              <Text style={styles.gridLabel} numberOfLines={2}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDFBF7', position: 'relative' },
  waveTopWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
  },
  scroll: { flex: 1, zIndex: 1 },
  scrollContent: { padding: 18, paddingBottom: 32 },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 16,
    marginBottom: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingRight: 40,
  },
  profileInfo: { flex: 1, gap: 3 },
  greeting: { fontSize: 12, color: '#5A6B5A', fontWeight: '500' },
  name: { fontSize: 18, fontWeight: '700', color: '#1C281C' },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#E5EAD7',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 2,
  },
  rolePillText: { fontSize: 11, fontWeight: '700', color: '#2D3E2D' },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0EFE9',
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FAF9F5',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C281C',
    fontVariant: ['tabular-nums'],
  },
  statLabel: { fontSize: 10, color: '#5A6B5A', marginTop: 2 },
  cornerOrnament: { position: 'absolute', right: 0, bottom: 0 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C281C',
    marginBottom: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridItem: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    paddingVertical: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#E5EAD7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C281C',
    textAlign: 'center',
  },
  pressed: { opacity: 0.82 },
});
