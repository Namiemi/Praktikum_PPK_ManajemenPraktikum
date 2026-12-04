import { Tabs } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ClipboardListIcon,
  MapPinIcon,
  UserIcon,
} from '@/components/icons/praktikum-theme-icons';

export default function AslabTabsLayout() {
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
          height: 62 + insets.bottom,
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
        name="index"
        options={{
          title: 'Beranda Aslab',
          headerShown: false,
          tabBarLabel: 'Beranda',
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
          tabBarIcon: ({ focused }) => (
            <View
              style={[
                styles.petaCircle,
                focused && styles.petaCircleFocused,
              ]}
            >
              <MapPinIcon size={20} color="#FDFBF7" />
            </View>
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

const styles = StyleSheet.create({
  petaCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#3E543E',
    borderWidth: 1.5,
    borderColor: '#C8D7B8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -6,
  },
  petaCircleFocused: {
    backgroundColor: '#4A6B4A',
    borderColor: '#FDFBF7',
  },
});
