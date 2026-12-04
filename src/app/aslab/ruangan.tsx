import React, { useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AslabLabFormModal } from '@/components/aslab/aslab-lab-form-modal';
import { BulkInsertLabModal } from '@/components/aslab/bulk-insert-lab-modal';
import { ConfirmModal } from '@/components/confirm-modal';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import {
  CardCornerLeafOrnament,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import { PaginationControls } from '@/components/pagination-controls';
import { useAslabRuangan } from '@/hooks/use-aslab-ruangan';
import { Laboratorium } from '@/types';

export default function AslabRuanganScreen() {
  const state = useAslabRuangan();
  const [bulkOpen, setBulkOpen] = useState(false);

  if (state.loading) return <LoadingState pesan="Memuat daftar ruangan..." />;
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
                Total Ruangan: {state.filteredLabs.length}
              </Text>
              <View style={styles.headerActions}>
                <Pressable
                  style={({ pressed }) => [
                    styles.bulkBtn,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setBulkOpen(true)}
                >
                  <Text style={styles.bulkBtnText}>Bulk</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.addBtn,
                    pressed && styles.pressed,
                  ]}
                  onPress={state.handleOpenTambah}
                >
                  <PlusIcon size={14} color="#FFFFFF" />
                  <Text style={styles.addBtnText}>Ruangan</Text>
                </Pressable>
              </View>
            </View>

            {state.actionError && !state.formOpen && !state.deletingLab ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{state.actionError}</Text>
              </View>
            ) : null}

            <View style={styles.searchBox}>
              <SearchIcon size={16} />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari nama ruangan atau lokasi gedung"
                placeholderTextColor="#8C9786"
                value={state.kataKunci}
                onChangeText={state.setKataKunci}
              />
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <RuanganCard
            lab={item}
            onEdit={() => state.handleOpenUbah(item)}
            onDelete={() => state.handleRequestHapus(item)}
          />
        )}
        ListFooterComponent={
          <PaginationControls
            halaman={state.pagination.halaman}
            totalHalaman={state.pagination.totalHalaman}
            totalItem={state.pagination.totalItem}
            labelItem="ruangan"
            onSebelumnya={state.pagination.sebelumnya}
            onBerikutnya={state.pagination.berikutnya}
          />
        }
        ListEmptyComponent={
          <EmptyState
            variant="schedule"
            judul="Belum Ada Ruangan Lab"
            deskripsi="Tambahkan ruangan laboratorium fisik secara single atau bulk (.xlsx/.csv)."
          />
        }
      />

      <AslabLabFormModal
        visible={state.formOpen}
        editingLab={state.editingLab}
        submitting={state.submitting}
        errorMessage={state.actionError}
        locationStatus={state.locationStatus}
        locationMessage={state.locationMessage}
        onRequestCurrentLocation={state.handleAmbilLokasiSaatIni}
        onClearLocationStatus={state.handleClearLocationStatus}
        onSubmit={state.handleSimpanLab}
        onClose={state.handleCloseForm}
      />

      <BulkInsertLabModal
        visible={bulkOpen}
        labEksisting={state.laboratoriumList}
        submitting={state.submitting}
        onSubmitBulk={state.handleSimpanBulkLab}
        onClose={() => setBulkOpen(false)}
      />

      <ConfirmModal
        visible={state.deletingLab !== null}
        title="Hapus Ruangan Lab?"
        message={
          state.deletingLab
            ? `Hapus ruangan '${state.deletingLab.nama}'? Ruangan yang sudah digunakan sesi tidak dapat dihapus.`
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

function RuanganCard({
  lab,
  onEdit,
  onDelete,
}: {
  lab: Laboratorium;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {lab.nama}
        </Text>
        <View style={styles.radiusPill}>
          <Text style={styles.radiusPillText}>Radius {lab.radius} m</Text>
        </View>
      </View>

      <View style={styles.infoRow}>
        <MapPinIcon size={13} color="#5A6B5A" />
        <Text style={styles.lokasiText} numberOfLines={1}>
          {lab.lokasi}
        </Text>
      </View>
      <Text style={styles.coordText}>
        {lab.latitude.toFixed(6)}, {lab.longitude.toFixed(6)}
      </Text>

      <View style={styles.actionRow}>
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
    </View>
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
  headerActions: { flexDirection: 'row', gap: 8 },
  bulkBtn: {
    backgroundColor: '#E5EAD7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    justifyContent: 'center',
  },
  bulkBtnText: { fontSize: 12, fontWeight: '700', color: '#2D3E2D' },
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
  pressed: { opacity: 0.84 },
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#1C281C' },
  radiusPill: {
    backgroundColor: '#E5EAD7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  radiusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2D3E2D',
    fontVariant: ['tabular-nums'],
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingRight: 44,
  },
  lokasiText: { flex: 1, fontSize: 12, color: '#4A5D4A' },
  coordText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingRight: 44,
  },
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
  cornerOrnament: { position: 'absolute', right: 0, bottom: 0 },
});
