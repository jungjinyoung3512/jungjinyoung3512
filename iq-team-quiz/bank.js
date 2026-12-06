/*! ══════════════════════════════════════════════════════════════════════
    🧠 두뇌 풀가동! IQ 팀빌딩 — 문제 은행 (bank.js)
    · 객관식 60문항 (하 20 / 중 20 / 상 20)  ← 전부 인라인 SVG 벡터 생성기
    · 주관식 넌센스 22문항 (라운드당 최대 5문항 사용 · 여분 포함)
    · 정답 1개 + 서로 완전히 구분되는 오답 5개 (중복 서명 자동 제거)
    · 라운드 빌더: 3문제 객관식 → 4번째 주관식 리듬 고정, 난이도·문항 수 선택
    ══════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  /* ───────────── 난수 · 유틸 ───────────── */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rint(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
  function shuf(rng, a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function normAng(a) { return ((a % 360) + 360) % 360; }
  function r1(v) { return Math.round(v * 10) / 10; }

  /* ───────────── 색 · SVG 기본 ───────────── */
  var INK = '#2C3138', SOFT = '#9AA3AD', FRAME = '#D9DEE4', PAPER = '#FCFDFE';
  var COL = { green: '#3E9C61', blue: '#3C6ED6', red: '#D64A4E', amber: '#D6A028', purple: '#7859D4', teal: '#2C9A9A', ink: INK, gray: '#9AA3AD' };

  function S(w, h, inner) { return '<svg viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>'; }
  function line(x1, y1, x2, y2, c, sw) { return '<line x1="' + r1(x1) + '" y1="' + r1(y1) + '" x2="' + r1(x2) + '" y2="' + r1(y2) + '" stroke="' + (c || INK) + '" stroke-width="' + (sw || 2.4) + '" stroke-linecap="round"/>'; }
  function dot(cx, cy, r, c) { return '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(r) + '" fill="' + (c || INK) + '"/>'; }
  function circ(cx, cy, r, fill, stroke, sw) { return '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(r) + '" fill="' + (fill || 'none') + '" stroke="' + (stroke || INK) + '" stroke-width="' + (sw || 2.4) + '"/>'; }
  function ptsStr(pts) { return pts.map(function (p) { return r1(p[0]) + ',' + r1(p[1]); }).join(' '); }
  function poly(pts, fill, stroke, sw) { return '<polygon points="' + ptsStr(pts) + '" fill="' + (fill || 'none') + '" stroke="' + (stroke || INK) + '" stroke-width="' + (sw || 2.4) + '" stroke-linejoin="round"/>'; }
  function regPts(cx, cy, r, n, rot) {
    var p = [];
    for (var i = 0; i < n; i++) { var a = ((rot || 0) + i * 360 / n - 90) * Math.PI / 180; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return p;
  }
  function starPts(cx, cy, R, r, n, rot) {
    var p = [];
    for (var i = 0; i < n * 2; i++) { var a = ((rot || -90) + i * 180 / n) * Math.PI / 180; var rr = (i % 2 ? r : R); p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    return p;
  }
  function sym(kind, cx, cy, r, fill, color) {
    var c = color || INK, f = fill || 'none';
    if (kind === 'square') return '<rect x="' + r1(cx - r) + '" y="' + r1(cy - r) + '" width="' + r1(2 * r) + '" height="' + r1(2 * r) + '" rx="' + r1(r * 0.14) + '" fill="' + f + '" stroke="' + c + '" stroke-width="2.4"/>';
    if (kind === 'triangle') return poly(regPts(cx, cy + r * 0.06, r * 1.14, 3, 0), f, c);
    if (kind === 'star') return poly(starPts(cx, cy, r, r * 0.45, 5, -90), f, c);
    if (kind === 'hex') return poly(regPts(cx, cy, r, 6, 0), f, c);
    if (kind === 'diamond') return poly(regPts(cx, cy, r, 4, 45), f, c);
    if (kind === 'pent') return poly(regPts(cx, cy, r, 5, 0), f, c);
    return circ(cx, cy, r, f, c);
  }

  /* ───────────── 보드(문제판) 조립 ───────────── */
  function qMark(cx, cy) {
    return '<text x="' + r1(cx) + '" y="' + r1(cy) + '" text-anchor="middle" dominant-baseline="central" font-family="Pretendard,system-ui,sans-serif" font-size="40" font-weight="800" fill="#4FA971">?</text>';
  }
  function numTxt(v) {
    var s = String(v);
    return '<text x="50" y="53" text-anchor="middle" dominant-baseline="central" font-family="Pretendard,system-ui,sans-serif" font-size="' + (s.length > 2 ? 32 : (s.length > 1 ? 40 : 48)) + '" font-weight="800" fill="' + INK + '">' + s + '</text>';
  }
  function signTxt(s, cw) {
    return '<text x="' + r1(cw / 2) + '" y="' + r1(cw / 2) + '" text-anchor="middle" dominant-baseline="central" font-family="Pretendard,system-ui,sans-serif" font-size="' + r1(cw * 0.46) + '" font-weight="700" fill="' + SOFT + '">' + s + '</text>';
  }
  function cellInner(x, y, w, h, content) {
    var p = 6;
    return '<svg x="' + r1(x + p) + '" y="' + r1(y + p) + '" width="' + r1(w - 2 * p) + '" height="' + r1(h - 2 * p) + '" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">' + content + '</svg>';
  }
  /* cells: {content} | {q:true} | {sign:'+'} | null */
  function boardGrid(cells, cols, cw) {
    cw = cw || 76; var gap = 10;
    var rows = Math.ceil(cells.length / cols);
    var W = cols * cw + (cols - 1) * gap, H = rows * cw + (rows - 1) * gap;
    var out = '';
    cells.forEach(function (c, i) {
      if (!c) return;
      var x = (i % cols) * (cw + gap), y = Math.floor(i / cols) * (cw + gap);
      if (c.sign !== undefined) { out += '<g transform="translate(' + r1(x) + ',' + r1(y) + ')">' + signTxt(c.sign, cw) + '</g>'; return; }
      out += '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + cw + '" height="' + cw + '" rx="7" fill="' + PAPER + '" stroke="' + (c.q ? '#8FD3A8' : FRAME) + '" stroke-width="' + (c.q ? 1.8 : 1.3) + '"/>';
      if (c.q) out += '<g transform="translate(' + r1(x) + ',' + r1(y) + ')">' + qMark(cw / 2, cw / 2 + 1) + '</g>';
      else out += cellInner(x, y, cw, cw, c.content);
    });
    return S(W, H, out);
  }
  function choiceSvg(content) { return S(100, 100, content); }

  /* 문제 객체 마무리: 보기 6개 · 중복 제거 · 정답 포함 확인 */
  function finish(prompt, board, items, ansKey) {
    if (items.length !== 6) throw new Error('보기 6개 필요: ' + items.length);
    var seen = {}, hasAns = false;
    items.forEach(function (it) {
      if (seen[it.sig]) throw new Error('보기 중복: ' + it.sig);
      seen[it.sig] = 1;
      if (!it.k || !it.svg) throw new Error('보기 형식 오류');
      if (it.k === ansKey) hasAns = true;
    });
    if (!hasAns) throw new Error('정답 보기 누락: ' + ansKey);
    return { prompt: prompt, board: board, choices: items, ansKey: ansKey };
  }
  function assemble(correct, cands, n) {
    var out = [correct], sigs = {}; sigs[correct.sig] = 1;
    cands.forEach(function (c) { if (out.length < n && !sigs[c.sig]) { sigs[c.sig] = 1; out.push(c); } });
    if (out.length < n) throw new Error('서로 다른 보기 부족(' + out.length + ')');
    return out;
  }

  /* ───────────── 그림 요소 ───────────── */
  function arrowFig(angle, color) {
    var cx = 50, cy = 50, L = 64;
    return '<g transform="rotate(' + angle + ' ' + cx + ' ' + cy + ')">'
      + line(cx - L / 2, cy, cx + L * 0.24, cy, color, 7)
      + '<polygon points="' + r1(cx + L * 0.12) + ',' + (cy - 17) + ' ' + r1(cx + L / 2) + ',' + cy + ' ' + r1(cx + L * 0.12) + ',' + (cy + 17) + '" fill="' + color + '"/>'
      + '</g>';
  }
  function clusterFig(kind, n, color) {
    var cols = n <= 3 ? n : (n <= 4 ? 2 : (n <= 9 ? 3 : 4));
    var rows = Math.ceil(n / cols);
    var w = 82 / cols, h = 82 / rows, rad = Math.min(w, h) * 0.33;
    var out = '';
    for (var i = 0; i < n; i++) {
      var r = Math.floor(i / cols), c = i % cols;
      out += sym(kind, 9 + w * (c + 0.5), 9 + h * (r + 0.5), rad, 'none', color);
    }
    return out;
  }
  function pieFig(k, denom, color) {
    var r = 36;
    if (k <= 0) return circ(50, 50, r, 'none', INK, 2.4);
    if (k >= denom) return circ(50, 50, r, color, INK, 2.4);
    var frac = k / denom, a0 = -90 * Math.PI / 180, a1 = a0 + frac * 2 * Math.PI;
    var x0 = 50 + r * Math.cos(a0), y0 = 50 + r * Math.sin(a0);
    var x1 = 50 + r * Math.cos(a1), y1 = 50 + r * Math.sin(a1);
    var large = frac > 0.5 ? 1 : 0;
    return '<path d="M50,50 L' + r1(x0) + ',' + r1(y0) + ' A' + r + ',' + r + ' 0 ' + large + ' 1 ' + r1(x1) + ',' + r1(y1) + ' Z" fill="' + color + '"/>'
      + circ(50, 50, r, 'none', INK, 2.4);
  }
  function dotRowFig(total, pos, color) {
    var out = '', gap = 74 / total, rad = Math.min(10.5, gap * 0.36);
    for (var i = 1; i <= total; i++) {
      var x = 50 + (i - (total + 1) / 2) * gap;
      out += (i === pos) ? dot(x, 50, rad, color) : circ(x, 50, rad, 'none', SOFT, 2);
    }
    return out;
  }
  function smileyFig(ant) {
    var cx = 50, cy = 57, r = 23;
    var s = circ(cx, cy, r, 'none', INK, 2.4);
    s += dot(cx - r * 0.36, cy - r * 0.16, 2.6, INK) + dot(cx + r * 0.36, cy - r * 0.16, 2.6, INK);
    s += '<path d="M' + r1(cx - r * 0.38) + ',' + r1(cy + r * 0.2) + ' Q' + cx + ',' + r1(cy + r * 0.62) + ' ' + r1(cx + r * 0.38) + ',' + r1(cy + r * 0.2) + '" fill="none" stroke="' + INK + '" stroke-width="2.1" stroke-linecap="round"/>';
    var spread = ant >= 4 ? 1.95 : 1.25;
    for (var i = 0; i < ant; i++) {
      var t = ant === 1 ? 0 : (i / (ant - 1) - 0.5);
      var a = -Math.PI / 2 + t * spread;
      var x1 = cx + Math.cos(a) * (r + 1), y1 = cy + Math.sin(a) * (r + 1);
      var x2 = cx + Math.cos(a) * (r + 11), y2 = cy + Math.sin(a) * (r + 11);
      s += line(x1, y1, x2, y2, INK, 2) + dot(x2, y2, 2.7, INK);
    }
    return s;
  }
  function clockFig(h, m) {
    var s = circ(50, 50, 37, 'none', INK, 2.6);
    for (var i = 0; i < 12; i++) {
      var a = i * 30 * Math.PI / 180;
      s += line(50 + Math.sin(a) * 30, 50 - Math.cos(a) * 30, 50 + Math.sin(a) * 34, 50 - Math.cos(a) * 34, SOFT, 1.2);
    }
    var ha = ((h % 12) * 30 + (m || 0) * 0.5) * Math.PI / 180;
    s += line(50, 50, 50 + Math.sin(ha) * 19, 50 - Math.cos(ha) * 19, INK, 3.4);
    var ma = (m || 0) * 6 * Math.PI / 180;
    s += line(50, 50, 50 + Math.sin(ma) * 28, 50 - Math.cos(ma) * 28, INK, 2);
    s += dot(50, 50, 2.6, INK);
    return s;
  }
  function barFig(v) {
    var h = Math.max(4, v * 7.4), y = 88 - h;
    return line(12, 88, 88, 88, SOFT, 1.4)
      + '<rect x="33" y="' + r1(y) + '" width="34" height="' + r1(h) + '" rx="3" fill="' + COL.blue + '" opacity="0.85"/>';
  }
  function diceFig(n) {
    var P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
    var s = '<rect x="16" y="16" width="68" height="68" rx="12" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.4"/>';
    (P[n] || []).forEach(function (p) { s += dot(50 + p[0] * 19, 50 + p[1] * 19, 6, INK); });
    return s;
  }
  function patSvg(rows, color) {
    var n = rows.length, m = rows[0].length;
    var cs = Math.min(84 / m, 84 / n), ox = (100 - cs * m) / 2, oy = (100 - cs * n) / 2;
    var s = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < m; x++) {
      s += '<rect x="' + r1(ox + x * cs) + '" y="' + r1(oy + y * cs) + '" width="' + r1(cs) + '" height="' + r1(cs) + '" fill="' + (rows[y][x] === '1' ? (color || INK) : '#FFFFFF') + '" stroke="#E1E6EB" stroke-width="0.8"/>';
    }
    return s;
  }
  function randPat(rng, n, density) {
    var out = [];
    for (var y = 0; y < n; y++) { var r = ''; for (var x = 0; x < n; x++) r += (rng() < density ? '1' : '0'); out.push(r); }
    return out;
  }
  function patOp(a, b, op) {
    return a.map(function (row, y) {
      return row.split('').map(function (ch, x) {
        var A = ch === '1', B = b[y][x] === '1';
        return (op === 'xor' ? (A !== B) : op === 'or' ? (A || B) : (A && B)) ? '1' : '0';
      }).join('');
    });
  }
  function patFlip(p, y, x) {
    return p.map(function (row, yy) { return row.split('').map(function (ch, xx) { return (yy === y && xx === x) ? (ch === '1' ? '0' : '1') : ch; }).join(''); });
  }
  function patCount(p) { var n = 0; p.forEach(function (r) { n += (r.split('1').length - 1); }); return n; }
  function patKey(p) { return p.join('/'); }
  function patShift(p, dy, dx) {
    var n = p.length, out = [];
    for (var y = 0; y < n; y++) { var r = ''; for (var x = 0; x < n; x++) { var sy = y - dy, sx = x - dx; r += (sy >= 0 && sy < n && sx >= 0 && sx < n && p[sy][sx] === '1') ? '1' : '0'; } out.push(r); }
    return out;
  }

  /* 도형 뒤집기용 비대칭 폴리곤 */
  var FLIP_SHAPES = [
    [[34, 22], [56, 22], [56, 50], [78, 50], [78, 72], [34, 72]],
    [[30, 24], [70, 24], [70, 42], [52, 42], [52, 82], [30, 82]],
    [[34, 22], [66, 22], [66, 38], [50, 38], [50, 50], [64, 50], [64, 64], [50, 64], [50, 82], [34, 82]],
    [[28, 26], [50, 26], [50, 44], [74, 44], [74, 62], [50, 62], [50, 80], [28, 80]]
  ];
  function tfPts(pts, tf) {
    return pts.map(function (p) {
      var nx = p[0] - 50, ny = p[1] - 50;
      if (tf.m) nx = -nx;
      if (tf.r) { var a = tf.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); var rx = nx * c - ny * s, ry = nx * s + ny * c; nx = rx; ny = ry; }
      return [nx + 50, ny + 50];
    });
  }
  function polyFig(pts, tf) { return poly(tfPts(pts, tf), 'none', INK, 2.6); }

  /* 복합 도형(회전 문제) */
  function motifFig(rot, mir) {
    var t = 'rotate(' + rot + ' 50 50)' + (mir ? ' translate(100,0) scale(-1,1)' : '');
    return '<g transform="' + t + '">'
      + '<rect x="28" y="28" width="44" height="44" rx="3" fill="none" stroke="' + INK + '" stroke-width="2.4"/>'
      + '<polygon points="28,28 48,28 28,48" fill="' + COL.blue + '"/>'
      + dot(64, 34, 4.6, COL.red)
      + '<polygon points="72,72 72,54 54,72" fill="' + COL.green + '"/>'
      + '</g>';
  }

  /* ───────────── 가족 1 · 화살표 회전 (하) ───────────── */
  function famRot(rng) {
    var step = pick(rng, [45, 90, 135, -45, -90, -135]);
    var base = rint(rng, 0, 7) * 45;
    var useColor = rng() < 0.35;
    var cols = [COL.green, COL.blue, COL.green];
    var ansAng = normAng(base + step * 3);
    var ansCol = useColor ? COL.blue : INK;
    var boardCells = [0, 1, 2].map(function (i) {
      return { content: arrowFig(normAng(base + step * i), useColor ? cols[i] : INK) };
    });
    var board = boardGrid(boardCells.concat([{ q: true }]), 4);
    var key = function (a, c) { return 'a' + a + (useColor ? '|' + c : ''); };
    var sigOf = function (a, c) { return 'a' + a + (useColor ? '|' + c : ''); };
    var cands = [];
    shuf(rng, [step, -step, 2 * step, -2 * step, 180, 45, -45, 90, -90, 135, -135, 225]).forEach(function (o) {
      var a = normAng(ansAng + o);
      cands.push({ k: key(a, ansCol), sig: sigOf(a, ansCol), svg: choiceSvg(arrowFig(a, ansCol)) });
    });
    if (useColor) {
      shuf(rng, [COL.green, COL.amber, COL.red, COL.purple]).forEach(function (c) {
        cands.push({ k: key(ansAng, c), sig: sigOf(ansAng, c), svg: choiceSvg(arrowFig(ansAng, c)) });
      });
    }
    var correct = { k: key(ansAng, ansCol), sig: sigOf(ansAng, ansCol), svg: choiceSvg(arrowFig(ansAng, ansCol)) };
    return finish(pick(rng, [
      '화살표가 같은 각도로 돌아요. 네 번째 칸은?',
      '일정한 규칙으로 도는 화살표, 다음 모양은?',
      '화살표 방향의 규칙을 찾아 고르세요.'
    ]), board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 2 · 도형 개수 (하) ───────────── */
  function famCount(rng) {
    var d = rint(rng, 1, 3), n0 = rint(rng, 1, 4);
    var shape = pick(rng, ['circle', 'square', 'triangle', 'star']);
    var seq = [n0, n0 + d, n0 + 2 * d], ans = n0 + 3 * d;
    var board = boardGrid(seq.map(function (c) { return { content: clusterFig(shape, c, COL.blue) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'n' + ans, sig: 'n' + ans, svg: choiceSvg(numTxt(ans)) };
    var cands = [];
    shuf(rng, [ans - 1, ans + 1, ans + 2, ans - 2, ans + 3, ans - 3, ans + d, ans - d]).forEach(function (v) {
      if (v > 0 && v < 40) cands.push({ k: 'n' + v, sig: 'n' + v, svg: choiceSvg(numTxt(v)) });
    });
    return finish('도형이 일정하게 늘어나요. 네 번째 칸의 도형은 몇 개?', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 3 · 원 채우기 (하) ───────────── */
  function famPie(rng) {
    var denom = 8, step = 2, k0 = pick(rng, [1, 2]);
    var color = pick(rng, [COL.green, COL.blue, COL.amber]);
    var seq = [k0, k0 + step, k0 + 2 * step], ans = k0 + 3 * step;
    var board = boardGrid(seq.map(function (k) { return { content: pieFig(k, denom, color) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'f' + ans, sig: 'f' + ans, svg: choiceSvg(pieFig(ans, denom, color)) };
    var cands = [];
    shuf(rng, [ans - 1, ans + 1, ans - 2, ans + 2, ans - 3, ans + 3, 1, 3, 5]).forEach(function (k) {
      if (k >= 0 && k <= denom) cands.push({ k: 'f' + k, sig: 'f' + k, svg: choiceSvg(pieFig(k, denom, color)) });
    });
    return finish('색칠된 부분이 규칙대로 늘어요. 네 번째 원은?', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 4 · 점 이동 (하) ───────────── */
  function famMoveDot(rng) {
    var total = pick(rng, [4, 5]);
    var start = rint(rng, 1, total - 3);
    var color = pick(rng, [COL.green, COL.blue, COL.red]);
    var seq = [start, start + 1, start + 2], ans = start + 3;
    var board = boardGrid(seq.map(function (p) { return { content: dotRowFig(total, p, color) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'p' + ans + color, sig: 'p' + ans + color, svg: choiceSvg(dotRowFig(total, ans, color)) };
    var cands = [];
    [COL.green, COL.blue, COL.red, COL.amber].filter(function (c) { return c !== color; }).forEach(function (c) {
      cands.push({ k: 'p' + ans + c, sig: 'p' + ans + c, svg: choiceSvg(dotRowFig(total, ans, c)) });
    });
    [ans - 1, ans - 2, ans + 1, ans - 3].forEach(function (p) {
      if (p >= 1 && p <= total) cands.push({ k: 'p' + p + color, sig: 'p' + p + color, svg: choiceSvg(dotRowFig(total, p, color)) });
    });
    return finish('점이 한 칸씩 움직여요. 네 번째 칸은?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 5 · 좌우 뒤집기 (하) ───────────── */
  function famFlip(rng) {
    var sh = shuf(rng, FLIP_SHAPES);
    var A = sh[0], B = sh[1];
    var board = boardGrid([
      { content: polyFig(A, { m: false, r: 0 }) },
      { content: polyFig(A, { m: true, r: 0 }) },
      { content: polyFig(B, { m: false, r: 0 }) },
      { q: true }
    ], 2);
    var tfs = [{ m: true, r: 0 }, { m: false, r: 0 }, { m: false, r: 90 }, { m: false, r: 180 }, { m: false, r: 270 }, { m: true, r: 90 }, { m: true, r: 180 }];
    var mk = function (tf) {
      var p = tfPts(B, tf), sig = 'p' + ptsStr(p);
      return { k: 't' + (tf.m ? 'm' : '') + tf.r, sig: sig, svg: choiceSvg(poly(p, 'none', INK, 2.6)) };
    };
    var correct = mk(tfs[0]);
    var cands = tfs.slice(1).map(mk);
    return finish('위 그림처럼 도형을 좌우로 뒤집으면?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 6 · 안테나 개수 (하) ───────────── */
  function famAntenna(rng) {
    var board = boardGrid([0, 1, 2].map(function (n) { return { content: smileyFig(n) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'an3', sig: 'an3', svg: choiceSvg(smileyFig(3)) };
    var cands = [0, 1, 2, 4, 5, 6].map(function (n) { return { k: 'an' + n, sig: 'an' + n, svg: choiceSvg(smileyFig(n)) }; });
    return finish('안테나가 하나씩 늘어요. 네 번째 얼굴은?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 7 · 숫자 수열 (하) ───────────── */
  function famSeqNum(rng) {
    var a = rint(rng, 1, 9), d = rint(rng, 2, 6);
    var seq = [a, a + d, a + 2 * d], ans = a + 3 * d;
    var board = boardGrid(seq.map(function (v) { return { content: numTxt(v) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'n' + ans, sig: 'n' + ans, svg: choiceSvg(numTxt(ans)) };
    var cands = [];
    shuf(rng, [ans - 1, ans + 1, ans - d, ans + d, ans - 2, ans + 2, ans + 3]).forEach(function (v) {
      if (v > 0) cands.push({ k: 'n' + v, sig: 'n' + v, svg: choiceSvg(numTxt(v)) });
    });
    return finish('수의 규칙을 찾아 ?에 들어갈 수를 고르세요.', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 8 · 원 크기 (하) ───────────── */
  function famSize(rng) {
    var r0 = rint(rng, 9, 13), d = rint(rng, 4, 7);
    var seq = [r0, r0 + d, r0 + 2 * d], ans = r0 + 3 * d;
    var board = boardGrid(seq.map(function (r) { return { content: circ(50, 50, r, 'none', INK, 2.6) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'r' + ans, sig: 'r' + ans, svg: choiceSvg(circ(50, 50, ans, 'none', INK, 2.6)) };
    var cands = [];
    [ans - 2, ans + 2, ans - d, ans + d, ans - 5, ans + 5].forEach(function (r) {
      if (r > 4) cands.push({ k: 'r' + r, sig: 'r' + r, svg: choiceSvg(circ(50, 50, r, 'none', INK, 2.6)) });
    });
    return finish('원이 일정하게 커져요. 다음 원의 크기는?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 9 · 다각형 변 (중) ───────────── */
  function famSides(rng) {
    var rot = rint(rng, 0, 25);
    var seq = [3, 4, 5], ans = 6;
    var board = boardGrid(seq.map(function (n) { return { content: poly(regPts(50, 50, 34, n, rot), 'none', INK, 2.6) }; }).concat([{ q: true }]), 4);
    var mk = function (n) { return { k: 's' + n, sig: 's' + n, svg: choiceSvg(poly(regPts(50, 50, 34, n, rot), 'none', INK, 2.6)) }; };
    var correct = mk(ans);
    var cands = [3, 4, 5, 7, 8, 9].map(mk);
    return finish('변의 수가 하나씩 늘어요. 다음 도형은?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 10 · 도형 속 모양 (중) ───────────── */
  function innerFig(shape, inner) {
    var s = sym(shape, 50, 50, 29, 'none', INK);
    if (inner === 'dot') s += dot(50, 50, 7, INK);
    if (inner === 'ring') s += circ(50, 50, 7, 'none', SOFT, 2.4);
    return s;
  }
  function famInner(rng) {
    var shapes = shuf(rng, ['circle', 'triangle', 'square']);
    var inners = shuf(rng, ['dot', 'ring', 'none']);
    var cellInnerOf = function (r, c) { return inners[(c - r + 3) % 3]; };
    var cells = [];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      if (r === 2 && c === 2) cells.push({ q: true });
      else cells.push({ content: innerFig(shapes[c], cellInnerOf(r, c)) });
    }
    var board = boardGrid(cells, 3);
    var ansShape = shapes[2], ansInner = cellInnerOf(2, 2);
    var correct = { k: ansShape + ansInner, sig: ansShape + ansInner, svg: choiceSvg(innerFig(ansShape, ansInner)) };
    var cands = [];
    shapes.forEach(function (sh) { ['dot', 'ring', 'none'].forEach(function (inn) {
      if (!(sh === ansShape && inn === ansInner)) cands.push({ k: sh + inn, sig: sh + inn, svg: choiceSvg(innerFig(sh, inn)) });
    }); });
    return finish('규칙에 맞는 도형을 고르세요', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 11 · 마방진 (중) ───────────── */
  function famMagic(rng) {
    var base = [[2, 7, 6], [9, 5, 1], [4, 3, 8]];
    var k = pick(rng, [0, 0, 1, 2, 3, 5]);
    var rot = rint(rng, 0, 3), mir = rng() < 0.5;
    var m = base.map(function (r) { return r.slice(); });
    for (var i = 0; i < rot; i++) m = m[0].map(function (_, c) { return m.map(function (row) { return row[c]; }).reverse(); });
    if (mir) m = m.map(function (r) { return r.slice().reverse(); });
    var cells = [];
    m.forEach(function (row) { row.forEach(function (v) {
      if (v === 8) cells.push({ q: true }); else cells.push({ content: numTxt(v + k) });
    }); });
    var ans = 8 + k;
    var board = boardGrid(cells, 3);
    var correct = { k: 'n' + ans, sig: 'n' + ans, svg: choiceSvg(numTxt(ans)) };
    var cands = [];
    shuf(rng, [ans - 1, ans + 1, ans + 2, ans - 2, ans + 3, ans - 3]).forEach(function (v) {
      if (v > 0) cands.push({ k: 'n' + v, sig: 'n' + v, svg: choiceSvg(numTxt(v)) });
    });
    return finish('가로·세로·대각선의 합이 모두 같아요. ?에 들어갈 수는?', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 12 · 별 개수 (중) ───────────── */
  function famStars(rng) {
    var rule = pick(rng, ['odd', 'even', 'square', 'double']);
    var seq, ans;
    if (rule === 'odd') { seq = [1, 3, 5]; ans = 7; }
    else if (rule === 'even') { seq = [2, 4, 6]; ans = 8; }
    else if (rule === 'square') { seq = [1, 4, 9]; ans = 16; }
    else { seq = [1, 2, 4]; ans = 8; }
    var board = boardGrid(seq.map(function (c) { return { content: clusterFig('star', c, COL.amber) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'n' + ans, sig: 'n' + ans, svg: choiceSvg(numTxt(ans)) };
    var cands = [];
    shuf(rng, [ans - 1, ans + 1, ans - 2, ans + 2, ans + 3, ans - 3]).forEach(function (v) {
      if (v > 0) cands.push({ k: 'n' + v, sig: 'n' + v, svg: choiceSvg(numTxt(v)) });
    });
    return finish('별의 개수 규칙을 찾으세요. 네 번째 칸은 몇 개?', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 13 · 도형 방정식 (중) ───────────── */
  function famEq(rng) {
    var a = rint(rng, 2, 7), b = rint(rng, 1, 7);
    if (b === a) b = (b === 7 ? 1 : b + 1);
    var iconA = pick(rng, ['star', 'circle', 'hex', 'diamond']), iconB = pick(rng, ['triangle', 'square', 'pent']);
    var icA = function () { return { content: sym(iconA, 50, 50, 30, 'none', COL.blue) }; };
    var icB = function () { return { content: sym(iconB, 50, 50, 30, 'none', COL.green) }; };
    var cells = [
      icA(), { sign: '+' }, icA(), { sign: '=' }, { content: numTxt(2 * a) },
      icA(), { sign: '+' }, icB(), { sign: '=' }, { content: numTxt(a + b) },
      icB(), { sign: '=' }, { q: true }, null, null
    ];
    var board = boardGrid(cells, 5, 70);
    var ans = b;
    var correct = { k: 'n' + ans, sig: 'n' + ans, svg: choiceSvg(numTxt(ans)) };
    var cands = [];
    shuf(rng, [ans + 1, ans - 1, ans + 2, ans - 2, a, a + b, 2 * a, ans + 3]).forEach(function (v) {
      if (v > 0 && v !== ans) cands.push({ k: 'n' + v, sig: 'n' + v, svg: choiceSvg(numTxt(v)) });
    });
    return finish('도형이 가리키는 수를 찾으세요. ?에 들어갈 수는?', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 14 · 시계 (중) ───────────── */
  function famClock(rng) {
    var h0 = rint(rng, 1, 6), step = pick(rng, [2, 3, 4]);
    var hr = function (i) { return ((h0 - 1 + step * i) % 12) + 1; };
    var seq = [hr(0), hr(1), hr(2)], ans = hr(3);
    var board = boardGrid(seq.map(function (h) { return { content: clockFig(h, 0) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'h' + ans, sig: 'h' + ans, svg: choiceSvg(clockFig(ans, 0)) };
    var cands = [], seen = {};
    seen[ans] = 1;
    for (var d = 1; d <= 11 && cands.length < 6; d++) {
      var h = ((ans - 1 + d) % 12) + 1;
      if (!seen[h]) { seen[h] = 1; cands.push({ k: 'h' + h, sig: 'h' + h, svg: choiceSvg(clockFig(h, 0)) }); }
    }
    return finish('시계가 일정한 간격으로 흘러요. 네 번째 시계의 시각은?', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 15 · 막대 길이 (중) ───────────── */
  function famBars(rng) {
    var v0 = rint(rng, 1, 3), d = pick(rng, [2, 3]);
    var seq = [v0, v0 + d, v0 + 2 * d], ans = v0 + 3 * d;
    var board = boardGrid(seq.map(function (v) { return { content: barFig(v) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'b' + ans, sig: 'b' + ans, svg: choiceSvg(barFig(ans)) };
    var cands = [];
    [ans - 1, ans + 1, ans - 2, ans + 2, ans - d, ans + d].forEach(function (v) {
      if (v > 0) cands.push({ k: 'b' + v, sig: 'b' + v, svg: choiceSvg(barFig(v)) });
    });
    return finish('막대가 점점 길어져요. 다음 막대는?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 16 · 3×3 회전 격자 (중) ───────────── */
  function famGridRot(rng) {
    var base = rint(rng, 0, 7) * 45;
    var ang = function (r, c) { return normAng(base + (r + c) * 45); };
    var cells = [];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      if (r === 2 && c === 2) cells.push({ q: true });
      else cells.push({ content: arrowFig(ang(r, c), INK) });
    }
    var board = boardGrid(cells, 3);
    var ans = ang(2, 2);
    var correct = { k: 'a' + ans, sig: 'a' + ans, svg: choiceSvg(arrowFig(ans, INK)) };
    var cands = [];
    shuf(rng, [45, -45, 90, -90, 135, -135, 180]).forEach(function (o) {
      var a = normAng(ans + o);
      cands.push({ k: 'a' + a, sig: 'a' + a, svg: choiceSvg(arrowFig(a, INK)) });
    });
    return finish('오른쪽·아래로 갈수록 45°씩 돌아요. ?에 들어갈 화살표는?', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 17 · 유추 변형 (중) ───────────── */
  var ANA_TF = ['dot', 'ring', 'fill', 'grow', 'shrink', 'sidedots'];
  function anaFig(kind, tf) {
    var r = kind === 'triangle' ? 27 : 26;
    if (tf === 'fill') return sym(kind, 50, 50, r, COL.amber, COL.amber);
    if (tf === 'grow') return sym(kind, 50, 50, r * 1.3, 'none', INK);
    if (tf === 'shrink') return sym(kind, 50, 50, r * 0.7, 'none', INK);
    var s = sym(kind, 50, 50, r, 'none', INK);
    if (tf === 'dot') s += dot(50, 50, 6, INK);
    if (tf === 'ring') s += circ(50, 50, 6.5, 'none', SOFT, 2.4);
    if (tf === 'sidedots') s += dot(12, 50, 5, COL.red) + dot(88, 50, 5, COL.red);
    return s;
  }
  function famAnalogy(rng) {
    var kinds = shuf(rng, ['circle', 'triangle', 'square', 'hex', 'star', 'diamond']);
    var A = kinds[0], B = kinds[1], tf = pick(rng, ANA_TF);
    var board = boardGrid([
      { content: anaFig(A, 'none') }, { content: anaFig(A, tf) },
      { content: anaFig(B, 'none') }, { q: true }
    ], 2);
    var mk = function (t) { return { k: t, sig: t + B, svg: choiceSvg(anaFig(B, t)) }; };
    var correct = mk(tf);
    var cands = ANA_TF.filter(function (t) { return t !== tf; }).map(mk);
    return finish('위 그림과 같은 변형을 아래 도형에 하면?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 18 · 픽셀 XOR (상) ───────────── */
  function famPix(rng, op) {
    var n = 5, guard = 0;
    var A, B, C, D, E, F, G, H, ansP;
    do {
      A = randPat(rng, n, 0.44); B = randPat(rng, n, 0.4);
      C = randPat(rng, n, 0.42); D = randPat(rng, n, 0.38);
      E = patOp(A, B, op); F = patOp(C, D, op);
      G = randPat(rng, n, 0.44); H = randPat(rng, n, 0.4);
      ansP = patOp(G, H, op);
      guard++;
    } while (guard < 40 && (patCount(E) < 3 || patCount(F) < 3 || patCount(ansP) < 3 || patCount(ansP) > 21
      || patKey(ansP) === patKey(G) || patKey(ansP) === patKey(H)
      || patKey(patOp(G, H, op === 'xor' ? 'or' : 'xor')) === patKey(ansP)));
    var cells = [A, B, E, C, D, F, G, H].map(function (p) { return { content: patSvg(p) }; });
    cells.push({ q: true });
    var board = boardGrid(cells, 3);
    var correct = { k: 'p', sig: patKey(ansP), svg: choiceSvg(patSvg(ansP)) };
    var cands = [];
    var alt = patOp(G, H, op === 'xor' ? 'or' : 'xor');
    cands.push({ k: 'alt', sig: patKey(alt), svg: choiceSvg(patSvg(alt)) });
    var cand = [[0, 0], [1, 3], [3, 1], [2, 4], [4, 2], [1, 1], [3, 3]];
    shuf(rng, cand).forEach(function (c) {
      var q = patFlip(ansP, c[0], c[1]);
      cands.push({ k: 'f' + c[0] + c[1], sig: patKey(q), svg: choiceSvg(patSvg(q)) });
    });
    cands.push({ k: 'and', sig: patKey(patOp(G, H, 'and')), svg: choiceSvg(patSvg(patOp(G, H, 'and'))) });
    return finish('규칙에 맞는 마지막 칸을 고르세요.', board, assemble(correct, cands, 6), correct.k);
  }
  function famXor(rng) { return famPix(rng, 'xor'); }
  function famOr(rng) { return famPix(rng, 'or'); }

  /* ───────────── 가족 19 · 주사위 합 (상) ───────────── */
  function famDice(rng) {
    var a = rint(rng, 1, 3), b = rint(rng, 1, 3), c = a + b;
    var d = rint(rng, 1, 3), e = rint(rng, 1, 3), ans = d + e;
    if (ans > 6) { e = 6 - d; ans = 6; }
    var cells = [
      { content: diceFig(a) }, { sign: '+' }, { content: diceFig(b) }, { sign: '=' }, { content: diceFig(c) },
      { content: diceFig(d) }, { sign: '+' }, { content: diceFig(e) }, { sign: '=' }, { q: true }
    ];
    var board = boardGrid(cells, 5, 70);
    var correct = { k: 'd' + ans, sig: 'd' + ans, svg: choiceSvg(diceFig(ans)) };
    var cands = [];
    [1, 2, 3, 4, 5, 6].forEach(function (f) { if (f !== ans) cands.push({ k: 'd' + f, sig: 'd' + f, svg: choiceSvg(diceFig(f)) }); });
    return finish('주사위 눈의 합을 보고 ?에 들어갈 주사위를 고르세요.', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 20 · 대칭 합치기 (상) ───────────── */
  function famSym(rng) {
    var n = 6, half = 3, L, ok = false, guard = 0;
    do {
      L = [];
      var cnt = 0;
      for (var y = 0; y < n; y++) {
        var row = '';
        for (var x = 0; x < half; x++) { var b = rng() < 0.45 ? '1' : '0'; row += b; if (b === '1') cnt++; }
        L.push(row);
      }
      var palin = L.every(function (r) { return r === r.split('').reverse().join(''); });
      ok = cnt >= 5 && cnt <= 13 && !palin;
      guard++;
    } while (!ok && guard < 60);
    var rev = function (r) { return r.split('').reverse().join(''); };
    var leftTile = L.map(function (r) { return r + '000'; });
    var rightTile = L.map(function (r) { return '000' + rev(r); });
    var answer = L.map(function (r) { return r + rev(r); });
    var unmir = L.map(function (r) { return r + r; });
    var bothMir = L.map(function (r) { return rev(r) + rev(r); });
    var vflip = answer.slice().reverse();
    var rolled = answer.slice(1).concat([answer[0]]);
    var toggled = answer.map(function (r, i) { return i === 2 ? patFlip([r], 0, 1)[0] : r; });
    var board = boardGrid([
      { content: patSvg(leftTile) },
      { sign: '+' },
      { content: patSvg(rightTile) },
      { sign: '=' },
      { q: true }
    ], 5, 70);
    var correct = { k: 'sym', sig: patKey(answer), svg: choiceSvg(patSvg(answer)) };
    var cands = [unmir, bothMir, vflip, rolled, toggled].map(function (p, i) {
      return { k: 'w' + i, sig: patKey(p), svg: choiceSvg(patSvg(p)) };
    });
    return finish('두 조각을 겹쳐 좌우 대칭인 무늬로 완성하세요.', board, assemble(correct, cands, 6), correct.k);
  }

  /* ───────────── 가족 21 · 블록 빼기 (상) ───────────── */
  function famBlock(rng) {
    var n = 5, A, B, guard = 0, inCnt, outCnt;
    do {
      A = randPat(rng, n, 0.5); B = randPat(rng, n, 0.28);
      inCnt = 0; outCnt = 0;
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        if (B[y][x] === '1') { if (A[y][x] === '1') inCnt++; else outCnt++; }
      }
      guard++;
    } while (guard < 60 && (inCnt < 2 || outCnt < 1 || patCount(A) < 6));
    var ans = A.map(function (r, y) { return r.split('').map(function (ch, x) { return (ch === '1' && B[y][x] !== '1') ? '1' : '0'; }).join(''); });
    var board = boardGrid([
      { content: patSvg(A) }, { sign: '−' }, { content: patSvg(B) }, { sign: '=' }, { q: true }
    ], 5, 70);
    var correct = { k: 'sub', sig: patKey(ans), svg: choiceSvg(patSvg(ans)) };
    var cands = [
      { k: 'a', sig: patKey(A), svg: choiceSvg(patSvg(A)) },
      { k: 'or', sig: patKey(patOp(A, B, 'or')), svg: choiceSvg(patSvg(patOp(A, B, 'or'))) },
      { k: 'xor', sig: patKey(patOp(A, B, 'xor')), svg: choiceSvg(patSvg(patOp(A, B, 'xor'))) },
      { k: 'sh', sig: patKey(patShift(A, 0, 1)), svg: choiceSvg(patSvg(patShift(A, 0, 1))) },
      { k: 'fl', sig: patKey(patFlip(ans, 1, 1)), svg: choiceSvg(patSvg(patFlip(ans, 1, 1))) },
      { k: 'b', sig: patKey(B), svg: choiceSvg(patSvg(B)) }
    ];
    return finish('큰 블록에서 가운데 블록과 겹치는 칸을 빼면?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 가족 22 · 복합 도형 회전 (상) ───────────── */
  function famRotCx(rng) {
    var base = pick(rng, [0, 90, 180, 270]);
    var seq = [0, 90, 180], ans = 270;
    var board = boardGrid(seq.map(function (d) { return { content: motifFig(normAng(base + d), false) }; }).concat([{ q: true }]), 4);
    var correct = { k: 'r' + ans, sig: 'r' + ans, svg: choiceSvg(motifFig(normAng(base + ans), false)) };
    var cands = [];
    [0, 90, 180, 270].forEach(function (r) {
      if (r !== ans) cands.push({ k: 'r' + r, sig: 'r' + r, svg: choiceSvg(motifFig(normAng(base + r), false)) });
    });
    [0, 90].forEach(function (r) {
      cands.push({ k: 'm' + r, sig: 'm' + r, svg: choiceSvg(motifFig(normAng(base + r), true)) });
    });
    return finish('도형이 오른쪽으로 90°씩 돌아요. 네 번째 도형은?', board, assemble(correct, shuf(rng, cands), 6), correct.k);
  }

  /* ───────────── 문항 배치 (난이도별 20문항) ───────────── */
  var PLAN = {
    '하': ['rot', 'count', 'pie', 'moveDot', 'flip', 'rot', 'count', 'pie', 'moveDot', 'flip', 'antenna', 'seqNum', 'rot', 'count', 'pie', 'moveDot', 'size', 'flip', 'antenna', 'seqNum'],
    '중': ['inner', 'magic', 'sides', 'eq', 'stars', 'clock', 'bars', 'gridRot', 'analogy', 'inner', 'magic', 'sides', 'eq', 'stars', 'clock', 'bars', 'gridRot', 'inner', 'magic', 'eq'],
    '상': ['xor', 'or', 'dice', 'sym', 'block', 'rotCx', 'xor', 'or', 'dice', 'sym', 'block', 'rotCx', 'xor', 'or', 'dice', 'sym', 'block', 'rotCx', 'xor', 'rotCx']
  };
  var FAM = {
    rot: famRot, count: famCount, pie: famPie, moveDot: famMoveDot, flip: famFlip,
    antenna: famAntenna, seqNum: famSeqNum, size: famSize,
    sides: famSides, inner: famInner, magic: famMagic, stars: famStars, eq: famEq,
    clock: famClock, bars: famBars, gridRot: famGridRot, analogy: famAnalogy,
    xor: famXor, or: famOr, dice: famDice, sym: famSym, block: famBlock, rotCx: famRotCx
  };

  /* ───────────── 주관식 넌센스 (22문항) ───────────── */
  var SUBJECTIVE = [
    { id: 'S01', q: '세상에서 가장 뜨거운 바다는?', a: ['열바다', '열받아', '열받는바다'] },
    { id: 'S02', q: '세상에서 가장 차가운 바다는?', a: ['썰렁해', '썰렁하다', '썰렁바다', '얼음바다'] },
    { id: 'S03', q: '왕이 넘어지면?', a: ['킹콩'] },
    { id: 'S04', q: '여왕이 넘어지면?', a: ['퀸콩'] },
    { id: 'S05', q: '오리가 얼면?', a: ['언덕'] },
    { id: 'S06', q: '소가 웃으면?', a: ['우하하', '우하하하', '소하하'] },
    { id: 'S07', q: '말이 웃으면?', a: ['히히힝', '히힝'] },
    { id: 'S08', q: '개가 웃으면?', a: ['멍하하', '멍하하하', '멍멍하하'] },
    { id: 'S09', q: '고양이가 지옥에 가면?', a: ['헬로키티', 'hellokitty'] },
    { id: 'S10', q: '강아지가 지옥에 가면?', a: ['헬로도기', 'hellodoggy', '헬로독'] },
    { id: 'S11', q: '바나나가 웃으면?', a: ['바나나킥', '바나나킥킥'] },
    { id: 'S12', q: '눈사람이 녹으면?', a: ['눈물'] },
    { id: 'S13', q: '세상에서 가장 뜨거운 강은?', a: ['열강'] },
    { id: 'S14', q: '가장 부지런한 벌은?', a: ['일벌'] },
    { id: 'S15', q: '가장 큰 코는?', a: ['코끼리', '코끼리코'] },
    { id: 'S16', q: '물을 마시면 죽는 것은?', a: ['불', '불꽃'] },
    { id: 'S17', q: '맞을수록 커지는 것은?', a: ['멍', '혹'] },
    { id: 'S18', q: '떨어져도 아프지 않은 것은?', a: ['눈', '비', '눈송이'] },
    { id: 'S19', q: '빨리 달리면 나는 것은?', a: ['땀', '땀방울'] },
    { id: 'S20', q: '먹을수록 배가 고픈 것은?', a: ['욕심', '사람', '욕심쟁이'] },
    { id: 'S21', q: '고래가 지옥에 가면?', a: ['헬로웨일', 'hellowhale'] },
    { id: 'S22', q: '거북이가 지옥에 가면?', a: ['헬로터틀', 'helloturtle'] }
  ];

  /* ───────────── 은행 만들기 ───────────── */
  function buildBank() {
    var list = [], idx = 0;
    ['하', '중', '상'].forEach(function (lv) {
      PLAN[lv].forEach(function (famName) {
        idx++;
        var q = null;
        for (var t = 0; t < 30 && !q; t++) {
          try {
            var rng = mulberry32((0x51ED270B ^ (idx * 2654435761) ^ (t * 40503)) >>> 0);
            q = FAM[famName](rng);
          } catch (e) { q = null; }
        }
        if (!q) q = famCount(mulberry32((idx * 7919) >>> 0));
        q.id = 'O' + (idx < 10 ? '0' + idx : idx);
        q.level = lv;
        q.type = 'obj';
        q.family = famName;
        try { q.choices = shuf(mulberry32((idx * 104729) >>> 0), q.choices); } catch (e) {}
        list.push(q);
      });
    });
    return list;
  }

  var OBJECTIVE = buildBank();
  var BY_ID = {};
  OBJECTIVE.forEach(function (q) { BY_ID[q.id] = q; });
  var SUB_BY_ID = {};
  SUBJECTIVE.forEach(function (s) { s.type = 'sub'; SUB_BY_ID[s.id] = s; });

  /* ───────────── 정답 판정 (주관식) ───────────── */
  function normAns(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[^0-9a-z가-힣]/g, '')
      .replace(/입니다$|이에요$|예요$|이다$|이당$|당$|용$|요$/g, '');
  }
  function matchesAns(input, answers) {
    var n = normAns(input);
    if (!n) return false;
    return answers.some(function (a) {
      var v = normAns(a);
      if (!v) return false;
      return n === v || (n.length >= 2 && v.length >= 2 && (n.indexOf(v) === 0 || v.indexOf(n) === 0));
    });
  }

  /* ───────────── 라운드 빌더 ───────────── */
  function drawFrom(pool, n, used) {
    var unseen = pool.filter(function (q) { return used.indexOf(q.id) < 0; });
    var rest = pool.filter(function (q) { return used.indexOf(q.id) >= 0; });
    var out = [];
    var take = unseen.slice(0, n);
    out = out.concat(take);
    if (out.length < n) out = out.concat(rest.slice(0, n - out.length));
    out.forEach(function (q) { if (used.indexOf(q.id) < 0) used.push(q.id); });
    return out;
  }
  /* opts: {level:'하'|'중'|'상'|'혼합', total:10|15|20, usedObj:[], usedSub:[]} */
  function buildRound(opts) {
    opts = opts || {};
    var level = opts.level || '혼합';
    var total = opts.total || 20;
    var usedObj = (opts.usedObj || []).slice();
    var usedSub = (opts.usedSub || []).slice();
    var rng = mulberry32(((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);

    var subN = Math.max(1, Math.floor(total / 4));
    var objN = total - subN;

    var groups;
    if (level === '혼합') {
      var base = Math.floor(objN / 3), rem = objN - base * 3;
      groups = [['하', base + (rem > 0 ? 1 : 0)], ['중', base + (rem > 1 ? 1 : 0)], ['상', base]];
    } else {
      groups = [[level, objN]];
    }
    var objs = [];
    groups.forEach(function (g) {
      if (g[1] <= 0) return;
      var pool = OBJECTIVE.filter(function (q) { return q.level === g[0]; });
      objs = objs.concat(drawFrom(pool, g[1], usedObj));
    });
    objs = shuf(rng, objs);

    var subs = drawFrom(SUBJECTIVE, subN, usedSub);
    subs = shuf(rng, subs);

    var items = {}, oi = 0, si = 0, seenObj = usedObj.slice(), seenSub = usedSub.slice();
    /* 이번 판에 쓴 문항도 기록에 넣는다 */
    objs.forEach(function (q) { if (seenObj.indexOf(q.id) < 0) seenObj.push(q.id); });
    subs.forEach(function (s) { if (seenSub.indexOf(s.id) < 0) seenSub.push(s.id); });

    for (var i = 1; i <= total; i++) {
      if (i % 4 === 0) {
        var sq = subs[si++] || SUBJECTIVE[0];
        items[i] = { t: 'sub', id: sq.id };
      } else {
        var oq = objs[oi++] || OBJECTIVE[0];
        items[i] = { t: 'obj', id: oq.id, order: shuf(rng, [0, 1, 2, 3, 4, 5]) };
      }
    }
    return {
      total: total, level: level, subN: subN, objN: objN,
      items: items, usedObj: seenObj.slice(-40), usedSub: seenSub.slice(-14),
      createdAt: Date.now()
    };
  }

  /* ───────────── 클라이언트용 해석 ───────────── */
  function resolve(item) {
    if (!item) return null;
    if (item.t === 'sub') {
      var s = SUB_BY_ID[item.id];
      if (!s) return null;
      return { type: 'sub', id: s.id, prompt: s.q, answers: s.a };
    }
    var q = BY_ID[item.id];
    if (!q) return null;
    var order = item.order || [0, 1, 2, 3, 4, 5];
    var choices = order.map(function (idx) {
      var c = q.choices[idx];
      return { svg: c.svg, k: c.k, correct: c.k === q.ansKey };
    });
    var a = -1;
    choices.forEach(function (c, i) { if (c.correct) a = i; });
    return { type: 'obj', id: q.id, level: q.level, prompt: q.prompt, board: q.board, choices: choices, a: a, ansKey: q.ansKey };
  }

  function stats() {
    var byLv = { '하': 0, '중': 0, '상': 0 };
    OBJECTIVE.forEach(function (q) { byLv[q.level]++; });
    return { obj: OBJECTIVE.length, sub: SUBJECTIVE.length, byLevel: byLv };
  }

  var BANK = {
    objective: OBJECTIVE, subjective: SUBJECTIVE, byId: { obj: BY_ID, sub: SUB_BY_ID },
    buildRound: buildRound, resolve: resolve, normalize: normAns, match: matchesAns,
    stats: stats, levels: ['하', '중', '상', '혼합']
  };
  root.IQBANK = BANK;
  if (typeof module !== 'undefined' && module.exports) module.exports = BANK;
})(typeof window !== 'undefined' ? window : globalThis);
