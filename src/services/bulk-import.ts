/**
 * @file bulk-import.ts
 * @description Generator template dan parser file bulk insert `.xlsx` / `.csv`
 * untuk Laboratorium, Praktikan, dan Asprak (FR-42, FR-48, FR-49).
 *
 * Modul ini murni (tanpa UI dan tanpa Firestore): UI cukup mengunduh template,
 * membiarkan pengguna memilih file, lalu memanggil parser dan menampilkan preview.
 */

import * as XLSX from 'xlsx';

export type JenisBulkImport = 'laboratorium' | 'praktikan' | 'asprak';
export type FormatBulkImport = 'xlsx' | 'csv';

export interface BarisBulkLaboratorium {
  nama_lab: string;
  lokasi: string;
  latitude: string;
  longitude: string;
  radius_meter: string;
  grace_period_menit: string;
  nominal_denda: string;
}

export interface BarisBulkAnggota {
  email: string;
  nim: string;
  nama: string;
}

export type BarisBulkImport = BarisBulkLaboratorium | BarisBulkAnggota;

export interface HasilParseBulk<T extends BarisBulkImport> {
  /** Baris data yang berhasil dipetakan ke kolom template. */
  baris: T[];
  /** Kesalahan struktural (header/file), bukan validasi isi per baris (FR-49). */
  error: string[];
}

/** Kolom template sesuai §6.3 sprint-4.md. */
export const KOLOM_BULK: Record<JenisBulkImport, readonly string[]> = {
  laboratorium: [
    'nama_lab',
    'lokasi',
    'latitude',
    'longitude',
    'radius_meter',
    'grace_period_menit',
    'nominal_denda',
  ],
  praktikan: ['email', 'nim', 'nama'],
  asprak: ['email', 'nim', 'nama'],
} as const;

const NAMA_SHEET: Record<JenisBulkImport, string> = {
  laboratorium: 'Laboratorium',
  praktikan: 'Praktikan',
  asprak: 'Asprak',
};

export const NAMA_FILE_TEMPLATE: Record<JenisBulkImport, string> = {
  laboratorium: 'template-bulk-laboratorium',
  praktikan: 'template-bulk-praktikan',
  asprak: 'template-bulk-asprak',
};

/**
 * Menghasilkan isi file template CSV (header + newline) untuk diunduh pengguna.
 */
export function buatTemplateCsv(jenis: JenisBulkImport): string {
  return `${KOLOM_BULK[jenis].join(',')}\n`;
}

/**
 * Menghasilkan template `.xlsx` sebagai base64 agar dapat ditulis ke file
 * memakai `expo-file-system` tanpa dependensi Node.
 */
export function buatTemplateXlsxBase64(jenis: JenisBulkImport): string {
  const worksheet = XLSX.utils.aoa_to_sheet([[...KOLOM_BULK[jenis]]]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, NAMA_SHEET[jenis]);
  return XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' });
}

function normalisasiHeader(nilai: unknown): string {
  return String(nilai ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function keTeks(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return '';
  return String(nilai).trim();
}

function petakanBaris(
  jenis: JenisBulkImport,
  tabelMentah: unknown[][]
): HasilParseBulk<BarisBulkImport> {
  const kolomWajib = KOLOM_BULK[jenis];
  const [headerMentah, ...barisData] = tabelMentah;

  if (!headerMentah || headerMentah.length === 0) {
    return { baris: [], error: ['File kosong atau header tidak ditemukan.'] };
  }

  const header = headerMentah.map(normalisasiHeader);
  const indeks: Record<string, number> = {};
  header.forEach((nama, i) => {
    if (nama && indeks[nama] === undefined) indeks[nama] = i;
  });

  const kolomHilang = kolomWajib.filter((kolom) => indeks[kolom] === undefined);
  if (kolomHilang.length > 0) {
    return {
      baris: [],
      error: [
        `Kolom wajib tidak ditemukan: ${kolomHilang.join(', ')}. Unduh ulang template terbaru.`,
      ],
    };
  }

  const baris: BarisBulkImport[] = [];
  barisData.forEach((row) => {
    const nilai = kolomWajib.map((kolom) => keTeks(row[indeks[kolom]]));
    if (nilai.every((sel) => sel === '')) return; // baris kosong

    const entri: Record<string, string> = {};
    kolomWajib.forEach((kolom, i) => {
      entri[kolom] = nilai[i];
    });
    baris.push(entri as unknown as BarisBulkImport);
  });

  if (baris.length === 0) {
    return { baris: [], error: ['File tidak memiliki baris data.'] };
  }

  return { baris, error: [] };
}

function tabelDariWorksheet(worksheet: XLSX.WorkSheet): unknown[][] {
  return XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    blankrows: false,
    defval: '',
  });
}

/**
 * Mem-parse file `.xlsx` berisi base64 (hasil `File.base64()` / `readAsStringAsync`).
 */
export function parseBulkXlsx(
  jenis: JenisBulkImport,
  base64: string
): HasilParseBulk<BarisBulkImport> {
  try {
    const workbook = XLSX.read(base64, { type: 'base64' });
    const namaSheet = workbook.SheetNames[0];
    if (!namaSheet) {
      return { baris: [], error: ['File tidak memiliki worksheet.'] };
    }
    return petakanBaris(jenis, tabelDariWorksheet(workbook.Sheets[namaSheet]));
  } catch {
    return {
      baris: [],
      error: ['File .xlsx tidak dapat dibaca. Pastikan file tidak rusak.'],
    };
  }
}

/**
 * Mem-parse isi file `.csv` sebagai teks.
 */
export function parseBulkCsv(
  jenis: JenisBulkImport,
  teksCsv: string
): HasilParseBulk<BarisBulkImport> {
  try {
    const workbook = XLSX.read(teksCsv.replace(/^\uFEFF/, ''), {
      type: 'string',
      raw: false,
    });
    const namaSheet = workbook.SheetNames[0];
    if (!namaSheet) {
      return { baris: [], error: ['File CSV kosong.'] };
    }
    return petakanBaris(jenis, tabelDariWorksheet(workbook.Sheets[namaSheet]));
  } catch {
    return {
      baris: [],
      error: ['File CSV tidak dapat dibaca. Pastikan pemisah kolom berupa koma.'],
    };
  }
}

/**
 * Mem-parse file bulk sesuai format yang dipilih pengguna.
 */
export function parseBulkFile(
  jenis: JenisBulkImport,
  isi: string,
  format: FormatBulkImport
): HasilParseBulk<BarisBulkImport> {
  return format === 'xlsx' ? parseBulkXlsx(jenis, isi) : parseBulkCsv(jenis, isi);
}
