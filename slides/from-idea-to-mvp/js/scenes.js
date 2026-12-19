/* =========================================================
   Three.js scenes (r149, global THREE)
   - cover      : kubus melayang (S1)
   - network    : 1 principal → banyak distributor, lalu twist 1 distributor → banyak principal (S7)
   - middleware : file beda bentuk → hub mapper → kubus seragam ke principal (S8)
   - takeaway   : callback kubus dari cover (S23)
   Render loop hanya jalan saat slide aktif (start/stop dipanggil deck.js).
   ========================================================= */
(function () {
  "use strict";
  if (!window.THREE) return;
  const T = window.THREE;

  const C = {
    lime: 0xC8F169, cobalt: 0x3D6BFF, cobaltLt: 0x8FAEFF, mint: 0x5FD3B5,
    coral: 0xFF9B8A, sage: 0x2F6A55, body: 0xD2E4DA, line: 0x4F8A74
  };
  const SPEED = window.__reducedMotion ? 0.15 : 1;

  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function mat(color, emissive = 0.15, opts = {}) {
    return new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.38, metalness: 0.05, emissive: color, emissiveIntensity: emissive * 0.45 }, opts));
  }
  function lineBetween(a, b, color = C.line, opacity = 0.55) {
    const g = new T.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
    return new T.Line(g, new T.LineBasicMaterial({ color, transparent: true, opacity }));
  }

  function base(host, { fov = 40, z = 14 } = {}) {
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(fov, 16 / 9, 0.1, 200);
    camera.position.set(0, 0, z);

    scene.add(new T.AmbientLight(0xffffff, 0.42));
    const dl = new T.DirectionalLight(0xffffff, 0.6); dl.position.set(5, 8, 10); scene.add(dl);
    const p1 = new T.PointLight(C.lime, 0.45, 60); p1.position.set(-8, 5, 8); scene.add(p1);
    const p2 = new T.PointLight(C.cobalt, 0.5, 60); p2.position.set(8, -4, 8); scene.add(p2);

    let raf = null, last = 0;
    const api = {
      renderer, scene, camera, tick: null,
      resize() {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        const ratio = Math.min(2, (window.devicePixelRatio || 1) * (window.__deckScale || 1));
        renderer.setPixelRatio(Math.max(0.5, ratio));
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      },
      start() {
        api.resize();
        if (raf) return;
        last = performance.now();
        const loop = (t) => {
          raf = requestAnimationFrame(loop);
          const dt = Math.min(0.05, (t - last) / 1000) * SPEED;
          last = t;
          if (api.tick) api.tick(dt, t / 1000 * SPEED);
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(loop);
      },
      stop() { if (raf) cancelAnimationFrame(raf); raf = null; }
    };
    return api;
  }

  /* ---------- Shapes untuk "format file" ---------- */
  const shapeGeos = [
    new T.BoxGeometry(0.34, 0.34, 0.34),          // Excel
    new T.SphereGeometry(0.21, 20, 14),           // CSV
    new T.ConeGeometry(0.22, 0.42, 4),            // XML
    new T.OctahedronGeometry(0.25)                // TXT
  ];
  const shapeColors = [C.mint, C.cobaltLt, C.coral, C.body];
  const shapeMats = shapeColors.map((c) => mat(c, 0.25));

  /* =========================================================
     COVER / TAKEAWAY — kubus melayang
     ========================================================= */
  function floatingCubes(host, { seed = 7, count = 24, hero = true } = {}) {
    const b = base(host, { z: 16 });
    const r = rng(seed);
    const geo = new T.BoxGeometry(1, 1, 1);
    const palette = [C.lime, C.cobalt, C.sage, C.sage, C.cobalt, 0x3E8F72];
    const cubes = [];
    for (let i = 0; i < count; i++) {
      const m = new T.Mesh(geo, mat(palette[i % palette.length], 0.1, { roughness: 0.5 }));
      const s = 0.22 + r() * 0.5;
      m.scale.setScalar(s);
      // sebar ke pinggir, hindari area teks tengah
      let x = (r() * 2 - 1) * 12, y = (r() * 2 - 1) * 6.5;
      // kosongkan area judul (bawah-tengah) supaya teks tetap terbaca
      if (Math.abs(x) < 9.5 && y < 0.2) x = (x < 0 ? -1 : 1) * (9.8 + r() * 2.5);
      m.position.set(x, y, -r() * 9);
      m.rotation.set(r() * 3, r() * 3, 0);
      b.scene.add(m);
      cubes.push({ m, y, rx: 0.15 + r() * 0.35, ry: 0.2 + r() * 0.4, f: 0.4 + r() * 0.6, ph: r() * 6.28 });
    }
    let heroMesh = null;
    if (hero) {
      heroMesh = new T.Mesh(geo, mat(C.lime, 0.55));
      heroMesh.scale.setScalar(0.85);
      heroMesh.position.set(0, 1.2, -2);
      b.scene.add(heroMesh);
    }
    b.tick = (dt, t) => {
      cubes.forEach((c) => {
        c.m.rotation.x += dt * c.rx;
        c.m.rotation.y += dt * c.ry;
        c.m.position.y = c.y + Math.sin(t * c.f + c.ph) * 0.35;
      });
      if (heroMesh) {
        heroMesh.rotation.y += dt * 0.45;
        heroMesh.rotation.x = 0.55;
        heroMesh.position.y = 1.2 + Math.sin(t * 0.8) * 0.15;
      }
    };
    return { start: b.start, stop: b.stop, resize: b.resize, setStep() {} };
  }

  /* =========================================================
     NETWORK — S7
     step < 2 : 1 principal → banyak distributor
     step ≥ 2 : kamera berputar → 1 distributor → banyak principal + app menumpuk
     ========================================================= */
  function network(host) {
    const b = base(host, { z: 13.5, fov: 42 });
    b.camera.position.set(0, 0.6, 13.5);
    const box = new T.BoxGeometry(1, 1, 1);
    const root = new T.Group(); b.scene.add(root);
    const A = new T.Group(), B = new T.Group();
    root.add(A); root.add(B);
    B.rotation.y = Math.PI;

    function flowParticles(group, from, to, n, offset) {
      const arr = [];
      for (let k = 0; k < n; k++) {
        const idx = (k + offset) % 4;
        const m = new T.Mesh(shapeGeos[idx], shapeMats[idx]);
        group.add(m);
        arr.push({ m, from, to, u: (k / n + offset * 0.13) % 1, sp: 0.28 + (k % 3) * 0.05 });
      }
      return arr;
    }
    function updateParticles(arr, dt) {
      arr.forEach((p) => {
        p.u += dt * p.sp;
        if (p.u > 1) p.u -= 1;
        p.m.position.lerpVectors(p.from, p.to, p.u);
        p.m.position.z += Math.sin(p.u * Math.PI) * 0.6;
        p.m.rotation.x += dt * 2;
        p.m.rotation.y += dt * 1.4;
        const s = Math.sin(p.u * Math.PI);
        p.m.scale.setScalar(0.3 + 0.7 * s);
      });
    }

    // --- A: 1 principal → banyak distributor
    const pA = new T.Mesh(box, mat(C.lime, 0.35));
    pA.scale.set(1.6, 1.6, 1.6); pA.position.set(0, 2.6, 0); A.add(pA);
    const partsA = [];
    for (let i = 0; i < 7; i++) {
      const d = new T.Mesh(box, mat(C.cobalt, 0.3));
      d.scale.setScalar(0.72);
      d.position.set(-5.4 + i * 1.8, -2.3 + (i % 2) * 0.35, ((i % 3) - 1) * 0.7);
      A.add(d);
      A.add(lineBetween(pA.position, d.position, C.lime, 0.35));
      partsA.push(...flowParticles(A, d.position, pA.position, 2, i));
    }

    // --- B: realita lapangan → many-to-many (banyak distributor ⇄ banyak principal)
    const princB = [], distB = [];
    for (let i = 0; i < 4; i++) {
      const p = new T.Mesh(box, mat(C.lime, 0.28));
      p.scale.set(0.8, 1.6, 0.8);
      p.position.set(-4.8 + i * 3.2, 2.5 + (i % 2) * 0.3, ((i % 2) - 0.5) * 0.6);
      B.add(p); princB.push(p);
    }
    for (let i = 0; i < 5; i++) {
      const d = new T.Mesh(box, mat(C.cobalt, 0.32));
      d.scale.setScalar(0.85);
      d.position.set(-5.6 + i * 2.8, -2.6 + (i % 2) * 0.35, ((i % 3) - 1) * 0.6);
      B.add(d); distB.push(d);
    }
    const partsB = [];
    distB.forEach((d, i) => {
      // tiap distributor pegang 3 principal (silang-silang)
      [i % 4, (i + 1) % 4, (i + 3) % 4].forEach((pi, k) => {
        const p = princB[pi];
        B.add(lineBetween(d.position, p.position, k === 0 ? C.lime : C.cobaltLt, 0.32));
        if (k < 2) partsB.push(...flowParticles(B, d.position, p.position, 1, i + k));
      });
    });
    // tumpukan jendela app di atas tiap distributor (tiap principal bawa app sendiri)
    const appColors = [C.coral, C.mint, 0xF2C94C, C.cobaltLt, C.body];
    const apps = [];
    distB.forEach((d, i) => {
      for (let k = 0; k < 3; k++) {
        const w = new T.Mesh(new T.BoxGeometry(0.62, 0.42, 0.04), mat(appColors[(i + k) % appColors.length], 0.3));
        w.position.set(d.position.x - 0.35 + k * 0.35, d.position.y + 0.95 + k * 0.28, d.position.z + 0.7 + k * 0.05);
        B.add(w);
        apps.push({ w, by: w.position.y, ph: i * 1.3 + k * 0.7 });
      }
    });

    let tCur = 0, tTarget = 0;
    b.tick = (dt, time) => {
      tCur += (tTarget - tCur) * Math.min(1, dt * 2.4);
      const e = tCur;
      root.rotation.y = e * Math.PI;
      A.scale.setScalar(Math.max(0.001, 1 - e));
      B.scale.setScalar(Math.max(0.001, e));
      A.visible = e < 0.995; B.visible = e > 0.005;
      pA.rotation.y += dt * 0.4;
      updateParticles(partsA, dt);
      updateParticles(partsB, dt);
      apps.forEach((a) => {
        a.w.rotation.z = Math.sin(time * 3 + a.ph) * 0.12;
        a.w.position.y = a.by + Math.sin(time * 2.2 + a.ph) * 0.08;
      });
      root.position.y = Math.sin(time * 0.6) * 0.08;
    };
    return {
      start: b.start, stop: b.stop, resize: b.resize,
      setStep(s) { tTarget = s >= 2 ? 1 : 0; }
    };
  }

  /* =========================================================
     MIDDLEWARE — S8
     ========================================================= */
  function middleware(host) {
    const b = base(host, { z: 17, fov: 36 });
    const box = new T.BoxGeometry(1, 1, 1);
    const X = 13.5;
    const ys = [2.6, 0, -2.6];

    const dists = ys.map((y) => { const m = new T.Mesh(box, mat(C.cobalt, 0.3)); m.scale.setScalar(1.05); m.position.set(-X, y, 0); b.scene.add(m); return m; });
    const princs = ys.map((y) => { const m = new T.Mesh(box, mat(C.lime, 0.28)); m.scale.set(1, 1.9, 1); m.position.set(X, y, 0); b.scene.add(m); return m; });

    const hub = new T.Mesh(box, mat(C.lime, 0.4));
    hub.scale.setScalar(2.1); b.scene.add(hub);
    const ring = new T.Mesh(new T.TorusGeometry(2.25, 0.07, 16, 90), mat(C.cobaltLt, 0.6));
    ring.rotation.x = Math.PI / 2.4; b.scene.add(ring);
    const ring2 = new T.Mesh(new T.TorusGeometry(2.6, 0.04, 12, 90), mat(C.mint, 0.6));
    ring2.rotation.x = Math.PI / 1.7; b.scene.add(ring2);

    dists.forEach((d) => b.scene.add(lineBetween(d.position, hub.position, C.line, 0.45)));
    princs.forEach((p) => b.scene.add(lineBetween(hub.position, p.position, C.lime, 0.3)));

    const cubeGeo = new T.BoxGeometry(0.36, 0.36, 0.36);
    const limeMat = mat(C.lime, 0.5);
    const r = rng(11);
    const pool = [];
    const COUNT = 30;
    for (let k = 0; k < COUNT; k++) {
      const m = new T.Mesh(shapeGeos[0], shapeMats[0]);
      b.scene.add(m);
      const p = { m, phase: "in", u: -k * 0.11, src: null, dst: null };
      resetIn(p);
      p.u = -k * 0.11;
      pool.push(p);
    }
    function resetIn(p) {
      const idx = Math.floor(r() * 4);
      p.phase = "in";
      p.u = 0;
      p.src = dists[Math.floor(r() * 3)].position;
      p.dst = hub.position;
      p.m.geometry = shapeGeos[idx];
      p.m.material = shapeMats[idx];
      p.sp = 0.32 + r() * 0.08;
      p.jit = (r() - 0.5) * 0.8;
    }
    function toOut(p) {
      p.phase = "out";
      p.u = 0;
      p.src = hub.position;
      p.dst = princs[Math.floor(r() * 3)].position;
      p.m.geometry = cubeGeo;
      p.m.material = limeMat;
      p.sp = 0.38 + r() * 0.06;
    }
    const tmp = new T.Vector3();
    b.tick = (dt) => {
      hub.rotation.y += dt * 0.6;
      hub.rotation.x += dt * 0.2;
      ring.rotation.z += dt * 0.7;
      ring2.rotation.z -= dt * 0.5;
      pool.forEach((p) => {
        p.u += dt * p.sp;
        if (p.u < 0) { p.m.visible = false; return; }
        p.m.visible = true;
        if (p.u >= 1) { if (p.phase === "in") toOut(p); else resetIn(p); }
        tmp.lerpVectors(p.src, p.dst, p.u);
        tmp.y += Math.sin(p.u * Math.PI) * p.jit;
        p.m.position.copy(tmp);
        // mengecil saat masuk/keluar hub
        const nearHub = p.phase === "in" ? 1 - Math.max(0, (p.u - 0.85) / 0.15) : Math.min(1, p.u / 0.12);
        p.m.scale.setScalar(Math.max(0.05, nearHub));
        p.m.rotation.x += dt * 2;
        p.m.rotation.y += dt * 1.6;
      });
    };
    return { start: b.start, stop: b.stop, resize: b.resize, setStep() {} };
  }

  window.DeckScenes = {
    cover: (host) => floatingCubes(host, { seed: 7, count: 24, hero: true }),
    takeaway: (host) => floatingCubes(host, { seed: 7, count: 24, hero: false }),
    network,
    middleware
  };
})();
