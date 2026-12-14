export type VoiceLike = { identifier: string; name: string; language?: string; quality?: string };

/** 声の自然さの順位。Premium > Enhanced(拡張) > 標準。Siri以外の遊び用の声は除く */
export function voiceScore(v: VoiceLike): number {
  if (!v.language?.toLowerCase().startsWith('ja')) return -1;
  const id = v.identifier.toLowerCase();
  if (id.includes('eloquence') || id.includes('speech.synthesis.voice.')) return 0;
  if (id.includes('premium')) return 3;
  if (id.includes('enhanced') || v.quality === 'Enhanced') return 2;
  return 1;
}

/** 標準の声 O-ren か */
export function isOren(v: VoiceLike): boolean {
  return /o-?ren/i.test(v.name) || /o-?ren/i.test(v.identifier);
}

/** 自動で使う声。O-ren があれば最優先（その中で高品質順）、なければいちばん自然な声 */
export function pickBestVoice(list: VoiceLike[]): VoiceLike | undefined {
  return list
    .filter((v) => voiceScore(v) > 0)
    .sort((a, b) => Number(isOren(b)) - Number(isOren(a)) || voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name))[0];
}

export function qualityLabel(v: VoiceLike | undefined): string {
  if (!v) return '標準';
  const s = voiceScore(v);
  return s === 3 ? 'プレミアム' : s === 2 ? '拡張' : '標準';
}

/** 「Kyoko (拡張)」のような端末側の表記を外した名前 */
export function baseName(name: string): string {
  return name.replace(/\s*[（(][^（）()]*[）)]\s*$/, '').trim() || name;
}

/** 画面に出す名前。品質の表記は1回だけ付ける */
export function displayName(v: VoiceLike): string {
  const q = voiceScore(v) >= 2 ? `（${qualityLabel(v)}）` : '';
  return baseName(v.name) + q;
}
