/**
 * @file praktikum-context.tsx
 * @description State management real-time data praktikum v2 berbasis `kelasAnggota`
 * dan `konfigurasi/denda`. Memastikan cleanup seluruh listener sebelum `signOut` (#3, #4).
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useAuth } from '@/context/auth-context';
import {
  ajukanIzin as serviceAjukanIzin,
  bukaSesi as serviceBukaSesi,
  catatPresensi as serviceCatatPresensi,
  fetchPresensiPraktikanBySesiIds,
  hitungJarakMeter,
  KONFIGURASI_DENDA_DEFAULT,
  putuskanIzin as servicePutuskanIzin,
  subscribeAnggotaByKelasIds,
  subscribeAnggotaByUser,
  subscribeIzinByKelasIds,
  subscribeIzinPraktikan,
  subscribeKelasByIds,
  subscribeKonfigurasiDenda,
  subscribeLaboratorium,
  subscribePembayaranByPraktikan,
  subscribePresensiPraktikan,
  subscribeSemuaIzin,
  subscribeSemuaKelas,
  subscribeSemuaKelasAnggota,
  subscribeSemuaPembayaran,
  subscribeSemuaSesi,
  subscribeSemuaTagihan,
  subscribeSesiByKelasIds,
  subscribeTagihanByKelasIds,
  subscribeTagihanByPraktikan,
  tutupSesi as serviceTutupSesi,
} from '@/services';
import {
  ActionResult,
  HasilAI,
  Izin,
  Kelas,
  KelasAnggota,
  KonfigurasiDenda,
  Laboratorium,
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

const WINDOW_SESI_AKTIF_HARI = 45;
const LIMIT_KEUANGAN_AWAL = 100;

function hitungBatasTanggalSesiAktif(baseDate: Date = new Date()): string {
  const awal = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() - WINDOW_SESI_AKTIF_HARI
  );
  const y = awal.getFullYear();
  const m = String(awal.getMonth() + 1).padStart(2, '0');
  const d = String(awal.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const PraktikumProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { currentUser, logout: authLogout } = useAuth();

  const [loading, setLoading] = useState<boolean>(() => Boolean(currentUser));
  const [error, setError] = useState<string | null>(null);
  const [retryTrigger, setRetryTrigger] = useState<number>(0);

  const [konfigurasiDenda, setKonfigurasiDenda] = useState<KonfigurasiDenda>(
    KONFIGURASI_DENDA_DEFAULT
  );
  const [laboratoriumList, setLaboratoriumList] = useState<Laboratorium[]>([]);
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [userAnggotaList, setUserAnggotaList] = useState<KelasAnggota[]>([]);
  const [anggotaLoaded, setAnggotaLoaded] = useState<boolean>(false);
  const [kelasAnggotaList, setKelasAnggotaList] = useState<KelasAnggota[]>([]);
  const [rawSesiList, setRawSesiList] = useState<SesiPraktikum[]>([]);
  const [semuaSesiList, setSemuaSesiList] = useState<SesiPraktikum[]>([]);
  const [izinList, setIzinList] = useState<Izin[]>([]);
  const [tagihanList, setTagihanList] = useState<TagihanDenda[]>([]);
  const [pembayaranList, setPembayaranList] = useState<TransaksiPembayaran[]>(
    []
  );
  const [presensiList, setPresensiList] = useState<Presensi[]>([]);
  const [presensiFallbackAktif, setPresensiFallbackAktif] = useState(false);

  const batasTanggalSesiAktif = useMemo(
    () => hitungBatasTanggalSesiAktif(),
    []
  );

  const activeUnsubsRef = useRef<(() => void)[]>([]);
  // Dipisah dari tahap 1 agar cleanup tahap 1 tidak mematikan listener tahap 2
  // yang tidak akan dipasang ulang (dependensinya tidak berubah).
  const stage2UnsubsRef = useRef<(() => void)[]>([]);

  const cleanupAllListeners = useCallback(() => {
    activeUnsubsRef.current.forEach((unsub) => unsub());
    activeUnsubsRef.current = [];
    stage2UnsubsRef.current.forEach((unsub) => unsub());
    stage2UnsubsRef.current = [];
  }, []);

  const clearAllState = useCallback(() => {
    setKonfigurasiDenda(KONFIGURASI_DENDA_DEFAULT);
    setLaboratoriumList([]);
    setKelasList([]);
    setUserAnggotaList([]);
    setAnggotaLoaded(false);
    setKelasAnggotaList([]);
    setRawSesiList([]);
    setSemuaSesiList([]);
    setIzinList([]);
    setTagihanList([]);
    setPembayaranList([]);
    setPresensiList([]);
    setPresensiFallbackAktif(false);
  }, []);

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
    setAnggotaLoaded(false);
    setRetryTrigger((prev) => prev + 1);
  }, []);

  const currentUid = currentUser?.id;
  const currentPeran = currentUser?.peran;

  // Tahap 1: listener global (konfigurasi, ruangan lab) + data inti sesuai peran.
  // Hanya bergantung pada uid & peran: snapshot profil (mis. update fcmToken) membuat
  // object `currentUser` baru dan tidak boleh memasang ulang seluruh listener.
  useEffect(() => {
    if (!currentUid || !currentPeran) {
      cleanupAllListeners();
      return;
    }

    const unsubs: (() => void)[] = [];
    const uid = currentUid;
    const peran = currentPeran;

    const handleError = (err: unknown) => {
      setError(getErrorMessage(err));
      setLoading(false);
    };

    unsubs.push(
      subscribeKonfigurasiDenda(
        (cfg) => setKonfigurasiDenda(cfg),
        handleError
      )
    );
    unsubs.push(
      subscribeLaboratorium((list) => setLaboratoriumList(list), handleError)
    );

    if (peran === 'aslab') {
      unsubs.push(
        subscribeSemuaSesi(
          (list) => {
            setSemuaSesiList(list);
            setRawSesiList(list);
            setLoading(false);
          },
          handleError,
          batasTanggalSesiAktif
        )
      );
      unsubs.push(
        subscribeSemuaKelas((list) => setKelasList(list), handleError)
      );
      unsubs.push(
        subscribeSemuaKelasAnggota(
          (list) => setKelasAnggotaList(list),
          handleError
        )
      );
      unsubs.push(subscribeSemuaIzin((list) => setIzinList(list), handleError));
      unsubs.push(
        subscribeSemuaTagihan(
          (list) => setTagihanList(list),
          handleError,
          LIMIT_KEUANGAN_AWAL
        )
      );
      unsubs.push(
        subscribeSemuaPembayaran(
          (list) => setPembayaranList(list),
          handleError,
          LIMIT_KEUANGAN_AWAL
        )
      );
    } else {
      unsubs.push(
        subscribeSemuaSesi(
          (list) => setSemuaSesiList(list),
          handleError,
          batasTanggalSesiAktif
        )
      );
      unsubs.push(
        subscribeAnggotaByUser(
          uid,
          (list) => {
            setUserAnggotaList(list);
            setAnggotaLoaded(true);
            if (peran === 'praktikan') {
              setKelasAnggotaList(list);
            }
            const hasMatchingKelas = list.some((a) => a.peran === peran);
            if (!hasMatchingKelas) {
              setKelasList([]);
              setRawSesiList([]);
              if (peran === 'asprak') {
                setKelasAnggotaList([]);
                setIzinList([]);
                setTagihanList([]);
              }
              setLoading(false);
            }
          },
          handleError
        )
      );

      if (peran === 'praktikan') {
        // ponytail: 1 listener collectionGroup menggantikan N listener subcollection per sesi;
        // otomatis fallback ke one-shot getDoc bila index COLLECTION_GROUP belum aktif di project Firebase.
        unsubs.push(
          subscribePresensiPraktikan(
            uid,
            (list) => setPresensiList(list),
            (err) => {
              const code = (getErrorCode(err) ?? '').toLowerCase();
              const msg = getErrorMessage(err).toLowerCase();
              if (
                code.includes('failed-precondition') ||
                msg.includes('collection_group') ||
                msg.includes('requires an index')
              ) {
                console.warn(
                  'Index COLLECTION_GROUP presensi.praktikanId belum aktif (deploy firestore.indexes.json); beralih ke fallback per sesi.'
                );
                setPresensiFallbackAktif(true);
                return;
              }
              handleError(err);
            }
          )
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
    }

    activeUnsubsRef.current = unsubs;

    return () => {
      unsubs.forEach((unsub) => unsub());
      activeUnsubsRef.current = [];
    };
  }, [currentUid, currentPeran, retryTrigger, cleanupAllListeners, batasTanggalSesiAktif]);

  const myKelasIds = useMemo(() => {
    if (!currentUser || currentUser.peran === 'aslab') return [];
    const targetPeran = currentUser.peran;
    return Array.from(
      new Set(
        userAnggotaList
          .filter((a) => a.peran === targetPeran)
          .map((a) => a.kelasId)
      )
    ).sort();
  }, [currentUser, userAnggotaList]);

  const myKelasIdsKey = myKelasIds.join(',');

  // Tahap 2: listener berbasis `kelasAnggota` milik Asprak atau Praktikan.
  useEffect(() => {
    if (!currentUser || currentUser.peran === 'aslab' || !anggotaLoaded) {
      return;
    }

    const peran = currentUser.peran;
    const stage2Unsubs: (() => void)[] = [];

    const handleError = (err: unknown) => {
      setError(getErrorMessage(err));
      setLoading(false);
    };

    if (myKelasIds.length === 0) {
      return;
    }

    stage2Unsubs.push(
      subscribeKelasByIds(myKelasIds, (list) => setKelasList(list), handleError)
    );

    stage2Unsubs.push(
      subscribeSesiByKelasIds(
        myKelasIds,
        (list) => {
          setRawSesiList(list);
          setLoading(false);
        },
        handleError
      )
    );

    if (peran === 'asprak') {
      stage2Unsubs.push(
        subscribeAnggotaByKelasIds(
          myKelasIds,
          (list) => setKelasAnggotaList(list),
          handleError
        )
      );
      stage2Unsubs.push(
        subscribeIzinByKelasIds(
          myKelasIds,
          (list) => setIzinList(list),
          handleError
        )
      );
      stage2Unsubs.push(
        subscribeTagihanByKelasIds(
          myKelasIds,
          (list) => setTagihanList(list),
          handleError
        )
      );
    }

    stage2UnsubsRef.current = stage2Unsubs;

    return () => {
      stage2Unsubs.forEach((u) => u());
      stage2UnsubsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.peran, anggotaLoaded, myKelasIdsKey]);

  // Fallback otomatis bila index COLLECTION_GROUP `presensi.praktikanId` belum aktif di Firestore.
  useEffect(() => {
    if (
      currentUser?.peran !== 'praktikan' ||
      !presensiFallbackAktif
    ) {
      return;
    }

    const sesiIds = rawSesiList
      .filter((s) => s.status !== 'BELUM_DIBUKA')
      .map((s) => s.id);

    if (sesiIds.length === 0) return;

    let cancelled = false;
    void fetchPresensiPraktikanBySesiIds(sesiIds, currentUser.id)
      .then((list) => {
        if (!cancelled) {
          setPresensiList(list);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, currentUser?.peran, presensiFallbackAktif, rawSesiList]);

  const sesiList: SesiPraktikum[] = useMemo(() => {
    const hitungPraktikan =
      currentUser && currentUser.peran !== 'praktikan';
    const jumlahPerKelas = new Map<string, number>();

    if (hitungPraktikan) {
      kelasAnggotaList.forEach((anggota) => {
        if (anggota.peran === 'praktikan') {
          jumlahPerKelas.set(
            anggota.kelasId,
            (jumlahPerKelas.get(anggota.kelasId) ?? 0) + 1
          );
        }
      });
    }

    return rawSesiList.map((sesi) => ({
      ...sesi,
      totalPraktikan: hitungPraktikan ? jumlahPerKelas.get(sesi.kelasId) ?? 0 : 0,
    }));
  }, [rawSesiList, kelasAnggotaList, currentUser]);

  const presensiMap = useMemo(() => {
    const map: Record<string, Presensi[]> = {};
    presensiList.forEach((p) => {
      if (!map[p.sesiId]) {
        map[p.sesiId] = [];
      }
      map[p.sesiId].push(p);
    });
    return map;
  }, [presensiList]);

  const praktikanList = useMemo<User[]>(() => [], []);

  const bukaSesi = async (
    sesiId: string
  ): Promise<ActionResult<SesiPraktikum>> => {
    if (!currentUser || currentUser.peran !== 'asprak') {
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

  const tutupSesi = async (
    sesiId: string
  ): Promise<ActionResult<SesiPraktikum>> => {
    if (!currentUser || currentUser.peran !== 'asprak') {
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
      return {
        success: true,
        message: 'Sesi praktikum berhasil ditutup.',
        data: { ...sesi, status: 'DITUTUP' },
      };
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(err, 'Gagal menutup sesi praktikum.'),
      };
    }
  };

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
        message: 'Sesi ini belum terhubung ke ruangan laboratorium.',
      };
    }

    const laboratorium = laboratoriumList.find((lab) => lab.id === sesi.labId);
    if (!laboratorium) {
      return {
        success: false,
        message: 'Data ruangan laboratorium tidak ditemukan.',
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
        user: currentUser,
        kode: kodeInput,
        latitude,
        longitude,
        jarakMeter,
        dalamRadius: true,
      });

      if (presensiFallbackAktif) {
        setPresensiList((prev) => [
          dataPresensi,
          ...prev.filter((p) => p.sesiId !== dataPresensi.sesiId),
        ]);
      }

      const nominalDenda = konfigurasiDenda.nominalDenda;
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
      if (err instanceof Error && !getErrorCode(err)) {
        return { success: false, message: err.message };
      }
      return {
        success: false,
        message: getErrorMessage(err, 'Gagal mencatat presensi.'),
      };
    }
  };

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

  const putuskanIzin = async (
    izinId: string,
    keputusan: 'diterima' | 'ditolak',
    catatan?: string
  ): Promise<ActionResult<Izin>> => {
    if (!currentUser || currentUser.peran !== 'asprak') {
      return {
        success: false,
        message:
          'Hanya Asprak pengampu kelas yang dapat memutuskan pengajuan izin.',
      };
    }

    const targetIzin = izinList.find((i) => i.id === izinId);
    if (!targetIzin) {
      return { success: false, message: 'Data permohonan izin tidak ditemukan.' };
    }

    if (!myKelasIds.includes(targetIzin.kelasId)) {
      return {
        success: false,
        message: 'Anda bukan pengampu kelas dari pengaju izin ini.',
      };
    }

    try {
      await servicePutuskanIzin(izinId, keputusan, currentUser.id, catatan);
      const updatedIzin: Izin = {
        ...targetIzin,
        status: keputusan,
        catatanAsprak: catatan,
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

  const getSesiById = (sesiId: string) =>
    sesiList.find((s) => s.id === sesiId);

  const getPresensiBySesi = (sesiId: string) => presensiMap[sesiId] ?? [];

  const getPresensiByPraktikan = (praktikanId: string) =>
    presensiList.filter((p) => p.praktikanId === praktikanId);

  const hasPraktikanPresensi = (sesiId: string, praktikanId: string) =>
    (presensiMap[sesiId] ?? []).some((p) => p.praktikanId === praktikanId);

  const getIzinBySesi = (sesiId: string) =>
    izinList.filter((i) => i.sesiId === sesiId);

  const pembayaranListTampil =
    currentUser?.peran === 'asprak' ? [] : pembayaranList;

  const logout = async () => {
    // #3 & #4: lepaskan seluruh listener sebelum signOut agar bebas PERMISSION_DENIED/stale state.
    cleanupAllListeners();
    clearAllState();
    await authLogout();
  };

  return (
    <PraktikumContext.Provider
      value={{
        currentUser,
        loading,
        error,
        retry,
        konfigurasiDenda,
        laboratoriumList,
        kelasList,
        kelasAnggotaList,
        sesiList,
        semuaSesiList,
        presensiList,
        izinList,
        praktikanList,
        tagihanList,
        pembayaranList: pembayaranListTampil,
        batasTanggalSesiAktif,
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
    throw new Error('usePraktikum harus digunakan di dalam PraktikumProvider.');
  }
  return context;
}
