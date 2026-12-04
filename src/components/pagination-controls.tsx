/**
 * @file pagination-controls.tsx
 * @description Hook + komponen paginasi bersama dengan standar 8 item per halaman
 * (FR-44, SRS-51). Dipakai di seluruh daftar panjang agar konsisten.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

/** Jumlah item per halaman sesuai standar Sprint 4 (SRS-51). */
export const ITEM_PER_HALAMAN = 8;

export interface UsePaginationResult<T> {
  /** Potongan item untuk halaman aktif. */
  itemsHalaman: T[];
  halaman: number;
  totalHalaman: number;
  totalItem: number;
  perHalaman: number;
  bisaSebelumnya: boolean;
  bisaBerikutnya: boolean;
  keHalaman: (halaman: number) => void;
  sebelumnya: () => void;
  berikutnya: () => void;
}

function batasiHalaman(halaman: number, totalHalaman: number): number {
  if (!Number.isFinite(halaman)) return 1;
  return Math.min(Math.max(Math.trunc(halaman), 1), totalHalaman);
}

/**
 * Memotong daftar item menjadi halaman berukuran tetap.
 *
 * Halaman aktif otomatis dijepit bila jumlah item menyusut (misalnya setelah
 * penghapusan atau filter), sehingga tidak pernah menampilkan halaman kosong.
 */
export function usePagination<T>(
  items: readonly T[],
  perHalaman: number = ITEM_PER_HALAMAN
): UsePaginationResult<T> {
  const ukuranHalaman =
    Number.isFinite(perHalaman) && perHalaman > 0
      ? Math.trunc(perHalaman)
      : ITEM_PER_HALAMAN;
  const [halaman, setHalaman] = React.useState(1);

  const totalItem = items.length;
  const totalHalaman = Math.max(1, Math.ceil(totalItem / ukuranHalaman));
  const halamanAktif = batasiHalaman(halaman, totalHalaman);

  const awal = (halamanAktif - 1) * ukuranHalaman;
  const itemsHalaman = items.slice(awal, awal + ukuranHalaman);

  const keHalaman = React.useCallback(
    (tujuan: number) => setHalaman(batasiHalaman(tujuan, totalHalaman)),
    [totalHalaman]
  );
  const sebelumnya = React.useCallback(
    () => setHalaman((aktif) => batasiHalaman(aktif - 1, totalHalaman)),
    [totalHalaman]
  );
  const berikutnya = React.useCallback(
    () => setHalaman((aktif) => batasiHalaman(aktif + 1, totalHalaman)),
    [totalHalaman]
  );

  return {
    itemsHalaman,
    halaman: halamanAktif,
    totalHalaman,
    totalItem,
    perHalaman: ukuranHalaman,
    bisaSebelumnya: halamanAktif > 1,
    bisaBerikutnya: halamanAktif < totalHalaman,
    keHalaman,
    sebelumnya,
    berikutnya,
  };
}

export interface PaginationControlsProps {
  halaman: number;
  totalHalaman: number;
  /** Total item, dipakai untuk label ringkasan opsional. */
  totalItem?: number;
  /** Nama item untuk label ringkasan, misalnya "jadwal". */
  labelItem?: string;
  onSebelumnya: () => void;
  onBerikutnya: () => void;
  /** Bila diisi, teks "Hal X dari Y" dapat diketuk untuk lompat halaman. */
  onKeHalaman?: (halaman: number) => void;
}

/**
 * Navigasi halaman `Sebelumnya / Hal X dari Y / Berikutnya` (FR-44).
 * Tidak merender apa pun bila hanya ada satu halaman.
 */
export function PaginationControls({
  halaman,
  totalHalaman,
  totalItem,
  labelItem = 'item',
  onSebelumnya,
  onBerikutnya,
  onKeHalaman,
}: PaginationControlsProps) {
  if (totalHalaman <= 1) return null;

  const bisaSebelumnya = halaman > 1;
  const bisaBerikutnya = halaman < totalHalaman;
  const teksHalaman = `Hal ${halaman} dari ${totalHalaman}`;

  return (
    <View style={styles.container}>
      <View style={styles.navGroup}>
        {onKeHalaman && totalHalaman > 3 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Halaman pertama"
            disabled={!bisaSebelumnya}
            onPress={() => onKeHalaman(1)}
            style={({ pressed }) => [
              styles.jumpTombol,
              !bisaSebelumnya && styles.tombolNonaktif,
              pressed && bisaSebelumnya && styles.tombolDitekan,
            ]}
          >
            <Text
              style={[
                styles.teksTombol,
                !bisaSebelumnya && styles.teksNonaktif,
              ]}
            >
              «
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Halaman sebelumnya"
          accessibilityState={{ disabled: !bisaSebelumnya }}
          disabled={!bisaSebelumnya}
          onPress={onSebelumnya}
          style={({ pressed }) => [
            styles.tombol,
            !bisaSebelumnya && styles.tombolNonaktif,
            pressed && bisaSebelumnya && styles.tombolDitekan,
          ]}
        >
          <Text
            style={[styles.teksTombol, !bisaSebelumnya && styles.teksNonaktif]}
          >
            Sebelumnya
          </Text>
        </Pressable>
      </View>

      <View style={styles.tengah}>
        {onKeHalaman ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${teksHalaman}. Ketuk untuk lompat halaman.`}
            onPress={() => onKeHalaman(halaman < totalHalaman ? halaman + 1 : 1)}
            hitSlop={8}
          >
            <Text style={styles.teksHalaman}>{teksHalaman}</Text>
          </Pressable>
        ) : (
          <Text style={styles.teksHalaman}>{teksHalaman}</Text>
        )}
        {typeof totalItem === 'number' ? (
          <Text style={styles.teksRingkasan}>
            {totalItem} {labelItem}
          </Text>
        ) : null}
      </View>

      <View style={styles.navGroup}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Halaman berikutnya"
          accessibilityState={{ disabled: !bisaBerikutnya }}
          disabled={!bisaBerikutnya}
          onPress={onBerikutnya}
          style={({ pressed }) => [
            styles.tombol,
            !bisaBerikutnya && styles.tombolNonaktif,
            pressed && bisaBerikutnya && styles.tombolDitekan,
          ]}
        >
          <Text
            style={[styles.teksTombol, !bisaBerikutnya && styles.teksNonaktif]}
          >
            Berikutnya
          </Text>
        </Pressable>

        {onKeHalaman && totalHalaman > 3 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Halaman terakhir"
            disabled={!bisaBerikutnya}
            onPress={() => onKeHalaman(totalHalaman)}
            style={({ pressed }) => [
              styles.jumpTombol,
              !bisaBerikutnya && styles.tombolNonaktif,
              pressed && bisaBerikutnya && styles.tombolDitekan,
            ]}
          >
            <Text
              style={[
                styles.teksTombol,
                !bisaBerikutnya && styles.teksNonaktif,
              ]}
            >
              »
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
  },
  navGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  jumpTombol: {
    minHeight: 40,
    minWidth: 34,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#344E38',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tengah: {
    flex: 1,
    alignItems: 'center',
  },
  tombol: {
    minHeight: 40,
    minWidth: 96,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#344E38',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tombolNonaktif: {
    borderColor: '#E6E4DD',
    backgroundColor: '#FAF9F5',
  },
  tombolDitekan: {
    backgroundColor: '#E5EAD7',
  },
  teksTombol: {
    fontSize: 13,
    fontWeight: '600',
    color: '#344E38',
  },
  teksNonaktif: {
    color: '#8C9786',
  },
  teksHalaman: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1C281C',
  },
  teksRingkasan: {
    fontSize: 11,
    color: '#5A6B5A',
    marginTop: 2,
  },
});
