/**
 * @file users.ts
 * @description Service data pengguna untuk kebutuhan Aslab (daftar akun praktikan & asprak)
 * serta pembaruan `fcmToken`. Keanggotaan kelas dikelola terpisah di `kelasAnggota`.
 */

import {
  collection,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { Peran, User } from '@/types';
import { asDate, asRecord, asString, type DocRecord } from './firestore-helpers';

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
 * Berlangganan daftar seluruh akun praktikan terdaftar (khusus Aslab).
 */
export function subscribePraktikan(
  callback: (praktikanList: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeByPeran('praktikan', callback, onError);
}

/**
 * Berlangganan daftar seluruh akun asprak terdaftar (khusus Aslab).
 */
export function subscribeAsprak(
  callback: (asprakList: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeByPeran('asprak', callback, onError);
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
