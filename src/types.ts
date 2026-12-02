/**
 * @file types.ts
 * @description Definisi tipe data dan kontrak antarmuka TypeScript untuk aplikasi Manajemen Praktikum.
 * Memenuhi prinsip Interface Segregation (ISP) agar setiap modul hanya bergantung pada tipe yang relevan.
 *
 * Sprint 2: data berasal dari Cloud Firestore. Tipe di bawah adalah bentuk data di sisi aplikasi
 * (Timestamp Firestore sudah dikonversi ke `Date` / string jam oleh lapisan `src/services/`).
 */

/**
 * Peran pengguna dalam sistem praktikum (Sprint 4, FR-41).
 *
 * TODO FR-52: hapus `'asisten'` setelah modul lama di-rename menjadi `asprak`.
 * Alias ini dipertahankan sementara agar layar Sprint 3 tetap dapat dikompilasi
 * sebelum branch FR-52 di-merge. Akun baru tidak pernah didaftarkan sebagai `asisten`.
 */
export type Peran = 'aslab' | 'asprak' | 'praktikan' | 'asisten';

/** Peran yang boleh dipilih saat registrasi Sprint 4 (tanpa alias legacy). */
export type PeranPendaftaran = 'aslab' | 'asprak' | 'praktikan';

/** Urutan pilihan peran pada halaman registrasi. */
export const PERAN_PENDAFTARAN: readonly PeranPendaftaran[] = [
  'aslab',
  'asprak',
  'praktikan',
];

/** Label tampilan untuk setiap peran Sprint 4. */
export const LABEL_PERAN: Record<PeranPendaftaran, string> = {
  aslab: 'Aslab',
  asprak: 'Asprak',
  praktikan: 'Praktikan',
};

/** Nilai default kebijakan laboratorium bila dokumen belum mengisinya (FR-41). */
export const GRACE_PERIOD_MENIT_DEFAULT = 15;
export const NOMINAL_DENDA_DEFAULT = 10000;

/**
 * Status siklus hidup sesi praktikum.
 * - 'BELUM_DIBUKA': Sesi belum dimulai oleh asisten.
 * - 'DIBUKA': Sesi aktif menerima presensi dengan 4-digit kode presensi.
 * - 'DITUTUP': Sesi telah diakhiri oleh asisten.
 */
export type StatusSesi = 'BELUM_DIBUKA' | 'DIBUKA' | 'DITUTUP';

/**
 * Entitas pengguna aplikasi (Aslab, Asprak, atau Praktikan).
 * Disimpan di `users/{uid}`.
 */
export interface User {
  /** Identifier unik pengguna (uid Firebase Authentication) */
  id: string;
  /** Nama lengkap pengguna */
  nama: string;
  /** Nomor Induk Mahasiswa */
  nim: string;
  /** Email akun Firebase Authentication */
  email: string;
  /** Peran aktif pengguna dalam sistem */
  peran: Peran;
  /**
   * ID laboratorium tempat pengguna ditugaskan (Sprint 4, FR-42).
   * Selalu diisi `[]` oleh mapper service; `undefined` hanya untuk data legacy.
   */
  labIds?: string[];
  /**
   * @deprecated Sprint 4 memakai `labIds` + `laboratorium.praktikanIds`.
   * TODO FR-52: hapus setelah layar praktikan migrasi.
   */
  kelasId?: string | null;
  /**
   * @deprecated Nama kelas diturunkan dari `kelasId`.
   * TODO FR-52: hapus setelah layar praktikan migrasi.
   */
  kelas?: string;
  /**
   * @deprecated Asprak mengampu lab lewat `laboratorium.asprakIds`.
   * TODO FR-52: hapus setelah layar asisten migrasi.
   */
  kelasDiampu?: string[];
  /** Token FCM perangkat untuk menerima notifikasi (Sprint 3) */
  fcmToken?: string | null;
  /** Waktu dokumen dibuat */
  dibuatPada?: Date;
}

/**
 * Entitas kelas praktikum. Disimpan di `kelas/{kelasId}`.
 * Peserta kelas = seluruh `laboratorium.praktikanIds` dari `labId` kelas (Sprint 4).
 */
export interface Kelas {
  /** ID dokumen kelas */
  id: string;
  /** Nama kelas (misal: 'A') */
  nama: string;
  /** Nama mata kuliah praktikum */
  mataKuliah: string;
  /** ID laboratorium induk kelas (Sprint 4) */
  labId?: string;
  /** Nama laboratorium induk (denormalisasi tampilan) */
  labNama?: string;
  /** uid asprak pengampu (Sprint 4) */
  asprakId?: string;
  /** Nama asprak pengampu (Sprint 4) */
  asprakNama?: string;
  /**
   * @deprecated Sprint 4 memakai `asprakId` + `laboratorium.asprakIds`.
   * TODO FR-52: hapus setelah layar asisten migrasi.
   */
  asistenId: string;
  /**
   * @deprecated Sprint 4 memakai `asprakNama`.
   * TODO FR-52: hapus setelah layar asisten migrasi.
   */
  asistenNama: string;
  /** Waktu dokumen dibuat */
  dibuatPada?: Date;
}

/**
 * Entitas sesi praktikum. Disimpan di `sesi/{sesiId}`.
 */
export interface SesiPraktikum {
  /** Identifier unik sesi (ID dokumen Firestore) */
  id: string;
  /** Nama mata kuliah praktikum */
  mataKuliah: string;
  /** Nomor pertemuan (misal: 1, 2, 3, ...) */
  pertemuan: number;
  /** Topik atau judul materi pertemuan */
  topik: string;
  /** ID dokumen kelas yang dijadwalkan */
  kelasId: string;
  /** Nama kelas praktikum yang dijadwalkan (misal: 'A' atau 'B') */
  kelas: string;
  /** Tanggal pelaksanaan format ISO YYYY-MM-DD */
  tanggal: string;
  /** Waktu mulai praktikum format HH:MM */
  jamMulai: string;
  /** Waktu selesai praktikum format HH:MM */
  jamSelesai: string;
  /** Ruangan laboratorium */
  ruang: string;
  /** ID laboratorium yang dipakai untuk validasi radius presensi (Sprint 3) */
  labId?: string | null;
  /**
   * @deprecated Sprint 4 memakai `asprakId`; Asprak pengampu ditentukan oleh
   * `laboratorium.asprakIds`, bukan per sesi. TODO FR-52: hapus.
   */
  asistenId: string;
  /**
   * @deprecated Sprint 4 memakai `asprakNama`.
   * TODO FR-52: hapus setelah layar asisten migrasi.
   */
  asistenNama: string;
  /** uid asprak yang membuat sesi (informasi pembuat, bukan dasar hak akses) */
  asprakId?: string;
  /** Nama asprak pembuat sesi (denormalisasi tampilan) */
  asprakNama?: string;
  /** Status sesi saat ini */
  status: StatusSesi;
  /**
   * Kode 4 digit presensi acak saat status DIBUKA.
   * Hanya terisi untuk asisten pemilik sesi (dibaca dari `sesi/{id}/rahasia/kode`).
   */
  kodePresensi?: string;
  /** Waktu pembukaan sesi format HH:MM:SS */
  jamBuka?: string;
  /** Waktu penutupan sesi format HH:MM:SS */
  jamTutup?: string;
  /** Waktu pembukaan sesi (dari `dibukaPada`) */
  dibukaPada?: Date;
  /** Waktu penutupan sesi (dari `ditutupPada`) */
  ditutupPada?: Date;
  /**
   * Acuan mulai sesi = `max(jamMulai, dibukaPada)`.
   * Sumber kebenaran validasi keterlambatan (Sprint 4, FR-54).
   */
  acuanMulai?: Date;
  /**
   * Batas tepat waktu = `acuanMulai + gracePeriodMenit` laboratorium (Sprint 4, FR-54).
   */
  batasToleransi?: Date;
  /** Waktu dokumen dibuat */
  dibuatPada?: Date;
  /** Catatan tambahan atau modul sesi untuk informasi pendukung */
  catatan?: string;
  /**
   * Total praktikan terdaftar dalam kelas ini.
   * Dihitung di sisi asisten; bernilai 0 di sisi praktikan.
   */
  totalPraktikan: number;
}

/**
 * Entitas riwayat catatan kehadiran praktikan.
 * Disimpan di `sesi/{sesiId}/presensi/{uid}`.
 */
export interface Presensi {
  /** Identifier catatan presensi (= uid praktikan, sehingga tidak bisa ganda) */
  id: string;
  /** Identifier sesi praktikum yang dihadiri */
  sesiId: string;
  /** Identifier praktikan yang melakukan presensi */
  praktikanId: string;
  /** Nama lengkap praktikan */
  praktikanNama: string;
  /** NIM praktikan */
  praktikanNim: string;
  /** Waktu pencatatan presensi format HH:MM:SS */
  waktuPresensi: string;
  /** Waktu pencatatan presensi (waktu server) */
  waktuAt?: Date;
  /** Latitude perangkat saat presensi dicatat (Sprint 3) */
  latitude?: number | null;
  /** Longitude perangkat saat presensi dicatat (Sprint 3) */
  longitude?: number | null;
  /** Jarak perangkat ke titik laboratorium dalam meter (Sprint 3) */
  jarakMeter?: number | null;
  /** true bila presensi dilakukan di dalam radius laboratorium (Sprint 3) */
  dalamRadius?: boolean | null;
  /** Kode presensi yang dimasukkan praktikan (Sprint 4) */
  kode?: string;
  /** true bila waktu presensi melewati `batasToleransi` sesi (Sprint 4, FR-54) */
  terlambat?: boolean;
  /** Menit keterlambatan, `0` bila tepat waktu (Sprint 4, FR-54) */
  menitTerlambat?: number;
  /** Acuan mulai sesi saat presensi dicatat (Sprint 4, FR-54) */
  acuanMulai?: Date;
  /** Batas tepat waktu sesi saat presensi dicatat (Sprint 4, FR-54) */
  batasToleransi?: Date;
}

/**
 * Status keputusan pengajuan izin.
 */
export type StatusIzin = 'menunggu' | 'diterima' | 'ditolak';

/**
 * Status klasifikasi AI untuk alasan izin.
 */
export type StatusAI = 'berhasil' | 'gagal';

/**
 * Hasil klasifikasi AI yang diteruskan saat mengajukan izin.
 */
export interface HasilAI {
  kategoriAI: string | null;
  skorAI: number | null;
  statusAI: StatusAI;
}

/**
 * Entitas pengajuan izin praktikan. Disimpan di `izin/{sesiId}_{uid}`.
 * Hasil AI tidak pernah mengubah `status`.
 */
export interface Izin {
  /** ID dokumen (`{sesiId}_{uid}`) */
  id: string;
  sesiId: string;
  praktikanId: string;
  praktikanNama: string;
  praktikanNim: string;
  /** ID kelas sesi (Sprint 4) */
  kelasId?: string;
  /** ID laboratorium sesi (Sprint 4) */
  labId?: string;
  /** uid Asprak yang mengampu sesi (Sprint 4) */
  asprakId?: string;
  /** Nama Asprak pengampu (denormalisasi tampilan) */
  asprakNama?: string;
  /**
   * @deprecated Sprint 4 memakai `asprakId` + `labId`.
   * TODO FR-52: hapus setelah layar asisten migrasi.
   */
  asistenId: string;
  /** Label sesi singkat (misal: 'Pemrograman Mobile · Pertemuan 3') */
  sesiLabel: string;
  alasan: string;
  kategoriAI: string | null;
  skorAI: number | null;
  statusAI: StatusAI;
  status: StatusIzin;
  catatanAsisten?: string;
  diajukanPada?: Date;
  diputuskanOleh?: string;
  diputuskanPada?: Date;
}

/**
 * Entitas laboratorium Informatika beserta titik koordinat dan kebijakan presensi.
 * Disimpan di `laboratorium/{labId}` (Sprint 3, diperluas Sprint 4).
 */
export interface Laboratorium {
  /** ID dokumen laboratorium */
  id: string;
  /** Nama laboratorium */
  nama: string;
  /** Nama mata kuliah praktikum yang dilayani lab (Sprint 4, FR-41) */
  mataKuliah?: string;
  /** Lokasi atau nama gedung laboratorium */
  lokasi: string;
  /** Latitude titik pusat laboratorium */
  latitude: number;
  /** Longitude titik pusat laboratorium */
  longitude: number;
  /** Radius validasi presensi dalam meter */
  radius: number;
  /** Toleransi keterlambatan dalam menit (default 15, Sprint 4) */
  gracePeriodMenit?: number;
  /** Nominal denda keterlambatan dalam rupiah (default 10000, Sprint 4) */
  nominalDenda?: number;
  /** uid Aslab pemilik data (shared admin) */
  aslabId?: string;
  /** Nama Aslab pemilik data (denormalisasi tampilan) */
  aslabNama?: string;
  /** uid seluruh Asprak yang ditugaskan pada lab ini */
  asprakIds?: string[];
  /** uid seluruh Praktikan yang ditugaskan pada lab ini */
  praktikanIds?: string[];
  /**
   * @deprecated Sprint 4 memakai `aslabId` (shared admin semua lab).
   * TODO FR-52: hapus setelah pemanggil lama migrasi.
   */
  dibuatOleh: string;
  /** Waktu perubahan terakhir data laboratorium */
  diperbaruiPada?: Date;
  /** Waktu dokumen dibuat */
  dibuatPada?: Date;
}

/**
 * Data masukan form laboratorium (FR-35, diperluas FR-47).
 */
export interface LaboratoriumInput {
  nama: string;
  lokasi: string;
  latitude: number;
  longitude: number;
  /** Radius validasi presensi dalam meter */
  radius: number;
  /** Nama mata kuliah (FR-47) */
  mataKuliah?: string;
  /** Toleransi keterlambatan dalam menit (FR-47) */
  gracePeriodMenit?: number;
  /** Nominal denda keterlambatan dalam rupiah (FR-47) */
  nominalDenda?: number;
  /** uid Aslab pembuat/penanggung jawab (diisi service dari pengguna aktif) */
  aslabId?: string;
  /** Nama Aslab (diisi service dari pengguna aktif) */
  aslabNama?: string;
  /** uid Asprak awal yang ditugaskan ke lab */
  asprakIds?: string[];
  /** uid Praktikan awal yang ditugaskan ke lab */
  praktikanIds?: string[];
}

/**
 * Jenis notifikasi kegiatan praktikum (Sprint 3, diperluas Sprint 4).
 */
export type TipeNotifikasi =
  | 'SESI_DIBUKA'
  | 'JADWAL_DIUBAH'
  | 'IZIN_DIPUTUSKAN'
  | 'TAGIHAN_DENDA_BARU'
  | 'PEMBAYARAN_BERHASIL'
  | 'PEMBAYARAN_GAGAL';

/**
 * Entitas notifikasi kegiatan praktikum. Disimpan di `notifikasi/{notifId}`.
 */
export interface Notifikasi {
  /** ID dokumen notifikasi */
  id: string;
  /** Jenis kegiatan yang memicu notifikasi */
  tipe: TipeNotifikasi;
  /** Judul notifikasi */
  judul: string;
  /** Isi pesan notifikasi */
  pesan: string;
  /** ID sesi terkait, bila ada */
  sesiId?: string;
  /** ID kelas penerima, bila ada */
  kelasId?: string;
  /** ID tagihan denda terkait, bila ada (Sprint 4) */
  tagihanId?: string;
  /** ID order pembayaran terkait, bila ada (Sprint 4) */
  orderId?: string;
  /** uid pengguna penerima notifikasi */
  targetUid: string;
  /** Waktu notifikasi dibuat */
  dibuatPada?: Date;
}

/**
 * Data masukan pembuatan notifikasi (FR-40, diperluas FR-54/FR-57).
 */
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
 * Status tagihan denda (Sprint 4, FR-41).
 * Hanya `belum_bayar` yang boleh ditulis client; sisanya lewat backend Admin SDK.
 */
export type StatusTagihan = 'belum_bayar' | 'pending' | 'lunas' | 'gagal';

/**
 * Entitas tagihan denda keterlambatan. Disimpan di `tagihan/{sesiId}_{uid}`.
 * ID deterministik menjamin maksimal satu tagihan per kejadian keterlambatan.
 */
export interface TagihanDenda {
  /** ID dokumen (`{sesiId}_{uid}`) */
  id: string;
  /** ID sesi penyebab denda */
  sesiId: string;
  /** uid praktikan (= ID dokumen presensi) */
  presensiId: string;
  /** ID laboratorium pelaksana sesi */
  labId: string;
  /** Nama mata kuliah (denormalisasi tampilan) */
  mataKuliah: string;
  /** Label sesi singkat (misal: 'Pemrograman Mobile · Pertemuan 3') */
  sesiLabel: string;
  praktikanId: string;
  praktikanNama: string;
  praktikanNim: string;
  /** Nominal denda dalam rupiah */
  nominal: number;
  /** Menit keterlambatan saat presensi dicatat */
  menitTerlambat: number;
  status: StatusTagihan;
  /** orderId pembayaran terakhir yang dibuat backend */
  orderIdTerakhir?: string | null;
  /** Tanggal tagihan dibuat (YYYY-MM-DD) */
  tanggalTagihan?: string;
  /** Waktu lunas terverifikasi webhook */
  dibayarPada?: Date;
  dibuatPada?: Date;
}

/** Status transaksi pembayaran Midtrans (Sprint 4, FR-41). */
export type StatusPembayaran = 'pending' | 'success' | 'failed';

/**
 * Entitas transaksi pembayaran. Disimpan di `pembayaran/{orderId}` dan
 * ditulis eksklusif oleh backend (Firebase Admin SDK).
 */
export interface TransaksiPembayaran {
  /** ID dokumen = `orderId` Midtrans */
  id: string;
  /** orderId Midtrans (sama dengan `id`, memudahkan pemakaian kontrak REST) */
  orderId: string;
  tagihanId: string;
  sesiId: string;
  labId: string;
  /** Label sesi singkat (denormalisasi tampilan) */
  sesiLabel: string;
  praktikanId: string;
  praktikanNama: string;
  praktikanNim: string;
  nominal: number;
  status: StatusPembayaran;
  /** Metode pembayaran dari webhook, bila tersedia */
  metodePembayaran?: string | null;
  snapToken?: string | null;
  redirectUrl?: string | null;
  /** Tanggal tagihan asal (YYYY-MM-DD) */
  tanggalTagihan?: string;
  /** Waktu transaksi dibuat/diperbarui backend */
  waktuTransaksi?: Date;
  diperbaruiPada?: Date;
}

/**
 * Dokumen `roleWhitelist/{email}` penentu peran saat registrasi (Sprint 4, FR-42).
 */
export interface RoleWhitelist {
  /** Email pengguna (sekaligus ID dokumen, huruf kecil) */
  email: string;
  peran: 'aslab' | 'asprak';
  ditambahkanPada?: Date;
}

/**
 * Data masukan form kelas (FR-21, diperluas FR-52).
 */
export interface KelasInput {
  nama: string;
  mataKuliah: string;
  /** ID laboratorium induk kelas (Sprint 4) */
  labId?: string;
  /** Nama laboratorium induk (denormalisasi tampilan) */
  labNama?: string;
  /** uid asprak pengampu (Sprint 4) */
  asprakId?: string;
  /** Nama asprak pengampu (Sprint 4) */
  asprakNama?: string;
}

/**
 * Data masukan form sesi (FR-21).
 */
export interface SesiInput {
  mataKuliah: string;
  pertemuan: number;
  topik: string;
  kelasId: string;
  /** Nama kelas (denormalisasi untuk tampilan) */
  kelas: string;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  ruang: string;
  /** ID laboratorium yang dipakai untuk validasi radius presensi (Sprint 3) */
  labId?: string | null;
  /** uid asprak pembuat sesi (diisi service dari pengguna aktif) */
  asprakId?: string;
  /** Nama asprak pembuat sesi */
  asprakNama?: string;
  catatan?: string;
}

/**
 * Data masukan form registrasi (FR-16).
 */
export interface RegisterInput {
  nama: string;
  nim: string;
  email: string;
  password: string;
  peran: Peran;
}

/**
 * Tipe standar return hasil aksi mutasi (Command/Result pattern).
 * Memudahkan penanganan status dan umpan balik pesan di lapisan UI tanpa try-catch berlebih.
 */
export interface ActionResult<T = unknown> {
  /** Status keberhasilan operasi */
  success: boolean;
  /** Pesan deskriptif hasil operasi atau alasan kegagalan */
  message: string;
  /** Payload data kembalian jika operasi berhasil */
  data?: T;
}

/**
 * Kontrak antarmuka State Management Global `usePraktikum()`.
 * Data berlangganan real-time ke Firestore sesuai peran pengguna aktif.
 */
export interface PraktikumContextType {
  /** Pengguna yang sedang login, atau null jika belum login */
  currentUser: User | null;
  /** true selama data awal listener belum diterima */
  loading: boolean;
  /** Pesan error listener (Bahasa Indonesia), atau null */
  error: string | null;
  /** Memasang ulang seluruh listener (dipakai tombol "Coba Lagi") */
  retry: () => void;

  /** Daftar sesi praktikum (asisten: miliknya; praktikan: sesi kelasnya) */
  sesiList: SesiPraktikum[];
  /** Daftar seluruh sesi lintas kelas untuk aktivitas laboratorium (FR-39) */
  semuaSesiList: SesiPraktikum[];
  /** Daftar presensi (asisten: seluruh presensi sesi miliknya; praktikan: presensinya sendiri) */
  presensiList: Presensi[];
  /** Daftar kelas (asisten: kelas yang diampu; praktikan: kelas yang diikuti) */
  kelasList: Kelas[];
  /** Daftar pengajuan izin (asisten: untuk sesi miliknya; praktikan: miliknya sendiri) */
  izinList: Izin[];
  /** Daftar seluruh praktikan terdaftar. Hanya terisi untuk asisten (pemilih peserta) */
  praktikanList: User[];
  /** Daftar seluruh laboratorium Informatika (Sprint 3) */
  laboratoriumList: Laboratorium[];
  /** Tagihan denda milik pengguna aktif (praktikan) atau seluruh lab (aslab/asprak) */
  tagihanList: TagihanDenda[];
  /** Riwayat pembayaran milik pengguna aktif (praktikan) atau seluruh lab (aslab) */
  pembayaranList: TransaksiPembayaran[];

  /**
   * Mengakhiri sesi login pengguna aktif (signOut).
   */
  logout: () => Promise<void>;

  /**
   * Membuka sesi praktikum yang berstatus BELUM_DIBUKA (Khusus Asisten).
   * Menghasilkan kode presensi 4 digit dan mencatat waktu buka.
   * @param sesiId ID sesi yang akan dibuka
   */
  bukaSesi: (sesiId: string) => Promise<ActionResult<SesiPraktikum>>;

  /**
   * Menutup sesi praktikum yang berstatus DIBUKA (Khusus Asisten).
   * Mencatat waktu tutup sesi.
   * @param sesiId ID sesi yang akan ditutup
   */
  tutupSesi: (sesiId: string) => Promise<ActionResult<SesiPraktikum>>;

  /**
   * Melakukan pencatatan kehadiran oleh praktikan (FR-26, FR-37).
   * Menerapkan validasi anti-presensi ganda dan validasi radius laboratorium;
   * kebenaran kode diverifikasi Security Rules.
   * @param sesiId ID sesi yang dihadiri
   * @param kodeInput Kode 4 digit yang dimasukkan oleh praktikan
   * @param latitude Latitude perangkat saat presensi
   * @param longitude Longitude perangkat saat presensi
   */
  presensi: (
    sesiId: string,
    kodeInput: string,
    latitude?: number,
    longitude?: number
  ) => Promise<ActionResult<Presensi>>;

  /**
   * Mengajukan izin untuk sesi tertentu (FR-28). Status awal selalu 'menunggu'.
   * @param sesiId ID sesi
   * @param alasan Alasan izin (10–300 karakter)
   * @param hasilAI Hasil klasifikasi AI; jika tidak diberikan disimpan `statusAI: 'gagal'`
   */
  ajukanIzin: (
    sesiId: string,
    alasan: string,
    hasilAI?: HasilAI
  ) => Promise<ActionResult<Izin>>;

  /**
   * Menerima atau menolak pengajuan izin (Khusus Asisten, FR-24).
   * @param izinId ID dokumen izin
   * @param keputusan 'diterima' atau 'ditolak'
   * @param catatan Catatan asisten (opsional)
   */
  putuskanIzin: (
    izinId: string,
    keputusan: 'diterima' | 'ditolak',
    catatan?: string
  ) => Promise<ActionResult<Izin>>;

  /**
   * Mengambil data sesi berdasarkan ID.
   * @param sesiId ID sesi
   */
  getSesiById: (sesiId: string) => SesiPraktikum | undefined;

  /**
   * Mengambil seluruh daftar presensi pada sesi tertentu (untuk rekap asisten).
   * Diurutkan dari yang hadir paling awal.
   * @param sesiId ID sesi
   */
  getPresensiBySesi: (sesiId: string) => Presensi[];

  /**
   * Mengambil seluruh riwayat kehadiran untuk praktikan tertentu.
   * @param praktikanId ID praktikan
   */
  getPresensiByPraktikan: (praktikanId: string) => Presensi[];

  /**
   * Memeriksa apakah praktikan tertentu sudah tercatat presensi pada suatu sesi.
   * @param sesiId ID sesi
   * @param praktikanId ID praktikan
   */
  hasPraktikanPresensi: (sesiId: string, praktikanId: string) => boolean;

  /**
   * Mengambil daftar pengajuan izin pada sesi tertentu.
   * @param sesiId ID sesi
   */
  getIzinBySesi: (sesiId: string) => Izin[];
}
