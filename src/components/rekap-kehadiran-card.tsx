import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CheckIcon,
  EmptyAttendanceIllustration,
} from '@/components/icons/praktikum-theme-icons';
import {
  PaginationControls,
  usePagination,
} from '@/components/pagination-controls';
import { Izin, Presensi, StatusSesi } from '@/types';

type BarisRekap =
  | { jenis: 'hadir'; data: Presensi }
  | { jenis: 'izin'; data: Izin };

export interface RekapKehadiranCardProps {
  daftarHadir: Presensi[];
  daftarIzin?: Izin[];
  totalPraktikan: number;
  statusSesi: StatusSesi;
}

/**
 * Kartu Rekap Kehadiran Praktikan (FR-09 & SRS-09, SRS-12, FR-23).
 * Menampilkan counter x/y, progress bar, empty state, daftar hadir dengan badge
 * Tepat Waktu / Terlambat (+X mnt), serta izin diterima sebagai "Izin (Bebas Denda)"
 * tanpa dihitung hadir (FR-52, SRS-67). Daftar dibatasi 8 baris per halaman.
 */
export function RekapKehadiranCard({
  daftarHadir,
  daftarIzin = [],
  totalPraktikan,
  statusSesi,
}: RekapKehadiranCardProps) {
  const jumlahHadir = daftarHadir.length;
  const jumlahIzin = daftarIzin.length;
  const persentase =
    totalPraktikan > 0
      ? Math.min(100, Math.round((jumlahHadir / totalPraktikan) * 100))
      : 0;
  const isSesiDitutup = statusSesi === 'DITUTUP';
  const jumlahTerlambat = daftarHadir.filter((p) => p.terlambat).length;

  const baris: BarisRekap[] = [
    ...daftarHadir.map((data) => ({ jenis: 'hadir' as const, data })),
    ...daftarIzin.map((data) => ({ jenis: 'izin' as const, data })),
  ];
  const pagination = usePagination(baris);

  return (
    <View style={styles.card}>
      {/* Counter Kehadiran: Angka Utama + Teks Sekunder sejajar baseline */}
      <View style={styles.counterRow}>
        <Text style={styles.counterPrimary}>{jumlahHadir}</Text>
        <Text style={styles.counterSecondary}>
          {' '}
          / {totalPraktikan} Praktikan Hadir
          {jumlahTerlambat > 0 ? ` • ${jumlahTerlambat} Terlambat` : ''}
          {jumlahIzin > 0 ? ` • ${jumlahIzin} Izin` : ''}
        </Text>
      </View>

      {/* Progress Bar Kehadiran */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${persentase}%` }]} />
      </View>

      {/* Daftar Hadir / Izin atau Empty State */}
      {jumlahHadir === 0 && jumlahIzin === 0 ? (
        <View style={styles.emptyContainer}>
          <EmptyAttendanceIllustration width={128} height={128} />
          <Text style={styles.emptyDescription}>
            Belum ada praktikan yang{'\n'}melakukan presensi
          </Text>
        </View>
      ) : (
        <View style={styles.listContainer}>
          {pagination.itemsHalaman.map((item, index) => {
            const terakhir = index === pagination.itemsHalaman.length - 1;
            if (item.jenis === 'izin') {
              return (
                <View
                  key={`izin-${item.data.id}`}
                  style={[styles.attendeeRow, !terakhir && styles.attendeeDivider]}
                >
                  <View style={[styles.avatarBadge, styles.avatarBadgeIzin]} />
                  <View style={styles.attendeeInfo}>
                    <Text style={styles.attendeeName}>{item.data.praktikanNama}</Text>
                    <Text style={styles.attendeeMeta}>
                      ({item.data.praktikanNim}) - Tidak hadir dengan izin
                    </Text>
                  </View>
                  <View style={styles.izinPill}>
                    <Text style={styles.izinPillText}>Izin (Bebas Denda)</Text>
                  </View>
                </View>
              );
            }

            const presensi = item.data;
            return (
              <View
                key={presensi.id}
                style={[styles.attendeeRow, !terakhir && styles.attendeeDivider]}
              >
                <View
                  style={[
                    styles.avatarBadge,
                    isSesiDitutup ? styles.avatarBadgeClosed : styles.avatarBadgeOpen,
                  ]}
                >
                  {!isSesiDitutup && <CheckIcon size={14} color="#384D32" />}
                </View>

                <View style={styles.attendeeInfo}>
                  <Text style={styles.attendeeName}>{presensi.praktikanNama}</Text>
                  <Text style={styles.attendeeMeta}>
                    ({presensi.praktikanNim}) - {presensi.waktuPresensi}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    presensi.terlambat ? styles.terlambatPill : styles.tepatPill,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      presensi.terlambat ? styles.terlambatText : styles.tepatText,
                    ]}
                  >
                    {presensi.terlambat
                      ? `Terlambat (+${presensi.menitTerlambat ?? 0} mnt)`
                      : 'Tepat Waktu'}
                  </Text>
                </View>
              </View>
            );
          })}

          <PaginationControls
            halaman={pagination.halaman}
            totalHalaman={pagination.totalHalaman}
            totalItem={pagination.totalItem}
            labelItem="praktikan"
            onSebelumnya={pagination.sebelumnya}
            onBerikutnya={pagination.berikutnya}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 8,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tepatPill: {
    backgroundColor: '#E4F2E4',
  },
  tepatText: {
    color: '#2E7D32',
  },
  terlambatPill: {
    backgroundColor: '#FAE7E4',
  },
  terlambatText: {
    color: '#B3261E',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 18,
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
    marginTop: 8,
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4A6B4A',
    borderRadius: 999,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  emptyDescription: {
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 19,
    color: '#5A6B5A',
    textAlign: 'center',
    paddingHorizontal: 16,
    marginTop: 8,
  },
  listContainer: {
    marginTop: 2,
  },
  attendeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  attendeeDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F0EFE9',
  },
  avatarBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBadgeOpen: {
    backgroundColor: '#C8D7B8',
  },
  avatarBadgeClosed: {
    backgroundColor: '#EAE4D7',
  },
  avatarBadgeIzin: {
    backgroundColor: '#E5EAD7',
  },
  attendeeInfo: {
    flex: 1,
    marginHorizontal: 12,
  },
  attendeeName: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    color: '#1C281C',
  },
  attendeeMeta: {
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
    color: '#687868',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  izinPill: {
    backgroundColor: '#E5EAD7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  izinPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: '#2D3E2D',
  },
});
