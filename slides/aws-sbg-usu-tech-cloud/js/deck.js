/* =========================================================
   Deck engine — navigasi, step reveal, footer, overlay, presenter view
   Mode:
     index.html              → layar utama (proyektor)
     index.html?presenter    → presenter view (dibuka via tombol P)
     index.html?embed        → dipakai iframe preview di presenter view
   ========================================================= */
(function () {
  "use strict";

  const CFG = window.DECK_CONFIG || {};
  const params = new URLSearchParams(location.search);
  const MODE = params.has("presenter") ? "presenter" : params.has("embed") ? "embed" : "main";
  const root = document.documentElement;
  const BASE = location.href.split(/[?#]/)[0];
  if (MODE === "embed") root.classList.add("embed");

  const hasWebGL = (() => {
    try {
      const c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
    } catch (e) { return false; }
  })();
  if (!hasWebGL || !window.THREE) root.classList.add("no-webgl");
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) window.__reducedMotion = true;

  const stage = document.getElementById("stage");
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const linkify = (t) => esc(t).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  const mmss = (s) => `${pad(Math.floor(Math.max(0, s) / 60))}:${pad(Math.max(0, s) % 60)}`;

  /* ---------- 1. Duplikasi slide Live Clinic dari config ---------- */
  (function buildClinic() {
    const tpl = $("section.slide[data-clinic-template]", stage);
    if (!tpl) return;
    const teams = (CFG.clinicTeams && CFG.clinicTeams.length) ? CFG.clinicTeams : [{ name: "Tim", shot: "tim" }];
    teams.forEach((t, i) => {
      const html = tpl.outerHTML
        .replace(/\{\{name\}\}/g, esc(t.name))
        .replace(/\{\{shot\}\}/g, esc(t.shot || slug(t.name)));
      const wrap = document.createElement("div");
      wrap.innerHTML = html;
      const s = wrap.firstElementChild;
      s.removeAttribute("data-clinic-template");
      s.dataset.id = "s21-" + (i + 1);
      tpl.parentNode.insertBefore(s, tpl);
    });
    tpl.remove();
  })();

  /* ---------- 2. Index slide + hitung jumlah step ---------- */
  const slides = $$(":scope > section.slide", stage);
  const N = slides.length;
  slides.forEach((s) => {
    let max = parseInt(s.dataset.steps || "0", 10) || 0;
    $$("[data-step],[data-strike-step],[data-dim-step],[data-off-step]", s).forEach((el) => {
      ["step", "strikeStep", "dimStep", "offStep"].forEach((k) => {
        if (el.dataset[k]) max = Math.max(max, parseInt(el.dataset[k], 10) || 0);
      });
    });
    s._max = max;
    const notes = $("aside.notes", s);
    s._notes = notes ? notes.textContent.trim() : "";
  });

  /* ---------- 3. Ilustrasi (auto-load, fallback placeholder) ---------- */
  function initIllus() {
    $$(".illu[data-img]", stage).forEach((el) => {
      const name = el.dataset.img;
      const dir = el.dataset.dir || "assets/ilustrasi";
      const desc = el.dataset.desc || "";
      const photo = el.dataset.photo;
      // placeholder dulu, diganti kalau gambar ketemu
      if (desc) {
        el.classList.add("missing");
        el.innerHTML = `<div class="ph-name">${esc(dir)}/${esc(name)}.webp</div><div class="ph-desc">${esc(desc)}</div>`;
      }
      const candidates = [];
      if (photo) ["jpg", "jpeg", "png", "webp"].forEach((e) => candidates.push({ src: `${dir}/${photo}.${e}`, photo: true }));
      ["webp", "png", "jpg", "jpeg"].forEach((e) => candidates.push({ src: `${dir}/${name}.${e}`, photo: false }));
      (function tryLoad(i) {
        if (i >= candidates.length) return;
        const img = new Image();
        img.onload = () => {
          el.classList.remove("missing");
          if (candidates[i].photo) el.classList.add("photo");
          el.innerHTML = "";
          img.alt = "";
          img.draggable = false;
          el.appendChild(img);
        };
        img.onerror = () => tryLoad(i + 1);
        img.src = candidates[i].src;
      })(0);
    });
  }

  /* ---------- 4. QR code (offline) ---------- */
  function initQR() {
    $$(".qr[data-url-key]", stage).forEach((el) => {
      const key = el.dataset.urlKey;
      const url = CFG[key];
      if (!url || typeof window.qrcode !== "function") {
        el.classList.add("empty");
        el.textContent = `QR: isi "${key}" di js/config.js`;
        return;
      }
      const q = window.qrcode(0, "M");
      q.addData(url);
      q.make();
      const n = q.getModuleCount();
      let d = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      el.innerHTML = `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}" fill="#0B1530"/></svg>`;
    });
  }

  /* ---------- 5. Three.js scene manager ---------- */
  const Scenes = {
    inst: new Map(),
    activate(slide, st) {
      this.inst.forEach((sc, s) => { if (s !== slide) sc.stop(); });
      const key = slide.dataset.scene;
      if (!key || MODE !== "main" || root.classList.contains("no-webgl")) return;
      const factory = window.DeckScenes && window.DeckScenes[key];
      if (!factory) return;
      let sc = this.inst.get(slide);
      if (!sc) {
        const host = $("[data-scene-host]", slide);
        if (!host) return;
        try { sc = factory(host); } catch (e) { console.error("[deck] scene gagal:", e); root.classList.add("no-webgl"); return; }
        this.inst.set(slide, sc);
      }
      if (sc.setStep) sc.setStep(st);
      sc.start();
    },
    resize() { this.inst.forEach((sc) => sc.resize && sc.resize()); }
  };

  /* ---------- 6. Footer ---------- */
  const footer = $("#footer");
  const fCount = $(".f-count", footer), fChips = $(".f-chips", footer), fPrev = $(".f-prev", footer),
        fNext = $(".f-next", footer), fDots = $(".f-dots", footer), prog = $("#progress", footer);
  fChips.innerHTML = (CFG.chapters || []).map((c) => `<span class="f-chip" data-ch="${esc(c.id)}">${esc(c.label)}</span>`).join("");

  /* ---------- 7. State & render ---------- */
  let cur = 0, step = 0;

  function parseHash() {
    const m = location.hash.match(/^#\/(\d+)(?:\/(\d+))?/);
    if (m) {
      cur = clamp(parseInt(m[1], 10) - 1, 0, N - 1);
      step = clamp(parseInt(m[2] || "0", 10), 0, slides[cur]._max);
    }
  }

  function applySteps(s, st) {
    s.dataset.curStep = st;
    $$("[data-step]", s).forEach((el) => el.classList.toggle("on", +el.dataset.step <= st));
    $$("[data-strike-step]", s).forEach((el) => el.classList.toggle("struck", +el.dataset.strikeStep <= st));
    $$("[data-dim-step]", s).forEach((el) => el.classList.toggle("dim", +el.dataset.dimStep <= st));
    $$("[data-off-step]", s).forEach((el) => el.classList.toggle("off", +el.dataset.offStep <= st));
  }

  function render() {
    slides.forEach((s, i) => s.classList.toggle("active", i === cur));
    const s = slides[cur];
    applySteps(s, step);

    fCount.textContent = `${pad(cur + 1)} / ${pad(N)}`;
    prog.style.width = ((cur + 1) / N) * 100 + "%";
    footer.classList.toggle("cover-mode", s.hasAttribute("data-no-footer"));
    $$(".f-chip", fChips).forEach((c) => c.classList.toggle("active", c.dataset.ch === s.dataset.chapter));
    fPrev.textContent = cur > 0 ? "← " + slides[cur - 1].dataset.title : "";
    fNext.innerHTML = cur < N - 1 ? "NEXT → " + esc(slides[cur + 1].dataset.title) : "END";
    fDots.innerHTML = s._max > 0 ? Array.from({ length: s._max }, (_, k) => `<i class="${k < step ? "on" : ""}"></i>`).join("") : "";

    Scenes.activate(s, step);

    if (MODE === "main") {
      try { history.replaceState(null, "", `#/${cur + 1}/${step}`); } catch (e) { /* file:// kadang menolak */ }
      broadcast();
    }
    if (notesOpen) updateNotes();
    if (gridOpen) markGrid();
  }

  function next() {
    if (step < slides[cur]._max) step++;
    else if (cur < N - 1) { cur++; step = 0; }
    render();
  }
  function prev() {
    if (step > 0) step--;
    else if (cur > 0) { cur--; step = slides[cur]._max; }
    render();
  }
  function go(i, st) { cur = clamp(i, 0, N - 1); step = clamp(st || 0, 0, slides[cur]._max); render(); }

  /* ---------- 8. Scale stage ---------- */
  function fit() {
    const sc = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    window.__deckScale = sc;
    stage.style.transform = `translate(-50%, -50%) scale(${sc})`;
    Scenes.resize();
  }
  window.addEventListener("resize", fit);

  /* ---------- 9. Overlays, toast, timer, poll, demo ---------- */
  const toastEl = $("#toast");
  let toastT = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  let notesOpen = false, gridOpen = false;
  const notesEl = $("#notes-overlay"), gridEl = $("#grid-overlay"), blankEl = $("#blank"), helpEl = $("#help");
  $(".n-body", notesEl).style.whiteSpace = "pre-line";
  function updateNotes() {
    const s = slides[cur];
    $(".n-title", notesEl).textContent = `Notes · ${pad(cur + 1)} / ${pad(N)} · ${s.dataset.title}`;
    $(".n-body", notesEl).innerHTML = linkify(s._notes || "—");
  }
  function toggleNotes(force) {
    notesOpen = force != null ? force : !notesOpen;
    notesEl.classList.toggle("show", notesOpen);
    if (notesOpen) updateNotes();
  }
  function buildGrid() {
    gridEl.innerHTML = (CFG.chapters || []).map((ch) => {
      const items = slides.map((s, i) => ({ s, i })).filter((o) => o.s.dataset.chapter === ch.id);
      return `<h4>${esc(ch.label)}</h4><div class="g-list">${items.map((o) =>
        `<div class="g-item" data-i="${o.i}"><span>${pad(o.i + 1)}</span>${esc(o.s.dataset.title)}</div>`).join("")}</div>`;
    }).join("");
    gridEl.addEventListener("click", (e) => {
      const it = e.target.closest(".g-item");
      if (!it) return;
      toggleGrid(false);
      go(+it.dataset.i, 0);
    });
  }
  function markGrid() { $$(".g-item", gridEl).forEach((it) => it.classList.toggle("current", +it.dataset.i === cur)); }
  function toggleGrid(force) {
    gridOpen = force != null ? force : !gridOpen;
    gridEl.classList.toggle("show", gridOpen);
    if (gridOpen) markGrid();
  }
  function toggleBlank() { blankEl.classList.toggle("show"); }
  function toggleHelp() { helpEl.classList.toggle("show"); }
  function toggleFull() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    else document.exitFullscreen && document.exitFullscreen();
  }

  const timers = new Map();
  function paintTimer(el, t) {
    el.textContent = mmss(t.rem);
    el.classList.toggle("running", t.run);
    el.classList.toggle("warn", t.rem <= 60);
  }
  function getTimer() {
    const el = $(".timer[data-seconds]", slides[cur]);
    if (!el) return null;
    let t = timers.get(el);
    if (!t) { t = { rem: +el.dataset.seconds, run: false, id: null }; timers.set(el, t); }
    return { el, t };
  }
  function toggleTimer() {
    const g = getTimer();
    if (!g) return toast("Nggak ada timer di slide ini");
    const { el, t } = g;
    if (t.rem <= 0) t.rem = +el.dataset.seconds;
    t.run = !t.run;
    clearInterval(t.id);
    if (t.run) {
      t.id = setInterval(() => {
        t.rem--;
        if (t.rem <= 0) { clearInterval(t.id); t.run = false; toast("⏰ Waktu habis"); }
        paintTimer(el, t);
      }, 1000);
    }
    paintTimer(el, t);
  }
  function resetTimer() {
    const g = getTimer();
    if (!g) return;
    clearInterval(g.t.id);
    g.t.run = false;
    g.t.rem = +g.el.dataset.seconds;
    paintTimer(g.el, g.t);
    toast("Timer di-reset");
  }

  function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); setTimeout(() => el.classList.remove("bump"), 220); }
  function poll(k) {
    const s = slides[cur];
    if (!s.hasAttribute("data-poll")) return false;
    if (step < s._max) { step = s._max; render(); }
    const el = $(`.poll-count[data-key="${k}"]`, s);
    if (!el) return false;
    el.textContent = (+el.textContent || 0) + 1;
    bump(el);
    return true;
  }
  function pollReset() {
    const s = slides[cur];
    if (!s.hasAttribute("data-poll")) return false;
    $$(".poll-count", s).forEach((el) => (el.textContent = "0"));
    return true;
  }
  function counter(d) {
    const s = slides[cur];
    if (!s.hasAttribute("data-counter")) return false;
    const el = $(".live-counter", s);
    el.textContent = Math.max(0, (+el.textContent || 0) + d);
    bump(el);
    return true;
  }

  function copyText(text) {
    const done = () => toast("✓ Ter-copy ✓");
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("Copy gagal"); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }
  function demoAction(slide) {
    const s = slide || slides[cur];
    if (s.dataset.copy) {
      const tpl = document.querySelector(s.dataset.copy);
      if (tpl) copyText((tpl.content ? tpl.content.textContent : tpl.textContent).trim());
      return;
    }
    if (s.dataset.open) {
      const keys = s.dataset.open.split(",").map((k) => k.trim()).filter(Boolean);
      s._openIdx = s._openIdx || 0;
      const key = keys[s._openIdx % keys.length];
      const url = CFG[key];
      s._openIdx++;
      if (!url) { toast(`Isi "${key}" di js/config.js dulu`); return; }
      window.open(url, "_blank");
      const nextKey = keys[s._openIdx % keys.length];
      toast(keys.length > 1 ? `Dibuka: ${url.replace(/^https?:\/\//, "")} · tekan D lagi → ${(CFG[nextKey] || nextKey).replace(/^https?:\/\//, "")}` : `Dibuka: ${url}`);
      return;
    }
    toast("Nggak ada aksi demo di slide ini");
  }

  /* Talk show: lompati slide follow-up (data-followup) → slide inti berikutnya */
  function skipFollowup() {
    for (let i = cur + 1; i < N; i++) if (!slides[i].hasAttribute("data-followup")) return go(i, 0);
    go(N - 1, 0);
  }

  /* ---------- 10. Keyboard ---------- */
  function handleKey(key) {
    switch (key) {
      case "ArrowRight": case "ArrowDown": case " ": case "PageDown": case "Enter": next(); break;
      case "ArrowLeft": case "ArrowUp": case "PageUp": case "Backspace": prev(); break;
      case "Home": go(0, 0); break;
      case "End": go(N - 1, 0); break;
      case "p": case "P": openPresenter(); break;
      case "n": case "N": toggleNotes(); break;
      case "g": case "G": toggleGrid(); break;
      case "b": case "B": case ".": toggleBlank(); break;
      case "f": case "F": toggleFull(); break;
      case "t": case "T": toggleTimer(); break;
      case "r": case "R": resetTimer(); break;
      case "d": case "D": demoAction(); break;
      case "s": case "S": skipFollowup(); break;
      case "?": case "h": case "H": toggleHelp(); break;
      case "1": case "2": case "3": return poll(key);
      case "0": return pollReset();
      case "+": case "=": return counter(1);
      case "-": case "_": return counter(-1);
      case "Escape":
        toggleGrid(false); toggleNotes(false); helpEl.classList.remove("show"); blankEl.classList.remove("show");
        break;
      default: return false;
    }
    return true;
  }

  /* ---------- 11. Presenter link (layar utama ⇄ presenter) ---------- */
  let presWin = null;
  function openPresenter() {
    if (MODE !== "main") return;
    if (presWin && !presWin.closed) { presWin.close(); presWin = null; toast("Presenter view ditutup"); return; }
    presWin = window.open(`${BASE}?presenter#/${cur + 1}/${step}`, "deck-presenter", "width=1440,height=900");
    if (!presWin) toast("Popup diblokir — izinkan popup untuk halaman ini");
    else toast("Presenter view dibuka di window baru · tutup: Esc di presenter, atau P lagi di sini");
  }
  function broadcast() {
    if (presWin && !presWin.closed) {
      try { presWin.postMessage({ type: "deck-state", cur, step }, "*"); } catch (e) { /* ignore */ }
    }
  }

  window.addEventListener("message", (e) => {
    const m = e.data || {};
    if (MODE === "main") {
      if (m.type === "deck-hello") { presWin = e.source; broadcast(); }
      else if (m.type === "deck-key") handleKey(m.key);
      else if (m.type === "deck-go") go(m.cur, m.step);
    } else if (MODE === "embed") {
      if (m.type === "deck-goto") { cur = clamp(m.cur, 0, N - 1); step = clamp(m.step, 0, slides[cur]._max); render(); }
    }
  });

  /* ---------- 12. Presenter view ---------- */
  function buildPresenter() {
    root.classList.add("presenter-mode");
    stage.style.display = "none";
    footer.style.display = "none";
    const ui = document.createElement("div");
    ui.id = "presenter";
    ui.innerHTML = `
      <header>
        <div class="p-title"></div>
        <div class="p-clock"><span class="p-until"></span><span class="p-elapsed" title="R = reset">00:00</span><span class="p-now"></span><button class="p-close" type="button">✕ Tutup presenter <kbd>Esc</kbd></button></div>
      </header>
      <main>
        <section class="p-cur">
          <div class="p-label">SEKARANG <span class="p-pos"></span></div>
          <div class="p-frame"><iframe class="if-cur" title="current"></iframe></div>
        </section>
        <section class="p-side">
          <div class="p-label p-next-label">NEXT</div>
          <div class="p-frame p-small"><iframe class="if-next" title="next"></iframe></div>
          <div class="p-label">NOTES</div>
          <div class="p-notes"></div>
        </section>
      </main>
      <footer>→ / Space next · ← back · <b>Esc tutup presenter</b> · S skip follow-up · B blank · D buka link slide · R reset timer sesi · G grid · 1/2/3 poll</footer>`;
    document.body.appendChild(ui);

    const ifCur = $(".if-cur", ui), ifNext = $(".if-next", ui);
    const pTitle = $(".p-title", ui), pPos = $(".p-pos", ui), pNotes = $(".p-notes", ui),
          pNextLabel = $(".p-next-label", ui), pNow = $(".p-now", ui), pElapsed = $(".p-elapsed", ui), pUntil = $(".p-until", ui);
    let sessionStart = Date.now();
    function closePresenter() {
      window.close();
      // kalau presenter dibuka manual (bukan via P), window.close() ditolak browser → balik ke deck biasa
      setTimeout(() => { location.href = `${BASE}#/${cur + 1}/${step}`; }, 150);
    }
    $(".p-close", ui).addEventListener("click", closePresenter);

    function nextState() {
      if (step < slides[cur]._max) return { c: cur, s: step + 1, label: `NEXT STEP · klik ${step + 1}/${slides[cur]._max}` };
      if (cur < N - 1) return { c: cur + 1, s: 0, label: `NEXT SLIDE · ${slides[cur + 1].dataset.title}` };
      return { c: cur, s: step, label: "END" };
    }
    function postFrames() {
      const nx = nextState();
      try { ifCur.contentWindow.postMessage({ type: "deck-goto", cur, step }, "*"); } catch (e) {}
      try { ifNext.contentWindow.postMessage({ type: "deck-goto", cur: nx.c, step: nx.s }, "*"); } catch (e) {}
    }
    function pRender() {
      const s = slides[cur];
      const nx = nextState();
      pTitle.textContent = s.dataset.title;
      pPos.textContent = `· ${pad(cur + 1)} / ${pad(N)}${s._max ? ` · step ${step}/${s._max}` : ""}`;
      pNextLabel.textContent = nx.label;
      pNotes.innerHTML = linkify(s._notes || "—");
      postFrames();
      tickClock();
    }
    function tickClock() {
      const now = new Date();
      pNow.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      pElapsed.textContent = mmss(Math.floor((Date.now() - sessionStart) / 1000));
      const until = slides[cur].dataset.until;
      if (until) {
        const [h, m] = until.split(":").map(Number);
        const t = new Date(now); t.setHours(h, m, 0, 0);
        const diff = Math.round((t - now) / 60000);
        pUntil.textContent = diff >= 0 ? `Blok ini s/d ${until} · sisa ${diff} mnt` : `Blok ini s/d ${until} · lewat ${-diff} mnt`;
        pUntil.classList.toggle("over", diff < 0);
        pUntil.classList.toggle("near", diff >= 0 && diff <= 2);
      } else pUntil.textContent = "";
    }
    setInterval(tickClock, 1000);

    ifCur.src = `${BASE}?embed#/${cur + 1}/${step}`;
    const nx0 = nextState();
    ifNext.src = `${BASE}?embed#/${nx0.c + 1}/${nx0.s}`;
    ifCur.addEventListener("load", postFrames);
    ifNext.addEventListener("load", postFrames);

    window.addEventListener("message", (e) => {
      const m = e.data || {};
      if (m.type === "deck-state") { cur = m.cur; step = m.step; pRender(); }
    });

    const opener = window.opener && !window.opener.closed ? window.opener : null;
    if (opener) opener.postMessage({ type: "deck-hello" }, "*");

    document.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k === "r" || k === "R") { sessionStart = Date.now(); tickClock(); e.preventDefault(); return; }
      if (k === "d" || k === "D") { demoAction(slides[cur]); e.preventDefault(); return; }
      if (k === "f" || k === "F") { toggleFull(); e.preventDefault(); return; }
      if (k === "Escape" || k === "q" || k === "Q") { e.preventDefault(); closePresenter(); return; }
      const nav = ["ArrowRight", "ArrowDown", " ", "PageDown", "Enter", "ArrowLeft", "ArrowUp", "PageUp", "Backspace", "Home", "End",
                   "b", "B", ".", "t", "T", "g", "G", "s", "S", "1", "2", "3", "0"];
      if (!nav.includes(k)) return;
      e.preventDefault();
      if (opener && !opener.closed) opener.postMessage({ type: "deck-key", key: k }, "*");
      else {
        // presenter tanpa layar utama: navigasi lokal saja
        if (["ArrowRight", "ArrowDown", " ", "PageDown", "Enter"].includes(k)) { if (step < slides[cur]._max) step++; else if (cur < N - 1) { cur++; step = 0; } }
        else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) { if (step > 0) step--; else if (cur > 0) { cur--; step = slides[cur]._max; } }
        pRender();
      }
    });
    pRender();
  }

  /* ---------- 13. Boot ---------- */
  initIllus();
  initQR();
  buildGrid();
  parseHash();
  fit();

  if (MODE === "presenter") { buildPresenter(); return; }

  render();

  if (MODE === "main") {
    document.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (handleKey(e.key)) e.preventDefault();
    });
    stage.addEventListener("click", (e) => {
      if (e.target.closest("a,button,input,textarea")) return;
      next();
    });
    let tx = null;
    stage.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (tx == null) return;
      const dx = e.changedTouches[0].clientX - tx;
      if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
      tx = null;
    });
    window.addEventListener("hashchange", () => { parseHash(); render(); });
    setTimeout(() => toast("Tekan ? untuk shortcut · P untuk presenter view"), 600);
  }
})();
