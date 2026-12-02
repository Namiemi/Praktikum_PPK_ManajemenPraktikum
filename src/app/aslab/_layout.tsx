import { Tabs } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ClipboardListIcon,
  FileTextIcon,
  MapPinIcon,
  UserIcon,
} from '@/components/icons/praktikum-theme-icons';

export default function AslabTabLayout() {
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
        name="dashboard"
        options={{
          title: 'Dashboard Aslab',
          headerShown: false,
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <ClipboardListIcon size={size ?? 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="laboratorium"
        options={{
          title: 'Manajemen Laboratorium',
          headerShown: false,
          tabBarLabel: 'Laboratorium',
          tabBarIcon: ({ color, size }) => (
            <FileTextIcon size={size ?? 22} color={color} />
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
          title: 'Profil Aslab',
          tabBarLabel: 'Profil',
          tabBarIcon: ({ color, size }) => (
            <UserIcon size={size ?? 22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
