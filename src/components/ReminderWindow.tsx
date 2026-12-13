import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform, Text, View } from 'react-native';

import { Chip, Label, s } from '@/components/ui';
import { WEEKDAY_JP } from '@/lib/stats';
import { T } from '@/lib/theme';
import { fmtHour } from '@/lib/types';

type Win = { weekdays: number[]; startHour: number; endHour: number };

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

/** 「仕事中にお知らせ」の曜日と時間帯 */
export function ReminderWindow({ value, onChange }: { value: Win; onChange: (patch: Partial<Win>) => void }) {
  const { weekdays, startHour, endHour } = value;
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
    </>
  );
}
