// Builds the unlisted /grbc/theology/ page from the Typst sources of the paper
// «Το Έλεος του Θεού» (kept outside this repo).
//
//   npm run theology                         # default source dir below
//   THEO_SRC=/path/to/theo1 npm run theology
//
// Needs `typst` (>= 0.13, HTML export) on PATH. Not part of `npm run build`: CI has no
// access to the source, so the generated grbc/theology/index.html (+ PDF) is committed.
// Shared styles, script and fonts live in grbc/assets and grbc/fonts (also used by grbc/index.html).

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";

const SRC = resolve(process.env.THEO_SRC ?? "/Users/ligouras/Desktop/GRBC/ARME101/theo1");
const OUT_DIR = resolve(process.cwd(), "grbc/theology");
const PDF_NAME = "ligouras-to-eleos-tou-theou.pdf";

if (!existsSync(join(SRC, "paper.typ"))) {
  console.error(`paper.typ not found in ${SRC} (set THEO_SRC)`);
  process.exit(1);
}

// ---------- Metadata and section order from paper.typ ----------
const paper = readFileSync(join(SRC, "paper.typ"), "utf8");
const field = (name) => {
  const m = paper.match(new RegExp(`^\\s*${name}:\\s*(?:"([^"]*)"|\\[([^\\]]*)\\])`, "m"));
  return m ? (m[1] ?? m[2]).trim() : "";
};
const meta = {
  title: field("title"),
  author: field("author"),
  professor: field("professor"),
  course: field("course"),
  courseTitle: field("course-title"),
  date: process.env.THEO_DATE ?? field("date"),
};
const sections = [...paper.matchAll(/^#include "(sections\/[^"]+\.typ)"/gm)].map((m) => m[1]);
// Text replacements paper.typ applies to the bibliography (e.g. TDNT «10 vols.»)
const bibShows = [...paper.matchAll(/^#show "([^"]+)": "([^"]+)"/gm)].map((m) => [m[1], m[2]]);
// The citation language rule (e.g. US English, for Chicago's «ed.», «trans.»), taken as paper.typ has it
const citeRule = paper.match(/^#show cite: (set text\([^)\n]*\))/m)?.[1] ?? 'set text(lang: "en")';
if (!meta.title || sections.length === 0) {
  console.error("Could not read title/sections from paper.typ");
  process.exit(1);
}

// ---------- Web wrapper: the template's text rules, without page layout ----------
const q = (s) => JSON.stringify(s);
const abs = (p) => resolve(SRC, p);
const wrapper = `
#import ${q(resolve(SRC, "../template/grbc.typ"))}: outline-numbering, grbc-prepare, _short-note
#set text(lang: "el")
#set heading(numbering: outline-numbering)
#show " & ": " and "
#show cite: ${citeRule}
#show footnote.entry: it => {
  show "Theological Dictionary of the New Testament": m => m + [ (TDNT)]
  show regex("\\\\.\\\\.+"): m => if m.text.len() == 2 { "." } else { m }
  show regex("[Ii]bid\\\\."): "Αυτ."
  show regex(", vol\\\\. [IVX]+/[0-9]+, "): ", "
  show regex(", vol\\\\. [0-9]+, [0-9]"): m => {   // multivolume work: «3:386»
    let c = m.text.match(regex("vol\\\\. ([0-9]+), ([0-9])")).captures
    ", " + c.at(0) + ":" + c.at(1)
  }
  it
}
${sections.map((s) => `#include ${q(abs(s))}`).join("\n")}
#[
  #set text(lang: "en")
  #show regex("\\\\.\\\\.+"): it => if it.text.len() == 2 { "." } else { it }
  #show ", Translated by": ". Translated by"
  #show regex(" {2,}"): " "
  #show ", Μετάφραση": ". Μετάφραση"
  ${bibShows.map(([a, b]) => `#show ${q(a)}: ${q(b)}`).join("\n  ")}
  #heading(level: 1)[Βιβλιογραφία]
  #bibliography(grbc-prepare(read(${q(abs("refs.yml"))}, encoding: none)), title: none, style: ${q(abs("grbc-theo1.csl"))}, full: true)
]
// For each note the CSL writes as «Αυτ.» (same source as the citation before it), the short form the
// template uses when such a note opens a page: a popover shows one note alone, so it needs the source.
#context {
  let refs = yaml(read(${q(abs("refs.yml"))}, encoding: none))
  let fns = query(footnote)
  let out = ()
  for (i, fn) in fns.enumerate() {
    let loc = fn.location()
    let own = if i == 0 { query(selector(cite).before(loc)) } else {
      query(selector(cite).after(fns.at(i - 1).location()).before(loc))
    }
    let cites = query(selector(cite).before(loc))
    if own.len() == 1 and cites.len() >= 2 and cites.at(-2).key == own.first().key and str(own.first().key) in refs {
      out.push(html.elem("span", attrs: ("data-fn": str(i + 1)), _short-note(refs.at(str(own.first().key)), own.first().supplement)))
    }
  }
  html.elem("div", attrs: (id: "standalone-notes"), out.join())
}
`;

const tmp = mkdtempSync(join(tmpdir(), "theology-"));
let html;
try {
  writeFileSync(join(tmp, "web.typ"), wrapper);
  execFileSync(
    "typst",
    ["compile", "--root", "/", "--features", "html", "--format", "html", join(tmp, "web.typ"), join(tmp, "out.html")],
    { stdio: ["ignore", "inherit", "pipe"] },
  );
  html = readFileSync(join(tmp, "out.html"), "utf8");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// ---------- Post-process Typst's HTML ----------
let body = html.match(/<body>([\s\S]*)<\/body>/)[1];

// Standalone forms of the «Αυτ.» notes, from the wrapper's last block (taken out before <div>s become quotes)
const standalone = new Map();
body = body.replace(/<div id="standalone-notes">([\s\S]*?)<\/div>/, (_, inner) => {
  for (const m of inner.matchAll(/<span data-fn="(\d+)">([\s\S]*?)<\/span>/g)) standalone.set(m[1], m[2].trim());
  return "";
});

// Inline styles Typst adds; the stylesheet handles these
body = body
  .replace(/ style="list-style-type: none"/g, "")
  .replace(/<span style="white-space: pre-wrap">[^<]*<\/span>/g, " ");

// block-quote() renders as a bare <div>
const divs = body.match(/<div>/g)?.length ?? 0;
body = body.replace(/<div>/g, "<blockquote>").replace(/<\/div>/g, "</blockquote>");

// Split endnotes and bibliography off the main text
const notesMatch = body.match(/<section role="doc-endnotes">([\s\S]*?)<\/section>/);
body = body.replace(notesMatch[0], "");
const bibMatch = body.match(/<h2>([^<]*)<\/h2>\s*<section role="doc-bibliography"[^>]*>([\s\S]*?)<\/section>/);
body = body.replace(bibMatch[0], "");
const bibHeading = bibMatch[1];

// Stable, readable ids instead of Typst's loc-N
const idMap = new Map();
let notes = notesMatch[1];
let bib = bibMatch[2];
body = body.replace(/<sup id="(loc-\d+)" role="doc-noteref"><a href="#(loc-\d+)">(\d+)<\/a><\/sup>/g, (_, refId, noteId, n) => {
  idMap.set(refId, `fnref-${n}`);
  idMap.set(noteId, `fn-${n}`);
  return `<sup id="${refId}" class="fnref" role="doc-noteref"><a href="#${noteId}" aria-label="Σημείωση ${n}">${n}</a></sup>`;
});
let bibN = 0;
bib = bib.replace(/<li id="(loc-\d+)">/g, (_, id) => {
  idMap.set(id, `ref-${++bibN}`);
  return `<li id="${id}">`;
});
const remap = (s) => s.replace(/(id="|href="#)(loc-\d+)"/g, (m, pre, id) => (idMap.has(id) ? `${pre}${idMap.get(id)}"` : m));
body = remap(body);
notes = remap(notes).replace(/<sup role="doc-backlink"><a href="#(fnref-\d+)">(\d+)<\/a><\/sup>/g,
  '<a class="backlink" href="#$1" role="doc-backlink" aria-label="Επιστροφή στο κείμενο ($2)">$2</a>')
  // one flex item for the note text next to its number
  .replace(/(role="doc-backlink"[^>]*>\d+<\/a>)([\s\S]*?)<\/li>/g, '$1<div class="note">$2</div></li>');
bib = remap(bib);

// A note that is just «Αυτ., 212.» carries its standalone form, which the popover and sheet show
let standaloneCount = 0;
notes = notes.replace(/<li id="fn-(\d+)">([\s\S]*?)<\/li>/g, (li, n, inner) => {
  const text = inner.replace(/<a class="backlink"[\s\S]*?<\/a>/, "").replace(/<[^>]+>/g, "").trim();
  const ibid = /^Αυτ\.(,\s[^.]+)?\.?$/.test(text);
  const full = standalone.get(n);
  if (ibid && !full) console.warn(`note ${n}: «Αυτ.» without a standalone form`);
  if (!ibid && full) console.warn(`note ${n}: has a standalone form but is not just «Αυτ.»; left as is`);
  if (!ibid || !full) return li;
  standaloneCount++;
  return `<li id="fn-${n}">${inner}<template class="standalone">${full}</template></li>`;
});

// Heading ids, numbering spans and the table of contents
const toc = [];
const counters = [0, 0, 0, 0];
const headingRe = /<h([2-5])>([\s\S]*?)<\/h\1>/g;
const addHeading = (level, inner, idOverride) => {
  const depth = level - 2;
  counters[depth]++;
  for (let i = depth + 1; i < counters.length; i++) counters[i] = 0;
  const id = idOverride ?? "s" + counters.slice(0, depth + 1).join("-");
  const m = inner.match(/^([IVXLC]+\.|[Α-Ω]\.|\d+\.)\s+([\s\S]*)$/);
  const num = m ? m[1] : "";
  const text = m ? m[2] : inner;
  if (depth <= 2) toc.push({ depth, id, num, text });   // depth 2 only shows in the desktop sidebar
  return `<h${level} id="${id}">${num ? `<span class="num">${num}</span> ` : ""}${text}</h${level}>`;
};
body = body.replace(headingRe, (_, level, inner) => addHeading(Number(level), inner));
const bibHeadingHtml = addHeading(2, bibHeading, "bibliography");
toc.push({ depth: 0, id: "notes", num: "", text: "Σημειώσεις" });
// Notes come before the bibliography in the TOC, as on the page
toc.splice(toc.length - 2, 2, toc[toc.length - 1], toc[toc.length - 2]);

const noteCount = (notes.match(/<li /g) ?? []).length;
const words = body.replace(/<sup[\s\S]*?<\/sup>/g, "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
const minutes = Math.max(1, Math.round(words / 200));

const tocHtml = toc
  .map((t) => `<li class="d${t.depth}"><a href="#${t.id}"><span class="num">${t.num}</span> <span>${t.text}</span></a></li>`)
  .join("\n          ");

// ---------- PDF ----------
let pdfLink = "";
if (existsSync(join(SRC, "paper.pdf"))) {
  mkdirSync(OUT_DIR, { recursive: true });
  copyFileSync(join(SRC, "paper.pdf"), join(OUT_DIR, PDF_NAME));
  pdfLink = `<a class="pdf" href="${PDF_NAME}" download><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>PDF</a>`;
}

// Versioned asset URLs: the ?v= stamp changes with the file, so a cached old stylesheet or
// script is never used with a newer page.
const stamp = (file) =>
  createHash("sha256").update(readFileSync(resolve(process.cwd(), file))).digest("hex").slice(0, 8);
const cssHref = `../assets/paper.css?v=${stamp("grbc/assets/paper.css")}`;
const jsHref = `../assets/paper.js?v=${stamp("grbc/assets/paper.js")}`;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const description = `${meta.title}: ανάλυση της ιδιότητας του θείου ελέους (${meta.course}).`;

const page = `<!DOCTYPE html>
<html lang="el">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(meta.title)} · ${esc(meta.author)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="${esc(meta.author)}">
  <meta name="robots" content="noindex, nofollow">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f8f5ef" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#171513" media="(prefers-color-scheme: dark)">
  <link rel="preload" href="../fonts/noto-serif-greek-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${cssHref}">
  <script>try{var t=localStorage.getItem("theo-theme");if(t)document.documentElement.dataset.theme=t;var s=localStorage.getItem("theo-size");if(s)document.documentElement.style.setProperty("--size",s+"px");if(localStorage.getItem("theo-sidebar")==="closed")document.documentElement.classList.add("sidebar-closed")}catch(e){}</script>
  <script src="${jsHref}" defer></script>
</head>
<body class="paper">
<a class="skip" href="#text">Μετάβαση στο κείμενο</a>
<header class="bar" id="bar">
  <button class="btn" id="toc-btn" aria-controls="toc" aria-expanded="false" aria-label="Περιεχόμενα">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>
  </button>
  <a class="bar-title" href="#top">${esc(meta.title)}</a>
  <button class="btn" id="size-btn" aria-label="Μέγεθος κειμένου" aria-expanded="false" aria-controls="size-panel">
    <span class="aa" aria-hidden="true">A<span>A</span></span>
  </button>
  <button class="btn" id="theme-btn" aria-label="Φωτεινό ή σκοτεινό θέμα">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>
  </button>
  <div class="progress" aria-hidden="true"><span id="progress"></span></div>
  <div class="size-panel" id="size-panel" role="group" aria-labelledby="size-label" hidden>
    <div class="size-head">
      <span id="size-label">Μέγεθος κειμένου</span>
      <span class="size-value" id="size-value" aria-hidden="true"></span>
    </div>
    <div class="size-row">
      <button class="btn size-step" id="size-dec" aria-label="Μικρότερα γράμματα"><span class="a-sm" aria-hidden="true">A</span></button>
      <div class="size-track">
        <span class="ticks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        <input type="range" id="size-range" min="0" max="4" step="1" value="2" aria-labelledby="size-label">
      </div>
      <button class="btn size-step" id="size-inc" aria-label="Μεγαλύτερα γράμματα"><span class="a-lg" aria-hidden="true">A</span></button>
    </div>
    <button class="size-reset" id="size-reset" type="button" hidden>Επαναφορά</button>
  </div>
</header>

<main id="top">
  <header class="cover">
    <a class="crumb" href="../">Ελληνικό Βιβλικό Κολέγιο</a>
    <p class="kicker">${esc(meta.course)} · ${esc(meta.courseTitle)}</p>
    <h1>${esc(meta.title)}</h1>
    <p class="byline">${esc(meta.author)}</p>
    <p class="meta">
      <span>${esc(meta.date)}</span>
      <span>${minutes} λεπτά ανάγνωσης</span>
    </p>
    <p class="actions">
      ${pdfLink}
      <a class="pdf" href="poster/"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M10 10v10"/></svg>Poster</a>
    </p>
  </header>

  <nav class="toc" id="toc" aria-label="Περιεχόμενα">
    <div class="toc-inner">
      <div class="toc-head">
        <h2>Περιεχόμενα</h2>
        <button class="btn" id="toc-close" aria-label="Κλείσιμο">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <ol>
          ${tocHtml}
      </ol>
    </div>
  </nav>

  <article id="text">
${body}
  </article>

  <section class="notes" id="notes" role="doc-endnotes" aria-labelledby="notes-h">
    <h2 id="notes-h">Σημειώσεις</h2>
    <ol>${notes}</ol>
  </section>

  <section class="bib" role="doc-bibliography">
    ${bibHeadingHtml}
    <ul>${bib}</ul>
  </section>

  <footer class="foot">
    <p>${esc(meta.author)} · ${esc(meta.course)}, ${esc(meta.courseTitle)} · Καθηγητής: ${esc(meta.professor)}</p>
  </footer>
</main>

<div class="sheet" id="sheet" role="dialog" aria-modal="false" aria-labelledby="sheet-n" hidden>
  <div class="sheet-inner">
    <div class="sheet-head">
      <span id="sheet-n"></span>
      <button class="btn" id="sheet-close" aria-label="Κλείσιμο σημείωσης">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </div>
    <div class="sheet-body" id="sheet-body"></div>
  </div>
</div>
<div class="scrim" id="scrim" hidden></div>
</body>
</html>
`;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, "index.html"), page);
console.log(
  `grbc/theology/index.html: ${sections.length} sections, ${noteCount} notes (${standaloneCount} «Αυτ.» resolved for popovers), ${bibN} references, ${divs} block quotes, ~${words} words` +
    (pdfLink ? `; copied ${PDF_NAME}` : ""),
);
