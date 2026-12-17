// Builds looping Bangla flow diagrams for the "সহজ উদাহরণ" sections in bn/01..06.
// Each step says what happens (কী হচ্ছে) and why it happens (কেন হচ্ছে).
// Usage: node make-bn-flows.mjs
import fs from 'node:fs';

const FLOWS = [
  {
    id: '01',
    title: 'সহজ উদাহরণ: git push থেকে প্রোডাকশন',
    subtitle: 'ছোট একটি পরিবর্তন কয়েকটি স্বয়ংক্রিয় ধাপ পার হয়। প্রতিটি ধাপ সফল হলেই পরের ধাপ শুরু হয়।',
    steps: [
      { label: 'পুশ', what: 'মেইন ব্রাঞ্চে কোড যায়', why: 'ছোট পরিবর্তন দ্রুত টেস্ট করা যায়' },
      { label: 'বিল্ড ও টেস্ট', what: 'লিন্ট ও ইউনিট টেস্ট চলে', why: 'বাগ প্রোডাকশনে যাওয়ার আগেই ধরা পড়ে' },
      { label: 'প্যাকেজ', what: 'Docker ইমেজ তৈরি হয়', why: 'একবার বানালে সব জায়গায় একই ইমেজ যায়' },
      { label: 'স্টেজিং', what: 'ডিপ্লয় ও স্মোক টেস্ট', why: 'আসল ট্রাফিকের আগেই যাচাই হয়' },
      { label: 'ক্যানারি', what: '৫% ট্রাফিক নতুন ভার্সনে', why: 'সমস্যা হলে অল্প ইউজার ক্ষতিগ্রস্ত হয়' },
      { label: 'প্রোডাকশন', what: '১০০% ট্রাফিক বা রোলব্যাক', why: 'মেট্রিক খারাপ হলে দ্রুত ফেরা যায়' },
    ],
    notes: ['নিয়ম: ছোট পরিবর্তন, স্বয়ংক্রিয় ধাপ, দ্রুত রোলব্যাক।', 'একটি ধাপ লাল হলে পুরো পাইপলাইন থামে; পুরোনো ভার্সন চালু থাকে।'],
  },
  {
    id: '02',
    title: 'সহজ উদাহরণ: Docker Compose দিয়ে অ্যাপ ও ডাটাবেস',
    subtitle: 'একটি কমান্ডেই দুটি কনটেইনার চালু হয়। তারা একই নেটওয়ার্কে কথা বলে, আর ডাটা থাকে ভলিউমে।',
    steps: [
      { label: 'compose up', what: 'দুটি কনটেইনার চালু হয়', why: 'এক কমান্ডে পুরো অ্যাপ ওঠে' },
      { label: 'নেটওয়ার্ক', what: 'দুজন এক প্রাইভেট নেটওয়ার্কে', why: 'সার্ভিসের নামেই একে অন্যকে পায়' },
      { label: 'ডাটাবেস', what: 'Postgres ও একটি ভলিউম', why: 'কনটেইনার মুছলেও ডাটা থেকে যায়' },
      { label: 'অ্যাপ', what: 'অ্যাপ চালু, পোর্ট ৮০৮০', why: 'ডাটাবেস রেডি হলে তবেই শুরু হয়' },
      { label: 'ব্যবহার', what: 'ব্রাউজারে localhost:8080', why: 'রিস্টার্টেও ডাটা নষ্ট হয় না' },
    ],
    notes: ['নিয়ম: অন্য সার্ভিসকে ডাকুন সার্ভিসের নামে, যেমন http://db:5432।', 'ডাটা রাখুন ভলিউমে, কনটেইনারের ভেতরে নয়।'],
  },
  {
    id: '03',
    title: 'সহজ উদাহরণ: Service হয়ে পডে রিকোয়েস্ট',
    subtitle: 'Service-এর একটি স্থির নাম ও IP থাকে। সে শুধু সেই পডগুলোতে ট্রাফিক পাঠায় যেগুলো প্রস্তুত।',
    steps: [
      { label: 'ক্লায়েন্ট', what: 'GET /api পাঠায়', why: 'অ্যাপের সাথে কথা বলতে চায়' },
      { label: 'সার্ভিস', what: 'স্থির নাম ও ClusterIP', why: 'পড বদলালেও ঠিকানা এক থাকে' },
      { label: 'এন্ডপয়েন্ট', what: 'শুধু রেডি পডের তালিকা', why: 'অপ্রস্তুত পডে ট্রাফিক যায় না' },
      { label: 'kube-proxy', what: 'একটি রেডি পডে পাঠায়', why: 'লোড সব পডে ভাগ হয়ে যায়' },
      { label: 'পড', what: 'উত্তর তৈরি করে পাঠায়', why: 'ইউজার দ্রুত ফলাফল পায়' },
    ],
    notes: ['নিয়ম: Service = স্থির ঠিকানা + লেবেল সিলেক্টর।', 'কোন পড ট্রাফিক পাবে তা ঠিক করে readiness probe।'],
  },
  {
    id: '04',
    title: 'সহজ উদাহরণ: Redis দিয়ে API রেট লিমিট',
    subtitle: 'একটি ছোট সময়ে প্রতি ইউজারের রিকোয়েস্ট গোনা হয়। Redis-এর INCR একক ধাপ, তাই রেস হয় না।',
    steps: [
      { label: 'রিকোয়েস্ট', what: 'ইউজারের কী বানায়', why: 'প্রতি ইউজার আলাদা গোনা হয়' },
      { label: 'INCR', what: 'কাউন্টার ১ বাড়ায়', why: 'একক ধাপ, দুটি সার্ভার রেস করে না' },
      { label: 'EXPIRE', what: '৬০ সেকেন্ডের টাইমার', why: 'পুরোনো কী নিজে নিজে মুছে যায়' },
      { label: 'চেক', what: '১০০ বা কম? তাহলে অনুমতি', why: 'সীমার ভেতর সবাই কাজ করতে পারে' },
      { label: 'লিমিট', what: '১০০ ছাড়ালে 429', why: 'সার্ভারকে বাড়তি চাপ থেকে বাঁচায়' },
    ],
    notes: ['নিয়ম: প্রতি ইউজার ও উইন্ডোর জন্য একটি atomic কাউন্টার, সাথে TTL।', 'সীমা ছাড়ালে 429 দিন এবং Retry-After হেডার দিন।'],
  },
  {
    id: '05',
    title: 'সহজ উদাহরণ: Kafka দিয়ে অর্ডারের ইভেন্ট',
    subtitle: 'কী ঠিক করে পার্টিশন বেছে নেয়। রেপ্লিকা ডাটা নিরাপদ রাখে, আর কনজিউমার কাজ শেষে অফসেট কমিট করে।',
    steps: [
      { label: 'প্রোডিউস', what: 'key = orderId দিয়ে ইভেন্ট', why: 'একই অর্ডারের ইভেন্ট একসাথে থাকে' },
      { label: 'পার্টিশন', what: 'hash(key) দিয়ে পার্টিশন', why: 'একই কী সবসময় একই পার্টিশনে' },
      { label: 'ব্রোকার', what: 'লিডার লেখে, রেপ্লিকা কপি করে', why: 'একটি ব্রোকার গেলেও ডাটা থাকে' },
      { label: 'কনজিউমার', what: 'ব্যাচ পড়ে, কাজ করে', why: 'একাধিক কনজিউমার সমান ভাগে চলে' },
      { label: 'কমিট', what: 'কাজ শেষে অফসেট কমিট', why: 'ক্র্যাশ করলে আবার পড়া যায়, হারায় না' },
    ],
    notes: ['নিয়ম: ক্রমের জন্য কী, নিরাপত্তার জন্য acks=all।', 'কাজ সফল হলেই অফসেট কমিট করুন; বারবার এলে কাজটি idempotent রাখুন।'],
  },
  {
    id: '06',
    title: 'সহজ উদাহরণ: ধীর API খুঁজে বের করা',
    subtitle: 'অ্যালার্ট থেকে শুরু করুন। মেট্রিকে দেখুন কোথায়, ট্রেসে দেখুন কোন ধাপ, লগে দেখুন কেন।',
    steps: [
      { label: 'অ্যালার্ট', what: 'p95 লেটেন্সি ২ সেকেন্ডের বেশি', why: 'ইউজার ধীর গতি টের পাচ্ছে' },
      { label: 'মেট্রিক', what: 'কোন এন্ডপয়েন্ট ধীর দেখে', why: 'পুরো সিস্টেম নয়, নির্দিষ্ট অংশ খোঁজা যায়' },
      { label: 'ট্রেস', what: 'ধীর স্প্যান = DB কোয়েরি', why: 'ঠিক কোন ধাপে সময় যাচ্ছে বোঝা যায়' },
      { label: 'লগ', what: 'রিকোয়েস্ট আইডি দিয়ে খোঁজে', why: 'আসল কারণ (কোয়েরি বা এরর) দেখা যায়' },
      { label: 'ফিক্স', what: 'ইনডেক্স বা ক্যাশ যোগ করে ডিপ্লয়', why: 'মূল কারণ সরালে সমস্যা ফেরে না' },
      { label: 'যাচাই', what: 'p95 আবার ২০০ ms', why: 'একই মেট্রিকে সমাধানের প্রমাণ মেলে' },
    ],
    notes: ['নিয়ম: মেট্রিক বলে কোথায়, ট্রেস বলে কোন ধাপে, লগ বলে কেন।', 'ঠিক করার পর একই সংখ্যায় যাচাই করুন।'],
  },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = `'Noto Sans Bengali', 'Hind Siliguri', 'Nirmala UI', 'Bangla Sangam MN', Arial, sans-serif`;
const ACCENTS = [
  ['#eff6ff', '#2563eb', '#1d4ed8'],
  ['#f5f3ff', '#7c3aed', '#6d28d9'],
  ['#fff7ed', '#ea580c', '#c2410c'],
  ['#ecfdf5', '#16a34a', '#15803d'],
  ['#fffbeb', '#d97706', '#92400e'],
];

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
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = (last.length > maxChars - 1 ? last.slice(0, maxChars - 1) : last) + '…';
  }
  return lines;
}

function makeSvg(f) {
  const n = f.steps.length;
  const left = 40;
  const right = 1160;
  const gap = 16;
  const w = (right - left - gap * (n - 1)) / n;
  const cardY = 140;
  const cardH = 286;
  const titleChars = Math.max(10, Math.floor((w - 20) / 8.4));
  const detailChars = Math.max(11, Math.floor((w - 18) / 6.0));
  const dur = n * 2.4;

  let css = '';
  let cards = '';
  let arrows = '';
  let highlights = '';
  for (let i = 0; i < n; i++) {
    const s = (i * 100) / n;
    const e = ((i + 1) * 100) / n;
    const kf =
      i === 0
        ? `0%, ${(e - 2).toFixed(1)}% { opacity: 1; } ${e.toFixed(1)}%, 100% { opacity: 0; }`
        : `0%, ${(s + 0.5).toFixed(1)}% { opacity: 0; } ${(s + 1.5).toFixed(1)}%, ${(e - 2).toFixed(1)}% { opacity: 1; } ${e.toFixed(1)}%, 100% { opacity: 0; }`;
    css += `@keyframes f${i} { ${kf} }\n    .f${i} { animation: f${i} ${dur}s linear infinite; }\n    `;

    const x = left + i * (w + gap);
    const cx = x + w / 2;
    const [fill, stroke, dark] = ACCENTS[i % ACCENTS.length];
    const tLines = wrap(f.steps[i].label, titleChars, 2);
    const whatLines = wrap('কী: ' + f.steps[i].what, detailChars, 2);
    const whyLines = wrap('কেন: ' + f.steps[i].why, detailChars, 2);

    cards += `<rect x="${x.toFixed(1)}" y="${cardY}" width="${w.toFixed(1)}" height="${cardH}" rx="14" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>\n`;
    cards += `  <circle cx="${cx.toFixed(1)}" cy="178" r="19" fill="${dark}"/>\n`;
    cards += `  <text x="${cx.toFixed(1)}" y="184" font-size="15" font-weight="700" fill="#ffffff" text-anchor="middle">${i + 1}</text>\n`;
    let y = 222;
    tLines.forEach((ln) => {
      cards += `  <text x="${cx.toFixed(1)}" y="${y}" font-size="13.5" font-weight="700" fill="${dark}" text-anchor="middle">${esc(ln)}</text>\n`;
      y += 19;
    });
    y += 4;
    whatLines.forEach((ln, j) => {
      const label = ln.startsWith('কী: ');
      cards += `  <text x="${cx.toFixed(1)}" y="${y}" font-size="${label ? 11.5 : 11.2}" font-weight="${label ? 700 : 500}" fill="${label ? '#1d4ed8' : '#334155'}" text-anchor="middle">${esc(ln)}</text>\n`;
      y += 17;
    });
    y += 6;
    whyLines.forEach((ln, j) => {
      const label = ln.startsWith('কেন: ');
      cards += `  <text x="${cx.toFixed(1)}" y="${y}" font-size="${label ? 11.5 : 11.2}" font-weight="${label ? 700 : 500}" fill="${label ? '#c2410c' : '#334155'}" text-anchor="middle">${esc(ln)}</text>\n`;
      y += 17;
    });
    highlights += `  <rect class="f${i}" x="${(x - 4).toFixed(1)}" y="${cardY - 4}" width="${(w + 8).toFixed(1)}" height="${cardH + 8}" rx="17" fill="none" stroke="#f59e0b" stroke-width="3.5"/>\n`;

    if (i < n - 1) {
      const ax1 = x + w + 1;
      const ax2 = x + w + gap - 1;
      const ay = cardY + 140;
      arrows += `    <line x1="${ax1.toFixed(1)}" y1="${ay}" x2="${(ax2 - 6).toFixed(1)}" y2="${ay}"/><polygon points="${(ax2 - 8).toFixed(1)},${ay - 5} ${ax2.toFixed(1)},${ay} ${(ax2 - 8).toFixed(1)},${ay + 5}"/>\n`;
    }
  }

  const trackY = 464;
  const cx0 = left + w / 2;
  const cxN = left + (n - 1) * (w + gap) + w / 2;
  const subLines = wrap(f.subtitle, 104, 2);
  const subSvg = subLines
    .map((ln, j) => `<text x="40" y="${74 + j * 21}" font-size="14.5" fill="#475569">${esc(ln)}</text>`)
    .join('\n  ');
  const ruleY = 494;
  const ruleLines = f.notes.flatMap((r) => wrap(r, 110, 2)).slice(0, 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="${FONT}">
  <style>
    ${css.trim()}
  </style>
  <rect width="1200" height="630" fill="#ffffff"/>
  <text x="40" y="42" font-size="24" font-weight="700" fill="#0f172a">${esc(f.title)}</text>
  ${subSvg}

${cards.trim()}

  <g stroke="#94a3b8" stroke-width="2" fill="#94a3b8">
${arrows.trim()}
  </g>

${highlights.trim()}

  <line x1="${cx0.toFixed(1)}" y1="${trackY}" x2="${cxN.toFixed(1)}" y2="${trackY}" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/>
${f.steps
  .map((_, i) => {
    const cx = left + i * (w + gap) + w / 2;
    return `  <circle cx="${cx.toFixed(1)}" cy="${trackY}" r="4.5" fill="#94a3b8"/>`;
  })
  .join('\n')}
  <circle r="8" fill="#1f6feb">
    <animateMotion dur="${dur}s" repeatCount="indefinite" calcMode="linear" path="M${cx0.toFixed(1)},${trackY} L${cxN.toFixed(1)},${trackY}"/>
  </circle>

  <rect x="40" y="${ruleY}" width="1120" height="96" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
${ruleLines
  .map((ln, j) => `  <text x="62" y="${ruleY + 32 + j * 26}" font-size="13.5" fill="#334155">${esc(ln)}</text>`)
  .join('\n')}
  <text x="40" y="616" font-size="11.5" fill="#64748b">ছবিটি নিজে নিজে চলছে। নীল বিন্দু ধাপ ১ থেকে শেষ ধাপে যায়। প্রতিটি কার্ডে আছে কী হচ্ছে ও কেন হচ্ছে।</text>
</svg>
`;
}

let made = 0;
for (const f of FLOWS) {
  fs.writeFileSync(`images/anim-bn-${f.id}.svg`, makeSvg(f));
  made++;
}
console.log(`Generated ${made} Bangla flow SVGs.`);
