import React from 'react';

import { ProfilView } from '@/components/profil-view';
import { usePraktikum } from '@/context/praktikum-context';

export default function AsprakProfilScreen() {
  const { kelasList } = usePraktikum();
  const kelasDiampu =
    kelasList.length > 0 ? kelasList.map((k) => k.nama).join(', ') : '-';

  return (
    <ProfilView
      roleLabel="Asisten Praktikum"
      extraLabel="Kelas Diampu"
      extraValue={kelasDiampu}
      isAsisten
    />
  );
}
