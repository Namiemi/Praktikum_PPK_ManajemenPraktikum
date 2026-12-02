/**
 * @file users.ts
 * @description Service data pengguna untuk kebutuhan Aslab/Asprak: daftar praktikan
 * dan asprak per laboratorium (FR-21, FR-42, FR-48).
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

function mapDocToUser(id: string, data: any, peranDefault?: Peran): User {
  return {
    id,
    nama: data.nama ?? '',
    nim: data.nim ?? '',
    email: data.email ?? '',
    peran: (data.peran as Peran) ?? peranDefault ?? 'praktikan',
    labIds: Array.isArray(data.labIds)
      ? data.labIds.filter((labId: unknown): labId is string => typeof labId === 'string')
      : [],
    // TODO FR-52: hapus pembacaan field kelas legacy.
    kelasId: (data.kelasId as string | null | undefined) ?? (data.kelas as string | null | undefined) ?? null,
    kelas: undefined,
    fcmToken: data.fcmToken ?? null,
  };
}

/** Batas nilai `in` / `array-contains-any` Firestore. */
const BATAS_QUERY_IN = 10;

/**
 * Berlangganan pengguna dengan peran tertentu, diurutkan berdasarkan nama di klien.
 * Query memakai satu field (`peran`) agar tidak memerlukan composite index.
 */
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
      snapshot.forEach((d) => {
        list.push(mapDocToUser(d.id, d.data(), peran));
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
 * @deprecated Sprint 4 memakai `subscribePraktikanByLabIds` / `subscribeAsprakByLabIds`.
 * Dipertahankan agar layar Sprint 3 tetap berjalan sampai FR-52 di-merge.
 * TODO FR-52: hapus.
 *
 * Berlangganan daftar seluruh praktikan yang terdaftar di sistem.
 */
export function subscribePraktikan(
  callback: (praktikanList: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeByPeran('praktikan', callback, onError);
}

/**
 * Berlangganan daftar seluruh asprak yang terdaftar di sistem (Aslab, FR-49/FR-50).
 */
export function subscribeAsprak(
  callback: (asprakList: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeByPeran('asprak', callback, onError);
}

/**
 * Berlangganan daftar praktikan anggota laboratorium tertentu (`users.labIds`).
 * Guard `labIds` kosong mencegah query Firestore yang tidak valid (FR-42, SRS edge case 7).
 */
export function subscribePraktikanByLabIds(
  labIds: readonly string[],
  callback: (praktikanList: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeAnggotaByLabIds('praktikan', labIds, callback, onError);
}

/**
 * Berlangganan daftar asprak anggota laboratorium tertentu (`users.labIds`).
 */
export function subscribeAsprakByLabIds(
  labIds: readonly string[],
  callback: (asprakList: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeAnggotaByLabIds('asprak', labIds, callback, onError);
}

function subscribeAnggotaByLabIds(
  peran: 'praktikan' | 'asprak',
  labIds: readonly string[],
  callback: (list: User[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (labIds.length === 0) {
    callback([]);
    return () => {};
  }

  // Lebih dari 10 lab: ambil semua pengguna berperan sama lalu saring di klien.
  if (labIds.length > BATAS_QUERY_IN) {
    return subscribeByPeran(
      peran,
      (list) =>
        callback(
          list.filter((u) =>
            (u.labIds ?? []).some((labId) => labIds.includes(labId))
          )
        ),
      onError
    );
  }

  const q = query(
    collection(db, 'users'),
    where('labIds', 'array-contains-any', [...labIds])
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: User[] = [];
      snapshot.forEach((d) => {
        const user = mapDocToUser(d.id, d.data(), peran);
        if (user.peran === peran) list.push(user);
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
 * @deprecated Penugasan peserta manual dihapus pada Sprint 4; peserta kelas adalah
 * seluruh `laboratorium.praktikanIds` dari lab kelas terkait.
 * TODO FR-52: hapus setelah UI kelas migrasi.
 *
 * Sengaja tidak menulis ke Firestore dan selalu melempar error agar pemanggil lama
 * tidak diam-diam menulis skema Sprint 3.
 */
export async function setKelasPraktikan(
  uid: string,
  kelasId: string | null
): Promise<void> {
  throw new Error(
    `Penugasan kelas manual sudah tidak didukung (uid=${uid}, kelasId=${kelasId ?? 'null'}). ` +
      'Gunakan fitur pindah praktikan antar laboratorium.'
  );
}

/**
 * Menyimpan token FCM terbaru pada dokumen pengguna.
 * Dipisahkan dari service notifikasi agar mudah dipakai ulang.
 */
export async function simpanFcmTokenUser(
  uid: string,
  fcmToken: string | null
): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { fcmToken });
}
