import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  DashboardHeroCard,
  DashboardSesiCard,
  RuanganStatusCard,
} from '@/components/aslab/dashboard-cards';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { SearchIcon } from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import type { UsePaginationResult } from '@/components/pagination-controls';
import { PaginationControls } from '@/components/pagination-controls';
import {
  DashboardTab,
  PeriodeDashboard,
  StatusLabFilter,
  useAslabDashboard,
} from '@/hooks/use-aslab-dashboard';
import type { Laboratorium, SesiPraktikum } from '@/types';

const PERIODE_OPSI: readonly { key: PeriodeDashboard; label: string }[] = [
  { key: 'hari', label: 'Hari' },
  { key: 'minggu', label: 'Minggu' },
  { key: 'bulan', label: 'Bulan' },
];

const STATUS_FILTER_OPSI: readonly { key: StatusLabFilter; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'berlangsung', label: 'Berlangsung' },
  { key: 'terjadwal', label: 'Terjadwal' },
  { key: 'selesai', label: 'Selesai' },
  { key: 'kosong', label: 'Kosong' },
];

const PERIODE_CAPTION_JADWAL: Record<PeriodeDashboard, string> = {
  hari: 'Menampilkan jadwal hari ini',
  minggu: 'Menampilkan jadwal 7 hari ke depan',
  bulan: 'Menampilkan jadwal bulan ini',
};

const PERIODE_CAPTION_RIWAYAT: Record<PeriodeDashboard, string> = {
  hari: 'Menampilkan kegiatan selesai hari ini',
  minggu: 'Menampilkan kegiatan selesai 7 hari terakhir',
  bulan: 'Menampilkan kegiatan selesai bulan ini',
};

const SEARCH_PLACEHOLDER: Record<DashboardTab, string> = {
  ruangan: 'Cari ruangan, lokasi, atau kelas aktif...',
  jadwal: 'Cari kelas, topik, ruangan, atau asprak...',
  riwayat: 'Cari kelas, topik, ruangan, atau asprak...',
};

export default function AslabDashboardScreen() {
  const {
    loading,
    error,
    retry,
    periode,
    setPeriode,
    activeTab,
    setActiveTab,
    statusLabFilter,
    setStatusLabFilter,
    kataKunci,
    setKataKunci,
    laboratoriumList,
    totalLab,
    totalKelas,
    totalPraktikan,
    berlangsungLabCount,
    statusLabList,
    filteredStatusLabList,
    jadwalAktif,
    filteredJadwalAktif,
    riwayatKegiatan,
    filteredRiwayatKegiatan,
    hasMoreArsipSesi,
    loadingArsipSesi,
    handleMuatArsipSesi,
    archiveError,
    statusLabPagination,
    jadwalPagination,
    riwayatKegiatanPagination,
  } = useAslabDashboard();

  if (loading) return <LoadingState pesan="Memuat dashboard praktikum..." />;
  if (error) return <ErrorState pesan={error} onRetry={retry} />;

  const labMap = new Map(laboratoriumList.map((l) => [l.id, l]));

  const tabs: readonly { key: DashboardTab; label: string; count: number }[] = [
    { key: 'ruangan', label: 'Ruangan', count: statusLabList.length },
    { key: 'jadwal', label: 'Jadwal', count: jadwalAktif.length },
    { key: 'riwayat', label: 'Riwayat', count: riwayatKegiatan.length },
  ];

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <DashboardHeroCard
        totalKelas={totalKelas}
        totalLab={totalLab}
        totalPraktikan={totalPraktikan}
        berlangsungLabCount={berlangsungLabCount}
      />

      <View style={styles.tabTrack}>
        {tabs.map((tab) => {
          const aktif = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={({ pressed }) => [
                styles.tabBtn,
                aktif && styles.tabBtnAktif,
                pressed && styles.pressed,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: aktif }}
            >
              <Text
                style={[styles.tabLabel, aktif && styles.tabLabelAktif]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
              <View
                style={[
                  styles.tabCountBadge,
                  aktif && styles.tabCountBadgeAktif,
                ]}
              >
                <Text
                  style={[
                    styles.tabCountText,
                    aktif && styles.tabCountTextAktif,
                  ]}
                >
                  {tab.count}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.searchBox}>
        <SearchIcon size={15} />
        <TextInput
          style={styles.searchInput}
          placeholder={SEARCH_PLACEHOLDER[activeTab]}
          placeholderTextColor="#8C9786"
          value={kataKunci}
          onChangeText={setKataKunci}
        />
        {kataKunci ? (
          <Pressable
            onPress={() => setKataKunci('')}
            style={styles.clearBtn}
            accessibilityRole="button"
            accessibilityLabel="Bersihkan pencarian"
          >
            <Text style={styles.clearBtnText}>Reset</Text>
          </Pressable>
        ) : null}
      </View>

      {archiveError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{archiveError}</Text>
        </View>
      ) : null}

      {activeTab === 'ruangan' ? (
        <View style={styles.tabSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipRow}
          >
            {STATUS_FILTER_OPSI.map((opsi) => {
              const aktif = statusLabFilter === opsi.key;
              return (
                <Pressable
                  key={opsi.key}
                  onPress={() => setStatusLabFilter(opsi.key)}
                  style={({ pressed }) => [
                    styles.filterChip,
                    aktif && styles.filterChipAktif,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: aktif }}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      aktif && styles.filterChipTextAktif,
                    ]}
                  >
                    {opsi.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {filteredStatusLabList.length === 0 ? (
            <EmptyState
              variant="schedule"
              judul={
                statusLabList.length === 0
                  ? 'Belum Ada Ruangan Lab'
                  : 'Tidak Ada Ruangan Cocok'
              }
              deskripsi={
                statusLabList.length === 0
                  ? 'Tambahkan ruangan di menu Ruangan Lab untuk memantau aktivitas.'
                  : 'Coba ubah kata kunci atau filter status ruangan di atas.'
              }
            />
          ) : (
            <View style={styles.cardList}>
              {statusLabPagination.itemsHalaman.map((item) => (
                <RuanganStatusCard key={item.lab.id} item={item} />
              ))}
              <PaginationControls
                halaman={statusLabPagination.halaman}
                totalHalaman={statusLabPagination.totalHalaman}
                totalItem={statusLabPagination.totalItem}
                labelItem="ruangan"
                onSebelumnya={statusLabPagination.sebelumnya}
                onBerikutnya={statusLabPagination.berikutnya}
                onKeHalaman={statusLabPagination.keHalaman}
              />
            </View>
          )}
        </View>
      ) : null}

      {activeTab === 'jadwal' ? (
        <SesiTabSection
          periode={periode}
          onSelectPeriode={setPeriode}
          caption={PERIODE_CAPTION_JADWAL[periode]}
          items={filteredJadwalAktif}
          pagination={jadwalPagination}
          labMap={labMap}
          emptyTitle="Tidak Ada Jadwal Aktif"
          emptyDescription="Belum ada jadwal berlangsung atau akan datang yang cocok dengan filter."
          labelItem="jadwal"
        />
      ) : null}

      {activeTab === 'riwayat' ? (
        <SesiTabSection
          periode={periode}
          onSelectPeriode={setPeriode}
          caption={PERIODE_CAPTION_RIWAYAT[periode]}
          items={filteredRiwayatKegiatan}
          pagination={riwayatKegiatanPagination}
          labMap={labMap}
          emptyTitle="Belum Ada Riwayat Selesai"
          emptyDescription="Belum ada kegiatan selesai pada rentang ini. Anda dapat memuat arsip sesi lama di bawah bila tersedia."
          labelItem="kegiatan"
          footerSlot={
            hasMoreArsipSesi ? (
              <Pressable
                style={styles.loadArchiveBtn}
                onPress={handleMuatArsipSesi}
                disabled={loadingArsipSesi}
              >
                {loadingArsipSesi ? (
                  <ActivityIndicator size="small" color="#263B29" />
                ) : (
                  <Text style={styles.loadArchiveText}>
                    Muat Arsip Sesi Lebih Lama
                  </Text>
                )}
              </Pressable>
            ) : null
          }
        />
      ) : null}
    </ScrollView>
  );
}

interface SesiTabSectionProps {
  periode: PeriodeDashboard;
  onSelectPeriode: (next: PeriodeDashboard) => void;
  caption: string;
  items: readonly SesiPraktikum[];
  pagination: UsePaginationResult<SesiPraktikum>;
  labMap: Map<string, Laboratorium>;
  emptyTitle: string;
  emptyDescription: string;
  labelItem: string;
  footerSlot?: React.ReactNode;
}

function SesiTabSection({
  periode,
  onSelectPeriode,
  caption,
  items,
  pagination,
  labMap,
  emptyTitle,
  emptyDescription,
  labelItem,
  footerSlot,
}: SesiTabSectionProps) {
  return (
    <View style={styles.tabSection}>
      <PeriodeFilterBar
        periode={periode}
        onSelect={onSelectPeriode}
        caption={caption}
      />

      {items.length === 0 ? (
        <EmptyState
          variant="schedule"
          judul={emptyTitle}
          deskripsi={emptyDescription}
        />
      ) : (
        <View style={styles.cardList}>
          {pagination.itemsHalaman.map((sesi) => (
            <DashboardSesiCard
              key={sesi.id}
              sesi={sesi}
              lokasiLab={labMap.get(sesi.labId)?.lokasi}
            />
          ))}
          <PaginationControls
            halaman={pagination.halaman}
            totalHalaman={pagination.totalHalaman}
            totalItem={pagination.totalItem}
            labelItem={labelItem}
            onSebelumnya={pagination.sebelumnya}
            onBerikutnya={pagination.berikutnya}
            onKeHalaman={pagination.keHalaman}
          />
        </View>
      )}
      {footerSlot}
    </View>
  );
}

function PeriodeFilterBar({
  periode,
  onSelect,
  caption,
}: {
  periode: PeriodeDashboard;
  onSelect: (next: PeriodeDashboard) => void;
  caption: string;
}) {
  return (
    <View style={styles.periodeWrapper}>
      <View style={styles.periodeBar}>
        {PERIODE_OPSI.map((opsi) => {
          const aktif = periode === opsi.key;
          return (
            <Pressable
              key={opsi.key}
              onPress={() => onSelect(opsi.key)}
              style={({ pressed }) => [
                styles.periodeBtn,
                aktif && styles.periodeBtnAktif,
                pressed && styles.pressed,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: aktif }}
            >
              <Text
                style={[styles.periodeText, aktif && styles.periodeTextAktif]}
              >
                {opsi.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.periodeCaption}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#FDFBF7',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 36,
  },
  tabTrack: {
    flexDirection: 'row',
    backgroundColor: '#EAE8E1',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 11,
  },
  tabBtnAktif: {
    backgroundColor: '#263B29',
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5A6B5A',
  },
  tabLabelAktif: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  tabCountBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#DDD9CE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountBadgeAktif: {
    backgroundColor: 'rgba(200, 215, 184, 0.25)',
  },
  tabCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3E543E',
    fontVariant: ['tabular-nums'],
  },
  tabCountTextAktif: {
    color: '#E5EAD7',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2EBE0',
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    height: 42,
    fontSize: 13,
    color: '#1C281C',
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#EEF2EC',
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#344E38',
  },
  errorBanner: {
    backgroundColor: '#F4DFDA',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9E3B2B',
  },
  tabSection: {
    gap: 12,
  },
  filterChipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EBE0',
  },
  filterChipAktif: {
    backgroundColor: '#344E38',
    borderColor: '#344E38',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475A47',
  },
  filterChipTextAktif: {
    color: '#FFFFFF',
  },
  periodeWrapper: {
    gap: 6,
  },
  periodeBar: {
    flexDirection: 'row',
    backgroundColor: '#EAE8E1',
    borderRadius: 12,
    padding: 3,
  },
  periodeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
  },
  periodeBtnAktif: {
    backgroundColor: '#344E38',
  },
  periodeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A6B5A',
  },
  periodeTextAktif: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  periodeCaption: {
    fontSize: 11,
    fontWeight: '500',
    color: '#6E7A6A',
    paddingHorizontal: 2,
  },
  cardList: {
    gap: 10,
  },
  loadArchiveBtn: {
    alignSelf: 'center',
    backgroundColor: '#EEF2EC',
    borderWidth: 1,
    borderColor: '#D0DCCF',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginTop: 4,
  },
  loadArchiveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#263B29',
  },
  pressed: {
    opacity: 0.85,
  },
});
