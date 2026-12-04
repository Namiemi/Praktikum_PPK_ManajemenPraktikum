import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { ImportAnggotaView } from '@/components/aslab/import-anggota-view';

export default function ImportPraktikanScreen() {
  const { kelasId } = useLocalSearchParams<{ kelasId?: string }>();
  return <ImportAnggotaView peranTarget="praktikan" initialKelasId={kelasId} />;
}
