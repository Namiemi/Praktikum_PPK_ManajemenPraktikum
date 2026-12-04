import React from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KelasAnggotaModal } from '@/components/aslab/kelas-anggota-modal';
import { ErrorState } from '@/components/error-state';
import { AsistenAvatar } from '@/components/icons/asisten-avatar';
import {
  CardCornerLeafOrnament,
  EmptyScheduleIllustration,
  PilihPeranWaveTop,
  UsersIcon,
} from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import {
  PaginationControls,
  usePagination,
} from '@/components/pagination-controls';
import { useKelolaKelas } from '@/hooks/use-kelola-kelas';

/**
 * Halaman Daftar Kelas untuk Asprak (read-only v2).
 * Pengaturan kelas dan peserta dipusatkan ke Aslab; Asprak melihat daftar
 * kelas yang diampu beserta daftar praktikan & asprak di dalamnya.
 */
export default function KelolaKelasScreen() {
  const {
    currentUser,
    kelasList,
    selectedKelas,
    setSelectedKelasId,
    getAnggotaByKelas,
    loading,
    error,
    retry,
  } = useKelolaKelas();
  const pagination = usePagination(kelasList);

  const selectedAnggota = selectedKelas
    ? getAnggotaByKelas(selectedKelas.id)
    : { praktikan: [], asprak: [] };

  if (loading) {
    return <LoadingState pesan="Memuat daftar kelas..." />;
  }

  if (error) {
    return <ErrorState pesan={error} onRetry={retry} />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.waveTopWrapper} pointerEvents="none">
        <PilihPeranWaveTop width="100%" height={175} />
      </View>

      <FlatList
        data={pagination.itemsHalaman}
        style={styles.list}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerSection}>
            <View style={styles.profileRow}>
              <AsistenAvatar
                userId={currentUser?.id}
                nama={currentUser?.nama}
                size={38}
              />
              <Text style={styles.profileName}>
                {currentUser?.nama ?? 'Asprak'}
              </Text>
            </View>

            <View style={styles.titleRow}>
              <Text style={styles.pageTitle}>Kelas Diampu</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{kelasList.length} Kelas</Text>
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const anggota = getAnggotaByKelas(item.id);
          return (
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.nama}
                </Text>
                <View style={styles.kelasCircle}>
                  <Text style={styles.kelasCircleText}>
                    {anggota.praktikan.length}
                  </Text>
                </View>
              </View>

              <View style={styles.infoRow}>
                <UsersIcon size={13} color="#5A6B5A" />
                <Text style={styles.subInfoText}>
                  {anggota.praktikan.length} Praktikan · {anggota.asprak.length}{' '}
                  Asprak
                </Text>
              </View>

              <View style={styles.actionRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.actionPill,
                    styles.viewPill,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setSelectedKelasId(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Lihat peserta kelas ${item.nama}`}
                >
                  <UsersIcon size={13} color="#263B29" />
                  <Text style={styles.viewPillText}>Lihat Peserta</Text>
                </Pressable>
              </View>

              <View style={styles.cornerOrnament} pointerEvents="none">
                <CardCornerLeafOrnament width={72} height={72} />
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <EmptyScheduleIllustration width={205} height={186} />
            <Text style={styles.emptyTitle}>Belum Ada Kelas Diampu</Text>
            <Text style={styles.emptySubtitle}>
              Hubungi Aslab untuk mendaftarkan kelas Anda.
            </Text>
          </View>
        }
        ListFooterComponent={
          <PaginationControls
            halaman={pagination.halaman}
            totalHalaman={pagination.totalHalaman}
            totalItem={pagination.totalItem}
            labelItem="kelas"
            onSebelumnya={pagination.sebelumnya}
            onBerikutnya={pagination.berikutnya}
          />
        }
      />

      <KelasAnggotaModal
        visible={selectedKelas !== null}
        kelas={selectedKelas}
        praktikan={selectedAnggota.praktikan}
        asprak={selectedAnggota.asprak}
        readOnly
        onClose={() => setSelectedKelasId(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDFBF7',
    position: 'relative',
  },
  waveTopWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
  },
  list: {
    flex: 1,
    zIndex: 1,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  headerSection: {
    marginBottom: 14,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  profileName: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
    color: '#1C281C',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 28,
    color: '#1C281C',
    letterSpacing: -0.3,
  },
  countPill: {
    backgroundColor: '#EEF2EC',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E0D5',
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#344E38',
  },
  card: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2EBE0',
    padding: 15,
    marginBottom: 12,
    shadowColor: '#2B3A2C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
    color: '#1C281C',
  },
  kelasCircle: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 12,
    backgroundColor: '#344E38',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kelasCircleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  subInfoText: {
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
    color: '#5A6B5A',
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingRight: 44,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  viewPill: {
    backgroundColor: '#EEF2EC',
    borderWidth: 1,
    borderColor: '#D0DCCF',
  },
  viewPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#263B29',
  },
  pressed: {
    opacity: 0.82,
  },
  cornerOrnament: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    color: '#1C281C',
    textAlign: 'center',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#6E7A6A',
    textAlign: 'center',
    marginTop: 6,
  },
});
