/**
 * @file dashboard-keuangan-card.tsx
 * @description Kartu item riwayat keuangan denda praktikum pada Dashboard Aslab (FR-51).
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ItemKeuanganDashboard } from '@/hooks/use-aslab-dashboard';
import { formatDateIndo } from '@/utils';

const STATUS_CONFIG: Record<
  ItemKeuanganDashboard['status'],
  { label: string; bg: string; fg: string }
> = {
  success: { label: 'LUNAS', bg: '#C8D7B8', fg: '#1C281C' },
  pending: { label: 'PENDING', bg: '#F7E7B7', fg: '#7A5400' },
  belum_bayar: { label: 'BELUM BAYAR', bg: '#EAE8E1', fg: '#5A6B5A' },
  failed: { label: 'GAGAL', bg: '#F4DFDA', fg: '#9E3B2B' },
};

export function DashboardKeuanganCard({
  item,
}: {
  item: ItemKeuanganDashboard;
}) {
  const cfg = STATUS_CONFIG[item.status];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.sesiLabel} numberOfLines={2}>
          {item.sesiLabel}
        </Text>
        <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
          <Text style={[styles.badgeText, { color: cfg.fg }]}>{cfg.label}</Text>
        </View>
      </View>

      <Text style={styles.praktikanText}>
        {item.praktikanNama} ({item.praktikanNim})
      </Text>
      <Text style={styles.metaText}>
        {item.kelasNama}
        {item.tanggal ? ` · ${formatDateIndo(item.tanggal)}` : ''}
        {item.metodePembayaran ? ` · ${item.metodePembayaran}` : ''}
      </Text>

      <Text style={styles.nominal}>
        Rp {item.nominal.toLocaleString('id-ID')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 14,
    gap: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  sesiLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#1C281C',
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  praktikanText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E3E2E',
  },
  metaText: {
    fontSize: 11,
    color: '#5A6B5A',
  },
  nominal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#344E38',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
});
