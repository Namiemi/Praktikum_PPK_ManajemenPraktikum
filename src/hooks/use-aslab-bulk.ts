/**
 * @file use-aslab-bulk.ts
 * @description Hook manajemen aksi file `.xlsx`/`.csv` (unduh template & unggah parse)
 * untuk bulk insert Laboratorium, Praktikan, dan Asprak (FR-48, FR-49).
 */

import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';

import {
  BarisBulkImport,
  buatTemplateCsv,
  buatTemplateXlsxBase64,
  FormatBulkImport,
  JenisBulkImport,
  NAMA_FILE_TEMPLATE,
  parseBulkFile,
} from '@/services';
import type { BarisPreview } from '@/utils/aslab-bulk';

export {
  konversiBarisLabKeInput,
  validasiBarisBulkAnggota,
  validasiBarisBulkLab,
  type BarisPreview,
} from '@/utils/aslab-bulk';

function tentukanFormatFile(nama: string, mimeType?: string): FormatBulkImport | null {
  const lower = nama.toLowerCase();
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.csv')) return 'csv';
  if (mimeType?.includes('spreadsheetml')) return 'xlsx';
  if (mimeType?.includes('csv') || mimeType?.includes('comma-separated')) return 'csv';
  return null;
}

export function useBulkImportActions() {
  const [statusPesan, setStatusPesan] = useState<string | null>(null);
  const [errorFile, setErrorFile] = useState<string | null>(null);
  const [memprosesFile, setMemprosesFile] = useState(false);

  const unduhTemplate = useCallback(
    async (jenis: JenisBulkImport, format: FormatBulkImport) => {
      setErrorFile(null);
      setStatusPesan(null);
      setMemprosesFile(true);
      try {
        const namaFile = `${NAMA_FILE_TEMPLATE[jenis]}.${format}`;
        const target = new File(Paths.cache, namaFile);
        target.create({ overwrite: true });

        if (format === 'csv') {
          await target.write(buatTemplateCsv(jenis), { encoding: 'utf8' });
        } else {
          await target.write(buatTemplateXlsxBase64(jenis), {
            encoding: 'base64',
          });
        }

        const bisaShare = await Sharing.isAvailableAsync();
        if (!bisaShare) {
          setStatusPesan(`Template tersimpan di ${target.uri}`);
          return;
        }
        await Sharing.shareAsync(target.uri, {
          mimeType:
            format === 'xlsx'
              ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              : 'text/csv',
          dialogTitle: `Simpan ${namaFile}`,
        });
        setStatusPesan(`Template ${namaFile} siap disimpan/dibagikan.`);
      } catch (err) {
        setErrorFile(
          err instanceof Error
            ? err.message
            : 'Gagal membuat file template.'
        );
      } finally {
        setMemprosesFile(false);
      }
    },
    []
  );

  const pilihDanParse = useCallback(
    async <T extends BarisBulkImport>(
      jenis: JenisBulkImport
    ): Promise<{ namaFile: string; baris: BarisPreview<T>[] } | null> => {
      setErrorFile(null);
      setStatusPesan(null);
      setMemprosesFile(true);
      try {
        const hasil = await DocumentPicker.getDocumentAsync({
          type: [
            'text/csv',
            'text/comma-separated-values',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            '*/*',
          ],
          copyToCacheDirectory: true,
        });
        if (hasil.canceled || !hasil.assets || hasil.assets.length === 0) {
          return null;
        }

        const asset = hasil.assets[0];
        const format = tentukanFormatFile(asset.name, asset.mimeType);
        if (!format) {
          setErrorFile('Format file harus .xlsx atau .csv.');
          return null;
        }

        const file = new File(asset.uri);
        const isi =
          format === 'xlsx' ? await file.base64() : await file.text();

        const parsed = parseBulkFile(jenis, isi, format);
        if (parsed.error.length > 0) {
          setErrorFile(parsed.error.join('\n'));
          return null;
        }

        const baris: BarisPreview<T>[] = parsed.baris.map((data, idx) => ({
          id: `row-${idx + 1}-${Date.now()}`,
          nomorBaris: idx + 1,
          data: data as T,
          accepted: true,
          errors: {},
        }));
        return { namaFile: asset.name, baris };
      } catch (err) {
        setErrorFile(
          err instanceof Error
            ? err.message
            : 'Gagal membaca file yang dipilih.'
        );
        return null;
      } finally {
        setMemprosesFile(false);
      }
    },
    []
  );

  return {
    statusPesan,
    errorFile,
    memprosesFile,
    setErrorFile,
    setStatusPesan,
    unduhTemplate,
    pilihDanParse,
  };
}
