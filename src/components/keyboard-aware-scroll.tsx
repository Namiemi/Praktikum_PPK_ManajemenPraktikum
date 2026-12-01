/**
 * @file keyboard-aware-scroll.tsx
 * @description Wrapper standar `KeyboardAvoidingView` + `ScrollView` agar form tidak
 * terhalang keyboard di Android maupun iOS (FR-44, SRS-54).
 *
 * Catatan perbaikan bug Sprint 3: Android wajib memakai `behavior="height"`
 * (bukan `undefined`) supaya area scroll benar-benar menyusut saat keyboard muncul.
 */

import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface KeyboardAwareScrollProps extends ScrollViewProps {
  children: React.ReactNode;
  /** Gaya pembungkus `KeyboardAvoidingView`, misalnya `flex: 1` atau background. */
  containerStyle?: StyleProp<ViewStyle>;
  /** Offset tambahan dari header/navigasi agar konten tidak tertutup. */
  keyboardVerticalOffset?: number;
}

/**
 * Pembungkus form lintas platform dengan `keyboardShouldPersistTaps="handled"`.
 */
export function KeyboardAwareScroll({
  children,
  containerStyle,
  keyboardVerticalOffset = 0,
  contentContainerStyle,
  keyboardShouldPersistTaps = 'handled',
  ...scrollProps
}: KeyboardAwareScrollProps) {
  return (
    <KeyboardAvoidingView
      style={[styles.container, containerStyle]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={keyboardVerticalOffset}
    >
      <ScrollView
        {...scrollProps}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        contentContainerStyle={[styles.content, contentContainerStyle]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
});
