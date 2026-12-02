/**
 * @file lab-detail-modal.tsx
 * @description Modal detail laboratorium Aslab untuk melihat konfigurasi kebijakan,
 * daftar Praktikan & Asprak (pagination 8/halaman), membuka modal Insert Anggota,
 * dan memicu perpindahan anggota antar lab (FR-47, FR-48, FR-50).
 */

import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  PaginationControls,
  usePagination,
} from '@/components/pagination-controls';
import {
  GRACE_PERIOD_MENIT_DEFAULT,
  Laboratorium,
  NOMINAL_DENDA_DEFAULT,
  User,
} from '@/types';

export interface LabDetailModalProps {
  visible: boolean;
  lab: Laboratorium | null;
  praktikanList: readonly User[];
  asprakList: readonly User[];
  onOpenInsertPraktikan: () => void;
  onOpenInsertAsprak: () => void;
  onRequestPindah: (user: User, field: 'praktikanIds' | 'asprakIds') => void;
  onClose: () => void;
}

function resolveAnggota(ids: readonly string[] = [], pool: readonly User[]): User[] {
  const map = new Map(pool.map((u) => [u.id, u]));
  return ids.map(
    (id) =>
      map.get(id) ?? {
        id,
        nama: `Pengguna (${id.slice(0, 6)})`,
        nim: '-',
        email: '-',
        peran: 'praktikan',
      }
  );
}

function LabDetailContent({
  lab,
  praktikanList,
  asprakList,
  onOpenInsertPraktikan,
  onOpenInsertAsprak,
  onRequestPindah,
  onClose,
}: Omit<LabDetailModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'praktikan' | 'asprak'>('praktikan');

  const praktikanAnggota = useMemo(
    () => (lab ? resolveAnggota(lab.praktikanIds, praktikanList) : []),
    [lab, praktikanList]
  );
  const asprakAnggota = useMemo(
    () => (lab ? resolveAnggota(lab.asprakIds, asprakList) : []),
    [lab, asprakList]
  );

  const daftarAktif = tab === 'praktikan' ? praktikanAnggota : asprakAnggota;
  const pagination = usePagination(daftarAktif);

  if (!lab) return null;

  const grace = lab.gracePeriodMenit ?? GRACE_PERIOD_MENIT_DEFAULT;
  const denda = lab.nominalDenda ?? NOMINAL_DENDA_DEFAULT;

  return (
    <View style={styles.backdrop}>
      <Pressable style={styles.backdropDismiss} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        <View style={styles.dragHandle} />
        <Text style={styles.title}>{lab.nama}</Text>
        <Text style={styles.subtitle}>
          {lab.mataKuliah || 'Mata Kuliah Umum'} · {lab.lokasi}
        </Text>
        <View style={styles.divider} />

        <View style={styles.metaCard}>
          <Text style={styles.metaText}>
            Radius {lab.radius} m · Toleransi {grace} mnt · Denda Rp{' '}
            {denda.toLocaleString('id-ID')}
          </Text>
          <Text style={styles.coordText}>
            Koordinat: {lab.latitude.toFixed(6)}, {lab.longitude.toFixed(6)}
          </Text>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setTab('praktikan')}
            style={[styles.tabBtn, tab === 'praktikan' && styles.tabBtnAktif]}
          >
            <Text
              style={[
                styles.tabText,
                tab === 'praktikan' && styles.tabTextAktif,
              ]}
            >
              Praktikan ({praktikanAnggota.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('asprak')}
            style={[styles.tabBtn, tab === 'asprak' && styles.tabBtnAktif]}
          >
            <Text
              style={[styles.tabText, tab === 'asprak' && styles.tabTextAktif]}
            >
              Asprak ({asprakAnggota.length})
            </Text>
          </Pressable>
        </View>

        <Pressable
          style={styles.insertBtn}
          onPress={
            tab === 'praktikan' ? onOpenInsertPraktikan : onOpenInsertAsprak
          }
        >
          <Text style={styles.insertBtnText}>
            + Insert {tab === 'praktikan' ? 'Praktikan' : 'Asprak'} (Single / Bulk)
          </Text>
        </Pressable>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {daftarAktif.length === 0 ? (
            <Text style={styles.emptyText}>
              Belum ada {tab === 'praktikan' ? 'praktikan' : 'asprak'} di
              laboratorium ini.
            </Text>
          ) : (
            <>
              {pagination.itemsHalaman.map((user) => (
                <View key={user.id} style={styles.memberCard}>
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{user.nama}</Text>
                    <Text style={styles.memberMeta}>
                      {user.nim} · {user.email}
                    </Text>
                  </View>
                  <Pressable
                    style={styles.moveBtn}
                    onPress={() =>
                      onRequestPindah(
                        user,
                        tab === 'praktikan' ? 'praktikanIds' : 'asprakIds'
                      )
                    }
                  >
                    <Text style={styles.moveBtnText}>Pindah</Text>
                  </Pressable>
                </View>
              ))}
              <PaginationControls
                halaman={pagination.halaman}
                totalHalaman={pagination.totalHalaman}
                totalItem={pagination.totalItem}
                labelItem={tab}
                onSebelumnya={pagination.sebelumnya}
                onBerikutnya={pagination.berikutnya}
              />
            </>
          )}
        </ScrollView>

        <Pressable style={styles.closeBtn} onPress={onClose}>
          <Text style={styles.closeText}>Tutup</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function LabDetailModal(props: LabDetailModalProps) {
  return (
    <Modal
      transparent
      visible={props.visible}
      animationType="slide"
      onRequestClose={props.onClose}
    >
      {props.visible ? (
        <LabDetailContent
          key={props.lab?.id ?? 'none'}
          lab={props.lab}
          praktikanList={props.praktikanList}
          asprakList={props.asprakList}
          onOpenInsertPraktikan={props.onOpenInsertPraktikan}
          onOpenInsertAsprak={props.onOpenInsertAsprak}
          onRequestPindah={props.onRequestPindah}
          onClose={props.onClose}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 40, 28, 0.65)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    width: '100%',
    maxWidth: 540,
    height: '88%',
    alignSelf: 'center',
    backgroundColor: '#FAF9F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D7C9',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1C281C',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: '#5A6B5A',
    textAlign: 'center',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#EAECE3',
    marginVertical: 12,
  },
  metaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 10,
    gap: 3,
    marginBottom: 12,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2D3E2D',
  },
  coordText: {
    fontSize: 11,
    color: '#5A6B5A',
    fontVariant: ['tabular-nums'],
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#EAE8E1',
    borderRadius: 12,
    padding: 3,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnAktif: {
    backgroundColor: '#FFFFFF',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A6B5A',
  },
  tabTextAktif: {
    color: '#1C281C',
    fontWeight: '700',
  },
  insertBtn: {
    backgroundColor: '#344E38',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  insertBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 8,
    paddingBottom: 12,
  },
  emptyText: {
    fontSize: 13,
    color: '#5A6B5A',
    textAlign: 'center',
    paddingVertical: 24,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 12,
  },
  memberInfo: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C281C',
  },
  memberMeta: {
    fontSize: 11,
    color: '#5A6B5A',
  },
  moveBtn: {
    backgroundColor: '#E5EAD7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  moveBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2D3E2D',
  },
  closeBtn: {
    backgroundColor: '#2D3E2D',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 8,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
