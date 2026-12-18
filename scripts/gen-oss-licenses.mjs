// アプリの「ライセンス」画面に出す、オープンソースの一覧を作る
// 使い方: npm ci のあとで node scripts/gen-oss-licenses.mjs
// 本番用の依存（devDependencies を除いたもの）をすべて書き出す。各パッケージの著作権表示と、
// ライセンスの種類ごとに全文を1つずつ src/lib/oss-licenses.json に保存する。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = execFileSync('npm', ['ls', '--omit=dev', '--all', '--parseable'], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 })
  .split('\n')
  .filter((p) => p && p !== root);

function licenseOf(pj) {
  let l = pj.license ?? pj.licenses;
  if (Array.isArray(l)) l = l.map((x) => (typeof x === 'object' ? x.type : x)).join(' OR ');
  if (l && typeof l === 'object') l = l.type;
  return String(l ?? 'UNKNOWN');
}

function licenseFile(dir) {
  const f = fs.readdirSync(dir).find((n) => /^(license|licence|copying)(\.|-|$)/i.test(n) && !/\.(js|ts|json)$/i.test(n));
  return f ? fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n').trim() : null;
}

function authorOf(pj) {
  const a = pj.author;
  if (!a) return null;
  return typeof a === 'string' ? a.replace(/\s*[<(].*$/, '').trim() : a.name ?? null;
}

const seen = new Map();
const texts = {};
for (const dir of out) {
  const pj = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const key = `${pj.name}@${pj.version}`;
  if (seen.has(key)) continue;
  const license = licenseOf(pj);
  const text = licenseFile(dir);
  let copyright = text
    ? [...new Set(text.split('\n').map((l) => l.trim()).filter((l) => /^(copyright|\(c\)|©)/i.test(l) && l.length < 200))].slice(0, 3)
    : [];
  if (!copyright.length) {
    const a = authorOf(pj);
    if (a) copyright = [`Copyright (c) ${a}`];
  }
  const repo = typeof pj.repository === 'string' ? pj.repository : pj.repository?.url;
  const entry = { name: pj.name, version: pj.version, license, copyright };
  // 著作権表示がどこにもないものは、出所が分かるようにリポジトリの場所を添える
  if (!copyright.length && repo) entry.repository = repo.replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:\/\//, 'https://');
  seen.set(key, entry);
  // 種類ごとに全文を1つ。著作権の行は各パッケージ側に持つので取り除く
  if (text && !texts[license]) {
    texts[license] = text
      .split('\n')
      .filter((l) => !/^\s*(copyright|\(c\)|©)/i.test(l))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
}

// 「MIT OR Apache-2.0」のような組み合わせは、それぞれの全文をつなげて持つ
for (const l of new Set([...seen.values()].map((p) => p.license))) {
  const parts = l.replace(/[()]/g, '').split(/\s+(?:OR|AND)\s+/);
  if (parts.length > 1 && parts.every((x) => texts[x])) texts[l] = parts.map((x) => `【${x}】\n${texts[x]}`).join('\n\n');
}

const packages = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
const missing = [...new Set(packages.map((p) => p.license))].filter((l) => !texts[l]);
fs.writeFileSync(path.join(root, 'src/lib/oss-licenses.json'), JSON.stringify({ packages, texts }) + '\n');
console.log(`packages ${packages.length}, license types ${Object.keys(texts).length}, without full text: ${missing.join(', ') || 'none'}`);
