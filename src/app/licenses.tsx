import { useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';

import { Card, s } from '@/components/ui';
import { T } from '@/lib/theme';
import { VOICE_CREDITS } from '@/lib/voice-packs';
import data from '@/lib/oss-licenses.json';

type Pkg = { name: string; version: string; license: string; copyright: string[]; repository?: string; attribution?: string };
const PKGS = data.packages as Pkg[];
const TEXTS = data.texts as Record<string, string>;

/** 素材のクレジットと、アプリに含まれるオープンソースのライセンス表記 */
export default function Licenses() {
  const [open, setOpen] = useState<string | null>(null);
  const sections = useMemo(() => {
    const by = new Map<string, Pkg[]>();
    for (const p of PKGS) by.set(p.license, [...(by.get(p.license) ?? []), p]);
    return [...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([license, list]) => ({ license, data: list }));
  }, []);

  return (
    <SectionList
      style={s.screen}
      contentContainerStyle={[s.content, { gap: 0 }]}
      sections={sections}
      keyExtractor={(p) => `${p.name}@${p.version}`}
      initialNumToRender={30}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 16 }}>
          <Card>
            <Text style={s.h2}>素材について</Text>
            <Text style={s.body}>{`音声：${VOICE_CREDITS}`}</Text>
            <Text style={s.body}>人物のイラスト、アイコン、環境音、効果音は、このアプリのために作ったものです。人物の体の形は、だれでも自由に使える公開データ（MakeHuman、CC0）をもとにしています。</Text>
          </Card>
          <Card>
            <Text style={s.h2}>オープンソースソフトウェア</Text>
            <Text style={s.note}>{`このアプリは、次の${PKGS.length}件のオープンソースソフトウェアを使っています。ライセンスの種類ごとに、各ソフトウェアの著作権表示と、ライセンスの全文を載せています。`}</Text>
          </Card>
        </View>
      }
      renderSectionHeader={({ section }) => (
        <View style={{ marginTop: 16, marginBottom: 6, gap: 6 }}>
          <Text style={s.h2}>{`${section.license}（${section.data.length}件）`}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen(open === section.license ? null : section.license)}
            style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
            <Text style={{ color: T.accent, fontWeight: '700', fontSize: 14 }}>
              {open === section.license ? 'ライセンスの全文を閉じる' : 'ライセンスの全文を見る'}
            </Text>
          </Pressable>
          {open === section.license ? (
            <Card>
              <Text style={[s.note, { fontSize: 11 }]} selectable>
                {TEXTS[section.license] ?? '全文はパッケージに含まれていません。'}
              </Text>
            </Card>
          ) : null}
        </View>
      )}
      renderItem={({ item }) => (
        <View style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#E4E7EB' }}>
          <Text style={[s.body, { fontWeight: '700' }]} selectable>{`${item.name} ${item.version}`}</Text>
          {item.copyright.map((c) => (
            <Text key={c} style={s.note} selectable>
              {c}
            </Text>
          ))}
          {item.attribution ? (
            <Text style={s.note} selectable>
              {item.attribution}
            </Text>
          ) : null}
          {!item.copyright.length && item.repository ? (
            <Text style={s.note} selectable>{`著作権表示の記載なし（${item.repository}）`}</Text>
          ) : null}
        </View>
      )}
    />
  );
}
