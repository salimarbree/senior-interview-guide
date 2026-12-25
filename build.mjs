// Build a single-page HTML site with a PDF (print) option from the Markdown guides.
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

const sectionCards = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "images/section-cards.json"), "utf8"));
  } catch {
    return {};
  }
})();

const DOCS = [
  ["home", "README.md"],
  ["01", "01-devops-cicd.md"],
  ["02", "02-docker.md"],
  ["03", "03-kubernetes.md"],
  ["04", "04-redis.md"],
  ["05", "05-kafka.md"],
  ["06", "06-extras.md"],
  ["07", "07-python.md"],
  ["08", "08-nodejs.md"],
  ["09", "09-django.md"],
  ["10", "10-react-nextjs.md"],
  ["11", "11-databases.md"],
  ["12", "12-servers-web.md"],
  ["13", "13-javascript-typescript.md"],
  ["14", "14-fastapi.md"],
  ["15", "15-sql-queries.md"],
  ["16", "16-system-design.md"],
  ["17", "17-security-auth.md"],
  ["18", "18-testing-qa.md"],
  ["19", "19-mongodb-nosql.md"],
  ["20", "20-graphql.md"],
  ["21", "21-cloud-aws.md"],
  ["22", "22-microservices-grpc.md"],
  ["23", "23-comparisons.md"],
];

const fileToAnchor = new Map(DOCS.map(([id, file]) => [file, `#ch-${id}`]));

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

function howCardsHtml(card) {
  const items = card.items || [];
  const steps = items
    .map(
      (text, i) =>
        `<article class="how-card how-c${i % 4}"><span class="how-num">${i + 1}</span><p>${escapeHtml(text)}</p></article>`
    )
    .join("");
  const example = card.example
    ? `<div class="how-example"><span class="how-label how-ex-label">Example</span><p>${escapeHtml(card.example)}</p></div>`
    : "";
  return `<div class="how-cards"><div class="how-top"><span class="how-label">${escapeHtml(card.label || "Short answer")}</span><p>${escapeHtml(card.summary || "")}</p></div>${example}<div class="how-steps">${steps}</div><div class="how-track"><span class="how-dot"></span></div></div>`;
}

function build() {
  const nav = [];
  const sections = [];
  let questionCount = 0;

  // Count question headings first, so the home hero shows the real total.
  for (const [num, file] of DOCS) {
    if (num === "home") continue;
    const mdText = fs.readFileSync(path.join(process.cwd(), file), "utf8");
    for (const line of mdText.split("\n")) {
      if (/^##\s+(Q\d+\.|Extra question|Easy example|Scenario|Quick revision)/.test(line)) questionCount++;
    }
  }

  for (const [num, file] of DOCS) {
    const md = fs.readFileSync(path.join(process.cwd(), file), "utf8");

    // Collect question headings (h2) from Markdown before rendering.
    const headings = [];
    for (const line of md.split("\n")) {
      const m = line.match(/^##\s+(.+?)\s*$/);
      if (m) headings.push(m[1]);
    }

    let html = marked.parse(md, { gfm: true, breaks: false });

    // Rewrite links between guide files to in-page anchors.
    html = html.replace(/href="([^"]+)"/g, (all, href) => {
      const mapped = fileToAnchor.get(href);
      return mapped ? `href="${mapped}"` : all;
    });

    // Give h2 headings stable ids and add anchor links.
    let h = 0;
    html = html.replace(/<h2>(.*?)<\/h2>/g, (all, inner) => {
      const id = `ch-${num}-q${++h}`;
      const text = stripTags(inner);
      return `<h2 id="${id}">${inner} <a class="anchor" href="#${id}" aria-label="Link to this question">#</a></h2>`;
    });

    // Callout boxes for "Short answer" and "Senior point".
    if (num !== "home") {
      html = html.replace(/<p><strong>Short answer:<\/strong>\s*([\s\S]*?)<\/p>/g, (all, body) =>
        `<div class="callout short"><div class="callout-title"><span class="callout-icon">✅</span>Short answer</div><p>${body}</p></div>`
      );
      html = html.replace(/<p><strong>Senior point:<\/strong>\s*([\s\S]*?)<\/p>/g, (all, body) =>
        `<div class="callout tip"><div class="callout-title"><span class="callout-icon">🎯</span>Senior point</div><p>${body}</p></div>`
      );
    }

    // Put every animation behind a "Show animation" button.
    // Section animations load their card data lazily from images/cards-en.js.
    // Flow diagrams stay as SVG images.
    html = html.replace(/<p><img src="(images\/anim-[^"]+)" alt="([^"]*)"\s*\/?><\/p>/g, (all, src, alt) => {
      const base = (src.match(/([^/]+)\.svg$/i) || [])[1];
      const card = sectionCards[base];
      const inner = card ? `<div class="how-cards" data-card="${base}"></div>` : `<img src="${src}" alt="${alt}" loading="lazy">`;
      return `<div class="anim-box"><button type="button" class="anim-toggle" aria-expanded="false"><span class="anim-caret">▶</span> Show animation: how it works</button><div class="anim-wrap" hidden>${inner}</div></div>`;
    });

    if (num === "home") {
      html = html.replace(/<h1>[\s\S]*?<\/h1>\s*/, "");
      const hero = `
<div class="hero">
  <span class="hero-chip">Senior Developer Interview Guide</span>
  <h1>Senior Developer Interview Guide</h1>
  <p class="hero-sub">Interview questions and answers for senior roles. Short answers first, then deep detail, examples, and animated cards for every question. Read online, or save the whole guide as a PDF.</p>
  <div class="hero-stats">
    <div><b>${DOCS.length - 1}</b><span>Chapters</span></div>
    <div><b>${questionCount}</b><span>Questions &amp; answers</span></div>
    <div><b>${Object.keys(sectionCards).length}</b><span>How-it-works cards</span></div>
  </div>
  <div class="hero-actions">
    <a class="btn primary" href="#ch-01">Start reading →</a>
    <a class="btn ghost" href="bn/index.html">বাংলা গাইড</a>
  </div>
  <div class="home-demo" id="home-demo" aria-label="How this guide works">
    <div class="demo-head"><span class="demo-title">How this guide works</span><button type="button" class="demo-toggle" aria-pressed="false">Pause</button></div>
    <div class="demo-steps">
      <button type="button" class="demo-card how-c0"><span class="demo-num">1</span><b>Read the question</b><span class="demo-text">Try to answer it out loud first.</span></button>
      <button type="button" class="demo-card how-c1"><span class="demo-num">2</span><b>Check the short answer</b><span class="demo-text">Compare your answer with the short answer.</span></button>
      <button type="button" class="demo-card how-c2"><span class="demo-num">3</span><b>See an easy example</b><span class="demo-text">Follow a small real example, step by step.</span></button>
      <button type="button" class="demo-card how-c3"><span class="demo-num">4</span><b>Watch the animation</b><span class="demo-text">Press Show animation and watch each step move.</span></button>
      <button type="button" class="demo-card how-c0"><span class="demo-num">5</span><b>Go deeper</b><span class="demo-text">Read the deep dive and the scenario question.</span></button>
    </div>
    <div class="demo-track"><span class="demo-dot"></span></div>
  </div>
</div>`;
      html = hero + html;
    }

    // Chapter title is the first h1; fall back to the file name.
    const titleMatch = md.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : file;

    nav.push({
      num,
      file,
      title,
      items: headings.map((text, i) => ({ id: `ch-${num}-q${i + 1}`, text })),
    });

    sections.push(
      `<section class="chapter" id="ch-${num}" data-title="${escapeHtml(title)}">\n${html}\n</section>`
    );
  }

  // Card data lives in one small JS file that the page loads only when needed.
  fs.writeFileSync(
    path.join(process.cwd(), "images/cards-en.js"),
    "window.__CARDS_EN = " + JSON.stringify(sectionCards) + ";\n",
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
    ${sub ? `<button class="nav-expand" type="button" aria-expanded="false" aria-label="Show questions">▸</button>` : ""}
  </div>
  ${sub}
</li>`;
    })
    .join("\n");

  const out = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Senior Developer Interview Guide</title>
<script>try{var _t=localStorage.getItem("guide-theme")||(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.setAttribute("data-theme",_t);}catch(e){}</script>
<style>
:root {
  --bg: #ffffff;
  --panel: #f6f7f9;
  --border: #dfe3e8;
  --text: #1c2430;
  --muted: #5b6675;
  --accent: #1f6feb;
  --code-bg: #0f172a;
  --code-text: #e2e8f0;
  --inline-bg: #eef1f5;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 72px; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  color: var(--text);
  background: var(--bg);
  line-height: 1.65;
  font-size: 16px;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }

/* Top bar */
header.topbar {
  position: fixed; inset: 0 0 auto 0; height: 56px; z-index: 50;
  display: flex; align-items: center; gap: 12px;
  padding: 0 16px; background: #111827; color: #fff;
  border-bottom: 1px solid #0b1220;
}
header.topbar .brand { font-weight: 700; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
header.topbar .spacer { flex: 1; }
header.topbar input[type="search"] {
  width: 260px; max-width: 40vw; height: 34px; padding: 0 10px;
  border: 1px solid #374151; border-radius: 6px; background: #1f2937; color: #fff; font-size: 14px;
}
header.topbar input[type="search"]::placeholder { color: #9ca3af; }
header.topbar button, header.topbar a.btn {
  height: 34px; padding: 0 12px; border-radius: 6px; border: 1px solid #374151;
  background: #1f2937; color: #fff; font-size: 14px; cursor: pointer; white-space: nowrap;
  display: inline-flex; align-items: center; gap: 6px;
}
header.topbar button.primary { background: var(--accent); border-color: var(--accent); }
header.topbar button:hover, header.topbar a.btn:hover { filter: brightness(1.12); text-decoration: none; }
#menu-toggle { display: none; }

/* Layout */
.layout { display: flex; padding-top: 56px; }
nav.sidebar {
  position: fixed; top: 56px; bottom: 0; left: 0; width: 300px; overflow-y: auto;
  background: var(--panel); border-right: 1px solid var(--border); padding: 14px 10px 40px;
}
nav.sidebar .nav-chapter { list-style: none; margin: 0 0 4px; }
nav.sidebar ul { list-style: none; margin: 0; padding: 0; }
nav.sidebar .nav-title {
  display: block; padding: 6px 8px; border-radius: 6px; color: var(--text);
  font-weight: 600; font-size: 14px;
}
nav.sidebar .nav-title:hover { background: #e7ebf0; text-decoration: none; }
nav.sidebar .nav-chapter.active > .nav-title { background: #dbe7ff; color: #12439b; }
nav.sidebar .subnav { margin: 2px 0 10px 10px; border-left: 2px solid var(--border); padding-left: 8px; }
nav.sidebar .subnav a {
  display: block; padding: 3px 6px; border-radius: 4px; color: var(--muted); font-size: 13px; line-height: 1.4;
}
nav.sidebar .subnav a:hover { background: #e7ebf0; color: var(--text); text-decoration: none; }
nav.sidebar .subnav a.hidden { display: none; }
nav.sidebar .no-results { display: none; padding: 12px 8px; color: var(--muted); font-size: 13px; }

main { margin-left: 300px; flex: 1; min-width: 0; padding: 32px 40px 80px; max-width: 1060px; }
.chapter { max-width: 900px; }
.chapter + .chapter { margin-top: 56px; }
h1 { font-size: 30px; line-height: 1.25; margin: 0 0 18px; padding-bottom: 10px; border-bottom: 2px solid var(--border); }
h2 { font-size: 21px; line-height: 1.35; margin: 34px 0 10px; scroll-margin-top: 72px; }
h3 { font-size: 17px; margin: 22px 0 8px; }
p { margin: 10px 0; }
ul, ol { padding-left: 24px; margin: 10px 0; }
li { margin: 4px 0; }
hr { border: 0; border-top: 1px solid var(--border); margin: 26px 0; }
blockquote {
  margin: 14px 0; padding: 10px 14px; border-left: 4px solid var(--accent);
  background: #f4f8ff; color: #23324a;
}
blockquote p { margin: 4px 0; }
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  font-size: 0.88em; background: var(--inline-bg); padding: 1px 5px; border-radius: 4px;
}
pre {
  background: var(--code-bg); color: var(--code-text); padding: 14px 16px;
  border-radius: 8px; overflow-x: auto; font-size: 13.5px; line-height: 1.55;
}
pre code { background: none; color: inherit; padding: 0; font-size: inherit; }
table { border-collapse: collapse; width: 100%; margin: 14px 0; font-size: 14.5px; display: block; overflow-x: auto; }
th, td { border: 1px solid var(--border); padding: 8px 10px; text-align: left; vertical-align: top; }
th { background: var(--panel); font-weight: 600; }
img { max-width: 100%; height: auto; border: 1px solid var(--border); border-radius: 8px; }
.anchor { opacity: 0; margin-left: 6px; font-weight: 400; color: var(--muted); font-size: 0.8em; }
h2:hover .anchor { opacity: 1; }
mark { background: #ffe58a; padding: 0 2px; border-radius: 2px; }
.footer-note { margin-top: 60px; padding-top: 16px; border-top: 1px solid var(--border); color: var(--muted); font-size: 13px; }
.print-print { display: none; }

/* Mobile */
@media (max-width: 900px) {
  #menu-toggle { display: inline-flex; }
  nav.sidebar { transform: translateX(-100%); transition: transform .18s ease; width: 82vw; max-width: 320px; box-shadow: 0 8px 30px rgba(0,0,0,.25); }
  body.nav-open nav.sidebar { transform: translateX(0); }
  main { margin-left: 0; padding: 22px 18px 60px; }
  header.topbar .brand { font-size: 14px; }
  header.topbar input[type="search"] { width: 150px; }
  header.topbar .btn-label { display: none; }
}

/* Print / Save as PDF */
@media print {
  @page { margin: 14mm 13mm; }
  body { font-size: 11.5pt; line-height: 1.5; color: #000; background: #fff; }
  header.topbar, nav.sidebar, .anchor, .footer-note, .backdrop { display: none !important; }
  .layout { display: block; padding-top: 0; }
  main { margin: 0; padding: 0; max-width: none; }
  .chapter { max-width: none; }
  .chapter + .chapter { margin-top: 0; }
  .chapter { break-before: page; }
  .chapter#ch-home { break-before: auto; }
  h1 { font-size: 22pt; border-bottom: 1.5pt solid #999; }
  h2 { font-size: 15pt; margin-top: 20pt; break-after: avoid; }
  h3 { break-after: avoid; }
  pre { background: #f3f4f6; color: #111; border: 0.5pt solid #cbd5e1; white-space: pre-wrap; word-break: break-word; font-size: 9pt; break-inside: avoid; }
  code { background: #f0f0f0; }
  table { display: table; font-size: 9.5pt; break-inside: avoid; }
  tr, img, blockquote { break-inside: avoid; }
  a { color: #000; text-decoration: none; }
  .print-print { display: inline; }
}

/* Last-read marker and resume bar */
nav.sidebar .subnav a.last-read { box-shadow: inset 3px 0 0 var(--accent); font-weight: 700; }
.resume-note { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 60; display: none; align-items: center; gap: 10px; max-width: calc(100vw - 32px); padding: 10px 14px; border-radius: 10px; border: 1px solid var(--border); background: var(--panel); color: var(--text); box-shadow: 0 8px 24px rgba(0,0,0,.2); font-size: 14px; }
.resume-note.show { display: flex; }
.resume-note button { border: 0; background: var(--accent); color: #fff; border-radius: 7px; padding: 5px 10px; cursor: pointer; font: inherit; font-weight: 600; }
.resume-note .close { background: transparent; color: var(--muted); padding: 4px 6px; }
@media print { .resume-note { display: none !important; } .anim-wrap[hidden] { display: block !important; } .anim-toggle { display: none !important; } }

/* How-it-works card panel */
.how-cards { background: #fff; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px; }
.how-top { background: #eff6ff; border: 1.5px solid #2563eb; border-radius: 12px; padding: 12px 16px; margin-bottom: 14px; }
.how-label { display: block; font-family: Arial, Helvetica, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: .04em; color: #2563eb; text-transform: uppercase; margin-bottom: 5px; }
.how-example { background: #fffbeb; border: 1.5px solid #f59e0b; border-radius: 12px; padding: 12px 16px; margin-bottom: 14px; }
.how-ex-label { color: #b45309; }
.how-example p { margin: 0; font-size: 0.92em; line-height: 1.65; color: #0f172a; }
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
/* Home page demo animation */
.home-demo { margin-top: 22px; max-width: 880px; padding: 16px; border: 1px solid #e2e8f0; border-radius: 16px; background: #fff; color: #0f172a; }
.demo-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.demo-title { font-family: Arial, Helvetica, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: #2563eb; }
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
.demo-dot { position: absolute; top: -5px; left: 12px; width: 16px; height: 16px; border-radius: 50%; background: #2563eb; transition: left .5s ease; }
@media (max-width: 640px) { .how-steps { grid-template-columns: 1fr; } }

/* Animation button */
.anim-box { margin: 18px 0; }
.anim-toggle {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 9px 14px; border: 1px solid var(--accent); border-radius: 8px;
  background: var(--panel); color: var(--accent);
  font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
}
.anim-toggle:hover, .anim-box.open .anim-toggle { background: var(--accent); color: #fff; }
.anim-wrap { margin-top: 12px; }
.anim-wrap img { display: block; width: 100%; height: auto; border: 1px solid var(--border); border-radius: 10px; background: #fff; }

/* Dark screen mode */
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0f141c; --panel: #151c27; --border: #293342; --text: #e6ebf2; --muted: #9aa7b8;
    --accent: #66a3ff; --inline-bg: #222c3a;
  }
  body { background: var(--bg); color: var(--text); }
  nav.sidebar { background: var(--panel); }
  nav.sidebar .nav-title:hover, nav.sidebar .subnav a:hover { background: #1e2938; }
  nav.sidebar .nav-chapter.active > .nav-title { background: #1b3156; color: #cfe0ff; }
  blockquote { background: #141f33; color: #cfe0ff; }
  th { background: var(--panel); }
  img { background: #fff; }
}
</style>
<style>
/* UI refresh: modern card layout */
:root {
  --bg: #f5f7fb;
  --panel: #ffffff;
  --surface: #ffffff;
  --surface-2: #eef2f8;
  --border: #e2e8f0;
  --text: #0f172a;
  --muted: #5b6b7f;
  --accent: #2563eb;
  --accent-2: #1d4ed8;
  --accent-soft: #e8f0fe;
  --inline-bg: #eef2f8;
  --shadow: 0 1px 2px rgba(15,23,42,.05), 0 10px 28px rgba(15,23,42,.06);
  --short-bg: #ecfdf5; --short-bd: #a7f3d0; --short-fg: #047857;
  --tip-bg: #f5f3ff; --tip-bd: #ddd6fe; --tip-fg: #6d28d9;
}
html[data-theme="dark"] {
  --bg: #0d131b; --panel: #141c27; --surface: #141c27; --surface-2: #1a2432;
  --border: #273449; --text: #e7ecf3; --muted: #9aa7ba;
  --accent: #66a3ff; --accent-2: #3b82f6; --accent-soft: #16294a;
  --inline-bg: #222d3e;
  --shadow: 0 1px 2px rgba(0,0,0,.4), 0 10px 28px rgba(0,0,0,.35);
  --short-bg: #0e2a1f; --short-bd: #1c513a; --short-fg: #6ee7b7;
  --tip-bg: #221a3a; --tip-bd: #41326e; --tip-fg: #c4b5fd;
}
html { scroll-padding-top: 86px; }
body { background: var(--bg); line-height: 1.72; }
#progress { position: fixed; top: 0; left: 0; height: 3px; width: 0; background: linear-gradient(90deg, #2563eb, #7c3aed); z-index: 100; }
header.topbar {
  height: 64px; padding: 0 16px; gap: 10px;
  background: color-mix(in srgb, var(--surface) 88%, transparent);
  color: var(--text); border-bottom: 1px solid var(--border);
  backdrop-filter: blur(12px);
}
header.topbar .brand { display: inline-flex; align-items: center; gap: 9px; font-weight: 700; font-size: 16px; color: var(--text); }
header.topbar .brand:hover { text-decoration: none; }
header.topbar .brand .logo { width: 32px; height: 32px; border-radius: 10px; background: linear-gradient(135deg, #2563eb, #7c3aed); color: #fff; display: grid; place-items: center; font-size: 13px; font-weight: 800; }
header.topbar .spacer { flex: 1; }
.search-wrap { position: relative; }
.search-wrap svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 16px; height: 16px; opacity: .55; pointer-events: none; }
header.topbar input[type="search"] {
  width: 260px; max-width: 32vw; height: 38px; padding: 0 12px 0 34px;
  border: 1px solid var(--border); border-radius: 999px;
  background: var(--surface-2); color: var(--text); font-size: 14px; outline: none;
}
header.topbar input[type="search"]:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent); }
header.topbar input[type="search"]::placeholder { color: var(--muted); }
.top-btn, header.topbar button, header.topbar a.btn {
  height: 38px; min-width: 38px; padding: 0 12px; border-radius: 10px;
  border: 1px solid var(--border); background: var(--surface); color: var(--text);
  font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;
  text-decoration: none;
}
.top-btn:hover, header.topbar button:hover, header.topbar a.btn:hover { background: var(--surface-2); filter: none; text-decoration: none; }
.top-btn.primary, header.topbar button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.top-btn.primary:hover, header.topbar button.primary:hover { background: var(--accent-2); }
#menu-toggle { display: none; }
.layout { padding-top: 64px; }
nav.sidebar { top: 64px; width: 310px; background: var(--surface); padding: 18px 12px 48px; scrollbar-width: thin; }
nav.sidebar .nav-chapter { margin: 0 0 6px; }
nav.sidebar .nav-title { padding: 9px 12px; border-radius: 10px; font-size: 14.5px; line-height: 1.45; }
nav.sidebar .nav-title:hover { background: var(--surface-2); }
nav.sidebar .nav-chapter.active > .nav-title { background: var(--accent-soft); color: var(--accent); }
nav.sidebar .subnav { margin: 4px 0 12px 14px; padding-left: 10px; border-left: 2px solid var(--border); }
nav.sidebar .subnav a { padding: 5px 8px; border-radius: 8px; font-size: 13px; line-height: 1.45; }
nav.sidebar .subnav a:hover { background: var(--surface-2); color: var(--text); }
main { margin-left: 310px; padding: 34px 40px 100px; max-width: none; }
.chapter { max-width: 880px; margin: 0 auto; }
.chapter + .chapter { margin-top: 72px; }
h1 { font-size: 34px; line-height: 1.3; letter-spacing: -.2px; margin: 0 0 18px; padding: 0; border: 0; }
h2 {
  font-size: 22px; line-height: 1.45; margin: 42px 0 14px;
  padding: 14px 18px; border-radius: 14px;
  background: var(--surface); border: 1px solid var(--border); border-left: 5px solid var(--accent);
  box-shadow: 0 1px 2px rgba(15,23,42,.04);
  scroll-margin-top: 86px;
}
h3 { font-size: 18px; margin: 26px 0 10px; }
p { margin: 12px 0; }
ul, ol { padding-left: 26px; margin: 12px 0; }
li { margin: 6px 0; }
li::marker { color: var(--accent); }
hr { border-top: 1px dashed var(--border); margin: 32px 0; }
blockquote { border-radius: 12px; border: 1px solid var(--border); border-left: 5px solid var(--accent); background: var(--surface); color: var(--text); padding: 14px 18px; }
code { background: var(--inline-bg); border-radius: 6px; padding: 2px 6px; }
pre { border-radius: 14px; padding: 16px 18px; border: 1px solid rgba(148,163,184,.18); box-shadow: var(--shadow); }
table { display: block; border-collapse: separate; border-spacing: 0; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; overflow-x: auto; font-size: 14.5px; }
th, td { border: 0; border-bottom: 1px solid var(--border); padding: 11px 14px; }
th { background: var(--surface-2); font-weight: 700; white-space: nowrap; }
tr:last-child td { border-bottom: 0; }
img { border-radius: 12px; }
.hero {
  margin: 6px 0 32px; padding: 36px 34px 32px; border-radius: 22px;
  background:
    radial-gradient(900px 300px at 100% -10%, rgba(37,99,235,.16), transparent 60%),
    radial-gradient(700px 300px at 0% 110%, rgba(124,58,237,.14), transparent 60%),
    var(--surface);
  border: 1px solid var(--border); box-shadow: var(--shadow);
}
.hero-chip { display: inline-block; font-size: 13px; font-weight: 700; color: var(--accent); background: var(--accent-soft); padding: 4px 12px; border-radius: 999px; }
.hero h1 { font-size: 36px; line-height: 1.3; margin: 14px 0 8px; }
.hero-sub { color: var(--muted); font-size: 17px; max-width: 700px; margin: 0 0 18px; }
.hero-stats { display: flex; gap: 28px; flex-wrap: wrap; margin: 18px 0 22px; }
.hero-stats div { display: flex; flex-direction: column; line-height: 1.35; }
.hero-stats b { font-size: 26px; color: var(--accent); }
.hero-stats span { font-size: 13.5px; color: var(--muted); }
.hero-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.btn { display: inline-flex; align-items: center; height: 42px; padding: 0 18px; border-radius: 12px; font-weight: 700; font-size: 15px; border: 1px solid var(--border); color: var(--text); background: var(--surface); }
.btn:hover { text-decoration: none; background: var(--surface-2); }
.btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.btn.primary:hover { background: var(--accent-2); }
.btn.ghost { background: transparent; }
.callout { margin: 16px 0; padding: 14px 18px 12px; border-radius: 14px; border: 1px solid var(--border); border-left: 5px solid var(--accent); }
.callout p { margin: 4px 0; }
.callout-title { display: flex; align-items: center; gap: 7px; font-weight: 700; font-size: 14.5px; margin-bottom: 2px; }
.callout.short { background: var(--short-bg); border-color: var(--short-bd); border-left-color: var(--short-fg); }
.callout.short .callout-title { color: var(--short-fg); }
.callout.tip { background: var(--tip-bg); border-color: var(--tip-bd); border-left-color: var(--tip-fg); }
.callout.tip .callout-title { color: var(--tip-fg); }
.anim-toggle { padding: 10px 16px; border-radius: 10px; background: var(--surface); border: 1px solid var(--accent); font-size: 14px; }
.anim-toggle:hover, .anim-box.open .anim-toggle { background: var(--accent); color: #fff; }
.anim-wrap { margin-top: 12px; }
.anim-wrap img { border: 1px solid var(--border); border-radius: 12px; background: #fff; }
#to-top { position: fixed; right: 22px; bottom: 22px; z-index: 55; width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--border); background: var(--surface); color: var(--text); box-shadow: var(--shadow); cursor: pointer; font-size: 18px; opacity: 0; pointer-events: none; transform: translateY(8px); transition: .2s ease; }
#to-top.show { opacity: 1; pointer-events: auto; transform: translateY(0); }
.footer-note { margin-top: 70px; padding-top: 18px; border-top: 1px solid var(--border); color: var(--muted); font-size: 14px; }
html[data-theme="dark"] body { background: var(--bg); color: var(--text); }
html[data-theme="dark"] img { background: #fff; }
html[data-theme="dark"] nav.sidebar .nav-title:hover, html[data-theme="dark"] nav.sidebar .subnav a:hover { background: var(--surface-2); }
/* Click-to-open chapters navigation */
#menu-toggle { display: inline-flex; }
.layout { display: block; }
nav.sidebar { top: 64px; transform: translateX(-105%); transition: transform .22s ease; width: 340px; max-width: 86vw; z-index: 70; box-shadow: 0 18px 50px rgba(0,0,0,.22); }
body.nav-open nav.sidebar { transform: translateX(0); }
.backdrop { position: fixed; inset: 56px 0 0 0; background: rgba(15,23,42,.45); z-index: 65; opacity: 0; pointer-events: none; transition: opacity .2s; }
body.nav-open .backdrop { opacity: 1; pointer-events: auto; }
main { margin: 0 auto !important; padding: 34px 40px 100px; max-width: 1060px; }
.nav-row { display: flex; align-items: center; gap: 4px; }
.nav-row .nav-title { flex: 1; min-width: 0; }
.nav-expand { flex: none; width: 30px; height: 30px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--muted); cursor: pointer; font-size: 13px; line-height: 1; }
.nav-expand:hover { background: var(--surface-2); color: var(--text); }
nav.sidebar .subnav { display: none; }
nav.sidebar .nav-chapter.open > .subnav { display: block; }
/* Desktop: keep the chapter sidebar visible all the time. */
@media (min-width: 901px) {
  #menu-toggle { display: none; }
  nav.sidebar { transform: none; box-shadow: none; }
  .backdrop { display: none; }
  main { margin-left: 340px !important; margin-right: auto !important; }
}
@media (max-width: 900px) {
  #menu-toggle { display: inline-flex; }
  nav.sidebar { top: 64px; transform: translateX(-105%); transition: transform .22s ease; width: 86vw; max-width: 330px; z-index: 70; box-shadow: 0 18px 50px rgba(0,0,0,.22); }
  body.nav-open nav.sidebar { transform: translateX(0); }
  .backdrop { position: fixed; inset: 0; background: rgba(15,23,42,.45); z-index: 65; opacity: 0; pointer-events: none; transition: opacity .2s; }
  body.nav-open .backdrop { opacity: 1; pointer-events: auto; }
  main { margin-left: 0; padding: 22px 18px 90px; }
  header.topbar .brand .name-long { display: none; }
  header.topbar input[type="search"] { width: 150px; max-width: 34vw; }
  header.topbar .btn-label, header.topbar .hide-sm { display: none; }
  .hero { padding: 24px 20px; border-radius: 18px; }
  .hero h1 { font-size: 28px; }
  .hero-sub { font-size: 16px; }
  h1 { font-size: 28px; }
  h2 { font-size: 20px; padding: 12px 14px; }
  .chapter + .chapter { margin-top: 52px; }
}
@media print {
  #progress, #to-top, .backdrop { display: none !important; }
  .hero-actions, .home-demo { display: none !important; }
  .hero { box-shadow: none; border: 1px solid #ccc; break-inside: avoid; }
  h2 { box-shadow: none; break-after: avoid; }
  .callout { break-inside: avoid; }
  body { background: #fff; }
}
</style>
</head>
<body>
<div id="progress"></div>
<header class="topbar">
  <button id="menu-toggle" class="top-btn" aria-label="Toggle chapters menu" aria-expanded="false">☰ <span class="btn-label hide-sm">Chapters</span></button>
  <a class="brand" href="#ch-home"><span class="logo">SD</span><span class="name-long">Senior Developer Guide</span></a>
  <span class="spacer"></span>
  <div class="search-wrap">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input id="search" type="search" placeholder="Search questions..." aria-label="Search questions">
  </div>
  <button id="theme-btn" class="top-btn" title="Light / dark mode" aria-label="Toggle light or dark mode">🌙</button>
  <button id="print-btn" class="top-btn primary" title="Print or save the whole guide as PDF">🖨 <span class="btn-label hide-sm">Save as PDF</span></button>
  <a class="top-btn" id="lang-switch" data-base="bn/index.html" href="bn/index.html" title="বাংলা সংস্করণ (Bangla version)">বাংলা</a>
</header>
<div class="backdrop" id="backdrop"></div>
<div class="layout">
  <nav class="sidebar" aria-label="Chapters">
    <ul>
      ${navHtml}
    </ul>
    <div class="no-results" id="no-results">No matches.</div>
  </nav>
  <main>
    ${sections.join("\n")}
    <div class="footer-note">
      Tip: use the <strong>Save as PDF</strong> button (or Ctrl/Cmd+P) and choose "Save as PDF" in the print dialog.
      Links between chapters work inside this HTML file.
    </div>
  </main>
</div>
<button id="to-top" aria-label="Back to top">↑</button>
<div class="resume-note" id="resume-note" role="status"></div>
<script>
(function () {
  var body = document.body;
  var search = document.getElementById("search");
  var chapters = Array.prototype.slice.call(document.querySelectorAll(".nav-chapter"));
  var noResults = document.getElementById("no-results");
  var root = document.documentElement;

  // Lazy-load the animation card data so the page stays small and fast.
  var CARD_URL = "images/cards-en.js";
  var cardData = null;
  var cardLoading = false;
  var cardQueue = [];
  function loadCardData(cb) {
    if (cardData) { if (cb) cb(); return; }
    if (cb) cardQueue.push(cb);
    if (cardLoading) return;
    cardLoading = true;
    function done() {
      cardData = window.__CARDS_EN || {};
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
      var example = card.example
        ? '<div class="how-example"><span class="how-label how-ex-label">Example</span><p>' + escHtml(card.example) + '</p></div>'
        : "";
      slot.innerHTML = '<div class="how-top"><span class="how-label">' + escHtml(card.label || "Short answer") + '</span><p>' + escHtml(card.summary || "") + '</p></div>' + example + '<div class="how-steps">' + steps + '</div><div class="how-track"><span class="how-dot"></span></div>';
      slot.setAttribute("data-done", "1");
    });
  }

  // Theme
  var themeBtn = document.getElementById("theme-btn");
  var savedTheme = localStorage.getItem("guide-theme");
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  var theme = savedTheme || (prefersDark ? "dark" : "light");
  function setTheme(t) {
    theme = t;
    root.setAttribute("data-theme", t);
    themeBtn.textContent = t === "dark" ? "☀️" : "🌙";
    localStorage.setItem("guide-theme", t);
  }
  setTheme(theme);
  themeBtn.addEventListener("click", function () { setTheme(theme === "dark" ? "light" : "dark"); });

  // Reading progress + back to top
  var bar = document.getElementById("progress");
  var toTop = document.getElementById("to-top");
  function onScrollChrome() {
    var h = document.documentElement;
    var max = h.scrollHeight - window.innerHeight;
    bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0).toFixed(2) + "%";
    toTop.classList.toggle("show", window.scrollY > 600);
  }
  window.addEventListener("scroll", onScrollChrome, { passive: true });
  onScrollChrome();
  toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });

  // Click-to-open chapters menu
  var menuToggle = document.getElementById("menu-toggle");
  function closeNav() {
    body.classList.remove("nav-open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
  menuToggle.addEventListener("click", function () {
    var open = body.classList.toggle("nav-open");
    menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.getElementById("backdrop").addEventListener("click", closeNav);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeNav();
  });
  // On phones the menu closes after a tap. On desktop the sidebar stays open.
  document.querySelectorAll("nav.sidebar .subnav a, nav.sidebar .nav-title").forEach(function (a) {
    a.addEventListener("click", function () {
      if (window.matchMedia("(max-width: 900px)").matches) closeNav();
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

  // Print / Save as PDF (load the card data first so the PDF has all cards)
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

  // Sidebar search: filter question links and chapter titles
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
      var hasItems = items.length > 0;
      var showChapter = q === "" || titleMatch || (hasItems && anyItem);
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
        var targetId = first.getAttribute("href").slice(1);
        var target = document.getElementById(targetId);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      e.preventDefault();
    }
  });

  // Highlight active chapter on scroll
  var links = {};
  document.querySelectorAll(".chapter").forEach(function (sec) {
    links[sec.id] = sec;
  });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id.replace("ch-", "");
        chapters.forEach(function (ch) {
          ch.classList.toggle("active", ch.getAttribute("data-chapter") === id);
        });
      });
    }, { rootMargin: "-80px 0px -70% 0px", threshold: 0 });
    Object.keys(links).forEach(function (id) { io.observe(links[id]); });
  }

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
      toggle.textContent = p ? "Play" : "Pause";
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
      note.innerHTML = '<span></span><button type="button" id="resume-top"></button><button type="button" class="close" aria-label="Close">✕</button>';
      note.querySelector("span").textContent = "You were here: " + (saved.title || saved.hash);
      var topBtn = note.querySelector("#resume-top");
      topBtn.textContent = "Back to top";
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
})();
</script>
</body>
</html>
`;

  fs.writeFileSync(path.join(process.cwd(), "index.html"), out, "utf8");
  console.log("Built index.html", (out.length / 1024).toFixed(1) + " KB", "with", nav.length, "chapters");

  // On Vercel, publish the site from a "public" directory.
  if (process.env.VERCEL) {
    const pub = path.join(process.cwd(), "public");
    fs.rmSync(pub, { recursive: true, force: true });
    fs.mkdirSync(pub, { recursive: true });
    fs.writeFileSync(path.join(pub, "index.html"), out, "utf8");
    fs.cpSync(path.join(process.cwd(), "images"), path.join(pub, "images"), { recursive: true });
    const bnIndex = path.join(process.cwd(), "bn", "index.html");
    if (fs.existsSync(bnIndex)) {
      fs.mkdirSync(path.join(pub, "bn"), { recursive: true });
      fs.copyFileSync(bnIndex, path.join(pub, "bn", "index.html"));
    }
    console.log("Prepared public/ for Vercel");
  }
}

build();
