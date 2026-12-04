import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CalendarIcon,
  CardCornerLeafOrnament,
  ClockIcon,
  MapPinIcon,
  UsersIcon,
} from '@/components/icons/praktikum-theme-icons';
import { StatusBadge } from '@/components/status-badge';
import type { StatusLabItem } from '@/hooks/use-aslab-dashboard';
import type { SesiPraktikum } from '@/types';
import { formatDateIndo } from '@/utils';

const STATUS_LAB_STYLE: Record<
  StatusLabItem['status'],
  { label: string; bg: string; fg: string; accent: string }
> = {
  berlangsung: {
    label: 'BERLANGSUNG',
    bg: '#C8D7B8',
    fg: '#1C281C',
    accent: '#2D5A36',
  },
  terjadwal: {
    label: 'TERJADWAL',
    bg: '#E5EAD7',
    fg: '#2D3E2D',
    accent: '#7A9468',
  },
  selesai: {
    label: 'SELESAI',
    bg: '#EAE8E1',
    fg: '#5A6B5A',
    accent: '#9EA89D',
  },
  kosong: {
    label: 'TIDAK ADA SESI',
    bg: '#F5F2EB',
    fg: '#7A8675',
    accent: '#DCD9CF',
  },
};

export interface DashboardHeroCardProps {
  totalKelas: number;
  totalLab: number;
  totalPraktikan: number;
  berlangsungLabCount: number;
}

export function DashboardHeroCard({
  totalKelas,
  totalLab,
  totalPraktikan,
  berlangsungLabCount,
}: DashboardHeroCardProps) {
  const adaLive = berlangsungLabCount > 0;

  return (
    <View style={styles.heroCard}>
      <View style={styles.liveBadge}>
        <View style={[styles.liveDot, adaLive && styles.liveDotAktif]} />
        <Text style={styles.liveText}>
          {adaLive
            ? `${berlangsungLabCount} Ruangan Sedang Dipakai`
            : 'Tidak Ada Ruangan Sedang Dipakai'}
        </Text>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{totalKelas}</Text>
          <Text style={styles.metricLabel}>Kelas Aktif</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{totalLab}</Text>
          <Text style={styles.metricLabel}>Ruangan Lab</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{totalPraktikan}</Text>
          <Text style={styles.metricLabel}>Praktikan</Text>
        </View>
      </View>

      <View style={styles.cornerOrnament} pointerEvents="none">
        <CardCornerLeafOrnament width={78} height={78} />
      </View>
    </View>
  );
}

export interface RuanganStatusCardProps {
  item: StatusLabItem;
}

export function RuanganStatusCard({ item }: RuanganStatusCardProps) {
  const badge = STATUS_LAB_STYLE[item.status];
  const sesiUtama =
    item.aktivitas.berlangsung[0] ?? item.aktivitas.berikutnya ?? null;
  const sedangBerlangsung = item.status === 'berlangsung';

  return (
    <View style={styles.cardOuter}>
      <View style={[styles.accentBar, { backgroundColor: badge.accent }]} />
      <View style={styles.cardBody}>
        <View style={styles.cardHeader}>
          <View style={styles.flex1}>
            <Text style={styles.cardTitle}>{item.lab.nama}</Text>
            <View style={styles.inlineMeta}>
              <MapPinIcon size={12} color="#5A6B5A" />
              <Text style={styles.cardSubtitle} numberOfLines={1}>
                {item.lab.lokasi}
              </Text>
            </View>
          </View>
          <View style={[styles.pill, { backgroundColor: badge.bg }]}>
            <Text style={[styles.pillText, { color: badge.fg }]}>
              {badge.label}
            </Text>
          </View>
        </View>

        {sesiUtama ? (
          <View
            style={[
              styles.innerSesiBox,
              sedangBerlangsung && styles.innerSesiBoxLive,
            ]}
          >
            <Text style={styles.innerSesiKelas} numberOfLines={1}>
              {sesiUtama.kelasNama}
            </Text>
            <Text style={styles.innerSesiTopik} numberOfLines={1}>
              Pertemuan {sesiUtama.pertemuan} · {sesiUtama.topik}
            </Text>
            <View style={styles.inlineMeta}>
              <ClockIcon size={11} color="#344E38" />
              <Text style={styles.innerSesiJam}>
                {sesiUtama.jamMulai}–{sesiUtama.jamSelesai} WIB
              </Text>
            </View>
          </View>
        ) : (
          <Text style={styles.mutedInfo}>
            Tidak ada sesi aktif atau terjadwal berikutnya.
          </Text>
        )}

        <Text style={styles.footerMeta}>
          {item.sesiHariIniCount > 0
            ? `${item.sesiHariIniCount} sesi terjadwal hari ini`
            : 'Belum ada sesi hari ini'}
        </Text>
      </View>

      <View style={styles.cornerOrnament} pointerEvents="none">
        <CardCornerLeafOrnament width={60} height={60} />
      </View>
    </View>
  );
}

export interface DashboardSesiCardProps {
  sesi: SesiPraktikum;
  lokasiLab?: string;
}

export function DashboardSesiCard({ sesi, lokasiLab }: DashboardSesiCardProps) {
  const statusBadge =
    sesi.status === 'DIBUKA'
      ? 'dibuka'
      : sesi.status === 'DITUTUP'
        ? 'ditutup'
        : 'belum_dibuka';

  const accentColor =
    sesi.status === 'DIBUKA'
      ? '#2D5A36'
      : sesi.status === 'BELUM_DIBUKA'
        ? '#C9A44C'
        : '#B8B4A7';

  return (
    <View style={styles.cardOuter}>
      <View style={[styles.accentBar, { backgroundColor: accentColor }]} />
      <View style={styles.cardBody}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {sesi.kelasNama}
          </Text>
          <StatusBadge status={statusBadge} />
        </View>

        <Text style={styles.sesiTopik} numberOfLines={2}>
          Pertemuan {sesi.pertemuan} · {sesi.topik}
        </Text>

        <View style={styles.pillMetaWrap}>
          <View style={styles.metaChip}>
            <CalendarIcon size={11} color="#475A47" />
            <Text style={styles.metaChipText}>
              {formatDateIndo(sesi.tanggal)}
            </Text>
          </View>
          <View style={styles.metaChip}>
            <ClockIcon size={11} color="#475A47" />
            <Text style={styles.metaChipText}>
              {sesi.jamMulai}–{sesi.jamSelesai} WIB
            </Text>
          </View>
          <View style={styles.metaChip}>
            <MapPinIcon size={11} color="#475A47" />
            <Text style={styles.metaChipText}>
              {sesi.labNama}
              {lokasiLab ? ` · ${lokasiLab}` : ''}
            </Text>
          </View>
          {sesi.asprakNama ? (
            <View style={styles.metaChip}>
              <UsersIcon size={11} color="#475A47" />
              <Text style={styles.metaChipText}>{sesi.asprakNama}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#263B29',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    gap: 14,
    shadowColor: '#1C281C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  liveBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#8B9A89',
  },
  liveDotAktif: {
    backgroundColor: '#A8D08D',
  },
  liveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F3F6F0',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 13,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 2,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#C8D7B8',
  },
  cardOuter: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2EBE0',
    shadowColor: '#2B3A2C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  accentBar: {
    width: 4,
  },
  cardBody: {
    flex: 1,
    padding: 14,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
    color: '#1C281C',
  },
  inlineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  cardSubtitle: {
    flex: 1,
    fontSize: 12,
    color: '#5A6B5A',
  },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  innerSesiBox: {
    backgroundColor: '#FAF9F5',
    borderWidth: 1,
    borderColor: '#EAE8E1',
    borderRadius: 12,
    padding: 10,
    gap: 3,
  },
  innerSesiBoxLive: {
    backgroundColor: '#F5F8F3',
    borderColor: '#D0DCCF',
  },
  innerSesiKelas: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1C281C',
  },
  innerSesiTopik: {
    fontSize: 12,
    fontWeight: '500',
    color: '#3E543E',
  },
  innerSesiJam: {
    fontSize: 11,
    fontWeight: '600',
    color: '#344E38',
    fontVariant: ['tabular-nums'],
  },
  mutedInfo: {
    fontSize: 12,
    color: '#8C9786',
    fontStyle: 'italic',
  },
  footerMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6E7A6A',
  },
  sesiTopik: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2E3E2E',
    lineHeight: 18,
  },
  pillMetaWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5F2EB',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475A47',
  },
  cornerOrnament: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
});
