/* app.js — 천기누설 사주명리학
 * 3단계 유료 구조(5,900 / 9,900 / 12,900원) + 2인 정밀 궁합 + PDF.
 * 정적 웹앱: 계산은 전부 이 브라우저 안에서 끝난다.
 * 다른 서비스로 나가는 것은 유료 맞춤 해석(AI) 생성 요청뿐이고, 그마저 계산 결과만 보낸다.
 */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var PRODUCT = '천기누설 사주명리학';
  /* 건당 잠금 해제 저장소.
   * p: {<사람키>: 1|2}   내 사주 1·2단계 (사람 1명 = 1건)
   * c: {<궁합키>: 1}     2인 궁합 3단계 (2인 조합 1건)
   * k: {<사람키>: n}     3단계를 먼저 사고 상대를 나중에 정했을 때 남은 궁합 이용권
   */
  var STORE_KEY = 'saju_unlock_v2';
  /* 선착순 30명 무료 전체 체험 */
  var FREE_PASS_KEY = 'saju_free_pass_v1';
  var FREE_MAX = 30;
  /* 선착순 30명 무료 체험 수동 마감 (2026-12-02 진영님 지시).
   * 이미 참여한 브라우저(S.freePass)는 그대로 열리고, 새 참여만 막는다.
   * 다시 열려면 이 값을 false로 바꿔 배포하면 된다. */
  var FREE30_MANUAL_CLOSED = true;
  var FB_FREE30 = 'rooms/saju_beta/free30';
  /* ui_test 전용 갈고리 — 실제 배포본에서는 undefined 라 Firebase를 그대로 쓴다 */
  var FREE30_MOCK = (typeof window !== 'undefined' && window.__SAJU_FREE30_MOCK__) || null;

  /* ── 베타 무료 체험판 전체 오픈 스위치 (2026-12-03 진영님 지시) ──────────
   * true  : 접속하는 모든 사람에게 결제·선착순·패스 코드 없이
   *         사주 1~6장 전체·보통맛/매운맛·2인 정밀 궁합·PDF를 전부 열어 준다.
   * false : 정식 유료·결제 모드. 위 선착순 30명 기록과 요금제(PLANS)·결제창(PASSCODES)이
   *         그대로 살아나므로, 유료 전환은 이 값만 false로 바꿔 배포하면 된다.
   */
  var BETA_FREE_TRIAL = true;
  /* 체험판은 '계좌이체 계좌가 채워지는 순간' 자동으로 끝난다(bankReady → paidMode).
     계좌도 없이 체험판만 끄면 손님은 무료로 보던 걸 잃고 살 수도 없기 때문이다. */
  function betaTrial() { return BETA_FREE_TRIAL === true && !paidMode() && !(S && S.payPreview); }
  var BETA_LINE = '🎁 무료 체험판 전체 오픈 중 — 지금은 사주 6장 · 2인 궁합 · PDF까지 결제 없이 전부 이용하실 수 있어요';

  /* ── 무료만 오픈 · 유료 잠금 (2026-12-07 진영님 지시) ────────────────────
   * "사주 무료만 풀어놓고 다른 건 막아줘"
   * true  : 무료 영역(여덟 글자 · 6가지 요약 · 건강 핵심)만 열고, 유료 1~3단계(5,900/9,900/12,900원)는
   *         카드 결제(PG) 오픈 전이라 잠근다. 일반 클릭·결제창으로는 절대 열리지 않는다.
   *         강연장 패스 코드(JJ5900·JJ9900·JJ12900)는 결제창 안에서만 수동으로 열 수 있다.
   * false : 카드 결제(PG) 오픈. 이 값만 false로 바꿔 배포하면 결제창이 실제로 열린다.
   */
  var CARD_PAY_OPEN = true;   /* 2026-12-21 실운영 이지페이(KICC) 채널 연동 — 카드 결제 오픈 */
  function payOpen() { return CARD_PAY_OPEN === true; }
  var FREE_ONLY_LINE = '지금은 무료 요약만 열려 있어요 · 카드 결제(PG) 오픈 준비 중이에요';
  var PAY_SOON_NOTE = '카드 결제(PG)는 지금 심사·준비 중이라 아직 열지 않았어요. 정식 오픈 때 이 단계가 열리고, 그때까지는 강연장에서 받은 패스 코드로만 볼 수 있어요.';

  /* ── 포트원 V2 카드 결제 (2026-12-08 진영님 지시) ───────────────────────
   * PG 심사(이지페이·KICC) 담당자가 결제 페이지에서 [카드로 결제하기]를 눌러
   * 테스트 결제창이 뜨는 것을 확인할 수 있게 실제 결제창을 띄운다.
   *
   *   PAY_STORE_ID / PAY_CHANNEL_KEY : 포트원 관리자콘솔 스마일브라더 상점의
   *                                    이지페이(KICC) '테스트' 채널(공용 테스트 MID T0009331).
   *   KICC_TEST_PAY : 심사용 테스트 결제 단계. true 인 동안에는
   *                   - 카드 버튼이 열려 테스트 결제창이 실제로 뜨고
   *                   - 테스트 결제가 끝나도 유료 잠금은 절대 풀지 않는다(안내만).
   *   CARD_PAY_OPEN=true(정식 오픈) 이 되면 서버 검증(verify-payment)을 거친 결제만
   *   grantTier()로 연다. 그때는 KICC_TEST_PAY 를 false 로 바꿔 배포한다.
   */
  var PAY_STORE_ID = 'store-1884eb8a-c506-4d95-af9c-c3e742cbd981';
  var PAY_CHANNEL_KEY = 'channel-key-24d6cfdf-43c8-4691-a8c9-8e8078984475';
  var PAY_VERIFY_URL = 'https://saju-payment.saju-jungjinyoung.workers.dev/verify-payment';
  var KICC_TEST_PAY = false;
  var PAY_TEST_DONE_MSG = '테스트 결제가 확인되었습니다. 정식 결제 오픈 후 이용 가능합니다.';
  function testPayMode() { return !payOpen() && KICC_TEST_PAY === true; }
  function cardPayEnabled() { return payOpen() || KICC_TEST_PAY === true; }

  /* ── 계좌이체(무통장) 결제 — 2026-12-11 진영님 지시 ──────────────────────
   * 카드(PG) 심사가 끝나기 전까지 돈을 받는 유일한 길이다. 흐름은 반자동이다.
   *   ① 손님: 결제창에서 계좌·금액 확인 → 입금자명을 신청 이름과 똑같이 → 입금
   *   ② 손님: 카카오톡(또는 문자·메일)으로 "입금했어요 · 이름" 한 줄
   *   ③ 진영님: 카카오뱅크 입금 알림 확인 → 지니에게 한마디
   *   ④ 지니: 아래 명령으로 일회용 이용권 코드를 만들어 카카오톡으로 전달
   *        python3 work/saju-bank/gen_code.py --tier 2 --name '홍길동'
   *   ⑤ 손님: 받은 링크를 열면 그 사주 1건이 열린다(코드 붙여넣기도 가능).
   * 자동 입금 확인은 없다(카톡·카카오뱅크 연동 없음).
   *
   * ★ 아래 세 값만 채우면 그 순간 무료 체험판이 끝나고 계좌이체 판매가 열린다
   *   (bankReady → paidMode → betaTrial 자동 종료). 계좌번호를 추측해 넣지 말 것.
   */
  var BANK_TRANSFER_OPEN = true;              /* 계좌이체 경로 스위치 */
  var BANK = {
    bank: '신한은행',
    number: '110-378-485990',                  /* 사업자 통장 */
    holder: '정진영',                          /* 진영님 확정(2026-12-11) */
    when: '늦어질 수 있어요 — 밤 10시 이후·새벽 입금은 다음 날 오전에 보내 드립니다. 입금 확인 중이면 조금만 기다려 주세요.'
  };
  function bankPayEnabled() { return BANK_TRANSFER_OPEN === true; }
  /* 계좌 3값이 다 채워지기 전에는 절대 유료로 넘어가지 않는다(무료 체험판 유지).
     TODO·빈 값·자리표시 문구가 하나라도 남아 있으면 false. */
  function bankReady() {
    if (!bankPayEnabled()) return false;
    var name = String(BANK.bank || '').trim();
    var num = String(BANK.number || '').replace(/\s/g, '');
    var holder = String(BANK.holder || '').trim();
    if (!name || !num || !holder) return false;
    if (/TODO|진영님|계좌번호|예금주/i.test(name + num + holder)) return false;
    if (!/^[0-9-]{8,20}$/.test(num)) return false;   /* 숫자·하이픈만 */
    if (holder.length < 2) return false;
    return true;
  }
  /* 돈을 받을 수 있는 결제 경로가 하나라도 열렸는가 — 화면 잠금·문구가 이걸 본다 */
  function paidMode() { return payOpen() || bankReady(); }

  var TIERS = {
    0: { key: 0, name: '무료', label: '무료', price: 0, chapters: [], pdf: false, compat: false },
    1: { key: 1, name: '1단계 · 핵심 리포트', label: '1단계', price: 5900, chapters: [1, 2, 3, 4], pdf: true, compat: false },
    2: { key: 2, name: '2단계 · 풀 리포트 + PDF', label: '2단계', price: 9900, chapters: [1, 2, 3, 4, 5, 6], pdf: true, compat: false },
    3: { key: 3, name: '3단계 · 맥스 풀패키지', label: '3단계', price: 12900, chapters: [1, 2, 3, 4, 5, 6], pdf: true, compat: true }
  };

  /* ── 주간 사주 메일 CTA(?tier=...) 진입 (2026-12-06 진영님 지시) ───────────
   * 주간 메일 끝의 ...?tier=9900&utm_source=weekly_mail 링크로 들어온 사람은
   * 입력 화면 맨 위에서 'A4 28장 · 15,000자 심층 대운 리포트(9,900원)' 안내를 본다.
   * 정식 유료 모드(BETA_FREE_TRIAL = false)에서는 결과를 계산한 직후
   * 그 단계 결제창이 바로 열린다. 무료 체험판 기간에는 결제창을 열지 않고 안내만 띄운다.
   */
  var ENTRY_TIER_BY_CODE = { '1': 1, '2': 2, '3': 3, '5900': 1, '9900': 2, '12900': 3 };
  function parseEntryTier(qs) {
    if (!qs || !qs.get) return 0;
    var code = String(qs.get('tier') || '').replace(/[^0-9]/g, '');
    var t = ENTRY_TIER_BY_CODE[code];
    return (t >= 1 && t <= 3) ? t : 0;
  }
  function entryTierName(t) {
    return (t === 2) ? 'A4 28장 · 15,000자 심층 대운 리포트' : TIERS[t].name;
  }

  /* 강연장·테스트용 패스 코드 — 화면에는 절대 노출하지 않는다 */
  var PASSCODES = { 'JJ5900': 1, 'JJ9900': 2, 'JJ12900': 3 };

  /* ── 유료 맞춤 해석(AI) — 2026-12-07 ─────────────────────────
   * 무료 요약·무료 체험판에서는 절대 호출하지 않는다.
   * 패스 코드로 유료 단계가 열린 사주에만, 그 사주의 계산값을 보내
   * 장마다 '이 사주만의 맞춤 해석' 블록을 받아 기존 본문 위에 얹는다.
   */
  var AI_API_URL = 'https://saju-payment.saju-jungjinyoung.workers.dev/api/saju-ai-report';
  var AI_CACHE_PREFIX = 'saju_ai_v1:';
  var AI_CACHE_MS = 1000 * 60 * 60 * 24 * 30;
  var AI = { key: '', chapters: {}, busy: false, failed: false, applying: false };
  var AI_COMPAT_PREFIX = 'saju_ai_compat_v1:';
  var AIC = { key: '', busy: false, failed: false };

  var PLANS = [
    {
      tier: 1, name: '핵심 리포트', price: 5900,
      desc: '1~4장 + PDF 저장',
      features: [
        ['1장 바탕 — 나는 어떤 사람인가', true],
        ['2장 일과 돈 — 버는 경로·새는 구멍', true],
        ['3장 사람 — 곁에 둘 사람, 거리둘 사람', true],
        ['4장 지치는 방식 — 꺼지는 스위치 3개', true],
        ['PDF로 저장하기', true],
        ['5·6장 (말투·10년 운·삼재)', false],
        ['2인 정밀 궁합', false]
      ]
    },
    {
      tier: 2, name: '풀 리포트 + PDF', price: 9900, reco: true,
      desc: '6장 전체 + PDF 저장',
      features: [
        ['1~6장 전체 (약 3만 5천 자)', true],
        ['5장 말투 — 오늘 쓰는 문장 5개', true],
        ['6장 10년 운·삼재·행동 미션', true],
        ['PDF로 저장하기 (A4 약 18쪽)', true],
        ['2인 정밀 궁합', false]
      ]
    },
    {
      tier: 3, name: '맥스 풀패키지', price: 12900,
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
    mopt: '제 2026-서울중랑-0639 호',
    addr: '서울특별시 중랑구 동일로129길 35, 2층 215-212호',
    mail: 'smile_brother@naver.com'
  };
  var TEL_CTA = '<span class="tel-cta">AI 지니가 전화드리겠습니다</span>';   /* 문의 → 전화 안내 강조(파랑) */
  var MAIL_GUIDE = '고객문의 ' + BIZ.mail + ' · 메일 주시면 ' + TEL_CTA;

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
    tier: 0, payTarget: 1, payPair: null, mode: 'me',
    compatOther: null, compat: null, compatReport: null, compatRel: 'couple',
    mainCompat: null, freePass: false, tone: 'normal',
    fb: null, answered: false, adminRows: null,
    entryTier: 0, entryTierDone: false, payPreview: false, bankDemo: false
  };

  var REL_LABEL = { couple: '연인·배우자', family: '가족', work: '직장동료' };

  /* ── 생년월일 입력: 양력 / 음력(평달·윤달) + 연·월·일 세 칸 ───────────
   * 아이폰에서 <input type="date">가 '111111-월-일'로 깨지고, 음력을 넣을 길이 없던 문제를 없앴다.
   * 달력 위젯을 쓰지 않고 해·달·날 세 칸 선택으로 받고, 음력은 saju-lunar.js 의
   * 한국천문연구원 기준 만세력 표로 양력으로 바꾼 뒤 엔진에 넘긴다.
   */
  var LU = window.SajuLunar;
  var THIS_YEAR = new Date().getFullYear();
  var BIRTH = {
    me: { cal: 'solar', y: '', m: '', d: '' },
    other: { cal: 'solar', y: '', m: '', d: '' },
    cother: { cal: 'solar', y: '', m: '', d: '' }
  };
  var CAL_LABEL = { solar: '양력', lunar: '음력', lunarLeap: '음력 윤달' };

  function pad2(n) { return (Number(n) < 10 ? '0' : '') + Number(n); }

  function birthHtml(key, labelHtml) {
    var st = BIRTH[key];
    var years = '<option value="">해</option>';
    for (var y = THIS_YEAR; y >= 1900; y--) {
      years += '<option value="' + y + '"' + (String(st.y) === String(y) ? ' selected' : '') + '>' + y + '</option>';
    }
    var months = '<option value="">달</option>';
    for (var m = 1; m <= 12; m++) {
      months += '<option value="' + m + '"' + (String(st.m) === String(m) ? ' selected' : '') + '>' + m + '</option>';
    }
    return '<div class="field birth-field" data-birth="' + key + '">' +
      '<label>' + labelHtml + '</label>' +
      '<div class="seg cal" role="radiogroup" aria-label="양력·음력 선택">' +
        [['solar', '양력'], ['lunar', '음력'], ['lunarLeap', '음력 윤달']].map(function (c) {
          return '<label><input type="radio" name="cal_' + key + '" value="' + c[0] + '"' +
            (st.cal === c[0] ? ' checked' : '') + ' /><span>' + c[1] + '</span></label>';
        }).join('') +
      '</div>' +
      '<div class="ymd">' +
        '<select data-b="y" aria-label="태어난 해">' + years + '</select>' +
        '<select data-b="m" aria-label="태어난 달">' + months + '</select>' +
        '<select data-b="d" aria-label="태어난 날">' + dayOptions(key) + '</select>' +
      '</div>' +
      '<div class="help birth-help" data-b="help"></div>' +
    '</div>';
  }

  /* 그 해·달의 마지막 날 (모르면 31) */
  function maxDayOf(key) {
    var st = BIRTH[key];
    var y = Number(st.y), m = Number(st.m);
    if (!y || !m) return 31;
    if (st.cal === 'solar') return LU.solarDim(y, m);
    if (st.cal === 'lunarLeap' && !LU.hasLeap(y, m)) return LU.lunarDim(y, m, false);
    return LU.lunarDim(y, m, st.cal === 'lunarLeap');
  }
  function dayOptions(key) {
    var st = BIRTH[key];
    var max = maxDayOf(key);
    var out = '<option value="">일</option>';
    for (var d = 1; d <= max; d++) {
      out += '<option value="' + d + '"' + (String(st.d) === String(d) ? ' selected' : '') + '>' + d + '</option>';
    }
    return out;
  }

  function birthValue(key) {
    var st = BIRTH[key];
    if (!st.y || !st.m || !st.d) {
      return { ok: false, msg: '생년월일을 골라 주세요 (해·달·일)' };
    }
    var y = Number(st.y), m = Number(st.m), d = Number(st.d);
    var today = todayISO();
    if (st.cal === 'solar') {
      var dim = LU.solarDim(y, m);
      if (d > dim) return { ok: false, msg: y + '년 ' + m + '월은 ' + dim + '일까지예요.' };
      var s = y + '-' + pad2(m) + '-' + pad2(d);
      if (s > today) return { ok: false, msg: '오늘 뒤의 날짜는 넣을 수 없어요.' };
      var lu = LU.solarToLunar(y, m, d);
      return {
        ok: true, solar: s, cal: 'solar', y: y, m: m, d: d, lunar: lu,
        lunarText: lu ? ('음력 ' + lu.y + '.' + pad2(lu.m) + '.' + pad2(lu.d) + (lu.leap ? ' 윤달' : '')) : '',
        label: LU.solarText({ y: y, m: m, d: d }) + (lu ? ' (' + LU.lunarText(lu) + ')' : ''),
        short: LU.solarText({ y: y, m: m, d: d }) + (lu ? ' · ' + LU.lunarText(lu) : '')
      };
    }
    var leap = st.cal === 'lunarLeap';
    var conv = LU.lunarToSolar(y, m, d, leap);
    if (conv.error) return { ok: false, msg: conv.error };
    var s2 = conv.y + '-' + pad2(conv.m) + '-' + pad2(conv.d);
    if (s2 > today) return { ok: false, msg: '오늘 뒤의 날짜는 넣을 수 없어요.' };
    var lunarObj = { y: y, m: m, d: d, leap: leap };
    return {
      ok: true, solar: s2, cal: st.cal, y: conv.y, m: conv.m, d: conv.d, lunar: lunarObj,
      lunarText: '음력 ' + lunarObj.y + '.' + pad2(lunarObj.m) + '.' + pad2(lunarObj.d) + (lunarObj.leap ? ' 윤달' : ''),
      label: LU.solarText({ y: conv.y, m: conv.m, d: conv.d }) + ' (' + LU.lunarText(lunarObj) + ')',
      short: LU.solarText({ y: conv.y, m: conv.m, d: conv.d }) + ' · ' + LU.lunarText(lunarObj)
    };
  }

  function syncBirth(key, el) {
    el = el || $('[data-birth="' + key + '"]');
    if (!el) return;
    var st = BIRTH[key];
    var dSel = $('select[data-b="d"]', el);
    var max = maxDayOf(key);
    if (st.d && Number(st.d) > max) st.d = '';
    if (dSel) {
      dSel.innerHTML = dayOptions(key);
      dSel.value = st.d ? String(st.d) : '';
    }
    var help = $('[data-b="help"]', el);
    if (!help) return;
    help.className = 'help birth-help';
    if (!st.y || !st.m || !st.d) {
      help.textContent = st.cal === 'solar'
        ? '태어난 날 그대로 고르면 됩니다.'
        : '음력 날짜를 고르면 만세력으로 양력으로 바꿔 계산합니다.';
      return;
    }
    var v = birthValue(key);
    if (!v.ok) { help.className = 'help birth-help err'; help.textContent = v.msg; return; }
    help.className = 'help birth-help ok';
    help.innerHTML = (st.cal === 'solar' ? '이 날로 봅니다 · ' : '음력을 양력으로 바꿨습니다 · ') + '<b>' + esc(v.short) + '</b>';
  }

  function mountBirth(key, root) {
    var el = $('[data-birth="' + key + '"]', root || document);
    if (!el) return;
    $$('input[name="cal_' + key + '"]', el).forEach(function (r) {
      r.onchange = function () { BIRTH[key].cal = r.value; syncBirth(key, el); };
    });
    $$('select[data-b]', el).forEach(function (s) {
      s.onchange = function () {
        BIRTH[key][s.getAttribute('data-b')] = s.value;
        syncBirth(key, el);
      };
    });
    syncBirth(key, el);
  }

  function renderBirthSlots() {
    var meSlot = $('#birthSlotMe');
    if (meSlot) { meSlot.outerHTML = '<div id="birthSlotMe">' + birthHtml('me', '<b class="me-b">내 </b>생년월일') + '</div>'; }
    var oSlot = $('#birthSlotOther');
    if (oSlot) { oSlot.outerHTML = '<div id="birthSlotOther">' + birthHtml('other', '상대방 생년월일') + '</div>'; }
    mountBirth('me');
    mountBirth('other');
  }

  function calLabel(cal) { return CAL_LABEL[cal] || '양력'; }

  /* ── 설명 스타일(보통 / 매운맛) ─────────────────────────── */
  var TONE_KEY = 'saju_tone_v1';
  function readTone() { var t = ls(TONE_KEY); return t === 'spicy' ? 'spicy' : 'normal'; }
  function setTone(t, opts) {
    S.tone = t === 'spicy' ? 'spicy' : 'normal';
    ls(TONE_KEY, S.tone);
    $$('input[name=tone]').forEach(function (r) { r.checked = (r.value === S.tone); });
    var help = $('#toneHelp');
    if (help) help.innerHTML = S.tone === 'spicy'
      ? '<b class="tone-hot">매운맛 할매</b> — 돌려 말하지 않습니다. 돈이 새는 습관·피할 사람·고집 때문에 망가지는 지점을 바로 말합니다.'
      : '<b>평범 할매</b> 따뜻하고 자세한 설명 · <b>매운맛 할매</b> 돌려 말하지 않는 직설 풀이(팩폭이 불편하면 평범 할매로 보세요)';
    renderToneBar();
    if (opts && opts.rerender && S.calc) retone();
  }
  function renderToneBar() {
    var box = $('#toneBarPreview');
    if (!box) return;
    /* 한 번 결과가 나오면 그 결과는 고른 맛으로만 연다. 다른 맛은 처음부터 다시 조회해야 한다. */
    var locked = !!S.calc;
    box.innerHTML = '<b>설명 스타일</b><div class="seg tone' + (locked ? ' locked' : '') + '">' +
      [['normal', '평범 할매'], ['spicy', '매운맛 할매 🔥']].map(function (t) {
        var on = S.tone === t[0];
        return '<label' + (locked && !on ? ' class="is-locked" title="선택한 버전으로만 열람돼요"' : '') + '>' +
          '<input type="radio" name="tonePreview" value="' + t[0] + '"' +
          (on ? ' checked' : '') + (locked && !on ? ' disabled' : '') + ' />' +
          '<span>' + t[1] + (locked && !on ? ' 🔒' : '') + '</span></label>';
      }).join('') + '</div>' +
      (locked
        ? '<div class="help tone-lock-note">이 리포트는 <b>' + (S.tone === 'spicy' ? '매운맛 할매' : '평범 할매') + '</b>으로 열렸어요. 선택한 버전으로만 열람돼요. 다른 맛을 보려면 처음부터 다시 입력해 주세요. <button type="button" class="linklike" id="toneNewLookup">새로 조회</button></div>'
        : '');
    if (locked) {
      var nb = $('#toneNewLookup');
      if (nb) nb.onclick = function () {
        S.calc = null; S.summary = null; S.report = null;
        S.compatOther = null; S.compat = null; S.compatReport = null;
        renderToneBar();
        show('input');
        toast('설명 스타일을 다시 고르고 조회해 주세요');
      };
      return;
    }
    $$('input[name=tonePreview]', box).forEach(function (r) {
      r.onchange = function () { setTone(r.value, { rerender: true }); };
    });
  }
  function toneSummary(calc) {
    if (!calc) return [];
    var list;
    if (S.tone === 'spicy' && window.SajuTone) list = window.SajuTone.freeSummary(calc);
    else if (window.SajuTone && window.SajuTone.warmSummary) list = window.SajuTone.warmSummary(calc);
    else list = window.SajuEngine.freeSummary(calc);
    /* 무료 체험판 기간에는 마지막 요약의 '결제 단계 안내' 훅을 무료 안내로 바꾼다.
       (요금제 문구 자체는 saju-tone.js 에 그대로 보존 — BETA_FREE_TRIAL=false 면 원래 문구가 나온다) */
    if (betaTrial()) {
      list = list.map(function (item) {
        if (typeof item !== 'string' || item.indexOf('무료로 보는 건 여기까지') < 0) return item;
        var at = item.indexOf('→ ');
        return (at >= 0 ? item.slice(0, at) : item) +
          '→ 1~6장 전체, 두 사람을 맞대는 2인 정밀 궁합, PDF 저장까지 지금은 무료 체험판이라 결제 없이 바로 열려요.';
      });
    }
    return list;
  }
  /* 말투만 바꿔 다시 그린다(계산값은 그대로) */
  function retone() {
    if (!S.calc) return;
    S.summary = toneSummary(S.calc);
    S.report = null;
    if (!$('#screenPreview').hidden) {
      $('#summaryList').innerHTML = S.summary.map(summaryItemHtml).join('');
      renderHealthCard(S.calc);
      renderSumBridge();
    }
    if (!$('#screenReport').hidden && $('#screenReport')) { openReport(); }
  }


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

  /* ── 인앱 브라우저 감지 ───────────────────────────────────
   * 카카오톡 인앱 브라우저는 blob: 파일 내려받기를 막는다. 그래서 jsPDF의 doc.save()를 부르면
   * 아무것도 저장되지 않고 "지원하지 않는 파일 형식입니다"만 뜨고 끝난다(2026-12-04 제보).
   * 카톡은 확실히 잡고, 인스타·페이스북·네이버 앱 안 브라우저도 같은 방식으로 안내한다.
   */
  function inAppKind() {
    var ua = navigator.userAgent || '';
    if (/KAKAOTALK/i.test(ua)) return 'kakao';
    if (/Instagram|FBAN|FBAV/i.test(ua)) return 'sns';
    if (/NAVER\(inapp/i.test(ua)) return 'naver';
    return '';
  }
  function isKakaoInApp() { return inAppKind() === 'kakao'; }
  function isIosDevice() { return /iPhone|iPad|iPod/i.test(navigator.userAgent || ''); }
  function isAndroidDevice() { return /Android/i.test(navigator.userAgent || ''); }
  function fmtBirth(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    return p[0] + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일';
  }
  /* 결과·리포트에 같이 쓰는 생년월일 한 줄: 양력과 음력을 함께 적는다 */
  function birthLine(calc) {
    if (!calc) return '';
    if (calc.birthLine) return calc.birthLine;
    var lu = null;
    try { lu = window.SajuLunar ? window.SajuLunar.solarToLunar(Number(calc.birth.slice(0, 4)), Number(calc.birth.slice(5, 7)), Number(calc.birth.slice(8, 10))) : null; } catch (e) { lu = null; }
    return '양력 ' + calc.birth.replace(/-/g, '.') + (lu ? ' (음력 ' + lu.y + '.' + pad2(lu.m) + '.' + pad2(lu.d) + (lu.leap ? ' 윤달' : '') + ')' : '');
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
  /* ── 친구 추천 · 공유 ───────────────────────────────────
   * 모바일(공유 지원 브라우저)에서는 시스템 공유창(카카오톡·문자 등)을 띄우고,
   * PC 등 미지원 환경에서는 링크가 담긴 문구를 클립보드에 복사한 뒤 토스트로 알린다.
   * 공유 문구에는 이름·생년월일·점수 같은 개인 정보를 넣지 않는다(링크만 나간다).
   */
  var SHARE_URL = 'https://jungjinyoung3512.github.io/jungjinyoung3512/saju/';
  var SHARE_TEXT = {
    saju: '내 사주 소름 돋게 잘 맞네… 너도 한번 봐봐! (무료로 6줄 요약부터)',
    compat: '우리 궁합 소름 돋게 잘 맞네… 너도 한번 봐봐! (무료로 궁합 맛보기부터)'
  };
  function shareCopy(text, onDone) {
    copyText(text).then(function () {
      toast('링크가 복사됐어요! 카톡에 붙여넣기 하세요');
      if (onDone) onDone(true);
    }, function () {
      toast('복사가 막혔습니다. 주소창의 링크를 길게 눌러 복사해 주세요');
      if (onDone) onDone(false);
    });
  }
  function shareApp(kind) {
    var text = SHARE_TEXT[kind] || SHARE_TEXT.saju;
    var full = text + '\n' + SHARE_URL;
    /* 공유 창을 지원하면 시스템 공유(카톡·문자·메일)로 보낸다 */
    if (typeof navigator.share === 'function') {
      var payload = { title: PRODUCT, text: text, url: SHARE_URL };
      if (typeof navigator.canShare === 'function') {
        try { if (!navigator.canShare(payload)) { shareCopy(full); return; } } catch (e) { /* 무시하고 공유 시도 */ }
      }
      try {
        navigator.share(payload).then(function () {
          /* 공유 완료 — 토스트는 띄우지 않는다(공유창이 이미 알려 준다) */
        }, function (err) {
          var n = err && err.name;
          if (n === 'AbortError') return;            /* 사용자가 닫음 */
          shareCopy(full);                            /* 권한 거부·미지원 → 복사로 */
        });
        return;
      } catch (e2) { /* 동기 실패 → 복사로 */ }
    }
    shareCopy(full);
  }
  /* 공유 버튼 묶음 — 어느 화면에 넣어도 같은 모양 */
  function shareBoxHtml(kind) {
    var compat = kind === 'compat';
    return '<div class="share-box no-print">' +
      '<button class="btn btn-share" type="button" data-share="' + (compat ? 'compat' : 'saju') + '">' +
        (compat ? '💌 상대방에게 이 결과/테스트 보내기' : '💌 친구한테도 사주 맛보기 보내주기') + '</button>' +
      '<div class="help">' +
        (compat ? '카카오톡·문자로 보내면 상대방도 바로 궁합을 볼 수 있어요.' : '카카오톡·문자로 보내면 친구도 바로 사주를 볼 수 있어요.') +
      '</div></div>';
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
  /* 클립보드 복사 — 클립보드 API가 막힌 인앱 브라우저에서도 되도록 두 단계로 시도한다 */
  function copyPlainText(text) {
    function manual() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.left = '0'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { ta.setSelectionRange(0, text.length); } catch (e) { /* 무시 */ }
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return !!ok;
      } catch (e) { return false; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return 'ok'; },
        function () { return manual() ? 'ok' : 'manual'; }
      );
    }
    return Promise.resolve(manual() ? 'ok' : 'manual');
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
    return S.calc ? effectiveTier(S.calc) : 0;
  }

  /* ── 건당 잠금 해제 저장소 ─────────────────────────────── */
  function readStore() {
    var o = null;
    try { o = JSON.parse(ls(STORE_KEY) || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') o = {};
    if (!o.p || typeof o.p !== 'object') o.p = {};
    if (!o.c || typeof o.c !== 'object') o.c = {};
    if (!o.k || typeof o.k !== 'object') o.k = {};
    if (!o.x || typeof o.x !== 'object') o.x = {};
    if (!o.b || typeof o.b !== 'object') o.b = {};   /* b: 계좌이체 이용권 토큰(사람별) */
    return o;
  }
  function writeStore(o) { ls(STORE_KEY, JSON.stringify(o)); }
  function hashPerson(calc) {
    if (!calc) return '';
    return window.SajuEngine.sha256Hex(
      String(calc.name || '').replace(/\s+/g, '') + '|' + calc.birth + '|' +
      (calc.birthTime || 'none') + '|' + calc.gender).slice(0, 32);
  }
  function compatKeyOf(me, other, rel) {
    return window.SajuEngine.sha256Hex(
      hashPerson(me) + '>' + hashPerson(other) + '>' + (rel || 'couple')).slice(0, 32);
  }
  function storedTier(calc) {
    if (!calc) return 0;
    var v = parseInt(readStore().p[hashPerson(calc)] || '0', 10);
    return (v >= 0 && v <= 2) ? v : 0;
  }
  function effectiveTier(calc) { return S.freePass ? 2 : storedTier(calc); }

  /* ── 유료 맞춤 해석(AI) 도우미 ──────────────────────────── */
  function unlockCodeOf(calc) {
    if (!calc) return '';
    var x = readStore().x || {};
    return x[hashPerson(calc)] || '';
  }
  function saveUnlockCode(calc, code) {
    if (!calc || !code) return;
    var st = readStore();
    var k = hashPerson(calc);
    var rank = { JJ5900: 1, JJ9900: 2, JJ12900: 3 };
    var fresh = String(code).toUpperCase();
    /* 더 낮은 단계 코드를 나중에 넣어도, 저장된 코드는 높은 단계를 유지한다
       (안 그러면 3단계 궁합 AI가 2단계 코드로 바뀌어 403이 난다). */
    if (!st.x[k] || (rank[fresh] || 0) >= (rank[st.x[k]] || 0)) st.x[k] = fresh;
    writeStore(st);
  }
  /* 계좌이체로 연 사주는 패스 코드가 없으므로, 결제 서버가 검증하는 이용권 토큰을
     그 사람 몫으로 저장해 두고 AI 맞춤 해석 요청에 쓴다. */
  function bankTokenOf(calc) {
    if (!calc) return '';
    var b = readStore().b[hashPerson(calc)];
    return (b && b.tok) ? String(b.tok) : '';
  }
  function bankTierOf(calc) {
    if (!calc) return 0;
    var b = readStore().b[hashPerson(calc)];
    var t = b ? parseInt(b.t, 10) || 0 : 0;
    return (t >= 1 && t <= 3) ? t : 0;
  }
  function aiCacheKey(calc, tone) {
    return AI_CACHE_PREFIX + hashPerson(calc) + ':' + (tone === 'spicy' ? 'spicy' : 'warm');
  }
  function aiLoadCache(key) {
    var out = {};
    try {
      var o = JSON.parse(ls(key) || 'null');
      if (!o || !o.chapters || !o.ts) return out;
      if (Date.now() - o.ts > AI_CACHE_MS) return out;
      Object.keys(o.chapters).forEach(function (no) {
        var t = o.chapters[no];
        if (typeof t === 'string' && t.length > 200) out[no] = t;
      });
    } catch (e) {}
    return out;
  }
  function aiSaveCache(key) {
    try { ls(key, JSON.stringify({ ts: Date.now(), chapters: AI.chapters })); } catch (e) {}
  }
  function aiNeeded() {
    if (!S.calc || S.tier < 1) return [];
    return TIERS[S.tier].chapters.slice();
  }
  /* 기존 본문의 장 제목 바로 아래에 AI 맞춤 해석 블록을 끼워 넣는다. */
  function aiMergeMarkdown(base, chapters) {
    var out = [];
    String(base || '').split('\n').forEach(function (line) {
      out.push(line);
      var m = line.match(/^## (\d)장\./);
      if (!m) return;
      var ai = chapters[parseInt(m[1], 10)];
      if (!ai) return;
      var body = String(ai).replace(/^#{1,3}[^\n]*\n?/, '').trim();
      if (!body) return;
      out.push('');
      out.push('### ✦ 이 사주만의 맞춤 해석');
      out.push('');
      out.push(body);
      out.push('');
    });
    return out.join('\n');
  }
  function renderAiChip() {
    var el = $('#aiChip');
    if (!el) return;
    var need = aiNeeded();
    var got = need.filter(function (no) { return !!AI.chapters[no]; }).length;
    if (AI.busy) {
      el.innerHTML = '✦ AI 맞춤 해석 생성 중 ' + got + '/' + need.length;
      el.style.color = '#e9d8a6';
    } else if (got) {
      el.innerHTML = '✦ AI 맞춤 해석 ' + got + '개 장';
      el.style.color = '#a7e9c9';
    } else if (AI.failed) {
      el.innerHTML = '기본 해석으로 표시 · AI 재시도 예정';
      el.style.color = '#e9d8a6';
    } else {
      el.innerHTML = '✦ AI 맞춤 해석 준비';
      el.style.color = '#e9d8a6';
    }
  }
  function aiApply() {
    if (!S.report) return;
    if (!S.report.__aiBase) S.report.__aiBase = S.report.markdown;
    var merged = aiMergeMarkdown(S.report.__aiBase, AI.chapters);
    if (merged === S.report.markdown) return;
    S.report.markdown = merged;
    S.report.total_chars = merged.length;
    if ($('#screenReport') && !$('#screenReport').hidden) {
      AI.applying = true;
      S.keepScroll = true;
      renderReport(S.report);
      AI.applying = false;
    }
  }
  function aiFetchBatch(code, tier, chapters, bankTok) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 90000) : null;
    return fetch(AI_API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(bankTok
        ? { token: bankTok, tone: S.tone, chapters: chapters, calc: S.calc }
        : { code: code, tier: tier, tone: S.tone, chapters: chapters, calc: S.calc }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (b) {
      if (!b || !b.ok || !Array.isArray(b.chapters)) throw new Error((b && b.code) || 'AI 응답 오류');
      var name = (S.calc && S.calc.name) || '';
      var out = {};
      b.chapters.forEach(function (c) {
        var md = String(c.markdown || '');
        if (name) md = md.split('고객').join(name);
        out[c.no] = md;
      });
      return out;
    }).finally(function () { if (timer) clearTimeout(timer); });
  }
  function aiRun(runKey) {
    if (AI.busy) return;
    var code = unlockCodeOf(S.calc);
    var bankTok = bankTokenOf(S.calc);
    if (!code && !bankTok) return;
    var missing = aiNeeded().filter(function (no) { return !AI.chapters[no]; });
    if (!missing.length) return;
    AI.busy = true;
    AI.failed = false;
    renderAiChip();
    var i = 0;
    function next() {
      if (AI.key !== runKey) { AI.busy = false; return; }
      if (i >= missing.length) { AI.busy = false; renderAiChip(); return; }
      var batch = missing.slice(i, i + 3);
      i += 3;
      aiFetchBatch(code, S.tier, batch, bankTok).then(function (got) {
        if (AI.key !== runKey) { AI.busy = false; return; }
        Object.keys(got).forEach(function (no) { AI.chapters[no] = got[no]; });
        aiSaveCache(runKey);
        aiApply();
        renderAiChip();
        next();
      }).catch(function (e) {
        if (AI.key !== runKey) { AI.busy = false; return; }
        AI.failed = true;
        AI.busy = false;
        renderAiChip();
        if (window.console) console.warn('[saju] AI 맞춤 해석 실패:', e && e.message);
      });
    }
    next();
  }
  /* 리포트를 그릴 때마다 부른다. 무료(단계 0)·무료 체험판이면 즉시 끝난다. */
  function aiEnsure() {
    if (AI.applying) return;
    if (!S.calc) return;
    if (betaTrial() || S.freePass || S.tier < 1) return;
    if (!unlockCodeOf(S.calc) && !bankTokenOf(S.calc)) return;
    var key = aiCacheKey(S.calc, S.tone);
    if (AI.key !== key) {
      AI.key = key;
      AI.chapters = aiLoadCache(key);
      AI.failed = false;
    }
    aiApply();
    renderAiChip();
    var missing = aiNeeded().filter(function (no) { return !AI.chapters[no]; });
    if (missing.length && !AI.busy) aiRun(key);
  }
  function compatOpen(me, other, rel) {
    if (!me || !other) return false;
    if (S.freePass) return true;
    return !!readStore().c[compatKeyOf(me, other, rel)];
  }
  function creditsFor(calc) {
    if (!calc) return 0;
    var n = parseInt(readStore().k[hashPerson(calc)] || '0', 10);
    return n > 0 ? n : 0;
  }
  /* 3단계를 사고 나서 상대를 나중에 정한 경우, 처음 계산한 조합 1건에 이용권을 쓴다 */
  function useCompatCredit(me, other, rel) {
    if (S.freePass || !me || !other) return false;
    var st = readStore();
    var ck = compatKeyOf(me, other, rel);
    if (st.c[ck]) return false;
    var mk = hashPerson(me);
    var n = parseInt(st.k[mk] || '0', 10) || 0;
    if (n <= 0) return false;
    st.k[mk] = n - 1;
    st.c[ck] = 1;
    writeStore(st);
    return true;
  }

  /* ── 선착순 무료 체험 패스 ─────────────────────────────── */
  function readFreePass() {
    try { var o = JSON.parse(ls(FREE_PASS_KEY) || 'null'); return (o && o.uid) ? o : null; } catch (e) { return null; }
  }
  function grantFreePass(mode) {
    var pass = { uid: uid(), ts: Date.now(), mode: mode || 'db' };
    ls(FREE_PASS_KEY, JSON.stringify(pass));
    S.freePass = true;
    return pass;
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
          /* 짧은 값 두세 개를 '·'로 이은 칸(금 · 금, 들 · 눌 · 날)은 좁은 폰에서
             '금 ·' / '금' 처럼 한 글자만 남게 끊기므로 줄바꿈을 막는다. */
          var nw = function (tag, c) {
            var plain = String(c || '').replace(/[\*`]/g, '');
            var cls = /^\S{1,4}( \u00b7 \S{1,4})+$/.test(plain) ? ' class="nw"' : '';
            return '<' + tag + cls + '>' + inline(c) + '</' + tag + '>';
          };
          out.push('<div class="table-wrap"><table><thead><tr>' +
            head.map(function (c) { return nw('th', c); }).join('') + '</tr></thead><tbody>' +
            rest.map(function (r) { return '<tr>' + cells(r).map(function (c) { return nw('td', c); }).join('') + '</tr>'; }).join('') +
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
        else if (txt.indexOf('취약 포인트') >= 0 || txt.indexOf('약한 곳') >= 0) idAttr = ' id="chCare"';
        out.push('<h' + lvl + idAttr + '>' + inline(txt) + '</h' + lvl + '>');
        i++; continue;
      }
      if (/^>\s?/.test(line)) {
        flushPara(); flushList();
        var buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
        /* AI 생성·면책 안내 인용은 빨간 강조 박스(legal-box)로 그린다.
           6장 맺음말 아래 안내와 궁합 리포트 말미 안내 두 곳뿐이고, 둘 다 '생성형 AI'를 말한다. */
        var qCls = buf.join(' ').indexOf('생성형 AI') >= 0 ? ' class="legal-box"' : '';
        out.push('<blockquote' + qCls + '>' + buf.map(function (b) { return '<p>' + inline(b) + '</p>'; }).join('') + '</blockquote>');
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
      '내 힘 ' + stWord,
      '필요한 기운 ' + EN[calc.yongsin.primary] + '(' + calc.yongsin.primary + ')',
      '10년 ' + calc.daeun.current.startAge + '~' + calc.daeun.current.endAge + '세',
      '생일 숫자 ' + calc.numerology.lifePath,
      '지치는 방식 ' + calc.signature.burnoutType.join(' · ')
    ].map(function (t) { return '<span class="tag-s">' + esc(t) + '</span>'; }).join('');

    $('#personCard').innerHTML =
      '<div class="person-head">' +
        '<div class="person-name">' + esc(calc.name) + '<span>' + (calc.gender === 'female' ? '여' : '남') + ' · 만 ' + calc.ageMan + '세</span></div>' +
        '<div class="badge">' + (calc.timeKnown ? '계산 확정 (4주)' : '출생시간 미상 · 3주') + '</div>' +
      '</div>' +
      '<div class="person-meta">' + esc(birthLine(calc)) + (calc.birthTime ? ' ' + esc(calc.birthTime) + ' (' + esc(timeSlotName(calc)) + ')' : ' 시간 모름') + ' · ' +
        esc(order.map(function (o) { return pl[o[0]] ? pl[o[0]].kor : '—'; }).join(' / ')) + '</div>' +
      '<div class="pillars">' + cells + '</div>' +
      '<div class="tags">' + tags + '</div>' +
      (calc.engine.zishi && calc.engine.zishi.applied
        ? '<div class="help" style="margin-top:9px">※ 밤 11시 30분이 넘어 태어나서 <b>날짜를 다음 날로 넘겨</b> 계산했습니다.</div>'
        : '');
  }

  /* ── 요금제 카드 ──────────────────────────────────────── */
  function planOwned(p) {
    if (p.tier === 3) return !!S.freePass;
    return S.tier >= p.tier;
  }

  function renderPlans() {
    var box = $('#planSection');
    if (!box) return;
    var beta = betaTrial();
    var credit = creditsFor(S.calc);
    var html = '<div class="sec-head"><h2>' +
        (beta ? '무료 체험판 — 지금은 전부 무료'
          : (S.tier === 0 && !S.freePass ? '무료는 여기까지 — 답은 1~6장에' : '요금제 — 필요한 만큼만')) +
        '</h2><span class="hint">' + (beta ? 'BETA · 결제 없음' : '1건 기준') + '</span></div>' +
      free30MiniHtml() +
      '<div class="free-strip"><b>무료</b> 여덟 글자 · 오행 분포 · 6가지 요약 <span class="free-state">' +
        (S.tier === 0 && !S.freePass ? '지금 이용 중' : '포함') + '</span></div>' +
      '<div class="plans">';
    PLANS.forEach(function (p) {
      var owned = planOwned(p);
      var label = owned ? '열려 있음'
        : (!paidMode() ? '잠김 · ' + won(p.price) + ' · 결제 준비 중'
          : (p.tier === 3 && credit > 0 ? '궁합 이용권으로 열기 · ' + won(p.price)
            : won(p.price) + (S.tier > 0 && p.tier <= 2 ? ' 업그레이드' : '으로 열기')));
      html += '<div class="plan' + (p.reco ? ' reco' : '') + (owned ? ' owned' : '') + '">' +
        (p.reco && !owned ? '<div class="p-badge">추천 · 주력</div>' : '') +
        (beta
          ? '<div class="p-badge owned-badge">무료 체험판</div>'
          : (p.reco && owned && !S.freePass ? '<div class="p-badge owned-badge">이용 중</div>' : '') +
            (S.freePass ? '<div class="p-badge owned-badge">무료 체험</div>' : (owned && !p.reco ? '<div class="p-badge owned-badge">이용 중</div>' : ''))) +
        '<div class="p-tier">' + p.tier + '단계</div>' +
        '<h3>' + esc(p.name) + '</h3>' +
        (beta
          ? '<div class="amount">0<small>원</small></div>' +
            '<div class="help" style="margin:2px 0 0">' + esc(p.desc) + ' · 정식 오픈 시 ' + p.price.toLocaleString('ko-KR') + '원</div>'
          : '<div class="amount">' + p.price.toLocaleString('ko-KR') + '<small>원</small></div>' +
            '<div class="help" style="margin:2px 0 0">' + esc(p.desc) + '</div>') +
        '<ul>' + p.features.map(function (f) {
          return '<li><i class="' + (f[1] ? 'ok' : 'no') + '">' + (f[1] ? '✓' : '✕') + '</i>' + esc(f[0]) + '</li>';
        }).join('') + '</ul>' +
        '<div class="p-foot">' +
          (owned
            ? '<div class="cur">' + (beta ? '무료 체험판 이용 중' : '열려 있습니다') + '</div>'
            : '<button class="btn ' + (!paidMode() ? 'btn-ghost btn-locked' : (p.reco ? 'btn-main' : 'btn-ghost')) + '" type="button" data-buy="' + p.tier + '">' + label + '</button>') +
        '</div></div>';
    });
    html += '</div>' +
      '<div class="help" style="margin-top:9px">' + (beta
        ? '지금은 <b>무료 체험판</b>이라 사람 수와 관계없이 <b>사주 1~6장 · 2인 정밀 궁합 · PDF</b>를 모두 무료로 보실 수 있습니다. 정식 오픈 후에는 1건(1인 사주 또는 2인 조합 1건) 기준으로 바뀝니다.'
        : (!paidMode()
          ? '<b>지금은 무료 요약만 열려 있어요.</b> 위 세 단계는 <b>결제(계좌이체·카드)를 준비 중</b>이라 잠겨 있고, 일반 결제로는 열리지 않습니다. ' +
            '강연장에서 받은 <b>패스 코드</b>가 있으면 단계를 눌러 코드로 열 수 있어요. 계좌이체가 열리면 이 페이지에서 바로 살 수 있습니다.'
          : '이용권은 <b>1건</b> 기준입니다. 1건 = 입력한 <b>1인</b>의 사주(1·2단계) 또는 <b>2인 조합 1건</b>의 궁합(3단계).' +
            ' 다른 사람의 사주나 새로운 상대방과의 궁합은 <b>건당 새로 결제</b>합니다.')) + '</div>';
    box.innerHTML = html;
    $$('[data-buy]', box).forEach(function (b) {
      b.onclick = function () { openPay(parseInt(b.getAttribute('data-buy'), 10)); };
    });
  }

  function updateCta() {
    var btn = $('#openFull');
    if (!btn) return;
    var note = $('#priceNote');
    var pb = $('#openBox .price b'), ps = $('#openBox .price span');
    if (betaTrial()) {
      var et = S.entryTier;
      btn.textContent = et ? entryTierName(et) + ' 열기' : '내 사주 6장 리포트 열기';
      if (note) note.innerHTML = BETA_LINE + (et
        ? '<br><span class="entry-note">주간 사주에서 오셨어요 — 지금은 무료 체험판이라 <b>' + esc(entryTierName(et)) + '</b>까지 결제 없이 바로 보실 수 있습니다.</span>'
        : '');
      if (pb) pb.textContent = et ? entryTierName(et) : '내 사주 6장 리포트';
      if (ps) ps.textContent = '무료 체험판 · 1~6장 · 2인 궁합 · PDF 전부 무료';
    } else if (S.freePass) {
      btn.textContent = '내 사주 6장 + 궁합 열기';
      if (note) note.innerHTML = '<b>선착순 무료 전체 체험</b>이 열려 있습니다. 이 브라우저에서는 사주 6장·2인 궁합·PDF까지 전부 무료입니다.';
    } else if (S.tier === 0) {
      btn.textContent = '잠긴 장 맛보기부터 보기';
      if (note) note.innerHTML = (paidMode()
        ? '무료는 여기까지예요. 위 요약에서 짚은 <b>시기·금액·사람</b>은 1~6장에 있습니다. ' +
          '<b>1단계(5,900원)</b>에서 1~4장과 PDF가, <b>2단계(9,900원)</b>에서 6장 전체, <b>3단계(12,900원)</b>에서 2인 궁합까지 열립니다. 리포트는 <b>이 사주 1건</b> 기준입니다.'
        : '<b>지금은 무료 요약만 열려 있어요.</b> 위 요약에서 짚은 <b>시기·금액·사람</b>은 1~6장에 있고, 그 리포트는 <b>1단계 5,900원</b>부터입니다. ' +
          '카드 결제는 <b>이지페이(KICC)</b> 결제창에서 바로 진행됩니다. 강연장에서 받은 <b>패스 코드</b>로도 쓸 수 있습니다.');
      if (ps) ps.textContent = paidMode() ? '1건 기준' : '무료 요약 오픈 · 유료 리포트는 결제 준비 중';
    } else if (S.tier >= 2) {
      btn.textContent = '내 리포트 + 궁합 열기';
      if (note) note.innerHTML = '2단계가 열려 있습니다. <b>2인 궁합</b>은 상대방 1명 조합당 3단계(12,900원)에서 열립니다.';
    } else {
      btn.textContent = '내 리포트 열기';
      if (note) note.innerHTML = '1단계가 열려 있습니다. <b>5·6장</b>은 2단계에서 열립니다.';
    }
    var sub = $('#stickySub');
    if (sub) sub.textContent = betaTrial() ? '무료 체험판'
      : (S.freePass ? '무료 전체 체험'
        : (S.tier === 0 ? (paidMode() ? '6장 · 5,900원부터' : '무료 요약 · 유료 준비 중') : (TIERS[S.tier].label + ' 열림')));
    $('#topPill').textContent = betaTrial() ? '무료 체험판' : (S.freePass ? '무료 체험' : TIERS[S.tier].label);
  }

  /* ── 무료 요약 화면 ───────────────────────────────────── */
  /* 요약 바로 아래 다리 — "여기까지가 무료"를 한 번 더 못 박고 결제로 넘긴다 */
  function renderSumBridge() {
    var box = $('#sumBridge');
    if (!box) return;
    if (betaTrial()) {
      box.innerHTML = '🎁 <b>무료 체험판</b>이라 지금은 1~6장 전체와 2인 궁합, PDF까지 전부 열려 있어요. ' +
        '아래 <b>리포트 열기</b>를 누르면 바로 나옵니다.';
      return;
    }
    if (S.freePass) {
      box.innerHTML = '<b>무료 전체 체험</b>이 열려 있어요. 아래 <b>리포트 열기</b>를 누르면 1~6장과 PDF가 바로 나옵니다.';
      return;
    }
    if (S.tier > 0) {
      box.innerHTML = '<b>' + TIERS[S.tier].label + '</b>가 열려 있어요. 아래 <b>리포트 열기</b>로 이 사주의 답을 바로 보세요.';
      return;
    }
    box.innerHTML = '<b>위 6가지는 어디가 문제인지까지만 짚었어요.</b> ' +
      (paidMode()
        ? '<br>언제·얼마나·누구인지는 1~6장에 있습니다. ' +
          '<br><b>1단계(5,900원)</b>를 열면 1~4장과 PDF가 한 번에 나오고, ' +
          '<b>2단계(9,900원)</b>는 5·6장까지, <b>3단계(12,900원)</b>는 두 사람 궁합까지 붙습니다.'
        : '<br>언제·얼마나·누구인지는 1~6장에 있습니다. ' +
          '<br><b>지금은 무료 요약만 열려 있어요.</b> 결제(계좌이체·카드)를 <b>준비 중</b>이라 1~6장 리포트·궁합·PDF는 아직 잠겨 있고, ' +
          '강연장에서 받은 <b>패스 코드</b>가 있으면 열 수 있습니다. 지금 보실 수 있는 건 <b>여덟 글자 · 6가지 요약 · 몸에서 약한 곳</b>까지예요.');
  }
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

  function renderHealthCard(calc) {
    var box = $('#healthCard');
    if (!box) return;
    if (!calc || !window.SajuHealth) { box.innerHTML = ''; return; }
    box.innerHTML = window.SajuHealth.cardHtml(calc);
  }

  function renderPreview(calc, summary) {
    renderPerson(calc);
    $('#summaryList').innerHTML = summary.map(summaryItemHtml).join('');
    renderHealthCard(calc);
    renderSumBridge();
    renderToneBar();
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
          var rep = window.SajuReport.buildMarkdown(S.calc, S.summary, S.reportId, 'local-structured-v5-web', { tone: S.tone });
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
      '<div class="lock-cta"><button class="btn ' + (paidMode() ? 'btn-main' : 'btn-ghost btn-locked') + '" type="button" data-need="' + need + '">' +
        (paidMode() ? (t.name + '로 열기 · ' + won(t.price))
          : ('잠김 · ' + t.label + ' ' + won(t.price) + ' (결제 준비 중)')) + '</button>' +
      '<div class="help" style="text-align:center">' + (!paidMode()
        ? '지금은 무료 요약만 열려 있어요. 결제(계좌이체·카드)를 준비 중이고, 강연장에서 받은 패스 코드로도 열 수 있어요.'
        : (need === 1 ? '1단계를 열면 1~4장과 PDF가 바로 열립니다.' : '2단계를 열면 5·6장이 함께 열립니다.')) + '</div></div>' +
    '</div>';
  }

  function renderReport(rep) {
    var calc = S.calc;
    var split = splitReport(rep.markdown);
    var unlocked = TIERS[S.tier].chapters;

    var meta = [];
    meta.push('<span class="chip"><b>' + esc(calc.name) + '</b> 님 · 만 ' + calc.ageMan + '세</span>');
    meta.push('<span class="chip">' + esc(birthLine(calc)) + (calc.birthTime ? ' ' + esc(calc.birthTime) : '') + '</span>');
    meta.push('<span class="chip">' + rep.total_chars.toLocaleString('ko-KR') + '자</span>');
    meta.push('<span class="chip" style="border-color:rgba(125,220,174,.4);color:#a7e9c9">' +
      (betaTrial() ? '무료 체험판' : (S.freePass ? '무료 전체 체험' : TIERS[S.tier].name)) + '</span>');
    if (S.tone === 'spicy') meta.push('<span class="chip tone-hot" style="border-color:rgba(255,123,123,.5)">🔥 매운맛 할매</span>');
    if (S.tier >= 1 && !betaTrial() && !S.freePass) meta.push('<span class="chip" id="aiChip">✦ AI 맞춤 해석 준비</span>');
    if (S.tier >= 1) {
      meta.push('<button class="chip chip-btn" id="savePdf" type="button">PDF로 저장</button>');
    } else {
      meta.push('<button class="chip chip-btn" type="button" data-need="1">PDF 저장 · 잠김 (1단계)</button>');
    }    meta.push('<button class="chip chip-btn" id="copyReport" type="button">텍스트 복사</button>');
    $('#reportMeta').innerHTML = meta.join('');
    $$('#reportMeta [data-need]').forEach(function (b) {
      b.onclick = function () { openPay(parseInt(b.getAttribute('data-need'), 10)); };
    });

    renderChapterNav(rep, unlocked);

    /* 본문: 장 외 구역은 열고, 장은 단계에 따라 잠근다 */
    var html = mdToHtml(split.pre);
    split.secs.forEach(function (sec) {
      if (sec.no !== null) {
        if (unlocked.indexOf(sec.no) >= 0) {
          html += mdToHtml(sec.md);
        } else {
          html += lockCard(sec, (sec.no <= 4) ? 1 : 2);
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
    if (S.freePass) {
      bar.hidden = true;
    } else {
      bar.hidden = false;
      var next = S.tier < 2 ? TIERS[S.tier + 1] : TIERS[3];
      var tail = S.tier === 0 ? '1~4장과 PDF가'
        : (S.tier === 1 ? '5·6장이'
          : '이 사주와 상대방 1명의 궁합이');
      bar.innerHTML = '<span>지금 <b>' + (S.tier ? TIERS[S.tier].name : '무료') + '</b>입니다. 다음 단계에서 ' + tail + ' 열립니다.' +
        (paidMode() ? '' : ' <b>결제 준비 중</b> — 패스 코드로만 열 수 있어요.') + '</span>' +
        '<button class="btn btn-ghost" type="button" data-need="' + next.key + '">' + next.name + ' · ' + won(next.price) + (paidMode() ? '' : ' · 잠김') + '</button>';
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
      var withCompat = !!(S.compatOther && compatOpen(S.calc, S.compatOther, S.compatRel));
      if (S.tier >= 1) {
        bottom.disabled = false;
        bottom.textContent = withCompat ? 'PDF로 저장하기 (사주 6장 + 궁합)' : 'PDF로 저장하기';
        bottom.onclick = savePdf;
        var inApp = inAppKind();
        $('#pdfHelp').innerHTML = inApp
          ? ('지금은 <b>' + (inApp === 'kakao' ? '카카오톡' : '앱') + ' 안 브라우저</b>라 PDF 파일 저장이 막혀 있습니다. 버튼을 누르면 크롬·사파리로 여는 방법을 안내해 드립니다.')
          : (withCompat
            ? '버튼을 누르면 <b>사주 6장과 궁합 리포트가 한 파일</b>로 만들어져 바로 내려받아집니다(20~40초).'
            : '버튼을 누르면 화면을 한 장씩 그려 <b>실제 PDF 파일</b>로 만들어 바로 내려받습니다. 휴대폰·앱 안 브라우저에서도 됩니다(20~40초).');
      } else {
        bottom.disabled = false;
        bottom.textContent = 'PDF로 저장 · 잠김 (1단계부터)';
        bottom.onclick = function () { openPay(1); };
        $('#pdfHelp').innerHTML = 'PDF 저장은 <b>1단계(5,900원)</b>부터 열립니다. 지금은 화면으로 보거나 텍스트로 복사할 수 있습니다.';
      }
    }

    $('#reportFoot').innerHTML = PRODUCT + ' · 전통 명리학 기반의 자기이해·엔터테인먼트용 콘텐츠이며, 의료·투자·법률 판단의 근거가 아닙니다.<br />© 스마일브라더 · ' + new Date().toLocaleDateString('ko-KR');
    $('#printFoot').innerHTML = BIZ.name + ' · 대표 ' + BIZ.ceo + ' · 사업자등록번호 ' + BIZ.num + ' · 통신판매업신고번호 ' + BIZ.mopt + ' · ' + BIZ.addr +
      ' · ' + MAIL_GUIDE +
      '<br />전통 명리학 기반의 자기이해·엔터테인먼트용 콘텐츠이며, 의료·투자·법률 판단의 근거가 아닙니다. 계산은 코드, 해석 문장은 생성형 AI가 계산값을 근거로 작성했습니다.';

    renderCompatSection();
    renderAsk(rep);

    show('report');
    if (!S.keepScroll) $('#reportBody').scrollIntoView({ block: 'start' });
    S.keepScroll = false;
    aiEnsure();
  }

  /* ── 3단계 2인 궁합 맞춤 해석 ────────────────────────── */
  function aiCompatKey() {
    return AI_COMPAT_PREFIX + compatKeyOf(S.calc, S.compatOther, S.compatRel) + ':' + S.tone;
  }
  function aiCompatApply(md) {
    var rep = S.compatReport;
    if (!rep || !md) return;
    if (!rep.__aiBase) rep.__aiBase = rep.markdown;
    var lines = String(rep.__aiBase).split('\n');
    var out = [];
    var inserted = false;
    for (var i = 0; i < lines.length; i++) {
      out.push(lines[i]);
      if (!inserted && /^## /.test(lines[i])) {
        var body = String(md).replace(/^#{1,3}[^\n]*\n?/, '').trim();
        if (body) {
          out.push('');
          out.push('### ✦ 두 사람만의 맞춤 궁합');
          out.push('');
          out.push(body);
          out.push('');
        }
        inserted = true;
      }
    }
    var merged = out.join('\n');
    if (merged === rep.markdown) return;
    rep.markdown = merged;
    rep.total_chars = merged.length;
    var el = $('#compatBody') || $('#compatBodyMain');
    if (el) el.innerHTML = mdToHtml(merged);
  }
  function aiFetchCompat(code) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 90000) : null;
    return fetch(AI_API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mode: 'compat', code: code, tier: 3, tone: S.tone,
        calc: S.calc, other: S.compatOther, compat: S.compat
      }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (b) {
      if (!b || !b.ok || typeof b.markdown !== 'string') throw new Error((b && b.code) || 'AI 응답 오류');
      var md = b.markdown;
      var me = (S.calc && S.calc.name) || '';
      var you = (S.compatOther && S.compatOther.name) || '';
      if (me) md = md.split('고객A').join(me);
      if (you) md = md.split('고객B').join(you);
      return md;
    }).finally(function () { if (timer) clearTimeout(timer); });
  }
  function aiCompatEnsure() {
    if (!S.calc || !S.compatOther || !S.compatReport) return;
    if (betaTrial() || S.freePass) return;
    /* 2인 맞춤 궁합은 3단계(12,900원) 코드·이용권으로 열린 조합에만 붙인다. */
    if (unlockCodeOf(S.calc) !== 'JJ12900' && bankTierOf(S.calc) !== 3) return;
    var key = aiCompatKey();
    if (AIC.key !== key) { AIC.key = key; AIC.busy = false; AIC.failed = false; }
    var cached = '';
    try {
      var o = JSON.parse(ls(key) || 'null');
      if (o && o.md && o.ts && Date.now() - o.ts < AI_CACHE_MS) cached = o.md;
    } catch (e) {}
    if (cached) { aiCompatApply(cached); return; }
    if (AIC.busy || AIC.failed) return;
    var code = unlockCodeOf(S.calc);
    AIC.busy = true;
    aiFetchCompat(code).then(function (md) {
      AIC.busy = false;
      if (AIC.key !== key) return;
      try { ls(key, JSON.stringify({ ts: Date.now(), md: md })); } catch (e) {}
      aiCompatApply(md);
    }).catch(function (e) {
      AIC.busy = false;
      AIC.failed = true;
      if (window.console) console.warn('[saju] 궁합 AI 맞춤 해석 실패:', e && e.message);
    });
  }

  /* ── 2인 궁합 ─────────────────────────────────────────── */
  function pairLockHtml(me, other) {
    var who = (me && other)
      ? '<b>' + esc(me.name) + ' 님 ↔ ' + esc(other.name) + ' 님</b> 조합은 궁합 1건입니다.'
      : '궁합은 <b>2인 조합 1건</b> 단위로 열립니다.';
    return '<div class="lock no-print">' +
      '<div class="lock-head"><span class="ch">궁합</span><h3>' +
        (me && other ? '이 조합의 정밀 궁합은 아직 잠김' : '두 사람의 여덟 글자를 맞대어 봅니다') +
        '</h3><span class="lk">잠김 · 3단계</span></div>' +
      '<div class="lock-body"><p class="teaser">' + who +
        ' 3단계를 열면 ① 항목별 점수 근거 표 ② 부딪히는 지점·채워 주는 지점 전부 ③ 연인·가족·직장에 맞춘 대처법 ④ 바로 쓰는 문장 3개 ⑤ 사주 6장과 궁합을 한 파일로 묶은 합본 PDF가 열립니다. 무료로 본 것은 두 사람의 여덟 글자, 오행 비교, 궁합 점수, 3줄 핵심까지입니다.</p>' +
        '<p class="fade">이용권은 1건 기준입니다. 상대방을 바꾸면 새 조합이므로 건당 새로 결제하고, 이미 연 조합은 다시 볼 때 그대로 열려 있습니다.</p></div>' +
      '<div class="lock-cta"><button class="btn btn-main" type="button" data-need="3">3단계 · ' + won(12900) + '으로 ' + (me && other ? '이 조합 ' : '') + '궁합 열기</button>' +
      '<div class="help" style="text-align:center">강연장에서 받은 패스 코드가 있으면 같은 곳에서 바로 열 수 있어요.</div></div>' +
    '</div>';
  }

  function compatFormHtml(open) {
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
    return '<div class="sec-head"><h2>2인 정밀 궁합</h2><span class="tag">' +
        (open ? (betaTrial() ? '무료 체험판' : '3단계 열림') : '3단계 · 건당') + '</span><span class="hint">상대방 정보도 기기 안에서만</span></div>' +
      '<div class="card compat-form no-print">' +
        '<div class="field"><label>관계 유형 (필수)</label><div class="seg rel" role="radiogroup" aria-label="관계 유형">' +
          rels.map(function (r) {
            return '<label><input type="radio" name="relType" value="' + r[0] + '"' + (rel === r[0] ? ' checked' : '') + ' /><span>' + r[1] + '</span></label>';
          }).join('') + '</div></div>' +
        '<div class="row two" style="margin-top:10px">' +
          '<div class="field"><label for="cName">상대방 이름</label><input type="text" id="cName" maxlength="20" placeholder="궁합에 쓰일 이름" value="' + esc(o.name || '') + '" /></div>' +
          '<div data-birth="cother">' + birthHtml('cother', '생년월일') + '</div>' +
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
        '<div class="help" style="margin-top:8px">상대방 이름·생년월일·시간·성별은 <b>서버에 저장되지 않고</b> 이 브라우저 안에서 계산됩니다. 3단계 맞춤 궁합을 만들 때는 두 사람의 <b>여덟 글자 계산값만</b> 생성 서비스로 전송되며, 이름·생년월일은 전송하지 않습니다. ' +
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

  function compatTeaserCardHtml() {
    var c = S.compat, o = S.compatOther;
    return '<div class="card no-print" id="compatTeaser">' +
      '<div class="pair">' + pairCard(S.calc, '나') + pairCard(o, '상대') + '</div>' +
      elemCompareHtml(S.calc, o) +
      '<div class="score-hero">' +
        '<div class="score-num">' + c.score + '<small>점</small></div>' +
        '<div><div class="who">' + esc(S.calc.name) + ' 님 · ' + esc(o.name) + ' 님</div>' +
        '<div class="nick">' + esc(c.nickname) + '</div>' +
        '<div class="help" style="margin-top:4px">100점 만점에 ' + c.score + '점 · 두 사람 글자만으로 계산했어요</div></div>' +
      '</div>' +
      compatTeaser(S.calc, o, c) +
      '<div class="free-note">무료로 본 것은 <b>두 사람의 여덟 글자 · 오행 비교 · 궁합 점수 · 3줄 핵심</b>까지입니다.</div>' +
      '</div>' + pairLockHtml(S.calc, o);
  }


  /* ── 장별 바로가기 (리포트 위에 붙어 따라오는 목차) ─────── */
  function renderChapterNav(rep, unlocked) {
    var items = ['<a href="#screenReport" class="nav-top">맨 위</a>'];
    rep.chapters.forEach(function (c) {
      var open = unlocked.indexOf(c.no) >= 0;
      items.push(open
        ? '<a href="#ch' + c.no + '">' + c.no + '장</a>'
        : '<a href="#lockCh' + c.no + '" class="locked">' + c.no + '장<span>잠김</span></a>');
    });
    if (S.tier >= 1 || S.freePass) items.push('<a href="#chCare">취약점 관리</a>');
    items.push('<a href="#compatSection">궁합</a>');
    if (S.tier >= 1 || S.freePass) items.push('<a href="#pdfBox">PDF</a>');
    items.push('<a href="#askSection">추가 질문</a>');
    var nav = $('#chapterNav');
    if (!nav) return;
    nav.innerHTML = '<span class="nav-lab">바로가기</span><div class="nav-scroll">' + items.join('') + '</div>';
  }

  /* AI 맞춤 해석이 도착해 리포트를 다시 그릴 때, 궁합 폼에 치던 값을 잃지 않게 한다 */
  function compatDraftCapture() {
    var d = {};
    var n = $('#cName'); if (n) d.name = n.value;
    var t = $('#cTime'); if (t) d.time = t.value;
    var g = $('input[name=cGender]:checked'); if (g) d.gender = g.value;
    var r = $('input[name=relType]:checked'); if (r) d.rel = r.value;
    return d;
  }
  function compatDraftRestore(d) {
    if (!d) return;
    if (d.name) { var n = $('#cName'); if (n) n.value = d.name; }
    if (d.time) { var t = $('#cTime'); if (t) t.value = d.time; }
    if (d.gender) { var g = $('input[name=cGender][value="' + d.gender + '"]'); if (g) g.checked = true; }
    if (d.rel) { var r = $('input[name=relType][value="' + d.rel + '"]'); if (r) r.checked = true; }
  }

  function renderCompatSection() {
    var box = $('#compatSection');
    if (!box) return;
    if (!S.calc) { box.innerHTML = ''; return; }
    /* 리포트 화면의 궁합 폼은 다시 그려질 때 입력값이 날아가므로 상태에서 복원한다 */
    if (S.compatOther && S.compatOther.birth && !BIRTH.cother.y) {
      var bp = S.compatOther.birth.split('-');
      BIRTH.cother.y = String(Number(bp[0])); BIRTH.cother.m = String(Number(bp[1])); BIRTH.cother.d = String(Number(bp[2]));
    }
    var draft = compatDraftCapture();
    var open = !!(S.compatOther && compatOpen(S.calc, S.compatOther, S.compatRel));
    var html = compatFormHtml(open) +
      '<div data-free30-slot class="no-print"></div>';
    if (S.compatOther && S.compatReport) {
      html += open ? compatResultHtml() : compatTeaserCardHtml();
    } else if (betaTrial() || S.freePass || creditsFor(S.calc) > 0) {
      html += '<div class="card no-print"><div class="help" style="margin:0">' +
        (betaTrial()
          ? '🎁 무료 체험판이라 상대방 정보를 입력하면 <b>정밀 궁합</b>이 바로 열립니다. 사람 수·조합 수와 관계없이 결제 없이 보실 수 있어요.'
          : (S.freePass
            ? '무료 전체 체험이 열려 있습니다. 상대방 정보를 입력하면 <b>정밀 궁합</b>이 바로 열립니다.'
            : '보관 중인 <b>궁합 이용권 1건</b>이 있습니다. 상대방 정보를 입력하면 이 조합에 바로 쓰입니다.')) +
        ' 두 사람 여덟 글자·오행 비교·점수는 무료로 먼저 보여 드려요.</div></div>';
    } else {
      html += pairLockHtml(null, null);
    }
    box.innerHTML = html;
    mountBirth('cother', box);
    compatDraftRestore(draft);
    var submit = $('#compatSubmit');
    if (submit) submit.onclick = submitCompat;
    $$('#compatSection [data-legal]').forEach(function (b) {
      b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
    });
    if (open && S.compatReport) {
      var body = $('#compatBody');
      if (body) body.innerHTML = mdToHtml(S.compatReport.markdown);
      aiCompatEnsure();
    }
    $$('#compatSection [data-need]').forEach(function (b) {
      b.onclick = function () { openPay(parseInt(b.getAttribute('data-need'), 10)); };
    });
    refreshFree30Slots();
  }

  function submitCompat() {
    var err = $('#compatErr');
    err.textContent = '';
    var name = $('#cName').value.trim();
    var bv = birthValue('cother');
    var genderEl = $('input[name=cGender]:checked');
    var relEl = $('input[name=relType]:checked');
    var timeVal = $('#cTime').value;
    if (!name) { err.textContent = '상대방 이름을 입력해 주세요'; return; }
    if (/[<>]/.test(name)) { err.textContent = '이름에 사용할 수 없는 문자가 있습니다'; return; }
    if (!bv.ok) { err.textContent = '상대방 생년월일: ' + bv.msg; return; }
    if (!genderEl) { err.textContent = '상대방 성별을 선택해 주세요'; return; }
    if (!relEl) { err.textContent = '관계 유형을 선택해 주세요'; return; }
    var dp = [bv.y, bv.m, bv.d];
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
      other.birthLine = bv.label; other.lunarText = bv.lunarText; other.calType = bv.cal;
      var rel = relEl.value;
      var compat = window.SajuEngine.computeCompat(S.calc, other, rel);
      var report = window.SajuReport.buildCompatMarkdown(S.calc, other, compat, rel, { tone: S.tone });
      var used = useCompatCredit(S.calc, other, rel);
      S.compatOther = other; S.compat = compat; S.compatReport = report; S.compatRel = rel;
      renderCompatSection();
      var open = compatOpen(S.calc, other, rel);
      var target = open ? $('#compatBody') : $('#compatTeaser');
      if (target) target.scrollIntoView({ block: 'start' });
      toast(used ? ('궁합 이용권 1건을 썼습니다 · ' + compat.score + '점')
        : (open ? ('궁합 계산이 끝났습니다 · ' + compat.score + '점')
          : ('궁합 ' + compat.score + '점 · 정밀 궁합은 3단계 잠김')));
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
      '<div class="pc-meta">' + esc(birthLine(calc)) +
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
    var sp = (S.tone === 'spicy' && window.SajuTone && window.SajuTone.spicyText) ? window.SajuTone.spicyText : function (x) { return x; };
    var lines = [];
    lines.push('중심 기운 <b>' + esc(EN[c.meEl]) + ' ↔ ' + esc(EN[c.otherEl]) + '</b> — ' + esc(c.dayRel.label));
    var cf = (c.conflicts && c.conflicts[0]) ? sp(c.conflicts[0].title) : '';
    var fl = (c.fills && c.fills[0]) ? sp(c.fills[0].title) : '';
    if (cf) lines.push('가장 먼저 부딪히는 지점: <b>' + esc(cf) + '</b>');
    else if (fl) lines.push('가장 크게 채워 주는 지점: <b>' + esc(fl) + '</b>');
    lines.push('<b>' + esc(c.band) + '</b> — ' + esc(sp(c.bandNote)));
    return '<ul class="compat-three">' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>';
  }

  function renderCompatExit() {
    var box = $('#compatExit');
    if (!box) return;
    var d = S.mainCompat;
    if (!d || S.mode !== 'compat') { box.hidden = true; box.innerHTML = ''; return; }
    var c = d.compat;
    var open = compatOpen(d.me, d.other, d.rel);
    var html = '<div class="sec-head"><h2>2인 궁합 결과</h2>' +
      '<span class="tag">' + (open ? (betaTrial() ? '무료 체험판' : '3단계 열림') : '무료 맛보기') + '</span>' +
      '<span class="hint">' + esc(REL_LABEL[d.rel] || '') + ' · ' +
        (open ? (betaTrial() ? '무료 체험판 · 전부 열림' : '이 조합 1건 열림') : '이 조합은 아직 잠김') + '</span></div>' +
      '<div data-free30-slot class="no-print"></div>' +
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
      '</div>' +
      shareBoxHtml('compat');
    if (open) {
      html += '<article class="report compat-report" id="compatBodyMain"></article>';
      if (S.tier >= 1) {
        html += '<div class="btn-row"><button class="btn btn-ghost" type="button" id="mainOpenReport">내 사주 6장 리포트 · 합본 PDF 열기</button></div>';
      }
    } else {
      html += pairLockHtml(d.me, d.other);
    }
    box.innerHTML = html;
    box.hidden = false;
    if (open) {
      var body = $('#compatBodyMain');
      if (body) body.innerHTML = mdToHtml(d.full.markdown);
      var b2 = $('#mainOpenReport');
      if (b2) b2.onclick = openReport;
    } else {
      $$('#compatExit [data-need]').forEach(function (b) {
        b.onclick = function () { openPay(parseInt(b.getAttribute('data-need'), 10)); };
      });
    }
    refreshFree30Slots();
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
    var bv = birthValue('me');
    var genderEl = $('#inputForm input[name=gender]:checked');
    var pName = $('#pName').value.trim();
    var pbv = birthValue('other');
    var pGenderEl = $('#compatFields input[name=pGender]:checked');
    var relEl = $('#compatFields input[name=mRel]:checked');
    var slot = $('#birthTimeSelect').value;
    var pSlot = $('#pTime').value;
    if (!name) { err.textContent = '내 이름을 입력해 주세요'; return; }
    if (/[<>]/.test(name)) { err.textContent = '이름에 사용할 수 없는 문자가 있습니다'; return; }
    if (!bv.ok) { err.textContent = '내 생년월일: ' + bv.msg; return; }
    if (!genderEl) { err.textContent = '내 성별을 선택해 주세요'; return; }
    if (!pName) { err.textContent = '상대방 이름을 입력해 주세요'; return; }
    if (/[<>]/.test(pName)) { err.textContent = '이름에 사용할 수 없는 문자가 있습니다'; return; }
    if (!pbv.ok) { err.textContent = '상대방 생년월일: ' + pbv.msg; return; }
    if (!pGenderEl) { err.textContent = '상대방 성별을 선택해 주세요'; return; }
    if (!relEl) { err.textContent = '관계 유형을 선택해 주세요'; return; }
    var btn = $('#submitBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>두 사람 글자를 맞대어 보는 중';
    try {
      var me = window.SajuEngine.compute(parsePerson(name, bv.solar, slot, genderEl.value));
      var other = window.SajuEngine.compute(parsePerson(pName, pbv.solar, pSlot, pGenderEl.value));
      me.birthLine = bv.label; me.lunarText = bv.lunarText; me.calType = bv.cal;
      other.birthLine = pbv.label; other.lunarText = pbv.lunarText; other.calType = pbv.cal;
      var rel = relEl.value;
      var compat = window.SajuEngine.computeCompat(me, other, rel);
      var full = window.SajuReport.buildCompatMarkdown(me, other, compat, rel, { tone: S.tone });
      S.calc = me;
      S.summary = toneSummary(me);
      S.reportId = hashPerson(me);
      S.report = null;
      S.tier = effectiveTier(me);
      var used = useCompatCredit(me, other, rel);
      S.compatOther = other; S.compat = compat; S.compatReport = full; S.compatRel = rel;
      S.mainCompat = { me: me, other: other, compat: compat, full: full, rel: rel };
      renderCompatExit();
      var box = $('#compatExit');
      if (box && !box.hidden) box.scrollIntoView({ block: 'start' });
      toast(used ? ('궁합 이용권 1건을 썼습니다 · ' + compat.score + '점')
        : ('궁합 ' + compat.score + '점 · ' + REL_LABEL[rel] +
          (compatOpen(me, other, rel) ? ' (3단계 열림)' : ' (정밀 궁합은 잠김)')));
    } catch (e2) {
      err.textContent = e2.message;
    } finally {
      btn.disabled = false; btn.textContent = modeLabel();
    }
  }

  /* ── 선착순 30명 무료 전체 체험 ────────────────────────── */
  var F30 = { count: null, local: false, listening: false, timedOut: false };

  function free30Status() {
    if (betaTrial()) return 'beta';
    if (S.freePass) return 'claimed';
    if (!paidMode()) return 'paidsoon';
    if (FREE30_MANUAL_CLOSED) return 'full';
    if (F30.count === null) return 'unknown';
    return F30.count >= FREE_MAX ? 'full' : 'open';
  }
  function free30Left() {
    if (F30.count === null) return null;
    return Math.max(0, FREE_MAX - F30.count);
  }
  function free30CountText() {
    var left = free30Left();
    return left === null ? '남은 자리 확인 중' : ('남은 자리 ' + left + ' / ' + FREE_MAX + '명');
  }
  function free30BarHtml() {
    var st = free30Status();
    if (st === 'beta') {
      return '<div class="free30 on-beta">' +
        '<div class="f30-top"><b>🎁 무료 체험판 전체 오픈 중</b><span class="f30-count">BETA</span></div>' +
        '<div class="f30-sub">지금은 <b>사주 6장 · 2인 궁합 · PDF</b>까지 결제 없이 전부 이용하실 수 있어요. 회원가입도, 결제도 필요 없습니다.</div>' +
        '</div>';
    }
    if (st === 'paidsoon') {
      return '<div class="free30 on-locked">' +
        '<div class="f30-top"><b>🔒 지금은 무료 요약만 열려 있어요</b><span class="f30-count">무료 오픈</span></div>' +
        '<div class="f30-sub">여덟 글자 · 6가지 요약 · <b>몸에서 약한 곳까지 무료</b>입니다. ' +
        '1~6장 리포트 · 2인 정밀 궁합 · PDF는 <b>결제(계좌이체·카드) 준비 중</b>이라 지금은 잠겨 있어요. ' +
        '강연장에서 받은 패스 코드가 있으면 잠금 화면에서 바로 열 수 있습니다.</div>' +
        '</div>';
    }
    if (st === 'claimed') {
      return '<div class="free30 on-claimed">' +
        '<div class="f30-top"><b>무료 전체 체험 열림</b><span class="f30-count">참여 완료</span></div>' +
        '<div class="f30-sub">사주 6장 · 2인 궁합 · PDF가 이 브라우저에서 전부 열립니다. 지금 보시는 사주와 궁합도 바로 열렸습니다.' +
          (F30.local ? ' (지금은 자리 확인이 안 되어 이 기기에만 열어 두었고, 연결되면 자동으로 자리를 잡습니다.)' : '') +
        '</div></div>';
    }
    if (st === 'full') {
      /* 2026-12-21: 첫 화면 상단 '선착순 30명 무료 체험이 마감되었습니다' 배너 박스 제거.
         마감 상태에서는 안내 배너를 그리지 않는다. (다른 상태·결제·패스 코드에는 영향 없음) */
      return '';
    }
    return '<div class="free30">' +
      '<div class="f30-top"><b>선착순 30명 무료 전체 체험</b><span class="f30-count">' + free30CountText() + '</span></div>' +
      '<div class="f30-sub">자리가 남아 있으면 <b>사주 6장 + 2인 궁합 + PDF</b>를 결제 없이 전부 열어 드립니다. 한 브라우저당 1번입니다.</div>' +
      '<button class="btn btn-main f30-btn" type="button" data-free30>선착순 무료 전체 체험 열기</button>' +
      '</div>';
  }
  function free30MiniHtml() {
    var st = free30Status();
    if (st === 'beta') return '<div class="free30-mini on-beta">🎁 무료 체험판 전체 오픈 중 — 사주 6장·2인 궁합·PDF 전부 무료</div>';
    if (st === 'paidsoon') return '<div class="free30-mini on-locked">🔒 무료 요약까지 오픈 · 유료 리포트는 결제 준비 중</div>';
    if (st === 'claimed') return '<div class="free30-mini on-claimed">무료 전체 체험 열림 — 사주 6장·궁합·PDF 전부 무료</div>';
    if (st === 'full') return '';
    return '<button class="free30-mini" type="button" data-free30>선착순 30명 무료 전체 체험 열기 · ' + free30CountText() + '</button>';
  }
  /* ── 주간 사주 메일 CTA(?tier=...) 안내 배지 ───────────────── */
  function entryBarHtml() {
    var t = S.entryTier;
    if (!t) return '';
    if (!betaTrial() && t <= S.tier) return '';   /* 이미 열려 있으면 안내를 지운다 */
    var price = TIERS[t].price.toLocaleString('ko-KR') + '원';
    var sub = betaTrial()
      ? '지금은 <b>무료 체험판</b>이라 이 리포트(사주 1~6장 전체)를 결제 없이 바로 보실 수 있습니다. 정식 오픈 가격은 ' + price + '입니다.'
      : (paidMode()
        ? '아래에 생년월일을 넣고 <b>결과 보기</b>를 누르면 <b>' + price + '</b> 결제창' + (bankReady() && !payOpen() ? '(계좌이체)' : '') + '으로 바로 이어집니다.'
        : '무료 요약(여덟 글자·6가지·건강 핵심)은 바로 보실 수 있습니다. 이 리포트는 <b>' + price + '</b> 단계이고, 지금은 <b>결제 준비 중</b>입니다.');
    return '<div class="eb-top"><span class="eb-badge">주간 사주 특별 연결</span><span class="eb-price">' + price + '</span></div>' +
      '<div class="eb-title">' + esc(entryTierName(t)) + '</div>' +
      '<div class="eb-sub">' + sub + '</div>';
  }
  function renderEntryBar() {
    var el = $('#entryBar');
    if (el) el.innerHTML = entryBarHtml();
  }

  function refreshFree30Slots() {
    var bar = $('#free30Bar');
    if (bar) {
      var barHtml = free30BarHtml();
      bar.innerHTML = barHtml;
      bar.hidden = !barHtml;
    }
    renderEntryBar();
    $$('[data-free30-slot]').forEach(function (el) { el.innerHTML = free30MiniHtml(); });
    var wrap = $('#payBody .free30-mini-wrap');
    if (wrap) wrap.innerHTML = free30MiniHtml();
  }

  function free30ApplyCount(n) {
    if (typeof n === 'number' && n >= 0) F30.count = n;
    refreshFree30Slots();
  }

  function startFree30() {
    /* 베타 체험판 기간에는 자리 세기(Firebase 읽기)도 하지 않는다. 기존 22건 기록은 그대로 둔다. */
    if (betaTrial()) { F30.count = null; refreshFree30Slots(); return; }
    /* 무료만 오픈(2026-12-07): PG 오픈 전에는 옛 무료 패스를 되살리지 않는다.
       안 그러면 12/2 선착순 참여 브라우저에서 유료 리포트가 그대로 열려 "무료만" 잠금이 깨진다. */
    if (!payOpen()) { F30.count = null; refreshFree30Slots(); return; }
    var pass = readFreePass();
    if (pass) { S.freePass = true; F30.local = pass.mode === 'local'; }
    if (FREE30_MOCK && typeof FREE30_MOCK.get === 'function') {
      var r = null;
      try { r = FREE30_MOCK.get(); } catch (e) { r = null; }
      F30.count = (r && typeof r.count === 'number') ? r.count : null;
      refreshFree30Slots();
      return;
    }
    var database = initFB();
    if (!database) { F30.count = null; refreshFree30Slots(); return; }
    if (F30.listening) return;
    F30.listening = true;
    try {
      database.ref(FB_FREE30).on('value', function (snap) {
        var v = snap.val() || {};
        var claims = (v && v.claims && typeof v.claims === 'object') ? v.claims : {};
        var mine = claims[uid()];
        F30.count = Object.keys(claims).length;
        if (mine && !S.freePass) {
          /* 서버에 내 참여 기록이 있으면(브라우저 저장소를 지운 경우 등) 체험을 되살린다 */
          ls(FREE_PASS_KEY, JSON.stringify({ uid: uid(), ts: mine, mode: 'db' }));
          S.freePass = true;
          F30.local = false;
          applyFreeToView(false);
        }
        refreshFree30Slots();
      }, function () {
        F30.count = null;
        refreshFree30Slots();
      });
    } catch (e) {
      F30.count = null;
      refreshFree30Slots();
    }
  }

  /* 자리 1개를 잡는다. 실패(오프라인·차단·시간초과)해도 에러 없이 이 기기에서만 열어 준다. */
  function claimFree30() {
    return new Promise(function (resolve) {
      if (FREE30_MANUAL_CLOSED) { resolve({ full: true, count: FREE_MAX }); return; }
      var uidv = uid();
      if (FREE30_MOCK && typeof FREE30_MOCK.claim === 'function') {
        try {
          Promise.resolve(FREE30_MOCK.claim(uidv)).then(function (r) { resolve(r || { ok: true }); },
            function () { resolve({ ok: true, local: true, count: F30.count }); });
        } catch (e) { resolve({ ok: true, local: true, count: F30.count }); }
        return;
      }
      var database = initFB();
      if (!database) { resolve({ ok: true, local: true, count: F30.count }); return; }
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        resolve({ ok: true, local: true, count: F30.count });
      }, 6000);
      try {
        database.ref(FB_FREE30).transaction(function (cur) {
          var v = (cur && typeof cur === 'object') ? cur : {};
          var claims = (v.claims && typeof v.claims === 'object') ? v.claims : {};
          if (claims[uidv]) return { claims: claims, count: Object.keys(claims).length };
          if (Object.keys(claims).length >= FREE_MAX) return;   /* 중단 → 마감 */
          claims[uidv] = Date.now();
          return { claims: claims, count: Object.keys(claims).length };
        }, function (err, committed, snap) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          if (err) { resolve({ ok: true, local: true, count: F30.count }); return; }
          var val = (snap && snap.val && snap.val()) || {};
          var claims = (val && val.claims && typeof val.claims === 'object') ? val.claims : {};
          var n = Object.keys(claims).length;
          if (!claims[uidv]) { resolve({ full: n >= FREE_MAX, count: n }); return; }
          resolve({ ok: true, count: n });
        }, false);
      } catch (e) {
        clearTimeout(timer);
        if (!done) { done = true; resolve({ ok: true, local: true, count: F30.count }); }
      }
    });
  }

  function freeModalHtml() {
    return '<div class="free-box">' +
        '<div class="f30-big">선착순 <b>30명</b> 전체 무료</div>' +
        '<div class="f30-now">' + free30CountText() + ' · 지금 참여하면 바로 열립니다</div>' +
        '<ul class="pay-list">' +
          '<li><i class="ok">✓</i>사주 6장 리포트 전체 (1~6장 · 약 3만 6천 자)</li>' +
          '<li><i class="ok">✓</i>2인 정밀 궁합 (연인·가족·직장) — 이 브라우저에서 전부</li>' +
          '<li><i class="ok">✓</i>PDF 저장 · 사주 6장 + 궁합 합본</li>' +
          '<li><i class="ok">✓</i>결제 없음 · 패스 코드 필요 없음</li>' +
        '</ul>' +
        '<div class="pay-note2">한 브라우저당 1번 참여할 수 있습니다. 참여하면 <b>무작위 식별값과 참여 시각</b>만 저장되고, 이름·생년월일·태어난 시간은 저장되지 않습니다. 30자리가 차면 자동으로 마감되고 이후에는 건당 결제로 열립니다.</div>' +
        '<label class="consent"><input type="checkbox" id="freeAgree" />' +
          '<span><b>[필수]</b> 이용약관·개인정보 안내에 동의합니다. 무료 체험 참여 기록(무작위 식별값·시각)이 저장되는 것에 동의합니다.<br />무료로 받은 리포트도 개인 사용 범위이며, 복제·재판매는 금지됩니다.</span></label>' +
        '<div class="legal-links mini">' +
          '<button type="button" data-legal="terms">이용약관</button><span>·</span>' +
          '<button type="button" data-legal="privacy">개인정보처리방침</button>' +
        '</div>' +
        '<div class="err" id="freeErr" role="alert"></div>' +
        '<button class="btn btn-main" type="button" id="freeGo">선착순 무료 전체 체험 시작</button>' +
        '<div class="help" style="margin-top:8px">문의: ' + BIZ.mail + ' · 메일 주시면 ' + TEL_CTA + '</div>' +
      '</div>';
  }

  function openFree() {
    if (betaTrial()) { toast('무료 체험판이라 사주 6장·궁합·PDF가 이미 전부 열려 있습니다'); return; }
    if (S.freePass) { toast('이미 무료 전체 체험이 열려 있습니다'); return; }
    var st = free30Status();
    if (st === 'full') { toast('선착순 30명 무료 체험이 마감되었습니다'); return; }
    S.payTarget = 3;
    S.payPair = pendingPair();
    $('#payTitle').textContent = '선착순 30명 무료 전체 체험';
    $('#payBody').innerHTML = freeModalHtml();
    $('#payModal').classList.add('on');
    $$('#payBody [data-legal]').forEach(function (b) {
      b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
    });
    $('#freeGo').onclick = openFreeClaim;
    $('#freeAgree').onchange = function () { var e = $('#freeErr'); if (e) e.textContent = ''; };
  }

  function openFreeClaim() {
    var err = $('#freeErr');
    var btn = $('#freeGo');
    if (!err || !btn) return;
    err.textContent = '';
    var agree = $('#freeAgree');
    if (!agree || !agree.checked) { err.innerHTML = '이용약관·개인정보 안내에 <b>동의</b>해야 시작할 수 있습니다.'; return; }
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>자리를 확인하는 중…';
    claimFree30().then(function (res) {
      if (res && res.full) {
        F30.count = Math.max(FREE_MAX, res.count || FREE_MAX);
        refreshFree30Slots();
        err.innerHTML = '선착순 30명 무료 체험이 <b>마감</b>되었습니다. 지금은 건당 결제(또는 패스 코드)로 열 수 있어요.';
        btn.disabled = false;
        btn.textContent = '닫기';
        btn.onclick = closePay;
        return;
      }
      grantFreePass(res && res.local ? 'local' : 'db');
      F30.local = !!(res && res.local);
      if (res && typeof res.count === 'number') F30.count = res.count;
      closePay();
      applyFreeToView(true);
      toast('무료 전체 체험이 열렸습니다 — 사주 6장·궁합·PDF 전부');
    });
  }

  /* 무료 체험 패스를 화면에 반영 */
  function applyFreeToView(notify) {
    if (S.calc) S.tier = effectiveTier(S.calc);
    refreshUnlockViews();
    if (notify === false) return;
    refreshFree30Slots();
  }

    /* ── 계좌이체 안내 블록 ───────────────────────────────────
   * 결제 모달 안에서만 보인다. 금액·상품은 기존 tier(5,900·9,900·12,900원)를 그대로 쓴다.
   */
  var BANK_DEMO = { bank: '○○은행', number: '000-000-000000', holder: '○○○' };

  function bankPayHtml(t) {
    if (!bankPayEnabled()) return '';
    var demo = false;
    if (!bankReady()) {
      /* 진영님·지니 확인용 견본 — ?pay=1&bankdemo=1 일 때만, 실제 계좌가 아닌 빈칸으로 보여 준다.
         일반 손님 화면에는 계좌가 채워지기 전까지 이 블록이 아예 나오지 않는다. */
      if (!(S.payPreview && S.bankDemo)) return '';
      demo = true;
    }
    var A = demo ? BANK_DEMO : BANK;
    var T = TIERS[t];
    var price = won(T.price);
    var what = (t === 3)
      ? (S.payPair
        ? esc(S.payPair.me.name) + ' 님 ↔ ' + esc(S.payPair.other.name) + ' 님 궁합 1건'
        : '2인 궁합 1건(상대를 정하면 처음 계산한 조합에 쓰입니다)')
      : esc(S.calc ? S.calc.name : '입력한 분') + ' 님 사주 1건';
    var head = '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0 0 7px">' +
      '<b style="font-size:13px;color:#fff2d2">🏦 계좌이체로 열기</b>' +
      '<span style="font-size:12.5px;color:#e6c27a;font-weight:800;white-space:nowrap">' + price + '</span></div>';
    var boxStyle = 'margin:0 0 12px;padding:11px 12px;border-radius:11px;' +
      'border:1px solid rgba(230,194,122,.5);background:rgba(255,214,110,.07)';

    /* 계좌 값이 아직 비어 있을 때 — 화면에는 아무것도 띄우지 않는다.
       계좌 없이 '준비 중' 블록만 보이면 결제판처럼 보이기만 하고 살 수는 없다.
       (견본 미리보기 demo 일 때만 예외) */
    if (!bankReady() && !demo) return '';

    var smsBody = encodeURIComponent('사주 ' + price + ' 입금했어요 · 이름: ');
    return '<div class="pay-bank" style="' + boxStyle + '">' + head +
      (demo ? '<div style="font-size:10.8px;color:#f0b7b7;margin:0 0 7px">미리보기 — 아래 계좌는 실제 계좌가 아닌 견본입니다.</div>' : '') +
      '<div style="font-size:11.6px;line-height:1.7;color:#efe2c6;margin-bottom:8px">' +
        '입금하실 것 — <b style="color:#ffe6a8">' + esc(T.label + ' · ' + what) + '</b></div>' +
      '<div style="padding:10px;border-radius:10px;border:1px dashed rgba(230,194,122,.5);background:rgba(0,0,0,.3);margin-bottom:9px">' +
        '<div style="font-size:12.4px;color:#fff2d2;line-height:1.75"><b>' + esc(A.bank) + '</b> ' +
          '<span style="letter-spacing:.4px">' + esc(A.number) + '</span><br />예금주 <b>' + esc(A.holder) + '</b></div>' +
        '<button type="button" class="btn btn-ghost" data-bank-copy="' + esc(A.bank + ' ' + A.number) + '" ' +
          'style="width:auto;margin-top:8px;padding:8px 12px;font-size:11.5px">계좌번호 복사</button>' +
      '</div>' +
      '<div style="font-size:11px;line-height:1.65;color:#f7e3b0;margin:0 0 9px">' +
        '⏱ 입금 확인 후 <b style="color:#ffe6a8">보통 10분 안에</b> 카톡·문자로 이용 코드를 보내드립니다. <span style="color:#cfc4e8">(확인되는 대로 순차 발송)</span></div>' +
      '<ol style="margin:0 0 8px;padding-left:17px;font-size:11.4px;line-height:1.8;color:#efe2c6">' +
        '<li>위 계좌로 <b style="color:#ffe6a8">' + price + '</b>을 입금해 주세요.</li>' +
        '<li><b style="color:#ffe6a8">입금자명을 신청하신 이름과 똑같이</b> 넣어 주세요. 확인되는 대로 바로 열어 드립니다.</li>' +
        '<li>입금하시면 <b style="color:#ffe6a8">확인 즉시 이용권 코드(링크)</b>를 보내 드려요. 받은 링크를 열거나 아래 칸에 붙여넣으면 이 사주가 바로 열립니다. ' +
          '<a href="sms:01085447009?body=' + smsBody + '" style="color:#e6c27a;text-decoration:underline">카톡·문자로 한 줄</a> 남겨 주시면 더 빠릅니다.</li>' +
      '</ol>' +
      '<div style="font-size:11px;line-height:1.7;color:#cfc4e8;border-top:1px solid rgba(230,194,122,.25);padding-top:8px">' +
        '⏱ ' + esc(BANK.when) + '<br />' +
        '<b>현금영수증</b> 발급해 드립니다 — 입금 후 카톡·메일에 휴대폰번호나 사업자등록번호를 남겨 주세요.<br />' +
        '<b>환불</b> — 리포트를 열기 전에는 7일 이내 전액 환불, 이용권 코드로 여는 순간부터는 디지털 콘텐츠 제공이 시작되어 환불이 제한됩니다(전자상거래법 제17조 제2항).<br />' +
        '<b>사업자</b> ' + esc(BIZ.name) + ' · 대표 ' + esc(BIZ.ceo) + ' · 사업자등록번호 ' + esc(BIZ.num) +
        ' · 통신판매업신고 ' + esc(BIZ.mopt) + ' · ' + esc(BIZ.addr) + ' · 문의 ' + esc(BIZ.mail) +
      '</div></div>';
  }

  /* ── 결제·잠금 해제 모달 ──────────────────────────────── */
  function payBodyHtml(t) {
    var T = TIERS[t];
    var features = PLANS.filter(function (p) { return p.tier === t; })[0];
    var pair = (t === 3) ? S.payPair : null;
    var what = t === 3
      ? (pair ? '<b>' + esc(pair.me.name) + ' 님 ↔ ' + esc(pair.other.name) + ' 님</b> 궁합 1건' : '<b>궁합 1건</b> (상대를 정하면 처음 계산한 조합에 쓰입니다)')
      : '<b>' + esc(S.calc ? S.calc.name : '입력한 분') + ' 님</b> 사주 1건';
    var soonHtml = paidMode()
      ? '<div class="pay-soon"><b>' + (payOpen() ? '24시간 카드 결제로 바로 열기' : esc(T.name) + ' 열기') + '</b>' +
        '<span>' + (payOpen()
          ? '이지페이(KICC) 카드 결제 · 승인 즉시 열립니다.' +
            (bankReady() ? ' 카드가 안 될 때만 아래 <b>계좌이체 · 이용권 코드</b>를 펼쳐 쓰세요.' : '')
          : (bankReady()
            ? '아래 <b>계좌이체</b>로 입금하시면 확인 후 <b>이용권 코드</b>를 보내 드려요. 받은 코드를 넣으면 이 단계가 바로 열립니다.'
            : '카드로 결제하면 이 단계가 바로 열립니다. 결제는 <b>이지페이(KICC)</b> 결제창에서 안전하게 진행됩니다.')) + '</span></div>'
      : (testPayMode()
        ? '<div class="pay-soon"><b>지금은 무료 요약만 열려 있어요</b>' +
          '<span>카드 결제는 <b>이지페이(KICC) 테스트(심사용)</b>입니다. 아래 <b>카드로 바로 결제하기</b>를 누르면 테스트 결제창이 열리고, ' +
          '테스트 결제를 마쳐도 유료 리포트는 <b>정식 오픈 전까지 열리지 않습니다.</b> ' +
          '강연장에서 받은 <b>패스 코드</b>가 있으면 아래에서 바로 열 수 있습니다.</span></div>'
        : '<div class="pay-soon"><b>지금은 무료 요약만 열려 있어요</b>' +
          '<span><b>카드 결제(PG) 오픈 준비 중</b>입니다. 일반 결제로는 이 단계가 열리지 않아요. ' +
          '강연장에서 받은 <b>패스 코드</b>가 있으면 아래에서 바로 열 수 있습니다.</span></div>');
    return soonHtml +
      '<div class="pay-plan"><b>' + T.name + '</b><span>' + won(T.price) + '</span></div>' +
      '<div class="pay-unit">이용권 <b>1건</b> · ' + what + '</div>' +
      (features ? '<ul class="pay-list">' + features.features.filter(function (f) { return f[1]; }).map(function (f) {
        return '<li><i class="ok">✓</i>' + esc(f[0]) + '</li>';
      }).join('') + '</ul>' : '') +
      '<div class="pay-note">' +
        (paidMode()
          ? (payOpen() && bankReady()
            ? '결제 금액은 <b>' + won(T.price) + '</b>(부가세 포함). <b>카드 결제</b>는 승인 즉시, <b>계좌이체</b>는 입금 확인 후 <b>이용권 코드</b>로 이 사주 <b>1건</b>에 ' + esc(T.label) + '가 열립니다.'
            : (bankReady()
              ? '계좌이체 금액은 <b>' + won(T.price) + '</b>(부가세 포함)입니다. 입금 확인 후 보내 드리는 <b>이용권 코드</b>를 넣으면 이 사주 <b>1건</b>에 ' + esc(T.label) + '가 열립니다.'
              : '결제 금액은 <b>' + won(T.price) + '</b>(부가세 포함)입니다. 결제가 확인되면 이 사주 <b>1건</b>에 ' + esc(T.label) + '가 바로 열립니다.'))
          : (testPayMode()
            ? '<b>심사용 테스트 결제</b>입니다. 실제 돈이 나가지 않습니다. 결제를 마쳐도 이 단계는 <b>정식 오픈 후</b>에 열리고, <b>패스 코드</b>가 있으면 지금 바로 열립니다.'
            : '카드 정보를 받지 않습니다. <b>패스 코드</b>로만 열리고, 결제는 심사·계약이 끝난 뒤 열립니다.')) +
      '</div>' +
      '<div class="pay-note2">' +
        '<b>1건 기준 안내</b> — 이용권은 <b>1건</b>입니다. 1건 = 입력한 <b>1인</b>의 사주(1·2단계) 또는 <b>2인 조합 1건</b>의 궁합(3단계)입니다. ' +
        '다른 사람의 사주를 보거나 다른 상대방과 궁합을 보려면 <b>건당 새로 결제</b>합니다. 같은 사람·같은 조합을 다시 볼 때는 열린 단계가 이 브라우저에 유지됩니다.' +
      '</div>' +
      '<div class="free30-mini-wrap">' + free30MiniHtml() + '</div>' +
      '<label class="consent"><input type="checkbox" id="payAgree" />' +
        '<span><b>[필수]</b> 이용약관 및 디지털 콘텐츠 환불 규정에 동의합니다.<br />' +
        '본 상품은 결제 즉시 생성·열람되는 디지털 콘텐츠로, 열람 전에는 7일 이내 청약철회(전액 환불)가 가능하나 콘텐츠 열람·제공이 개시된 이후에는 환불이 제한됩니다(전자상거래법 제17조 제2항).</span></label>' +
      '<div class="legal-links mini">' +
        '<button type="button" data-legal="terms">이용약관</button><span>·</span>' +
        '<button type="button" data-legal="refund">환불규정</button><span>·</span>' +
        '<button type="button" data-legal="privacy">개인정보처리방침</button>' +
      '</div>' +
      (cardPayEnabled()
        ? '<div class="pay-card-hero">' +
            '<button class="btn btn-main pay-card-btn" type="button" id="payCard">' +
              '<span class="pcb-main">카드로 바로 결제하기</span>' +
              '<span class="pcb-sub">' + (payOpen() ? '이지페이(KICC) · 신용·체크카드 · 24시간 언제든 바로' : (testPayMode() ? '이지페이(KICC) 테스트(심사용)' : '')) + '</span>' +
            '</button>' +
            '<div class="pay-card-note">승인 즉시 이 단계가 열립니다 · 카드 정보는 결제사가 직접 처리합니다</div>' +
          '</div>'
        : '<button class="btn btn-ghost" type="button" id="payCard" disabled style="margin-top:8px">카드로 결제하기 (PG 오픈 준비 중)</button>') +
      '<div class="err" id="payErr" role="alert"></div>' +
      '<details class="pay-alt" id="payAlt">' +
        '<summary><span>카드가 안 될 때 / 계좌이체로 결제하기</span><i aria-hidden="true">▾</i></summary>' +
        '<div class="pay-alt-body">' +
          bankPayHtml(t) +
          '<div class="pay-code-label">강연장 패스 코드 · 이용권 코드로 열기</div>' +
          '<div class="code-row"><input type="text" id="payCode" placeholder="이용권 코드 또는 패스 코드" autocomplete="off" maxlength="400" />' +
            '<button class="btn btn-ghost" type="button" id="payApply">열기</button></div>' +
          '<div class="err" id="payErrAlt" role="alert"></div>' +
        '</div>' +
      '</details>' +
      '<div class="help" style="margin-top:8px">결제·환불 문의: ' + BIZ.mail + ' · 메일 주시면 ' + TEL_CTA + ' (' + BIZ.name + ' · 대표 ' + BIZ.ceo + ')</div>';
  }

  /* 3단계 결제가 열어 줄 궁합 조합 — 모달을 연 시점의 조합을 붙잡아 둔다 */
  function pendingPair() {
    if (S.calc && S.compatOther) return { me: S.calc, other: S.compatOther, rel: S.compatRel };
    return null;
  }

  function openPay(t) {
    t = parseInt(t, 10);
    if (!(t >= 1 && t <= 3)) t = 1;
    /* ?pay=1 미리보기(진영님·지니 확인용)에서는 잠금 상태와 상관없이 결제창을 연다.
       결제창을 여는 것뿐, 열리는 단계는 없다(코드가 있어야 열린다). */
    if (!S.payPreview) {
      if (t === 3 && S.freePass) { toast('무료 전체 체험이 열려 있어 궁합도 전부 열려 있습니다'); return; }
      if (t <= S.tier) { toast('이미 열려 있는 단계입니다'); return; }
      if (t === 3 && creditsFor(S.calc) > 0) {
        var p0 = pendingPair();
        if (p0) {
          useCompatCredit(p0.me, p0.other, p0.rel);
          S.tier = effectiveTier(S.calc);
          refreshUnlockViews();
          toast('보관 중인 궁합 이용권 1건으로 이 조합을 열었습니다');
        } else {
          toast('궁합 이용권 1건이 이미 있습니다. 상대를 입력하면 첫 조합에 바로 쓰입니다');
        }
        return;
      }
    }
    S.payTarget = t;
    S.payPair = (t === 3) ? pendingPair() : null;
    $('#payTitle').textContent = paidMode() ? (TIERS[t].name + ' 열기')
      : (testPayMode() ? (TIERS[t].name + ' · 테스트 결제') : (TIERS[t].label + ' · 오픈 준비 중'));
    $('#payBody').innerHTML = payBodyHtml(t);
    $('#payModal').classList.add('on');
    $$('#payBody [data-bank-copy]').forEach(function (b) {
      b.onclick = function () {
        copyText(b.getAttribute('data-bank-copy')).then(function () { toast('계좌번호를 복사했습니다'); },
          function () { toast('복사가 막혔습니다. 번호를 길게 눌러 선택해 주세요'); });
      };
    });
    $$('#payBody [data-legal]').forEach(function (b) {
      b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
    });
    $('#payApply').onclick = applyCode;
    $('#payCode').onkeydown = function (e) { if (e.key === 'Enter') applyCode(); };
    var cardBtn = $('#payCard');
    if (cardBtn && cardPayEnabled()) cardBtn.onclick = function () { payByCard(t); };
    /* 카드 결제가 주 버튼이라 이용권 코드 칸으로 자동 포커스하지 않는다(모달은 맨 위부터). */
    var mi = document.querySelector('#payModal .modal-inner');
    if (mi) mi.scrollTop = 0;
  }
  function closePay() { $('#payModal').classList.remove('on'); }

  function applyCode() {
    var err = ($('#payErrAlt') || $('#payErr'));
    err.textContent = '';
    var agree = $('#payAgree');
    if (!agree || !agree.checked) { err.innerHTML = '이용약관 및 환불 규정에 <b>동의</b>해야 열 수 있습니다.'; return; }
    var typed = ($('#payCode').value || '').trim();
    if (!typed) { err.textContent = '이용권 코드나 패스 코드를 넣어 주세요'; return; }
    /* 계좌이체 이용권 코드(v1.…)는 형식이 달라 먼저 본다 */
    if (typed.indexOf('v1.') === 0) { redeemBankCode(typed, true); return; }
    var raw = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
    var got = PASSCODES[raw];
    if (!got) { err.textContent = '코드가 맞지 않습니다. 강연장에서 안내한 코드나 카카오톡으로 받은 이용권 코드를 다시 확인해 주세요.'; return; }
    var asked = S.payTarget;
    saveUnlockCode(S.calc, raw);
    grantTier(got, got === 3 ? S.payPair : null);
    closePay();
    if (got < asked) {
      toast(TIERS[got].label + '만 열렸습니다. ' + TIERS[asked].label + '은 아직 잠겨 있어요.');
    } else if (got === 3) {
      toast('3단계가 열렸습니다 — 사주 6장과 ' + (S.payPair ? '이 궁합 조합' : '궁합 1건 이용권') + '이 열렸습니다.');
    } else {
      toast(TIERS[got].label + '가 열렸습니다. 잠긴 장이 바로 풀립니다.');
    }
  }

  /* ── 계좌이체 이용권 코드 ───────────────────────────────────────────────
   * 코드 = 결제 서버(work/saju-payment)가 이미 검증하는 HMAC 이용권 토큰과 같은 형식
   *        v1.<payload(base64url JSON)>.<서명 base64url>
   *        payload = { t:단계, p:발급참조, a:금액, iat, exp }
   * 발급은 work/saju-bank/gen_code.js 만 한다 — 서명 비밀값은 브라우저에 없다.
   * 그래서 AI 맞춤 해석 요청도 이 토큰을 그대로 서버에 넘기고, 서버가 검증하고 만든다.
   * 위조의 최종 경계는 서버이고, 아래 등록부가 1회용·만료를 담당한다.
   *
   * 등록부: Firebase rooms/saju_bank/codes/<sha256(code) 앞 24자> = { t, exp, ref, used }
   *   코드 원문이 아니라 해시만 올리므로 DB를 통째로 읽어도 코드는 알 수 없다.
   *   한계(정적 페이지): DB 쓰기 규칙이 열려 있어 등록부를 직접 꾸며 낼 수 있다면
   *   AI 없이 화면 잠금만 풀 수 있다. AI는 서명 검증을 통과해야 하므로 비용·본문은 막힌다.
   */
  var BANK_CODES_PATH = 'rooms/saju_bank/codes';
  var BANK_PENDING_KEY = 'saju_bank_pending_v1';
  var BANK_TOKEN_RE = /^v1\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{16,}$/;

  function b64urlDecode(s) {
    var t = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    try { return decodeURIComponent(escape(atob(t))); } catch (e) { return ''; }
  }
  function bankCodeId(tok) {
    try { return window.SajuEngine.sha256Hex('bank:' + String(tok)).slice(0, 24); } catch (e) { return ''; }
  }
  function parseBankToken(tok) {
    if (!BANK_TOKEN_RE.test(String(tok || ''))) return null;
    var txt = b64urlDecode(String(tok).split('.')[1]);
    if (!txt) return null;
    var o = null;
    try { o = JSON.parse(txt); } catch (e) { return null; }
    var t = parseInt(o && o.t, 10);
    if (!(t >= 1 && t <= 3)) return null;
    return { tier: t, exp: parseInt(o.exp, 10) || 0, ref: String((o && o.p) || ''), id: bankCodeId(tok) };
  }
  function bankPending() {
    try {
      var o = JSON.parse(ls(BANK_PENDING_KEY) || 'null');
      if (!o || !o.tok) return null;
      if (o.exp && Number(o.exp) * 1000 < Date.now()) { ls(BANK_PENDING_KEY, ''); return null; }
      return o;
    } catch (e) { return null; }
  }
  function setBankPending(o) { ls(BANK_PENDING_KEY, o ? JSON.stringify(o) : ''); }

  /* 등록부에서 1회용으로 가져온다 — 먼저 확인하고, used 를 트랜잭션으로 채운다 */
  function bankClaim(id) {
    return new Promise(function (resolve) {
      var database = initFB();
      if (!database || !id) { resolve({ ok: false, code: 'NET' }); return; }
      var ref = database.ref(BANK_CODES_PATH + '/' + id);
      ref.once('value').then(function (snap) {
        var rec = snap.val();
        if (!rec || !rec.t) { resolve({ ok: false, code: 'NOT_FOUND' }); return; }
        if (rec.exp && Number(rec.exp) * 1000 < Date.now()) { resolve({ ok: false, code: 'EXPIRED' }); return; }
        ref.child('used').transaction(function (cur) {
          if (cur) return;               /* 이미 쓴 코드 — 취소 */
          return Date.now();
        }).then(function (res) {
          resolve((res && res.committed) ? { ok: true, rec: rec } : { ok: false, code: 'USED' });
        }, function () { resolve({ ok: false, code: 'NET' }); });
      }, function () { resolve({ ok: false, code: 'NET' }); });
    });
  }

  /* 이 사주 1건에 단계를 열고, AI 맞춤 해석용 토큰을 그 사람 몫으로 저장한다 */
  function bankApply(tok, info, tierWanted) {
    var tier = parseInt(tierWanted, 10) || info.tier;
    setBankPending(null);
    S.bankTok = tok;
    if (S.calc) {
      var st = readStore();
      st.b[hashPerson(S.calc)] = { tok: tok, t: tier, exp: info.exp || 0, ts: Date.now() };
      writeStore(st);
    }
    grantTier(tier, tier === 3 ? S.payPair : null);
    return tier;
  }

  function bankRedeemError(err, code) {
    if (!err) return;
    err.innerHTML = (code === 'USED')
      ? '이미 사용한 이용권 코드예요. 한 코드는 사주 1건에만 쓸 수 있습니다.'
      : (code === 'EXPIRED'
        ? '이용권 코드 유효기간이 지났어요. 카카오톡으로 다시 요청해 주세요.'
        : '등록되지 않은 코드예요. 입금 확인이 끝났는지 카카오톡으로 확인해 주세요.');
  }

  /* 코드 입력·링크 열기 공통 — 사주를 아직 조회하지 않았으면 보관했다가 조회 때 적용 */
  function redeemBankCode(raw, fromInput) {
    var err = fromInput ? ($('#payErrAlt') || $('#payErr')) : null;
    var tok = String(raw || '').trim();
    var info = parseBankToken(tok);
    if (!info) {
      if (err) err.textContent = '이용권 코드가 아니에요. 카카오톡으로 받은 링크를 그대로 열거나 코드를 붙여넣어 주세요.';
      return Promise.resolve(false);
    }
    if (info.exp && info.exp * 1000 < Date.now()) {
      if (err) err.textContent = '이용권 코드 유효기간이 지났어요. 카카오톡으로 다시 요청해 주세요.';
      return Promise.resolve(false);
    }
    if (!S.calc) {
      setBankPending({ tok: tok, t: info.tier, exp: info.exp, id: info.id, ts: Date.now() });
      if (err) err.innerHTML = '<b>이용권 코드를 받았어요.</b> 사주를 조회하면 그 1건에 적용됩니다.';
      toast('이용권 코드 확인 — 사주를 조회하면 그 1건에 적용됩니다');
      renderEntryBar();
      return Promise.resolve(true);
    }
    if (err) err.innerHTML = '<span class="spinner"></span>이용권 코드를 확인하는 중…';
    return bankClaim(info.id).then(function (r) {
      if (!r.ok && (r.code === 'USED' || r.code === 'EXPIRED' || r.code === 'NOT_FOUND')) {
        bankRedeemError(err, r.code);
        return false;
      }
      var recT = (r.rec && r.rec.t) ? Math.min(parseInt(r.rec.t, 10) || info.tier, info.tier) : info.tier;
      var t = bankApply(tok, info, recT);
      if (err) err.textContent = '';
      closePay();
      toast(TIERS[t].label + '가 열렸어요 — 계좌이체 이용권 코드가 적용됐습니다');
      if (r.code === 'NET') toast('연결이 약해 기기에 먼저 열었어요 — 서버 기록은 다음에 다시 시도합니다');
      return true;
    });
  }

  /* 사주를 조회한 뒤 보관해 둔 코드를 적용한다 (run() 끝에서 부른다) */
  function applyBankPending() {
    var p = bankPending();
    if (!p || !S.calc) return;
    if (bankTokenOf(S.calc)) { setBankPending(null); return; }
    bankClaim(p.id || bankCodeId(p.tok)).then(function (r) {
      if (r.ok) {
        var recT = (r.rec && r.rec.t) ? Math.min(parseInt(r.rec.t, 10) || p.t, p.t) : p.t;
        var t = bankApply(p.tok, { tier: p.t, exp: p.exp }, recT);
        toast('계좌이체 이용권이 적용됐어요 — ' + TIERS[t].label + '가 열렸습니다');
      } else if (r.code === 'NET') {
        bankApply(p.tok, { tier: p.t, exp: p.exp }, p.t);
        toast('이용권 코드를 기기에 먼저 열었어요 — 연결되면 서버에도 기록됩니다');
      } else {
        setBankPending(null);
        bankRedeemError(null, r.code);
        toast(r.code === 'USED' ? '이미 사용한 이용권 코드예요' : '이용권 코드를 확인하지 못했어요. 카카오톡으로 알려 주세요');
      }
    });
  }

  /* ── 카드 결제 — 포트원 V2 브라우저 SDK ─────────────────
   * 심사용 테스트(KICC_TEST_PAY)에서는 결제창만 띄우고 유료 잠금은 절대 열지 않는다.
   * 정식 오픈(payOpen())에서는 결제창 → 서버 검증 → grantTier 순서로만 연다.
   */
  function payByCard(t) {
    t = parseInt(t, 10);
    if (!(t >= 1 && t <= 3)) t = 1;
    var err = $('#payErr');
    var agree = $('#payAgree');
    if (err) err.textContent = '';
    if (!agree || !agree.checked) {
      if (err) err.innerHTML = '이용약관 및 환불 규정에 <b>동의</b>해야 결제할 수 있습니다.';
      return;
    }
    if (typeof PortOne === 'undefined' || !PortOne.requestPayment) {
      if (err) err.textContent = '결제 모듈을 불러오지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.';
      return;
    }
    var btn = $('#payCard');
    if (btn) btn.disabled = true;
    var paymentId = 'saju-' + t + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    PortOne.requestPayment({
      storeId: PAY_STORE_ID,
      channelKey: PAY_CHANNEL_KEY,
      paymentId: paymentId,
      orderName: PRODUCT + ' · ' + TIERS[t].label + ' (1건)',
      totalAmount: TIERS[t].price,
      currency: 'CURRENCY_KRW',
      payMethod: 'CARD'
      /* 이름·생년월일은 결제사로도 보내지 않는다 — 개인정보처리방침 1절과 같은 원칙 */
    }).then(function (res) {
      if (btn) btn.disabled = false;
      if (!res || res.code) {
        if (err) err.innerHTML = '결제가 완료되지 않았습니다. ' + esc(res && res.message ? res.message : '결제창을 닫으셨다면 다시 시도해 주세요.');
        return;
      }
      if (testPayMode()) {
        /* 심사용 테스트 결제 — 유료 잠금은 절대 열지 않는다 */
        if (err) err.innerHTML = '<b>' + PAY_TEST_DONE_MSG + '</b>';
        toast(PAY_TEST_DONE_MSG);
        return;
      }
      verifyCardPayment(paymentId, t);
    }).catch(function (e) {
      if (btn) btn.disabled = false;
      if (err) err.textContent = '결제창을 여는 중 문제가 생겼습니다. ' + (e && e.message ? e.message : '잠시 후 다시 시도해 주세요.');
    });
  }

  /* 정식 오픈용 — 서버가 포트원에서 결제를 다시 조회해 확인한 뒤에만 연다 */
  function verifyCardPayment(paymentId, t) {
    var err = $('#payErr');
    if (err) err.innerHTML = '<span class="spinner"></span>결제를 확인하는 중…';
    fetch(PAY_VERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ paymentId: paymentId, tier: t })
    }).then(function (r) { return r.json(); }).then(function (vb) {
      if (!vb || !vb.ok) {
        if (err) err.innerHTML = '결제는 됐는데 확인에 실패했습니다. 고객문의 ' + esc(BIZ.mail) + ' 로 알려 주세요.' + (vb && vb.code ? ' (' + esc(vb.code) + ')' : '');
        return;
      }
      var got = parseInt(vb.tier, 10) || t;
      closePay();
      grantTier(got, got === 3 ? S.payPair : null);
      toast(TIERS[got].label + '가 열렸습니다.');
    }).catch(function () {
      if (err) err.innerHTML = '결제는 됐는데 확인에 실패했습니다. 고객문의 ' + esc(BIZ.mail) + ' 로 알려 주세요.';
    });
  }

  /* t단계를 이 사주 1건(+궁합 조합 1건)에 적용한다 */
  function grantTier(t, pair) {
    t = parseInt(t, 10);
    if (!(t >= 1 && t <= 3)) t = 1;
    var st = readStore();
    var me = S.calc;
    var mk = me ? hashPerson(me) : '';
    if (mk) {
      var cur = parseInt(st.p[mk] || '0', 10) || 0;
      st.p[mk] = t >= 3 ? Math.max(cur, 2) : Math.max(cur, t);
    }
    if (t >= 3) {
      var p = pair || pendingPair();
      if (p) st.c[compatKeyOf(p.me, p.other, p.rel)] = 1;
      else if (mk) st.k[mk] = (parseInt(st.k[mk] || '0', 10) || 0) + 1;
    }
    writeStore(st);
    if (me) S.tier = effectiveTier(me);
    refreshUnlockViews();
  }

  /* 잠금 해제가 바뀌었을 때 화면 다시 그리기 */
  function refreshUnlockViews() {
    updateCta();
    renderEntryBar();
    if (!$('#screenPreview').hidden) renderPlans();
    if (!$('#screenReport').hidden && S.report) renderReport(S.report);
    else renderCompatExit();
    refreshFree30Slots();
  }

  /* ── 약관·정책 모달 ───────────────────────────────────── */
  var LEGAL = {};
  LEGAL.terms = function () {
    return '<h4>제1조 (목적)</h4><p>이 약관은 ' + BIZ.name + '(이하 “회사”)가 제공하는 디지털 콘텐츠 「천기누설 사주명리학」(이하 “콘텐츠”)의 이용 조건과 절차, 회사와 이용자의 권리·의무를 정합니다.</p>' +
      '<h4>제2조 (콘텐츠의 내용과 가격)</h4><ul>' +
      '<li>무료 — 사주 여덟 글자, 오행 분포, 6가지 직설 요약 (0원)</li>' +
      '<li>1단계 · 핵심 리포트 — 1~4장과 PDF 저장 (5,900원)</li>' +
      '<li>2단계 · 풀 리포트 — 1~6장 전체와 PDF 저장 (9,900원)</li>' +
      '<li>3단계 · 맥스 풀패키지 — 2단계 전체, 2인 정밀 궁합, 합본 PDF (12,900원)</li></ul>' +
      '<p>표시 가격은 부가가치세를 포함한 금액입니다.</p>' +
      '<h4>제3조 (이용 단위 — 1건 기준)</h4><p>각 단계는 <b>1건</b> 단위 이용권입니다. “1건”은 ① 입력한 <b>1인</b>의 사주(1·2단계) 또는 ② <b>2인 조합 1건</b>의 궁합(3단계)을 말합니다. 다른 사람의 사주를 보거나 다른 상대방과의 궁합을 보려면 해당 건에 대해 <b>별도로 결제</b>해야 합니다. 같은 사람(같은 이름·생년월일·태어난 시간·성별)이나 같은 2인 조합·같은 관계 유형을 다시 조회할 때는 이미 열린 단계가 그 브라우저에 유지됩니다.</p>' +
      '<h4>제4조 (이용 방법)</h4><p>콘텐츠는 웹브라우저에서 QR 코드나 주소로 접속해 이용합니다. 결제 또는 패스 코드 입력 후 해당 단계가 그 브라우저에 열립니다.</p>' +
      '<h4>제5조 (결제)</h4><p>결제는 ① <b>계좌이체(무통장 입금)</b>와 ② <b>카드 결제</b> 두 가지로 이루어집니다. ① 계좌이체는 회사가 결제 화면에 안내한 계좌로 이용자가 직접 입금하면, 회사가 입금을 확인한 뒤 그 사주 1건에 해당하는 <b>이용권 코드</b>를 카카오톡 등으로 보내 드리는 방식입니다. 이용권 코드는 1회용이며 유효기간이 지나면 쓸 수 없습니다. 현금영수증은 요청 시 발급합니다. ② 카드 결제는 이지페이(KICC) 결제창으로 이루어지며, 결제가 승인·확인되면 그 즉시 해당 단계가 열립니다. 회사는 카드 정보를 직접 수집·보관하지 않고, 결제는 결제대행사(이지페이·KICC, 포트원)가 처리합니다. 카드 결제 외에 강연장에서 안내한 패스 코드로도 단계를 열 수 있습니다.</p>' +
      '<h4>제6조 (무료 체험 — 베타 오픈)</h4><p>회사는 <b>2026년 12월 3일부터 베타 오픈 기간</b> 동안 모든 이용자에게 3단계(사주 6장·2인 궁합·PDF) 전체를 <b>인원 제한 없이 무료</b>로 제공합니다. 베타 기간에는 결제가 필요 없고 카드 정보를 받지 않습니다. 베타 종료와 정상 가격(1단계 5,900원·2단계 9,900원·3단계 12,900원) 전환은 이 페이지에서 미리 안내합니다. 종전의 선착순 30명 무료 체험은 마감되었습니다. 무료로 제공된 리포트도 개인 사용 범위에 한하며 복제·재판매할 수 없습니다.</p>' +
      '<h4>제7조 (청약철회 및 환불)</h4><p>본 콘텐츠는 결제 즉시 생성·열람되는 디지털 콘텐츠입니다. 콘텐츠를 열람하기 전에는 결제일로부터 7일 이내에 청약철회(전액 환불)가 가능하며, 콘텐츠의 열람·제공이 개시된 이후에는 청약철회가 제한됩니다(전자상거래법 제17조 제2항). 콘텐츠에 하자가 있거나 제공되지 않은 경우에는 전액 환불합니다. 세부 사항은 환불규정에 따릅니다.</p>' +
      '<h4>제8조 (콘텐츠의 성격과 한계)</h4><p>전통 명리학에 기반한 자기이해·엔터테인먼트용 콘텐츠입니다. 의료·투자·법률 판단의 근거가 아니며, 계산은 코드가, 해석 문장은 생성형 AI가 계산값을 근거로 작성합니다. 콘텐츠를 근거로 한 이용자의 결정과 그 결과에 대한 책임은 이용자에게 있습니다.</p>' +
      '<h4>제9조 (금지 행위)</h4><p>콘텐츠를 복제·배포·재판매하거나 타인에게 유료로 전달하는 행위를 금지합니다.</p>' +
      '<h4>제10조 (개인정보)</h4><p>개인정보의 처리에 관하여는 개인정보처리방침을 따릅니다.</p>' +
      '<h4>제11조 (분쟁 해결)</h4><p>회사와 이용자 사이의 분쟁은 대한민국 법령에 따르며, 관계 법령이 정한 절차에 따라 해결합니다.</p>' +
      '<h4>사업자 정보</h4><p>상호 ' + BIZ.name + ' · 대표자 ' + BIZ.ceo + ' · 사업자등록번호 ' + BIZ.num + ' · 통신판매업신고번호 ' + BIZ.mopt + ' · 사업장 소재지 ' + BIZ.addr + ' · ' + MAIL_GUIDE + '</p>' +
      '<p>시행일: 2026년 11월 30일</p>';
  };
  LEGAL.privacy = function () {
    return '<h4>1. 서버로 보내지 않는 정보</h4>' +
      '<p>이름, 생년월일, 태어난 시간, 성별(내 정보와 <b>궁합 상대방 정보</b> 포함)은 <b>서버로 전송되거나 저장되지 않습니다.</b> 모두 이용자의 브라우저 안에서 즉시 계산에만 쓰이고, 페이지를 닫으면 남지 않습니다. 회사가 이 정보를 보관하지 않으므로 열람·정정·삭제를 요청할 대상 자체가 없습니다.</p>' +
      '<h4>1-1. 유료 맞춤 해석(AI)을 만들 때</h4>' +
      '<p>패스 코드나 결제로 유료 단계를 열면, 그 사주의 <b>여덟 글자·오행 개수·다섯 힘·지금 10년·해마다 기운·나이·성별</b> 같은 <b>계산 결과만</b> 생성 서비스(OpenAI)로 전송해 장별 맞춤 해석을 만듭니다. <b>이름과 생년월일은 전송하지 않으며</b>, 이름 자리는 <b>‘고객’</b>으로 바꿔 보냅니다. 생성된 문장은 다시 만들 때의 중복 과금을 막기 위해 <b>이름·생년월일을 해시한 값과 함께 서버에 30일간</b> 보관되며, 이름·생년월일 원문은 저장하지 않습니다. <b>무료 요약과 무료 체험판에서는 AI를 호출하지 않습니다.</b></p>' +
      '<h4>2. 브라우저에만 저장되는 정보</h4><p>이용 단계(잠금 해제 상태)와 후기 작성 여부를 기억하기 위해 브라우저의 로컬 저장소(localStorage)에 값이 저장됩니다. 잠금 해제 상태는 입력하신 이름·생년월일·태어난 시간·성별로 만든 <b>식별값(해시)</b>별로 저장되며, 이름·생년월일 원문은 저장되지 않습니다. 서버로 전송되지 않으며, 브라우저 저장소를 지우면 함께 삭제됩니다.</p>' +
      '<h4>3. 무료 체험 참여 기록</h4><p>현재 <b>베타 무료 체험판</b> 기간에는 참여 기록을 저장하지 않습니다. 종전 선착순 무료 체험을 열었을 때는 이 브라우저에 무작위로 만든 <b>식별값</b>과 <b>참여 시각</b>이 Google LLC의 Firebase Realtime Database에 저장됩니다. 이름·생년월일·태어난 시간·성별은 전송되지 않으며, 사주·궁합 계산 결과도 전송되지 않습니다. 식별값은 참여 인원을 세고 같은 사람이 중복 참여하지 않게 하는 목적으로만 쓰고, 서비스 종료 또는 삭제 요청 시 파기합니다.</p>' +
      '<h4>4. 수집하는 정보 (후기를 남길 때만)</h4><ul>' +
      '<li>수집 항목: 이름, 구매 의향, 한 줄 평</li>' +
      '<li>수집 목적: 다음 판 개선 및 서비스 품질 확인</li>' +
      '<li>보유·파기: 수집일로부터 1년 또는 삭제 요청 시 즉시 파기</li>' +
      '<li>동의 거부권: 동의하지 않을 수 있으며, 이 경우 후기 등록만 제한되고 콘텐츠 이용에는 영향이 없습니다</li>' +
      '<li>처리 위탁: Google LLC의 Firebase Realtime Database에 저장됩니다. 전송 과정에서 해당 서비스의 접속 기록(IP 등)이 생성될 수 있습니다</li></ul>' +
      '<h4>4-1. 결제할 때</h4><p>카드 결제는 결제대행사 <b>이지페이(KICC)</b>와 결제 연동 서비스 <b>포트원(PortOne)</b>이 처리합니다. 카드번호·유효기간 같은 결제 정보는 회사로 오지 않고 결제대행사가 직접 처리하며, 회사는 결제번호·금액·승인 결과만 받습니다. <b>계좌이체</b>로 결제하실 때는 은행 거래에 입금자명·금액·시각이 남고, 회사는 입금을 확인하고 이용권 코드를 보내 드리기 위해 <b>입금자명과 연락처</b>를 카카오톡·메일로 받습니다. 이 정보는 이용권 발급과 문의 응대 목적으로만 쓰고, 발급일로부터 <b>1년</b> 뒤 또는 삭제 요청 시 파기합니다. 결제 과정에는 결제대행사와 포트원의 개인정보 처리방침이 함께 적용됩니다.</p>' +
      '<h4>5. 만 14세 미만 아동</h4><p>만 14세 미만 아동의 개인정보는 수집하지 않습니다. 후기 작성은 만 14세 이상만 해 주세요.</p>' +
      '<h4>6. 이용자의 권리</h4><p>후기로 제공한 정보의 열람·정정·삭제를 고객문의(' + BIZ.mail + ')로 요청할 수 있으며, 요청 시 지체 없이 처리합니다.</p>' +
      '<h4>7. 개인정보 보호 책임자</h4><p>' + BIZ.ceo + ' · ' + BIZ.mail + ' (메일 주시면 ' + TEL_CTA + ')</p>' +
      '<h4>8. 고지의 의무</h4><p>이 방침이 바뀌면 이 페이지에 게시합니다.</p>' +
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
      '<p>고객문의 ' + BIZ.mail + '로 이름·결제일·결제 수단을 알려 주세요. 확인 후 <b>3영업일 이내</b>에 처리합니다. <b>계좌이체</b>로 입금하신 경우, 이용권 코드를 사용하기 전(콘텐츠 열람 전)에는 입금일로부터 7일 이내에 전액 환불해 드립니다. 환불은 입금하신 계좌로 돌려 드리며, 코드를 사용한 뒤에는 콘텐츠 제공이 시작되어 환불이 제한됩니다. 카드 결제 오픈 전에는 강연장에서 무상으로 안내한 패스 코드로 열린 단계가 대상이며, 이 경우 결제가 없으므로 환불 대상이 아닙니다.</p>' +
      '<p>사업자 정보: ' + BIZ.name + ' · 대표 ' + BIZ.ceo + ' · 사업자등록번호 ' + BIZ.num + ' · 통신판매업신고번호 ' + BIZ.mopt + ' · ' + BIZ.addr + ' · 고객문의 ' + BIZ.mail + '</p>';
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


  /* ── 추가 질문 (체험판: 계산값으로 즉석 답변) ───────────── */
  var ASK_SEEN = 0;
  function askChips() {
    return ['돈이 왜 자꾸 새는지 궁금해요', '지금 이직해도 될까요', '건강에서 조심할 곳', '인간관계에서 조심할 사람', '올해·내년 시기'];
  }
  function renderAsk(rep) {
    var box = $('#askSection');
    if (!box) return;
    if (S.tier < 1 && !S.freePass) { box.innerHTML = ''; return; }
    box.innerHTML =
      '<div class="sec-head"><h2>추가 질문하기</h2><span class="tag">체험판 무료</span></div>' +
      '<div class="ask-price">정식 오픈 시 <b>1질문 1,000원</b> · <b>3질문 묶음 2,500원</b>(예정) · <b>체험판 무료 테스트 중</b></div>' +
      '<div class="card ask no-print">' +
        '<div class="help" style="margin:0 0 8px">궁금한 걸 그대로 적어 주세요. 이 사주의 여덟 글자·필요한 기운·10년 흐름을 근거로 지금 답할 수 있는 만큼 답해 드립니다. ' +
          '<b>입력한 질문은 서버로 보내지 않고</b> 이 브라우저 안에서만 답을 만듭니다.</div>' +
        '<textarea id="askInput" maxlength="200" placeholder="예: 요즘 돈이 자꾸 새는데 왜일까요? / 내년에 이직해도 될까요? / 건강에서 조심할 곳은?"></textarea>' +
        '<div class="ask-chips">' + askChips().map(function (q) {
          return '<button type="button" class="ask-chip" data-ask="' + esc(q) + '">' + esc(q) + '</button>';
        }).join('') + '</div>' +
        '<div class="err" id="askErr" role="alert"></div>' +
        '<button class="btn btn-main" type="button" id="askBtn">질문하기</button>' +
        '<div id="askAnswer"></div>' +
      '</div>';
    $('#askBtn').onclick = submitAsk;
    $('#askInput').onkeydown = function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submitAsk(); }
    };
    $$('[data-ask]', box).forEach(function (b) {
      b.onclick = function () {
        $('#askInput').value = b.getAttribute('data-ask');
        $('#askInput').focus();
      };
    });
    if (S.lastAsk && S.lastAskQ) renderAskAnswer(S.lastAskQ, S.lastAsk);
  }

  function submitAsk() {
    var err = $('#askErr');
    var q = ($('#askInput').value || '').trim();
    err.textContent = '';
    if (q.length < 2) { err.textContent = '질문을 조금만 더 적어 주세요 (예: “돈이 왜 새는지 궁금해요”)'; return; }
    if (/[<>]/.test(q)) { err.textContent = '사용할 수 없는 문자가 있습니다'; return; }
    if (!window.SajuTone || !window.SajuTone.ask) { err.textContent = '지금은 답변을 만들 수 없습니다'; return; }
    var btn = $('#askBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>여덟 글자에 대 보는 중';
    setTimeout(function () {
      try {
        var ans = window.SajuTone.ask(S.calc, q, S.tone);
        S.lastAsk = ans; S.lastAskQ = q; ASK_SEEN++;
        renderAskAnswer(q, ans);
        var a = $('#askAnswer');
        if (a) a.scrollIntoView({ block: 'start' });
      } catch (e) {
        err.textContent = '답변을 만들지 못했습니다: ' + e.message;
      } finally {
        btn.disabled = false; btn.textContent = '질문하기';
      }
    }, 60);
  }

  function renderAskAnswer(q, ans) {
    var box = $('#askAnswer');
    if (!box) return;
    var basis = ans.basis.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('');
    box.innerHTML = '<div class="ask-answer">' +
      '<div class="ask-q">Q. ' + esc(q) + '</div>' +
      '<div class="ask-title">' + esc(ans.title) + '</div>' +
      (basis ? '<div class="ask-basis"><b>근거</b><ul>' + basis + '</ul></div>' : '') +
      ans.body.map(function (b) { return '<p>' + esc(b) + '</p>'; }).join('') +
      (ans.todo ? '<div class="ask-todo"><b>지금 할 일</b> ' + esc(ans.todo) + '</div>' : '') +
      '<div class="ask-note">' + (ans.matched ? '' : '질문을 조금 더 구체적으로 적으면 (돈·직장·연애·건강·시기) 더 정확히 답해 드립니다. ') +
        '전통 명리학 기반 참고 답변이며, 의료·투자·법률 판단의 근거가 아닙니다.</div>' +
    '</div>';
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
  /* ── 관리자 ───────────────────────────────────────────── */
  function showAdmin() {
    show('admin');
    $('#topPill').textContent = 'ADMIN';
    $('#adminTier').innerHTML = '이 브라우저의 무료 체험: <b>' + (S.freePass ? '참여함' : '아직 아님') + '</b> · ' +
      '잠금 해제는 사주 1건·궁합 1건 단위로 이 브라우저에만 저장됩니다.';
    loadAdmin();
    loadAdminFree();
  }

  /* 선착순 30명 카운터 (관리자) */
  function loadAdminFree() {
    var state = $('#adminFreeState');
    if (!state) return;
    state.textContent = '불러오는 중…';
    if (FREE30_MOCK && typeof FREE30_MOCK.get === 'function') {
      var r = null;
      try { r = FREE30_MOCK.get(); } catch (e) { r = null; }
      renderAdminFree((r && typeof r.count === 'number') ? r.count : 0);
      return;
    }
    var database = initFB();
    if (!database) { state.textContent = 'Firebase에 연결하지 못했습니다. 네트워크를 확인해 주세요.'; return; }
    try {
      database.ref(FB_FREE30).on('value', function (snap) {
        var v = snap.val() || {};
        var claims = (v && v.claims && typeof v.claims === 'object') ? v.claims : {};
        renderAdminFree(Object.keys(claims).length);
      }, function (err) {
        state.textContent = '불러오지 못했습니다: ' + (err && err.message ? err.message : 'error');
      });
    } catch (e) {
      state.textContent = '불러오지 못했습니다';
    }
  }
  function renderAdminFree(n) {
    var state = $('#adminFreeState');
    var stats = $('#adminFreeStats');
    if (!state || !stats) return;
    var left = Math.max(0, FREE_MAX - n);
    state.innerHTML = '선착순 무료 체험 참여 <b>' + n + ' / ' + FREE_MAX + '명</b> · 남은 자리 <b>' + left + '명</b>' +
      (FREE30_MANUAL_CLOSED ? ' · <b>수동 마감</b>(신규 참여 막힘)' : (n >= FREE_MAX ? ' · <b>마감</b>' : ' · 참여 가능'));
    stats.innerHTML =
      '<div class="stat"><b>' + n + '</b><span>참여</span></div>' +
      '<div class="stat"><b>' + left + '</b><span>남은 자리</span></div>' +
      '<div class="stat"><b>' + FREE_MAX + '</b><span>정원</span></div>';
    F30.count = n;
    refreshFree30Slots();
  }
  function resetAdminFree() {
    var state = $('#adminFreeState');
    function done() {
      if (state) state.innerHTML = '카운터를 <b>0</b>으로 되돌렸습니다. 남은 자리 <b>' + FREE_MAX + '명</b>.' +
        (FREE30_MANUAL_CLOSED ? ' 다만 수동 마감(FREE30_MANUAL_CLOSED)이 켜져 있어 신규 참여는 계속 막힙니다.' : '');
      F30.count = 0;
      refreshFree30Slots();
    }
    if (FREE30_MOCK && typeof FREE30_MOCK.reset === 'function') { FREE30_MOCK.reset(); loadAdminFree(); return; }
    var database = initFB();
    if (!database) { if (state) state.textContent = 'Firebase에 연결하지 못해 초기화하지 못했습니다.'; return; }
    database.ref(FB_FREE30).remove().then(done, function (err) {
      if (state) state.textContent = '초기화하지 못했습니다: ' + (err && err.message ? err.message : 'error');
    });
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

  /* ── PDF 저장 — 휴대폰에서도 실제 PDF 파일 ─────────────────
   * 아이폰·안드로이드·앱 안 브라우저에서 인쇄 창이 안 열리거나,
   * 인쇄 안내 토스트가 푸터를 가리던 문제를 없앴다.
   * 리포트를 A4 폭(794px)으로 한 쪽씩 다시 그려(html2canvas) PDF로 묶는다(jspdf).
   * 라이브러리를 못 받으면 화면 중앙 모달로 인쇄 저장 방법만 깔끔하게 안내한다(하단 토스트 없음).
   */
  var PDF = { busy: false, libs: false };
  var PDF_A4 = { w: 794, h: 1123 };

  function pdfModal(title, msg, sub) {
    var m = $('#pdfModal');
    if (!m) return;
    $('#pdfTitle').textContent = title;
    $('#pdfMsg').innerHTML = msg || '';
    $('#pdfSub').textContent = sub || '';
    $('#pdfBarFill').style.width = '0%';
    $('#pdfMsg').style.textAlign = '';
    var bar = m.querySelector('.pdf-bar');
    if (bar) bar.style.display = '';
    $('#pdfExtra').innerHTML = '';
    m.classList.add('on');
  }
  function pdfProgress(done, total) {
    var fill = $('#pdfBarFill');
    if (fill) fill.style.width = Math.round(done / Math.max(1, total) * 100) + '%';
    var sub = $('#pdfSub');
    if (sub) sub.textContent = done + ' / ' + total + '쪽 만들었습니다';
  }
  function pdfFail(reason) {
    var m = $('#pdfModal');
    if (!m) return;
    $('#pdfTitle').textContent = 'PDF 파일을 만들지 못했습니다';
    $('#pdfMsg').innerHTML = '이 브라우저에서는 파일을 바로 만들지 못했습니다. 아래 <b>인쇄 화면으로 저장</b>을 누르면 인쇄 창이 열리고, 대상을 <b>PDF로 저장</b>으로 고르면 파일이 됩니다.';
    $('#pdfSub').textContent = '';
    $('#pdfExtra').innerHTML = '<div class="pdf-fail">' + esc(reason || '') + '</div>' +
      '<button class="btn btn-main" type="button" id="pdfPrint">인쇄 화면으로 저장</button>' +
      '<button class="btn btn-quiet" type="button" id="pdfClose" style="margin-top:8px">닫기</button>';
    var p = $('#pdfPrint');
    if (p) p.onclick = function () { $('#pdfModal').classList.remove('on'); try { window.print(); } catch (e) {} };
    var c = $('#pdfClose');
    if (c) c.onclick = function () { $('#pdfModal').classList.remove('on'); };
  }

  /* ── 인앱 브라우저용 PDF 저장 안내 ──────────────────────
   * 카톡·인스타·네이버 앱 안에서는 PDF 파일 다운로드가 막혀 있다. 여기서는 렌더링도, doc.save()도
   * 하지 않고 크롬·사파리로 넘어가는 길(그리고 입력값을 그대로 이어 주는 링크)만 안내한다.
   */
  function pdfInAppGuide() {
    var kind = inAppKind();
    var m = $('#pdfModal');
    if (!m) return;
    var kakao = kind === 'kakao';
    var appName = kakao ? '카카오톡' : (kind === 'naver' ? '네이버 앱' : '이 앱');
    var url = handoffUrl();
    var title = kakao ? '카카오톡 안에서는 PDF 저장이 막혀 있어요' : appName + ' 안에서는 PDF 저장이 막혀 있어요';
    var msg = '지금 여는 화면은 <b>' + appName + ' 안 브라우저</b>라서 PDF 파일 내려받기가 막혀 있습니다.<br />'
      + '그래서 저장을 누르면 <b>“지원하지 않는 파일 형식입니다”</b>만 뜨고 파일은 만들어지지 않습니다.<br />'
      + '크롬·사파리에서 열면 같은 리포트를 <b>PDF 파일</b>로 저장해 카카오톡으로 보낼 수 있습니다.';
    var extra = '';
    if (isAndroidDevice()) {
      extra += '<button class="btn btn-main" type="button" id="pdfOpenChrome">크롬(Chrome)으로 바로 열기</button>';
      extra += '<button class="btn btn-ghost" type="button" id="pdfCopyLink">링크 복사하기</button>';
      extra += '<div class="pdf-note">크롬이 안 열리면 <b>링크 복사하기</b>를 누른 뒤 크롬 주소창에 붙여넣어 주세요.</div>';
    } else if (isIosDevice()) {
      extra += '<ul class="pdf-guide">'
        + '<li>화면 오른쪽 아래 <b>···</b> (또는 공유 아이콘)를 누릅니다</li>'
        + '<li><b>「Safari로 열기」</b>를 누릅니다</li>'
        + '<li>Safari에서 리포트가 다시 열리면 맨 아래 <b>PDF로 저장하기</b>를 누릅니다</li>'
        + '</ul>'
        + '<button class="btn btn-ghost" type="button" id="pdfCopyLink">링크 복사하기</button>';
      extra += '<div class="pdf-note">··· 메뉴가 안 보이면 링크를 복사해 Safari 주소창에 붙여넣어 주세요.</div>';
    } else {
      extra += '<button class="btn btn-main" type="button" id="pdfOpenNew">새 창에서 열기</button>';
      extra += '<button class="btn btn-ghost" type="button" id="pdfCopyLink">링크 복사하기</button>';
    }
    extra += '<div class="pdf-note">열면 입력하신 <b>이름·생년월일·시간·성별</b>이 그대로 채워지고 리포트가 다시 열립니다.</div>';
    extra += '<button class="btn btn-quiet" type="button" id="pdfGuideClose" style="margin-top:8px">닫기</button>';

    $('#pdfTitle').textContent = title;
    $('#pdfMsg').innerHTML = msg;
    $('#pdfMsg').style.textAlign = 'left';   /* 여러 줄 안내는 왼쪽 정렬이 읽기 좋다 */
    $('#pdfSub').textContent = '';
    $('#pdfBarFill').style.width = '0%';
    var bar = m.querySelector('.pdf-bar');
    if (bar) bar.style.display = 'none';
    $('#pdfExtra').innerHTML = extra;
    m.classList.add('on');

    /* 안드로이드: 크롬을 intent:// 로 바로 띄운다 */
    var openBtn = $('#pdfOpenChrome');
    if (openBtn) {
      openBtn.onclick = function () {
        var target = 'intent://' + url.replace(/^https?:\/\//i, '') + '#Intent;scheme=https;package=com.android.chrome;end';
        try { location.href = target; } catch (e) { /* 아래 안내로 대신한다 */ }
        setTimeout(function () {
          var sub = $('#pdfSub');
          if (sub) sub.textContent = '크롬이 안 열렸다면 링크 복사하기를 눌러 크롬 주소창에 붙여넣어 주세요.';
        }, 1600);
      };
    }
    /* PC·기타: 새 창 */
    var newBtn = $('#pdfOpenNew');
    if (newBtn) newBtn.onclick = function () { try { window.open(url, '_blank'); } catch (e) { /* 무시 */ } };

    /* 링크 복사 — 두 단계, 둘 다 막히면 주소를 직접 선택할 수 있게 보여 준다 */
    var copyBtn = $('#pdfCopyLink');
    if (copyBtn) {
      copyBtn.onclick = function () {
        copyPlainText(url).then(function (how) {
          if (how === 'manual') { showHandoffUrl(url); return; }
          toast('링크를 복사했어요');
          var sub = $('#pdfSub');
          if (sub) sub.textContent = '크롬(Safari) 주소창에 붙여넣으면 같은 리포트가 열립니다.';
        }, function () { showHandoffUrl(url); });
      };
    }
    var closeBtn = $('#pdfGuideClose');
    if (closeBtn) closeBtn.onclick = function () { m.classList.remove('on'); };
  }

  /* 복사가 막혔을 때: 주소를 직접 볼 수 있게 띄운다(길게 눌러 전체 선택 → 복사) */
  function showHandoffUrl(url) {
    var box = $('#pdfExtra');
    if (!box) return;
    if ($('#pdfUrlBox')) { var old = $('#pdfUrlBox'); old.parentNode.removeChild(old); }
    var wrap = document.createElement('div');
    wrap.id = 'pdfUrlBox';
    wrap.innerHTML = '<div class="pdf-note">복사가 막혔습니다. 아래 주소를 <b>길게 눌러 전체 선택 → 복사</b>한 뒤 크롬(Safari) 주소창에 붙여넣어 주세요.</div><input class="pdf-url" type="text" readonly />';
    box.insertBefore(wrap, box.firstChild);
    var inp = wrap.querySelector('input');
    inp.value = url;
    setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) { /* 무시 */ } }, 30);
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { reject(new Error('script: ' + src)); };
      document.head.appendChild(s);
    });
  }
  function ensurePdfLibs() {
    var needHC = typeof window.html2canvas !== 'function';
    var needJ = !(window.jspdf && window.jspdf.jsPDF);
    if (!needHC && !needJ) return Promise.resolve(true);
    var chain = Promise.resolve();
    if (needHC) {
      chain = chain.then(function () {
        return loadScript('html2canvas.min.js').catch(function () {
          return loadScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js');
        });
      });
    }
    if (needJ) {
      chain = chain.then(function () {
        return loadScript('jspdf.umd.min.js').catch(function () {
          return loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
        });
      });
    }
    return chain.then(function () {
      if (typeof window.html2canvas !== 'function' || !(window.jspdf && window.jspdf.jsPDF)) {
        throw new Error('PDF 라이브러리를 불러오지 못했습니다(연결 확인)');
      }
      PDF.libs = true;
      return true;
    });
  }

  function cloneForPdf(blocks, el, skipTitle) {
    if (!el) return;
    var wrap = el.cloneNode(true);
    if (skipTitle) {
      /* PDF 첫 장에 이미 제목·날짜 머리를 그렸으니 본문의 제목과 첫 인용은 뺀다 */
      var h1 = wrap.querySelector('h1');
      if (h1 && h1.parentNode) h1.parentNode.removeChild(h1);
      var firstBq = wrap.querySelector('blockquote');
      if (firstBq && firstBq.textContent.indexOf('여덟 글자') >= 0 && firstBq.parentNode) firstBq.parentNode.removeChild(firstBq);
    }
    $$('.no-print, .lock, .upgrade-bar, .chapter-nav, [data-free30-slot], .sec-head, script', wrap).forEach(function (n) {
      if (n.parentNode) n.parentNode.removeChild(n);
    });
    Array.prototype.slice.call(wrap.childNodes).forEach(function (n) { blocks.push(n); });
  }

  function collectPdfBlocks() {
    var blocks = [];
    var head = document.createElement('div');
    head.className = 'pdf-title';
    var c = S.calc;
    head.innerHTML = '<b>' + esc(PRODUCT) + ' · ' + esc(c.name) + ' 님 사주 풀이' + (S.tone === 'spicy' ? ' (매운맛)' : '') + '</b>' +
      '<span>' + esc(birthLine(c)) + (c.birthTime ? ' ' + esc(c.birthTime) : ' 시간 모름') +
      ' · ' + (c.gender === 'female' ? '여성' : '남성') + ' · 만 ' + c.ageMan + '세 · ' +
      (S.tone === 'spicy' ? '매운맛 할매 설명' : '평범 할매 설명') + ' · ' + (S.freePass ? '무료 전체 체험' : TIERS[S.tier].name) +
      ' · ' + new Date().toLocaleDateString('ko-KR') + '</span>';
    blocks.push(head);
    cloneForPdf(blocks, $('#reportBody'), true);
    var compat = $('#compatBody') || $('#compatBodyMain');
    if (compat && S.compatReport && compatOpen(S.calc, S.compatOther, S.compatRel)) {
      var br = document.createElement('div');
      br.className = 'pdf-break';
      br.style.height = '0';
      blocks.push(br);
      cloneForPdf(blocks, compat);
    }
    var fn = $('#finalNotice');
    if (fn) {
      var fnClone = fn.cloneNode(true);
      fnClone.className = 'final-notice';
      blocks.push(fnClone);
    }
    return blocks;
  }

  function pdfFooterHtml(pageNo, total) {
    return '<b>' + esc(BIZ.name) + '</b> · 대표 ' + esc(BIZ.ceo) + ' · 사업자등록번호 ' + esc(BIZ.num) +
      ' · 통신판매업신고번호 ' + esc(BIZ.mopt) +
      ' · ' + esc(BIZ.addr) + ' · 고객문의 ' + esc(BIZ.mail) +
      ' · 전통 명리학 기반 자기이해·엔터테인먼트용 콘텐츠, 의료·투자·법률 판단의 근거가 아닙니다. 계산은 코드, 해석 문장은 생성형 AI.' +
      '<span class="pdf-num">' + (pageNo || 1) + (total ? ' / ' + total : '') + '</span>';
  }

  /* 블록을 A4 한 쪽 높이씩 묶는다 */
  function paginatePdf(blocks) {
    var stage = document.createElement('div');
    stage.className = 'pdf-staging';
    document.body.appendChild(stage);
    var pages = [];
    var limit = PDF_A4.h - 38 - 34 - 12;   /* 위·아래 여백과 바닥글 자리 */

    function newPage() {
      var p = document.createElement('div');
      p.className = 'pdf-page';
      p.style.minHeight = (PDF_A4.h - 2) + 'px';
      var bodyEl = document.createElement('div');   /* 실제 내용이 쌓이는 칸(높이 측정용) */
      bodyEl.className = 'pdf-body';
      var foot = document.createElement('div');
      foot.className = 'pdf-page-foot';
      foot.innerHTML = pdfFooterHtml(1, 0);
      p.appendChild(bodyEl);
      p.appendChild(foot);
      return p;
    }
    function bodyOf(pg) { return pg.firstChild; }
    var page = newPage();
    stage.appendChild(page);

    blocks.forEach(function (b) {
      if (b.nodeType === 1 && b.classList && b.classList.contains('pdf-break')) {
        if (bodyOf(page).childNodes.length) { pages.push(page); page = newPage(); stage.appendChild(page); }
        return;
      }
      var bodyEl = bodyOf(page);
      var node = b.cloneNode(true);
      bodyEl.appendChild(node);
      if (bodyEl.scrollHeight > limit && bodyEl.childNodes.length > 1) {
        bodyEl.removeChild(node);
        pages.push(page);
        page = newPage();
        stage.appendChild(page);
        bodyOf(page).appendChild(node);
      }
    });
    pages.push(page);
    /* 꼬리 쪽이 거의 비면 버린다 */
    while (pages.length > 1 && pages[pages.length - 1].textContent.replace(/\s/g, '').length < 40) {
      var last = pages.pop();
      if (last.parentNode) last.parentNode.removeChild(last);
    }
    pages.forEach(function (p, i) {
      var foot = p.lastChild;
      if (foot && foot.className === 'pdf-page-foot') foot.innerHTML = pdfFooterHtml(i + 1, pages.length);
    });
    return { pages: pages, stage: stage };
  }

  /* 한 쪽씩 그려서 곧바로 JPEG 문자열로 바꾼다.
   * 캔버스를 배열에 쌓아 두면 휴대폰 메모리가 버티지 못해(탭이 죽는다) 매 쪽마다 비운다.
   */
  function capturePdf(pages) {
    var out = [];
    var i = 0;
    return new Promise(function (resolve, reject) {
      (function next() {
        if (i >= pages.length) { resolve(out); return; }
        var el = pages[i];
        window.html2canvas(el, {
          scale: 1.45, backgroundColor: '#ffffff', useCORS: true, logging: false,
          width: PDF_A4.w, windowWidth: PDF_A4.w, scrollX: 0, scrollY: 0
        }).then(function (canvas) {
          var url = canvas.toDataURL('image/jpeg', 0.70);
          out.push({ url: url, w: canvas.width, h: canvas.height });
          canvas.width = 0; canvas.height = 0;   /* 메모리 반납 */
          if (el.parentNode) el.parentNode.removeChild(el);
          i++;
          pdfProgress(i, pages.length);
          setTimeout(next, 10);   /* 모바일이 화면을 정리할 틈을 준다 */
        }, function (err) { reject(err || new Error('화면을 그리지 못했습니다')); });
      })();
    });
  }

  function pdfFileName() {
    var nm = (S.calc && S.calc.name ? S.calc.name : '사주').replace(/[\\/:*?"<>|\s]/g, '').slice(0, 20);
    var d = new Date();
    return '천기누설_사주_' + nm + '_' + (S.tone === 'spicy' ? '매운맛' : '보통') + '_' +
      d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '.pdf';
  }

  function savePdf() {
    if (PDF.busy) return;
    if (!S.report) { toast('리포트를 먼저 열어 주세요'); return; }
    if (S.tier < 2) { openPay(2); return; }
    /* 인앱(카카오톡·인스타·네이버 앱) 브라우저는 blob: 다운로드를 막는다.
       여기서 doc.save()를 부르면 "지원하지 않는 파일 형식입니다"만 뜨고 끝나므로 아예 부르지 않는다. */
    if (inAppKind()) { pdfInAppGuide(); return; }
    PDF.busy = true;
    pdfModal('PDF를 만들고 있습니다',
      '리포트를 한 장씩 그려서 PDF 파일로 묶는 중입니다.<br />쪽수가 많으면 20~40초 걸립니다. 화면을 닫지 마세요.',
      '준비 중…');
    var stage = null;
    ensurePdfLibs()
      .then(function () {
        var pg = paginatePdf(collectPdfBlocks());
        stage = pg.stage;
        return capturePdf(pg.pages);
      })
      .then(function (shots) {
        if (!shots.length) throw new Error('그릴 쪽이 없습니다');
        var jsPDF = window.jspdf.jsPDF;
        var pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true });
        var pw = pdf.internal.pageSize.getWidth();
        var ph = pdf.internal.pageSize.getHeight();
        shots.forEach(function (s2, i) {
          if (i > 0) pdf.addPage();
          var k = Math.min(pw / s2.w, ph / s2.h);
          var w = s2.w * k, h = s2.h * k;
          pdf.addImage(s2.url, 'JPEG', (pw - w) / 2, 0, w, h, undefined, 'FAST');
          shots[i].url = null;
        });
        pdf.save(pdfFileName());
        return shots.length;
      })
      .then(function (n) {
        if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
        PDF.busy = false;
        var m = $('#pdfModal');
        $('#pdfTitle').textContent = 'PDF를 저장했습니다';
        $('#pdfMsg').innerHTML = '내려받은 PDF 파일을 열어 확인해 주세요.<br />' + n + '쪽 · 사주 6장' +
          (S.compatOther && S.compatReport && compatOpen(S.calc, S.compatOther, S.compatRel) ? ' + 궁합' : '') + '이 들어 있습니다.';
        $('#pdfSub').textContent = '파일이 안 보이면 브라우저의 다운로드 목록을 확인해 주세요.';
        $('#pdfExtra').innerHTML = '<button class="btn btn-main" type="button" id="pdfDone">닫기</button>';
        $('#pdfDone').onclick = function () { m.classList.remove('on'); };
      })
      .catch(function (err) {
        if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
        PDF.busy = false;
        pdfFail(err && err.message ? err.message : '알 수 없는 오류');
      });
  }

  function run(input) {
    var calc = window.SajuEngine.compute(input);
    var summary = toneSummary(calc);
    S.calc = calc;
    S.summary = summary;
    S.reportId = hashPerson(calc);
    S.tier = effectiveTier(calc);
    S.report = null;
    S.compatOther = null; S.compat = null; S.compatReport = null;
    renderPreview(calc, summary);
    refreshFree30Slots();
    if (bankPending()) applyBankPending();   /* ?code= 링크로 받은 이용권을 이 1건에 */
    enterTierFlow();
  }

  /* ?tier=... 로 들어온 사람 — 결과를 계산한 직후 그 단계 결제창으로 직행 */
  function enterTierFlow() {
    var t = S.entryTier;
    if (S.payPreview && S.calc) { setTimeout(function () { openPay(t || 2); }, 260); return; }
    if (!t || S.entryTierDone) return;
    S.entryTierDone = true;
    if (betaTrial()) return;                 /* 무료 체험판에서는 결제창을 열지 않는다 */
    if (bankPending()) return;               /* 받은 이용권 코드를 먼저 적용하고 본다 */
    if (bankPending()) return;               /* 받은 이용권 코드를 먼저 적용하고 본다 */
    if (!paidMode()) return;                  /* 결제(계좌이체·카드)가 열리기 전에는 결제창을 자동으로 열지 않는다(안내 배지만) */
    if (t <= S.tier) return;                 /* 이미 열려 있으면 결제창 없이 그대로 본다 */
    setTimeout(function () { openPay(t); }, 260);
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  $('#inputForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (S.mode === 'compat') { submitMainCompat(); return; }
    var err = $('#formErr'); err.textContent = '';
    var name = $('#name').value.trim();
    var bv = birthValue('me');
    var slot = selectedTimeSlot();
    var timeKnown = !!slot;
    if (!name) { err.textContent = '이름을 입력해 주세요'; return; }
    if (name.length > 20) { err.textContent = '이름은 20자 이내로 입력해 주세요'; return; }
    if (/[<>]/.test(name)) { err.textContent = '이름에 사용할 수 없는 문자가 있습니다'; return; }
    if (!bv.ok) { err.textContent = bv.msg; return; }
    var genderEl = $('input[name=gender]:checked');
    if (!genderEl) { err.textContent = '성별을 선택해 주세요 (운이 흐르는 방향이 달라집니다)'; return; }
    var dparts = [bv.y, bv.m, bv.d];
    var btn = $('#submitBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>사주를 계산하고 있습니다';
    try {
      run({
        name: name, y: dparts[0], m: dparts[1], d: dparts[2],
        h: timeKnown ? slot.h : null, minute: timeKnown ? slot.minute : 0,
        gender: genderEl.value,
        timeKnown: timeKnown
      });
      S.calc.birthLine = bv.label;
      S.calc.lunarText = bv.lunarText;
      S.calc.calType = bv.cal;
      renderPerson(S.calc);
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
  /* 공유 버튼 — 화면 어디서든 같은 동작(리포트 안에 동적으로 그려지는 버튼 포함) */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-share]') : null;
    if (!t) return;
    e.preventDefault();
    shareApp(t.getAttribute('data-share'));
  });
  /* 선착순 무료 체험 버튼 — 화면 어디서든 같은 동작 */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-free30]') : null;
    if (!t) return;
    e.preventDefault();
    openFree();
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
    ls(STORE_KEY, '');
    ls(FREE_PASS_KEY, '');
    S.freePass = betaTrial();
    S.tier = S.calc ? effectiveTier(S.calc) : 0;
    S.compatOther = null; S.compat = null; S.compatReport = null;
    F30.local = false;
    updateCta();
    refreshFree30Slots();
    $('#adminTier').innerHTML = '이 브라우저의 잠금 해제(사주·궁합)와 무료 체험을 모두 지웠습니다.' +
      (betaTrial() ? ' 지금은 무료 체험판이라 결제 없이 다시 전부 열려 있습니다.' : '');
    toast('이 브라우저 잠금 해제를 초기화했습니다');
  });
  $('#adminFreeReload').addEventListener('click', loadAdminFree);
  $('#adminFreeReset').addEventListener('click', function () {
    if (!window.confirm('선착순 무료 체험 카운터를 0으로 되돌릴까요? 참여 기록이 모두 지워집니다.')) return;
    resetAdminFree();
  });

  /* ── 카톡 → 크롬·사파리 넘김(handoff) ───────────────────
   * 카톡 안에서는 PDF를 저장할 수 없으니, 지금 입력값을 주소에 담아 다른 브라우저로 넘긴다.
   * 받는 쪽은 폼을 그대로 채우고 같은 리포트를 다시 열어 준다.
   */
  function handoffUrl() {
    var p = [];
    function add(k, v) {
      if (v === undefined || v === null || v === '') return;
      p.push(k + '=' + encodeURIComponent(v));
    }
    var nameEl = $('#name');
    var name = (nameEl && nameEl.value ? nameEl.value : '').trim();
    if (!name && S.calc) name = S.calc.name || '';
    add('n', name);
    var by = BIRTH.me.y, bm = BIRTH.me.m, bd = BIRTH.me.d;
    if (!by && S.calc && S.calc.birth) {
      by = S.calc.birth.slice(0, 4);
      bm = Number(S.calc.birth.slice(5, 7));
      bd = Number(S.calc.birth.slice(8, 10));
    }
    add('by', by); add('bm', bm); add('bd', bd);
    add('bc', BIRTH.me.cal || 'solar');
    var btSel = $('#birthTimeSelect');
    add('bt', (btSel && btSel.value) ? btSel.value : 'unknown');
    var gEl = $('#inputForm input[name=gender]:checked');
    add('g', gEl ? gEl.value : (S.calc ? S.calc.gender : ''));
    add('t', S.tone);
    add('h', '1');
    /* 2인 궁합까지 보고 있었다면 상대방 정보도 같이 넘긴다 */
    if (S.mode === 'compat' || S.compatOther) {
      var pNameEl = $('#pName');
      var pn = (pNameEl && pNameEl.value ? pNameEl.value : '').trim();
      if (!pn && S.compatOther) pn = S.compatOther.name || '';
      add('md', 'compat'); add('pn', pn);
      add('py', BIRTH.other.y); add('pm', BIRTH.other.m); add('pd', BIRTH.other.d);
      add('pc', BIRTH.other.cal || 'solar');
      var ptSel = $('#pTime');
      add('pt', (ptSel && ptSel.value) ? ptSel.value : 'unknown');
      var pgEl = $('#compatFields input[name=pGender]:checked');
      add('pg', pgEl ? pgEl.value : '');
      var relEl = $('#compatFields input[name=mRel]:checked');
      add('rel', relEl ? relEl.value : (S.compatRel || 'couple'));
    }
    return location.origin + location.pathname + (p.length ? '?' + p.join('&') : '');
  }

  function readCal(qs, key, fallback) {
    var v = qs.get(key);
    return (v === 'solar' || v === 'lunar' || v === 'lunarLeap') ? v : fallback;
  }
  /* handoff 주소의 값을 폼에 그대로 채운다(계산은 부트 뒤 한 번 더 돌린다) */
  function applyHandoff(qs) {
    if (!qs || !qs.get('by') || !qs.get('n')) return null;
    var me = BIRTH.me;
    me.cal = readCal(qs, 'bc', 'solar');
    me.y = Number(qs.get('by')) || '';
    me.m = Number(qs.get('bm')) || '';
    me.d = Number(qs.get('bd')) || '';
    if (!me.y || !me.m || !me.d) return null;
    var nameEl = $('#name');
    if (nameEl) nameEl.value = String(qs.get('n')).slice(0, 20);
    var btSel = $('#birthTimeSelect');
    if (btSel) {
      var bt = qs.get('bt') || 'unknown';
      var has = false;
      for (var i = 0; i < btSel.options.length; i++) { if (btSel.options[i].value === bt) { has = true; break; } }
      btSel.value = has ? bt : 'unknown';
    }
    var g = qs.get('g');
    if (g === 'male' || g === 'female') {
      var gr = $('#inputForm input[name=gender][value="' + g + '"]');
      if (gr) gr.checked = true;
    }
    var t = qs.get('t');
    if (t === 'spicy' || t === 'normal') S.tone = t;
    /* 궁합 상대 */
    var compat = qs.get('md') === 'compat' && !!qs.get('py');
    if (compat) {
      var ot = BIRTH.other;
      ot.cal = readCal(qs, 'pc', 'solar');
      ot.y = Number(qs.get('py')) || '';
      ot.m = Number(qs.get('pm')) || '';
      ot.d = Number(qs.get('pd')) || '';
      var pNameEl = $('#pName');
      if (pNameEl && qs.get('pn')) pNameEl.value = String(qs.get('pn')).slice(0, 20);
      var ptSel = $('#pTime');
      if (ptSel && qs.get('pt')) {
        for (var j = 0; j < ptSel.options.length; j++) {
          if (ptSel.options[j].value === qs.get('pt')) { ptSel.value = qs.get('pt'); break; }
        }
      }
      var pg = qs.get('pg');
      if (pg === 'male' || pg === 'female') {
        var pgr = $('#compatFields input[name=pGender][value="' + pg + '"]');
        if (pgr) pgr.checked = true;
      }
      var rel = qs.get('rel');
      if (rel) {
        var rr = $('#compatFields input[name=mRel][value="' + rel + '"]');
        if (rr) rr.checked = true;
      }
    }
    return { compat: compat };
  }

  /* 받은 값을 그대로 계산해 같은 리포트까지 다시 연다 */
  function resumeHandoff(hd) {
    setTimeout(function () {
      var form = $('#inputForm');
      if (!form) return;
      if (hd.compat) setMode('compat');
      try {
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      } catch (e) {
        form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
      setTimeout(function () {
        if (!S.calc) return;   /* 날짜가 잘못됐으면 폼 오류 문구만 남긴다 */
        openReport();
        toast('입력하신 정보 그대로 리포트를 다시 열었습니다 · 맨 아래 ‘PDF로 저장하기’를 눌러 주세요');
      }, 320);
    }, 220);
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  (function boot() {
    var qs = new URLSearchParams(location.search);
    /* ?pay=1 — 진영님·지니 확인용 미리보기. 이 브라우저 탭에서만 유료 화면을 보여 준다
       (다른 손님의 체험판에는 영향이 없고, 여기서도 코드 없이는 어떤 단계도 열리지 않는다). */
    S.payPreview = qs.get('pay') === '1';
    S.bankDemo = S.payPreview && qs.get('bankdemo') === '1';   /* 견본 계좌로 계좌이체 블록 미리보기 */
    S.freePass = betaTrial();
    S.tier = 0;
    S.entryTier = parseEntryTier(qs);   /* ?tier=9900 — 주간 사주 메일 링크 */
    /* ?code=… — 계좌이체 입금 확인 후 보낸 이용권 링크. 사주를 조회하면 그 1건에 적용된다. */
    var bankCode = String(qs.get('code') || qs.get('bank') || '').trim();
    if (bankCode) {
      var bankInfo = parseBankToken(bankCode);
      if (bankInfo) setBankPending({ tok: bankCode, t: bankInfo.tier, exp: bankInfo.exp, id: bankInfo.id, ts: Date.now() });
    }
    S.tone = readTone();
    var handoff = applyHandoff(qs);   /* renderBirthSlots 전에 넣어야 연·월·일이 선택된 채로 그려진다 */
    renderBirthSlots();
    /* 공유 버튼 — 무료 요약 아래 · 리포트 위/아래 */
    ['sharePreviewSlot', 'shareTopSlot', 'shareBottomSlot'].forEach(function (id) {
      var el = $('#' + id);
      if (el) el.innerHTML = shareBoxHtml('saju');
    });
    setTone(S.tone);
    /* 입력 화면의 설명 스타일 토글 */
    $$('input[name=tone]').forEach(function (r) {
      r.onchange = function () { setTone(r.value, { rerender: true }); };
    });
    if (qs.get('admin') === '1') { startFree30(); showAdmin(); return; }
    show('input');
    updateCta();
    setMode('me');
    startFree30();
    renderEntryBar();
    if (bankPending()) toast('이용권 코드를 받았어요 — 사주를 조회하면 그 1건에 적용됩니다');
    if (S.entryTier && !betaTrial()) document.title = entryTierName(S.entryTier) + ' · 천기누설 사주명리학';
    $$('[data-legal]').forEach(function (b) {
      b.onclick = function () { openLegal(b.getAttribute('data-legal')); };
    });
    if (handoff) resumeHandoff(handoff);
  })();
})();
