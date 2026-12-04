import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DashboardKeuanganCard } from '@/components/aslab/dashboard-keuangan-card';
import { ErrorState } from '@/components/error-state';
import { LoadingState } from '@/components/loading-state';
import { PaginationControls } from '@/components/pagination-controls';
import {
  PeriodeDashboard,
  useAslabDashboard,
} from '@/hooks/use-aslab-dashboard';

const PERIODE_OPSI: readonly { key: PeriodeDashboard; label: string }[] = [
  { key: 'hari', label: 'Hari' },
  { key: 'minggu', label: 'Minggu' },
  { key: 'bulan', label: 'Bulan' },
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
    kelasList,
    totalDendaTerkumpul,
    totalTagihanBelumLunas,
    jumlahTagihanBelumLunas,
    riwayatKeuangan,
    keuanganPagination,
  } = useAslabDashboard();

  if (loading) return <LoadingState pesan="Memuat rekap keuangan..." />;
  if (error) return <ErrorState pesan={error} onRetry={retry} />;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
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
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setKelasIdFilter(null)}
            style={[styles.chip, !kelasIdFilter && styles.chipAktif]}
          >
            <Text
              style={[styles.chipText, !kelasIdFilter && styles.chipTextAktif]}
            >
              Semua Kelas
            </Text>
          </Pressable>
          {kelasList.map((k) => {
            const aktif = kelasIdFilter === k.id;
            return (
              <Pressable
                key={k.id}
                onPress={() => setKelasIdFilter(aktif ? null : k.id)}
                style={[styles.chip, aktif && styles.chipAktif]}
              >
                <Text
                  style={[styles.chipText, aktif && styles.chipTextAktif]}
                >
                  {k.nama}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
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

      <Text style={styles.sectionTitle}>
        Riwayat Keuangan Denda ({riwayatKeuangan.length})
      </Text>
      {riwayatKeuangan.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Belum ada transaksi atau tagihan denda pada rentang ini.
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
          />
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
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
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
});
