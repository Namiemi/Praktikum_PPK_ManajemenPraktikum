/**
 * @file kelas.ts
 * @description Service pengelolaan data kelas praktikum per laboratorium (FR-17, FR-21, FR-42).
 */

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { Kelas, KelasInput, User } from '@/types';

/** Batas nilai `in` Firestore. */
const BATAS_QUERY_IN = 10;

function mapDocToKelas(id: string, data: any): Kelas {
  return {
    id,
    nama: data.nama ?? '',
    mataKuliah: data.mataKuliah ?? '',
    labId: data.labId ?? undefined,
    labNama: data.labNama ?? undefined,
    asprakId: data.asprakId ?? undefined,
    asprakNama: data.asprakNama ?? undefined,
    // TODO FR-52: hapus alias legacy setelah layar asisten migrasi.
    asistenId: data.asprakId ?? data.asistenId ?? '',
    asistenNama: data.asprakNama ?? data.asistenNama ?? '',
    dibuatPada: data.dibuatPada?.toDate ? data.dibuatPada.toDate() : undefined,
  };
}

/**
 * @deprecated Sprint 4 memakai `subscribeKelasByLabIds`.
 * TODO FR-52: hapus setelah layar asisten migrasi.
 */
export function subscribeKelasAsisten(
  asistenId: string,
  callback: (kelasList: Kelas[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'kelas'),
    where('asistenId', '==', asistenId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Kelas[] = [];
      snapshot.forEach((d) => list.push(mapDocToKelas(d.id, d.data())));
      list.sort((a, b) => a.nama.localeCompare(b.nama));
      callback(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan seluruh kelas (Aslab shared admin).
 */
export function subscribeSemuaKelas(
  callback: (kelasList: Kelas[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'kelas')),
    (snapshot) => {
      const list: Kelas[] = [];
      snapshot.forEach((d) => list.push(mapDocToKelas(d.id, d.data())));
      list.sort((a, b) => a.nama.localeCompare(b.nama));
      callback(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan kelas pada laboratorium tertentu (Asprak/Praktikan).
 * Guard `labIds` kosong mencegah query Firestore tidak valid (FR-42).
 */
export function subscribeKelasByLabIds(
  labIds: readonly string[],
  callback: (kelasList: Kelas[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (labIds.length === 0) {
    callback([]);
    return () => {};
  }

  if (labIds.length > BATAS_QUERY_IN) {
    return subscribeSemuaKelas(
      (list) => callback(list.filter((k) => k.labId && labIds.includes(k.labId))),
      onError
    );
  }

  const q = query(collection(db, 'kelas'), where('labId', 'in', [...labIds]));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Kelas[] = [];
      snapshot.forEach((d) => list.push(mapDocToKelas(d.id, d.data())));
      list.sort((a, b) => a.nama.localeCompare(b.nama));
      callback(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan data detail satu kelas berdasarkan ID.
 */
export function subscribeKelasById(
  kelasId: string,
  callback: (kelas: Kelas | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'kelas', kelasId),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback(mapDocToKelas(snap.id, snap.data()));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Menambahkan kelas baru pada sebuah laboratorium.
 * @param pembuat Asprak (atau Aslab) yang membuat kelas; dipakai sebagai pengampu default.
 */
export async function tambahKelas(
  input: KelasInput,
  pembuat: User
): Promise<string> {
  const asprakId = input.asprakId ?? pembuat.id;
  const asprakNama = input.asprakNama ?? pembuat.nama;

  const docRef = await addDoc(collection(db, 'kelas'), {
    nama: input.nama.trim(),
    mataKuliah: input.mataKuliah.trim(),
    labId: input.labId ?? null,
    labNama: input.labNama ?? null,
    asprakId,
    asprakNama,
    // TODO FR-52: hapus duplikasi field legacy.
    asistenId: asprakId,
    asistenNama: asprakNama,
    dibuatPada: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Mengubah data kelas. Hanya field yang diberikan yang ditulis agar nilai lama
 * (misalnya `labId`) tidak tertimpa `undefined`.
 */
export async function ubahKelas(
  kelasId: string,
  input: KelasInput
): Promise<void> {
  const payload: Record<string, unknown> = {
    nama: input.nama.trim(),
    mataKuliah: input.mataKuliah.trim(),
  };

  if (input.labId !== undefined) payload.labId = input.labId;
  if (input.labNama !== undefined) payload.labNama = input.labNama;
  if (input.asprakId !== undefined) {
    payload.asprakId = input.asprakId;
    // TODO FR-52: hapus duplikasi field legacy.
    payload.asistenId = input.asprakId;
  }
  if (input.asprakNama !== undefined) {
    payload.asprakNama = input.asprakNama;
    // TODO FR-52: hapus duplikasi field legacy.
    payload.asistenNama = input.asprakNama;
  }

  await updateDoc(doc(db, 'kelas', kelasId), payload);
}

/**
 * Menghapus dokumen kelas. Sesi dan riwayat presensi sengaja tidak ikut dihapus
 * agar data historis (termasuk tagihan) tetap utuh; UI wajib memberi konfirmasi.
 */
export async function hapusKelas(kelasId: string): Promise<void> {
  await deleteDoc(doc(db, 'kelas', kelasId));
}
