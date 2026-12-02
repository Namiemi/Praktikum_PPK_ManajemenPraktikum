/**
 * @file laboratorium.ts
 * @description Service pengelolaan laboratorium per mata kuliah: koordinat, radius
 * presensi, grace period keterlambatan, nominal denda, dan anggota lab
 * (FR-31, FR-35, FR-40, FR-42, FR-47).
 */

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import {
  GRACE_PERIOD_MENIT_DEFAULT,
  Laboratorium,
  LaboratoriumInput,
  NOMINAL_DENDA_DEFAULT,
  User,
} from '@/types';

/**
 * Memeriksa bahwa koordinat dan radius laboratorium berupa angka yang valid.
 * Data rusak tidak boleh diam-diam menjadi koordinat (0, 0).
 */
function dataLaboratoriumValid(data: any): boolean {
  const { latitude, longitude, radius } = data ?? {};
  return (
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    typeof radius === 'number' &&
    Number.isFinite(radius) &&
    radius > 0
  );
}

function angkaNonNegatif(nilai: unknown, fallback: number): number {
  return typeof nilai === 'number' && Number.isFinite(nilai) && nilai >= 0
    ? nilai
    : fallback;
}

function daftarId(nilai: unknown): string[] {
  return Array.isArray(nilai)
    ? nilai.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
}

/**
 * Memetakan dokumen Firestore ke `Laboratorium`.
 * @returns `null` bila koordinat atau radius tidak valid
 */
function mapDocToLaboratorium(id: string, data: any): Laboratorium | null {
  if (!dataLaboratoriumValid(data)) {
    console.warn(`Laboratorium "${id}" diabaikan: koordinat/radius tidak valid.`);
    return null;
  }

  const diperbaruiTimestamp = data.diperbaruiPada as Timestamp | undefined;
  const diperbaruiDate = diperbaruiTimestamp?.toDate
    ? diperbaruiTimestamp.toDate()
    : undefined;
  const dibuatTimestamp = data.dibuatPada as Timestamp | undefined;

  return {
    id,
    nama: data.nama ?? '',
    mataKuliah: data.mataKuliah ?? '',
    lokasi: data.lokasi ?? '',
    latitude: data.latitude,
    longitude: data.longitude,
    radius: data.radius,
    gracePeriodMenit: angkaNonNegatif(
      data.gracePeriodMenit,
      GRACE_PERIOD_MENIT_DEFAULT
    ),
    nominalDenda: angkaNonNegatif(data.nominalDenda, NOMINAL_DENDA_DEFAULT),
    aslabId: data.aslabId ?? undefined,
    aslabNama: data.aslabNama ?? undefined,
    asprakIds: daftarId(data.asprakIds),
    praktikanIds: daftarId(data.praktikanIds),
    // TODO FR-52: hapus alias legacy setelah seluruh pemanggil migrasi.
    dibuatOleh: data.dibuatOleh ?? data.aslabId ?? '',
    diperbaruiPada: diperbaruiDate,
    dibuatPada: dibuatTimestamp?.toDate ? dibuatTimestamp.toDate() : undefined,
  };
}

/**
 * Berlangganan daftar seluruh laboratorium, diurutkan berdasarkan nama.
 */
export function subscribeLaboratorium(
  callback: (list: Laboratorium[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'laboratorium'), orderBy('nama', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Laboratorium[] = [];
      snapshot.forEach((d) => {
        const lab = mapDocToLaboratorium(d.id, d.data());
        if (lab) list.push(lab);
      });
      callback(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan data detail satu laboratorium berdasarkan ID.
 */
export function subscribeLaboratoriumById(
  labId: string,
  callback: (lab: Laboratorium | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'laboratorium', labId),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback(mapDocToLaboratorium(snap.id, snap.data()));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

function validasiKebijakan(input: LaboratoriumInput): void {
  if (
    input.gracePeriodMenit !== undefined &&
    (!Number.isFinite(input.gracePeriodMenit) || input.gracePeriodMenit < 0)
  ) {
    throw new Error('Grace period harus berupa menit ≥ 0.');
  }
  if (
    input.nominalDenda !== undefined &&
    (!Number.isFinite(input.nominalDenda) || input.nominalDenda < 0)
  ) {
    throw new Error('Nominal denda harus berupa rupiah ≥ 0.');
  }
}

function payloadBuatLaboratorium(
  input: LaboratoriumInput,
  aslab: { id: string; nama?: string }
): Record<string, unknown> {
  validasiKebijakan(input);
  return {
    nama: input.nama.trim(),
    mataKuliah: input.mataKuliah?.trim() ?? '',
    lokasi: input.lokasi.trim(),
    latitude: Number(input.latitude),
    longitude: Number(input.longitude),
    radius: Number(input.radius),
    gracePeriodMenit: input.gracePeriodMenit ?? GRACE_PERIOD_MENIT_DEFAULT,
    nominalDenda: input.nominalDenda ?? NOMINAL_DENDA_DEFAULT,
    aslabId: input.aslabId ?? aslab.id,
    aslabNama: input.aslabNama ?? aslab.nama ?? null,
    asprakIds: input.asprakIds ?? [],
    praktikanIds: input.praktikanIds ?? [],
    // TODO FR-52: hapus field legacy.
    dibuatOleh: aslab.id,
    dibuatPada: serverTimestamp(),
    diperbaruiPada: serverTimestamp(),
  };
}

/**
 * Menambahkan data laboratorium baru (Aslab shared admin).
 * @returns ID dokumen laboratorium yang dibuat
 */
export async function tambahLaboratorium(
  input: LaboratoriumInput,
  aslab: { id: string; nama?: string }
): Promise<string> {
  const docRef = await addDoc(
    collection(db, 'laboratorium'),
    payloadBuatLaboratorium(input, aslab)
  );
  return docRef.id;
}

/** Batas operasi Firestore writeBatch (500), disisakan margin aman. */
const BATAS_BATCH_FIRESTORE = 450;
/** Batas array `asprakIds`/`praktikanIds`/`labIds` di firestore.rules. */
const BATAS_ANGGOTA_LAB = 100;

/**
 * Menyimpan banyak laboratorium sekaligus dalam batch atomik (FR-48).
 */
export async function tambahBulkLaboratorium(
  items: readonly LaboratoriumInput[],
  aslab: { id: string; nama?: string }
): Promise<number> {
  if (items.length === 0) return 0;

  for (let i = 0; i < items.length; i += BATAS_BATCH_FIRESTORE) {
    const chunk = items.slice(i, i + BATAS_BATCH_FIRESTORE);
    const batch = writeBatch(db);
    chunk.forEach((item) => {
      batch.set(
        doc(collection(db, 'laboratorium')),
        payloadBuatLaboratorium(item, aslab)
      );
    });
    await batch.commit();
  }

  return items.length;
}

function gabungIdUnik(awal: readonly string[] = [], tambah: readonly string[]): string[] {
  return Array.from(new Set([...awal, ...tambah]));
}

/**
 * Menambahkan satu atau banyak anggota (praktikan/asprak) ke laboratorium dan
 * menyinkronkan `users/{uid}.labIds` dalam satu `writeBatch` (FR-48, FR-50).
 */
export async function tambahAnggotaLaboratoriumBatch(params: {
  lab: Laboratorium;
  field: 'praktikanIds' | 'asprakIds';
  usersToAdd: readonly User[];
}): Promise<number> {
  const { lab, field, usersToAdd } = params;
  const eksisting = lab[field] ?? [];
  const kandidatBaru = usersToAdd.filter((u) => !eksisting.includes(u.id));
  if (kandidatBaru.length === 0) return 0;

  const daftarBaru = gabungIdUnik(
    eksisting,
    kandidatBaru.map((u) => u.id)
  );
  if (daftarBaru.length > BATAS_ANGGOTA_LAB) {
    throw new Error(
      `Jumlah anggota ${field === 'praktikanIds' ? 'praktikan' : 'asprak'} melebihi batas ${BATAS_ANGGOTA_LAB} orang per laboratorium.`
    );
  }

  for (const user of kandidatBaru) {
    const labIdsBaru = gabungIdUnik(user.labIds, [lab.id]);
    if (labIdsBaru.length > BATAS_ANGGOTA_LAB) {
      throw new Error(
        `Pengguna ${user.nama} sudah mencapai batas ${BATAS_ANGGOTA_LAB} laboratorium.`
      );
    }
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'laboratorium', lab.id), {
    [field]: daftarBaru,
    diperbaruiPada: serverTimestamp(),
  });
  kandidatBaru.forEach((user) => {
    batch.update(doc(db, 'users', user.id), {
      labIds: gabungIdUnik(user.labIds, [lab.id]),
    });
  });

  await batch.commit();
  return kandidatBaru.length;
}

/**
 * Memindahkan praktikan/asprak dari `labAsal` ke `labTujuan` secara atomik
 * (menyinkronkan kedua dokumen lab dan `users/{uid}.labIds`) tanpa memindahkan jadwal (FR-50).
 */
export async function pindahAnggotaLaboratoriumBatch(params: {
  labAsal: Laboratorium;
  labTujuan: Laboratorium;
  field: 'praktikanIds' | 'asprakIds';
  user: User;
}): Promise<void> {
  const { labAsal, labTujuan, field, user } = params;
  if (labAsal.id === labTujuan.id) {
    throw new Error('Laboratorium tujuan harus berbeda dari laboratorium asal.');
  }

  const asalIds = (labAsal[field] ?? []).filter((id) => id !== user.id);
  const tujuanEksisting = labTujuan[field] ?? [];
  if (tujuanEksisting.includes(user.id)) {
    throw new Error(`${user.nama} sudah terdaftar di ${labTujuan.nama}.`);
  }

  const tujuanIds = gabungIdUnik(tujuanEksisting, [user.id]);
  if (tujuanIds.length > BATAS_ANGGOTA_LAB) {
    throw new Error(
      `${labTujuan.nama} sudah mencapai batas maksimal ${BATAS_ANGGOTA_LAB} anggota.`
    );
  }

  const labIdsBaru = gabungIdUnik(
    (user.labIds ?? []).filter((id) => id !== labAsal.id),
    [labTujuan.id]
  );

  const batch = writeBatch(db);
  batch.update(doc(db, 'laboratorium', labAsal.id), {
    [field]: asalIds,
    diperbaruiPada: serverTimestamp(),
  });
  batch.update(doc(db, 'laboratorium', labTujuan.id), {
    [field]: tujuanIds,
    diperbaruiPada: serverTimestamp(),
  });
  batch.update(doc(db, 'users', user.id), {
    labIds: labIdsBaru,
  });

  await batch.commit();
}

/**
 * Menghapus laboratorium sekaligus membersihkan `labIds` seluruh anggotanya (FR-47).
 */
export async function hapusLaboratoriumBesertaAnggota(
  lab: Laboratorium,
  semuaUser: readonly User[]
): Promise<void> {
  const anggotaTerkait = semuaUser.filter((u) =>
    (u.labIds ?? []).includes(lab.id)
  );

  if (anggotaTerkait.length === 0) {
    await hapusLaboratorium(lab.id);
    return;
  }

  const batch = writeBatch(db);
  batch.delete(doc(db, 'laboratorium', lab.id));
  anggotaTerkait.forEach((user) => {
    batch.update(doc(db, 'users', user.id), {
      labIds: (user.labIds ?? []).filter((id) => id !== lab.id),
    });
  });
  await batch.commit();
}

/**
 * Mengubah data laboratorium dan mencatat waktu pembaruan.
 * Hanya field yang diberikan yang ditulis.
 */
export async function ubahLaboratorium(
  labId: string,
  input: LaboratoriumInput
): Promise<void> {
  validasiKebijakan(input);

  const payload: Record<string, unknown> = {
    nama: input.nama.trim(),
    lokasi: input.lokasi.trim(),
    latitude: Number(input.latitude),
    longitude: Number(input.longitude),
    radius: Number(input.radius),
    diperbaruiPada: serverTimestamp(),
  };

  if (input.mataKuliah !== undefined) payload.mataKuliah = input.mataKuliah.trim();
  if (input.gracePeriodMenit !== undefined) {
    payload.gracePeriodMenit = input.gracePeriodMenit;
  }
  if (input.nominalDenda !== undefined) payload.nominalDenda = input.nominalDenda;
  if (input.aslabId !== undefined) payload.aslabId = input.aslabId;
  if (input.aslabNama !== undefined) payload.aslabNama = input.aslabNama;
  if (input.asprakIds !== undefined) payload.asprakIds = input.asprakIds;
  if (input.praktikanIds !== undefined) payload.praktikanIds = input.praktikanIds;

  await updateDoc(doc(db, 'laboratorium', labId), payload);
}

/**
 * Menyinkronkan daftar anggota laboratorium (dipakai bulk insert / pindah anggota).
 * `users.labIds` juga wajib diperbarui pemanggil dalam batch yang sama (FR-50).
 */
export async function ubahAnggotaLaboratorium(
  labId: string,
  anggota: { asprakIds?: string[]; praktikanIds?: string[] }
): Promise<void> {
  const payload: Record<string, unknown> = { diperbaruiPada: serverTimestamp() };
  if (anggota.asprakIds !== undefined) payload.asprakIds = anggota.asprakIds;
  if (anggota.praktikanIds !== undefined) {
    payload.praktikanIds = anggota.praktikanIds;
  }
  await updateDoc(doc(db, 'laboratorium', labId), payload);
}

/**
 * Menghapus data laboratorium.
 */
export async function hapusLaboratorium(labId: string): Promise<void> {
  await deleteDoc(doc(db, 'laboratorium', labId));
}
