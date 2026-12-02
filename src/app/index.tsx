import { Redirect } from 'expo-router';
import React from 'react';

import { LoadingState } from '@/components/loading-state';
import { useAuth } from '@/context/auth-context';

export default function IndexScreen() {
  const { currentUser, initializing } = useAuth();

  if (initializing) {
    return <LoadingState pesan="Memuat status autentikasi..." />;
  }

  if (!currentUser) {
    return <Redirect href="/(auth)/login" />;
  }

  // TODO FR-47: arahkan aslab ke dashboard Aslab.
  if (currentUser.peran !== 'praktikan') {
    return <Redirect href="/asprak/jadwal" />;
  }

  return <Redirect href="/praktikan/jadwal" />;
}
