import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { PilihPeranWaveTop } from '@/components/icons/praktikum-theme-icons';
import { TabHeader } from '@/components/tab-header';
import { usePraktikum } from '@/context/praktikum-context';

/**
 * Placeholder sementara tab Dashboard Aslab sebelum `feature/aslab-dashboard` (FR-51) di-merge.
 */
export default function AslabDashboardStubScreen() {
  const { currentUser } = usePraktikum();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.waveTopWrapper} pointerEvents="none">
        <PilihPeranWaveTop width="100%" height={175} />
      </View>
      <View style={styles.content}>
        <TabHeader
          userId={currentUser?.id}
          nama={currentUser?.nama ?? 'Aslab'}
          title="Dashboard Lab"
          isAsisten
        />
        <EmptyState
          variant="schedule"
          judul="Dashboard Lab"
          deskripsi="Gunakan tab Laboratorium untuk mengelola lab dan anggota, atau tab Peta untuk memantau lokasi."
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDFBF7',
    position: 'relative',
  },
  waveTopWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
  },
});
