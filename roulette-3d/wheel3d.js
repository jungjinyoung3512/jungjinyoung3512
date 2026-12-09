/* ══════════════════════════════════════════════════════════════════════
   🎡 대형 3D 룰렛 — 무대 엔진 (Three.js)
   · 메탈릭 실버 / 딥블루 세그먼트 + 골드·실버 베젤 + 전구 링 체이스
   · 상단 대형 포인터가 회전 중 틱틱 튕깁니다
   · 강연장 대형 스크린용: 화면을 가득 채우는 웅장한 스케일
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";

  var THREE = global.THREE;
  var R = 3.0;                    /* 휠 반지름 */
  var BULBS = 48;

  var renderer = null, scene = null, camera = null, clock = null;
  var wheelSpin = null;           /* 회전하는 부분 */
  var pointerPivot = null, pointerArrow = null, pointerGlow = null;
  var bulbs = null, bulbBase = [], bulbPhase = 0;
  var disc = null, texCanvas = null, tex = null, texNeedsPaint = true;
  var labels = [];
  var rotDeg = 0;                 /* 시계방향 회전각(도) */
  var spinning = false;
  var spinAnim = null;
  var lastCross = 0;
  var onboarding = true;
  var raf = null;
  var hostEl = null;
  var events = { tick: null, done: null, click: null };
  var spotlight = null, rimGlow = null;
  var H = 0;
  var pointerKick = 0;
  var winPulse = 0;
  var reduce = false;

  /* ── 색 ── */
  var NAVY_A = "#16275C", NAVY_B = "#0B1533";
  var SILVER_A = "#F6F9FE", SILVER_B = "#B9C6DA";
  var BLUE_MID = "#31518F";

  function isNarrow() { return (camera ? camera.aspect : 1.6) < 1.25; }

  /* ══════════ 환경 반사맵 (무대 조명이 금속에 맺히도록) ══════════ */
  function makeEnvTexture() {
    var c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    var g = c.getContext("2d");
    var grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, "#0A1430");
    grd.addColorStop(0.42, "#0B1B44");
    grd.addColorStop(0.56, "#132458");
    grd.addColorStop(1, "#04070F");
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);

    function glow(x, y, r, col, a) {
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = a; g.fillStyle = rg;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
    }
    /* 무대 조명 4기 — 골드 2 + 블루/퍼플 2 */
    glow(220, 120, 180, "#FFE7B0", 0.95);
    glow(760, 130, 190, "#FFD98A", 0.9);
    glow(60, 200, 220, "#3E8BFF", 0.85);
    glow(960, 210, 240, "#7C4BFF", 0.8);
    glow(512, 250, 420, "#1D3E86", 0.55);
    /* 바닥 반사 */
    var fl = g.createLinearGradient(0, 300, 0, 512);
    fl.addColorStop(0, "rgba(80,130,255,0.20)");
    fl.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fl; g.fillRect(0, 300, 1024, 212);
    /* 조명 스트라이프 */
    for (var i = 0; i < 16; i++) {
      var x = (i / 16) * 1024 + 12;
      g.fillStyle = i % 2 ? "rgba(120,170,255,0.10)" : "rgba(255,220,150,0.07)";
      g.fillRect(x, 0, 8, 300);
    }

    var t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    if ("colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ══════════ 휠 텍스처 (칸·이름) ══════════ */
  function paintWheel() {
    if (!texCanvas) return;
    var S = texCanvas.width, C = S / 2, RAD = S * 0.497;
    var g = texCanvas.getContext("2d");
    var n = Math.max(2, labels.length);
    var seg = (Math.PI * 2) / n;

    g.clearRect(0, 0, S, S);

    /* 바탕 원 */
    g.save();
    g.beginPath(); g.arc(C, C, RAD, 0, Math.PI * 2); g.clip();

    for (var i = 0; i < n; i++) {
      var a0 = -Math.PI / 2 + i * seg;
      var a1 = a0 + seg;
      var mid = (i + 0.5) * seg;
      var kind = (i % 2 === 0) ? "silver" : "navy";
      if (n % 2 === 1 && i === n - 1) kind = "mid";

      /* 세그먼트 채우기 — 방사형 금속 그라데이션 */
      var lg = g.createLinearGradient(
        C + Math.cos(a0) * RAD * 0.12, C + Math.sin(a0) * RAD * 0.12,
        C + Math.cos(mid) * RAD, C + Math.sin(mid) * RAD
      );
      if (kind === "silver") {
        lg.addColorStop(0, SILVER_B); lg.addColorStop(0.35, SILVER_A);
        lg.addColorStop(0.72, "#DCE5F2"); lg.addColorStop(1, "#A9B8CE");
      } else if (kind === "navy") {
        lg.addColorStop(0, NAVY_B); lg.addColorStop(0.4, NAVY_A);
        lg.addColorStop(0.85, "#1B2F6B"); lg.addColorStop(1, "#22407E");
      } else {
        lg.addColorStop(0, "#12224C"); lg.addColorStop(0.5, BLUE_MID);
        lg.addColorStop(1, "#4A6FAC");
      }
      g.beginPath();
      g.moveTo(C, C);
      g.arc(C, C, RAD, a0, a1);
      g.closePath();
      g.fillStyle = lg;
      g.fill();

      /* 칸 경계 */
      g.strokeStyle = kind === "silver" ? "rgba(20,34,64,.30)" : "rgba(200,220,255,.34)";
      g.lineWidth = Math.max(1.2, S / 1400);
      g.beginPath();
      g.moveTo(C, C);
      g.lineTo(C + Math.cos(a0) * RAD, C + Math.sin(a0) * RAD);
      g.stroke();
    }

    /* 중앙 광택 — 유리 같은 하이라이트 */
    var gloss = g.createRadialGradient(C - RAD * 0.25, C - RAD * 0.35, RAD * 0.05, C, C, RAD * 1.05);
    gloss.addColorStop(0, "rgba(255,255,255,.20)");
    gloss.addColorStop(0.32, "rgba(255,255,255,.05)");
    gloss.addColorStop(0.72, "rgba(255,255,255,0)");
    gloss.addColorStop(1, "rgba(0,0,0,.22)");
    g.fillStyle = gloss;
    g.beginPath(); g.arc(C, C, RAD, 0, Math.PI * 2); g.fill();
    g.restore();

    /* 텍스트 */
    var fs = n <= 6 ? S * 0.062 : n <= 10 ? S * 0.05 : n <= 16 ? S * 0.04
      : n <= 24 ? S * 0.032 : n <= 40 ? S * 0.026 : n <= 64 ? S * 0.021 : S * 0.0182;
    var font = "800 " + fs.toFixed(1) + "px 'Pretendard Variable',Pretendard,'Noto Sans KR','Apple SD Gothic Neo',sans-serif";

    g.textAlign = "right";
    g.textBaseline = "middle";
    for (var j = 0; j < n; j++) {
      var ang = -Math.PI / 2 + (j + 0.5) * seg;
      var txt = String(labels[j] == null ? "" : labels[j]);
      if (!txt) continue;
      var kind2 = (j % 2 === 0) ? "silver" : "navy";
      if (n % 2 === 1 && j === n - 1) kind2 = "mid";

      g.save();
      g.translate(C, C);
      g.rotate(ang);
      /* 바깥쪽에서 안쪽으로 읽히게 */
      var maxW = RAD * 0.60;
      var size = fs;
      do {
        g.font = "800 " + size.toFixed(1) + "px 'Pretendard Variable',Pretendard,'Noto Sans KR','Apple SD Gothic Neo',sans-serif";
        if (g.measureText(txt).width <= maxW || size < fs * 0.55) break;
        size *= 0.92;
      } while (true);

      var tx = RAD * 0.955;
      if (kind2 === "silver") {
        g.fillStyle = "rgba(9,18,38,.92)";
        g.fillText(txt, tx, 0);
        g.fillStyle = "rgba(255,255,255,.30)";
        g.fillText(txt, tx, -size * 0.045);
      } else {
        g.fillStyle = "#F2F7FF";
        g.fillText(txt, tx, 0);
        g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = size * 0.24;
        g.fillText(txt, tx, 0);
        g.shadowBlur = 0;
      }
      g.restore();
    }

    /* 테두리 링 */
    g.beginPath();
    g.arc(C, C, RAD - S * 0.004, 0, Math.PI * 2);
    g.lineWidth = S * 0.012;
    g.strokeStyle = "rgba(226,236,250,.55)";
    g.stroke();

    if (tex) tex.needsUpdate = true;
  }

  /* ══════════ 무대 ══════════ */
  function buildStage() {
    var env = makeEnvTexture();
    scene.environment = env;
    scene.fog = new THREE.FogExp2(0x050A18, 0.028);

    /* 배경 벽 */
    var wallMat = new THREE.MeshStandardMaterial({ color: 0x060B1A, roughness: 0.85, metalness: 0.15 });
    var wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 34), wallMat);
    wall.position.set(0, 4, -12);
    scene.add(wall);

    /* 무대 네온 패널 — 참고 이미지의 좌우 조명 기둥 */
    var cols = [0x2F6BFF, 0x7C4BFF, 0x2F6BFF, 0x8B5CF6, 0x1D9BFF, 0x6D3BFF];
    for (var i = 0; i < 14; i++) {
      var side = i % 2 === 0 ? -1 : 1;
      var x = side * (5.2 + (i * 0.83) % 7.4);
      var h = 6 + (i * 3.1) % 7;
      var w = 0.16 + (i % 3) * 0.09;
      var m = new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: 0.55 });
      var bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), m);
      bar.position.set(x, 1.4 + (i % 4) * 0.5, -9.4 - (i % 3) * 0.9);
      scene.add(bar);
      var m2 = new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: 0.16 });
      var halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 5, h * 1.04), m2);
      halo.position.copy(bar.position); halo.position.z -= 0.1;
      scene.add(halo);
    }

    /* 바닥 — 광택 무대 */
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 50),
      new THREE.MeshStandardMaterial({ color: 0x0A1430, roughness: 0.22, metalness: 0.85, envMapIntensity: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.82;
    scene.add(floor);

    /* 무대 원형 발광 링 (바닥) */
    var ringMat = new THREE.MeshBasicMaterial({ color: 0x3B7BFF, transparent: true, opacity: 0.35 });
    var fRing = new THREE.Mesh(new THREE.RingGeometry(4.1, 4.22, 96), ringMat);
    fRing.rotation.x = -Math.PI / 2;
    fRing.position.y = -3.80;
    scene.add(fRing);
    var fRing2 = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.26, 96), new THREE.MeshBasicMaterial({ color: 0x8B5CF6, transparent: true, opacity: 0.22 }));
    fRing2.rotation.x = -Math.PI / 2;
    fRing2.position.y = -3.80;
    scene.add(fRing2);

    /* 조명 기둥 빔 (위에서 내려오는 스포트라이트) */
    var beamMat = new THREE.MeshBasicMaterial({ color: 0x9CC4FF, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    [-3.4, 3.4].forEach(function (x) {
      var beam = new THREE.Mesh(new THREE.ConeGeometry(2.0, 12, 28, 1, true), beamMat);
      beam.position.set(x, 2.2, -5.5);
      beam.rotation.z = x > 0 ? 0.22 : -0.22;
      scene.add(beam);
    });
    var beamC = new THREE.Mesh(new THREE.ConeGeometry(2.6, 14, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xFFE3B0, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beamC.position.set(0, 3.4, -6.5);
    scene.add(beamC);

    /* 조명 */
    scene.add(new THREE.AmbientLight(0x2A3E6E, 1.15));
    var hemi = new THREE.HemisphereLight(0x93B6FF, 0x0A1020, 0.85);
    scene.add(hemi);

    var key = new THREE.DirectionalLight(0xFFFFFF, 2.0);
    key.position.set(4.5, 9, 9);
    scene.add(key);

    var fill = new THREE.DirectionalLight(0x8FB6FF, 1.1);
    fill.position.set(-7, 3, 6);
    scene.add(fill);

    spotlight = new THREE.PointLight(0xFFD79A, 60, 0, 2);
    spotlight.position.set(0, 5.2, 5.5);
    scene.add(spotlight);

    var blue = new THREE.PointLight(0x4E7BFF, 45, 0, 2);
    blue.position.set(-6.5, 1.5, 3.5);
    scene.add(blue);
    var purple = new THREE.PointLight(0x8B5CF6, 40, 0, 2);
    purple.position.set(6.5, 1.5, 3.5);
    scene.add(purple);

    /* 뒤쪽 림라이트 */
    var back = new THREE.PointLight(0x6EA8FF, 30, 0, 2);
    back.position.set(0, 2.2, -6);
    scene.add(back);
  }

  function buildWheel() {
    var assembly = new THREE.Group();
    assembly.position.set(0, 0.55, 0);
    assembly.rotation.x = -0.055;
    scene.add(assembly);

    wheelSpin = new THREE.Group();
    assembly.add(wheelSpin);

    /* 세그먼트 원판 */
    texCanvas = document.createElement("canvas");
    texCanvas.width = 2048; texCanvas.height = 2048;
    tex = new THREE.CanvasTexture(texCanvas);
    if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace; else tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    var discMat = new THREE.MeshStandardMaterial({
      map: tex, metalness: 0.45, roughness: 0.34, envMapIntensity: 0.9
    });
    disc = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 128), discMat);
    disc.position.z = 0.075;
    wheelSpin.add(disc);

    /* 원판 두께 (옆면) */
    var sideMat = new THREE.MeshStandardMaterial({ color: 0x111C3A, metalness: 0.95, roughness: 0.3, envMapIntensity: 1.0 });
    var body = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.985, R * 0.985, 0.16, 128, 1, true), sideMat);
    body.rotation.x = Math.PI / 2;
    body.position.z = 0;
    wheelSpin.add(body);

    /* 실버 링 (안쪽 베젤) */
    var silverMat = new THREE.MeshStandardMaterial({ color: 0xE3EAF5, metalness: 1.0, roughness: 0.16, envMapIntensity: 1.35 });
    var innerRing = new THREE.Mesh(new THREE.TorusGeometry(R * 0.99, 0.055, 18, 140), silverMat);
    innerRing.position.z = 0.08;
    wheelSpin.add(innerRing);

    /* 골드 외곽 베젤 */
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xE0AE55, metalness: 1.0, roughness: 0.22, envMapIntensity: 1.4 });
    var goldRing = new THREE.Mesh(new THREE.TorusGeometry(R * 1.055, 0.10, 20, 160), goldMat);
    goldRing.position.z = 0.03;
    wheelSpin.add(goldRing);

    var goldRing2 = new THREE.Mesh(new THREE.TorusGeometry(R * 1.055, 0.055, 16, 160), new THREE.MeshStandardMaterial({ color: 0xFFE2A8, metalness: 1.0, roughness: 0.12, envMapIntensity: 1.6 }));
    goldRing2.position.z = 0.085;
    wheelSpin.add(goldRing2);

    /* 실버 외곽 (두꺼운 크롬 테) */
    var chromeMat = new THREE.MeshStandardMaterial({ color: 0xF1F6FC, metalness: 1.0, roughness: 0.1, envMapIntensity: 1.6 });
    var chrome = new THREE.Mesh(new THREE.TorusGeometry(R * 1.115, 0.075, 18, 160), chromeMat);
    chrome.position.z = 0.02;
    wheelSpin.add(chrome);

    /* 전구 링 */
    bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.075, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xFFFFFF, toneMapped: false }),
      BULBS
    );
    var m4 = new THREE.Matrix4();
    var col = new THREE.Color();
    for (var i = 0; i < BULBS; i++) {
      var a = (i / BULBS) * Math.PI * 2;
      var rr = R * 1.088;
      m4.makeTranslation(Math.cos(a) * rr, Math.sin(a) * rr, 0.11);
      bulbs.setMatrixAt(i, m4);
      bulbs.setColorAt(i, col.setHex(0xFFF0C4));
      bulbBase.push(0);
    }
    bulbs.instanceMatrix.needsUpdate = true;
    wheelSpin.add(bulbs);

    /* 전구 뒤 골드 트레이 */
    var tray = new THREE.Mesh(new THREE.TorusGeometry(R * 1.088, 0.045, 12, 160), new THREE.MeshStandardMaterial({ color: 0x6B4B1E, metalness: 0.9, roughness: 0.45 }));
    tray.position.z = 0.02;
    wheelSpin.add(tray);

    /* 허브 (중앙) */
    var hubMat = new THREE.MeshStandardMaterial({ color: 0xE8EEF8, metalness: 1.0, roughness: 0.14, envMapIntensity: 1.5 });
    var hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.60, 0.18, 48), hubMat);
    hubBase.rotation.x = Math.PI / 2;
    hubBase.position.z = 0.12;
    wheelSpin.add(hubBase);

    var hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 14, 64), new THREE.MeshStandardMaterial({ color: 0xD9A84E, metalness: 1.0, roughness: 0.2, envMapIntensity: 1.4 }));
    hubRing.position.z = 0.20;
    wheelSpin.add(hubRing);

    /* 별 모양 */
    var star = new THREE.Shape();
    var SP = 5, RO = 0.40, RI = 0.165;
    for (var s = 0; s < SP * 2; s++) {
      var ang = (s / (SP * 2)) * Math.PI * 2 - Math.PI / 2;
      var rad = s % 2 === 0 ? RO : RI;
      var px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      if (s === 0) star.moveTo(px, py); else star.lineTo(px, py);
    }
    star.closePath();
    var starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    var starMesh = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ color: 0xFFD87A, metalness: 1.0, roughness: 0.18, envMapIntensity: 1.6 }));
    starMesh.position.z = 0.21;
    wheelSpin.add(starMesh);

    var hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 20), new THREE.MeshStandardMaterial({ color: 0xFFF3D0, metalness: 1.0, roughness: 0.1 }));
    hubCap.position.z = 0.30;
    wheelSpin.add(hubCap);

    /* ── 스탠드 (받침대) ── */
    var standMat = new THREE.MeshStandardMaterial({ color: 0xCDD7E6, metalness: 1.0, roughness: 0.2, envMapIntensity: 1.25 });
    var standDark = new THREE.MeshStandardMaterial({ color: 0x8C9AB2, metalness: 1.0, roughness: 0.3, envMapIntensity: 1.1 });

    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.15, 40), standMat);
    neck.position.set(0, -R - 0.62, -0.02);
    assembly.add(neck);

    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.075, 14, 40), new THREE.MeshStandardMaterial({ color: 0xD9A84E, metalness: 1.0, roughness: 0.22 }));
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -R - 0.12, -0.02);
    assembly.add(collar);

    var collar2 = collar.clone();
    collar2.position.y = -R - 1.12;
    assembly.add(collar2);

    var foot = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.20, 64), standDark);
    foot.position.set(0, -R - 1.26, -0.02);
    assembly.add(foot);

    var footTop = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.07, 64), standMat);
    footTop.position.set(0, -R - 1.14, -0.02);
    assembly.add(footTop);

    var footRing = new THREE.Mesh(new THREE.TorusGeometry(1.20, 0.045, 12, 72), new THREE.MeshStandardMaterial({ color: 0xD9A84E, metalness: 1.0, roughness: 0.25 }));
    footRing.rotation.x = Math.PI / 2;
    footRing.position.set(0, -R - 1.34, -0.02);
    assembly.add(footRing);

    /* ── 상단 대형 포인터 ── */
    pointerPivot = new THREE.Group();
    pointerPivot.position.set(0, R + 0.62, 0.16);
    assembly.add(pointerPivot);

    var chrome2 = new THREE.MeshStandardMaterial({ color: 0xF4F8FD, metalness: 1.0, roughness: 0.08, envMapIntensity: 1.8 });
    var pointerBody = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.95, 32), chrome2);
    pointerBody.rotation.z = Math.PI;         /* 뾰족한 끝이 아래로 */
    pointerBody.position.y = -0.1;
    pointerPivot.add(pointerBody);

    pointerArrow = new THREE.Group();
    var shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.1), new THREE.MeshStandardMaterial({ color: 0xE0AE55, metalness: 1.0, roughness: 0.2 }));
    shaft.position.y = 0.46;
    pointerArrow.add(shaft);
    var knob = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 20), new THREE.MeshStandardMaterial({ color: 0xFFD98A, metalness: 1.0, roughness: 0.14 }));
    knob.position.y = 0.66;
    pointerArrow.add(knob);
    pointerPivot.add(pointerArrow);

    pointerGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture(), color: 0xFFE1A0, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    pointerGlow.scale.set(2.2, 2.2, 1);
    pointerGlow.position.set(0, -0.35, -0.1);
    pointerPivot.add(pointerGlow);

    /* 바깥 후광 */
    rimGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture(), color: 0xFFC978, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    rimGlow.scale.set(9.2, 9.2, 1);
    rimGlow.position.set(0, 0.55, -0.6);
    scene.add(rimGlow);
  }

  function makeGlowTexture() {
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    var g = c.getContext("2d");
    var rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, "rgba(255,255,255,1)");
    rg.addColorStop(0.35, "rgba(255,235,190,.45)");
    rg.addColorStop(1, "rgba(255,200,120,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    if ("colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* ══════════ 렌더 루프 ══════════ */
  var colTmp = new THREE.Color();
  var last = 0;

  function loop(ts) {
    raf = requestAnimationFrame(loop);
    var now = ts || performance.now();
    var dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;

    /* 회전 */
    if (spinAnim) {
      var t = (now - spinAnim.t0) / spinAnim.dur;
      if (t >= 1) t = 1;
      var e = 1 - Math.pow(1 - t, 4);
      var deg = spinAnim.from + (spinAnim.to - spinAnim.from) * e;
      /* 마지막 감속 구간의 미세한 흔들림 */
      if (t > 0.86) deg += Math.sin(t * 90) * 0.55 * (1 - (t - 0.86) / 0.14);
      rotDeg = deg;
      wheelSpin.rotation.z = -rotDeg * Math.PI / 180;

      /* 칸 경계 통과 → 틱 */
      var n = Math.max(2, labels.length);
      var pos = (rotDeg / (360 / n));
      var fl = Math.floor(pos);
      if (fl !== lastCross) {
        lastCross = fl;
        pointerKick = 1;
        if (events.tick) events.tick();
      }

      if (t >= 1) {
        var sel = spinAnim.idx;
        spinning = false;
        spinAnim = null;
        winPulse = 1;
        if (events.done) events.done(sel);
      }
    }

    /* 전구 체이스 */
    bulbPhase += dt * (spinning ? 15 : 2.1);
    if (bulbs) {
      for (var i = 0; i < BULBS; i++) {
        var w = Math.sin(bulbPhase - i * 0.62);
        var v = spinning ? (w > 0.15 ? 1 : 0.16) : (0.45 + 0.55 * Math.max(0, w));
        if (winPulse > 0) v = (Math.sin(bulbPhase * 3 - i * 0.9) > 0) ? 1 : 0.1;
        var k = 0.08 + 0.92 * v;
        colTmp.setRGB(1.0 * k, 0.94 * k, 0.72 * k);
        bulbs.setColorAt(i, colTmp);
      }
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    }

    /* 포인터 튕김 */
    if (pointerKick > 0) {
      pointerKick = Math.max(0, pointerKick - dt * 5.5);
      if (pointerPivot) {
        pointerPivot.rotation.z = Math.sin(pointerKick * Math.PI) * 0.16 * (pointerKick);
        pointerPivot.position.y = R + 0.62 + Math.sin(pointerKick * Math.PI) * 0.035;
      }
    } else if (pointerPivot) {
      pointerPivot.rotation.z *= 0.85;
    }

    /* 후광 호흡 */
    if (winPulse > 0) {
      winPulse = Math.max(0, winPulse - dt * 0.55);
      var pv = 0.14 + winPulse * 0.5;
      if (rimGlow) { rimGlow.material.opacity = pv; rimGlow.scale.setScalar(9.2 + winPulse * 2.4); }
      if (pointerGlow) pointerGlow.material.opacity = 0.45 + winPulse * 0.55;
    } else {
      if (rimGlow) rimGlow.material.opacity = 0.14 + 0.03 * Math.sin(now / 900);
      if (pointerGlow) pointerGlow.material.opacity = 0.5 + 0.12 * Math.sin(now / 700);
    }

    /* 무대 조명 흔들림 */
    if (spotlight) spotlight.intensity = 60 + Math.sin(now / 620) * 8;

    if (texNeedsPaint && !spinning) { paintWheel(); texNeedsPaint = false; }

    camera.position.z = baseCamZ() + (spinAnim ? 0 : 0);

    renderer.render(scene, camera);
  }

  function baseCamZ() {
    var a = camera.aspect;
    var z = 14.0;                              /* 무대 전체(포인터·받침대)가 들어오는 거리 */
    var need = 10.8 / Math.max(0.34, a);       /* 좁은 화면에서는 폭에 맞춰 뒤로 */
    return Math.min(34, Math.max(z, need));
  }

  /* ══════════ 공개 API ══════════ */
  var api = {
    init: function (canvasEl, opts) {
      opts = opts || {};
      if (!THREE) return false;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: false, powerPreference: "high-performance" });
      } catch (e) { return false; }
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x04070F, 1);
      if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
      if ("toneMapping" in renderer) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; }

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
      camera.position.set(0, 1.5, 14);
      camera.lookAt(0, 0.6, 0);

      clock = new THREE.Clock();
      buildStage();
      buildWheel();
      this.resize();

      if (opts.labels) this.setLabels(opts.labels);
      raf = requestAnimationFrame(loop);
      return true;
    },

    resize: function () {
      if (!renderer) return;
      var el = renderer.domElement;
      var w = el.clientWidth || el.parentNode.clientWidth || 1280;
      var h = el.clientHeight || el.parentNode.clientHeight || 720;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = baseCamZ();
      camera.updateProjectionMatrix();
    },

    setLabels: function (arr) {
      labels = (arr || []).slice(0, 200);
      if (!labels.length) labels = ["1", "2"];
      if (labels.length < 2) labels = ["1", "2"];
      texNeedsPaint = true;
      if (!spinning) { paintWheel(); texNeedsPaint = false; }
    },

    setOnTick: function (fn) { events.tick = fn; },
    setOnDone: function (fn) { events.done = fn; },
    setOnClick: function (fn) { events.click = fn; },

    /** idx 칸이 포인터(정상)에 오도록 회전 */
    spinTo: function (idx, turns, dur) {
      if (!labels.length) return;
      var n = labels.length;
      var seg = 360 / n;
      var base = (idx + 0.5) * seg;
      var cur = rotDeg % 360;
      var target = base + Math.floor((rotDeg + (turns || 6) * 360) / 360) * 360;
      while (target < rotDeg + (turns || 6) * 360 - 180) target += 360;
      spinning = true;
      winPulse = 0;
      spinAnim = { from: rotDeg, to: target, t0: performance.now(), dur: dur || 5200, idx: idx };
    },

    isSpinning: function () { return spinning; },

    angleOf: function () { return rotDeg; },

    /** 화면 좌표 → 칸 번호 (없으면 -1) */
    indexAt: function (cx, cy) {
      if (!renderer || !labels.length) return -1;
      var rect = renderer.domElement.getBoundingClientRect();
      var center = new THREE.Vector3(0, 0.55, 0.1).project(camera);
      var sx = rect.left + (center.x * 0.5 + 0.5) * rect.width;
      var sy = rect.top + (-center.y * 0.5 + 0.5) * rect.height;
      var edge = new THREE.Vector3(R * 1.0, 0.55, 0.1).project(camera);
      var ex = rect.left + (edge.x * 0.5 + 0.5) * rect.width;
      var rad = Math.abs(ex - sx);
      var dx = cx - sx, dy = cy - sy;
      var dist = Math.sqrt(dx * dx + dy * dy * 1.0);
      if (dist > rad * 1.16 || dist < rad * 0.04) return -1;
      var ang = Math.atan2(dx, -dy) * 180 / Math.PI;   /* 위쪽 기준 시계방향 */
      if (ang < 0) ang += 360;
      var n = labels.length, seg = 360 / n;
      var local = (ang + rotDeg) % 360;
      if (local < 0) local += 360;
      var idx = Math.floor(local / seg);
      return Math.max(0, Math.min(n - 1, idx));
    },

    celebrate: function () { winPulse = 1; },

    reset: function () { rotDeg = 0; wheelSpin.rotation.z = 0; }
  };

  global.Roulette3D = api;
})(window);
