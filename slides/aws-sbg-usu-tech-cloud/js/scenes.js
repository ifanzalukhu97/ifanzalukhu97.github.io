/* =========================================================
   Three.js scenes (r149, global THREE)
   - cover    : awan kecil + kubus melayang (S1)
   - question : versi tipis untuk slide pertanyaan MC
   - takeaway : callback dari cover
   - flow     : koin mengalir dari sumber → tujuan, rute aktif per step.
                Konfigurasi rute ditulis di HTML (data-flow JSON) supaya
                posisi node HTML & koin 3D selalu sejajar (kamera orthographic = px).
   Render loop hanya jalan saat slide aktif (start/stop dipanggil deck.js).
   ========================================================= */
(function () {
  "use strict";
  if (!window.THREE) return;
  const T = window.THREE;

  const C = {
    lime: 0xC8F169, cobalt: 0x3D6BFF, cobaltLt: 0x8FAEFF, coral: 0xFF9B8A,
    navy2: 0x1E2F66, navy3: 0x24356B, body: 0xD5DCEE
  };
  const COLORS = { lime: C.lime, coral: C.coral, cobalt: C.cobaltLt };
  const SPEED = window.__reducedMotion ? 0.15 : 1;

  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function mat(color, emissive = 0.15, opts = {}) {
    return new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.38, metalness: 0.08, emissive: color, emissiveIntensity: emissive * 0.45 }, opts));
  }

  function loop(api, renderer, scene, camera) {
    let raf = null, last = 0;
    api.start = () => {
      api.resize();
      if (raf) return;
      last = performance.now();
      const f = (t) => {
        raf = requestAnimationFrame(f);
        const dt = Math.min(0.05, (t - last) / 1000) * SPEED;
        last = t;
        if (api.tick) api.tick(dt, t / 1000 * SPEED);
        renderer.render(scene, camera);
      };
      raf = requestAnimationFrame(f);
    };
    api.stop = () => { if (raf) cancelAnimationFrame(raf); raf = null; };
  }

  function lights(scene) {
    scene.add(new T.AmbientLight(0xffffff, 0.45));
    const dl = new T.DirectionalLight(0xffffff, 0.65); dl.position.set(5, 8, 10); scene.add(dl);
    const p1 = new T.PointLight(C.lime, 0.45, 60); p1.position.set(-8, 5, 8); scene.add(p1);
    const p2 = new T.PointLight(C.cobalt, 0.5, 60); p2.position.set(8, -4, 8); scene.add(p2);
  }

  function makeRenderer(host) {
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    return renderer;
  }
  function sizeRenderer(renderer, host) {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return null;
    const ratio = Math.min(2, (window.devicePixelRatio || 1) * (window.__deckScale || 1));
    renderer.setPixelRatio(Math.max(0.5, ratio));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    return { w, h };
  }

  /* =========================================================
     COVER / TAKEAWAY — koin credits + kubus melayang
     ========================================================= */
  function floating(host, { seed = 11, count = 26, hero = false, avoidCenter = true, avoidLeft = false, edges = false } = {}) {
    const renderer = makeRenderer(host);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 16 / 9, 0.1, 200);
    camera.position.set(0, 0, 16);
    lights(scene);
    const r = rng(seed);
    const cube = new T.BoxGeometry(1, 1, 1);
    const puff = new T.SphereGeometry(0.5, 24, 16);
    // awan kecil = 3 bola menempel (tema cloud)
    function cloud(color) {
      const g = new T.Group(), m = mat(color, 0.25, { roughness: 0.55 });
      [[-0.45, 0, 0, 0.75], [0, 0.2, 0, 1], [0.45, 0, 0, 0.7]].forEach(([x, y, z, s]) => {
        const b = new T.Mesh(puff, m); b.position.set(x, y, z); b.scale.setScalar(s); g.add(b);
      });
      return g;
    }
    const palette = [C.lime, C.cobalt, C.navy3, C.navy2, C.cobalt, C.navy3];
    const items = [];
    for (let i = 0; i < count; i++) {
      const isCloud = i % 4 === 0;
      const m = isCloud ? cloud(i % 8 === 0 ? C.cobaltLt : C.body) : new T.Mesh(cube, mat(palette[i % palette.length], 0.1, { roughness: 0.5, metalness: 0.05 }));
      const s = isCloud ? 0.7 + r() * 0.6 : 0.22 + r() * 0.5;
      m.scale.setScalar(s);
      let x = (r() * 2 - 1) * 12, y = (r() * 2 - 1) * 6.5;
      if (avoidCenter && Math.abs(x) < 9.5 && y < 0.2) x = (x < 0 ? -1 : 1) * (9.8 + r() * 2.5);
      if (avoidLeft && x < 1.5) x = 1.5 + r() * 11; // teks cover di kiri
      const z = -r() * 9;
      if (edges) { // cuma di pinggir kiri/kanan layar (|x| > 84% lebar terlihat) supaya nggak nimpa konten tengah
        const half = (16 - z) * Math.tan(20 * Math.PI / 180) * (16 / 9);
        x = (x < 0 ? -1 : 1) * half * (0.86 + r() * 0.12);
      }
      m.position.set(x, y, z);
      if (!isCloud) m.rotation.set(r() * 3, r() * 3, 0);
      scene.add(m);
      items.push({ m, y, rx: isCloud ? 0 : 0.15 + r() * 0.35, ry: isCloud ? 0.05 : 0.2 + r() * 0.4, f: 0.4 + r() * 0.6, ph: r() * 6.28 });
    }
    let heroMesh = null;
    if (hero) {
      const c = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.14, 40), mat(C.lime, 0.6, { metalness: 0.3, roughness: 0.28 }));
      c.rotation.x = Math.PI / 2;
      heroMesh = new T.Group();
      heroMesh.add(c);
      heroMesh.scale.setScalar(1.3);
      heroMesh.position.set(0, 1.4, -2);
      scene.add(heroMesh);
    }
    const api = {
      resize() { const s = sizeRenderer(renderer, host); if (s) { camera.aspect = s.w / s.h; camera.updateProjectionMatrix(); } },
      setStep() {},
      tick(dt, t) {
        items.forEach((c) => {
          c.m.rotation.x += dt * c.rx;
          c.m.rotation.y += dt * c.ry;
          c.m.position.y = c.y + Math.sin(t * c.f + c.ph) * 0.35;
        });
        if (heroMesh) {
          heroMesh.rotation.y = t * 0.9;
          heroMesh.position.y = 1.4 + Math.sin(t * 0.8) * 0.18;
        }
      }
    };
    loop(api, renderer, scene, camera);
    return api;
  }

  /* =========================================================
     FLOW — koin mengalir antar node (koordinat px host)
     data-flow = { routes: [ { from:[x,y], to:[x,y], color:"lime|coral|cobalt",
                               on:0, off:99, blockOn:99, gate:0.62, rate:2.2, bend:0 } ] }
     ========================================================= */
  function flow(host) {
    const cfg = JSON.parse(host.dataset.flow || "{}");
    const routes = cfg.routes || [];
    const renderer = makeRenderer(host);
    const scene = new T.Scene();
    let W = host.clientWidth || 1600, H = host.clientHeight || 500;
    const camera = new T.OrthographicCamera(0, W, 0, -H, -1000, 1000);
    camera.position.z = 500;
    lights(scene);

    const coinGeo = new T.CylinderGeometry(11, 11, 4, 32);
    const mats = {};
    Object.keys(COLORS).forEach((k) => (mats[k] = mat(COLORS[k], 0.55, { metalness: 0.25, roughness: 0.3, transparent: true })));

    let step = 0;
    const pool = [];
    routes.forEach((rt, ri) => {
      const a = new T.Vector3(rt.from[0], -rt.from[1], 0);
      const b = new T.Vector3(rt.to[0], -rt.to[1], 0);
      const mid = a.clone().lerp(b, 0.5); mid.y += (rt.bend || 0);
      const curve = new T.QuadraticBezierCurve3(a, mid, b);
      // garis jalur tipis
      const pts = curve.getPoints(48);
      const line = new T.Line(new T.BufferGeometry().setFromPoints(pts),
        new T.LineDashedMaterial({ color: COLORS[rt.color] || C.lime, dashSize: 6, gapSize: 8, transparent: true, opacity: 0 }));
      line.computeLineDistances();
      scene.add(line);
      const n = Math.max(4, Math.round((rt.rate || 2.2) * 3));
      const coins = [];
      for (let i = 0; i < n; i++) {
        const m = new T.Mesh(coinGeo, mats[rt.color] ? mats[rt.color].clone() : mats.lime.clone());
        m.rotation.x = Math.PI / 2 - 0.3;
        m.visible = false;
        scene.add(m);
        coins.push({ m, u: i / n, spin: 2 + (i % 3) });
      }
      pool.push({ rt, curve, line, coins, alpha: 0, ri });
    });

    const tmp = new T.Vector3();
    const api = {
      resize() {
        const s = sizeRenderer(renderer, host);
        if (!s) return;
        W = s.w; H = s.h;
        camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = -H;
        camera.updateProjectionMatrix();
      },
      setStep(st) { step = st; },
      tick(dt, t) {
        pool.forEach((p) => {
          const rt = p.rt;
          const active = step >= (rt.on || 0) && step < (rt.off == null ? 99 : rt.off);
          const blocked = step >= (rt.blockOn == null ? 99 : rt.blockOn);
          p.alpha += ((active ? 1 : 0) - p.alpha) * Math.min(1, dt * 5);
          p.line.material.opacity = 0.35 * p.alpha;
          const gate = rt.gate || 0.6;
          p.coins.forEach((c) => {
            c.u += dt * 0.22 * (rt.speed || 1);
            if (c.u > 1) c.u -= 1;
            let u = c.u, sc = 1, op = p.alpha;
            if (blocked && u > gate) {
              // koin mentok di gate: mengecil & hilang
              const k = Math.min(1, (u - gate) / 0.08);
              u = gate;
              sc = 1 - k; op *= 1 - k;
            }
            // fade-in di awal, fade-out di ujung
            const edge = Math.min(1, c.u / 0.06, (1 - c.u) / 0.06);
            op *= Math.max(0, edge);
            p.curve.getPoint(u, tmp);
            c.m.position.copy(tmp);
            c.m.position.y += Math.sin(t * 3 + c.u * 9) * 2;
            c.m.scale.setScalar(Math.max(0.01, sc));
            c.m.material.opacity = op;
            c.m.visible = op > 0.02;
            c.m.rotation.x = Math.PI / 2 - 0.3 + Math.sin(t * c.spin + c.u * 6) * 0.25;
          });
        });
      }
    };
    loop(api, renderer, scene, camera);
    return api;
  }

  window.DeckScenes = {
    cover: (host) => floating(host, { seed: 11, count: 22, avoidCenter: false, edges: true }),
    question: (host) => floating(host, { seed: 7, count: 18, avoidCenter: false }),
    takeaway: (host) => floating(host, { seed: 11, count: 22, avoidCenter: false, edges: true }),
    flow
  };
})();
