import { Stack } from 'expo-router';
import React from 'react';

export default function AslabStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#2E4028' },
        headerTintColor: '#FDFBF7',
        headerTitleStyle: { fontWeight: '700', color: '#FDFBF7' },
        headerShadowVisible: false,
        headerBackTitle: 'Beranda',
        contentStyle: { backgroundColor: '#FDFBF7' },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="kelas" options={{ title: 'Kelola Kelas' }} />
      <Stack.Screen name="ruangan" options={{ title: 'Ruangan Lab' }} />
      <Stack.Screen
        name="import-praktikan"
        options={{ title: 'Import Praktikan' }}
      />
      <Stack.Screen name="import-asprak" options={{ title: 'Import Asprak' }} />
      <Stack.Screen
        name="dashboard"
        options={{ title: 'Dashboard Praktikum' }}
      />
      <Stack.Screen name="keuangan" options={{ title: 'Keuangan Denda' }} />
      <Stack.Screen
        name="konfigurasi-denda"
        options={{ title: 'Pengaturan Denda' }}
      />
    </Stack>
  );
}
