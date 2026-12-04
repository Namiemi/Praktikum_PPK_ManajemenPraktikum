import React from 'react';

import { ProfilView } from '@/components/profil-view';
import { usePraktikum } from '@/context/praktikum-context';

export default function PraktikanProfilScreen() {
  const { kelasList } = usePraktikum();
  const kelas =
    kelasList.length > 0
      ? kelasList.map((k) => k.nama).join(', ')
      : 'Belum terdaftar';

  return (
    <ProfilView
      roleLabel="Praktikan"
      extraLabel="Kelas"
      extraValue={kelas}
    />
  );
}
