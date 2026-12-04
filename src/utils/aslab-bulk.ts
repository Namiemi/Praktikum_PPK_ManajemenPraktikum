/**
 * @file aslab-bulk.ts
 * @description Validasi murni dan konversi baris bulk insert Ruangan Lab,
 * Praktikan, dan Asprak untuk skema v2.
 */

import type {
  BarisBulkAnggota,
  BarisBulkImport,
  BarisBulkLaboratorium,
} from '@/services/bulk-import';
import type { Laboratorium, LaboratoriumInput, User } from '@/types';
import { validateKoordinat, validateRadiusLab } from '@/utils/validation';

export interface BarisPreview<T extends BarisBulkImport> {
  id: string;
  nomorBaris: number;
  data: T;
  accepted: boolean;
  errors: Partial<Record<keyof T | '_row', string>>;
  userCocok?: User;
}

function parseAngka(teks: string): number | null {
  const norm = teks.trim().replace(',', '.');
  if (!norm) return null;
  const num = Number(norm);
  return Number.isFinite(num) ? num : null;
}

/**
 * Memvalidasi seluruh baris bulk ruangan laboratorium terhadap rentang koordinat,
 * radius (>= 1 m), serta keunikan nama ruangan secara global.
 */
export function validasiBarisBulkLab(
  barisList: readonly BarisPreview<BarisBulkLaboratorium>[],
  labEksisting: readonly Laboratorium[]
): BarisPreview<BarisBulkLaboratorium>[] {
  const namaEksisting = new Set(
    labEksisting.map((l) => l.nama.trim().toLowerCase())
  );

  const hitunganNamaFile = new Map<string, number>();
  barisList.forEach((b) => {
    const key = b.data.nama_lab.trim().toLowerCase();
    if (key) hitunganNamaFile.set(key, (hitunganNamaFile.get(key) ?? 0) + 1);
  });

  return barisList.map((item) => {
    const d = item.data;
    const errors: Partial<Record<keyof BarisBulkLaboratorium | '_row', string>> =
      {};

    const namaTrim = d.nama_lab.trim();
    if (!namaTrim) {
      errors.nama_lab = 'Nama ruangan wajib diisi.';
    } else if (namaEksisting.has(namaTrim.toLowerCase())) {
      errors.nama_lab = `Ruangan "${namaTrim}" sudah terdaftar.`;
    } else if ((hitunganNamaFile.get(namaTrim.toLowerCase()) ?? 0) > 1) {
      errors.nama_lab = 'Nama ruangan duplikat di dalam file.';
    }

    if (!d.lokasi.trim()) errors.lokasi = 'Lokasi wajib diisi.';

    const errLat = validateKoordinat(d.latitude, 'Latitude', -90, 90);
    if (errLat) errors.latitude = errLat;

    const errLon = validateKoordinat(d.longitude, 'Longitude', -180, 180);
    if (errLon) errors.longitude = errLon;

    const errRadius = validateRadiusLab(d.radius_meter);
    if (errRadius) errors.radius_meter = errRadius;

    return { ...item, errors };
  });
}

/**
 * Mengonversi baris preview ruangan yang valid dan diterima menjadi `LaboratoriumInput[]`.
 */
export function konversiBarisLabKeInput(
  baris: readonly BarisPreview<BarisBulkLaboratorium>[]
): LaboratoriumInput[] {
  return baris
    .filter((b) => b.accepted && Object.keys(b.errors).length === 0)
    .map((b) => ({
      nama: b.data.nama_lab.trim(),
      lokasi: b.data.lokasi.trim(),
      latitude: parseAngka(b.data.latitude) ?? 0,
      longitude: parseAngka(b.data.longitude) ?? 0,
      radius: Math.max(1, Math.round(parseAngka(b.data.radius_meter) ?? 50)),
    }));
}

/**
 * Memvalidasi baris bulk Praktikan atau Asprak terhadap daftar akun Firestore.
 * Pencocokan utama berdasarkan `email`; `nama` dan `nim` ditampilkan di preview untuk verifikasi.
 */
export function validasiBarisBulkAnggota(
  barisList: readonly BarisPreview<BarisBulkAnggota>[],
  peranTarget: 'praktikan' | 'asprak',
  semuaUser: readonly User[],
  anggotaKelasEksistingIds: readonly string[]
): BarisPreview<BarisBulkAnggota>[] {
  const byEmail = new Map<string, User>();
  semuaUser.forEach((u) => {
    if (u.email) byEmail.set(u.email.trim().toLowerCase(), u);
  });

  const eksistingSet = new Set(anggotaKelasEksistingIds);
  const hasilCocok = barisList.map((item) => {
    const emailNorm = item.data.email.trim().toLowerCase();
    const user = emailNorm ? byEmail.get(emailNorm) : undefined;
    return { item, emailNorm, user };
  });

  const hitunganUid = new Map<string, number>();
  hasilCocok.forEach(({ user }) => {
    if (user) hitunganUid.set(user.id, (hitunganUid.get(user.id) ?? 0) + 1);
  });

  return hasilCocok.map(({ item, emailNorm, user }) => {
    const errors: Partial<Record<keyof BarisBulkAnggota | '_row', string>> = {};

    if (!emailNorm) {
      errors.email = 'Email wajib diisi untuk mencocokkan akun.';
      return { ...item, errors, userCocok: undefined };
    }

    if (!user) {
      errors._row =
        'Akun belum terdaftar dengan email ini. Minta pengguna registrasi terlebih dahulu.';
      return { ...item, errors, userCocok: undefined };
    }

    if (user.peran !== peranTarget) {
      errors._row = `Akun "${user.nama}" terdaftar sebagai ${user.peran}, bukan ${peranTarget}.`;
      return { ...item, errors, userCocok: user };
    }

    if (eksistingSet.has(user.id)) {
      errors._row = `${user.nama} sudah terdaftar di kelas ini.`;
      return { ...item, errors, userCocok: user };
    }

    if ((hitunganUid.get(user.id) ?? 0) > 1) {
      errors._row = `Duplikat akun ${user.nama} di dalam file.`;
      return { ...item, errors, userCocok: user };
    }

    return { ...item, errors, userCocok: user };
  });
}
