/* saju-daily.js — 주간 운세 6줄(월~토) 생성기 (2026-12-02)
 *
 * 이 파일 하나가 정답 원본이다. 브라우저(강연 참여 페이지의 '이번 주 미리보기')와
 * 서버 없이 도는 파이썬 메일 생성기(work/saju-weekly/daily.py, quickjs)가
 * 같은 파일을 불러 같은 문장을 만든다.
 *
 * 원칙
 *  - 난수 없음. 같은 사람 + 같은 날짜 = 같은 문장(다시 만들어도 같아야 메일과 화면이 맞는다).
 *  - 과장·공포 조장·단정적 예언 금지. '오늘 이렇게 하면 낫다' 수준만 쓴다.
 *  - 한자 0자. 하루 한 줄. 사람마다 문장이 돌아가도록 사람 씨앗 + 날짜로 고른다.
 */
(function (root) {
  var TG = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var TGH = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var TGE = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  var DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var DZH = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var DZE = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var SAENG = { '목': '화', '화': '토', '토': '금', '금': '수', '수': '목' };
  var GEUK = { '목': '토', '화': '금', '토': '수', '금': '목', '수': '화' };
  var ELEM_PRETTY = { '목': '나무', '화': '불', '토': '흙', '금': '쇠', '수': '물' };
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];

  var YUKHAP = [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']];
  var SAMHAP = [['申', '子', '辰', '수'], ['亥', '卯', '未', '목'], ['寅', '午', '戌', '화'], ['巳', '酉', '丑', '금']];
  var CHUNG = [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']];
  var HYEONG = [['寅', '巳'], ['巳', '申'], ['寅', '申'], ['丑', '戌'], ['戌', '未'], ['丑', '未'],
                ['子', '卯'], ['卯', '辰'], ['子', '辰']];
  var PAHAE = [['子', '酉'], ['丑', '辰'], ['寅', '巳'], ['卯', '午'], ['未', '戌'], ['申', '亥'],
               ['子', '未'], ['丑', '午'], ['寅', '亥'], ['卯', '辰'], ['酉', '戌']];

  function pairIn(list, a, b) {
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if ((p[0] === a && p[1] === b) || (p[0] === b && p[1] === a)) return true;
    }
    return false;
  }

  /* 날짜 → 그날의 일진(일간·일지). 1900-01-01 = 갑술. saju-core.js와 같은 식. */
  function dayPillar(dateStr) {
    var y = +dateStr.slice(0, 4), m = +dateStr.slice(5, 7), d = +dateStr.slice(8, 10);
    var di = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 1)) / 86400000);
    var ds = ((di % 10) + 10) % 10;
    var db = (((di + 10) % 12) + 12) % 12;
    return { stem: TG[ds], kor: TGH[ds] + DZH[db], stemEl: TGE[ds], branch: DZ[db], branchEl: DZE[db] };
  }

  function branchRel(a, b) {
    if (!a || !b) return null;
    if (pairIn(YUKHAP, a, b)) return 'harmony';
    for (var i = 0; i < SAMHAP.length; i++) {
      var t = SAMHAP[i];
      if (t.indexOf(a) >= 0 && t.indexOf(b) >= 0 && a !== b) return 'harmony';
    }
    if (pairIn(CHUNG, a, b)) return 'clash';
    if (pairIn(HYEONG, a, b) || (a === b && ['辰', '午', '酉', '亥'].indexOf(a) >= 0)) return 'sharp';
    if (pairIn(PAHAE, a, b)) return 'friction';
    if (a === b) return 'repeats';
    return null;
  }

  /* ── 문장 창고 ───────────────────────────────────────────
   * tone 하나에 5문장씩. 사람 씨앗 + 날짜로 5개 중 하나를 고르므로
   * 같은 주에 같은 tone이 두 번 나와도 문장은 달라진다. */
  var BANK = {
    need: [
      '오늘은 {el} 기운이 채워져요 — 미뤄 둔 결정 하나를 오늘 끝내 보세요.',
      '{el} 기운이 들어오는 날 — 중요한 약속과 상담은 오늘 잡아 보세요.',
      '내게 필요한 {el} 기운 — 막혀 있던 일을 꺼내 놓기 좋은 날이에요.',
      '{el} 기운이 도와주는 날 — 몸도 마음도 회복이 빨라요.',
      '숨이 트이는 날 — 답답하던 문제를 오늘 한 번 꺼내 보세요.'
    ],
    rest: [
      '도움받는 날 — 모르는 건 그냥 물어보세요. 답이 생각보다 잘 와요.',
      '기운을 받는 날 — 혼자 붙들지 말고 손을 내밀어 보세요. 편해져요.',
      '채워지는 날 — 책 한 장, 사람 한 명. 배우는 쪽으로 쓰면 남아요.',
      '숨 고르기 좋은 날 — 밀어붙이기보다 정리하고 쉬어 가세요.',
      '뒤에서 밀어 주는 날 — 내 힘만으로 안 되던 일이 풀려요. 부탁해 보세요.'
    ],
    express: [
      '말이 잘 나가는 날 — 미뤄 둔 연락과 설명을 오늘 끝내 보세요.',
      '표현하는 날 — 생각을 글로 적어 두면 정리가 돼요. 메모를 남겨 보세요.',
      '내보내는 날 — 아이디어는 완벽하지 않아도 꺼내 놓으면 이어져요.',
      '말로 푸는 날 — 속에 있던 걸 꺼내 놓으면 머리가 가벼워져요.',
      '쓰는 날 — 기운이 나가는 날이니 오후엔 물과 휴식을 챙기세요.'
    ],
    result: [
      '결과물이 잡히는 날 — 숫자와 마감을 확인하기 좋아요.',
      '손에 잡히는 날 — 미뤄 둔 서류와 정산을 오늘 처리해 보세요.',
      '돈이 보이는 날 — 들어올 곳과 나갈 곳을 한 번 적어 보세요.',
      '정리하는 날 — 책상과 장부를 같이 치우면 마음이 가벼워져요.',
      '현실 감각이 좋은 날 — 계획을 숫자로 바꿔 보세요.'
    ],
    duty: [
      '무게가 얹히는 날 — 할 일 목록을 셋으로 줄이고 하나만 끝내세요.',
      '책임이 오는 날 — 거절할 건 오늘 분명하게 말해 두세요.',
      '눌리는 날 — 윗사람 말에 반응하기 전에 한 박자 쉬세요.',
      '일이 몰리는 날 — 가장 중요한 하나를 오전에 먼저 하세요.',
      '버티는 날 — 무리한 약속은 잡지 마세요. 오늘은 하나면 충분해요.'
    ],
    same: [
      '기운이 겹치는 날 — 내 고집이 세지기 쉬워요. 한 번만 더 들어 보세요.',
      '같은 기운끼리 붙는 날 — 가까운 사람과 부딪히기 쉬워요. 말을 부드럽게.',
      '내 편이 강해지는 날 — 결정은 좋지만 남의 몫은 남겨 두세요.',
      '힘이 도는 날 — 남는 힘은 운동이나 산책으로 몸에 써 보세요.',
      '밀어붙이기 쉬운 날 — 속도보다 방향을 먼저 확인하세요.'
    ],
    harmony: [
      '사람 사이가 풀리는 날 — 미뤄 둔 연락과 사과를 오늘 해 보세요.',
      '붙는 날 — 만나서 이야기하면 오해가 풀려요.',
      '관계가 이어지는 날 — 소개와 연결이 잘 통해요.',
      '손이 잡히는 날 — 함께 하는 일이 혼자 할 때보다 잘 풀려요.',
      '마음이 통하는 날 — 고마웠던 사람에게 한 줄 보내 보세요.'
    ],
    clash: [
      '일정이 흔들리는 날 — 이동과 약속은 여유를 두세요.',
      '방향이 엇갈리는 날 — 큰 결정은 하루 미뤄도 괜찮아요.',
      '부딪히는 날 — 말이 빨라지기 쉬워요. 한 번 쉬고 답하세요.',
      '자리가 바뀌는 날 — 계획대로 안 돼도 대안 하나만 있으면 됩니다.',
      '속도가 다른 날 — 상대의 속도를 한 번만 물어봐 주세요.'
    ],
    sharp: [
      '말이 날카로워지는 날 — 지적은 한 번만, 부드럽게 하세요.',
      '서운함이 날카로워지는 날 — 바로 말하지 말고 저녁에 정리해 보세요.',
      '예민한 날 — 중요한 대화는 짧게 끝내세요.',
      '칼이 서는 날 — 정확하게 말하되 상대를 세우지 마세요.',
      '찌르는 말이 나오기 쉬운 날 — 한 문장 참으면 하루가 편해져요.'
    ],
    friction: [
      '서운함이 남기 쉬운 날 — 기대를 줄이고 한 번 확인하세요.',
      '어긋나기 쉬운 날 — 약속은 문자로 남겨 두세요.',
      '마음이 상하기 쉬운 날 — 농담은 오늘 아껴 두세요.',
      '작은 오해가 생기는 날 — 들어서 이해한 걸 한 번 되물어 보세요.',
      '기분이 먼저 서는 날 — 판단은 내일 아침에 하세요.'
    ],
    repeats: [
      '내 자리를 지키는 날 — 익숙한 일을 정확하게 하면 점수가 쌓여요.',
      '같은 자리로 돌아오는 날 — 새 일보다 하던 일을 마무리하세요.',
      '제자리를 도는 날 — 반복이 지루해도 오늘은 그게 힘이 돼요.',
      '중심을 세우는 날 — 남의 속도에 끌려가지 마세요.',
      '익숙한 길이 편한 날 — 새로 시작하기보다 정리하기 좋아요.'
    ]
  };

  /* 여덟 글자에서 가장 적은 오행 둘 — '내게 필요한 기운'.
   * 강약 계산(자바스크립트·파이썬 구현이 조금 다르다)을 쓰지 않고 글자 수만 본다.
   * 그래야 참여 페이지 미리보기와 메일이 언제나 같은 값을 쓴다. */
  function needOf(cnt8) {
    var order = ['목', '화', '토', '금', '수'];
    var arr = [];
    for (var i = 0; i < order.length; i++) arr.push({ e: order[i], c: (cnt8 && cnt8[order[i]]) || 0, i: i });
    arr.sort(function (a, b) { return (a.c - b.c) || (a.i - b.i); });
    return [arr[0].e, arr[1].e];
  }

  var SCORE = { need: 3.0, harmony: 2.6, rest: 2.4, result: 2.0, express: 1.6, same: 1.4, repeats: 1.3, duty: 1.0, sharp: 0.7, friction: 0.6, clash: 0.4 };

  var CARE_NOTE = {
    clash: '일정을 몰아넣지 마세요',
    sharp: '말을 한 번 아끼는 게 좋아요',
    friction: '서운한 일은 그날 바로 정리하세요',
    duty: '해야 할 일을 셋으로 줄여 보세요',
    same: '내 고집을 한 번만 접어 보세요'
  };

  function hash32(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h >>> 0;
  }

  /* 하루의 tone 결정 — ①필요한 기운 ②지지 관계 ③일간 관계 순으로 본다.
   * skipNeed=true 면 ①을 건너뛴다(같은 '필요한 기운' 날이 이틀 연속 나오지 않게). */
  function toneOf(profile, dp, skipNeed) {
    var meEl = profile.meEl;
    var need = profile.need || [];
    if (!skipNeed && need.indexOf(dp.stemEl) >= 0) return 'need';
    var br = branchRel(profile.dayBranch, dp.branch);
    if (br) return br;
    if (dp.stemEl === meEl) return 'same';
    if (SAENG[dp.stemEl] === meEl) return 'rest';
    if (SAENG[meEl] === dp.stemEl) return 'express';
    if (GEUK[meEl] === dp.stemEl) return 'result';
    if (GEUK[dp.stemEl] === meEl) return 'duty';
    return 'rest';
  }

  /* 한 주 6줄. profile: {seed, meEl, dayBranch, need:[...]}  dates: ['YYYY-MM-DD' × 6] */
  function weekLines(profile, dates) {
    var out = [];
    for (var i = 0; i < dates.length; i++) {
      var ds = dates[i];
      var dp = dayPillar(ds);
      var prev = out.length ? out[out.length - 1].tone : null;
      var tone = toneOf(profile, dp, prev === 'need');
      if (tone === 'need' && prev === 'need') tone = toneOf(profile, dp, true);
      var bank = BANK[tone] || BANK.rest;
      var idx = hash32(String(profile.seed || '') + '|' + ds + '|' + tone) % bank.length;
      var prevLine = out.length ? out[out.length - 1].line : null;
      var line = bank[idx].replace('{el}', ELEM_PRETTY[dp.stemEl] || '');
      if (line === prevLine) {
        line = bank[(idx + 1) % bank.length].replace('{el}', ELEM_PRETTY[dp.stemEl] || '');
      }
      out.push({
        date: ds,
        dow: DOW[new Date(ds + 'T00:00:00Z').getUTCDay()],
        md: (+ds.slice(5, 7)) + '/' + (+ds.slice(8, 10)),
        ganji: dp.kor,
        tone: tone,
        score: SCORE[tone] === undefined ? 1 : SCORE[tone],
        line: line
      });
    }
    return out;
  }

  /* 한 줄 요약: 가장 편한 날 + 한 번 조심할 날 */
  function summary(entries, name) {
    var best = entries[0], care = null;
    for (var i = 1; i < entries.length; i++) if (entries[i].score > best.score) best = entries[i];
    for (var j = 0; j < entries.length; j++) {
      if (entries[j].score < 1.05 && (!care || entries[j].score < care.score)) care = entries[j];
    }
    var who = name ? name + '님은' : '이번 주는';
    var t = who + ' ' + best.dow + '요일이 가장 편해요.';
    if (care) t += ' ' + care.dow + '요일은 ' + (CARE_NOTE[care.tone] || '무리하지 마세요') + '.';
    return { text: t, bestDate: best.date, careDate: care ? care.date : null };
  }

  /* 월요일 기준 6일 (월~토).
   * fromMonday 를 주면 그 주를, 없으면 '다가오는 월요일'부터 준다(첫 메일이 오는 주).
   * 시차 때문에 하루가 밀리지 않도록 날짜 계산은 UTC 자정 기준으로만 한다. */
  function weekDates(fromMonday) {
    var monMs;
    if (fromMonday) {
      monMs = Date.parse(fromMonday + 'T00:00:00Z');
    } else {
      var n = new Date();
      var local = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
      var wd = new Date(local).getUTCDay();    // 0=일 … 1=월
      var ahead = (8 - wd) % 7;                // 다가오는 월요일까지 (월요일이면 0)
      monMs = local + ahead * 86400000;
    }
    var out = [];
    for (var i = 0; i < 6; i++) {
      out.push(new Date(monMs + i * 86400000).toISOString().slice(0, 10));
    }
    return out;
  }

  var api = {
    dayPillar: dayPillar, branchRel: branchRel, toneOf: toneOf, needOf: needOf,
    weekLines: weekLines, summary: summary, weekDates: weekDates,
    BANK: BANK, ELEM_PRETTY: ELEM_PRETTY
  };
  root.SajuDaily = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
