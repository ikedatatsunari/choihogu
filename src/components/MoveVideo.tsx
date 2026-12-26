import { requireNativeView } from 'expo';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Image, StyleSheet } from 'react-native';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';

export type MoveVideoProps = {
  clip: number;
  loopFrom: number;
  paused: boolean;
  /** 値が変わったら最初から流す */
  resetKey: string;
};

type NativeProps = ViewProps & { uri: string; loopFrom: number; paused: boolean; resetKey: string };

const NativeVideo: ComponentType<NativeProps> | null = requireOptionalNativeModule('MoveVideo') ? requireNativeView('MoveVideo') : null;

/** 動きの動画（iPhone）。中身は modules/move-video。部品がない環境では何も出さず、下の絵が見える */
export function MoveVideo({ clip, ...rest }: MoveVideoProps) {
  if (!NativeVideo) return null;
  return <NativeVideo style={StyleSheet.absoluteFill} uri={Image.resolveAssetSource(clip)?.uri ?? ''} {...rest} />;
}
