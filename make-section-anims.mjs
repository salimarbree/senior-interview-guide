// Builds one small looping SVG animation for every ## section in chapters 01..22.
// Usage: node make-section-anims.mjs
import fs from 'node:fs';

const files = fs.readdirSync('.').filter((f) => /^\d\d-.*\.md$/.test(f)).sort();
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

function makeSvg(heading, label, summary, items) {
  const title = clean(heading);
  const displayTitle = title.length > 70 ? clip(title, 70) : title;
  const titleFont = displayTitle.length > 52 ? 21 : 24;
  const sumLines = wrap(clean(summary), 112, 3);
  const n = items.length;
  const gap = 24;
  const w = Math.floor((1120 - gap * (n - 1)) / n);
  const chars = Math.max(20, Math.floor((w - 32) / 7));
  const dur = n * 2;

  let css = '';
  for (let i = 0; i < n; i++) {
    const s = (i * 100) / n;
    const e = ((i + 1) * 100) / n;
    let kf = '';
    if (i === 0) {
      kf = `0%, ${(e - 2).toFixed(1)}% { opacity: 1; } ${e.toFixed(1)}%, 100% { opacity: 0; }`;
    } else {
      kf = `0%, ${s.toFixed(1)}% { opacity: 0; } ${(s + 2).toFixed(1)}%, ${(e - 2).toFixed(1)}% { opacity: 1; } ${e.toFixed(1)}%, 100% { opacity: 0; }`;
    }
    css += `@keyframes h${i} { ${kf} }\n    .h${i} { animation: h${i} ${dur}s linear infinite; }\n    `;
  }

  const sumSvg = sumLines
    .map((ln, j) => `<text x="62" y="${132 + j * 22}" font-size="14.5" fill="#0f172a">${esc(ln)}</text>`)
    .join('\n  ');

  let cards = '';
  items.forEach((it, i) => {
    const x = 40 + i * (w + gap);
    const [fill, stroke, dark] = ACCENTS[i % 4];
    const lines = wrap(it, chars, 7);
    const txt = lines
      .map((ln, j) => `<text x="${x + 16}" y="${300 + j * 21}" font-size="13" fill="#1e293b">${esc(ln)}</text>`)
      .join('\n    ');
    cards += `<rect x="${x}" y="226" width="${w}" height="246" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>\n`;
    cards += `  <circle cx="${x + 34}" cy="258" r="16" fill="${dark}"/>\n`;
    cards += `  <text x="${x + 34}" y="263" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">${i + 1}</text>\n`;
    cards += `  ${txt}\n`;
    cards += `  <rect class="h${i}" x="${x - 4}" y="222" width="${w + 8}" height="254" rx="14" fill="none" stroke="#f59e0b" stroke-width="3"/>\n  `;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="570" viewBox="0 0 1200 570" font-family="Arial, Helvetica, sans-serif">
  <style>
    ${css.trim()}
  </style>
  <rect width="1200" height="570" fill="#ffffff"/>
  <text x="40" y="46" font-size="${titleFont}" font-weight="700" fill="#0f172a">Animated: ${esc(displayTitle)}</text>
  <rect x="40" y="76" width="1120" height="124" rx="12" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/>
  <text x="62" y="102" font-size="12" font-weight="700" fill="#2563eb">${esc(label)}</text>
  ${sumSvg}
  ${cards.trim()}
  <line x1="40" y1="502" x2="1160" y2="502" stroke="#cbd5e1" stroke-width="3"/>
  <circle r="7" fill="#2563eb">
    <animateMotion dur="${dur}s" repeatCount="indefinite" calcMode="linear" path="M40,502 L1160,502"/>
  </circle>
  <rect x="40" y="524" width="1120" height="26" fill="#ffffff"/>
  <text x="40" y="542" font-size="12" fill="#64748b">Loops by itself. Each card is one key point. Read the full answer in the section above.</text>
</svg>
`;
}

function buildSection(heading, blockLines) {
  const noCode = [];
  const code = [];
  let inCode = false;
  for (const ln of blockLines) {
    if (/^\s*```/.test(ln)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) code.push(ln);
    else noCode.push(ln);
  }

  const metaRe = /^\s*\*\*\s*(Short answer|Deep dive|Answer structure|Watch free videos)\s*:?\s*\*\*/;
  const isMeta = (ln) => /^\s*(!\[|---\s*$)/.test(ln) || metaRe.test(ln);
  const isVideo = (ln) => /youtube\.com|youtu\.be/.test(ln);

  // 1) Short answer
  let hasShort = false;
  let summary = '';
  for (let i = 0; i < noCode.length; i++) {
    const m = noCode[i].match(/^\s*\*\*Short answer:\*\*\s*(.*)$/);
    if (m) {
      const parts = [m[1]];
      for (let j = i + 1; j < noCode.length; j++) {
        if (!noCode[j].trim()) break;
        if (/^\s*(\*\*|[-*]|\d+\.)/.test(noCode[j])) break;
        parts.push(noCode[j]);
      }
      summary = clean(parts.join(' '));
      hasShort = true;
      break;
    }
  }

  // 2) Collect key points
  const bullets = [];
  const bolds = [];
  const rows = [];
  for (let i = 0; i < noCode.length; i++) {
    const ln = noCode[i];
    if (!ln.trim() || isMeta(ln) || isVideo(ln)) continue;
    const li = ln.match(/^\s*([-*]|\d+\.)\s+(.+)$/);
    if (li) {
      const t = clean(li[2]);
      if (t.length > 5) bullets.push(clip(t, 190));
      continue;
    }
    if (/^\s*\*\*/.test(ln)) {
      const t = clean(ln);
      if (t.length > 10) bolds.push(clip(t, 190));
      continue;
    }
    if (/^\s*\|/.test(ln)) {
      const next = noCode[i + 1] || '';
      if (/^\s*\|[\s:|-]+\|\s*$/.test(ln)) continue;
      if (/^\s*\|[\s:|-]+\|\s*$/.test(next)) continue; // table header row
      const cells = ln.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => clean(c)).filter(Boolean);
      if (cells.length >= 2) rows.push(clip(`${cells[0]}: ${cells.slice(1).join(' — ')}`, 190));
    }
  }
  const cmds = [];
  for (const ln of code) {
    const t = ln.trim();
    if (!t || t.startsWith('#')) continue;
    if (/^[\w./-]+$/.test(t) && !/\s/.test(t)) continue;
    cmds.push(clip(t, 150));
  }

  let label = 'SHORT ANSWER';
  let cand = [];
  if (hasShort) {
    if (bullets.length) cand = bullets;
    else if (bolds.length) cand = bolds;
    else if (rows.length) cand = rows;
    else if (cmds.length) cand = cmds;
    if (!cand.length) cand = summary.split(/(?<=[.!?])\s+/).filter((p) => p.length > 10);
  } else if (bolds.length >= 2) {
    label = 'TOPIC';
    summary = clean(heading);
    cand = bolds;
  } else if (bullets.length) {
    label = 'IN SHORT';
    summary = bullets[0];
    cand = bullets.slice(1);
  } else {
    label = 'TOPIC';
    summary = clean(heading);
    if (rows.length >= 2) cand = rows;
    else if (bolds.length >= 2) cand = bolds;
    else if (cmds.length >= 2) cand = cmds;
    else if (rows.length) cand = rows;
    else if (bolds.length) cand = bolds;
    else cand = cmds;
    if (!cand.length) cand = summary.split(/(?<=[.!?])\s+/).filter((p) => p.length > 10);
  }
  if (cand.length === 0) cand = ['Read the full answer in the section above.'];
  if (cand.length === 1) {
    const parts = cand[0].split(/(?<=[.!?])\s+/).filter((p) => p.length > 10);
    if (parts.length > 1) cand = parts.map((p) => clip(clean(p), 190));
  }
  if (cand.length === 1) cand.push('Give one trade-off and one production example.');

  let items = cand;
  if (cand.length > 4) {
    const last = cand.length - 1;
    const idx = new Set([0, Math.round(last / 3), Math.round((2 * last) / 3), last]);
    items = [...idx].sort((a, b) => a - b).map((i) => cand[i]);
  }
  return { label, summary: clip(totalClean(summary), 300), items };
}

function totalClean(s) {
  return clean(s).replace(/\s+/g, ' ');
}

let total = 0;
const manifest = {};
const stats = { 2: 0, 3: 0, 4: 0 };
for (const file of files) {
  const nn = file.slice(0, 2);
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
    const m = s.block.join('\n').match(new RegExp(`images/(anim-sec-${nn}-\\d+)\\.svg`));
    s.existing = m ? m[1] : null;
    if (s.existing) used.add(s.existing);
  }
  for (const s of [...sections].reverse()) {
    const { label, summary, items } = buildSection(s.heading, s.block);
    stats[items.length] = (stats[items.length] || 0) + 1;
    let name = s.existing;
    if (!name) {
      let k = s.k;
      while (used.has(`anim-sec-${nn}-${k}`)) k++;
      name = `anim-sec-${nn}-${k}`;
      used.add(name);
    }
    const rel = `images/${name}.svg`;
    const prettyLabel = label === "SHORT ANSWER" ? "Short answer" : label === "IN SHORT" ? "In short" : "Topic";
    manifest[name] = { label: prettyLabel, summary, items };
    fs.writeFileSync(rel, makeSvg(s.heading, label, summary, items));
    total++;
    if (s.existing) continue;
    let m = s.end - 1;
    while (m > s.start && (lines[m].trim() === '' || lines[m].trim() === '---')) m--;
    const alt = clean(s.heading).replace(/[\[\]]/g, '').slice(0, 90);
    lines.splice(m + 1, 0, '', `![Animated: ${alt}](${rel})`);
  }
  fs.writeFileSync(file, lines.join('\n'));
}
fs.writeFileSync('images/section-cards.json', JSON.stringify(manifest));
console.log(`Generated ${total} section SVGs and ${Object.keys(manifest).length} card entries. Card counts:`, stats);
