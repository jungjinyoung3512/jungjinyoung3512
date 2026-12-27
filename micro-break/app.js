/* ============================================================
   마이크로 브레이크 — app.js
   개인 체험 모드 (4단계) + 강사 스크린 모드 (탭 전환)
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---------- Firebase (기존 웹앱 jy-run-100m 프로젝트 공용) ---------- */
  const FB_CONFIG = {
    apiKey: 'AIzaSyATHgKSeMI0Xmw1sC01FuQXbnXeS9zkTYA',
    authDomain: 'jy-run-100m.firebaseapp.com',
    databaseURL: 'https://jy-run-100m-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'jy-run-100m',
    storageBucket: 'jy-run-100m.firebasestorage.app',
    messagingSenderId: '977342156141',
    appId: '1:977342156141:web:f9842fcc67a819ce621e64'
  };
  const DEFAULT_ROOM = 'JY89';
  const ROOM_PREFIX = 'rooms/micro-break/';
  const PLOS_URL = 'https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0272460';

  /* ============================================================
     데이터
     ============================================================ */
  const ICONS = {
    shorts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="2.4"/><path d="M10.6 9.2l4.1 2.8-4.1 2.8z" fill="currentColor" stroke="none"/></svg>',
    news: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7 9h6M7 12.5h10M7 16h10"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H11l-4.5 3.5V16H6.5A2.5 2.5 0 0 1 4 13.5z"/><path d="M8.5 9.4h7M8.5 12.1h4.5"/></svg>',
    coffee: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h11v5.5A4 4 0 0 1 12 17.5H9a4 4 0 0 1-4-4z"/><path d="M16 9.5h1.6a2.4 2.4 0 0 1 0 4.8H16"/><path d="M8 4.4v1.4M11 3.8v2M14 4.4v1.4"/></svg>',
    blank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.6" stroke-dasharray="2.2 3.2"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/></svg>',
    breath: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.4h9.4a2.6 2.6 0 1 0-2.5-3.2"/><path d="M4 12.8h12.8a2.7 2.7 0 1 1-2.6 3.4"/><path d="M4 16.4h5.4"/></svg>',
    stretch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.1"/><path d="M12 8v6M7.6 10.4c1.4-.9 2.9-1.4 4.4-1.4s3 .5 4.4 1.4M8.6 20l2-4.4h2.8l2 4.4"/></svg>',
    water: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4.5h8l-1 14a2 2 0 0 1-2 1.8h-2a2 2 0 0 1-2-1.8z"/><path d="M8.6 11.6c1.2-.9 2.2-.9 3.4 0s2.2.9 3.4 0"/></svg>',
    window: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 14.6l4.4-3.4 3.4 2.7 3-1.9 5.2 3.5"/><circle cx="16" cy="9" r="1.3" fill="currentColor" stroke="none"/></svg>',
    walk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.6" cy="4.6" r="1.9"/><path d="M12.4 8.1l-1.1 5 2.9 2.5.9 4.4M11.3 13.1l-3.1 1.2-1.1 4.2M12.3 9.1l3.4 1.6 2.2 2.6"/></svg>'
  };

  const BEHAVIORS = [
    { id: 'shorts', name: '쇼츠·릴스 보기', type: 'fake', delta: -7,
      why: '짧은 영상은 다음 보상 미리보기로 시선을 계속 붙잡아요. 눈은 쉬어도 주의 회로는 계속 작동해요.' },
    { id: 'news', name: '뉴스·포털 확인', type: 'fake', delta: -5,
      why: '새 소식을 읽는 동안 뇌는 계속 판단하고 정리해요. 정보를 덜어내는 게 아니라 더하는 휴식이에요.' },
    { id: 'chat', name: '카톡·메신저 답장', type: 'fake', delta: -5,
      why: '답장 한 줄에도 읽기·판단·감정 조절이 들어가요. 쉬는 시간에 일을 다시 여는 셈이에요.' },
    { id: 'coffee', name: '커피 한 잔 추가', type: 'fake', delta: -3,
      why: '카페인은 각성 스위치를 잠깐 올릴 뿐, 소모된 에너지를 채우지 않아요. 늦은 오후엔 수면까지 밀려요.' },
    { id: 'blank', name: '멍때리기', type: 'neutral', delta: 0,
      why: '의도 없는 멍때리기는 뇌를 잠깐 달래요. 다만 생각이 일로 꼬리를 물면 중립에 머물러요. 3분 타이머를 두면 더 좋아요.' },
    { id: 'breath', name: '눈 감고 호흡', type: 'real', delta: 8,
      why: '길게 내쉬는 호흡은 부교감신경을 켜요. 90초만 이어도 심박이 가라앉고 주의가 넓어져요.' },
    { id: 'stretch', name: '어깨·목 스트레칭', type: 'real', delta: 6,
      why: '목·어깨의 긴장을 풀면 ‘아직 긴장 상태’라는 몸의 신호가 줄어요. 눈은 감고 20초만 길게 늘여 보세요.' },
    { id: 'water', name: '물 한 잔 마시기', type: 'real', delta: 4,
      why: '목마름은 이미 탈수의 늦은 신호일 수 있어요. 물 한 잔은 집중력 저하를 막는 가장 빠른 회복이에요.' },
    { id: 'window', name: '창밖 먼 곳 보기', type: 'real', delta: 6,
      why: '20분마다 6m(20피트) 밖을 20초 — 눈 근육과 주의 회로를 동시에 풀어 주는 20-20-20 원리예요.' },
    { id: 'walk', name: '짧은 산책', type: 'real', delta: 9,
      why: '자리에서 일어나 걷는 것만으로 주의 회복(Attention Restoration)이 시작돼요. 3분이면 충분한 체감 변화가 있어요.' }
  ];
  const BEHAVIOR_BY_ID = {};
  const BEHAVIOR_ORDER = {};
  BEHAVIORS.forEach((b, i) => { BEHAVIOR_BY_ID[b.id] = b; BEHAVIOR_ORDER[b.id] = i; });

  const TYPE_META = {
    fake: { label: '가짜 휴식(자극 추가)' },
    neutral: { label: '중립(습관)' },
    real: { label: '진짜 쉼(회복)' }
  };

  function behaviorDelta(b, tagId) {
    if (b.id === 'chat' && tagId === 'people') return -7;
    return b.delta;
  }
  function behaviorWhy(b, tagId) {
    if (b.id === 'chat' && tagId === 'people') return b.why + ' 특히 감정·대인 업무 뒤에는 관계 응대가 회복을 더 깎아요.';
    return b.why;
  }

  const TAGS = {
    office: {
      name: '사무·반복',
      note: '지금 고른 태그 · 사무·반복 — 메타분석에서 마이크로브레이크 효과가 가장 컸어요 (d = .56, 연구 2편).',
      evidence: '사무·반복 업무는 마이크로브레이크의 효과가 가장 컸던 유형이에요(메타분석 d = .56). 지금처럼 짧고 자주 끊는 휴식이 잘 맞습니다.',
      eviTag: { b: 'd = .56', small: '사무·반복 · p = .047' },
      routines: [
        { t: '60분마다 90초 “화면 밖 리셋”', d: '창밖 먼 곳 20초 × 3 → 어깨·목 스트레칭. 단순·반복 업무일수록 짧게 자주 끊는 휴식이 효과적이었어요(d = .56).' },
        { t: '점심 뒤 3분 짧은 산책', d: '자리에서 일어나 걷는 것만으로 오후의 반복 업무 집중을 다시 깨울 수 있어요.' }
      ]
    },
    creative: {
      name: '창의·기획',
      note: '지금 고른 태그 · 창의·기획 — 창의 업무에서 작지만 유의한 효과가 있었어요 (d = .38, 연구 3편).',
      evidence: '창의·기획 업무는 메타분석에서 d = .38의 유의한 효과가 있었어요. 짧은 휴식도 도움이 되지만, 3분 이상 생각을 비우는 시간이 더 잘 맞아요.',
      eviTag: { b: 'd = .38', small: '창의·기획 · p = .006' },
      routines: [
        { t: '막힐 때 3분 “생각 놓기 멍 + 창밖 먼 곳”', d: '아이디어가 막힌 순간엔 더 붙잡지 말고, 창밖 먼 곳을 보며 생각을 비워 주세요. 창의 업무 휴식 효과 d = .38.' },
        { t: '25분 집중 → 3분 산책 리듬', d: '자리를 떠나 걷는 동안 머릿속이 정리되며 다음 아이디어로 이어져요.' }
      ]
    },
    high: {
      name: '고난도 인지',
      note: '지금 고른 태그 · 고난도 인지 — 메타분석에서 고난도 인지·감정 소모 업무는 10분 이상의 휴식이 필요하다는 결론이었어요. 지금의 90초 리셋은 첫 단추로 삼으세요.',
      evidence: '고난도 인지 업무는 메타분석에서 짧은 마이크로브레이크의 성과 효과가 유의하지 않았어요(d = −.09). 에너지를 크게 소모한 업무는 10분 이상의 휴식이 필요하다는 결론이었어요. 지금 90초 리셋은 첫 단추이고, 오늘 10분 브레이크를 한 번 확보해 두세요.',
      eviTag: { b: '10분 이상', small: '고난도 인지 · d = −.09(비유의)' },
      routines: [
        { t: '오전·오후 각각 10분, 화면 없는 휴식', d: '고난도 인지·감정 소모 업무는 10분 이상의 휴식에서 회복이 필요하다는 결과가 나왔어요. 일정에 미리 못 박아 두세요.' },
        { t: '1시간마다 90초 4-4-6 호흡', d: '10분 휴식까지 버티는 동안 각성을 가라앉히는 최소 장치예요. 길게 내쉬는 호흡이 핵심.' }
      ]
    },
    people: {
      name: '감정·대인',
      note: '지금 고른 태그 · 감정·대인 — 메타분석에서 감정 소모가 큰 업무는 10분 이상의 휴식이 필요하다는 결론이었어요. 짧은 휴식에선 자극을 더하지 않는 것부터 시작해요.',
      evidence: '감정·대인 업무는 감정 소모가 큰 유형이에요. 메타분석에서는 에너지를 크게 소모한 업무일수록 10분 이상의 휴식이 필요하다는 결론이 나왔어요(감정 소모 업무의 피로 감소 d = .46). 90초 호흡으로 경계를 내리고, 오늘 10분 화면 없는 휴식을 꼭 챙겨 보세요.',
      eviTag: { b: '10분 이상', small: '감정·대인 · 피로 d = .46' },
      routines: [
        { t: '응대·상담이 끝난 직후 90초 “눈 감고 호흡”', d: '관계 응대 뒤엔 다음 사람을 만나기 전에 호흡으로 경계를 내려놓는 전환 의식이 필요해요.' },
        { t: '업무 종료 후 메신저 알림 10분 끄기', d: '감정 소모 업무는 10분 이상의 회복이 필요해요. 퇴근 직후 알림을 잠시 끄고 화면 없는 시간을 확보하세요.' }
      ]
    }
  };

  /* ---------- 90초 실전 리셋 4종 ---------- */
  const RESETS = [
    {
      id: 'eye2020', name: '20-20-20 눈 풀기', dur: 60,
      desc: '6m(20피트) 밖 먼 곳을 20초씩, 3번',
      intro: '편한 자세로 앉아요. 시작을 누르면 20초씩 먼 곳을 바라봅니다.',
      doneMsg: '눈 근육이 잠깐 풀렸어요. 시선을 먼 곳에 두는 것만으로도 눈의 초점 근육이 쉬었어요.',
      steps: ['1회차 · 먼 곳 보기', '2회차 · 먼 곳 보기', '3회차 · 먼 곳 보기'],
      guide(t) {
        const round = Math.min(2, Math.floor(t / 20));
        const within = t - round * 20;
        const left = Math.max(1, Math.ceil(20 - within));
        let instr;
        if (within < 5) instr = '화면에서 시선을 떼고, 창밖이나 6m(20피트) 이상 먼 곳의 한 점을 바라보세요.';
        else if (within < 15) instr = '그 점에 시선을 두고, 천천히 눈을 깜빡여 주세요. 눈 근육의 힘을 빼는 중이에요.';
        else instr = '곧 다음 먼 곳으로 시선을 옮길게요. 어깨도 함께 내려놓으세요.';
        return { phase: '먼 곳 보기 ' + (round + 1) + '/3', phaseSec: left, instr, stepIdx: round, breathMode: 'pulse' };
      }
    },
    {
      id: 'breath446', name: '4-4-6 호흡 리듬', dur: 60,
      desc: '들이쉬기 4 · 멈추기 4 · 내쉬기 6, 4번',
      intro: '어깨 힘을 빼고 앉아요. 원이 커지면 들이쉬고, 작아지면 내쉽니다.',
      doneMsg: '4번의 4-4-6 호흡을 마쳤어요. 길게 내쉬는 호흡이 부교감신경을 켜고 심박을 가라앉혔어요.',
      steps: ['1번째 호흡', '2번째 호흡', '3번째 호흡', '4번째 호흡'],
      guide(t) {
        if (t >= 56) {
          return { phase: '자연 호흡', phaseSec: Math.max(1, Math.ceil(60 - t)), instr: '호흡을 자연스럽게 고르세요. 방금 4번의 4-4-6 호흡을 마쳤어요.', stepIdx: 3, breathMode: 'manual', scale: 0.82 };
        }
        const cycle = Math.floor(t / 14);
        const within = t - cycle * 14;
        if (within < 4) {
          return { phase: '들이쉬기', phaseSec: Math.max(1, Math.ceil(4 - within)), instr: '코로 천천히 들이쉬세요 — ' + (cycle + 1) + '번째 호흡', stepIdx: cycle, breathMode: 'manual', scale: 0.6 + 0.4 * (within / 4) };
        }
        if (within < 8) {
          return { phase: '멈추기', phaseSec: Math.max(1, Math.ceil(8 - within)), instr: '잠시 멈추세요 — 어깨 힘을 빼고 가만히', stepIdx: cycle, breathMode: 'manual', scale: 1.0 };
        }
        return { phase: '내쉬기', phaseSec: Math.max(1, Math.ceil(14 - within)), instr: '입으로 길게 내쉬세요 — ' + (cycle + 1) + '번째 호흡', stepIdx: cycle, breathMode: 'manual', scale: 1.0 - 0.4 * ((within - 8) / 6) };
      }
    },
    {
      id: 'sound3', name: '소리 3개 찾기', dur: 45,
      desc: '눈 감고 주변 소리 3개를 세어 보기',
      intro: '눈을 감거나 시선을 아래로 내려요. 시작을 누르면 15초씩 소리 3개를 찾습니다.',
      doneMsg: '방금 45초, 아무것도 해결하지 않았지만 뇌는 잠깐 쉬었어요. 소리를 ‘찾는’ 데 집중하면 생각이 끊깁니다.',
      steps: ['가까운 소리', '먼 곳의 소리', '내 몸의 소리'],
      guide(t) {
        const round = Math.min(2, Math.floor(t / 15));
        const within = t - round * 15;
        const left = Math.max(1, Math.ceil(15 - within));
        const phases = ['가까운 소리 1/3', '먼 곳의 소리 2/3', '내 몸의 소리 3/3'];
        const instrs = [
          '눈을 감고 가장 가까운 곳에서 들리는 소리 하나를 골라 보세요. 찾으면 아래 1번 칸을 눌러 주세요.',
          '이번엔 가장 먼 곳에서 들리는 소리를 찾아보세요. 찾으면 2번 칸을 눌러 주세요.',
          '마지막은 내 몸에서 나는 소리예요 — 숨소리, 삼키는 소리, 심장 소리. 찾으면 3번 칸을 눌러 주세요.'
        ];
        return { phase: phases[round], phaseSec: left, instr: instrs[round], stepIdx: round, breathMode: 'pulse' };
      }
    },
    {
      id: 'shoulder', name: '어깨·턱 힘 빼기', dur: 45,
      desc: '어깨 올렸다 툭 · 턱 힘 빼기',
      intro: '의자에 등을 기대고 앉아요. 시작을 누르면 어깨·턱·얼굴 순서로 힘을 뺍니다.',
      doneMsg: '어깨와 턱의 긴장을 내려놓았어요. 몸이 풀리면 ‘아직 긴장 상태’라는 신호도 함께 줄어듭니다.',
      steps: ['어깨 올리기', '어깨 떨어뜨리기', '턱·혀 힘 빼기', '얼굴·어깨 이완'],
      guide(t) {
        const segs = [
          { end: 8, phase: '어깨 올리기', instr: '어깨를 귀 쪽으로 천천히 올리세요. 4초 동안 끌어올린 뒤 힘을 느껴 보세요.' },
          { end: 16, phase: '어깨 떨어뜨리기', instr: '어깨를 툭 떨어뜨리며 길게 내쉬세요. 무게가 아래로 사라지는 느낌을 따라가 보세요.' },
          { end: 30, phase: '턱·혀 힘 빼기', instr: '아래턱에 힘을 빼고, 혀끝을 윗니 뒤에 살짝 두세요. 이 사이를 벌리지 말고 가만히.' },
          { end: 45, phase: '얼굴·어깨 이완', instr: '이마·눈가·어깨의 힘을 차례로 빼고, 자연스럽게 숨을 내쉬세요.' }
        ];
        for (let i = 0; i < segs.length; i++) {
          if (t < segs[i].end || i === segs.length - 1) {
            return { phase: segs[i].phase, phaseSec: Math.max(1, Math.ceil(segs[i].end - t)), instr: segs[i].instr, stepIdx: i, breathMode: 'pulse' };
          }
        }
        return { phase: segs[3].phase, phaseSec: 1, instr: segs[3].instr, stepIdx: 3, breathMode: 'pulse' };
      }
    }
  ];
  const RESET_BY_ID = {};
  RESETS.forEach(r => { RESET_BY_ID[r.id] = r; });

  /* ---------- 데모 20명 응답 (강사 스크린 시연용) ---------- */
  const DEMO_SPECS = [
    [42, 12, 'office', ['shorts', 'news'], ['blank'], ['stretch', 'water'], 'eye2020'],
    [35, 8, 'creative', ['shorts', 'chat'], [], ['breath', 'window'], 'breath446'],
    [58, 5, 'office', ['coffee'], ['blank'], ['water'], 'eye2020'],
    [30, 15, 'people', ['shorts', 'chat', 'news'], [], ['breath'], 'breath446'],
    [64, 5, 'high', ['coffee', 'news'], [], ['window', 'walk'], 'eye2020'],
    [47, 9, 'creative', ['shorts'], ['blank'], ['breath', 'walk'], 'sound3'],
    [25, 18, 'people', ['shorts', 'chat'], [], ['breath', 'stretch'], 'breath446'],
    [52, 4, 'office', ['coffee', 'chat'], [], ['water', 'window'], 'eye2020'],
    [38, 11, 'high', ['shorts', 'news'], [], ['breath', 'walk'], 'breath446'],
    [70, -2, 'office', ['chat', 'coffee'], ['blank'], ['window'], 'eye2020'],
    [44, 7, 'creative', ['shorts', 'chat'], [], ['breath', 'walk'], 'sound3'],
    [33, 13, 'high', ['news', 'shorts'], [], ['breath', 'stretch'], 'breath446'],
    [61, 3, 'people', ['coffee'], [], ['water', 'window'], 'shoulder'],
    [49, 6, 'office', ['shorts', 'news'], ['blank'], ['stretch', 'water'], 'eye2020'],
    [28, 16, 'people', ['chat', 'news'], [], ['breath', 'stretch'], 'breath446'],
    [55, 1, 'creative', ['shorts'], [], ['window', 'water'], 'sound3'],
    [41, 10, 'office', ['shorts', 'chat'], [], ['breath', 'walk'], 'eye2020'],
    [36, 14, 'high', ['news'], ['blank'], ['breath', 'stretch'], 'breath446'],
    [68, -3, 'office', ['shorts', 'chat'], [], ['water'], 'shoulder'],
    [46, 8, 'creative', [], [], ['breath', 'walk', 'window'], 'sound3']
  ];
  function buildDemoResponses() {
    const base = Date.now() - 3600 * 1000;
    return DEMO_SPECS.map((sp, i) => {
      const pre = sp[0], delta = sp[1], tag = sp[2];
      const fake = sp[3], neutral = sp[4], real = sp[5], resetId = sp[6];
      return {
        pre: pre, post: pre + delta, delta: delta, tag: tag,
        fake: fake, neutral: neutral, real: real,
        choices: fake.concat(neutral, real),
        reset: resetId, resetName: RESET_BY_ID[resetId].name,
        ts: base + i * 1000, demo: true
      };
    });
  }

  /* ============================================================
     상태
     ============================================================ */
  const params = new URLSearchParams(location.search);
  const urlRoomRaw = (params.get('room') || '').trim().toUpperCase();
  const urlRoom = /^[A-Z0-9]{2,12}$/.test(urlRoomRaw) ? urlRoomRaw : null;
  const roomMode = params.get('mode') === 'room' && !!urlRoom;

  const state = {
    tab: 'personal',
    step: 1,
    pre: 50,
    post: 50,
    tag: null,
    selected: new Set(),
    resetId: null,
    resetDone: false,
    reportShown: false,
    roomMode: roomMode,
    room: urlRoom,
    submitted: false
  };

  const player = {
    resetId: null, running: false, done: false, elapsed: 0, startedAt: 0,
    rafId: 0, taps: new Set(), lastRound: -1, cache: {}
  };
  const PLAYER_C = 2 * Math.PI * 86;

  const host = {
    room: urlRoom || DEFAULT_ROOM,
    preset: 90, duration: 90, remaining: 90,
    running: false, finished: false, revealed: false, soundOn: false,
    responses: {}, net: 'connecting', demoBusy: false,
    clearArmed: false, clearTimer: null, timerId: null, endAt: 0,
    listenerBound: false, inited: false
  };
  const HOST_C = 2 * Math.PI * 88;

  let sendBusy = false;
  let toastTimer = null;

  /* ============================================================
     유틸
     ============================================================ */
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }
  function formatSigned(n) {
    if (n === 0) return '±0점';
    return (n > 0 ? '+' : '−') + Math.abs(n) + '점';
  }
  function formatSigned1(x) {
    if (Math.abs(x) < 0.05) return '±0.0';
    return (x > 0 ? '+' : '−') + Math.abs(x).toFixed(1);
  }
  function vib(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* noop */ }
  }
  function syncRange(el, val) {
    el.style.setProperty('--p', Math.max(0, Math.min(100, val)) + '%');
  }
  function setStep1Enabled() {
    const ok = !!state.tag;
    $('#toStep2').disabled = !ok;
    $('#step1Hint').textContent = ok
      ? '선택 완료 — ' + TAGS[state.tag].name + '. 이제 [다음]을 눌러 주세요.'
      : '직군·상황을 하나 고르면 다음으로 넘어갈 수 있어요.';
  }

  /* ============================================================
     개인 체험 — 단계 이동
     ============================================================ */
  function navigate(step) {
    if (step === 2 && !state.tag) { toast('먼저 직군·상황을 골라 주세요.'); return; }
    if (step === 4 && !state.resetDone) { toast('먼저 90초 리셋을 끝내 주세요.'); return; }
    if (state.step === 3 && step !== 3) pausePlayerIfRunning();
    state.step = step;
    for (let i = 1; i <= 4; i++) {
      const el = $('#step' + i);
      if (el) el.hidden = (i !== step);
    }
    updateStepper();
    if (step === 2) {
      $('#step2TagNote').textContent = TAGS[state.tag].note;
      refreshBreakCards();
      updateVerdictSummary();
    }
    if (step === 3) {
      refreshResetCards();
      if (state.resetId) {
        $('#resetPlayer').hidden = false;
        renderPlayerFrame(player.elapsed);
      } else {
        $('#resetPlayer').hidden = true;
      }
      $('#toStep4').disabled = !state.resetDone;
    }
    if (step === 4) enterStep4();
    const target = $('#step' + step);
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo(0, Math.max(0, top));
    }
  }

  function updateStepper() {
    $$('#stepper .st').forEach(li => {
      const s = Number(li.dataset.s);
      li.classList.toggle('on', s === state.step);
      li.classList.toggle('done', s < state.step);
    });
  }

  /* ---------- STEP 1 ---------- */
  function bindStep1() {
    const preRange = $('#preRange');
    const out = $('#preValOut');
    const apply = () => {
      state.pre = Math.max(0, Math.min(100, parseInt(preRange.value, 10) || 0));
      syncRange(preRange, state.pre);
      out.innerHTML = state.pre + '<span>점</span>';
    };
    preRange.addEventListener('input', apply);
    syncRange(preRange, state.pre);
    out.innerHTML = state.pre + '<span>점</span>';

    $$('#tagGrid .tag-card').forEach(btn => {
      btn.addEventListener('click', () => {
        state.tag = btn.dataset.tag;
        $$('#tagGrid .tag-card').forEach(b => b.setAttribute('aria-checked', b === btn ? 'true' : 'false'));
        setStep1Enabled();
        refreshBreakCards();
      });
    });
    setStep1Enabled();
    $('#toStep2').addEventListener('click', () => navigate(2));
  }

  /* ---------- STEP 2 ---------- */
  function buildBreakCards() {
    $('#breakGrid').innerHTML = BEHAVIORS.map(b =>
      '<button type="button" class="break-card type-' + b.type + '" data-id="' + b.id + '" aria-pressed="false">' +
        '<span class="bc-top">' +
          '<span class="bc-icon" aria-hidden="true">' + ICONS[b.id] + '</span>' +
          '<span class="bc-name">' + b.name + '</span>' +
          '<span class="bc-check" aria-hidden="true">✓</span>' +
        '</span>' +
        '<span class="bc-verdict" hidden>' +
          '<span class="verdict-badge">' + TYPE_META[b.type].label + '</span>' +
          '<span class="verdict-delta" data-delta></span>' +
        '</span>' +
        '<span class="bc-why" hidden></span>' +
      '</button>'
    ).join('');
    $('#breakGrid').addEventListener('click', e => {
      const card = e.target.closest('.break-card');
      if (!card) return;
      const id = card.dataset.id;
      if (state.selected.has(id)) state.selected.delete(id); else state.selected.add(id);
      renderBreakCard(card);
      updateVerdictSummary();
    });
  }
  function renderBreakCard(card) {
    const b = BEHAVIOR_BY_ID[card.dataset.id];
    if (!b) return;
    const on = state.selected.has(b.id);
    card.setAttribute('aria-pressed', on ? 'true' : 'false');
    const verdict = $('.bc-verdict', card);
    const why = $('.bc-why', card);
    verdict.hidden = !on;
    why.hidden = !on;
    if (on) {
      $('[data-delta]', card).textContent = formatSigned(behaviorDelta(b, state.tag));
      why.textContent = behaviorWhy(b, state.tag);
    }
  }
  function refreshBreakCards() {
    $$('#breakGrid .break-card').forEach(renderBreakCard);
  }
  function updateVerdictSummary() {
    const ids = BEHAVIORS.map(b => b.id).filter(id => state.selected.has(id));
    const has = ids.length > 0;
    $('#vsEmpty').hidden = has;
    $('#vsBody').hidden = !has;
    $('#toStep3').disabled = !has;
    if (!has) return;
    let f = 0, n = 0, r = 0, sum = 0;
    ids.forEach(id => {
      const b = BEHAVIOR_BY_ID[id];
      if (b.type === 'fake') f++; else if (b.type === 'neutral') n++; else r++;
      sum += behaviorDelta(b, state.tag);
    });
    $('#cntFake').textContent = String(f);
    $('#cntNeutral').textContent = String(n);
    $('#cntReal').textContent = String(r);
    const sumEl = $('#sumDelta');
    sumEl.textContent = formatSigned(sum);
    sumEl.className = sum > 0 ? 'up' : sum < 0 ? 'down' : '';
  }

  /* ---------- STEP 3 : 90초 리셋 ---------- */
  function buildResetCards() {
    $('#resetGrid').innerHTML = RESETS.map(r =>
      '<button type="button" class="reset-card" data-id="' + r.id + '" role="radio" aria-checked="false">' +
        '<span class="rc-top"><span class="rc-name">' + r.name + '</span><span class="rc-dur">' + r.dur + '초</span></span>' +
        '<span class="rc-desc">' + r.desc + '</span>' +
      '</button>'
    ).join('');
    $('#resetGrid').addEventListener('click', e => {
      const card = e.target.closest('.reset-card');
      if (card) selectReset(card.dataset.id);
    });
  }
  function refreshResetCards() {
    $$('#resetGrid .reset-card').forEach(c => c.setAttribute('aria-checked', c.dataset.id === state.resetId ? 'true' : 'false'));
  }
  function stopPlayerHard() {
    if (player.rafId) cancelAnimationFrame(player.rafId);
    player.rafId = 0;
    player.running = false;
  }
  function pausePlayerIfRunning() {
    if (player.running) {
      player.elapsed = Math.min(RESET_BY_ID[player.resetId].dur, player.elapsed + (performance.now() - player.startedAt) / 1000);
      stopPlayerHard();
      renderPlayerFrame(player.elapsed);
    }
  }
  function selectReset(id) {
    const r = RESET_BY_ID[id];
    if (!r) return;
    stopPlayerHard();
    state.resetId = id;
    state.resetDone = false;
    player.resetId = id;
    player.done = false;
    player.elapsed = 0;
    player.startedAt = 0;
    player.taps.clear();
    player.lastRound = -1;
    player.cache = {};
    refreshResetCards();
    $('#toStep4').disabled = true;
    const pl = $('#resetPlayer');
    pl.hidden = false;
    $('#playerName').textContent = r.name;
    $('#playerTotal').textContent = '총 ' + r.dur + '초 · 무음';
    $('#playerSteps').innerHTML = r.steps.map((s, i) => '<li><span class="ps-num">' + (i + 1) + '</span><span>' + s + '</span></li>').join('');
    $('#playerSteps').hidden = false;
    $$('#playerTaps .tap-slot').forEach(t => t.classList.remove('on'));
    $('#playerTaps').hidden = (id !== 'sound3');
    $('#playerDone').hidden = true;
    $('#playerRing').classList.remove('done');
    $('#playerBreath').className = 'p-breath pulse paused';
    $('#playerBreath').style.transform = '';
    $('#playerRingFill').style.strokeDasharray = PLAYER_C.toFixed(2);
    renderPlayerFrame(0);
    setTimeout(() => { if (!$('#resetPlayer').hidden) $('#resetPlayer').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 80);
  }
  function setPText(sel, key, val) {
    if (player.cache[key] === val) return;
    player.cache[key] = val;
    $(sel).textContent = val;
  }
  function paintPlayerSteps(activeIdx, allDone) {
    Array.from($('#playerSteps').children).forEach((li, i) => {
      li.classList.toggle('done', allDone || (activeIdx >= 0 && i < activeIdx));
      li.classList.toggle('on', !allDone && i === activeIdx);
    });
  }
  function renderPlayerFrame(t) {
    if (!player.resetId) return;
    const reset = RESET_BY_ID[player.resetId];
    const ringFill = $('#playerRingFill');
    const ringWrap = $('#playerRing');
    const breath = $('#playerBreath');
    if (player.done) {
      ringWrap.classList.add('done');
      ringFill.style.strokeDashoffset = '0';
      setPText('#playerRemain', 'remain', '0');
      setPText('#playerPhase', 'phase', '완료');
      setPText('#playerPhaseSec', 'sec', '✓');
      setPText('#playerInstr', 'instr', reset.doneMsg);
      setPText('#btnPlayerStart', 'btn', '↻ 다시 하기');
      paintPlayerSteps(-1, true);
      breath.className = 'p-breath';
      breath.style.transform = 'scale(0.84)';
      $('#playerTaps').hidden = true;
      $('#playerDone').hidden = false;
      $('#playerDone').textContent = '✅ 완료! 아래 [다음 → 전·후 회복 리포트]에서 리셋 후 체감 점수를 적어 보세요.';
      $('#btnPlayerStart').textContent = '↻ 다시 하기';
      return;
    }
    ringWrap.classList.remove('done');
    const frac = Math.max(0, 1 - (t / reset.dur));
    ringFill.style.strokeDashoffset = (PLAYER_C * (1 - frac)).toFixed(2);
    const remain = Math.max(0, Math.ceil(reset.dur - t));
    setPText('#playerRemain', 'remain', String(remain));
    $('#playerDone').hidden = true;

    if (!player.running && t <= 0) {
      // 시작 전 대기
      setPText('#playerPhase', 'phase', '준비');
      setPText('#playerPhaseSec', 'sec', String(reset.dur));
      setPText('#playerInstr', 'instr', reset.intro);
      setPText('#btnPlayerStart', 'btn', '▶ 시작');
      $('#btnPlayerStart').textContent = '▶ 시작';
      paintPlayerSteps(-1, false);
      breath.className = 'p-breath pulse paused';
      breath.style.transform = '';
      $('#playerTaps').hidden = (reset.id !== 'sound3');
      return;
    }

    const g = reset.guide(t);
    setPText('#playerPhase', 'phase', g.phase);
    setPText('#playerPhaseSec', 'sec', String(g.phaseSec));
    setPText('#playerInstr', 'instr', g.instr);
    paintPlayerSteps(g.stepIdx, false);
    if (g.breathMode === 'manual') {
      breath.className = 'p-breath';
      breath.style.transform = 'scale(' + g.scale.toFixed(3) + ')';
    } else {
      breath.style.transform = '';
      breath.className = 'p-breath pulse' + (player.running ? '' : ' paused');
    }
    const btnLabel = player.running ? '⏸ 일시정지' : '▶ 계속';
    setPText('#btnPlayerStart', 'btn', btnLabel);
    $('#btnPlayerStart').textContent = btnLabel;
    if (reset.id === 'sound3' && player.running) {
      $('#playerTaps').hidden = false;
      if (g.stepIdx !== player.lastRound) {
        if (player.lastRound >= 0) vib(25);
        player.lastRound = g.stepIdx;
      }
    } else {
      $('#playerTaps').hidden = (reset.id !== 'sound3');
    }
  }
  function playerTick(now) {
    if (!player.running || !player.resetId) return;
    const reset = RESET_BY_ID[player.resetId];
    const elapsed = Math.min(reset.dur, player.elapsed + (now - player.startedAt) / 1000);
    if (elapsed >= reset.dur) {
      player.elapsed = reset.dur;
      player.running = false;
      player.rafId = 0;
      player.done = true;
      state.resetDone = true;
      $('#toStep4').disabled = false;
      renderPlayerFrame(reset.dur);
      vib([30, 40, 30]);
      return;
    }
    renderPlayerFrame(elapsed);
    player.rafId = requestAnimationFrame(playerTick);
  }
  function startPlayerRun() {
    if (!player.resetId || player.running || player.done) return;
    player.running = true;
    player.startedAt = performance.now();
    player.rafId = requestAnimationFrame(playerTick);
    renderPlayerFrame(player.elapsed);
  }
  function pausePlayer() {
    if (!player.running) return;
    const reset = RESET_BY_ID[player.resetId];
    player.elapsed = Math.min(reset.dur, player.elapsed + (performance.now() - player.startedAt) / 1000);
    stopPlayerHard();
    renderPlayerFrame(player.elapsed);
  }
  function resetPlayerClock() {
    stopPlayerHard();
    if (!player.resetId) return;
    player.done = false;
    player.elapsed = 0;
    player.startedAt = 0;
    player.taps.clear();
    player.lastRound = -1;
    state.resetDone = false;
    $('#toStep4').disabled = true;
    $$('#playerTaps .tap-slot').forEach(t => t.classList.remove('on'));
    $('#playerRing').classList.remove('done');
    renderPlayerFrame(0);
  }
  function bindPlayer() {
    $('#btnPlayerStart').addEventListener('click', () => {
      if (!player.resetId) return;
      if (player.done) {
        resetPlayerClock();
        startPlayerRun();
        return;
      }
      if (player.running) pausePlayer();
      else startPlayerRun();
    });
    $('#btnPlayerReset').addEventListener('click', resetPlayerClock);
    $$('#playerTaps .tap-slot').forEach(btn => {
      btn.addEventListener('click', () => {
        const on = btn.classList.toggle('on');
        const slot = btn.dataset.slot;
        if (on) player.taps.add(slot); else player.taps.delete(slot);
        vib(15);
      });
    });
    $('#toStep4').addEventListener('click', () => {
      if (!state.resetDone) { toast('먼저 리셋 타이머를 끝내 주세요.'); return; }
      navigate(4);
    });
  }

  /* ---------- STEP 4 : 리포트 ---------- */
  function enterStep4() {
    state.post = state.pre;
    const postRange = $('#postRange');
    postRange.value = String(state.post);
    syncRange(postRange, state.post);
    $('#postValOut').innerHTML = state.post + '<span>점</span>';
    $('#preEcho').textContent = String(state.pre);
    $('#report').hidden = true;
    state.reportShown = false;
    ensureFontsForCard();
  }
  function orderSelected() {
    return BEHAVIORS.map(b => b.id).filter(id => state.selected.has(id));
  }
  function interpretDelta(delta) {
    if (delta >= 8) return '90초 만에 체감 배터리가 ' + delta + '점 올라갔어요. 오늘 고른 리셋이 당신에게 맞는 ‘진짜 쉼’이라는 신호예요.';
    if (delta > 0) return '체감 배터리가 ' + delta + '점 올랐어요. 짧지만 분명한 회복 신호예요. 이 리셋을 오늘 한두 번 더 반복해 보세요.';
    if (delta === 0) return '체감 변화는 0점이었어요. 괜찮아요 — 60~90초는 시작점이고 개인차가 있어요. 아래 루틴을 하루에 몇 번 더 쌓아 보세요.';
    return '체감이 ' + Math.abs(delta) + '점 내려갔어요. 리셋이 지금의 피로에는 짧았거나 더 긴 휴식이 필요한 신호일 수 있어요. 오늘은 10분 이상 화면 없는 휴식을 한 번 확보해 보세요.';
  }
  function topFakeSelected() {
    const fakes = orderSelected().filter(id => BEHAVIOR_BY_ID[id].type === 'fake');
    if (!fakes.length) return null;
    fakes.sort((a, b) => behaviorDelta(BEHAVIOR_BY_ID[a], state.tag) - behaviorDelta(BEHAVIOR_BY_ID[b], state.tag) || BEHAVIOR_ORDER[a] - BEHAVIOR_ORDER[b]);
    return BEHAVIOR_BY_ID[fakes[0]];
  }
  function renderReport() {
    if (!state.tag || !state.resetId) return;
    const delta = state.post - state.pre;
    const cls = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
    const tag = TAGS[state.tag];
    const reset = RESET_BY_ID[state.resetId];

    const deltaEl = $('#repDelta');
    deltaEl.textContent = formatSigned(delta);
    deltaEl.className = 'rep-delta ' + cls;
    $('#repBarPre').style.width = state.pre + '%';
    const barPost = $('#repBarPost');
    barPost.style.width = state.post + '%';
    barPost.className = 'rep-bar post ' + cls;
    $('#repPreNum').textContent = state.pre + '점';
    $('#repPostNum').textContent = state.post + '점';
    $('#repInterp').textContent = interpretDelta(delta);
    $('#repMeta').textContent = tag.name + ' · ' + reset.name + ' ' + reset.dur + '초 완료';
    $('#repEvidence').textContent = tag.evidence;
    $('#repEviTag').innerHTML = '<span>내 업무 유형</span><b>' + tag.eviTag.b + '</b><small>' + tag.eviTag.small + '</small>';

    const sel = orderSelected();
    let f = 0, n = 0, r = 0, sum = 0;
    sel.forEach(id => {
      const b = BEHAVIOR_BY_ID[id];
      if (b.type === 'fake') f++; else if (b.type === 'neutral') n++; else r++;
      sum += behaviorDelta(b, state.tag);
    });
    $('#repChoices').textContent = '평소 3~5분 휴식으로 ' + sel.length + '개를 골랐어요 — 가짜 휴식 ' + f + '개 · 중립 ' + n + '개 · 진짜 쉼 ' + r + '개. 예상 뇌 배터리 합계는 ' + formatSigned(sum) + '이었어요.';
    $('#repChoiceChips').innerHTML = sel.map(id => {
      const b = BEHAVIOR_BY_ID[id];
      return '<span class="choice-chip ' + b.type + '">' + b.name + ' · ' + TYPE_META[b.type].label + ' ' + formatSigned(behaviorDelta(b, state.tag)) + '</span>';
    }).join('');
    const tf = topFakeSelected();
    let swap;
    if (tf) {
      swap = '가장 먼저 바꿀 후보: ‘' + tf.name + '’ → 오늘 해 본 ‘' + reset.name + '’. 같은 3~5분이라도 뇌 배터리의 방향이 달라져요.';
      if (state.tag === 'high' || state.tag === 'people') swap += ' 고난도 인지·감정 소모 업무라면 하루에 한 번은 10분 이상의 휴식도 꼭 확보하세요.';
    } else {
      swap = '평소 고른 휴식 중 ‘가짜 휴식’은 없었어요. 지금의 좋은 습관에 ‘시간’만 고정해 보세요 — 출근 직후·점심 뒤·오후 3시처럼요.';
    }
    $('#repSwap').textContent = swap;
    $('#repRoutines').innerHTML = tag.routines.map((rt, i) =>
      '<li><span class="rt-num">' + (i + 1) + '</span><div><b>' + rt.t + '</b><p>' + rt.d + '</p></div></li>'
    ).join('');

    if (state.roomMode) {
      $('#roomSend').hidden = false;
      $('#roomSendCode').textContent = state.room;
      updateSendButton();
    } else {
      $('#roomSend').hidden = true;
    }
    drawCard();
  }
  function bindStep4() {
    const postRange = $('#postRange');
    const out = $('#postValOut');
    const apply = () => {
      state.post = Math.max(0, Math.min(100, parseInt(postRange.value, 10) || 0));
      syncRange(postRange, state.post);
      out.innerHTML = state.post + '<span>점</span>';
      if (state.reportShown) renderReport();
    };
    postRange.addEventListener('input', apply);
    $('#makeReport').addEventListener('click', () => {
      state.reportShown = true;
      $('#report').hidden = false;
      renderReport();
      const rep = $('#report');
      const top = rep.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo(0, Math.max(0, top));
    });
    $('#btnSaveCard').addEventListener('click', saveCardPng);
    $('#btnSendRoom').addEventListener('click', submitRoomResult);
    $('#btnRestartPersonal').addEventListener('click', restartPersonal);
    $('#backTo1').addEventListener('click', () => navigate(1));
    $('#backTo2').addEventListener('click', () => navigate(2));
    $('#toStep3').addEventListener('click', () => {
      if (state.selected.size === 0) { toast('평소 쉴 때 하는 행동을 하나 이상 골라 주세요.'); return; }
      navigate(3);
    });
  }
  function restartPersonal() {
    stopPlayerHard();
    player.resetId = null; player.done = false; player.elapsed = 0; player.taps.clear(); player.lastRound = -1; player.cache = {};
    state.pre = 50; state.post = 50; state.tag = null; state.selected = new Set();
    state.resetId = null; state.resetDone = false; state.reportShown = false; state.submitted = false; sendBusy = false;
    const preRange = $('#preRange');
    preRange.value = '50'; syncRange(preRange, 50);
    $('#preValOut').innerHTML = '50<span>점</span>';
    $$('#tagGrid .tag-card').forEach(b => b.setAttribute('aria-checked', 'false'));
    setStep1Enabled();
    refreshBreakCards();
    updateVerdictSummary();
    refreshResetCards();
    $('#resetPlayer').hidden = true;
    $('#toStep4').disabled = true;
    $('#report').hidden = true;
    $('#resetGrid').querySelectorAll('.reset-card').forEach(c => c.setAttribute('aria-checked', 'false'));
    if (state.roomMode) { $('#sendStatus').textContent = ''; updateSendButton(); }
    navigate(1);
    toast('처음 단계로 돌아왔어요. 다시 체험해 보세요.');
  }

  /* ============================================================
     Canvas 처방 카드 (1080×1350)
     ============================================================ */
  const CARD_W = 1080, CARD_H = 1350;
  const CFONT_SERIF = '"Noto Serif KR", "Noto Serif CJK KR", "Nanum Myeongjo", serif';
  const CFONT_SANS = '"Pretendard Variable", Pretendard, "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
  let cardFontsLoading = null;

  function ensureFontsForCard() {
    if (cardFontsLoading) return cardFontsLoading;
    const jobs = [];
    if (document.fonts && document.fonts.load) {
      try {
        jobs.push(document.fonts.load('900 80px "Noto Serif KR"', '오늘의 회복 처방 카드'));
        jobs.push(document.fonts.load('700 40px "Noto Serif KR"', '마이크로 브레이크'));
        jobs.push(document.fonts.load('600 28px "Pretendard Variable"', '진짜 쉼 vs 가짜 쉼'));
        jobs.push(document.fonts.load('800 28px "Pretendard Variable"', '사무·반복 가짜 휴식'));
        jobs.push(document.fonts.load('500 22px "Pretendard Variable"', '근거 메타분석'));
      } catch (e) { /* noop */ }
    }
    cardFontsLoading = Promise.all(jobs.map(p => p.catch(() => null)))
      .then(() => (document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => null) : null))
      .then(() => { if (state.reportShown) drawCard(); });
    return cardFontsLoading;
  }
  function rr(ctx, x, y, w, h, r) {
    const k = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + k, y);
    ctx.arcTo(x + w, y, x + w, y + h, k);
    ctx.arcTo(x + w, y + h, x, y + h, k);
    ctx.arcTo(x, y + h, x, y, k);
    ctx.arcTo(x, y, x + w, y, k);
    ctx.closePath();
  }
  function elideText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let s = text;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxWidth) s = s.slice(0, -1);
    return s.replace(/\s+$/, '') + '…';
  }
  function wrapText(ctx, text, maxWidth) {
    const lines = [];
    let line = '';
    const chars = Array.from(String(text));
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === '\n') { lines.push(line); line = ''; continue; }
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) {
        const sp = line.lastIndexOf(' ');
        if (sp > 0 && ch !== ' ') { lines.push(line.slice(0, sp)); line = line.slice(sp + 1) + ch; }
        else { lines.push(line); line = (ch === ' ' ? '' : ch); }
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  function drawCard() {
    if (!state.tag || !state.resetId) return;
    const canvas = $('#cardCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = CARD_W, H = CARD_H;
    const tag = TAGS[state.tag];
    const reset = RESET_BY_ID[state.resetId];
    const delta = state.post - state.pre;
    const cls = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
    const main = cls === 'up' ? '#2D5F63' : cls === 'down' ? '#B85D43' : '#5A7D68';
    const maxW = W - 156;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, W, H);

    // 장식 원 (아주 옅게)
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#E9E1D4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W - 130, 128, 58, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W - 130, 128, 38, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // 프레임
    ctx.strokeStyle = '#E3DACB'; ctx.lineWidth = 3;
    rr(ctx, 32, 32, W - 64, H - 64, 30); ctx.stroke();

    // 헤더
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = '#2D5F63'; ctx.font = '900 36px ' + CFONT_SERIF;
    ctx.fillText('마이크로 브레이크', 78, 116);
    ctx.fillStyle = '#645E54'; ctx.font = '600 25px ' + CFONT_SANS; ctx.textAlign = 'right';
    ctx.fillText('소진예방 컨설턴트 정진영', W - 78, 114);
    ctx.strokeStyle = '#E0D7C8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(78, 144); ctx.lineTo(W - 78, 144); ctx.stroke();
    ctx.fillStyle = '#2D5F63'; rr(ctx, 78, 158, 58, 6, 3); ctx.fill();

    // kicker + 제목
    const now = new Date();
    const dateStr = now.getFullYear() + '.' + String(now.getMonth() + 1).padStart(2, '0') + '.' + String(now.getDate()).padStart(2, '0');
    ctx.textAlign = 'left'; ctx.fillStyle = '#2D5F63'; ctx.font = '800 23px ' + CFONT_SANS;
    ctx.fillText('MY RESET REPORT · ' + dateStr, 78, 204);
    ctx.fillStyle = '#1F1D1A'; ctx.font = '900 70px ' + CFONT_SERIF;
    ctx.fillText('오늘의 회복 처방 카드', 76, 286);
    ctx.fillStyle = '#645E54'; ctx.font = '600 27px ' + CFONT_SANS;
    ctx.fillText('진짜 쉼 vs 가짜 쉼 · 90초 실전 리셋', 78, 329);

    // 회복폭 히어로
    const deltaStr = formatSigned(delta).replace('점', '');
    ctx.fillStyle = main; ctx.font = '900 150px ' + CFONT_SERIF; ctx.textAlign = 'left';
    ctx.fillText(deltaStr, 72, 486);
    const dw = ctx.measureText(deltaStr).width;
    ctx.font = '700 54px ' + CFONT_SERIF;
    ctx.fillText('점', 72 + dw + 4, 484);
    ctx.fillStyle = '#645E54'; ctx.font = '700 23px ' + CFONT_SANS;
    ctx.fillText('리셋 전 → 후 회복폭', 80, 534);

    // 전/후 막대
    const bx = 590, bw = W - 78 - bx; // 412
    const rows = [
      { label: '리셋 전', val: state.pre, color: '#A9A296', y: 412 },
      { label: '리셋 후', val: state.post, color: main, y: 492 }
    ];
    rows.forEach(r => {
      ctx.textAlign = 'left'; ctx.fillStyle = '#645E54'; ctx.font = '700 23px ' + CFONT_SANS;
      ctx.fillText(r.label, bx, r.y);
      ctx.textAlign = 'right'; ctx.fillStyle = '#1F1D1A'; ctx.font = '800 27px ' + CFONT_SANS;
      ctx.fillText(r.val + '점', bx + bw, r.y);
      ctx.fillStyle = '#E9E2D6'; rr(ctx, bx, r.y + 12, bw, 18, 9); ctx.fill();
      const fw = Math.max(12, bw * Math.max(0, Math.min(100, r.val)) / 100);
      ctx.fillStyle = r.color; rr(ctx, bx, r.y + 12, fw, 18, 9); ctx.fill();
    });

    // 판독 카운트 3칸
    const sel = orderSelected();
    let f = 0, n = 0, r = 0;
    sel.forEach(id => { const b = BEHAVIOR_BY_ID[id]; if (b.type === 'fake') f++; else if (b.type === 'neutral') n++; else r++; });
    const pillY = 570, pillH = 88, gap = 12;
    const pillW = (maxW - gap * 2) / 3;
    const pills = [
      { label: '가짜 휴식', val: f, color: '#B85D43', bg: '#FBF1EA' },
      { label: '중립 · 습관', val: n, color: '#7D776C', bg: '#F1EDE6' },
      { label: '진짜 쉼', val: r, color: '#2D5F63', bg: '#E6EFEF' }
    ];
    pills.forEach((p, i) => {
      const x = 78 + i * (pillW + gap);
      ctx.fillStyle = p.bg; rr(ctx, x, pillY, pillW, pillH, 20); ctx.fill();
      ctx.textAlign = 'left'; ctx.fillStyle = p.color; ctx.font = '800 21px ' + CFONT_SANS;
      ctx.fillText(p.label, x + 22, pillY + 32);
      ctx.fillStyle = '#1F1D1A'; ctx.font = '900 38px ' + CFONT_SERIF;
      ctx.fillText(p.val + '개', x + 22, pillY + 74);
    });

    // 가장 많이 고른 가짜 휴식 → 바꿀 리셋
    const tf = topFakeSelected();
    ctx.textAlign = 'left'; ctx.fillStyle = '#8A8378'; ctx.font = '700 21px ' + CFONT_SANS;
    ctx.fillText('평소 가장 많이 고른 가짜 휴식', 78, 710);
    ctx.fillStyle = tf ? '#1F1D1A' : '#5A7D68'; ctx.font = '800 37px ' + CFONT_SERIF;
    ctx.fillText(tf ? tf.name : '없음 — 좋은 습관이에요', 78, 757);
    ctx.fillStyle = '#2D5F63'; ctx.font = '700 24px ' + CFONT_SANS;
    const swapText = tf
      ? '→ ' + reset.name + '(' + reset.dur + '초)로 바꿔 보세요'
      : '오늘 리셋 · ' + reset.name + ' (' + reset.dur + '초)';
    ctx.fillText(elideText(ctx, swapText, maxW), 78, 796);

    // 나의 루틴 2개
    ctx.fillStyle = '#2D5F63'; ctx.font = '800 21px ' + CFONT_SANS;
    ctx.fillText('나의 마이크로 브레이크 루틴 · ' + tag.name, 78, 848);
    let y = 872;
    tag.routines.forEach((rt, i) => {
      ctx.fillStyle = '#2D5F63'; ctx.font = '900 24px ' + CFONT_SERIF;
      ctx.fillText(String(i + 1), 78, y + 25);
      ctx.fillStyle = '#1F1D1A'; ctx.font = '800 25px ' + CFONT_SANS;
      ctx.fillText(elideText(ctx, rt.t, maxW - 36), 110, y + 25);
      ctx.fillStyle = '#645E54'; ctx.font = '500 20px ' + CFONT_SANS;
      const lines = wrapText(ctx, rt.d, maxW - 36).slice(0, 2);
      lines.forEach((ln, li) => ctx.fillText(ln, 110, y + 54 + li * 27));
      y += 42 + 27 * lines.length + 8;
    });

    // 근거 박스
    const boxY = 1100, boxH = 174;
    ctx.fillStyle = '#E6EFEF'; rr(ctx, 78, boxY, maxW, boxH, 22); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#1E4447'; ctx.font = '800 21px ' + CFONT_SANS;
    ctx.fillText('근거 · Albulescu et al. (2022, PLOS ONE) — 22개 연구, 2,335명 메타분석', 100, boxY + 38);
    ctx.fillStyle = '#2D3F40'; ctx.font = '600 19.5px ' + CFONT_SANS;
    ctx.fillText('활력 d = .36 · 피로 감소 d = .35 (p < .001) · 전체 업무 성과 d = .16 (p = .116, 비유의)', 100, boxY + 70);
    ctx.fillText('사무·반복 d = .56 · 창의 d = .38 · 고난도 인지·감정 소모 업무는 10분 이상 휴식', 100, boxY + 100);
    ctx.fillStyle = '#5A6E6F'; ctx.font = '500 18px ' + CFONT_SANS;
    ctx.fillText('예상 뇌 배터리 증감은 교육용 추정치이며, 이 카드는 심리검사·의료 진단이 아닙니다.', 100, boxY + 134);

    // 푸터
    ctx.textAlign = 'center'; ctx.fillStyle = '#8A8378'; ctx.font = '600 19px ' + CFONT_SANS;
    ctx.fillText('jylab.pages.dev/micro-break/ · 소진예방 컨설턴트 정진영', W / 2, 1310);
  }
  function saveCardPng() {
    const canvas = $('#cardCanvas');
    if (!canvas) return;
    const trigger = url => {
      const a = document.createElement('a');
      a.href = url; a.download = 'micro-break-card.png';
      document.body.appendChild(a); a.click(); a.remove();
    };
    if (canvas.toBlob) {
      canvas.toBlob(blob => {
        if (!blob) { toast('카드 저장에 실패했어요. 다시 한 번 눌러 주세요.'); return; }
        const url = URL.createObjectURL(blob);
        trigger(url);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        toast('처방 카드 PNG(1080×1350)를 저장했어요.');
      }, 'image/png');
    } else {
      trigger(canvas.toDataURL('image/png'));
      toast('처방 카드 PNG(1080×1350)를 저장했어요.');
    }
  }

  /* ============================================================
     Firebase 공용
     ============================================================ */
  let fbDb = null;
  function ensureFirebase() {
    return new Promise((resolve, reject) => {
      if (fbDb) { resolve(fbDb); return; }
      if (typeof firebase === 'undefined' || !firebase.initializeApp) { reject(new Error('firebase-unavailable')); return; }
      try {
        if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(FB_CONFIG);
        fbDb = firebase.database();
        resolve(fbDb);
      } catch (e) { reject(e); }
    });
  }

  /* ---------- 강사 방으로 익명 전송 ---------- */
  function updateSendButton() {
    if (!state.roomMode) return;
    const btn = $('#btnSendRoom');
    const st = $('#sendStatus');
    if (!btn) return;
    if (state.submitted) {
      btn.disabled = true; btn.textContent = '✓ 전송 완료';
      st.textContent = '익명으로 전송됐어요. 강사 스크린에서 집계됩니다.';
    } else if (sendBusy) {
      btn.disabled = true; btn.textContent = '전송 중…';
    } else {
      btn.disabled = false; btn.textContent = '📤 강사 스크린으로 결과 전송';
      st.textContent = '';
    }
  }
  function submitRoomResult() {
    if (!state.roomMode || !state.room || state.submitted || sendBusy) return;
    if (!state.reportShown) { toast('먼저 리포트를 만들어 주세요.'); return; }
    sendBusy = true; updateSendButton();
    const sel = orderSelected();
    const fake = sel.filter(id => BEHAVIOR_BY_ID[id].type === 'fake');
    const neutral = sel.filter(id => BEHAVIOR_BY_ID[id].type === 'neutral');
    const real = sel.filter(id => BEHAVIOR_BY_ID[id].type === 'real');
    const reset = RESET_BY_ID[state.resetId];
    ensureFirebase().then(db =>
      db.ref(ROOM_PREFIX + state.room + '/responses').push({
        pre: state.pre, post: state.post, delta: state.post - state.pre,
        tag: state.tag, choices: sel, fake: fake, neutral: neutral, real: real,
        reset: state.resetId, resetName: reset.name,
        ts: Date.now(), demo: false
      })
    ).then(() => {
      sendBusy = false; state.submitted = true; updateSendButton();
      toast('전송 완료! 강사 스크린에 익명으로 반영됐어요.');
    }).catch(() => {
      sendBusy = false; updateSendButton();
      $('#sendStatus').textContent = '전송하지 못했어요. 연결을 확인하고 다시 시도해 주세요.';
      toast('전송 실패 — 잠시 후 다시 시도해 주세요.');
    });
  }

  /* ============================================================
     강사 스크린 모드
     ============================================================ */
  function joinUrl() {
    return location.origin + location.pathname + '?mode=room&room=' + host.room;
  }
  function renderQR() {
    const canvas = $('#qrCanvas');
    const url = joinUrl();
    const urlEl = $('#qrUrl');
    if (urlEl) urlEl.textContent = url.replace(/^https?:\/\//, '');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, size, size);
    try {
      if (typeof qrcode !== 'function') return;
      const q = qrcode(0, 'M');
      q.addData(url);
      q.make();
      const n = q.getModuleCount();
      const quiet = 4;
      const total = n + quiet * 2;
      const cell = Math.floor(size / total);
      const offset = Math.floor((size - cell * total) / 2);
      ctx.fillStyle = '#1F1D1A';
      for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
          if (q.isDark(row, col)) {
            ctx.fillRect(offset + (col + quiet) * cell, offset + (row + quiet) * cell, cell, cell);
          }
        }
      }
    } catch (e) { /* QR 렌더 실패 시 URL 텍스트로 안내 */ }
  }
  function setHostNet(status) {
    host.net = status;
    const el = $('#hostNet');
    if (!el) return;
    el.classList.remove('connecting', 'online', 'offline');
    el.classList.add(status);
    el.textContent = status === 'online' ? '실시간 연결됨' : status === 'offline' ? '오프라인 — 집계 대기' : '연결 중…';
  }
  function hostCounts() {
    const vals = Object.values(host.responses || {});
    const n = vals.length;
    const demoN = vals.filter(v => v && v.demo === true).length;
    return { n: n, demoN: demoN, realN: n - demoN };
  }
  function updateHostCounts() {
    const c = hostCounts();
    const hc = $('#hostCount'); if (hc) hc.textContent = String(c.n);
    const lc = $('#lockCount'); if (lc) lc.textContent = String(c.n);
  }
  function ensureHostListener() {
    if (host.listenerBound) return;
    host.listenerBound = true;
    setHostNet('connecting');
    ensureFirebase().then(db => {
      host.ref = db.ref(ROOM_PREFIX + host.room);
      host.ref.on('value', snap => {
        const val = snap.val() || {};
        const resp = (val && typeof val === 'object' && val.responses && typeof val.responses === 'object') ? val.responses : {};
        host.responses = resp;
        setHostNet('online');
        updateHostCounts();
        if (host.revealed) renderHostResult();
      }, () => { setHostNet('offline'); });
    }).catch(() => { setHostNet('offline'); });
  }
  function initHostView() {
    if (host.inited) return;
    host.inited = true;
    $('#hostRoom').textContent = host.room;
    $('#qrRoom').textContent = host.room;
    $$('.preset').forEach(b => b.classList.toggle('active', Number(b.dataset.sec) === host.preset));
    $('#hostRingFill').style.strokeDasharray = HOST_C.toFixed(2);
    updateHostTimerUI();
    renderHostResultLocked();
    renderQR();
    ensureHostListener();
  }
  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }
  function updateHostTimerUI() {
    const rem = Math.max(0, host.remaining);
    const timerEl = $('#hostTimer'); if (timerEl) timerEl.textContent = formatClock(rem);
    const frac = host.finished ? 1 : (host.duration > 0 ? rem / host.duration : 0);
    const ring = $('#hostRingFill'); if (ring) ring.style.strokeDashoffset = (HOST_C * (1 - frac)).toFixed(2);
    const wrap = $('#hostRingWrap');
    if (wrap) { wrap.classList.toggle('running', host.running); wrap.classList.toggle('finished', host.finished); }
    let cap = '시작을 누르면 바로 시작됩니다';
    if (host.finished) cap = '리셋 완료 — 몸과 마음을 잠시 내려놓으세요';
    else if (host.running) cap = '천천히 호흡하세요 · 화면은 잠시 내려놓아도 좋아요';
    else if (host.remaining < host.duration) cap = '일시정지됨 — [▶ 계속]으로 이어서';
    const capEl = $('#hostCaption'); if (capEl) capEl.textContent = cap;
    const b = $('#btnStart');
    if (b) {
      if (host.running) { b.textContent = '⏸ 일시정지'; b.classList.add('running'); }
      else if (!host.finished && host.remaining < host.duration) { b.textContent = '▶ 계속'; b.classList.remove('running'); }
      else { b.textContent = '▶ 시작'; b.classList.remove('running'); }
    }
  }
  function updateHostResultButton() {
    const b = $('#btnReveal');
    if (!b) return;
    b.classList.toggle('revealed', host.revealed);
    b.setAttribute('aria-pressed', String(host.revealed));
  }
  function renderHostResultLocked() {
    const locked = $('#resultLocked'), rev = $('#resultRevealed');
    if (locked) locked.hidden = false;
    if (rev) { rev.hidden = true; rev.innerHTML = ''; }
    updateHostResultButton();
    updateHostCounts();
  }
  function renderHostResult() {
    if (!host.revealed) return;
    const rev = $('#resultRevealed');
    if (!rev) return;
    const locked = $('#resultLocked');
    const entries = Object.values(host.responses || {}).filter(v => v && typeof v === 'object');
    const n = entries.length;
    const demoN = entries.filter(e => e.demo === true).length;
    let sumPre = 0, sumPost = 0, sumDelta = 0;
    entries.forEach(e => {
      const pre = Number(e.pre) || 0, post = Number(e.post) || 0;
      const d = (typeof e.delta === 'number') ? e.delta : (post - pre);
      sumPre += pre; sumPost += post; sumDelta += d;
    });
    const meanDelta = n ? sumDelta / n : 0;
    const meanPre = n ? sumPre / n : 0;
    const meanPost = n ? sumPost / n : 0;
    const counts = {};
    entries.forEach(e => {
      let fakes = Array.isArray(e.fake) ? e.fake : (Array.isArray(e.choices) ? e.choices.filter(id => BEHAVIOR_BY_ID[id] && BEHAVIOR_BY_ID[id].type === 'fake') : []);
      const seen = {};
      fakes.forEach(id => {
        if (!BEHAVIOR_BY_ID[id] || BEHAVIOR_BY_ID[id].type !== 'fake' || seen[id]) return;
        seen[id] = true;
        counts[id] = (counts[id] || 0) + 1;
      });
    });
    const ranked = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || BEHAVIOR_ORDER[a] - BEHAVIOR_ORDER[b]).slice(0, 3);
    const maxCount = ranked.length ? counts[ranked[0]] : 1;
    const deltaCls = meanDelta > 0.05 ? 'teal' : meanDelta < -0.05 ? 'down' : 'flat';
    const rowsHtml = ranked.map((id, i) => {
      const name = BEHAVIOR_BY_ID[id].name;
      const c = counts[id];
      const pct = n ? Math.round(c / n * 100) : 0;
      const w = Math.max(6, Math.round(c / maxCount * 100));
      return '<li class="top3-item"><span class="t3-rank">' + (i + 1) + '</span><span class="t3-name">' + name + '</span><span class="t3-bar"><i style="width:' + w + '%"></i></span><span class="t3-num"><b>' + c + '</b>명 · ' + pct + '%</span></li>';
    }).join('');
    let note = '결과는 진행자가 공개한 시점의 익명 집계예요.';
    if (n === 0) note = '아직 참여자가 없어요. QR을 안내하거나 [🎬 데모 20명 체험]으로 흐름을 먼저 확인해 보세요.';
    else if (demoN > 0) note = '데모 ' + demoN + '명의 응답이 포함되어 있어요. [🧹 참가자 비우기]로 모두 지울 수 있어요.';
    rev.innerHTML =
      '<h2 class="result-title">오늘의 마이크로 브레이크 결과</h2>' +
      '<div class="result-stats">' +
        '<div class="stat"><span class="stat-label">참여 인원</span><span class="stat-value">' + n + '<small>명</small></span><span class="stat-sub">' + (demoN > 0 ? '데모 ' + demoN + '명 포함' : '익명 참여') + '</span></div>' +
        '<div class="stat"><span class="stat-label">평균 전→후 회복폭</span><span class="stat-value ' + deltaCls + '">' + formatSigned1(meanDelta) + '<small>점</small></span><span class="stat-sub">평균 전 ' + meanPre.toFixed(1) + ' → 후 ' + meanPost.toFixed(1) + '</span></div>' +
      '</div>' +
      '<div class="top3">' +
        '<h3>가장 많이 고른 가짜 휴식 Top 3</h3>' +
        (ranked.length ? '<ol class="top3-list">' + rowsHtml + '</ol>' : '<p class="top3-empty">아직 가짜 휴식을 고른 참여자가 없어요.</p>') +
      '</div>' +
      '<p class="result-note">' + note + '</p>';
    rev.hidden = false;
    if (locked) locked.hidden = true;
  }
  function hostStartPause() {
    if (host.running) {
      host.remaining = Math.max(0, (host.endAt - Date.now()) / 1000);
      host.running = false;
      clearInterval(host.timerId); host.timerId = null;
      updateHostTimerUI();
      return;
    }
    if (host.finished || host.remaining <= 0) { host.finished = false; host.remaining = host.duration; }
    host.running = true;
    host.finished = false;
    host.endAt = Date.now() + host.remaining * 1000;
    playChime('start');
    clearInterval(host.timerId);
    host.timerId = setInterval(hostTick, 100);
    updateHostTimerUI();
  }
  function hostTick() {
    const rem = Math.max(0, (host.endAt - Date.now()) / 1000);
    host.remaining = rem;
    if (rem <= 0) {
      host.remaining = 0; host.running = false; host.finished = true;
      clearInterval(host.timerId); host.timerId = null;
      playChime('end');
    }
    updateHostTimerUI();
  }
  function hostRestart() {
    clearInterval(host.timerId); host.timerId = null;
    host.running = false; host.finished = false;
    host.remaining = host.duration;
    host.revealed = false;
    updateHostTimerUI();
    renderHostResultLocked();
    toast('타이머와 결과 화면을 처음 상태로 되돌렸어요 (참가자 데이터는 그대로).');
  }
  function setHostPreset(sec) {
    clearInterval(host.timerId); host.timerId = null;
    host.preset = sec; host.duration = sec; host.remaining = sec;
    host.running = false; host.finished = false;
    $$('.preset').forEach(b => b.classList.toggle('active', Number(b.dataset.sec) === sec));
    updateHostTimerUI();
  }
  function hostReveal() {
    host.revealed = true;
    updateHostResultButton();
    renderHostResult();
    if (window.matchMedia && window.matchMedia('(max-width: 1099px)').matches) {
      const rc = $('#resultCard');
      if (rc) rc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
  function hostClearClick() {
    const btn = $('#btnClear');
    if (!host.clearArmed) {
      host.clearArmed = true;
      btn.classList.add('armed');
      btn.textContent = '⚠ 한 번 더 누르면 비웁니다';
      clearTimeout(host.clearTimer);
      host.clearTimer = setTimeout(() => {
        host.clearArmed = false;
        btn.classList.remove('armed');
        btn.textContent = '🧹 참가자 비우기';
      }, 3200);
      return;
    }
    clearTimeout(host.clearTimer);
    host.clearArmed = false;
    btn.classList.remove('armed');
    btn.textContent = '🧹 참가자 비우기';
    ensureFirebase().then(db => db.ref(ROOM_PREFIX + host.room).remove()).then(() => {
      host.responses = {};
      host.revealed = false;
      updateHostCounts();
      renderHostResultLocked();
      toast('참가자 데이터를 모두 비웠어요.');
    }).catch(() => {
      toast('비우기에 실패했어요. 연결을 확인해 주세요.');
    });
  }
  function hostDemo() {
    if (host.demoBusy) return;
    host.demoBusy = true;
    const btn = $('#btnDemo');
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ 데모 넣는 중…';
    ensureFirebase().then(db => {
      const demos = buildDemoResponses();
      const updates = {};
      demos.forEach((r, i) => { updates['demo_' + String(i + 1).padStart(2, '0')] = r; });
      return db.ref(ROOM_PREFIX + host.room + '/responses').update(updates);
    }).then(() => {
      toast('데모 20명의 응답을 방에 넣었어요. [🏆 결과 보기]를 눌러 집계를 확인하세요.');
    }).catch(() => {
      toast('데모 데이터를 넣지 못했어요. 연결을 확인해 주세요.');
    }).then(() => {
      host.demoBusy = false;
      btn.disabled = false;
      btn.textContent = prevText || '🎬 데모 20명 체험';
    });
  }

  /* ---------- 소리 (Web Audio, 기본 음소거) ---------- */
  let audioCtx = null;
  function getAudio() {
    if (audioCtx) return audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try { audioCtx = new Ctx(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }
  function playChime(kind) {
    if (!host.soundOn) return;
    const ctx = getAudio();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      const t0 = ctx.currentTime + 0.03;
      const notes = kind === 'start' ? [523.25, 659.25, 783.99] : [783.99, 659.25, 523.25];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const s = t0 + i * 0.17;
        osc.frequency.setValueAtTime(f, s);
        gain.gain.setValueAtTime(0.0001, s);
        gain.gain.exponentialRampToValueAtTime(0.11, s + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.9);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(s);
        osc.stop(s + 0.95);
      });
    } catch (e) { /* noop */ }
  }
  function toggleSound() {
    host.soundOn = !host.soundOn;
    const btn = $('#btnSound');
    btn.setAttribute('aria-pressed', String(host.soundOn));
    btn.textContent = host.soundOn ? '🔊 소리 ON' : '🔇 음소거';
    btn.classList.toggle('on', host.soundOn);
    if (host.soundOn) {
      const ctx = getAudio();
      if (ctx) {
        try {
          if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
          const t = ctx.currentTime + 0.02;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(659.25, t);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(0.08, t + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
          osc.connect(gain); gain.connect(ctx.destination);
          osc.start(t); osc.stop(t + 0.55);
        } catch (e) { /* noop */ }
      }
      toast('소리 ON — 시작·종료 차임이 진행자 기기에서만 재생됩니다.');
    } else {
      toast('음소거 — 청중 폰은 원래 소리가 나지 않아요.');
    }
  }

  /* ============================================================
     탭 전환
     ============================================================ */
  function switchTab(tab) {
    const isHost = tab === 'host';
    state.tab = isHost ? 'host' : 'personal';
    $('#tabPersonal').classList.toggle('active', !isHost);
    $('#tabHost').classList.toggle('active', isHost);
    $('#tabPersonal').setAttribute('aria-selected', String(!isHost));
    $('#tabHost').setAttribute('aria-selected', String(isHost));
    $('#viewPersonal').hidden = isHost;
    $('#viewHost').hidden = !isHost;
    document.body.classList.toggle('host-active', isHost);
    try {
      const url = new URL(location.href);
      if (isHost) url.hash = 'host'; else url.hash = '';
      history.replaceState(null, '', url.toString());
    } catch (e) { /* noop */ }
    if (isHost) {
      initHostView();
      window.scrollTo(0, 0);
    } else {
      if (player.running) pausePlayerIfRunning();
      window.scrollTo(0, 0);
    }
  }

  /* ============================================================
     초기화
     ============================================================ */
  function bindGlobal() {
    $('#tabPersonal').addEventListener('click', () => switchTab('personal'));
    $('#tabHost').addEventListener('click', () => switchTab('host'));

    $$('.preset').forEach(b => b.addEventListener('click', () => setHostPreset(Number(b.dataset.sec))));
    $('#btnStart').addEventListener('click', hostStartPause);
    $('#btnRestart').addEventListener('click', hostRestart);
    $('#btnReveal').addEventListener('click', hostReveal);
    $('#btnClear').addEventListener('click', hostClearClick);
    $('#btnSound').addEventListener('click', toggleSound);
    $('#btnDemo').addEventListener('click', hostDemo);
  }

  function init() {
    // 방 모드 배너
    if (state.roomMode && state.room) {
      $('#roomBanner').hidden = false;
      $('#roomBannerCode').textContent = state.room;
      $('#roomSend').hidden = false;
      $('#roomSendCode').textContent = state.room;
    }
    buildBreakCards();
    buildResetCards();
    bindStep1();
    bindStep4();
    bindPlayer();
    bindGlobal();
    updateStepper();

    const startHost = location.hash === '#host';
    switchTab(startHost ? 'host' : 'personal');
    if (startHost && !host.inited) initHostView();

    // 해시로 바로 진입한 경우가 아니면 초기 해시 정리
    if (!startHost) {
      try {
        const url = new URL(location.href);
        if (url.hash) { url.hash = ''; history.replaceState(null, '', url.toString()); }
      } catch (e) { /* noop */ }
    }
  }

  init();
})();
