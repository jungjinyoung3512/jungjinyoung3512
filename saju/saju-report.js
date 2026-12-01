/* saju-report.js — 6장 리포트 생성기 + 2인 궁합 리포트 생성기
 * 2026-11-30 5차 개편: 한자를 모두 걷어내고 한글 음으로만 쓴다.
 *                     명리 용어는 생활 언어로 풀고, 말투는 가볍게(해요체) 다시 썼다.
 * 계산(숫자)은 코드가 하고, 이 파일은 그 숫자를 생활 장면으로 설명만 한다.
 */
(function (root) {
  'use strict';
  var C = root.SAJU_DATA;
  var E = root.SajuEngine;
  var josa = E.josa;

  var ORDER = ['목', '화', '토', '금', '수'];
  var PILLAR_NAMES = { year: '년', month: '월', day: '일', hour: '시' };
  var GENDER = { male: '남성', female: '여성' };
  var TEN_ORDER = ['비겁', '식상', '재성', '관성', '인성'];
  var PK = ['year', 'month', 'day', 'hour'];
  var EN = { '목': '나무', '화': '불', '토': '흙', '금': '쇠', '수': '물' };
  /* 명리 용어 대신 몸에 붙는 말. 다섯 힘의 이름은 여기 한 곳에서만 정한다. */
  var PLAIN = {
    '비겁': '경쟁·자존심',
    '식상': '말·표현력',
    '재성': '돈·결과물',
    '관성': '책임·직장운',
    '인성': '배움·쉬는 힘'
  };

  /* 한자 → 한글 음. 본문에 한자가 한 자도 남지 않도록 마지막에 한 번 더 훑는다. */
  var HAN_KOR = {
    '甲': '갑', '乙': '을', '丙': '병', '丁': '정', '戊': '무', '己': '기', '庚': '경', '辛': '신', '壬': '임', '癸': '계',
    '子': '자', '丑': '축', '寅': '인', '卯': '묘', '辰': '진', '巳': '사', '午': '오', '未': '미', '申': '신', '酉': '유', '戌': '술', '亥': '해',
    '日': '일', '時': '시', '災': '재', '合': '합', '沖': '충', '刑': '형', '害': '해', '破': '파', '星': '성'
  };
  function noHan(s) {
    return String(s == null ? '' : s).replace(/[\u4e00-\u9fff]/g, function (ch) { return HAN_KOR[ch] || ch; });
  }
  /* 받침에 맞춰 '이에요/예요'를 붙인다(따옴표로 감싼 말은 마지막 한글 글자로 판단) */
  function josaIE(word) {
    var t = String(word == null ? '' : word).replace(/[^가-힣0-9A-Za-z]+$/, '');
    var ch = t.charAt(t.length - 1);
    var code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return ((code - 0xAC00) % 28) ? '이에요' : '예요';
    if (/[0-9A-Za-z]/.test(ch)) return '이에요';
    return '예요';
  }

  function cop(w) {
    var ch = Array.from(String(w)).pop() || '';
    var code = ch.charCodeAt(0);
    if (!(code >= 0xAC00 && code <= 0xD7A3)) return w + '이에요';
    return w + (josa(w, 'i_ga') === '이' ? '이에요' : '예요');
  }

  function seedOf(calc, reportId) {
    var bt = calc.birthTime === null || calc.birthTime === undefined ? 'None' : calc.birthTime;
    var raw = reportId + '|' + calc.name + '|' + calc.birth + '|' + bt;
    return parseInt(E.sha256Hex(raw).slice(0, 8), 16);
  }
  function elList(el8) {
    return ORDER.map(function (e) { return EN[e] + '(' + e + ') ' + el8[e]; }).join(' · ');
  }
  function tenList(ten) {
    return TEN_ORDER.map(function (k) { return E.consts.tenLabel(k) + ' ' + ten[k]; }).join(' · ');
  }
  function findGroup(name) {
    for (var i = 0; i < TEN_ORDER.length; i++) {
      var pair = E.consts.TEN_GOD_DETAIL[TEN_ORDER[i]];
      if (name === pair[0] || name === pair[1]) return TEN_ORDER[i];
    }
    throw new Error('unknown ten god group: ' + name);
  }
  function posNames(calc, targetGroup) {
    var out = [];
    for (var i = 0; i < PK.length; i++) {
      var k = PK[i], p = calc.pillars[k];
      if (!p) continue;
      if (findGroup(p.tenGodStem) === targetGroup) out.push(PILLAR_NAMES[k] + ' 자리 위쪽');
      if (k !== 'day' && findGroup(p.tenGodBranch) === targetGroup) out.push(PILLAR_NAMES[k] + ' 자리 아래쪽');
    }
    return out;
  }
  function ganjiStr(calc) {
    return PK.map(function (k) { return calc.pillars[k] ? calc.pillars[k].kor : '—'; }).join(' / ');
  }
  function branchKor(ch) { return noHan(ch); }
  function riskYear(calc) {
    var dayBranch = calc.pillars.day.branch;
    var chung = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];
    var best = null;
    calc.sewun.forEach(function (s) {
      var score = 0, reasons = [];
      var gs = findGroup(s.stemTenGod), gb = findGroup(s.branchTenGod);
      var gbChar = s.ganji.charAt(1);
      var pairA = dayBranch + gbChar, pairB = gbChar + dayBranch;
      if (gs === '관성') { score += 2; reasons.push('위에서 책임이 눌러 와요'); }
      if (gb === '관성') { score += 2; reasons.push('아래에서도 책임이 깔려요'); }
      if (chung.indexOf(pairA) >= 0 || chung.indexOf(pairB) >= 0) {
        score += 3;
        reasons.push('내 자리(' + branchKor(dayBranch) + ')와 ' + branchKor(gbChar) + '가 부딪혀요');
      }
      if (gs === '비겁') { score += 1; reasons.push('경쟁이 겹쳐요'); }
      if (s.personalYear === 4 || s.personalYear === 7 || s.personalYear === 9) {
        score += 1;
        reasons.push('개인 숫자 ' + s.personalYear + '의 정리 주기와 겹쳐요');
      }
      var item = { year: s.year, ganji: s.kor || branchKor(s.ganji), score: score, reasons: reasons, age: s.ageManAtBirthday };
      if (best === null || score > best.score) best = item;
    });
    return best;
  }
  function monthBranch(calc) {
    var p = calc.pillars.month;
    return [p.branch, C.SEASON[p.branchEl]];
  }
  function talkLines(topGroup, seed) {
    var bank = C.TALK_BANK[topGroup];
    if (bank.length <= 5) return bank;
    var idx = seed % bank.length;
    return bank.slice(idx).concat(bank.slice(0, idx)).slice(0, 5);
  }
  function scene(topGroup, seed) {
    var scenes = C.TEN_GOD_SCENE[topGroup];
    return scenes[seed % scenes.length];
  }
  function josaK(ganji, kind) { return josa(branchKor(ganji), kind); }
  function elName(e) { return EN[e] + '(' + e + ')'; }
  function josaRo(w) {
    var ch = Array.from(String(w)).pop() || '';
    var code = ch.charCodeAt(0);
    if (!(code >= 0xAC00 && code <= 0xD7A3)) return '으로';
    var jong = (code - 0xAC00) % 28;
    return (jong === 0 || jong === 8) ? '로' : '으로';
  }
  function periodTheme(g) { return C.TEN_GOD_YEAR[g][0].replace(/해$/, '10년'); }
  function strengthWord(label) {
    if (label.indexOf('신강') === 0) return '힘이 센 편';
    if (label.indexOf('신약') === 0) return '힘이 약한 편';
    return '반반인 편';
  }

  function buildMarkdown(calc, summary, reportId, generator, opts) {
    opts = opts || {};
    /* 매운맛은 saju-tone.js 가 따로 쓴다(계산값은 같고 문장만 다르다) */
    if (opts.tone === 'spicy' && root.SajuTone && root.SajuTone.report) {
      var sp = root.SajuTone.report(calc, { summary: summary, reportId: reportId, generator: generator });
      return sp;
    }
    generator = generator || 'local-structured-v5-web';
    var name = calc.name;
    var p = calc.pillars;
    var ds = calc.engine.dayStem;
    var stem = C.STEM_INFO[ds];
    var el8 = calc.elements8;
    var ten = calc.tenGods;
    var st = calc.strength;
    var yong = calc.yongsin;
    var cur = calc.daeun.current;
    var nxt = calc.daeun.next;
    var peak = calc.daeun.peakWindow;
    var sew = {};
    calc.sewun.forEach(function (s) { sew[s.year] = s; });
    var sig = calc.signature;
    var bt1 = sig.burnoutType[0], bt2 = sig.burnoutType[1];
    var d1 = C.BURNOUT_DETAIL[bt1], d2 = C.BURNOUT_DETAIL[bt2];
    var topGroup = TEN_ORDER[0], lowGroup = TEN_ORDER[0];
    TEN_ORDER.forEach(function (k) { if (ten[k] > ten[topGroup]) topGroup = k; });
    TEN_ORDER.forEach(function (k) { if (ten[k] < ten[lowGroup]) lowGroup = k; });
    if (lowGroup === topGroup) {
      lowGroup = TEN_ORDER.slice().sort(function (a, b) { return ten[a] - ten[b]; })[1];
    }
    var lacking = ORDER.filter(function (e) { return (el8[e] || 0) === 0; });
    var lackingEl = lacking.length ? lacking[0] : (function () {
      var m = ORDER[0];
      ORDER.forEach(function (e) { if ((el8[e] || 0) < (el8[m] || 0)) m = e; });
      return m;
    })();
    var overEl = ORDER[0];
    ORDER.forEach(function (e) { if ((el8[e] || 0) > (el8[overEl] || 0)) overEl = e; });
    var ry = riskYear(calc);
    var lp = calc.numerology.lifePath;
    var lpInfo = C.LIFE_PATH[String(lp)];
    var lpName = lpInfo[0], lpShort = lpInfo[1], lpBody = lpInfo[2];
    var mb = monthBranch(calc);
    var seasonBranch = mb[0], seasonName = mb[1][0], seasonDesc = mb[1][1], seasonEffect = mb[1][2];
    var spouseGroup = calc.gender === 'male' ? '재성' : '관성';
    var spousePos = posNames(calc, spouseGroup);
    var seed = seedOf(calc, reportId);
    var PUSH_TEXT = C.PUSH[seed % C.PUSH.length];
    var parts = [];
    var timeWord = calc.timeKnown ? calc.birthTime + '에 태어남' : '태어난 시각은 몰라서 세 기둥으로 계산';

    /* ── 서두 ─────────────────────────────────────────────── */
    parts.push('# ' + name + ' 님 사주 풀이 — 천기누설 사주명리학\n');
    var bparts = calc.birth.split('-');
    var by = parseInt(bparts[0], 10), bm = parseInt(bparts[1], 10), bd = parseInt(bparts[2], 10);
    var meta = '> ' + by + '년 ' + bm + '월 ' + bd + '일' + (calc.lunarText ? ' (' + calc.lunarText + ')' : '') + ', ' + timeWord + ' · ' +
      GENDER[calc.gender] + ' · 만 ' + calc.ageMan + '세 · 여덟 글자: ' + ganjiStr(calc);
    parts.push(meta + '\n');

    parts.push('## 무료 요약 — 여섯 가지\n');
    summary.forEach(function (line, i) {
      var at = line.indexOf('→ ');
      var body = at >= 0 ? line.slice(0, at).trim() : line;
      var hookLine = at >= 0 ? line.slice(at).trim() : '';
      var cut = body.indexOf('. ');
      var lead = cut > 0 ? body.slice(0, cut + 1) : body;
      var rest = cut > 0 ? body.slice(cut + 1).trim() : '';
      parts.push('**' + (i + 1) + '. ' + lead + '** ' + rest);
      if (hookLine) parts.push('> ' + hookLine);
      parts.push('');
    });
    parts.push('');

    parts.push('## 계산된 여덟 글자\n');
    var rows = ['| 자리 | 글자 | 기운 | 역할 |', '|---|---|---|---|'];
    PK.forEach(function (k) {
      var pk = p[k];
      if (!pk) { rows.push('| ' + PILLAR_NAMES[k] + ' | 비어 있음 | — | 태어난 시각을 몰라요 |'); return; }
      rows.push('| ' + PILLAR_NAMES[k] + ' | ' + pk.kor + ' | ' + pk.stemEl + ' · ' + pk.branchEl + ' | ' +
        PLAIN[findGroup(pk.tenGodStem)] + ' · ' + PLAIN[findGroup(pk.tenGodBranch)] + ' |');
    });
    parts.push(rows.join('\n') + '\n');
    parts.push('> 이 표가 리포트의 뼈대예요. 아래 문장은 전부 이 표의 숫자를 풀어 쓴 거예요.');
    parts.push('- 기운 세기: ' + elList(el8));
    parts.push('- 역할 세기: ' + tenList(ten));
    parts.push('- 내 힘: ' + strengthWord(st.label) + ' · ' + st.inBi + '% (나를 돕는 기운을 다 더한 값)');
    parts.push('- 나한테 딱 필요한 기운: ' + elName(yong.primary) + ' 먼저, ' + elName(yong.secondary) + ' 다음');
    parts.push('- 지금 10년 흐름: ' + cur.kor + ' ' + cur.startAge + '~' + cur.endAge + '세 → 다음은 ' +
      nxt.map(function (c) { return c.kor + ' ' + c.startAge + '~' + c.endAge + '세'; }).join(' → '));
    parts.push('- 생일 숫자: ' + lp + ' (' + lpName + ')');
    if (calc.engine.zishi && calc.engine.zishi.applied) parts.push('- 자정 처리: 밤 11시 30분을 넘어서 날짜를 다음 날로 넘겨 계산했어요.');
    parts.push('');

    /* ── 읽는 법 ───────────────────────────────────────────── */
    parts.push('## 읽기 전에 — 딱 세 가지만\n');
    parts.push(
      '첫째, 이 글은 표의 숫자를 바꾸지 않아요. 계산은 이미 끝났고, 이 글은 그 숫자가 ' + name +
      ' 님의 하루에서 어떻게 움직이는지 설명만 해요. “돈·결과물이 ' + ten['재성'] + '개”라는 말이 나오면 표의 그 칸을 보면 돼요.');
    parts.push(
      '둘째, 어려운 말은 안 썼어요. 비슷한 이름이 나오면 이렇게 읽으면 돼요. ' +
      '경쟁·자존심은 나를 세우는 힘, 말·표현력은 내 것을 밖으로 꺼내는 힘, 돈·결과물은 손에 쥐는 힘, ' +
      '책임·직장운은 나를 잡아 주는 규칙, 배움·쉬는 힘은 나를 채우는 힘이에요. 이 다섯 개만 알면 이 글의 90퍼센트는 그냥 읽혀요.');
    parts.push(
      '셋째, 위로하려고 쓴 글은 아니에요. 읽고 기분이 좋아지는 것보다, 내일 회의실에서 말 한마디를 바꾸는 데 쓰라고 썼어요. ' +
      '그래서 여섯 장 끝마다 “오늘 할 일”을 하나씩 붙였어요. 여섯 개 중에 하나만 해도 이 글 값은 뽑아요.');
    parts.push(
      '계산 기준도 한 줄만 밝힐게요. 사주에서 해가 바뀌는 날은 1월 1일이 아니라 봄이 시작되는 날이에요. ' +
      '달도 1일이 아니라 계절이 바뀌는 날에 바뀌어요. ' + calc.birth.slice(0, 4) + '년생은 ' + calc.engine.monthJie +
      ' 무렵을 기준으로 ' + seasonBranch + '월로 잡혔어요. 시각은 한국 시간으로 봤고, 힘의 세기는 글자 개수만 세지 않고 ' +
      '땅속에 숨은 기운의 무게까지 더해서 셌어요.');
    if (calc.engine.zishi && calc.engine.zishi.applied) {
      parts.push('**자정 가까이 태어난 경우.** ' + calc.engine.zishi.note +
        ' 사주에서는 밤 11시 30분을 넘기면 날짜를 다음 날로 넘겨요. 이 차이 때문에 여덟 글자 전체가 달라지니 먼저 밝혀 둬요.');
    }
    if (!calc.timeKnown) {
      parts.push('**태어난 시각을 모르는 경우.** 시각을 모르면 네 번째 기둥(태어난 시각 자리)을 세울 수 없어서 세 기둥으로만 봤어요. ' +
        '태어난 달을 시 자리에 억지로 복사하지는 않았어요. 그러면 힘의 세기가 엉뚱해지거든요. ' +
        '그래서 이 풀이의 힘 세기와 지치는 방식은 확신이 조금 낮아요. 시각을 알면 달라질 수 있어요. ' +
        '그래도 성격의 뼈대와 책임지는 방식은 세 기둥만으로 충분히 읽혀요.');
    }
    parts.push('');

    /* ── 1장 ───────────────────────────────────────────────── */
    var ch = ['## 1장. ' + name + ' 님은 어떤 사람인가 — 타고난 바탕'];
    ch.push(
      '**' + p.day.kor + '. ' + cop(stem.image) + '.** ' + stem.why + ' 이 한 줄이 1장의 전부예요. 나머지는 이 한 줄을 생활 장면으로 바꾼 것뿐이에요.');
    ch.push(
      '태어난 달은 ' + branchKor(seasonBranch) + '월, ' + cop(seasonName) + '. ' + seasonDesc + '에 태어났다는 뜻이에요. ' +
      '태어난 달은 여덟 글자 중에서 힘이 제일 센 자리예요. ' + seasonEffect);
    ch.push(
      '**내 힘은 ' + st.inBi + '%예요.** 나를 도와주는 기운(나와 같은 편 + 나를 채워 주는 기운)의 무게를 다 더한 숫자예요. ' +
      '그래서 ' + strengthWord(st.label) + '이에요. ' + C.STRENGTH[st.label][0] + ' ' + C.STRENGTH[st.label][1] + ' ' + C.STRENGTH[st.label][2]);
    ch.push(
      '**다섯 기운의 세기는 ' + elList(el8) + '예요.** 제일 많은 건 ' + elName(overEl) + ' ' + (el8[overEl] || 0) + '개, 제일 적은 건 ' +
      elName(lackingEl) + ' ' + (el8[lackingEl] || 0) + '개예요. ' +
      '이 기울기가 이 사람의 습관을 만들어요. 많은 쪽은 그냥 나오고, 적은 쪽은 의식해야 나와요. ' +
      '그래서 이 리포트의 처방은 거의 다 적은 쪽에 붙어 있어요. 기울어진 곳은 노력으로 메우지만, 비어 있는 곳은 도구로 메우는 게 빨라요.');
    ch.push(
      '**제일 센 힘은 ' + PLAIN[topGroup] + '이에요(' + ten[topGroup] + '개).** ' + C.TEN_GOD[topGroup].mean + '이라는 뜻이에요. ' +
      C.TEN_GOD[topGroup].over + ' 이 힘은 장점이자 기본값이에요. 문제는 이 힘이 넘칠 때 드러나요.');
    ch.push(
      '**제일 약한 힘은 ' + PLAIN[lowGroup] + '이에요(' + ten[lowGroup] + '개).** ' + C.TEN_GOD[lowGroup].mean + '이라는 뜻이에요. ' +
      C.TEN_GOD[lowGroup].lack + ' 이 빈자리는 평생 숙제가 아니라, 도구와 습관으로 대신 채우는 자리예요.');
    var deuk = [];
    deuk.push(calc.deukryeong ? '태어난 달이 나를 밀어 줘요' : '태어난 달은 나를 밀어 주지 않아요');
    deuk.push(calc.deukji ? '내가 서 있는 자리도 나를 받쳐 줘요' : '내 자리의 받침은 약해요');
    deuk.push(calc.tonggen ? '태어난 달 땅속에 내 기운이 뿌리를 내리고 있어요' : '뿌리가 달까지 이어지지는 않아요');
    ch.push(
      '**힘이 어디서 오는지 세 가지만 볼게요.** ' + deuk[0] + '. ' + deuk[1] + '. ' + deuk[2] + '. ' +
      '왜 셋을 보냐면, 같은 “힘 센 편”이라도 힘이 나오는 곳이 다르거든요. ' +
      '달에서 힘을 받는 사람은 환경이 도와줄 때 크게 살아나고, 내 자리에서 받는 사람은 내 자리 안에서 강해요.');
    ch.push(
      '**생일 숫자는 ' + lp + ', ' + cop(lpName) + '.** ' + lpShort + '이라는 뜻이에요. ' + lpBody + ' ' +
      '올해 개인 숫자는 ' + calc.numerology.personalYear[0].num + ', 내년은 ' + calc.numerology.personalYear[1].num + '예요. ' +
      '이 숫자는 사주와 따로 계산되지만, 두 값이 같은 방향을 가리키면 결정이 덜 흔들려요.');
    ch.push(
      '**강점이 터지는 순간은 정해져 있어요.** ' + stem.strength + ' 여기에 ' + PLAIN[topGroup] + '의 힘이 붙으면, ' +
      '사람들이 결정을 미루는 자리에서 이 사람 말이 기준이 돼요. 강연장이든 회의실이든 첫 5분을 이 사람이 열어요.');
    ch.push(
      '**약점이 터지는 순간도 정해져 있어요.** ' + stem.weakness + ' ' +
      '이 약점은 성격이 아니라 구조에서 나와요. 구조를 알면 그 장면을 미리 피할 수 있고, 피하면 약점은 안 생겨요.');
    ch.push(
      '**하루 장면으로 옮기면 이래요.** 첫째, ' + scene(topGroup, seed) + ' ' +
      '둘째, 하루가 끝나면 오늘 한 말 중에 틀린 게 있었는지 다시 떠올려요. 셋째, 주말에 쉬는데도 뭔가 해야 할 것 같은 느낌이 남아요. ' +
      '세 장면은 다 같은 구조에서 나와요. 에너지 나가는 곳은 정해져 있는데, 굳는 곳이 비어 있어서 그래요.');
    var colorInfo = C.COLOR_TALK[calc.engine.dayStemEl];
    ch.push(
      '**색으로 바꿔 보면 이래요.** 내 중심 기운은 ' + elName(calc.engine.dayStemEl) + '이라 ' + colorInfo[0] + ' 쪽이에요. ' +
      colorInfo[1] + '이고, ' + colorInfo[2] + ' 강연장에서 이 색 사람은 앞자리에 앉지만 마이크를 오래 잡지는 않아요. ' +
      '대신 꼭 배워야 할 색은 ' + C.COLOR_TALK[lackingEl][0] + '이에요. 색 하나를 배우면 말투가 부드러워지는 게 아니라, 말의 끝이 생겨요.');
    ch.push(
      '**비어 있는 기운은 생활로 채워요.** ' + elName(lackingEl) + ' 기운은 의지가 아니라 반복으로 채워져요. ' +
      C.ELEM_FILL[lackingEl] + ' 같은 작은 일이 그거예요. ' +
      '셋 중 하나를 3주만 반복해 보세요. 이 사주에서 제일 약한 통로가 조금씩 열려요. 사주를 바꾸는 게 아니라, 사주가 쓰는 도구를 바꾸는 일이에요.');
    ch.push(
      '**이 바탕 때문에 자주 오해를 받아요.** 첫째, 차갑다는 말을 들어요. 실제로는 말을 고르는 시간이 길어서 침묵이 먼저 나와요. ' +
      '둘째, 욕심이 없다는 말을 들어요. 값은 원하는데 값을 말하는 회로가 늦을 뿐이에요. ' +
      '셋째, 늘 괜찮다는 말을 들어요. 괜찮다는 말이 이 사람의 유일한 방어 문장이거든요. ' +
      '세 오해는 다 이 사람이 만든 인상이라, 말 한마디로 바뀌어요.');
    ch.push(
      '**넘치는 기운은 없애는 게 아니라 돌려요.** 이 사주는 ' + elName(overEl) + '이 ' + (el8[overEl] || 0) + '개로 제일 많아요. ' +
      C.ELEM_OVER[overEl] + ' 넘치는 힘은 지우는 게 아니라 방향을 정해 주는 거예요. ' +
      '이 힘을 ' + elName(yong.primary) + ' 쪽으로 쓰면 제일 큰 무기가 되고, 방향이 없으면 제일 큰 소모가 돼요. ' +
      '그래서 이 리포트 처방은 전부 “줄이기”가 아니라 “돌리기”예요.');
    ch.push(
      '**일에서 이 바탕이 어떻게 쓰이는지 한 줄로 정리하면,** ' + name + ' 님은 시키는 일을 잘하는 사람이 아니라, ' +
      '일이 흐려졌을 때 기준을 다시 세우는 사람이에요. 그래서 맞는 자리는 안정된 반복이 아니라, ' +
      '“정리해 달라”는 요청이 들어오는 자리예요.');
    ch.push(
      '**이 여덟 글자의 숫자 다섯 개를 손으로 세어 보세요.** 나를 뜻하는 글자 ' + p.day.kor + ', 태어난 달 ' + branchKor(p.month.branch) + ', 내 힘 ' + st.inBi + '퍼센트, ' +
      '제일 센 힘 ' + PLAIN[topGroup] + ' ' + ten[topGroup] + '개, 생일 숫자 ' + lp + '. 이 다섯 개가 이 리포트의 뼈대예요. ' +
      '다른 사람 풀이와 비교해 보면, 이 다섯 숫자가 다르면 문장도 달라진다는 게 보여요. 돌려 쓰는 문장이 아닌 이유가 여기 있어요.');
    ch.push(
      '**바탕은 몸의 리듬도 같이 타요.** 이 사주는 오전에 판단이 맑고 오후에 말이 풀려요. 그래서 어려운 결정은 오전에, 사람 만나는 일은 오후에 두세요. ' +
      '잠은 일곱 시간 기준으로 잡고, 일주일에 세 번 30분 걷기를 붙이세요. 센 운동보다 규칙적인 걷기가 이 바탕에 맞아요. ' +
      '이 셋만 지켜도 이 장에서 말한 약점의 절반은 안 나타나요. 바탕은 성격이 아니라 리듬이거든요.');
    ch.push(
      '**편한 사람 유형도 따로 있어요.** 말이 느리고, 약속을 문자로 남기고, 내 말을 중간에 안 끊는 사람이에요. ' +
      '반대로 말이 빠르고 즉흥적인 사람과 오래 있으면 이 사람 에너지가 먼저 바닥나요. 상대가 나빠서가 아니라 리듬이 반대라서 그래요. ' +
      '사람을 고를 때 성격보다 리듬을 보세요. 리듬이 맞으면 싸워도 회복돼요. 리듬이 다르면 침묵도 피로가 돼요.');
    ch.push(
      '**오늘 할 일.** ' + C.YONGSIN_ACTION[yong.primary] + ' 오늘은 그중 하나만, 5분 안에 끝낼 수 있는 크기로 하세요.');
    parts.push(ch.join('\n\n') + '\n');

    /* ── 2장 ───────────────────────────────────────────────── */
    ch = ['## 2장. 일과 돈 — 직장이 맞나, 혼자가 맞나'];
    ch.push(
      '**이 사주의 일은 ‘' + PLAIN[topGroup] + '’이라는 힘으로 풀려요.** 경쟁·자존심이 ' + ten['비겁'] + '개, 말·표현력이 ' + ten['식상'] + '개, ' +
      '책임·직장운이 ' + ten['관성'] + '개예요. 이 셋의 비율이 일의 모양을 정해요. 앞에서 말하는 일이 맞는지, 뒤에서 받치는 일이 맞는지가 여기서 갈려요.');
    ch.push(
      '**돈 그릇은 돈·결과물 ' + ten['재성'] + '개와 그 자리로 정해져요.** ' +
      (ten['재성'] ?
        ('이 사주에서 돈·결과물은 ' + (posNames(calc, '재성').join(', ') || '아래쪽에 숨어') + '에 있어요. ' +
         '위쪽(맨 윗줄)에 있으면 사람을 직접 만나는 자리에서 돈이 오고, 아래쪽(아랫줄)에 있으면 오래 쌓인 자리에서 와요. ' +
         '이 차이가 돈이 들어오는 속도와 나가는 속도를 같이 정해요.') :
        ('이 사주에는 돈·결과물이 없어요. 재주와 말은 있는데 값을 붙이는 회로가 비어 있는 구조예요. ' +
         '그래서 친절이 값 대신 치러지는 일이 반복돼요. 이건 성격이 아니라 계산 방식의 문제예요.')));
    ch.push(
      '**돈이 새는 구멍은 세 군데예요.** 첫째, ' + (ten['식상'] <= 1 ? C.TEN_GOD['식상'].lack : '말이 앞서서 결과물이 안 정리돼요.') + ' ' +
      '둘째, 책임·직장운이 ' + ten['관성'] + '개라 일이 그만큼 겹으로 얹혀요. 맡은 일이 늘면 정산할 시간이 줄어요. ' +
      '셋째, 경쟁·자존심이 ' + ten['비겁'] + '개라 “내가 하면 되지”가 자동으로 나와요. 이 셋이 겹치는 달은 일한 시간은 많은데 통장이 비어요.');
    var mpRank = calc.money.paths;
    var fitWord = ['제일 잘 맞음', '잘 맞음', '보통', '약함'];
    ch.push(
      '**돈이 붙는 방식은 네 가지뿐이에요.** 월급, 전문직, 장사·사업, 협업이에요. 이 사주의 숫자에 대 보면 순서가 나와요.\n\n' +
      '| 돈 버는 방식 | 이 사주에 | 왜 |\n|---|---|---|\n' +
      mpRank.map(function (m, i) {
        return '| ' + C.MONEY_PATH[m.key].name + ' | ' + fitWord[i] + ' | ' + C.MONEY_PATH[m.key].how.split('.')[0] + '. |';
      }).join('\n'));
    var mp = C.MONEY_PATH[calc.money.primary];
    var mp2 = C.MONEY_PATH[calc.money.secondary];
    ch.push(
      '**1순위는 ' + cop(mp.name) + '.** ' + mp.how + ' 약점은 이래요. ' + mp.weak +
      ' 2순위는 ' + cop(mp2.name) + '. 둘을 섞는 게 이 사주에 제일 안전해요. 하나로만 가면 3년 안에 한계가 와요.');
    ch.push(
      '**구멍을 막는 방법은 하나예요.** 위에서 말한 세 구멍(정리 안 된 결과물, 겹친 책임, 혼자 다 하기)에 이 사주는 ' +
      '한 가지를 더 써요. 값이 붙기 전에 친절을 먼저 주죠. 그래서 첫 달은 무료, 둘째 달도 무료가 돼요. ' +
      '막는 방법은 간단해요. 새 일을 시작할 때 값과 범위를 먼저 문자로 남기세요. 5분이면 돼요.');
    ch.push(
      '**이번 주에 할 일.** ' + mp.week + ' **이번 달에 할 일.** ' + mp.month + ' ' +
      '이 두 개만 하면 이 장은 값을 한 거예요. 나머지는 다음 달에 해도 돼요.');
    ch.push(
      '**왜 지금이어야 하냐면,** 돈은 실력이 아니라 타이밍에 붙어요. ' + PUSH_TEXT + ' ' +
      '이번 주에 안 하면 다음 주엔 더 큰 일이 와서 또 미뤄요.');

    ch.push(
      '**지금 10년 흐름은 ' + cur.kor + '(' + cur.startAge + '~' + cur.endAge + '세) 흐름이에요.** 위 글자는 ' + PLAIN[findGroup(cur.stemTenGod)] + ', 아래 글자는 ' + PLAIN[findGroup(cur.branchTenGod)] + '이에요. ' +
      C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][0] + '이고, ' + C.TEN_GOD_YEAR[findGroup(cur.branchTenGod)][1] + josa(C.TEN_GOD_YEAR[findGroup(cur.branchTenGod)][1], 'i_ga') + ' 주제인 10년이에요. ' +
      '이 10년에 힘을 실어야 하는 건 "' + C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][2] + '"' + josaIE(C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][2]) + '. 10년 운은 “무엇을 해야 한다”가 아니라 “무엇이 잘 풀린다”를 알려 줘요.');
    ch.push(
      '**직장으로 가는 3년은 이렇게 써요.** 첫해는 지금 하는 일의 결과물을 문서로 남기는 해예요. ' +
      '둘째 해는 그 문서를 근거로 값이나 직급을 요구하는 해이고, 셋째 해는 내 이름이 붙은 결과물을 하나 만드는 해예요. ' +
      '이 순서를 뒤집으면, 값을 먼저 요구해도 근거가 없어서 밀려요. 회의실에서 기억나는 사람은 말 잘한 사람이 아니라 기록을 남긴 사람이에요.');
    ch.push(
      '**혼자 하는 길의 3년은 더 분명해요.** 경쟁·자존심이 ' + ten['비겁'] + '개인 이 사주는 혼자 정하고 혼자 책임지는 자리에서 판단이 빨라져요. ' +
      '독립을 생각한다면 첫 달에 할 일은 이름이나 로고가 아니에요. 나와 숫자를 같이 정리해 줄 사람 한 명을 정하는 일이에요. ' +
      '그 사람이 없으면 매출은 나는데 통장은 비는 1년이 돼요.');
    var verdictOrg = ten['관성'] >= 2 && ten['비겁'] >= 3;
    ch.push(
      '**냉정하게 결론부터 말하면 이래요.** ' +
      (verdictOrg ?
        ('이 사주는 조직에 오래 붙어 있는 쪽보다, 조직을 고객으로 두는 쪽이 유리해요. 근거는 셋이에요. ' +
         '경쟁·자존심이 많아 윗사람 지시를 오래 못 견디고, 책임을 스스로 떠안고, 돈·결과물이 사람을 직접 만나는 자리에 있어요. ' +
         '단 조건이 있어요. 정리와 정산을 대신할 사람이나 도구를 먼저 마련해야 해요.') :
        ('이 사주는 조직 안에서 자리를 만드는 쪽이 안정적이에요. 근거는 셋이에요. 책임·직장운이 책임의 크기를 가늠하게 해 주고, ' +
         '경쟁·자존심이 조직 안에서 내 이름을 세우는 힘으로 쓰이고, 돈·결과물이 조건을 문서로 만들 수 있는 자리에 있어요. ' +
         '다만 “조직에 소속되는 것”과 “조직을 고객으로 두는 것”은 달라요. 이 사주는 후자에서 책임을 값으로 바꿔요. ' +
         '강연·자문·교육처럼 조직을 상대로 하는 일이 그 자리예요.')));
    ch.push(
      '**정리해 줄 사람이 필요한 이유는 돈 자리에 있어요.** 아이디어와 실행은 둘 다 있는데, 그걸 숫자로 닫아 줄 사람이 따로 필요해요. ' +
      '그 역할은 배우자일 수도, 회계사일 수도, 일정을 정리해 주는 도구일 수도 있어요. 중요한 건 이름을 정하는 일이에요. ' +
      '“좋은 사람 만나야지”는 계획이 아니고, “매달 첫째 주 화요일에 정산한다”가 계획이에요.');
    ch.push(
      '**값을 붙이는 연습은 작은 단위로 시작하세요.** 세 시간짜리 일에 값을 매긴다면, 먼저 그 세 시간을 30분 단위로 적어 보세요. ' +
      '준비 한 시간, 진행 한 시간, 정리 한 시간이에요. 적어 보면 대개 정리가 비어 있고 준비가 부족해요. ' +
      '이 사주 사람은 늘 진행만 열심히 하고 준비와 정리를 무료로 줘요. 준비 시간을 견적에 넣는 순간 같은 일의 값이 달라져요.');
    var orgScore = 0;
    if (ten['관성'] >= 2) orgScore += 2;
    if (ten['인성'] >= 1) orgScore += 1;
    if (st.label.indexOf('신강') === 0) orgScore += 1;
    var soloScore = 0;
    if (ten['비겁'] >= 3) soloScore += 2;
    if (ten['재성'] >= 1) soloScore += 2;
    if (!(st.label.indexOf('신약') === 0)) soloScore += 1;
    ch.push(
      '**일의 형태 세 가지를 이 사주에 대 보면 이래요.**\n\n' +
      '| 일의 형태 | 맞는 정도 | 근거 |\n|---|---|---|\n' +
      '| 조직 안 관리·전문직 | ' + (orgScore >= soloScore ? '유리' : '보통') + ' | 책임·직장운 ' + ten['관성'] + ' · 배움 ' + ten['인성'] + ' · 힘 ' + strengthWord(st.label) + ' |\n' +
      '| 프리랜서·강사·자문 | ' + (soloScore > orgScore ? '유리' : '보통') + ' | 경쟁·자존심 ' + ten['비겁'] + ' · 돈·결과물 ' + ten['재성'] + ' · 필요한 기운 ' + elName(yong.primary) + ' |\n' +
      '| 사람을 쓰는 사업 | ' + (ten['관성'] >= 1 ? '조건부' : '조심') + ' | 책임은 있는데 정산 회로가 ' + (ten['재성'] >= 2 ? '있음' : '얇음') + ' |\n\n' +
      '표로 보면 답이 좁혀져요. 세 가지 다 할 수 있지만 잘되는 순서가 정해져 있어요. 그 순서를 거스르면 일은 늘고 값은 안 붙어요.');
    ch.push(
      '**돈은 통장 세 개로 나누면 새는 구멍이 줄어요.** 하나는 생활비예요. 수입이 들어오면 먼저 여기를 채워요. ' +
      '둘째는 세금과 정산이에요. 수입의 일정 비율을 들어오는 즉시 옮겨요. 셋째는 성장이에요. 강의·자료·장비에 쓰는 돈이에요. ' +
      '이 사주는 수입이 불규칙해서 첫 통장만 있으면 잘된 달에 다 쓰고, 안 된 달에 마이너스가 돼요. ' +
      '세 통장 만드는 데 한 시간이면 되고, 그 한 시간이 1년 안정을 만들어요.');
    ch.push(
      '**강연·강의 수입은 세 층으로 쌓여요.** 첫 층은 현장 수입이에요. 회당 단가로 들어오는 돈이고, 시간을 파는 돈이라 한계가 분명해요. ' +
      '둘째 층은 다시 불러 주는 돈이에요. 같은 기관에서 또 부르는 돈이고, 이 층은 첫 층의 결과물로만 만들어져요. 만족도 조사와 결과 보고서가 여기 쓰여요. ' +
      '셋째 층은 자산 수입이에요. 리포트·전자책·강의 자료처럼 한 번 만들면 여러 번 파는 것이에요. ' +
      '이 사주는 첫 층은 잘하면서 둘째·셋째 층을 만드는 일을 자꾸 다음으로 미뤄요. 세 층을 같이 쌓는 게 핵심이에요.');
    ch.push(
      '**값을 올리는 문장은 세 개면 돼요.** 첫째, 결과물 개수를 말해요. “세 가지로 정리해 드렸습니다.” ' +
      '둘째, 시간을 말해요. “여기까지가 세 시간입니다.” 셋째, 다음 범위를 말해요. “추가분은 따로 잡겠습니다.” ' +
      '이 세 문장이 있는 견적서와 없는 견적서는 같은 일에 다른 값을 받아요. 이 사주는 말은 잘하면서 딱 이 세 문장을 빼먹어요.');
    var y27 = sew[2027] || calc.sewun[1];
    ch.push(
      '**' + y27.year + '년 ' + branchKor(y27.ganji) + josaK(y27.ganji, 'eun_neun') + ' 돈이 되는 문이 열리는 해예요.** 위 글자는 ' + PLAIN[findGroup(y27.stemTenGod)] + ', 아래 글자는 ' + PLAIN[findGroup(y27.branchTenGod)] + '이에요. ' +
      '이 해에는 새 일을 벌이기보다, 이미 한 일에 값을 붙이는 게 남아요. ' +
      '구체적으로는 지난 1년 결과물을 한 장으로 정리하고, 그 한 장을 들고 거래처 세 곳을 만나세요.');
    ch.push(
      '**오래 버티는 조건은 책임·직장운이에요.** 책임·직장운이 ' + ten['관성'] + '개인 이 사주는 마감이 있어야 열이 식어요. ' +
      '마감이 없으면 열이 안으로 돌아서 나를 태워요. 그래서 혼자 하더라도 첫해엔 꼭 날짜가 정해진 일을 하나 유지하세요. ' +
      '강의든 자문이든 날짜가 있는 일이에요. 자유만 있고 마감이 없는 상태가 이 사주에서 제일 위험해요.');
    ch.push(
      '**제일 큰 돈 문제는 속도가 아니라 사람이에요.** 경쟁·자존심이 ' + ten['비겁'] + '개인 구조는 사람에게 먼저 베풀고 나중에 정산해요. ' +
      '베푼 것과 판 것의 경계가 흐려지면, 잘된 달에도 남는 게 없어요. 거래는 관계의 반대편이 아니라 관계의 연장이에요. ' +
      '조건을 문서로 남기는 사람이 오히려 오래 가요.');
    ch.push(
      '**3년을 한 줄로 정리하면 이래요.** ' + C.TEN_GOD_YEAR[findGroup(cur.branchTenGod)][2] + '을 중심에 두고, ' +
      y27.year + '년에 값을 붙이고, 그다음 해에 그 값을 반복할 구조를 만드세요. ' +
      '이 순서를 지키면 3년 뒤엔 일의 양이 아니라 일의 단가가 달라져요.');
    ch.push(
      '**3년 달력은 표로 두면 안 흔들려요.**\n\n' +
      '| 시기 | 중심 | 끝내야 하는 것 |\n|---|---|---|\n' +
      '| 첫해 상반기 | 정리 | 지금 하는 일 목록과 값 |\n' +
      '| 첫해 하반기 | 기록 | 결과물 3건을 문서로 |\n' +
      '| 둘째 해 | 협상 | 단가나 직급 1회 요구 |\n' +
      '| 셋째 해 | 확장 | 내 이름이 붙는 결과물 1개 |\n\n' +
      '이 표 순서를 바꾸면 협상이 먼저 오고, 근거가 없어 밀려요. 이 사주는 말이 빨라서 협상을 먼저 하고 싶어져요. 그래서 표가 필요해요.');
    ch.push(
      '**돈이 들어오는 길은 세 개뿐이에요.** 하나는 시간을 파는 돈, 둘은 결과물을 파는 돈, 셋은 사람을 통해 들어오는 돈이에요. ' +
      '이 사주는 하나와 셋에 강하고 둘이 약해요. 그래서 일이 끊기면 수입도 바로 끊겨요. ' +
      '둘째 길을 만들려면 이미 한 일을 다시 팔 수 있는 모양으로 바꿔야 해요. 리포트, 강의 자료, 템플릿이 여기 해당해요. ' +
      '이 작업은 돈이 안 되는 달에 하세요. 돈 되는 달엔 시간이 없거든요.');
    ch.push(
      '**가격표를 만드는 게 이 사주의 숙제예요.** 가격표는 욕심이 아니라 기준이에요. 같은 일을 매번 다르게 부르면 상대도 나도 불안해져요. ' +
      '세 단계만 만들어 두세요. 짧은 자문, 반나절 강의, 하루 강의. 각 단계에 시간과 결과물을 적어요. ' +
      '가격표가 있으면 거절이 쉬워져요. “이 범위는 이 가격입니다”라고 말할 수 있으니까요. ' +
      '이 사주가 거절을 어려워하는 건 마음이 약해서가 아니라 기준이 없어서예요.');
    ch.push('**오늘 할 일.** 지난 한 달 동안 값을 부르지 않고 한 일 하나를 떠올려 보세요. 그 일의 값을 숫자로 적어 메모장에 저장하세요. 보내지 않아도 돼요. 숫자를 적는 행위 자체가 돈·결과물의 통로를 여는 연습이에요.');
    parts.push(ch.join('\n\n') + '\n');

    /* ── 3장 ───────────────────────────────────────────────── */
    var personEl = yong.primary;
    var ep = C.ELEMENT_PERSON[personEl];
    var ageRange = ep[0], jobs = ep[1], manner = ep[2];
    ch = ['## 3장. 사람 — 곁에 둘 사람, 거리둘 사람'];
    ch.push(
      '**나를 살려 주는 사람은 기운으로 정해져요.** 이 사주에 필요한 기운은 ' + elName(yong.primary) + '이고, 그다음이 ' + elName(yong.secondary) + '이에요. ' +
      '그래서 ' + name + ' 님을 실제로 살려 주는 사람은 ' + EN[yong.primary] + ' 기질을 가진 사람이에요. ' +
      EN[yong.primary] + ' 사람은 ' + manner + '이에요. 재능이 아니라 성질로 보세요. 재능은 같이 일해 봐야 알지만, 성질은 세 번 만나면 보여요.');
    ch.push(
      '**나이와 직업도 대개 이 범위에 있어요.** ' + ageRange + ', ' + jobs + ' 쪽이에요. ' +
      '이 사람들이 곁에 있으면 이 사주의 빈 통로가 메워져요. 반대로 같은 기운 사람끼리만 모이면 대화는 뜨겁고 남는 건 없어요. ' +
      '모임을 고를 때 이 기준 하나만 붙여도 사람이 줄고, 남는 사람의 밀도가 올라가요.');
    var rel = calc.relations;
    var REL_LABEL = { chung: '부딪혀요', hap: '잘 붙어요', hyeong: '날카로워져요', pa: '흔들려요', hae: '서운해져요' };
    var relBits = [], seenRel = {};
    ['chung', 'hap', 'hyeong', 'pa', 'hae'].forEach(function (kind) {
      rel[kind].slice(0, 2).forEach(function (item) {
        var key = kind + '|' + (item.pair || (item.set || []).join(''));
        if (seenRel[key]) return;
        seenRel[key] = 1;
        if (kind === 'hyeong') {
          relBits.push((item.set || []).map(branchKor).join('·') + josa((item.set || []).map(branchKor).join('·'), 'i_ga') + ' ' + REL_LABEL[kind]);
        } else {
          var pk2 = branchKor(item.pair);
          relBits.push(PILLAR_NAMES[item.a] + '·' + PILLAR_NAMES[item.b] + ' 자리의 ' + pk2 + josa(pk2, 'i_ga') + ' ' + REL_LABEL[kind]);
        }
      });
    });
    var relTail;
    if (rel.chung.length) {
      relTail = '부딪히는 자리가 있는 사람은 사람이 크게 바뀌는 시기를 겪어요. 떠나간 사람이 나빠서가 아니라, ' +
        '그 시기에 그 자리가 움직였기 때문이에요.';
    } else {
      relTail = '이 사주엔 큰 부딪힘이 없어요. 그래서 관계가 끊기기보다 서서히 멀어지고, 정리하지 않은 관계가 오래 남아요. ' +
        '그만큼 에너지가 조용히 새어 나가요.';
    }
    ch.push(
      '**관계의 사건은 아래 글자들이 서로 붙고 부딪히는 데서 읽어요.** ' +
      (relBits.length ?
        ('이 사주는 ' + relBits.join(' · ') + '. 붙는 자리는 사람이 오래 남는 곳, 부딪히는 자리는 사람이 크게 바뀌는 곳이에요. ' + relTail) :
        ('이 사주 자리에는 두드러진 붙음이나 부딪힘이 없어요. ' + relTail)));
    ch.push(
      '**가까운 인연은 ' + PLAIN[spouseGroup] + josaRo(PLAIN[spouseGroup]) + ' 봐요.** ' +
      (ten[spouseGroup] ?
        ('이 사주에는 ' + PLAIN[spouseGroup] + ' 힘이 ' + ten[spouseGroup] + '개 있고, ' + (spousePos.join(', ') || '아래쪽') + '에 있어요. ' +
         '이 자리는 가까운 사람이 들어오는 문이에요. 문이 가까우면 인연이 빨리 오고, 멀면 늦게 와요. ' +
         '다만 이 사주는 사람을 고르는 기준이 취향보다 역할에 가까워요. 나를 정리해 주는 사람에게 끌려요.') :
        ('이 사주에는 ' + PLAIN[spouseGroup] + ' 힘이 없어요. 인연이 없다는 뜻이 아니라 그 자리가 비었다는 뜻이에요. ' +
         '그래서 파트너에게 기대하는 게 많아지고, 기대가 어긋날 때 상처가 커요. 이 빈자리는 상대가 채우는 게 아니라 내가 말로 정하는 자리예요.')));
    var n1 = nxt.length ? nxt[0] : cur;
    var n2 = nxt.length > 1 ? nxt[1] : n1;
    ch.push(
      '**인연의 시기는 10년 흐름으로 봐요.** 지금 ' + cur.kor + ' 흐름이 ' + cur.startAge + '세부터 ' + cur.endAge + '세까지이고, ' +
      '그다음이 ' + n1.kor + '(' + n1.startAge + '~' + n1.endAge + '세), ' + n2.kor + '(' + n2.startAge + '~' + n2.endAge + '세) 흐름이에요. ' +
      n1.kor + ' 흐름의 아래 글자는 ' + PLAIN[findGroup(n1.branchTenGod)] + '이라서 관계의 성격이 바뀌는 구간이에요. ' +
      '이 시기에 사람 수가 줄어드는 건 정상이에요. 줄어든 자리가 비어 보여도 급히 채우지 마세요. 그 자리가 다음 사람 자리예요.');
    ch.push(
      '**곁에 둘 사람의 공통점은 세 가지예요.** ' +
      C.KEEP_SIGNS.map(function (s, i) { return (i + 1) + '. ' + s; }).join(' ') +
      ' 이 셋은 성격이 아니라 습관이에요. 습관은 세 번 만나면 보이고, 세 번이면 충분히 판별돼요.');
    ch.push(
      '**거리둘 사람의 신호도 세 가지예요.** ' +
      C.DISTANCE_SIGNS.map(function (s, i) { return (i + 1) + '. ' + s; }).join(' ') +
      ' 이 중 둘 이상 보이면 그 관계는 지금 속도로는 오래 못 가요. 사람이 나빠서가 아니라, 이 사주의 통로를 막는 방식이거든요.');
    ch.push(
      '**끊지 말고 속도만 낮추세요.** 이 사주는 이별을 잘 못 견뎌요. 끊는 순간은 시원한데 남는 그리움이 오래가요. ' +
      '그래서 방법은 단절이 아니라 간격이에요. 답장을 반나절 늦추고, 만남을 한 달에 한 번으로 바꾸고, 통화 대신 문자로 옮기세요. ' +
      '세 개만 바꿔도 관계는 남고 소모는 줄어요. 이 조정은 상대에게 설명하지 않아도 돼요. 설명하면 협상이 되고, 협상은 또 소모거든요.');
    var yj = calc.pillars.year;
    ch.push(
      '**가족 쪽에서 하나만 짚을게요.** 년 자리는 ' + yj.kor + '이고, 위 글자는 ' + PLAIN[findGroup(yj.tenGodStem)] + ', 아래 글자는 ' + PLAIN[findGroup(yj.tenGodBranch)] + '이에요. ' +
      '년 자리는 어릴 때 배운 규칙이 담긴 자리예요. 여기 있는 역할이 지금 돈과 관계에 그대로 이어져요. ' +
      '쉽게 말해, 어릴 때 배운 “참으면 된다”가 지금도 회의실에서 반복돼요. ' +
      '가족과 바꿀 건 애정의 양이 아니라 역할이에요. 돈 대신 내고, 말 대신 전하고, 결정 대신 내리는 역할을 하나씩 내려놓으세요.');
    ch.push(
      '**모임에서는 앞자리에 앉되 말의 끝을 정하세요.** 경쟁·자존심이 ' + ten['비겁'] + '개인 사람은 뒤에 앉으면 에너지가 방향을 잃어요. ' +
      '대신 발언 시간을 스스로 제한하세요. 세 번까지만 말하기, 결론부터 말하고 이유는 한 문장만 붙이기. ' +
      '이 두 규칙만으로도 모임 뒤 피로가 절반으로 줄어요. 말을 줄이라는 게 아니라 말의 끝을 정하라는 뜻이에요.');
    ch.push(
      '**한 사람을 이름으로 정해 두세요.** 이 사주엔 정리해 주는 사람이 필요해요. 그런데 “좋은 사람 만나야지”는 계획이 아니에요. ' +
      '숫자를 무서워하지 않고, 말보다 문서를 먼저 꺼내는 사람 한 명을 이번 주에 만나세요. 부탁할 건 거창하지 않아요. ' +
      '한 달에 한 번, 내가 한 일을 정리해 주는 것. 그 한 시간이 이 사람의 1년을 바꿔요.');
    ch.push(
      '**귀인을 만나는 자리는 세 곳이에요.** 첫째, 강연이나 모임이 끝나고 남아서 질문하는 사람이에요. 그 사람은 대개 내가 필요한 사람이 아니라 나에게 필요한 사람이에요. ' +
      '둘째, 거래처 실무자예요. 결제와 일정을 관리하는 사람은 숫자를 보는 습관이 몸에 배어 있어요. ' +
      '셋째, 오래된 동료 한 명이에요. 그 사람은 내 최근 성과는 모르지만 내 버릇은 알아요. ' +
      '세 자리의 공통점은 새로움이 아니라 반복이에요. 귀인은 대개 이미 한 번 만난 사람 중에 있어요.');
    ch.push(
      '**관계는 세 층으로 나눠 관리하세요.** 첫째 층은 다섯 명이에요. 이 사람들에게는 내 일정과 상태를 숨기지 않아요. ' +
      '둘째 층은 열다섯 명이에요. 한 달에 한 번 연락하고, 일이 생기면 먼저 떠오르는 사람들이에요. ' +
      '셋째 층은 쉰 명이에요. 1년에 한 번 안부면 충분해요. ' +
      '이 사주는 세 층을 안 나눠서, 첫째 층에 쓸 에너지를 쉰 명에게 고르게 나눠 주고 지쳐요. 층만 나눠도 관계 피로가 줄어요.');
    ch.push(
      '**정리해야 할 관계엔 문장 세 개를 쓰세요.** 첫째, 시간을 밝히는 문장이에요. “올해는 여기까지 하고, 내년에 다시 연락드리겠습니다.” ' +
      '둘째, 역할을 밝히는 문장이에요. “저는 이 부분까지만 도울 수 있습니다.” 셋째, 문을 닫지 않는 문장이에요. “급한 일이 생기면 문자 주세요.” ' +
      '이 세 문장이면 관계는 안 끊기고 정리돼요. 이 사주가 어려워하는 건 거절이 아니라 거절 뒤의 미안함이에요. ' +
      '미안함은 안 사라지니까, 대신 시간을 두고 작게 만드세요.');
    ch.push(
      '**관계 숫자를 하나 더 말하면 이래요.** 이 사주는 부딪힘 ' + rel.chung.length + '개, 붙음 ' + rel.hap.length + '개예요. ' +
      '부딪힘이 많으면 사람이 크게 바뀌고, 붙음이 많으면 관계가 오래가요. 둘 다 있으면 사람 수는 적은데 밀도가 높아요. ' +
      '이 구조에서 필요한 건 사람을 더 만나는 게 아니라, 이미 있는 사람과의 거리를 정확히 정하는 일이에요.');
    ch.push(
      '**배우자·파트너와는 대화 규칙을 정해 두세요.** 이 사주는 가까운 사람에게 설명을 줄이고 결론만 말해요. 그래서 가까울수록 오해가 쌓여요. ' +
      '규칙은 세 개면 돼요. 하루 한 번은 오늘 있었던 일을 사실만 말하기, 결정 전에 한 번 묻기, 화난 날엔 결정하지 않기. ' +
      '이 셋이 지켜지면 이 사주의 관계는 오래가요. 관계 문제는 대개 사랑의 양이 아니라 정보의 양이에요.');
    ch.push(
      '**가족과 돈 문제는 역할로 정리하세요.** 이 사주는 가족 돈 문제에 끼어들고 나서 후회하는 일이 생겨요. ' +
      '그래서 역할을 미리 정해 두는 게 좋아요. 내가 낼 것, 대신 말해 줄 것, 결정하지 않을 것을 종이에 적으세요. ' +
      '적어 두면 그 자리에서 감정이 올라와도 기준으로 돌아올 수 있어요. 가족은 거절이 어려운 상대라서 기준이 유일한 방어예요.');
    ch.push(
      '**관계에서 반복하는 실수는 세 가지예요.** 첫째, 상대 말을 끝까지 듣기 전에 해결책을 내요. 둘째, 서운한 걸 그 자리에서 말 안 하고 나중에 거리를 둬요. ' +
      '셋째, 좋은 사람에게도 내 일정을 먼저 양보해요. 셋 다 착해서 생기는 일인데, 결과는 관계 피로로 돌아와요. ' +
      '실수를 고치는 방법은 성격을 바꾸는 게 아니라 순서를 바꾸는 거예요.');
    ch.push(
      '**사람 고르는 질문은 세 개면 충분해요.** 이 사람과 대화하고 나면 내가 뭘 해야 할지 분명해지는가. 이 사람은 약속을 말로 하는가 문자로 하는가. ' +
      '이 사람 시간은 함부로 쓰이지 않는가. 셋 다 “그렇다”면 곁에 두세요. ' +
      '이 질문은 상대 능력이 아니라 구조를 묻는 질문이에요. 능력은 같이 일해 봐야 알지만 구조는 두 번 만나면 보여요.');
    ch.push(
      '**관계의 계절도 해마다 달라요.** 2027년은 사람이 늘어나는 해이고, 2029년은 사람이 정리되는 해예요. ' +
      '늘어나는 해엔 만남을 늘리지 말고, 정리되는 해엔 붙잡지 마세요. ' +
      '이 사주는 사람이 줄면 불안해서 새 사람을 찾는데, 그때 만난 사람은 대개 오래 못 가요. 관계의 계절을 알면 사람 수에 안 흔들려요.');
    var P = C.PRESSURE[calc.clash.pressureEl];
    var Bn = C.BURDEN[calc.clash.burdenEl];
    ch.push(
      '**나와 상극인 사람은 두 종류예요.** 하나는 나를 누르는 ' + elName(calc.clash.pressureEl) + ' 기운을 가진 사람, ' +
      '다른 하나는 내가 떠안게 되는 ' + elName(calc.clash.burdenEl) + ' 기운을 가진 사람이에요. ' +
      '여기서 상극은 미워할 사람이 아니라, 같이 있으면 내 힘이 새는 사람을 말해요.');
    ch.push(
      '**첫째, ' + cop(P[0]) + '.** ' + P[1] + ' 알아채는 신호는 간단해요. 이 사람과 30분 이야기하고 나면 ' +
      '내가 한 말을 다시 정리하게 돼요. 그래서 피곤해요. ' +
      '대처는 이렇게 하세요. ' + P[2]);
    ch.push(
      '**둘째, ' + cop(Bn[0]) + '.** ' + Bn[1] + ' 이 사람은 나쁜 사람이 아니에요. 다만 내 시간과 돈이 새는 방향으로 부탁해요. ' +
      '대처는 이렇게 하세요. ' + Bn[2]);
    ch.push(
      '**만났을 때는 3단계로 대응하세요.** 1단계, 알아채기. 대화가 끝난 뒤 ‘내가 왜 피곤하지’ 싶으면 그 사람이 상극이에요. ' +
      '2단계, 거리 조절. 만남은 한 달에 한 번, 통화는 10분, 답장은 반나절 뒤로 정하세요. 끊지 않아도 돼요. ' +
      '3단계, 말 받아치기. 아래 문장을 그대로 쓰세요. 외우면 그 자리에서 나와요.');
    ch.push(
      '**상극인 사람에게 쓰는 문장 3개.**\n\n' +
      '1. “지금은 제가 결정할 일이 아닙니다. 담당자에게 확인해 주세요.”\n' +
      '2. “이번 건은 여기까지 돕고, 다음부터는 절차로 진행합니다.”\n' +
      '3. “오늘은 여기까지 듣겠습니다. 정리되면 다시 연락 주세요.”\n\n' +
      '세 문장 모두 상대를 욕하지 않아요. 대신 내 시간과 돈을 지켜요. 이게 이 사주에 맞는 방식이에요.');
    var BS = C.BOSS[calc.boss.level];
    ch.push(
      '**윗사람(선배·상사·사장)은 따로 상대해야 해요.** ' + cop(BS[0]) + '. ' + BS[1] + ' ' +
      '이건 성격 문제가 아니라, 이 사주가 윗사람을 어떻게 받아들이는지의 문제예요.');
    ch.push(
      '**실전 4가지.** ' + BS[2].map(function (x, i) { return (i + 1) + '. ' + x; }).join(' '));
    ch.push(
      '**상사에게 쓰는 문장 3개.**\n\n' +
      '1. 지시가 애매할 때: “방향은 알겠습니다. 기한과 범위만 정해 주세요.”\n' +
      '2. 일이 겹칠 때: “지금은 하나만 됩니다. 어느 쪽을 먼저 할까요?”\n' +
      '3. 야근을 요구받을 때: “오늘은 여기까지가 한계입니다. 내일 아침 일찍 시작하겠습니다.”\n\n' +
      '이 세 문장은 싸우지 않고 선을 그어요. 회사에서 오래 버티는 사람은 말을 잘하는 사람이 아니라, 이 세 문장을 준비해 둔 사람이에요.');
    ch.push(
      '**오늘 할 일.** 지난 한 달 동안 만나고 나서 유난히 피곤했던 사람 한 명을 떠올리고, 그 사람과의 다음 약속을 한 주 뒤로 미루세요. ' +
      '거절이 아니라 일정 조정이에요. “이번 주는 어렵고, 다음 주 화요일이 좋습니다” 한 줄이면 충분해요.');
    parts.push(ch.join('\n\n') + '\n');

    /* ── 4장 ───────────────────────────────────────────────── */
    ch = ['## 4장. 지치는 방식 — 꺼지는 스위치 세 개'];
    ch.push(
      name + ' 님, 이 장이 이 리포트의 중심이에요. 여기 나오는 스위치는 추측이 아니라 여덟 글자에서 계산된 구조예요. ' +
      '경쟁·자존심 ' + ten['비겁'] + ', 말·표현력 ' + ten['식상'] + ', 돈·결과물 ' + ten['재성'] + ', 책임·직장운 ' + ten['관성'] + ', 배움·쉬는 힘 ' + ten['인성'] + '의 배치와 ' +
      elName(lackingEl) + ' 기운이 비어 있는 것이 만든 순서가 아래 셋이에요.');
    var sw1 = d1.switches[0];
    ch.push(
      '**첫 번째 스위치, ' + sw1.label + '.** ' + d1.definition + ' 근거는 ' + cop(sw1.from) + '. ' +
      '이 스위치가 켜지는 신호는 셋이에요. ' + sw1.signals[0] + ', ' + sw1.signals[1] + ', ' + sw1.signals[2] + '이에요.');
    ch.push(
      '**이 스위치가 켜지는 장면은 정해져 있어요.** ' + sw1.body + ' ' +
      '그래서 이 장면이 반복되는 주엔 중요한 결정과 어려운 대화를 잡지 마세요. 같은 말도 그 주엔 두 배로 무겁게 들려요.');
    var sw2 = d1.switches[1];
    ch.push(
      '**두 번째 스위치, ' + sw2.label + '.** 근거는 ' + cop(sw2.from) + '. ' +
      '신호는 ' + sw2.signals[0] + ', ' + sw2.signals[1] + ', ' + sw2.signals[2] + '이에요. ' + sw2.body);
    ch.push(
      '**' + bt2 + '이 두 번째 층을 만들어요.** ' + d2.definition + ' ' +
      '그래서 이 사주는 한 번에 안 무너지고, 두 구조가 겹치는 주에 무너져요. ' +
      '겹치는 주를 알면 미리 비울 수 있고, 비우면 안 무너져요.');
    var sw3 = d2.switches[0];
    ch.push(
      '**세 번째 스위치, ' + sw3.label + '.** 근거는 ' + cop(sw3.from) + '. ' +
      '신호는 ' + sw3.signals[0] + ', ' + sw3.signals[1] + ', ' + sw3.signals[2] + '이에요. ' + sw3.body);
    var tsw = C.THIRD_SWITCH[lackingEl];
    ch.push(
      '**비어 있는 기운이 만드는 스위치가 하나 더 있어요. ' + tsw[0] + '이에요.** ' +
      ((el8[lackingEl] || 0) === 0 ? '비어 있는 ' : (el8[lackingEl] + '개뿐인 ')) + elName(lackingEl) + ' 자리는 ' +
      '이 사람이 회복하는 통로예요. ' + tsw[1] + ' 이 스위치는 다른 셋보다 늦게 오지만, 오면 오래가요. ' +
      '몸이 먼저 멈추는 방식으로 오기 때문이에요.');
    ch.push(
      '**스위치 셋이 겹치는 날은 계산으로 찾을 수 있어요.** 책임이 겹치는 해, 내 자리와 부딪히는 해, 개인 숫자가 정리 주기인 해가 겹칠 때예요. ' +
      '이 사주에서 그 조건에 제일 가까운 때는 ' + ry.year + '년(' + ry.ganji + '), 만 ' + ry.age + '세일 때예요. ' +
      (ry.reasons.length ? ('근거는 이래요. ' + ry.reasons.map(function (r) { return r + '.'; }).join(' ') + ' ') : '여러 조건이 겹치기 때문이에요. ') +
      '그해엔 새 일을 벌이지 말고, 하고 있는 일의 범위를 줄이세요.');
    ch.push(
      '**회복은 세 단계로 나눠요.** 5분: ' + d1.recovery[0][1] + ' 30분: ' + d1.recovery[1][1] + ' ' +
      '이 둘은 그날 안에 할 수 있어요. 회복은 거창한 여행이 아니라, 그날 안에 열을 빼는 작은 통로예요.');
    ch.push(
      '**주말 루틴은 진짜로 효과가 있어요.** ' + d1.recovery[2][1] + ' 비운 자리를 다른 일로 채우는 순간 루틴은 사라져요. ' +
      '그래서 비운 시간엔 아무것도 안 하는 걸 규칙으로 정하세요. 이 사주에서 휴식은 “아무것도 안 하는 시간”이 아니라 “끝이 정해진 일”이에요.');
    ch.push(
      '**그해에 할 일을 구체적으로 말하면 이래요.** 상반기엔 지금 하는 일의 범위를 문서로 정리하세요. ' +
      '맡은 일 목록을 만들고 그중 셋을 내려놓거나 넘기세요. 하반기엔 새 거래를 하나로 제한하세요. ' +
      '새 일은 에너지를 쓰는 방식이 달라서, 회복이 필요한 해엔 숫자를 늘리는 쪽이 나아요.');
    ch.push(
      '**그해에 하지 말 일도 분명해요.** 범위가 안 정해진 책임을 새로 받지 마세요. ' +
      '기분 좋은 날의 확장, 칭찬 직후의 약속, 밤 열한 시 이후의 결정이 여기 해당해요. ' +
      '이 셋은 이 사주에서 제일 비싼 결정이 되는 순서예요. 결정을 하루 미루는 것만으로 절반은 피할 수 있어요.');
    ch.push(
      '**스위치를 기록하면 예측이 돼요.** 휴대폰 메모에 칸 세 개를 만드세요. 오늘의 말버릇, 오늘 넘긴 일, 오늘 잠든 시각이에요. ' +
      '2주만 적으면 이 사람 스위치가 켜지는 요일과 시간이 보여요. 그때부터는 무너지기 전에 일정을 비울 수 있어요. ' +
      '기록은 감정을 없애는 일이 아니라, 감정이 오는 시간을 아는 일이에요.');
    ch.push(
      '**직장과 강연장 적용법은 같아요.** 강의나 미팅이 몰린 날의 다음 날은 오전을 비우세요. ' +
      '이 사주는 큰 소리를 낸 다음 날에 지출이 청구돼요. 다음 날 오전을 비워 두면 그 지출을 다음 주로 넘길 수 있어요. ' +
      '한 시간 회의 뒤엔 15분, 세 시간 강의 뒤엔 두 시간을 비우는 식으로 규칙을 정해 두세요.');
    var P4 = C.PRESSURE[calc.clash.pressureEl];
    ch.push(
      '**사람 때문에 지치는 것도 계산에 들어 있어요.** 이 사주가 지치는 이유의 절반은 일이 아니라 사람이에요. ' +
      '특히 ' + P4[0] + josa(P4[0], 'gwa_wa') + ' 오래 있으면 그날 밤에 잠이 얕아져요. ' +
      '그래서 사람을 고르는 것도 일정 관리예요. 이번 주 약속 중에 ‘가기 싫은데 가는’ 자리가 하나 있다면, 그게 신호예요.');
    ch.push(
      '**게으름과 소진은 달라요.** 게으름은 하기 싫어서 미루고, 소진은 하고 싶은데 몸이 안 따라오는 상태예요. ' +
      '구분하는 신호는 하나예요. 좋아하는 일을 떠올렸을 때 설렘이 있는데 몸이 무거우면 소진이고, 설렘 자체가 없으면 방향 문제예요. ' +
      '이 사주는 대개 전자예요. 그러니 의지 문제로 다루지 마세요.');
    ch.push(
      '**무너지기 전에 오는 전조는 일곱 가지예요.** 첫째, 잠드는 시간이 매일 달라져요. 둘째, 말수가 줄고 한숨이 늘어나요. ' +
      '셋째, 좋아하던 일에 일정을 잡기가 싫어져요. 넷째, 약속을 잡고도 당일 아침에 취소하고 싶어져요. 다섯째, 식사 시간이 흔들려요. ' +
      '여섯째, 휴대폰 알림을 끄고 싶어져요. 일곱째, 같은 실수를 반복해요. ' +
      '이 중 셋 이상이 동시에 오면 일정을 비우는 게 맞아요. 의지로 버티면 넷째 주엔 몸이 결정해요.');
    ch.push(
      '**회복은 주간 리듬으로 설계하세요.** 월요일은 밖으로 내보내는 날로 두고 중요한 대화를 잡으세요. 화요일은 두 번째 날이에요. ' +
      '수요일 오후는 비워 두세요. 목요일은 정리의 날로, 문서와 정산을 해요. 금요일은 사람의 날로, 만남과 통화를 모아요. ' +
      '토요일 오전은 아무 결정도 안 하는 시간이에요. 일요일 저녁은 다음 주를 세 줄로 적는 시간이에요. ' +
      '이 리듬에서 중요한 건 수요일 오후와 토요일 오전이에요. 이 두 칸을 지키면 나머지 닷새가 버텨요.');
    ch.push(
      '**강연이 몰리는 달은 미리 깔아 둬야 해요.** 강연은 하루에 두 개를 넘기면 다음 날 힘이 절반으로 줄어요. ' +
      '그래서 같은 주에 세 건 이상 잡히면, 그중 하나는 일정을 바꾸는 게 아니라 이동을 줄이는 방식으로 조정하세요. ' +
      '강연 전날은 준비만 하고 다른 약속을 잡지 않아요. 강연 다음 날 오전은 비워요. ' +
      '이 두 규칙을 지키면 연간 일정이 늘어도 무너지는 주가 줄어요.');
    ch.push(
      '**이미 지쳤다면 복귀를 세 단계로 나누세요.** 첫 주는 잠과 식사만 회복해요. 일은 하루 두 시간을 넘기지 않아요. ' +
      '둘째 주는 제일 쉬운 일 하나를 끝내서 성취를 되찾아요. 큰일을 고르면 또 멈춰요. ' +
      '셋째 주는 미뤄 둔 대화 하나를 정리해요. 이 순서를 건너뛰고 바로 원래 일정으로 돌아가면, 대개 두 달 안에 같은 자리로 돌아와요.');
    ch.push(
      '**주변에 말하는 법도 문장이 필요해요.** “요즘 여력이 안 좋아서 이번 주는 쉬어야 합니다”처럼 상태를 먼저 말하는 게, 사과부터 하는 것보다 오래가요. ' +
      '도움을 청할 때는 기간과 범위를 붙이세요. “이번 주 금요일까지만 이 부분을 봐 주실 수 있을까요?” ' +
      '이 사주는 남 설명은 잘하면서 정작 내 상태는 설명을 안 해요. 상태를 말하는 게 관계를 지키는 제일 빠른 길이에요.');
    ch.push(
      '**스위치마다 대응 카드를 하나씩 만들어 두세요.** 첫 카드는 ' + cop(d1.switches[0].label) + '. 이 스위치가 켜지면 할 일은 하나예요. 오늘 맡은 일 하나를 내일 오전으로 옮기고, 그 사실을 상대에게 문자로 알려요. ' +
      '둘째 카드는 ' + cop(d1.switches[1].label) + '. 이때는 새 약속을 하나도 잡지 않아요. 약속을 안 잡는 게 회복이에요. ' +
      '셋째 카드는 ' + cop(tsw[0]) + '. 이때는 말 대신 문서를 만드세요. 다섯 줄이면 충분해요.');
    ch.push(
      '**지치는 비용은 놓친 일보다 무너진 주가 커요.** 하루 쉬는 비용은 하루치예요. 하지만 무너지면 회복에 세 주가 걸리고, 그동안 신뢰와 일정이 같이 밀려요. ' +
      '계산해 보면 미리 비우는 쪽이 훨씬 싸요. 그런데도 이 사주는 미리 못 비워요. 눈에 보이는 손실이 없기 때문이에요. ' +
      '그래서 비우는 일도 일정표에 적어야 해요. 안 적은 휴식은 휴식이 아니라 빈틈으로 취급돼요.');
    ch.push(
      '**회복을 방해하는 습관이 셋 있어요.** 첫째, 쉬면서도 일을 생각하는 것. 둘째, 쉬는 날 밀린 집안일을 몰아서 하는 것. ' +
      '셋째, 쉬고 나서 죄책감을 느끼는 것. 셋 다 이 사주에서 자주 나와요. ' +
      '해결은 의지가 아니라 설계예요. 쉬는 시간엔 휴대폰을 다른 방에 두고, 집안일은 평일 저녁으로 나누고, 쉰 뒤엔 “쉬었다”고 한 줄 적으세요.');
    ch.push(
      '**도움을 요청할 사람은 셋으로 정해 두세요.** 첫째, 실무를 대신할 수 있는 사람. 둘째, 판단을 들어 줄 사람. 셋째, 아무 말 없이 곁에 있어 줄 사람이에요. ' +
      '이 사주는 이 셋을 한 사람에게 요구하려다 실패해요. 한 사람이 모든 역할을 할 수는 없어요. ' +
      '세 사람 이름을 적어 두면 무너지는 주에 전화할 곳이 생겨요. 전화할 곳이 있다는 것만으로도 무너지는 속도가 달라져요.');
    ch.push(
      '**두 번째 구조의 회복법도 같이 쓰세요.** ' + bt2 + '의 회복은 ' + d2.recovery[0][1] + ' ' +
      '이 사주는 한 유형의 처방만 쓰면 다른 쪽이 다시 올라와요. 두 구조가 겹치는 주엔 두 처방을 반씩만 하세요. ' +
      '회복은 많이 하는 게 아니라, 맞는 걸 작게 반복하는 거예요.');
    ch.push(
      '**회복을 도와주는 장치는 세 개예요.** 첫째, 달력에 비어 있는 칸을 먼저 넣기. 둘째, 알림을 끄는 시간 정하기. ' +
      '셋째, 한 달에 한 번 일을 정리하는 시간 고정하기. 셋 다 사람이 아니라 구조로 만드는 장치예요. ' +
      '이 사주는 의지가 세서 장치를 안 만들고 버티다가 무너져요. 장치를 만드는 게 훨씬 싸요.');
    ch.push(
      '**무너진 뒤엔 신뢰를 먼저 회복하세요.** 일을 다시 시작할 때 제일 어려운 건 업무가 아니라 관계예요. ' +
      '밀린 일은 짧게 알리고, 약속은 작게 잡고, 지킨 약속은 기록으로 남기세요. 이 셋만 하면 신뢰는 돌아와요. ' +
      '이 사주는 미안함을 오래 품는데, 상대는 미안함이 아니라 다음 약속을 봐요.');
    if (root.SajuTone && root.SajuTone.careLines) {
      var careLines = [];
      try { careLines = root.SajuTone.careLines(calc, 'warm'); } catch (e) { careLines = []; }
      if (careLines.length) {
        ch.push('### 약한 곳 — 오행·수비학으로 본 취약 포인트와 관리\n\n' + careLines.join('\n\n'));
        ch.push('전통 오행·수비학의 기운 분류를 생활 습관으로 옮긴 참고 내용이에요. **의학적 진단·치료의 근거가 아니에요.** ' +
          '통증·불면·소화 문제가 이어지면 병원에 가야 해요. 여기 적힌 건 병원 대신이 아니라, 병원에 가기 전에 바꿔 볼 습관이에요.');
      }
    }
    ch.push(
      '**오늘 할 일.** ' + d1.rule + ' 그리고 오늘 잠들기 전, 내일 넘길 일 하나를 종이에 적으세요. 적는 것만으로 스위치 하나는 꺼져요.');
    parts.push(ch.join('\n\n') + '\n');

    /* ── 5장 ───────────────────────────────────────────────── */
    var talk = talkLines(topGroup, seed);
    var habit1 = C.HABIT[topGroup];
    var habit2 = C.HABIT[lowGroup];
    var talkTails = [
      '이 문장은 말끝을 낮추고 상대 대답을 기다리는 게 절반이에요. 서두르면 같은 문장이 명령이 돼요.',
      '이 문장은 이유를 안 붙이는 게 핵심이에요. 이유를 붙이는 순간 협상이 시작돼요.',
      '이 문장은 한 번에 다 말하지 말고 한 문장으로 끝내세요. 길어지면 요청이 흐려져요.',
      '이 문장은 상대 사정을 먼저 인정한 뒤에 꺼내야 덜 공격적으로 들려요.',
      '이 문장은 오늘 바로 쓸 수 있는 크기로 준비해 두세요. 길게 준비하면 결국 못 써요.',
    ];
    ch = ['## 5장. 말투 — 나를 살리는 문장과 거리두기'];
    ch.push(
      '이 장은 문장 모음이에요. ' + name + ' 님의 여덟 글자에서 나오는 말버릇 두 개와, 그 자리에서 바로 쓸 수 있는 문장 다섯 개, ' +
      '그리고 끊지 않고 거리를 두는 세 단계를 담았어요. 읽고 나서 오늘 한 문장만 소리 내어 연습하세요. 말은 읽는 걸로 안 바뀌어요.');
    ch.push(
      '**위험한 말버릇 하나는 ' + habit1[0] + '이에요.** ' + habit1[1] + ' ' +
      '이 버릇은 ' + PLAIN[topGroup] + '의 힘이 넘칠 때 나와요. 나쁜 습관이 아니라, 이 구조가 나를 지키려고 만든 방식이에요.');
    ch.push(
      '**위험한 말버릇 둘은 ' + habit2[0] + '이에요.** ' + habit2[1] + ' ' +
      PLAIN[lowGroup] + '이 비어 있는 게 말로 드러나는 순간이에요. 이때는 말을 고치기보다 순서를 바꾸는 게 빨라요.');
    talk.forEach(function (item, i) {
      ch.push('**살리는 문장 ' + (i + 1) + '. ' + item[0] + '.** “' + item[1] + '” ' + talkTails[i]);
    });
    var t1 = C.TALK_TYPES[0], t2 = C.TALK_TYPES[1], t3 = C.TALK_TYPES[2];
    ch.push(
      '**끊어야 할 대화 첫 번째 유형은 ' + t1[0] + '이에요.** ' + t1[1] + ' 이 대화는 ' + t1[2] + ' 같은 문장으로 끊으세요. ' +
      '이 유형은 상대를 미워서 끊는 게 아니라, 내 에너지 회로를 지키려고 끊는 거예요.');
    ch.push(
      '**두 번째 유형은 ' + t2[0] + '이에요.** ' + t2[1] + ' 첫 문장으로는 ' + t2[2] + '를 쓰세요. ' +
      '이 유형은 부탁과 지시의 경계가 없어요. 경계를 말하면 관계가 나빠지는 것처럼 느껴지는데, 실제로는 그때부터 관계가 정리돼요.');
    ch.push(
      '**세 번째 유형은 ' + t3[0] + '이에요.** ' + t3[1] + ' 첫 문장으로는 ' + t3[2] + '를 쓰세요. ' +
      '이 유형이 제일 끊기 어려워요. 상대가 나쁜 사람이 아니고 오히려 좋은 사람이기 때문이에요. 그래서 규칙으로만 끊을 수 있어요.');
    var distTails = [
      '이 단계 목적은 상대를 벌하는 게 아니라, 내 응답 속도를 되찾는 거예요.',
      '이 단계에서 중요한 건 범위에 끝을 붙이는 거예요. 끝없는 호의는 결국 원망이 돼요.',
      '이 단계까지 오면 대개 관계가 정리돼요. 정리된 관계가 나쁜 관계는 아니에요.',
    ];
    C.DISTANCE_STEPS.forEach(function (item, i) {
      ch.push('**거리두기 ' + (i + 1) + '단계, ' + item[0] + '.** ' + item[1] + ' ' + distTails[i]);
    });
    ch.push(
      '**직장에서는 이렇게 써요.** 상사가 퇴근 직전에 일을 주면, 받는 대신 시간을 말하세요. ' +
      '“내일 오전 열 시까지 정리해서 드리겠습니다”가 대표적이에요. 이 한 문장이 야근을 줄이고 다음 날 집중을 지켜요. ' +
      '거절이 아니라 시간을 정하는 것이고, 상사는 대개 그 시간이면 충분해요.');
    ch.push(
      '**가족에게는 다르게 써요.** 가족은 “거리두기”라는 말이 잘 안 통해요. 대신 역할을 줄이세요. ' +
      '돈 대신 내고, 말 대신 전하고, 결정 대신 내리는 역할을 하나씩 내려놓는 거예요. ' +
      '내려놓는 순간 미안함이 오는데, 그 미안함은 사랑이 아니라 오래된 습관의 값이에요.');
    ch.push(
      '**강연장과 모임에서는 3분 리셋을 쓰세요.** 무대에 오르기 전 3분은 이렇게 써요. 1분은 물 한 모금과 긴 숨, 1분은 오늘 할 말 세 개를 순서대로 떠올리기, ' +
      '1분은 첫 문장을 소리 내어 말해 보기. 이 사주는 첫 문장에서 열이 오르기 때문에, 첫 문장을 미리 말해 두면 나머지는 따라와요. ' +
      '강의가 끝나면 3분을 더 쓰세요. 오늘 잘된 것 하나를 메모하는 시간이에요.');
    ch.push(
      '**말버릇은 하루에 하나만 고치세요.** 두 개를 동시에 고치면 둘 다 안 돼요. 이번 주엔 ' + habit1[0] + ' 하나만 관찰하세요. ' +
      '말하려는 순간을 알아차리는 것만으로 절반은 줄어요. 알아차림은 의지가 아니라 연습이에요.');
    ch.push(
      '**듣는 말투부터 바꾸면 문장이 쉬워져요.** 첫째, 상대 말이 끝날 때까지 요약하지 마세요. 요약은 이해의 표시지만, 이 사주는 요약이 빨라서 상대를 자주 끊어요. ' +
      '둘째, 확인은 질문으로 하세요. “제가 이해한 게 맞나요?” 셋째, 조언을 미루세요. 이 사주는 해결책이 빨리 떠올라서, 상대가 원하는 게 해결인지 들어주는 건지 먼저 물어야 해요. ' +
      '듣기의 목적은 대답이 아니라 상대가 자기 말을 끝내게 하는 거예요.');
    ch.push(
      '**회의실에서 쓰는 말은 다섯 장면으로 정리돼요.** 거절은 “이번 주는 어렵습니다. 다음 주 화요일이 좋습니다”로 해요. ' +
      '지연은 “오늘 결정하지 않고 내일 오전까지 정리하겠습니다”로 해요. 넘기기는 “이 부분은 김 대리님께 넘기고, 저는 결재만 하겠습니다”로 해요. ' +
      '정정은 “방금 말씀은 취소하고 다시 말씀드립니다”로 짧게 해요. 마무리는 “여기서 정리하고, 다음 안건은 다음 회의로 넘깁니다”로 닫아요. ' +
      '이 다섯 문장을 외워 두면 회의에서 말이 안 새요.');
    ch.push(
      '**문자에도 규칙이 필요해요.** 답장 시간을 오전 열 시, 오후 네 시 두 번으로 정하세요. 그 외 시간엔 확인하지 않는 규칙이에요. ' +
      '메시지는 세 문장을 넘기지 않아요. 긴 설명은 통화나 만남으로 옮겨요. 급한 일은 상대가 전화하게 했는지 확인하세요. ' +
      '이 사주는 답장이 빠른 대신 길어서, 짧은 요청에도 긴 답을 쓰고 지쳐요. 빠름보다 짧음이 이 사람을 살려요.');
    ch.push(
      '**문장 연습은 세 단계로 하세요.** 첫날은 혼자 소리 내어 말하기, 둘째 날은 거울 앞에서 말하기, 셋째 날은 실제로 한 번 쓰기. ' +
      '머릿속으로 읽는 연습은 말이 안 돼요. 말은 입에서 나와야 몸에 남아요. ' +
      '이 사주는 머리가 빨라서 연습을 건너뛰고 바로 실전에 가는데, 그때마다 원래 문장으로 돌아가요.');
    ch.push(
      '**이미 상한 관계엔 회복 문장을 쓰세요.** 첫째, “지난번에 제가 선을 넘었습니다. 미안합니다.” 둘째, “다시 연락해도 될까요?” ' +
      '이 두 문장엔 변명이 없어요. 변명이 붙는 순간 사과가 아니라 설명이 돼요. ' +
      '이 사주는 관계를 소중히 여기면서도 정리하는 데 시간을 안 써서, 상한 자리가 오래 남아요. 한 번 정리하면 에너지가 돌아와요.');
    ch.push(
      '**말의 온도는 문장 길이로 정해져요.** 같은 내용이라도 세 문장을 넘기면 상대는 압박으로 느껴요. ' +
      '이 사주는 정확히 말하려다 길어지고, 길어진 말이 오해를 만들어요. 그래서 규칙은 하나면 돼요. 결론 한 문장, 이유 한 문장, 요청 한 문장. ' +
      '이 셋을 넘길 것 같으면 통화로 바꾸세요. 문자로 안 풀리는 대화는 문자로 더 길어져요.');
    ch.push(
      '**거절한 뒤 한 문장이 관계를 지켜요.** “이번에 못 도와드려서 아쉽습니다. 다음에 이 부분은 제가 먼저 챙기겠습니다.” ' +
      '거절만 하면 상대는 단절로 기억해요. 거절 뒤 한 문장이 그 기억을 바꿔요. ' +
      '이 사주는 거절하고 나서 미안함을 오래 품는데, 그 미안함을 문장으로 바꾸면 관계가 남아요.');
    ch.push(
      '**칭찬받는 법도 연습이 필요해요.** 이 사주는 칭찬을 받으면 부인하거나, 더 많이 하겠다고 약속해요. 둘 다 칭찬을 빚으로 바꾸는 방식이에요. ' +
      '대신 “고맙습니다. 그렇게 봐 주시니 힘이 됩니다”로 끝내세요. 그리고 그 자리에서 새 약속을 잡지 마세요. ' +
      '칭찬은 연료이고, 연료 받은 직후에 속도를 올리는 게 이 사주에서 제일 위험해요.');
    ch.push(
      '**감정이 올라올 때는 세 단계로 멈추세요.** 첫째, 지금 느끼는 걸 한 단어로 이름 붙이기. 둘째, 그 감정이 사실인지 확인할 질문 하나 만들기. ' +
      '셋째, 답을 24시간 뒤로 미루기. 이 셋은 감정을 참는 기술이 아니라, 감정과 결정을 떼어 놓는 기술이에요. ' +
      '이 사주는 감정이 빨리 올라오고 판단도 빨라서, 떼어 놓는 시간이 곧 실력이에요.');
    ch.push(
      '**강연장 질문은 세 가지로 나뉘어요.** 첫째, 내용을 묻는 질문. 이때는 한 문장으로 답하고 근거를 하나 붙여요. ' +
      '둘째, 인정을 구하는 질문. 이때는 답하지 말고 인정해 주세요. “그 부분을 이미 해 보셨다는 게 중요합니다.” ' +
      '셋째, 공격적인 질문. 이때는 시간을 벌고 범위를 좁혀요. “좋은 지적입니다. 이 자리에서는 이 부분까지만 말씀드리겠습니다.” ' +
      '셋을 구분하면 강연 뒤 피로가 크게 줄어요.');
    ch.push(
      '**가족에게 쓸 문장은 세 개만 준비하세요.** “지금은 제가 결정하기 어렵습니다.” “이 부분은 제가 도울 수 있습니다.” “다음에 이야기해요.” ' +
      '가족은 문장이 길어질수록 싸움이 돼요. 짧은 문장이 오히려 다정하게 들려요. ' +
      '이 사주가 가족에게 지치는 건 사랑이 부족해서가 아니라 문장이 길어서예요.');
    ch.push(
      '**말하기 전 3초가 제일 싼 훈련이에요.** 상대 말이 끝나면 바로 답하지 말고 세 번 숨을 쉬세요. ' +
      '이 사주는 반응이 빨라서 말이 먼저 나가고, 나간 말을 다시 정리하는 데 에너지를 써요. ' +
      '3초를 버티면 말의 양이 줄고, 줄어든 만큼 말의 무게가 늘어나요.');
    ch.push(
      '**부탁하는 말투를 따로 익히세요.** 부탁은 세 부분으로 해요. 무엇을, 언제까지, 어디까지. ' +
      '“이 자료에서 두 번째 장만, 이번 주 금요일까지 봐 주실 수 있을까요?”처럼 범위와 시간을 붙이면 상대가 거절하기도 수락하기도 쉬워요. ' +
      '이 사주는 부탁할 때 배경 설명을 길게 하는데, 설명이 길면 부탁이 흐려져요.');
    ch.push(
      '**회의에서 말하지 않아도 되는 순간을 아세요.** 안건이 내 일이 아닐 때, 결정권자가 다른 사람일 때, 이미 결론이 정해졌을 때예요. ' +
      '이 세 순간에 말을 아끼는 건 무례가 아니에요. 오히려 이 사주 발언은 남는 에너지로 하는 것이라, 아끼면 그 에너지가 다른 데 쓰여요. ' +
      '말의 양을 줄이는 게 말의 질을 올리는 제일 빠른 길이에요.');
    ch.push(
      '**사람을 상대하는 문장은 세 종류만 있으면 돼요.** 거절, 지연, 정리예요. ' +
      '거절은 “이번 주는 어렵습니다. 다음 주 화요일이 좋습니다”로 해요. ' +
      '지연은 “오늘은 결정하지 않고 내일 오전까지 정리하겠습니다”로 해요. ' +
      '정리는 “여기까지 하고, 다음에 다시 이야기해요”로 해요. ' +
      '이 셋이 이 사주의 회의실·가족·거래처에서 다 통해요.');
    ch.push(
      '**상극인 사람에게는 이렇게 받아치세요.** 1. “그건 제 결정이 아닙니다.” 2. “이번 한 번은 돕겠습니다.” ' +
      '3. “오늘은 여기까지 듣겠습니다.” 이 세 문장의 공통점은 화를 안 낸다는 거예요. ' +
      '이 사주는 화가 빠르게 올라오는데, 화를 내면 그 자리에서 진 사람이 돼요. 문장으로 자르면 이겨요.');
    ch.push(
      '**윗사람에게는 다르게 말해요.** 상사에게는 거절 대신 선택지를 줘요. “둘 중 하나라면 어느 쪽을 먼저 할까요?” ' +
      '이 한 문장이 ‘말대꾸’를 ‘업무 조율’로 바꿔요. ' +
      '그리고 결정을 받으면 반드시 문자로 남기세요. 말로 한 지시는 나중에 기억이 달라져요.');
    ch.push(
      '**말버릇 하나만 이번 주에 고치세요.** ' + habit1[0] + '. 이것이 나오려는 순간을 하루에 세 번만 알아채면 돼요. ' +
      '알아채면 세 번 숨을 쉬고, 그다음 문장을 고르세요. 이게 전부예요.');
    ch.push(
      '**오늘 할 일.** 위 다섯 문장 중 오늘 제일 쓸 것 같은 하나를 골라 소리 내어 세 번 말하세요. 그리고 실제로 한 번 쓰세요. 문장은 한 번 써야 내 것이 돼요.');
    parts.push(ch.join('\n\n') + '\n');

    /* ── 6장 ───────────────────────────────────────────────── */
    ch = ['## 6장. 10년 운과 앞으로 3년 달력'];
    ch.push(
      '**지금 10년 흐름은 ' + cur.kor + '(' + cur.startAge + '~' + cur.endAge + '세) 흐름이에요. 주제는 한 문장, "' + C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][0] + '"' + josaIE(C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][0]) + '.** ' +
      '위 글자는 ' + PLAIN[findGroup(cur.stemTenGod)] + ', 아래 글자는 ' + PLAIN[findGroup(cur.branchTenGod)] + '을 뜻해요. ' +
      '이 두 힘이 이 10년 내내 같이 와요.');
    ch.push(
      '**기회도 여기서 나오고, 비용도 여기서 나와요.** ' +
      '그래서 이 10년에 잘 풀리는 일은 "' + C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][2] + '"' + josaIE(C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][2]) + '. ' +
      '대신 ' + C.DAEUN_COST[findGroup(cur.stemTenGod)] + ' ' +
      '기회와 비용이 같은 자리에서 나오는 게 10년 흐름의 성질이에요.');
    ch.push(
      '**다음 10년은 ' + n1.kor + '(' + n1.startAge + '~' + n1.endAge + '세)이고, 주제는 "' + C.TEN_GOD_YEAR[findGroup(n1.stemTenGod)][0] + '"' + josaIE(C.TEN_GOD_YEAR[findGroup(n1.stemTenGod)][0]) + '.** ' +
      C.TEN_GOD[findGroup(n1.stemTenGod)].normal + ' 아래쪽으로는 ' + periodTheme(findGroup(n1.branchTenGod)) + '도 같이 와요. 이 구간엔 "' + C.TEN_GOD_YEAR[findGroup(n1.stemTenGod)][2] + '"에 힘을 실어 두세요. ' +
      '10년 흐름은 시작될 때 준비가 되어 있는 사람에게만 기회로 와요.');
    ch.push(
      '**그다음 10년은 ' + n2.kor + '(' + n2.startAge + '~' + n2.endAge + '세)이고, 주제는 "' + C.TEN_GOD_YEAR[findGroup(n2.stemTenGod)][0] + '"' + josaIE(C.TEN_GOD_YEAR[findGroup(n2.stemTenGod)][0]) + '.** ' +
      '아래쪽 주제는 "' + C.TEN_GOD_YEAR[findGroup(n2.branchTenGod)][0] + '"' + josaIE(C.TEN_GOD_YEAR[findGroup(n2.branchTenGod)][0]) + '. ' +
      '이 시기는 새로 벌이기보다, 지금 만든 걸 오래 가게 만드는 구간이에요. 그 준비는 지금 시작해요.');
    ch.push(
      '**전성기는 ' + peak.startAge + '~' + peak.endAge + '세예요.** 근거는 둘이에요. 하나, 이 구간이 나한테 딱 필요한 기운 ' + elName(yong.primary) + '의 힘을 받는 흐름과 겹쳐요. ' +
      '둘, 생일 숫자 ' + lp + '의 성취 주기와 방향이 같아요. 전성기는 “모든 게 잘되는 때”가 아니라 “쓴 만큼 돌아오는 때”예요. ' +
      '그래서 이 구간엔 버티기보다 기록을 남기는 쪽이 남아요.');
    var ss = calc.samshae;
    var ssGroup = C.SAMSHAE.group[ss.groupKey];
    var ssBranch = ssGroup[1].map(branchKor).join('·');
    ch.push(
      '**삼재부터 정확히 짚을게요.** 삼재는 3년에 한 번 돌아오는 시험대 같은 시기예요. 태어난 해 띠는 ' + cop(ssGroup[0]) + '. ' +
      '이 띠의 삼재는 ' + ssBranch + '년에 와요. ' +
      '3년이 한 묶음이고, 순서는 들삼재 → 눌삼재 → 날삼재예요. ' +
      '지난 묶음은 ' + (ss.past ? ss.past.start + '~' + ss.past.end + '년' : '기록 범위 밖') + ', ' +
      '다음 묶음은 ' + (ss.next ? ss.next.start + '~' + ss.next.end + '년' : '한참 뒤') + '이에요.' +
      '\n\n| 구간 | 해 | 단계 | 뜻 |\n|---|---|---|---|\n' +
      (ss.active ? '| **지금 여기** | **' + ss.active.range[0] + '~' + ss.active.range[2] + '** | **' + ss.active.phase + '** | ' + C.SAMSHAE.phase[ss.active.phase][0] + ' |\n' : '') +
      (ss.past ? '| 지난 삼재 | ' + ss.past.start + '~' + ss.past.end + ' | — | 이미 지나갔어요 |\n' : '') +
      (ss.next ? '| 다음 삼재 | ' + ss.next.start + '~' + ss.next.end + ' | 들 · 눌 · 날 | ' + (ss.next.start - 2026) + '년 뒤 시작 |' : ''));
    if (ss.active) {
      var ph = C.SAMSHAE.phase[ss.active.phase];
      ch.push(
        '**지금은 ' + ss.active.phase + '이에요(' + ss.active.range[0] + '~' + ss.active.range[2] + '년, 올해 ' + ss.active.year + '년).** ' + ph[1] + ' ' +
        '쉽게 말해 지금은 ‘크게 벌이는 해’가 아니라 ‘버티면서 쌓는 해’예요. ' +
        '삼재라고 3년을 버리는 게 아니에요. 벌이지 않고 쌓으면, 끝나는 해부터 남들이 못 따라와요.');
    } else {
      ch.push(
        '**지금은 삼재가 아니에요.** ' + (ss.past ? ss.past.end + '년에 끝났고, ' : '') +
        (ss.next ? '다음 삼재는 ' + ss.next.start + '년, ' + (ss.next.start - 2026) + '년 뒤예요.' : '다음 삼재는 한참 뒤예요.') + ' ' +
        '그래서 지금이 벌일 때예요. 삼재 3년은 벌이지 못하니까, 그 전에 실력·거래처·기록을 만들어 두면 삼재가 와도 흔들리지 않아요. ' +
        '다음 삼재까지 남은 기간이 이 사주에게는 ‘준비할 수 있는 시간’이에요.');
    }
    ch.push(
      '**삼재에 절대 하면 안 되는 것 다섯 가지.**\n\n' +
      C.SAMSHAE.dont.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') + '\n\n' +
      '이 다섯은 ‘운이 나빠서’가 아니라, 삼재엔 사람과 돈이 엮이는 방식이 달라지기 때문이에요.');
    ch.push(
      '**삼재를 기회로 넘기는 법 다섯 가지.**\n\n' +
      C.SAMSHAE.howto.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') + '\n\n' +
      C.SAMSHAE.reframe);
    [2027, 2028, 2029, 2030].forEach(function (yy) {
      var s = sew[yy];
      if (!s) return;
      var gs = findGroup(s.stemTenGod), gb = findGroup(s.branchTenGod);
      var theme = C.TEN_GOD_YEAR[gs][0];
      var sub = C.TEN_GOD_YEAR[gs][1];
      var doS = C.YEAR_DO[gs], dontS = C.YEAR_DONT[gb], prepS = C.YEAR_PREP[gb];
      var variants = [
        '할 일은 {do}, 하지 말 일은 {dont}, 미리 준비할 건 {prep}이에요.',
        '이 해 과제는 {do}이고, {dontP} 피하세요. 연초에 준비해 둘 건 {prep}이에요.',
        '{doP} 중심에 두고, {dontP} 미루세요. {prepP} 미리 만들어 둬요.',
        '먼저 {doP} 끝내고, {dontP} 잡지 마세요. {prepN} 이 해 준비물이에요.',
      ];
      var tpl = variants[yy % variants.length];
      var plan = tpl
        .replace(/\{doP\}/g, doS + josa(doS, 'eul_reul'))
        .replace(/\{dontP\}/g, dontS + josa(dontS, 'eun_neun'))
        .replace(/\{prepP\}/g, prepS + josa(prepS, 'eul_reul'))
        .replace(/\{prepN\}/g, prepS + josa(prepS, 'i_ga'))
        .replace(/\{do\}/g, doS)
        .replace(/\{dont\}/g, dontS)
        .replace(/\{prep\}/g, prepS);
      ch.push(
        '**' + yy + '년 ' + branchKor(s.ganji) + ' — ' + theme + '.** 위 글자는 ' + PLAIN[gs] + ', 아래 글자는 ' + PLAIN[gb] + '이에요. ' +
        plan + ' 개인 숫자 ' + s.personalYear + '의 결도 겹치므로, ' + sub + josa(sub, 'i_ga') + ' 이 해 중심에 놓여요.');
    });
    ch.push(
      '**3년 달력을 한 줄씩 적으면 이래요.** 2027년 상반기엔 지난 성과를 한 장으로 정리하고, 하반기엔 그 한 장으로 거래 세 곳을 만나요. ' +
      '2028년엔 반복되는 일을 구조로 만들고, 2029년엔 그 구조를 다른 사람에게 넘겨요. ' +
      '이 순서를 지키면 3년 뒤 일은 양이 아니라 단가가 달라져요.');
    ch.push(
      '**돈의 3년은 이렇게 흘러요.** 지금 10년 흐름은 돈 자리가 약해서, 큰 수입보다 작은 정산을 자주 하는 게 안전해요. ' +
      '매달 같은 날 정산하고, 견적서를 미리 만들어 두고, 못 받은 돈은 30일 안에 정리하세요. ' +
      '이 셋이 되는 해와 안 되는 해의 차이는 수입 차이보다 커요.');
    ch.push(
      '**관계의 3년은 줄이는 쪽에서 시작해요.** 사람 수가 아니라 약속 수를 줄이세요. ' +
      '한 달에 같은 사람을 두 번 만나는 관계가, 한 달에 열 명을 만나는 관계보다 오래가요. ' +
      '이 사주는 사람을 통해 일이 들어오는 구조라서, 관계의 질이 곧 일의 질이에요.');
    ch.push(
      '**몸의 리듬은 일정으로 지키세요.** 잠드는 시각을 30분 앞당기기, 일주일에 세 번 30분 걷기, 하루 한 번 창문 열기. ' +
      '셋 다 거창하지 않은데 이 사주 열을 빼는 데 실제로 효과가 있어요. ' +
      '센 운동보다 꾸준한 산책이 맞아요. 몸은 의지가 아니라 시간표를 따라요.');
    ch.push(
      '**10년 흐름은 세 구간으로 나눠 써요.** 앞 3년은 기반 만드는 구간이에요. 하던 일을 정리하고 기록을 만들어요. ' +
      '가운데 4년은 확장이에요. 만든 기록을 들고 거래를 늘리고 이름을 넓혀요. 마지막 3년은 수확과 정리예요. ' +
      '늘린 걸 오래 가게 만들고, 다음 10년에 들고 갈 것만 남겨요. 이 구간을 거꾸로 쓰면, 확장기가 수확기처럼 보여서 빚으로 끝나는 경우가 생겨요.');
    ch.push(
      '**3년 목표는 세 개로 제한하세요.** 첫째 수입 목표. 지금 단가 기준으로 몇 건이면 되는지 숫자로 적어요. ' +
      '둘째 콘텐츠 목표. 리포트·전자책·강의 자료 중 하나를 이 3년 안에 완성해요. ' +
      '셋째 관계 목표. 첫째 층 다섯 명을 이름으로 정하고, 그 사람들과의 약속을 지켜요. ' +
      '셋을 넘기면 어느 것도 안 끝나요. 이 사주는 목표가 많을수록 성과가 줄어드는 구조예요.');
    ch.push(
      '**분기마다 네 가지를 점검하세요.** 첫째, 정산이 안 밀렸는지. 둘째, 이번 분기에 남긴 문서가 세 개 이상인지. ' +
      '셋째, 비운 주말이 한 번 이상 있었는지. 넷째, 새로 만난 사람보다 다시 만난 사람이 많은지. ' +
      '이 넷은 이 사주가 무너지는 순서의 반대예요. 정산이 밀리고, 문서가 없고, 주말이 없고, 새 사람만 만나면 그다음 분기에 지쳐요.');
    ch.push(
      '**지난 3년을 돌아보면 패턴이 보여요.** 지난 3년 동안 사람은 늘었는데 수입은 그만큼 안 늘었다면, 관계에 에너지를 쓰고 값을 못 붙인 거예요. ' +
      '반대로 수입은 늘었는데 쉬는 날이 없었다면, 지금 잘하고 있는 대신 다음 1년이 위험해요. ' +
      '두 경우 처방은 같아요. 일의 양을 줄이고, 남은 일에 값을 붙이는 거예요.');
    ch.push(
      '**실행 체크리스트는 열 줄이면 충분해요.** 1. 이번 주에 비울 두 시간 정하기. 2. 다음 달 정산일 달력에 넣기. ' +
      '3. 견적서 양식 만들기. 4. 살리는 문장 하나 외우기. 5. 첫째 층 다섯 명 적기. 6. 이번 분기에 남길 문서 세 개 정하기. ' +
      '7. 강연 다음 날 오전 비우기. 8. 월요일 아침에 이번 주에 내보낼 일 세 개 정하기. 9. 수요일 오후 비우기. 10. 일요일 저녁에 세 줄 기록 남기기. ' +
      '열 개를 다 할 필요는 없어요. 지금 빠진 것 두 개만 채우세요. 빠진 게 대개 제일 아픈 곳이에요.');
    ch.push(
      '**운이 바뀌는 해엔 준비가 먼저예요.** 10년 흐름은 시작되는 해에 갑자기 좋아지지 않아요. 그 전 1년에 뭘 해 뒀는지가 결과를 정해요. ' +
      '다음 10년은 ' + n1.kor + '이고 ' + n1.startAge + '세에 시작해요. 그 1년 전부터 "' + C.TEN_GOD_YEAR[findGroup(n1.stemTenGod)][2] + '" 준비를 해 두세요. ' +
      '준비는 거창하지 않아요. 사람 세 명 만나고, 문서 세 개 만들면 돼요.');
    ch.push(
      '**올해 운을 읽는 법은 세 줄이에요.** 그해 위 글자가 뭘 요구하는지, 아래 글자가 뭘 깔아 주는지, 내 글자와 어떤 관계인지. ' +
      '예를 들어 ' + y27.year + '년 ' + branchKor(y27.ganji) + josaK(y27.ganji, 'eun_neun') + ' 위 글자는 ' + PLAIN[findGroup(y27.stemTenGod)] + ', 아래 글자는 ' + PLAIN[findGroup(y27.branchTenGod)] + '이에요. ' +
      '그래서 이 해는 새로 벌이기보다 이미 한 일에 값을 붙이는 쪽이 맞아요. 1년 운은 운명이 아니라 그해 날씨예요. ' +
      '날씨에 맞는 옷을 고르는 게 이 리포트의 쓰임이에요.');
    ch.push(
      '**3년 뒤에 스스로에게 물을 질문은 세 개예요.** 첫째, 내가 한 일을 남이 설명할 수 있는가. 둘째, 수입 절반이 한 곳에 몰려 있지 않은가. ' +
      '셋째, 지난 한 달에 비운 주말이 있었는가. 이 셋에 답이 달라졌다면 3년을 잘 쓴 거예요. ' +
      '이 사주는 성과를 숫자로만 재는 습관이 있어서, 남는 걸 세는 법을 따로 배워야 해요.');
    ch.push(
      '**3년 뒤 모습은 지금 습관 세 개로 정해져요.** 정산하는 습관, 기록하는 습관, 비우는 습관이에요. ' +
      '이 셋 중 하나만 3년 유지해도 결과는 달라져요. 셋 다 하려고 하면 한 달을 못 가요. ' +
      '이번 달엔 하나만 고르세요. 제일 아픈 곳이 어디인지 이미 아실 거예요.');
    ch.push(
      '**올해 운과 10년 흐름이 어긋나는 해가 있어요.** 10년 흐름은 좋은데 그해 운이 무거운 해예요. 그해엔 새 일을 벌이지 말고 10년 흐름 방향으로 준비만 하세요. ' +
      '지금 10년 흐름 ' + cur.kor + josaK(cur.ganji, 'i_ga') + ' "' + C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][0] + '"이라고 말하고 있으니, 그해 운이 무거운 해에도 이 방향 준비는 계속하세요. ' +
      '어긋나는 해에 안 멈추는 게 결국 차이를 만들어요.');
    ch.push(
      '**오늘·이번 주·이번 달, 딱 이만큼만 하세요.**\n\n' +
      '| 기간 | 할 일 | 왜 지금 |\n|---|---|---|\n' +
      '| 오늘 | 달력에 비울 두 시간을 지금 넣으세요. | 비운 시간이 없으면 무너지는 날이 먼저 와요. |\n' +
      '| 이번 주 | ' + mp.week + ' | 이번 주에 안 하면 다음 주엔 더 큰 일이 와서 또 미뤄요. |\n' +
      '| 이번 달 | ' + mp.month + ' | 한 달이 지나면 기억이 흐려지고, 흐려진 기억엔 값이 안 붙어요. |\n' +
      '| 이번 분기 | ' + C.TEN_GOD_YEAR[findGroup(cur.stemTenGod)][2] + ' 하나 끝내기 | 분기 하나면 충분해요. |\n\n' +
      PUSH_TEXT);
    ch.push(
      '**오늘 할 일.** 3년 달력에서 제일 가까운 분기 하나를 골라, 그 분기에 끝낼 일 하나를 달력에 적으세요. 날짜가 없는 계획은 계획이 아니에요.');
    parts.push(ch.join('\n\n') + '\n');

    /* ── 맺음말 ────────────────────────────────────────────── */
    parts.push(
      '## 맺음말 — 마지막 한마디\n\n' +
      name + ' 님, 여기까지 읽으셨으면 이제 아실 거예요. 이 리포트는 ' + name + ' 님이 특별한 사람이라고 말하지 않았어요. ' +
      '대신 어디서 힘이 나오고 어디서 새는지를 계산해서 보여 드렸어요. ' +
      '마지막으로 하나만 남길게요. 이 리포트에서 한 문장만 골라 이번 주에 쓰세요. ' +
      '4장 회복 루틴 첫 줄이 제일 좋아요. 그 한 줄이 이 글 값을 뽑아요. ' +
      '다음에 이 리포트를 다시 펼칠 때, 달라진 건 사주가 아니라 하루일 거예요.\n\n' +
      '오늘 이 리포트가 내일 판단을 조금 더 가볍게 만들기를 바라요.');
    parts.push(
      '\n> 이 리포트의 해석 문장은 **생성형 AI**가 계산된 여덟 글자를 근거로 썼어요(생성 방식: ' + generator + '). ' +
      '계산과 해석을 분리해 운영하고, 파일로 내려받으면 AI 생성 표시가 함께 나와요. ' +
      '재미와 자기이해를 위한 콘텐츠이고, **의료·투자·법률 판단의 근거가 아니에요.**');

    var markdown = noHan(parts.join('\n').replace(/^\s+|\s+$/g, '') + '\n');
    /* 보통맛: 장점 블록을 1~6장 사이사이에 넣는다(계산·문장은 그대로) */
    if (root.SajuTone && root.SajuTone.injectWarm) {
      try { markdown = root.SajuTone.injectWarm(markdown, calc); } catch (e) { /* 톤 모듈이 없으면 원본대로 */ }
    }
    return {
      markdown: markdown,
      generator: generator,
      chapters: chapterStats(markdown),
      total_chars: cpLength(markdown),
      total_chars_no_space: cpLength(markdown.replace(/ /g, '').replace(/\n/g, ''))
    };
  }

  function cpLength(s) { return Array.from(s).length; }

  function chapterStats(md) {
    var out = [];
    var re = /^## (\d)장\. (.+)$/gm;
    var marks = [];
    var m;
    while ((m = re.exec(md)) !== null) marks.push([m.index, m[0]]);
    for (var i = 0; i < marks.length; i++) {
      var pos = marks[i][0];
      var title = marks[i][1];
      var end = i + 1 < marks.length ? marks[i + 1][0] : md.length;
      var body = md.slice(pos, end);
      out.push({
        no: parseInt(title.charAt(3), 10),
        title: title.replace(/^\s+|\s+$/g, ''),
        chars: cpLength(body),
        chars_no_space: cpLength(body.replace(/\s/g, ''))
      });
    }
    return out;
  }

  /* ══ 2인 정밀 궁합 리포트 ══════════════════════════════════
   * 두 사람의 계산값(compat)만 재료로 쓴다. 점수·별명·충돌·보완은 엔진이 낸 값 그대로.
   */
  var REL_LABEL = {
    couple: '연인·배우자',
    family: '가족(부모·자녀)',
    work: '직장동료·상사'
  };

  function calcBirthText(c) {
    var p = c.birth.split('-');
    var s = Number(p[0]) + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일';
    if (c.birthTime) s += ' ' + c.birthTime;
    else s += ' (시간 모름)';
    return s;
  }
  function calcGanji(c) {
    return PK.map(function (k) { return c.pillars[k] ? c.pillars[k].kor : '—'; }).join(' ');
  }
  function topTenOf(c) {
    var best = TEN_ORDER[0];
    TEN_ORDER.forEach(function (k) { if ((c.tenGods[k] || 0) > (c.tenGods[best] || 0)) best = k; });
    return best;
  }
  function tenPct(c, key) {
    var n = c.timeKnown ? 8 : 6;
    return Math.round((c.tenGods[key] || 0) / n * 100);
  }
  function sign(n) { return (n > 0 ? '+' : '') + n; }

  var COUPLE_TRIGGER = {
    '과부하형': '부탁을 받으면 거절을 못 해서 다 떠안고, 어느 날 “나만 하는 것 같다”로 한 번에 와요',
    '소진형': '말로 다 쏟아내고 나면 갑자기 조용해지는데, 그 조용함이 서운함으로 쌓여요',
    '고립형': '연락이 반나절만 끊겨도 “혼자 두는구나”로 읽어요',
    '불안형': '확답이 없으면 최악의 경우를 혼자 만들어 놓고, 그 결론으로 화를 내요',
    '과열형': '감정이 올라오면 속도가 붙어서, 상대 말이 끝나기 전에 이미 결론이 나 있어요'
  };
  var FAMILY_TRIGGER = {
    '과부하형': '집안일을 먼저 해 버리고 나서 “아무도 안 돕는다”로 서운해해요',
    '소진형': '한참 듣다가 갑자기 문을 닫듯 말을 끊어요',
    '고립형': '연락이 뜸해지면 “이제 자라서 필요 없다”로 읽어요',
    '불안형': '안부 전화가 잦아지고, 그게 간섭으로 들려요',
    '과열형': '한 번 말이 뜨거워지면 그 자리에서 다 끝내려 해요'
  };
  var WORK_TRIGGER = {
    '과부하형': '자기 일이 아닌데도 먼저 손을 들고, 나중에 “왜 나만”이 돼요',
    '소진형': '설명을 많이 하고 지쳐서, 정작 중요한 마감을 놓쳐요',
    '고립형': '혼자 처리하다가 늦게 공유해서 일이 커져요',
    '불안형': '확인을 여러 번 요청하고, 그게 신뢰 문제로 읽혀요',
    '과열형': '회의에서 말이 빨라지고, 끝나고 나면 후회할 말이 남아요'
  };

  function buildCompatMarkdown(me, other, compat, relation, opts) {
    relation = relation || compat.relation || 'couple';
    opts = opts || {};
    if (opts.tone === 'spicy' && root.SajuTone && root.SajuTone.compat) {
      return root.SajuTone.compat(me, other, compat, relation, opts);
    }
    var md = buildCompatWarm(me, other, compat, relation);
    if (root.SajuTone && root.SajuTone.warmCompat) {
      try {
        md.markdown = root.SajuTone.warmCompat(md.markdown, me, other, compat, relation);
        md.total_chars = cpLength(md.markdown);
        md.total_chars_no_space = cpLength(md.markdown.replace(/\s/g, ''));
      } catch (e) {}
    }
    return md;
  }

  function buildCompatWarm(me, other, compat, relation) {
    relation = relation || compat.relation || 'couple';
    var relLabel = REL_LABEL[relation];
    var meName = me.name, otName = other.name;
    var score = compat.score, band = compat.band;
    var parts = [];

    parts.push('# ' + meName + ' 님 · ' + otName + ' 님 — 2인 정밀 궁합\n');
    parts.push('> ' + relLabel + ' · 두 사람 여덟 글자로 계산 · **' + score + '점** · ' + compat.nickname + '\n');

    /* ── 한눈에 ── */
    parts.push('## 한눈에 — ' + score + '점, ' + band + '\n');
    var oneLine;
    if (score >= 82) {
      oneLine = '각자 혼자일 때보다 같이 있을 때 결과가 커요. 그 힘을 쓰려면 “같이 할 일” 하나를 정해 두세요.';
    } else if (score >= 74) {
      oneLine = '규칙 두세 개만 정하면 오래 가요. 그 규칙을 이번 주에 말로 정하세요.';
    } else if (score >= 66) {
      oneLine = '부딪히는 지점을 피하지 말고, 그 지점만 따로 달력에 적어 두세요.';
    } else if (score >= 58) {
      oneLine = '거리를 숫자로 정하세요. 연락 빈도, 만나는 횟수, 돈의 한도.';
    } else if (score >= 50) {
      oneLine = '같은 말을 다른 뜻으로 써요. 중요한 이야기는 말이 아니라 글로 남기세요.';
    } else {
      oneLine = '지금 방식으로 오래 가기 어려워요. 관계의 형태(거리·역할·돈)를 먼저 다시 정하세요.';
    }
    parts.push(['- **중심 기운의 관계** — ' + compat.dayRel.label,
      '- **궁합 점수** — 100점 만점에 ' + score + '점. ' + compat.bandNote,
      '- **한 줄 결론** — ' + oneLine].join('\n'));
    parts.push('');

    var rows = ['| 구분 | ' + meName + ' 님 | ' + otName + ' 님 |', '|---|---|---|'];
    rows.push('| 생년월일 | ' + calcBirthText(me) + ' | ' + calcBirthText(other) + ' |');
    rows.push('| 여덟 글자 | ' + calcGanji(me) + ' | ' + calcGanji(other) + ' |');
    rows.push('| 중심 기운 | ' + me.engine.dayStem + '(' + EN[me.engine.dayStemEl] + ') | ' + other.engine.dayStem + '(' + EN[other.engine.dayStemEl] + ') |');
    rows.push('| 내 힘 | ' + strengthWord(me.strength.label) + ' ' + me.strength.inBi + '% | ' + strengthWord(other.strength.label) + ' ' + other.strength.inBi + '% |');
    rows.push('| 가장 센 힘 | ' + PLAIN[topTenOf(me)] + ' ' + (me.tenGods[topTenOf(me)] || 0) + '개 | ' + PLAIN[topTenOf(other)] + ' ' + (other.tenGods[topTenOf(other)] || 0) + '개 |');
    rows.push('| 지치는 방식 | ' + me.signature.burnoutType.join(' · ') + ' | ' + other.signature.burnoutType.join(' · ') + ' |');
    rows.push('| 필요한 기운 | ' + elName(me.yongsin.primary) + ' → ' + elName(me.yongsin.secondary) + ' | ' + elName(other.yongsin.primary) + ' → ' + elName(other.yongsin.secondary) + ' |');
    parts.push(rows.join('\n') + '\n');

    /* ── 점수 근거 ── */
    parts.push('## 점수는 이렇게 나왔습니다\n');
    parts.push('> 점수는 관계 유형과 상관없이 두 사람의 여덟 글자로만 계산했어요. 같은 두 사람이면 연인으로 보든 직장동료로 보든 점수는 같아요. 달라지는 건 해석과 조언이에요.');
    var comps = compat.components.slice();
    var cRows = ['| 보는 곳 | 두 사람 글자 | 점수 |', '|---|---|---|'];
    comps.forEach(function (c) {
      cRows.push('| ' + c.group + ' · ' + c.label + ' | ' + c.detail + ' | ' + sign(c.delta) + ' |');
    });
    cRows.push('| **합계** | 50점에서 시작해 위 값을 더하고 뺐어요 | **' + score + '점** |');
    parts.push(cRows.join('\n') + '\n');

    /* ── 충돌·보완 ── */
    parts.push('## 충돌 포인트 — 여기서 다툽니다\n');
    if (!compat.conflicts.length) {
      parts.push('두 사람 자리에서 부딪힘이 하나도 안 잡혔어요. 큰 충돌 지점이 없다는 뜻이고, 대신 서로를 밀어 주는 힘이 약해서 관계가 밋밋해지기 쉬워요. ' +
        '그럴 때는 같이 하는 일을 하나 만들면 돼요. 규칙이 없는 관계는 편하지만 오래가지 않아요.');
    } else {
      compat.conflicts.forEach(function (c, i) {
        parts.push('**' + (i + 1) + '. ' + c.title + '**');
        parts.push(c.text);
      });
    }
    parts.push('');

    parts.push('## 보완 포인트 — 여기서 살아납니다\n');
    if (!compat.fills.length) {
      parts.push('서로의 빈 기운을 채워 주거나 잘 붙는 자리가 뚜렷하지 않아요. 이 관계는 저절로 좋아지지 않아요. 대신 규칙을 만들면 그 규칙이 두 사람을 붙여 줘요. ' +
        '같이 지킬 것 세 개를 정하고, 그것만 지키세요.');
    } else {
      compat.fills.forEach(function (c, i) {
        parts.push('**' + (i + 1) + '. ' + c.title + '**');
        parts.push(c.text);
      });
    }
    parts.push('');

    /* ── 관계별 본문 ── */
    var meExpr = tenPct(me, '식상'), otExpr = tenPct(other, '식상');
    var meThink = tenPct(me, '인성'), otThink = tenPct(other, '인성');
    var meDuty = tenPct(me, '관성'), otDuty = tenPct(other, '관성');
    var meMoney = tenPct(me, '재성'), otMoney = tenPct(other, '재성');
    var talker = meExpr >= otExpr ? me : other;
    var quietOne = talker === me ? other : me;
    var tName = talker.name, qName = quietOne.name;
    var diffExpr = Math.abs(meExpr - otExpr);
    var dutyHigh = meDuty >= otDuty ? me : other;
    var dutyLow = dutyHigh === me ? other : me;
    var moneyHigh = meMoney >= otMoney ? me : other;
    var moneyLow = moneyHigh === me ? other : me;
    var mpa = C.MONEY_PATH[me.money.primary], opa = C.MONEY_PATH[other.money.primary];
    var myTop = topTenOf(me), otTop = topTenOf(other);
    var ch = [];

    if (relation === 'couple') {
      ch.push('## 연인·배우자로 볼 때 — 생활에서 이렇게 나옵니다\n');

      ch.push('### 1. 연락·애정 온도차\n');
      ch.push(meName + ' 님은 여덟 글자 가운데 말·표현력이 ' + meExpr + '%, ' + otName + ' 님은 ' + otExpr + '%예요. ' +
        '표현은 말·연락·애정 표현으로 밖으로 나가는 힘이에요. 숫자가 높은 쪽이 먼저 말하고, 낮은 쪽이 속으로 골라요. ' +
        '그래서 이 관계에서는 ' + tName + ' 님이 먼저 말하는 쪽이고, ' + qName + ' 님은 고르는 쪽이에요.');
      if (diffExpr >= 13) {
        ch.push('이 ' + diffExpr + '퍼센트포인트 차이는 성격이 아니라 속도예요. ' + qName + ' 님이 조용한 시간은 무관심이 아니라 문장을 고르는 시간이에요. ' +
          '이걸 무관심으로 읽으면 ' + tName + ' 님이 서운해지고, ' + qName + ' 님은 압박을 느껴요. 둘 다 나쁜 뜻이 없는데도요.');
        ch.push('**연락 규칙 하나만 정하세요.** ' + tName + ' 님은 하루 두 번까지, ' + qName + ' 님은 하루 한 번은 먼저. ' +
          '답장이 늦을 때는 “지금 통화 중, 저녁에 답할게” 한 줄이면 돼요. 이 한 줄이 서운함의 90퍼센트를 지워요.');
      } else {
        ch.push('표현 속도가 ' + diffExpr + '퍼센트 차이로 비슷해요. 비슷하다는 건 편하다는 뜻이고, 동시에 둘 다 먼저 안 하려고 버틴다는 뜻이기도 해요. ' +
          '이 관계가 조용해지는 날은 싸운 게 아니라 둘 다 기다린 날이에요. 그럴 때는 “오늘 어땠어” 한마디를 먼저 하는 쪽이 이겨요.');
      }
      var thinkHigh = meThink >= otThink ? me : other;
      var thinkPct = Math.max(meThink, otThink);
      if (thinkPct >= 25) {
        ch.push(thinkHigh.name + ' 님은 배움·쉬는 힘이 ' + thinkPct + '%로 높아요. 말하기 전에 머릿속에서 세 번 고치는 사주예요. ' +
          '그 침묵을 기다려 주는 쪽이 이 관계의 온도를 정해요. 재촉하면 문장이 더 안 나와요.');
      }

      ch.push('### 2. 서운함 폭발 버튼\n');
      ch.push(meName + ' 님의 지치는 방식은 ' + me.signature.burnoutType[0] + '이에요. 이 유형은 ' + (COUPLE_TRIGGER[me.signature.burnoutType[0]] || '말이 줄어들다가 갑자기 터져요') + '. ' +
        otName + ' 님은 ' + other.signature.burnoutType[0] + '이라서 ' + (COUPLE_TRIGGER[other.signature.burnoutType[0]] || '혼자 정리하다가 늦게 말해요') + '.');
      ch.push('두 사람이 같이 터지는 날은 정해져 있어요. ' + tName + ' 님이 아까 한 말이 무시당했다고 느낀 날, ' + qName + ' 님이 그날 머릿속이 복잡했던 날이에요. ' +
        '둘 다 나쁜 뜻이 없는데 결과는 최악이 돼요.');
      ch.push('**터지기 전 신호는 하나예요.** 말이 줄어들면 그날은 결론을 내지 마세요. ' +
        '“지금 좀 예민해서 내일 얘기하자”가 이 관계에서 가장 강한 문장이에요. 미루는 게 아니라 시간을 두는 거예요.');

      ch.push('### 3. 돈과 생활 습관이 부딪히는 자리\n');
      ch.push(meName + ' 님은 돈을 ' + mpa.name + ' 쪽에서 벌어요. ' + otName + ' 님은 ' + opa.name + ' 쪽이에요. ' +
        '버는 방식이 다르면 쓰는 기준도 달라요. 한쪽은 숫자를 먼저 보고, 한쪽은 기분을 먼저 봐요. ' +
        mpa.week);
      if (meMoney === otMoney) {
        ch.push('돈 버는 힘은 두 사람 모두 ' + meMoney + '%로 같아요. 둘 다 세지는 않지만 둘 다 크게 쓰지도 않아요. ' +
          '그래서 이 관계는 돈으로 싸우기보다 “얼마부터 말할까”에서 싸워요. 기준만 정해 두면 그 싸움은 사라져요.');
      } else {
        ch.push('돈 버는 힘은 ' + meName + ' 님이 ' + meMoney + '%, ' + otName + ' 님이 ' + otMoney + '%예요. ' +
          moneyHigh.name + ' 님이 돈을 세는 쪽이고, ' + moneyLow.name + ' 님이 쓰는 쪽이에요. 이건 누가 나쁘다는 게 아니라 역할이 다르다는 뜻이에요.');
      }
      ch.push('**공동 지출은 한 달에 한 번, 종이에 적어 보는 것으로 충분해요.** 매일 말하면 매일 싸우고, 한 달에 한 번이면 대화가 돼요. ' +
        '금액 기준도 정하세요. “이 금액 넘으면 서로 말한다” 한 줄이면 돼요.');

      ch.push('### 4. 이 관계가 오래 가는 조건 세 가지\n');
      ch.push('첫째, ' + (compat.fills.length ? '서로 채워 주는 자리를 말로 확인하는 것' : '같이 지킬 규칙 세 개를 정하는 것') + '이에요. ' +
        '채워 주는 건 당연해지면 사라져요. “네가 이걸 해 줘서 내가 편했어”를 한 달에 한 번 말하세요.');
      ch.push('둘째, ' + (compat.conflicts.length ? '부딪히는 지점을 미리 달력에 적어 두는 것' : '같이 하는 일을 하나 만드는 것') + '이에요. ' +
        '싸우는 날은 예고 없이 오지 않아요. 생리·마감·가족 행사처럼 정해진 날이 있어요. 그 날은 무거운 이야기를 미루세요.');
      ch.push('셋째, 각자 혼자 있는 시간을 없애지 않는 거예요. 두 사람 사이가 가까울수록 붙어 있는 시간이 길어지는데, ' +
        '이 관계에서 숨 쉬는 자리는 각자의 시간이에요. 하루 한 시간은 서로 안 물어보는 시간으로 두세요.');
      parts.push(ch.join('\n\n') + '\n');
    }

    if (relation === 'family') {
      ch.push('## 가족으로 볼 때 — 이렇게 나옵니다\n');

      ch.push('### 1. 잔소리·간섭이 상처가 되는 이유\n');
      ch.push(dutyHigh.name + ' 님은 책임·직장운이 ' + Math.max(meDuty, otDuty) + '%예요. 책임이 말이 되면 잔소리가 돼요. ' +
        dutyLow.name + ' 님은 ' + Math.min(meDuty, otDuty) + '%예요. 이 차이가 이 관계의 진짜 원인이에요.');
      ch.push('잔소리는 사랑이 아니라 불안이 말로 나온 거예요. “네가 안 해서 내가 불안하다”가 “네가 부족하다”로 도착해요. ' +
        '듣는 쪽은 사랑을 못 알아듣는 게 아니라, 지시로 들어요. 그래서 같은 말을 열 번 해도 안 바뀌어요.');
      ch.push('**바꾸는 방법은 말의 주어를 바꾸는 거예요.** “너는 왜 안 해” 대신 “내가 불안해서 그래”. ' +
        '주어가 바뀌면 잔소리가 부탁이 되고, 부탁은 거절할 수 있는 말이 돼요. 거절할 수 있어야 관계가 편해져요.');

      ch.push('### 2. 돈과 집안일, 선 긋는 법\n');
      ch.push('돈 버는 힘은 ' + meName + ' 님이 ' + meMoney + '%, ' + otName + ' 님이 ' + otMoney + '%예요. ' +
        (meMoney === otMoney
          ? '둘이 같아요. 그래서 한쪽이 늘 주고 한쪽이 늘 받는 구조가 되기 쉽고, 그 구조가 오래가면 정이 아니라 빚이 돼요.'
          : '이 차이가 크면 한쪽은 늘 주고, 한쪽은 늘 받는 구조가 돼요. 그 구조가 오래가면 정이 아니라 빚이 돼요.'));
      ch.push('**선은 세 줄로 그어요.** 첫째, 금액 — 얼마까지는 말 안 하고 쓰고, 그 위는 미리 말해요. ' +
        '둘째, 역할 — 집안일은 “도와주는 것”이 아니라 담당을 정해요. 셋째, 보고 — 한 달에 한 번, 돈과 일을 같이 한 번만 이야기해요. ' +
        '매일 이야기하면 감정이 섞이고, 한 달에 한 번이면 숫자로 이야기하게 돼요.');

      ch.push('### 3. 거리두기 기준 세 단계\n');
      ch.push('**1단계(연락)** — 안부는 일주일에 한 번이 기본이에요. 그 이상 잦아지면 서로의 하루를 관리하게 돼요. ' +
        '**2단계(방문)** — 한 달에 한두 번. 그 이상은 미리 날짜를 정해요. 갑자기 오는 방문이 관계를 제일 많이 상하게 해요. ' +
        '**3단계(돈)** — 빌려주는 돈은 “안 돌아와도 되는 금액”까지만. 그 위는 선물이 아니라 거래가 되고, 거래는 가족을 망쳐요.');
      ch.push('이 기준은 정이 없다는 뜻이 아니에요. 기준이 있어야 정이 오래가요. 기준 없는 관계는 어느 날 한쪽이 끊어요.');
      parts.push(ch.join('\n\n') + '\n');
    }

    if (relation === 'work') {
      ch.push('## 직장동료·상사로 볼 때 — 이렇게 나옵니다\n');

      ch.push('### 1. 지시와 보고 스타일 차이\n');
      ch.push(dutyHigh.name + ' 님은 책임·직장운이 ' + Math.max(meDuty, otDuty) + '%로, 일이 정해져 있어야 편한 사주예요. ' +
        dutyLow.name + ' 님은 ' + Math.min(meDuty, otDuty) + '%로, 하면서 정하는 쪽이에요. 이 둘이 만나면 “왜 안 정해 줘”와 “왜 자꾸 정해”가 동시에 나와요.');
      ch.push('**보고 순서만 바꾸면 절반이 풀려요.** 결론 → 이유 → 다음 순서. 이 순서로 말하는 사람은 ' + dutyHigh.name + ' 님에게 신뢰를 얻고, ' +
        '이유부터 말하는 사람은 ' + dutyLow.name + ' 님에게 공감을 얻어요. 둘 다 얻으려면 순서를 지키세요.');
      ch.push('지시를 받을 때는 “언제까지, 어느 수준까지”를 그 자리에서 확인하세요. 확인은 무능이 아니라 예의예요. ' +
        '나중에 물으면 그때는 변명이 돼요.');

      ch.push('### 2. 일 떠넘기기를 막는 법\n');
      ch.push(meName + ' 님은 ' + PLAIN[myTop] + '이 ' + (me.tenGods[myTop] || 0) + '개로 가장 세요. ' +
        (myTop === '비겁' ? '내 편에 서려는 힘이 커서, 남이 부탁하면 거절보다 “내가 하지”가 먼저 나와요.' :
          myTop === '관성' ? '책임이 세서, 맡은 일이 아니어도 책임지는 쪽으로 가요.' :
            myTop === '식상' ? '설명을 잘해서, 결국 설명하다가 일을 맡게 돼요.' :
              myTop === '재성' ? '결과를 보는 힘이 세서, 중간에 비는 자리를 대신 메우게 돼요.' :
                '배우고 챙기는 힘이 세서, 남의 일까지 정리하게 돼요.'));
      ch.push('**방어는 세 문장으로 해요.** ① “그 일은 제 담당인가요?” — 확인. ② “언제까지면 될까요?” — 기한. ' +
        '③ “지금 세 개를 하고 있어서, 어느 걸 먼저 할지 정해 주세요.” — 우선순위. 이 셋을 그 자리에서 말하고, 끝나면 메신저로 한 줄 남기세요. ' +
        '말로만 하면 기억이 다르게 남아요.');

      ch.push('### 3. 같이 성과 내는 분업 팁\n');
      ch.push(meName + ' 님은 ' + mpa.name + ' 쪽에서 강하고, ' + otName + ' 님은 ' + opa.name + ' 쪽에서 강해요. ' +
        '같은 일을 나눠 하면 서로 약한 쪽을 맡게 되니, 일을 나누지 말고 단계를 나누세요.');
      ch.push('예를 들어 ' + meName + ' 님이 앞단(기획·정리)을 맡고 ' + otName + ' 님이 뒷단(실행·마감)을 맡으면, ' +
        '두 사람의 약한 자리가 드러나지 않아요. 반대로 하면 둘 다 답답해해요.');
      ch.push('성과가 난 뒤에는 공을 나누는 말을 먼저 하세요. ' + PLAIN[otTop] + '이 센 ' + otName + ' 님은 ' +
        '인정을 받을 때 다음 일이 빨라져요. 이 한마디가 다음 분기의 속도를 바꿔요.');
      parts.push(ch.join('\n\n') + '\n');
    }

    /* ── 바로 쓰는 문장 ── */
    var lines = relation === 'couple' ? [
      '지금 화난 거 맞지. 내가 먼저 말 안 한 거 미안해. 30분만 있다가 다시 얘기하자.',
      '네가 조용할 때 나는 무시당한 줄 알았어. 다음엔 “좀 쉬고 싶어” 한마디만 해줘.',
      '누가 맞는지 말고, 내가 어디서 서운했는지만 말할게. 듣기만 해줘.'
    ] : relation === 'family' ? [
      '그 얘기는 내가 물어볼 때 해줘. 지금은 그냥 듣고 싶어.',
      '돈은 내가 정해서 쓰고 있어. 걱정 마. 대신 큰 지출은 미리 말할게.',
      '이번 주말엔 내가 혼자 보낼게. 다음 주에 같이 밥 먹자.'
    ] : [
      '이번 건 제가 맡겠습니다. 범위와 마감을 지금 글로 정리해서 공유드릴게요.',
      '제가 지금 세 가지를 하고 있는데, 어느 걸 먼저 해야 할까요? 순서만 정해 주세요.',
      '그 일은 제 담당이 아닙니다. 대신 담당자와 연결해 드릴게요.'
    ];
    parts.push('## 바로 쓰는 문장 3개\n');
    parts.push('읽고 “좋은 말이네”로 끝내지 마세요. 오늘 중에 하나를 그대로 쓰세요. 그대로 쓰는 게 핵심이에요. 고치면 원래 뜻이 빠져요.');
    parts.push(lines.map(function (l, i) { return (i + 1) + '. “' + l + '”'; }).join('\n'));
    parts.push('');

    /* ── 오늘 할 일 ── */
    parts.push('## 오늘 할 일\n');
    var todo = relation === 'couple'
      ? '오늘 안에 ' + otName + ' 님에게 “요즘 나한테 서운했던 거 하나만 말해줘”라고 물어보세요. 서운함을 쌓기 전에 꺼내는 연습이에요. 답이 없어도 돼요. 물어본 것만으로 이 관계의 온도가 바뀌어요.'
      : relation === 'family'
        ? '이번 주 안에 돈과 집안일 기준을 한 번 정하고, 종이에 세 줄로 적어 보세요. 말로만 정한 기준은 일주일이면 사라져요. 적어 두면 그다음 대화가 훨씬 짧아져요.'
        : '다음 회의가 끝나고 5분 안에 “범위·마감·다음 순서” 세 줄을 글로 남기세요. 이 습관 하나가 이 관계의 마찰을 절반으로 줄여요.';
    parts.push(todo);
    parts.push('');

    parts.push('> 이 궁합 리포트는 두 사람의 여덟 글자를 코드로 계산하고, 해석 문장은 **생성형 AI**가 그 계산값을 근거로 썼어요. ' +
      '전통 명리학 기반의 자기이해·엔터테인먼트용 콘텐츠이며, **의료·투자·법률 판단의 근거가 아니에요.** ' +
      '상대방의 생년월일·시간은 이 브라우저 안에서 계산에만 쓰이고 어디에도 저장되지 않아요.');

    var md = noHan(parts.join('\n\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '') + '\n');
    return {
      markdown: md,
      relation: relation,
      score: score,
      nickname: compat.nickname,
      total_chars: cpLength(md),
      total_chars_no_space: cpLength(md.replace(/\s/g, ''))
    };
  }

  root.SajuReport = { buildMarkdown: buildMarkdown, buildCompatMarkdown: buildCompatMarkdown, chapterStats: chapterStats };
})(typeof globalThis !== 'undefined' ? globalThis : this);
