/**
 * @file riwayat-bayar-tab.tsx
 * @description Sub-tab "Riwayat Bayar" pada Riwayat Praktikan (FR-56, SRS-73).
 * Data berasal dari koleksi `pembayaran` sehingga tetap ada setelah aplikasi dibuka ulang.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { PaginationControls, usePagination } from '@/components/pagination-controls';
import { TransaksiPembayaran } from '@/types';
import { formatDateIndo } from '@/utils';

import { formatRupiah, formatWaktu, GAYA_STATUS_PEMBAYARAN } from './format';

export interface RiwayatBayarTabProps {
  pembayaranList: TransaksiPembayaran[];
}

export function RiwayatBayarTab({ pembayaranList }: RiwayatBayarTabProps) {
  const pagination = usePagination(pembayaranList);

  if (pembayaranList.length === 0) {
    return (
      <EmptyState
        variant="attendance"
        judul="Belum Ada Transaksi"
        deskripsi="Riwayat pembayaran denda akan tampil di sini setelah Anda menekan Bayar Sekarang."
      />
    );
  }

  return (
    <View>
      {pagination.itemsHalaman.map((trx) => {
        const gaya = GAYA_STATUS_PEMBAYARAN[trx.status];
        return (
          <View key={trx.id} style={styles.kartu}>
            <View style={styles.header}>
              <Text style={styles.judul} numberOfLines={2}>
                {trx.sesiLabel || 'Denda keterlambatan'}
              </Text>
              <View style={[styles.badge, { backgroundColor: gaya.bg }]}>
                <Text style={[styles.badgeText, { color: gaya.text }]}>{gaya.label}</Text>
              </View>
            </View>
            <Text style={styles.nominal}>{formatRupiah(trx.nominal)}</Text>
            <Baris label="Tanggal tagihan" nilai={trx.tanggalTagihan ? formatDateIndo(trx.tanggalTagihan) : '-'} />
            <Baris label="Waktu transaksi" nilai={formatWaktu(trx.waktuTransaksi ?? trx.diperbaruiPada)} />
            <Baris label="Metode" nilai={trx.metodePembayaran || '-'} />
            <Baris label="Order ID" nilai={trx.orderId} kecil />
          </View>
        );
      })}

      <PaginationControls
        halaman={pagination.halaman}
        totalHalaman={pagination.totalHalaman}
        totalItem={pagination.totalItem}
        labelItem="transaksi"
        onSebelumnya={pagination.sebelumnya}
        onBerikutnya={pagination.berikutnya}
      />
    </View>
  );
}

function Baris({ label, nilai, kecil }: { label: string; nilai: string; kecil?: boolean }) {
  return (
    <View style={styles.baris}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.nilai, kecil && styles.nilaiKecil]} numberOfLines={1}>
        {nilai}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 17,
    fontWeight: '700',
    color: '#1C281C',
    marginTop: 6,
    marginBottom: 6,
    fontVariant: ['tabular-nums'],
  },
  baris: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 3,
  },
  label: {
    fontSize: 12,
    color: '#5A6B5A',
  },
  nilai: {
    flexShrink: 1,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '600',
    color: '#1C281C',
  },
  nilaiKecil: {
    fontSize: 11,
    fontWeight: '400',
    color: '#6B7280',
  },
});
