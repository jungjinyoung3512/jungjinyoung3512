/* ══════════════════════════════════════════════════════════════════════
   🐧 펭귄 썰매 대회 — 공용 3D 월드 (청중 화면 · 진행자 화면이 같이 씁니다)
   강연 크리에이터 · 정진영

   · 눈 덮인 도시 슬로프를 코스 함수 courseX(z) 로 구불구불하게 만듭니다.
   · 장애물(자동차·눈사람·바위·통나무·눈덩이)과 노란 가속 점프대는
     고정 시드(SEED)로 생성되므로 청중 폰과 진행자 화면의 배치가 정확히 같습니다.
   · 펭귄은 진행자 화면에서 InstancedMesh 로 최대 100마리를 한 번에 그립니다.
   · 코스는 '시간'이 아니라 '거리'로 정합니다 — SPEED(14.5 u/s) × 코스초.
     45초=652 / 60초=870 / 90초=1305 이므로 어떤 코스를 골라도 속도감이 같습니다.
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  const THREE = global.THREE;
  if (!THREE) return;

  const SPEED = 14.5;        /* 기준 주행 속도 (units / sec) — 체감 속도의 기준값 */
  const LEN = 1320;          /* 월드 전체 길이 (최장 90초 코스 1305 + 여유) */
  const HALF = 5.2;          /* 슬로프 반폭 (lane ±1 이 닿는 곳) */
  const RAMP = { w: 3.0, d: 4.6, h: 0.9 };   /* 점프대 크기 — 판정도 이 값을 씁니다 */
  const SEED = 20261207;

  function endZ(course) {
    const c = Number(course);
    return Math.min(LEN - 14, Math.max(120, SPEED * (c > 0 ? c : 45)));
  }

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
    return Math.sin(z * 0.0138) * 7.4 + Math.sin(z * 0.036 + 1.2) * 2.1;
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
  /* 트랙 노면 — 진행 방향으로 촘촘한 흰 눈턱선 + 가장자리 라인 (속도감 기준점) */
  function roadTexture() {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 256;
    const g = c.getContext("2d");
    /* 7유닛 = 한 타일. 두 톤의 눈판 + 흰 눈턱선(경계) 로 지나가는 속도가 보이게 */
    g.fillStyle = "#3f6484"; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#4c7699"; g.fillRect(0, 128, 128, 128);
    const lg = g.createLinearGradient(0, 0, 128, 0);
    lg.addColorStop(0.00, "rgba(28,74,116,.6)");
    lg.addColorStop(0.10, "rgba(58,104,146,0)");
    lg.addColorStop(0.90, "rgba(58,104,146,0)");
    lg.addColorStop(1.00, "rgba(28,74,116,.6)");
    g.fillStyle = lg; g.fillRect(0, 0, 128, 256);
    /* 흰 눈턱선 */
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 128, 13);
    g.fillRect(0, 128, 128, 11);
    g.fillStyle = "rgba(30,80,124,.6)";
    g.fillRect(0, 13, 128, 3);
    g.fillRect(0, 139, 128, 3);
    /* 중앙 점선 (레이싱 라인) */
    g.fillStyle = "rgba(226,240,250,.55)";
    g.fillRect(58, 24, 12, 88);
    g.fillRect(58, 152, 12, 88);
    /* 가장자리 라인 */
    g.fillStyle = "#0f4a78";
    g.fillRect(0, 0, 8, 256);
    g.fillRect(120, 0, 8, 256);
    const t = tex(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    return t;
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
    const TYPES = ["car", "snowman", "rock", "log", "snowball"];
    let z = 38;
    while (z < LEN - 30) {
      const two = rnd() < 0.44;
      if (two) {
        /* 좌우 한 개씩 — 가운데는 비워 두어 피할 길을 만듭니다 */
        const a = -(0.16 + rnd() * 0.66);
        const b = 0.16 + rnd() * 0.66;
        obstacles.push({ z: z + (rnd() - 0.5) * 5, lane: a, type: TYPES[Math.floor(rnd() * TYPES.length)], rot: (rnd() - 0.5) * 0.9, s: 0.9 + rnd() * 0.3 });
        obstacles.push({ z: z + (rnd() - 0.5) * 5, lane: b, type: TYPES[Math.floor(rnd() * TYPES.length)], rot: (rnd() - 0.5) * 0.9, s: 0.9 + rnd() * 0.3 });
      } else {
        obstacles.push({ z: z + (rnd() - 0.5) * 5, lane: rnd() * 1.7 - 0.85, type: TYPES[Math.floor(rnd() * TYPES.length)], rot: (rnd() - 0.5) * 1.1, s: 0.9 + rnd() * 0.35 });
      }
      z += 27 + rnd() * 13;
    }
    const ramps = [];
    let rz = 58;
    while (rz < LEN - 44) {
      ramps.push({ z: rz + (rnd() - 0.5) * 5, lane: (rnd() < 0.5 ? -1 : 1) * (0.16 + rnd() * 0.5) });
      rz += 31 + rnd() * 15;
    }
    /* 점프대 앞뒤는 비워 둡니다 — 진입로가 막히면 점프를 못 타니까 */
    const clean = obstacles.filter((o) => !ramps.some((r) => Math.abs(o.z - r.z) < 10));
    return { obstacles: clean, ramps: ramps };
  })();

  /* ---------- 월드 ---------- */
  function buildWorld(scene, opt) {
    opt = opt || {};
    const q = opt.quality == null ? 1 : opt.quality;   /* 1 = PC 진행자, 0.6 = 폰 */
    const rnd = mulberry32(SEED + 9);
    const G = {};

    scene.background = skyTexture();
    scene.fog = new THREE.Fog(0xe9f5ff, 120, 268);

    const hemi = new THREE.HemisphereLight(0xdff0ff, 0xeaf3ff, 1.55);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff6e6, 2.15);
    sun.position.set(40, 70, 30);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbcd8ff, 0.6);
    fill.position.set(-30, 40, -40);
    scene.add(fill);

    const mat = {
      snow: new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.92, metalness: 0.0 }),
      road: new THREE.MeshStandardMaterial({ color: 0xffffff, map: roadTexture(), roughness: 0.78, metalness: 0.02 }),
      bank: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
      tree: new THREE.MeshStandardMaterial({ color: 0x2f6b53, roughness: 0.9 }),
      treeSnow: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      rock: new THREE.MeshStandardMaterial({ color: 0x8c9bb0, roughness: 0.95, flatShading: true }),
      ice: new THREE.MeshStandardMaterial({ color: 0xbfe4fb, roughness: 0.28, metalness: 0.15, flatShading: true }),
      white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x37414f, roughness: 0.7 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.92 }),
      glass: new THREE.MeshStandardMaterial({ color: 0xa9d4f5, roughness: 0.25, metalness: 0.35 }),
      ramp: new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.45, emissive: 0xffa000, emissiveIntensity: 0.55, metalness: 0.1 }),
      post: new THREE.MeshStandardMaterial({ color: 0xdc2f3c, roughness: 0.6 }),
      carrot: new THREE.MeshStandardMaterial({ color: 0xf5872b, roughness: 0.7 }),
      coal: new THREE.MeshStandardMaterial({ color: 0x1d2430, roughness: 0.9 })
    };

    /* 바닥 눈밭 */
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, LEN + 300, 1, 1), mat.snow);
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
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);   /* 법선이 위로 향하게 (반대면이면 노면이 안 보입니다) */
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }
    const roadSeg = Math.round((LEN + 130) / 2.2);
    mat.road.map.repeat.set(1, (LEN + 130) / 7);
    const road = new THREE.Mesh(ribbon(-36, LEN + 90, HALF + 0.35, roadSeg, 0.01), mat.road);
    scene.add(road);

    /* 차선 점선 — 3유닛마다 지나가는 흰 선(지오메트리라 멀리서도 선명) */
    const dashGeo = new THREE.PlaneGeometry(0.3, 1.15).rotateX(-Math.PI / 2);
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, emissive: 0x9fc6e2, emissiveIntensity: 0.25 });
    const dashStep = 4.6;
    const dashLanes = [-0.62, 0.62];
    const dashN = Math.ceil((LEN + 80) / dashStep) * dashLanes.length;
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashN);
    const dmD = new THREE.Object3D();
    let dashI = 0;
    for (let z = -26; z < LEN + 70 && dashI < dashN; z += dashStep) {
      const yaw = Math.atan2(courseSlope(z), 1);
      for (let k = 0; k < dashLanes.length; k++) {
        const x = courseX(z) - dashLanes[k] * HALF;
        dmD.position.set(x, 0.035, z);
        dmD.rotation.set(0, yaw, 0);
        dmD.scale.set(k > 1 ? 0.8 : 1, 1, k > 1 ? 0.8 : 1);
        dmD.updateMatrix();
        dashes.setMatrixAt(dashI++, dmD.matrix);
      }
    }
    dashes.count = dashI;
    dashes.frustumCulled = false;
    scene.add(dashes);

    /* 양쪽 눈 둔덕(가장자리) */
    const bankGeo = new THREE.BoxGeometry(1.5, 0.85, 3.2);
    const bankStep = q < 0.8 ? 3.1 : 2.3;
    const bankCount = Math.round((LEN + 120) / bankStep);
    const banks = new THREE.InstancedMesh(bankGeo, mat.bank, bankCount);
    const dm = new THREE.Object3D();
    for (let i = 0; i < bankCount; i++) {
      const z = -30 + (i / bankCount) * (LEN + 120);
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
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bMat = new THREE.MeshStandardMaterial({ map: windowTexture(), roughness: 0.75, metalness: 0.05, vertexColors: false });
    const bCount = Math.ceil((LEN + 130) / 11) * 2;
    const buildings = new THREE.InstancedMesh(bGeo, bMat, bCount);
    const palette = [
      [0.94, 0.72, 0.70], [0.72, 0.83, 0.94], [0.98, 0.88, 0.68],
      [0.74, 0.90, 0.82], [0.86, 0.78, 0.94], [0.97, 0.80, 0.62],
      [0.72, 0.88, 0.92], [0.93, 0.84, 0.88]
    ];
    const cTmp = new THREE.Color();
    let bi = 0;
    for (let z = -34; z < LEN + 90 && bi < bCount; z += 11) {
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

    /* 눈 덮인 소나무 — 촘촘하게 (속도 기준점) */
    const tGeo = new THREE.ConeGeometry(1.5, 4.2, 7);
    const tGeo2 = new THREE.ConeGeometry(1.05, 1.5, 7);
    const tStep = q < 0.8 ? 5.4 : 4.0;
    const tCount = Math.round((LEN + 120) / tStep);
    const trees = new THREE.InstancedMesh(tGeo, mat.tree, tCount);
    const treeTops = new THREE.InstancedMesh(tGeo2, mat.treeSnow, tCount);
    for (let i = 0; i < tCount; i++) {
      const z = -30 + rnd() * (LEN + 118);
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

    /* 트랙 옆 깃발 기둥 — 아주 촘촘히 (지나가는 속도의 기준) */
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.5, 5);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.1 });
    const poleStep = 8.5;
    const poleCount = Math.ceil((LEN + 100) / poleStep) * 2;
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
    const flags = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.36, 0.05), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), poleCount);
    const flagCols = [0xef4444, 0x38bdf8, 0xfacc15, 0xffffff, 0x22c55e];
    let pi = 0;
    for (let z = -20; z < LEN + 80 && pi < poleCount; z += poleStep) {
      for (let s = -1; s <= 1 && pi < poleCount; s += 2) {
        const x = courseX(z) + s * (HALF + 0.72);
        dm.position.set(x, 1.25, z);
        dm.rotation.set(0, 0, 0);
        dm.scale.set(1, 1, 1);
        dm.updateMatrix();
        poles.setMatrixAt(pi, dm.matrix);
        dm.position.set(x + s * 0.32, 2.32, z);
        dm.updateMatrix();
        flags.setMatrixAt(pi, dm.matrix);
        cTmp.setHex(flagCols[pi % flagCols.length]);
        flags.setColorAt(pi, cTmp);
        pi++;
      }
    }
    poles.count = pi; flags.count = pi;
    poles.frustumCulled = false; flags.frustumCulled = false;
    scene.add(poles); scene.add(flags);

    /* 장애물 — 종류별 InstancedMesh · 카메라 바로 앞에 오면 사라지게(펭귄 가림 방지) */
    const fadeGroups = [];
    function trackFade(mesh, items, baseMatrices) {
      fadeGroups.push({ mesh: mesh, items: items, bases: baseMatrices, cur: items.map(() => 1) });
    }
    const obs = LAYOUT.obstacles;
    const cars = obs.filter((o) => o.type === "car");
    const snowmen = obs.filter((o) => o.type === "snowman");
    const rocks = obs.filter((o) => o.type === "rock");
    const logs = obs.filter((o) => o.type === "log");
    const balls = obs.filter((o) => o.type === "snowball");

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

    /* 얼음 바위 */
    if (rocks.length) {
      const rGeo = new THREE.IcosahedronGeometry(0.78, 0);
      const rocksM = new THREE.InstancedMesh(rGeo, mat.ice, rocks.length);
      const rockBases = [];
      rocks.forEach((o, i) => {
        const x = laneX(o.lane, o.z);
        dm.position.set(x, 0.42 * o.s, o.z);
        dm.rotation.set(rnd(), rnd() * 6.28, rnd() * 0.5);
        dm.scale.set(o.s * 1.1, o.s * 0.9, o.s * 1.15);
        dm.updateMatrix();
        rocksM.setMatrixAt(i, dm.matrix);
        rockBases.push(dm.matrix.clone());
      });
      trackFade(rocksM, rocks, rockBases);
      rocksM.frustumCulled = false;
      scene.add(rocksM);
    }

    /* 통나무 */
    if (logs.length) {
      const lGeo = new THREE.CylinderGeometry(0.36, 0.36, 2.6, 9);
      const logsM = new THREE.InstancedMesh(lGeo, mat.wood, logs.length);
      const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.12, 0.5), mat.snow, logs.length);
      const logBases = [[], []];
      logs.forEach((o, i) => {
        const x = laneX(o.lane, o.z), yaw = Math.atan2(courseSlope(o.z), 1) + o.rot * 0.4;
        dm.rotation.set(0, yaw, Math.PI / 2);
        dm.scale.set(o.s, o.s, o.s);
        dm.position.set(x, 0.36 * o.s, o.z); dm.updateMatrix(); logsM.setMatrixAt(i, dm.matrix); logBases[0].push(dm.matrix.clone());
        dm.rotation.set(0, yaw, 0);
        dm.position.set(x, 0.74 * o.s, o.z); dm.updateMatrix(); caps.setMatrixAt(i, dm.matrix); logBases[1].push(dm.matrix.clone());
      });
      trackFade(logsM, logs, logBases[0]);
      trackFade(caps, logs, logBases[1]);
      logsM.frustumCulled = caps.frustumCulled = false;
      scene.add(logsM); scene.add(caps);
    }

    /* 눈덩이 */
    if (balls.length) {
      const ballGeo = new THREE.IcosahedronGeometry(0.66, 1);
      const ballsM = new THREE.InstancedMesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0xf2f9ff, roughness: 0.85, flatShading: true }), balls.length);
      const ballBases = [];
      balls.forEach((o, i) => {
        const x = laneX(o.lane, o.z);
        dm.position.set(x, 0.56 * o.s, o.z);
        dm.rotation.set(rnd(), rnd() * 6.28, 0);
        dm.scale.setScalar(o.s);
        dm.updateMatrix();
        ballsM.setMatrixAt(i, dm.matrix);
        ballBases.push(dm.matrix.clone());
      });
      trackFade(ballsM, balls, ballBases);
      ballsM.frustumCulled = false;
      scene.add(ballsM);
    }

    /* 노란 가속 점프대 (경사면 + 꼭대기 턱 + 화살표) */
    const ramps = LAYOUT.ramps;
    if (ramps.length) {
      const w = RAMP.w, h = RAMP.h, d = RAMP.d;
      const shape = new THREE.BufferGeometry();
      const v = [
        -w / 2, 0, -d / 2, w / 2, 0, -d / 2, -w / 2, 0, d / 2, w / 2, 0, d / 2,
        -w / 2, h, d / 2, w / 2, h, d / 2
      ];
      const f = [
        0, 1, 3, 0, 3, 2,
        2, 3, 5, 2, 5, 4,
        0, 2, 4,
        1, 5, 3,
        0, 4, 5, 0, 5, 1
      ];
      shape.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      shape.setIndex(f);
      shape.computeVertexNormals();
      const rampsM = new THREE.InstancedMesh(shape, mat.ramp, ramps.length);
      const lip = new THREE.InstancedMesh(new THREE.BoxGeometry(w + 0.3, 0.16, 0.34), mat.white, ramps.length);
      /* 경사면의 흰 스텝 — 밟고 올라가는 게 눈에 보이게 */
      const rungs = new THREE.InstancedMesh(new THREE.BoxGeometry(w * 0.9, 0.1, 0.24), mat.white, ramps.length * 3);
      const slopeA = Math.atan2(h, d);
      let rungI = 0;
      const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTexture(), transparent: true, opacity: 0.95, depthWrite: false });
      const arrows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5), arrowMat, ramps.length);
      ramps.forEach((o, i) => {
        const x = laneX(o.lane, o.z), yaw = Math.atan2(courseSlope(o.z), 1);
        dm.position.set(x, 0.02, o.z);
        dm.rotation.set(0, yaw, 0);
        dm.scale.set(1, 1, 1);
        dm.updateMatrix();
        rampsM.setMatrixAt(i, dm.matrix);
        dm.position.set(x, h + 0.06, o.z + d / 2);
        dm.updateMatrix();
        lip.setMatrixAt(i, dm.matrix);
        dm.position.set(x, h * 0.62 + 0.08, o.z + 0.5);
        dm.rotation.set(-Math.PI / 2 + 0.4, yaw, 0);
        dm.updateMatrix();
        arrows.setMatrixAt(i, dm.matrix);
        [0.26, 0.56, 0.86].forEach((f) => {
          dm.position.set(x, h * f + 0.035, o.z - d / 2 + d * f);
          dm.rotation.set(-slopeA, yaw, 0);
          dm.scale.set(1, 1, 1);
          dm.updateMatrix();
          rungs.setMatrixAt(rungI++, dm.matrix);
        });
      });
      rampsM.frustumCulled = false; arrows.frustumCulled = false; lip.frustumCulled = false; rungs.frustumCulled = false;
      scene.add(rampsM); scene.add(lip); scene.add(arrows); scene.add(rungs);
      G.arrows = arrows;
    }

    /* 스타트 · 피니시 아치 (피니시는 코스 길이에 따라 이동) */
    function arch(z, label, bg, fg, checker, color) {
      const g = new THREE.Group();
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
      g.position.set(courseX(z), 0, z);
      g.rotation.y = Math.atan2(courseSlope(z), 1);
      scene.add(g);
      return g;
    }
    arch(-28, "START", "#1b3b6f", "#ffffff", false, 0x1b3b6f);

    /* 결승선 체커 바닥 + 피니시 아치 + 관중 (한 그룹으로 묶어 코스 길이에 맞춰 이동) */
    const finGroup = new THREE.Group();
    scene.add(finGroup);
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
    finGroup.add(line);

    const crowdGeo = new THREE.SphereGeometry(0.22, 6, 5);
    const crowdN = Math.round(120 * q) + 40;
    const crowd = new THREE.InstancedMesh(crowdGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), crowdN);
    const crowdCols = [0xff8fab, 0x9ad1f5, 0xffd166, 0x9be7c4, 0xc3a6ff, 0xffb48a];
    for (let i = 0; i < crowdN; i++) {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2) % 4;
      const zz = -30 + (Math.floor(i / 8) % 26) * 2.1 + row * 0.3;
      dm.position.set(side * (7.2 + row * 0.85), 0.5 + row * 0.28, zz);
      dm.rotation.set(0, 0, 0);
      dm.scale.setScalar(0.9 + ((i * 37) % 10) / 22);
      dm.updateMatrix();
      crowd.setMatrixAt(i, dm.matrix);
      cTmp.setHex(crowdCols[i % crowdCols.length]);
      crowd.setColorAt(i, cTmp);
    }
    crowd.frustumCulled = false;
    finGroup.add(crowd);

    /* 원경 산 */
    const mGeo = new THREE.ConeGeometry(38, 46, 4);
    const mMat = new THREE.MeshStandardMaterial({ color: 0xe8f2fb, roughness: 1, flatShading: true });
    for (let i = 0; i < 13; i++) {
      const m = new THREE.Mesh(mGeo, mMat);
      m.position.set(-190 + i * 42 + rnd() * 20, 8, LEN + 130 + rnd() * 70);
      m.scale.set(0.9 + rnd() * 0.9, 0.5 + rnd() * 0.7, 0.9 + rnd() * 0.8);
      m.rotation.y = rnd() * 3;
      scene.add(m);
    }

    /* 눈 내림 — 앞으로 쏟아지도록 속도에 따라 기울입니다 */
    const snowN = Math.round(1300 * q);
    const sPos = new Float32Array(snowN * 3);
    const sSpd = new Float32Array(snowN);
    const box = { x: 84, y: 40, z: 190 };
    for (let i = 0; i < snowN; i++) {
      sPos[i * 3] = (rnd() - 0.5) * box.x;
      sPos[i * 3 + 1] = rnd() * box.y;
      sPos[i * 3 + 2] = (rnd() - 0.5) * box.z;
      sSpd[i] = 1.8 + rnd() * 2.6;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({
      size: 0.44, map: snowSprite(), transparent: true, opacity: 0.9,
      depthWrite: false, sizeAttenuation: true
    });
    const snow = new THREE.Points(sGeo, sMat);
    snow.frustumCulled = false;
    scene.add(snow);

    /* 눈보라·스파크 파티클 (충돌·착지·몸싸움) */
    const puffN = q < 0.8 ? 96 : 170;
    const pPos = new Float32Array(puffN * 3);
    const pVel = new Float32Array(puffN * 3);
    const pLife = new Float32Array(puffN);
    const pMax = new Float32Array(puffN);
    const pCol = new Float32Array(puffN * 3);
    const pBase = new Float32Array(puffN * 3);
    for (let i = 0; i < puffN; i++) { pPos[i * 3 + 1] = -999; pLife[i] = 0; }
    const puffGeo = new THREE.BufferGeometry();
    puffGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    puffGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
    const puffMat = new THREE.PointsMaterial({
      size: 0.16, map: snowSprite(), transparent: true, vertexColors: true,
      depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95, sizeAttenuation: true
    });
    const puffPts = new THREE.Points(puffGeo, puffMat);
    puffPts.frustumCulled = false;
    scene.add(puffPts);
    let pCursor = 0;
    const tmpCol = new THREE.Color();
    G.puff = function (x, y, z, n, hex, spread, up, back) {
      const cnt = Math.max(1, Math.min(n || 10, puffN));
      tmpCol.setHex(hex == null ? 0xffffff : hex);
      for (let k = 0; k < cnt; k++) {
        const i = pCursor = (pCursor + 1) % puffN;
        pPos[i * 3] = x + (rnd() - 0.5) * 0.5;
        pPos[i * 3 + 1] = (y || 0) + (rnd() - 0.5) * 0.3;
        pPos[i * 3 + 2] = z + (rnd() - 0.5) * 0.5;
        pVel[i * 3] = (rnd() - 0.5) * (spread || 2.4);
        pVel[i * 3 + 1] = (up == null ? 1 : up) * (1.4 + rnd() * 2.6);
        pVel[i * 3 + 2] = -(back == null ? 2.4 : back) * (0.4 + rnd());
        pLife[i] = pMax[i] = 0.42 + rnd() * 0.5;
        pBase[i * 3] = tmpCol.r; pBase[i * 3 + 1] = tmpCol.g; pBase[i * 3 + 2] = tmpCol.b;
      }
      puffGeo.attributes.position.needsUpdate = true;
    };

    /* 레이서 발밑 그림자 */
    const blobMat = new THREE.MeshBasicMaterial({ map: blobSprite(), transparent: true, depthWrite: false, opacity: 0.85 });
    const blobGeo = new THREE.PlaneGeometry(2.2, 2.2);
    blobGeo.rotateX(-Math.PI / 2);

    G.LEN = LEN; G.HALF = HALF;
    G.snow = snow; G.snowData = { pos: sPos, spd: sSpd, n: snowN, box: box };
    G.blobGeo = blobGeo; G.blobMat = blobMat;
    G.layout = LAYOUT;
    G.sun = sun;
    G.finishGroup = finGroup;
    let finishArch = null;
    G.setFinish = function (z) {
      if (finishArch) scene.remove(finishArch);
      finishArch = arch(z + 1.5, "FINISH", "#111827", "#ffe066", true, 0xdc2f3c);
      line.position.set(0, 0.03, 0);
      finGroup.position.set(courseX(z), 0, z);
      G.finishZ = z;
    };
    G.setFinish(endZ(45));

    const fadeM = new THREE.Matrix4();
    G.update = function (dt, camPos, ctx) {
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

      /* 눈 — 카메라 이동 + 주행 속도만큼 앞으로 쏟아짐 */
      const spd = (ctx && ctx.speed) || 0;
      const extra = spd * 0.62;
      const p = sPos;
      const hx = box.x / 2, hz = box.z / 2, hy = box.y;
      for (let i = 0; i < snowN; i++) {
        p[i * 3 + 1] -= (sSpd[i] + spd * 0.12) * dt;
        p[i * 3] += Math.sin((p[i * 3 + 1] + i) * 0.6) * dt * 0.5;
        p[i * 3 + 2] -= extra * dt;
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

      /* 파티클 수명 */
      let alive = false;
      for (let i = 0; i < puffN; i++) {
        if (pLife[i] <= 0) continue;
        alive = true;
        pLife[i] -= dt;
        const k = Math.max(0, pLife[i] / pMax[i]);
        if (pLife[i] <= 0) {
          pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0;
          pPos[i * 3 + 1] = -999;
          continue;
        }
        pPos[i * 3] += pVel[i * 3] * dt;
        pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
        pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
        pVel[i * 3 + 1] -= 7.5 * dt;
        pVel[i * 3] *= 0.96; pVel[i * 3 + 2] *= 0.96;
        const f = k * k;
        pCol[i * 3] = pBase[i * 3] * f;
        pCol[i * 3 + 1] = pBase[i * 3 + 1] * f;
        pCol[i * 3 + 2] = pBase[i * 3 + 2] * f;
      }
      if (alive) {
        puffGeo.attributes.position.needsUpdate = true;
        puffGeo.attributes.color.needsUpdate = true;
      }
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
  const tmpM2 = new THREE.Matrix4();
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
        /* o: {x,y,z, yaw, lean, pitch, color} */
        base.makeRotationY(o.yaw || 0);
        if (o.pitch) base.multiply(tmpM.makeRotationX(o.pitch));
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

  global.PS = {
    LEN: LEN, HALF: HALF, SPEED: SPEED, RAMP: RAMP,
    courseX: courseX, courseSlope: courseSlope, laneX: laneX, startLane: startLane,
    endZ: endZ,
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
