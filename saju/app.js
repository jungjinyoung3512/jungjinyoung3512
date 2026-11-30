/* app.js — 천기누설 사주명리학
 * 3단계 유료 구조(2,900 / 5,900 / 9,900원) + 2인 정밀 궁합 + PDF.
 * 정적 웹앱: 계산은 전부 이 브라우저 안에서 끝난다.
 * 서버로 나가는 것은 후기(동의한 경우)뿐이고, 그마저 이름·의향·한 줄 평만 보낸다.
 */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var PRODUCT = '천기누설 사주명리학';
  var TIER_KEY = 'saju_tier_v1';

  var TIERS = {
    0: { key: 0, name: '무료', label: '무료', price: 0, chapters: [], pdf: false, compat: false },
    1: { key: 1, name: '1단계 · 핵심 리포트', label: '1단계', price: 2900, chapters: [1, 2, 6], pdf: false, compat: false },
    2: { key: 2, name: '2단계 · 풀 리포트 + PDF', label: '2단계', price: 5900, chapters: [1, 2, 3, 4, 5, 6], pdf: true, compat: false },
    3: { key: 3, name: '3단계 · 맥스 풀패키지', label: '3단계', price: 9900, chapters: [1, 2, 3, 4, 5, 6], pdf: true, compat: true }
  };

  /* 강연장·테스트용 패스 코드 — 화면에는 절대 노출하지 않는다 */
  var PASSCODES = { 'SAJU2900': 1, 'SAJU5900': 2, 'SAJU9900': 3 };

  var PLANS = [
    {
      tier: 1, name: '핵심 리포트', price: 2900,
      desc: '돈과 앞으로의 운만 먼저',
      features: [
        ['1장 바탕 — 나는 어떤 사람인가', true],
        ['2장 일과 돈 — 버는 경로·새는 구멍', true],
        ['6장 10년 운·삼재·행동 미션', true],
        ['3·4·5장 (사람·소진·말투)', false],
        ['PDF 저장', false],
        ['2인 정밀 궁합', false]
      ]
    },
    {
      tier: 2, name: '풀 리포트 + PDF', price: 5900, reco: true,
      desc: '6장 전체 + PDF 저장',
      features: [
        ['1~6장 전체 (약 3만 5천 자)', true],
        ['4장 지치는 방식 — 스위치 3개', true],
        ['5장 말투 — 오늘 쓰는 문장 5개', true],
        ['PDF로 저장하기 (A4 약 18쪽)', true],
        ['2인 정밀 궁합', false]
      ]
    },
    {
      tier: 3, name: '맥스 풀패키지', price: 9900,
      desc: '2단계 + 2인 궁합 + 합본 PDF',
      features: [
        ['2단계 전체', true],
        ['2인 정밀 궁합 (연인·가족·직장)', true],
        ['궁합 점수·충돌·보완·화해 문장', true],
        ['사주 6장 + 궁합 합본 PDF', true]
      ]
    }
  ];

  var BIZ = {
    name: '스마일브라더', ceo: '정진영', num: '661-48-00393',
    addr: '서울특별시 중랑구 동일로129길 35, 2층 215-212호',
    mail: 'star1010245@naver.com', reportNo: '확인 후 기입'
  };
  var MAIL_GUIDE = '고객문의 ' + BIZ.mail + ' · 메일 주시면 AI 지니가 전화드리겠습니다';

  var TIME_OPTIONS = [
    ['unknown', '모름 · 태어난 시간을 몰라요 (3기둥으로 계산)'],
    ['00:45', '자시 (새벽 00:00 ~ 01:29) · 쥐'],
    ['02:30', '축시 (새벽 01:30 ~ 03:29) · 소'],
    ['04:30', '인시 (새벽 03:30 ~ 05:29) · 호랑이'],
    ['06:30', '묘시 (아침 05:30 ~ 07:29) · 토끼'],
    ['08:30', '진시 (오전 07:30 ~ 09:29) · 용'],
    ['10:30', '사시 (오전 09:30 ~ 11:29) · 뱀'],
    ['12:30', '오시 (낮 11:30 ~ 13:29) · 말'],
    ['14:30', '미시 (오후 13:30 ~ 15:29) · 양'],
    ['16:30', '신시 (오후 15:30 ~ 17:29) · 원숭이'],
    ['18:30', '유시 (저녁 17:30 ~ 19:29) · 닭'],
    ['20:30', '술시 (밤 19:30 ~ 21:29) · 개'],
    ['22:30', '해시 (밤 21:30 ~ 23:29) · 돼지'],
    ['23:45', '야자시 (밤 23:30 ~ 23:59) · 자정 직전']
  ];
  var TIME_SLOTS = [
    ['00:45', '자시'], ['02:30', '축시'], ['04:30', '인시'], ['06:30', '묘시'],
    ['08:30', '진시'], ['10:30', '사시'], ['12:30', '오시'], ['14:30', '미시'],
    ['16:30', '신시'], ['18:30', '유시'], ['20:30', '술시'], ['22:30', '해시'], ['23:45', '야자시']
  ];

  var S = {
    calc: null, summary: null, report: null, reportId: null,
    tier: 0, payTarget: 1, mode: 'me',
    compatOther: null, compat: null, compatReport: null, compatRel: 'couple',
    mainCompat: null,
    fb: null, answered: false, adminRows: null
  };

  var REL_LABEL = { couple: '연인·배우자', family: '가족', work: '직장동료' };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 3000);
  }
  function fmtBirth(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    return p[0] + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일';
  }
  function won(n) { return n.toLocaleString('ko-KR') + '원'; }
  function timeSlotName(calc) {
    if (!calc.birthTime) return '';
    var h = Number(calc.birthTime.split(':')[0]), mi = Number(calc.birthTime.split(':')[1]);
    for (var i = 0; i < TIME_SLOTS.length; i++) {
      var parts = TIME_SLOTS[i][0].split(':');
      if (Math.abs((h * 60 + mi) - (Number(parts[0]) * 60 + Number(parts[1]))) <= 30) return TIME_SLOTS[i][1];
    }
    return '';
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }
  function ls(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
      return val;
    } catch (e) { return null; }
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function loadTier() {
    var v = parseInt(ls(TIER_KEY) || '0', 10);
    if (!(v >= 0 && v <= 3)) v = 0;
    return v;
  }

  /* ── 마크다운 렌더러 (먼저 escape) ─────────────────────── */
  function inline(s) {
    return esc(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|\s)\*([^*]+)\*(?=\s|$)/g, '$1<em>$2</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  function mdToHtml(md) {
    var lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    var out = [], i = 0, para = [], list = null;
    var flushPara = function () { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; } };
    var flushList = function () {
      if (list) { out.push('<' + list.tag + '>' + list.items.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</' + list.tag + '>'); list = null; }
    };
    while (i < lines.length) {
      var line = lines[i];
      if (/^\s*$/.test(line)) { flushPara(); flushList(); i++; continue; }
      if (/^\|/.test(line)) {
        flushPara(); flushList();
        var rows = [];
        while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
        var cells = function (r) { return r.replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }); };
        var body = rows.filter(function (r) { return !/^\|[\s:|-]+\|$/.test(r); });
        if (body.length) {
          var head = cells(body[0]), rest = body.slice(1);
          out.push('<div class="table-wrap"><table><thead><tr>' +
            head.map(function (c) { return '<th>' + inline(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
            rest.map(function (r) { return '<tr>' + cells(r).map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
            '</tbody></table></div>');
        }
        continue;
      }
      var h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        flushPara(); flushList();
        var lvl = h[1].length, txt = h[2];
        var idAttr = '';
        var cm = txt.match(/^(\d)장\./);
        if (cm) idAttr = ' id="ch' + cm[1] + '"';
        out.push('<h' + lvl + idAttr + '>' + inline(txt) + '</h' + lvl + '>');
        i++; continue;
      }
      if (/^>\s?/.test(line)) {
        flushPara(); flushList();
        var buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
        out.push('<blockquote>' + buf.map(function (b) { return '<p>' + inline(b) + '</p>'; }).join('') + '</blockquote>');
        continue;
      }
      var ol = line.match(/^\s*(\d+)\.\s+(.*)$/);
      if (ol) {
        flushPara();
        if (!list || list.tag !== 'ol') { flushList(); list = { tag: 'ol', items: [] }; }
        list.items.push(ol[2]); i++; continue;
      }
      var ul = line.match(/^\s*[-*]\s+(.*)$/);
      if (ul) {
        flushPara();
        if (!list || list.tag !== 'ul') { flushList(); list = { tag: 'ul', items: [] }; }
        list.items.push(ul[1]); i++; continue;
      }
      flushList(); para.push(line.trim()); i++;
    }
    flushPara(); flushList();
    return out.join('\n');
  }

  /* ── 화면 전환 ────────────────────────────────────────── */
  function show(mode) {
    $('#screenInput').hidden = mode !== 'input';
    $('#screenPreview').hidden = mode !== 'preview';
    $('#screenReport').hidden = mode !== 'report';
    $('#screenAdmin').hidden = mode !== 'admin';
    $('#stickyCta').classList.toggle('on', mode === 'preview');
    var ce = $('#compatExit');
    if (ce && mode !== 'input') ce.hidden = true;
    if (mode === 'input' || mode === 'admin') window.scrollTo(0, 0);
  }

  /* ── 첫 화면 모드: 내 사주 / 2인 궁합 ───────────────────── */
  function modeLabel() {
    return S.mode === 'compat' ? '궁합 무료 맛보기 · 점수 확인' : '무료로 여덟 글자 · 6가지 요약 보기';
  }
  function setMode(mode) {
    S.mode = mode === 'compat' ? 'compat' : 'me';
    var isC = S.mode === 'compat';
    var tm = $('#tabMe'), tc = $('#tabCompat');
    if (tm) tm.setAttribute('aria-selected', isC ? 'false' : 'true');
    if (tc) tc.setAttribute('aria-selected', isC ? 'true' : 'false');
    var cf = $('#compatFields');
    if (cf) cf.hidden = !isC;
    var fm = $('#inputForm');
    if (fm) fm.classList.toggle('compat-mode', isC);
    var b = $('#submitBtn');
    if (b) b.textContent = modeLabel();
    var err = $('#formErr');
    if (err) err.textContent = '';
    renderCompatExit();
    if (isC && S.mainCompat) {
      var t = $('#compatExit');
      if (t && !t.hidden) t.scrollIntoView({ block: 'start' });
    }
  }

  /* ── 명식 카드 ────────────────────────────────────────── */
  function renderPerson(calc) {
    var pl = calc.pillars || {};
    var order = [['year', '년'], ['month', '월'], ['day', '일'], ['hour', '시']];
    var cells = order.map(function (o) {
      var v = pl[o[0]];
      return '<div class="pl"><b class="' + (v ? '' : 'empty') + '">' + (v ? esc(v.kor) : '시간 미상') + '</b>' +
        (v ? '<s>' + esc(v.ganji) + '</s>' : '') + '<i>' + o[1] + '</i></div>';
    }).join('');
    var el = calc.elements8 || {};
    var EN = window.SajuEngine.consts.ELEM_NAME;
    var elementsText = ['목', '화', '토', '금', '수'].map(function (k) {
      return EN[k] + '(' + k + ') ' + (el[k] || 0);
    }).join(' · ');
    var stWord = calc.strength.label.indexOf('신강') === 0 ? '힘 센 편'
      : (calc.strength.label.indexOf('신약') === 0 ? '힘 약한 편' : '반반');
    var tags = [
      elementsText,
      '내 힘 ' + calc.strength.inBi + '% · ' + stWord,
      '필요한 기운 ' + EN[calc.yongsin.primary] + '(' + calc.yongsin.primary + ')',
      '10년 흐름 ' + calc.daeun.current.kor + ' ' + calc.daeun.current.startAge + '~' + calc.daeun.current.endAge + '세',
      '생일 숫자 ' + calc.numerology.lifePath,
      '지치는 방식 ' + calc.signature.burnoutType.join(' · ')
    ].map(function (t) { return '<span class="tag-s">' + esc(t) + '</span>'; }).join('');

    $('#personCard').innerHTML =
      '<div class="person-head">' +
        '<div class="person-name">' + esc(calc.name) + '<span>' + (calc.gender === 'female' ? '여' : '남') + ' · 만 ' + calc.ageMan + '세</span></div>' +
        '<div class="badge">' + (calc.timeKnown ? '계산 확정 (4주)' : '출생시간 미상 · 3주') + '</div>' +
      '</div>' +
      '<div class="person-meta">' + esc(fmtBirth(calc.birth)) + (calc.birthTime ? ' ' + esc(calc.birthTime) + ' (' + esc(timeSlotName(calc)) + ')' : ' 시간 모름') + ' · ' +
        esc(order.map(function (o) { return pl[o[0]] ? pl[o[0]].kor : '—'; }).join(' / ')) + '</div>' +
      '<div class="pillars">' + cells + '</div>' +
      '<div class="tags">' + tags + '</div>' +
      (calc.engine.zishi && calc.engine.zishi.applied
        ? '<div class="help" style="margin-top:9px">※ 밤 11시 30분이 넘어 태어나서 <b>날짜를 다음 날로 넘겨</b> 계산했습니다.</div>'
        : '');
  }

  /* ── 요금제 카드 ──────────────────────────────────────── */
  function renderPlans() {
    var box = $('#planSection');
    if (!box) return;
    var cur = TIERS[S.tier];
    var html = '<div class="sec-head"><h2>요금제 — 필요한 만큼만</h2><span class="hint">한 번 열면 이 브라우저에 유지됩니다</span></div>' +
      '<div class="free-strip"><b>무료</b> 여덟 글자 · 오행 분포 · 6가지 직설 요약 <span class="free-state">' +
        (S.tier === 0 ? '지금 이용 중' : '포함') + '</span></div>' +
      '<div class="plans">';
    PLANS.forEach(function (p) {
      var owned = S.tier >= p.tier;
      var label = owned ? '열려 있음' : (S.tier > 0 ? won(p.price) + ' 업그레이드' : won(p.price) + '으로 열기');
      html += '<div class="plan' + (p.reco ? ' reco' : '') + (owned ? ' owned' : '') + '">' +
        (p.reco && !owned ? '<div class="p-badge">추천 · 주력</div>' : '') +
        (owned ? '<div class="p-badge owned-badge">이용 중</div>' : '') +
        '<div class="p-tier">' + p.tier + '단계</div>' +
        '<h3>' + esc(p.name) + '</h3>' +
        '<div class="amount">' + p.price.toLocaleString('ko-KR') + '<small>원</small></div>' +
        '<div class="help" style="margin:2px 0 0">' + esc(p.desc) + '</div>' +
        '<ul>' + p.features.map(function (f) {
          return '<li><i class="' + (f[1] ? 'ok' : 'no') + '">' + (f[1] ? '✓' : '✕') + '</i>' + esc(f[0]) + '</li>';
        }).join('') + '</ul>' +
        '<div class="p-foot">' +
          (owned
            ? '<div class="cur">열려 있습니다</div>'
            : '<button class="btn ' + (p.reco ? 'btn-main' : 'btn-ghost') + '" type="button" data-buy="' + p.tier + '">' + label + '</button>') +
        '</div></div>';
    });
    html += '</div>';
    box.innerHTML = html;
    $$('[data-buy]', box).forEach(function (b) {
      b.onclick = function () { openPay(parseInt(b.getAttribute('data-buy'), 10)); };
    });
  }

  function updateCta() {
    var btn = $('#openFull');
    if (!btn) return;
    var note = $('#priceNote');
    if (S.tier === 0) {
      btn.textContent = '리포트 구성 보기 (잠긴 장 확인)';
      if (note) note.innerHTML = '무료로는 여덟 글자·오행·6가지 요약까지입니다. 리포트를 열면 잠긴 장이 <b>맛보기</b>와 함께 보입니다.';
    } else if (S.tier === 3) {
      btn.textContent = '내 리포트 + 궁합 열기';
      if (note) note.innerHTML = '3단계가 열려 있습니다. 사주 6장과 2인 궁합, 합본 PDF까지 전부 됩니다.';
    } else {
      btn.textContent = '내 리포트 열기';
      if (note) note.innerHTML = S.tier === 1
        ? '1단계가 열려 있습니다. <b>3·4·5장</b>은 2단계에서 열립니다.'
        : '2단계가 열려 있습니다. <b>2인 궁합</b>은 3단계에서 열립니다.';
    }
    var sub = $('#stickySub');
    if (sub) sub.textContent = S.tier === 0 ? '6장 · 2,900원부터' : (TIERS[S.tier].label + ' 열림');
    $('#topPill').textContent = TIERS[S.tier].label;
  }

  /* ── 무료 요약 화면 ───────────────────────────────────── */
  function summaryItemHtml(s) {
    var hookAt = s.indexOf('→ ');
    var body = hookAt >= 0 ? s.slice(0, hookAt).trim() : s;
    var hook = hookAt >= 0 ? s.slice(hookAt).trim() : '';
    var cut = body.indexOf('. ');
    var lead = cut > 0 ? body.slice(0, cut + 1) : body;
    var rest = cut > 0 ? body.slice(cut + 1).trim() : '';
    return '<li><b class="sum-lead">' + esc(lead) + '</b>' +
      (rest ? ' <span class="sum-body">' + esc(rest) + '</span>' : '') +
      (hook ? '<span class="sum-hook">' + esc(hook) + '</span>' : '') + '</li>';
  }

  function renderPreview(calc, summary) {
    renderPerson(calc);
    $('#summaryList').innerHTML = summary.map(summaryItemHtml).join('');
    renderPlans();
    updateCta();
    show('preview');
  }

  /* ── 리포트 ───────────────────────────────────────────── */
  function openReport() {
    if (!S.report) {
      var btn = $('#openFull');
      if (btn) { btn.disabled = true; btn.textContent = '리포트를 쓰고 있습니다…'; }
      setTimeout(function () {
        try {
          var rep = window.SajuReport.buildMarkdown(S.calc, S.summary, S.reportId, 'local-structured-v4-web');
          S.report = rep;
          renderReport(rep);
        } catch (e) {
          toast('리포트를 만들지 못했습니다: ' + e.message);
        } finally {
          if (btn) btn.disabled = false;
          updateCta();
        }
      }, 30);
      return;
    }
    renderReport(S.report);
  }

  function splitReport(md) {
    var idx = [], re = /^## /gm, m;
    while ((m = re.exec(md)) !== null) idx.push(m.index);
    var pre = idx.length ? md.slice(0, idx[0]) : md;
    var secs = [];
    for (var i = 0; i < idx.length; i++) {
      var end = i + 1 < idx.length ? idx[i + 1] : md.length;
      var body = md.slice(idx[i], end);
      var titleLine = body.split('\n')[0];
      var mm = titleLine.match(/^## (\d)장\.\s*(.+)$/);
      secs.push({
        no: mm ? parseInt(mm[1], 10) : null,
        title: mm ? mm[2].trim() : titleLine.replace(/^## /, '').trim(),
        md: body
      });
    }
    return { pre: pre, secs: secs };
  }

  function takeSentences(text, n, maxChars) {
    var out = '', count = 0;
    for (var i = 0; i < text.length; i++) {
      out += text[i];
      if ('。.!?'.indexOf(text[i]) >= 0 && (i + 1 >= text.length || /\s/.test(text[i + 1]))) {
        count++;
        if (count >= n) break;
      }
      if (out.length >= maxChars) break;
    }
    return out.trim();
  }
  function paragraphsOf(md) {
    var lines = md.split('\n').slice(1);
    var paras = [], cur = [];
    lines.forEach(function (l) {
      var t = l.trim();
      if (!t) { if (cur.length) { paras.push(cur.join(' ')); cur = []; } return; }
      if (/^[|>#]/.test(t) || /^[-*]\s/.test(t) || /^\d+\.\s/.test(t)) { if (cur.length) { paras.push(cur.join(' ')); cur = []; } return; }
      cur.push(t);
    });
    if (cur.length) paras.push(cur.join(' '));
    return paras.map(function (p) { return p.replace(/\*\*/g, ''); });
  }
  function titleOfSection(title) {
    return title.replace(/^[^—]*—\s*/, '').trim() || title;
  }

  function lockCard(sec, need) {
    var paras = paragraphsOf(sec.md);
    var t1 = takeSentences(paras[0] || '', 2, 170);
    var rest = ((paras[0] || '').slice(t1.length) + ' ' + (paras[1] || '')).trim();
    var t2 = takeSentences(rest, 2, 190);
    var t = TIERS[need];
    return '<div class="lock no-print" id="lockCh' + sec.no + '">' +
      '<div class="lock-head"><span class="ch">' + sec.no + '장</span><h3>' + esc(titleOfSection(sec.title)) + '</h3><span class="lk">잠김 · ' + t.label + '</span></div>' +
      '<div class="lock-body">' +
        (t1 ? '<p class="teaser">' + esc(t1) + '</p>' : '') +
        (t2 ? '<p class="fade">' + esc(t2) + '</p>' : '') +
      '</div>' +
      '<div class="lock-cta"><button class="btn btn-main" type="button" data-need="' + need + '">' + t.name + '로 열기 · ' + won(t.price) + '</button>' +
      '<div class="help" style="text-align:center">' + (need === 1 ? '1단계를 열면 1·2·6장이 바로 열립니다.' : '2단계를 열면 3·4·5장과 PDF가 함께 열립니다.') + '</div></div>' +
    '</div>';
  }

  function renderReport(rep) {
    var calc = S.calc;
    var split = splitReport(rep.markdown);
    var unlocked = TIERS[S.tier].chapters;

    var meta = [];
    meta.push('<span class="chip"><b>' + esc(calc.name) + '</b> 님 · 만 ' + calc.ageMan + '세</span>');
    meta.push('<span class="chip">' + esc(fmtBirth(calc.birth)) + (calc.birthTime ? ' ' + esc(calc.birthTime) : '') + '</span>');
    meta.push('<span class="chip">' + rep.total_chars.toLocaleString('ko-KR') + '자</span>');
    meta.push('<span class="chip" style="border-color:rgba(125,220,174,.4);color:#a7e9c9">' + TIERS[S.tier].name + '</span>');
    if (S.tier >= 2) {
      meta.push('<button class="chip chip-btn" id="savePdf" type="button">PDF로 저장</button>');
    } else {
      meta.push('<button class="chip chip-btn" type="button" data-need="2">PDF 저장 · 잠김 (2단계)</button>');
    }
    meta.push('<button class="chip chip-btn" id="copyReport" type="button">텍스트 복사</button>');
    $('#reportMeta').innerHTML = meta.join('');
    $$('#reportMeta [data-need]').forEach(function (b) {
      b.onclick = function () { openPay(parseInt(b.getAttribute('data-need'), 10)); };
    });

    $('#chapterNav').innerHTML = rep.chapters.map(function (c) {
      var open = unlocked.indexOf(c.no) >= 0;
      return open
        ? '<a href="#ch' + c.no + '">' + c.no + '장</a>'
        : '<a href="#lockCh' + c.no + '" class="locked">' + c.no + '장 · 잠김</a>';
    }).join('');

    /* 본문: 장 외 구역은 열고, 장은 단계에 따라 잠근다 */
    var html = mdToHtml(split.pre);
    split.secs.forEach(function (sec) {
      if (sec.no !== null) {
        if (unlocked.indexOf(sec.no) >= 0) {
          html += mdToHtml(sec.md);
        } else {
          html += lockCard(sec, (sec.no === 1 || sec.no === 2 || sec.no === 6) ? 1 : 2);
        }
      } else if (/^맺음말/.test(sec.title)) {
        if (S.tier >= 1) html += mdToHtml(sec.md);
      } else {
        html += mdToHtml(sec.md);
      }
    });
    $('#reportBody').innerHTML = html;

    /* 잠금 카드 버튼 */
    $$('#reportBody [data-need]').forEach(function (b) {
      b.onclick = function () { openPay(parseInt(b.getAttribute('data-need'), 10)); };
    });

    /* 업그레이드 바 */
    var bar = $('#upgradeBar');
    if (S.tier >= 3) {
      bar.hidden = true;
    } else {
      bar.hidden = false;
      var next = TIERS[S.tier + 1];
      bar.innerHTML = '<span>지금 <b>' + TIERS[S.tier].name + '</b>입니다. 다음 단계에서 ' +
        (S.tier === 0 ? '1·2·6장이' : (S.tier === 1 ? '3·4·5장과 PDF가' : '2인 궁합과 합본 PDF가')) + ' 열립니다.</span>' +
        '<button class="btn btn-ghost" type="button" data-need="' + next.key + '">' + next.name + ' · ' + won(next.price) + '</button>';
      $('[data-need]', bar).onclick = function () { openPay(next.key); };
    }

    var pdfBtn = $('#savePdf');
    if (pdfBtn) pdfBtn.onclick = savePdf;
    var copyBtn = $('#copyReport');
    if (copyBtn) copyBtn.onclick = function () {
      copyText(rep.markdown).then(function () { toast('리포트 전체를 복사했습니다'); },
        function () { toast('복사가 막혔습니다. 길게 눌러 선택해 주세요'); });
    };
    var bottom = $('#savePdfBottom');
    if (bottom) {
      if (S.tier >= 2) {
        bottom.disabled = false;
        bottom.textContent = S.tier >= 3 ? 'PDF로 저장하기 (사주 6장 + 궁합)' : 'PDF로 저장하기';
        bottom.onclick = savePdf;
        $('#pdfHelp').innerHTML = S.tier >= 3
          ? '인쇄 화면에서 ‘PDF로 저장’을 고르면 <b>사주 6장과 궁합 리포트가 한 파일</b>로 묶입니다. 궁합은 한 번 계산한 뒤에 함께 인쇄됩니다.'
          : '인쇄 화면이 열리면 대상에서 ‘PDF로 저장’을 고르세요. 휴대폰은 공유 → ‘프린트’ 또는 ‘PDF로 저장’입니다.';
      } else {
        bottom.disabled = false;
        bottom.textContent = 'PDF로 저장 · 잠김 (2단계부터)';
        bottom.onclick = function () { openPay(2); };
        $('#pdfHelp').innerHTML = 'PDF 저장은 <b>2단계(5,900원)</b>부터 열립니다. 지금은 화면으로 보거나 텍스트로 복사할 수 있습니다.';
      }
    }

    $('#reportFoot').innerHTML = PRODUCT + ' · 전통 명리학 기반의 자기이해·엔터테인먼트용 콘텐츠이며, 의료·투자·법률 판단의 근거가 아닙니다.<br />© 강연 크리에이터 · 정진영 · ' + new Date().toLocaleDateString('ko-KR');
    $('#printFoot').innerHTML = BIZ.name + ' · 대표 ' + BIZ.ceo + ' · 사업자등록번호 ' + BIZ.num + ' · ' + BIZ.addr +
      ' · 통신판매업신고번호 ' + BIZ.reportNo + ' · ' + MAIL_GUIDE +
      '<br />전통 명리학 기반의 자기이해·엔터테인먼트용 콘텐츠이며, 의료·투자·법률 판단의 근거가 아닙니다. 계산은 코드, 해석 문장은 생성형 AI가 계산값을 근거로 작성했습니다.';

    renderCompatSection();
    if (S.tier >= 1) renderFeedback(rep); else $('#fbSection').innerHTML = '';

    show('report');
    $('#reportBody').scrollIntoView({ block: 'start' });
  }

  /* ── 2인 궁합 ─────────────────────────────────────────── */
  function compatLockHtml() {
    return '<div class="sec-head"><h2>2인 정밀 궁합</h2><span class="tag">3단계</span><span class="hint">연인 · 가족 · 직장동료</span></div>' +
      '<div class="lock no-print">' +
        '<div class="lock-head"><span class="ch">궁합</span><h3>두 사람의 여덟 글자를 맞대어 봅니다</h3><span class="lk">잠김 · 3단계</span></div>' +
        '<div class="lock-body"><p class="teaser">상대방 이름·생년월일·태어난 시간·성별만 고르면, 두 사람의 중심 기운이 서로 끌리는지 부딪히는지, 생활 리듬이 맞는지, 서로에게 없는 기운을 채워 주는지를 계산해서 궁합 점수와 충돌·보완 지점을 짚어 드려요. 점수는 0~100점이고, 계산 근거는 표로 전부 공개해요.</p>' +
        '<p class="fade">관계에 따라 조언이 달라져요. 연인은 연락 온도차와 화해 문장 3개, 가족은 잔소리·거리두기 기준, 직장은 보고 스타일과 일 떠넘기기 방어법까지. 상대방 정보도 서버로 가지 않아요.</p></div>' +
        '<div class="lock-cta"><button class="btn btn-main" type="button" data-need="3">3단계 · ' + won(9900) + '으로 궁합 열기</button></div>' +
      '</div>';
  }

  function compatFormHtml() {
    var o = S.compatOther || {};
    var rel = S.compatRel || 'couple';
    var gender = o.gender || '';
    var timeVal = 'unknown';
    if (o.birthTime) {
      var best = null, bestDiff = 999;
      TIME_OPTIONS.forEach(function (t) {
        if (t[0] === 'unknown') return;
        var p = t[0].split(':');
        var d = Math.abs((Number(o.birthTime.split(':')[0]) * 60 + Number(o.birthTime.split(':')[1])) - (Number(p[0]) * 60 + Number(p[1])));
        if (d < bestDiff) { bestDiff = d; best = t[0]; }
      });
      if (best) timeVal = best;
    }
    var rels = [['couple', '연인·배우자'], ['family', '가족(부모·자녀)'], ['work', '직장동료·상사']];
    return '<div class="sec-head"><h2>2인 정밀 궁합</h2><span class="tag">3단계</span><span class="hint">상대방 정보도 기기 안에서만</span></div>' +
      '<div class="card compat-form no-print">' +
        '<div class="field"><label>관계 유형 (필수)</label><div class="seg rel" role="radiogroup" aria-label="관계 유형">' +
          rels.map(function (r) {
            return '<label><input type="radio" name="relType" value="' + r[0] + '"' + (rel === r[0] ? ' checked' : '') + ' /><span>' + r[1] + '</span></label>';
          }).join('') + '</div></div>' +
        '<div class="row two" style="margin-top:10px">' +
          '<div class="field"><label for="cName">상대방 이름</label><input type="text" id="cName" maxlength="20" placeholder="궁합에 쓰일 이름" value="' + esc(o.name || '') + '" /></div>' +
          '<div class="field"><label for="cBirth">생년월일 <span class="unit">(양력 기준)</span></label><input type="date" id="cBirth" min="1900-01-01" value="' + esc(o.birth || '') + '" /></div>' +
        '</div>' +
        '<div class="row two" style="margin-top:10px">' +
          '<div class="field"><label for="cTime">태어난 시간</label><select id="cTime">' +
            TIME_OPTIONS.map(function (t) { return '<option value="' + t[0] + '"' + (timeVal === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label>성별 (필수)</label><div class="seg" role="radiogroup" aria-label="상대방 성별">' +
            '<label><input type="radio" name="cGender" value="female"' + (gender === 'female' ? ' checked' : '') + ' /><span>여성</span></label>' +
            '<label><input type="radio" name="cGender" value="male"' + (gender === 'male' ? ' checked' : '') + ' /><span>남성</span></label>' +
          '</div></div>' +
        '</div>' +
        '<div class="err" id="compatErr" role="alert" style="margin-top:8px"></div>' +
        '<button class="btn btn-main" type="button" id="compatSubmit" style="margin-top:6px">궁합 보기</button>' +
        '<div class="help" style="margin-top:8px">상대방 이름·생년월일·시간·성별은 <b>서버로 전송되지 않고</b> 이 브라우저 안에서만 계산됩니다. 저장되지 않습니다. ' +
          '<button class="linklike" type="button" data-legal="privacy">개인정보처리방침</button></div>' +
      '</div>';
  }

  function compatResultHtml() {
    var c = S.compat, o = S.compatOther;
    var who = esc(S.calc.name) + ' 님 · ' + esc(o.name) + ' 님';
    return '<div class="score-hero">' +
        '<div class="score-num">' + c.score + '<small>점</small></div>' +
        '<div><div class="who">' + who + '</div><div class="nick">' + esc(c.nickname) + '</div>' +
        '<div class="help" style="margin-top:4px">' + esc(c.band) + ' · 중심 기운 ' + esc(c.dayRel.label) + '</div></div>' +
      '</div>' +
      '<article class="report compat-report" id="compatBody"></article>';
  }

  function renderCompatSection() {
    var box = $('#compatSection');
    if (!box) return;
    if (!S.calc) { box.innerHTML = ''; return; }
    if (S.tier < 3) {
      box.innerHTML = compatLockHtml();
      $$('#compatSection [data-need]').forEach(function (b) {
        b.onclick = function () { openPay(3); };
      });
      return;
    }
    box.innerHTML = compatFormHtml() + (S.compatReport ? compatResultHtml() : '');
    var submit = $('#compatSubmit');
    if (submit) submit.onclick = submitCompat;
    $$('#compatSection [data-legal]').forEach(function (b) {
      b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
    });
    if (S.compatReport) {
      $('#compatBody').innerHTML = mdToHtml(S.compatReport.markdown);
    }
  }

  function submitCompat() {
    var err = $('#compatErr');
    err.textContent = '';
    var name = $('#cName').value.trim();
    var birth = $('#cBirth').value;
    var genderEl = $('input[name=cGender]:checked');
    var relEl = $('input[name=relType]:checked');
    var timeVal = $('#cTime').value;
    if (!name) { err.textContent = '상대방 이름을 입력해 주세요'; return; }
    if (/[<>]/.test(name)) { err.textContent = '이름에 사용할 수 없는 문자가 있습니다'; return; }
    if (!birth) { err.textContent = '상대방 생년월일을 입력해 주세요 (양력 기준)'; return; }
    if (!genderEl) { err.textContent = '상대방 성별을 선택해 주세요'; return; }
    if (!relEl) { err.textContent = '관계 유형을 선택해 주세요'; return; }
    var dp = birth.split('-').map(Number);
    var timeKnown = timeVal !== 'unknown';
    var hp = timeKnown ? timeVal.split(':').map(Number) : [null, 0];
    var btn = $('#compatSubmit');
    btn.disabled = true; btn.textContent = '두 사람 글자를 맞대어 보는 중…';
    try {
      var other = window.SajuEngine.compute({
        name: name, y: dp[0], m: dp[1], d: dp[2],
        h: timeKnown ? hp[0] : null, minute: timeKnown ? hp[1] : 0,
        gender: genderEl.value, timeKnown: timeKnown
      });
      var rel = relEl.value;
      var compat = window.SajuEngine.computeCompat(S.calc, other, rel);
      var report = window.SajuReport.buildCompatMarkdown(S.calc, other, compat, rel);
      S.compatOther = other; S.compat = compat; S.compatReport = report; S.compatRel = rel;
      renderCompatSection();
      var target = $('#compatBody');
      if (target) target.scrollIntoView({ block: 'start' });
      toast('궁합 계산이 끝났습니다 · ' + compat.score + '점');
    } catch (e2) {
      err.textContent = e2.message;
      btn.disabled = false; btn.textContent = '궁합 보기';
    }
  }

  /* ── 첫 화면 2인 궁합: 무료 맛보기 → 3단계 ─────────────── */
  function pillarCells(calc) {
    return [['year', '년'], ['month', '월'], ['day', '일'], ['hour', '시']].map(function (o) {
      var v = calc.pillars[o[0]];
      return '<div class="pl"><b class="' + (v ? '' : 'empty') + '">' + (v ? esc(v.kor) : '시간 미상') + '</b>' +
        (v ? '<s>' + esc(v.ganji) + '</s>' : '') + '<i>' + o[1] + '</i></div>';
    }).join('');
  }

  function pairCard(calc, role) {
    return '<div class="pair-card">' +
      '<div class="pc-name">' + esc(calc.name) + '<span>' + esc(role) + ' · ' + (calc.gender === 'female' ? '여' : '남') +
        ' · 만 ' + calc.ageMan + '세</span></div>' +
      '<div class="pc-meta">' + esc(fmtBirth(calc.birth)) +
        (calc.birthTime ? ' ' + esc(calc.birthTime) + ' (' + esc(timeSlotName(calc)) + ')' : ' 시간 모름') + '</div>' +
      '<div class="pillars">' + pillarCells(calc) + '</div></div>';
  }

  function elemCompareHtml(me, other) {
    var E = ['목', '화', '토', '금', '수'];
    var EN = window.SajuEngine.consts.ELEM_NAME;
    var head = '<div class="ec-row ec-head"><span></span>' +
      E.map(function (e) { return '<span>' + e + '</span>'; }).join('') + '</div>';
    var row = function (label, who, mate, cls) {
      return '<div class="ec-row ' + cls + '"><b>' + label + '</b>' + E.map(function (e) {
        var v = who.elements8[e] || 0, o = mate.elements8[e] || 0;
        var give = (v > 0 && o === 0);
        return '<em class="' + (give ? 'fill' : '') + '">' + v + '</em>';
      }).join('') + '</div>';
    };
    var notes = [];
    E.forEach(function (e) {
      var a = me.elements8[e] || 0, b = other.elements8[e] || 0;
      if (a === 0 && b >= 1) notes.push('내게 없는 <b>' + EN[e] + '</b> 기운을 상대가 ' + b + '개 갖고 있어요');
      else if (b === 0 && a >= 1) notes.push('내 <b>' + EN[e] + '</b> ' + a + '개가 상대의 빈자리를 채워요');
      else if (a === 0 && b === 0) notes.push('둘 다 <b>' + EN[e] + '</b> 기운이 0개 — 같은 자리에서 같이 지쳐요');
    });
    return '<div class="elem-cmp">' + head +
      row('나', me, other, 'me') + row('상대', other, me, 'them') + '</div>' +
      (notes.length ? '<div class="ec-note">' + notes.slice(0, 3).join(' · ') + '</div>' : '');
  }

  function compatTeaser(me, other, c) {
    var EN = window.SajuEngine.consts.ELEM_NAME;
    var lines = [];
    lines.push('중심 기운 <b>' + esc(EN[c.meEl]) + ' ↔ ' + esc(EN[c.otherEl]) + '</b> — ' + esc(c.dayRel.label));
    var cf = (c.conflicts && c.conflicts[0]) ? c.conflicts[0].title : '';
    var fl = (c.fills && c.fills[0]) ? c.fills[0].title : '';
    if (cf) lines.push('가장 먼저 부딪히는 지점: <b>' + esc(cf) + '</b>');
    else if (fl) lines.push('가장 크게 채워 주는 지점: <b>' + esc(fl) + '</b>');
    lines.push('<b>' + esc(c.band) + '</b> — ' + esc(c.bandNote));
    return '<ul class="compat-three">' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>';
  }

  function mainCompatLockHtml() {
    return '<div class="lock">' +
      '<div class="lock-head"><span class="ch">궁합</span><h3>여기부터가 정밀 궁합입니다</h3><span class="lk">잠김 · 3단계</span></div>' +
      '<div class="lock-body"><p class="teaser">무료로 본 것은 두 사람의 여덟 글자, 오행 비교, 궁합 점수, 3줄 핵심까지예요. 3단계에서 열리는 것은 <b>① 항목별 점수 근거 표</b> <b>② 부딪히는 지점·채워 주는 지점 전부</b> <b>③ 연인·가족·직장에 맞춘 대처법</b> <b>④ 바로 쓰는 문장 3개</b> <b>⑤ 사주 6장과 궁합을 한 파일로 묶은 합본 PDF</b>입니다.</p>' +
      '<p class="fade">예를 들어 연인 궁합이면 연락 온도차, 서운함이 터지는 순간, 돈과 생활 습관까지 항목을 나눠 짚고, 그 자리에서 바로 쓸 수 있는 말 세 개를 그대로 써 드립니다. 가족이면 잔소리·거리두기 기준, 직장이면 보고 스타일과 일 떠넘기기 방어법까지 나옵니다.</p></div>' +
      '<div class="lock-cta"><button class="btn btn-main" type="button" data-need="3">3단계 · ' + won(9900) + '으로 정밀 궁합 열기</button>' +
      '<div class="help" style="text-align:center">이미 패스 코드를 받았다면 같은 곳에서 코드를 넣어 바로 열 수 있어요.</div></div>' +
    '</div>';
  }

  function renderCompatExit() {
    var box = $('#compatExit');
    if (!box) return;
    var d = S.mainCompat;
    if (!d || S.mode !== 'compat') { box.hidden = true; box.innerHTML = ''; return; }
    var c = d.compat;
    var html = '<div class="sec-head"><h2>2인 궁합 결과</h2>' +
      '<span class="tag">' + (S.tier >= 3 ? '3단계 열림' : '무료 맛보기') + '</span>' +
      '<span class="hint">' + esc(REL_LABEL[d.rel] || '') + '</span></div>' +
      '<div class="card">' +
        '<div class="pair">' + pairCard(d.me, '나') + pairCard(d.other, '상대') + '</div>' +
        elemCompareHtml(d.me, d.other) +
        '<div class="score-hero">' +
          '<div class="score-num">' + c.score + '<small>점</small></div>' +
          '<div><div class="who">' + esc(d.me.name) + ' 님 · ' + esc(d.other.name) + ' 님</div>' +
          '<div class="nick">' + esc(c.nickname) + '</div>' +
          '<div class="help" style="margin-top:4px">100점 만점에 ' + c.score + '점 · 두 사람 글자만으로 계산했어요</div></div>' +
        '</div>' +
        compatTeaser(d.me, d.other, c) +
        '<div class="free-note">내 정보·상대방 정보는 <b>서버로 전송되지 않고</b> 이 브라우저 안에서만 계산했습니다. 페이지를 닫으면 남지 않습니다.</div>' +
      '</div>';
    if (S.tier >= 3) {
      html += '<article class="report compat-report" id="compatBodyMain"></article>';
      if (S.tier >= 1) {
        html += '<div class="btn-row"><button class="btn btn-ghost" type="button" id="mainOpenReport">내 사주 6장 리포트 · 합본 PDF 열기</button></div>';
      }
    } else {
      html += mainCompatLockHtml();
    }
    box.innerHTML = html;
    box.hidden = false;
    if (S.tier >= 3) {
      var body = $('#compatBodyMain');
      if (body) body.innerHTML = mdToHtml(d.full.markdown);
      var b2 = $('#mainOpenReport');
      if (b2) b2.onclick = openReport;
    } else {
      $$('#compatExit [data-need]').forEach(function (b) {
        b.onclick = function () { openPay(parseInt(b.getAttribute('data-need'), 10)); };
      });
    }
  }

  function parsePerson(name, birth, slotVal, genderVal) {
    var dp = birth.split('-').map(Number);
    var timeKnown = slotVal !== 'unknown';
    var hp = timeKnown ? slotVal.split(':').map(Number) : [0, 0];
    return {
      name: name, y: dp[0], m: dp[1], d: dp[2],
      h: timeKnown ? hp[0] : null, minute: timeKnown ? hp[1] : 0,
      gender: genderVal, timeKnown: timeKnown
    };
  }

  function submitMainCompat() {
    var err = $('#formErr');
    err.textContent = '';
    var name = $('#name').value.trim();
    var birth = $('#birthDate').value;
    var genderEl = $('#inputForm input[name=gender]:checked');
    var pName = $('#pName').value.trim();
    var pBirth = $('#pBirth').value;
    var pGenderEl = $('#compatFields input[name=pGender]:checked');
    var relEl = $('#compatFields input[name=mRel]:checked');
    var slot = $('#birthTimeSelect').value;
    var pSlot = $('#pTime').value;
    if (!name) { err.textContent = '내 이름을 입력해 주세요'; return; }
    if (/[<>]/.test(name)) { err.textContent = '이름에 사용할 수 없는 문자가 있습니다'; return; }
    if (!birth) { err.textContent = '내 생년월일을 입력해 주세요'; return; }
    if (!genderEl) { err.textContent = '내 성별을 선택해 주세요'; return; }
    if (!pName) { err.textContent = '상대방 이름을 입력해 주세요'; return; }
    if (/[<>]/.test(pName)) { err.textContent = '이름에 사용할 수 없는 문자가 있습니다'; return; }
    if (!pBirth) { err.textContent = '상대방 생년월일을 입력해 주세요 (양력 기준)'; return; }
    if (!pGenderEl) { err.textContent = '상대방 성별을 선택해 주세요'; return; }
    if (!relEl) { err.textContent = '관계 유형을 선택해 주세요'; return; }
    var btn = $('#submitBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>두 사람 글자를 맞대어 보는 중';
    try {
      var me = window.SajuEngine.compute(parsePerson(name, birth, slot, genderEl.value));
      var other = window.SajuEngine.compute(parsePerson(pName, pBirth, pSlot, pGenderEl.value));
      var rel = relEl.value;
      var compat = window.SajuEngine.computeCompat(me, other, rel);
      var full = window.SajuReport.buildCompatMarkdown(me, other, compat, rel);
      S.calc = me;
      S.summary = window.SajuEngine.freeSummary(me);
      S.reportId = window.SajuEngine.sha256Hex(me.name + '|' + me.birth + '|' +
        (me.birthTime || 'none') + '|' + me.gender).slice(0, 32);
      S.report = null;
      S.compatOther = other; S.compat = compat; S.compatReport = full; S.compatRel = rel;
      S.mainCompat = { me: me, other: other, compat: compat, full: full, rel: rel };
      renderCompatExit();
      var box = $('#compatExit');
      if (box && !box.hidden) box.scrollIntoView({ block: 'start' });
      toast('궁합 ' + compat.score + '점 · ' + REL_LABEL[rel]);
    } catch (e2) {
      err.textContent = e2.message;
    } finally {
      btn.disabled = false; btn.textContent = modeLabel();
    }
  }

  /* ── 결제·잠금 해제 모달 ──────────────────────────────── */
  function payBodyHtml(t) {
    var T = TIERS[t];
    var features = PLANS.filter(function (p) { return p.tier === t; })[0];
    return '<div class="pay-plan"><b>' + T.name + '</b><span>' + won(T.price) + '</span></div>' +
      (features ? '<ul class="pay-list">' + features.features.filter(function (f) { return f[1]; }).map(function (f) {
        return '<li><i class="ok">✓</i>' + esc(f[0]) + '</li>';
      }).join('') + '</ul>' : '') +
      '<div class="pay-note">' +
        '<b>지금은 실제 카드 결제(PG)를 열기 전입니다.</b><br />' +
        '카드 정보를 받지 않습니다. 강연장에서 안내한 <b>패스 코드</b>로 지금 바로 열 수 있습니다. ' +
        '카드 결제는 PG 심사·계약이 끝난 뒤 열립니다.' +
      '</div>' +
      '<label class="consent"><input type="checkbox" id="payAgree" />' +
        '<span><b>[필수]</b> 이용약관 및 디지털 콘텐츠 환불 규정에 동의합니다.<br />' +
        '본 상품은 결제 즉시 생성·열람되는 디지털 콘텐츠로, 열람 전에는 7일 이내 청약철회(전액 환불)가 가능하나 콘텐츠 열람·제공이 개시된 이후에는 환불이 제한됩니다(전자상거래법 제17조 제2항).</span></label>' +
      '<div class="legal-links mini">' +
        '<button type="button" data-legal="terms">이용약관</button><span>·</span>' +
        '<button type="button" data-legal="refund">환불규정</button><span>·</span>' +
        '<button type="button" data-legal="privacy">개인정보처리방침</button>' +
      '</div>' +
      '<div class="code-row"><input type="text" id="payCode" placeholder="패스 코드" autocomplete="off" maxlength="20" />' +
        '<button class="btn btn-main" type="button" id="payApply">열기</button></div>' +
      '<div class="err" id="payErr" role="alert"></div>' +
      '<button class="btn btn-ghost" type="button" id="payCard" disabled style="margin-top:8px">카드로 결제하기 (PG 오픈 준비 중)</button>' +
      '<div class="help" style="margin-top:8px">결제·환불 문의: ' + BIZ.mail + ' · 메일 주시면 AI 지니가 전화드리겠습니다 (' + BIZ.name + ' · 대표 ' + BIZ.ceo + ')</div>';
  }

  function openPay(t) {
    t = parseInt(t, 10);
    if (!(t >= 1 && t <= 3)) t = 1;
    if (t <= S.tier) { toast('이미 열려 있는 단계입니다'); return; }
    S.payTarget = t;
    $('#payTitle').textContent = TIERS[t].name + ' 열기';
    $('#payBody').innerHTML = payBodyHtml(t);
    $('#payModal').classList.add('on');
    $$('#payBody [data-legal]').forEach(function (b) {
      b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
    });
    $('#payApply').onclick = applyCode;
    $('#payCode').onkeydown = function (e) { if (e.key === 'Enter') applyCode(); };
    setTimeout(function () { var c = $('#payCode'); if (c) c.focus(); }, 120);
  }
  function closePay() { $('#payModal').classList.remove('on'); }

  function applyCode() {
    var err = $('#payErr');
    err.textContent = '';
    var agree = $('#payAgree');
    if (!agree.checked) { err.innerHTML = '이용약관 및 환불 규정에 <b>동의</b>해야 열 수 있습니다.'; return; }
    var raw = ($('#payCode').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!raw) { err.textContent = '패스 코드를 입력해 주세요'; return; }
    var got = PASSCODES[raw];
    if (!got) { err.textContent = '코드가 맞지 않습니다. 강연장에서 안내한 코드를 다시 확인해 주세요.'; return; }
    var target = Math.max(got, S.payTarget);
    applyTier(target);
    closePay();
    toast(TIERS[target].label + '가 열렸습니다. 잠긴 장이 바로 풀립니다.');
  }

  function applyTier(t) {
    S.tier = t;
    ls(TIER_KEY, String(t));
    updateCta();
    if (!$('#screenPreview').hidden) renderPlans();
    if (!$('#screenReport').hidden && S.report) renderReport(S.report);
    renderCompatExit();
  }

  /* ── 약관·정책 모달 ───────────────────────────────────── */
  var LEGAL = {};
  LEGAL.terms = function () {
    return '<h4>제1조 (목적)</h4><p>이 약관은 ' + BIZ.name + '(이하 “회사”)가 제공하는 디지털 콘텐츠 「천기누설 사주명리학」(이하 “콘텐츠”)의 이용 조건과 절차, 회사와 이용자의 권리·의무를 정합니다.</p>' +
      '<h4>제2조 (콘텐츠의 내용과 가격)</h4><ul>' +
      '<li>무료 — 사주 여덟 글자, 오행 분포, 6가지 직설 요약 (0원)</li>' +
      '<li>1단계 · 핵심 리포트 — 1장·2장·6장 (2,900원)</li>' +
      '<li>2단계 · 풀 리포트 + PDF — 1~6장 전체와 PDF 저장 (5,900원)</li>' +
      '<li>3단계 · 맥스 풀패키지 — 2단계 전체, 2인 정밀 궁합, 합본 PDF (9,900원)</li></ul>' +
      '<p>표시 가격은 부가가치세를 포함한 금액입니다.</p>' +
      '<h4>제3조 (이용 방법)</h4><p>콘텐츠는 웹브라우저에서 QR 코드나 주소로 접속해 이용합니다. 결제 또는 패스 코드 입력 후 해당 단계가 그 브라우저에 열립니다.</p>' +
      '<h4>제4조 (결제)</h4><p>현재 카드 결제(PG)는 오픈 준비 중이며 회사는 카드 정보를 수집하지 않습니다. 오픈 전에는 강연장에서 안내한 패스 코드로 단계를 열 수 있습니다.</p>' +
      '<h4>제5조 (청약철회 및 환불)</h4><p>본 콘텐츠는 결제 즉시 생성·열람되는 디지털 콘텐츠입니다. 콘텐츠를 열람하기 전에는 결제일로부터 7일 이내에 청약철회(전액 환불)가 가능하며, 콘텐츠의 열람·제공이 개시된 이후에는 청약철회가 제한됩니다(전자상거래법 제17조 제2항). 콘텐츠에 하자가 있거나 제공되지 않은 경우에는 전액 환불합니다. 세부 사항은 환불규정에 따릅니다.</p>' +
      '<h4>제6조 (콘텐츠의 성격과 한계)</h4><p>전통 명리학에 기반한 자기이해·엔터테인먼트용 콘텐츠입니다. 의료·투자·법률 판단의 근거가 아니며, 계산은 코드가, 해석 문장은 생성형 AI가 계산값을 근거로 작성합니다. 콘텐츠를 근거로 한 이용자의 결정과 그 결과에 대한 책임은 이용자에게 있습니다.</p>' +
      '<h4>제7조 (금지 행위)</h4><p>콘텐츠를 복제·배포·재판매하거나 타인에게 유료로 전달하는 행위를 금지합니다.</p>' +
      '<h4>제8조 (개인정보)</h4><p>개인정보의 처리에 관하여는 개인정보처리방침을 따릅니다.</p>' +
      '<h4>제9조 (분쟁 해결)</h4><p>회사와 이용자 사이의 분쟁은 대한민국 법령에 따르며, 관계 법령이 정한 절차에 따라 해결합니다.</p>' +
      '<h4>사업자 정보</h4><p>상호 ' + BIZ.name + ' · 대표자 ' + BIZ.ceo + ' · 사업자등록번호 ' + BIZ.num + ' · 사업장 소재지 ' + BIZ.addr + ' · 통신판매업신고번호 ' + BIZ.reportNo + ' · ' + MAIL_GUIDE + '</p>' +
      '<p>시행일: 2026년 11월 30일</p>';
  };
  LEGAL.privacy = function () {
    return '<h4>1. 서버로 보내지 않는 정보</h4>' +
      '<p>이름, 생년월일, 태어난 시간, 성별(내 정보와 <b>궁합 상대방 정보</b> 포함)은 <b>서버로 전송되거나 저장되지 않습니다.</b> 모두 이용자의 브라우저 안에서 즉시 계산에만 쓰이고, 페이지를 닫으면 남지 않습니다. 회사가 이 정보를 보관하지 않으므로 열람·정정·삭제를 요청할 대상 자체가 없습니다.</p>' +
      '<h4>2. 브라우저에만 저장되는 정보</h4><p>이용 단계(잠금 해제 상태)와 후기 작성 여부를 기억하기 위해 브라우저의 로컬 저장소(localStorage)에 값이 저장됩니다. 서버로 전송되지 않으며, 브라우저 저장소를 지우면 함께 삭제됩니다.</p>' +
      '<h4>3. 수집하는 정보 (후기를 남길 때만)</h4><ul>' +
      '<li>수집 항목: 이름, 구매 의향, 한 줄 평</li>' +
      '<li>수집 목적: 다음 판 개선 및 서비스 품질 확인</li>' +
      '<li>보유·파기: 수집일로부터 1년 또는 삭제 요청 시 즉시 파기</li>' +
      '<li>동의 거부권: 동의하지 않을 수 있으며, 이 경우 후기 등록만 제한되고 콘텐츠 이용에는 영향이 없습니다</li>' +
      '<li>처리 위탁: Google LLC의 Firebase Realtime Database에 저장됩니다. 전송 과정에서 해당 서비스의 접속 기록(IP 등)이 생성될 수 있습니다</li></ul>' +
      '<h4>4. 만 14세 미만 아동</h4><p>만 14세 미만 아동의 개인정보는 수집하지 않습니다. 후기 작성은 만 14세 이상만 해 주세요.</p>' +
      '<h4>5. 이용자의 권리</h4><p>후기로 제공한 정보의 열람·정정·삭제를 고객문의(' + BIZ.mail + ')로 요청할 수 있으며, 요청 시 지체 없이 처리합니다.</p>' +
      '<h4>6. 개인정보 보호 책임자</h4><p>' + BIZ.ceo + ' · ' + BIZ.mail + ' (메일 주시면 AI 지니가 전화드리겠습니다)</p>' +
      '<h4>7. 고지의 의무</h4><p>이 방침이 바뀌면 이 페이지에 게시합니다.</p>' +
      '<p>시행일: 2026년 11월 30일</p>';
  };
  LEGAL.refund = function () {
    return '<h4>디지털 콘텐츠 청약철회 안내</h4>' +
      '<p>본 상품은 <b>결제 즉시 생성·열람되는 디지털 콘텐츠</b>입니다. 콘텐츠를 열람하기 전에는 결제일로부터 <b>7일 이내</b>에 청약철회(전액 환불)가 가능합니다. 콘텐츠의 열람·제공이 개시된 이후에는 청약철회가 제한됩니다(전자상거래법 제17조 제2항).</p>' +
      '<h4>전액 환불되는 경우</h4><ul>' +
      '<li>결제 후 콘텐츠를 열람하지 않은 상태에서 7일 이내에 요청한 경우</li>' +
      '<li>콘텐츠에 하자가 있거나 결제한 단계가 열리지 않은 경우</li>' +
      '<li>회사가 콘텐츠를 제공하지 못한 경우</li></ul>' +
      '<h4>환불이 제한되는 경우</h4><ul><li>잠긴 장을 열람한 이후 — 생성과 제공이 완료된 디지털 콘텐츠이기 때문입니다</li></ul>' +
      '<h4>신청 방법과 처리 기간</h4>' +
      '<p>고객문의 ' + BIZ.mail + '로 이름·결제일·결제 수단을 알려 주세요. 확인 후 <b>3영업일 이내</b>에 처리합니다. 카드 결제 오픈 전에는 강연장에서 무상으로 안내한 패스 코드로 열린 단계가 대상이며, 이 경우 결제가 없으므로 환불 대상이 아닙니다.</p>' +
      '<p>사업자 정보: ' + BIZ.name + ' · 대표 ' + BIZ.ceo + ' · 사업자등록번호 ' + BIZ.num + ' · ' + BIZ.addr + ' · 고객문의 ' + BIZ.mail + '</p>';
  };
  var LEGAL_TITLE = { terms: '이용약관', privacy: '개인정보처리방침', refund: '환불규정' };

  function openLegal(kind) {
    var fn = LEGAL[kind];
    if (!fn) return;
    $('#legalTitle').textContent = LEGAL_TITLE[kind];
    $('#legalBody').innerHTML = fn();
    $('#legalModal').classList.add('on');
    $('#legalBody').scrollTop = 0;
  }
  function closeLegal() { $('#legalModal').classList.remove('on'); }

  /* ── 후기 (동의 기반, 최소 수집) ───────────────────────── */
  function feedbackText(payload) {
    return '[천기누설 사주명리학 후기]\n' +
      '이름: ' + payload.name + '\n' +
      '구매의향: ' + (payload.wouldBuy ? '살 것 같아요' : '지금은 안 살 것 같아요') + '\n' +
      '한 줄 평: ' + (payload.comment || '(없음)') + '\n' +
      '소진 유형: ' + payload.burnout + ' · 리포트 ' + payload.chars + '자 · ' + payload.when;
  }

  function renderFeedback(rep) {
    var box = $('#fbSection');
    if (S.fbDone) { box.innerHTML = fbThanksHtml(S.fbCount); return; }
    var key = 'saju_beta_fb_' + S.reportId;
    if (ls(key)) { S.fbDone = true; box.innerHTML = fbThanksHtml(null); return; }

    box.innerHTML =
      '<div class="sec-head"><h2>이 리포트 어땠나요</h2><span class="tag">1분</span></div>' +
      '<div class="card fb">' +
        '<div class="help" style="margin:0">다음 판단에만 씁니다. 솔직하게 알려 주세요.</div>' +
        '<div class="seg" role="radiogroup" aria-label="구매 의향">' +
          '<label><input type="radio" name="wouldBuy" value="1" checked /><span>유료여도 살 것 같아요</span></label>' +
          '<label><input type="radio" name="wouldBuy" value="0" /><span>지금은 안 살 것 같아요</span></label>' +
        '</div>' +
        '<textarea id="fbComment" maxlength="500" placeholder="한 줄 평 (예: 4장 스위치 2가 정확했습니다 / 5장 문장이 너무 일반적이었습니다)"></textarea>' +
        '<label class="consent"><input type="checkbox" id="fbAgree" />' +
          '<span><b>[필수]</b> 개인정보 수집·이용에 동의합니다. <b>수집 항목</b> 이름·구매의향·한 줄 평 / <b>목적</b> 다음 판 개선 / <b>보유·파기</b> 수집일로부터 1년 또는 삭제 요청 시 즉시 / <b>동의 거부권</b> 동의하지 않으면 후기를 남길 수 없습니다.</span></label>' +
        '<div class="err" id="fbErr"></div>' +
        '<button class="btn btn-main" id="fbSubmit" type="button">후기 보내기</button>' +
        '<div class="help">저장되는 것은 <b>이름 · 구매의향 · 한 줄 평</b>뿐입니다. 리포트 본문과 생년월일은 저장하지 않습니다. ' +
          '<button class="linklike" type="button" data-legal="privacy">개인정보처리방침</button></div>' +
      '</div>';

    $('#fbSubmit').onclick = submitFeedback;
    $$('#fbSection [data-legal]').forEach(function (b) {
      b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
    });
  }

  function fbThanksHtml(count) {
    var n = (count == null) ? '' : ' 지금까지 <b>' + count + '명</b>이 응답해 주셨습니다.';
    return '<div class="thanks">후기를 남겨 주셔서 고맙습니다.' + n + '<br />남겨 주신 한 줄은 다음 판에 반영됩니다.</div>';
  }

  function submitFeedback() {
    var err = $('#fbErr');
    err.textContent = '';
    if (!$('#fbAgree').checked) {
      err.innerHTML = '개인정보 수집·이용에 <b>동의</b>해야 후기를 보낼 수 있습니다. 동의하지 않으셔도 콘텐츠 이용에는 영향이 없습니다.';
      return;
    }
    var btn = $('#fbSubmit');
    var payload = {
      name: S.calc.name,
      wouldBuy: $('input[name=wouldBuy]:checked').value === '1',
      comment: $('#fbComment').value.trim(),
      burnout: S.calc.signature.burnoutType.join('·'),
      chars: S.report ? S.report.total_chars : 0,
      when: new Date().toLocaleString('ko-KR'),
      reportId: S.reportId,
      ts: Date.now()
    };
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>보내는 중';

    sendFeedback(payload).then(function (count) {
      ls('saju_beta_fb_' + S.reportId, '1');
      S.fbDone = true;
      S.fbCount = count;
      $('#fbSection').innerHTML = fbThanksHtml(count);
    }).catch(function (err2) {
      $('#fbErr').innerHTML = '전송에 실패했습니다(' + esc(err2.message) + '). 아래 <b>후기 복사</b>로 보내 주셔도 됩니다.';
      btn.disabled = false;
      btn.textContent = '다시 보내기';
      var row = document.createElement('div');
      row.className = 'btn-row';
      row.innerHTML = '<button class="btn btn-ghost" type="button" id="fbCopy">후기 복사</button>' +
        '<a class="btn btn-quiet" href="sms:?&body=' + encodeURIComponent(feedbackText(payload)) + '">문자로 보내기</a>';
      err.parentNode.insertBefore(row, err.nextSibling);
      $('#fbCopy').onclick = function () {
        copyText(feedbackText(payload)).then(function () { toast('후기를 복사했습니다'); },
          function () { toast('복사가 막혔습니다'); });
      };
    });
  }

  /* ── Firebase RTDB ────────────────────────────────────── */
  var FB_CONFIG = {
    apiKey: 'AIzaSyATHgKSeMI0Xmw1sC01FuQXbnXeS9zkTYA',
    authDomain: 'jy-run-100m.firebaseapp.com',
    databaseURL: 'https://jy-run-100m-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'jy-run-100m',
    storageBucket: 'jy-run-100m.firebasestorage.app',
    messagingSenderId: '977342156141',
    appId: '1:977342156141:web:f9842fcc67a819ce621e64'
  };
  var FB_PATH = 'rooms/saju_beta/feedback';
  var db = null;

  function initFB() {
    if (typeof firebase === 'undefined' || !firebase.initializeApp) return null;
    if (db) return db;
    try {
      if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(FB_CONFIG);
      db = firebase.database();
    } catch (e) { db = null; }
    return db;
  }
  function uid() {
    var u = ls('saju_beta_uid');
    if (!u) {
      u = 'u' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      ls('saju_beta_uid', u);
    }
    return String(u);
  }
  function sendFeedback(p) {
    return new Promise(function (resolve, reject) {
      var database = initFB();
      if (!database) { reject(new Error('연결 없음')); return; }
      var timer = setTimeout(function () { reject(new Error('응답 없음')); }, 8000);
      database.ref(FB_PATH + '/' + uid()).set({
        name: p.name,
        wouldBuy: p.wouldBuy ? 1 : 0,
        comment: p.comment,
        burnout: p.burnout,
        chars: p.chars,
        reportId: p.reportId,
        ts: p.ts
      }).then(function () {
        clearTimeout(timer);
        database.ref(FB_PATH).once('value').then(function (snap) {
          var v = snap.val() || {};
          resolve(Object.keys(v).length);
        }, function () { resolve(null); });
      }, function (err) {
        clearTimeout(timer);
        reject(new Error(err && err.code ? err.code : 'network'));
      });
    });
  }

  /* ── 관리자 ───────────────────────────────────────────── */
  function showAdmin() {
    show('admin');
    $('#topPill').textContent = 'ADMIN';
    $('#adminTier').innerHTML = '현재 이 브라우저의 이용 단계: <b>' + TIERS[S.tier].name + '</b>. ' +
      '패스 코드로 열린 상태는 이 브라우저에만 저장됩니다.';
    loadAdmin();
  }
  function loadAdmin() {
    $('#adminState').textContent = '불러오는 중…';
    $('#adminStats').innerHTML = '';
    $('#adminList').innerHTML = '';
    var database = initFB();
    if (!database) {
      $('#adminState').textContent = 'Firebase에 연결하지 못했습니다. 네트워크를 확인해 주세요.';
      return;
    }
    database.ref(FB_PATH).once('value').then(function (snap) {
      renderAdmin(snap.val() || {});
    }, function (err) {
      $('#adminState').textContent = '불러오지 못했습니다: ' + (err && err.message ? err.message : 'error');
    });
  }
  function renderAdmin(data) {
    var rows = Object.keys(data).map(function (k) { return Object.assign({ key: k }, data[k]); });
    rows.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    var total = rows.length;
    var yes = rows.filter(function (r) { return Number(r.wouldBuy) === 1; }).length;
    var rate = total ? Math.round(yes / total * 100) : 0;
    $('#adminState').innerHTML = total ? ('총 <b>' + total + '</b>건 · 최근 ' + (rows[0].ts ? new Date(rows[0].ts).toLocaleString('ko-KR') : '-')) : '아직 후기가 없습니다.';
    $('#adminStats').innerHTML =
      '<div class="stat"><b>' + total + '</b><span>응답</span></div>' +
      '<div class="stat"><b>' + yes + '</b><span>유료여도 산다</span></div>' +
      '<div class="stat"><b>' + (total - yes) + '</b><span>지금은 안 산다</span></div>' +
      '<div class="stat"><b>' + rate + '%</b><span>구매 의향</span></div>';
    $('#adminList').innerHTML = rows.map(function (r) {
      var when = r.ts ? new Date(r.ts).toLocaleString('ko-KR') : '';
      return '<div class="card fb-item">' +
        '<div class="fb-top"><b>' + esc(r.name || '(이름 없음)') + '</b>' +
        '<span class="vote ' + (Number(r.wouldBuy) === 1 ? 'yes' : 'no') + '">' +
        (Number(r.wouldBuy) === 1 ? '유료여도 산다' : '지금은 안 산다') + '</span></div>' +
        '<div class="fb-comment">' + (r.comment ? esc(r.comment) : '<span style="color:var(--muted)">(한 줄 평 없음)</span>') + '</div>' +
        '<div class="fb-meta">' + esc(r.burnout || '') + (r.chars ? ' · ' + Number(r.chars).toLocaleString('ko-KR') + '자' : '') + ' · ' + esc(when) + '</div></div>';
    }).join('');
    S.adminRows = rows;
  }

  /* ── 입력 ─────────────────────────────────────────────── */
  function selectedTimeSlot() {
    var v = ($('#birthTimeSelect') || {}).value || 'unknown';
    if (v === 'unknown') return null;
    var p = v.split(':');
    return { h: Number(p[0]), minute: Number(p[1]) };
  }

  /* ── PDF 저장 ─────────────────────────────────────────── */
  function savePdf() {
    if (!S.report) { toast('리포트를 먼저 열어 주세요'); return; }
    if (S.tier < 2) { openPay(2); return; }
    if (S.tier >= 3 && !S.compatReport) {
      toast('궁합을 한 번 계산해야 궁합까지 함께 저장됩니다. 지금은 사주 6장만 인쇄됩니다.');
    } else {
      toast('인쇄 화면에서 대상(프린터)을 ‘PDF로 저장’으로 고르면 파일로 저장됩니다.');
    }
    setTimeout(function () {
      try { window.print(); } catch (e) { toast('이 브라우저에서는 인쇄 창을 열 수 없습니다'); }
    }, 600);
  }

  function run(input) {
    var calc = window.SajuEngine.compute(input);
    var summary = window.SajuEngine.freeSummary(calc);
    S.calc = calc;
    S.summary = summary;
    S.reportId = window.SajuEngine.sha256Hex(calc.name + '|' + calc.birth + '|' +
      (calc.birthTime || 'none') + '|' + calc.gender).slice(0, 32);
    S.report = null;
    S.compatOther = null; S.compat = null; S.compatReport = null;
    S.fbDone = false;
    renderPreview(calc, summary);
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  $('#inputForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (S.mode === 'compat') { submitMainCompat(); return; }
    var err = $('#formErr'); err.textContent = '';
    var name = $('#name').value.trim();
    var birthDate = $('#birthDate').value;
    var slot = selectedTimeSlot();
    var timeKnown = !!slot;
    if (!name) { err.textContent = '이름을 입력해 주세요'; return; }
    if (name.length > 20) { err.textContent = '이름은 20자 이내로 입력해 주세요'; return; }
    if (/[<>]/.test(name)) { err.textContent = '이름에 사용할 수 없는 문자가 있습니다'; return; }
    if (!birthDate) { err.textContent = '생년월일을 입력해 주세요'; return; }
    var genderEl = $('input[name=gender]:checked');
    if (!genderEl) { err.textContent = '성별을 선택해 주세요 (운이 흐르는 방향이 달라집니다)'; return; }
    var dparts = birthDate.split('-').map(Number);
    var btn = $('#submitBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>사주를 계산하고 있습니다';
    try {
      run({
        name: name, y: dparts[0], m: dparts[1], d: dparts[2],
        h: timeKnown ? slot.h : null, minute: timeKnown ? slot.minute : 0,
        gender: genderEl.value,
        timeKnown: timeKnown
      });
    } catch (e2) {
      err.textContent = e2.message;
    } finally {
      btn.disabled = false; btn.textContent = modeLabel();
    }
  });

  $('#modeTabs').addEventListener('click', function (e) {
    var t = e.target.closest('[data-mode]');
    if (t) setMode(t.getAttribute('data-mode'));
  });

  $('#openFull').addEventListener('click', openReport);
  $('#stickyOpen').addEventListener('click', openReport);
  $('#payClose').addEventListener('click', closePay);
  $('#legalClose').addEventListener('click', closeLegal);
  $('#payModal').addEventListener('click', function (e) { if (e.target === $('#payModal')) closePay(); });
  $('#legalModal').addEventListener('click', function (e) { if (e.target === $('#legalModal')) closeLegal(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closePay(); closeLegal(); }
  });
  $$('[data-legal]').forEach(function (b) {
    if (b.closest('#legalFoot')) b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
  });
  $('#adminReload').addEventListener('click', loadAdmin);
  $('#adminCopy').addEventListener('click', function () {
    var rows = S.adminRows || [];
    var text = rows.map(function (r) {
      return (r.name || '') + ' · ' + (Number(r.wouldBuy) === 1 ? '산다' : '안 산다') + ' · ' + (r.comment || '');
    }).join('\n');
    copyText(text || '(후기 없음)').then(function () { toast('목록을 복사했습니다'); }, function () { toast('복사가 막혔습니다'); });
  });
  $('#tierReset').addEventListener('click', function () {
    S.tier = 0; ls(TIER_KEY, '0');
    S.compatOther = null; S.compat = null; S.compatReport = null;
    updateCta();
    $('#adminTier').innerHTML = '이용 단계를 <b>무료</b>로 되돌렸습니다.';
    toast('이용 단계를 초기화했습니다');
  });

  /* ── 시작 ─────────────────────────────────────────────── */
  (function boot() {
    var qs = new URLSearchParams(location.search);
    S.tier = loadTier();
    if (qs.get('admin') === '1') { showAdmin(); return; }
    show('input');
    updateCta();
    setMode('me');
    var iso = todayISO();
    $('#birthDate').max = iso;
    var pB = $('#pBirth');
    if (pB) pB.max = iso;
    $$('[data-legal]').forEach(function (b) {
      b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
    });
  })();
})();
