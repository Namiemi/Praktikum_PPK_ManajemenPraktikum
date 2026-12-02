import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RiwayatBayarTab } from '@/components/denda/riwayat-bayar-tab';
import { TagihanListTab } from '@/components/denda/tagihan-list-tab';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import {
  CalendarIcon,
  CardCornerLeafOrnament,
  ClockIcon,
  PilihPeranWaveTop,
} from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import {
  PaginationControls,
  usePagination,
} from '@/components/pagination-controls';
import { TabHeader } from '@/components/tab-header';
import { usePraktikum } from '@/context/praktikum-context';
import { SesiPraktikum } from '@/types';
import { formatDateIndo } from '@/utils';
import {
  getStatusKehadiran,
  masukRiwayat,
  StatusKehadiran,
} from '@/utils/kehadiran';

type SubTab = 'kehadiran' | 'tagihan' | 'bayar';

const SUB_TAB: { value: SubTab; label: string }[] = [
  { value: 'kehadiran', label: 'Kehadiran' },
  { value: 'tagihan', label: 'Tagihan & Denda' },
  { value: 'bayar', label: 'Riwayat Bayar' },
];

interface ItemRiwayat {
  sesi: SesiPraktikum;
  status: StatusKehadiran;
  keterangan: string;
}

const STATUS_BADGE_MAP: Record<
  StatusKehadiran,
  { label: string; bg: string; text: string }
> = {
  hadir: { label: 'TEPAT WAKTU', bg: '#C8D7B8', text: '#1C281C' },
  terlambat: { label: 'TERLAMBAT', bg: '#F7EFD8', text: '#7A5B12' },
  izin: { label: 'IZIN', bg: '#EFE6CD', text: '#5A4922' },
  tidak_hadir: { label: 'TIDAK HADIR', bg: '#F4DFDA', text: '#9E3B2B' },
  menunggu: { label: 'MENUNGGU', bg: '#EAE8E1', text: '#5A6B5A' },
};

export default function RiwayatPraktikanScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<SubTab>(
    params.tab === 'tagihan' || params.tab === 'bayar' ? params.tab : 'kehadiran'
  );
  const {
    currentUser,
    sesiList,
    semuaSesiList,
    presensiList,
    izinList,
    tagihanList,
    pembayaranList,
    loading,
    error,
    retry,
  } = usePraktikum();

  // Sesi lab aktif ditambah sesi lab lama yang pernah diizinkan atau didenda,
  // agar riwayat tetap utuh setelah praktikan dipindahkan Aslab.
  const idSesiAktif = new Set(sesiList.map((s) => s.id));
  const idSesiTerkait = new Set([
    ...izinList.filter((i) => i.status === 'diterima').map((i) => i.sesiId),
    ...tagihanList.map((t) => t.sesiId),
    ...presensiList.map((p) => p.sesiId),
  ]);
  const sesiSumber = [
    ...sesiList,
    ...semuaSesiList.filter((s) => !idSesiAktif.has(s.id) && idSesiTerkait.has(s.id)),
  ];

  const daftar: ItemRiwayat[] = sesiSumber
    .map((sesi) => {
      const pres = presensiList.find((p) => p.sesiId === sesi.id);
      const tagihan = tagihanList.find((t) => t.sesiId === sesi.id);
      let status = getStatusKehadiran(
        sesi,
        pres,
        izinList.find((i) => i.sesiId === sesi.id)
      );
      // Presensi lab lama tidak dipantau langsung; tagihan denda menandakan hadir terlambat.
      if (!pres && tagihan) status = 'terlambat';

      const menit = pres?.menitTerlambat ?? tagihan?.menitTerlambat;
      const keterangan =
        status === 'hadir'
          ? `Tercatat pukul ${pres?.waktuPresensi} WIB`
          : status === 'terlambat'
            ? `${pres ? `Tercatat pukul ${pres.waktuPresensi} WIB · ` : ''}terlambat ${menit ?? 0} menit`
            : status === 'izin'
              ? 'Izin diterima (bebas denda)'
              : 'Tidak ada presensi saat sesi ditutup';
      return { sesi, status, keterangan };
    })
    .filter((item) => masukRiwayat(item.status))
    .sort((a, b) =>
      `${b.sesi.tanggal}-${b.sesi.jamMulai}`.localeCompare(
        `${a.sesi.tanggal}-${a.sesi.jamMulai}`
      )
    );

  const pagination = usePagination(daftar);

  if (loading) {
    return <LoadingState pesan="Memuat riwayat kehadiran..." />;
  }

  if (error) {
    return <ErrorState pesan={error} onRetry={retry} />;
  }

  const hadirCount = daftar.filter(
    (item) => item.status === 'hadir' || item.status === 'terlambat'
  ).length;
  const terlambatCount = daftar.filter((item) => item.status === 'terlambat').length;
  const izinCount = daftar.filter((item) => item.status === 'izin').length;
  const totalSesi = daftar.length;
  const persentase =
    totalSesi > 0 ? Math.min(100, Math.round((hadirCount / totalSesi) * 100)) : 0;
  const tagihanBelumLunas = tagihanList.filter((t) => t.status !== 'lunas').length;

  const renderItem = ({ item }: { item: ItemRiwayat }) => {
    const badge = STATUS_BADGE_MAP[item.status];

    return (
      <View style={styles.itemCard}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.itemMataKuliah} numberOfLines={2}>
            {item.sesi.mataKuliah} · Pertemuan {item.sesi.pertemuan}
          </Text>
          <View style={[styles.chip, { backgroundColor: badge.bg }]}>
            <Text style={[styles.chipText, { color: badge.text }]}>
              {badge.label}
            </Text>
          </View>
        </View>

        <View style={styles.metaList}>
          <View style={styles.metaRow}>
            <CalendarIcon size={13} color="#5A6B5A" />
            <Text style={styles.metaText}>
              {formatDateIndo(item.sesi.tanggal)} ({item.sesi.jamMulai} -{' '}
              {item.sesi.jamSelesai} WIB)
            </Text>
          </View>

          {item.keterangan ? (
            <View style={styles.metaRow}>
              <ClockIcon size={13} color="#5A6B5A" />
              <Text style={styles.metaText}>{item.keterangan}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.cornerOrnament} pointerEvents="none">
          <CardCornerLeafOrnament width={64} height={64} />
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.waveTopWrapper} pointerEvents="none">
        <PilihPeranWaveTop width="100%" height={175} />
      </View>

      <FlatList
        data={tab === 'kehadiran' ? pagination.itemsHalaman : []}
        style={styles.list}
        keyExtractor={(item) => item.sesi.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <TabHeader
              userId={currentUser?.id}
              nama={currentUser?.nama ?? 'Praktikan'}
              title="Riwayat"
            />

            <View style={styles.segmen} accessibilityRole="tablist">
              {SUB_TAB.map((item) => {
                const aktif = tab === item.value;
                const badge =
                  item.value === 'tagihan' && tagihanBelumLunas > 0
                    ? ` (${tagihanBelumLunas})`
                    : '';
                return (
                  <Pressable
                    key={item.value}
                    style={[styles.segmenItem, aktif && styles.segmenItemAktif]}
                    onPress={() => setTab(item.value)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: aktif }}
                  >
                    <Text
                      style={[styles.segmenText, aktif && styles.segmenTextAktif]}
                      numberOfLines={1}
                    >
                      {item.label}
                      {badge}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {tab === 'kehadiran' ? (
              <View style={styles.summaryCard}>
                <View style={styles.counterRow}>
                  <Text style={styles.counterPrimary}>{hadirCount}</Text>
                  <Text style={styles.counterSecondary}>
                    {' '}
                    / {totalSesi} Sesi Hadir
                    {terlambatCount > 0 ? ` • ${terlambatCount} Terlambat` : ''}
                    {izinCount > 0 ? ` • ${izinCount} Izin` : ''}
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${persentase}%` }]} />
                </View>
              </View>
            ) : null}

            {tab === 'tagihan' ? <TagihanListTab tagihanList={tagihanList} /> : null}
            {tab === 'bayar' ? <RiwayatBayarTab pembayaranList={pembayaranList} /> : null}
          </>
        }
        ListFooterComponent={
          tab === 'kehadiran' ? (
            <PaginationControls
              halaman={pagination.halaman}
              totalHalaman={pagination.totalHalaman}
              totalItem={pagination.totalItem}
              labelItem="sesi"
              onSebelumnya={pagination.sebelumnya}
              onBerikutnya={pagination.berikutnya}
            />
          ) : undefined
        }
        ListEmptyComponent={
          tab === 'kehadiran' ? (
            <EmptyState
              variant="attendance"
              judul="Belum Ada Riwayat Kehadiran"
              deskripsi="Sesi yang sudah Anda hadiri, izinkan, atau yang sudah ditutup akan tampil di sini."
            />
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  segmen: {
    flexDirection: 'row',
    backgroundColor: '#EFEDE6',
    borderRadius: 12,
    padding: 4,
    marginTop: 14,
    marginBottom: 14,
  },
  segmenItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmenItemAktif: {
    backgroundColor: '#2D3E2D',
  },
  segmenText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3E543E',
  },
  segmenTextAktif: {
    color: '#FFFFFF',
  },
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
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 32,
    flexGrow: 1,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 18,
    marginBottom: 14,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  counterPrimary: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
    color: '#1C281C',
    fontVariant: ['tabular-nums'],
  },
  counterSecondary: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
    color: '#5A6B5A',
  },
  progressTrack: {
    height: 8,
    backgroundColor: '#E2E8DF',
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4A6B4A',
    borderRadius: 999,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 16,
    marginBottom: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemMataKuliah: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
    color: '#1C281C',
  },
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 14,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  metaList: {
    marginTop: 8,
    gap: 5,
    paddingRight: 44,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
    color: '#5A6B5A',
    fontVariant: ['tabular-nums'],
  },
  cornerOrnament: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
});
