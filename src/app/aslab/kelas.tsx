import { router } from 'expo-router';
import React from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { KelasAnggotaModal } from '@/components/aslab/kelas-anggota-modal';
import { KelasFormModal } from '@/components/aslab/kelas-form-modal';
import { ConfirmModal } from '@/components/confirm-modal';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import {
  CardCornerLeafOrnament,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  UsersIcon,
} from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import { PaginationControls } from '@/components/pagination-controls';
import { useAslabKelas } from '@/hooks/use-aslab-kelas';
import { Kelas } from '@/types';

export default function AslabKelasScreen() {
  const state = useAslabKelas();

  if (state.loading) return <LoadingState pesan="Memuat daftar kelas..." />;
  if (state.error) return <ErrorState pesan={state.error} onRetry={state.retry} />;

  return (
    <View style={styles.container}>
      <FlatList
        data={state.pagination.itemsHalaman}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.topRow}>
              <Text style={styles.countText}>
                Total Kelas: {state.filteredKelas.length}
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.addBtn,
                  pressed && styles.pressed,
                ]}
                onPress={state.handleOpenTambah}
              >
                <PlusIcon size={14} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Kelas</Text>
              </Pressable>
            </View>

            {state.actionError && !state.formOpen && !state.deletingKelas ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{state.actionError}</Text>
              </View>
            ) : null}

            <View style={styles.searchBox}>
              <SearchIcon size={16} />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari nama kelas (mis. Basis Data - B01)"
                placeholderTextColor="#8C9786"
                value={state.kataKunci}
                onChangeText={state.setKataKunci}
              />
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const anggota = state.anggotaPerKelas.get(item.id) ?? {
            praktikan: [],
            asprak: [],
          };
          return (
            <KelasItemCard
              kelas={item}
              jumlahPraktikan={anggota.praktikan.length}
              jumlahAsprak={anggota.asprak.length}
              onAnggota={() => state.setDetailKelasId(item.id)}
              onEdit={() => state.handleOpenUbah(item)}
              onDelete={() => state.handleRequestHapus(item)}
            />
          );
        }}
        ListFooterComponent={
          <PaginationControls
            halaman={state.pagination.halaman}
            totalHalaman={state.pagination.totalHalaman}
            totalItem={state.pagination.totalItem}
            labelItem="kelas"
            onSebelumnya={state.pagination.sebelumnya}
            onBerikutnya={state.pagination.berikutnya}
          />
        }
        ListEmptyComponent={
          <EmptyState
            variant="schedule"
            judul="Belum Ada Kelas"
            deskripsi="Tambahkan kelas praktikum unik (contoh: Basis Data - B01) untuk menugaskan Asprak dan Praktikan."
          />
        }
      />

      <KelasFormModal
        visible={state.formOpen}
        editingKelas={state.editingKelas}
        submitting={state.submitting}
        errorMessage={state.actionError}
        onSubmit={state.handleSimpanKelas}
        onClose={state.handleCloseForm}
      />

      <KelasAnggotaModal
        visible={state.detailKelas !== null}
        kelas={state.detailKelas}
        praktikan={state.detailAnggota.praktikan}
        asprak={state.detailAnggota.asprak}
        submitting={state.submitting}
        onHapusAnggota={state.handleHapusAnggota}
        onOpenImportPraktikan={(kelasId) => {
          state.setDetailKelasId(null);
          router.push({ pathname: '/aslab/import-praktikan', params: { kelasId } });
        }}
        onOpenImportAsprak={(kelasId) => {
          state.setDetailKelasId(null);
          router.push({ pathname: '/aslab/import-asprak', params: { kelasId } });
        }}
        onClose={() => state.setDetailKelasId(null)}
      />

      <ConfirmModal
        visible={state.deletingKelas !== null}
        title="Hapus Kelas?"
        message={
          state.deletingKelas
            ? `Hapus '${state.deletingKelas.nama}' beserta keanggotaannya? Kelas yang sudah memiliki sesi tidak dapat dihapus.`
            : ''
        }
        confirmText="Ya, Hapus"
        cancelText="Batal"
        variant="danger"
        isDestructive
        onConfirm={state.handleConfirmHapus}
        onCancel={state.handleCancelHapus}
      />
    </View>
  );
}

function KelasItemCard({
  kelas,
  jumlahPraktikan,
  jumlahAsprak,
  onAnggota,
  onEdit,
  onDelete,
}: {
  kelas: Kelas;
  jumlahPraktikan: number;
  jumlahAsprak: number;
  onAnggota: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onAnggota}
    >
      <Text style={styles.cardTitle} numberOfLines={2}>
        {kelas.nama}
      </Text>
      <View style={styles.infoRow}>
        <UsersIcon size={13} color="#5A6B5A" />
        <Text style={styles.memberSummary}>
          Praktikan: {jumlahPraktikan} · Asprak: {jumlahAsprak}
        </Text>
      </View>

      <View style={styles.actionRow}>
        <Pressable style={styles.detailPill} onPress={onAnggota}>
          <Text style={styles.detailPillText}>Anggota</Text>
        </Pressable>
        <Pressable style={styles.editPill} onPress={onEdit}>
          <PencilIcon size={13} color="#3E543E" />
          <Text style={styles.editPillText}>Ubah</Text>
        </Pressable>
        <Pressable style={styles.deletePill} onPress={onDelete}>
          <TrashIcon size={13} color="#9E3B2B" />
          <Text style={styles.deletePillText}>Hapus</Text>
        </Pressable>
      </View>

      <View style={styles.cornerOrnament} pointerEvents="none">
        <CardCornerLeafOrnament width={68} height={68} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDFBF7' },
  listContent: { padding: 18, paddingBottom: 32, flexGrow: 1 },
  header: { gap: 10, marginBottom: 14 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countText: { fontSize: 14, fontWeight: '700', color: '#2E3E2E' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#344E38',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  errorBanner: { backgroundColor: '#F4DFDA', borderRadius: 12, padding: 10 },
  errorText: { fontSize: 12, fontWeight: '600', color: '#9E3B2B' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E4DD',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, height: 42, fontSize: 13, color: '#1C281C' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 16,
    marginBottom: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1C281C' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingRight: 44,
  },
  memberSummary: { fontSize: 12, color: '#5A6B5A' },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingRight: 44,
  },
  detailPill: {
    backgroundColor: '#2D3E2D',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  detailPillText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5F2EB',
    borderWidth: 1,
    borderColor: '#D5E0D5',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  editPillText: { fontSize: 11, fontWeight: '600', color: '#3E543E' },
  deletePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F4DFDA',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  deletePillText: { fontSize: 11, fontWeight: '700', color: '#9E3B2B' },
  pressed: { opacity: 0.84 },
  cornerOrnament: { position: 'absolute', right: 0, bottom: 0 },
});
