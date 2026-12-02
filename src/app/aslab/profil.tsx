import React from 'react';

import { ProfilView } from '@/components/profil-view';
import { usePraktikum } from '@/context/praktikum-context';

export default function AslabProfilScreen() {
  const { laboratoriumList } = usePraktikum();

  return (
    <ProfilView
      roleLabel="Asisten Laboratorium"
      extraLabel="Laboratorium Dikelola"
      extraValue={`${laboratoriumList.length} laboratorium`}
      isAsisten
    />
  );
}
