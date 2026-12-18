import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { MAX_FOCUS_LOG } from './focus';
import { MAX_POSTURE_LOG, MIN_POSTURE_SEC, type PostureLog } from './posture-stats';
import { cancelFocus, rescheduleReminders, scheduleFocus } from './notifications';
import { completeDay, getCourse } from './courses';
import { normalizeCustom } from './plus';
import { setSfxEnabled, setSfxTheme, setSfxVolume } from './sfx';
import { DEFAULT_SETTINGS, type AppData, type CustomRoutine, type Feel, type FocusBlock, type Session, type Settings } from './types';
import { setPreferredVoice, setVoicePack } from './voice';
import { effectivePack } from './voice-packs';
import { syncWidget } from './widget-sync';

const KEY = 'choihogu/data/v1';
const EMPTY: AppData = { version: 1, settings: DEFAULT_SETTINGS, sessions: [], focus: [] };

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

type Store = {
  ready: boolean;
  data: AppData;
  updateSettings: (patch: Partial<Settings>) => void;
  addSession: (s: Omit<Session, 'id'>) => string;
  addPostureLog: (l: PostureLog) => void;
  rateSession: (id: string, feel: Feel) => void;
  hideMove: (id: string) => void;
  unhideMove: (id: string) => void;
  setPlus: (v: boolean, test?: boolean) => void;
  /** ストアで有効な購入・購読が見つからなかった（テスト用の Plus はそのまま） */
  revokePlus: () => void;
  startCourse: (id: string) => void;
  stopCourse: () => void;
  finishCourseDay: (day: number) => void;
  saveCustom: (c: CustomRoutine) => void;
  deleteCustom: (id: string) => void;
  startFocus: (workMin: number, breakMin: number) => void;
  stopFocus: () => void;
};

const Ctx = createContext<Store | null>(null);

function sideEffects(data: AppData) {
  setPreferredVoice(data.settings.voiceId);
  setVoicePack(effectivePack(data.settings.voicePack, !!data.plus));
  setSfxEnabled(data.settings.sfx);
  setSfxTheme(data.settings.sfxTheme);
  setSfxVolume(data.settings.sfxVolume);
  // 通知の予約・ウィジェット更新は重いので、起動演出が終わるまで待ち、続けて変わったときはまとめて行う
  if (heavyTimer) clearTimeout(heavyTimer);
  heavyTimer = setTimeout(() => {
    heavyTimer = null;
    rescheduleReminders(data).catch(() => {});
    try {
      syncWidget(data);
    } catch {
      // ウィジェット未対応環境（Web・Expo Go 等）
    }
  }, Math.max(800, LAUNCHED_AT + 5000 - Date.now()));
}

const LAUNCHED_AT = Date.now();
let heavyTimer: ReturnType<typeof setTimeout> | null = null;

export function StoreProvider({ children }: { children: ReactNode }) {
  // 今の動きを変えないため、React Compiler の自動最適化はこれまでどおり使わない
  'use no memo';
  const [data, setData] = useState<AppData>(EMPTY);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);
  const latest = useRef(data);
  useLayoutEffect(() => {
    latest.current = data;
  }, [data]);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw) as Partial<AppData>;
        setData({
          ...EMPTY,
          ...saved,
          focus: Array.isArray(saved.focus) ? saved.focus : [],
          settings: {
            ...DEFAULT_SETTINGS,
            ...saved.settings,
            reminders: { ...DEFAULT_SETTINGS.reminders, ...saved.settings?.reminders },
            // 標準の声を O-ren に変えた版へ一度だけ移す（それ以降に選んだ声はそのまま）
            ...(saved.settings && !saved.settings.voiceDefaultV2 ? { voicePack: 'device' as const, voiceDefaultV2: true } : {}),
          },
        });
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
    sideEffects(data);
  }, [data]);

  // アプリに戻ってきたら通知の予約期間を先へ延ばす
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && loaded.current) sideEffects(latest.current);
    });
    return () => sub.remove();
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  const addSession = useCallback((s: Omit<Session, 'id'>) => {
    const id = newId();
    setData((d) => ({ ...d, sessions: [...d.sessions, { ...s, id }] }));
    return id;
  }, []);

  const addPostureLog = useCallback((l: PostureLog) => {
    if (l.sec < MIN_POSTURE_SEC) return;
    setData((d) => ({ ...d, posture: [...(d.posture ?? []), l].slice(-MAX_POSTURE_LOG) }));
  }, []);

  const rateSession = useCallback((id: string, feel: Feel) => {
    setData((d) => ({ ...d, sessions: d.sessions.map((x) => (x.id === id ? { ...x, feel } : x)) }));
  }, []);

  const hideMove = useCallback((id: string) => {
    setData((d) =>
      d.settings.hiddenMoves.includes(id) ? d : { ...d, settings: { ...d.settings, hiddenMoves: [...d.settings.hiddenMoves, id] } },
    );
  }, []);

  const unhideMove = useCallback((id: string) => {
    setData((d) => ({ ...d, settings: { ...d.settings, hiddenMoves: d.settings.hiddenMoves.filter((x) => x !== id) } }));
  }, []);

  const setPlus = useCallback((v: boolean, test?: boolean) => {
    setData((d) => (d.plus === v && !test ? d : { ...d, plus: v, plusTest: test ? true : d.plusTest }));
  }, []);

  const revokePlus = useCallback(() => {
    setData((d) => (!d.plus || d.plusTest ? d : { ...d, plus: false }));
  }, []);

  const saveCustom = useCallback((c: CustomRoutine) => {
    const n = normalizeCustom(c);
    setData((d) => {
      const list = d.customs ?? [];
      return { ...d, customs: list.some((x) => x.id === n.id) ? list.map((x) => (x.id === n.id ? n : x)) : [...list, n] };
    });
  }, []);

  const startCourse = useCallback((id: string) => {
    setData((d) => ({ ...d, course: { id, startedAt: new Date().toISOString(), done: [] } }));
  }, []);

  const stopCourse = useCallback(() => {
    setData((d) => ({ ...d, course: undefined }));
  }, []);

  const finishCourseDay = useCallback((day: number) => {
    setData((d) => {
      const c = getCourse(d.course?.id);
      if (!c || !d.course) return d;
      const next = completeDay(c, d.course, day, new Date());
      return next === d.course ? d : { ...d, course: next };
    });
  }, []);

  const deleteCustom = useCallback((id: string) => {
    setData((d) => ({ ...d, customs: (d.customs ?? []).filter((x) => x.id !== id) }));
  }, []);

  const startFocus = useCallback((workMin: number, breakMin: number) => {
    const b: FocusBlock = { id: newId(), startedAt: new Date().toISOString(), workMin, breakMin };
    setData((d) => {
      // 進行中のものがあれば止めてから始める
      const log = d.focus.map((x, i) => (i === d.focus.length - 1 && !x.stoppedAt ? { ...x, stoppedAt: b.startedAt } : x));
      return { ...d, focus: [...log, b].slice(-MAX_FOCUS_LOG) };
    });
    scheduleFocus(b).catch(() => {});
  }, []);

  const stopFocus = useCallback(() => {
    const at = new Date().toISOString();
    setData((d) => {
      const last = d.focus[d.focus.length - 1];
      if (!last || last.stoppedAt) return d;
      return { ...d, focus: [...d.focus.slice(0, -1), { ...last, stoppedAt: at }] };
    });
    cancelFocus().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ ready, data, updateSettings, addSession, addPostureLog, rateSession, hideMove, unhideMove, setPlus, revokePlus, startCourse, stopCourse, finishCourseDay, saveCustom, deleteCustom, startFocus, stopFocus }),
    [ready, data, updateSettings, addSession, addPostureLog, rateSession, hideMove, unhideMove, setPlus, revokePlus, startCourse, stopCourse, finishCourseDay, saveCustom, deleteCustom, startFocus, stopFocus],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider がありません');
  return v;
}
