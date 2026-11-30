/* app.js — 천기누설 사주명리학 무료 체험판 (정적·서버리스)
 * 계산·해설은 saju-*.js 에서 브라우저 안에서 끝난다. 서버로 보내는 것은 후기뿐.
 */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var PRODUCT = '천기누설 사주명리학';
  var S = { calc: null, summary: null, report: null, reportId: null, fb: null, answered: false };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2800);
  }
  function fmtBirth(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    return p[0] + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일';
  }
  var TIME_SLOTS = [
    ['00:45', '자시'], ['02:30', '축시'], ['04:30', '인시'], ['06:30', '묘시'],
    ['08:30', '진시'], ['10:30', '사시'], ['12:30', '오시'], ['14:30', '미시'],
    ['16:30', '신시'], ['18:30', '유시'], ['20:30', '술시'], ['22:30', '해시'], ['23:45', '야자시']
  ];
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
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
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
    } catch (e) { return null; }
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
    if (mode === 'input' || mode === 'admin') window.scrollTo(0, 0);
  }

  /* ── 명식 카드 ────────────────────────────────────────── */
  function renderPerson(calc) {
    var pl = calc.pillars || {};
    var order = [['year', '년'], ['month', '월'], ['day', '일'], ['hour', '시']];
    var cells = order.map(function (o) {
      var v = pl[o[0]];
      return '<div class="pl"><b class="' + (v ? '' : 'empty') + '">' + (v ? esc(v.ganji) : '시간 미상') + '</b><i>' + o[1] + '</i></div>';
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
      '10년 운 ' + calc.daeun.current.ganji + ' ' + calc.daeun.current.startAge + '~' + calc.daeun.current.endAge + '세',
      '생일 숫자 ' + calc.numerology.lifePath,
      '지치는 방식 ' + calc.signature.burnoutType.join(' · ')
    ].map(function (t) { return '<span class="tag-s">' + esc(t) + '</span>'; }).join('');

    $('#personCard').innerHTML =
      '<div class="person-head">' +
        '<div class="person-name">' + esc(calc.name) + '<span>' + (calc.gender === 'female' ? '여' : '남') + ' · 만 ' + calc.ageMan + '세</span></div>' +
        '<div class="badge">' + (calc.timeKnown ? '계산 확정 (4주)' : '출생시간 미상 · 3주') + '</div>' +
      '</div>' +
      '<div class="person-meta">' + esc(fmtBirth(calc.birth)) + (calc.birthTime ? ' ' + esc(calc.birthTime) + ' (' + esc(timeSlotName(calc)) + ')' : ' 시간 모름') + ' · ' +
        esc(order.map(function (o) { return pl[o[0]] ? pl[o[0]].ganji : '—'; }).join(' / ')) + '</div>' +
      '<div class="pillars">' + cells + '</div>' +
      '<div class="tags">' + tags + '</div>' +
      (calc.engine.zishi && calc.engine.zishi.applied
        ? '<div class="help" style="margin-top:9px">※ 밤 11시 30분이 넘어 태어나서 <b>날짜를 다음 날로 넘겨</b> 계산했습니다. 이 규칙은 리포트 첫머리에도 적혀 있습니다.</div>'
        : '');
  }

  /* ── 무료 요약 화면 ───────────────────────────────────── */
  function renderPreview(calc, summary) {
    renderPerson(calc);
    $('#summaryList').innerHTML = summary.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    $('#stickySub').textContent = '6장 · 약 3만 4천 자 · 무료';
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
          if (btn) { btn.disabled = false; btn.textContent = '체험판 전체 리포트 열기'; }
        }
      }, 30);
      return;
    }
    renderReport(S.report);
  }

  function renderReport(rep) {
    var calc = S.calc;
    var meta = [];
    meta.push('<span class="chip"><b>' + esc(calc.name) + '</b> 님 · 만 ' + calc.ageMan + '세</span>');
    meta.push('<span class="chip">' + esc(fmtBirth(calc.birth)) + (calc.birthTime ? ' ' + esc(calc.birthTime) : '') + '</span>');
    meta.push('<span class="chip">' + rep.total_chars.toLocaleString('ko-KR') + '자</span>');
    meta.push('<span class="chip" style="border-color:rgba(125,220,174,.4);color:#a7e9c9">무료 체험판</span>');
    meta.push('<button class="chip chip-btn" id="savePdf" type="button">📄 PDF로 저장</button>');
    meta.push('<button class="chip chip-btn" id="copyReport" type="button">텍스트 복사</button>');
    $('#reportMeta').innerHTML = meta.join('');

    $('#chapterNav').innerHTML = rep.chapters.map(function (c) {
      return '<a href="#ch' + c.no + '">' + c.no + '장</a>';
    }).join('');

    $('#reportBody').innerHTML = mdToHtml(rep.markdown);
    renderFeedback(rep);

    var pdfBtn = $('#savePdf');
    if (pdfBtn) pdfBtn.addEventListener('click', savePdf);
    $('#copyReport').addEventListener('click', function () {
      copyText(rep.markdown).then(function () { toast('리포트 전체를 복사했습니다'); },
        function () { toast('복사가 막혔습니다. 길게 눌러 선택해 주세요'); });
    });

    show('report');
    $('#reportBody').scrollIntoView({ block: 'start' });
    $('#reportFoot').innerHTML = PRODUCT + ' · 재미와 자기이해를 위한 콘텐츠이며, 의료·투자·법률 판단의 근거가 아닙니다.<br />© 강연 크리에이터 · 정진영 · ' + new Date().toLocaleDateString('ko-KR');
  }

  /* ── 후기 ─────────────────────────────────────────────── */
  function feedbackText(payload) {
    return '[천기누설 사주명리학 체험판 후기]\n' +
      '이름: ' + payload.name + '\n' +
      '구매의향: ' + (payload.wouldBuy ? '3,600원이면 살 것 같아요' : '지금은 안 살 것 같아요') + '\n' +
      '한 줄 평: ' + (payload.comment || '(없음)') + '\n' +
      (payload.contact ? '연락처: ' + payload.contact + '\n' : '') +
      '소진 유형: ' + payload.burnout + ' · 리포트 ' + payload.chars + '자 · ' + payload.when;
  }

  function renderFeedback(rep) {
    var box = $('#fbSection');
    if (S.fbDone) { box.innerHTML = fbThanksHtml(S.fbCount); return; }
    var key = 'saju_beta_fb_' + S.reportId;
    if (ls(key)) { S.fbDone = true; box.innerHTML = fbThanksHtml(null); return; }

    box.innerHTML =
      '<div class="sec-head"><h2>체험판 후기</h2><span class="tag">1분</span></div>' +
      '<div class="card fb">' +
        '<div class="help" style="margin:0">체험판입니다. 이 리포트가 <b>3,600원</b>짜리로 나온다면 살 것 같은지, 솔직하게 알려 주세요. 다음 판단에만 씁니다.</div>' +
        '<div class="seg" role="radiogroup" aria-label="구매 의향">' +
          '<label><input type="radio" name="wouldBuy" value="1" checked /><span>3,600원이면 살 것 같아요</span></label>' +
          '<label><input type="radio" name="wouldBuy" value="0" /><span>지금은 안 살 것 같아요</span></label>' +
        '</div>' +
        '<textarea id="fbComment" maxlength="500" placeholder="한 줄 평 (예: 4장 스위치 2가 정확했습니다 / 5장 문장이 너무 일반적이었습니다)"></textarea>' +
        '<input type="text" id="fbContact" maxlength="60" placeholder="연락처 (선택 · 남겨 주시면 다음 소식 드립니다)" />' +
        '<div class="err" id="fbErr"></div>' +
        '<button class="btn btn-main" id="fbSubmit" type="button">후기 보내기</button>' +
        '<div class="help">저장되는 것은 <b>이름 · 구매의향 · 한 줄 평 · (선택) 연락처</b>뿐입니다. 리포트 본문과 생년월일은 저장하지 않습니다.</div>' +
      '</div>';

    $('#fbSubmit').addEventListener('click', submitFeedback);
  }

  function fbThanksHtml(count) {
    var n = (count == null) ? '' : ' 지금까지 <b>' + count + '명</b>이 응답해 주셨습니다.';
    return '<div class="thanks">후기를 남겨 주셔서 고맙습니다.' + n + '<br />남겨 주신 한 줄은 다음 판에 반영됩니다.</div>';
  }

  function submitFeedback() {
    var btn = $('#fbSubmit');
    var payload = {
      name: S.calc.name,
      wouldBuy: $('input[name=wouldBuy]:checked').value === '1',
      comment: $('#fbComment').value.trim(),
      contact: $('#fbContact').value.trim(),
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
    }).catch(function (err) {
      $('#fbErr').innerHTML = '전송에 실패했습니다(' + esc(err.message) + '). 아래 <b>후기 복사</b>로 보내 주셔도 됩니다.';
      btn.disabled = false;
      btn.textContent = '다시 보내기';
      var row = document.createElement('div');
      row.className = 'btn-row';
      row.innerHTML = '<button class="btn btn-ghost" type="button" id="fbCopy">후기 복사</button>' +
        '<a class="btn btn-quiet" href="sms:?&body=' + encodeURIComponent(feedbackText(payload)) + '">문자로 보내기</a>';
      $('#fbErr').parentNode.insertBefore(row, $('#fbErr').nextSibling);
      $('#fbCopy').addEventListener('click', function () {
        copyText(feedbackText(payload)).then(function () { toast('후기를 복사했습니다'); },
          function () { toast('복사가 막혔습니다'); });
      });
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
    return u;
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
        contact: p.contact,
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
      '<div class="stat"><b>' + yes + '</b><span>3,600원이면 산다</span></div>' +
      '<div class="stat"><b>' + (total - yes) + '</b><span>지금은 안 산다</span></div>' +
      '<div class="stat"><b>' + rate + '%</b><span>구매 의향</span></div>';
    $('#adminList').innerHTML = rows.map(function (r) {
      var when = r.ts ? new Date(r.ts).toLocaleString('ko-KR') : '';
      return '<div class="card fb-item">' +
        '<div class="fb-top"><b>' + esc(r.name || '(이름 없음)') + '</b>' +
        '<span class="vote ' + (Number(r.wouldBuy) === 1 ? 'yes' : 'no') + '">' +
        (Number(r.wouldBuy) === 1 ? '3,600원이면 산다' : '지금은 안 산다') + '</span></div>' +
        '<div class="fb-comment">' + (r.comment ? esc(r.comment) : '<span style="color:var(--muted)">(한 줄 평 없음)</span>') + '</div>' +
        '<div class="fb-meta">' + esc(r.burnout || '') + (r.chars ? ' · ' + Number(r.chars).toLocaleString('ko-KR') + '자' : '') + ' · ' + esc(when) +
        (r.contact ? ' · <details class="inline"><summary>연락처</summary>' + esc(r.contact) + '</details>' : '') +
        '</div></div>';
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
    toast('열리는 인쇄 화면에서 대상(프린터)을 ‘PDF로 저장’으로 고르면 파일로 저장됩니다.');
    setTimeout(function () {
      try { window.print(); } catch (e) { toast('이 브라우저에서는 인쇄 창을 열 수 없습니다'); }
    }, 450);
  }

  function run(input) {
    var calc = window.SajuEngine.compute(input);
    var summary = window.SajuEngine.freeSummary(calc);
    S.calc = calc;
    S.summary = summary;
    S.reportId = window.SajuEngine.sha256Hex(calc.name + '|' + calc.birth + '|' +
      (calc.birthTime || 'none') + '|' + calc.gender).slice(0, 32);
    S.report = null;
    S.fbDone = false;
    renderPreview(calc, summary);
  }

  $('#inputForm').addEventListener('submit', function (e) {
    e.preventDefault();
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
      btn.disabled = false; btn.textContent = '무료 6줄 요약 보기';
    }
  });

  $('#openFull').addEventListener('click', openReport);
  $('#stickyOpen').addEventListener('click', openReport);
  var bottomPdf = $('#savePdfBottom');
  if (bottomPdf) bottomPdf.addEventListener('click', savePdf);
  $('#adminReload').addEventListener('click', loadAdmin);
  $('#adminCopy').addEventListener('click', function () {
    var rows = S.adminRows || [];
    var text = rows.map(function (r) {
      return (r.name || '') + ' · ' + (Number(r.wouldBuy) === 1 ? '산다' : '안 산다') + ' · ' + (r.comment || '') +
        (r.contact ? ' · ' + r.contact : '');
    }).join('\n');
    copyText(text || '(후기 없음)').then(function () { toast('목록을 복사했습니다'); }, function () { toast('복사가 막혔습니다'); });
  });

  /* ── 시작 ─────────────────────────────────────────────── */
  (function boot() {
    var qs = new URLSearchParams(location.search);
    if (qs.get('admin') === '1') { showAdmin(); return; }
    show('input');
    var today = new Date();
    var iso = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
    $('#birthDate').max = iso;
  })();
})();
