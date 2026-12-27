/* /theology/ reader: footnote sheet, TOC sheet, theme, text size, progress. No dependencies.
   Without JS the page still works: footnote numbers link to the notes, the TOC is inline. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement, body = document.body, bar = $("bar");
  var store = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  // ---------- Theme ----------
  $("theme-btn").addEventListener("click", function () {
    var cur = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    var next = cur === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    store("theo-theme", next);
    var meta = document.querySelectorAll('meta[name="theme-color"]');
    meta.forEach(function (m) { m.content = next === "dark" ? "#171513" : "#f8f5ef"; m.removeAttribute("media"); });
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
    if (typeof hidePop === "function") hidePop(false);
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
  // Desktop (>= 1080px): the TOC is a left sidebar toggled by the menu button (open by default)
  var wide = matchMedia("(min-width: 1080px)");
  function sidebarOpen() { return wide.matches && !root.classList.contains("sidebar-closed"); }
  function syncTocBtn() {
    tocBtn.setAttribute("aria-expanded", String(sidebarOpen() || body.classList.contains("toc-open")));
    tocBtn.setAttribute("aria-label", wide.matches ? (sidebarOpen() ? "Απόκρυψη περιεχομένων" : "Εμφάνιση περιεχομένων") : "Περιεχόμενα");
  }

  function closeAll(restoreFocus) {
    var wasOpen = !sheet.hidden || body.classList.contains("toc-open");
    sheet.hidden = true;
    body.classList.remove("toc-open", "locked");
    syncTocBtn();
    scrim.hidden = true;
    if (activeRef) { activeRef.classList.remove("active"); activeRef = null; }
    if (wasOpen && restoreFocus !== false && lastFocus) lastFocus.focus({ preventScroll: true });
  }

  tocBtn.addEventListener("click", function () {
    if (wide.matches) {
      var closed = root.classList.toggle("sidebar-closed");
      store("theo-sidebar", closed ? "closed" : "open");
      syncTocBtn();
      return;
    }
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
  // crossing the breakpoint: drop the phone sheet, update the button
  wide.addEventListener("change", function () { closeAll(false); syncTocBtn(); });
  syncTocBtn();

  // ---------- Footnotes: bottom sheet on phones, popover at the marker on wider screens ----------
  var popWide = matchMedia("(min-width: 720px)");
  var canHover = matchMedia("(hover: hover) and (pointer: fine)");
  var pop = document.createElement("div");
  pop.className = "pop";
  pop.hidden = true;
  pop.tabIndex = -1;
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-labelledby", "pop-n");
  pop.innerHTML = '<span class="pop-arrow" aria-hidden="true"></span><div class="pop-n" id="pop-n"></div><div class="pop-body"></div>';
  body.appendChild(pop);
  var popRef = null, popPinned = false, hoverTimer = null, leaveTimer = null;

  function noteFor(a) {
    var li = document.getElementById(a.getAttribute("href").slice(1));
    return li && (li.querySelector(".note") || li);
  }
  function fillNote(target, a) {
    // A note that only says «Αυτ.» carries the source in a <template>: shown alone, it needs it
    var li = document.getElementById(a.getAttribute("href").slice(1));
    var full = li && li.querySelector("template.standalone");
    var clone = full ? full.content.cloneNode(true) : noteFor(a).cloneNode(true);
    target.innerHTML = "";
    while (clone.firstChild) target.appendChild(clone.firstChild);
  }

  function showPop(a, pinned) {
    clearTimeout(hoverTimer); clearTimeout(leaveTimer);
    if (popRef && popRef !== a) popRef.classList.remove("active");
    popRef = a;
    popPinned = pinned;
    a.classList.add("active");
    pop.querySelector(".pop-n").textContent = "Σημείωση " + a.textContent;
    fillNote(pop.querySelector(".pop-body"), a);
    pop.hidden = false;
    placePop();
  }
  function placePop() {
    var r = popRef.getBoundingClientRect();
    var vw = root.clientWidth, vh = window.innerHeight, barH = bar.offsetHeight;
    var w = Math.min(420, vw - 32);
    pop.style.width = w + "px";
    var cx = r.left + r.width / 2;
    var left = Math.max(16, Math.min(cx - w / 2, vw - w - 16));
    var h = pop.offsetHeight;
    // below the marker's line by default; above it when there is no room below
    var below = r.bottom + 12 + h <= vh - 8 || r.top - 12 - h < barH + 8;
    var top = below ? r.bottom + 10 : r.top - 10 - h;
    pop.style.left = left + window.scrollX + "px";
    pop.style.top = top + window.scrollY + "px";
    pop.classList.toggle("above", !below);
    pop.querySelector(".pop-arrow").style.left = Math.max(16, Math.min(cx - left, w - 16)) + "px";
  }
  function hidePop(restoreFocus) {
    clearTimeout(hoverTimer); clearTimeout(leaveTimer);
    if (!popRef) return;
    var ref = popRef;
    ref.classList.remove("active");
    popRef = null;
    popPinned = false;
    pop.hidden = true;
    if (restoreFocus && pop.contains(document.activeElement)) ref.focus({ preventScroll: true });
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest(".fnref a");
    if (a && noteFor(a)) {
      e.preventDefault();
      if (popWide.matches) {
        if (popRef === a && popPinned) return hidePop(true);
        closeAll(false);
        showPop(a, true);
        if (e.detail === 0) pop.focus({ preventScroll: true });   // keyboard: move into the note
        return;
      }
      closeAll(false);
      lastFocus = a;
      activeRef = a;
      a.classList.add("active");
      $("sheet-n").textContent = "Σημείωση " + a.textContent;
      fillNote($("sheet-body"), a);
      sheet.hidden = false;
      openScrim();
      $("sheet-close").focus({ preventScroll: true });
      return;
    }
    if (popRef && !pop.contains(e.target)) hidePop(false);
  });
  // a link inside the popover (e.g. to the bibliography) navigates and closes it
  pop.addEventListener("click", function (e) { if (e.target.closest("a")) hidePop(false); });

  // hover preview with a short delay; moving into the popover keeps it open
  document.addEventListener("mouseover", function (e) {
    if (!canHover.matches || !popWide.matches) return;
    var a = e.target.closest(".fnref a");
    if (a) {
      clearTimeout(leaveTimer);
      if (popRef !== a && !popPinned) {
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(function () { showPop(a, false); }, 250);
      }
    } else if (pop.contains(e.target)) {
      clearTimeout(leaveTimer);
    }
  });
  document.addEventListener("mouseout", function (e) {
    var from = e.target.closest && e.target.closest(".fnref a, .pop");
    if (!from) return;
    var to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest(".fnref a, .pop") : null;
    if (to && (to === pop || to === popRef || to === from)) return;
    clearTimeout(hoverTimer);
    if (popRef && !popPinned) leaveTimer = setTimeout(function () { hidePop(false); }, 200);
  });

  window.addEventListener("resize", function () { hidePop(false); });
  popWide.addEventListener("change", function () { hidePop(false); closeAll(false); });

  $("sheet-close").addEventListener("click", function () { closeAll(); });
  $("sheet-body").addEventListener("click", function (e) { if (e.target.closest("a")) closeAll(false); });
  scrim.addEventListener("click", function () { closeAll(); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (popRef) hidePop(true); else closeAll();
  });

  // ---------- Progress, bar state, current section ----------
  var progress = $("progress"), article = $("text");
  var tocLinks = [].slice.call(document.querySelectorAll(".toc a"));
  var targets = tocLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var ticking = false, lastCur = -2;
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
    if (cur !== lastCur) {
      lastCur = cur;
      var nav = $("toc"), link = tocLinks[cur];
      if (sidebarOpen() && link) {
        var r = link.getBoundingClientRect(), nr = nav.getBoundingClientRect();
        if (r.top < nr.top + 40 || r.bottom > nr.bottom - 40) nav.scrollTop += r.top - nr.top - nr.height / 3;
      }
    }
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update);
  update();
})();
