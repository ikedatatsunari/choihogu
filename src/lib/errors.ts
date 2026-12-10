import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const KEY = 'choihogu/last-error/v1';
export const SUPPORT_URL = 'https://choihogu.netlify.app/support';
export const PRIVACY_URL = 'https://choihogu.netlify.app/privacy';

export type ErrorLog = { at: string; message: string; stack: string; version: string; os: string };

/** 予期しないエラーを端末内に1件だけ残す（外部には送らない） */
export async function saveError(e: unknown) {
  const err = e instanceof Error ? e : new Error(String(e));
  const log: ErrorLog = {
    at: new Date().toISOString(),
    message: err.message.slice(0, 500),
    stack: (err.stack ?? '').split('\n').slice(0, 12).join('\n'),
    version: Constants.expoConfig?.version ?? '',
    os: `${Platform.OS} ${Platform.Version}`,
  };
  await AsyncStorage.setItem(KEY, JSON.stringify(log)).catch(() => {});
}

export async function loadError(): Promise<ErrorLog | null> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ErrorLog;
  } catch {
    return null;
  }
}

export async function clearError() {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

export function formatError(log: ErrorLog): string {
  return `ちょいほぐ 不具合情報\nバージョン: ${log.version}\nOS: ${log.os}\n日時: ${log.at}\n内容: ${log.message}\n${log.stack}`;
}

let installed = false;

/** JS の致命的エラーを記録してから、既定の処理に渡す */
export function installGlobalErrorHandler() {
  if (installed) return;
  installed = true;
  const g = globalThis as unknown as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } };
  const eu = g.ErrorUtils;
  if (!eu) return;
  const prev = eu.getGlobalHandler();
  eu.setGlobalHandler((e, fatal) => {
    saveError(e).finally(() => prev(e, fatal));
  });
}
