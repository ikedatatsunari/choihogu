// 人物イラストの形（関節の座標 Pose から、SVG の path 文字列を作る）。
// アプリ（毎フレーム UI スレッドで計算）と、アイコン・スプラッシュ画像を作るスクリプトの両方で使う。
// 絵はこのアプリのための自作。外部の絵・素材は使っていない。
import type { ArmLayer, Pose, Pt } from './pose.ts';

export const FIG = {
  skin: '#F5C8A6',
  blush: '#F29B8C',
  hair: '#3B2F2C',
  pants: '#3A4C63',
  shoes: '#2A2E35',
  ink: '#22342F',
  collar: '#FFFFFF',
  face: '#3B2F2C',
};

/**
 * 絵の枠の上端（viewBox の y）。腕を上に伸ばした手と袖のふちが、動きの途中でも切れないよう、
 * 人の絵（y=0〜110）の上に余白をとる
 */
export const FRAME_TOP = -7.5;

/** 頭の半径（viewBox 0 0 100 110 の単位） */
export const HEAD_R = 9.2;
const HS = HEAD_R / 8.6;

export type FigureShape = {
  legs: string;
  shoes: string;
  torso: string;
  collar: string;
  /** 腕と手。重ね順の3つの場所のうち、いまの前後（ArmLayer）の場所だけに形が入り、ほかは空 */
  armsBack: string;
  handsBack: string;
  arms: string;
  hands: string;
  armsOver: string;
  handsOver: string;
  neck: string;
  head: string;
  hair: string;
  eyes: string;
  mouth: string;
  blush: string;
};

function n(v: number): string {
  'worklet';
  return (Math.round(v * 10) / 10).toString();
}

function dot(x: number, y: number, r: number): string {
  'worklet';
  return `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0`;
}

export const HAND_R = 3.1;

/**
 * 両手。重なるときは2つの円を合わせた1つの形にする
 * （2つの円のままだと、輪郭どうしが透けて見えるため）
 */
function handsPath(l: Pt, r: Pt, rad: number): string {
  'worklet';
  const dx = r[0] - l[0];
  const dy = r[1] - l[1];
  const d = Math.hypot(dx, dy);
  if (d >= rad * 2) return dot(l[0], l[1], rad) + dot(r[0], r[1], rad);
  if (d < 0.05) return dot(l[0], l[1], rad);
  const h = Math.sqrt(rad * rad - (d / 2) * (d / 2));
  const mx = (l[0] + r[0]) / 2;
  const my = (l[1] + r[1]) / 2;
  const vx = (-dy / d) * h;
  const vy = (dx / d) * h;
  return `M${n(mx + vx)} ${n(my + vy)}A${n(rad)} ${n(rad)} 0 1 1 ${n(mx - vx)} ${n(my - vy)}A${n(rad)} ${n(rad)} 0 1 1 ${n(mx + vx)} ${n(my + vy)}Z`;
}

/** 頭の中心を原点にした座標を、傾きと向きをつけて絵の座標へ */
function headPt(h: Pt, cos: number, sin: number, x: number, y: number): [number, number] {
  'worklet';
  return [h[0] + x * cos - y * sin, h[1] + x * sin + y * cos];
}

export function figureShape(p: Pose, layer: ArmLayer = 'front'): FigureShape {
  'worklet';
  const h = p.head;
  const nk = p.neck;
  // 頭の傾き（首から頭への向き）。棒の向きそのままだと大げさなので少し弱める
  const ang = Math.atan2(h[0] - nk[0], nk[1] - h[1]) * 0.6;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  // 顔の向き（頭が横にずれたぶん、目と口を少し寄せる）
  const look = Math.max(-2.2, Math.min(2.2, (h[0] - nk[0]) * 0.35));
  const down = Math.max(-1.5, Math.min(2, (h[1] - 16) * 0.5));

  // 脚（ズボン）と靴
  const legs = `M${n(p.hiL[0])} ${n(p.hiL[1])}L${n(p.knL[0])} ${n(p.knL[1])}L${n(p.ftL[0])} ${n(p.ftL[1])}M${n(p.hiR[0])} ${n(p.hiR[1])}L${n(p.knR[0])} ${n(p.knR[1])}L${n(p.ftR[0])} ${n(p.ftR[1])}`;
  const shoes = `M${n(p.ftL[0] + 1.5)} ${n(p.ftL[1] + 2)}L${n(p.ftL[0] - 3)} ${n(p.ftL[1] + 2.4)}M${n(p.ftR[0] - 1.5)} ${n(p.ftR[1] + 2)}L${n(p.ftR[0] + 3)} ${n(p.ftR[1] + 2.4)}`;

  // 胴（シャツ）。肩から腰へ、少しすぼまる形
  const midX = (p.hiL[0] + p.hiR[0]) / 2;
  const hipW = Math.max(4.5, Math.abs(p.hiR[0] - p.hiL[0]) / 2 + 0.5);
  const hipY = (p.hiL[1] + p.hiR[1]) / 2 - 1;
  const torso = `M${n(p.shL[0] + 1)} ${n(p.shL[1])}L${n(p.shR[0] - 1)} ${n(p.shR[1])}L${n(midX + hipW + (p.hip[0] - midX))} ${n(hipY)}L${n(midX - hipW + (p.hip[0] - midX))} ${n(hipY)}Z`;
  // えり（首もとの白い V）
  const cx = nk[0];
  const cy = nk[1] + 2.5;
  const collar = `M${n(cx - 4)} ${n(cy - 1.2)}L${n(cx)} ${n(cy + 3.4)}L${n(cx + 4)} ${n(cy - 1.2)}Z`;

  // 腕（そで）と手
  const armPath = `M${n(p.shL[0])} ${n(p.shL[1])}L${n(p.elL[0])} ${n(p.elL[1])}L${n(p.haL[0])} ${n(p.haL[1])}M${n(p.shR[0])} ${n(p.shR[1])}L${n(p.elR[0])} ${n(p.elR[1])}L${n(p.haR[0])} ${n(p.haR[1])}`;
  const handPath = handsPath(p.haL, p.haR, HAND_R);
  const armsBack = layer === 'back' ? armPath : '';
  const handsBack = layer === 'back' ? handPath : '';
  const arms = layer === 'front' ? armPath : '';
  const hands = layer === 'front' ? handPath : '';
  const armsOver = layer === 'over' ? armPath : '';
  const handsOver = layer === 'over' ? handPath : '';
  const armParts = { armsBack, handsBack, arms, hands, armsOver, handsOver };

  // 首と頭
  const neck = `M${n(nk[0])} ${n(nk[1] + 1)}L${n(nk[0] + (h[0] - nk[0]) * 0.5)} ${n(nk[1] + (h[1] - nk[1]) * 0.5)}`;
  const head = dot(h[0], h[1], HEAD_R);

  // 髪（短めのボブ。前髪は右から左へ流す）
  const hp = (x: number, y: number) => headPt(h, cos, sin, x * HS, y * HS);
  const a = hp(-9.2, 2.5);
  const b1 = hp(-10.2, -7);
  const b2 = hp(-4, -11.4);
  const c = hp(1.5, -10.6);
  const d1 = hp(7.5, -10);
  const d2 = hp(10.4, -4.5);
  const e = hp(9.2, 2.5);
  const f1 = hp(7.4, -1.5);
  const f2 = hp(5.5, -3);
  const g = hp(3.4, -3.6);
  const i1 = hp(0, -4.6);
  const i2 = hp(-4.5, -4.2);
  const j = hp(-6.2, -1);
  const k1 = hp(-7.2, 0.5);
  const k2 = hp(-8, 2);
  const hair = `M${n(a[0])} ${n(a[1])}C${n(b1[0])} ${n(b1[1])} ${n(b2[0])} ${n(b2[1])} ${n(c[0])} ${n(c[1])}C${n(d1[0])} ${n(d1[1])} ${n(d2[0])} ${n(d2[1])} ${n(e[0])} ${n(e[1])}C${n(f1[0])} ${n(f1[1])} ${n(f2[0])} ${n(f2[1])} ${n(g[0])} ${n(g[1])}C${n(i1[0])} ${n(i1[1])} ${n(i2[0])} ${n(i2[1])} ${n(j[0])} ${n(j[1])}C${n(k1[0])} ${n(k1[1])} ${n(k2[0])} ${n(k2[1])} ${n(a[0])} ${n(a[1])}Z`;

  // 顔
  const el = hp(-3.1 + look, 1.6 + down);
  const er = hp(3.1 + look, 1.6 + down);
  const eyes = dot(el[0], el[1], 1.05) + dot(er[0], er[1], 1.05);
  const m1 = hp(-1.8 + look, 4.6 + down);
  const mc = hp(look, 6 + down);
  const m2 = hp(1.8 + look, 4.6 + down);
  const mouth = `M${n(m1[0])} ${n(m1[1])}Q${n(mc[0])} ${n(mc[1])} ${n(m2[0])} ${n(m2[1])}`;
  // うつむくと、ほおの赤みが顔の輪郭からはみ出さないよう少し内側へ
  const bx = 5.4 - Math.max(0, down) * 0.1;
  const by = 4 + down * 0.4;
  const bl = hp(-bx + look * 0.6, by);
  const br = hp(bx + look * 0.6, by);
  const blush = dot(bl[0], bl[1], 1.5) + dot(br[0], br[1], 1.5);

  // 前屈などで頭が首より下にあるときは、後頭部（髪だけ）を見せる
  if (h[1] > nk[1] - 3) {
    return { legs, shoes, torso, collar, ...armParts, neck, head, hair: dot(h[0], h[1], HEAD_R + 0.4), eyes: '', mouth: '', blush: '' };
  }

  return { legs, shoes, torso, collar, ...armParts, neck, head, hair, eyes, mouth, blush };
}

/** シャツの色を少し暗くした色（そでの影・ふち用） */
export function shade(hex: string, k = 0.82): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const v = parseInt(m[1], 16);
  const ch = (s: number) => Math.round(((v >> s) & 255) * k).toString(16).padStart(2, '0');
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}
