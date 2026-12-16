// Builds the unlisted /grbc/theology-exam/ page (ΘΕΟΛ 201 final-exam study guide) from the
// Markdown notes kept outside this repo.
//
//   npm run theology-exam                          # default source dir below
//   EXAM_SRC=/path/to/final-exam npm run theology-exam
//
// The page is a single self-contained HTML file in the same reader layout as /job/: a sidebar of
// sections, each section's Markdown embedded in a <script type="text/markdown"> block and rendered
// in the browser by the bundled `marked`. Not part of `npm run build`: CI has no access to the
// source, so the generated grbc/theology-exam/index.html is committed.
//
// The page is its own template: the script replaces only the parts between the
// <!--nav-->…<!--/nav--> and <!--content-->…<!--/content--> markers. The first build (no page yet)
// starts from job/index.html instead.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const SRC = resolve(process.env.EXAM_SRC ?? "/Users/ligouras/Desktop/GRBC/THEO1/final-exam");
const OUT_DIR = resolve(process.cwd(), "grbc/theology-exam");
const OUT = join(OUT_DIR, "index.html");
const THEME_KEY = "theology-exam-theme";

// Sidebar labels, by source file. Files not listed here still appear, labelled from their H1.
// The notes letter their sections (Α–ΣΤ); the page names them instead.
const LABELS = {
  "00-INDEX.md": ["Επισκόπηση", "Χάρτης, καθηγητής, πλάνο μελέτης"],
  "01-prolegomena-apokalypsi.md": ["Προλεγόμενα", "Αποκάλυψη (Εβδ. 1–5)"],
  "02-triada.md": ["Αγία Τριάδα", "Εβδ. 6–8"],
  "03-idiotites-methodologia.md": ["Ιδιότητες", "Αναλογία, απλότητα, αγάπη (Εβδ. 9–11)"],
  "04-eidikes-idiotites.md": ["Επιμέρους ιδιότητες", "Χάρη, αγιότητα, έλεος, δικαιοσύνη, σοφία"],
  "05-glossario-theologoi-choria.md": ["Λεξιλόγιο", "Όροι, θεολόγοι, χωρία"],
  "06-epanaliptiko-kai-erotiseis.md": ["Επανάληψη", "SOS checklist & ερωτήσεις"],
};

if (!existsSync(SRC)) {
  console.error(`Source folder not found: ${SRC} (set EXAM_SRC)`);
  process.exit(1);
}

// ---------- Sections ----------
const files = readdirSync(SRC)
  .filter((f) => /^\d\d-.*\.md$/.test(f))
  .sort();
if (!files.length) {
  console.error(`No NN-*.md files in ${SRC}`);
  process.exit(1);
}

// Sections in file order after the overview: 01-… is Α, 02-… is Β, and so on.
const SECTION_LETTERS = ["Α", "Β", "Γ", "Δ", "Ε", "ΣΤ"];
const idOf = (file) => file.replace(/^\d\d-/, "").replace(/\.md$/, "").toLowerCase();
const ids = new Map(files.map((f) => [f, idOf(f)]));

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const sections = files.map((file) => {
  let md = readFileSync(join(SRC, file), "utf8");
  if (/<\/script/i.test(md)) {
    console.error(`${file} contains "</script", which would break the embedded block`);
    process.exit(1);
  }
  // Links between the notes (e.g. [02-triada.md](02-triada.md)) become in-page section links;
  // a link whose text is just the file name shows the section's sidebar title instead.
  md = md.replace(/\[([^\]]*)\]\((\d\d-[^)\s]+\.md)\)/g, (m, text, target) => {
    if (!ids.has(target)) return m;
    const label = text === target && LABELS[target] ? LABELS[target][0] : text;
    return `[${label}](#${ids.get(target)})`;
  });
  // The notes letter their sections («Ενότητα Α: …»); the page drops the letter from each title
  // and turns a mention of another section by letter into a link to it.
  md = md
    .replace(/^(#\s+)Ενότητα (?:Α|Β|Γ|Δ|Ε|ΣΤ):\s*/m, "$1")
    .replace(/(Ε|ε)νότητα (Α|Β|Γ|Δ|Ε|ΣΤ)(?![\p{L}])/gu, (m, e, letter) => {
      const prefix = String(SECTION_LETTERS.indexOf(letter) + 1).padStart(2, "0") + "-";
      const target = files.find((f) => f.startsWith(prefix));
      return target && LABELS[target] ? `${e}νότητα «[${LABELS[target][0]}](#${ids.get(target)})»` : m;
    });
  // The notes cite their private working files (`KYLE.md`, `SYLLABUS.md`, …); the page names
  // what they are instead, and the overview's file-map table is headed by section, not file.
  md = md
    .replace(/^(# .*?): Βάση Γνώσης & Οδηγός Μελέτης Τελικού Διαγωνίσματος$/m, "$1: Οδηγός Μελέτης")
    .replace(/\| Αρχείο \| Περιεχόμενο \|/g, "| Ενότητα | Περιεχόμενο |")
    .replace(/`SYLLABUS\.md`, `KYLE\.md`, `LECTURE_NOTES\.md`/g, "syllabus, προφίλ καθηγητή, σημειώσεις διαλέξεων")
    .replace(/\s*\(`[A-Z_]+\.md`\)/g, "")
    .replace(/το `KYLE\.md`/g, "το ακαδημαϊκό προφίλ του καθηγητή");
  // Same for the slide photos (`IMG_20261105_131440.jpg`, or just `131440.jpg`): the overview's
  // photo index section is dropped, and inline mentions keep just "Slide".
  const PHOTO = "`(?:IMG_\\d{8}_)?\\d{6}\\.jpe?g`";
  const photos = `${PHOTO}(?:\\s*&\\s*${PHOTO})*`;
  md = md
    .replace(/(?:\n---\s*)?\n## \d+\. Ευρετήριο Φωτογραφιών Slides[\s\S]*?(?=\n---\s*\n##|\n## |$)/g, "")
    .replace(/, ευρετήριο slides \|/g, " |")
    .replace(/\s*\(`[^`]*_photos\/`\)/g, "")
    .replace(new RegExp(`\\s*—\\s*[Ss]lides? ${photos}`, "g"), "")
    .replace(new RegExp(`\\s*\\(${photos}\\)`, "g"), "")
    .replace(new RegExp(`([Ss]lides?(?:\\/Whiteboard)?) ${photos}`, "g"), "$1");
  for (const m of md.matchAll(/`[A-Za-z_]+\.md`|`[^`]*\.jpe?g`|_photos\//g)) console.warn(`${file}: still names ${m[0]}`);
  // Code blocks don't wrap, which breaks on phones. The notes use them only for ASCII flow
  // diagrams ("1. STAGE (weeks)", "→ point", "│ ▼" connectors): those become stacked cards.
  md = md.replace(/^```[ \t]*\n([\s\S]*?)\n```[ \t]*$/gm, (block, body) => {
    const html = flowToHtml(body);
    if (!html) console.warn(`${file}: left a code block as is (not a flow diagram)`);
    return html ?? block;
  });
  // Bullets that also carry their own number ("- (1) …") become a plain numbered list.
  md = md.replace(/^( *)[-*] \((\d+)\) /gm, "$1$2. ");
  md = quizToList(md);
  // A list item that runs a short enumeration inline ("**Τα 10 δόγματα:** (1) Αποκάλυψη,
  // (2) Δημιουργία/Άνθρωπος, …") gets it as a nested numbered list, which scans on a phone.
  md = md.replace(
    /^( *)(\d+\.|[-*]) (\*\*[^*\n]+\*\*) ?((?:\(\d+\) [^()\n,]+, )+\(\d+\) [^()\n,]+?)\.?[ \t]*$/gm,
    (line, indent, marker, label, list) => {
      const items = list.split(/,\s*(?=\(\d+\) )/).map((s) => s.replace(/^\(\d+\) /, "").trim());
      if (items.length < 4 || items.some((s) => s.length > 40)) return line;
      const pad = indent + " ".repeat(marker.length + 1);
      return `${indent}${marker} ${label}\n` + items.map((s, i) => `${pad}${i + 1}. ${s}`).join("\n");
    },
  );
  // Numbered "**Label:** answer" items (shown as cards) get their answer as bullets, one per
  // sentence, which reads far better on a phone than a block of prose.
  md = md.replace(/^( *)(\d+\.) (\*\*.*?[:;;?]\*\*\*?) (\S.*)$/gm, (line, indent, marker, label, body) => {
    if (/^\*\([^)]*\)\*$/.test(body.trim())) return line;
    const pad = indent + " ".repeat(marker.length + 1);
    let points = sentences(body);
    // "**Οι 4 πηγές:** Αγία Γραφή, Παράδοση, Λογική, Εμπειρία." → one bullet per listed item.
    const count = Number(label.match(/\d+/)?.[0]);
    const listed = body.trim().replace(/\.$/, "").split(/,\s*/);
    if (points.length === 1 && count >= 2 && listed.length === count && listed.every((x) => x.length <= 40)) {
      points = listed;
    }
    return `${indent}${marker} ${label}\n` + points.map((s) => `${pad}- ${s}`).join("\n");
  });
  const h1 = (md.match(/^#\s+(.+)$/m)?.[1] ?? file).replace(/[*_`]/g, "").trim();
  const [title, subtitle] = LABELS[file] ?? [h1.split(/[:—]/)[0].trim(), ""];
  return { id: ids.get(file), title, subtitle, md: md.trimEnd() };
});

const nav = sections
  .map(
    (s) =>
      `<a class="nav-item" data-id="${s.id}" href="#${s.id}"><span class="nav-title">${escapeHtml(s.title)}</span>` +
      `<span class="nav-subtitle">${escapeHtml(s.subtitle)}</span></a>`,
  )
  .join("\n");
const content = sections.map((s) => `<script type="text/markdown" data-id="${s.id}">${s.md}\n</script>`).join("\n\n");

// ---------- Template ----------
let html;
if (existsSync(OUT)) {
  html = readFileSync(OUT, "utf8");
} else {
  const jobPath = resolve(process.cwd(), "job/index.html");
  if (!existsSync(jobPath)) {
    console.error("First build needs job/index.html as the layout template");
    process.exit(1);
  }
  html = fromJobTemplate(readFileSync(jobPath, "utf8"));
}

const replaceBetween = (src, open, close, body) => {
  const a = src.indexOf(open);
  const b = src.indexOf(close, a);
  if (a < 0 || b < 0) throw new Error(`Template marker ${open} not found`);
  return src.slice(0, a + open.length) + "\n" + body + "\n" + src.slice(b);
};
html = withEnhancements(html);
html = replaceBetween(html, "<!--nav-->", "<!--/nav-->", nav);
html = replaceBetween(html, "<!--content-->", "<!--/content-->", content);

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT, html);
console.log(`Wrote ${OUT} (${sections.length} sections from ${SRC})`);

// Splits Markdown prose into sentences: at ". ", "! ", "; " before a capital (or an opening
// bracket, quote or emphasis), but not after abbreviations ("Μ. Βασίλειος", "Εβδ. 1", "π.χ.")
// and never inside **bold** or *italics*. A sentence that is a whole parenthetical aside loses
// its brackets.
function sentences(text) {
  const ABBREVIATIONS = new Set(["εβδ", "δεκ", "νοε", "οκτ", "σεπ", "ιαν", "φεβ", "κεφ", "βλ", "πρβλ", "σ", "σσ", "στ", "αι", "π", "χ", "κ", "λπ", "ό", "οπ", "vs", "cf", "ed", "eds", "p", "pp", "ch"]);
  const parts = [];
  let start = 0;
  const re = /([.!;;])([)*_]*)\s+(?=[(«"*_]*[A-ZΑ-ΩΆΈΉΊΌΎΏ])/g;
  let m;
  while ((m = re.exec(text))) {
    const end = m.index + m[1].length + m[2].length;
    // Only a bare word right before the full stop can be an abbreviation ("όρια). Μπαίνει" is not).
    const word = text.slice(0, m.index).match(/([\p{L}]+)$/u)?.[1];
    if (m[1] === "." && word && (word.length <= 1 || ABBREVIATIONS.has(word.toLowerCase()))) continue;
    const piece = text.slice(start, end);
    const stars = (piece.match(/\*/g) ?? []).length;
    if (stars % 2 || ((piece.match(/\*\*/g) ?? []).length % 2)) continue;
    parts.push(piece.trim());
    start = re.lastIndex;
  }
  parts.push(text.slice(start).trim());
  return parts
    .filter(Boolean)
    .map((s) => (/^\([^()]*\)\.?$/.test(s) || /^\([^()]*\.\)$/.test(s) ? s.replace(/^\(/, "").replace(/\)(\.?)$/, "$1") : s));
}

// Quiz questions written as bold-numbered paragraphs ("**3.** Question", "**17. (Σωστό / Λάθος):**
// Statement", each followed by "- Α) …" options) become one numbered list. When the section has
// an answer key ("### Απαντήσεις …" then "1. **Β** · 2. **Δ** *(note)* · …"), each answer moves
// under its question and the key is dropped: the page marks the correct option, and shows any note
// or a true/false verdict under the question.
function quizToList(md) {
  const keyMatch = md.match(/^###\s+Απαντήσεις[^\n]*\n(1\.\s[^\n]*·[^\n]*)\n?/m);
  const key = new Map();
  if (keyMatch) {
    for (const part of keyMatch[1].split(/\s+·\s+(?=\d+\.\s)/)) {
      const m = part.match(/^(\d+)\.\s+(.+)$/);
      if (m) key.set(m[1], m[2].trim());
    }
  }
  const out = [];
  let pad = null; // indent of the current question's content, while inside one
  let answer = null;
  let found = 0;
  const endQuestion = () => {
    if (answer) out.push("", pad + answerHtml(answer));
    pad = answer = null;
  };
  for (const line of md.split("\n")) {
    const q = line.match(/^\*\*(\d+)\.\s*(?:\(([^)]*)\))?:?\*\*:?\s*(.*)$/);
    if (q) {
      endQuestion();
      found++;
      const marker = `${q[1]}. `;
      pad = " ".repeat(marker.length);
      answer = key.get(q[1]) ?? null;
      out.push(marker + (q[2] ? `*(${q[2]})* ` : "") + q[3]);
    } else if (pad !== null && /^[-*] /.test(line)) {
      out.push(pad + line);
    } else {
      if (pad !== null) endQuestion();
      out.push(line);
    }
  }
  endQuestion();
  let result = out.join("\n");
  if (found && keyMatch && key.size) {
    result = result
      .replace(keyMatch[0], "")
      .replace(/Προσπάθησε να απαντήσεις (?:πρώτα )?χωρίς να κοιτάξεις τις λύσεις στο τέλος του Μέρους \d+!?/g,
        "Η σωστή απάντηση κάθε ερώτησης είναι σημειωμένη με ✓.");
  }
  return result;
}

// "**Β** *(note)*" → the letter as data plus the note; anything else ("**Λάθος** *(why)*") as is.
function answerHtml(md) {
  const inline = (s) =>
    escapeHtml(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");
  const letter = md.match(/^\*\*([Α-ΩA-Z])\*\*\s*(.*)$/);
  if (letter) return `<div class="answer" data-letter="${letter[1]}">${inline(letter[2])}</div>`;
  return `<div class="answer">${inline(md)}</div>`;
}

// An ASCII flow diagram as an ordered list of cards, or null if the block isn't one.
function flowToHtml(body) {
  const steps = [];
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line || /^[│|▼↓\s]+$/.test(line)) continue;
    let m;
    if ((m = line.match(/^(\d+)\.\s+(.+)$/))) {
      const t = m[2].match(/^(.*?)\s*\(([^)]*)\)$/);
      steps.push({ n: m[1], title: t ? t[1] : m[2], meta: t ? t[2] : "", lead: [], points: [] });
    } else if (!steps.length) {
      return null;
    } else if ((m = line.match(/^→\s*(.+)$/))) {
      steps.at(-1).points.push(m[1]);
    } else {
      steps.at(-1).lead.push(line);
    }
  }
  if (steps.length < 2) return null;
  // One line: Markdown ends a raw HTML block at the first blank line.
  return (
    '<ol class="flow">' +
    steps
      .map(
        (s) =>
          '<li><div class="flow-card"><div class="flow-head">' +
          `<span class="flow-num">${s.n}</span><span class="flow-title">${escapeHtml(s.title)}</span>` +
          (s.meta ? `<span class="flow-meta">${escapeHtml(s.meta)}</span>` : "") +
          "</div>" +
          s.lead.map((l) => `<p class="flow-lead">${escapeHtml(l)}</p>`).join("") +
          (s.points.length ? `<ul>${s.points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>` : "") +
          "</div></li>",
      )
      .join("") +
    "</ol>"
  );
}

// Styles and a render hook on top of the /job/ reader, kept between <!--enhance--> markers in
// <head> so each build refreshes them: flow-diagram cards, and tables that wrap, turning into
// one card per row on phones (cells labelled with their column via data-label).
function withEnhancements(page) {
  const block = `<style>
  article th, article td { white-space: normal; vertical-align: top; }
  article pre { white-space: pre-wrap; overflow-wrap: anywhere; }
  article .flow { list-style: none; padding: 0; margin: 20px 0; }
  article .flow > li { margin: 0; }
  article .flow > li + li::before {
    content: "↓"; display: block; text-align: center;
    color: var(--accent); font-size: 18px; line-height: 1; padding: 8px 0;
  }
  article .flow-card {
    background: var(--quote-bg);
    border: 1px solid var(--border);
    border-left: 4px solid var(--accent);
    border-radius: 6px;
    padding: 14px 16px;
  }
  article .flow-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
  article .flow-num {
    flex: none; width: 24px; height: 24px; border-radius: 50%;
    display: inline-flex; align-items: center; justify-content: center;
    background: var(--accent); color: var(--bg); font-size: 13px; font-weight: 700;
  }
  article .flow-title { font-weight: 700; letter-spacing: 0.03em; }
  article .flow-meta { font-size: 0.85em; color: var(--muted); }
  article .flow-lead { margin: 10px 0 4px; font-style: italic; }
  article .flow ul { margin: 6px 0 0; padding-left: 20px; list-style: disc; }
  /* "**Label:** answer" list items: the label on its own line. */
  article .term { display: block; margin-bottom: 2px; }
  article li.term-item { margin: 10px 0; }
  /* Numbered lists of labelled items: one card per item, number badge beside the label. */
  article ol.cards { list-style: none; padding: 0; counter-reset: card; }
  article ol.cards > li {
    counter-increment: card;
    display: flow-root;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 14px;
    margin: 10px 0;
  }
  article ol.cards > li::before {
    content: counter(card);
    float: left;
    width: 24px; height: 24px; border-radius: 50%;
    margin: 0 10px 2px 0;
    display: flex; align-items: center; justify-content: center;
    background: var(--accent); color: var(--bg);
    font-size: 13px; font-weight: 700; line-height: 1;
  }
  article ol.cards .term { display: flow-root; }
  article ol.cards > li > p:first-child { margin-top: 0; }
  article ol.cards > li > p:last-child { margin-bottom: 0; }
  article ol.cards ul, article ol.cards ol { padding-left: 20px; margin: 8px 0 0; }
  article ol.cards ul { list-style: disc; }
  article p.list-note { margin: 8px 0 0; font-size: 0.94em; color: var(--muted); }
  /* Lists of short entries flow into columns. */
  article .compact { column-width: 8em; column-gap: 24px; margin: 8px 0 0; }
  article .compact > li { break-inside: avoid; margin: 2px 0; }
  /* Quiz: letter-marked options without bullets; the correct one highlighted and ticked. */
  article ol.cards ul.options, article ul.options { list-style: none; padding-left: 0; }
  article ul.options > li { display: flex; gap: 10px; margin: 4px -8px; padding: 4px 8px; border-radius: 6px; }
  article li.quiz-item > p:first-child { font-weight: 600; display: flow-root; }
  article .opt { flex: none; width: 1.2em; font-weight: 700; color: var(--accent); }
  article ul.options > li.correct { background: var(--active-bg); font-weight: 600; }
  article ul.options > li.correct::after {
    content: "✓"; margin-left: auto; padding-left: 8px; color: var(--accent); font-weight: 700;
  }
  article div.answer {
    margin: 10px 0 0;
    padding: 10px 12px;
    background: var(--quote-bg);
    border-left: 3px solid var(--accent);
    border-radius: 0 4px 4px 0;
  }
  article div.answer.answer-note { padding: 0; background: none; border: 0; font-size: 0.94em; color: var(--muted); }
  @media (max-width: 640px) {
    article table, article tbody, article tr, article td { display: block; }
    article table { border: 0; overflow: visible; font-size: 1em; }
    article thead { display: none; }
    article tr {
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 4px 14px;
      margin: 12px 0;
    }
    article td { border: 0; padding: 8px 0; }
    article td + td { border-top: 1px solid var(--border); }
    article td:first-child { font-weight: 600; }
    article td + td[data-label]::before {
      content: attr(data-label);
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 2px;
    }
  }
</style>
<script>
window.enhanceArticle = function (root) {
  root.querySelectorAll('table').forEach(function (table) {
    var heads = Array.from(table.querySelectorAll('thead th')).map(function (th) { return th.textContent.trim(); });
    table.querySelectorAll('tbody tr').forEach(function (tr) {
      Array.from(tr.children).forEach(function (td, i) { if (heads[i]) td.setAttribute('data-label', heads[i]); });
    });
  });
  // List items that open with a bold label ending in ":" or a question mark ("**Label:** …").
  function firstNode(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && !n.textContent.trim()) continue;
      return n;
    }
    return null;
  }
  root.querySelectorAll('li').forEach(function (li) {
    var host = firstNode(li);
    if (host && host.tagName === 'P') host = firstNode(host);
    // ***Label:*** renders as <em><strong>…</strong></em>.
    var isLabel = host && (host.tagName === 'STRONG' ||
      (host.tagName === 'EM' && host.children.length === 1 && host.firstElementChild.tagName === 'STRONG'));
    if (!isLabel) return;
    var after = host.nextSibling ? host.nextSibling.textContent : '';
    if (/[:;;?]\\s*$/.test(host.textContent) || /^\\s*:/.test(after)) {
      host.classList.add('term');
      li.classList.add('term-item');
    }
  });
  // Answer options ("- Α) …"): the letter is the marker, so the bullet goes.
  var OPTION = /^\\s*([Α-ΩA-Z])\\)\\s+/;
  root.querySelectorAll('ul').forEach(function (ul) {
    var items = Array.from(ul.children);
    if (items.length < 2 || !items.every(function (li) { return OPTION.test(li.textContent); })) return;
    ul.classList.add('options');
    items.forEach(function (li) {
      var t = li.firstChild;
      while (t && t.nodeType !== 3) t = t.firstChild;
      var m = t && t.textContent.match(OPTION);
      if (!m) return;
      t.textContent = t.textContent.slice(m[0].length);
      var letter = document.createElement('span');
      letter.className = 'opt';
      letter.textContent = m[1];
      var text = document.createElement('span');
      while (li.firstChild) text.appendChild(li.firstChild);
      li.appendChild(letter);
      li.appendChild(text);
    });
  });
  // A lone bullet right after a numbered list is a note on it, not another point.
  root.querySelectorAll('ol + ul').forEach(function (ul) {
    if (ul.children.length !== 1) return;
    var note = document.createElement('p');
    note.className = 'list-note';
    while (ul.firstElementChild.firstChild) note.appendChild(ul.firstElementChild.firstChild);
    ul.replaceWith(note);
  });
  // A letter answer marks its option; what's left of it (a note) stays under the options.
  root.querySelectorAll('div.answer[data-letter]').forEach(function (d) {
    var options = d.parentNode.querySelector(':scope > ul.options');
    if (!options) return;
    Array.from(options.children).forEach(function (li) {
      var opt = li.querySelector('.opt');
      if (!opt || opt.textContent !== d.dataset.letter) return;
      li.classList.add('correct');
      opt.setAttribute('aria-label', opt.textContent + ', σωστή απάντηση');
    });
    if (d.textContent.trim()) d.classList.add('answer-note');
    else d.remove();
  });
  root.querySelectorAll('ol').forEach(function (ol) {
    var items = Array.from(ol.children);
    var terms = items.filter(function (li) {
      if (li.querySelector(':scope > ul.options, :scope > div.answer')) li.classList.add('quiz-item');
      return li.classList.contains('term-item') || li.classList.contains('quiz-item');
    }).length;
    if (items.length >= 3 && terms / items.length >= 0.6) {
      ol.classList.add('cards');
      var start = parseInt(ol.getAttribute('start') || '1', 10);
      if (start > 1) ol.style.counterReset = 'card ' + (start - 1);
    }
  });
  root.querySelectorAll('ol, ul').forEach(function (list) {
    var items = Array.from(list.children);
    if (list.classList.contains('options')) return;
    if (items.length >= 4 && items.every(function (li) {
      return !li.querySelector('ul, ol') && li.textContent.trim().length <= 28;
    })) list.classList.add('compact');
  });
};
</script>`;
  if (!page.includes("<!--enhance-->")) {
    page = page.replace("</head>", "<!--enhance-->\n<!--/enhance-->\n</head>");
  }
  page = replaceBetween(page, "<!--enhance-->", "<!--/enhance-->", block);
  const render = "article.innerHTML = marked.parse(md);";
  const hook = "if (window.enhanceArticle) enhanceArticle(article);";
  if (!page.includes(hook)) {
    if (!page.includes(render)) throw new Error("Render call not found in page template");
    page = page.replace(render, `${render}\n    ${hook}`);
  }
  return page;
}

// Turns the /job/ reader into this page's shell: Greek labels, noindex, own theme key, markers.
function fromJobTemplate(job) {
  const swap = (src, from, to) => {
    if (!src.includes(from)) throw new Error(`job/index.html changed: "${from}" not found`);
    return src.split(from).join(to);
  };
  let t = job;
  t = swap(t, '<html lang="en">', '<html lang="el">');
  t = t.replace(
    /<title>[^<]*<\/title>/,
    '<meta name="robots" content="noindex, nofollow">\n<title>Θεολογία Ι — Οδηγός μελέτης τελικού</title>',
  );
  t = swap(t, "<h1>The Book of Job</h1>", "<h1>Θεολογία Ι</h1>");
  t = t.replace(
    /(<div class="brand">[\s\S]*?<p>)[^<]*(<\/p>)/,
    "$1Οδηγός μελέτης τελικού · ΘΕΟΛ 201, ΕΒΚ, Δεκέμβριος 2026$2",
  );
  t = swap(t, 'placeholder="Filter days…"', 'placeholder="Αναζήτηση…"');
  t = swap(t, "'job-theme'", `'${THEME_KEY}'`);
  t = swap(t, "← Previous", "← Προηγούμενο");
  t = swap(t, "Next →", "Επόμενο →");
  t = swap(t, 'aria-label="Previous section"', 'aria-label="Προηγούμενη ενότητα"');
  t = swap(t, 'aria-label="Next section"', 'aria-label="Επόμενη ενότητα"');
  t = swap(t, 'aria-label="Open section picker"', 'aria-label="Επιλογή ενότητας"');
  t = swap(t, 'aria-label="All sections"', 'aria-label="Όλες οι ενότητες"');

  // Nav list and Markdown blocks get markers so later builds replace only them.
  t = t.replace(/(<nav class="nav">)[\s\S]*?(<\/nav>)/, "$1<!--nav-->\n<!--/nav-->$2");
  const first = t.indexOf('<script type="text/markdown"');
  const lastEnd = t.lastIndexOf('<script type="text/markdown"');
  const end = t.indexOf("</script>", lastEnd) + "</script>".length;
  if (first < 0 || lastEnd < 0) throw new Error("job/index.html has no Markdown blocks");
  t = t.slice(0, first) + "<!--content-->\n<!--/content-->" + t.slice(end);
  return t;
}
