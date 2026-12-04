import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import {
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
} from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import { PaginationControls } from '@/components/pagination-controls';
import { StatusBadge } from '@/components/status-badge';
import {
  PeriodeDashboard,
  StatusLabItem,
  useAslabDashboard,
} from '@/hooks/use-aslab-dashboard';
import { SesiPraktikum } from '@/types';
import { formatDateIndo } from '@/utils';

const PERIODE_OPSI: readonly { key: PeriodeDashboard; label: string }[] = [
  { key: 'hari', label: 'Hari' },
  { key: 'minggu', label: 'Minggu' },
  { key: 'bulan', label: 'Bulan' },
];

const STATUS_LAB_STYLE: Record<
  StatusLabItem['status'],
  { label: string; bg: string; fg: string }
> = {
  berlangsung: { label: 'BERLANGSUNG', bg: '#C8D7B8', fg: '#1C281C' },
  terjadwal: { label: 'TERJADWAL', bg: '#E5EAD7', fg: '#2D3E2D' },
  selesai: { label: 'SELESAI', bg: '#EAE8E1', fg: '#5A6B5A' },
  kosong: { label: 'TIDAK ADA SESI', bg: '#F5F2EB', fg: '#8C9786' },
};

export default function AslabDashboardScreen() {
  const {
    loading,
    error,
    retry,
    periode,
    setPeriode,
    laboratoriumList,
    totalLab,
    totalKelas,
    totalPraktikan,
    statusLabList,
    jadwalAktif,
    riwayatKegiatan,
    jadwalPagination,
    riwayatKegiatanPagination,
  } = useAslabDashboard();

  if (loading) return <LoadingState pesan="Memuat dashboard praktikum..." />;
  if (error) return <ErrorState pesan={error} onRetry={retry} />;

  const labMap = new Map(laboratoriumList.map((l) => [l.id, l]));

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

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Kelas Aktif</Text>
          <Text style={styles.summaryValue}>{totalKelas}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Ruangan Lab</Text>
          <Text style={styles.summaryValue}>{totalLab}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Praktikan</Text>
          <Text style={styles.summaryValue}>{totalPraktikan}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>
        Status Ruangan Lab ({statusLabList.length})
      </Text>
      {statusLabList.length === 0 ? (
        <EmptyState
          variant="schedule"
          judul="Belum Ada Ruangan Lab"
          deskripsi="Tambahkan ruangan di menu Ruangan Lab untuk memantau aktivitas."
        />
      ) : (
        <View style={styles.sectionList}>
          {statusLabList.map((item) => {
            const badge = STATUS_LAB_STYLE[item.status];
            const sesiUtama =
              item.aktivitas.berlangsung[0] ?? item.aktivitas.berikutnya;
            return (
              <View key={item.lab.id} style={styles.labStatusCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.flex1}>
                    <Text style={styles.cardTitle}>{item.lab.nama}</Text>
                    <Text style={styles.cardSubtitle}>{item.lab.lokasi}</Text>
                  </View>
                  <View style={[styles.pill, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.pillText, { color: badge.fg }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>
                {sesiUtama ? (
                  <Text style={styles.sesiPreview}>
                    {sesiUtama.kelasNama} · Pertemuan {sesiUtama.pertemuan}:{' '}
                    {sesiUtama.topik} ({sesiUtama.jamMulai}–{sesiUtama.jamSelesai}{' '}
                    WIB)
                  </Text>
                ) : (
                  <Text style={styles.sesiMuted}>
                    Tidak ada sesi aktif atau terjadwal berikutnya.
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}

      <Text style={styles.sectionTitle}>
        Jadwal Berlangsung & Akan Datang ({jadwalAktif.length})
      </Text>
      {jadwalAktif.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Tidak ada jadwal berlangsung atau akan datang pada rentang ini.
          </Text>
        </View>
      ) : (
        <View style={styles.sectionList}>
          {jadwalPagination.itemsHalaman.map((sesi) => (
            <SesiRingkasCard
              key={sesi.id}
              sesi={sesi}
              lokasiLab={labMap.get(sesi.labId)?.lokasi}
            />
          ))}
          <PaginationControls
            halaman={jadwalPagination.halaman}
            totalHalaman={jadwalPagination.totalHalaman}
            totalItem={jadwalPagination.totalItem}
            labelItem="jadwal"
            onSebelumnya={jadwalPagination.sebelumnya}
            onBerikutnya={jadwalPagination.berikutnya}
          />
        </View>
      )}

      <Text style={styles.sectionTitle}>
        Riwayat Kegiatan Selesai ({riwayatKegiatan.length})
      </Text>
      {riwayatKegiatan.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Belum ada riwayat kegiatan selesai pada rentang ini.
          </Text>
        </View>
      ) : (
        <View style={styles.sectionList}>
          {riwayatKegiatanPagination.itemsHalaman.map((sesi) => (
            <SesiRingkasCard
              key={sesi.id}
              sesi={sesi}
              lokasiLab={labMap.get(sesi.labId)?.lokasi}
            />
          ))}
          <PaginationControls
            halaman={riwayatKegiatanPagination.halaman}
            totalHalaman={riwayatKegiatanPagination.totalHalaman}
            totalItem={riwayatKegiatanPagination.totalItem}
            labelItem="kegiatan"
            onSebelumnya={riwayatKegiatanPagination.sebelumnya}
            onBerikutnya={riwayatKegiatanPagination.berikutnya}
          />
        </View>
      )}
    </ScrollView>
  );
}

function SesiRingkasCard({
  sesi,
  lokasiLab,
}: {
  sesi: SesiPraktikum;
  lokasiLab?: string;
}) {
  const statusBadge =
    sesi.status === 'DIBUKA'
      ? 'dibuka'
      : sesi.status === 'DITUTUP'
        ? 'ditutup'
        : 'belum_dibuka';

  return (
    <View style={styles.sesiCard}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {sesi.kelasNama}
        </Text>
        <StatusBadge status={statusBadge} />
      </View>
      <Text style={styles.sesiTopik} numberOfLines={1}>
        Pertemuan {sesi.pertemuan}: {sesi.topik}
      </Text>
      <View style={styles.metaRow}>
        <CalendarIcon size={12} color="#5A6B5A" />
        <Text style={styles.metaText}>{formatDateIndo(sesi.tanggal)}</Text>
        <ClockIcon size={12} color="#5A6B5A" />
        <Text style={styles.metaText}>
          {sesi.jamMulai} - {sesi.jamSelesai}
        </Text>
      </View>
      <View style={styles.metaRow}>
        <MapPinIcon size={12} color="#5A6B5A" />
        <Text style={styles.metaText}>
          {sesi.labNama}
          {lokasiLab ? ` (${lokasiLab})` : ''}
        </Text>
      </View>
    </View>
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
    marginBottom: 14,
  },
  periodeBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  periodeBtnAktif: { backgroundColor: '#2D3E2D' },
  periodeText: { fontSize: 13, fontWeight: '600', color: '#5A6B5A' },
  periodeTextAktif: { color: '#FFFFFF', fontWeight: '700' },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 12,
    gap: 4,
  },
  summaryLabel: { fontSize: 11, fontWeight: '600', color: '#5A6B5A' },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C281C',
    fontVariant: ['tabular-nums'],
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2E3E2E',
    marginTop: 6,
    marginBottom: 10,
  },
  sectionList: { gap: 10, marginBottom: 16 },
  labStatusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 14,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  flex1: { flex: 1 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#1C281C' },
  cardSubtitle: { fontSize: 12, color: '#5A6B5A', marginTop: 2 },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  sesiPreview: { fontSize: 12, fontWeight: '600', color: '#344E38' },
  sesiMuted: { fontSize: 12, color: '#8C9786' },
  sesiCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 14,
    gap: 4,
  },
  sesiTopik: { fontSize: 12, fontWeight: '600', color: '#2E3E2E' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  metaText: { fontSize: 11, color: '#5A6B5A', marginRight: 6 },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 16,
    marginBottom: 16,
  },
  emptyText: { fontSize: 12, color: '#5A6B5A', textAlign: 'center' },
});
