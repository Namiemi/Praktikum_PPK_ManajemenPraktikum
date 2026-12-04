/**
 * @file aslab-dashboard.ts
 * @description Utilitas kalkulasi murni Dashboard Keberlangsungan & Keuangan
 * Aslab berdasarkan filter Hari / Minggu / Bulan (skema v2).
 */

import type {
  Kelas,
  KelasAnggota,
  Laboratorium,
  SesiPraktikum,
  StatusPembayaran,
  StatusTagihan,
  TagihanDenda,
  TransaksiPembayaran,
} from '@/types';
import { type AktivitasLab, getAktivitasLab } from '@/utils/aktivitas-lab';

export type PeriodeDashboard = 'hari' | 'minggu' | 'bulan';

export interface StatusLabItem {
  lab: Laboratorium;
  status: 'berlangsung' | 'terjadwal' | 'selesai' | 'kosong';
  aktivitas: AktivitasLab;
  sesiHariIniCount: number;
}

export interface ItemKeuanganDashboard {
  id: string;
  sesiLabel: string;
  kelasId: string;
  kelasNama: string;
  praktikanNama: string;
  praktikanNim: string;
  nominal: number;
  status: StatusPembayaran | 'belum_bayar';
  metodePembayaran?: string | null;
  tanggal: string;
  urutanMs: number;
}

export function formatTanggalIsoLokal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function geserHari(base: Date, deltaHari: number): Date {
  const hasil = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  hasil.setDate(hasil.getDate() + deltaHari);
  return hasil;
}

export function dalamRentangPeriode(
  tanggalIso: string | undefined,
  periode: PeriodeDashboard,
  arah: 'maju' | 'mundur',
  sekarang: Date = new Date()
): boolean {
  if (!tanggalIso || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalIso)) return false;

  const hariIni = formatTanggalIsoLokal(sekarang);
  if (periode === 'hari') {
    return tanggalIso === hariIni;
  }

  if (periode === 'bulan') {
    return tanggalIso.slice(0, 7) === hariIni.slice(0, 7);
  }

  if (arah === 'maju') {
    const batasAkhir = formatTanggalIsoLokal(geserHari(sekarang, 6));
    return tanggalIso >= hariIni && tanggalIso <= batasAkhir;
  }

  const batasAwal = formatTanggalIsoLokal(geserHari(sekarang, -6));
  return tanggalIso >= batasAwal && tanggalIso <= hariIni;
}

function tanggalDariPembayaran(p: TransaksiPembayaran): {
  tanggal: string;
  urutanMs: number;
} {
  const waktu = p.waktuTransaksi ?? p.diperbaruiPada;
  if (waktu) {
    return {
      tanggal: formatTanggalIsoLokal(waktu),
      urutanMs: waktu.getTime(),
    };
  }
  return {
    tanggal: p.tanggalTagihan ?? '',
    urutanMs: 0,
  };
}

function tanggalDariTagihan(t: TagihanDenda): {
  tanggal: string;
  urutanMs: number;
} {
  if (t.dibuatPada) {
    return {
      tanggal: formatTanggalIsoLokal(t.dibuatPada),
      urutanMs: t.dibuatPada.getTime(),
    };
  }
  return {
    tanggal: t.tanggalTagihan ?? '',
    urutanMs: 0,
  };
}

export function hitungDataDashboardAslab(params: {
  periode: PeriodeDashboard;
  laboratoriumList: readonly Laboratorium[];
  kelasList: readonly Kelas[];
  kelasAnggotaList: readonly KelasAnggota[];
  semuaSesiList: readonly SesiPraktikum[];
  tagihanList: readonly TagihanDenda[];
  pembayaranList: readonly TransaksiPembayaran[];
  kelasIdFilter?: string | null;
  sekarang?: Date;
}) {
  const {
    periode,
    laboratoriumList,
    kelasList,
    kelasAnggotaList,
    semuaSesiList,
    tagihanList,
    pembayaranList,
    kelasIdFilter = null,
    sekarang = new Date(),
  } = params;

  const hariIni = formatTanggalIsoLokal(sekarang);
  const kelasNamaMap = new Map(kelasList.map((k) => [k.id, k.nama]));
  const sesiArray = [...semuaSesiList];

  const statusLabList: StatusLabItem[] = laboratoriumList.map((lab) => {
    const aktivitas = getAktivitasLab(lab.id, sesiArray, sekarang);
    const sesiHariIni = semuaSesiList.filter(
      (s) => s.labId === lab.id && s.tanggal === hariIni
    );

    let status: StatusLabItem['status'] = 'kosong';
    if (aktivitas.berlangsung.length > 0) {
      status = 'berlangsung';
    } else if (aktivitas.berikutnya?.tanggal === hariIni) {
      status = 'terjadwal';
    } else if (sesiHariIni.some((s) => s.status === 'DITUTUP')) {
      status = 'selesai';
    }

    return {
      lab,
      status,
      aktivitas,
      sesiHariIniCount: sesiHariIni.length,
    };
  });

  const jadwalAktif = semuaSesiList
    .filter((s) => {
      if (s.status === 'DITUTUP') return false;
      if (s.status === 'DIBUKA') return true;
      return dalamRentangPeriode(s.tanggal, periode, 'maju', sekarang);
    })
    .sort((a, b) => {
      if (a.status === 'DIBUKA' && b.status !== 'DIBUKA') return -1;
      if (b.status === 'DIBUKA' && a.status !== 'DIBUKA') return 1;
      return `${a.tanggal}-${a.jamMulai}`.localeCompare(
        `${b.tanggal}-${b.jamMulai}`
      );
    });

  const riwayatKegiatan = semuaSesiList
    .filter(
      (s) =>
        s.status === 'DITUTUP' &&
        dalamRentangPeriode(s.tanggal, periode, 'mundur', sekarang)
    )
    .sort((a, b) =>
      `${b.tanggal}-${b.jamMulai}`.localeCompare(`${a.tanggal}-${a.jamMulai}`)
    );

  const pembayaranPeriode = pembayaranList.filter(
    (p) =>
      (!kelasIdFilter || p.kelasId === kelasIdFilter) &&
      dalamRentangPeriode(
        tanggalDariPembayaran(p).tanggal,
        periode,
        'mundur',
        sekarang
      )
  );

  const tagihanPeriode = tagihanList.filter(
    (t) =>
      (!kelasIdFilter || t.kelasId === kelasIdFilter) &&
      dalamRentangPeriode(
        tanggalDariTagihan(t).tanggal,
        periode,
        'mundur',
        sekarang
      )
  );

  const totalDendaTerkumpul = pembayaranPeriode
    .filter((p) => p.status === 'success')
    .reduce((sum, p) => sum + p.nominal, 0);

  const statusBelumLunas: ReadonlySet<StatusTagihan> = new Set([
    'belum_bayar',
    'pending',
    'gagal',
  ]);
  const tagihanBelumLunas = tagihanPeriode.filter((t) =>
    statusBelumLunas.has(t.status)
  );
  const totalTagihanBelumLunas = tagihanBelumLunas.reduce(
    (sum, t) => sum + t.nominal,
    0
  );

  const orderSudahAda = new Set(pembayaranPeriode.map((p) => p.tagihanId));
  const itemPembayaran: ItemKeuanganDashboard[] = pembayaranPeriode.map((p) => {
    const { tanggal, urutanMs } = tanggalDariPembayaran(p);
    return {
      id: `pay-${p.orderId}`,
      sesiLabel: p.sesiLabel,
      kelasId: p.kelasId,
      kelasNama: p.kelasNama || kelasNamaMap.get(p.kelasId) || '-',
      praktikanNama: p.praktikanNama,
      praktikanNim: p.praktikanNim,
      nominal: p.nominal,
      status: p.status,
      metodePembayaran: p.metodePembayaran,
      tanggal,
      urutanMs,
    };
  });

  const itemTagihanBelumBayar: ItemKeuanganDashboard[] = tagihanPeriode
    .filter((t) => t.status === 'belum_bayar' && !orderSudahAda.has(t.id))
    .map((t) => {
      const { tanggal, urutanMs } = tanggalDariTagihan(t);
      return {
        id: `tag-${t.id}`,
        sesiLabel: t.sesiLabel,
        kelasId: t.kelasId,
        kelasNama: t.kelasNama || kelasNamaMap.get(t.kelasId) || '-',
        praktikanNama: t.praktikanNama,
        praktikanNim: t.praktikanNim,
        nominal: t.nominal,
        status: 'belum_bayar',
        tanggal,
        urutanMs,
      };
    });

  const riwayatKeuangan = [...itemPembayaran, ...itemTagihanBelumBayar].sort(
    (a, b) => b.urutanMs - a.urutanMs || b.tanggal.localeCompare(a.tanggal)
  );

  const praktikanUnikCount = new Set(
    kelasAnggotaList
      .filter((a) => a.peran === 'praktikan')
      .map((a) => a.userId)
  ).size;

  return {
    totalLab: laboratoriumList.length,
    totalKelas: kelasList.length,
    totalPraktikan: praktikanUnikCount,
    totalDendaTerkumpul,
    totalTagihanBelumLunas,
    jumlahTagihanBelumLunas: tagihanBelumLunas.length,
    statusLabList,
    jadwalAktif,
    riwayatKegiatan,
    riwayatKeuangan,
  };
}
