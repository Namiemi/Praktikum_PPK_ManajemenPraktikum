import { useMemo, useState } from 'react';

import { usePraktikum } from '@/context/praktikum-context';
import { Kelas, KelasAnggota } from '@/types';

export interface KelasAnggotaRingkas {
  praktikan: KelasAnggota[];
  asprak: KelasAnggota[];
}

/**
 * Custom hook read-only daftar kelas Asprak (FR-21, FR-52).
 * Pengelolaan kelas dan keanggotaan dipusatkan pada Aslab; Asprak hanya melihat
 * kelas yang diampu dan daftar pesertanya.
 */
export function useKelolaKelas() {
  const {
    currentUser,
    kelasList,
    kelasAnggotaList,
    loading,
    error,
    retry,
  } = usePraktikum();

  const [selectedKelasId, setSelectedKelasId] = useState<string | null>(null);

  const anggotaPerKelas = useMemo(() => {
    const map = new Map<string, KelasAnggotaRingkas>();
    for (const item of kelasAnggotaList) {
      const existing = map.get(item.kelasId) ?? { praktikan: [], asprak: [] };
      if (item.peran === 'praktikan') {
        existing.praktikan.push(item);
      } else {
        existing.asprak.push(item);
      }
      map.set(item.kelasId, existing);
    }
    return map;
  }, [kelasAnggotaList]);

  const selectedKelas: Kelas | null = useMemo(
    () => kelasList.find((k) => k.id === selectedKelasId) ?? null,
    [kelasList, selectedKelasId]
  );

  const getAnggotaByKelas = (kelasId: string): KelasAnggotaRingkas =>
    anggotaPerKelas.get(kelasId) ?? { praktikan: [], asprak: [] };

  return {
    currentUser,
    kelasList,
    selectedKelas,
    selectedKelasId,
    setSelectedKelasId,
    getAnggotaByKelas,
    loading,
    error,
    retry,
  };
}
