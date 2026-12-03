import { Image } from 'expo-image';
import React from 'react';
import { ColorValue, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import {
  arrowLeftXml,
  calendarXml,
  checkXml,
  clipboardListXml,
  clockXml,
  eyeXml,
  eyeOffXml,
  fileTextXml,
  mapPinXml,
  pencilXml,
  plusXml,
  searchXml,
  trashXml,
  userXml,
  usersXml,
  wifiOffXml,
} from './line-icon-xml';

export interface ThemeIconProps {
  size?: number;
  width?: number;
  height?: number;
  color?: ColorValue | string | null;
}

function resolveTintColor(
  color?: ColorValue | string | null,
  fallback?: string
): string | undefined {
  if (typeof color === 'string') return color;
  return fallback;
}

const cardCornerAsset = require('../../../assets/illustrations/card-corner-leaves.svg');
const emptyScheduleAsset = require('../../../assets/illustrations/empty-schedule-calendar.svg');
const emptyAttendanceAsset = require('../../../assets/illustrations/empty-attendance-leaf.svg');
const waveTopAsset = require('../../../assets/illustrations/pilih-peran-wave-top.svg');
const waveBottomAsset = require('../../../assets/illustrations/pilih-peran-wave-bottom.svg');

// Ikon garis dirender sebagai vektor oleh react-native-svg, bukan lewat dekoder
// gambar expo-image, agar tidak ada ikon yang kosong saat dirender di Android.
function TintedSvgIcon({
  xml,
  size,
  color,
  fallbackColor,
}: {
  xml: string;
  size: number;
  color?: ColorValue | string | null;
  fallbackColor: string;
}) {
  const resolvedColor = resolveTintColor(color, fallbackColor);
  return (
    <View
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <SvgXml xml={xml} width={size} height={size} color={resolvedColor} />
    </View>
  );
}

/**
 * 1. Arrow Left Back Icon
 */
export function ArrowLeftIcon({ size = 24, color = '#1C281C' }: ThemeIconProps) {
  return <TintedSvgIcon xml={arrowLeftXml} size={size} color={color} fallbackColor="#1C281C" />;
}

/**
 * 2. Map Pin Location Icon
 */
export function MapPinIcon({ size = 16, color = '#6E7A68' }: ThemeIconProps) {
  return <TintedSvgIcon xml={mapPinXml} size={size} color={color} fallbackColor="#6E7A68" />;
}

/**
 * 3. Clock Time Icon
 */
export function ClockIcon({ size = 16, color = '#6E7A68' }: ThemeIconProps) {
  return <TintedSvgIcon xml={clockXml} size={size} color={color} fallbackColor="#6E7A68" />;
}

/**
 * 4. Calendar Icon
 */
export function CalendarIcon({ size = 16, color = '#6E7A68' }: ThemeIconProps) {
  return <TintedSvgIcon xml={calendarXml} size={size} color={color} fallbackColor="#6E7A68" />;
}

/**
 * 5. Checkmark Icon
 */
export function CheckIcon({ size = 16, color = '#2E4028' }: ThemeIconProps) {
  return <TintedSvgIcon xml={checkXml} size={size} color={color} fallbackColor="#2E4028" />;
}

/**
 * 5b. User / Profile Icon
 */
export function UserIcon({ size = 20, color = '#FDFBF7' }: ThemeIconProps) {
  return <TintedSvgIcon xml={userXml} size={size} color={color} fallbackColor="#FDFBF7" />;
}

/**
 * 5c. Clipboard List / History Icon
 */
export function ClipboardListIcon({ size = 20, color = '#FDFBF7' }: ThemeIconProps) {
  return <TintedSvgIcon xml={clipboardListXml} size={size} color={color} fallbackColor="#FDFBF7" />;
}

/**
 * 5d. Users / Class Group Icon
 */
export function UsersIcon({ size = 20, color = '#3E543E' }: ThemeIconProps) {
  return <TintedSvgIcon xml={usersXml} size={size} color={color} fallbackColor="#3E543E" />;
}

/**
 * 5e. Plus Icon
 */
export function PlusIcon({ size = 16, color = '#FFFFFF' }: ThemeIconProps) {
  return <TintedSvgIcon xml={plusXml} size={size} color={color} fallbackColor="#FFFFFF" />;
}

/**
 * 5f. Pencil / Edit Icon
 */
export function PencilIcon({ size = 14, color = '#3E543E' }: ThemeIconProps) {
  return <TintedSvgIcon xml={pencilXml} size={size} color={color} fallbackColor="#3E543E" />;
}

/**
 * 5g. Trash / Delete Icon
 */
export function TrashIcon({ size = 14, color = '#9E3B2B' }: ThemeIconProps) {
  return <TintedSvgIcon xml={trashXml} size={size} color={color} fallbackColor="#9E3B2B" />;
}

/**
 * 5h. Search Icon
 */
export function SearchIcon({ size = 16, color = '#8C9786' }: ThemeIconProps) {
  return <TintedSvgIcon xml={searchXml} size={size} color={color} fallbackColor="#8C9786" />;
}

/**
 * 5i. File Text / Izin Icon
 */
export function FileTextIcon({ size = 20, color = '#FDFBF7' }: ThemeIconProps) {
  return <TintedSvgIcon xml={fileTextXml} size={size} color={color} fallbackColor="#FDFBF7" />;
}

/**
 * 5j. Eye / Show Password Icon
 */
export function EyeIcon({ size = 18, color = '#5A6B5A' }: ThemeIconProps) {
  return <TintedSvgIcon xml={eyeXml} size={size} color={color} fallbackColor="#5A6B5A" />;
}

/**
 * 5k. Eye Off / Hide Password Icon
 */
export function EyeOffIcon({ size = 18, color = '#5A6B5A' }: ThemeIconProps) {
  return <TintedSvgIcon xml={eyeOffXml} size={size} color={color} fallbackColor="#5A6B5A" />;
}

/**
 * 5l. Wifi Off / Offline Banner Icon
 */
export function WifiOffIcon({ size = 14, color = '#FFFFFF' }: ThemeIconProps) {
  return <TintedSvgIcon xml={wifiOffXml} size={size} color={color} fallbackColor="#FFFFFF" />;
}

/**
 * 6. Card Corner Botanical Leaves & Contour Lines
 */
export function CardCornerLeafOrnament({
  width = 80,
  height = 80,
}: {
  width?: number;
  height?: number;
}) {
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <Image
        source={cardCornerAsset}
        style={{ width, height }}
        contentFit="contain"
      />
    </View>
  );
}

/**
 * 7. Empty State Calendar Illustration with Botanical Leaves
 */
export function EmptyScheduleIllustration({
  width = 200,
  height = 180,
}: {
  width?: number;
  height?: number;
}) {
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Image
        source={emptyScheduleAsset}
        style={{ width, height }}
        contentFit="contain"
      />
    </View>
  );
}

/**
 * 8. Empty Attendance Illustration with 5-Leaf Sprig and Grid
 */
export function EmptyAttendanceIllustration({
  width = 130,
  height = 130,
}: {
  width?: number;
  height?: number;
}) {
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Image
        source={emptyAttendanceAsset}
        style={{ width, height }}
        contentFit="contain"
      />
    </View>
  );
}

/**
 * 9. Organic Wave Backgrounds
 */
export function PilihPeranWaveTop({
  width = '100%',
  height = 220,
}: {
  width?: number | `${number}%`;
  height?: number;
}) {
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <Image
        source={waveTopAsset}
        style={{ width: '100%', height }}
        contentFit="fill"
      />
    </View>
  );
}

export function PilihPeranWaveBottom({
  width = '100%',
  height = 140,
}: {
  width?: number | `${number}%`;
  height?: number;
}) {
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <Image
        source={waveBottomAsset}
        style={{ width: '100%', height }}
        contentFit="fill"
      />
    </View>
  );
}
