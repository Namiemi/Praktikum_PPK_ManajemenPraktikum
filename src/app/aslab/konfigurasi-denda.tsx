import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ErrorState } from '@/components/error-state';
import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import { LoadingState } from '@/components/loading-state';
import { useAslabKonfigurasiDenda } from '@/hooks/use-aslab-konfigurasi-denda';

export default function AslabKonfigurasiDendaScreen() {
  const state = useAslabKonfigurasiDenda();

  if (state.loading) {
    return <LoadingState pesan="Memuat konfigurasi denda..." />;
  }
  if (state.error) {
    return <ErrorState pesan={state.error} onRetry={state.retry} />;
  }

  return (
    <KeyboardAwareScroll
      containerStyle={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>Kebijakan Denda Global</Text>
        <Text style={styles.infoDesc}>
          Grace period di-snapshot ke sesi saat Asprak membuka sesi. Nominal
          denda di-snapshot ke tagihan saat praktikan tercatat terlambat.
        </Text>
      </View>

      {state.statusMessage ? (
        <View style={styles.successBanner}>
          <Text style={styles.successText}>{state.statusMessage}</Text>
        </View>
      ) : null}

      {state.actionError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{state.actionError}</Text>
        </View>
      ) : null}

      <View style={styles.formCard}>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Nominal Denda Keterlambatan (Rp)</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            placeholder="10000"
            placeholderTextColor="#8C9786"
            value={state.nominalText}
            onChangeText={(val) => state.setNominalText(val.replace(/\D/g, ''))}
            editable={!state.submitting}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Grace Period / Toleransi (Menit)</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            placeholder="15"
            placeholderTextColor="#8C9786"
            value={state.graceText}
            onChangeText={(val) => state.setGraceText(val.replace(/\D/g, ''))}
            editable={!state.submitting}
          />
        </View>

        {state.konfigurasiDenda.diperbaruiPada ? (
          <Text style={styles.updatedText}>
            Terakhir diperbarui:{' '}
            {state.konfigurasiDenda.diperbaruiPada.toLocaleString('id-ID')}
          </Text>
        ) : null}

        <Pressable
          style={[styles.saveBtn, state.submitting && styles.disabled]}
          onPress={state.handleSimpan}
          disabled={state.submitting}
        >
          {state.submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.saveText}>Simpan Konfigurasi</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAwareScroll>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDFBF7' },
  content: { padding: 18, gap: 12 },
  infoCard: {
    backgroundColor: '#F3F6EE',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C8D7B8',
    padding: 14,
    gap: 4,
  },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#1C281C' },
  infoDesc: { fontSize: 12, color: '#4A5D4A', lineHeight: 18 },
  successBanner: { backgroundColor: '#E5EAD7', borderRadius: 12, padding: 12 },
  successText: { fontSize: 12, fontWeight: '600', color: '#2D3E2D' },
  errorBanner: { backgroundColor: '#F4DFDA', borderRadius: 12, padding: 12 },
  errorText: { fontSize: 12, fontWeight: '600', color: '#9E3B2B' },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 16,
    gap: 14,
  },
  fieldGroup: { gap: 6 },
  label: { fontSize: 12, fontWeight: '700', color: '#2E3E2E' },
  input: {
    height: 46,
    backgroundColor: '#FAF9F5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#1C281C',
    fontVariant: ['tabular-nums'],
  },
  updatedText: { fontSize: 11, color: '#5A6B5A' },
  saveBtn: {
    backgroundColor: '#2D3E2D',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  disabled: { opacity: 0.6 },
});
