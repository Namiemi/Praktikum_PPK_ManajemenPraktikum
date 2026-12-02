/**
 * @file praktikum-context.tsx
 * @description State management real-time data praktikum sesuai peran Sprint 4:
 * Aslab (shared admin), Asprak (per `labIds`), dan Praktikan (per `labIds`).
 * (FR-17, FR-42, FR-54)
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { useAuth } from '@/context/auth-context';
import {
  ajukanIzin as serviceAjukanIzin,
  bukaSesi as serviceBukaSesi,
  catatPresensi as serviceCatatPresensi,
  hitungJarakMeter,
  putuskanIzin as servicePutuskanIzin,
  subscribeIzinAsisten,
  subscribeIzinByLabIds,
  subscribeIzinPraktikan,
  subscribeKelasAsisten,
  subscribeKelasByLabIds,
  subscribeKelasById,
  subscribeKode,
  subscribeLaboratorium,
  subscribePembayaranByPraktikan,
  subscribePraktikan,
  subscribePraktikanByLabIds,
  subscribePresensiSaya,
  subscribePresensiSesi,
  subscribeSesiAsisten,
  subscribeSesiKelas,
  subscribeSesiLaboratorium,
  subscribeSemuaIzin,
  subscribeSemuaKelas,
  subscribeSemuaPembayaran,
  subscribeSemuaSesi,
  subscribeSemuaTagihan,
  subscribeTagihanByLabIds,
  subscribeTagihanByPraktikan,
  tutupSesi as serviceTutupSesi,
} from '@/services';
import {
  ActionResult,
  HasilAI,
  Izin,
  Kelas,
  Laboratorium,
  NOMINAL_DENDA_DEFAULT,
  PraktikumContextType,
  Presensi,
  SesiPraktikum,
  TagihanDenda,
  TransaksiPembayaran,
  User,
} from '@/types';
import { getErrorCode, getErrorMessage, isPermissionDenied } from '@/utils/errors';
import {
  validateAlasanIzin,
  validateKodePresensi,
  validateWaktuBukaSesi,
} from '@/utils/validation';

const PraktikumContext = createContext<PraktikumContextType | undefined>(
  undefined
);

/** Kelompok peran efektif; alias legacy `asisten` diperlakukan sebagai Asprak. */
type KelompokPeran = 'aslab' | 'asprak' | 'praktikan';

function kelompokPeran(peran: User['peran']): KelompokPeran {
  // TODO FR-52: hapus cabang alias `asisten`.
  if (peran === 'aslab') return 'aslab';
  if (peran === 'praktikan') return 'praktikan';
  return 'asprak';
}

export const PraktikumProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { currentUser, logout: authLogout } = useAuth();

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTrigger, setRetryTrigger] = useState<number>(0);

  const [rawSesiList, setRawSesiList] = useState<SesiPraktikum[]>([]);
  const [semuaSesiList, setSemuaSesiList] = useState<SesiPraktikum[]>([]);
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [izinList, setIzinList] = useState<Izin[]>([]);
  const [praktikanList, setPraktikanList] = useState<User[]>([]);
  const [laboratoriumList, setLaboratoriumList] = useState<Laboratorium[]>([]);
  const [tagihanList, setTagihanList] = useState<TagihanDenda[]>([]);
  const [pembayaranList, setPembayaranList] = useState<TransaksiPembayaran[]>(
    []
  );

  // Map kode presensi per sesi (Asprak/Aslab): sesiId -> kode
  const [kodeMap, setKodeMap] = useState<Record<string, string>>({});

  // Map riwayat presensi: sesiId -> Presensi[]
  const [presensiMap, setPresensiMap] = useState<Record<string, Presensi[]>>({});

  const daftarLabIds = currentUser?.labIds ?? [];
  const labIdsKey = daftarLabIds.join(',');

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
    setRetryTrigger((prev) => prev + 1);
  }, []);

  // Cleanup sub-listeners sesi saat unmount atau refresh
  const sesiListenersRef = useRef<Record<string, () => void>>({});

  useEffect(() => {
    const activeSubscribers = sesiListenersRef.current;
    return () => {
      Object.values(activeSubscribers).forEach((unsub) => unsub());
      sesiListenersRef.current = {};
    };
  }, [currentUser?.id, retryTrigger]);

  // Efek utama berlangganan data Firestore berdasarkan peran (FR-42)
  useEffect(() => {
    if (!currentUser) return; // Provider di-remount saat login/logout (lihat _layout)

    const unsubs: (() => void)[] = [];
    const peran = kelompokPeran(currentUser.peran);
    const isLegacyAsisten = currentUser.peran === 'asisten';
    const uid = currentUser.id;

    const handleError = (err: unknown) => {
      setError(getErrorMessage(err));
      setLoading(false);
    };

    const selesaiMuat = () => setLoading(false);

    // Sub-listener presensi + kode untuk sesi yang sudah pernah dibuka.
    // Kode rahasia hanya boleh dibaca Asprak (FR-46, §6.1); Aslab tidak berlangganan.
    const pasangListenerSesi = (
      list: SesiPraktikum[],
      includeKode: boolean
    ) => {
      list.forEach((sesi) => {
        if (sesi.status === 'BELUM_DIBUKA') return;

        const listenerKey = `sesi_${sesi.id}`;
        if (sesiListenersRef.current[listenerKey]) return;

        const unsubKode =
          includeKode && sesi.status === 'DIBUKA'
            ? subscribeKode(sesi.id, (kode) => {
                if (kode) {
                  setKodeMap((prev) => ({ ...prev, [sesi.id]: kode }));
                }
              })
            : null;

        const unsubPresensi = subscribePresensiSesi(sesi.id, (presensiItems) => {
          setPresensiMap((prev) => ({ ...prev, [sesi.id]: presensiItems }));
        });

        sesiListenersRef.current[listenerKey] = () => {
          if (unsubKode) unsubKode();
          unsubPresensi();
        };
      });
    };

    // Presensi milik sendiri untuk praktikan.
    const pasangListenerPresensiSaya = (list: SesiPraktikum[]) => {
      list.forEach((sesi) => {
        const listenerKey = `presensi_prak_${sesi.id}`;
        if (sesiListenersRef.current[listenerKey]) return;

        sesiListenersRef.current[listenerKey] = subscribePresensiSaya(
          sesi.id,
          uid,
          (p) => {
            setPresensiMap((prev) => ({
              ...prev,
              [sesi.id]: p ? [p] : [],
            }));
          }
        );
      });
    };

    // Laboratorium berlaku untuk semua peran (peta & info sesi).
    unsubs.push(
      subscribeLaboratorium((list) => setLaboratoriumList(list), handleError)
    );

    if (peran === 'aslab') {
      // Aslab: shared admin seluruh lab/sesi/kelas/izin/tagihan/pembayaran.
      unsubs.push(
        subscribeSemuaSesi(
          (list) => {
            setSemuaSesiList(list);
            setRawSesiList(list);
            pasangListenerSesi(list, false);
            selesaiMuat();
          },
          handleError
        )
      );
      unsubs.push(
        subscribeSemuaKelas((list) => setKelasList(list), handleError)
      );
      unsubs.push(
        subscribePraktikan((list) => setPraktikanList(list), handleError)
      );
      unsubs.push(subscribeSemuaIzin((list) => setIzinList(list), handleError));
      unsubs.push(
        subscribeSemuaTagihan((list) => setTagihanList(list), handleError)
      );
      unsubs.push(
        subscribeSemuaPembayaran((list) => setPembayaranList(list), handleError)
      );
    } else if (peran === 'asprak') {
      // Asprak: seluruh akses berbasis `currentUser.labIds`, bukan sesi.asprakId.
      // `pembayaran` hanya boleh dibaca pemilik atau Aslab (FR-46), jadi Asprak
      // tidak berlangganan koleksi ini (lihat `pembayaranListTampil`).
      if (daftarLabIds.length === 0) {
        if (isLegacyAsisten) {
          // TODO FR-52: fallback data Sprint 3 (akun lama tanpa labIds).
          unsubs.push(
            subscribeSesiAsisten(
              uid,
              (list) => {
                setRawSesiList(list);
                pasangListenerSesi(list, true);
                selesaiMuat();
              },
              handleError
            )
          );
          unsubs.push(
            subscribeKelasAsisten(uid, (list) => setKelasList(list), handleError)
          );
          unsubs.push(
            subscribePraktikan((list) => setPraktikanList(list), handleError)
          );
          unsubs.push(
            subscribeIzinAsisten(uid, (list) => setIzinList(list), handleError)
          );
        }
        // Asprak baru tanpa lab: empty guard, tanpa query Firestore.
      } else {
        unsubs.push(
          subscribeSesiLaboratorium(
            daftarLabIds,
            (list) => {
              setRawSesiList(list);
              pasangListenerSesi(list, true);
              selesaiMuat();
            },
            handleError
          )
        );
        unsubs.push(
          subscribeSemuaSesi((list) => setSemuaSesiList(list), handleError)
        );
        unsubs.push(
          subscribeKelasByLabIds(
            daftarLabIds,
            (list) => setKelasList(list),
            handleError
          )
        );
        unsubs.push(
          subscribePraktikanByLabIds(
            daftarLabIds,
            (list) => setPraktikanList(list),
            handleError
          )
        );
        unsubs.push(
          subscribeIzinByLabIds(
            daftarLabIds,
            (list) => setIzinList(list),
            handleError
          )
        );
        unsubs.push(
          subscribeTagihanByLabIds(
            daftarLabIds,
            (list) => setTagihanList(list),
            handleError
          )
        );
      }
    } else {
      // Praktikan: jadwal dari `labIds`; tagihan & pembayaran tetap via praktikanId.
      if (daftarLabIds.length > 0) {
        unsubs.push(
          subscribeSesiLaboratorium(
            daftarLabIds,
            (list) => {
              setRawSesiList(list);
              pasangListenerPresensiSaya(list);
              selesaiMuat();
            },
            handleError
          )
        );
        unsubs.push(
          subscribeKelasByLabIds(
            daftarLabIds,
            (list) => setKelasList(list),
            handleError
          )
        );
      } else if (currentUser.kelasId) {
        // TODO FR-52: fallback data Sprint 3 (praktikan lama berbasis kelas).
        const kelasId = currentUser.kelasId;
        unsubs.push(
          subscribeSesiKelas(
            kelasId,
            (list) => {
              setRawSesiList(list);
              pasangListenerPresensiSaya(list);
              selesaiMuat();
            },
            handleError
          )
        );
        unsubs.push(
          subscribeKelasById(
            kelasId,
            (k) => setKelasList(k ? [k] : []),
            handleError
          )
        );
      }
      unsubs.push(
        subscribeSemuaSesi((list) => setSemuaSesiList(list), handleError)
      );
      unsubs.push(
        subscribeIzinPraktikan(uid, (list) => setIzinList(list), handleError)
      );
      unsubs.push(
        subscribeTagihanByPraktikan(
          uid,
          (list) => setTagihanList(list),
          handleError
        )
      );
      unsubs.push(
        subscribePembayaranByPraktikan(
          uid,
          (list) => setPembayaranList(list),
          handleError
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentUser?.id,
    currentUser?.peran,
    currentUser?.kelasId,
    labIdsKey,
    retryTrigger,
  ]);

  /**
   * Bila peran memang tidak punya sumber data sama sekali (mis. Asprak baru tanpa
   * lab, Praktikan tanpa lab & kelas), jangan biarkan layar tertahan di loading.
   */
  const loadingEfektif = (() => {
    if (!currentUser) return false;
    const peran = kelompokPeran(currentUser.peran);
    if (peran === 'aslab') return loading;
    if (peran === 'asprak' && currentUser.peran === 'asisten') return loading;
    if (peran === 'praktikan' && currentUser.kelasId) return loading;
    return daftarLabIds.length > 0 ? loading : false;
  })();

  // Enrich sesiList dengan totalPraktikan dan kodePresensi
  const sesiList: SesiPraktikum[] = rawSesiList.map((sesi) => {
    const totalPraktikan =
      currentUser && kelompokPeran(currentUser.peran) !== 'praktikan'
        ? praktikanList.filter(
            (p) =>
              (sesi.labId && (p.labIds ?? []).includes(sesi.labId)) ||
              // TODO FR-52: hapus fallback kelas legacy.
              (!!sesi.kelasId && p.kelasId === sesi.kelasId)
          ).length
        : 0;

    return {
      ...sesi,
      kodePresensi: kodeMap[sesi.id],
      totalPraktikan,
    };
  });

  // Flat presensi list
  const presensiList: Presensi[] = Object.values(presensiMap).flat();

  // FR-08 / FR-22 / FR-54: Buka Sesi Praktikum
  const bukaSesi = async (
    sesiId: string
  ): Promise<ActionResult<SesiPraktikum>> => {
    if (!currentUser || kelompokPeran(currentUser.peran) !== 'asprak') {
      return {
        success: false,
        message: 'Hanya Asprak yang dapat membuka sesi praktikum.',
      };
    }

    const sesi = rawSesiList.find((s) => s.id === sesiId);
    if (!sesi) {
      return { success: false, message: 'Sesi praktikum tidak ditemukan.' };
    }

    if (sesi.status !== 'BELUM_DIBUKA') {
      return {
        success: false,
        message: 'Hanya sesi yang belum dibuka yang dapat dibuka.',
      };
    }

    const errWaktu = validateWaktuBukaSesi(
      sesi.tanggal,
      sesi.jamMulai,
      sesi.jamSelesai
    );
    if (errWaktu) {
      return { success: false, message: errWaktu };
    }

    try {
      const kode = await serviceBukaSesi(sesiId);
      const updatedSesi: SesiPraktikum = {
        ...sesi,
        status: 'DIBUKA',
        kodePresensi: kode,
        dibukaPada: new Date(),
      };
      return {
        success: true,
        message: 'Sesi praktikum berhasil dibuka.',
        data: updatedSesi,
      };
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(err, 'Gagal membuka sesi praktikum.'),
      };
    }
  };

  // FR-08 / FR-22: Tutup Sesi Praktikum
  const tutupSesi = async (
    sesiId: string
  ): Promise<ActionResult<SesiPraktikum>> => {
    if (!currentUser || kelompokPeran(currentUser.peran) !== 'asprak') {
      return {
        success: false,
        message: 'Hanya Asprak yang dapat menutup sesi praktikum.',
      };
    }

    const sesi = rawSesiList.find((s) => s.id === sesiId);
    if (!sesi) {
      return { success: false, message: 'Sesi tidak ditemukan.' };
    }

    if (sesi.status !== 'DIBUKA') {
      return {
        success: false,
        message: 'Hanya sesi yang dibuka yang dapat ditutup.',
      };
    }

    try {
      await serviceTutupSesi(sesiId);
      const updatedSesi: SesiPraktikum = {
        ...sesi,
        status: 'DITUTUP',
      };
      return {
        success: true,
        message: 'Sesi praktikum berhasil ditutup.',
        data: updatedSesi,
      };
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(err, 'Gagal menutup sesi praktikum.'),
      };
    }
  };

  // FR-12 / FR-26 / FR-37 / FR-54: Presensi + kalkulasi keterlambatan + denda
  const presensi = async (
    sesiId: string,
    kodeInput: string,
    latitude?: number,
    longitude?: number
  ): Promise<ActionResult<Presensi>> => {
    if (!currentUser || currentUser.peran !== 'praktikan') {
      return {
        success: false,
        message: 'Hanya praktikan yang dapat melakukan presensi.',
      };
    }

    const sesi = rawSesiList.find((s) => s.id === sesiId);
    if (!sesi) {
      return { success: false, message: 'Sesi praktikum tidak ditemukan.' };
    }

    if (sesi.status === 'BELUM_DIBUKA') {
      return {
        success: false,
        message: 'Sesi praktikum belum dibuka oleh Asprak.',
      };
    }
    if (sesi.status === 'DITUTUP') {
      return {
        success: false,
        message: 'Sesi praktikum sudah ditutup.',
      };
    }

    const errKode = validateKodePresensi(kodeInput);
    if (errKode) {
      return { success: false, message: errKode };
    }

    if (hasPraktikanPresensi(sesiId, currentUser.id)) {
      return {
        success: false,
        message: 'Anda sudah melakukan presensi pada sesi ini.',
      };
    }

    const izinSesi = izinList.find(
      (i) => i.sesiId === sesiId && i.praktikanId === currentUser.id
    );
    if (izinSesi?.status === 'diterima') {
      return {
        success: false,
        message:
          'Presensi tidak diperlukan: izin Anda untuk sesi ini sudah diterima (bebas denda).',
      };
    }

    if (
      latitude === undefined ||
      latitude === null ||
      longitude === undefined ||
      longitude === null
    ) {
      return {
        success: false,
        message: 'Lokasi belum tersedia. Aktifkan GPS dan coba lagi.',
      };
    }

    if (!sesi.labId) {
      return {
        success: false,
        message: 'Sesi ini belum terhubung ke laboratorium.',
      };
    }

    const laboratorium = laboratoriumList.find((lab) => lab.id === sesi.labId);
    if (!laboratorium) {
      return {
        success: false,
        message: 'Data laboratorium tidak ditemukan.',
      };
    }

    const jarakMeter = hitungJarakMeter(
      latitude,
      longitude,
      laboratorium.latitude,
      laboratorium.longitude
    );

    if (jarakMeter > laboratorium.radius) {
      return {
        success: false,
        message: `Anda berada di luar radius laboratorium (jarak ${jarakMeter} m, maksimal ${laboratorium.radius} m).`,
      };
    }

    try {
      const dataPresensi = await serviceCatatPresensi({
        sesi,
        laboratorium,
        user: currentUser,
        kode: kodeInput,
        latitude,
        longitude,
        jarakMeter,
        dalamRadius: true,
      });

      const nominalDenda =
        laboratorium.nominalDenda ?? NOMINAL_DENDA_DEFAULT;
      const pesan = dataPresensi.terlambat
        ? `Presensi tercatat pukul ${dataPresensi.waktuPresensi}. Anda terlambat ${dataPresensi.menitTerlambat} menit, denda Rp ${nominalDenda.toLocaleString('id-ID')}.`
        : `Presensi berhasil dicatat pukul ${dataPresensi.waktuPresensi}`;

      return {
        success: true,
        message: pesan,
        data: dataPresensi,
      };
    } catch (err) {
      if (isPermissionDenied(err)) {
        return {
          success: false,
          message:
            'Kode presensi salah atau sesi sudah tidak dibuka. Periksa kembali kode dari Asprak.',
        };
      }
      // Error aplikasi tanpa kode Firebase sudah membawa pesan ramah dari service.
      if (err instanceof Error && !getErrorCode(err)) {
        return { success: false, message: err.message };
      }
      return {
        success: false,
        message: getErrorMessage(err, 'Gagal mencatat presensi.'),
      };
    }
  };

  // FR-28: Pengajuan Izin Praktikan
  const ajukanIzin = async (
    sesiId: string,
    alasan: string,
    hasilAI?: HasilAI
  ): Promise<ActionResult<Izin>> => {
    if (!currentUser || currentUser.peran !== 'praktikan') {
      return {
        success: false,
        message: 'Hanya praktikan yang dapat mengajukan izin.',
      };
    }

    const errAlasan = validateAlasanIzin(alasan);
    if (errAlasan) {
      return { success: false, message: errAlasan };
    }

    const sesi = rawSesiList.find((s) => s.id === sesiId);
    if (!sesi) {
      return { success: false, message: 'Sesi praktikum tidak ditemukan.' };
    }

    if (sesi.status === 'DITUTUP') {
      return {
        success: false,
        message: 'Tidak dapat mengajukan izin pada sesi yang telah ditutup.',
      };
    }

    if (hasPraktikanPresensi(sesiId, currentUser.id)) {
      return {
        success: false,
        message: 'Anda sudah tercatat hadir pada sesi ini.',
      };
    }

    const izinId = `${sesiId}_${currentUser.id}`;
    if (izinList.some((i) => i.id === izinId)) {
      return {
        success: false,
        message: 'Anda sudah mengajukan izin untuk sesi ini.',
      };
    }

    try {
      const dataIzin = await serviceAjukanIzin(
        sesi,
        currentUser,
        alasan,
        hasilAI
      );
      return {
        success: true,
        message: 'Pengajuan izin berhasil dikirim.',
        data: dataIzin,
      };
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(err, 'Gagal mengajukan izin.'),
      };
    }
  };

  // FR-24 / FR-46: Putuskan Izin hanya oleh Asprak anggota lab terkait.
  const putuskanIzin = async (
    izinId: string,
    keputusan: 'diterima' | 'ditolak',
    catatan?: string
  ): Promise<ActionResult<Izin>> => {
    if (!currentUser || kelompokPeran(currentUser.peran) !== 'asprak') {
      return {
        success: false,
        message:
          'Hanya Asprak anggota laboratorium yang dapat memutuskan pengajuan izin.',
      };
    }

    const targetIzin = izinList.find((i) => i.id === izinId);
    if (!targetIzin) {
      return { success: false, message: 'Data permohonan izin tidak ditemukan.' };
    }

    const labIds = currentUser.labIds ?? [];
    if (!targetIzin.labId || !labIds.includes(targetIzin.labId)) {
      return {
        success: false,
        message: 'Anda bukan anggota laboratorium pengaju izin ini.',
      };
    }

    try {
      await servicePutuskanIzin(izinId, keputusan, currentUser.id, catatan);
      const updatedIzin: Izin = {
        ...targetIzin,
        status: keputusan,
        catatanAsisten: catatan,
        diputuskanOleh: currentUser.id,
        diputuskanPada: new Date(),
      };
      return {
        success: true,
        message: `Izin berhasil ${keputusan === 'diterima' ? 'disetujui' : 'ditolak'}.`,
        data: updatedIzin,
      };
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(err, 'Gagal memproses keputusan izin.'),
      };
    }
  };

  const getSesiById = (sesiId: string) => {
    return sesiList.find((s) => s.id === sesiId);
  };

  const getPresensiBySesi = (sesiId: string) => {
    return presensiMap[sesiId] ?? [];
  };

  const getPresensiByPraktikan = (praktikanId: string) => {
    return presensiList.filter((p) => p.praktikanId === praktikanId);
  };

  const hasPraktikanPresensi = (sesiId: string, praktikanId: string) => {
    const list = presensiMap[sesiId] ?? [];
    return list.some((p) => p.praktikanId === praktikanId);
  };

  const getIzinBySesi = (sesiId: string) => {
    return izinList.filter((i) => i.sesiId === sesiId);
  };

  // Asprak tidak boleh membaca `pembayaran` (FR-46); expose array kosong agar
  // tidak ada data lama yang bocor bila peran berganti tanpa remount.
  const pembayaranListTampil =
    currentUser && kelompokPeran(currentUser.peran) === 'asprak'
      ? []
      : pembayaranList;

  const logout = async () => {
    setLaboratoriumList([]);
    setSemuaSesiList([]);
    setTagihanList([]);
    setPembayaranList([]);
    await authLogout();
  };

  return (
    <PraktikumContext.Provider
      value={{
        currentUser,
        loading: loadingEfektif,
        error,
        retry,
        sesiList,
        semuaSesiList,
        presensiList,
        kelasList,
        izinList,
        praktikanList,
        laboratoriumList,
        tagihanList,
        pembayaranList: pembayaranListTampil,
        logout,
        bukaSesi,
        tutupSesi,
        presensi,
        ajukanIzin,
        putuskanIzin,
        getSesiById,
        getPresensiBySesi,
        getPresensiByPraktikan,
        hasPraktikanPresensi,
        getIzinBySesi,
      }}
    >
      {children}
    </PraktikumContext.Provider>
  );
};

export function usePraktikum(): PraktikumContextType {
  const context = useContext(PraktikumContext);
  if (!context) {
    throw new Error('usePraktikum harus digunakan dalam PraktikumProvider.');
  }
  return context;
}
