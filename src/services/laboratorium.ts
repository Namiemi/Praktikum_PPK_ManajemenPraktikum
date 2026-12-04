/**
 * @file laboratorium.ts
 * @description Service pengelolaan ruangan laboratorium fisik (`laboratorium/{labId}`).
 * Murni menyimpan nama ruangan, lokasi, koordinat, dan radius presensi (>= 1 meter).
 */

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { Laboratorium, LaboratoriumInput } from '@/types';
import { asDate, asNumber, asRecord, asString, type DocRecord } from './firestore-helpers';

const BATAS_BATCH_FIRESTORE = 450;

function dataLaboratoriumValid(data: DocRecord): boolean {
  const { latitude, longitude, radius } = data;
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
    radius >= 1
  );
}

function mapDocToLaboratorium(id: string, data: DocRecord): Laboratorium | null {
  if (!dataLaboratoriumValid(data)) {
    console.warn(`Laboratorium "${id}" diabaikan: koordinat/radius tidak valid.`);
    return null;
  }

  return {
    id,
    nama: asString(data.nama),
    lokasi: asString(data.lokasi),
    latitude: data.latitude as number,
    longitude: data.longitude as number,
    radius: data.radius as number,
    dibuatPada: asDate(data.dibuatPada),
    diperbaruiPada: asDate(data.diperbaruiPada),
  };
}

function validasiInputRuangan(input: LaboratoriumInput): void {
  if (!input.nama.trim()) {
    throw new Error('Nama ruangan laboratorium wajib diisi.');
  }
  if (!input.lokasi.trim()) {
    throw new Error('Lokasi ruangan wajib diisi.');
  }
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) {
    throw new Error('Latitude harus di antara -90 sampai 90.');
  }
  if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
    throw new Error('Longitude harus di antara -180 sampai 180.');
  }
  if (!Number.isFinite(input.radius) || input.radius < 1) {
    throw new Error('Radius laboratorium minimal 1 meter.');
  }
}

function payloadRuangan(input: LaboratoriumInput, isCreate: boolean): DocRecord {
  validasiInputRuangan(input);
  const payload: DocRecord = {
    nama: input.nama.trim(),
    lokasi: input.lokasi.trim(),
    latitude: Number(input.latitude),
    longitude: Number(input.longitude),
    radius: Math.max(1, Math.round(Number(input.radius))),
    diperbaruiPada: serverTimestamp(),
  };
  if (isCreate) {
    payload.dibuatPada = serverTimestamp();
  }
  return payload;
}

async function pastikanNamaRuanganUnik(
  nama: string,
  excludeLabId?: string
): Promise<void> {
  const targetNorm = nama.trim().toLowerCase();
  const snap = await getDocs(collection(db, 'laboratorium'));
  const duplikat = snap.docs.find((d) => {
    if (excludeLabId && d.id === excludeLabId) return false;
    const existingNama = asString(asRecord(d.data()).nama).trim().toLowerCase();
    return existingNama === targetNorm;
  });

  if (duplikat) {
    throw new Error(`Ruangan "${nama.trim()}" sudah terdaftar.`);
  }
}

/**
 * Berlangganan daftar seluruh ruangan laboratorium, diurutkan berdasarkan nama.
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
      snapshot.forEach((docSnap) => {
        const lab = mapDocToLaboratorium(docSnap.id, asRecord(docSnap.data()));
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
 * Berlangganan detail satu ruangan laboratorium berdasarkan ID.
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
      callback(mapDocToLaboratorium(snap.id, asRecord(snap.data())));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Menambahkan ruangan laboratorium baru dengan validasi nama unik (khusus Aslab).
 */
export async function tambahLaboratorium(input: LaboratoriumInput): Promise<string> {
  const payload = payloadRuangan(input, true);
  await pastikanNamaRuanganUnik(input.nama);
  const docRef = await addDoc(collection(db, 'laboratorium'), payload);
  return docRef.id;
}

/**
 * Menyimpan banyak ruangan laboratorium sekaligus dalam batch atomik.
 */
export async function tambahBulkLaboratorium(
  items: readonly LaboratoriumInput[]
): Promise<number> {
  if (items.length === 0) return 0;

  const snap = await getDocs(collection(db, 'laboratorium'));
  const eksistingNorm = new Set(
    snap.docs.map((d) => asString(asRecord(d.data()).nama).trim().toLowerCase())
  );

  for (const item of items) {
    validasiInputRuangan(item);
    const norm = item.nama.trim().toLowerCase();
    if (eksistingNorm.has(norm)) {
      throw new Error(`Ruangan "${item.nama.trim()}" sudah terdaftar.`);
    }
    eksistingNorm.add(norm);
  }

  for (let i = 0; i < items.length; i += BATAS_BATCH_FIRESTORE) {
    const chunk = items.slice(i, i + BATAS_BATCH_FIRESTORE);
    const batch = writeBatch(db);
    chunk.forEach((item) => {
      batch.set(doc(collection(db, 'laboratorium')), payloadRuangan(item, true));
    });
    await batch.commit();
  }

  return items.length;
}

/**
 * Mengubah data ruangan laboratorium dengan validasi nama unik.
 */
export async function ubahLaboratorium(
  labId: string,
  input: LaboratoriumInput
): Promise<void> {
  const payload = payloadRuangan(input, false);
  await pastikanNamaRuanganUnik(input.nama, labId);
  await updateDoc(doc(db, 'laboratorium', labId), payload);
}

/**
 * Menghapus ruangan laboratorium.
 * #7: Ditolak apabila masih ada dokumen `sesi` yang mereferensikan `labId`.
 */
export async function hapusLaboratorium(labId: string): Promise<void> {
  const sesiTerkait = await getDocs(
    query(collection(db, 'sesi'), where('labId', '==', labId), limit(1))
  );
  if (!sesiTerkait.empty) {
    throw new Error(
      'Ruangan tidak dapat dihapus karena masih digunakan oleh jadwal atau riwayat sesi.'
    );
  }

  await deleteDoc(doc(db, 'laboratorium', labId));
}

export { asNumber };
