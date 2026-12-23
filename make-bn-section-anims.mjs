// Builds one small looping Bangla SVG animation for every ## section in bn/01..06.
// Usage: node make-bn-section-anims.mjs
import fs from 'node:fs';

const files = fs
  .readdirSync('bn')
  .filter((f) => /^\d\d-.*\.md$/.test(f))
  .sort()
  .map((f) => `bn/${f}`);

const ACCENTS = [
  ['#eff6ff', '#2563eb', '#1d4ed8'],
  ['#f5f3ff', '#7c3aed', '#6d28d9'],
  ['#fff7ed', '#ea580c', '#c2410c'],
  ['#ecfdf5', '#16a34a', '#15803d'],
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clean = (s) =>
  s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function clip(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).trimEnd() + '…';
}

function wrap(text, maxChars, maxLines) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = clip(lines[maxLines - 1] + ' …', maxChars);
  }
  return lines;
}

const EXAMPLE_LABEL_RE = /^\s*\*\*\s*(Easy example|Example|Worked example|Step-by-step flow|উদাহরণ|সহজ উদাহরণ|ধাপে ধাপে|ধাপে ধাপে ফ্লো)\s*:?\s*\*\*\s*(.*)$/;
const EXAMPLE_WORD_RE = /(for example|for instance|e\.g\.|example:|উদাহরণ|যেমন|ধরুন)/i;
const isVideoLine = (l) => /youtube\.com|youtu\.be/.test(l);

function codeExample(lines) {
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*```/.test(lines[i])) continue;
    const buf = [];
    let j = i + 1;
    for (; j < lines.length && !/^\s*```/.test(lines[j]); j++) {
      const t = lines[j].trim();
      if (t && !t.startsWith('#')) buf.push(t);
    }
    if (buf.length) return clip(buf.slice(0, 5).join(' ; '), 330);
    i = j;
  }
  return '';
}

function findExample(lines) {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(EXAMPLE_LABEL_RE);
    if (!m) continue;
    const parts = [];
    if (m[2] && m[2].trim()) parts.push(m[2]);
    let j = i + 1;
    for (; j < lines.length; j++) {
      const l = lines[j];
      if (!l.trim()) break;
      if (/^\s*(\*\*|!\[|```|\||#)/.test(l)) break;
      parts.push(l);
    }
    let t = clean(parts.join(' '));
    if (!t) {
      let k = j;
      while (k < lines.length && !lines[k].trim()) k++;
      if (k < lines.length && /^\s*```/.test(lines[k])) {
        const buf = [];
        for (k++; k < lines.length && !/^\s*```/.test(lines[k]); k++) {
          const x = lines[k].trim();
          if (x && !x.startsWith('#')) buf.push(x);
        }
        t = buf.slice(0, 5).join(' ; ');
      } else if (k < lines.length && /^\s*(\d+\.|[-*])\s+/.test(lines[k])) {
        const buf = [];
        for (; k < lines.length && lines[k].trim(); k++) {
          const li = lines[k].match(/^\s*(\d+\.|[-*])\s+(.+)$/);
          if (!li) break;
          buf.push(clean(li[2]));
        }
        t = buf.join(' ');
      }
    }
    if (t && t.length > 12) return clip(clean(t), 330);
  }
  const code = codeExample(lines);
  if (code) return code;
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\|/.test(lines[i]) || /^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) continue;
    if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) continue;
    for (let j = i + 2; j < lines.length && /^\s*\|/.test(lines[j]); j++) {
      const cells = lines[j].trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => clean(c)).filter(Boolean);
      if (cells.length >= 2) return clip(cells.join(': '), 330);
    }
  }
  let inCode = false;
  for (const l of lines) {
    if (/^\s*```/.test(l)) { inCode = !inCode; continue; }
    if (inCode) continue;
    if (/^\s*(\*\*)?(Short answer|ছোট উত্তর)/.test(l)) continue;
    if (isVideoLine(l)) continue;
    if (!EXAMPLE_WORD_RE.test(l)) continue;
    const t = clean(l.replace(/^\s*([-*]|\d+\.)\s+/, ''));
    if (t.length > 20 && t.length <= 400) return clip(t, 330);
  }
  return '';
}

function makeSvg(heading, summary, items, example) {
  const title = clean(heading);
  const displayTitle = clip(title, 58);
  const titleFont = displayTitle.length > 44 ? 21 : 24;
  const sumLines = wrap(clean(summary), 96, 3);
  const exLines = example ? wrap(clean(example), 96, 3) : [];
  const n = items.length;
  const gap = 24;
  const w = Math.floor((1120 - gap * (n - 1)) / n);
  const chars = Math.max(18, Math.floor((w - 30) / 7.2));
  const dur = n * 2;

  let css = '';
  for (let i = 0; i < n; i++) {
    const s = (i * 100) / n;
    const e = ((i + 1) * 100) / n;
    let kf;
    if (i === 0) {
      kf = `0%, ${(e - 2).toFixed(1)}% { opacity: 1; } ${e.toFixed(1)}%, 100% { opacity: 0; }`;
    } else {
      kf = `0%, ${s.toFixed(1)}% { opacity: 0; } ${(s + 2).toFixed(1)}%, ${(e - 2).toFixed(1)}% { opacity: 1; } ${e.toFixed(1)}%, 100% { opacity: 0; }`;
    }
    css += `@keyframes h${i} { ${kf} }\n    .h${i} { animation: h${i} ${dur}s linear infinite; }\n    `;
  }

  const sumSvg = sumLines
    .map((ln, j) => `<text x="62" y="${130 + j * 22}" font-size="14.5" fill="#0f172a">${esc(ln)}</text>`)
    .join('\n  ');
  const exLabel = example && /[\u0980-\u09FF]/.test(example) ? 'উদাহরণ' : 'Example';
  const exSvg = exLines
    .map((ln, j) => `<text x="62" y="${262 + j * 22}" font-size="14.5" fill="#0f172a">${esc(ln)}</text>`)
    .join('\n  ');
  const exBox = example
    ? `<rect x="40" y="206" width="1120" height="118" rx="12" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.5"/>\n  <text x="62" y="234" font-size="12" font-weight="700" fill="#b45309">${esc(exLabel)}</text>\n  ${exSvg}`
    : '';

  let cards = '';
  items.forEach((it, i) => {
    const x = 40 + i * (w + gap);
    const [fill, stroke, dark] = ACCENTS[i % 4];
    const lines = wrap(it, chars, 7);
    const txt = lines
      .map((ln, j) => `<text x="${x + 16}" y="${410 + j * 21}" font-size="13" fill="#1e293b">${esc(ln)}</text>`)
      .join('\n    ');
    cards += `<rect x="${x}" y="338" width="${w}" height="246" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>\n`;
    cards += `  <circle cx="${x + 34}" cy="370" r="16" fill="${dark}"/>\n`;
    cards += `  <text x="${x + 34}" y="375" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">${i + 1}</text>\n`;
    cards += `  ${txt}\n`;
    cards += `  <rect class="h${i}" x="${x - 4}" y="334" width="${w + 8}" height="254" rx="14" fill="none" stroke="#f59e0b" stroke-width="3"/>\n  `;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="680" viewBox="0 0 1200 680" font-family="'Hind Siliguri', 'Noto Sans Bengali', 'Nirmala UI', 'Vrinda', sans-serif">
  <style>
    ${css.trim()}
  </style>
  <rect width="1200" height="680" fill="#ffffff"/>
  <text x="40" y="46" font-size="${titleFont}" font-weight="700" fill="#0f172a">অ্যানিমেশন: ${esc(displayTitle)}</text>
  <rect x="40" y="76" width="1120" height="116" rx="12" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/>
  <text x="62" y="102" font-size="12" font-weight="700" fill="#2563eb">ছোট উত্তর</text>
  ${sumSvg}
  ${exBox}
  ${cards.trim()}
  <line x1="40" y1="612" x2="1160" y2="612" stroke="#cbd5e1" stroke-width="3"/>
  <circle r="7" fill="#2563eb">
    <animateMotion dur="${dur}s" repeatCount="indefinite" calcMode="linear" path="M40,612 L1160,612"/>
  </circle>
  <rect x="40" y="634" width="1120" height="26" fill="#ffffff"/>
  <text x="40" y="652" font-size="12" fill="#64748b">নিজে নিজে লুপ হয়। উদাহরণ পড়ুন, তারপর প্রতিটি কার্ড একে একে দেখুন। বিস্তারিত উপরের উত্তরে দেখুন।</text>
</svg>
`;
}

function buildSection(heading, blockLines) {
  const noCode = [];
  let inCode = false;
  for (const ln of blockLines) {
    if (/^\s*```/.test(ln)) {
      inCode = !inCode;
      continue;
    }
    if (!inCode) noCode.push(ln);
  }

  const isMeta = (ln) => /^\s*(!\[|---\s*$|\*\*\s*(ছোট উত্তর|বিস্তারিত|সিনিয়র উত্তর|ইন্টারভিউ টিপ|নিয়ম)\s*:?\s*\*\*)/.test(ln);

  // 1) Short answer
  let summary = '';
  for (let i = 0; i < noCode.length; i++) {
    const m = noCode[i].match(/^\s*\*\*ছোট উত্তর:\*\*\s*(.*)$/);
    if (m) {
      const parts = [m[1]];
      for (let j = i + 1; j < noCode.length; j++) {
        if (!noCode[j].trim()) break;
        if (/^\s*(\*\*|[-*]|\d+\.|\|)/.test(noCode[j])) break;
        parts.push(noCode[j]);
      }
      summary = clean(parts.join(' '));
      break;
    }
  }

  // 2) Key points from bullets, bold lead lines, and table rows.
  const bullets = [];
  const bolds = [];
  const rows = [];
  for (let i = 0; i < noCode.length; i++) {
    const ln = noCode[i];
    if (!ln.trim() || isMeta(ln)) continue;
    const li = ln.match(/^\s*([-*]|\d+\.)\s+(.+)$/);
    if (li) {
      const t = clean(li[2]);
      if (t.length > 5) bullets.push(clip(t, 165));
      continue;
    }
    if (/^\s*\*\*/.test(ln)) {
      const t = clean(ln);
      if (t.length > 10 && !/^(বিস্তারিত|ছোট উত্তর|সিনিয়র উত্তর|Scenario)/.test(t)) bolds.push(clip(t, 165));
      continue;
    }
    if (/^\s*\|/.test(ln)) {
      const next = noCode[i + 1] || '';
      if (/^\s*\|[\s:|-]+\|\s*$/.test(ln)) continue;
      if (/^\s*\|[\s:|-]+\|\s*$/.test(next)) continue;
      const cells = ln.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => clean(c)).filter(Boolean);
      if (cells.length >= 2) rows.push(clip(`${cells[0]}: ${cells.slice(1).join(' — ')}`, 165));
    }
  }

  if (!summary) summary = clean(heading);
  let cand = [];
  if (bullets.length) cand = bullets;
  else if (rows.length) cand = rows;
  else if (bolds.length) cand = bolds;

  if (!cand.length) {
    cand = summary.split(/[।?]\s*/).map((s) => clean(s)).filter((p) => p.length > 10);
  }
  if (!cand.length) cand = [clip(summary, 165)];
  if (cand.length === 1) {
    const parts = cand[0].split(/[।?]\s*/).filter((p) => p.length > 10);
    if (parts.length > 1) cand = parts.map((p) => clip(clean(p), 165));
  }
  if (cand.length === 1) cand.push('বিস্তারিত ব্যাখ্যা উপরের উত্তরে দেখুন।');

  let items = cand;
  if (cand.length > 4) {
    const last = cand.length - 1;
    const idx = new Set([0, Math.round(last / 3), Math.round((2 * last) / 3), last]);
    items = [...idx].sort((a, b) => a - b).map((i) => cand[i]);
  }
  return { summary: clip(summary, 260), items };
}

let overrides = {};
try { overrides = JSON.parse(fs.readFileSync('images/examples-bn.json', 'utf8')); } catch {}
const gaps = [];
let total = 0;
const manifest = {};
for (const file of files) {
  const nn = file.slice(3, 5);
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const starts = [];
  lines.forEach((ln, i) => {
    if (/^## /.test(ln)) starts.push(i);
  });
  if (!starts.length) continue;
  const sections = starts.map((start, idx) => {
    const end = idx + 1 < starts.length ? starts[idx + 1] : lines.length;
    const heading = lines[start].replace(/^## /, '').trim();
    const block = lines.slice(start + 1, end);
    return { k: idx + 1, start, end, heading, block };
  });

  const used = new Set();
  for (const s of sections) {
    const m = s.block.join('\n').match(new RegExp(`images/(anim-bn-sec-${nn}-\\d+)\\.svg`));
    s.existing = m ? m[1] : null;
    if (s.existing) used.add(s.existing);
  }

  for (const s of [...sections].reverse()) {
    const { summary, items } = buildSection(s.heading, s.block);
    let name = s.existing;
    if (!name) {
      let k = s.k;
      while (used.has(`anim-bn-sec-${nn}-${k}`)) k++;
      name = `anim-bn-sec-${nn}-${k}`;
      used.add(name);
    }
    const rel = `images/${name}.svg`;
    const linkPath = `../images/${name}.svg`;
    let example = findExample(s.block);
    if (!example && overrides[name]) example = clip(clean(overrides[name]), 330);
    if (!example) gaps.push({ name, file, heading: clean(s.heading), summary });
    manifest[name] = { label: "ছোট উত্তর", summary, items, example };
    fs.writeFileSync(rel, makeSvg(s.heading, summary, items, example));
    total++;
    if (s.existing) continue;
    let m = s.end - 1;
    while (m > s.start && (lines[m].trim() === '' || lines[m].trim() === '---')) m--;
    const alt = clean(s.heading).replace(/[\[\]]/g, '').slice(0, 80);
    lines.splice(m + 1, 0, '', `![অ্যানিমেশন: ${alt}](${linkPath})`);
  }
  fs.writeFileSync(file, lines.join('\n'));
}
fs.writeFileSync('images/bn-section-cards.json', JSON.stringify(manifest));
fs.writeFileSync('images/examples-gaps-bn.json', JSON.stringify(gaps, null, 1));
console.log(`Generated ${total} Bangla section SVGs and ${Object.keys(manifest).length} card entries.`);
console.log(`Sections without example: ${gaps.length}`);
