import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DashboardKeuanganCard } from '@/components/aslab/dashboard-keuangan-card';
import { DropdownSelect, type OpsiDropdown } from '@/components/dropdown-select';
import { ErrorState } from '@/components/error-state';
import { SearchIcon } from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import { PaginationControls } from '@/components/pagination-controls';
import {
  PeriodeDashboard,
  StatusKeuanganFilter,
  useAslabDashboard,
} from '@/hooks/use-aslab-dashboard';

const PERIODE_OPSI: readonly { key: PeriodeDashboard; label: string }[] = [
  { key: 'hari', label: 'Hari' },
  { key: 'minggu', label: 'Minggu' },
  { key: 'bulan', label: 'Bulan' },
];

const STATUS_KEUANGAN_OPSI: readonly {
  key: StatusKeuanganFilter;
  label: string;
}[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'success', label: 'Lunas' },
  { key: 'pending', label: 'Pending' },
  { key: 'belum_bayar', label: 'Belum Bayar' },
  { key: 'failed', label: 'Gagal' },
];

export default function AslabKeuanganScreen() {
  const {
    loading,
    error,
    retry,
    periode,
    setPeriode,
    kelasIdFilter,
    setKelasIdFilter,
    statusKeuanganFilter,
    setStatusKeuanganFilter,
    kataKunciKeuangan,
    setKataKunciKeuangan,
    kelasList,
    totalDendaTerkumpul,
    totalTagihanBelumLunas,
    jumlahTagihanBelumLunas,
    filteredRiwayatKeuangan,
    hasMoreKeuangan,
    loadingKeuangan,
    handleMuatKeuanganLama,
    archiveError,
    keuanganPagination,
  } = useAslabDashboard();

  const kelasOpsi: OpsiDropdown[] = useMemo(
    () => [
      { value: '', label: 'Semua Kelas' },
      ...kelasList.map((k) => ({ value: k.id, label: k.nama })),
    ],
    [kelasList]
  );

  if (loading) return <LoadingState pesan="Memuat rekap keuangan..." />;
  if (error) return <ErrorState pesan={error} onRetry={retry} />;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.periodeBar}>
        {PERIODE_OPSI.map((opsi) => {
          const aktif = periode === opsi.key;
          return (
            <Pressable
              key={opsi.key}
              onPress={() => setPeriode(opsi.key)}
              style={[styles.periodeBtn, aktif && styles.periodeBtnAktif]}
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

      {kelasList.length > 0 ? (
        <View style={styles.dropdownWrap}>
          <DropdownSelect
            label=""
            placeholder="Semua Kelas"
            searchable
            searchPlaceholder="Cari nama kelas..."
            opsi={kelasOpsi}
            value={kelasIdFilter ?? ''}
            onChange={(val) => setKelasIdFilter(val || null)}
          />
        </View>
      ) : null}

      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, styles.summaryAccent]}>
          <Text style={styles.summaryLabel}>Denda Terkumpul</Text>
          <Text style={styles.summaryMoney}>
            Rp {totalDendaTerkumpul.toLocaleString('id-ID')}
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>
            Belum Dibayar ({jumlahTagihanBelumLunas})
          </Text>
          <Text style={styles.summaryWarn}>
            Rp {totalTagihanBelumLunas.toLocaleString('id-ID')}
          </Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <SearchIcon size={15} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari nama praktikan, NIM, atau kelas..."
          placeholderTextColor="#8C9786"
          value={kataKunciKeuangan}
          onChangeText={setKataKunciKeuangan}
        />
        {kataKunciKeuangan ? (
          <Pressable
            onPress={() => setKataKunciKeuangan('')}
            style={styles.clearBtn}
          >
            <Text style={styles.clearBtnText}>Reset</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {STATUS_KEUANGAN_OPSI.map((opsi) => {
          const aktif = statusKeuanganFilter === opsi.key;
          return (
            <Pressable
              key={opsi.key}
              onPress={() => setStatusKeuanganFilter(opsi.key)}
              style={[styles.chip, aktif && styles.chipAktif]}
            >
              <Text style={[styles.chipText, aktif && styles.chipTextAktif]}>
                {opsi.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {archiveError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{archiveError}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>
        Riwayat Keuangan Denda ({filteredRiwayatKeuangan.length})
      </Text>
      {filteredRiwayatKeuangan.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Belum ada transaksi atau tagihan denda yang cocok pada filter ini.
          </Text>
        </View>
      ) : (
        <View style={styles.sectionList}>
          {keuanganPagination.itemsHalaman.map((item) => (
            <DashboardKeuanganCard key={item.id} item={item} />
          ))}
          <PaginationControls
            halaman={keuanganPagination.halaman}
            totalHalaman={keuanganPagination.totalHalaman}
            totalItem={keuanganPagination.totalItem}
            labelItem="transaksi"
            onSebelumnya={keuanganPagination.sebelumnya}
            onBerikutnya={keuanganPagination.berikutnya}
            onKeHalaman={keuanganPagination.keHalaman}
          />
          {hasMoreKeuangan ? (
            <Pressable
              style={styles.loadArchiveBtn}
              onPress={handleMuatKeuanganLama}
              disabled={loadingKeuangan}
            >
              {loadingKeuangan ? (
                <ActivityIndicator size="small" color="#263B29" />
              ) : (
                <Text style={styles.loadArchiveText}>
                  Muat Transaksi Lebih Lama
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#FDFBF7' },
  scrollContent: { padding: 18, paddingBottom: 36 },
  periodeBar: {
    flexDirection: 'row',
    backgroundColor: '#EAE8E1',
    borderRadius: 12,
    padding: 3,
    marginBottom: 12,
  },
  periodeBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  periodeBtnAktif: { backgroundColor: '#2D3E2D' },
  periodeText: { fontSize: 13, fontWeight: '600', color: '#5A6B5A' },
  periodeTextAktif: { color: '#FFFFFF', fontWeight: '700' },
  dropdownWrap: { marginBottom: 12 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 14,
    gap: 4,
  },
  summaryAccent: { backgroundColor: '#F3F6EE', borderColor: '#C8D7B8' },
  summaryLabel: { fontSize: 11, fontWeight: '600', color: '#5A6B5A' },
  summaryMoney: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2D3E2D',
    fontVariant: ['tabular-nums'],
  },
  summaryWarn: {
    fontSize: 16,
    fontWeight: '700',
    color: '#9E3B2B',
    fontVariant: ['tabular-nums'],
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
    marginBottom: 10,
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
  filterRow: { gap: 8, marginBottom: 14 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E0D5',
    backgroundColor: '#FFFFFF',
  },
  chipAktif: { backgroundColor: '#2D3E2D', borderColor: '#2D3E2D' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#3E543E' },
  chipTextAktif: { color: '#FFFFFF' },
  errorBanner: {
    backgroundColor: '#F4DFDA',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  errorText: { fontSize: 12, fontWeight: '600', color: '#9E3B2B' },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2E3E2E',
    marginBottom: 10,
  },
  sectionList: { gap: 10 },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 16,
  },
  emptyText: { fontSize: 12, color: '#5A6B5A', textAlign: 'center' },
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
});
