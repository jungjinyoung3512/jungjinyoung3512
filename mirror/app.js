/* ============================================================
   두 개의 거울 (/mirror/) — app.js
   서버 없는 순수 클라이언트 · localStorage + base64url URL 파라미터
   ============================================================ */
(function () {
  'use strict';

  var D = window.MIRROR;
  var CATS = D.CATS, ITEMS = D.ITEMS, PICK_MAX = D.PICK_MAX;
  var CAT = {}, BY = {};
  CATS.forEach(function (c) { CAT[c.id] = c; });
  ITEMS.forEach(function (it, i) { BY[it.id] = it; it.i = i; });

  var LS_H = 'mirror.v1.history';   // 내 기록(시간의 거울)
  var LS_C = 'mirror.v1.compares';  // 받은 비교 거울

  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var toastTimer = null;

  /* ---------------- utils ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function b64u(obj) {
    var s = JSON.stringify(obj);
    var bytes = new TextEncoder().encode(s);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(str) {
    try {
      var b = String(str).replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      var bin = atob(b);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return null; }
  }
  function validIds(arr) {
    if (!Array.isArray(arr)) return null;
    var out = [], seen = {};
    arr.forEach(function (id) {
      if (typeof id === 'string' && BY[id] && !seen[id]) { seen[id] = 1; out.push(id); }
    });
    return out.length ? out : null;
  }
  function cleanName(s, max) {
    s = String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').trim();
    if (max && s.length > max) s = s.slice(0, max);
    return s;
  }
  function fmtDate(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3000);
  }

  function copyText(text, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      toast(ok ? (okMsg || '복사했어요.') : '복사가 잘 안 됐어요. 길게 눌러 직접 복사해 주세요.');
      return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg || '복사했어요.'); }, fallback);
    } else { fallback(); }
  }

  /* ---------------- storage ---------------- */
  function readLS(key, def) {
    try { var raw = localStorage.getItem(key); if (!raw) return def; var v = JSON.parse(raw); return v == null ? def : v; }
    catch (e) { return def; }
  }
  function writeLS(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  function getHistory() {
    var h = readLS(LS_H, []);
    if (!Array.isArray(h)) return [];
    return h.filter(function (r) { return r && typeof r.at === 'number' && validIds(r.ids) && r.ids.length === 7; });
  }
  function setHistory(h) { writeLS(LS_H, h); }
  function getCompares() {
    var c = readLS(LS_C, []);
    if (!Array.isArray(c)) return [];
    return c.filter(function (x) { return x && validIds(x.me) && validIds(x.ot) && x.me.length === 7 && x.ot.length === 7; });
  }
  function setCompares(c) { writeLS(LS_C, c); }

  function cmpKey(c) { return [c.n, c.me.slice().sort().join(','), c.ot.slice().sort().join(','), c.t || 0].join('|'); }
  function saveCompare(c) {
    var list = getCompares(), key = cmpKey(c);
    if (list.some(function (x) { return x.key === key; })) return false;
    list.unshift({ key: key, n: c.n, me: c.me.slice(), ot: c.ot.slice(), r: c.r || '', b: c.b || '', t: c.t || Date.now(), at: Date.now() });
    if (list.length > 20) list = list.slice(0, 20);
    setCompares(list);
    return true;
  }

  /* ---------------- state ---------------- */
  var S = {
    view: 'home',                 // home | me | result | records | guest | compare | broken
    profile: { name: '', ids: [] },
    own: null,                    // {name, ids, at, prev}
    guest: null,                  // {n, me, t, picked, rel, by, _scrolled}
    compare: null,                // {n, me, ot, r, b, t}
    cmpFrom: 'guest',             // guest | link | records
    savedNew: false
  };

  /* ---------------- analysis ---------------- */
  function countCats(ids) {
    var o = {}; CATS.forEach(function (c) { o[c.id] = 0; });
    ids.forEach(function (id) { o[BY[id].cat]++; });
    return o;
  }
  function rankCats(ids) {
    var cnt = countCats(ids);
    var order = CATS.map(function (c, i) { return { id: c.id, n: cnt[c.id], i: i }; });
    order.sort(function (a, b) { return b.n - a.n || a.i - b.i; });
    return order;
  }
  function firstInCat(ids, cat) {
    for (var i = 0; i < ids.length; i++) if (BY[ids[i]].cat === cat) return BY[ids[i]];
    return null;
  }
  function buildDesc(ids) {
    var r = rankCats(ids), dom = r[0], sec = r[1];
    var a = firstInCat(ids, dom.id);
    var b = (sec.id !== dom.id) ? firstInCat(ids, sec.id) : null;
    if (!b || b === a) {
      for (var i = 0; i < ids.length; i++) { if (BY[ids[i]] !== a) { b = BY[ids[i]]; break; } }
    }
    if (!a) a = BY[ids[0]];
    if (!b) b = a;
    var s1 = D.OPEN[dom.id];
    var s2 = '고른 것 가운데 ‘' + a.kw + '’(“' + a.line + '”)와 ‘' + b.kw + '’(“' + b.line + '”)가 특히 당신 쪽이다.';
    var s3 = (sec.n >= 2 && sec.id !== dom.id) ? D.BLEND[sec.id] : D.CLOSE[dom.id];
    return [s1, s2, s3].join(' ');
  }
  function buildIntros(ids) {
    var r = rankCats(ids), dom = r[0], sec = r[1];
    var a = firstInCat(ids, dom.id);
    var b = (sec.id !== dom.id) ? firstInCat(ids, sec.id) : null;
    if (!b || b === a) {
      for (var i = 0; i < ids.length; i++) { if (BY[ids[i]] !== a) { b = BY[ids[i]]; break; } }
    }
    if (!a) a = BY[ids[0]];
    if (!b) b = a;
    return [
      '저는 ' + a.intro + ' 사람입니다.',
      '그리고 ' + b.intro + ' 사람이기도 합니다.'
    ];
  }
  function diffSets(a, b) {
    var inB = {}, inA = {};
    b.forEach(function (id) { inB[id] = 1; });
    a.forEach(function (id) { inA[id] = 1; });
    return {
      same: b.filter(function (id) { return inA[id]; }),        // b 순서 유지
      added: b.filter(function (id) { return !inA[id]; }),
      dropped: a.filter(function (id) { return !inB[id]; })
    };
  }
  function compareSets(me, ot) {
    var inMe = {}, inOt = {};
    me.forEach(function (id) { inMe[id] = 1; });
    ot.forEach(function (id) { inOt[id] = 1; });
    return {
      same: me.filter(function (id) { return inOt[id]; }),
      onlyMe: me.filter(function (id) { return !inOt[id]; }),
      onlyOther: ot.filter(function (id) { return !inMe[id]; })
    };
  }
  function bandIdx(k) { return k <= 1 ? 0 : k <= 3 ? 1 : k <= 5 ? 2 : 3; }
  function cut(arr, n) { return arr.length > n ? arr.slice(0, n) : arr; }

  /* ---------------- router ---------------- */
  function routeFromHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (h === 'me') return 'me';
    if (h === 'result') return 'result';
    if (h === 'records') return 'records';
    return 'home';
  }
  function ownFromLatest() {
    var h = getHistory();
    if (!h.length) return null;
    var last = h[h.length - 1];
    var prev = h.length >= 2 ? h[h.length - 2] : null;
    return {
      name: last.name || '나', ids: last.ids.slice(), at: last.at,
      prev: prev ? { name: prev.name || '나', ids: prev.ids.slice(), at: prev.at } : null
    };
  }
  function startMe(reset) {
    if (reset) {
      S.profile.ids = [];
      if (!S.profile.name) {
        var h = getHistory();
        if (h.length) { var n = h[h.length - 1].name; S.profile.name = (n && n !== '나') ? n : ''; }
      }
    }
    S.view = 'me';
    render();
    window.scrollTo(0, 0);
  }
  function onHash() {
    if (S.guest || S.fromLink) return;
    var v = routeFromHash();
    if (v === 'me') { startMe(true); return; }
    if (v === 'result') {
      if (!S.own) S.own = ownFromLatest();
      S.view = S.own ? 'result' : 'records';
    } else if (v === 'records') {
      S.view = 'records';
    } else {
      S.view = 'home';
    }
    render();
    window.scrollTo(0, 0);
  }
  function navHome() {
    if (location.search) { location.href = location.pathname; return; }
    if (location.hash) history.pushState(null, '', location.pathname);
    S.view = 'home';
    render();
    window.scrollTo(0, 0);
  }
  function goRecords() {
    if (routeFromHash() === 'records') { S.view = 'records'; render(); window.scrollTo(0, 0); }
    else location.hash = '#records';
  }

  /* ---------------- shared HTML pieces ---------------- */
  function counterHTML(n) { return '<b>' + n + '</b> / 7 선택됨'; }

  function heroArt() {
    return ''
      + '<div class="hero-art" aria-hidden="true">'
      + '<svg viewBox="0 0 340 190" role="presentation" focusable="false">'
      +   '<ellipse cx="128" cy="95" rx="66" ry="82" fill="#FFFFFF" stroke="#2D5F63" stroke-width="3"/>'
      +   '<ellipse cx="212" cy="95" rx="66" ry="82" fill="#FFFFFF" fill-opacity="0.55" stroke="#B85D43" stroke-width="3"/>'
      +   '<path d="M 88 62 C 104 46, 128 44, 146 56" fill="none" stroke="#2D5F63" stroke-width="3" stroke-linecap="round" opacity=".45"/>'
      +   '<path d="M 174 62 C 190 46, 214 44, 232 56" fill="none" stroke="#B85D43" stroke-width="3" stroke-linecap="round" opacity=".45"/>'
      +   '<path d="M 170 140 C 180 150, 192 152, 204 146" fill="none" stroke="#645E54" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>'
      +   '<circle cx="170" cy="95" r="4" fill="#1F1D1A" opacity=".75"/>'
      + '</svg>'
      + '</div>';
  }

  function stepCard(no, title, tag, desc) {
    return '<article class="step"><div class="step-no">' + no + '</div>'
      + '<h3 class="step-t">' + title + ' <small>' + tag + '</small></h3>'
      + '<p>' + desc + '</p></article>';
  }

  function gridHTML(selected) {
    var sel = {};
    selected.forEach(function (id) { sel[id] = 1; });
    return ITEMS.map(function (it) {
      var on = !!sel[it.id];
      return '<button type="button" class="card' + (on ? ' sel' : '') + '" data-id="' + it.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">'
        + '<span class="card-kw">' + esc(it.kw) + '</span>'
        + '<span class="card-line">' + esc(it.line) + '</span>'
        + '</button>';
    }).join('');
  }

  function tmCol(cls, title, ids) {
    var body = ids.length
      ? '<div class="tm-kws">' + ids.map(function (id) { return '<span class="kw">' + esc(BY[id].kw) + '</span>'; }).join('') + '</div>'
      : '<p class="tm-empty">없어요</p>';
    return '<div class="tm-col ' + cls + '"><h4>' + title + '<span>' + ids.length + '개</span></h4>' + body + '</div>';
  }

  /* ---------------- views ---------------- */
  function renderHome() {
    var hist = getHistory(), cmps = getCompares();
    var hasRec = hist.length > 0 || cmps.length > 0;
    app.innerHTML = ''
      + '<section class="hero">'
      +   '<p class="eyebrow">고르는 테스트 · 30초</p>'
      +   '<h1 class="hero-title">나를 설명하지 않아도 돼요.<br><span>고르기만 하세요.</span></h1>'
      +   '<p class="hero-sub">백지 질문 0개 · 살아있는 34개의 모습 중 나다운 것 7개를 고르면, 내가 몰랐던 내 거울이 완성됩니다.</p>'
      +   heroArt()
      +   '<div class="hero-cta">'
      +     '<button type="button" class="btn primary" id="btnStart">나의 거울 만들기 (30초) →</button>'
      +     (hasRec ? '<button type="button" class="btn ghost" id="btnRecords">내 기록·비교 보기</button>' : '')
      +   '</div>'
      +   '<p class="hero-note">로그인도, 가입도 없어요. 고른 것과 기록은 이 기기에만 남습니다.</p>'
      + '</section>'
      + '<section class="steps" aria-label="세 단계 안내">'
      +   stepCard('①', '나의 선택', '30초', '34개의 살아있는 모습 중 손이 가는 7개를 고르면 나의 거울이 열립니다.')
      +   stepCard('②', '남의 시선', '링크 공유', '링크를 건네면 상대가 보는 내 모습 7개를 골라요. 내가 고른 건 보이지 않아요.')
      +   stepCard('③', '시간의 거울', '기록 비교', '날이 지난 뒤 다시 골라 보면 그때와 달라진 나를 나란히 비춰 드립니다.')
      + '</section>'
      + '<section class="quote">'
      +   '<p>“꺼내는 것이 어려운 사람에게는 고르는 것이 꺼내는 방법이 된다.”</p>'
      +   '<p>“사람은 자기 강점을 백지에서 꺼내지 못하지만, 목록 앞에서는 알아본다.”</p>'
      + '</section>'
      + '<p class="landing-brand">두 개의 거울 <i>·</i> 스마일브라더 정진영</p>';

    $('#btnStart').addEventListener('click', function () { location.hash = '#me'; });
    var br = $('#btnRecords');
    if (br) br.addEventListener('click', goRecords);
  }

  function renderMe() {
    var ids = S.profile.ids;
    app.innerHTML = ''
      + '<header class="sub-head"><button type="button" class="link-btn" data-act="home">← 처음으로</button><span class="step-tag">거울 ① 나의 선택</span></header>'
      + '<h2 class="view-title serif">생각 없이, 손이 가는 쪽을 고르세요.</h2>'
      + '<p class="view-sub">34개의 살아있는 모습 중 <b>나답다고 느껴지는 7개</b>를 고르면 돼요. 하나하나 오래 고민하지 않아도 괜찮아요.</p>'
      + '<div class="name-row"><label for="nameInput">이름 또는 닉네임 <span>(선택)</span></label>'
      +   '<input id="nameInput" type="text" maxlength="12" autocomplete="off" placeholder="예: 진영" value="' + esc(S.profile.name) + '"></div>'
      + '<div class="pick-status"><span id="counter" aria-live="polite">' + counterHTML(ids.length) + '</span><span class="pick-hint">7개를 다 고르면 거울이 열려요</span></div>'
      + '<div id="grid" class="grid" role="group" aria-label="살아있는 모습 34개">' + gridHTML(ids) + '</div>'
      + '<div class="sticky-bar"><div class="sb-inner"><span class="sb-count" id="counter2">' + ids.length + ' / 7</span>'
      +   '<button type="button" class="btn primary" id="btnDone"' + (ids.length === 7 ? '' : ' disabled') + '>내 거울 비춰보기 →</button></div></div>';

    $('#nameInput').addEventListener('input', function (e) { S.profile.name = cleanName(e.target.value, 12); });
    $('#grid').addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.card') : null;
      if (c) toggleMe(c.dataset.id);
    });
    $('#btnDone').addEventListener('click', finishMe);
    $$('[data-act="home"]', app).forEach(function (b) { b.addEventListener('click', navHome); });
  }

  function toggleMe(id) {
    var ids = S.profile.ids, i = ids.indexOf(id);
    if (i >= 0) ids.splice(i, 1);
    else if (ids.length >= PICK_MAX) { toast('7개까지 고를 수 있어요. 하나를 빼고 다시 골라 주세요.'); return; }
    else ids.push(id);
    updatePickUI('me');
  }

  function updatePickUI(kind) {
    var ids = kind === 'me' ? S.profile.ids : S.guest.picked;
    $$('#grid .card').forEach(function (c) {
      var on = ids.indexOf(c.dataset.id) >= 0;
      c.classList.toggle('sel', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var cnt = $('#counter');
    if (cnt) cnt.innerHTML = counterHTML(ids.length);
    var cnt2 = $('#counter2');
    if (cnt2) cnt2.textContent = ids.length + ' / 7';
    var done = kind === 'me' ? $('#btnDone') : $('#btnCompare');
    if (done) done.disabled = ids.length !== 7;
    if (kind === 'guest') updateGuestExtra();
  }

  function finishMe() {
    if (S.profile.ids.length !== 7) { toast('7개를 골라 주세요.'); return; }
    var hist = getHistory();
    var prev = hist.length ? hist[hist.length - 1] : null;
    var rec = { name: cleanName(S.profile.name, 12) || '나', ids: S.profile.ids.slice(), at: Date.now() };
    hist.push(rec);
    if (hist.length > 30) hist = hist.slice(hist.length - 30);
    setHistory(hist);
    S.own = {
      name: rec.name, ids: rec.ids.slice(), at: rec.at,
      prev: prev ? { name: prev.name || '나', ids: prev.ids.slice(), at: prev.at } : null
    };
    location.hash = '#result';
  }

  function renderResult() {
    var o = S.own;
    if (!o) { S.view = 'home'; return renderHome(); }
    var name = o.name || '나';
    var title = (name === '나') ? '나의 거울' : esc(name) + '님의 거울';
    var desc = buildDesc(o.ids);
    var intros = buildIntros(o.ids);
    var cnt = countCats(o.ids);
    var shareUrl = location.origin + location.pathname + '?m=' + b64u({ v: 1, n: name, ids: o.ids, t: o.at });

    var badges = o.ids.map(function (id) { return '<span class="badge">' + esc(BY[id].kw) + '</span>'; }).join('');
    var segs = '', legend = '';
    CATS.forEach(function (c) {
      var n = cnt[c.id];
      if (n > 0) segs += '<span class="seg" style="flex:' + n + ' 1 0;background:' + c.color + '"></span>';
      legend += '<div class="dl' + (n ? '' : ' zero') + '"><i style="background:' + c.color + '"></i><span>' + c.short + '</span><b>' + n + '</b></div>';
    });

    var tm = '';
    if (o.prev) {
      var d = diffSets(o.prev.ids, o.ids);
      var lead = (d.same.length === 7)
        ? '지난번과 똑같은 일곱 개를 골랐어요. 요즘의 당신은 그만큼 한결같아요.'
        : fmtDate(o.prev.at) + '에 고른 7개와 비교했어요.';
      tm = '<section class="panel" id="timeMirror"><h3 class="serif">시간의 거울</h3>'
        + '<p class="tm-lead">' + lead + '</p>'
        + '<div class="tm-grid">' + tmCol('same', '그때와 같았던 것', d.same) + tmCol('added', '새로 생긴 것', d.added) + tmCol('dropped', '내려놓은 것', d.dropped) + '</div>'
        + '</section>';
    }

    app.innerHTML = ''
      + '<header class="sub-head"><button type="button" class="link-btn" data-act="home">← 처음으로</button><span class="step-tag">거울 ① 나의 선택 · 결과</span></header>'
      + '<section class="result-hero">'
      +   '<p class="eyebrow">첫 번째 거울</p>'
      +   '<h2 class="serif result-title">' + title + '</h2>'
      +   '<p class="result-date">' + fmtDate(o.at) + '</p>'
      +   '<div class="badges" id="badges">' + badges + '</div>'
      + '</section>'
      + '<section class="panel" id="distPanel"><h3 class="serif">결 분포</h3><p class="p-sub">고른 7개가 어느 결에 기울어 있는지 보여드려요.</p>'
      +   '<div class="dist-bar" id="distBar">' + segs + '</div><div class="dist-legend" id="distLegend">' + legend + '</div></section>'
      + '<section class="panel"><h3 class="serif">한 줄 나 설명서</h3><p class="desc-text" id="descText">' + esc(desc) + '</p></section>'
      + '<section class="panel"><h3 class="serif">나를 소개할 때 바로 쓰는 문장</h3><p class="p-sub">복사해서 프로필이나 자기소개에 그대로 써 보세요.</p>'
      +   intros.map(function (s, i) {
            return '<div class="intro-item"><p data-intro="' + i + '">' + esc(s) + '</p><button type="button" class="copy-btn" data-copy="' + i + '">복사</button></div>';
          }).join('')
      + '</section>'
      + '<section class="panel share"><h3 class="serif">두 번째 거울 — 남의 시선</h3>'
      +   '<p class="p-sub">이 링크를 보내면 상대가 보는 당신의 모습 7개를 골라요. 내가 고른 7개는 상대 화면에 보이지 않고, 두 거울을 겹친 결과만 돌려받습니다.</p>'
      +   '<div class="kv-row"><input id="shareUrl" type="text" readonly value="' + esc(shareUrl) + '" aria-label="두 번째 거울 링크">'
      +   '<button type="button" class="btn primary" id="copyLink">두 번째 거울 링크 복사하기</button></div>'
      +   '<p class="kakao-note">카톡에 붙일 한 줄</p><div class="quote-box" id="kakaoText">' + esc(D.KAKAO) + '</div>'
      +   '<div class="btn-row"><button type="button" class="btn ghost" id="copyKakao">카톡용 문구 복사</button></div>'
      + '</section>'
      + tm
      + '<section class="panel save"><h3 class="serif">결과 카드 저장</h3><p class="p-sub">인스타·카톡에 올리기 좋은 1080×1350 카드로 저장해요.</p>'
      +   '<div class="btn-row"><button type="button" class="btn primary" id="btnPng">결과 카드 PNG 저장</button></div></section>'
      + '<div class="actions"><button type="button" class="btn ghost" id="btnAgain">다시 고르기</button>'
      +   '<button type="button" class="btn ghost" data-act="records">내 기록·비교 보기</button></div>';

    $('#copyLink').addEventListener('click', function () { copyText(shareUrl, '두 번째 거울 링크를 복사했어요.'); });
    $('#copyKakao').addEventListener('click', function () { copyText(D.KAKAO + '\n' + shareUrl, '카톡에 붙일 문구를 복사했어요.'); });
    $$('.copy-btn[data-copy]', app).forEach(function (b) {
      b.addEventListener('click', function () { copyText(intros[+b.dataset.copy], '문장을 복사했어요.'); });
    });
    $('#btnPng').addEventListener('click', function () {
      var btn = this;
      if (btn.disabled) return;
      btn.disabled = true; btn.textContent = '카드 만드는 중…';
      drawOwnCard(o).then(function (cv) {
        return downloadCanvas(cv, '두개의거울_' + safeFile(name) + '.png');
      }).then(function () {
        btn.disabled = false; btn.textContent = '결과 카드 PNG 저장';
        toast('결과 카드를 저장했어요.');
      }).catch(function () {
        btn.disabled = false; btn.textContent = '결과 카드 PNG 저장';
        toast('카드를 만들지 못했어요. 다시 한 번 눌러 주세요.');
      });
    });
    $('#btnAgain').addEventListener('click', function () {
      S.profile.ids = [];
      S.profile.name = (name === '나') ? '' : name;
      if (routeFromHash() === 'me') { startMe(false); } else { location.hash = '#me'; }
    });
    $$('[data-act="home"]', app).forEach(function (b) { b.addEventListener('click', navHome); });
    $$('[data-act="records"]', app).forEach(function (b) { b.addEventListener('click', goRecords); });
  }

  /* ----- 거울 ② 남의 시선 (손님 화면) ----- */
  function renderGuest() {
    var g = S.guest;
    app.innerHTML = ''
      + '<header class="sub-head"><span class="step-tag">거울 ② 남의 시선</span></header>'
      + '<section class="guest-hero"><p class="eyebrow">두 번째 거울</p>'
      +   '<h2 class="serif guest-title">' + esc(g.n) + '님이 어떤 사람인지,<br>7개만 골라 주세요.</h2>'
      +   '<p class="view-sub">정답은 없어요. 당신 눈에 보이는 ' + esc(g.n) + '님다운 모습 7개를 고르면, 두 거울을 겹쳐 보여드려요.</p>'
      + '</section>'
      + '<div class="pick-status"><span id="counter" aria-live="polite">' + counterHTML(g.picked.length) + '</span><span class="pick-hint">7개를 고르면 비교가 열려요</span></div>'
      + '<div id="grid" class="grid" role="group" aria-label="살아있는 모습 34개">' + gridHTML(g.picked) + '</div>'
      + '<div class="guest-extra" id="guestExtra">'
      +   '<div><p class="ge-q">당신은 ' + esc(g.n) + '님에게 어떤 사람인가요? <span>(선택)</span></p>'
      +     '<div class="rel-chips" id="relChips">' + D.RELS.map(function (r) {
            return '<button type="button" class="chip" data-rel="' + esc(r) + '" aria-pressed="false">' + esc(r) + '</button>';
          }).join('') + '</div></div>'
      +   '<div class="ge-row"><label for="byInput">보내는 사람 별명 <span>(선택)</span></label>'
      +     '<input id="byInput" class="by-input" type="text" maxlength="12" autocomplete="off" placeholder="예: 민수" value="' + esc(g.by) + '"></div>'
      + '</div>'
      + '<div class="sticky-bar"><div class="sb-inner"><span class="sb-count" id="counter2">' + g.picked.length + ' / 7</span>'
      +   '<button type="button" class="btn primary" id="btnCompare"' + (g.picked.length === 7 ? '' : ' disabled') + '>두 개의 거울 겹쳐 보기 →</button></div></div>';

    $('#grid').addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.card') : null;
      if (c) toggleGuest(c.dataset.id);
    });
    $('#relChips').addEventListener('click', function (e) {
      var ch = e.target.closest ? e.target.closest('.chip') : null;
      if (!ch || ch.disabled) return;
      S.guest.rel = (S.guest.rel === ch.dataset.rel) ? '' : ch.dataset.rel;
      updateGuestExtra();
    });
    $('#byInput').addEventListener('input', function (e) { S.guest.by = cleanName(e.target.value, 12); });
    $('#btnCompare').addEventListener('click', goCompare);
    updateGuestExtra();
  }

  function toggleGuest(id) {
    var g = S.guest, i = g.picked.indexOf(id);
    if (i >= 0) g.picked.splice(i, 1);
    else if (g.picked.length >= PICK_MAX) { toast('7개까지 고를 수 있어요. 하나를 빼고 다시 골라 주세요.'); return; }
    else g.picked.push(id);
    updatePickUI('guest');
  }

  function updateGuestExtra() {
    var g = S.guest, ex = $('#guestExtra');
    if (!ex) return;
    var ready = g.picked.length === 7;
    ex.classList.toggle('open', ready);
    $$('.chip', ex).forEach(function (c) {
      c.disabled = !ready;
      var on = c.dataset.rel === g.rel;
      c.classList.toggle('on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var inp = $('#byInput');
    if (inp) inp.disabled = !ready;
    if (ready && !g._scrolled) {
      g._scrolled = true;
      setTimeout(function () {
        try { ex.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      }, 120);
    }
    if (!ready) g._scrolled = false;
  }

  function goCompare() {
    var g = S.guest;
    if (!g || g.picked.length !== 7) return;
    S.compare = { n: g.n, me: g.me.slice(), ot: g.picked.slice(), r: g.rel || '', b: cleanName(g.by, 12), t: g.t || Date.now() };
    S.cmpFrom = 'guest';
    S.fromLink = false;
    S.view = 'compare';
    render();
    window.scrollTo(0, 0);
  }

  /* ----- 두 거울 비교 ----- */
  function mirrorItems(ids) {
    return ids.map(function (id) {
      var it = BY[id];
      return '<div class="mirror-item"><span class="mi-kw">' + esc(it.kw) + '</span><span class="mi-line">' + esc(it.line) + '</span></div>';
    }).join('');
  }

  function renderCompare() {
    var c = S.compare;
    if (!c) { S.view = 'home'; return renderHome(); }
    var d = compareSets(c.me, c.ot), k = d.same.length;
    var interp = D.INTERP[bandIdx(k)](c.n);
    var byLine = c.b
      ? esc(c.b) + '님' + (c.r ? ' (' + esc(c.r) + ')' : '') + '이 고른 7개'
      : (c.r ? esc(c.r) + '이 고른 7개' : '상대가 고른 7개');
    var returnUrl = location.origin + location.pathname + '?c=' + b64u({ v: 1, n: c.n, me: c.me, ot: c.ot, r: c.r || '', b: c.b || '', t: c.t || Date.now() });

    var headLeft = '';
    if (S.cmpFrom === 'guest') headLeft = '<button type="button" class="link-btn" id="btnBackGuest">← 고른 것 바꾸기</button>';
    else if (S.cmpFrom === 'records') headLeft = '<button type="button" class="link-btn" data-act="records">← 기록으로</button>';
    else headLeft = '<button type="button" class="link-btn" data-act="home">← 처음으로</button>';

    var overlapNote = k > 0
      ? '“말도 다르고 질문도 달랐는데, 두 거울이 같은 사람을 비추고 있어요.”'
      : '이번엔 겹치는 모습이 하나도 없었어요. 서로가 전혀 다른 각도에서 ' + esc(c.n) + '님을 보고 있다는 뜻이에요.';

    app.innerHTML = ''
      + '<header class="sub-head">' + headLeft + '<span class="step-tag">두 개의 거울 · 비교</span></header>'
      + (S.cmpFrom === 'link' ? '<div class="banner">' + (S.savedNew ? '돌려받은 비교 거울이에요. 이 기기의 기록에 저장했어요.' : '이미 저장된 비교 거울이에요. 기록에서 언제든 다시 볼 수 있어요.') + '</div>' : '')
      + '<section class="cmp-hero"><p class="eyebrow">두 개의 거울</p>'
      +   '<h2 class="serif cmp-title">' + esc(c.n) + '님, 두 거울이 비춘 모습</h2>'
      +   '<p class="cmp-meta">' + byLine + ' · ' + fmtDate(c.t) + '</p>'
      +   '<div class="cmp-summary"><div class="cs"><b>' + k + '</b><span>겹치는 모습</span></div>'
      +     '<div class="cs"><b>' + d.onlyMe.length + '</b><span>' + esc(c.n) + '만 고른 모습</span></div>'
      +     '<div class="cs"><b>' + d.onlyOther.length + '</b><span>상대만 고른 모습</span></div></div>'
      + '</section>'
      + '<section class="cmp-block overlap" id="blkOverlap">'
      +   '<div class="cmp-head"><h3 class="serif">겹치는 모습</h3><span class="cmp-sub">진짜 두 거울이 비춘 나</span><span class="cmp-count">' + k + ' / 7</span></div>'
      +   '<p class="cmp-note">' + overlapNote + '</p>'
      +   (k > 0 ? '<div class="cmp-list">' + mirrorItems(d.same) + '</div>' : '')
      + '</section>'
      + '<section class="cmp-block onlyme" id="blkOnlyMe">'
      +   '<div class="cmp-head"><h3 class="serif">내 안에 숨은 나</h3><span class="cmp-sub">나는 아는데, 상대는 아직 덜 본 모습</span><span class="cmp-count">' + d.onlyMe.length + ' / 7</span></div>'
      +   (d.onlyMe.length ? '<div class="cmp-list">' + mirrorItems(d.onlyMe) + '</div>' : '<p class="cmp-empty">' + esc(c.n) + '님이 고른 7개를 상대도 모두 봤어요. 숨은 모습이 없을 만큼 선명하게 보였어요.</p>')
      + '</section>'
      + '<section class="cmp-block onlyother" id="blkOnlyOther">'
      +   '<div class="cmp-head"><h3 class="serif">내가 몰랐던 나의 매력</h3><span class="cmp-sub">나는 당연하게 여겼거나 몰랐는데, 상대 눈엔 빛나는 모습</span><span class="cmp-count">' + d.onlyOther.length + ' / 7</span></div>'
      +   (d.onlyOther.length ? '<div class="cmp-list">' + mirrorItems(d.onlyOther) + '</div>' : '<p class="cmp-empty">상대만 고른 모습은 없어요. ' + esc(c.n) + '님이 고른 것을 상대도 그대로 봤어요.</p>')
      + '</section>'
      + '<section class="panel interp"><h3 class="serif">한 줄 해석</h3><p class="interp-text" id="interpText">' + esc(interp) + '</p></section>'
      + '<section class="panel"><h3 class="serif">이 결과를 ' + esc(c.n) + '님께 돌려주기</h3>'
      +   '<p class="p-sub">아래 링크를 ' + esc(c.n) + '님께 보내면, ' + esc(c.n) + '님이 열었을 때 기록에 ‘비교 거울’로 저장돼요.</p>'
      +   '<div class="kv-row"><input id="returnUrl" type="text" readonly value="' + esc(returnUrl) + '" aria-label="돌려주기 링크">'
      +   '<button type="button" class="btn primary" id="btnReturn">이 결과 링크 ' + esc(c.n) + '님께 돌려주기</button></div>'
      + '</section>'
      + '<div class="actions"><button type="button" class="btn ghost" id="btnCmpPng">비교 카드 PNG 저장</button>'
      +   '<a class="btn ghost" href="./" id="btnMine">나도 내 거울 만들어보기 →</a></div>';

    $('#btnReturn').addEventListener('click', function () { copyText(returnUrl, '돌려주기 링크를 복사했어요. ' + c.n + '님께 보내 주세요.'); });
    $('#btnCmpPng').addEventListener('click', function () {
      var btn = this;
      if (btn.disabled) return;
      btn.disabled = true; btn.textContent = '카드 만드는 중…';
      drawCompareCard(c, d).then(function (cv) {
        return downloadCanvas(cv, '두개의거울_비교_' + safeFile(c.n) + '.png');
      }).then(function () {
        btn.disabled = false; btn.textContent = '비교 카드 PNG 저장';
        toast('비교 카드를 저장했어요.');
      }).catch(function () {
        btn.disabled = false; btn.textContent = '비교 카드 PNG 저장';
        toast('카드를 만들지 못했어요. 다시 한 번 눌러 주세요.');
      });
    });
    var bg = $('#btnBackGuest');
    if (bg) bg.addEventListener('click', function () { S.view = 'guest'; render(); window.scrollTo(0, 0); });
    $$('[data-act="home"]', app).forEach(function (b) { b.addEventListener('click', navHome); });
    $$('[data-act="records"]', app).forEach(function (b) { b.addEventListener('click', goRecords); });
  }

  /* ----- 내 기록 · 비교 보기 (시간의 거울) ----- */
  function recCard(r) {
    var name = r.name || '나';
    return '<article class="rec"><div class="rec-top"><span class="rec-date">' + fmtDate(r.at) + '</span>'
      + '<span class="rec-name">' + esc(name === '나' ? '이름 없음' : name) + '</span></div>'
      + '<div class="kws">' + r.ids.map(function (id) { return '<span class="kw">' + esc(BY[id].kw) + '</span>'; }).join('') + '</div>'
      + '<div class="rec-foot"><button type="button" class="copy-btn" data-open-latest>이 거울 보기 →</button></div></article>';
  }

  function renderRecords() {
    var hist = getHistory(), cmps = getCompares();
    var html = '<header class="sub-head"><button type="button" class="link-btn" data-act="home">← 처음으로</button><span class="step-tag">시간의 거울</span></header>'
      + '<h2 class="view-title serif">내 기록 · 비교 보기</h2>';

    if (!hist.length && !cmps.length) {
      html += '<div class="empty"><p>아직 남은 기록이 없어요.<br>7개를 고르면 이 기기에 첫 기록이 남습니다.</p>'
        + '<button type="button" class="btn primary" id="btnStartRec">나의 거울 만들기 (30초) →</button></div>';
    } else {
      if (hist.length) {
        var latest = hist[hist.length - 1];
        html += '<h3 class="section-h">거울 ① 나의 선택</h3>';
        if (hist.length === 1) html += '<p class="tm-lead">기록이 하나예요. 날이 지난 뒤 다시 고르면 그때와 달라진 모습을 나란히 보여드릴게요.</p>';
        html += recCard(latest);
        if (hist.length >= 2) {
          var prev = hist[hist.length - 2];
          var d = diffSets(prev.ids, latest.ids);
          html += '<h3 class="section-h">그때와 지금</h3><p class="tm-lead">' + fmtDate(prev.at) + ' → ' + fmtDate(latest.at) + '</p>'
            + '<div class="tm-grid" id="timeMirror">'
            + tmCol('same', '그때와 같았던 것', d.same) + tmCol('added', '새로 생긴 것', d.added) + tmCol('dropped', '내려놓은 것', d.dropped)
            + '</div>';
        }
      }
      if (cmps.length) {
        html += '<h3 class="section-h">거울 ② 남의 시선 · 받은 비교 거울</h3><div class="rec-list" id="compareList">';
        cmps.forEach(function (c, i) {
          var dd = diffSets(c.me, c.ot), k = dd.same.length;
          html += '<article class="rec sent"><div class="rec-top"><span class="rec-date">' + esc(c.b ? c.b + '님이 보낸 비교 거울' : '누군가 보낸 비교 거울') + '</span>'
            + '<span class="rec-name">' + fmtDate(c.at || c.t) + '</span></div>'
            + '<p class="rec-sent-line">' + esc(c.n) + '님 · 겹치는 모습 <b>' + k + '</b>개 / 7</p>'
            + (dd.same.length ? '<div class="kws">' + dd.same.map(function (id) { return '<span class="kw">' + esc(BY[id].kw) + '</span>'; }).join('') + '</div>' : '')
            + '<div class="rec-foot"><button type="button" class="copy-btn" data-open-cmp="' + i + '">비교 거울 보기 →</button></div></article>';
        });
        html += '</div>';
      }
      html += '<div class="actions"><button type="button" class="btn primary" id="btnAgainRec">다시 고르기</button>';
      if (hist.length > 1) html += '<button type="button" class="btn ghost" data-open-latest>가장 최근 결과 보기</button>';
      html += '</div><p class="center-link"><button type="button" class="link-btn" id="btnClear">기록 모두 지우기</button></p>';
    }

    app.innerHTML = html;

    var bs = $('#btnStartRec');
    if (bs) bs.addEventListener('click', function () { location.hash = '#me'; });
    $$('[data-act="home"]', app).forEach(function (b) { b.addEventListener('click', navHome); });
    $$('[data-open-latest]', app).forEach(function (b) { b.addEventListener('click', openLatest); });
    $$('[data-open-cmp]', app).forEach(function (b) {
      b.addEventListener('click', function () {
        var c = getCompares()[+b.dataset.openCmp];
        if (!c) return;
        S.compare = { n: c.n, me: c.me.slice(), ot: c.ot.slice(), r: c.r || '', b: c.b || '', t: c.t || c.at };
        S.cmpFrom = 'records'; S.fromLink = false; S.savedNew = false;
        S.view = 'compare'; render(); window.scrollTo(0, 0);
      });
    });
    var ba = $('#btnAgainRec');
    if (ba) ba.addEventListener('click', function () {
      var h = getHistory();
      var n = h.length ? h[h.length - 1].name : '';
      S.profile = { name: (n && n !== '나') ? n : '', ids: [] };
      if (routeFromHash() === 'me') startMe(false); else location.hash = '#me';
    });
    var bc = $('#btnClear');
    if (bc) bc.addEventListener('click', function () {
      if (!window.confirm('이 기기에 남은 거울 기록과 받은 비교 거울을 모두 지울까요?')) return;
      try { localStorage.removeItem(LS_H); localStorage.removeItem(LS_C); } catch (e) {}
      render(); toast('기록을 모두 지웠어요.');
    });
  }

  function openLatest() {
    var o = ownFromLatest();
    if (!o) { return; }
    S.own = o;
    if (routeFromHash() === 'result') { S.view = 'result'; render(); window.scrollTo(0, 0); }
    else location.hash = '#result';
  }

  function renderBroken() {
    app.innerHTML = '<div class="empty"><p>링크가 온전하지 않아요.<br>주소가 잘렸거나 오래된 링크일 수 있어요.</p>'
      + '<button type="button" class="btn primary" id="btnStartBroken">나의 거울 만들기 (30초) →</button></div>';
    $('#btnStartBroken').addEventListener('click', function () { location.href = location.pathname; });
  }

  function render() {
    app.className = 'wrap app view-' + S.view;
    if (S.view === 'home') return renderHome();
    if (S.view === 'me') return renderMe();
    if (S.view === 'result') return renderResult();
    if (S.view === 'records') return renderRecords();
    if (S.view === 'guest') return renderGuest();
    if (S.view === 'compare') return renderCompare();
    return renderBroken();
  }

  /* ============================================================
     PNG 카드 (1080×1350) — 캔버스 직접 렌더
     ============================================================ */
  var SERIF = '"Noto Serif KR", "Nanum Myeongjo", serif';
  var SANS = '"Pretendard Variable", Pretendard, "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';

  function safeFile(s) { return String(s || '나').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 20); }
  function makeCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function wrapLines(ctx, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      var words = para.split(' ');
      var line = '';
      words.forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width <= maxW) { line = test; return; }
        if (line) { out.push(line); line = ''; }
        var cur = '';
        for (var i = 0; i < w.length; i++) {
          var t2 = cur + w[i];
          if (ctx.measureText(t2).width <= maxW || !cur) cur = t2;
          else { out.push(cur); cur = w[i]; }
        }
        line = cur;
      });
      if (line) out.push(line);
    });
    return out;
  }
  function chipRows(ctx, kws, maxW, font, padX, gap) {
    ctx.font = font;
    var rows = [], cur = [], cw = 0;
    kws.forEach(function (kw) {
      var w = ctx.measureText(kw).width + padX * 2;
      if (cw + w > maxW && cur.length) { rows.push({ items: cur, w: cw - gap }); cur = []; cw = 0; }
      cur.push({ kw: kw, w: w }); cw += w + gap;
    });
    if (cur.length) rows.push({ items: cur, w: cw - gap });
    return rows;
  }
  function fontsReady() {
    if (document.fonts && document.fonts.ready) {
      return Promise.race([
        document.fonts.ready,
        new Promise(function (res) { setTimeout(res, 2500); })
      ]);
    }
    return Promise.resolve();
  }

  function drawOwnCard(o) {
    return fontsReady().then(function () {
      var W = 1080, H = 1350, cv = makeCanvas(W, H), x = cv.getContext('2d');
      var P = 84, CW = W - 2 * P;
      x.fillStyle = '#FAF7F2'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#E5DDD0'; x.lineWidth = 2; roundRect(x, 36, 36, W - 72, H - 72, 28); x.stroke();

      x.textBaseline = 'alphabetic'; x.textAlign = 'left';
      x.fillStyle = '#1F1D1A'; x.font = '700 34px ' + SERIF; x.fillText('두 개의 거울', P, 128);
      x.font = '500 26px ' + SANS; x.fillStyle = '#645E54'; x.textAlign = 'right'; x.fillText(fmtDate(o.at), W - P, 126); x.textAlign = 'left';

      var name = o.name || '나';
      var ttl = (name === '나') ? '나의 거울' : name + '님의 거울';
      var fs = 88; x.font = '700 ' + fs + 'px ' + SERIF;
      while (x.measureText(ttl).width > CW && fs > 48) { fs -= 2; x.font = '700 ' + fs + 'px ' + SERIF; }
      x.fillStyle = '#1F1D1A'; x.fillText(ttl, P, 244);
      x.fillStyle = '#2D5F63'; x.fillRect(P, 268, 64, 6);

      // 7 배지
      var y = 312, bh = 62, gap = 14, bfont = '800 32px ' + SANS;
      var bx = P;
      x.font = bfont;
      o.ids.forEach(function (id) {
        var kw = BY[id].kw, w = x.measureText(kw).width + 52;
        if (bx + w > W - P) { bx = P; y += bh + gap; }
        x.fillStyle = '#E6EFEF'; roundRect(x, bx, y, w, bh, 31); x.fill();
        x.strokeStyle = '#BFD5D2'; x.lineWidth = 1.5; roundRect(x, bx, y, w, bh, 31); x.stroke();
        x.fillStyle = '#1E4447'; x.font = bfont; x.fillText(kw, bx + 26, y + 43);
        bx += w + gap;
      });
      y += bh + 50;

      // 결 분포
      var cnt = countCats(o.ids);
      x.fillStyle = '#1F1D1A'; x.font = '700 32px ' + SERIF; x.fillText('결 분포', P, y + 30);
      var barY = y + 48, barH = 18, bx2 = P;
      x.fillStyle = '#EFE9DE'; roundRect(x, P, barY, CW, barH, 9); x.fill();
      CATS.forEach(function (c) {
        var n = cnt[c.id]; if (!n) return;
        var sw = CW * n / 7 - 3;
        x.fillStyle = c.color; roundRect(x, bx2, barY, sw, barH, 9); x.fill();
        bx2 += CW * n / 7;
      });
      var ly = barY + 62, colW = CW / 4;
      CATS.forEach(function (c, i) {
        var cx = P + i * colW;
        x.fillStyle = c.color; x.beginPath(); x.arc(cx + 7, ly - 9, 7, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#1F1D1A'; x.font = '600 26px ' + SANS; x.textAlign = 'left'; x.fillText(c.short, cx + 24, ly);
        x.fillStyle = cnt[c.id] ? '#1F1D1A' : '#A39C90'; x.font = '800 26px ' + SANS; x.textAlign = 'right'; x.fillText(String(cnt[c.id]), cx + colW - 14, ly);
      });
      x.textAlign = 'left';
      y = ly + 40;

      // 한 줄 나 설명서
      var desc = buildDesc(o.ids);
      x.fillStyle = '#1F1D1A'; x.font = '700 32px ' + SERIF; x.fillText('한 줄 나 설명서', P, y + 30);
      var textTop = y + 62, footTop = H - 176;
      var avail = footTop - textTop;
      var sizes = [33, 31, 29, 27, 25], chosen = null;
      for (var s = 0; s < sizes.length; s++) {
        var fsz = sizes[s], lh = Math.round(fsz * 1.72);
        x.font = '500 ' + fsz + 'px ' + SANS;
        var lines = wrapLines(x, desc, CW);
        if (lines.length * lh <= avail) { chosen = { fs: fsz, lh: lh, lines: lines }; break; }
      }
      if (!chosen) { x.font = '500 24px ' + SANS; chosen = { fs: 24, lh: 40, lines: cut(wrapLines(x, desc, CW), Math.floor(avail / 40)) }; }
      x.fillStyle = '#1F1D1A'; x.font = '500 ' + chosen.fs + 'px ' + SANS;
      chosen.lines.forEach(function (ln, i) { x.fillText(ln, P, textTop + chosen.fs + i * chosen.lh); });

      // footer
      x.strokeStyle = '#E5DDD0'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(P, footTop + 6); x.lineTo(W - P, footTop + 6); x.stroke();
      x.textAlign = 'center';
      x.fillStyle = '#1F1D1A'; x.font = '600 31px ' + SERIF; x.fillText('나를 설명하지 않아도 돼요. 고르기만 하세요.', W / 2, footTop + 62);
      x.fillStyle = '#645E54'; x.font = '500 24px ' + SANS; x.fillText('두 개의 거울 · 스마일브라더 정진영', W / 2, footTop + 104);
      x.textAlign = 'left';
      return cv;
    });
  }

  function drawCompareCard(c, d) {
    return fontsReady().then(function () {
      var W = 1080, H = 1350, cv = makeCanvas(W, H), x = cv.getContext('2d');
      var P = 84, CW = W - 2 * P;
      x.fillStyle = '#FAF7F2'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#E5DDD0'; x.lineWidth = 2; roundRect(x, 36, 36, W - 72, H - 72, 28); x.stroke();

      x.textBaseline = 'alphabetic'; x.textAlign = 'left';
      x.fillStyle = '#1F1D1A'; x.font = '700 34px ' + SERIF; x.fillText('두 개의 거울', P, 128);
      x.font = '500 26px ' + SANS; x.fillStyle = '#645E54'; x.textAlign = 'right'; x.fillText(fmtDate(c.t), W - P, 126); x.textAlign = 'left';

      var ttl = c.n + '님, 두 거울이 비춘 모습';
      var fs = 68; x.font = '700 ' + fs + 'px ' + SERIF;
      while (x.measureText(ttl).width > CW && fs > 40) { fs -= 2; x.font = '700 ' + fs + 'px ' + SERIF; }
      x.fillStyle = '#1F1D1A'; x.fillText(ttl, P, 224);

      var meta = (c.b ? c.b + '님' + (c.r ? ' (' + c.r + ')' : '') + '이 본 시선' : '상대가 본 시선') + ' · 겹치는 모습 ' + d.same.length + ' / 7';
      x.font = '500 27px ' + SANS; x.fillStyle = '#645E54'; x.fillText(meta, P, 270);
      x.fillStyle = '#2D5F63'; x.fillRect(P, 292, 64, 6);

      var blocks = [
        { t: '겹치는 모습', s: '진짜 두 거울이 비춘 나', ids: d.same, bg: '#EAF2F1', bd: '#B9D3D0', kw: '#1E4447', accent: '#2D5F63' },
        { t: '내 안에 숨은 나', s: '나는 아는데, 상대는 덜 본 모습', ids: d.onlyMe, bg: '#FFFFFF', bd: '#E5DDD0', kw: '#1F1D1A', accent: '#1F1D1A' },
        { t: '내가 몰랐던 나의 매력', s: '상대 눈엔 빛나는 모습', ids: d.onlyOther, bg: '#FBF1EA', bd: '#E8CDBC', kw: '#9A4A33', accent: '#B85D43' }
      ];
      var y = 326, budgetBottom = H - 150;
      blocks.forEach(function (b) {
        var rows = chipRows(x, b.ids.map(function (id) { return BY[id].kw; }), CW - 56, '800 28px ' + SANS, 24, 10);
        var bh = 70 + Math.max(rows.length, 1) * 64 + 14;
        x.fillStyle = b.bg; roundRect(x, P, y, CW, bh, 24); x.fill();
        x.strokeStyle = b.bd; x.lineWidth = 1.5; roundRect(x, P, y, CW, bh, 24); x.stroke();

        x.fillStyle = '#1F1D1A'; x.font = '700 34px ' + SERIF; x.fillText(b.t, P + 28, y + 50);
        var tw = x.measureText(b.t).width;
        x.font = '500 24px ' + SANS; x.fillStyle = '#645E54'; x.fillText(b.s, P + 28 + tw + 16, y + 49);
        x.font = '800 28px ' + SANS; x.fillStyle = b.accent; x.textAlign = 'right'; x.fillText(b.ids.length + '개', W - P - 28, y + 50); x.textAlign = 'left';

        var cy = y + 70;
        if (!rows.length) {
          x.font = '500 26px ' + SANS; x.fillStyle = '#8A8378'; x.fillText('없음', P + 28, cy + 36);
        }
        rows.forEach(function (r) {
          var cx = P + 28;
          r.items.forEach(function (it) {
            x.fillStyle = '#FFFFFF'; roundRect(x, cx, cy, it.w, 54, 27); x.fill();
            x.strokeStyle = b.bd; x.lineWidth = 1.5; roundRect(x, cx, cy, it.w, 54, 27); x.stroke();
            x.fillStyle = b.kw; x.font = '800 28px ' + SANS; x.fillText(it.kw, cx + 24, cy + 37);
            cx += it.w + 10;
          });
          cy += 64;
        });
        y += bh + 16;
      });

      var quote = d.same.length > 0
        ? '“말도 다르고 질문도 달랐는데, 두 거울이 같은 사람을 비추고 있어요.”'
        : '“두 사람이 본 모습은 거의 겹치지 않았어요. 그만큼 다른 각도에서 빛나는 사람이에요.”';
      x.font = '600 29px ' + SERIF;
      var qLines = wrapLines(x, quote, CW);
      var qy = y + 46;
      x.fillStyle = '#1F1D1A';
      qLines.slice(0, 2).forEach(function (ln, i) { if (qy + i * 46 <= budgetBottom) x.fillText(ln, P, qy + i * 46); });

      // 한 줄 해석 (공간이 남을 때만, 넘치지 않는 줄 수만큼)
      var iy = qy + Math.min(qLines.length, 2) * 46 + 26;
      var interp = D.INTERP[bandIdx(d.same.length)](c.n);
      x.font = '500 25px ' + SANS;
      var iLines = wrapLines(x, interp, CW);
      var maxL = Math.floor((H - 116 - iy) / 42);
      if (maxL >= 2) {
        x.fillStyle = '#645E54'; x.font = '700 25px ' + SERIF; x.fillText('한 줄 해석', P, iy);
        x.fillStyle = '#1F1D1A'; x.font = '500 25px ' + SANS;
        iLines.slice(0, maxL).forEach(function (ln, i) { x.fillText(ln, P, iy + 44 + i * 42); });
      }

      x.textAlign = 'center';
      x.fillStyle = '#645E54'; x.font = '500 24px ' + SANS; x.fillText('두 개의 거울 · 스마일브라더 정진영', W / 2, H - 62);
      x.textAlign = 'left';
      return cv;
    });
  }

  function downloadCanvas(cv, filename) {
    return new Promise(function (resolve) {
      cv.toBlob(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click();
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} if (a.parentNode) a.parentNode.removeChild(a); resolve(); }, 600);
      }, 'image/png');
    });
  }

  /* ---------------- init ---------------- */
  function init() {
    var q = new URLSearchParams(location.search);
    var m = q.get('m'), c = q.get('c');
    if (m) {
      var p = unb64u(m), ids = p && validIds(p.ids);
      if (p && ids && ids.length === 7) {
        S.guest = { n: cleanName(p.n || '친구', 12) || '친구', me: ids, t: p.t || 0, picked: [], rel: '', by: '', _scrolled: false };
        S.view = 'guest';
      } else { S.view = 'broken'; }
    } else if (c) {
      var pc = unb64u(c), me = pc && validIds(pc.me), ot = pc && validIds(pc.ot);
      if (pc && me && ot && me.length === 7 && ot.length === 7) {
        S.compare = { n: cleanName(pc.n || '나', 12) || '나', me: me, ot: ot, r: cleanName(pc.r || '', 10), b: cleanName(pc.b || '', 14), t: pc.t || Date.now() };
        S.fromLink = true; S.cmpFrom = 'link';
        S.savedNew = saveCompare(S.compare);
        S.view = 'compare';
      } else { S.view = 'broken'; }
    } else {
      S.view = routeFromHash();
      if (S.view === 'result') { S.own = ownFromLatest(); if (!S.own) S.view = 'records'; }
    }
    render();
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', function () {
      if (S.guest || S.fromLink) return;
      var v = routeFromHash();
      S.view = v === 'result' ? (S.own ? 'result' : (S.own = ownFromLatest(), S.own ? 'result' : 'records')) : v;
      render();
    });
  }

  init();
})();
