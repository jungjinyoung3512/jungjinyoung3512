/* ══════════════════════════════════════════════════════════════════════
   강연 실시간 잠금 스위치 — 진행자 허브(비번 4016)의 ON/OFF를 그대로 따릅니다.
   · 모든 강연 앱 index.html 이 이 파일 하나를 불러 씁니다.
   · Firebase Realtime Database 의 rooms/hub_locks/<앱이름> 값이 스위치입니다.
        true  = 잠금(OFF)  → "강연이 종료되었습니다" 안내 화면
        false = 열림(ON)   → 앱 정상 진행
   · 서버 응답이 없을 때(비행기모드·전산 장애)는 페이지에 박아 둔
     window.__HUB_LOCK.closed 기본값으로 동작합니다.
   · 관리자가 허브에서 스위치를 바꾸면, 이미 열려 있는 청중 화면도
     새로고침 없이 몇 초 안에 따라갑니다(실시간 스트림 구독).
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  var CFG = window.__HUB_LOCK || {};
  var SLUG = CFG.slug || "";
  if (!SLUG) return;

  var FALLBACK = CFG.closed === true;      /* 네트워크 실패 시 상태 (true = 잠금) */
  var MODE = CFG.mode === "inline" ? "inline" : "overlay";
  var DB = "https://jy-run-100m-default-rtdb.asia-southeast1.firebasedatabase.app";
  var NODE = DB + "/rooms/hub_locks.json";

  var current = FALLBACK;
  var booted = true;                        /* 아직 첫 판정 전 */

  /* 페이지가 박아 둔 부팅값 (없으면 FALLBACK) */
  var BOOT = FALLBACK;
  try { if (typeof LECTURE_CLOSED === 'boolean') BOOT = LECTURE_CLOSED; } catch (e) {}
  current = BOOT;

  function storeCache(closed) {
    try { sessionStorage.setItem('hubLockState:' + SLUG, JSON.stringify({ closed: closed, t: Date.now() })); } catch (e) {}
  }

  /* ── 잠금 화면 (overlay 방식 앱용) ─────────────────────────────── */
  var CSS = ''
    + 'html.lecture-closed,html.lecture-closed body{overflow:hidden !important;background:#050811 !important;}'
    + 'html.lecture-closed body>*:not(#lectureClosedView){display:none !important;}'
    + '#lectureClosedView{position:fixed;inset:0;z-index:2147483647;overflow-y:auto;display:flex;align-items:center;justify-content:center;'
    + 'padding:26px 18px calc(26px + env(safe-area-inset-bottom));box-sizing:border-box;'
    + 'background:radial-gradient(120% 70% at 50% -10%,#17213C 0%,#0A1020 45%,#050811 100%);'
    + 'font-family:"Pretendard Variable",Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;'
    + 'color:#F1F5F9;word-break:keep-all;-webkit-text-size-adjust:100%;-webkit-font-smoothing:antialiased;}'
    + '#lectureClosedView *{box-sizing:border-box;}'
    + '#lectureClosedView .lcCard{width:100%;max-width:420px;text-align:center;border:1px solid rgba(245,158,11,.22);'
    + 'background:linear-gradient(180deg,rgba(26,39,67,.96),rgba(21,32,58,.96));border-radius:26px;'
    + 'padding:38px 22px 26px;box-shadow:0 24px 60px -34px #000;}'
    + '#lectureClosedView .lcIcon{display:grid;place-items:center;width:60px;height:60px;margin:0 auto 18px;border-radius:20px;font-size:26px;line-height:1;'
    + 'background:radial-gradient(120% 130% at 50% 0%,rgba(245,158,11,.24),rgba(245,158,11,.06));border:1px solid rgba(245,158,11,.32);}'
    + '#lectureClosedView .lcKicker{margin:0 0 12px;font-size:10.5px;font-weight:800;letter-spacing:.22em;color:#F59E0B;}'
    + '#lectureClosedView .lcTitle{margin:0 0 14px;font-size:25px;line-height:1.35;font-weight:800;letter-spacing:-.03em;color:#fff;}'
    + '#lectureClosedView .lcMsg{margin:0;font-size:13.5px;line-height:1.8;color:#C9D5E4;letter-spacing:-.02em;}'
    + '#lectureClosedView .lcDivider{height:1px;background:rgba(255,255,255,.10);margin:24px 0 16px;}'
    + '#lectureClosedView .lcLinks{display:grid;grid-template-columns:1fr 1fr;gap:9px;}'
    + '#lectureClosedView .lcLinks a{display:flex;align-items:center;justify-content:center;gap:6px;padding:12px 6px;border-radius:13px;'
    + 'background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.12);color:#E8EEF7 !important;'
    + 'font-size:12.5px;font-weight:700;text-decoration:none !important;letter-spacing:-.02em;transition:transform .15s ease,background .15s ease;}'
    + '#lectureClosedView .lcLinks a:active{transform:scale(.97);}'
    + '#lectureClosedView .lcLinks a.hot{background:rgba(245,158,11,.14);border-color:rgba(245,158,11,.36);color:#FCD34D !important;}'
    + '#lectureClosedView .lcLinks a.book{background:rgba(99,179,237,.12);border-color:rgba(99,179,237,.34);color:#BFDBFE !important;}'
    + '#lectureClosedView .lcLinks a.saju{grid-column:1/-1;background:rgba(167,139,250,.15);border-color:rgba(167,139,250,.40);color:#DDD6FE !important;}'
    + '#lectureClosedView .lcFoot{margin:16px 0 0;font-size:11px;color:#7C8BA3;letter-spacing:-.01em;}';

  var HTML = ''
    + '<div class="lcCard">'
    + '<div class="lcIcon" aria-hidden="true">🔒</div>'
    + '<p class="lcKicker">소진예방 컨설턴트 · 정진영</p>'
    + '<h1 class="lcTitle">강연이 종료되었습니다</h1>'
    + '<p class="lcMsg">오늘의 강연 참여 체험은 종료되었습니다.<br>함께해 주셔서 감사합니다!</p>'
    + '<div class="lcDivider"></div>'
    + '<div class="lcLinks">'
    + '<a href="https://www.instagram.com/_j_jin0/" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">📸</span>인스타</a>'
    + '<a href="https://www.threads.com/@_j_jin0" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">🧵</span>스레드</a>'
    + '<a class="hot" href="https://docs.google.com/forms/d/e/1FAIpQLSfjzdgHSEgqiwC_E_or_w7x2GKX-bpf-qSbQH5oGeAdjBwnQA/viewform" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">🌙</span>매월 리셋밤</a>'
    + '<a class="book" href="https://bookk.co.kr/bookStore/6b23ae9ee135cac48e7c26e2" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">📘</span>책 보러가기</a>'
    + '<a class="saju" href="https://jylab.pages.dev/saju/" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">🔮</span>천기누설 사주팔자</a>'
    + '</div>'
    + '<p class="lcFoot">다음 강연에서 다시 만나요 🎤</p>'
    + '</div>';

  function renderOverlay() {
    var root = document.documentElement;
    if (document.getElementById('lectureClosedView')) return;
    if (!document.getElementById('lectureClosedStyle')) {
      var st = document.createElement('style');
      st.id = 'lectureClosedStyle';
      st.textContent = CSS;
      (document.head || root).appendChild(st);
    }
    var wrap = document.createElement('div');
    wrap.id = 'lectureClosedView';
    wrap.setAttribute('role', 'main');
    wrap.setAttribute('aria-label', '강연 종료 안내');
    wrap.innerHTML = HTML;
    (document.body || root).appendChild(wrap);
  }

  var overlayTimer = null;
  function showOverlay() {
    document.documentElement.classList.add('lecture-closed');
    if (overlayTimer) return;
    var n = 0;
    var keep = function () {
      renderOverlay();
      if (++n > 80) clearInterval(timer);
    };
    overlayTimer = setInterval(keep, 100);
    if (document.body) renderOverlay();
    else document.addEventListener('DOMContentLoaded', renderOverlay);
  }

  function hideOverlay() {
    if (overlayTimer) { clearInterval(overlayTimer); overlayTimer = null; }
    document.documentElement.classList.remove('lecture-closed');
    var v = document.getElementById('lectureClosedView');
    if (v && v.parentNode) v.parentNode.removeChild(v);
  }

  /* ── 화면에 반영 ───────────────────────────────────────────────── */
  function paint(closed) {
    if (MODE === 'inline') {
      document.documentElement.classList.toggle('lecture-open', !closed);
      if (closed) { try { document.title = '오늘 강연이 종료되었습니다 | 소진예방 컨설턴트 · 정진영'; } catch (e) {} }
    } else {
      if (closed) showOverlay(); else hideOverlay();
    }
  }

  /* ── 상태 적용 (부팅 시 첫 판정 vs. 이후 실시간 변화) ───────────── */
  function apply(closed, first) {
    closed = closed === true;
    if (first) {
      current = closed;
      booted = false;
      storeCache(closed);
      paint(closed);
      /* 서버가 알려준 값이 부팅값과 다르면 한 번 새로고침해 상태를 확실히 맞춥니다 */
      if (closed !== BOOT) reloadOnce();
      return;
    }
    if (closed === current) return;
    current = closed;
    storeCache(closed);
    paint(closed);
    reloadOnce();
  }

  function reloadOnce() {
    try {
      var k = 'hubLockReload';
      var rec = JSON.parse(sessionStorage.getItem(k) || '{}');
      var now = Date.now();
      if (!rec.t || now - rec.t > 60000) rec = { n: 0, t: now };
      if (rec.n >= 3) return;               /* 안전장치: 1분에 3회까지만 */
      rec.n++;
      sessionStorage.setItem(k, JSON.stringify(rec));
    } catch (e) {}
    setTimeout(function () { try { location.reload(); } catch (e) {} }, 80);
  }

  function fromValue(v) {
    if (v === true) return true;
    if (v === false) return false;
    return FALLBACK;                        /* 값이 없으면 기본값 */
  }

  /* ── 1) 부팅: 기본값을 먼저 반영 (잠긴 앱은 내용이 새지 않게) ───── */
  if (MODE === 'overlay' && BOOT) showOverlay();
  else paint(BOOT);

  /* ── 2) 서버 값 1회 조회 (0.2~1초) ─────────────────────────────── */
  var settled = false;
  function settle(closed) {
    if (settled) return;
    settled = true;
    apply(closed, true);
  }

  var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  var to = setTimeout(function () {
    if (ctrl) { try { ctrl.abort(); } catch (e) {} }
    settle(FALLBACK);
  }, 4000);
  if (typeof fetch === 'function') {
    fetch(NODE + '?ts=' + Date.now(), ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (o) {
        clearTimeout(to);
        settle(fromValue(o && Object.prototype.hasOwnProperty.call(o, SLUG) ? o[SLUG] : null));
      })
      .catch(function () { clearTimeout(to); settle(FALLBACK); });
  } else {
    settle(FALLBACK);
  }

  /* ── 3) 실시간 구독: 관리자가 스위치를 바꾸면 즉시 반영 ─────────── */
  if (typeof EventSource === 'function') {
    var es = null;
    var connect = function () {
      try { es = new EventSource(NODE); } catch (e) { return; }
      es.addEventListener('put', onMsg);
      es.addEventListener('patch', onMsg);
      es.onerror = function () {
        try { es.close(); } catch (e) {}
        setTimeout(connect, 5000);
      };
    };
    var onMsg = function (ev) {
      if (!ev || !ev.data || ev.data === 'null') return;
      var obj;
      try { obj = JSON.parse(ev.data); } catch (e) { return; }
      if (!obj || !obj.path) return;
      if (obj.path === '/') {
        var all = obj.data || {};
        settle(fromValue(Object.prototype.hasOwnProperty.call(all, SLUG) ? all[SLUG] : null));
        if (!booted) apply(fromValue(Object.prototype.hasOwnProperty.call(all, SLUG) ? all[SLUG] : null), false);
      } else {
        var seg = String(obj.path).replace(/^\//, '').split('/')[0];
        if (seg !== SLUG) return;
        settle(fromValue(obj.data));
        if (!booted) apply(fromValue(obj.data), false);
      }
    };
    connect();
  }
})();
