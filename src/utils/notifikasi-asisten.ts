/**
 * @file notifikasi-asisten.ts
 * @description Helper orkestrasi penulisan notifikasi kegiatan praktikum (FR-40)
 * dari aksi Asprak (`bukaSesi`, `ubahSesi`, `putuskanIzin`).
 */

import { tulisNotifikasi } from '@/services';
import { Izin, KelasAnggota, SesiInput, SesiPraktikum } from '@/types';
import { formatDateIndo } from '@/utils';

/**
 * Mengirim notifikasi `SESI_DIBUKA` kepada seluruh praktikan pada kelas sesi.
 */
export async function kirimNotifSesiDibuka(
  sesi: SesiPraktikum,
  kelasAnggotaList: readonly KelasAnggota[]
): Promise<void> {
  if (!sesi.kelasId) return;

  const penerima = kelasAnggotaList.filter(
    (anggota) => anggota.kelasId === sesi.kelasId && anggota.peran === 'praktikan'
  );
  if (penerima.length === 0) return;

  const hasil = await Promise.allSettled(
    penerima.map((anggota) =>
      tulisNotifikasi({
        tipe: 'SESI_DIBUKA',
        judul: 'Sesi Praktikum Dibuka',
        pesan: `${sesi.kelasNama} (Pertemuan ${sesi.pertemuan}) di ${sesi.labNama} telah dibuka oleh Asprak.`,
        sesiId: sesi.id,
        kelasId: sesi.kelasId,
        targetUid: anggota.userId,
      })
    )
  );

  const jumlahGagal = hasil.filter((r) => r.status === 'rejected').length;
  if (jumlahGagal > 0) {
    console.warn(`Gagal mengirim ${jumlahGagal} notifikasi SESI_DIBUKA.`);
  }
}

/**
 * Memeriksa apakah jadwal (tanggal, jam, ruangan lab, atau kelas) sesi mengalami perubahan.
 */
export function apakahJadwalSesiBerubah(
  sesiLama: SesiPraktikum,
  inputBaru: SesiInput
): boolean {
  return (
    sesiLama.tanggal.trim() !== inputBaru.tanggal.trim() ||
    sesiLama.jamMulai.trim() !== inputBaru.jamMulai.trim() ||
    sesiLama.jamSelesai.trim() !== inputBaru.jamSelesai.trim() ||
    sesiLama.labId !== inputBaru.labId ||
    sesiLama.labNama.trim() !== inputBaru.labNama.trim() ||
    sesiLama.kelasId !== inputBaru.kelasId
  );
}

/**
 * Mengirim notifikasi `JADWAL_DIUBAH` kepada praktikan pada kelas lama dan kelas baru sesi.
 */
export async function kirimNotifJadwalDiubah(
  sesiLama: SesiPraktikum,
  inputBaru: SesiInput,
  kelasAnggotaList: readonly KelasAnggota[]
): Promise<void> {
  if (!apakahJadwalSesiBerubah(sesiLama, inputBaru)) return;

  const targetKelasIds = new Set<string>([sesiLama.kelasId, inputBaru.kelasId]);
  const penerimaUids = Array.from(
    new Set(
      kelasAnggotaList
        .filter(
          (anggota) =>
            anggota.peran === 'praktikan' && targetKelasIds.has(anggota.kelasId)
        )
        .map((anggota) => anggota.userId)
    )
  );
  if (penerimaUids.length === 0) return;

  const tanggalTampil = formatDateIndo(inputBaru.tanggal.trim());
  const pesan = `${inputBaru.kelasNama} (Pertemuan ${inputBaru.pertemuan}) diperbarui: ${tanggalTampil}, ${inputBaru.jamMulai.trim()}–${inputBaru.jamSelesai.trim()} WIB di ${inputBaru.labNama.trim()}.`;

  const hasil = await Promise.allSettled(
    penerimaUids.map((uid) =>
      tulisNotifikasi({
        tipe: 'JADWAL_DIUBAH',
        judul: 'Jadwal Praktikum Diperbarui',
        pesan,
        sesiId: sesiLama.id,
        kelasId: inputBaru.kelasId,
        targetUid: uid,
      })
    )
  );

  const jumlahGagal = hasil.filter((r) => r.status === 'rejected').length;
  if (jumlahGagal > 0) {
    console.warn(`Gagal mengirim ${jumlahGagal} notifikasi JADWAL_DIUBAH.`);
  }
}

/**
 * Mengirim notifikasi `IZIN_DIPUTUSKAN` kepada praktikan pengaju izin.
 */
export async function kirimNotifIzinDiputuskan(
  izin: Izin,
  keputusan: 'diterima' | 'ditolak',
  catatan?: string
): Promise<void> {
  const statusTeks = keputusan === 'diterima' ? 'Diterima' : 'Ditolak';
  const catatanTrim = catatan?.trim();
  const tambahanCatatan = catatanTrim ? ` Catatan: ${catatanTrim}` : '';

  try {
    await tulisNotifikasi({
      tipe: 'IZIN_DIPUTUSKAN',
      judul: `Pengajuan Izin ${statusTeks}`,
      pesan: `Pengajuan izin Anda untuk ${izin.sesiLabel} telah ${statusTeks.toLowerCase()}.${tambahanCatatan}`,
      sesiId: izin.sesiId,
      kelasId: izin.kelasId,
      targetUid: izin.praktikanId,
    });
  } catch (err) {
    console.warn('Gagal mengirim notifikasi IZIN_DIPUTUSKAN:', err);
  }
}
