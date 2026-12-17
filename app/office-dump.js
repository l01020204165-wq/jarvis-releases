#!/usr/bin/env node
// 사무실 도구: xlsx / pptx / docx 내용을 글자로 풀어서 출력
// 사용: node office-dump.js 파일경로   (NODE_PATH에 사무실/도구/node_modules 필요)
'use strict';
const fs = require('fs');
const path = require('path');

const file = process.argv[2];
if (!file) { console.error('파일 경로가 필요합니다.'); process.exit(1); }
const ext = path.extname(file).toLowerCase();

const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const texts = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}(?: [^>]*)?>([^<]*)</${tag}>`, 'g'))].map(m => unxml(m[1]));

async function main() {
  if (ext === '.xlsx' || ext === '.xlsm') {
    const ExcelJS = require('exceljs');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(file);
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
