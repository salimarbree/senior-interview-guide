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
  return `<div class="how-cards"><div class="how-top"><span class="how-label">${escapeHtml(card.label || "Short answer")}</span><p>${escapeHtml(card.summary || "")}</p></div><div class="how-steps">${steps}</div><div class="how-track"><span class="how-dot"></span></div></div>`;
}

function build() {
  const nav = [];
  const sections = [];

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

    // Put every animation behind a "Show animation" button.
    // Section animations use the HTML card UI; flow diagrams stay as SVG images.
    html = html.replace(/<p><img src="(images\/anim-[^"]+)" alt="([^"]*)"\s*\/?><\/p>/g, (all, src, alt) => {
      const base = (src.match(/([^/]+)\.svg$/i) || [])[1];
      const card = sectionCards[base];
      const inner = card ? howCardsHtml(card) : `<img src="${src}" alt="${alt}" loading="lazy">`;
      return `<div class="anim-box"><button type="button" class="anim-toggle" aria-expanded="false"><span class="anim-caret">▶</span> Show animation: how it works</button><div class="anim-wrap" hidden>${inner}</div></div>`;
    });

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
  <a class="nav-title" href="#ch-${ch.num}">${escapeHtml(ch.title)}</a>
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
</head>
<body>
<header class="topbar">
  <button id="menu-toggle" aria-label="Toggle menu">☰</button>
  <span class="brand">Senior Developer Interview Guide</span>
  <span class="spacer"></span>
  <input id="search" type="search" placeholder="Search questions..." aria-label="Search questions">
  <button id="print-btn" class="primary" title="Print or save the whole guide as PDF">🖨 <span class="btn-label">Save as PDF</span></button>
  <a class="btn" id="lang-switch" data-base="bn/index.html" href="bn/index.html" title="বাংলা সংস্করণ (Bangla version)">বাংলা</a>
</header>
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
<div class="resume-note" id="resume-note" role="status"></div>
<script>
(function () {
  var body = document.body;
  var search = document.getElementById("search");
  var chapters = Array.prototype.slice.call(document.querySelectorAll(".nav-chapter"));
  var noResults = document.getElementById("no-results");

  // Mobile menu
  document.getElementById("menu-toggle").addEventListener("click", function () {
    body.classList.toggle("nav-open");
  });
  document.querySelectorAll("nav.sidebar a").forEach(function (a) {
    a.addEventListener("click", function () { body.classList.remove("nav-open"); });
  });

  // Print / Save as PDF
  document.getElementById("print-btn").addEventListener("click", function () { window.print(); });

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

  // Show or hide the animation for each section.
  function startHowCards(box) {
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
        if (box.querySelector(".how-cards")) startHowCards(box);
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
