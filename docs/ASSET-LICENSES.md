# ちょいほぐ 素材・ライブラリの出所と商用利用（2026-12-18 確認、ブランチ quality-1.1.3）

アプリに入る素材・ライブラリと、ストア用の画像の出所、規約の要点、商用で使えるか、必要な表記の一覧です。
新しい素材やライブラリを入れたら、使う前にここへ1行足してください。

## まとめ

- 商用で使える: 環境音（作り直し済み）、効果音、冥鳴ひまり・夜語トバリ・剣崎雌雄の声、iPhoneの読み上げ、アイコン類、絵文字、ライブラリ
- 条件つき: 青山龍星（個人での販売なら可。企業が関わるなら事前確認）
- 要確認: なし（ずんだもんは有料ライセンスの要否がはっきりしないため、12/18にアプリから外した）

## 一覧

| 素材 | 場所 | 出所 | 規約の要点 | 商用 | 必要な表記 |
|---|---|---|---|---|---|
| 環境音11本（雨・波・小川・風・たき火・森と小鳥・夜の虫・ピンク・ブラウン・和音・アルファ波） | assets/ambient | `scripts/gen-ambient.py` で計算して作った音（12/18に作り直し）。録音や外部素材は使っていない | 自作 | 可 | なし |
| 効果音4種×4 | assets/sounds | `scripts/gen-sfx.py` で計算して作った音 | 自作 | 可 | なし |
| 録音した声：冥鳴ひまり（無料） | assets/voice/himari | VOICEVOX で生成（`scripts/gen-voice.py`） | 商用・非商用とも可。個人・法人とも申請や報告は不要。クレジット表記が必要（冥鳴ひまり公式の利用規約） | 可 | 「VOICEVOX:冥鳴ひまり」 |
| 録音した声：青山龍星（Plus） | assets/voice/ryusei | 同上 | 個人が生成した音声は、クレジットを書けば商用可。企業が携わる形で使う場合は「ななはぴ」に事前確認が必要（VOICEVOX公式の案内） | 条件つき | 「VOICEVOX:青山龍星」 |
| 録音した声：夜語トバリ（Plus） | assets/voice/tobari | 同上 | クレジットを書けば商用・非商用とも可（VOICEVOX公式の案内）。キャラクター公式サイトの規約本文は今回読み取れなかった | 可 | 「VOICEVOX:夜語トバリ」 |
| 録音した声：剣崎雌雄（Plus） | assets/voice/kenzaki | 同上 | クレジットを書けば商用・非商用とも可（VOICEVOX公式の案内）。公式の規約ページは冒頭（二次創作は基本的に制限なし）しか読み取れなかった | 可 | 「VOICEVOX:剣崎雌雄」 |
| VOICEVOX 本体（音声モデル） | アプリには入れていない（録音した音声ファイルだけ同梱） | VOICEVOX | 商用・非商用とも可。作った音声は各キャラクターの規約に従う。VOICEVOXを使ったと分かるクレジットが必要（VOICEVOX 音声モデル利用規約） | 可 | 上の「VOICEVOX:キャラ名」で満たす |
| 標準の声 O-ren | iPhoneの読み上げ機能 | iOS内蔵 | 端末の機能でその場で読み上げるだけ。音声ファイルは同梱しない | 可 | なし |
| アプリのアイコン、スプラッシュ用の人型、起動画面のオフィスの絵、favicon、サポートサイトのアイコン | assets/images、site/icon.png | 初期実装（12/10〜12/13）でClaudeが図形（円・線・四角）だけで描いた自作の絵。外部の素材やAI画像サービスは使っていない。描いたスクリプトはリポジトリに残っていない。site/icon.png はアプリのアイコンを縮小したもの | 自作 | 可 | なし |
| 文字（フォント） | アプリ内 | iPhone標準の書体だけ。フォントファイルは同梱していない | — | 可 | なし |
| 絵文字（気分の選択など） | src | iPhone標準の絵文字を文字として表示 | 画像として切り出していない | 可 | なし |
| ストア用スクショ1〜3枚目の見出しの書体 | 12/18作成、プロジェクトのファイル choihogu/store/v5 | M PLUS Rounded 1c（Google Fonts） | SIL Open Font License 1.1。画像に使うのは自由 | 可 | なし |
| 自作のネイティブ部品 | modules/app-env、modules/headphone-motion | 自作 | — | 可 | なし |
| ライブラリ（直接使うもの37件） | package.json | Expo各種、React、React Native、react-native-svg、reanimated、expo-iap、async-storage、picker、datetimepicker ほか | すべてMITライセンス（開発用の typescript だけ Apache-2.0）。package-lock.json の記載で確認 | 可 | MITの著作権表示を配布物に含める（下の「表記」） |
| 開発用ツール eslint・eslint-config-expo（12/18追加） | package.json の devDependencies | npm（ESLint、Expo） | MITライセンス。lint（書き方の点検）にだけ使い、アプリ本体には入らない | 可 | なし（アプリに入らないため） |
| ライブラリ（間接的に入るもの、全621件） | package-lock.json | — | MIT 541、ISC 33、BSD 16、Apache-2.0 5 など。ほかに MPL-2.0（lightningcss、ビルド用）、CC-BY-4.0（caniuse-lite、ビルド用のデータ）、BSD-3-Clause か GPL-2.0 の選択（node-forge、ビルド用。BSDを選べる）。商用で使えないものはない | 可 | 同上 |

## 表記

- 声のクレジット: 設定画面の「音声：VOICEVOX:冥鳴ひまり、VOICEVOX:青山龍星、VOICEVOX:夜語トバリ、VOICEVOX:剣崎雌雄」で表示済み（src/lib/voice-packs.ts の VOICE_CREDITS）。App Storeの説明文にも同じ表記を残し、ずんだもんの表記があれば消す。
- オープンソースのライセンス表示: MIT・BSD・Apache のライブラリは、配布するときに著作権表示とライセンス文を添えるのが条件。アプリ内にもサポートサイトにも一覧がまだないので、サポートサイトに「ライセンス」ページを足すのが簡単（ビルド不要）。

## 環境音の作り直しについて

もとの11本は、出所の記録がなかった（12/13にClaudeのセッションで追加。60秒・大きさがそろった合成音らしい形跡はあるが、作った手順が残っていない）。品質管理の指摘に沿って、計算だけで作り直した。
作り直すときは `python3 scripts/gen-ambient.py` を実行する（numpy と ffmpeg が必要。毎回同じ音になる）。

## 確かめた資料

- VOICEVOX 公式リポジトリ voicevox_resource の character_info（各キャラクターの policy.md、2026-12-01時点）
- VOICEVOX 音声モデル利用規約（github.com/VOICEVOX/voicevox_vvm の TERMS.txt）
- 冥鳴ひまり 利用規約（meimeihimari.com/terms-of-use）
- 東北ずん子・ずんだもんプロジェクト「利用に関するQ&A」（zunko.jp/guideline_qa.html）と「キャラクターライセンス窓口」（zunko.jp/con_shoushi.html）
- 剣崎雌雄 利用規約（銃口會のファンクラブ投稿。冒頭のみ読めた）
- package-lock.json の license 欄

## ずんだもんを外したことについて

東北ずん子・ずんだもんプロジェクトのQ&Aでは、個人がアプリを有料で売る場合は「個人向け小口電子データライセンス」（登録、毎年の売上報告、手続き料）の対象とされ、声だけを使う場合に必要かは明記がなかった。12/18、ユーザーの判断でPlusの声から外した（録音343本と読み込み部分を削除）。以前ずんだもんを選んでいた人は、自動でiPhoneの声に戻る（test/voice-pack.test.ts で確認）。
