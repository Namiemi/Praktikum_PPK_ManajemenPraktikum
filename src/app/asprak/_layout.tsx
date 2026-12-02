import { Tabs } from 'expo-router';
import React from 'react';

import {
  CalendarIcon,
  ClipboardListIcon,
  MapPinIcon,
  UserIcon,
  UsersIcon,
} from '@/components/icons/praktikum-theme-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function AsistenTabLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#2E4028' },
        headerTintColor: '#FDFBF7',
        headerTitleStyle: { fontWeight: '700', color: '#FDFBF7' },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: '#2E4028',
          borderTopColor: '#202D1D',
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 6,
        },
        tabBarActiveTintColor: '#FDFBF7',
        tabBarInactiveTintColor: '#A0A79A',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="jadwal"
        options={{
          title: 'Jadwal Asprak',
          headerShown: false,
          tabBarLabel: 'Jadwal',
          tabBarIcon: ({ color, size }) => (
            <CalendarIcon size={size ?? 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="kelas"
        options={{
          title: 'Kelola Kelas',
          headerShown: false,
          tabBarLabel: 'Kelas',
          tabBarIcon: ({ color, size }) => (
            <UsersIcon size={size ?? 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="izin"
        options={{
          title: 'Pengajuan Izin',
          headerShown: false,
          tabBarLabel: 'Izin',
          tabBarIcon: ({ color, size }) => (
            <ClipboardListIcon size={size ?? 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="peta"
        options={{
          title: 'Peta Laboratorium',
          headerShown: false,
          tabBarLabel: 'Peta',
          tabBarIcon: ({ color, size }) => (
            <MapPinIcon size={size ?? 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profil"
        options={{
          title: 'Profil Asprak',
          tabBarLabel: 'Profil',
          tabBarIcon: ({ color, size }) => (
            <UserIcon size={size ?? 22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
