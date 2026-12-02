/**
 * @file use-notifikasi.ts
 * @description Sisi penerima notifikasi kegiatan praktikum (FR-31, FR-40, FR-57, SRS-44 s.d. SRS-48, SRS-72).
 *
 * Saat pengguna login hook ini: meminta izin notifikasi, menyiapkan channel,
 * menyimpan token FCM ke `users/{uid}`, lalu mendengarkan koleksi `notifikasi`
 * dan menampilkan notifikasi lokal untuk dokumen BARU saja. Semua kegagalan
 * ditangani agar aplikasi tidak crash (izin ditolak, koneksi putus, rules menolak).
 *
 * Notifikasi denda & pembayaran (`TAGIHAN_DENDA_BARU`, `PEMBAYARAN_BERHASIL`,
 * `PEMBAYARAN_GAGAL`) termasuk yang ditulis backend webhook, dan saat ditekan membuka
 * sub-tab Riwayat yang sesuai.
 */

import { EventType } from '@notifee/react-native';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/context/auth-context';
import {
    ambilTokenFCM,
    buatSaluranNotifikasi,
    langgananNotifikasi,
    langgananRefreshTokenFCM,
    pasangPenerimaNotifeeForeground,
    requestIzinNotifikasi,
    simpanTokenFCM,
    tampilkanNotifikasiLokal,
} from '@/services';
import { TipeNotifikasi } from '@/types';

/** Judul cadangan bila dokumen notifikasi tidak membawa judul. */
const JUDUL_DEFAULT: Partial<Record<TipeNotifikasi, string>> = {
  TAGIHAN_DENDA_BARU: 'Tagihan denda baru',
  PEMBAYARAN_BERHASIL: 'Pembayaran berhasil',
  PEMBAYARAN_GAGAL: 'Pembayaran perlu ditindaklanjuti',
};

/** Membuka layar yang relevan saat notifikasi ditekan. */
function bukaTujuanNotifikasi(data?: Record<string, unknown>) {
  const tipe = data?.tipe;
  if (tipe === 'TAGIHAN_DENDA_BARU' || tipe === 'PEMBAYARAN_GAGAL') {
    router.push({ pathname: '/praktikan/riwayat', params: { tab: 'tagihan' } });
  } else if (tipe === 'PEMBAYARAN_BERHASIL') {
    router.push({ pathname: '/praktikan/riwayat', params: { tab: 'bayar' } });
  } else if (typeof data?.sesiId === 'string' && data.sesiId) {
    router.push(`/sesi/${data.sesiId}`);
  }
}

export function useNotifikasi() {
  const { currentUser } = useAuth();
  const uid = currentUser?.id;

  useEffect(() => {
    if (!uid) return;

    let dibatalkan = false;
    let unsubNotifikasi: (() => void) | null = null;
    let unsubToken: (() => void) | null = null;

    const simpanToken = async (token: string | null) => {
      if (!token) return;
      try {
        await simpanTokenFCM(uid, token);
      } catch (err) {
        // Tidak fatal: notifikasi lokal tetap berjalan tanpa token tersimpan.
        console.warn('Gagal menyimpan token FCM:', err);
      }
    };

    const mulai = async () => {
      try {
        const izin = await requestIzinNotifikasi();
        if (dibatalkan) return;
        // Izin ditolak: tidak ada yang bisa ditampilkan. Pengguna dapat mengaktifkannya
        // lewat banner status izin perangkat (DevicePermissionBanner).
        if (!izin.granted) return;

        await buatSaluranNotifikasi();
        if (dibatalkan) return;

        await simpanToken(await ambilTokenFCM());
        if (dibatalkan) return;
        unsubToken = langgananRefreshTokenFCM((token) => {
          void simpanToken(token);
        });

        // ID yang sudah ditangani. Snapshot pertama hanya menjadi baseline sehingga
        // notifikasi lama tidak muncul ulang setiap aplikasi dibuka.
        const sudahDitangani = new Set<string>();
        let baselineSiap = false;

        unsubNotifikasi = langgananNotifikasi(
          uid,
          (daftar) => {
            if (!baselineSiap) {
              daftar.forEach((n) => sudahDitangani.add(n.id));
              baselineSiap = true;
              return;
            }

            for (const n of daftar) {
              if (sudahDitangani.has(n.id)) continue;
              // `dibuatPada` belum terisi = timestamp server belum terkonfirmasi.
              // Ditunggu snapshot berikutnya agar tidak ditampilkan dua kali.
              if (!n.dibuatPada) continue;

              sudahDitangani.add(n.id);

              const data: Record<string, string> = { tipe: n.tipe };
              if (n.sesiId) data.sesiId = n.sesiId;
              if (n.kelasId) data.kelasId = n.kelasId;
              if (n.tagihanId) data.tagihanId = n.tagihanId;
              if (n.orderId) data.orderId = n.orderId;

              const judul = n.judul || JUDUL_DEFAULT[n.tipe] || 'Manajemen Praktikum';
              tampilkanNotifikasiLokal(n.id, judul, n.pesan, data).catch(
                (err) => console.warn('Gagal menampilkan notifikasi:', err)
              );
            }
          },
          (err) => console.warn('Listener notifikasi gagal:', err)
        );
      } catch (err) {
        console.warn('Gagal menyiapkan notifikasi:', err);
      }
    };

    void mulai();

    const unsubTekan = pasangPenerimaNotifeeForeground((event) => {
      if (event.type === EventType.PRESS) {
        bukaTujuanNotifikasi(event.detail.notification?.data);
      }
    });

    return () => {
      dibatalkan = true;
      unsubNotifikasi?.();
      unsubToken?.();
      unsubTekan();
    };
  }, [uid]);
}