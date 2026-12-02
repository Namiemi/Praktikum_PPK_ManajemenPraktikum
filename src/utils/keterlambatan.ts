/**
 * @file keterlambatan.ts
 * @description Perhitungan keterlambatan presensi berdasarkan acuan mulai sesi dan
 * grace period laboratorium (FR-43, SRS-64).
 *
 * Modul ini sengaja tidak mengimpor Firebase agar mudah diuji dan dapat dipakai
 * di service maupun komponen tanpa ketergantungan tambahan.
 */

/** Sumber waktu yang diterima: `Date`, epoch milidetik, atau Firestore Timestamp. */
export type SumberWaktu =
  | Date
  | number
  | { toDate: () => Date }
  | null
  | undefined;

export interface HasilEvaluasiKeterlambatan {
  /** `true` bila waktu presensi melewati batas toleransi. */
  terlambat: boolean;
  /** Menit keterlambatan dibulatkan ke atas; `0` bila tepat waktu. */
  menitTerlambat: number;
  /** `max(jamMulai sesi, dibukaPada)` — dasar perhitungan toleransi. */
  acuanMulai: Date;
  /** `acuanMulai + gracePeriodMenit`. */
  batasToleransi: Date;
}

const SATU_MENIT_MS = 60 * 1000;

function keDate(waktu: SumberWaktu): Date | null {
  if (waktu === null || waktu === undefined) return null;

  let hasil: Date;
  if (waktu instanceof Date) {
    hasil = waktu;
  } else if (typeof waktu === 'number') {
    hasil = new Date(waktu);
  } else if (typeof waktu.toDate === 'function') {
    hasil = waktu.toDate();
  } else {
    return null;
  }

  return Number.isNaN(hasil.getTime()) ? null : hasil;
}

/**
 * Menggabungkan tanggal `YYYY-MM-DD` dan jam `HH:MM` menjadi `Date` lokal.
 * @throws RangeError bila format tanggal/jam tidak valid.
 */
export function gabungkanTanggalJam(tanggal: string, jam: string): Date {
  const [tahun, bulan, hari] = tanggal.trim().split('-').map(Number);
  const [jamAngka, menitAngka] = jam.trim().split(':').map(Number);

  const hasil = new Date(tahun, bulan - 1, hari, jamAngka, menitAngka, 0, 0);
  const valid =
    Number.isFinite(tahun) &&
    Number.isFinite(bulan) &&
    Number.isFinite(hari) &&
    Number.isFinite(jamAngka) &&
    Number.isFinite(menitAngka) &&
    hasil.getFullYear() === tahun &&
    hasil.getMonth() === bulan - 1 &&
    hasil.getDate() === hari &&
    hasil.getHours() === jamAngka &&
    hasil.getMinutes() === menitAngka;

  if (!valid) {
    throw new RangeError(`Tanggal/jam sesi tidak valid: ${tanggal} ${jam}.`);
  }
  return hasil;
}

/**
 * Acuan mulai sesi: `max(jadwal jamMulai, waktu sesi dibuka)`.
 * Bila `dibukaPada` kosong, acuan memakai jadwal.
 */
export function hitungAcuanMulai(
  tanggal: string,
  jamMulai: string,
  dibukaPada?: SumberWaktu
): Date {
  const jadwalMulai = gabungkanTanggalJam(tanggal, jamMulai);
  const waktuDibuka = keDate(dibukaPada);
  if (!waktuDibuka) return jadwalMulai;
  return waktuDibuka.getTime() > jadwalMulai.getTime() ? waktuDibuka : jadwalMulai;
}

/**
 * Mengevaluasi keterlambatan satu presensi.
 *
 * Aturan (SRS-64, FR-54):
 * - `acuanMulai = max(jamMulai sesi, dibukaPada)` — sesi yang dibuka terlambat
 *   tidak menghukum praktikan yang sudah hadir sesuai jadwal.
 * - `batasToleransi = acuanMulai + gracePeriodMenit`.
 * - Terlambat bila `waktuPresensi > batasToleransi` (tepat di batas = tepat waktu).
 *
 * @throws RangeError bila tanggal/jam sesi atau waktu presensi tidak valid.
 */
export function evaluasiKeterlambatan(
  waktuPresensi: SumberWaktu,
  tanggal: string,
  jamMulai: string,
  dibukaPada?: SumberWaktu,
  gracePeriodMenit: number = 0
): HasilEvaluasiKeterlambatan {
  const waktu = keDate(waktuPresensi);
  if (!waktu) {
    throw new RangeError('Waktu presensi tidak valid.');
  }

  const grace = Number.isFinite(gracePeriodMenit) ? Math.max(0, gracePeriodMenit) : 0;
  const acuanMulai = hitungAcuanMulai(tanggal, jamMulai, dibukaPada);
  const batasToleransi = new Date(acuanMulai.getTime() + grace * SATU_MENIT_MS);

  const selisihMs = waktu.getTime() - batasToleransi.getTime();
  if (selisihMs <= 0) {
    return { terlambat: false, menitTerlambat: 0, acuanMulai, batasToleransi };
  }

  return {
    terlambat: true,
    menitTerlambat: Math.ceil(selisihMs / SATU_MENIT_MS),
    acuanMulai,
    batasToleransi,
  };
}

/**
 * Mengevaluasi keterlambatan memakai snapshot `acuanMulai` & `batasToleransi`
 * yang disimpan pada dokumen `sesi` saat `bukaSesi` (FR-54, SRS-64).
 *
 * Nilai snapshot adalah sumber kebenaran yang juga divalidasi
 * `firestore.rules` (`terlambat == request.time > sesi.batasToleransi`), sehingga
 * perubahan `gracePeriodMenit` laboratorium setelah sesi dibuka tidak boleh
 * mengubah hasil presensi.
 *
 * @throws RangeError bila waktu presensi atau snapshot sesi tidak valid.
 */
export function evaluasiKeterlambatanDariSnapshot(
  waktuPresensi: SumberWaktu,
  acuanMulai: SumberWaktu,
  batasToleransi: SumberWaktu
): HasilEvaluasiKeterlambatan {
  const waktu = keDate(waktuPresensi);
  if (!waktu) {
    throw new RangeError('Waktu presensi tidak valid.');
  }

  const acuan = keDate(acuanMulai);
  const batas = keDate(batasToleransi);
  if (!acuan || !batas) {
    throw new RangeError(
      'Snapshot acuanMulai/batasToleransi sesi tidak valid.'
    );
  }

  const selisihMs = waktu.getTime() - batas.getTime();
  if (selisihMs <= 0) {
    return {
      terlambat: false,
      menitTerlambat: 0,
      acuanMulai: acuan,
      batasToleransi: batas,
    };
  }

  return {
    terlambat: true,
    menitTerlambat: Math.ceil(selisihMs / SATU_MENIT_MS),
    acuanMulai: acuan,
    batasToleransi: batas,
  };
}
