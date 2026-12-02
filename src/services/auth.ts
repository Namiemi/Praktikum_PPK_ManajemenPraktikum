/**
 * @file auth.ts
 * @description Service autentikasi pengguna 3 peran (aslab/asprak/praktikan) dan
 * langganan profil pengguna dari Cloud Firestore (FR-16, FR-42).
 */

import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User as FirebaseAuthUser,
} from '@react-native-firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from '@react-native-firebase/firestore';

import { auth, db } from '@/lib/firebase';
import {
  LABEL_PERAN,
  PERAN_PENDAFTARAN,
  type Peran,
  type PeranPendaftaran,
  RegisterInput,
  User,
} from '@/types';

/**
 * Berlangganan perubahan status autentikasi Firebase.
 */
export function subscribeAuth(
  callback: (user: FirebaseAuthUser | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

/**
 * Masuk menggunakan email dan password.
 */
export async function login(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

/**
 * Memeriksa `roleWhitelist/{email}` untuk peran aslab/asprak (Sprint 4).
 * Praktikan tidak memerlukan whitelist.
 */
async function validasiWhitelist(
  email: string,
  peran: PeranPendaftaran
): Promise<void> {
  if (peran === 'praktikan') return;

  const whitelistDoc = await getDoc(doc(db, 'roleWhitelist', email));
  if (!whitelistDoc.exists()) {
    throw new Error(
      `Email ini belum terdaftar sebagai ${LABEL_PERAN[peran]}. Hubungi pengajar/PM.`
    );
  }

  const peranWhitelist = whitelistDoc.data()?.peran as PeranPendaftaran | undefined;
  if (peranWhitelist !== peran) {
    const labelTerdaftar = peranWhitelist
      ? LABEL_PERAN[peranWhitelist] ?? peranWhitelist
      : 'peran lain';
    throw new Error(
      `Email ini terdaftar sebagai ${labelTerdaftar}, bukan ${LABEL_PERAN[peran]}.`
    );
  }
}

/**
 * Pendaftaran pengguna baru (aslab / asprak / praktikan).
 * Aslab dan asprak wajib terdaftar pada `roleWhitelist/{email}` dengan peran yang sama.
 */
export async function register(input: RegisterInput): Promise<void> {
  const emailClean = input.email.trim().toLowerCase();

  if (!PERAN_PENDAFTARAN.includes(input.peran as PeranPendaftaran)) {
    throw new Error('Peran yang dipilih tidak valid untuk pendaftaran Sprint 4.');
  }
  const peran = input.peran as PeranPendaftaran;

  // 1. Validasi whitelist sebelum membuat akun agar tidak ada akun Auth yatim.
  await validasiWhitelist(emailClean, peran);

  // 2. Buat akun di Firebase Authentication
  const userCredential = await createUserWithEmailAndPassword(
    auth,
    emailClean,
    input.password
  );
  const user = userCredential.user;

  try {
    // 3. Simpan dokumen profil di Cloud Firestore: users/{uid}
    await setDoc(doc(db, 'users', user.uid), {
      nama: input.nama.trim(),
      nim: input.nim.trim(),
      email: emailClean,
      peran,
      labIds: [],
      fcmToken: null,
      dibuatPada: serverTimestamp(),
    });
  } catch (err) {
    // Bersihkan akun Auth jika penulisan profil gagal
    try {
      await deleteUser(user);
    } catch {
      // Abaikan jika pembersihan akun auth gagal
    }
    throw err;
  }
}

/**
 * Keluar dari sesi login aktif.
 */
export async function logout(): Promise<void> {
  await signOut(auth);
}

function keTanggal(nilai: unknown): Date | undefined {
  if (!nilai || typeof (nilai as { toDate?: unknown }).toDate !== 'function') {
    return undefined;
  }
  return (nilai as { toDate: () => Date }).toDate();
}

function keDaftarLabIds(nilai: unknown): string[] {
  return Array.isArray(nilai)
    ? nilai.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
}

/**
 * Memetakan dokumen `users/{uid}` ke entitas `User`.
 * Field legacy (`kelas`, `kelasId`) tetap dibaca agar layar Sprint 3 berjalan
 * sampai migrasi UI FR-52/FR-53.
 */
function mapProfil(uid: string, data: any): User {
  return {
    id: uid,
    nama: data.nama ?? '',
    nim: data.nim ?? '',
    email: data.email ?? '',
    peran: (data.peran as Peran) ?? 'praktikan',
    labIds: keDaftarLabIds(data.labIds),
    // TODO FR-52: hapus pembacaan field legacy `kelas`.
    kelasId: (data.kelasId as string | null | undefined) ?? (data.kelas as string | null | undefined) ?? null,
    kelas: undefined,
    kelasDiampu: [],
    fcmToken: data.fcmToken ?? null,
    dibuatPada: keTanggal(data.dibuatPada),
  };
}

/**
 * Berlangganan profil dokumen user di `users/{uid}` secara real-time.
 *
 * - Profil baru memakai `labIds` (Sprint 4).
 * - Nama kelas legacy tetap diambil dari `kelas/{kelasId}` bila ada.
 * - Praktikan baru tanpa `kelasId` legacy diberi `kelasId` dari kelas pertama pada
 *   lab pertamanya agar layar Sprint 3 yang memeriksa `currentUser.kelasId` tetap
 *   berfungsi sampai FR-52/FR-53 di-merge. TODO FR-52: hapus fallback ini.
 */
export function subscribeUserProfile(
  uid: string,
  callback: (user: User | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const userRef = doc(db, 'users', uid);
  let unsubKelas: (() => void) | null = null;

  const lepasKelas = () => {
    if (unsubKelas) {
      unsubKelas();
      unsubKelas = null;
    }
  };

  const unsubscribeUser = onSnapshot(
    userRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        lepasKelas();
        callback(null);
        return;
      }
      const data = snapshot.data();
      if (!data) {
        lepasKelas();
        callback(null);
        return;
      }

      const profil = mapProfil(snapshot.id, data);
      lepasKelas();

      // Legacy: praktikan lama masih menyimpan `kelas` (ID kelas) di profil.
      if (profil.kelasId) {
        const kelasId = profil.kelasId;
        unsubKelas = onSnapshot(
          doc(db, 'kelas', kelasId),
          (kelasSnap) => {
            const namaKelas = kelasSnap.exists()
              ? (kelasSnap.data()?.nama as string | undefined)
              : undefined;
            callback({ ...profil, kelas: namaKelas });
          },
          () => callback(profil)
        );
        return;
      }

      // Sprint 4: turunkan kelas perwakilan dari lab pertama praktikan.
      const labPertama = profil.labIds?.[0];
      if (profil.peran === 'praktikan' && labPertama) {
        unsubKelas = onSnapshot(
          query(collection(db, 'kelas'), where('labId', '==', labPertama)),
          (kelasSnaps) => {
            const kandidat = kelasSnaps.docs
              .map((d) => ({
                id: d.id,
                nama: (d.data()?.nama as string | undefined) ?? '',
              }))
              .sort((a, b) => a.nama.localeCompare(b.nama));
            const kelas = kandidat[0];
            callback(
              kelas ? { ...profil, kelasId: kelas.id, kelas: kelas.nama } : profil
            );
          },
          () => callback(profil)
        );
        return;
      }

      callback(profil);
    },
    (error) => {
      if (onError) onError(error);
    }
  );

  return () => {
    unsubscribeUser();
    lepasKelas();
  };
}
