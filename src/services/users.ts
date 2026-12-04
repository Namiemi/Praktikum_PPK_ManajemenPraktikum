/**
 * @file users.ts
 * @description Service data pengguna untuk kebutuhan Aslab (daftar akun praktikan & asprak)
 * serta pembaruan `fcmToken`. Keanggotaan kelas dikelola terpisah di `kelasAnggota`.
 */

import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { Peran, User } from '@/types';
import {
  asDate,
  asRecord,
  asString,
  chunkItems,
  type DocRecord,
  fetchQueryPage,
  type FirestoreCursor,
  type FirestorePage,
} from './firestore-helpers';

const BATAS_EMAIL_IN = 30;

function mapDocToUser(id: string, data: DocRecord, peranDefault?: Peran): User {
  const peranRaw = asString(data.peran, peranDefault ?? 'praktikan');
  const peran: Peran =
    peranRaw === 'aslab' || peranRaw === 'asprak' ? peranRaw : 'praktikan';

  return {
    id,
    nama: asString(data.nama),
    nim: asString(data.nim),
    email: asString(data.email),
    peran,
    fcmToken: typeof data.fcmToken === 'string' ? data.fcmToken : null,
    dibuatPada: asDate(data.dibuatPada),
  };
}

function subscribeByPeran(
  peran: Peran,
  callback: (list: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'users'), where('peran', '==', peran));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: User[] = [];
      snapshot.forEach((docSnap) => {
        list.push(mapDocToUser(docSnap.id, asRecord(docSnap.data()), peran));
      });
      list.sort((a, b) => a.nama.localeCompare(b.nama));
      callback(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan daftar seluruh akun praktikan terdaftar (opsional/legacy).
 */
export function subscribePraktikan(
  callback: (praktikanList: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeByPeran('praktikan', callback, onError);
}

/**
 * Berlangganan daftar seluruh akun asprak terdaftar (opsional/legacy).
 */
export function subscribeAsprak(
  callback: (asprakList: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeByPeran('asprak', callback, onError);
}

/**
 * Mencari akun pengguna berdasarkan daftar email (chunked `in` per 30 email) secara on-demand
 * untuk validasi bulk insert tanpa mengunduh seluruh koleksi `users`.
 */
export async function fetchUsersByEmails(
  peran: Peran,
  emails: readonly string[]
): Promise<User[]> {
  const normalized = emails
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const chunks = chunkItems(normalized, BATAS_EMAIL_IN);
  if (chunks.length === 0) return [];

  const hasil: User[] = [];
  await Promise.all(
    chunks.map(async (chunk) => {
      const snap = await getDocs(
        query(collection(db, 'users'), where('email', 'in', chunk))
      );
      snap.forEach((docSnap) => {
        const user = mapDocToUser(docSnap.id, asRecord(docSnap.data()));
        if (user.peran === peran) {
          hasil.push(user);
        }
      });
    })
  );
  return hasil;
}

/**
 * Mengambil daftar akun berdasarkan peran secara bertahap (cursor pagination) untuk mode Single Insert.
 */
export async function fetchUsersPage(params: {
  peran: Peran;
  limitCount?: number;
  cursor?: FirestoreCursor | null;
}): Promise<FirestorePage<User>> {
  const { peran, limitCount = 20, cursor = null } = params;
  const baseQuery = query(collection(db, 'users'), where('peran', '==', peran));
  return fetchQueryPage(baseQuery, limitCount, cursor, (id, data) =>
    mapDocToUser(id, data, peran)
  );
}

/**
 * Menyimpan atau menghapus token FCM pada dokumen pengguna.
 */
export async function simpanFcmTokenUser(
  uid: string,
  fcmToken: string | null
): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { fcmToken });
}
