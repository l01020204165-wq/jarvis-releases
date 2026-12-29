#!/usr/bin/env node
// 사무실 도구: xlsx / pptx / docx 내용을 글자로 풀어서 출력
// 사용: node office-dump.js 파일경로   (NODE_PATH에 사무실/도구/node_modules 필요)
//       node office-dump.js --shape 양식            양식의 틀(시트·열 너비·병합·표·그림 등)을 글자로 출력
//       node office-dump.js --compare 양식 결과      결과에서 사라지거나 바뀐 틀을 출력 (없으면 아무것도 출력하지 않음)
//       node office-dump.js --same 양식 결과         글자와 그림이 하나도 바뀌지 않았으면 same 을 출력 (빈 양식 가려내기)
'use strict';
const fs = require('fs');
const path = require('path');

const MODE = /^--(shape|compare|same)$/.test(process.argv[2] || '') ? process.argv[2].slice(2) : '';
const file = process.argv[MODE ? 3 : 2], file2 = MODE ? process.argv[4] : '';
if (!file || ((MODE === 'compare' || MODE === 'same') && !file2)) { console.error('파일 경로가 필요합니다.'); process.exit(1); }
const ext = path.extname(file).toLowerCase();

const unxml = s => s.replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return m; } }).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const texts = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}(?: [^>]*)?>([^<]*)</${tag}>`, 'g'))].map(m => unxml(m[1]));

// ---------- 양식(틀) 살피기 ----------
const count = (s, re) => (s.match(re) || []).length;
const attr = (tag, name) => { const m = new RegExp(`\\b${name}="([^"]*)"`).exec(tag || ''); return m ? unxml(m[1]) : ''; };
// 행이 늘어난 것은 정상이므로 주소에서 행 번호를 빼고 비교 (SUM(D5:D7) → SUM(D:D))
const noRow = a => unxml(a).replace(/\$|\s|_xlfn\./g, '').toUpperCase().replace(/\b([A-Z]{1,3})\d+\b/g, '$1');
const span = r => { const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(r); return m ? `${m[1]}~${m[3]}열 ${m[4] - m[2] + 1}행` : r; };
// 틀을 { 이름: 값 } 으로 정리. 숫자는 줄어들면, 글자는 달라지면, 목록은 빠진 것이 있으면 '바뀐 것'
async function shapeOf(f) {
  const zip = await require('jszip').loadAsync(fs.readFileSync(f));
  const names = Object.keys(zip.files), e = path.extname(f).toLowerCase();
  const read = async n => (zip.file(n) ? zip.file(n).async('string') : '');
  const files = re => names.filter(n => re.test(n)).length;
  const out = {};
  if (e === '.xlsx' || e === '.xlsm') {
    const wb = await read('xl/workbook.xml'), rels = await read('xl/_rels/workbook.xml.rels');
    if (!wb) throw new Error('엑셀 파일이 아닙니다.');
    const target = {};
    for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) target[attr(m[0], 'Id')] = attr(m[0], 'Target');
    out['차트 수'] = files(/^xl\/charts\/chart[^/]*\.xml$/); out['그림 파일 수'] = files(/^xl\/media\//); out['피벗 표 수'] = files(/^xl\/pivotTables\/[^/]+\.xml$/);
    let shapes = 0; for (const n of names.filter(x => /^xl\/drawings\/drawing[^/]*\.xml$/.test(x))) shapes += count(await read(n), /<xdr:(sp|cxnSp)[ >]/g);
    out['도형·글상자 수'] = shapes;
    const ranges = []; for (const n of names.filter(x => /^xl\/charts\/chart[^/]*\.xml$/.test(x))) for (const m of (await read(n)).matchAll(/<(?:c:)?f>([^<]*)<\/(?:c:)?f>/g)) ranges.push(noRow(m[1]).replace(/'/g, ''));
    out['차트가 가리키는 칸'] = [...new Set(ranges)];
    out['인쇄 영역'] = [...wb.matchAll(/<definedName\b[^>]*_xlnm\.Print_(?:Area|Titles)[^>]*>([^<]*)</g)].map(m => noRow(m[1]).replace(/'/g, ''));
    out['인쇄 영역 수'] = count(wb, /_xlnm\.Print_Area/g); out['반복 인쇄 제목 수'] = count(wb, /_xlnm\.Print_Titles/g);
    for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
      const t = target[attr(m[0], 'r:id')] || ''; if (!/worksheets\//.test(t)) continue;
      const x = await read(t.startsWith('/') ? t.slice(1) : 'xl/' + t), k = `시트 '${attr(m[0], 'name')}' `;
      const w = {};
      for (const c of x.matchAll(/<col\b[^>]*>/g)) for (let i = Number(attr(c[0], 'min')); i <= Math.min(Number(attr(c[0], 'max')), 200); i++) if (attr(c[0], 'width')) w[i] = attr(c[0], 'hidden') === '1' ? '숨김' : Number(attr(c[0], 'width')).toFixed(1);
      out[k + '있음'] = 1;
      out[k + '열 너비'] = Object.keys(w).map(i => `${i}열 ${w[i]}`).join(', ');
      out[k + '수식 수'] = count(x, /<f[ >\/]/g);
      out[k + '병합 모양'] = [...x.matchAll(/<mergeCell\b[^>]*>/g)].map(m => span(attr(m[0], 'ref')));
      out[k + '수식'] = [...new Set([...x.matchAll(/<f\b[^>]*>([^<]+)<\/f>/g)].map(m => noRow(m[1])))];
      out[k + '조건부 서식 수'] = count(x, /<conditionalFormatting[ >]/g); out[k + '목록 선택 칸 수'] = count(x, /<dataValidation /g);
      out[k + '머리글·바닥글'] = count(x, /<headerFooter[ >]/g);
    }
  } else if (e === '.pptx') {
    const pr = await read('ppt/presentation.xml'); if (!pr) throw new Error('PPT 파일이 아닙니다.');
    const sz = /<p:sldSz\b[^>]*>/.exec(pr);
    out['슬라이드 크기'] = sz ? attr(sz[0], 'cx') + ' x ' + attr(sz[0], 'cy') : '';
    out['슬라이드 수'] = files(/^ppt\/slides\/slide\d+\.xml$/); out['그림 파일 수'] = files(/^ppt\/media\//);
    out['슬라이드 마스터 수'] = files(/^ppt\/slideMasters\/[^/]+\.xml$/); out['레이아웃 수'] = files(/^ppt\/slideLayouts\/[^/]+\.xml$/);
    const th = await read('ppt/theme/theme1.xml');
    out['테마 색'] = [...(/<a:clrScheme[\s\S]*?<\/a:clrScheme>/.exec(th) || [''])[0].matchAll(/(?:lastClr|srgbClr val)="(\w+)"/g)].map(m => m[1]).join(' ');
    out['테마 글꼴'] = [...th.matchAll(/<a:(?:latin|ea) typeface="([^"]+)"/g)].slice(0, 4).map(m => m[1]).join(', ');
  } else if (e === '.docx') {
    const d = await read('word/document.xml'); if (!d) throw new Error('워드 파일이 아닙니다.');
    out['용지 크기'] = [...new Set([...d.matchAll(/<w:pgSz\b[^>]*>/g)].map(m => attr(m[0], 'w:w') + ' x ' + attr(m[0], 'w:h')))];
    out['여백'] = [...new Set([...d.matchAll(/<w:pgMar\b[^>]*>/g)].map(m => ['top', 'right', 'bottom', 'left'].map(a => attr(m[0], 'w:' + a)).join(' / ')))];
    out['표 수'] = count(d, /<w:tbl[ >]/g); out['병합 칸 수'] = count(d, /<w:(gridSpan|vMerge)\b/g);
    out['머리글 수'] = files(/^word\/header[^/]*\.xml$/); out['바닥글 수'] = files(/^word\/footer[^/]*\.xml$/);
    out['그림 파일 수'] = files(/^word\/media\//); out['스타일 수'] = count(await read('word/styles.xml'), /<w:style /g);
  } else throw new Error('양식으로 쓸 수 없는 형식입니다: ' + e);
  return { out, zip };
}
async function shape() {
  const { out, zip } = await shapeOf(file);
  for (const [k, v] of Object.entries(out)) if (Array.isArray(v) ? v.length : v) console.log(`${k}: ${Array.isArray(v) ? v.slice(0, 40).join(', ') : v}`);
  if (ext !== '.docx') return;
  // 워드는 표의 칸 배치를 알아야 채울 수 있으므로 함께 출력
  const d = await zip.file('word/document.xml').async('string');
  [...d.matchAll(/<w:tbl[ >][\s\S]*?<\/w:tbl>/g)].slice(0, 30).forEach((t, i) => {
    console.log(`\n=== 표 ${i + 1} ===`);
    [...t[0].matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].slice(0, 200).forEach((r, j) =>
      console.log(`${j + 1}행: ` + [...r[0].matchAll(/<w:tc[ >][\s\S]*?<\/w:tc>/g)].map(c => '[' + texts(c[0], 'w:t').join('') + ']').join(' ')));
  });
}
// 앞 목록에는 있고 뒤 목록에는 없는 것 (같은 것이 여러 개면 개수까지 셈)
function minus(a, b) {
  const n = new Map(); for (const x of b) n.set(x, (n.get(x) || 0) + 1);
  return a.filter(x => { const k = n.get(x) || 0; if (k) n.set(x, k - 1); return !k; });
}
// 행을 늘려 채운 뒤 합계·차트·인쇄 범위를 늘리지 않은 곳
async function shortRanges(zip) {
  const read = async n => (zip.file(n) ? zip.file(n).async('string') : ''), out = [], sheets = {};
  for (const x of await rawCells(zip)) {
    const s = sheets[x.name] = { nums: {}, last: 0 };
    for (const c of x.cells) {
      const [, col, row] = /^([A-Z]+)(\d+)$/.exec(c.ref) || []; if (!col) continue;
      s.last = Math.max(s.last, Number(row));
      if (c.num && c.text[0] !== '=') (s.nums[col] ||= new Set()).add(Number(row));
    }
    for (const c of x.cells) if (c.text[0] === '=') {
      const at = Number(c.ref.replace(/\D/g, ''));
      for (const m of c.text.replace(/\$/g, '').matchAll(/(!?)\b([A-Z]{1,3})(\d+):([A-Z]{1,3})(\d+)\b/g)) {
        if (m[1] || m[2] !== m[4] || Number(m[5]) >= at) continue;
        let miss = false; for (let r = Number(m[5]) + 1; r < at && !miss; r++) miss = !!(s.nums[m[2]] && s.nums[m[2]].has(r));
        const col = s.nums[m[2]]; if (col && col.has(Number(m[3])) && col.has(Number(m[3]) - 1)) miss = true;   // 앞쪽 행이 빠짐
        if (miss) out.push(`시트 '${x.name}' ${c.ref} 칸의 계산 범위(${m[2]}${m[3]}:${m[4]}${m[5]})에 빠진 자료가 있습니다.`);
      }
    }
  }
  const area = s => /^(?:'((?:[^']|'')+)'|([^'!,]+))!([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(unxml(s).replace(/\$/g, ''));
  for (const n of Object.keys(zip.files).filter(x => /^xl\/charts\/chart[^/]*\.xml$/.test(x))) for (const m of (await read(n)).matchAll(/<(?:c:)?f>([^<]*)<\/(?:c:)?f>/g)) {
    const a = area(m[1]), s = a && sheets[(a[1] || a[2]).replace(/''/g, "'")];
    if (s && a[3] === a[5] && s.nums[a[3]] && s.nums[a[3]].has(Number(a[6])) && s.nums[a[3]].has(Number(a[6]) + 1)) out.push(`차트 범위(${a[3]}${a[4]}:${a[5]}${a[6]})가 자료 끝까지 닿지 않습니다.`);
  }
  for (const m of (await read('xl/workbook.xml')).matchAll(/<definedName\b[^>]*_xlnm\.Print_Area[^>]*>([^<]*)</g)) {
    const a = area(m[1]), s = a && sheets[(a[1] || a[2]).replace(/''/g, "'")];
    if (s && s.last > Number(a[6])) out.push(`시트 '${(a[1] || a[2])}' 인쇄 영역이 ${a[6]}행에서 끝나 ${s.last}행까지의 내용이 인쇄되지 않습니다.`);
  }
  return out;
}
async function compare() {
  const A = await shapeOf(file), B = await shapeOf(file2), a = A.out, b = B.out;
  if (/\.xlsx$/i.test(file)) {   // 양식 자체가 그랬던 만큼은 알리지 않음
    const had = (await shortRanges(A.zip)).length, now = await shortRanges(B.zip);
    if (now.length > had) for (const x of now.slice(0, 10)) console.log(x);
  }
  for (const [k, v] of Object.entries(a)) {
    if (!v) continue;
    const w = b[k];
    if (/ 있음$/.test(k)) { if (!w) console.log(k.replace(/ 있음$/, '') + '가 없습니다.'); continue; }
    const sheet = /^시트 '.*' /.exec(k); if (sheet && !b[sheet[0] + '있음']) continue;   // 시트가 없다는 것은 위에서 알림
    if (Array.isArray(v)) {
      const lost = minus(v, w || []);
      if (lost.length) console.log(`${k}: 양식에 있던 ${[...new Set(lost)].slice(0, 8).join(', ')} 이(가) 없거나 바뀌었습니다.`);
    } else if (typeof v === 'number') { if ((w || 0) < v) console.log(`${k}: 양식 ${v} → 결과 ${w || 0}`); }
    else if (/열 너비$/.test(k)) {
      const cut = s => Object.fromEntries(String(s || '').split(', ').filter(Boolean).map(x => x.split('열 ')));
      const x = cut(v), y = cut(w), bad = Object.keys(x).filter(i => x[i] !== y[i] && !(Math.abs(Number(x[i]) - Number(y[i])) <= 0.2));
      if (bad.length) console.log(`${k}: ${bad.slice(0, 10).join(', ')}번째 열이 양식과 다릅니다.`);
    } else if (v !== w) console.log(`${k}: 양식 ${v} → 결과 ${w || '없음'}`);
  }
}
// 엑셀 칸 내용을 XML 에서 바로 읽음: 저장한 프로그램이 달라도 같은 값이 나오게
async function rawCells(zip) {
  const read = async n => (zip.file(n) ? zip.file(n).async('string') : '');
  const inner = x => [...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?: [^>]*)?>([^<]*)<\/t>/g)].map(m => unxml(m[1])).join('');
  const shared = [...(await read('xl/sharedStrings.xml')).matchAll(/<si\s*\/>|<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => inner(m[1] || ''));
  const target = {}, out = [];
  for (const m of (await read('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b[^>]*>/g)) target[attr(m[0], 'Id')] = attr(m[0], 'Target');
  for (const m of (await read('xl/workbook.xml')).matchAll(/<sheet\b[^>]*>/g)) {
    const t = target[attr(m[0], 'r:id')] || '', x = await read(t.startsWith('/') ? t.slice(1) : 'xl/' + t), cells = [];
    for (const c of x.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const body = c[2] || '', f = /<f\b[^>]*>([^<]*)<\/f>/.exec(body), v = (/<v>([^<]*)<\/v>/.exec(body) || [])[1];
      const type = attr(c[1], 't'), val = type === 's' ? shared[Number(v)] : type === 'inlineStr' ? inner(body) : unxml(v || '');
      const text = f || /<f\b/.test(body) ? '=' + (f ? unxml(f[1]) : '') : val;
      if (text) cells.push({ ref: attr(c[1], 'r'), text, val, num: val !== '' && (!type || type === 'n') && !isNaN(val) });
    }
    out.push({ name: attr(m[0], 'name'), cells });
  }
  return out;
}
// 양식을 복사만 하고 채우지 않은 결과인지: 다시 저장만 했거나 예시 글을 지우기만 한 것도 '채우지 않음'으로 봄
async function same() {
  const crypto = require('crypto');
  const items = async f => {
    const zip = await require('jszip').loadAsync(fs.readFileSync(f)), names = Object.keys(zip.files).sort(), all = [];
    if (/\.xlsx$/i.test(f)) {   // 수식은 채운 내용이 아니므로 빼고, 숫자는 1 과 1.0 을 같게 봄
      for (const x of await rawCells(zip)) for (const c of x.cells) if (c.text[0] !== '=') all.push(x.name + '!' + c.ref + ':' + (c.num ? Number(c.val) : c.text));
    } else for (const n of names.filter(n => /^(ppt\/slides\/[^/]+|word\/(document|header[^/]*|footer[^/]*))\.xml$/.test(n)))
      for (const m of (await zip.file(n).async('string')).matchAll(/<(a|w):p(?: [^>]*)?(?:\/>|>([\s\S]*?)<\/\1:p>)/g)) all.push([...(m[2] || '').matchAll(/<(?:a|w):t(?: [^>]*)?>([^<]*)</g)].map(t => unxml(t[1])).join('').trim());
    for (const n of names.filter(n => /^(ppt|word)\/charts\/chart[^/]*\.xml$/.test(n))) for (const m of (await zip.file(n).async('string')).matchAll(/<c:v>([^<]*)</g)) all.push('차트:' + m[1]);
    for (const n of names.filter(n => /\/media\/[^/]+$/.test(n))) all.push('그림:' + crypto.createHash('sha1').update(await zip.file(n).async('nodebuffer')).digest('hex'));
    return all;
  };
  const a = await items(file), b = await items(file2), full = x => x.filter(Boolean);
  if (minus(full(b), full(a)).length) return;                                       // 새로 적은 내용이 있음
  if (!minus(full(a), full(b)).length && a.join('\n') !== b.join('\n') && !/\.xlsx$/i.test(file)) return; // 글자가 다른 칸으로 옮겨짐
  console.log('same');
}

async function main() {
  if (MODE) return MODE === 'shape' ? shape() : MODE === 'compare' ? compare() : same();
  if (ext === '.xlsx' || ext === '.xlsm') {
    const ExcelJS = require('exceljs');
    const wb = new ExcelJS.Workbook();
    try { await wb.xlsx.readFile(file); }
    catch (e) {   // exceljs 가 못 여는 파일(다른 프로그램으로 만든 차트 등)은 칸 내용만 바로 읽음
      const zip = await require('jszip').loadAsync(fs.readFileSync(file));
      console.log('(이 파일은 exceljs 로 열 수 없음: ' + e.message + ')');
      for (const x of await rawCells(zip)) {
        console.log(`\n=== 시트: ${x.name} ===`);
        const rows = {}; for (const c of x.cells) (rows[c.ref.replace(/\D/g, '')] ||= []).push(`${c.ref}=${(c.text[0] === '=' && c.val ? `${c.val} (수식 ${c.text.slice(1)})` : c.text).replace(/\s+/g, ' ')}`);
        const list = Object.values(rows); for (const r of list.slice(0, 500)) console.log(r.join(' | '));
        if (list.length > 500) console.log('… (500행까지만 표시)');
      }
      return;
    }
    wb.eachSheet(ws => {
      console.log(`\n=== 시트: ${ws.name} (행 ${ws.rowCount} x 열 ${ws.columnCount}) ===`);
      if (ws.model && ws.model.merges && ws.model.merges.length) console.log('병합셀: ' + ws.model.merges.slice(0, 60).join(', '));
      let n = 0;
      ws.eachRow({ includeEmpty: false }, (row, r) => {
        if (n++ >= 500) return;
        const cells = [];
        row.eachCell({ includeEmpty: false }, (c, col) => {
          let v = c.value;
          if (v && typeof v === 'object') {
            if (v.richText) v = v.richText.map(t => t.text).join('');
            else if ('result' in v) v = `${v.result} (수식 ${v.formula || ''})`;
            else if (v.text) v = v.text;
            else if (v instanceof Date) v = v.toISOString().slice(0, 10);
            else v = JSON.stringify(v);
          }
          if (v !== '' && v != null) cells.push(`${c.address}=${String(v).replace(/\s+/g, ' ')}`);
        });
        if (cells.length) console.log(cells.join(' | '));
      });
      if (n > 500) console.log('… (500행까지만 표시)');
    });
    return;
  }
  const JSZip = require('jszip');
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  if (ext === '.pptx') {
    const slides = Object.keys(zip.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f))
      .sort((a, b) => Number(a.match(/(\d+)\.xml/)[1]) - Number(b.match(/(\d+)\.xml/)[1]));
    for (const f of slides) {
      const xml = await zip.file(f).async('string');
      console.log(`\n=== 슬라이드 ${f.match(/(\d+)\.xml/)[1]} ===`);
      const paras = [...xml.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)].map(m => texts(m[1], 'a:t').join('')).filter(Boolean);
      console.log(paras.join('\n'));
      const imgs = (xml.match(/<p:pic>/g) || []).length;
      if (imgs) console.log(`(사진 ${imgs}장)`);
    }
    return;
  }
  if (ext === '.docx') {
    const xml = await zip.file('word/document.xml').async('string');
    const paras = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(m => texts(m[0], 'w:t').join('')).filter(s => s.trim());
    console.log(paras.join('\n'));
    return;
  }
  console.error('지원하지 않는 형식입니다: ' + ext);
  process.exit(1);
}
main().catch(e => { console.error('읽기 실패: ' + e.message); process.exit(1); });
