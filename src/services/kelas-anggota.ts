/**
 * @file kelas-anggota.ts
 * @description Service relasi Many-to-Many `kelasAnggota/{kelasId}_{uid}` antara `users` dan `kelas`.
 */

import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { Kelas, KelasAnggota, PeranKelasAnggota, User } from '@/types';
import {
  asDate,
  asRecord,
  asString,
  chunkItems,
  type DocRecord,
  subscribeChunkedQueries,
} from './firestore-helpers';

const BATAS_BATCH_FIRESTORE = 450;
// Batasi `in` pada `kelasAnggota` ke 10 agar evaluasi rules `isKelasAsprak()` tetap aman.
const BATAS_QUERY_IN_RULES = 10;

export function buatIdKelasAnggota(kelasId: string, userId: string): string {
  return `${kelasId}_${userId}`;
}

function mapDocToKelasAnggota(id: string, data: DocRecord): KelasAnggota {
  const peranRaw = asString(data.peran, 'praktikan');
  const peran: PeranKelasAnggota = peranRaw === 'asprak' ? 'asprak' : 'praktikan';

  return {
    id,
    kelasId: asString(data.kelasId),
    kelasNama: asString(data.kelasNama),
    userId: asString(data.userId),
    userNama: asString(data.userNama),
    userNim: asString(data.userNim),
    userEmail: asString(data.userEmail),
    peran,
    ditambahkanPada: asDate(data.ditambahkanPada),
  };
}

function urutkanAnggota(list: KelasAnggota[]): KelasAnggota[] {
  return list.sort((a, b) => a.userNama.localeCompare(b.userNama));
}

function subscribeQueryAnggota(
  q: ReturnType<typeof query>,
  callback: (list: KelasAnggota[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    q,
    (snapshot) => {
      const list: KelasAnggota[] = [];
      snapshot.forEach((docSnap) => {
        list.push(mapDocToKelasAnggota(docSnap.id, asRecord(docSnap.data())));
      });
      callback(urutkanAnggota(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan keanggotaan kelas milik satu pengguna (`userId == uid`).
 */
export function subscribeAnggotaByUser(
  userId: string,
  callback: (list: KelasAnggota[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeQueryAnggota(
    query(collection(db, 'kelasAnggota'), where('userId', '==', userId)),
    callback,
    onError
  );
}

/**
 * Berlangganan daftar anggota dari satu kelas (`kelasId == kelasId`).
 */
export function subscribeAnggotaByKelas(
  kelasId: string,
  callback: (list: KelasAnggota[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeQueryAnggota(
    query(collection(db, 'kelasAnggota'), where('kelasId', '==', kelasId)),
    callback,
    onError
  );
}

/**
 * Berlangganan seluruh anggota pada daftar `kelasIds` (untuk Asprak).
 * Di-chunk per 10 kelas agar aman terhadap batas evaluasi `get()`/`exists()` Security Rules.
 */
export function subscribeAnggotaByKelasIds(
  kelasIds: readonly string[],
  callback: (list: KelasAnggota[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const chunks = chunkItems(kelasIds, BATAS_QUERY_IN_RULES);
  if (chunks.length === 0) {
    callback([]);
    return () => {};
  }

  const queries = chunks.map((chunk) =>
    query(collection(db, 'kelasAnggota'), where('kelasId', 'in', chunk))
  );
  return subscribeChunkedQueries(
    queries,
    mapDocToKelasAnggota,
    urutkanAnggota,
    callback,
    onError
  );
}

/**
 * Berlangganan seluruh dokumen `kelasAnggota` (khusus Aslab).
 */
export function subscribeSemuaKelasAnggota(
  callback: (list: KelasAnggota[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeQueryAnggota(
    query(collection(db, 'kelasAnggota')),
    callback,
    onError
  );
}

/**
 * Menambahkan banyak anggota (`asprak` atau `praktikan`) ke satu kelas secara idempoten.
 * Memakai Document ID deterministik `{kelasId}_{uid}` sehingga aman dari overwrite konkuren.
 */
export async function tambahAnggotaKelasBatch(params: {
  kelas: Kelas;
  peran: PeranKelasAnggota;
  usersToAdd: readonly User[];
  eksistingUserIds?: ReadonlySet<string>;
}): Promise<number> {
  const { kelas, peran, usersToAdd, eksistingUserIds } = params;

  const unikById = new Map<string, User>();
  usersToAdd.forEach((user) => {
    if (eksistingUserIds?.has(user.id)) return;
    if (!unikById.has(user.id)) unikById.set(user.id, user);
  });

  const kandidat = Array.from(unikById.values());
  if (kandidat.length === 0) return 0;

  for (let i = 0; i < kandidat.length; i += BATAS_BATCH_FIRESTORE) {
    const chunk = kandidat.slice(i, i + BATAS_BATCH_FIRESTORE);
    const batch = writeBatch(db);
    chunk.forEach((user) => {
      const id = buatIdKelasAnggota(kelas.id, user.id);
      batch.set(doc(db, 'kelasAnggota', id), {
        kelasId: kelas.id,
        kelasNama: kelas.nama,
        userId: user.id,
        userNama: user.nama,
        userNim: user.nim,
        userEmail: user.email,
        peran,
        ditambahkanPada: serverTimestamp(),
      });
    });
    await batch.commit();
  }

  return kandidat.length;
}

/**
 * Menghapus keanggotaan seorang pengguna dari sebuah kelas (khusus Aslab).
 */
export async function hapusAnggotaKelas(
  kelasId: string,
  userId: string
): Promise<void> {
  await deleteDoc(doc(db, 'kelasAnggota', buatIdKelasAnggota(kelasId, userId)));
}
