/**
 * @file kelas.ts
 * @description Service pengelolaan kelas praktikum unik (`kelas/{slug}`).
 * Hanya Aslab yang berwenang CRUD kelas; Asprak dan Praktikan bersifat read-only.
 */

import {
  collection,
  documentId,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { Kelas, KelasInput } from '@/types';
import {
  asDate,
  asRecord,
  asString,
  chunkItems,
  type DocRecord,
  subscribeChunkedQueries,
} from './firestore-helpers';

const BATAS_QUERY_IN = 30;
const BATAS_BATCH_FIRESTORE = 450;

export function normalisasiNamaKelas(nama: string): string {
  return nama.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Menghasilkan slug deterministik untuk ID dokumen `kelas` (mis. `basis-data-b01`).
 */
export function buatSlugKelas(nama: string): string {
  return normalisasiNamaKelas(nama)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function mapDocToKelas(id: string, data: DocRecord): Kelas {
  const nama = asString(data.nama);
  return {
    id,
    nama,
    namaNormalized: asString(data.namaNormalized, normalisasiNamaKelas(nama)),
    dibuatPada: asDate(data.dibuatPada),
    diperbaruiPada: asDate(data.diperbaruiPada),
  };
}

function urutkanKelas(list: Kelas[]): Kelas[] {
  return list.sort((a, b) => a.nama.localeCompare(b.nama));
}

/**
 * Berlangganan seluruh kelas (khusus Aslab).
 */
export function subscribeSemuaKelas(
  callback: (kelasList: Kelas[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'kelas')),
    (snapshot) => {
      const list: Kelas[] = [];
      snapshot.forEach((docSnap) => {
        list.push(mapDocToKelas(docSnap.id, asRecord(docSnap.data())));
      });
      callback(urutkanKelas(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan daftar kelas berdasarkan ID (`kelasIds` dari `kelasAnggota`).
 * Di-chunk per 30 item sesuai batas query `in` Firestore.
 */
export function subscribeKelasByIds(
  kelasIds: readonly string[],
  callback: (kelasList: Kelas[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const chunks = chunkItems(kelasIds, BATAS_QUERY_IN);
  if (chunks.length === 0) {
    callback([]);
    return () => {};
  }

  const queries = chunks.map((chunk) =>
    query(collection(db, 'kelas'), where(documentId(), 'in', chunk))
  );
  return subscribeChunkedQueries(
    queries,
    mapDocToKelas,
    urutkanKelas,
    callback,
    onError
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
      callback(mapDocToKelas(snap.id, asRecord(snap.data())));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Menambahkan kelas baru dengan Document ID slug unik deterministik (khusus Aslab).
 */
export async function tambahKelas(input: KelasInput): Promise<Kelas> {
  const namaTrim = input.nama.trim().replace(/\s+/g, ' ');
  if (namaTrim.length < 3) {
    throw new Error('Nama kelas minimal 3 karakter (mis. Basis Data - B01).');
  }

  const slug = buatSlugKelas(namaTrim);
  if (!slug) {
    throw new Error('Nama kelas harus mengandung huruf atau angka.');
  }

  const ref = doc(db, 'kelas', slug);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error(`Kelas "${namaTrim}" sudah terdaftar.`);
  }

  const namaNormalized = normalisasiNamaKelas(namaTrim);
  await setDoc(ref, {
    nama: namaTrim,
    namaNormalized,
    dibuatPada: serverTimestamp(),
    diperbaruiPada: serverTimestamp(),
  });

  return {
    id: slug,
    nama: namaTrim,
    namaNormalized,
  };
}

/**
 * Mengubah nama kelas dengan validasi keunikan (khusus Aslab).
 */
export async function ubahKelas(
  kelasId: string,
  input: KelasInput
): Promise<void> {
  const namaTrim = input.nama.trim().replace(/\s+/g, ' ');
  if (namaTrim.length < 3) {
    throw new Error('Nama kelas minimal 3 karakter.');
  }

  const namaNormalized = normalisasiNamaKelas(namaTrim);
  const bentrokSnap = await getDocs(
    query(collection(db, 'kelas'), where('namaNormalized', '==', namaNormalized))
  );
  const bentrok = bentrokSnap.docs.find((d) => d.id !== kelasId);
  if (bentrok) {
    throw new Error(`Kelas "${namaTrim}" sudah terdaftar.`);
  }

  await updateDoc(doc(db, 'kelas', kelasId), {
    nama: namaTrim,
    namaNormalized,
    diperbaruiPada: serverTimestamp(),
  });
}

/**
 * Menghapus kelas beserta keanggotaannya di `kelasAnggota`.
 * #7: Ditolak apabila masih ada `sesi` yang mereferensikan `kelasId`.
 */
export async function hapusKelas(kelasId: string): Promise<void> {
  const sesiTerkait = await getDocs(
    query(collection(db, 'sesi'), where('kelasId', '==', kelasId), limit(1))
  );
  if (!sesiTerkait.empty) {
    throw new Error(
      'Kelas tidak dapat dihapus karena masih memiliki jadwal atau riwayat sesi.'
    );
  }

  const anggotaSnap = await getDocs(
    query(collection(db, 'kelasAnggota'), where('kelasId', '==', kelasId))
  );

  const refs = anggotaSnap.docs.map((d) => d.ref);
  for (let i = 0; i < refs.length; i += BATAS_BATCH_FIRESTORE) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATAS_BATCH_FIRESTORE).forEach((ref) => batch.delete(ref));
    if (i + BATAS_BATCH_FIRESTORE >= refs.length) {
      batch.delete(doc(db, 'kelas', kelasId));
    }
    await batch.commit();
  }

  if (refs.length === 0) {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'kelas', kelasId));
    await batch.commit();
  }
}
