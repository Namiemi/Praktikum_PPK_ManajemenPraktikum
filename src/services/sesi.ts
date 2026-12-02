/**
 * @file sesi.ts
 * @description Service pengelolaan sesi praktikum, pembukaan/penutupan, dan kode
 * presensi (FR-17, FR-21, FR-22, FR-42, FR-54).
 */

import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import {
  GRACE_PERIOD_MENIT_DEFAULT,
  SesiInput,
  SesiPraktikum,
  StatusSesi,
  User,
} from '@/types';
import { generateKodePresensi, getFormattedTime } from '@/utils';
import { hitungAcuanMulai } from '@/utils/keterlambatan';
import { validateDurasiSesi } from '@/utils/validation';

/** Batas nilai `in` Firestore. */
const BATAS_QUERY_IN = 10;
const SATU_MENIT_MS = 60 * 1000;

function keTanggal(nilai: unknown): Date | undefined {
  return nilai && typeof (nilai as { toDate?: unknown }).toDate === 'function'
    ? (nilai as { toDate: () => Date }).toDate()
    : undefined;
}

function mapDocToSesi(id: string, data: any): SesiPraktikum {
  const dibukaDate = keTanggal(data.dibukaPada);
  const ditutupDate = keTanggal(data.ditutupPada);
  const asprakId = data.asprakId ?? data.asistenId ?? '';
  const asprakNama = data.asprakNama ?? data.asistenNama ?? '';

  return {
    id,
    mataKuliah: data.mataKuliah ?? '',
    pertemuan: Number(data.pertemuan) || 1,
    topik: data.topik ?? '',
    kelasId: data.kelasId ?? '',
    kelas: data.kelas ?? '',
    tanggal: data.tanggal ?? '',
    jamMulai: data.jamMulai ?? '',
    jamSelesai: data.jamSelesai ?? '',
    ruang: data.ruang ?? '',
    labId: data.labId ?? null,
    catatan: data.catatan,
    asprakId: data.asprakId ?? undefined,
    asprakNama: data.asprakNama ?? undefined,
    // TODO FR-52: hapus alias legacy setelah layar asisten migrasi.
    asistenId: asprakId,
    asistenNama: asprakNama,
    status: (data.status as StatusSesi) || 'BELUM_DIBUKA',
    dibukaPada: dibukaDate,
    ditutupPada: ditutupDate,
    jamBuka: dibukaDate ? getFormattedTime(dibukaDate) : undefined,
    jamTutup: ditutupDate ? getFormattedTime(ditutupDate) : undefined,
    acuanMulai: keTanggal(data.acuanMulai),
    batasToleransi: keTanggal(data.batasToleransi),
    dibuatPada: keTanggal(data.dibuatPada),
    totalPraktikan: 0, // Akan di-enrich di context
  };
}

function urutkanSesi(list: SesiPraktikum[]): SesiPraktikum[] {
  return list.sort(
    (a, b) =>
      a.tanggal.localeCompare(b.tanggal) || a.jamMulai.localeCompare(b.jamMulai)
  );
}

/**
 * @deprecated Sprint 4 memakai `subscribeSesiLaboratorium(labIds)`.
 * TODO FR-52: hapus setelah layar asisten migrasi.
 *
 * Berlangganan sesi berdasarkan uid pembuat lama (`sesi.asistenId`).
 */
export function subscribeSesiAsisten(
  asistenId: string,
  callback: (sesiList: SesiPraktikum[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'sesi'), where('asistenId', '==', asistenId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SesiPraktikum[] = [];
      snapshot.forEach((d) => list.push(mapDocToSesi(d.id, d.data())));
      callback(urutkanSesi(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan sesi berdasarkan kelas (legacy Sprint 3).
 * Dipertahankan untuk data lama; praktikan Sprint 4 memakai `subscribeSesiLaboratorium`.
 */
export function subscribeSesiKelas(
  kelasId: string,
  callback: (sesiList: SesiPraktikum[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'sesi'), where('kelasId', '==', kelasId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SesiPraktikum[] = [];
      snapshot.forEach((d) => list.push(mapDocToSesi(d.id, d.data())));
      callback(urutkanSesi(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan sesi pada laboratorium-laboratorium pengguna (Asprak & Praktikan).
 *
 * Dasar akses adalah `currentUser.labIds`, bukan `sesi.asprakId`, sehingga Asprak
 * pengganti dan Praktikan yang pindah lab langsung melihat jadwal lab barunya
 * (FR-42, SRS edge case 3 & 4). `labIds` kosong langsung mengembalikan daftar kosong
 * tanpa menyentuh Firestore (SRS edge case 7).
 */
export function subscribeSesiLaboratorium(
  labIds: readonly string[],
  callback: (sesiList: SesiPraktikum[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (labIds.length === 0) {
    callback([]);
    return () => {};
  }

  if (labIds.length > BATAS_QUERY_IN) {
    return subscribeSemuaSesi(
      (list) => callback(list.filter((s) => s.labId && labIds.includes(s.labId))),
      onError
    );
  }

  const q = query(collection(db, 'sesi'), where('labId', 'in', [...labIds]));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SesiPraktikum[] = [];
      snapshot.forEach((d) => list.push(mapDocToSesi(d.id, d.data())));
      callback(urutkanSesi(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan seluruh sesi lintas kelas, diurutkan berdasarkan tanggal dan jam mulai.
 * Dipakai untuk kalkulasi aktivitas laboratorium pada peta (FR-39).
 */
export function subscribeSemuaSesi(
  callback: (sesiList: SesiPraktikum[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'sesi'), orderBy('tanggal', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SesiPraktikum[] = [];
      snapshot.forEach((d) => list.push(mapDocToSesi(d.id, d.data())));
      list.sort(
        (a, b) =>
          a.tanggal.localeCompare(b.tanggal) ||
          a.jamMulai.localeCompare(b.jamMulai)
      );
      callback(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan kode presensi sesi (khusus Asprak pengampu lab).
 */
export function subscribeKode(
  sesiId: string,
  callback: (kode: string | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'sesi', sesiId, 'rahasia', 'kode'),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback((snap.data()?.kode as string) ?? null);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Menambah sesi praktikum baru (Asprak pengampu lab).
 * Durasi 30–240 menit divalidasi juga di service sebagai pertahanan terakhir.
 */
export async function tambahSesi(
  input: SesiInput,
  asprak: User
): Promise<string> {
  const errDurasi = validateDurasiSesi(input.jamMulai, input.jamSelesai);
  if (errDurasi) throw new Error(errDurasi);

  const docRef = await addDoc(collection(db, 'sesi'), {
    mataKuliah: input.mataKuliah.trim(),
    pertemuan: Number(input.pertemuan),
    topik: input.topik.trim(),
    kelasId: input.kelasId,
    kelas: input.kelas.trim(),
    tanggal: input.tanggal.trim(),
    jamMulai: input.jamMulai.trim(),
    jamSelesai: input.jamSelesai.trim(),
    ruang: input.ruang.trim(),
    labId: input.labId ?? null,
    catatan: input.catatan ? input.catatan.trim() : null,
    asprakId: input.asprakId ?? asprak.id,
    asprakNama: input.asprakNama ?? asprak.nama,
    // TODO FR-52: hapus duplikasi field legacy.
    asistenId: input.asprakId ?? asprak.id,
    asistenNama: input.asprakNama ?? asprak.nama,
    status: 'BELUM_DIBUKA',
    dibuatPada: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Mengubah rincian jadwal sesi praktikum.
 */
export async function ubahSesi(
  sesiId: string,
  input: SesiInput
): Promise<void> {
  const errDurasi = validateDurasiSesi(input.jamMulai, input.jamSelesai);
  if (errDurasi) throw new Error(errDurasi);

  await updateDoc(doc(db, 'sesi', sesiId), {
    mataKuliah: input.mataKuliah.trim(),
    pertemuan: Number(input.pertemuan),
    topik: input.topik.trim(),
    kelasId: input.kelasId,
    kelas: input.kelas.trim(),
    tanggal: input.tanggal.trim(),
    jamMulai: input.jamMulai.trim(),
    jamSelesai: input.jamSelesai.trim(),
    ruang: input.ruang.trim(),
    labId: input.labId ?? null,
    catatan: input.catatan ? input.catatan.trim() : null,
  });
}

/**
 * Menghapus sesi yang belum pernah dibuka. Sesi DIBUKA/DITUTUP tidak boleh dihapus
 * agar presensi, tagihan, dan riwayat pembayaran tetap utuh (FR-46, FR-52).
 */
export async function hapusSesi(sesiId: string): Promise<void> {
  const snap = await getDoc(doc(db, 'sesi', sesiId));
  if (!snap.exists()) {
    throw new Error('Sesi praktikum tidak ditemukan.');
  }
  const status = snap.data()?.status as StatusSesi | undefined;
  if (status && status !== 'BELUM_DIBUKA') {
    throw new Error('Sesi yang sudah dibuka atau ditutup tidak dapat dihapus.');
  }

  const batch = writeBatch(db);
  batch.delete(doc(db, 'sesi', sesiId, 'rahasia', 'kode'));
  batch.delete(doc(db, 'sesi', sesiId));
  await batch.commit();
}

/**
 * Membuka sesi praktikum: status DIBUKA, kode 4 digit, serta acuan keterlambatan
 * `acuanMulai = max(jamMulai, dibukaPada)` dan `batasToleransi = acuanMulai + grace`
 * dari laboratorium sesi (FR-54, SRS-64).
 * @returns Kode presensi 4 digit
 */
export async function bukaSesi(sesiId: string): Promise<string> {
  const sesiSnap = await getDoc(doc(db, 'sesi', sesiId));
  if (!sesiSnap.exists()) {
    throw new Error('Sesi praktikum tidak ditemukan.');
  }

  const sesiData = sesiSnap.data() ?? {};
  const status = sesiData.status as StatusSesi | undefined;
  if (status && status !== 'BELUM_DIBUKA') {
    throw new Error('Sesi praktikum sudah dibuka atau ditutup.');
  }

  const labId = (sesiData.labId as string | null | undefined) ?? null;
  let gracePeriodMenit = GRACE_PERIOD_MENIT_DEFAULT;
  if (labId) {
    const labSnap = await getDoc(doc(db, 'laboratorium', labId));
    const grace = labSnap.exists() ? labSnap.data()?.gracePeriodMenit : undefined;
    if (typeof grace === 'number' && Number.isFinite(grace) && grace >= 0) {
      gracePeriodMenit = grace;
    }
  }

  const sekarang = new Date();
  const acuanMulai = hitungAcuanMulai(
    (sesiData.tanggal as string | undefined) ?? '',
    (sesiData.jamMulai as string | undefined) ?? '',
    sekarang
  );
  const batasToleransi = new Date(
    acuanMulai.getTime() + gracePeriodMenit * SATU_MENIT_MS
  );

  const kode = generateKodePresensi();
  const batch = writeBatch(db);

  batch.update(doc(db, 'sesi', sesiId), {
    status: 'DIBUKA',
    dibukaPada: serverTimestamp(),
    acuanMulai: Timestamp.fromDate(acuanMulai),
    batasToleransi: Timestamp.fromDate(batasToleransi),
  });

  batch.set(doc(db, 'sesi', sesiId, 'rahasia', 'kode'), {
    kode,
  });

  await batch.commit();
  return kode;
}

/**
 * Menutup sesi praktikum: status DITUTUP dan mencatat waktu ditutup.
 */
export async function tutupSesi(sesiId: string): Promise<void> {
  await updateDoc(doc(db, 'sesi', sesiId), {
    status: 'DITUTUP',
    ditutupPada: serverTimestamp(),
  });
}
