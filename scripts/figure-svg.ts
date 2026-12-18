// 人物イラストを SVG の文字列で描く（アイコン・スプラッシュ・見本画像づくり用）。
// アプリの Figure.tsx と同じ形・同じ重ね順。絵はすべて自作で、外部素材は使っていない。
import { FIG, figureShape, shade } from '../src/lib/figure-shape.ts';
import type { Pose } from '../src/lib/pose.ts';

export const CHAIR = { back: '#E1ECE8', seat: '#CBDDD6' };

export function chairSvg(): string {
  return [
    `<rect x="32" y="20" width="36" height="44" rx="7" fill="${CHAIR.back}"/>`,
    `<rect x="29" y="61" width="42" height="7" rx="3.5" fill="${CHAIR.seat}"/>`,
    `<path d="M35 68V103M65 68V103" stroke="${CHAIR.seat}" stroke-width="3" stroke-linecap="round"/>`,
  ].join('');
}

/** viewBox 0 0 100 110 の中に人物を描く */
export function figureSvg(p: Pose, opts: { shirt: string; sit?: boolean; ground?: boolean }): string {
  const f = figureShape(p);
  const sleeve = shade(opts.shirt, 0.9);
  const round = 'stroke-linecap="round" stroke-linejoin="round"';
  return [
    opts.sit ? chairSvg() : '',
    opts.ground === false ? '' : `<ellipse cx="50" cy="104.5" rx="24" ry="2.6" fill="#22342F" fill-opacity="0.08"/>`,
    `<path d="${f.legs}" fill="none" stroke="${FIG.ink}" stroke-width="11.5" ${round}/>`,
    `<path d="${f.legs}" fill="none" stroke="${FIG.pants}" stroke-width="9" ${round}/>`,
    `<path d="${f.shoes}" fill="none" stroke="${FIG.shoes}" stroke-width="5.5" ${round}/>`,
    `<path d="${f.torso}" fill="${FIG.ink}" stroke="${FIG.ink}" stroke-width="9.5" ${round}/>`,
    `<path d="${f.torso}" fill="${opts.shirt}" stroke="${opts.shirt}" stroke-width="7" ${round}/>`,
    `<path d="${f.neck}" fill="none" stroke="${FIG.skin}" stroke-width="5.5" ${round}/>`,
    `<path d="${f.collar}" fill="${FIG.collar}" stroke="${FIG.collar}" stroke-width="1" ${round}/>`,
    `<path d="${f.arms}" fill="none" stroke="${FIG.ink}" stroke-width="9.5" ${round}/>`,
    `<path d="${f.arms}" fill="none" stroke="${sleeve}" stroke-width="7" ${round}/>`,
    `<path d="${f.hands}" fill="${FIG.skin}" stroke="${FIG.ink}" stroke-width="1.2"/>`,
    `<path d="${f.head}" fill="${FIG.skin}" stroke="${FIG.ink}" stroke-width="1.2"/>`,
    `<path d="${f.hair}" fill="${FIG.hair}" stroke="${FIG.ink}" stroke-width="1" ${round}/>`,
    `<path d="${f.blush}" fill="${FIG.blush}" fill-opacity="0.45"/>`,
    `<path d="${f.eyes}" fill="${FIG.face}"/>`,
    `<path d="${f.mouth}" fill="none" stroke="${FIG.face}" stroke-width="1" ${round}/>`,
  ].join('');
}
