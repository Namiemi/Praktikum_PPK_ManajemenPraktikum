/**
 * @file auth-context.tsx
 * @description State management autentikasi pengguna dan pemantauan sesi login Firebase (FR-16, SRS-14, SRS-16).
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { User as FirebaseAuthUser } from '@react-native-firebase/auth';

import { auth } from '@/lib/firebase';
import {
  login as serviceLogin,
  logout as serviceLogout,
  register as serviceRegister,
  subscribeAuth,
  subscribeUserProfile,
} from '@/services/auth';
import { RegisterInput, User } from '@/types';
import { getErrorCode, getErrorMessage, PESAN_DEFAULT } from '@/utils/errors';

export interface AuthContextType {
  firebaseUser: FirebaseAuthUser | null;
  currentUser: User | null;
  initializing: boolean;
  error: string | null;
  clearError: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [firebaseUser, setFirebaseUser] =
    useState<FirebaseAuthUser | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const unsubsProfileRef = useRef<(() => void) | null>(null);
  const isRegisteringRef = useRef(false);

  const detachProfile = useCallback(() => {
    if (unsubsProfileRef.current) {
      unsubsProfileRef.current();
      unsubsProfileRef.current = null;
    }
  }, []);

  const attachProfile = useCallback(
    (fbUser: FirebaseAuthUser) => {
      detachProfile();
      unsubsProfileRef.current = subscribeUserProfile(
        fbUser.uid,
        (userProfile) => {
          if (!userProfile) {
            setCurrentUser(null);
            // Saat register(), auth terbuat sedikit sebelum setDoc users/{uid} selesai.
            if (!isRegisteringRef.current) {
              setError(
                'Profil akun belum ditemukan di database. Hubungi pengajar/PM atau daftar ulang.'
              );
            }
            setInitializing(false);
            return;
          }
          setError(null);
          setCurrentUser(userProfile);
          setInitializing(false);
        },
        (err) => {
          setCurrentUser(null);
          setError(getErrorMessage(err));
          setInitializing(false);
        }
      );
    },
    [detachProfile]
  );

  useEffect(() => {
    const unsubsAuth = subscribeAuth((fbUser) => {
      setFirebaseUser(fbUser);

      if (!fbUser) {
        detachProfile();
        setCurrentUser(null);
        setInitializing(false);
      } else {
        attachProfile(fbUser);
      }
    });

    return () => {
      unsubsAuth();
      detachProfile();
    };
  }, [attachProfile, detachProfile]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const login = async (email: string, password: string) => {
    setError(null);
    const prevUid = auth.currentUser?.uid;
    try {
      await serviceLogin(email, password);
      // Jika UID sama dengan sesi sebelumnya yang profilnya sempat gagal dimuat,
      // onAuthStateChanged tidak terpanggil ulang sehingga listener perlu dipasang ulang.
      if (auth.currentUser && auth.currentUser.uid === prevUid && !currentUser) {
        attachProfile(auth.currentUser);
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      throw new Error(msg);
    }
  };

  const register = async (input: RegisterInput) => {
    setError(null);
    isRegisteringRef.current = true;
    try {
      await serviceRegister(input);
    } catch (err) {
      const code = getErrorCode(err);
      const msg = code
        ? getErrorMessage(err)
        : err instanceof Error && err.message
          ? err.message
          : PESAN_DEFAULT;
      setError(msg);
      throw new Error(msg);
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const logout = async () => {
    setError(null);
    detachProfile();
    await serviceLogout();
    setCurrentUser(null);
    setFirebaseUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        currentUser,
        initializing,
        error,
        clearError,
        login,
        logout,
        register,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return context;
}
