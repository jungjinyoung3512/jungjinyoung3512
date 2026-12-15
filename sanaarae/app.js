/* =========================================================
   산아래 홈페이지 스크립트
   - 모바일 메뉴 / 차림표 탭 / 복사 토스트 / 예약 폼
   - 외부 라이브러리 없음
   ========================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     예약 접수 설정
     endpoint 를 비워 두면 "전화 예약 안내" 모드로 동작합니다.
     서버(예: Cloudflare Worker)를 붙일 때 주소만 넣으면
     아래 폼이 그 주소로 예약 내용을 POST 합니다.
     ※ 예약 알림 발송에 쓰는 서버 쪽 설정(발신번호·API 키·수신 설정)은
        이 파일(공개)에 넣지 않고 서버 쪽 비밀값(환경변수)으로만 보관합니다.
        매장 전화·사장님 휴대폰 번호는 홈페이지에 안내용으로 표시합니다.
  --------------------------------------------------------- */
  var RESERVATION = {
    endpoint: '',
    timeoutMs: 12000
  };

  var STORE_TEL = '063-242-0108';
  var STORE_MOBILE = '010-5227-7520';

  /* ---------------- 모바일 메뉴 ---------------- */
  var burger = document.getElementById('burger');
  var mobileNav = document.getElementById('mobile-nav');

  if (burger && mobileNav) {
    burger.addEventListener('click', function () {
      var open = mobileNav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    mobileNav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        mobileNav.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------------- 차림표 탭 ---------------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.menu-panel'));

  function selectTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) {
      p.hidden = p.id !== tab.getAttribute('aria-controls');
    });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (next) { e.preventDefault(); next.focus(); selectTab(next); }
    });
  });

  /* ---------------- 복사 + 토스트 ---------------- */
  var toast = document.getElementById('toast');
  var toastMsg = document.getElementById('toast-msg');
  var toastTimer = null;

  function showToast(msg) {
    if (!toast) return;
    toastMsg.textContent = msg || '복사되었습니다';
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 2600);
  }

  function copyText(text, msg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); showToast(msg); }
      catch (err) { showToast('복사하지 못했습니다. 직접 선택해 주세요.'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { showToast(msg); }, fallback);
    } else {
      fallback();
    }
  }

  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      copyText(btn.getAttribute('data-copy'), btn.getAttribute('data-copy-msg') || '복사되었습니다');
    });
  });

  /* ---------------- 예약 폼 ---------------- */
  var form = document.getElementById('reserve-form');
  if (!form) return;

  var dateEl = document.getElementById('r-date');
  var timeEl = document.getElementById('r-time');
  var statusEl = document.getElementById('reserve-status');
  var submitEl = document.getElementById('reserve-submit');

  // 시간 선택지: 10:00 ~ 18:30 (30분 간격) — 영업 10:00~21:00, 라스트오더 19:00 기준으로 30분 전까지
  (function buildTimes() {
    var opts = ['<option value="">선택해 주세요</option>'];
    for (var m = 10 * 60; m <= 18 * 60 + 30; m += 30) {
      var h = Math.floor(m / 60), mi = m % 60;
      var label = (h < 10 ? '0' + h : h) + ':' + (mi < 10 ? '0' + mi : mi);
      opts.push('<option value="' + label + '">' + label + '</option>');
    }
    timeEl.innerHTML = opts.join('');
  })();

  // 오늘 이전 날짜는 선택 불가
  (function setMinDate() {
    var d = new Date();
    var iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    dateEl.min = iso;
  })();

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function weekdayKo(dateStr) {
    var p = dateStr.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  }

  function cleanPhone(v) {
    return (v || '').replace(/[^0-9]/g, '');
  }

  function showStatus(kind, html) {
    statusEl.className = 'form-status show ' + kind;
    statusEl.innerHTML = html;
    statusEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function buildSummary(d) {
    return [
      '방문 날짜 : ' + d.date + ' (' + weekdayKo(d.date) + ') ' + d.time,
      '인원 : ' + d.people,
      '메뉴 : ' + (d.menu || '미정 (상담)'),
      '성함 : ' + d.name,
      '연락처 : ' + d.phone,
      d.memo ? '요청 : ' + d.memo : ''
    ].filter(Boolean).join('\n');
  }

  // 수요일(정기 휴무) 선택 시 안내
  dateEl.addEventListener('change', function () {
    if (!dateEl.value) return;
    if (weekdayKo(dateEl.value) === '수') {
      showStatus('warn', '<strong>매주 수요일은 정기 휴무일입니다.</strong><br>다른 날짜를 선택해 주세요. 급하시면 매장(' + STORE_TEL + ')이나 휴대폰(' + STORE_MOBILE + ')으로 문의해 주세요.');
    } else if (statusEl.classList.contains('warn')) {
      statusEl.className = 'form-status';
      statusEl.innerHTML = '';
    }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var data = {
      date: dateEl.value,
      time: timeEl.value,
      people: document.getElementById('r-people').value,
      menu: document.getElementById('r-menu').value,
      name: document.getElementById('r-name').value.trim(),
      phone: document.getElementById('r-phone').value.trim(),
      memo: document.getElementById('r-memo').value.trim()
    };

    if (!data.date) return showStatus('warn', '방문 날짜를 선택해 주세요.');
    if (weekdayKo(data.date) === '수') return showStatus('warn', '<strong>매주 수요일은 정기 휴무일입니다.</strong><br>다른 날짜를 선택해 주세요.');
    if (!data.time) return showStatus('warn', '방문 시간을 선택해 주세요.');
    if (!data.people) return showStatus('warn', '인원을 선택해 주세요.');
    if (data.name.length < 2) return showStatus('warn', '성함을 입력해 주세요.');
    if (cleanPhone(data.phone).length < 9) return showStatus('warn', '연락처를 정확히 입력해 주세요. (예: 010-0000-0000)');

    var summary = buildSummary(data);

    // 아직 서버(문자 발송)가 연결되지 않은 경우: 전화 예약 안내
    if (!RESERVATION.endpoint) {
      showStatus('ok',
        '<strong>예약 내용을 확인해 주세요.</strong><br>' +
        '아래 내용을 매장에 알려 주시면 바로 확인해 드립니다. 전화가 가장 빠릅니다.' +
        '<div class="summary">' + summary.replace(/</g, '&lt;') + '</div>' +
        '<div class="status-actions">' +
          '<a class="btn btn-small solid" href="tel:' + STORE_TEL + '">' + STORE_TEL + '</a>' +
          '<a class="btn btn-small solid" href="tel:' + STORE_MOBILE + '">' + STORE_MOBILE + '</a>' +
          '<button type="button" class="btn btn-small" id="copy-summary">예약 내용 복사</button>' +
        '</div>' +
        '<p class="form-note" style="margin-top:10px">온라인 접수(문자 알림)는 준비 중입니다. 준비되면 이 화면에서 바로 신청하실 수 있습니다.</p>'
      );
      var cp = document.getElementById('copy-summary');
      if (cp) cp.addEventListener('click', function () { copyText(summary, '예약 내용이 복사되었습니다'); });
      return;
    }

    // 서버 연결 모드
    submitEl.disabled = true;
    var label = submitEl.textContent;
    submitEl.textContent = '보내는 중…';

    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, RESERVATION.timeoutMs);

    fetch(RESERVATION.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shop: 'sanaarae',
        date: data.date,
        time: data.time,
        people: data.people,
        menu: data.menu,
        name: data.name,
        phone: data.phone,
        memo: data.memo,
        page: location.href,
        sentAt: new Date().toISOString()
      }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json().catch(function () { return {}; });
    }).then(function () {
      showStatus('ok',
        '<strong>예약 신청이 접수되었습니다.</strong><br>매장에서 확인한 뒤 남겨 주신 번호로 연락드립니다.' +
        '<div class="summary">' + summary.replace(/</g, '&lt;') + '</div>' +
        '<p class="form-note" style="margin-top:10px">확인이 늦어지면 ' + STORE_TEL + ' · ' + STORE_MOBILE + '로 전화 주세요.</p>'
      );
      form.reset();
    }).catch(function (err) {
      clearTimeout(timer);
      showStatus('warn',
        '<strong>지금은 온라인 접수가 어렵습니다.</strong><br>번거롭지만 ' + STORE_TEL + ' 또는 ' + STORE_MOBILE + '로 전화해 주시면 바로 예약해 드립니다.' +
        '<div class="summary">' + summary.replace(/</g, '&lt;') + '</div>' +
        '<div class="status-actions">' +
          '<a class="btn btn-small solid" href="tel:' + STORE_TEL + '">' + STORE_TEL + '</a>' +
          '<a class="btn btn-small solid" href="tel:' + STORE_MOBILE + '">' + STORE_MOBILE + '</a>' +
          '<button type="button" class="btn btn-small" id="copy-summary2">예약 내용 복사</button>' +
        '</div>'
      );
      var c2 = document.getElementById('copy-summary2');
      if (c2) c2.addEventListener('click', function () { copyText(summary, '예약 내용이 복사되었습니다'); });
      console.warn('[sanaarae] 예약 전송 실패:', err && err.message);
    }).then(function () {
      submitEl.disabled = false;
      submitEl.textContent = label;
    });
  });

  /* ---------------- 섹션 내비 현재 위치 표시 ---------------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
  if ('IntersectionObserver' in window && navLinks.length) {
    var map = {};
    navLinks.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var link = map[en.target.id];
        if (!link) return;
        if (en.isIntersecting) {
          navLinks.forEach(function (a) { a.classList.remove('is-current'); });
          link.classList.add('is-current');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['story', 'gallery', 'menu', 'reserve', 'reviews', 'location'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }
})();
