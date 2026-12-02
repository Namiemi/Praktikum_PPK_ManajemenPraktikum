/**
 * @file tagihan-banner.tsx
 * @description Banner pengingat tagihan denda yang belum lunas di Jadwal Praktikan (FR-55).
 */

import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TagihanDenda } from '@/types';

import { formatRupiah } from './format';

export interface TagihanBannerProps {
  tagihanList: TagihanDenda[];
}

export function TagihanBanner({ tagihanList }: TagihanBannerProps) {
  const belumLunas = tagihanList.filter((t) => t.status !== 'lunas');
  if (belumLunas.length === 0) return null;

  const total = belumLunas.reduce((jumlah, t) => jumlah + t.nominal, 0);
  const adaPending = belumLunas.some((t) => t.status === 'pending');

  return (
    <Pressable
      style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
      onPress={() => router.push({ pathname: '/praktikan/riwayat', params: { tab: 'tagihan' } })}
      accessibilityRole="button"
      accessibilityLabel={`${belumLunas.length} tagihan denda belum lunas, total ${formatRupiah(total)}. Buka tagihan.`}
    >
      <View style={styles.teks}>
        <Text style={styles.judul}>
          {belumLunas.length} tagihan denda belum lunas
        </Text>
        <Text style={styles.deskripsi}>
          Total {formatRupiah(total)}
          {adaPending ? ' · ada pembayaran yang belum selesai' : ''}
        </Text>
      </View>
      <Text style={styles.aksi}>Bayar ›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FDF4F2',
    borderWidth: 1,
    borderColor: '#F4C7C0',
    borderLeftWidth: 4,
    borderLeftColor: '#B3261E',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  pressed: {
    opacity: 0.85,
  },
  teks: {
    flex: 1,
  },
  judul: {
    fontSize: 14,
    fontWeight: '700',
    color: '#7A1B14',
  },
  deskripsi: {
    fontSize: 12,
    color: '#7A2F23',
    marginTop: 2,
  },
  aksi: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B3261E',
  },
});
