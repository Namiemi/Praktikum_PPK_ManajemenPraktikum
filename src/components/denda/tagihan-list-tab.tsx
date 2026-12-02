/**
 * @file tagihan-list-tab.tsx
 * @description Sub-tab "Tagihan & Denda" pada Riwayat Praktikan (FR-55, SRS-68, SRS-74).
 * Menampilkan seluruh tagihan milik praktikan beserta aksi pembayaran Midtrans Snap.
 */

import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ConfirmModal } from '@/components/confirm-modal';
import { EmptyState } from '@/components/empty-state';
import { PaginationControls, usePagination } from '@/components/pagination-controls';
import { AksiPembayaran, usePembayaranDenda } from '@/hooks/use-pembayaran-denda';
import { StatusTagihan, TagihanDenda } from '@/types';
import { formatDateIndo } from '@/utils';

import { formatRupiah, formatWaktu, GAYA_STATUS_TAGIHAN } from './format';

const URUTAN_STATUS: Record<StatusTagihan, number> = {
  belum_bayar: 0,
  gagal: 1,
  pending: 2,
  lunas: 3,
};

export interface TagihanListTabProps {
  tagihanList: TagihanDenda[];
}

export function TagihanListTab({ tagihanList }: TagihanListTabProps) {
  const { proses, pesan, tutupPesan, bayar, lanjutkan, cekStatus, batalkanDanBuatUlang } =
    usePembayaranDenda();
  const [konfirmasiBatal, setKonfirmasiBatal] = useState<TagihanDenda | null>(null);

  // Tagihan yang perlu ditindaklanjuti tampil paling atas, lalu yang terbaru.
  const terurut = [...tagihanList].sort(
    (a, b) =>
      URUTAN_STATUS[a.status] - URUTAN_STATUS[b.status] ||
      (b.dibuatPada?.getTime() ?? 0) - (a.dibuatPada?.getTime() ?? 0)
  );
  const pagination = usePagination(terurut);

  const belumLunas = tagihanList.filter((t) => t.status !== 'lunas');
  const totalBelumLunas = belumLunas.reduce((jumlah, t) => jumlah + t.nominal, 0);

  if (tagihanList.length === 0) {
    return (
      <EmptyState
        variant="attendance"
        judul="Tidak Ada Tagihan"
        deskripsi="Anda belum memiliki denda keterlambatan. Pertahankan presensi tepat waktu."
      />
    );
  }

  return (
    <View>
      <View style={styles.ringkasan}>
        <Text style={styles.ringkasanJudul}>
          {belumLunas.length > 0
            ? `${belumLunas.length} tagihan belum lunas`
            : 'Semua tagihan sudah lunas'}
        </Text>
        {belumLunas.length > 0 ? (
          <Text style={styles.ringkasanTotal}>Total {formatRupiah(totalBelumLunas)}</Text>
        ) : null}
        <Text style={styles.ringkasanCatatan}>
          Status lunas diperbarui otomatis setelah pembayaran diverifikasi Midtrans.
          Membayar denda tidak mengubah status kehadiran (tetap Terlambat).
        </Text>
      </View>

      {pagination.itemsHalaman.map((tagihan) => {
        const gaya = GAYA_STATUS_TAGIHAN[tagihan.status];
        const sibuk = proses?.tagihanId === tagihan.id;
        const terkunci = proses !== null;
        const pesanIni = pesan?.tagihanId === tagihan.id ? pesan : null;

        const tombol = (aksi: AksiPembayaran, label: string, onPress: () => void, utama = false) => (
          <Pressable
            key={aksi}
            style={({ pressed }) => [
              styles.tombol,
              utama ? styles.tombolUtama : styles.tombolSekunder,
              terkunci && !sibuk && styles.tombolNonaktif,
              pressed && styles.pressed,
            ]}
            onPress={onPress}
            disabled={terkunci}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${tagihan.sesiLabel}`}
            accessibilityState={{ disabled: terkunci, busy: sibuk && proses?.aksi === aksi }}
          >
            {sibuk && proses?.aksi === aksi ? (
              <ActivityIndicator size="small" color={utama ? '#FFFFFF' : '#2D3E2D'} />
            ) : (
              <Text style={utama ? styles.teksTombolUtama : styles.teksTombolSekunder}>
                {label}
              </Text>
            )}
          </Pressable>
        );

        return (
          <View key={tagihan.id} style={styles.kartu}>
            <View style={styles.header}>
              <Text style={styles.judul} numberOfLines={2}>
                {tagihan.sesiLabel}
              </Text>
              <View style={[styles.badge, { backgroundColor: gaya.bg }]}>
                <Text style={[styles.badgeText, { color: gaya.text }]}>{gaya.label}</Text>
              </View>
            </View>

            <Text style={styles.nominal}>{formatRupiah(tagihan.nominal)}</Text>
            <Text style={styles.meta}>
              Terlambat {tagihan.menitTerlambat} menit
              {tagihan.tanggalTagihan ? ` · Tagihan ${formatDateIndo(tagihan.tanggalTagihan)}` : ''}
            </Text>
            {tagihan.status === 'lunas' && tagihan.dibayarPada ? (
              <Text style={styles.meta}>Dibayar {formatWaktu(tagihan.dibayarPada)}</Text>
            ) : null}

            {pesanIni ? (
              <Pressable
                onPress={tutupPesan}
                style={[styles.pesan, styles[`pesan_${pesanIni.nada}`]]}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
              >
                <Text style={styles.pesanTeks}>{pesanIni.teks}</Text>
              </Pressable>
            ) : null}

            {tagihan.status === 'belum_bayar' || tagihan.status === 'gagal' ? (
              <View style={styles.aksiRow}>
                {tombol(
                  'bayar',
                  tagihan.status === 'gagal' ? 'Bayar Ulang' : 'Bayar Sekarang',
                  () => bayar(tagihan),
                  true
                )}
              </View>
            ) : null}

            {tagihan.status === 'pending' ? (
              <View style={styles.aksiRow}>
                {tombol('lanjutkan', 'Lanjutkan Pembayaran', () => lanjutkan(tagihan), true)}
                {tombol('cek', 'Cek Status', () => cekStatus(tagihan))}
                {tombol('batalkan', 'Batalkan & Buat Ulang', () => setKonfirmasiBatal(tagihan))}
              </View>
            ) : null}
          </View>
        );
      })}

      <PaginationControls
        halaman={pagination.halaman}
        totalHalaman={pagination.totalHalaman}
        totalItem={pagination.totalItem}
        labelItem="tagihan"
        onSebelumnya={pagination.sebelumnya}
        onBerikutnya={pagination.berikutnya}
      />

      <ConfirmModal
        visible={konfirmasiBatal !== null}
        title="Batalkan Transaksi?"
        message="Transaksi yang sedang berjalan akan dibatalkan, lalu transaksi baru dibuat. Jangan lanjutkan pembayaran lama setelah ini."
        confirmText="Ya, Buat Ulang"
        cancelText="Kembali"
        variant="danger"
        onCancel={() => setKonfirmasiBatal(null)}
        onConfirm={() => {
          const target = konfirmasiBatal;
          setKonfirmasiBatal(null);
          if (target) void batalkanDanBuatUlang(target);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ringkasan: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 14,
    marginBottom: 12,
  },
  ringkasanJudul: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C281C',
  },
  ringkasanTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#B3261E',
    marginTop: 4,
  },
  ringkasanCatatan: {
    fontSize: 12,
    lineHeight: 17,
    color: '#5A6B5A',
    marginTop: 6,
  },
  kartu: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 14,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  judul: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#1C281C',
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  nominal: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1C281C',
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  meta: {
    fontSize: 12,
    color: '#5A6B5A',
    marginTop: 2,
  },
  pesan: {
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  pesan_info: {
    backgroundColor: '#F2F3F5',
  },
  pesan_sukses: {
    backgroundColor: '#E4F2E4',
  },
  pesan_bahaya: {
    backgroundColor: '#FDECEA',
  },
  pesanTeks: {
    fontSize: 12,
    lineHeight: 17,
    color: '#1C281C',
  },
  aksiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tombol: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tombolUtama: {
    backgroundColor: '#2D3E2D',
  },
  tombolSekunder: {
    backgroundColor: '#F5F2EB',
    borderWidth: 1,
    borderColor: '#D5E0D5',
  },
  tombolNonaktif: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
  teksTombolUtama: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  teksTombolSekunder: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2D3E2D',
  },
});
