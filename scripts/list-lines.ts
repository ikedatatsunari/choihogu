// 録音対象の文を [文, 読み] の JSON で出力（scripts/gen-voice.py の入力）
import { allLines, forSpeech } from '../src/lib/voice-lines.ts';
console.log(JSON.stringify(allLines().map((t) => [t, forSpeech(t)])));
