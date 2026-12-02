/**
 * @file format.ts
 * @description Format tampilan nominal dan waktu untuk modul denda & pembayaran (FR-55, FR-56).
 */

import { StatusPembayaran, StatusTagihan } from '@/types';

export function formatRupiah(nominal: number): string {
  return `Rp ${Math.round(nominal).toLocaleString('id-ID')}`;
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** Contoh: "2 Des 2026, 14:05" */
export function formatWaktu(date?: Date | null): string {
  if (!date) return '-';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getDate()} ${BULAN[date.getMonth()]} ${date.getFullYear()}, ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export const GAYA_STATUS_TAGIHAN: Record<StatusTagihan, { label: string; bg: string; text: string }> = {
  belum_bayar: { label: 'Belum Bayar', bg: '#FAE7E4', text: '#B3261E' },
  pending: { label: 'Pending', bg: '#F7EFD8', text: '#8A6D1F' },
  lunas: { label: 'Lunas', bg: '#E4F2E4', text: '#2E7D32' },
  gagal: { label: 'Gagal', bg: '#F2F3F5', text: '#4B5563' },
};

export const GAYA_STATUS_PEMBAYARAN: Record<
  StatusPembayaran,
  { label: string; bg: string; text: string }
> = {
  pending: { label: 'Pending', bg: '#F7EFD8', text: '#8A6D1F' },
  success: { label: 'Berhasil', bg: '#E4F2E4', text: '#2E7D32' },
  failed: { label: 'Gagal', bg: '#FAE7E4', text: '#B3261E' },
};
