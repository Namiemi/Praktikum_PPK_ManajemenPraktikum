/**
 * @file use-pembayaran-denda.ts
 * @description Aksi pembayaran denda Midtrans Snap untuk praktikan (FR-55, SRS-69 s/d SRS-74):
 * bayar, lanjutkan transaksi pending, cek status, serta batalkan & buat ulang.
 *
 * Status lunas TIDAK ditentukan di sini; aplikasi hanya membuka halaman Snap dan
 * meminta backend menyinkronkan status. Perubahan tampil lewat listener Firestore
 * yang diperbarui webhook backend.
 */

import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';

import { usePraktikum } from '@/context/praktikum-context';
import { cancelPayment, createPayment, getPaymentStatus } from '@/services';
import { TagihanDenda, TransaksiPembayaran } from '@/types';

export type AksiPembayaran = 'bayar' | 'lanjutkan' | 'cek' | 'batalkan';

export interface PesanPembayaran {
  tagihanId: string;
  nada: 'info' | 'sukses' | 'bahaya';
  teks: string;
}

const PESAN_STATUS = {
  success: 'Pembayaran berhasil diverifikasi. Tagihan akan berstatus Lunas.',
  pending: 'Pembayaran belum selesai. Lanjutkan pembayaran atau cek status lagi nanti.',
  failed: 'Pembayaran gagal, kedaluwarsa, atau dibatalkan. Silakan bayar ulang.',
} as const;

function pesanError(err: unknown, cadangan: string): string {
  return err instanceof Error && err.message ? err.message : cadangan;
}

export function usePembayaranDenda() {
  const { pembayaranList } = usePraktikum();
  const [proses, setProses] = useState<{ tagihanId: string; aksi: AksiPembayaran } | null>(
    null
  );
  const [pesan, setPesan] = useState<PesanPembayaran | null>(null);

  /** Transaksi pending aktif milik tagihan, bila ada. */
  const transaksiPending = (tagihan: TagihanDenda): TransaksiPembayaran | undefined =>
    pembayaranList.find(
      (p) =>
        p.tagihanId === tagihan.id &&
        p.status === 'pending' &&
        (!tagihan.orderIdTerakhir || p.orderId === tagihan.orderIdTerakhir)
    );

  const sinkronkan = async (tagihanId: string, orderId: string) => {
    try {
      const hasil = await getPaymentStatus(orderId);
      setPesan({
        tagihanId,
        nada: hasil.status === 'success' ? 'sukses' : hasil.status === 'failed' ? 'bahaya' : 'info',
        teks: PESAN_STATUS[hasil.status],
      });
    } catch (err) {
      setPesan({
        tagihanId,
        nada: 'bahaya',
        teks: pesanError(err, 'Status pembayaran belum dapat diperiksa. Coba lagi.'),
      });
    }
  };

  const bukaSnap = async (tagihanId: string, orderId: string, url: string) => {
    await WebBrowser.openBrowserAsync(url, {
      // Halaman Snap tetap terbuka bila praktikan berpindah ke aplikasi bank/e-wallet.
      showInRecents: true,
    });
    // Browser ditutup: minta backend mencocokkan status ke Midtrans sebagai cadangan webhook.
    await sinkronkan(tagihanId, orderId);
  };

  const jalankan = async (
    tagihan: TagihanDenda,
    aksi: AksiPembayaran,
    fn: () => Promise<void>,
    cadangan: string
  ) => {
    if (proses) return;
    setProses({ tagihanId: tagihan.id, aksi });
    setPesan(null);
    try {
      await fn();
    } catch (err) {
      setPesan({ tagihanId: tagihan.id, nada: 'bahaya', teks: pesanError(err, cadangan) });
    } finally {
      setProses(null);
    }
  };

  const bayar = (tagihan: TagihanDenda) =>
    jalankan(
      tagihan,
      'bayar',
      async () => {
        const order = await createPayment(tagihan.id);
        await bukaSnap(tagihan.id, order.orderId, order.redirectUrl);
      },
      'Gagal membuat transaksi pembayaran.'
    );

  const lanjutkan = (tagihan: TagihanDenda) =>
    jalankan(
      tagihan,
      'lanjutkan',
      async () => {
        const pending = transaksiPending(tagihan);
        if (pending?.redirectUrl) {
          await bukaSnap(tagihan.id, pending.orderId, pending.redirectUrl);
          return;
        }
        // Tidak ada URL tersimpan: backend mengembalikan order pending yang masih aktif.
        const order = await createPayment(tagihan.id);
        await bukaSnap(tagihan.id, order.orderId, order.redirectUrl);
      },
      'Gagal membuka halaman pembayaran.'
    );

  const cekStatus = (tagihan: TagihanDenda) =>
    jalankan(
      tagihan,
      'cek',
      async () => {
        const orderId = transaksiPending(tagihan)?.orderId ?? tagihan.orderIdTerakhir;
        if (!orderId) {
          setPesan({ tagihanId: tagihan.id, nada: 'info', teks: 'Belum ada transaksi untuk tagihan ini.' });
          return;
        }
        await sinkronkan(tagihan.id, orderId);
      },
      'Gagal memeriksa status pembayaran.'
    );

  const batalkanDanBuatUlang = (tagihan: TagihanDenda) =>
    jalankan(
      tagihan,
      'batalkan',
      async () => {
        const orderId = transaksiPending(tagihan)?.orderId ?? tagihan.orderIdTerakhir;
        if (orderId) await cancelPayment(orderId);
        const order = await createPayment(tagihan.id);
        await bukaSnap(tagihan.id, order.orderId, order.redirectUrl);
      },
      'Gagal membatalkan transaksi lama.'
    );

  return {
    proses,
    pesan,
    tutupPesan: () => setPesan(null),
    bayar,
    lanjutkan,
    cekStatus,
    batalkanDanBuatUlang,
  };
}
