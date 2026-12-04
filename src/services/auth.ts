/**
 * @file auth.ts
 * @description Service autentikasi pengguna 3 peran (`aslab`, `asprak`, `praktikan`)
 * dan langganan profil pengguna di `users/{uid}`.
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
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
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
import { asDate, asRecord, asString, type DocRecord } from './firestore-helpers';

export function subscribeAuth(
  callback: (user: FirebaseAuthUser | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function login(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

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
 * Pendaftaran pengguna baru (`aslab` / `asprak` / `praktikan`).
 * Aslab dan Asprak wajib terdaftar pada `roleWhitelist/{email}`.
 */
export async function register(input: RegisterInput): Promise<void> {
  const emailClean = input.email.trim().toLowerCase();

  if (!PERAN_PENDAFTARAN.includes(input.peran as PeranPendaftaran)) {
    throw new Error('Peran yang dipilih tidak valid.');
  }
  const peran = input.peran as PeranPendaftaran;

  await validasiWhitelist(emailClean, peran);

  const userCredential = await createUserWithEmailAndPassword(
    auth,
    emailClean,
    input.password
  );
  const user = userCredential.user;

  try {
    await setDoc(doc(db, 'users', user.uid), {
      nama: input.nama.trim(),
      nim: input.nim.trim(),
      email: emailClean,
      peran,
      fcmToken: null,
      dibuatPada: serverTimestamp(),
    });
  } catch (err) {
    try {
      await deleteUser(user);
    } catch {
      // Abaikan bila pembersihan akun auth gagal.
    }
    throw err;
  }
}

export async function logout(): Promise<void> {
  await signOut(auth);
}

function mapProfil(uid: string, data: DocRecord): User {
  const peranRaw = asString(data.peran, 'praktikan');
  const peran: Peran =
    peranRaw === 'aslab' || peranRaw === 'asprak' ? peranRaw : 'praktikan';

  return {
    id: uid,
    nama: asString(data.nama),
    nim: asString(data.nim),
    email: asString(data.email),
    peran,
    fcmToken: typeof data.fcmToken === 'string' ? data.fcmToken : null,
    dibuatPada: asDate(data.dibuatPada),
  };
}

/**
 * Berlangganan profil dokumen `users/{uid}` secara real-time.
 */
export function subscribeUserProfile(
  uid: string,
  callback: (user: User | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      const data = snapshot.data();
      if (!data) {
        callback(null);
        return;
      }
      callback(mapProfil(snapshot.id, asRecord(data)));
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}
