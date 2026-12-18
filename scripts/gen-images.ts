// アプリアイコン・起動画像・ウェブ用アイコンを、自作の人物イラストから作る。
// 使い方: RESVG=/path/to/node_modules/@resvg/resvg-js node scripts/gen-images.ts
//   （@resvg/resvg-js は画像を書き出すためだけの道具で、アプリには入らない。MPL-2.0）
// 絵はすべてこのスクリプトとアプリ内の座標から描いた自作。外部の絵・素材・AI生成素材は使っていない。
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

import { SIT, STAND, type Pose } from '../src/lib/pose.ts';
import { figureSvg } from './figure-svg.ts';

const ACCENT = '#23987C';
const BG = '#F2F8F5';
const TEXT = '#1E2D29';

/** アイコン用のポーズ：両手を V の字に上げて伸びをする */
const CHEER: Pose = {
  ...STAND,
  shL: [39, 31], elL: [31.5, 21], haL: [26, 10.5],
  shR: [61, 31], elR: [68.5, 21], haR: [74, 10.5],
};

/** アイコンだけ、足を少し開いて立たせる（小さく表示しても2本の足に見えるように） */
const ICON_POSE: Pose = { ...CHEER, knL: [42.5, 78], ftL: [40.5, 99], knR: [57.5, 78], ftR: [59.5, 99] };

/** アプリアイコン（1024x1024、透明なし）。背伸びする人を、頭から足先まで入れて大きく描く。
 *  小さく表示しても人物とわかるよう、手足と胴を 1.3 倍の太さにし、上下の余白をそろえて画面いっぱいに置く */
export function iconSvg(): string {
  const fig = figureSvg(ICON_POSE, { shirt: ACCENT, ground: true, weight: 1.3 });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9F6F1"/><stop offset="1" stop-color="#CDEBE0"/></linearGradient>
  <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFE7B8"/><stop offset="1" stop-color="#FFD48A"/></radialGradient>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
<circle cx="512" cy="430" r="330" fill="url(#sun)"/>
<svg x="0" y="0" width="1024" height="1024" viewBox="-6 -0.4 112 112">${fig}</svg>
</svg>`;
}

/** 起動時の演出と同じオフィスの背景（Intro.tsx の OfficeScene と同じ座標） */
function officeScene(): string {
  const bld = [
    [34, 58, 22, 60, '#B9DCE6'], [60, 40, 26, 78, '#A8D2DE'], [90, 66, 18, 52, '#B9DCE6'], [112, 48, 30, 70, '#A8D2DE'], [146, 72, 30, 46, '#B9DCE6'],
  ].map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('');
  let win = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) win += `<rect x="${66 + c * 10}" y="${48 + r * 14}" width="5" height="6" rx="1" fill="#FFFFFF" opacity="0.8"/>`;
  return `<rect x="20" y="8" width="170" height="110" rx="10" fill="#DDF0F7"/>
<g opacity="0.9">${bld}</g>${win}
<line x1="105" y1="8" x2="105" y2="118" stroke="#FFFFFF" stroke-width="4"/>
<line x1="20" y1="62" x2="190" y2="62" stroke="#FFFFFF" stroke-width="4"/>
<circle cx="160" cy="30" r="10" fill="#FFE2A8"/>
<circle cx="248" cy="34" r="18" fill="#FFFFFF" stroke="#CFE0D9" stroke-width="3"/>
<line x1="248" y1="34" x2="248" y2="23" stroke="${TEXT}" stroke-width="2.5" stroke-linecap="round"/>
<line x1="248" y1="34" x2="256" y2="38" stroke="${TEXT}" stroke-width="2.5" stroke-linecap="round"/>
<rect x="0" y="214" width="300" height="4" rx="2" fill="#D7E6E0"/>
<rect x="178" y="150" width="114" height="8" rx="3" fill="#C9A47E"/>
<line x1="186" y1="158" x2="186" y2="214" stroke="#C9A47E" stroke-width="5"/>
<line x1="284" y1="158" x2="284" y2="214" stroke="#C9A47E" stroke-width="5"/>
<rect x="196" y="96" width="70" height="46" rx="6" fill="#2E3D39"/>
<rect x="201" y="101" width="60" height="36" rx="3" fill="${ACCENT}" opacity="0.85"/>
<rect x="208" y="109" width="30" height="4" rx="2" fill="#FFFFFF" opacity="0.8"/>
<rect x="208" y="117" width="42" height="4" rx="2" fill="#FFFFFF" opacity="0.5"/>
<rect x="208" y="125" width="22" height="4" rx="2" fill="#FFFFFF" opacity="0.5"/>
<rect x="226" y="142" width="10" height="8" fill="#2E3D39"/>
<rect x="270" y="134" width="14" height="16" rx="3" fill="#FFFFFF" stroke="#CFE0D9" stroke-width="2"/>
<path d="M18 214 l6 -34 h24 l6 34 z" fill="#E9C9A6"/>
<path d="M36 180 C 20 160 14 148 22 136 C 30 150 34 160 36 180" fill="#7CC7B2"/>
<path d="M36 180 C 40 156 48 146 58 140 C 56 158 48 170 36 180" fill="#5DB79E"/>
<path d="M36 180 C 32 160 34 140 40 128 C 46 142 42 162 36 180" fill="#4FA88F"/>`;
}

/**
 * 起動画像（912x1047）。起動演出の最初の1枚と同じ配置
 * （場面 300x230 の上に、Figure size=150 を left 64 / top 52 に置き、下は文字のぶんの余白）
 */
export function splashSvg(): string {
  const fig = figureSvg(SIT, { shirt: ACCENT, sit: true });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="912" height="1047" viewBox="0 0 300 344.4">
<rect width="300" height="344.4" fill="${BG}"/>
${officeScene()}
<svg x="64" y="52" width="150" height="165" viewBox="0 0 100 110">${fig}</svg>
</svg>`;
}

/** 透明のない RGB の PNG に書き直す（App Store のアイコンは透明を持てないため） */
function rgbPng(rgba: Uint8Array, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = rgba[i];
      raw[o + 1] = rgba[i + 1];
      raw[o + 2] = rgba[i + 2];
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b: Buffer) => {
    let c = 0xffffffff;
    for (const v of b) c = crcTable[(c ^ v) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function render(svg: string, file: string, width: number, alpha: boolean) {
  const dir = process.env.RESVG;
  if (!dir) {
    writeFileSync(file.replace(/\.png$/, '.svg'), svg);
    return;
  }
  const require = createRequire(import.meta.url);
  type Img = { asPng(): Uint8Array; pixels: Uint8Array; width: number; height: number };
  const { Resvg } = require(dir) as { Resvg: new (s: string, o: object) => { render(): Img } };
  const img = new Resvg(svg, { fitTo: { mode: 'width', value: width }, background: alpha ? undefined : '#FFFFFF' }).render();
  writeFileSync(file, alpha ? img.asPng() : rgbPng(img.pixels, img.width, img.height));
}

const out = process.argv[2] ?? 'assets/images';
render(iconSvg(), `${out}/icon.png`, 1024, false);
render(splashSvg(), `${out}/splash-office.png`, 912, false);
render(iconSvg(), `${out}/favicon.png`, 48, false);
render(iconSvg(), `${out}/site-icon.png`, 256, false);
console.log('done', out);
