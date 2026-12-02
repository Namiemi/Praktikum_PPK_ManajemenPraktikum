/**
 * @file aslab-bulk.ts
 * @description Validasi murni dan konversi baris bulk insert Laboratorium,
 * Praktikan, dan Asprak (FR-48, FR-49).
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
 * Memvalidasi seluruh baris bulk laboratorium terhadap rentang nilai dan duplikasi nama lab
 * pada mata kuliah yang dipilih (FR-49).
 */
export function validasiBarisBulkLab(
  barisList: readonly BarisPreview<BarisBulkLaboratorium>[],
  mataKuliah: string,
  labEksisting: readonly Laboratorium[]
): BarisPreview<BarisBulkLaboratorium>[] {
  const mkNorm = mataKuliah.trim().toLowerCase();
  const namaEksisting = new Set(
    labEksisting
      .filter((l) => (l.mataKuliah ?? '').trim().toLowerCase() === mkNorm)
      .map((l) => l.nama.trim().toLowerCase())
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
      errors.nama_lab = 'Nama lab wajib diisi.';
    } else if (mkNorm && namaEksisting.has(namaTrim.toLowerCase())) {
      errors.nama_lab = `Lab "${namaTrim}" sudah ada di mata kuliah ini.`;
    } else if ((hitunganNamaFile.get(namaTrim.toLowerCase()) ?? 0) > 1) {
      errors.nama_lab = 'Nama lab duplikat di dalam file.';
    }

    if (!d.lokasi.trim()) errors.lokasi = 'Lokasi wajib diisi.';

    const errLat = validateKoordinat(d.latitude, 'Latitude', -90, 90);
    if (errLat) errors.latitude = errLat;

    const errLon = validateKoordinat(d.longitude, 'Longitude', -180, 180);
    if (errLon) errors.longitude = errLon;

    const errRadius = validateRadiusLab(d.radius_meter);
    if (errRadius) errors.radius_meter = errRadius;

    const grace = parseAngka(d.grace_period_menit);
    if (grace === null || grace < 0) {
      errors.grace_period_menit = 'Grace period wajib angka ≥ 0 menit.';
    }

    const denda = parseAngka(d.nominal_denda);
    if (denda === null || denda < 0) {
      errors.nominal_denda = 'Nominal denda wajib angka ≥ 0.';
    }

    return { ...item, errors };
  });
}

/**
 * Mengonversi baris preview lab yang valid dan diterima menjadi `LaboratoriumInput[]`.
 */
export function konversiBarisLabKeInput(
  baris: readonly BarisPreview<BarisBulkLaboratorium>[],
  mataKuliah: string
): LaboratoriumInput[] {
  return baris
    .filter((b) => b.accepted && Object.keys(b.errors).length === 0)
    .map((b) => ({
      nama: b.data.nama_lab.trim(),
      mataKuliah: mataKuliah.trim(),
      lokasi: b.data.lokasi.trim(),
      latitude: parseAngka(b.data.latitude) ?? 0,
      longitude: parseAngka(b.data.longitude) ?? 0,
      radius: Math.round(parseAngka(b.data.radius_meter) ?? 50),
      gracePeriodMenit: Math.round(parseAngka(b.data.grace_period_menit) ?? 15),
      nominalDenda: Math.round(parseAngka(b.data.nominal_denda) ?? 10000),
    }));
}

/**
 * Memvalidasi baris bulk Praktikan atau Asprak terhadap daftar akun Firestore,
 * kesesuaian peran, keanggotaan lab saat ini, dan duplikat file (FR-49).
 */
export function validasiBarisBulkAnggota(
  barisList: readonly BarisPreview<BarisBulkAnggota>[],
  peranTarget: 'praktikan' | 'asprak',
  semuaUser: readonly User[],
  anggotaLabEksistingIds: readonly string[]
): BarisPreview<BarisBulkAnggota>[] {
  const byEmail = new Map<string, User>();
  const byNim = new Map<string, User>();
  semuaUser.forEach((u) => {
    if (u.email) byEmail.set(u.email.trim().toLowerCase(), u);
    if (u.nim) byNim.set(u.nim.trim(), u);
  });

  const eksistingSet = new Set(anggotaLabEksistingIds);
  const hasilCocok = barisList.map((item) => {
    const emailNorm = item.data.email.trim().toLowerCase();
    const nimNorm = item.data.nim.trim();
    const user =
      (emailNorm ? byEmail.get(emailNorm) : undefined) ??
      (nimNorm ? byNim.get(nimNorm) : undefined);
    return { item, emailNorm, nimNorm, user };
  });

  const hitunganUid = new Map<string, number>();
  hasilCocok.forEach(({ user }) => {
    if (user) hitunganUid.set(user.id, (hitunganUid.get(user.id) ?? 0) + 1);
  });

  return hasilCocok.map(({ item, emailNorm, nimNorm, user }) => {
    const errors: Partial<Record<keyof BarisBulkAnggota | '_row', string>> = {};

    if (!emailNorm && !nimNorm) {
      errors._row = 'Email atau NIM wajib diisi untuk mencocokkan akun.';
      return { ...item, errors, userCocok: undefined };
    }

    if (!user) {
      errors._row =
        'Akun belum terdaftar di sistem. Minta pengguna registrasi terlebih dahulu.';
      return { ...item, errors, userCocok: undefined };
    }

    if (user.peran !== peranTarget) {
      errors._row = `Akun "${user.nama}" terdaftar sebagai ${user.peran}, bukan ${peranTarget}.`;
      return { ...item, errors, userCocok: user };
    }

    if (eksistingSet.has(user.id)) {
      errors._row = `${user.nama} sudah terdaftar di laboratorium ini.`;
      return { ...item, errors, userCocok: user };
    }

    if ((hitunganUid.get(user.id) ?? 0) > 1) {
      errors._row = `Duplikat akun ${user.nama} di dalam file.`;
      return { ...item, errors, userCocok: user };
    }

    return { ...item, errors, userCocok: user };
  });
}
