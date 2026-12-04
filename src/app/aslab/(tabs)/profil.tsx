import React from 'react';

import { ProfilView } from '@/components/profil-view';
import { usePraktikum } from '@/context/praktikum-context';

export default function AslabProfilScreen() {
  const { kelasList, laboratoriumList } = usePraktikum();

  return (
    <ProfilView
      roleLabel="Asisten Laboratorium"
      extraLabel="Ringkasan Sistem"
      extraValue={`${kelasList.length} kelas · ${laboratoriumList.length} ruangan`}
      isAsisten
    />
  );
}
