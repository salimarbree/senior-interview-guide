// Build the Bangla single-page guide (bn/index.html) with a clean reading UI.
// Source: bn/README.md, bn/01..06 Markdown files, and chapters 07..23 from the English guide.
// Usage: node build-bn.mjs
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

function readCards(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), file), "utf8"));
  } catch {
    return {};
  }
}
const EN_CARDS = readCards("images/section-cards.json");
const BN_CARDS = readCards("images/bn-section-cards.json");
// Bangla cards first, English cards as a fallback. Loaded by the page on demand.
const ALL_BN_CARDS = Object.assign({}, EN_CARDS, BN_CARDS);

function howCardsHtml(card) {
  const items = card.items || [];
  const steps = items
    .map(
      (text, i) =>
        `<article class="how-card how-c${i % 4}"><span class="how-num">${i + 1}</span><p>${escapeHtml(text)}</p></article>`
    )
    .join("");
  const isBn = /[\u0980-\u09FF]/.test((card.label || "") + (card.summary || ""));
  const example = card.example
    ? `<div class="how-example"><span class="how-label how-ex-label">${isBn ? "উদাহরণ" : "Example"}</span><p>${escapeHtml(card.example)}</p></div>`
    : "";
  return `<div class="how-cards"><div class="how-top"><span class="how-label">${escapeHtml(card.label || "ছোট উত্তর")}</span><p>${escapeHtml(card.summary || "")}</p></div>${example}<div class="how-steps">${steps}</div><div class="how-track"><span class="how-dot"></span></div></div>`;
}

const DOCS = [
  ["home", "bn/README.md", "bn"],
  ["01", "bn/01-devops-cicd.md", "bn"],
  ["02", "bn/02-docker.md", "bn"],
  ["03", "bn/03-kubernetes.md", "bn"],
  ["04", "bn/04-redis.md", "bn"],
  ["05", "bn/05-kafka.md", "bn"],
  ["06", "bn/06-extras.md", "bn"],
  ["07", "bn/07-python.md", "bn"],
  ["08", "bn/08-nodejs.md", "bn"],
  ["09", "bn/09-django.md", "bn"],
  ["10", "bn/10-react-nextjs.md", "bn"],
  ["11", "bn/11-databases.md", "bn"],
  ["12", "bn/12-servers-web.md", "bn"],
  ["13", "bn/13-javascript-typescript.md", "bn"],
  ["14", "bn/14-fastapi.md", "bn"],
  ["15", "bn/15-sql-queries.md", "bn"],
  ["16", "bn/16-system-design.md", "bn"],
  ["17", "bn/17-security-auth.md", "bn"],
  ["18", "bn/18-testing-qa.md", "bn"],
  ["19", "bn/19-mongodb-nosql.md", "bn"],
  ["20", "bn/20-graphql.md", "bn"],
  ["21", "bn/21-cloud-aws.md", "bn"],
  ["22", "bn/22-microservices-grpc.md", "bn"],
  ["23", "bn/23-comparisons.md", "bn"],
];

const fileToAnchor = new Map([
  ["README.md", "#ch-home"],
  ["bn/README.md", "#ch-home"],
  ["../README.md", "../index.html"],
  ["01-devops-cicd.md", "#ch-01"],
  ["02-docker.md", "#ch-02"],
  ["03-kubernetes.md", "#ch-03"],
  ["04-redis.md", "#ch-04"],
  ["05-kafka.md", "#ch-05"],
  ["06-extras.md", "#ch-06"],
  ["../01-devops-cicd.md", "#ch-01"],
  ["../02-docker.md", "#ch-02"],
  ["../03-kubernetes.md", "#ch-03"],
  ["../04-redis.md", "#ch-04"],
  ["../05-kafka.md", "#ch-05"],
  ["../06-extras.md", "#ch-06"],
]);

// Chapters 07..23 keep their English text on the Bangla page until they are translated.
for (const [num, file, lang] of DOCS) {
  if (lang !== "en") continue;
  fileToAnchor.set(file, `#ch-${num}`);
  fileToAnchor.set(`../${file}`, `#ch-${num}`);
  fileToAnchor.set(`./${file}`, `#ch-${num}`);
}

function toBn(n) {
  return String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
}

function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stripTags(s) {
  return s.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").trim();
}

const CALLOUTS = [
  {
    re: /<p><strong>কী হচ্ছে:<\/strong>\s*([\s\S]*?)<\/p>/g,
    cls: "what",
    title: "কী হচ্ছে?",
    icon: "⚙️",
  },
  {
    re: /<p><strong>কেন হচ্ছে:<\/strong>\s*([\s\S]*?)<\/p>/g,
    cls: "why",
    title: "কেন হচ্ছে?",
    icon: "💡",
  },
  {
    re: /<p><strong>ছোট উত্তর:<\/strong>\s*([\s\S]*?)<\/p>/g,
    cls: "short",
    title: "ছোট উত্তর",
    icon: "✅",
  },
  {
    re: /<p><strong>ইন্টারভিউ টিপ:<\/strong>\s*([\s\S]*?)<\/p>/g,
    cls: "tip",
    title: "ইন্টারভিউ টিপ",
    icon: "🎯",
  },
  {
    re: /<p><strong>নিয়ম:<\/strong>\s*([\s\S]*?)<\/p>/g,
    cls: "tip",
    title: "নিয়ম",
    icon: "📌",
  },
  {
    re: /<p><strong>সিনিয়র উত্তর:<\/strong>\s*([\s\S]*?)<\/p>/g,
    cls: "tip",
    title: "সিনিয়র উত্তর",
    icon: "🎯",
  },
];

function enhanceHtml(html, isHome) {
  // Callout boxes for "কী হচ্ছে / কেন হচ্ছে / ছোট উত্তর / টিপ".
  if (!isHome) {
    for (const c of CALLOUTS) {
      html = html.replace(
        c.re,
        `<div class="callout ${c.cls}"><div class="callout-title"><span class="callout-icon">${c.icon}</span>${c.title}</div><p>$1</p></div>`
      );
    }
  }

  // Wrap images in readable figures. Animated SVGs get a "চলমান ফ্লো" badge.
  html = html.replace(/<p><img src="([^"]+)" alt="([^"]*)"\s*\/?><\/p>/g, (all, src, alt) => {
    const isAnim = /anim-|\.gif$/i.test(src);
    const base = (src.match(/([^/]+)\.svg$/i) || [])[1];
    const card = BN_CARDS[base] || EN_CARDS[base];
    if (card) {
      return `<div class="anim-box"><button type="button" class="anim-toggle" aria-expanded="false"><span class="anim-caret">▶</span> অ্যানিমেশন দেখুন — কীভাবে কাজ করে</button><div class="anim-wrap" hidden><div class="how-cards" data-card="${base}"></div></div></div>`;
    }
    if (isAnim) {
      return `<div class="anim-box"><button type="button" class="anim-toggle" aria-expanded="false"><span class="anim-caret">▶</span> অ্যানিমেশন দেখুন — কীভাবে কাজ করে</button><div class="anim-wrap" hidden><figure class="flow"><span class="flow-badge">▶ চলমান ফ্লো</span><img src="${src}" alt="${alt}" loading="lazy"><figcaption>${alt}</figcaption></figure></div></div>`;
    }
    return `<figure class="figure"><img src="${src}" alt="${alt}" loading="lazy"><figcaption>${alt}</figcaption></figure>`;
  });

  return html;
}

function build() {
  const nav = [];
  const sections = [];
  let questionCount = 0;

  // Count question headings first, so the home hero shows the real total.
  for (const [num, file, lang] of DOCS) {
    if (num === "home") continue;
    const mdText = fs.readFileSync(path.join(process.cwd(), file), "utf8");
    for (const line of mdText.split("\n")) {
      const m = line.match(/^##\s+(.+?)\s*$/);
      if (!m) continue;
      const ok = lang === "bn"
        ? /^(প্রশ্ন|অতিরিক্ত প্রশ্ন|Scenario|সহজ উদাহরণ)/.test(m[1])
        : /^(Q\d+\.|Extra question|Easy example|Scenario|Quick revision)/.test(m[1]);
      if (ok) questionCount++;
    }
  }

  for (const [num, file, lang] of DOCS) {
    let md = fs.readFileSync(path.join(process.cwd(), file), "utf8");
    const isHome = num === "home";
    const isEnglish = lang === "en";

    if (isEnglish) {
      // Images live in ../images from the bn/ page.
      md = md
        .replace(/\]\(images\//g, "](../images/")
        .replace(/src="images\//g, 'src="../images/')
        .replace(/href="images\//g, 'href="../images/');
    }

    const headings = [];
    for (const line of md.split("\n")) {
      const m = line.match(/^##\s+(.+?)\s*$/);
      if (m) headings.push(m[1]);
    }

    let html = marked.parse(md, { gfm: true, breaks: false });

    if (isHome) {
      html = html.replace(/<h1>[\s\S]*?<\/h1>\s*/, "");
    }

    if (isEnglish) {
      html = html.replace(/<\/h1>/, `</h1>\n<div class="en-note">এই অধ্যায়ের মূল লেখা এই মুহূর্তে ইংরেজিতে আছে। পুরো অধ্যায়, অ্যানিমেশন ও সব প্রশ্ন এখানেই পড়া যাবে; বাংলা অনুবাদ পরে যোগ হবে।</div>`);
    }

    html = html.replace(/href="([^"]+)"/g, (all, href) => {
      const mapped = fileToAnchor.get(href);
      return mapped ? `href="${mapped}"` : all;
    });

    let h = 0;
    html = html.replace(/<h2>(.*?)<\/h2>/g, (all, inner) => {
      const id = `ch-${num}-q${++h}`;
      const text = stripTags(inner);
      return `<h2 id="${id}">${inner} <a class="anchor" href="#${id}" aria-label="এই অংশের লিংক">#</a></h2>`;
    });

    html = enhanceHtml(html, isHome);

    if (isHome) {
      const hero = `
<div class="hero">
  <span class="hero-chip">বাংলা শেখার গাইড</span>
  <h1>সিনিয়র ডেভেলপার ইন্টারভিউ গাইড</h1>
  <p class="hero-sub">২৩টি অধ্যায়ের প্রশ্নোত্তর, ধাপে ধাপে উদাহরণ আর চলমান অ্যানিমেশন। সব ২৩টি অধ্যায় সম্পূর্ণ বাংলায়।</p>
  <div class="hero-stats">
    <div><b>${toBn(DOCS.length - 1)}</b><span>অধ্যায়</span></div>
    <div><b>${toBn(questionCount)}+</b><span>প্রশ্ন ও উত্তর</span></div>
  </div>
  <div class="hero-actions">
    <a class="btn primary" href="#ch-01">পড়া শুরু করুন →</a>
    <a class="btn ghost" href="../index.html">English Guide</a>
  </div>
  <div class="home-demo" id="home-demo" aria-label="গাইড কীভাবে কাজ করে">
    <div class="demo-head"><span class="demo-title">গাইড কীভাবে কাজ করে</span><button type="button" class="demo-toggle" aria-pressed="false">থামান</button></div>
    <div class="demo-steps">
      <button type="button" class="demo-card how-c0"><span class="demo-num">১</span><b>প্রশ্ন পড়ুন</b><span class="demo-text">উত্তরটা আগে নিজে জোরে বলুন।</span></button>
      <button type="button" class="demo-card how-c1"><span class="demo-num">২</span><b>ছোট উত্তর মেলান</b><span class="demo-text">নিজের উত্তর আর ছোট উত্তর মিলিয়ে দেখুন।</span></button>
      <button type="button" class="demo-card how-c2"><span class="demo-num">৩</span><b>সহজ উদাহরণ দেখুন</b><span class="demo-text">ছোট একটা বাস্তব উদাহরণ ধাপে ধাপে দেখুন।</span></button>
      <button type="button" class="demo-card how-c3"><span class="demo-num">৪</span><b>অ্যানিমেশন দেখুন</b><span class="demo-text">অ্যানিমেশন বোতাম চেপে ধাপে ধাপে চলন দেখুন।</span></button>
      <button type="button" class="demo-card how-c0"><span class="demo-num">৫</span><b>আরও গভীরে যান</b><span class="demo-text">Deep dive আর scenario প্রশ্ন পড়ুন।</span></button>
    </div>
    <div class="demo-track"><span class="demo-dot"></span></div>
  </div>
</div>`;
      html = hero + html;
    }

    const titleMatch = md.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : file;
    const navTitle = isEnglish ? title + " (English)" : title;

    nav.push({
      num,
      title: navTitle,
      items: headings.map((text, i) => ({ id: `ch-${num}-q${i + 1}`, text })),
    });

    sections.push(
      `<section class="chapter" id="ch-${num}" data-title="${escapeHtml(title)}">\n${html}\n</section>`
    );
  }

  // Card data lives in one JS file that the page loads only when needed.
  fs.writeFileSync(
    path.join(process.cwd(), "images/cards-bn.js"),
    "window.__CARDS_BN = " + JSON.stringify(ALL_BN_CARDS) + ";\n",
    "utf8"
  );

  const navHtml = nav
    .map((ch) => {
      const sub = ch.items.length
        ? `<ul class="subnav">${ch.items
            .map(
              (it) =>
                `<li><a href="#${it.id}" data-search="${escapeHtml(it.text.toLowerCase())}">${escapeHtml(it.text)}</a></li>`
            )
            .join("")}</ul>`
        : "";
      return `<li class="nav-chapter" data-chapter="${ch.num}">
  <div class="nav-row">
    <a class="nav-title" href="#ch-${ch.num}">${escapeHtml(ch.title)}</a>
    ${sub ? `<button class="nav-expand" type="button" aria-expanded="false" aria-label="প্রশ্ন দেখুন">▸</button>` : ""}
  </div>
  ${sub}
</li>`;
    })
    .join("\n");

  const out = `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>সিনিয়র ডেভেলপার ইন্টারভিউ গাইড (বাংলা)</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<noscript><link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"></noscript>
<style>
:root {
  --base: 18px;
  --font-bn: 'Hind Siliguri', 'Noto Sans Bengali', 'Nirmala UI', 'Bangla Sangam MN', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --bg: #f7f5f0;
  --surface: #ffffff;
  --surface-2: #f1efe9;
  --border: #e3ded4;
  --text: #1c2430;
  --muted: #5f6b7c;
  --accent: #0f766e;
  --accent-2: #0d9488;
  --accent-soft: #e6f4f1;
  --ink-code: #0f172a;
  --inline-bg: #eef0f4;
  --shadow: 0 1px 2px rgba(15,23,42,.05), 0 10px 28px rgba(15,23,42,.06);
  --what-bg: #eff6ff; --what-bd: #bfdbfe; --what-fg: #1d4ed8;
  --why-bg: #fff7ed; --why-bd: #fed7aa; --why-fg: #c2410c;
  --short-bg: #ecfdf5; --short-bd: #a7f3d0; --short-fg: #047857;
  --tip-bg: #f5f3ff; --tip-bd: #ddd6fe; --tip-fg: #6d28d9;
}
html[data-theme="dark"] {
  --bg: #0d131b;
  --surface: #141c27;
  --surface-2: #1a2432;
  --border: #273449;
  --text: #e7ecf3;
  --muted: #9aa7ba;
  --accent: #5eead4;
  --accent-2: #2dd4bf;
  --accent-soft: #10322f;
  --inline-bg: #222d3e;
  --shadow: 0 1px 2px rgba(0,0,0,.4), 0 10px 28px rgba(0,0,0,.35);
  --what-bg: #122036; --what-bd: #1e3a66; --what-fg: #93c5fd;
  --why-bg: #2e1f0e; --why-bd: #5b3a16; --why-fg: #fdba74;
  --short-bg: #0e2a1f; --short-bd: #1c513a; --short-fg: #6ee7b7;
  --tip-bg: #221a3a; --tip-bd: #41326e; --tip-fg: #c4b5fd;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 86px; }
body {
  margin: 0;
  font-family: var(--font-bn);
  font-size: var(--base);
  line-height: 1.95;
  color: var(--text);
  background: var(--bg);
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }

/* Reading progress */
#progress { position: fixed; top: 0; left: 0; height: 3px; width: 0; background: linear-gradient(90deg, #0d9488, #2563eb); z-index: 100; }

/* Top bar */
header.topbar {
  position: fixed; inset: 0 0 auto 0; height: 64px; z-index: 60;
  display: flex; align-items: center; gap: 10px;
  padding: 0 16px;
  background: color-mix(in srgb, var(--surface) 88%, transparent);
  border-bottom: 1px solid var(--border);
  backdrop-filter: blur(12px);
}
.brand { display: inline-flex; align-items: center; gap: 9px; font-weight: 700; font-size: 17px; color: var(--text); white-space: nowrap; }
.brand:hover { text-decoration: none; }
.brand .logo { width: 30px; height: 30px; border-radius: 9px; background: linear-gradient(135deg, #0f766e, #2563eb); color: #fff; display: grid; place-items: center; font-size: 16px; }
.brand .tag { font-size: 11.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); }
.spacer { flex: 1; }
.search-wrap { position: relative; }
.search-wrap svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 16px; height: 16px; opacity: .55; }
#search {
  width: 250px; max-width: 34vw; height: 38px; padding: 0 12px 0 34px;
  border: 1px solid var(--border); border-radius: 999px;
  background: var(--surface-2); color: var(--text);
  font-family: var(--font-bn); font-size: 14.5px; outline: none;
}
#search:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent); }
.top-btn {
  height: 38px; min-width: 38px; padding: 0 11px; border-radius: 10px;
  border: 1px solid var(--border); background: var(--surface); color: var(--text);
  font-family: var(--font-bn); font-size: 14px; font-weight: 600;
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  cursor: pointer; white-space: nowrap;
}
.top-btn:hover { background: var(--surface-2); }
.top-btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
html[data-theme="dark"] .top-btn.primary { color: #06211f; }
.font-group { display: inline-flex; border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
.font-group button { border: 0; background: var(--surface); color: var(--text); height: 38px; width: 36px; cursor: pointer; font-family: var(--font-bn); font-size: 15px; font-weight: 700; }
.font-group button:hover { background: var(--surface-2); }
#menu-toggle { display: none; }

/* Layout */
.layout { display: flex; padding-top: 64px; }
nav.sidebar {
  position: fixed; top: 64px; bottom: 0; left: 0; width: 310px; overflow-y: auto;
  background: var(--surface); border-right: 1px solid var(--border);
  padding: 18px 12px 48px;
  scrollbar-width: thin;
}
nav.sidebar .nav-chapter { list-style: none; margin: 0 0 6px; }
nav.sidebar ul { list-style: none; margin: 0; padding: 0; }
nav.sidebar .nav-title {
  display: block; padding: 9px 12px; border-radius: 10px; color: var(--text);
  font-weight: 700; font-size: 15px; line-height: 1.45;
}
nav.sidebar .nav-title:hover { background: var(--surface-2); text-decoration: none; }
nav.sidebar .nav-chapter.active > .nav-title { background: var(--accent-soft); color: var(--accent); }
nav.sidebar .subnav { margin: 4px 0 12px 14px; border-left: 2px solid var(--border); padding-left: 10px; }
nav.sidebar .subnav a {
  display: block; padding: 5px 8px; border-radius: 8px; color: var(--muted);
  font-size: 13.5px; line-height: 1.5;
}
nav.sidebar .subnav a:hover { background: var(--surface-2); color: var(--text); text-decoration: none; }
nav.sidebar .no-results { display: none; padding: 12px; color: var(--muted); font-size: 14px; }

main { margin-left: 310px; flex: 1; min-width: 0; padding: 34px 40px 100px; }
.chapter { max-width: 880px; margin: 0 auto; }
.chapter + .chapter { margin-top: 72px; }
h1 { font-size: 34px; line-height: 1.35; margin: 0 0 18px; letter-spacing: -.2px; }
h2 {
  font-size: 23px; line-height: 1.5; margin: 46px 0 14px;
  padding: 14px 18px; border-radius: 14px;
  background: var(--surface); border: 1px solid var(--border);
  border-left: 5px solid var(--accent);
  box-shadow: 0 1px 2px rgba(15,23,42,.04);
  scroll-margin-top: 86px;
}
h3 { font-size: 19px; margin: 26px 0 10px; line-height: 1.55; }
p { margin: 12px 0; }
ul, ol { padding-left: 28px; margin: 12px 0; }
li { margin: 7px 0; }
li::marker { color: var(--accent); font-weight: 600; }
hr { border: 0; border-top: 1px dashed var(--border); margin: 32px 0; }
strong { font-weight: 700; }
blockquote {
  margin: 18px 0; padding: 14px 18px; border-radius: 12px;
  border: 1px solid var(--short-bd); border-left: 5px solid var(--accent);
  background: var(--short-bg); color: var(--text);
}
blockquote p { margin: 4px 0; }
code {
  font-family: var(--font-mono); font-size: .86em;
  background: var(--inline-bg); padding: 2px 6px; border-radius: 6px;
  word-break: break-word;
}
pre {
  background: var(--ink-code); color: #e2e8f0;
  padding: 16px 18px; border-radius: 14px; overflow-x: auto;
  font-size: 14px; line-height: 1.7;
  border: 1px solid rgba(148,163,184,.18);
  box-shadow: var(--shadow);
}
pre code { background: none; color: inherit; padding: 0; font-size: inherit; word-break: normal; }
table {
  border-collapse: separate; border-spacing: 0; width: 100%; margin: 18px 0;
  font-size: 15.5px; line-height: 1.7;
  display: block; overflow-x: auto;
  background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
}
th, td { padding: 11px 14px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--border); }
th { background: var(--surface-2); font-weight: 700; white-space: nowrap; }
tr:last-child td { border-bottom: 0; }
.anchor { opacity: 0; margin-left: 8px; font-weight: 500; color: var(--muted); font-size: .8em; }
h2:hover .anchor { opacity: 1; }
mark { background: #fde68a; color: #1f2937; padding: 0 3px; border-radius: 4px; }

/* Hero */
.hero {
  margin: 6px 0 28px; padding: 34px 32px 30px; border-radius: 22px;
  background:
    radial-gradient(900px 300px at 100% -10%, rgba(37,99,235,.16), transparent 60%),
    radial-gradient(700px 300px at 0% 110%, rgba(13,148,136,.18), transparent 60%),
    var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
}
.hero-chip { display: inline-block; font-size: 13px; font-weight: 700; color: var(--accent); background: var(--accent-soft); padding: 4px 12px; border-radius: 999px; }
.hero h1 { font-size: 36px; line-height: 1.35; margin: 14px 0 8px; }
.hero-sub { color: var(--muted); font-size: 17px; max-width: 700px; margin: 0 0 18px; }
.hero-stats { display: flex; gap: 26px; flex-wrap: wrap; margin: 18px 0 22px; }
.hero-stats div { display: flex; flex-direction: column; line-height: 1.35; }
.hero-stats b { font-size: 26px; color: var(--accent); }
.hero-stats span { font-size: 13.5px; color: var(--muted); }
.hero-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.btn { display: inline-flex; align-items: center; height: 42px; padding: 0 18px; border-radius: 12px; font-weight: 700; font-size: 15px; border: 1px solid var(--border); color: var(--text); background: var(--surface); }
.btn:hover { text-decoration: none; background: var(--surface-2); }
.btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.hero-actions .btn.ghost { background: transparent; }

/* Figures and animations */
/* Home page demo animation */
.home-demo { margin-top: 22px; max-width: 880px; padding: 16px; border: 1px solid #e2e8f0; border-radius: 16px; background: #fff; color: #0f172a; }
.demo-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.demo-title { font-family: Arial, Helvetica, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: #0f766e; }
.demo-toggle { border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; border-radius: 8px; padding: 4px 10px; font: inherit; font-size: 12.5px; cursor: pointer; }
.demo-toggle:hover { background: #eef2f8; }
.demo-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
.demo-card { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; text-align: left; border: 1.5px solid var(--hc-border); background: var(--hc-bg); border-radius: 12px; padding: 12px; color: #0f172a; font: inherit; cursor: pointer; transition: box-shadow .25s ease, transform .25s ease; }
.demo-card:hover { transform: translateY(-2px); }
.demo-card b { font-size: 14px; line-height: 1.35; }
.demo-card .demo-text { font-size: 12.5px; line-height: 1.5; color: #334155; }
.demo-num { display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--hc-accent); color: #fff; font-family: Arial, Helvetica, sans-serif; font-weight: 700; font-size: 13px; }
.demo-card.is-active { box-shadow: 0 0 0 3px #f59e0b; transform: translateY(-2px); }
.demo-track { position: relative; height: 6px; background: #e2e8f0; border-radius: 999px; margin-top: 14px; }
.demo-dot { position: absolute; top: -5px; left: 12px; width: 16px; height: 16px; border-radius: 50%; background: #0f766e; transition: left .5s ease; }
/* How-it-works card panel */
.how-cards { background: #fff; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px; }
.how-top { background: #eff6ff; border: 1.5px solid #2563eb; border-radius: 12px; padding: 12px 16px; margin-bottom: 14px; }
.how-label { display: block; font-family: Arial, Helvetica, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: .04em; color: #2563eb; text-transform: uppercase; margin-bottom: 5px; }
.how-example { background: #fffbeb; border: 1.5px solid #f59e0b; border-radius: 12px; padding: 12px 16px; margin-bottom: 14px; }
.how-ex-label { color: #b45309; }
.how-example p { margin: 0; font-size: 0.95em; line-height: 1.65; color: #0f172a; }
.how-top p { margin: 0; font-size: 0.92em; line-height: 1.65; color: #0f172a; }
.how-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
.how-card { border: 1.5px solid var(--hc-border); background: var(--hc-bg); border-radius: 12px; padding: 14px; min-height: 150px; transition: box-shadow .25s ease, transform .25s ease; }
.how-card.is-active { box-shadow: 0 0 0 3px #f59e0b; transform: translateY(-2px); }
.how-num { display: inline-grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--hc-accent); color: #fff; font-family: Arial, Helvetica, sans-serif; font-weight: 700; font-size: 14px; margin-bottom: 10px; }
.how-card p { margin: 0; font-size: 0.85em; line-height: 1.6; color: #1e293b; }
.how-c0 { --hc-bg: #eff6ff; --hc-border: #93c5fd; --hc-accent: #2563eb; }
.how-c1 { --hc-bg: #f5f3ff; --hc-border: #c4b5fd; --hc-accent: #7c3aed; }
.how-c2 { --hc-bg: #fff7ed; --hc-border: #fdba74; --hc-accent: #ea580c; }
.how-c3 { --hc-bg: #ecfdf5; --hc-border: #86efac; --hc-accent: #16a34a; }
.how-track { position: relative; height: 6px; background: #e2e8f0; border-radius: 999px; margin-top: 18px; }
.how-dot { position: absolute; top: -5px; left: 12px; width: 16px; height: 16px; border-radius: 50%; background: #2563eb; transition: left .6s ease; }
@media (max-width: 640px) { .how-steps { grid-template-columns: 1fr; } }

/* Animation button */
.anim-box { margin: 18px 0; }
.anim-toggle {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 16px; border: 1px solid var(--accent); border-radius: 10px;
  background: var(--surface); color: var(--accent);
  font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
  box-shadow: 0 1px 2px rgba(15,23,42,.04);
}
.anim-toggle:hover, .anim-box.open .anim-toggle { background: var(--accent); color: #fff; }
.anim-wrap { margin-top: 12px; }
.anim-wrap figure { margin: 0; }

/* English chapter note, last-read marker, resume bar */
.en-note { margin: 14px 0 22px; padding: 12px 16px; border: 1px solid #f59e0b; border-left: 4px solid #f59e0b; border-radius: 10px; background: #fffbeb; color: #78350f; font-size: 14.5px; line-height: 1.65; }
html[data-theme="dark"] .en-note { background: #2a2413; color: #fde68a; border-color: #b45309; }
nav.sidebar .subnav a.last-read { box-shadow: inset 3px 0 0 var(--accent); font-weight: 700; }
.resume-note { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 60; display: none; align-items: center; gap: 10px; max-width: calc(100vw - 32px); padding: 10px 14px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); box-shadow: 0 8px 24px rgba(0,0,0,.2); font-size: 14px; }
.resume-note.show { display: flex; }
.resume-note button { border: 0; background: var(--accent); color: #fff; border-radius: 7px; padding: 5px 10px; cursor: pointer; font: inherit; font-weight: 600; }
.resume-note .close { background: transparent; color: var(--muted); padding: 4px 6px; }

figure { margin: 20px 0; }
.figure img, .flow img {
  display: block; width: 100%; height: auto;
  border-radius: 14px; border: 1px solid var(--border); background: #fff;
}
.figure figcaption, .flow figcaption {
  margin-top: 8px; font-size: 13.5px; color: var(--muted); line-height: 1.6;
}
.flow {
  position: relative; padding: 12px; border-radius: 18px;
  background: #fff; border: 1px solid var(--border); box-shadow: var(--shadow);
}
.flow img { border: 0; border-radius: 10px; }
.flow .flow-badge {
  position: absolute; top: 22px; left: 24px; z-index: 2;
  display: inline-flex; align-items: center; gap: 5px;
  background: #0f766e; color: #fff; font-size: 12px; font-weight: 700;
  padding: 4px 11px; border-radius: 999px; box-shadow: 0 4px 14px rgba(15,118,110,.25);
}
.flow figcaption { padding: 2px 6px 4px; }
html[data-theme="dark"] .flow, html[data-theme="dark"] .figure img { background: #fff; }

/* Callouts: what / why / short / tip */
.callout {
  margin: 16px 0; padding: 14px 18px 12px; border-radius: 14px;
  border: 1px solid var(--border); border-left-width: 5px; border-left-style: solid;
  line-height: 1.85;
}
.callout p { margin: 4px 0; }
.callout-title { display: flex; align-items: center; gap: 7px; font-weight: 700; font-size: 14.5px; margin-bottom: 2px; }
.callout-icon { font-size: 15px; }
.callout.what { background: var(--what-bg); border-color: var(--what-bd); border-left-color: var(--what-fg); }
.callout.what .callout-title { color: var(--what-fg); }
.callout.why { background: var(--why-bg); border-color: var(--why-bd); border-left-color: var(--why-fg); }
.callout.why .callout-title { color: var(--why-fg); }
.callout.short { background: var(--short-bg); border-color: var(--short-bd); border-left-color: var(--short-fg); }
.callout.short .callout-title { color: var(--short-fg); }
.callout.tip { background: var(--tip-bg); border-color: var(--tip-bd); border-left-color: var(--tip-fg); }
.callout.tip .callout-title { color: var(--tip-fg); }

.footer-note { margin-top: 70px; padding-top: 18px; border-top: 1px solid var(--border); color: var(--muted); font-size: 14px; }

/* Back to top */
#to-top {
  position: fixed; right: 22px; bottom: 22px; z-index: 55;
  width: 44px; height: 44px; border-radius: 50%;
  border: 1px solid var(--border); background: var(--surface); color: var(--text);
  box-shadow: var(--shadow); cursor: pointer; font-size: 18px;
  opacity: 0; pointer-events: none; transform: translateY(8px); transition: .2s ease;
}
#to-top.show { opacity: 1; pointer-events: auto; transform: translateY(0); }

/* Click-to-open chapters navigation */
#menu-toggle { display: inline-flex; }
.layout { display: block; }
nav.sidebar { transform: translateX(-105%); transition: transform .22s ease; width: 340px; max-width: 86vw; z-index: 70; box-shadow: 0 18px 50px rgba(0,0,0,.22); }
body.nav-open nav.sidebar { transform: translateX(0); }
.backdrop { position: fixed; inset: 64px 0 0 0; background: rgba(15,23,42,.45); z-index: 65; opacity: 0; pointer-events: none; transition: opacity .2s; }
body.nav-open .backdrop { opacity: 1; pointer-events: auto; }
main { margin: 0 auto !important; padding: 34px 40px 100px; max-width: 1060px; }
.nav-row { display: flex; align-items: center; gap: 4px; }
.nav-row .nav-title { flex: 1; min-width: 0; }
.nav-expand { flex: none; width: 30px; height: 30px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--muted); cursor: pointer; font-size: 13px; line-height: 1; }
.nav-expand:hover { background: var(--surface-2); color: var(--text); }
nav.sidebar .subnav { display: none; }
nav.sidebar .nav-chapter.open > .subnav { display: block; }

/* Desktop: keep the chapter sidebar visible all the time. */
@media (min-width: 981px) {
  #menu-toggle { display: none; }
  nav.sidebar { transform: none; box-shadow: none; }
  .backdrop { display: none; }
  main { margin-left: 340px !important; margin-right: auto !important; }
}

/* Mobile */
@media (max-width: 980px) {
  #menu-toggle { display: inline-flex; }
  .brand .tag, .brand .name-long { display: none; }
  nav.sidebar {
    transform: translateX(-105%); transition: transform .22s ease;
    width: 86vw; max-width: 330px; z-index: 70; box-shadow: 0 18px 50px rgba(0,0,0,.22);
  }
  body.nav-open nav.sidebar { transform: translateX(0); }
  .backdrop { position: fixed; inset: 0; background: rgba(15,23,42,.45); z-index: 65; opacity: 0; pointer-events: none; transition: opacity .2s; }
  body.nav-open .backdrop { opacity: 1; pointer-events: auto; }
  main { margin-left: 0; padding: 22px 18px 90px; }
  .hero { padding: 24px 20px; border-radius: 18px; }
  .hero h1 { font-size: 28px; }
  .hero-sub { font-size: 16px; }
  h2 { font-size: 20.5px; padding: 12px 14px; }
  #search { width: 150px; }
  .top-btn .hide-sm { display: none; }
  .font-group { display: none; }
  .chapter + .chapter { margin-top: 52px; }
}

/* Print */
@media print {
  @page { margin: 14mm 13mm; }
  body { background: #fff; color: #000; font-size: 11.5pt; line-height: 1.7; }
  #progress, header.topbar, nav.sidebar, .anchor, .footer-note, #to-top, .backdrop, .hero-actions, .home-demo { display: none !important; }
  .layout { display: block; padding-top: 0; }
  main { margin: 0; padding: 0; max-width: none; }
  .chapter { max-width: none; break-before: page; }
  .chapter#ch-home { break-before: auto; }
  .hero { box-shadow: none; border: 1px solid #ccc; break-inside: avoid; }
  h2 { box-shadow: none; break-after: avoid; }
  pre { white-space: pre-wrap; word-break: break-word; box-shadow: none; break-inside: avoid; }
  table, figure, .callout, tr, img { break-inside: avoid; }
  a { color: #000; text-decoration: none; }
}
</style>
</head>
<body>
<div id="progress"></div>
<header class="topbar">
  <button id="menu-toggle" class="top-btn" aria-label="অধ্যায় মেনু খুলুন" aria-expanded="false">☰ <span class="hide-sm">অধ্যায়</span></button>
  <a class="brand" href="#ch-home">
    <span class="logo">ব</span>
    <span><span class="name-long">সিনিয়র ডেভেলপার গাইড</span><span class="tag">বাংলা</span></span>
  </a>
  <span class="spacer"></span>
  <div class="search-wrap">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input id="search" type="search" placeholder="প্রশ্ন খুঁজুন... ( / )" aria-label="প্রশ্ন খুঁজুন">
  </div>
  <div class="font-group" aria-label="লেখার আকার">
    <button id="font-dec" title="ছোট হরফ">অ−</button>
    <button id="font-inc" title="বড় হরফ">অ+</button>
  </div>
  <button id="theme-btn" class="top-btn" title="হালকা / গাঢ় মোড" aria-label="থিম বদলান">🌙</button>
  <button id="print-btn" class="top-btn primary" title="প্রিন্ট বা PDF">🖨<span class="hide-sm">PDF</span></button>
  <a class="top-btn" id="lang-switch" data-base="../index.html" href="../index.html" title="English version">EN</a>
</header>
<div class="backdrop" id="backdrop"></div>
<div class="layout">
  <nav class="sidebar" aria-label="অধ্যায়">
    <ul>
      ${navHtml}
    </ul>
    <div class="no-results" id="no-results">কোনো মিল পাওয়া যায়নি।</div>
  </nav>
  <main>
    ${sections.join("\n")}
    <div class="footer-note">
      টিপ: উপরের <strong>PDF</strong> বোতাম (বা Ctrl/Cmd+P) দিয়ে পুরো বাংলা গাইড সেভ করুন।
      ইংরেজি গাইড: <a href="../index.html">index.html</a>।
      ডায়াগ্রাম: <code>../images/</code>।
    </div>
  </main>
</div>
<button id="to-top" aria-label="উপরে যান">↑</button>
<div class="resume-note" id="resume-note" role="status"></div>
<script>
(function () {
  var body = document.body;
  var root = document.documentElement;
  var search = document.getElementById("search");
  var chapters = Array.prototype.slice.call(document.querySelectorAll(".nav-chapter"));
  var noResults = document.getElementById("no-results");

  // Lazy-load the animation card data so the page stays small and fast.
  var CARD_URL = "../images/cards-bn.js";
  var cardData = null;
  var cardLoading = false;
  var cardQueue = [];
  function loadCardData(cb) {
    if (cardData) { if (cb) cb(); return; }
    if (cb) cardQueue.push(cb);
    if (cardLoading) return;
    cardLoading = true;
    function done() {
      cardData = window.__CARDS_BN || {};
      cardLoading = false;
      fillCardSlots();
      var q = cardQueue; cardQueue = [];
      q.forEach(function (fn) { fn(); });
    }
    var s = document.createElement("script");
    s.src = CARD_URL;
    s.onload = done;
    s.onerror = done;
    document.head.appendChild(s);
  }
  function escHtml(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fillCardSlots() {
    if (!cardData) return;
    document.querySelectorAll(".how-cards[data-card]").forEach(function (slot) {
      if (slot.getAttribute("data-done")) return;
      var card = cardData[slot.getAttribute("data-card")];
      if (!card) { slot.setAttribute("data-done", "1"); return; }
      var items = card.items || [];
      var steps = items.map(function (text, i) {
        return '<article class="how-card how-c' + (i % 4) + '"><span class="how-num">' + (i + 1) + '</span><p>' + escHtml(text) + '</p></article>';
      }).join("");
      var isBn = /[\u0980-\u09FF]/.test((card.label || "") + (card.summary || ""));
      var example = card.example
        ? '<div class="how-example"><span class="how-label how-ex-label">' + (isBn ? "উদাহরণ" : "Example") + '</span><p>' + escHtml(card.example) + '</p></div>'
        : "";
      slot.innerHTML = '<div class="how-top"><span class="how-label">' + escHtml(card.label || "ছোট উত্তর") + '</span><p>' + escHtml(card.summary || "") + '</p></div>' + example + '<div class="how-steps">' + steps + '</div><div class="how-track"><span class="how-dot"></span></div>';
      slot.setAttribute("data-done", "1");
    });
  }

  // Theme
  var saved = localStorage.getItem("bn-theme");
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  var theme = saved || (prefersDark ? "dark" : "light");
  var themeBtn = document.getElementById("theme-btn");
  function setTheme(t) {
    theme = t;
    root.setAttribute("data-theme", t);
    themeBtn.textContent = t === "dark" ? "☀️" : "🌙";
    localStorage.setItem("bn-theme", t);
  }
  setTheme(theme);
  themeBtn.addEventListener("click", function () { setTheme(theme === "dark" ? "light" : "dark"); });

  // Font size
  var size = parseInt(localStorage.getItem("bn-size") || "18", 10);
  function setSize(v) {
    size = Math.max(15, Math.min(23, v));
    root.style.setProperty("--base", size + "px");
    localStorage.setItem("bn-size", String(size));
  }
  setSize(size);
  document.getElementById("font-inc").addEventListener("click", function () { setSize(size + 1); });
  document.getElementById("font-dec").addEventListener("click", function () { setSize(size - 1); });

  // Click-to-open chapters menu
  var menu = document.getElementById("menu-toggle");
  var backdrop = document.getElementById("backdrop");
  function closeNav() {
    body.classList.remove("nav-open");
    menu.setAttribute("aria-expanded", "false");
  }
  menu.addEventListener("click", function () {
    var open = body.classList.toggle("nav-open");
    menu.setAttribute("aria-expanded", open ? "true" : "false");
  });
  backdrop.addEventListener("click", closeNav);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeNav();
  });
  // On phones the menu closes after a tap. On desktop the sidebar stays open.
  document.querySelectorAll("nav.sidebar .subnav a, nav.sidebar .nav-title").forEach(function (a) {
    a.addEventListener("click", function () {
      if (window.matchMedia("(max-width: 980px)").matches) closeNav();
    });
  });
  // Expand or collapse the question list of a chapter.
  function setChapterOpen(ch, open) {
    ch.classList.toggle("open", open);
    var btn = ch.querySelector(".nav-expand");
    if (btn) {
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "▾" : "▸";
    }
  }
  chapters.forEach(function (ch) {
    var btn = ch.querySelector(".nav-expand");
    if (!btn) return;
    btn.addEventListener("click", function () {
      setChapterOpen(ch, !ch.classList.contains("open"));
    });
  });

  // Print (load the card data first so the PDF has all cards)
  document.getElementById("print-btn").addEventListener("click", function () {
    loadCardData(function () { fillCardSlots(); window.print(); });
  });
  window.addEventListener("beforeprint", fillCardSlots);
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "p" || e.key === "P")) {
      e.preventDefault();
      loadCardData(function () { fillCardSlots(); window.print(); });
    }
  });

  // Search
  function applySearch() {
    var q = (search.value || "").trim().toLowerCase();
    var shown = 0;
    chapters.forEach(function (ch) {
      var title = ch.querySelector(".nav-title");
      var titleText = (title.textContent || "").toLowerCase();
      var titleMatch = q === "" || titleText.indexOf(q) !== -1;
      var items = Array.prototype.slice.call(ch.querySelectorAll(".subnav li"));
      var anyItem = false;
      items.forEach(function (li) {
        var a = li.querySelector("a");
        var text = a ? (a.getAttribute("data-search") || "") : "";
        var match = q === "" || titleMatch || text.indexOf(q) !== -1;
        li.style.display = match ? "" : "none";
        if (match && q !== "") anyItem = true;
      });
      var showChapter = q === "" || titleMatch || (items.length > 0 && anyItem);
      ch.style.display = showChapter ? "" : "none";
      setChapterOpen(ch, q !== "" && showChapter);
      if (showChapter) shown++;
    });
    noResults.style.display = shown === 0 ? "block" : "none";
  }
  search.addEventListener("input", applySearch);
  search.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      var first = document.querySelector("nav.sidebar .nav-chapter:not([style*='display: none']) .subnav li:not([style*='display: none']) a")
        || document.querySelector("nav.sidebar .nav-chapter:not([style*='display: none']) .nav-title");
      if (first) {
        first.click();
        var target = document.getElementById(first.getAttribute("href").slice(1));
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      e.preventDefault();
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== search && !isTyping()) {
      e.preventDefault();
      search.focus();
    }
    if (e.key === "Escape" && document.activeElement === search) {
      search.value = "";
      applySearch();
      search.blur();
    }
  });
  function isTyping() {
    var a = document.activeElement;
    return a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable);
  }

  // Active chapter in sidebar
  var chapterEls = Array.prototype.slice.call(document.querySelectorAll(".chapter"));
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id.replace("ch-", "");
        chapters.forEach(function (ch) {
          ch.classList.toggle("active", ch.getAttribute("data-chapter") === id);
        });
      });
    }, { rootMargin: "-90px 0px -70% 0px", threshold: 0 });
    chapterEls.forEach(function (sec) { io.observe(sec); });
  }

  // Reading progress + back to top
  var bar = document.getElementById("progress");
  var toTop = document.getElementById("to-top");
  function onScroll() {
    var h = document.documentElement;
    var max = h.scrollHeight - window.innerHeight;
    var pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    bar.style.width = pct.toFixed(2) + "%";
    toTop.classList.toggle("show", window.scrollY > 600);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });

  // Remember the last reading position and resume on the next visit.
  var STORE_KEY = "guide:last-location";
  var lastReadLink = null;
  var restoring = false;
  function sectionFromScroll() {
    var h2s = document.querySelectorAll("main h2[id]");
    var current = null;
    for (var i = 0; i < h2s.length; i++) {
      if (h2s[i].getBoundingClientRect().top <= 110) current = h2s[i]; else break;
    }
    return current;
  }
  function markLastRead(hash) {
    if (lastReadLink) lastReadLink.classList.remove("last-read");
    lastReadLink = document.querySelector('nav.sidebar .subnav a[href="' + hash + '"]');
    if (lastReadLink) lastReadLink.classList.add("last-read");
  }
  function saveLocation() {
    if (restoring) return;
    var el = sectionFromScroll();
    if (!el) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        hash: "#" + el.id,
        title: (el.textContent || "").replace(/#$/, "").trim().slice(0, 120)
      }));
    } catch (e) {}
    markLastRead("#" + el.id);
    updateLangLink("#" + el.id);
  }
  var saveTimer = null;
  window.addEventListener("scroll", function () {
    if (saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = null; saveLocation(); }, 250);
  }, { passive: true });
  window.addEventListener("beforeunload", saveLocation);
  function updateLangLink(hash) {
    var a = document.getElementById("lang-switch");
    if (!a) return;
    a.setAttribute("href", a.getAttribute("data-base") + (hash === undefined ? location.hash : hash));
  }
  window.addEventListener("hashchange", function () { saveLocation(); updateLangLink(location.hash); });
  updateLangLink();
  // Prefetch the other language page as soon as the user points at the switch.
  var langLink = document.getElementById("lang-switch");
  if (langLink) {
    var langPrefetched = false;
    var prefetchLang = function () {
      if (langPrefetched) return;
      langPrefetched = true;
      var l = document.createElement("link");
      l.rel = "prefetch";
      l.href = langLink.getAttribute("href");
      document.head.appendChild(l);
    };
    langLink.addEventListener("mouseenter", prefetchLang);
    langLink.addEventListener("focus", prefetchLang);
    langLink.addEventListener("touchstart", prefetchLang, { passive: true });
  }
  (function restoreLocation() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) {}
    if (!saved || !saved.hash) return;
    if (location.hash) { saveLocation(); return; }
    var target = document.getElementById(saved.hash.slice(1));
    if (!target) return;
    var rootEl = document.documentElement;
    var userMoved = false;
    function stopRestore() { userMoved = true; restoring = false; }
    ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (ev) {
      window.addEventListener(ev, stopRestore, { passive: true, once: true });
    });
    function jump() {
      if (userMoved) return;
      var prev = rootEl.style.scrollBehavior;
      rootEl.style.scrollBehavior = "auto";
      target.scrollIntoView();
      rootEl.style.scrollBehavior = prev;
    }
    restoring = true;
    jump();
    markLastRead(saved.hash);
    updateLangLink(saved.hash);
    var note = document.getElementById("resume-note");
    if (note) {
      note.innerHTML = '<span></span><button type="button" id="resume-top"></button><button type="button" class="close" aria-label="বন্ধ করুন">✕</button>';
      note.querySelector("span").textContent = "আপনি এখানে ছিলেন: " + (saved.title || saved.hash);
      var topBtn = note.querySelector("#resume-top");
      topBtn.textContent = "উপরে যান";
      topBtn.addEventListener("click", function () { window.scrollTo({ top: 0 }); note.classList.remove("show"); });
      note.querySelector(".close").addEventListener("click", function () { note.classList.remove("show"); });
      note.classList.add("show");
    }
    function finish() {
      if (userMoved) { restoring = false; return; }
      jump();
      markLastRead(saved.hash);
      updateLangLink(saved.hash);
      restoring = false;
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { if (!userMoved && restoring) jump(); });
    }
    window.addEventListener("load", function () {
      jump();
      setTimeout(finish, 250);
    }, { once: true });
    setTimeout(finish, 1500);
  })();

  // Home page demo: step through how the guide works.
  (function () {
    var demo = document.getElementById("home-demo");
    if (!demo) return;
    var cards = demo.querySelectorAll(".demo-card");
    var dot = demo.querySelector(".demo-dot");
    var toggle = demo.querySelector(".demo-toggle");
    if (!cards.length || !toggle) return;
    var i = 0;
    var timer = null;
    var paused = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function show(idx) {
      i = idx;
      cards.forEach(function (c, k) { c.classList.toggle("is-active", k === i); });
      if (dot) dot.style.left = "calc(" + (((i + 0.5) / cards.length) * 100) + "% - 8px)";
    }
    function start() {
      if (timer) return;
      timer = setInterval(function () { show((i + 1) % cards.length); }, 2400);
    }
    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
    }
    function setPaused(p) {
      paused = p;
      toggle.setAttribute("aria-pressed", p ? "true" : "false");
      toggle.textContent = p ? "চালান" : "থামান";
      if (p) stop(); else start();
    }
    cards.forEach(function (c, k) {
      c.addEventListener("click", function () { show(k); });
    });
    toggle.addEventListener("click", function () { setPaused(!paused); });
    show(0);
    setPaused(paused);
  })();

  // Show or hide the animation for each section.
  function startHowCards(box) {
    stopHowCards(box);
    var cards = box.querySelectorAll(".how-card");
    if (!cards.length) return;
    var dot = box.querySelector(".how-dot");
    var i = 0;
    function show() {
      cards.forEach(function (c, idx) { c.classList.toggle("is-active", idx === i); });
      if (dot) dot.style.left = "calc(" + (((i + 0.5) / cards.length) * 100) + "% - 8px)";
      i = (i + 1) % cards.length;
    }
    show();
    box._howTimer = setInterval(show, 2000);
  }
  function stopHowCards(box) {
    if (box._howTimer) { clearInterval(box._howTimer); box._howTimer = null; }
    box.querySelectorAll(".how-card").forEach(function (c) { c.classList.remove("is-active"); });
  }
  document.querySelectorAll(".anim-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var box = btn.closest(".anim-box");
      var wrap = box.querySelector(".anim-wrap");
      var open = wrap.hasAttribute("hidden");
      if (open) {
        wrap.removeAttribute("hidden");
        if (box.querySelector(".how-cards[data-card]:not([data-done])")) {
          loadCardData(function () { if (!wrap.hasAttribute("hidden")) startHowCards(box); });
        } else if (box.querySelector(".how-cards")) {
          startHowCards(box);
        }
      } else {
        wrap.setAttribute("hidden", "");
        stopHowCards(box);
      }
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      var caret = btn.querySelector(".anim-caret");
      if (caret) caret.textContent = open ? "▼" : "▶";
      box.classList.toggle("open", open);
    });
  });
})();
</script>
</body>
</html>
`;

  fs.writeFileSync(path.join(process.cwd(), "bn/index.html"), out, "utf8");
  console.log("Built bn/index.html", (out.length / 1024).toFixed(1) + " KB with", nav.length, "chapters,", questionCount, "question sections");
}

build();
