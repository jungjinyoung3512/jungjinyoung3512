/* ══════════════════════════════════════════════════════════════════════
   🐧 펭귄 썰매 대회 — 공용 3D 월드 (청중 화면 · 진행자 화면이 같이 씁니다)
   강연 크리에이터 · 정진영

   · 눈 덮인 도시 슬로프를 코스 함수 courseX(z) 로 구불구불하게 만듭니다.
   · 장애물(자동차·눈사람·바위)과 노란 가속 점프대는 고정 시드(SEED)로
     생성되므로 청중 폰과 진행자 화면의 배치가 정확히 같습니다.
   · 펭귄은 진행자 화면에서 InstancedMesh 로 최대 100마리를 한 번에 그립니다.
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  const THREE = global.THREE;
  if (!THREE) return;

  const LEN = 320;          /* 100% 지점의 월드 거리 */
  const HALF = 5.2;         /* 슬로프 반폭 (lane ±1 이 닿는 곳) */
  const SEED = 20261207;

  /* ---------- 유틸 ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- 코스 ---------- */
  function courseX(z) {
    return Math.sin(z * 0.0165) * 7.6 + Math.sin(z * 0.042 + 1.2) * 2.3;
  }
  function courseSlope(z) {
    return (courseX(z + 0.6) - courseX(z - 0.6)) / 1.2;
  }
  function laneX(lane, z) { return courseX(z) - lane * HALF; }  /* lane +1 = 화면 오른쪽 */

  /* 시작 줄에서 겹치지 않게 — uid 해시로 시작 레인을 나눕니다 */
  function startLane(uid) {
    let h = 0;
    const s = String(uid || "");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return ((h % 1000) / 1000) * 1.7 - 0.85;
  }

  /* ---------- 캔버스 텍스처 ---------- */
  function tex(c) {
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function skyTexture() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 256;
    const g = c.getContext("2d");
    const lg = g.createLinearGradient(0, 0, 0, 256);
    lg.addColorStop(0.00, "#4d7fbd");
    lg.addColorStop(0.42, "#96c0ea");
    lg.addColorStop(0.72, "#d8ebfb");
    lg.addColorStop(1.00, "#f4faff");
    g.fillStyle = lg; g.fillRect(0, 0, 16, 256);
    return tex(c);
  }
  function windowTexture() {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 64, 128);
    const rnd = mulberry32(77);
    for (let y = 10; y < 120; y += 18) {
      for (let x = 8; x < 58; x += 14) {
        const lit = rnd() < 0.42;
        g.fillStyle = lit ? (rnd() < 0.5 ? "#fff3c4" : "#ffe2a8") : "#b9cee6";
        g.fillRect(x, y, 8, 11);
      }
    }
    g.fillStyle = "rgba(180,205,232,.65)";
    g.fillRect(0, 0, 64, 6);
    return tex(c);
  }
  function bannerTexture(text, bg, fg, checker) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
    if (checker) {
      for (let i = 0; i < 1024 / 32; i++) {
        for (let j = 0; j < 2; j++) {
          if ((i + j) % 2 === 0) { g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(i * 32, j * 32, 32, 32); }
          if ((i + j) % 2 === 0) { g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(i * 32, 256 - 64 + j * 32, 32, 32); }
        }
      }
    }
    g.fillStyle = fg;
    g.font = "900 132px 'Noto Sans KR', 'Pretendard', system-ui, sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 512, 132);
    return tex(c);
  }
  function arrowTexture() {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(64, 14); g.lineTo(116, 78); g.lineTo(84, 78); g.lineTo(84, 116);
    g.lineTo(44, 116); g.lineTo(44, 78); g.lineTo(12, 78);
    g.closePath(); g.fill();
    return tex(c);
  }
  function snowSprite() {
    const c = document.createElement("canvas");
    c.width = 32; c.height = 32;
    const g = c.getContext("2d");
    const rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, "rgba(255,255,255,1)");
    rg.addColorStop(0.45, "rgba(255,255,255,.85)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rg; g.beginPath(); g.arc(16, 16, 16, 0, Math.PI * 2); g.fill();
    return tex(c);
  }
  function blobSprite() {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const g = c.getContext("2d");
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, "rgba(10,25,45,.42)");
    rg.addColorStop(0.6, "rgba(10,25,45,.18)");
    rg.addColorStop(1, "rgba(10,25,45,0)");
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    return tex(c);
  }

  /* ---------- 코스 배치(장애물/점프대) ---------- */
  const LAYOUT = (function () {
    const rnd = mulberry32(SEED);
    const obstacles = [];
    let z = 30;
    while (z < LEN - 24) {
      const n = rnd() < 0.42 ? 2 : 1;          /* 가끔 좌우 두 개 */
      const used = [];
      for (let k = 0; k < n; k++) {
        let lane = (rnd() * 1.7 - 0.85);
        let tries = 0;
        while (used.some((u) => Math.abs(u - lane) < 0.5) && tries++ < 8) lane = (rnd() * 1.7 - 0.85);
        used.push(lane);
        const r = rnd();
        const type = r < 0.34 ? "car" : r < 0.68 ? "snowman" : "rock";
        obstacles.push({ z: z + (rnd() - 0.5) * 4, lane: lane, type: type, rot: (rnd() - 0.5) * 1.2, s: 0.9 + rnd() * 0.35 });
      }
      z += 17 + rnd() * 10;
    }
    const ramps = [];
    let rz = 44;
    while (rz < LEN - 34) {
      ramps.push({ z: rz, lane: (rnd() < 0.5 ? -1 : 1) * (0.22 + rnd() * 0.5) });
      rz += 46 + rnd() * 22;
    }
    return { obstacles: obstacles, ramps: ramps };
  })();

  /* ---------- 월드 ---------- */
  function buildWorld(scene, opt) {
    opt = opt || {};
    const q = opt.quality == null ? 1 : opt.quality;   /* 1 = PC 진행자, 0.55 = 폰 */
    const rnd = mulberry32(SEED + 9);
    const G = {};

    scene.background = skyTexture();
    scene.fog = new THREE.Fog(0xe9f5ff, 110, 250);

    const hemi = new THREE.HemisphereLight(0xdff0ff, 0xf0f7ff, 2.3);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff6e6, 2.6);
    sun.position.set(40, 70, 30);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbcd8ff, 0.9);
    fill.position.set(-30, 40, -40);
    scene.add(fill);

    const mat = {
      snow: new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.92, metalness: 0.0 }),
      road: new THREE.MeshStandardMaterial({ color: 0xdceaf9, roughness: 0.8, metalness: 0.02 }),
      bank: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
      tree: new THREE.MeshStandardMaterial({ color: 0x2f6b53, roughness: 0.9 }),
      treeSnow: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      rock: new THREE.MeshStandardMaterial({ color: 0x8c9bb0, roughness: 0.95, flatShading: true }),
      white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x37414f, roughness: 0.7 }),
      glass: new THREE.MeshStandardMaterial({ color: 0xa9d4f5, roughness: 0.25, metalness: 0.35 }),
      ramp: new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.55, emissive: 0xffa500, emissiveIntensity: 0.22 }),
      post: new THREE.MeshStandardMaterial({ color: 0xdc2f3c, roughness: 0.6 }),
      carrot: new THREE.MeshStandardMaterial({ color: 0xf5872b, roughness: 0.7 }),
      coal: new THREE.MeshStandardMaterial({ color: 0x1d2430, roughness: 0.9 })
    };

    /* 바닥 눈밭 */
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, LEN + 260, 1, 1), mat.snow);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.06, LEN / 2 - 40);
    scene.add(ground);

    /* 슬로프 리본 */
    function ribbon(z0, z1, half, seg, y) {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const z = z0 + ((z1 - z0) * i) / seg;
        const cx = courseX(z);
        pos.push(cx - half, y, z, cx + half, y, z);
        uv.push(0, i / seg, 1, i / seg);
        if (i < seg) {
          const a = i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }
    const road = new THREE.Mesh(ribbon(-36, LEN + 90, HALF + 0.35, Math.round(200 * q) + 40, 0.01), mat.road);
    scene.add(road);

    /* 양쪽 눈 둔덕(가장자리) */
    const bankGeo = new THREE.BoxGeometry(1.5, 0.85, 3.4);
    const bankCount = Math.round(150 * q) + 40;
    const banks = new THREE.InstancedMesh(bankGeo, mat.bank, bankCount);
    const dm = new THREE.Object3D();
    for (let i = 0; i < bankCount; i++) {
      const z = -30 + (i / bankCount) * (LEN + 110);
      const side = i % 2 ? 1 : -1;
      const cx = courseX(z) + side * (HALF + 1.35 + rnd() * 0.4);
      const sc = 0.75 + rnd() * 0.9;
      dm.position.set(cx, 0.1 * sc, z);
      dm.rotation.set(0, courseSlope(z) * 0.9, 0);
      dm.scale.set(sc, sc * (0.7 + rnd() * 0.6), sc);
      dm.updateMatrix();
      banks.setMatrixAt(i, dm.matrix);
    }
    banks.frustumCulled = false;
    scene.add(banks);

    /* 빌딩 */
    const bCount = Math.round(74 * q) + 20;
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bMat = new THREE.MeshStandardMaterial({ map: windowTexture(), roughness: 0.75, metalness: 0.05, vertexColors: false });
    const buildings = new THREE.InstancedMesh(bGeo, bMat, bCount);
    const palette = [
      [0.94, 0.72, 0.70], [0.72, 0.83, 0.94], [0.98, 0.88, 0.68],
      [0.74, 0.90, 0.82], [0.86, 0.78, 0.94], [0.97, 0.80, 0.62],
      [0.72, 0.88, 0.92], [0.93, 0.84, 0.88]
    ];
    const cTmp = new THREE.Color();
    let bi = 0;
    for (let z = -34; z < LEN + 86 && bi < bCount; z += 11) {
      for (let s = -1; s <= 1 && bi < bCount; s += 2) {
        if (rnd() < 0.12) continue;
        const w = 5.4 + rnd() * 4.6;
        const h = 6 + rnd() * 15;
        const d = 5.4 + rnd() * 4.4;
        const x = courseX(z) + s * (10.5 + rnd() * 6.5);
        dm.position.set(x, h / 2, z + (rnd() - 0.5) * 4);
        dm.rotation.set(0, (rnd() - 0.5) * 0.5, 0);
        dm.scale.set(w, h, d);
        dm.updateMatrix();
        buildings.setMatrixAt(bi, dm.matrix);
        const p = palette[(bi * 3) % palette.length];
        cTmp.setRGB(p[0], p[1], p[2]);
        buildings.setColorAt(bi, cTmp);
        bi++;
      }
    }
    buildings.count = bi;
    buildings.frustumCulled = false;
    scene.add(buildings);

    /* 눈 덮인 소나무 */
    const tGeo = new THREE.ConeGeometry(1.5, 4.2, 7);
    const tGeo2 = new THREE.ConeGeometry(1.05, 1.5, 7);
    const tCount = Math.round(90 * q) + 26;
    const trees = new THREE.InstancedMesh(tGeo, mat.tree, tCount);
    const treeTops = new THREE.InstancedMesh(tGeo2, mat.treeSnow, tCount);
    for (let i = 0; i < tCount; i++) {
      const z = -30 + rnd() * (LEN + 108);
      const side = rnd() < 0.5 ? -1 : 1;
      const x = courseX(z) + side * (7.6 + rnd() * 2.6);
      const sc = 0.75 + rnd() * 0.85;
      dm.position.set(x, 2.1 * sc, z);
      dm.rotation.set(0, rnd() * 6.28, 0);
      dm.scale.set(sc, sc, sc);
      dm.updateMatrix();
      trees.setMatrixAt(i, dm.matrix);
      dm.position.set(x, 3.55 * sc, z);
      dm.scale.set(sc, sc, sc);
      dm.updateMatrix();
      treeTops.setMatrixAt(i, dm.matrix);
    }
    trees.frustumCulled = false; treeTops.frustumCulled = false;
    scene.add(trees); scene.add(treeTops);

    /* 장애물 — 종류별 InstancedMesh · 카메라 바로 앞에 오면 사라지게(펭귄 가림 방지) */
    const fadeGroups = [];
    function trackFade(mesh, items, baseMatrices) {
      fadeGroups.push({ mesh: mesh, items: items, bases: baseMatrices, cur: items.map(() => 1) });
    }
    const obs = LAYOUT.obstacles;
    const cars = obs.filter((o) => o.type === "car");
    const snowmen = obs.filter((o) => o.type === "snowman");
    const rocks = obs.filter((o) => o.type === "rock");

    /* 자동차 */
    if (cars.length) {
      const bodyGeo = new THREE.BoxGeometry(2.15, 0.72, 1.15);
      const roofGeo = new THREE.BoxGeometry(1.15, 0.6, 1.0);
      const wheelGeo = new THREE.BoxGeometry(2.2, 0.32, 1.2);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.25 });
      const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, cars.length);
      const roofs = new THREE.InstancedMesh(roofGeo, mat.glass, cars.length);
      const wheels = new THREE.InstancedMesh(wheelGeo, mat.dark, cars.length);
      const carCols = [0xe4572e, 0x3d7ea6, 0xf2c14e, 0x9b5de5, 0x2ec4b6, 0xef476f];
      const carBases = [[], [], []];
      cars.forEach((o, i) => {
        const x = laneX(o.lane, o.z), yaw = Math.atan2(courseSlope(o.z), 1) + o.rot;
        dm.rotation.set(0, yaw, 0);
        dm.scale.set(o.s, o.s, o.s);
        dm.position.set(x, 0.55 * o.s, o.z); dm.updateMatrix(); bodies.setMatrixAt(i, dm.matrix); carBases[0].push(dm.matrix.clone());
        dm.position.set(x - Math.sin(yaw) * 0.1 * o.s, 1.14 * o.s, o.z - Math.cos(yaw) * 0.1 * o.s); dm.updateMatrix(); roofs.setMatrixAt(i, dm.matrix); carBases[1].push(dm.matrix.clone());
        dm.position.set(x, 0.22 * o.s, o.z); dm.updateMatrix(); wheels.setMatrixAt(i, dm.matrix); carBases[2].push(dm.matrix.clone());
        cTmp.setHex(carCols[i % carCols.length]);
        bodies.setColorAt(i, cTmp);
      });
      trackFade(bodies, cars, carBases[0]);
      trackFade(roofs, cars, carBases[1]);
      trackFade(wheels, cars, carBases[2]);
      bodies.frustumCulled = roofs.frustumCulled = wheels.frustumCulled = false;
      scene.add(bodies); scene.add(roofs); scene.add(wheels);
      /* 앞유리 눈 */
    }

    /* 눈사람 */
    if (snowmen.length) {
      const s1 = new THREE.SphereGeometry(0.62, 12, 10);
      const s2 = new THREE.SphereGeometry(0.44, 12, 10);
      const s3 = new THREE.SphereGeometry(0.32, 12, 10);
      const nose = new THREE.ConeGeometry(0.07, 0.3, 6);
      const eye = new THREE.SphereGeometry(0.05, 6, 6);
      const b1 = new THREE.InstancedMesh(s1, mat.white, snowmen.length);
      const b2 = new THREE.InstancedMesh(s2, mat.white, snowmen.length);
      const b3 = new THREE.InstancedMesh(s3, mat.white, snowmen.length);
      const noses = new THREE.InstancedMesh(nose, mat.carrot, snowmen.length);
      const eyes = new THREE.InstancedMesh(eye, mat.coal, snowmen.length * 2);
      const snBases = [[], [], [], [], []];
      snowmen.forEach((o, i) => {
        const x = laneX(o.lane, o.z), yaw = Math.atan2(courseSlope(o.z), 1) + o.rot;
        const s = o.s;
        dm.rotation.set(0, yaw, 0); dm.scale.set(s, s, s);
        dm.position.set(x, 0.58 * s, o.z); dm.updateMatrix(); b1.setMatrixAt(i, dm.matrix); snBases[0].push(dm.matrix.clone());
        dm.position.set(x, 1.32 * s, o.z); dm.updateMatrix(); b2.setMatrixAt(i, dm.matrix); snBases[1].push(dm.matrix.clone());
        dm.position.set(x, 1.95 * s, o.z); dm.updateMatrix(); b3.setMatrixAt(i, dm.matrix); snBases[2].push(dm.matrix.clone());
        dm.rotation.set(Math.PI / 2, 0, 0);
        dm.position.set(x, 1.95 * s, o.z + 0.34 * s); dm.updateMatrix(); noses.setMatrixAt(i, dm.matrix); snBases[3].push(dm.matrix.clone());
        dm.rotation.set(0, 0, 0);
        dm.position.set(x - 0.12 * s, 2.05 * s, o.z + 0.26 * s); dm.updateMatrix(); eyes.setMatrixAt(i * 2, dm.matrix);
        dm.position.set(x + 0.12 * s, 2.05 * s, o.z + 0.26 * s); dm.updateMatrix(); eyes.setMatrixAt(i * 2 + 1, dm.matrix);
        snBases[4].push(dm.matrix.clone(), dm.matrix.clone());
      });
      trackFade(b1, snowmen, snBases[0]);
      trackFade(b2, snowmen, snBases[1]);
      trackFade(b3, snowmen, snBases[2]);
      trackFade(noses, snowmen, snBases[3]);
      trackFade(eyes, snowmen.flatMap((o) => [o, o]), snBases[4]);
      [b1, b2, b3, noses, eyes].forEach((m) => { m.frustumCulled = false; scene.add(m); });
    }

    /* 바위 */
    if (rocks.length) {
      const rGeo = new THREE.IcosahedronGeometry(0.75, 0);
      const rocksM = new THREE.InstancedMesh(rGeo, mat.rock, rocks.length);
      const rockBases = [];
      rocks.forEach((o, i) => {
        const x = laneX(o.lane, o.z);
        dm.position.set(x, 0.4 * o.s, o.z);
        dm.rotation.set(rnd(), rnd() * 6.28, rnd() * 0.5);
        dm.scale.set(o.s * 1.1, o.s * 0.85, o.s * 1.15);
        dm.updateMatrix();
        rocksM.setMatrixAt(i, dm.matrix);
        rockBases.push(dm.matrix.clone());
      });
      trackFade(rocksM, rocks, rockBases);
      rocksM.frustumCulled = false;
      scene.add(rocksM);
    }

    /* 노란 가속 점프대 */
    const ramps = LAYOUT.ramps;
    if (ramps.length) {
      /* 쐐기(삼각기둥) */
      const shape = new THREE.BufferGeometry();
      const w = 1.5, h = 0.62, d = 3.0;
      const v = [
        -w / 2, 0, -d / 2, w / 2, 0, -d / 2, -w / 2, 0, d / 2, w / 2, 0, d / 2,
        -w / 2, h, d / 2, w / 2, h, d / 2
      ];
      const f = [
        0, 1, 3, 0, 3, 2,      /* 바닥 */
        2, 3, 5, 2, 5, 4,      /* 경사면 */
        0, 2, 4,                /* 왼쪽 */
        1, 5, 3,                /* 오른쪽 */
        0, 4, 5, 0, 5, 1        /* 뒤 */
      ];
      shape.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      shape.setIndex(f);
      shape.computeVertexNormals();
      const rampsM = new THREE.InstancedMesh(shape, mat.ramp, ramps.length);
      const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTexture(), transparent: true, opacity: 0.95, depthWrite: false });
      const arrows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.95), arrowMat, ramps.length);
      ramps.forEach((o, i) => {
        const x = laneX(o.lane, o.z), yaw = Math.atan2(courseSlope(o.z), 1);
        dm.position.set(x, 0.02, o.z);
        dm.rotation.set(0, yaw, 0);
        dm.scale.set(1, 1, 1);
        dm.updateMatrix();
        rampsM.setMatrixAt(i, dm.matrix);
        dm.position.set(x, h * 0.52 + 0.06, o.z + 0.42);
        dm.rotation.set(-Math.PI / 2 + 0.36, yaw, 0);
        dm.updateMatrix();
        arrows.setMatrixAt(i, dm.matrix);
      });
      rampsM.frustumCulled = false; arrows.frustumCulled = false;
      scene.add(rampsM); scene.add(arrows);
      G.arrows = arrows;
    }

    /* 스타트 · 피니시 아치 */
    function arch(z, label, bg, fg, checker, color) {
      const g = new THREE.Group();
      const cx = courseX(z);
      const postGeo = new THREE.BoxGeometry(0.55, 5.4, 0.55);
      const pm = new THREE.MeshStandardMaterial({ color: color, roughness: 0.55 });
      const p1 = new THREE.Mesh(postGeo, pm); p1.position.set(-HALF - 0.5, 2.7, 0);
      const p2 = new THREE.Mesh(postGeo, pm); p2.position.set(HALF + 0.5, 2.7, 0);
      const bGeo = new THREE.BoxGeometry((HALF + 0.5) * 2, 1.9, 0.4);
      const bMat = new THREE.MeshStandardMaterial({ map: bannerTexture(label, bg, fg, checker), roughness: 0.7, emissive: 0x222222, emissiveIntensity: 0.12 });
      const banner = new THREE.Mesh(bGeo, bMat); banner.position.set(0, 5.1, 0);
      const capGeo = new THREE.BoxGeometry((HALF + 0.5) * 2, 0.22, 0.7);
      const cap = new THREE.Mesh(capGeo, mat.white); cap.position.set(0, 6.2, 0);
      g.add(p1, p2, banner, cap);
      g.position.set(cx, 0, z);
      g.rotation.y = Math.atan2(courseSlope(z), 1);
      scene.add(g);
      return g;
    }
    arch(-28, "START", "#1b3b6f", "#ffffff", false, 0x1b3b6f);
    const fin = arch(LEN + 1.5, "FINISH", "#111827", "#ffe066", true, 0xdc2f3c);
    G.finish = fin;

    /* 결승선 체커 바닥 */
    const checkC = document.createElement("canvas");
    checkC.width = 256; checkC.height = 64;
    const cg = checkC.getContext("2d");
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
      cg.fillStyle = (i + j) % 2 ? "#1f2937" : "#ffffff";
      cg.fillRect(i * 32, j * 32, 32, 32);
    }
    const checkTex = tex(checkC);
    const line = new THREE.Mesh(new THREE.PlaneGeometry((HALF + 0.4) * 2, 2.4),
      new THREE.MeshBasicMaterial({ map: checkTex }));
    line.rotation.x = -Math.PI / 2;
    line.position.set(courseX(LEN), 0.03, LEN);
    scene.add(line);

    /* 원경 산 */
    const mGeo = new THREE.ConeGeometry(38, 46, 4);
    const mMat = new THREE.MeshStandardMaterial({ color: 0xe8f2fb, roughness: 1, flatShading: true });
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(mGeo, mMat);
      m.position.set(-160 + i * 42 + rnd() * 20, 8, LEN + 120 + rnd() * 70);
      m.scale.set(0.9 + rnd() * 0.9, 0.5 + rnd() * 0.7, 0.9 + rnd() * 0.8);
      m.rotation.y = rnd() * 3;
      scene.add(m);
    }

    /* 관중 (결승 근처) */
    const crowdGeo = new THREE.SphereGeometry(0.22, 6, 5);
    const crowdN = Math.round(90 * q) + 30;
    const crowd = new THREE.InstancedMesh(crowdGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), crowdN);
    const crowdCols = [0xff8fab, 0x9ad1f5, 0xffd166, 0x9be7c4, 0xc3a6ff, 0xffb48a];
    for (let i = 0; i < crowdN; i++) {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2) % 4;
      const zz = LEN - 30 + (Math.floor(i / 8) % 26) * 2.1 + row * 0.3;
      dm.position.set(courseX(zz) + side * (7.2 + row * 0.85), 0.5 + row * 0.28, zz);
      dm.rotation.set(0, 0, 0);
      dm.scale.setScalar(0.9 + ((i * 37) % 10) / 22);
      dm.updateMatrix();
      crowd.setMatrixAt(i, dm.matrix);
      cTmp.setHex(crowdCols[i % crowdCols.length]);
      crowd.setColorAt(i, cTmp);
    }
    crowd.frustumCulled = false;
    scene.add(crowd);

    /* 눈 내림 */
    const snowN = Math.round(900 * q);
    const sPos = new Float32Array(snowN * 3);
    const sSpd = new Float32Array(snowN);
    const box = { x: 70, y: 34, z: 120 };
    for (let i = 0; i < snowN; i++) {
      sPos[i * 3] = (rnd() - 0.5) * box.x;
      sPos[i * 3 + 1] = rnd() * box.y;
      sPos[i * 3 + 2] = (rnd() - 0.5) * box.z;
      sSpd[i] = 1.6 + rnd() * 2.4;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({
      size: 0.42, map: snowSprite(), transparent: true, opacity: 0.9,
      depthWrite: false, sizeAttenuation: true
    });
    const snow = new THREE.Points(sGeo, sMat);
    snow.frustumCulled = false;
    scene.add(snow);

    /* 레이서 발밑 그림자 */
    const blobMat = new THREE.MeshBasicMaterial({ map: blobSprite(), transparent: true, depthWrite: false, opacity: 0.85 });
    const blobGeo = new THREE.PlaneGeometry(2.2, 2.2);
    blobGeo.rotateX(-Math.PI / 2);

    G.LEN = LEN; G.HALF = HALF;
    G.snow = snow; G.snowData = { pos: sPos, spd: sSpd, n: snowN, box: box };
    G.blobGeo = blobGeo; G.blobMat = blobMat;
    G.layout = LAYOUT;
    G.sun = sun;

    const fadeM = new THREE.Matrix4();
    G.update = function (dt, camPos) {
      /* 카메라 바로 앞(펭귄과 카메라 사이)에 걸린 장애물은 서서히 사라지게 */
      for (let g = 0; g < fadeGroups.length; g++) {
        const fg = fadeGroups[g];
        let dirty = false;
        for (let i = 0; i < fg.items.length; i++) {
          const dz = camPos.z - fg.items[i].z;
          const want = dz < 4.6 ? 0 : dz < 6.4 ? Math.min(1, (dz - 4.6) / 1.8) : 1;
          if (Math.abs(want - fg.cur[i]) > 0.02) {
            fg.cur[i] = want;
            if (want <= 0) fg.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001));
            else {
              fadeM.makeScale(want, want, want);
              fadeM.multiply(fg.bases[i]);
              fg.mesh.setMatrixAt(i, fadeM);
            }
            dirty = true;
          }
        }
        if (dirty) fg.mesh.instanceMatrix.needsUpdate = true;
      }
      const p = sPos;
      const hx = box.x / 2, hz = box.z / 2, hy = box.y;
      for (let i = 0; i < snowN; i++) {
        p[i * 3 + 1] -= sSpd[i] * dt;
        p[i * 3] += Math.sin((p[i * 3 + 1] + i) * 0.6) * dt * 0.5;
        if (p[i * 3 + 1] < 0) {
          p[i * 3 + 1] = hy;
          p[i * 3] = camPos.x + (Math.random() - 0.5) * box.x;
          p[i * 3 + 2] = camPos.z + (Math.random() - 0.5) * box.z;
        }
        /* 카메라가 코스를 따라가도 눈이 주변에 머물도록 좌표를 감쌉니다 */
        if (p[i * 3] - camPos.x > hx) p[i * 3] -= box.x;
        else if (p[i * 3] - camPos.x < -hx) p[i * 3] += box.x;
        if (p[i * 3 + 2] - camPos.z > hz) p[i * 3 + 2] -= box.z;
        else if (p[i * 3 + 2] - camPos.z < -hz) p[i * 3 + 2] += box.z;
        if (p[i * 3 + 1] > hy) p[i * 3 + 1] = 0;
      }
      sGeo.attributes.position.needsUpdate = true;
    };
    return G;
  }

  /* ---------- 펭귄 ---------- */
  const geoCache = {};
  function geo(key, make) {
    if (!geoCache[key]) geoCache[key] = make();
    return geoCache[key];
  }
  const penguinParts = [
    { key: "tube", color: "racer", geo: () => geo("tube", () => new THREE.TorusGeometry(0.62, 0.25, 10, 24)), p: [0, 0.30, 0.02], r: [-Math.PI / 2, 0, 0], s: [1, 1.02, 1], rough: 0.42, metal: 0.25 },
    { key: "cap", color: "racer", geo: () => geo("cap", () => new THREE.SphereGeometry(0.285, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)), p: [0, 1.33, 0.02], r: [0, 0, 0], s: [1.04, 0.9, 1.04], rough: 0.68 },
    { key: "pom", color: "white", geo: () => geo("pom", () => new THREE.SphereGeometry(0.072, 8, 8)), p: [0, 1.60, 0.02], r: [0, 0, 0], s: [1, 1, 1] },
    { key: "belly", color: "white", geo: () => geo("belly", () => new THREE.SphereGeometry(0.34, 16, 14)), p: [0, 0.74, 0.18], r: [0, 0, 0], s: [1, 1.16, 0.72] },
    { key: "body", color: "black", geo: () => geo("body", () => new THREE.SphereGeometry(0.42, 16, 14)), p: [0, 0.74, 0], r: [0, 0, 0], s: [1, 1.08, 0.94] },
    { key: "head", color: "black", geo: () => geo("head", () => new THREE.SphereGeometry(0.265, 16, 14)), p: [0, 1.20, 0.02], r: [0, 0, 0], s: [1, 1, 1] },
    { key: "face", color: "white", geo: () => geo("face", () => new THREE.SphereGeometry(0.2, 14, 12)), p: [0, 1.19, 0.15], r: [0, 0, 0], s: [0.95, 0.92, 0.72] },
    { key: "beak", color: "orange", geo: () => geo("beak", () => new THREE.ConeGeometry(0.075, 0.22, 7)), p: [0, 1.15, 0.33], r: [Math.PI / 2, 0, 0], s: [1, 1, 1] }
  ];
  const PENG_COL = {
    white: 0xf7fbff, black: 0x222b3a, orange: 0xf5952c
  };
  const matCache = {};
  function partMat(part, colorHex) {
    const k = part.key + ":" + (part.color === "racer" ? colorHex : part.color);
    if (matCache[k]) return matCache[k];
    const m = new THREE.MeshStandardMaterial({
      color: part.color === "racer" ? colorHex : PENG_COL[part.color],
      roughness: part.rough == null ? 0.72 : part.rough,
      metalness: part.metal == null ? 0.05 : part.metal
    });
    matCache[k] = m;
    return m;
  }

  /* 청중 폰: 한 마리 그룹 */
  function createPenguin(THREE_, colorHex) {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    g.add(inner);
    penguinParts.forEach((part) => {
      const m = new THREE.Mesh(part.geo(), partMat(part, colorHex));
      m.position.set(part.p[0], part.p[1], part.p[2]);
      m.rotation.set(part.r[0], part.r[1], part.r[2]);
      m.scale.set(part.s[0], part.s[1], part.s[2]);
      inner.add(m);
    });
    /* 눈 · 날개 · 스카프 (가까이 볼 때만) */
    const eyeGeo = geo("eye", () => new THREE.SphereGeometry(0.045, 8, 8));
    const eyeMat = matCache["eye"] || (matCache["eye"] = new THREE.MeshStandardMaterial({ color: 0x131a24, roughness: 0.5 }));
    [-0.075, 0.075].forEach((x) => {
      const e = new THREE.Mesh(eyeGeo, eyeMat);
      e.position.set(x, 1.235, 0.30);
      inner.add(e);
    });
    const wingGeo = geo("wing", () => new THREE.SphereGeometry(0.2, 8, 8));
    const wingMat = matCache["wing"] || (matCache["wing"] = new THREE.MeshStandardMaterial({ color: 0x222b3a, roughness: 0.8 }));
    [-1, 1].forEach((sx) => {
      const w = new THREE.Mesh(wingGeo, wingMat);
      w.position.set(sx * 0.42, 0.76, 0.02);
      w.scale.set(0.32, 0.95, 0.62);
      w.rotation.z = sx * 0.25;
      inner.add(w);
    });
    const scarfGeo = geo("scarf", () => new THREE.TorusGeometry(0.26, 0.075, 8, 16));
    const scarfMat = matCache["scarf"] || (matCache["scarf"] = new THREE.MeshStandardMaterial({ color: 0xef476f, roughness: 0.85 }));
    const scarf = new THREE.Mesh(scarfGeo, scarfMat);
    scarf.position.set(0, 0.98, 0.04);
    scarf.rotation.x = Math.PI / 2;
    inner.add(scarf);
    g.userData.inner = inner;
    return g;
  }

  /* 진행자 화면: 최대 capacity 마리 InstancedMesh */
  function createPenguinField(scene, capacity) {
    const racerIdx = [];
    const meshes = penguinParts.map((part, pi) => {
      const m = new THREE.InstancedMesh(
        part.geo(),
        part.color === "racer"
          ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: part.rough == null ? 0.72 : part.rough, metalness: 0.12 })
          : partMat(part, 0xffffff),
        capacity
      );
      m.count = 0;
      m.frustumCulled = false;
      if (part.color === "racer") {
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
        racerIdx.push(pi);
      }
      scene.add(m);
      return m;
    });
    const local = penguinParts.map((part) => {
      const o = new THREE.Object3D();
      o.position.set(part.p[0], part.p[1], part.p[2]);
      o.rotation.set(part.r[0], part.r[1], part.r[2]);
      o.scale.set(part.s[0], part.s[1], part.s[2]);
      o.updateMatrix();
      return o.matrix.clone();
    });
    const base = new THREE.Matrix4(), tmpM = new THREE.Matrix4();
    const blobs = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: blobSprite(), transparent: true, depthWrite: false, opacity: 0.8 }),
      capacity
    );
    blobs.count = 0; blobs.frustumCulled = false;
    scene.add(blobs);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const col = new THREE.Color();

    return {
      count: 0,
      setAll: function () {
        meshes.forEach((m) => { m.count = this.count; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
        blobs.count = this.count; blobs.instanceMatrix.needsUpdate = true;
      },
      set: function (i, o) {
        /* o: {x,y,z, yaw, lean, bob, color} */
        base.makeRotationY(o.yaw || 0);
        if (o.lean) base.multiply(tmpM.makeRotationZ(o.lean));
        base.setPosition(o.x, o.y || 0, o.z);
        for (let p = 0; p < meshes.length; p++) {
          tmpM.multiplyMatrices(base, local[p]);
          meshes[p].setMatrixAt(i, tmpM);
        }
        tmpM.multiplyMatrices(base, tmpM2.makeTranslation(0, 0.02, 0));
        blobs.setMatrixAt(i, tmpM);
        if (o.color != null) {
          col.setHex(o.color);
          for (let q = 0; q < racerIdx.length; q++) meshes[racerIdx[q]].setColorAt(i, col);
        }
      },
      hide: function (i) {
        for (let p = 0; p < meshes.length; p++) meshes[p].setMatrixAt(i, zero);
        blobs.setMatrixAt(i, zero);
      }
    };
  }
  const tmpM2 = new THREE.Matrix4();

  global.PS = {
    LEN: LEN, HALF: HALF,
    courseX: courseX, courseSlope: courseSlope, laneX: laneX, startLane: startLane,
    layout: LAYOUT,
    buildWorld: buildWorld,
    createPenguin: createPenguin,
    createPenguinField: createPenguinField,
    colors: {
      tubes: [
        { id: "red", name: "빨강", hex: 0xef4444 },
        { id: "orange", name: "주황", hex: 0xf97316 },
        { id: "yellow", name: "노랑", hex: 0xfacc15 },
        { id: "green", name: "초록", hex: 0x22c55e },
        { id: "sky", name: "하늘", hex: 0x0ea5e9 },
        { id: "indigo", name: "남색", hex: 0x6366f1 },
        { id: "pink", name: "분홍", hex: 0xec4899 }
      ]
    }
  };
})(window);
