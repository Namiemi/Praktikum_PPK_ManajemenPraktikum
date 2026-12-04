/**
 * @file types.ts
 * @description Kontrak tipe data TypeScript v2 untuk aplikasi Manajemen Praktikum.
 * Arsitektur memisahkan `laboratorium` (ruangan fisik), `kelas` (nama kelas unik),
 * `kelasAnggota` (relasi Many-to-Many), dan `konfigurasi/denda` (kebijakan global).
 */

/** Peran pengguna dalam sistem praktikum (Sprint 4 v2). */
export type Peran = 'aslab' | 'asprak' | 'praktikan';

/** Peran yang boleh dipilih saat registrasi mandiri. */
export type PeranPendaftaran = Peran;

/** Urutan pilihan peran pada halaman registrasi. */
export const PERAN_PENDAFTARAN: readonly PeranPendaftaran[] = [
  'aslab',
  'asprak',
  'praktikan',
];

/** Label tampilan untuk setiap peran. */
export const LABEL_PERAN: Record<PeranPendaftaran, string> = {
  aslab: 'Aslab',
  asprak: 'Asprak',
  praktikan: 'Praktikan',
};

/** Nilai default konfigurasi denda global bila `konfigurasi/denda` belum diisi. */
export const GRACE_PERIOD_MENIT_DEFAULT = 15;
export const NOMINAL_DENDA_DEFAULT = 10000;

/** Koordinat geografis titik ruangan laboratorium. */
export interface KoordinatTitik {
  latitude: number;
  longitude: number;
}

/** Konfigurasi denda keterlambatan global (`konfigurasi/denda`). */
export interface KonfigurasiDenda {
  nominalDenda: number;
  gracePeriodMenit: number;
  diperbaruiPada?: Date;
}

/**
 * Status siklus hidup sesi praktikum.
 * - 'BELUM_DIBUKA': Sesi belum dimulai oleh Asprak.
 * - 'DIBUKA': Sesi aktif menerima presensi dengan 4-digit kode presensi.
 * - 'DITUTUP': Sesi telah diakhiri oleh Asprak.
 */
export type StatusSesi = 'BELUM_DIBUKA' | 'DIBUKA' | 'DITUTUP';

/**
 * Entitas pengguna aplikasi (Aslab, Asprak, atau Praktikan).
 * Disimpan di `users/{uid}`.
 */
export interface User {
  id: string;
  nama: string;
  nim: string;
  email: string;
  peran: Peran;
  fcmToken?: string | null;
  dibuatPada?: Date;
}

/**
 * Entitas ruangan laboratorium fisik (`laboratorium/{labId}`).
 * Tidak menyimpan mata kuliah, kebijakan denda, maupun daftar peserta.
 */
export interface Laboratorium {
  id: string;
  nama: string;
  lokasi: string;
  latitude: number;
  longitude: number;
  /** Radius validasi presensi dalam meter (>= 1) */
  radius: number;
  dibuatPada?: Date;
  diperbaruiPada?: Date;
}

/** Data masukan form ruangan laboratorium. */
export interface LaboratoriumInput {
  nama: string;
  lokasi: string;
  latitude: number;
  longitude: number;
  radius: number;
}

/**
 * Entitas kelas praktikum unik (`kelas/{kelasId}` dengan `kelasId` berupa slug deterministik).
 * Contoh `nama`: `Basis Data - B01`, `Pemrograman Mobile - A01`.
 */
export interface Kelas {
  id: string;
  nama: string;
  namaNormalized: string;
  dibuatPada?: Date;
  diperbaruiPada?: Date;
}

/** Data masukan form kelas unik (khusus Aslab). */
export interface KelasInput {
  nama: string;
}

/** Peran keanggotaan pengguna di dalam suatu kelas. */
export type PeranKelasAnggota = 'asprak' | 'praktikan';

/**
 * Entitas penengah Many-to-Many antara `users` dan `kelas` (`kelasAnggota/{kelasId}_{uid}`).
 */
export interface KelasAnggota {
  id: string;
  kelasId: string;
  kelasNama: string;
  userId: string;
  userNama: string;
  userNim: string;
  userEmail: string;
  peran: PeranKelasAnggota;
  ditambahkanPada?: Date;
}

/**
 * Entitas sesi praktikum (`sesi/{sesiId}`).
 */
export interface SesiPraktikum {
  id: string;
  pertemuan: number;
  topik: string;
  kelasId: string;
  kelasNama: string;
  labId: string;
  labNama: string;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  catatan?: string;
  asprakId: string;
  asprakNama: string;
  status: StatusSesi;
  /** Hanya terisi untuk Asprak pengampu kelas dari `sesi/{id}/rahasia/kode`. */
  kodePresensi?: string;
  jamBuka?: string;
  jamTutup?: string;
  dibukaPada?: Date;
  ditutupPada?: Date;
  acuanMulai?: Date;
  batasToleransi?: Date;
  dibuatPada?: Date;
  totalPraktikan: number;
}

/** Data masukan form sesi praktikum oleh Asprak. */
export interface SesiInput {
  pertemuan: number;
  topik: string;
  kelasId: string;
  kelasNama: string;
  labId: string;
  labNama: string;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  catatan?: string;
}

/**
 * Entitas riwayat catatan kehadiran praktikan (`sesi/{sesiId}/presensi/{uid}`).
 */
export interface Presensi {
  id: string;
  sesiId: string;
  praktikanId: string;
  praktikanNama: string;
  praktikanNim: string;
  waktuPresensi: string;
  waktuAt?: Date;
  latitude?: number | null;
  longitude?: number | null;
  jarakMeter?: number | null;
  dalamRadius?: boolean | null;
  kode?: string;
  terlambat?: boolean;
  menitTerlambat?: number;
  acuanMulai?: Date;
  batasToleransi?: Date;
}

/** Status keputusan pengajuan izin. */
export type StatusIzin = 'menunggu' | 'diterima' | 'ditolak';

/** Status klasifikasi AI untuk alasan izin. */
export type StatusAI = 'berhasil' | 'gagal';

/** Hasil klasifikasi AI yang diteruskan saat mengajukan izin. */
export interface HasilAI {
  kategoriAI: string | null;
  skorAI: number | null;
  statusAI: StatusAI;
}

/**
 * Entitas pengajuan izin praktikan (`izin/{sesiId}_{uid}`).
 */
export interface Izin {
  id: string;
  sesiId: string;
  kelasId: string;
  kelasNama: string;
  praktikanId: string;
  praktikanNama: string;
  praktikanNim: string;
  sesiLabel: string;
  alasan: string;
  kategoriAI: string | null;
  skorAI: number | null;
  statusAI: StatusAI;
  status: StatusIzin;
  catatanAsprak?: string;
  diajukanPada?: Date;
  diputuskanOleh?: string;
  diputuskanPada?: Date;
}

/** Jenis notifikasi kegiatan praktikum. */
export type TipeNotifikasi =
  | 'SESI_DIBUKA'
  | 'JADWAL_DIUBAH'
  | 'IZIN_DIPUTUSKAN'
  | 'TAGIHAN_DENDA_BARU'
  | 'PEMBAYARAN_BERHASIL'
  | 'PEMBAYARAN_GAGAL';

/** Entitas notifikasi (`notifikasi/{notifId}`). */
export interface Notifikasi {
  id: string;
  tipe: TipeNotifikasi;
  judul: string;
  pesan: string;
  sesiId?: string;
  kelasId?: string;
  tagihanId?: string;
  orderId?: string;
  targetUid: string;
  dibuatPada?: Date;
}

/** Data masukan pembuatan notifikasi. */
export interface NotifikasiInput {
  tipe: TipeNotifikasi;
  judul: string;
  pesan: string;
  sesiId?: string;
  kelasId?: string;
  tagihanId?: string;
  orderId?: string;
  targetUid: string;
}

/**
 * Status tagihan denda.
 * Hanya `belum_bayar` yang boleh ditulis client; sisanya lewat backend Admin SDK.
 */
export type StatusTagihan = 'belum_bayar' | 'pending' | 'lunas' | 'gagal';

/**
 * Entitas tagihan denda keterlambatan (`tagihan/{sesiId}_{uid}`).
 */
export interface TagihanDenda {
  id: string;
  sesiId: string;
  presensiId: string;
  kelasId: string;
  kelasNama: string;
  sesiLabel: string;
  praktikanId: string;
  praktikanNama: string;
  praktikanNim: string;
  nominal: number;
  menitTerlambat: number;
  status: StatusTagihan;
  orderIdTerakhir?: string | null;
  tanggalTagihan?: string;
  dibayarPada?: Date;
  dibuatPada?: Date;
}

/** Status transaksi pembayaran Midtrans. */
export type StatusPembayaran = 'pending' | 'success' | 'failed';

/**
 * Entitas transaksi pembayaran (`pembayaran/{orderId}`).
 * Ditulis eksklusif oleh backend (Firebase Admin SDK).
 */
export interface TransaksiPembayaran {
  id: string;
  orderId: string;
  tagihanId: string;
  sesiId: string;
  kelasId: string;
  kelasNama: string;
  sesiLabel: string;
  praktikanId: string;
  praktikanNama: string;
  praktikanNim: string;
  nominal: number;
  status: StatusPembayaran;
  metodePembayaran?: string | null;
  snapToken?: string | null;
  redirectUrl?: string | null;
  tanggalTagihan?: string;
  waktuTransaksi?: Date;
  dibuatPada?: Date;
  diperbaruiPada?: Date;
}

/** Dokumen `roleWhitelist/{email}` penentu peran saat registrasi. */
export interface RoleWhitelist {
  email: string;
  peran: 'aslab' | 'asprak';
  ditambahkanPada?: Date;
}

/** Data masukan form registrasi. */
export interface RegisterInput {
  nama: string;
  nim: string;
  email: string;
  password: string;
  peran: Peran;
}

/** Tipe standar return hasil aksi mutasi. */
export interface ActionResult<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}

/**
 * Kontrak antarmuka State Management Global `usePraktikum()`.
 */
export interface PraktikumContextType {
  currentUser: User | null;
  loading: boolean;
  error: string | null;
  retry: () => void;

  konfigurasiDenda: KonfigurasiDenda;
  laboratoriumList: Laboratorium[];
  kelasList: Kelas[];
  kelasAnggotaList: KelasAnggota[];
  sesiList: SesiPraktikum[];
  semuaSesiList: SesiPraktikum[];
  presensiList: Presensi[];
  izinList: Izin[];
  praktikanList: User[];
  tagihanList: TagihanDenda[];
  pembayaranList: TransaksiPembayaran[];
  batasTanggalSesiAktif: string;

  logout: () => Promise<void>;
  bukaSesi: (sesiId: string) => Promise<ActionResult<SesiPraktikum>>;
  tutupSesi: (sesiId: string) => Promise<ActionResult<SesiPraktikum>>;
  presensi: (
    sesiId: string,
    kodeInput: string,
    latitude?: number,
    longitude?: number
  ) => Promise<ActionResult<Presensi>>;
  ajukanIzin: (
    sesiId: string,
    alasan: string,
    hasilAI?: HasilAI
  ) => Promise<ActionResult<Izin>>;
  putuskanIzin: (
    izinId: string,
    keputusan: 'diterima' | 'ditolak',
    catatan?: string
  ) => Promise<ActionResult<Izin>>;

  getSesiById: (sesiId: string) => SesiPraktikum | undefined;
  getPresensiBySesi: (sesiId: string) => Presensi[];
  getPresensiByPraktikan: (praktikanId: string) => Presensi[];
  hasPraktikanPresensi: (sesiId: string, praktikanId: string) => boolean;
  getIzinBySesi: (sesiId: string) => Izin[];
}
