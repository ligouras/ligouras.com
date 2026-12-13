/* /theology/ reader: footnote sheet, TOC sheet, theme, text size, progress. No dependencies.
   Without JS the page still works: footnote numbers link to the notes, the TOC is inline. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement, body = document.body;
  var store = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  // ---------- Theme ----------
  $("theme-btn").addEventListener("click", function () {
    var cur = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    var next = cur === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    store("theo-theme", next);
    var meta = document.querySelectorAll('meta[name="theme-color"]');
    meta.forEach(function (m) { m.content = next === "dark" ? "#121110" : "#f7f4ee"; m.removeAttribute("media"); });
  });

  // ---------- Text size: panel with A−/A+ and a 5-step slider ----------
  var sizes = [16, 17, 18, 20, 22], DEFAULT = 2;
  var names = ["Πολύ μικρό", "Μικρό", "Κανονικό", "Μεγάλο", "Πολύ μεγάλο"];
  var sizeBtn = $("size-btn"), panel = $("size-panel"), range = $("size-range");
  var cur = Math.round(parseFloat(getComputedStyle(root).fontSize)) || sizes[DEFAULT];
  var idx = sizes.reduce(function (best, v, i) { return Math.abs(v - cur) < Math.abs(sizes[best] - cur) ? i : best; }, DEFAULT);

  function renderSize() {
    range.value = idx;
    range.setAttribute("aria-valuetext", names[idx]);
    $("size-value").textContent = names[idx];
    $("size-dec").disabled = idx === 0;
    $("size-inc").disabled = idx === sizes.length - 1;
    $("size-reset").hidden = idx === DEFAULT;
    panel.querySelector(".ticks").style.setProperty("--fill", (idx / (sizes.length - 1)) * 100 + "%");
    var ticks = panel.querySelectorAll(".ticks i");
    for (var i = 0; i < ticks.length; i++) ticks[i].style.background = i <= idx ? "var(--accent)" : "";
  }
  function setSize(i) {
    i = Math.max(0, Math.min(sizes.length - 1, i));
    if (i === idx) return;
    idx = i;
    // keep the reader's place while the text reflows
    var anchor = firstVisible(), offset = anchor ? anchor.getBoundingClientRect().top : 0;
    root.style.setProperty("--size", sizes[idx] + "px");
    store("theo-size", sizes[idx]);
    if (anchor) window.scrollBy(0, anchor.getBoundingClientRect().top - offset);
    renderSize();
  }
  function togglePanel(open, focus) {
    panel.hidden = !open;
    sizeBtn.setAttribute("aria-expanded", String(open));
    if (open && focus) range.focus({ preventScroll: true });
  }
  // keyboard activation (detail 0) moves focus into the panel; a tap leaves it on the button
  sizeBtn.addEventListener("click", function (e) { togglePanel(panel.hidden, e.detail === 0); });
  $("size-dec").addEventListener("click", function () { setSize(idx - 1); });
  $("size-inc").addEventListener("click", function () { setSize(idx + 1); });
  $("size-reset").addEventListener("click", function () { setSize(DEFAULT); });
  range.addEventListener("input", function () { setSize(Number(range.value)); });
  document.addEventListener("click", function (e) {
    if (!panel.hidden && !panel.contains(e.target) && !sizeBtn.contains(e.target)) togglePanel(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) { togglePanel(false); sizeBtn.focus(); }
  });
  renderSize();

  function firstVisible() {
    var els = document.querySelectorAll("article > *, .notes li, .bib li");
    for (var i = 0; i < els.length; i++) if (els[i].getBoundingClientRect().bottom > 60) return els[i];
    return null;
  }

  // ---------- Sheets (TOC and footnotes) ----------
  var scrim = $("scrim"), sheet = $("sheet"), tocBtn = $("toc-btn");
  var lastFocus = null, activeRef = null;

  function openScrim() { scrim.hidden = false; body.classList.add("locked"); }
  function closeAll(restoreFocus) {
    var wasOpen = !sheet.hidden || body.classList.contains("toc-open");
    sheet.hidden = true;
    body.classList.remove("toc-open", "locked");
    tocBtn.setAttribute("aria-expanded", "false");
    scrim.hidden = true;
    if (activeRef) { activeRef.classList.remove("active"); activeRef = null; }
    if (wasOpen && restoreFocus !== false && lastFocus) lastFocus.focus({ preventScroll: true });
  }

  tocBtn.addEventListener("click", function () {
    if (body.classList.contains("toc-open")) return closeAll();
    closeAll(false);
    togglePanel(false);
    lastFocus = tocBtn;
    body.classList.add("toc-open");
    tocBtn.setAttribute("aria-expanded", "true");
    openScrim();
    var cur = document.querySelector(".toc a.current") || document.querySelector(".toc a");
    if (cur) { cur.scrollIntoView({ block: "center" }); cur.focus({ preventScroll: true }); }
  });
  $("toc-close").addEventListener("click", function () { closeAll(); });
  $("toc").addEventListener("click", function (e) {
    if (e.target.closest("a") && body.classList.contains("toc-open")) closeAll(false);
  });

  document.addEventListener("click", function (e) {
    var a = e.target.closest(".fnref a");
    if (!a) return;
    var note = document.getElementById(a.getAttribute("href").slice(1));
    if (!note) return;
    e.preventDefault();
    closeAll(false);
    lastFocus = a;
    activeRef = a;
    a.classList.add("active");
    var clone = (note.querySelector(".note") || note).cloneNode(true);
    $("sheet-n").textContent = "Σημείωση " + a.textContent;
    var bodyEl = $("sheet-body");
    bodyEl.innerHTML = "";
    while (clone.firstChild) bodyEl.appendChild(clone.firstChild);
    sheet.hidden = false;
    openScrim();
    $("sheet-close").focus({ preventScroll: true });
  });
  $("sheet-close").addEventListener("click", function () { closeAll(); });
  $("sheet-body").addEventListener("click", function (e) { if (e.target.closest("a")) closeAll(false); });
  scrim.addEventListener("click", function () { closeAll(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });

  // ---------- Progress, bar state, current section ----------
  var bar = $("bar"), progress = $("progress"), article = $("text");
  var tocLinks = [].slice.call(document.querySelectorAll(".toc a"));
  var targets = tocLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var ticking = false;
  function update() {
    ticking = false;
    var y = window.scrollY, vh = window.innerHeight;
    bar.classList.toggle("scrolled", y > 120);
    var start = article.offsetTop, end = start + article.offsetHeight - vh;
    var p = end > start ? Math.min(1, Math.max(0, (y - start) / (end - start))) : 0;
    progress.style.width = (p * 100).toFixed(2) + "%";
    var cur = -1;
    for (var i = 0; i < targets.length; i++) {
      if (targets[i] && targets[i].getBoundingClientRect().top < vh * 0.3) cur = i;
    }
    tocLinks.forEach(function (a, i) {
      var on = i === cur;
      a.classList.toggle("current", on);
      if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update);
  update();
})();
