#!/usr/bin/env node
// 배포용 업데이트 패키지 만들기 (개발자용)
//   node tools/make-release.js <출력폴더> "변경 내용 1" "변경 내용 2" ...
// 결과: <출력폴더>/manifest.json + <출력폴더>/app/<파일들>
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const APP = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(APP, 'dist'));
const notes = process.argv.slice(3);
const SKIP_DIRS = new Set(['tools', 'dist', 'node_modules', '.backup', '.git']);
const SKIP_FILES = new Set(['version.json', 'server.log']);
const ver = JSON.parse(fs.readFileSync(path.join(APP, 'version.json'), 'utf8'));
const files = {};
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const abs = path.join(dir, e.name), rel = path.relative(APP, abs).split(path.sep).join('/');
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(abs); continue; }
    if (SKIP_FILES.has(rel) || e.name.endsWith('.updating') || e.name.endsWith('.zip')) continue;
    const buf = fs.readFileSync(abs);
    files[rel] = crypto.createHash('sha256').update(buf).digest('hex');
    const dst = path.join(out, 'app', rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(abs, dst);
  }
})(APP);
const manifest = { version: ver.version, date: new Date().toISOString().slice(0, 10), notes, base: 'app/', files };
if (ver.updateUrl) manifest.updateUrl = ver.updateUrl;
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`release ${ver.version}: ${Object.keys(files).length} files -> ${out}`);
