import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform, Pressable, Text, View } from 'react-native';

import { Chip, Label, s } from '@/components/ui';
import { WEEKDAY_JP } from '@/lib/stats';
import { T } from '@/lib/theme';
import { fmtHour } from '@/lib/types';

type Win = { weekdays: number[]; startHour: number; endHour: number; intervalMin: number };

export const MIN_INTERVAL = 15;
export const MAX_INTERVAL = 240;

const PRESETS: [number, number][] = [
  [9, 18],
  [10, 19],
  [13, 22],
  [8, 17],
];

function toDate(h: number): Date {
  const m = Math.round(h * 60);
  const d = new Date();
  d.setHours(Math.floor(m / 60), m % 60, 0, 0);
  return d;
}

function fromDate(d: Date): number {
  return d.getHours() + d.getMinutes() / 60;
}

/** 時刻を分単位で選ぶ（iOS はコンパクトな時刻ピッカー、Web は時間帯の候補から） */
function TimeField({ label, value, onChange }: { label: string; value: number; onChange: (h: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={[s.body, { fontWeight: '700' }]}>{label}</Text>
      {Platform.OS === 'web' ? (
        <Text style={[s.body, { color: T.accent, fontWeight: '800' }]}>{fmtHour(value)}</Text>
      ) : (
        <DateTimePicker
          value={toDate(value)}
          mode="time"
          display="compact"
          minuteInterval={1}
          locale="ja-JP"
          onChange={(_, d) => d && onChange(fromDate(d))}
        />
      )}
    </View>
  );
}

function fmtInterval(m: number): string {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h && r ? `${h}時間${r}分` : h ? `${h}時間` : `${r}分`;
}

function StepButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ minWidth: 52, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: T.accentSoft, opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ fontSize: 15, fontWeight: '800', color: T.accent }}>{label}</Text>
    </Pressable>
  );
}

/** 通知の間隔を分単位で（1分・5分ずつ増減） */
export function IntervalField({ value, onChange, min = MIN_INTERVAL, max = MAX_INTERVAL, presets = [30, 45, 60, 90, 120], suffix = 'おき' }: { value: number; onChange: (m: number) => void; min?: number; max?: number; presets?: number[]; suffix?: string }) {
  const set = (m: number) => onChange(Math.max(min, Math.min(max, m)));
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <StepButton label="−5" onPress={() => set(value - 5)} disabled={value <= min} />
        <StepButton label="−1" onPress={() => set(value - 1)} disabled={value <= min} />
        <Text style={{ flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '900', color: T.text }} accessibilityLabel={`${fmtInterval(value)}${suffix}`}>
          {fmtInterval(value)}{suffix}
        </Text>
        <StepButton label="+1" onPress={() => set(value + 1)} disabled={value >= max} />
        <StepButton label="+5" onPress={() => set(value + 5)} disabled={value >= max} />
      </View>
      <View style={s.chips}>
        {presets.map((m) => (
          <Chip key={m} label={fmtInterval(m)} selected={value === m} onPress={() => set(m)} />
        ))}
      </View>
    </>
  );
}

/** 「仕事中にお知らせ」の曜日・時間帯・間隔 */
export function ReminderWindow({ value, onChange }: { value: Win; onChange: (patch: Partial<Win>) => void }) {
  const { weekdays, startHour, endHour, intervalMin } = value;
  return (
    <>
      <Label>曜日</Label>
      <View style={s.chips}>
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <Chip
            key={d}
            label={WEEKDAY_JP[d]}
            selected={weekdays.includes(d)}
            onPress={() => onChange({ weekdays: weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d] })}
          />
        ))}
      </View>
      <Label>時間帯</Label>
      <TimeField label="開始" value={startHour} onChange={(h) => onChange({ startHour: h })} />
      <TimeField label="終了" value={endHour} onChange={(h) => onChange({ endHour: h })} />
      {endHour <= startHour ? <Text style={[s.note, { color: T.danger }]}>終了は開始より後の時刻にしてください</Text> : null}
      <View style={s.chips}>
        {PRESETS.map(([a, b]) => (
          <Chip key={a} label={`${a}時〜${b}時`} selected={startHour === a && endHour === b} onPress={() => onChange({ startHour: a, endHour: b })} />
        ))}
      </View>
      <Label>間隔</Label>
      <IntervalField value={intervalMin} onChange={(m) => onChange({ intervalMin: m })} />
    </>
  );
}
