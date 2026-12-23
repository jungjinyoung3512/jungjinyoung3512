/* 경제배움연구소 · 전정화 대표님 전용 협업 케미 프로그램 — 100% static, no backend, no external API */
(function () {
  'use strict';

  /* ════════════════════════════════════════════
     1. 5 AXES  (0 = 왼쪽 성향, 100 = 오른쪽 성향)
     ════════════════════════════════════════════ */
  const AXES = [
    {
      key: 'pace', low: '속도', high: '완성도', lowDesc: '빠른 실행', highDesc: '꼼꼼한 마감',
      match: '일정이 흔들리는 순간에도 ‘빠르게’와 ‘꼼꼼하게’ 사이의 감각이 비슷해요.',
      shortMatch: '일정·마감 대응의 속도감이 비슷해요',
      gap: {
        lower: '면접자가 대표님보다 더 빠르게 밀어붙이는 편이에요. 무엇을 ‘잘 마감했다’고 볼지 기준을 먼저 맞춰보세요.',
        higher: '면접자가 대표님보다 더 꼼꼼히 다듬는 편이에요. 속도가 필요한 순간의 우선순위를 정해두면 좋아요.'
      },
      comm: {
        lower: '속도가 급한 업무는 ‘오늘 오후 3시까지 초안’처럼 마감 시각을 함께 정해 주세요.',
        higher: '마무리 기준을 설명할 때는 ‘이 정도면 충분’을 문장으로 알려주세요.'
      },
      follow: {
        lower: '시간이 쫓길 때, 품질을 어디까지 타협해 본 적이 있나요?',
        higher: '정해진 시간 안에 끝내야 할 때, 무엇을 먼저 남기고 무엇을 덜어내시나요?'
      },
      gapShort: { lower: '우선순위를 먼저 합의해요', higher: '마감 기준을 문장으로 정해요' },
      caution: {
        lower: '빠른 결정을 내리는 만큼, 파트너가 꼼꼼히 마무리하는 시간을 ‘답답함’으로 느낄 수 있어요. 마감 기준을 함께 정하면 좋아요.',
        higher: '완벽을 위해 일정에 여유가 필요해요. 파트너의 ‘빠른 초안’ 제안도 열린 마음으로 들어보면 좋아요.'
      }
    },
    {
      key: 'share', low: '자율', high: '공유', lowDesc: '알아서 판단', highDesc: '수시 중간 공유',
      match: '어디까지 혼자 판단하고 어디부터 함께 확인할지의 감각이 비슷해요.',
      shortMatch: '판단과 공유의 경계 감각이 비슷해요',
      gap: {
        lower: '면접자가 대표님보다 혼자 판단해 처리하는 쪽이에요. 중간 공유 시점을 미리 정해두면 서로 안심돼요.',
        higher: '면접자가 대표님보다 자주 공유받길 원해요. 업무가 몰리는 시간에는 회신이 늦을 수 있다고 미리 알려주세요.'
      },
      comm: {
        lower: '‘이 선까지는 알아서 처리해도 된다’는 위임 범위를 한 장으로 정리해 주세요.',
        higher: '‘중간에 한 줄만 남겨줘’처럼 공유 부담을 낮춰 주세요.'
      },
      follow: {
        lower: '결정을 혼자 내린 뒤 결과가 달랐던 경험이 있나요? 그때 어떻게 정리했나요?',
        higher: '바쁜 시기에 위에서 답이 늦어지면 어떻게 대처하시나요?'
      },
      gapShort: { lower: '위임 범위를 미리 정해요', higher: '중간 공유 시점을 정해요' },
      caution: {
        lower: '혼자 판단해 처리하다 보면 파트너가 상황을 모를 수 있어요. 결과 공유 전에 한 줄 메모를 남기는 습관을 들여보세요.',
        higher: '수시 공유를 원할수록 파트너는 보고 부담을 느낄 수 있어요. 공유 시점을 정해두면 서로 편해요.'
      }
    },
    {
      key: 'warmth', low: '온기', high: '기준', lowDesc: '관계·공감 중심', highDesc: '원칙·성과 중심',
      match: '관계를 챙기는 방식과 기준을 세우는 방식의 균형이 비슷해요.',
      shortMatch: '관계 온도와 원칙의 기준이 비슷해요',
      gap: {
        lower: '면접자가 대표님보다 관계·감정 배려를 더 앞세우는 편이에요. 피드백의 기준과 속도를 함께 정해보세요.',
        higher: '면접자가 대표님보다 원칙·성과를 더 앞세우는 편이에요. 따뜻한 피드백 방법을 미리 짚어주면 좋아요.'
      },
      comm: {
        lower: '어려운 말은 ‘사실’과 ‘다음에 바라는 점’으로 나눠 차분히 전해 주세요.',
        higher: '‘고맙다·수고했다’를 먼저 한마디 건네면 피드백이 훨씬 부드럽게 닿아요.'
      },
      follow: {
        lower: '일정에 차질이 생긴 팀원에게 어떤 말을 먼저 건네시나요?',
        higher: '관계가 상했을 때도 원칙을 지켜야 한다면 어떻게 말하시나요?'
      },
      gapShort: { lower: '피드백 기준을 함께 정해요', higher: '따뜻한 피드백을 곁들여요' },
      caution: {
        lower: '관계·감정을 먼저 챙기는 만큼, 파트너가 원칙을 말할 때 차갑게 느낄 수 있어요. 기준도 함께 이야기해 보세요.',
        higher: '원칙과 성과를 앞세우다 보면 따뜻한 피드백이 줄 수 있어요. 결과 뒤의 ‘수고했어요’ 한마디를 챙겨보세요.'
      }
    },
    {
      key: 'flex', low: '유연', high: '체계', lowDesc: '현장 임기응변', highDesc: '매뉴얼·정산 준수',
      match: '현장에서의 순발력과 절차를 지키는 감각이 비슷해요.',
      shortMatch: '현장 순발력과 절차 감각이 비슷해요',
      gap: {
        lower: '면접자가 대표님보다 현장에서 유연하게 움직이는 편이에요. 행정·정산 마감만은 확실히 잡아주면 좋아요.',
        higher: '면접자가 대표님보다 매뉴얼과 절차를 중시해요. 돌발 상황에서 즉시 판단해도 되는 범위를 알려주세요.'
      },
      comm: {
        lower: '현장에서 바꾼 내용은 그날 중 한 줄 메모로 남기는 약속을 정해보세요.',
        higher: '돌발 상황 대응은 ‘이럴 땐 이렇게’ 예시를 몇 개 함께 정해두면 좋아요.'
      },
      follow: {
        lower: '행사 중 예정에 없던 상황이 생기면, 어디까지 즉시 판단하시나요?',
        higher: '예비 계획과 달리 일이 풀렸을 때 얼마나 빨리 방향을 바꿀 수 있나요?'
      },
      gapShort: { lower: '정산 마감만은 확실히 잡아요', higher: '즉시 판단 범위를 알려줘요' },
      caution: {
        lower: '현장에서 유연하게 움직이지만, 파트너는 매뉴얼이 없으면 불안할 수 있어요. 최소한의 행정·정산 루틴은 함께 정해두세요.',
        higher: '절차를 중시하는 만큼 돌발 상황에서 답답할 수 있어요. 즉시 판단해도 되는 범위를 정해두면 좋아요.'
      }
    },
    {
      key: 'vision', low: '확장', high: '실무', lowDesc: '새 기획·아이디어', highDesc: '안정적 반복 운영',
      match: '새로운 기획과 안정적인 반복 운영 사이의 선호가 비슷해요.',
      shortMatch: '새 기획과 반복 운영의 선호가 비슷해요',
      gap: {
        lower: '면접자가 대표님보다 새 기획·아이디어를 좋아하는 편이에요. 반복 운영의 루틴을 맡길 구간을 정해두면 좋아요.',
        higher: '면접자가 대표님보다 안정적 반복 운영을 선호해요. 새 기획은 함께 브레인스토밍하는 시간을 따로 두면 좋아요.'
      },
      comm: {
        lower: '새 아이디어는 ‘이번 달 몇 개까지’처럼 실험의 양을 정해 제안하게 해보세요.',
        higher: '반복 업무 개선안도 ‘기획’으로 들어줄 수 있게 월 1회 제안 시간을 만들어 보세요.'
      },
      follow: {
        lower: '해보고 싶은 새 프로그램 아이디어를 하나만 말씀해 주세요. 어떻게 시작하시겠어요?',
        higher: '반복되는 프로그램에서 ‘같은 결과’를 지키는 본인만의 루틴이 있나요?'
      },
      gapShort: { lower: '반복 운영 루틴을 나눠요', higher: '월 1회 새 제안 시간을 둬요' },
      caution: {
        lower: '새 아이디어가 많아지는 만큼, 반복 업무가 뒤로 밀릴 수 있어요. 운영 루틴을 맡을 파트너와 시간표를 정해보세요.',
        higher: '안정적 운영을 중시하는 만큼, 새로운 시도를 제안하는 파트너에게 ‘판을 좁혀보자’는 반응이 될 수 있어요. 한 달에 한 번은 새 제안을 열어두세요.'
      }
    }
  ];

  /* ════════════════════════════════════════════
     2. 리더십 아키타입 (5축 × 2극)
     ════════════════════════════════════════════ */
  const ARCH = {
    '0-low':  { title: '스피드 추진형',  sub: '기회를 잡는 결단 리더',            desc: '결정이 빠르고, 기회가 보이면 먼저 움직여 판을 여는 추진력이 있어요.' },
    '0-high': { title: '완성도 장인형',  sub: '마감까지 지키는 품질 리더',          desc: '마감과 품질에 진심이라, 맡은 일은 끝까지 매듭짓는 사람이에요.' },
    '1-low':  { title: '자율 신뢰형',    sub: '맡기고 기다리는 단독 추진 리더',      desc: '세부 지시를 기다리기보다 맡은 일을 스스로 판단해 굴러가게 만드는 편이에요.' },
    '1-high': { title: '투명 공유형',    sub: '함께 확인하는 동행 리더',            desc: '혼자 안고 가기보다 진행 상황을 나눠 함께 확인하는 것이 편해요.' },
    '2-low':  { title: '온기 배려형',    sub: '사람을 먼저 보는 관계 리더',          desc: '사람의 마음과 관계를 먼저 살피며, 함께 오래 가는 팀을 만드는 편이에요.' },
    '2-high': { title: '원칙 기준형',    sub: '선을 분명히 하는 기준 리더',          desc: '약속과 기준이 분명해야 마음이 놓이고, 원칙대로 팀을 세우는 편이에요.' },
    '3-low':  { title: '현장 순발형',    sub: '그때그때 빛나는 임기응변 리더',        desc: '현장의 변수 앞에서 굳지 않고, 그때그때 최선의 길을 찾는 순발력이 있어요.' },
    '3-high': { title: '매뉴얼 빌더형',  sub: '반복을 이기는 체계 리더',            desc: '매뉴얼과 정산, 절차를 챙겨야 마음이 편하며, 반복을 안정적으로 굴려요.' },
    '4-low':  { title: '확장 기획형',    sub: '새로운 판을 여는 비전 크리에이터',      desc: '새로운 기획과 아이디어에서 에너지를 얻고, 판을 넓히는 데 강해요.' },
    '4-high': { title: '실무 안정형',    sub: '빈틈없이 굴러가는 운영 마스터',        desc: '반복 운영을 빈틈없이 굴러가게 만드는 데서 진짜 실력을 발휘해요.' }
  };

  /* ════════════════════════════════════════════
     3. 1단계 — 전정화 대표님 성향 진단 20문항
     (축마다 4문항 × 5축 = 20문항 · 면접 질문 20개와 축별 1:1 대응)
     ════════════════════════════════════════════ */
  const CEO_QS = [
    /* ── 축 0 · 속도 ↔ 완성도 (질문 01–04) ── */
    { id: 'C01', axis: 0,
      q: '학교 담당자에게서 ‘행사 3일 전, 프로그램을 바꿔 달라’는 연락이 왔어요. 먼저 어떻게 하시나요?',
      intent: '변경 상황에서 속도와 완성도 중 어디에 무게를 두는지 봅니다.',
      opts: [
        { t: '바로 수정안을 만들어 오늘 안에 확정한다', v: 12 },
        { t: '핵심만 바꿔 빠르게 초안을 보내고, 세부는 현장에서 맞춘다', v: 38 },
        { t: '담당자와 우선순위를 확인한 뒤 가능한 범위에서 조정한다', v: 64 },
        { t: '강사·자료·동선까지 전부 재점검한 뒤 일정을 조율해 확정한다', v: 90 }
      ] },
    { id: 'C02', axis: 0,
      q: '캠프 자료 제작 마감이 하루 앞으로 다가왔는데, 아직 다듬을 부분이 보여요.',
      intent: '마감 직전 자료 품질과 일정 중 무엇을 지키는지 봅니다.',
      opts: [
        { t: '일단 전체 흐름이 돌아가면 배포하고, 현장에서 보완한다', v: 14 },
        { t: '핵심 페이지만 고치고 바로 배포한다', v: 40 },
        { t: '꼭 필요한 부분만 점검해 밤새 마감한다', v: 66 },
        { t: '완성도를 위해 일정을 하루 조율해 마무리한다', v: 90 }
      ] },
    { id: 'C03', axis: 0,
      q: '기관 연수 견적 요청이 왔어요. 견적서를 언제 보내는 편인가요?',
      intent: '견적 회신의 속도와 꼼꼼함 사이의 균형을 봅니다.',
      opts: [
        { t: '필요한 내용만 빠르게 정리해 당일 회신한다', v: 14 },
        { t: '기본 양식으로 1~2일 안에 보낸다', v: 40 },
        { t: '강사·자료·운영비를 꼼꼼히 계산해 2~3일 안에 보낸다', v: 66 },
        { t: '단가·프로그램·산출근거를 모두 검토해 실수 없는 견적을 보낸다', v: 90 }
      ] },
    { id: 'C04', axis: 0,
      q: '기관에서 ‘다음 주까지면 좋겠다’며 강의 일정을 급하게 잡아 달라고 연락이 왔어요. 준비할 시간이 빠듯해요.',
      intent: '급한 섭외 앞에서 속도로 밀어붙이는지, 완성도를 위해 조율하는지 봅니다.',
      opts: [
        { t: '거칠어도 일단 일정을 잡고, 강의안은 바로바로 채운다', v: 12 },
        { t: '시간대를 먼저 정하고, 핵심 구성부터 빠르게 짠다', v: 38 },
        { t: '자료와 준비 순서를 정리해, 무리 없는 범위에서 수락한다', v: 64 },
        { t: '강사·자료·현장 답사까지 가능한지 확인한 뒤 일정을 확정한다', v: 90 }
      ] },

    /* ── 축 1 · 자율 ↔ 공유 (질문 05–08) ── */
    { id: 'C05', axis: 1,
      q: '행사 운영 중, 예산 범위 안에서 지출 항목을 바꿔야 할 상황이 생겼어요.',
      intent: '예산 변동 같은 판단 상황에서 자율과 공유의 비중을 봅니다.',
      opts: [
        { t: '내가 판단해서 바로 처리하고 결과만 공유한다', v: 12 },
        { t: '처리하고 나중에 정산하면서 함께 공유한다', v: 38 },
        { t: '근거를 남기고, 가능하면 중간에 공유한다', v: 64 },
        { t: '결정 전에 함께 상의하고 승인 체계대로 진행한다', v: 90 }
      ] },
    { id: 'C06', axis: 1,
      q: '업무가 바빠서 혼자 빠르게 처리하는 게 편할 때가 있어요. 진행 상황 공유는 어떻게 하시나요?',
      intent: '바쁠 때 진행 상황을 얼마나 자주 나누는지 봅니다.',
      opts: [
        { t: '결과가 나오면 한 번에 공유하는 편', v: 12 },
        { t: '주요 단계가 끝날 때마다 짧게 공유', v: 38 },
        { t: '중요한 분기점에서는 함께 상의', v: 64 },
        { t: '진행 상황을 수시로 공유하고 함께 결정', v: 90 }
      ] },
    { id: 'C07', axis: 1,
      q: '행사 전날, 섭외한 강사 한 분이 개인 사정으로 어렵다고 연락이 왔어요. 대체 강사를 구해야 해요.',
      intent: '돌발 섭외 상황에서 혼자 결정하는지, 함께 확인하는지 봅니다.',
      opts: [
        { t: '내가 바로 대체 강사를 구해서 정하고, 결정된 사실만 공유한다', v: 12 },
        { t: '섭외를 진행하고, 확정되면 팀에 알린다', v: 38 },
        { t: '후보와 조건을 정리한 뒤 팀장·담당자와 상의한다', v: 64 },
        { t: '강사료·일정·기관 조건을 함께 확인한 뒤 정한다', v: 90 }
      ] },
    { id: 'C08', axis: 1,
      q: '새 강의 프로그램의 제목과 소개 문구를 정해야 해요.',
      intent: '기획 문구를 정할 때 혼자 정하는지, 의견을 모아 함께 정하는지 봅니다.',
      opts: [
        { t: '내 머릿속에서 정하고 바로 기관에 보낸다', v: 12 },
        { t: '내 초안을 만들고, 한두 사람에게 의견만 묻는다', v: 38 },
        { t: '팀 회의에서 초안을 함께 다듬는다', v: 64 },
        { t: '강사·담당자·기관의 의견을 모아 함께 정한다', v: 90 }
      ] },

    /* ── 축 2 · 온기 ↔ 기준 (질문 09–12) ── */
    { id: 'C09', axis: 2,
      q: '담당자가 행사 후 ‘강의 시간이 짧았다’는 피드백을 보내왔어요.',
      intent: '피드백을 받았을 때 관계와 기준 중 무엇을 앞세우는지 봅니다.',
      opts: [
        { t: '우선 공감하고, 다음에 보완하자고 다정하게 말씀드린다', v: 12 },
        { t: '감사 인사를 전하고, 시간 운영은 함께 맞춰보자고 한다', v: 38 },
        { t: '피드백을 수용하되, 운영 기준에 맞춰 개선안을 제시한다', v: 64 },
        { t: '사실관계를 정리해 원인과 재발 방지 기준을 명확히 회신한다', v: 90 }
      ] },
    { id: 'C10', axis: 2,
      q: '기관에서 ‘예산이 조금 줄었다’며 단가를 낮춰 달라고 해요.',
      intent: '단가·예산 조율 요청에서 관계와 원칙의 균형을 봅니다.',
      opts: [
        { t: '관계를 생각해 가능한 선에서 맞춰준다', v: 12 },
        { t: '일단 들어주고, 우리 사정을 설명하며 조율한다', v: 38 },
        { t: '원가를 계산해 가능한 범위와 조건을 분명히 안내한다', v: 64 },
        { t: '계약 기준과 원칙을 근거로 정중하되 단호하게 설명한다', v: 90 }
      ] },
    { id: 'C11', axis: 2,
      q: '행사 후 팀 안에서 ‘한 사람이 일을 너무 많이 맡았다’는 이야기가 나왔어요.',
      intent: '팀 내 업무 분담 이야기에서 배려와 기준 중 무엇을 앞세우는지 봅니다.',
      opts: [
        { t: '먼저 서운한 마음을 달래고, 함께 나눠 하자고 한다', v: 14 },
        { t: '서로의 사정을 들어보며 부드럽게 조율한다', v: 40 },
        { t: '업무 분장을 기준으로 정리해 다시 나눈다', v: 66 },
        { t: '역할과 기준을 명확히 정하고 분장표를 확정한다', v: 90 }
      ] },
    { id: 'C12', axis: 2,
      q: '함께 오래 일해 온 강사가 최근 지각과 준비 소홀로 행사 운영을 어렵게 했어요.',
      intent: '강사의 반복된 약속 위반 앞에서 관계와 기준 중 무엇을 앞세우는지 봅니다.',
      opts: [
        { t: '힘든 사정이 있나 먼저 물어보고, 따뜻하게 다독인다', v: 12 },
        { t: '이야기를 들어보고, 부드럽게 개선을 부탁한다', v: 38 },
        { t: '사실을 짚어 주고, 다음 행사 전에 확인할 기준을 함께 정한다', v: 64 },
        { t: '약속된 기준을 분명히 알리고, 반복되면 배정을 조정한다', v: 90 }
      ] },

    /* ── 축 3 · 유연 ↔ 체계 (질문 13–16) ── */
    { id: 'C13', axis: 3,
      q: '행사 전날, 운영 인력 한 명이 갑자기 못 나오게 됐어요.',
      intent: '인력 공백 앞에서 현장 대응과 절차 중 어디에 기대는지 봅니다.',
      opts: [
        { t: '현장에서 역할을 바꿔 그때그때 메운다', v: 12 },
        { t: '당장 가능한 대안부터 찾아 유연하게 조정한다', v: 38 },
        { t: '미리 정리해 둔 대체 인력·운영표를 확인한다', v: 64 },
        { t: '비상 절차와 대체 인력 기준에 따라 정해진 순서로 해결한다', v: 90 }
      ] },
    { id: 'C14', axis: 3,
      q: '행사 후 정산 서류가 마감일보다 일찍 필요해졌어요. 영수증이 몇 장 빠졌어요.',
      intent: '정산 서류가 급할 때 즉시 처리와 체크리스트 중 어디에 기대는지 봅니다.',
      opts: [
        { t: '우선 기억나는 대로 정리하고, 빠진 건 나중에 보충한다', v: 14 },
        { t: '담당자에게 사정을 말하고 보충 일정을 협의한다', v: 40 },
        { t: '증빙 가능한 항목부터 정리해, 빠진 것은 당일 채운다', v: 66 },
        { t: '모든 영수증·증빙을 체크리스트로 확인한 뒤 제출한다', v: 90 }
      ] },
    { id: 'C15', axis: 3,
      q: '행사장에 도착했더니 준비한 교재가 절반만 도착했어요. 시작까지 30분 남았습니다.',
      intent: '현장 변수 앞에서 즉석 대응과 매뉴얼 중 어디에 기대는지 봅니다.',
      opts: [
        { t: '지금 있는 자료로 활동을 바꿔서 바로 시작한다', v: 12 },
        { t: '참석자 수에 맞춰 나누고, 부족한 활동은 현장에서 바꾼다', v: 38 },
        { t: '미리 준비해 둔 예비 자료를 확인해 빠진 순서를 채운다', v: 64 },
        { t: '운영 매뉴얼의 비상 절차대로 정해진 순서로 대응한다', v: 90 }
      ] },
    { id: 'C16', axis: 3,
      q: '새 프로그램을 처음 맡은 보조 강사가 ‘제 방식대로 해도 될까요?’ 하고 묻습니다.',
      intent: '처음 맡은 강사를 얼마나 자율에 맡기고, 어디까지 표준으로 묶는지 봅니다.',
      opts: [
        { t: '하고 싶은 대로 해 보라고 맡기고, 끝나고 함께 돌아본다', v: 12 },
        { t: '큰 틀만 알려주고, 세부는 그분이 정하게 둔다', v: 38 },
        { t: '기본 진행표를 주고, 필요한 부분만 함께 확인한다', v: 64 },
        { t: '표준 진행안과 매뉴얼을 함께 익힌 뒤에 투입한다', v: 90 }
      ] },

    /* ── 축 4 · 확장 ↔ 실무 (질문 17–20) ── */
    { id: 'C17', axis: 4,
      q: '다음 분기 기관 연수 제안서를 준비할 시기가 됐어요. 어디에 먼저 시간을 쓰시나요?',
      intent: '제안서 준비에서 새 기획과 실무 검증 중 어디에 시간을 쓰는지 봅니다.',
      opts: [
        { t: '새로운 프로그램 주제와 아이디어를 먼저 구상한다', v: 12 },
        { t: '기존 프로그램에 새로운 체험 요소를 더해 본다', v: 38 },
        { t: '잘 된 기존 프로그램을 다듬어 안정적으로 준비한다', v: 64 },
        { t: '지난 연수 운영 데이터와 정산·행정 요건을 먼저 점검한다', v: 90 }
      ] },
    { id: 'C18', axis: 4,
      q: '1년에 여러 번 반복되는 학교 교육 프로그램이 늘어났어요. 개선 방향은?',
      intent: '반복 프로그램을 확장할지, 안정 운영으로 갈지 봅니다.',
      opts: [
        { t: '매번 새로운 활동을 넣어 아이디어를 확장한다', v: 14 },
        { t: '반복 프로그램에 신선한 변주를 더한다', v: 40 },
        { t: '운영 안정성을 높이는 데 집중한다', v: 66 },
        { t: '매뉴얼·진행표를 정리해 누가 해도 똑같이 돌아가게 한다', v: 90 }
      ] },
    { id: 'C19', axis: 4,
      q: '기관에서 ‘지금까지 없던 1박 2일 경제캠프를 함께 만들자’고 제안해 왔어요.',
      intent: '새로운 형식의 제안 앞에서 확장 기획과 실무 검토 중 어디로 먼저 움직이는지 봅니다.',
      opts: [
        { t: '새로운 형식이니 해 보고 싶고, 기획안부터 떠오른다', v: 12 },
        { t: '기존 프로그램을 응용해 새 형식으로 넓혀 본다', v: 38 },
        { t: '수요와 운영 부담을 계산해, 가능한 범위부터 검토한다', v: 64 },
        { t: '인력·예산·현장 동선을 먼저 따져 지금 할 수 있는지 본다', v: 90 }
      ] },
    { id: 'C20', axis: 4,
      q: '한 해 동안 새로 시작한 프로그램과 반복 운영 프로그램이 섞여 있어요. 내년 시간표를 어떻게 짜시나요?',
      intent: '새 기획과 반복 운영 사이에서 내년 판을 어떻게 설계하는지 봅니다.',
      opts: [
        { t: '새 아이디어를 더해 내년에는 새로운 프로그램을 늘린다', v: 12 },
        { t: '반응 좋은 프로그램에 새 요소를 더해 폭을 넓힌다', v: 38 },
        { t: '잘 돌아가는 프로그램 중심으로 안정적으로 편성한다', v: 64 },
        { t: '운영 인원·일정·정산을 기준으로 빈틈없는 연간 계획표를 짠다', v: 90 }
      ] }
  ];

  /* ════════════════════════════════════════════
     4. 2단계 — 면접 질문 20개 (5축 × 4문항)
     ════════════════════════════════════════════ */
  const CAND_QS = [
    /* ── 축 0 · 속도 ↔ 완성도 (질문 01–04) ── */
    { id: 'Q01', axis: 0,
      q: '행사 3일 전, 학교 담당자가 ‘프로그램 순서를 바꿔 달라’고 연락했어요. 가장 먼저 어떻게 하시나요?',
      intent: '일정이 흔들릴 때 속도 쪽으로 움직이는지, 완성도 쪽으로 움직이는지 봅니다.',
      opts: [
        { t: '바로 수정안을 만들어 오늘 안에 확정합니다.', v: 12 },
        { t: '핵심만 바꿔 빠르게 초안을 보내고, 세부는 현장에서 맞춥니다.', v: 38 },
        { t: '우선순위를 확인하고 가능한 범위에서 꼼꼼히 조정합니다.', v: 64 },
        { t: '강사·자료·동선까지 전부 재점검한 뒤 일정을 협의해 확정합니다.', v: 90 }
      ] },
    { id: 'Q02', axis: 0,
      q: '캠프 자료 마감이 내일인데, 아직 다듬고 싶은 부분이 남아 있어요.',
      intent: '마감이 임박했을 때 품질과 일정 중 무엇을 먼저 지키는지 봅니다.',
      opts: [
        { t: '전체 흐름이 돌아가면 일단 배포하고 현장에서 보완합니다.', v: 12 },
        { t: '핵심 페이지만 고치고 바로 배포합니다.', v: 38 },
        { t: '정말 필요한 부분만 점검하고 밤새 마감합니다.', v: 64 },
        { t: '일정을 하루 조율해서라도 완성도를 지킵니다.', v: 90 }
      ] },
    { id: 'Q03', axis: 0,
      q: '기관에서 견적 요청이 왔어요. 견적서를 언제 보내는 편인가요?',
      intent: '견적 회신의 속도와 꼼꼼함 사이에서 어디에 무게를 두는지 봅니다.',
      opts: [
        { t: '단가·프로그램·산출근거를 모두 검토해 실수 없는 견적을 보냅니다.', v: 90 },
        { t: '강사·자료·운영비를 꼼꼼히 계산해 2~3일 안에 보냅니다.', v: 64 },
        { t: '기본 양식으로 1~2일 안에 보냅니다.', v: 38 },
        { t: '필요한 내용만 빠르게 정리해 당일 회신합니다.', v: 12 }
      ] },
    { id: 'Q04', axis: 0,
      q: '행사 시작 10분 전, 준비 중에 사소한 실수를 발견했어요.',
      intent: '시작 직전 돌발 변수 앞에서 빠른 진행과 전체 점검 중 어떤 선택을 하는지 봅니다.',
      opts: [
        { t: '바로 진행하고, 현장에서 자연스럽게 보완합니다.', v: 12 },
        { t: '핵심만 빠르게 고치고 시작합니다.', v: 38 },
        { t: '1~2분 늦추더라도 눈에 띄는 부분은 정리합니다.', v: 64 },
        { t: '시작이 조금 늦어지더라도 전체를 점검하고 시작합니다.', v: 90 }
      ] },

    /* ── 축 1 · 자율 ↔ 공유 (질문 05–08) ── */
    { id: 'Q05', axis: 1,
      q: '행사 운영 중, 예산 범위 안에서 지출 항목을 바꿔야 할 상황이 생겼어요.',
      intent: '예산 변동 상황에서 혼자 판단하는지, 함께 확인하는지 봅니다.',
      opts: [
        { t: '내가 판단해 바로 처리하고 결과만 공유합니다.', v: 12 },
        { t: '처리한 뒤 정산하면서 함께 공유합니다.', v: 38 },
        { t: '근거를 남기고 가능하면 중간에 공유합니다.', v: 64 },
        { t: '결정 전에 함께 상의하고 승인 체계대로 진행합니다.', v: 90 }
      ] },
    { id: 'Q06', axis: 1,
      q: '업무가 몰려서 혼자 빠르게 처리하는 게 편한 상황이에요. 진행 공유는 어떻게 하시나요?',
      intent: '바쁠수록 공유 시점을 어떻게 잡는지 봅니다.',
      opts: [
        { t: '결과가 나오면 한 번에 공유합니다.', v: 12 },
        { t: '주요 단계가 끝날 때마다 짧게 공유합니다.', v: 38 },
        { t: '중요한 분기점에서는 함께 상의합니다.', v: 64 },
        { t: '진행 상황을 수시로 공유하며 함께 결정합니다.', v: 90 }
      ] },
    { id: 'Q07', axis: 1,
      q: '대표님이 오늘은 자리에 없어요. 급한 업무가 하나 들어왔습니다.',
      intent: '대표님이 부재할 때 의사결정과 보고의 경계를 어디에 두는지 봅니다.',
      opts: [
        { t: '내 판단으로 처리하고 보고서에 기록해 둡니다.', v: 12 },
        { t: '처리하되, 메모를 남겨 나중에 알립니다.', v: 38 },
        { t: '가능한 선에서 처리하고, 결정이 필요한 부분만 연락드립니다.', v: 64 },
        { t: '바로 연락해 확인을 받고 진행합니다.', v: 90 }
      ] },
    { id: 'Q08', axis: 1,
      q: '새 행사 기획안 두 개를 받아, 하나를 골라야 해요.',
      intent: '선택의 순간에 자율적으로 결정하는지, 함께 의논하는지 봅니다.',
      opts: [
        { t: '내 기준으로 빨리 골라 진행합니다.', v: 12 },
        { t: '내 추천안을 정해 공유합니다.', v: 38 },
        { t: '장단점을 정리해 함께 고릅니다.', v: 64 },
        { t: '선택 기준과 의견을 충분히 나눈 뒤 함께 결정합니다.', v: 90 }
      ] },

    /* ── 축 2 · 온기 ↔ 기준 (질문 09–12) ── */
    { id: 'Q09', axis: 2,
      q: '행사 후 담당자가 ‘강의 시간이 짧았다’는 피드백을 보내왔어요.',
      intent: '피드백을 받았을 때 관계를 먼저 챙기는지, 기준과 개선안을 먼저 말하는지 봅니다.',
      opts: [
        { t: '우선 공감하고, 다음에 보완하자고 다정하게 말씀드립니다.', v: 12 },
        { t: '감사 인사를 전하고, 시간 운영은 함께 맞춰보자고 제안합니다.', v: 38 },
        { t: '피드백을 수용하되, 운영 기준에 맞춰 개선안을 제시합니다.', v: 64 },
        { t: '사실관계를 정리해 원인과 재발 방지 기준을 명확히 회신합니다.', v: 90 }
      ] },
    { id: 'Q10', axis: 2,
      q: '같은 팀 사람이 업무 실수를 했는데, 일정에 차질이 생겼어요.',
      intent: '팀원 실수 앞에서 배려와 기준 중 무엇을 앞세우는지 봅니다.',
      opts: [
        { t: '먼저 괜찮다고 다독이고 함께 수습합니다.', v: 12 },
        { t: '수습을 우선하고, 나중에 부드럽게 이야기합니다.', v: 38 },
        { t: '일정 차질을 먼저 해결하고, 원인은 차분히 짚습니다.', v: 64 },
        { t: '역할과 기준을 분명히 정하고 재발 방지 규칙을 세웁니다.', v: 90 }
      ] },
    { id: 'Q11', axis: 2,
      q: '행사 후 의견이 갈려 팀 분위기가 다소 냉각됐어요.',
      intent: '의견 충돌 상황에서 관계 회복과 원칙적 결론 중 어디로 가는지 봅니다.',
      opts: [
        { t: '서로의 입장을 충분히 듣고 관계 회복부터 챙깁니다.', v: 12 },
        { t: '이야기를 들어주며 부드럽게 분위기를 풀어갑니다.', v: 38 },
        { t: '핵심 쟁점을 정리해 기준대로 결론을 냅니다.', v: 64 },
        { t: '감정과 별개로 사실과 원칙을 확인해 결정합니다.', v: 90 }
      ] },
    { id: 'Q12', axis: 2,
      q: '기관 담당자가 계약 범위 밖의 준비를 추가로 부탁했어요.',
      intent: '무리한 요구 앞에서 관계와 계약 기준 사이의 균형을 봅니다.',
      opts: [
        { t: '관계를 생각해 가능한 선에서 맞춰줍니다.', v: 12 },
        { t: '일단 들어주고, 우리 사정을 설명하며 조율합니다.', v: 38 },
        { t: '계약 범위를 기준으로 가능한 것과 안 되는 것을 설명합니다.', v: 64 },
        { t: '원칙과 계약 기준을 근거로 정중하되 단호하게 안내합니다.', v: 90 }
      ] },

    /* ── 축 3 · 유연 ↔ 체계 (질문 13–16) ── */
    { id: 'Q13', axis: 3,
      q: '행사 전날, 운영 인력 한 명이 갑자기 못 나오게 됐어요.',
      intent: '인력 공백 상황에서 즉시 유연하게 메우는지, 정해진 절차를 따르는지 봅니다.',
      opts: [
        { t: '현장에서 역할을 바꿔 그때그때 메웁니다.', v: 12 },
        { t: '당장 가능한 대안부터 찾아 유연하게 조정합니다.', v: 38 },
        { t: '미리 정리해 둔 대체 인력·운영표를 확인합니다.', v: 64 },
        { t: '비상 절차와 대체 인력 기준에 따라 정해진 순서로 해결합니다.', v: 90 }
      ] },
    { id: 'Q14', axis: 3,
      q: '행사장에서 예정에 없던 돌발 상황(날씨·시설)이 생겼어요.',
      intent: '현장 돌발 상황에서 임기응변과 예비 매뉴얼 중 무엇을 먼저 찾는지 봅니다.',
      opts: [
        { t: '그 자리에서 즉시 판단해 프로그램을 바꿉니다.', v: 12 },
        { t: '상황에 맞게 순서를 유연하게 바꿉니다.', v: 38 },
        { t: '준비된 예비 플랜이 있으면 그에 맞춥니다.', v: 64 },
        { t: '사전 체크리스트와 예비 절차를 확인해 매뉴얼대로 대응합니다.', v: 90 }
      ] },
    { id: 'Q15', axis: 3,
      q: '행사 후 정산 서류 마감이 앞당겨졌고, 영수증이 몇 장 빠졌어요.',
      intent: '정산 서류가 급할 때 임기응변과 체크리스트 중 어느 쪽인지 봅니다.',
      opts: [
        { t: '기억나는 대로 정리하고, 빠진 건 나중에 보충합니다.', v: 12 },
        { t: '사정을 설명하고 보충 일정을 협의합니다.', v: 38 },
        { t: '증빙 가능한 것부터 정리해, 빠진 것은 당일 채웁니다.', v: 64 },
        { t: '체크리스트로 모든 영수증·증빙을 확인한 뒤 제출합니다.', v: 90 }
      ] },
    { id: 'Q16', axis: 3,
      q: '행사 종료 후 결과보고서를 내야 해요. 보통 어떻게 쓰시나요?',
      intent: '결과보고서를 얼마나 체계적으로, 미리 준비하는지 봅니다.',
      opts: [
        { t: '현장 분위기와 에피소드 중심으로 바로 정리합니다.', v: 12 },
        { t: '사진과 만족도 점수를 중심으로 정리합니다.', v: 38 },
        { t: '운영 기록과 참여 인원을 정리해 정해진 양식에 맞춥니다.', v: 64 },
        { t: '요청 전부터 증빙·사진·점수·정산을 체크리스트로 챙겨 둡니다.', v: 90 }
      ] },

    /* ── 축 4 · 확장 ↔ 실무 (질문 17–20) ── */
    { id: 'Q17', axis: 4,
      q: '다음 분기 연수 제안서를 준비할 때, 어디에 먼저 시간을 쓰시나요?',
      intent: '제안서 준비에서 새 아이디어와 검증된 운영 중 어디에 시간을 쓰는지 봅니다.',
      opts: [
        { t: '새로운 프로그램 주제와 아이디어를 먼저 구상합니다.', v: 12 },
        { t: '기존 프로그램에 새로운 체험 요소를 더해 봅니다.', v: 38 },
        { t: '잘 된 기존 프로그램을 다듬어 안정적으로 준비합니다.', v: 64 },
        { t: '지난 운영 데이터와 행정·정산 요건을 먼저 점검합니다.', v: 90 }
      ] },
    { id: 'Q18', axis: 4,
      q: '1년에 여러 번 반복되는 학교 교육 프로그램이 늘어나고 있어요.',
      intent: '반복 프로그램 앞에서 확장과 안정 운영 중 어떤 방향을 택하는지 봅니다.',
      opts: [
        { t: '매번 새로운 활동을 넣어 계속 확장합니다.', v: 12 },
        { t: '반복 프로그램에도 신선한 변주를 더합니다.', v: 38 },
        { t: '운영 안정성을 높이는 데 집중합니다.', v: 64 },
        { t: '매뉴얼·진행표를 정리해 누가 해도 똑같이 돌아가게 합니다.', v: 90 }
      ] },
    { id: 'Q19', axis: 4,
      q: '갑자기 3주 정도의 빈 시간이 생겼어요. 무엇을 하시겠어요?',
      intent: '빈 시간이 생겼을 때 새 기획과 밀린 실무 중 무엇을 먼저 하는지 봅니다.',
      opts: [
        { t: '지금까지 없던 새 프로그램 아이디어를 구체화합니다.', v: 12 },
        { t: '관심 있던 새 교육 트렌드를 조사해 접목해 봅니다.', v: 38 },
        { t: '밀린 운영 자료와 기존 프로그램을 정리합니다.', v: 64 },
        { t: '정산·서류·자산처럼 미뤄 둔 실무를 끝냅니다.', v: 90 }
      ] },
    { id: 'Q20', axis: 4,
      q: '예산이 조금 줄었어요. 가장 먼저 어디를 조정하시겠어요?',
      intent: '예산이 줄었을 때 새 기획으로 돌파하는지, 실무 조정으로 버티는지 봅니다.',
      opts: [
        { t: '아이디어를 더해 적은 예산으로 새롭게 기획합니다.', v: 12 },
        { t: '프로그램 구성은 살리고 새 콘텐츠로 전환합니다.', v: 38 },
        { t: '기존 프로그램 중 반응 좋은 것에 집중합니다.', v: 64 },
        { t: '운영 인원·물품·단가를 다시 계산해 계획대로 진행합니다.', v: 90 }
      ] }
  ];

  const AXIS_QNUMS = AXES.map((_, i) => CAND_QS.filter(q => q.axis === i).map(q => q.id));

  /* ════════════════════════════════════════════
     5. 유틸리티
     ════════════════════════════════════════════ */
  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.prototype.slice.call((root || document).querySelectorAll(s));
  const view = $('#view');
  const toastEl = $('#toast');

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function qNum(id) { return String(id || '').replace(/[^0-9]/g, ''); }
  function qLabel(id) { return '질문 ' + qNum(id); }
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtDate(s) { return String(s || todayISO()).replace(/-/g, '.'); }

  let toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
  }
  function live(msg) { const el = $('#live'); if (el) el.textContent = msg; }

  function b64url(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function unb64url(s) {
    let t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    return decodeURIComponent(escape(atob(t)));
  }
  function simpleHash(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function copyText(text, okMsg) {
    if (!text) { toast('복사할 내용이 없어요.'); return; }
    const done = () => toast(okMsg || '복사했어요.');
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); ta.remove();
        if (ok) done(); else toast('복사가 안 됐어요. 직접 선택해서 복사해 주세요.');
      } catch (e) { toast('복사가 안 됐어요. 직접 선택해서 복사해 주세요.'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else fallback();
  }

  /* ════════════════════════════════════════════
     6. 코드 변환 · 저장
     ════════════════════════════════════════════ */
  const LS_CEO = 'gyeongje_fit_ceo_v1';
  const LS_BOARD = 'gyeongje_fit_board_v1';

  function encodeCeo(profile, withDate) {
    const o = { v: 1, t: 'c', a: profile.a.map(v => Math.round(Number(v))) };
    if (withDate && profile.d) o.d = profile.d;
    return b64url(JSON.stringify(o));
  }
  function encodeResult(r) {
    return b64url(JSON.stringify({ v: 1, t: 'r', n: r.n, m: r.m || '', q: r.q, d: r.d || todayISO() }));
  }
  function decodeCeoAny(raw) {
    let s = String(raw || '').trim();
    if (!s) return null;
    if (s.indexOf('ceo=') >= 0) s = s.split('ceo=')[1].split('&')[0].split('#')[0];
    s = s.replace(/\s+/g, '');
    try {
      const obj = JSON.parse(unb64url(s));
      if (!obj || obj.t !== 'c' || !Array.isArray(obj.a) || obj.a.length !== 5) return null;
      const a = obj.a.map(v => Number(v));
      if (a.some(v => !isFinite(v))) return null;
      return {
        a: a.map(v => Math.max(0, Math.min(100, Math.round(v)))),
        d: (typeof obj.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.d)) ? obj.d : todayISO()
      };
    } catch (e) { return null; }
  }
  function parseResultCode(raw) {
    const clean = String(raw || '').replace(/\s+/g, '');
    if (!clean) return null;
    try {
      const obj = JSON.parse(unb64url(clean));
      if (!obj || obj.t !== 'r' || !Array.isArray(obj.q) || obj.q.length !== 20) return null;
      const q = obj.q.map(v => Number(v));
      if (q.some(v => !Number.isInteger(v) || v < 0 || v > 3)) return null;
      const n = String(obj.n || '').trim().slice(0, 30) || '이름 없는 면접자';
      const m = String(obj.m || '').trim().slice(0, 120);
      const d = (typeof obj.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.d)) ? obj.d : todayISO();
      return { v: 1, t: 'r', n: n, m: m, q: q, d: d, code: clean };
    } catch (e) { return null; }
  }

  function loadJSON(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode — memory only */ }
  }
  function saveCeo() { if (state.ceo) saveJSON(LS_CEO, state.ceo); }
  function saveBoard() { saveJSON(LS_BOARD, state.board); }

  /* ════════════════════════════════════════════
     7. 점수 계산 · 리포트
     ════════════════════════════════════════════ */
  function calcAxes(qs, answers) {
    const buckets = [[], [], [], [], []];
    qs.forEach((q, i) => {
      const idx = answers[i];
      if (idx == null || !q.opts[idx]) return;
      buckets[q.axis].push(q.opts[idx].v);
    });
    return buckets.map(b => b.length ? Math.round(b.reduce((s, v) => s + v, 0) / b.length) : 50);
  }
  function poleWord(i, v) {
    if (v <= 44) return AXES[i].low;
    if (v >= 56) return AXES[i].high;
    return '균형';
  }
  function archFor(a) {
    let dom = 0, best = -1;
    a.forEach((v, i) => { const d = Math.abs(v - 50); if (d > best) { best = d; dom = i; } });
    const dir = a[dom] >= 50 ? 'high' : 'low';
    let sec = dom === 0 ? 1 : 0, sbest = -1;
    a.forEach((v, i) => { if (i === dom) return; const d = Math.abs(v - 50); if (d > sbest) { sbest = d; sec = i; } });
    const secDir = a[sec] >= 50 ? 'high' : 'low';
    return Object.assign({ dom: dom, dir: dir, sec: sec, secDir: secDir, secWord: poleWord(sec, a[sec]) }, ARCH[dom + '-' + dir]);
  }
  function badgeFor(score) {
    if (score >= 85) return { cls: 'forest', label: '환상의 파트너', desc: '일하는 결이 대단히 비슷해요. 길게 설명하지 않아도 통하는 부분이 많은 조합이에요.' };
    if (score >= 72) return { cls: 'forest', label: '안정형 시너지', desc: '큰 방향이 잘 맞아요. 작은 차이만 미리 조율하면 오래 함께 가는 팀이 됩니다.' };
    if (score >= 58) return { cls: 'brass', label: '상호 보완형', desc: '서로 다른 강점으로 빈틈을 채워줄 수 있어요. 맡을 역할을 미리 나누면 더 좋아요.' };
    return { cls: 'terra', label: '사전 조율 필요', desc: '일하는 결이 꽤 다르게 나타났어요. 초반에 약속과 소통 방식을 구체적으로 정하면 훨씬 편해집니다.' };
  }
  function scoreOf(ceoA, candA) {
    const total = ceoA.reduce((s, c, i) => s + (100 - Math.abs(c - candA[i])), 0);
    return Math.round(total / 5);
  }
  function partnerFit(a) {
    const arch = archFor(a);
    const order = [0, 1, 2, 3, 4].sort((i, j) => Math.abs(a[j] - 50) - Math.abs(a[i] - 50));
    const top2 = order.slice(0, 2);
    const dots = top2.map(i => '‘' + (a[i] >= 50 ? AXES[i].highDesc : AXES[i].lowDesc) + '’').join(' · ');
    const oppDir = arch.dir === 'low' ? 'higher' : 'lower';
    const oppWord = arch.dir === 'low' ? AXES[arch.dom].highDesc : AXES[arch.dom].lowDesc;
    const fu = AXES[arch.dom].follow[oppDir];
    return [
      '<b>결이 닮은 파트너</b> — ' + dots + ' 쪽 감각이 자연스러운 분이면 호흡이 잘 맞아요.',
      '<b>빈틈을 채워줄 파트너</b> — 대표님이 덜 신경 쓰는 <b>' + oppWord + '</b> 쪽 감각이 있는 분이면 균형이 잡혀요.',
      '<b>면접에서 확인할 질문</b> — “' + esc(fu) + '”'
    ];
  }
  function cautions(a) {
    const order = [0, 1, 2, 3, 4].sort((i, j) => Math.abs(a[j] - 50) - Math.abs(a[i] - 50));
    return order.slice(0, 2).map(i => AXES[i].caution[a[i] >= 50 ? 'higher' : 'lower']);
  }
  function buildReport(ceoA, item) {
    const candA = (item.a && item.a.length === 5) ? item.a : calcAxes(CAND_QS, item.q);
    const diffs = ceoA.map((c, i) => Math.abs(c - candA[i]));
    const score = Math.round(diffs.reduce((s, d) => s + (100 - d), 0) / 5);
    const badge = badgeFor(score);
    const near = [0, 1, 2, 3, 4].sort((i, j) => diffs[i] - diffs[j]);
    const far = [0, 1, 2, 3, 4].sort((i, j) => diffs[j] - diffs[i]);
    const strengths = near.slice(0, 3).map(i => ({
      i: i, text: AXES[i].match, short: AXES[i].shortMatch, qnums: AXIS_QNUMS[i],
      ceo: ceoA[i], cand: candA[i], diff: diffs[i]
    }));
    const frictions = far.slice(0, 2).map(i => {
      const dir = candA[i] >= ceoA[i] ? 'higher' : 'lower';
      return {
        i: i, dir: dir, text: AXES[i].gap[dir], short: AXES[i].gapShort[dir], qnums: AXIS_QNUMS[i],
        ceo: ceoA[i], cand: candA[i], diff: diffs[i]
      };
    });
    const tips = far.slice(0, 2).map(i => {
      const dir = candA[i] >= ceoA[i] ? 'higher' : 'lower';
      return AXES[i].comm[dir];
    });
    tips.push('첫 주에 역할·의사결정 범위·회신 시간을 한 장으로 정리해 서로 확인하면 호흡이 빨라져요.');
    const follow = far.slice(0, 3).map(i => {
      const dir = candA[i] >= ceoA[i] ? 'higher' : 'lower';
      return { i: i, dir: dir, q: AXES[i].follow[dir], axis: AXES[i].low + ' ↔ ' + AXES[i].high, diff: diffs[i] };
    });
    return { item: item, candA: candA, diffs: diffs, score: score, badge: badge, near: near, far: far, strengths: strengths, frictions: frictions, tips: tips, follow: follow };
  }

  /* ════════════════════════════════════════════
     8. 5축 레이더 (SVG)
     ════════════════════════════════════════════ */
  function radarSVG(series, opt) {
    opt = opt || {};
    const dark = !!opt.dark;
    const W = 420, H = 330, cx = 210, cy = 164, R = 100;
    const pt = (i, v) => {
      const ang = (-90 + i * 72) * Math.PI / 180;
      const r = R * Math.max(0, Math.min(100, v)) / 100;
      return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
    };
    const poly = (v) => AXES.map((_, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
    const grid = dark ? '#5E5054' : '#E3D6CB';
    const gridOuter = dark ? '#8A767A' : '#C9B5A8';
    const spoke = dark ? '#4C4044' : '#EADFD6';
    const dotStroke = dark ? '#3B3136' : '#FBF7F2';
    const labelFill = dark ? '#FDF9F4' : '#2E2427';
    const linkFill = dark ? '#F07361' : '#C6432F';
    let s = '<svg class="radar' + (dark ? ' radar-dark' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="5축 케미 레이더 차트" data-testid="radar-svg">';
    [25, 50, 75, 100].forEach(v => {
      s += '<polygon points="' + poly(v) + '" fill="none" stroke="' + (v === 100 ? gridOuter : grid) + '" stroke-width="' + (v === 100 ? 1.5 : 1) + '"' + (v === 50 ? ' stroke-dasharray="2 4"' : '') + '/>';
    });
    for (let i = 0; i < 5; i++) {
      const p = pt(i, 100);
      s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="' + spoke + '" stroke-width="1"/>';
    }
    series.forEach(se => {
      const pts = se.axes.map((v, i) => pt(i, v));
      const glow = se.glow || '';
      s += '<polygon points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="' + se.fill + '" stroke="' + se.color + '" stroke-width="2.5" stroke-linejoin="round"' + (glow ? ' style="filter:' + glow + '"' : '') + '/>';
      pts.forEach(p => {
        s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.8" fill="' + se.color + '" stroke="' + dotStroke + '" stroke-width="1.6"' + (glow ? ' style="filter:' + glow + '"' : '') + '/>';
      });
    });
    for (let i = 0; i < 5; i++) {
      const ang = (-90 + i * 72) * Math.PI / 180;
      const lx = cx + (R + 28) * Math.cos(ang);
      const ly = cy + (R + 28) * Math.sin(ang);
      let anchor = 'middle';
      if (Math.cos(ang) > 0.25) anchor = 'start';
      else if (Math.cos(ang) < -0.25) anchor = 'end';
      const dy = i === 0 ? 1 : (Math.sin(ang) > 0 ? 13 : 0);
      s += '<text x="' + lx.toFixed(1) + '" y="' + (ly + dy).toFixed(1) + '" text-anchor="' + anchor + '" class="rd-label" fill="' + labelFill + '">' + AXES[i].low + '<tspan fill="' + linkFill + '"> ↔ </tspan>' + AXES[i].high + '</text>';
    }
    s += '</svg>';
    return s;
  }

  /* ════════════════════════════════════════════
     9. 상태
     ════════════════════════════════════════════ */
  function freshSelf(ctx) {
    return { ctx: ctx, phase: 'intro', idx: 0, name: '', answers: new Array(20).fill(null), code: '', result: null };
  }
  function freshS2() {
    return { mode: 'hub', phase: 'info', idx: 0, name: '', memo: '', answers: new Array(20).fill(null) };
  }

  const state = {
    tab: 'step1',
    ceo: null,
    board: [],
    selectedId: null,
    importText: '',
    profileImportText: '',
    s1: { phase: 'intro', idx: 0, answers: new Array(CEO_QS.length).fill(null) },
    s2: freshS2(),
    self: freshSelf('ceo'),
    lock: null,        // { a:[…] } — opened via ?ceo= link
    linkError: false
  };

  /* ════════════════════════════════════════════
     10. 화면: 1단계
     ════════════════════════════════════════════ */
  function qcardHTML(q, idx, total, actPrefix, testPrefix, selectedIdx) {
    return '<div class="panel qcard">' +
      '<div class="axis-chip">' + AXES[q.axis].low + ' ↔ ' + AXES[q.axis].high + '</div>' +
      '<h2>' + esc(q.q) + '</h2>' +
      '<button class="intent-toggle" type="button" data-act="toggle-intent" aria-expanded="false">질문 의도 보기 <span aria-hidden="true">▾</span></button>' +
      '<div class="intent">' + esc(q.intent) + '</div>' +
      '<div class="opts" role="group" aria-label="선택지">' +
      q.opts.map((o, i) =>
        '<button type="button" class="opt' + (selectedIdx === i ? ' is-selected' : '') + '" data-act="' + actPrefix + '-opt" data-i="' + i + '" data-testid="' + testPrefix + '-opt-' + i + '">' +
          '<span class="opt-key" aria-hidden="true">' + ['가', '나', '다', '라'][i] + '</span><span class="opt-t">' + esc(o.t) + '</span>' +
        '</button>'
      ).join('') +
      '</div></div>';
  }

  function renderStep1() {
    const p = state.s1;
    if (p.phase === 'quiz') {
      const idx = p.idx, q = CEO_QS[idx];
      return '<section class="quiz">' +
        '<div class="qbar"><span class="eyebrow">1단계 · 전정화 대표님 성향 진단</span><span class="qcount"><em>질문</em> ' + pad2(idx + 1) + ' <i>/ 20</i></span></div>' +
        '<div class="progress"><span style="width:' + Math.round(idx / CEO_QS.length * 100) + '%"></span></div>' +
        qcardHTML(q, idx, CEO_QS.length, 's1', 'ceo', p.answers[idx]) +
        '<div class="quiz-foot">' +
          (idx > 0 ? '<button class="btn btn-ghost btn-sm" type="button" data-act="s1-prev">← 이전 문항</button>' : '<span></span>') +
          '<span class="quiz-hint">답을 누르면 다음 문항으로 넘어가요 · 정답은 없습니다</span>' +
        '</div>' +
      '</section>';
    }

    if (p.phase === 'result' && state.ceo) {
      const a = state.ceo.a;
      const arch = archFor(a);
      const fits = partnerFit(a);
      const caut = cautions(a);
      const base = location.href.split('?')[0].split('#')[0];
      const shareLink = base + '?ceo=' + encodeCeo(state.ceo, false);
      const profileCode = encodeCeo(state.ceo, true);
      const legend = '<div class="legend"><span class="lg"><i style="background:#D9AE42"></i>전정화 대표</span></div>';
      const radar = radarSVG([{ name: '전정화 대표', axes: a, color: '#D9AE42', fill: 'rgba(217,174,66,.20)', glow: 'drop-shadow(0 0 7px rgba(217,174,66,.55))' }], { dark: true });
      const pills = a.map((v, i) => '<span class="pill"><b>' + poleWord(i, v) + '</b> ' + v + '</span>').join('');
      return '<section class="p-result">' +
        '<div class="profile-hero">' +
          '<div class="ph-l">' +
            '<div class="eyebrow light">1단계 · 전정화 대표님의 리더십 아키타입</div>' +
            '<h2 class="ph-title">' + arch.title + '<span class="arch-sub">' + arch.sub + '</span></h2>' +
            '<p class="ph-sub">' + arch.desc + '</p>' +
            '<p class="ph-second">두 번째 결은 <b>' + arch.secWord + '</b> — ' + ARCH[arch.sec + '-' + arch.secDir].desc + '</p>' +
            '<div class="pills">' + pills + '</div>' +
          '</div>' +
          '<div class="ph-r">' + legend + radar + '</div>' +
        '</div>' +

        '<div class="p-grid">' +
          '<section class="panel"><div class="eyebrow">나와 가장 잘 맞는 파트너 유형</div><ul class="num-list">' +
            fits.map((t, i) => '<li data-n="0' + (i + 1) + '">' + t + '</li>').join('') +
          '</ul></section>' +
          '<section class="panel"><div class="eyebrow">내가 주의할 협업 스타일</div><ul class="warn-list">' +
            caut.map(t => '<li>' + esc(t) + '</li>').join('') +
          '</ul></section>' +
        '</div>' +

        '<section class="panel share-panel">' +
          '<div class="eyebrow">면접자 전달용 링크</div>' +
          '<h3>이 링크를 면접자에게 보내면, 대표님 성향 화면은 보이지 않은 채<br class="pc-only"> 20문항에 바로 답할 수 있어요.</h3>' +
          '<div class="copy-row">' +
            '<input class="input" id="shareLink" data-testid="share-link" readonly value="' + esc(shareLink) + '" aria-label="면접자 전달용 링크">' +
            '<button class="btn btn-brass" type="button" data-act="copy-share" data-testid="copy-share-link">링크 복사</button>' +
          '</div>' +
          '<p class="hint">링크에는 대표님의 5축 성향만 담겨요. 이름·연락처 같은 개인정보는 들어가지 않습니다. 면접자에게 이 링크를 카카오톡·문자 등으로 보내주세요.</p>' +
        '</section>' +

        '<details class="panel code-panel">' +
          '<summary>기기를 옮길 때 · 프로필 코드 내보내기 / 불러오기</summary>' +
          '<div class="details-body">' +
            '<div class="field"><label for="profileCodeOut">내 프로필 코드 (복사해 두면 다른 기기에서도 이어서 쓸 수 있어요)</label>' +
              '<textarea class="code-area" id="profileCodeOut" rows="2" readonly data-testid="profile-code-out">' + esc(profileCode) + '</textarea>' +
              '<div><button class="btn btn-outline btn-sm" type="button" data-act="copy-profile-code">프로필 코드 복사</button></div>' +
            '</div>' +
            '<div class="field"><label for="profileCodeIn">다른 기기에서 받은 프로필 코드 붙여넣기</label>' +
              '<textarea class="code-area" id="profileCodeIn" rows="2" placeholder="프로필 코드를 여기에 붙여넣으세요" data-testid="profile-code-in">' + esc(state.profileImportText) + '</textarea>' +
              '<div><button class="btn btn-forest btn-sm" type="button" data-act="s1-import-profile" data-testid="profile-import-btn">프로필 불러오기</button></div>' +
            '</div>' +
          '</div>' +
        '</details>' +

        '<div class="p-actions"><button class="btn btn-ghost btn-sm" type="button" data-act="s1-redo">진단 다시 하기</button></div>' +
      '</section>';
    }

    // intro
    const saved = state.ceo ? archFor(state.ceo.a) : null;
    return '<section class="panel intro-panel">' +
      '<div class="eyebrow">1단계 · 전정화 대표님</div>' +
      '<h2 class="sec-title">전정화 대표님의 일하는 결을<br>먼저 읽습니다.</h2>' +
      '<p class="sec-lead">20개의 짧은 상황 질문에 평소 대표님이 선택하시는 쪽을 골라 주세요. 5개 축(속도↔완성도 · 자율↔공유 · 온기↔기준 · 유연↔체계 · 확장↔실무)마다 4문항씩, 면접 질문 20개와 같은 축으로 묶었습니다. 약 3분이면 충분해요.</p>' +
      '<div class="facts">' +
        '<div class="fact"><b>20</b><span>상황 질문</span></div>' +
        '<div class="fact"><b>5</b><span>일하는 결의 축</span></div>' +
        '<div class="fact"><b>20</b><span>면접 질문과 연결</span></div>' +
        '<div class="fact"><b>1</b><span>면접자 전달용 링크</span></div>' +
      '</div>' +
      (saved ?
        '<div class="saved-banner"><div class="sb-t">저장된 진단이 있어요 · <b>' + saved.title + '</b> <span style="color:var(--dim)">— ' + saved.sub + '</span></div>' +
        '<div class="sb-b"><button class="btn btn-primary btn-sm" type="button" data-act="s1-view" data-testid="s1-view">저장된 결과 보기</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="s1-redo">다시 진단</button></div></div>' : '') +
      '<div class="cta-row">' +
        '<button class="btn btn-primary" type="button" data-act="s1-start" data-testid="s1-start">20문항 진단 시작하기 <span aria-hidden="true">→</span></button>' +
        '<span class="hint" style="margin:0">정답은 없어요. 편하게 고르시면 됩니다.</span>' +
      '</div>' +
      '<details class="panel code-panel" style="margin-top:18px">' +
        '<summary>기기를 옮길 때 · 프로필 코드 불러오기' + (saved ? ' / 내보내기' : '') + '</summary>' +
        '<div class="details-body">' +
          (saved ? '<div class="field"><label for="profileCodeOut">내 프로필 코드</label>' +
            '<textarea class="code-area" id="profileCodeOut" rows="2" readonly data-testid="profile-code-out">' + esc(encodeCeo(state.ceo, true)) + '</textarea>' +
            '<div><button class="btn btn-outline btn-sm" type="button" data-act="copy-profile-code">프로필 코드 복사</button></div></div>' : '') +
          '<div class="field"><label for="profileCodeIn">다른 기기에서 받은 프로필 코드 붙여넣기</label>' +
            '<textarea class="code-area" id="profileCodeIn" rows="2" placeholder="프로필 코드를 여기에 붙여넣으세요" data-testid="profile-code-in">' + esc(state.profileImportText) + '</textarea>' +
            '<div><button class="btn btn-forest btn-sm" type="button" data-act="s1-import-profile" data-testid="profile-import-btn">프로필 불러오기</button></div>' +
          '</div>' +
        '</div>' +
      '</details>' +
    '</section>';
  }

  /* ════════════════════════════════════════════
     11. 화면: 2단계
     ════════════════════════════════════════════ */
  function shareLinkNow() {
    if (!state.ceo) return '';
    const base = location.href.split('?')[0].split('#')[0];
    return base + '?ceo=' + encodeCeo(state.ceo, false);
  }

  function renderStep2() {
    const s2 = state.s2;
    if (s2.mode === 'direct') return renderDirect();
    if (s2.mode === 'self') return renderSelfFlow(false);

    const link = shareLinkNow();
    const qrows = CAND_QS.map(q =>
      '<div class="qrow"><div class="qid">' + qLabel(q.id) + '</div><div>' +
        '<div class="qtxt">' + esc(q.q) + '<span class="qaxis">' + AXES[q.axis].low + ' ↔ ' + AXES[q.axis].high + '</span></div>' +
        '<div class="qintent">질문 의도 · ' + esc(q.intent) + '</div>' +
      '</div></div>'
    ).join('');

    return '<section>' +
      '<div class="sec-head">' +
        '<div class="eyebrow">2단계 · 면접 질문 20개</div>' +
        '<h2 class="sec-title">20개의 질문으로,<br>함께 일할 결을 비춰봅니다.</h2>' +
        '<p class="sec-lead">5개 축 × 4문항씩, 어느 축도 더 크거나 작지 않게 설계했어요. 대표님이 직접 탭하며 면접자의 말을 들을 수도 있고, 면접자가 스스로 답한 답변 코드를 불러와도 됩니다.</p>' +
      '</div>' +

      '<div class="mode-grid">' +
        '<section class="mode-card dark">' +
          '<span class="mode-num">방식 하나</span>' +
          '<h3>대표님 직접 체크<br>— 면접 실시간 도우미</h3>' +
          '<p>면접자의 대답을 들으며 가장 가까운 선택지를 탭하세요. 탭 한 번으로 다음 문항으로 넘어가고, 20문항이 끝나면 케미 리포트가 바로 열립니다.</p>' +
          '<ul class="mode-list"><li>문항마다 ‘질문 의도’ 힌트 제공</li><li>이름 + 한 줄 메모로 간편 저장</li><li>완료 즉시 비교 보드에 자동 저장</li></ul>' +
          '<div class="mode-cta"><button class="btn btn-primary btn-block" type="button" data-act="s2-direct" data-testid="direct-start">직접 체크 시작하기 →</button></div>' +
        '</section>' +

        '<section class="mode-card">' +
          '<span class="mode-num">방식 둘</span>' +
          '<h3>면접자 셀프 응답<br>— 링크로 받는 답변 코드</h3>' +
          '<p>면접자가 링크로 들어가 20문항에 편하게 답하고, 마지막에 나오는 답변 코드를 대표님께 보내는 방식이에요. 대표님은 3단계에서 코드를 붙여넣으면 됩니다.</p>' +
          (state.ceo ?
            '<div class="copy-row"><input class="input" id="shareLink2" readonly value="' + esc(link) + '" aria-label="면접자 전달용 링크">' +
            '<button class="btn btn-outline" type="button" data-act="copy-share2">링크 복사</button></div>' +
            '<p class="hint">이 링크를 면접자에게 보내면 바로 20문항 응답이 시작돼요.</p>' :
            '<p class="hint" style="border-left:2px solid var(--red);padding-left:10px">1단계에서 대표님 성향 진단을 마치면 면접자 전달용 링크가 만들어집니다.</p>') +
          '<div class="mode-cta"><button class="btn btn-outline btn-block" type="button" data-act="s2-self" data-testid="self-mode-start">셀프 응답 모드 화면 미리보기 / 시작</button></div>' +
        '</section>' +
      '</div>' +

      '<details class="panel qpreview">' +
        '<summary>면접 질문 20개 한눈에 보기 <span style="font-weight:500;color:var(--dim);font-size:11.5px">· 질문 01 – 20 · 5축 × 4문항</span></summary>' +
        '<div class="details-body"><div class="qlist">' + qrows + '</div></div>' +
      '</details>' +
    '</section>';
  }

  function renderDirect() {
    const s2 = state.s2;
    if (s2.phase === 'info') {
      return '<section>' +
        '<button class="stepback" type="button" data-act="s2-hub">← 2단계 방식 선택으로</button>' +
        '<div class="panel info-card">' +
          '<div class="eyebrow">2단계 · 대표님 직접 체크</div>' +
          '<h2 class="sec-title" style="font-size:clamp(22px,3vw,30px)">누구와의 케미를 볼까요?</h2>' +
          '<p class="sec-lead" style="margin-bottom:18px">면접자 이름과 떠오르는 한 줄 메모를 적어 주세요. 이어서 20문항이 하나씩 열립니다.</p>' +
          '<div class="field"><label for="candName">면접자 이름 <span style="color:var(--red)">*</span></label>' +
            '<input class="input" id="candName" data-testid="cand-name" maxlength="30" placeholder="예: 김하늘" autocomplete="off" value="' + esc(s2.name) + '"></div>' +
          '<div class="field"><label for="candMemo">한 줄 메모 <span style="color:var(--dim);font-weight:500">(선택)</span></label>' +
            '<input class="input" id="candMemo" data-testid="cand-memo" maxlength="120" placeholder="예: 12/24 1차 면접 · 이전 행사 운영 경험" autocomplete="off" value="' + esc(s2.memo) + '"></div>' +
          '<button class="btn btn-primary btn-block" type="button" data-act="s2-begin" data-testid="direct-begin">질문 01부터 시작하기 →</button>' +
          '<p class="hint">면접자의 말을 다 들은 뒤, 가장 가까운 선택지를 탭하시면 돼요. 언제든 이전 문항으로 돌아갈 수 있습니다.</p>' +
        '</div>' +
      '</section>';
    }
    if (s2.phase === 'quiz') {
      const idx = s2.idx, q = CAND_QS[idx];
      return '<section class="quiz">' +
        '<div class="qbar"><span class="eyebrow">면접 실시간 도우미 · ' + esc(s2.name) + '</span><span class="qcount"><em>질문</em> ' + qNum(q.id) + ' <i>/ 20</i></span></div>' +
        '<div class="progress"><span style="width:' + Math.round(idx / CAND_QS.length * 100) + '%"></span></div>' +
        qcardHTML(q, idx, CAND_QS.length, 's2', 'cand', s2.answers[idx]) +
        '<div class="quiz-foot">' +
          (idx > 0 ? '<button class="btn btn-ghost btn-sm" type="button" data-act="s2-prev">← 이전 문항</button>' : '<span></span>') +
          '<span class="quiz-hint">답을 누르면 다음 문항으로 넘어가요 · ‘질문 의도’를 눌러 힌트를 볼 수 있어요</span>' +
        '</div>' +
      '</section>';
    }
    // complete
    const axes = calcAxes(CAND_QS, s2.answers);
    const pills = axes.map((v, i) => '<span class="dpill"><b>' + poleWord(i, v) + '</b> ' + v + '</span>').join('');
    return '<section class="panel done-card" data-testid="direct-complete">' +
      '<div class="seal" aria-hidden="true">✓</div>' +
      '<div class="eyebrow" style="text-align:center">20문항 완료</div>' +
      '<h2>' + esc(s2.name) + ' 님, 면접 기록이 끝났어요.</h2>' +
      '<p>입력한 답변으로 대표님 성향과의 5축 케미 리포트를 바로 열어볼 수 있어요.' + (s2.memo ? '<br><span style="opacity:.8">메모 · ' + esc(s2.memo) + '</span>' : '') + '</p>' +
      '<div class="done-pills">' + pills + '</div>' +
      '<div class="done-actions">' +
        '<button class="btn btn-primary" type="button" data-act="s2-make-report" data-testid="make-report">케미 리포트 즉시 보기 →</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="s2-redo">답변 다시 하기</button>' +
      '</div>' +
    '</section>';
  }

  function renderSelfFlow(isLink) {
    const s = state.self;
    if (s.phase === 'intro') {
      const banner = isLink ? (
        '<div class="cand-banner">' +
          '<div class="eyebrow light">전정화 대표님 전용 · 협업 케미 진단</div>' +
          '<h1>전정화 대표님과 함께 일할 분의<br>일하는 스타일을 알아봅니다.</h1>' +
          '<p>20개의 짧은 상황 질문이에요. 정답은 없으니 평소 본인이 편하게 하시는 쪽을 골라 주세요. 약 4~5분이면 끝나고, 마지막에 대표님께 보낼 ‘답변 코드’가 만들어집니다.</p>' +
          '<div class="cb-chips"><span>20문항</span><span>약 4~5분</span><span>정답 없음</span><span>닉네임·이름만 사용</span></div>' +
        '</div>'
      ) : '<button class="stepback" type="button" data-act="s2-hub">← 2단계로 돌아가기</button>';
      return '<section>' + banner +
        '<div class="panel info-card">' +
          '<div class="eyebrow">' + (isLink ? '셀프 체크 · 면접자 셀프 응답' : '2단계 · 면접자 셀프 응답 미리보기') + '</div>' +
          '<h2 class="sec-title" style="font-size:clamp(21px,3vw,28px)">' + (isLink ? '먼저, 이름만 알려 주세요.' : '면접자 이름을 적고 시작해 보세요.') + '</h2>' +
          '<p class="sec-lead" style="margin-bottom:18px">이름은 대표님이 누구의 답변인지 확인하는 데에만 쓰여요.</p>' +
          '<div class="field"><label for="selfName">이름</label>' +
            '<input class="input" id="selfName" data-testid="self-name" maxlength="30" placeholder="예: 김하늘" autocomplete="name" value="' + esc(s.name) + '"></div>' +
          '<button class="btn btn-primary btn-block" type="button" data-act="self-begin" data-testid="self-begin">20문항 시작하기 →</button>' +
          '<p class="hint">답변은 이 기기에 저장되지 않고, 마지막에 나오는 ‘답변 코드’로만 대표님께 전달돼요. 케미 결과는 대표님만 볼 수 있어요.</p>' +
        '</div>' +
      '</section>';
    }
    if (s.phase === 'quiz') {
      const idx = s.idx, q = CAND_QS[idx];
      return '<section class="quiz">' +
        '<div class="qbar"><span class="eyebrow">' + (isLink ? '협업 케미 진단 · ' : '면접자 셀프 응답 · ') + esc(s.name) + '</span><span class="qcount"><em>질문</em> ' + qNum(q.id) + ' <i>/ 20</i></span></div>' +
        '<div class="progress"><span style="width:' + Math.round(idx / CAND_QS.length * 100) + '%"></span></div>' +
        qcardHTML(q, idx, CAND_QS.length, 'self', 'self', s.answers[idx]) +
        '<div class="quiz-foot">' +
          (idx > 0 ? '<button class="btn btn-ghost btn-sm" type="button" data-act="self-prev">← 이전 문항</button>' : '<span></span>') +
          '<span class="quiz-hint">답을 누르면 다음 문항으로 넘어가요 · 편하게 골라 주세요</span>' +
        '</div>' +
      '</section>';
    }
    // done
    const r = s.result || { axes: calcAxes(CAND_QS, s.answers), arch: archFor(calcAxes(CAND_QS, s.answers)) };
    const arch = r.arch;
    const pills = r.axes.map((v, i) => '<span class="dpill"><b>' + poleWord(i, v) + '</b> ' + v + '</span>').join('');
    return '<section class="panel done-card" data-testid="self-done">' +
      '<div class="seal" aria-hidden="true">✦</div>' +
      '<div class="eyebrow" style="text-align:center">20문항 완료 · 나의 일하는 스타일</div>' +
      '<h2>' + esc(s.name) + ' 님, 20문항을 모두 마쳤어요.</h2>' +
      '<p>답변을 보면 <b>' + arch.title + '</b> — ' + arch.sub + '의 결이 잘 보여요.<br>' + arch.desc + '</p>' +
      '<div class="done-pills">' + pills + '</div>' +
      '<p style="margin-top:12px">이제 아래 <b>답변 코드</b>를 복사해서 대표님께 보내주세요.</p>' +
      '<div class="codebox"><label for="selfCode">대표님께 보낼 답변 코드</label>' +
        '<textarea class="code-area" id="selfCode" data-testid="self-code" rows="3" readonly>' + esc(s.code) + '</textarea></div>' +
      '<div class="done-actions">' +
        '<button class="btn btn-primary" type="button" data-act="self-copy" data-testid="self-copy">답변 코드 복사해서 대표님께 보내기</button>' +
        (s.ctx === 'ceo' ? '<button class="btn btn-outline" type="button" data-act="self-open-report" data-testid="self-open-report">이 코드로 케미 리포트 열기</button>' : '') +
      '</div>' +
      '<p class="hint">복사한 코드를 문자·카카오톡 등 대표님이 편한 방법으로 보내주세요. 케미 결과는 대표님이 코드를 불러온 뒤에만 확인할 수 있어요.</p>' +
      '<div class="done-actions" style="margin-top:8px"><button class="btn btn-ghost btn-sm" type="button" data-act="self-redo">처음부터 다시 응답</button></div>' +
    '</section>';
  }

  /* ════════════════════════════════════════════
     12. 화면: 3단계 (리포트 + 코드 불러오기 + 비교 보드)
     ════════════════════════════════════════════ */
  function currentReport() {
    if (!state.ceo || !state.selectedId) return null;
    const item = state.board.find(x => x.id === state.selectedId);
    if (!item) return null;
    return buildReport(state.ceo.a, item);
  }

  function reportHTML(rep) {
    const ceoA = state.ceo.a, item = rep.item, name = esc(item.n), memo = item.m ? esc(item.m) : '';
    const b = rep.badge;
    const legend = '<div class="legend"><span class="lg"><i style="background:#D9AE42"></i>전정화 대표</span><span class="lg"><i style="background:#E35243"></i>면접자 ' + name + '</span></div>';
    const radar = radarSVG([
      { name: '전정화 대표', axes: ceoA, color: '#D9AE42', fill: 'rgba(217,174,66,.20)', glow: 'drop-shadow(0 0 5px rgba(217,174,66,.5))' },
      { name: item.n, axes: rep.candA, color: '#E35243', fill: 'rgba(227,82,67,.16)', glow: 'drop-shadow(0 0 6px rgba(227,82,67,.6))' }
    ]);
    const bars = AXES.map((a, i) => {
      const cv = ceoA[i], v = rep.candA[i], d = rep.diffs[i];
      return '<div class="arow">' +
        '<div class="arow-top"><span class="pole">' + a.low + '</span><span class="arow-name">' + a.lowDesc + ' ↔ ' + a.highDesc + '</span><span class="pole">' + a.high + '</span></div>' +
        '<div class="track"><span class="tick" style="left:50%"></span><span class="dot ceo" style="left:' + cv + '%"></span><span class="dot cand" style="left:' + v + '%"></span></div>' +
        '<div class="arow-meta"><span><i class="lgd ceo" style="background:#D9AE42"></i>대표 <b>' + cv + '</b></span><span><i class="lgd cand" style="background:#E35243"></i>면접자 <b>' + v + '</b></span><span class="diff">차이 <b>' + d + '</b></span></div>' +
      '</div>';
    }).join('');
    const strengths = rep.strengths.map((s, n) =>
      '<li class="ins"><span class="n">0' + (n + 1) + '</span><div>' +
        '<h4>' + esc(s.text) + '</h4>' +
        '<p>' + AXES[s.i].low + ' ↔ ' + AXES[s.i].high + ' · 대표 ' + s.ceo + ' / 면접자 ' + s.cand + '</p>' +
        '<span class="qref">' + s.qnums.map(n => esc(qLabel(n))).join(' · ') + '</span>' +
      '</div></li>'
    ).join('');
    const frics = rep.frictions.map((f, n) =>
      '<li class="fric"><span class="n">0' + (n + 1) + '</span><div>' +
        '<h4>' + AXES[f.i].low + ' ↔ ' + AXES[f.i].high + ' · 차이 ' + f.diff + '</h4>' +
        '<p>' + esc(f.text) + '</p>' +
        '<span class="qref">대표 ' + f.ceo + ' → 면접자 ' + f.cand + ' · ' + f.qnums.map(n => esc(qLabel(n))).join(' · ') + '</span>' +
      '</div></li>'
    ).join('');
    const tips = rep.tips.map(t => '<li>' + esc(t) + '</li>').join('');
    const fus = rep.follow.map((f, n) =>
      '<li><span class="fu-tag">확인 질문 ' + (n + 1) + ' · ' + f.axis + ' (차이 ' + f.diff + ')</span><b>“' + esc(f.q) + '”</b></li>'
    ).join('');

    return '<article class="report" id="reportArea" data-id="' + esc(item.id) + '" data-testid="report">' +
      '<div class="rep-hero">' +
        '<div class="rep-hero-l">' +
          '<div class="eyebrow light">협업 케미 리포트 · ' + fmtDate(item.d) + '</div>' +
          '<h2 class="rep-title"><span class="cand">' + name + '</span> 님 <span class="x">×</span> 전정화 대표</h2>' +
          (memo ? '<p class="rep-memo">“' + memo + '”</p>' : '') +
          '<div class="rep-badge ' + b.cls + '" data-testid="badge"><span class="dot"></span>' + b.label + '</div>' +
          '<p class="rep-badge-desc">' + b.desc + '</p>' +
        '</div>' +
        '<div class="rep-hero-r">' +
          '<div class="score-cap">협업 케미</div>' +
          '<div class="score"><span data-testid="score-value">' + rep.score + '</span><small>%</small></div>' +
          '<div class="score-sub">5축 평균 일치도</div>' +
        '</div>' +
      '</div>' +

      '<div class="rep-grid2">' +
        '<section class="panel radar-panel"><div class="panel-head"><h3>5축 케미 레이더</h3>' + legend + '</div>' + radar +
          '<p class="radar-cap">바깥쪽(100)에 가까울수록 각 축의 오른쪽 성향이 강해요.</p></section>' +
        '<section class="panel axes-panel"><div class="panel-head"><h3>축별 비교</h3></div>' + bars + '</section>' +
      '</div>' +

      '<div class="insight-grid">' +
        '<section class="panel strengths"><div class="eyebrow">잘 맞는 포인트 3가지</div><ul class="ins-list">' + strengths + '</ul></section>' +
        '<section class="panel frictions"><div class="eyebrow">미리 알면 좋을 마찰 포인트 2가지</div><ul class="ins-list">' + frics + '</ul></section>' +
      '</div>' +

      '<div class="rep-grid2">' +
        '<section class="panel tips"><div class="eyebrow">이분과 잘 통하는 소통 팁</div><ol>' + tips + '</ol></section>' +
        '<section class="panel followups"><div class="eyebrow">추가 확인 추천 질문 3개</div><ol>' + fus + '</ol></section>' +
      '</div>' +

      '<div class="report-actions">' +
        '<button class="btn btn-primary" type="button" data-act="save-png" data-testid="save-png">리포트 이미지 저장 ↓</button>' +
        '<button class="btn btn-outline" type="button" data-act="copy-summary" data-testid="copy-summary">텍스트 요약 복사</button>' +
      '</div>' +
    '</article>';
  }

  function renderBoard() {
    const list = state.board.slice().sort((a, b) => b.score - a.score);
    let inner = '';
    if (!list.length) {
      inner = '<p class="hint" style="padding:12px 2px">아직 저장된 면접자가 없어요. 리포트를 열면 여기에 이름·케미 점수 순으로 쌓입니다.</p>';
    } else {
      inner = list.map((r, i) => {
        const b = badgeFor(r.score);
        const active = state.selectedId === r.id ? ' active' : '';
        const mini = AXES.map((a, j) => '<span class="bm" title="' + a.low + '↔' + a.high + ' ' + r.a[j] + '"><i style="width:' + r.a[j] + '%"></i></span>').join('');
        return '<div class="b-item' + active + '" data-id="' + esc(r.id) + '" data-testid="board-item">' +
          '<div class="b-rank">' + (i + 1) + '</div>' +
          '<div class="b-main">' +
            '<div class="b-name">' + esc(r.n) + '<span class="b-date">' + fmtDate(r.d) + '</span></div>' +
            (r.m ? '<div class="b-memo">' + esc(r.m) + '</div>' : '') +
            '<div class="b-axes-mini">' + mini + '</div>' +
          '</div>' +
          '<div class="b-score"><b>' + r.score + '</b><span>%</span><em class="bb ' + b.cls + '">' + b.label + '</em></div>' +
          '<div class="b-btns"><button type="button" data-act="board-view" data-id="' + esc(r.id) + '">보기</button><button type="button" data-act="board-del" data-id="' + esc(r.id) + '">삭제</button></div>' +
        '</div>';
      }).join('');
    }
    return '<section class="board" id="boardBox">' +
      '<div class="board-head">' +
        '<h3>비교 보드<span class="board-count">' + list.length + '명 · 케미 점수 높은 순</span></h3>' +
        (list.length ? '<button class="btn btn-danger btn-sm" type="button" data-act="board-clear" data-testid="board-clear">전체 삭제</button>' : '') +
      '</div>' +
      '<div class="b-list" data-testid="board-list">' + inner + '</div>' +
    '</section>';
  }

  function renderStep3() {
    const head = '<div class="sec-head">' +
      '<div class="eyebrow">3단계 · 케미 리포트</div>' +
      '<h2 class="sec-title">대표님만 보는, 비공개 케미 리포트.</h2>' +
      '<p class="sec-lead">면접자에게는 공유되지 않아요. 저장한 면접자는 비교 보드에서 나란히 볼 수 있습니다. 결과는 합격·불합격 판정이 아니라, 서로의 일하는 방식을 미리 이해하는 협업 스타일 가이드입니다.</p>' +
    '</div>';

    if (!state.ceo) {
      return head + '<section class="panel empty"><div class="seal" aria-hidden="true">01</div>' +
        '<h3>먼저 대표님 성향 진단이 필요해요</h3>' +
        '<p>1단계에서 20문항으로 대표님의 5축 성향을 읽으면, 면접자와의 케미 리포트를 열 수 있어요.</p>' +
        '<div class="done-actions"><button class="btn btn-primary" type="button" data-act="go-step1">1단계 성향 진단으로 가기 →</button></div>' +
      '</section>';
    }

    const rep = currentReport();
    const repHtml = rep ? reportHTML(rep) :
      '<section class="panel empty"><div class="seal" aria-hidden="true">✦</div>' +
        '<h3>아직 열린 리포트가 없어요</h3>' +
        '<p>2단계에서 면접을 진행하거나, 면접자에게 받은 답변 코드를 아래에 붙여넣어 주세요. 리포트를 열면 비교 보드에 자동으로 저장됩니다.</p>' +
        '<div class="done-actions"><button class="btn btn-outline" type="button" data-act="go-step2">2단계 면접으로 가기</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="open-import">답변 코드 붙여넣기 ↓</button></div>' +
      '</section>';

    const importHTML = '<section class="panel import-box" id="importBox">' +
      '<div class="eyebrow">결과 코드 불러오기 · 면접자 셀프 응답</div>' +
      '<h3>면접자가 보내준 답변 코드를 붙여넣어 주세요.</h3>' +
      '<p class="hint" style="margin:0 0 8px">면접자 셀프 응답 모드에서 [답변 코드 복사]로 받은 코드를 그대로 붙여넣으면 됩니다.</p>' +
      '<textarea class="textarea" id="importCode" data-testid="import-code" rows="3" placeholder="여기에 답변 코드를 붙여넣으세요" spellcheck="false">' + esc(state.importText) + '</textarea>' +
      '<div class="import-row"><button class="btn btn-forest" type="button" data-act="import-code" data-testid="import-btn">코드로 케미 리포트 열기</button></div>' +
    '</section>';

    return head + repHtml + importHTML + renderBoard();
  }

  /* ════════════════════════════════════════════
     13. 링크 화면 (면접자 응답)
     ════════════════════════════════════════════ */
  function renderLinkView() {
    if (state.linkError) {
      return '<section class="panel empty"><div class="seal" aria-hidden="true">!</div>' +
        '<h3>링크를 확인해 주세요</h3>' +
        '<p>대표님이 보내주신 링크가 올바르지 않아요. 링크를 다시 받아 열어 주세요.</p>' +
        '<div class="done-actions"><a class="btn btn-outline" href="../">경제배움연구소 홈페이지</a></div>' +
      '</section>';
    }
    return '<section>' + renderSelfFlow(true) + '</section>';
  }

  /* ════════════════════════════════════════════
     14. 렌더링
     ════════════════════════════════════════════ */
  function updateTabs() {
    $$('.tab').forEach(b => {
      const on = b.dataset.tab === state.tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const tab1 = $('.tab[data-tab="step1"]');
    if (tab1) tab1.classList.toggle('has-data', !!state.ceo);
    const tab3 = $('.tab[data-tab="step3"]');
    if (tab3) {
      tab3.classList.toggle('has-data', state.board.length > 0);
      const bg = $('#tabBadge3');
      if (bg) bg.textContent = state.board.length ? String(state.board.length) : '';
    }
  }

  function render() {
    const locked = !!(state.lock || state.linkError);
    document.body.classList.toggle('is-candidate', locked);
    const hero = $('#hero'), tabbar = $('#tabbar');
    if (hero) hero.hidden = locked;
    if (tabbar) tabbar.hidden = locked;

    if (locked) {
      view.innerHTML = renderLinkView();
      return;
    }
    updateTabs();
    if (state.tab === 'step1') view.innerHTML = renderStep1();
    else if (state.tab === 'step2') view.innerHTML = renderStep2();
    else view.innerHTML = renderStep3();
  }

  function scrollToStage() {
    requestAnimationFrame(() => {
      const el = $('#view');
      if (!el) return;
      const y = el.getBoundingClientRect().top + window.scrollY - 112;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    });
  }
  function setTab(tab) {
    state.tab = tab;
    render();
    scrollToStage();
    live(tab === 'step1' ? '1단계 대표님 성향 진단' : tab === 'step2' ? '2단계 면접자 20문항 체크' : '3단계 케미 리포트');
  }

  /* ════════════════════════════════════════════
     15. 1단계 로직
     ════════════════════════════════════════════ */
  function startCeoQuiz() {
    state.s1 = { phase: 'quiz', idx: 0, answers: new Array(CEO_QS.length).fill(null) };
    state.tab = 'step1';
    render(); scrollToStage();
  }
  function pickCeo(i) {
    if (state.s1.phase !== 'quiz') return;
    state.s1.answers[state.s1.idx] = i;
    if (state.s1.idx < CEO_QS.length - 1) {
      state.s1.idx++;
    } else {
      const axes = calcAxes(CEO_QS, state.s1.answers);
      state.ceo = { a: axes, d: todayISO() };
      saveCeo();
      state.s1.phase = 'result';
      toast('대표님 성향 진단을 저장했어요.');
    }
    render(); scrollToStage();
  }
  function prevCeo() {
    if (state.s1.phase === 'quiz' && state.s1.idx > 0) {
      state.s1.idx--; render(); scrollToStage();
    }
  }
  function importProfile() {
    const ta = $('#profileCodeIn');
    const prof = decodeCeoAny(ta ? ta.value : '');
    if (!prof) { toast('프로필 코드를 확인해 주세요.'); return; }
    state.ceo = prof;
    saveCeo();
    state.s1.phase = 'result';
    state.profileImportText = '';
    render(); scrollToStage();
    toast('프로필 코드를 불러왔어요.');
  }

  /* ════════════════════════════════════════════
     16. 2단계 · 직접 체크와 셀프 응답 로직
     ════════════════════════════════════════════ */
  function startDirectInfo() {
    state.s2 = freshS2();
    state.s2.mode = 'direct'; state.s2.phase = 'info';
    state.tab = 'step2';
    render(); scrollToStage();
  }
  function beginDirectQuiz() {
    const nameEl = $('#candName'), memoEl = $('#candMemo');
    const name = ((nameEl ? nameEl.value : state.s2.name) || '').trim().slice(0, 30);
    const memo = ((memoEl ? memoEl.value : state.s2.memo) || '').trim().slice(0, 120);
    if (!name) { toast('면접자 이름을 먼저 적어 주세요.'); if (nameEl) nameEl.focus(); return; }
    state.s2.name = name; state.s2.memo = memo;
    state.s2.answers = new Array(CAND_QS.length).fill(null);
    state.s2.idx = 0; state.s2.phase = 'quiz';
    render(); scrollToStage();
  }
  function pickDirect(i) {
    if (state.s2.phase !== 'quiz') return;
    state.s2.answers[state.s2.idx] = i;
    if (state.s2.idx < CAND_QS.length - 1) {
      state.s2.idx++;
    } else {
      state.s2.phase = 'complete';
    }
    render(); scrollToStage();
  }
  function prevDirect() {
    if (state.s2.phase === 'quiz' && state.s2.idx > 0) {
      state.s2.idx--; render(); scrollToStage();
    }
  }
  function upsertBoard(item) {
    const i = state.board.findIndex(x => x.id === item.id);
    if (i >= 0) state.board[i] = item; else state.board.push(item);
    saveBoard();
  }
  function makeReportFromDirect() {
    const s2 = state.s2;
    const a = calcAxes(CAND_QS, s2.answers);
    const item = {
      id: 'd_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      n: s2.name, m: s2.memo || '', q: s2.answers.slice(), a: a,
      score: scoreOf(state.ceo.a, a), d: todayISO()
    };
    upsertBoard(item);
    state.selectedId = item.id;
    state.tab = 'step3';
    state.s2 = freshS2();
    render(); scrollToStage();
    toast('케미 리포트가 열렸어요. 비교 보드에 저장했어요.');
  }

  function startSelf(ctx) {
    state.self = freshSelf(ctx);
    if (ctx === 'ceo') { state.s2 = freshS2(); state.s2.mode = 'self'; state.tab = 'step2'; }
    render(); scrollToStage();
  }
  function beginSelfQuiz() {
    const el = $('#selfName');
    const n = ((el ? el.value : state.self.name) || '').trim().slice(0, 30);
    if (!n) { toast('이름을 먼저 적어 주세요.'); if (el) el.focus(); return; }
    state.self.name = n;
    state.self.answers = new Array(CAND_QS.length).fill(null);
    state.self.idx = 0; state.self.phase = 'quiz';
    render(); scrollToStage();
  }
  function pickSelf(i) {
    if (state.self.phase !== 'quiz') return;
    state.self.answers[state.self.idx] = i;
    if (state.self.idx < CAND_QS.length - 1) {
      state.self.idx++; render(); scrollToStage();
    } else {
      finishSelf();
    }
  }
  function finishSelf() {
    const s = state.self;
    const axes = calcAxes(CAND_QS, s.answers);
    s.result = { axes: axes, arch: archFor(axes) };
    s.code = encodeResult({ v: 1, t: 'r', n: s.name, m: '', q: s.answers, d: todayISO() });
    s.phase = 'done';
    render(); scrollToStage();
    live('20문항을 모두 마쳤습니다. 답변 코드가 준비됐어요.');
  }
  function prevSelf() {
    if (state.self.phase === 'quiz' && state.self.idx > 0) {
      state.self.idx--; render(); scrollToStage();
    }
  }
  function resetSelf() {
    const ctx = state.self.ctx || 'ceo';
    state.self = freshSelf(ctx);
    render(); scrollToStage();
  }

  /* ════════════════════════════════════════════
     17. 코드 불러오기 · 비교 보드 로직
     ════════════════════════════════════════════ */
  function importCandidateCode(raw, opts) {
    opts = opts || {};
    const c = parseResultCode(raw);
    if (!c) { toast('코드를 읽을 수 없어요. 복사한 답변 코드를 그대로 붙여넣어 주세요.'); return false; }
    if (!state.ceo) {
      toast('먼저 1단계에서 대표님 성향 진단을 완료해 주세요.');
      state.tab = 'step1'; state.s1.phase = 'intro';
      render(); scrollToStage();
      return false;
    }
    const a = calcAxes(CAND_QS, c.q);
    const item = {
      id: 'c_' + simpleHash(c.code), n: c.n, m: c.m, q: c.q.slice(), a: a,
      score: scoreOf(state.ceo.a, a), d: c.d
    };
    upsertBoard(item);
    state.selectedId = item.id;
    state.tab = 'step3';
    state.s2 = freshS2();
    state.importText = '';
    render(); scrollToStage();
    toast(opts.silent ? '케미 리포트를 열었어요.' : '면접자 답변 코드를 불러왔어요.');
    return true;
  }
  function importCodeFromBox() {
    const ta = $('#importCode');
    const raw = ta ? ta.value : state.importText;
    state.importText = raw;
    importCandidateCode(raw);
  }
  function deleteBoardItem(id) {
    const it = state.board.find(x => x.id === id);
    if (!it) return;
    if (!window.confirm('‘' + it.n + '’ 님의 리포트를 비교 보드에서 삭제할까요?')) return;
    state.board = state.board.filter(x => x.id !== id);
    if (state.selectedId === id) {
      const top = state.board.slice().sort((a, b) => b.score - a.score)[0];
      state.selectedId = top ? top.id : null;
    }
    saveBoard(); render();
    toast('비교 보드에서 삭제했어요.');
  }
  function clearBoard() {
    if (!state.board.length) return;
    if (!window.confirm('비교 보드를 모두 비울까요? 저장된 면접자 ' + state.board.length + '명의 리포트가 삭제됩니다.')) return;
    state.board = []; state.selectedId = null;
    saveBoard(); render();
    toast('비교 보드를 비웠어요.');
  }

  /* ════════════════════════════════════════════
     18. 텍스트 요약 · PNG 내보내기
     ════════════════════════════════════════════ */
  function summaryText(rep) {
    const it = rep.item;
    const L = [];
    L.push('[경제배움연구소 · 협업 케미 리포트]');
    L.push(it.n + ' 님 × 전정화 대표');
    L.push(fmtDate(it.d) + (it.m ? ' · ' + it.m : ''));
    L.push('');
    L.push('케미 점수 ' + rep.score + '% — ' + rep.badge.label);
    L.push(rep.badge.desc);
    L.push('');
    L.push('■ 5축 비교 (대표 / 면접자 / 차이)');
    AXES.forEach((a, i) => L.push('- ' + a.low + ' ↔ ' + a.high + ': ' + state.ceo.a[i] + ' / ' + rep.candA[i] + ' / ' + rep.diffs[i]));
    L.push('');
    L.push('■ 잘 맞는 포인트 3가지');
    rep.strengths.forEach((s, i) => L.push((i + 1) + '. ' + s.text + ' (' + AXES[s.i].low + ' ↔ ' + AXES[s.i].high + ' · ' + s.qnums.map(qLabel).join(', ') + ')'));
    L.push('');
    L.push('■ 미리 알면 좋을 마찰 포인트 2가지');
    rep.frictions.forEach((f, i) => L.push((i + 1) + '. ' + AXES[f.i].low + ' ↔ ' + AXES[f.i].high + ' — ' + f.text));
    L.push('');
    L.push('■ 이분과 잘 통하는 소통 팁');
    rep.tips.forEach(t => L.push('- ' + t));
    L.push('');
    L.push('■ 추가 확인 추천 질문 3개');
    rep.follow.forEach((f, i) => L.push((i + 1) + '. [' + f.axis + '] ' + f.q));
    L.push('');
    L.push('전정화 대표님 전용 · 영주를 대표하는 제작자 · 경제배움연구소 · 2026 특별판');
    L.push('※ 자동 합격·불합격 판정이 아닌, 협업 스타일을 이해하기 위한 가이드입니다.');
    return L.join('\n');
  }

  async function exportPNG(rep) {
    const W = 1080, H = 1350;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) {}
    const F_SANS = '"Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif';
    const F_DISP = '"Anton","Noto Sans KR",sans-serif';
    const F_SERIF = '"Noto Serif KR","Noto Sans KR",serif';
    const F_MONO = '"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace';
    const font = (w, s, f) => w + ' ' + s + 'px ' + f;
    const fit = (t, maxW) => {
      t = String(t);
      if (c.measureText(t).width <= maxW) return t;
      let s = t;
      while (s.length > 1 && c.measureText(s + '…').width > maxW) s = s.slice(0, -1);
      return s + '…';
    };
    const wrap = (t, maxW) => {
      const out = []; let line = '';
      for (const ch of String(t)) {
        if (c.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; }
        else line += ch;
      }
      if (line) out.push(line);
      return out;
    };
    const C = {
      bg: '#3B3136', bg2: '#4A3E42', ivory: '#FDF9F4', body: '#E6DBD7', soft: '#D9CCC8', dim: '#AD9C9F',
      line: 'rgba(253,249,244,.18)', lineSoft: 'rgba(253,249,244,.10)',
      coral: '#E35243', coralHi: '#F07361', mustard: '#D9AE42', mustardHi: '#E5BE58', teal: '#5A7D7C'
    };
    const glow = (color, blur) => { c.shadowColor = color; c.shadowBlur = blur; };
    const noGlow = () => { c.shadowColor = 'transparent'; c.shadowBlur = 0; };
    const rrect = (x, y, w, h, r) => {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    };

    // background — twilight rose-brick film + warm window-glow blooms
    let g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#3C3135'); g.addColorStop(.5, '#453940'); g.addColorStop(1, '#4A3E42');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(1000, 10, 10, 1000, 10, 620);
    g.addColorStop(0, 'rgba(229,190,88,.32)'); g.addColorStop(1, 'rgba(229,190,88,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(10, 1330, 10, 10, 1330, 560);
    g.addColorStop(0, 'rgba(227,82,67,.26)'); g.addColorStop(1, 'rgba(227,82,67,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(540, 1420, 20, 540, 1420, 620);
    g.addColorStop(0, 'rgba(90,125,124,.28)'); g.addColorStop(1, 'rgba(90,125,124,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);

    // 35mm film grain
    try {
      const nc = document.createElement('canvas'); nc.width = 180; nc.height = 180;
      const nx = nc.getContext('2d'); const id = nx.createImageData(180, 180);
      for (let i = 0; i < id.data.length; i += 4) {
        const v = 140 + Math.random() * 115;
        id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v;
        id.data[i + 3] = Math.random() < 0.5 ? 16 : 0;
      }
      nx.putImageData(id, 0, 0);
      c.fillStyle = c.createPattern(nc, 'repeat'); c.fillRect(0, 0, W, H);
    } catch (e) {}

    // warm vignette
    g = c.createRadialGradient(W / 2, H * .44, 300, W / 2, H * .5, 920);
    g.addColorStop(0, 'rgba(24,15,18,0)'); g.addColorStop(1, 'rgba(24,15,18,.34)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);

    // outer frame + mustard casing rail (traffic-light housing)
    c.strokeStyle = C.line; c.lineWidth = 2;
    rrect(26, 26, W - 52, H - 52, 30); c.stroke();
    const rg = c.createLinearGradient(0, 58, 0, H - 58);
    rg.addColorStop(0, C.mustardHi); rg.addColorStop(.5, C.mustard); rg.addColorStop(1, '#B18A2F');
    glow('rgba(217,174,66,.55)', 24);
    c.fillStyle = rg; rrect(54, 58, 10, H - 116, 5); c.fill();
    noGlow();

    // header
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left'; c.fillStyle = C.ivory; c.font = font(700, 22, F_SANS);
    c.fillText('경제배움연구소 · 협업 케미 리포트', 96, 114);
    // 시작. stamp (top-right) — 100% 한글
    c.font = font(900, 34, F_SERIF);
    const stampTxt = '시작';
    const stW = c.measureText(stampTxt).width, dotR = 4.6;
    const gx = W - 96 - stW - 10 - dotR * 2;
    c.textAlign = 'left'; c.fillStyle = C.ivory; c.fillText(stampTxt, gx, 96);
    c.fillStyle = C.mustardHi;
    c.beginPath(); c.arc(gx + stW + 10 + dotR, 92, dotR, 0, Math.PI * 2); c.fill();
    c.textAlign = 'right'; c.fillStyle = C.coralHi; c.font = font(700, 15, F_SANS);
    c.fillText('지금, 2026 특별판', W - 96, 124);
    noGlow();
    c.textAlign = 'left'; c.strokeStyle = C.line; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(96, 138); c.lineTo(W - 96, 138); c.stroke();

    // name / meta
    c.fillStyle = C.ivory; c.font = font(900, 62, F_SERIF);
    c.fillText(fit(rep.item.n, 560), 96, 222);
    c.fillStyle = C.soft; c.font = font(500, 20, F_SANS);
    const meta = fmtDate(rep.item.d) + (rep.item.m ? '  ·  ' + rep.item.m : '');
    c.fillText(fit(meta, 560), 96, 262);

    // score — giant ivory numeral, glowing coral %
    c.fillStyle = C.coralHi; c.font = font(700, 17, F_MONO);
    c.fillText('협업 케미 · 5축 평균 일치도', 96, 312);
    const sTxt = String(rep.score);
    c.font = font(400, 168, F_DISP);
    c.fillStyle = C.ivory;
    glow('rgba(253,249,244,.24)', 28);
    c.fillText(sTxt, 92, 462);
    noGlow();
    const nw = c.measureText(sTxt).width;
    c.fillStyle = C.coralHi; c.font = font(400, 58, F_DISP);
    glow('rgba(227,82,67,.7)', 18);
    c.fillText('%', 92 + nw + 8, 462);
    noGlow();

    // badge — pill
    const bx = 580, by = 286, bw = 404, bh = 64;
    const cls = rep.badge.cls;
    const badgeColor = cls === 'forest' ? C.ivory : cls === 'brass' ? C.mustardHi : C.coralHi;
    const badgeFill = cls === 'forest' ? 'rgba(253,249,244,.09)' : cls === 'brass' ? 'rgba(217,174,66,.15)' : 'rgba(227,82,67,.18)';
    glow(cls === 'forest' ? 'rgba(253,249,244,.35)' : cls === 'brass' ? 'rgba(217,174,66,.45)' : 'rgba(227,82,67,.55)', 18);
    c.fillStyle = badgeFill; rrect(bx, by, bw, bh, 32); c.fill();
    c.strokeStyle = badgeColor; c.lineWidth = 2; rrect(bx, by, bw, bh, 32); c.stroke();
    noGlow();
    c.fillStyle = badgeColor; c.font = font(800, 29, F_SANS); c.textAlign = 'center';
    c.fillText(rep.badge.label, bx + bw / 2, by + 43);
    c.textAlign = 'left';
    c.fillStyle = C.body; c.font = font(500, 21, F_SANS);
    const dlines = wrap(rep.badge.desc, 404).slice(0, 3);
    dlines.forEach((ln, i) => c.fillText(fit(ln, 404), bx, 404 + i * 32));

    c.strokeStyle = C.line; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(96, 520); c.lineTo(W - 96, 520); c.stroke();

    // 5-axis section
    c.textAlign = 'left'; c.fillStyle = C.ivory; c.font = font(800, 21, F_SANS);
    c.fillText('5축 비교', 96, 562);
    c.textAlign = 'right'; c.font = font(500, 17, F_SANS); c.fillStyle = C.dim;
    const candLabel = '면접자  ' + rep.item.n;
    c.fillText(candLabel, W - 96, 562);
    const lw = c.measureText(candLabel).width;
    c.beginPath(); c.fillStyle = C.coral; c.arc(W - 96 - lw - 14, 556, 7, 0, Math.PI * 2); c.fill();
    c.fillText('전정화 대표', W - 96 - lw - 34, 562);
    const lw2 = c.measureText('전정화 대표').width;
    c.beginPath(); c.fillStyle = C.mustard; c.arc(W - 96 - lw - 34 - lw2 - 14, 556, 7, 0, Math.PI * 2); c.fill();
    c.textAlign = 'left';

    const x1 = 120, x2 = 960, tw = x2 - x1;
    for (let i = 0; i < 5; i++) {
      const y = 604 + i * 64;
      const a = AXES[i], cvv = state.ceo.a[i], v = rep.candA[i], d = rep.diffs[i];
      c.fillStyle = C.body; c.font = font(600, 19, F_SANS); c.textAlign = 'left'; c.fillText(a.low, 96, y);
      c.textAlign = 'right'; c.fillText(a.high, 984, y);
      c.textAlign = 'center'; c.fillStyle = C.ivory; c.font = font(500, 18, F_SANS);
      c.fillText('대표 ' + cvv + '  ·  면접자 ' + v + '  ·  차이 ' + d, 540, y);
      const ty = y + 24;
      c.strokeStyle = C.line; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x1, ty); c.lineTo(x2, ty); c.stroke();
      c.strokeStyle = 'rgba(253,249,244,.36)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(540, ty - 6); c.lineTo(540, ty + 6); c.stroke();
      const cx1 = x1 + tw * cvv / 100, cx2 = x1 + tw * v / 100;
      glow('rgba(217,174,66,.85)', 14);
      c.beginPath(); c.fillStyle = C.mustard; c.arc(cx1, ty - 5, 9, 0, Math.PI * 2); c.fill();
      noGlow();
      c.strokeStyle = C.bg; c.lineWidth = 2.5; c.stroke();
      glow('rgba(227,82,67,.9)', 16);
      c.beginPath(); c.fillStyle = C.coral; c.arc(cx2, ty + 8, 9, 0, Math.PI * 2); c.fill();
      noGlow();
      c.strokeStyle = C.bg; c.lineWidth = 2.5; c.stroke();
      c.textAlign = 'left';
    }

    c.strokeStyle = C.line; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(96, 932); c.lineTo(W - 96, 932); c.stroke();

    // strengths
    c.fillStyle = C.mustard; rrect(96, 964, 7, 16, 3); c.fill();
    c.fillStyle = C.ivory; c.font = font(800, 21, F_SANS); c.textAlign = 'left';
    c.fillText('잘 맞는 포인트 3가지', 114, 979);
    rep.strengths.forEach((s, i) => {
      const y = 1014 + i * 32;
      c.fillStyle = C.mustard; c.font = font(400, 21, F_DISP); c.fillText('0' + (i + 1), 96, y);
      c.fillStyle = C.ivory; c.font = font(500, 19, F_SANS);
      const line = s.short + '  ·  ' + AXES[s.i].low + '↔' + AXES[s.i].high + '  ' + qLabel(s.qnums[0]) + '–' + qNum(s.qnums[s.qnums.length - 1]);
      c.fillText(fit(line, 812), 140, y);
    });

    // frictions
    c.fillStyle = C.coral; rrect(96, 1110, 7, 16, 3); c.fill();
    c.fillStyle = C.ivory; c.font = font(800, 21, F_SANS); c.textAlign = 'left';
    c.fillText('미리 알면 좋을 마찰 포인트 2가지', 114, 1125);
    rep.frictions.forEach((f, i) => {
      const y = 1160 + i * 32;
      c.fillStyle = C.coral; c.font = font(400, 21, F_DISP); c.fillText('0' + (i + 1), 96, y);
      c.fillStyle = C.ivory; c.font = font(500, 19, F_SANS);
      const line = AXES[f.i].low + '↔' + AXES[f.i].high + ': 대표 ' + f.ceo + ' · 면접자 ' + f.cand + ' — ' + f.short;
      c.fillText(fit(line, 812), 140, y);
    });

    // footer
    c.strokeStyle = C.line; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(96, 1214); c.lineTo(W - 96, 1214); c.stroke();
    c.fillStyle = C.ivory; c.font = font(700, 18, F_SANS); c.textAlign = 'left';
    c.fillText(fit('전정화 대표님 전용 · 영주를 대표하는 제작자 · 경제배움연구소', 700), 96, 1248);
    c.fillStyle = C.coralHi; c.font = font(700, 15, F_SANS); c.textAlign = 'right';
    c.fillText('2026 특별판', W - 96, 1248);
    c.textAlign = 'center'; c.fillStyle = C.dim; c.font = font(400, 14, F_SANS);
    c.fillText('이 리포트는 서로의 일하는 방식을 미리 이해하기 위한 참고 자료입니다.', W / 2, 1278);
    c.textAlign = 'left';

    const fname = '케미리포트_' + String(rep.item.n).replace(/[\\/:*?"<>|\s]/g, '_') + '_' + String(rep.item.d || '').replace(/-/g, '') + '.png';
    await new Promise(res => {
      cv.toBlob(blob => {
        try {
          const a = document.createElement('a');
          const url = URL.createObjectURL(blob);
          a.href = url; a.download = fname; a.style.display = 'none';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        } catch (e) {}
        res();
      }, 'image/png');
    });
    toast('리포트 이미지를 저장했어요.');
  }

  /* ════════════════════════════════════════════
     19. 이벤트
     ════════════════════════════════════════════ */
  function onClick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    switch (act) {
      case 'toggle-intent': {
        const box = btn.parentElement ? btn.parentElement.querySelector('.intent') : null;
        if (box) {
          const open = box.classList.toggle('open');
          btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        }
        break;
      }
      case 'go-step1': setTab('step1'); break;
      case 'go-step2': setTab('step2'); break;

      case 's1-start': case 's1-redo': startCeoQuiz(); break;
      case 's1-view': state.s1.phase = 'result'; state.tab = 'step1'; render(); scrollToStage(); break;
      case 's1-opt': pickCeo(Number(btn.dataset.i)); break;
      case 's1-prev': prevCeo(); break;
      case 's1-import-profile': importProfile(); break;
      case 'copy-share': copyText(($('#shareLink') || {}).value, '면접자 전달용 링크를 복사했어요.'); break;
      case 'copy-share2': copyText(($('#shareLink2') || {}).value, '면접자 전달용 링크를 복사했어요.'); break;
      case 'copy-profile-code': copyText(($('#profileCodeOut') || {}).value, '프로필 코드를 복사했어요.'); break;

      case 's2-direct': startDirectInfo(); break;
      case 's2-hub': state.s2 = freshS2(); state.tab = 'step2'; render(); scrollToStage(); break;
      case 's2-begin': beginDirectQuiz(); break;
      case 's2-opt': pickDirect(Number(btn.dataset.i)); break;
      case 's2-prev': prevDirect(); break;
      case 's2-make-report': makeReportFromDirect(); break;
      case 's2-redo': startDirectInfo(); break;
      case 's2-self': startSelf('ceo'); break;

      case 'self-begin': beginSelfQuiz(); break;
      case 'self-opt': pickSelf(Number(btn.dataset.i)); break;
      case 'self-prev': prevSelf(); break;
      case 'self-redo': resetSelf(); break;
      case 'self-copy': copyText(($('#selfCode') || {}).value, '답변 코드를 복사했어요. 대표님께 붙여넣어 보내주세요.'); break;
      case 'self-open-report': {
        const code = ($('#selfCode') || {}).value || '';
        if (code) importCandidateCode(code); else toast('답변 코드가 없어요.');
        break;
      }

      case 'import-code': importCodeFromBox(); break;
      case 'open-import': {
        const ta = $('#importCode');
        if (ta) { ta.focus(); ta.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        break;
      }
      case 'copy-summary': {
        const rep = currentReport();
        if (rep) copyText(summaryText(rep), '텍스트 요약을 복사했어요.');
        break;
      }
      case 'save-png': {
        const rep = currentReport();
        if (rep) exportPNG(rep);
        break;
      }
      case 'board-view': {
        state.selectedId = btn.dataset.id;
        render(); scrollToStage();
        break;
      }
      case 'board-del': deleteBoardItem(btn.dataset.id); break;
      case 'board-clear': clearBoard(); break;
      default: break;
    }
  }

  function onInput(e) {
    const t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'candName') state.s2.name = t.value;
    else if (t.id === 'candMemo') state.s2.memo = t.value;
    else if (t.id === 'selfName') state.self.name = t.value;
    else if (t.id === 'importCode') state.importText = t.value;
    else if (t.id === 'profileCodeIn') state.profileImportText = t.value;
  }
  function onKeydown(e) {
    if (e.key !== 'Enter') return;
    const id = e.target && e.target.id;
    if (id === 'candName' || id === 'candMemo') { e.preventDefault(); beginDirectQuiz(); }
    else if (id === 'selfName') { e.preventDefault(); beginSelfQuiz(); }
  }

  /* ════════════════════════════════════════════
     20. 초기화
     ════════════════════════════════════════════ */
  function init() {
    // load saved (CEO device)
    const savedCeo = loadJSON(LS_CEO, null);
    const savedBoard = loadJSON(LS_BOARD, []);
    if (savedCeo && Array.isArray(savedCeo.a) && savedCeo.a.length === 5 && savedCeo.a.every(v => isFinite(Number(v)))) {
      state.ceo = { a: savedCeo.a.map(v => Math.max(0, Math.min(100, Math.round(Number(v))))), d: (typeof savedCeo.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(savedCeo.d)) ? savedCeo.d : todayISO() };
    }
    if (Array.isArray(savedBoard)) {
      state.board = savedBoard.filter(x => x && typeof x === 'object' && x.id && Array.isArray(x.q) && x.q.length === 20 && Array.isArray(x.a) && x.a.length === 5);
    }
    if (state.board.length) {
      const top = state.board.slice().sort((a, b) => b.score - a.score)[0];
      state.selectedId = top.id;
    }

    // ?ceo= link → candidate self mode (lock)
    let ceoParam = null;
    try { ceoParam = new URLSearchParams(location.search).get('ceo'); } catch (e) {}
    if (ceoParam) {
      const prof = decodeCeoAny(ceoParam);
      if (prof) {
        state.lock = { a: prof.a };
        state.self = freshSelf('link');
      } else {
        state.linkError = true;
      }
    }

    // events
    $$('.tab').forEach(b => b.addEventListener('click', () => { if (!state.lock && !state.linkError) setTab(b.dataset.tab); }));
    $$('[data-hero]').forEach(b => b.addEventListener('click', () => {
      const t = b.dataset.hero;
      if (t === 'step1') {
        state.tab = 'step1';
        if (state.ceo) state.s1.phase = 'intro';
        render(); scrollToStage();
      } else if (t === 'step2') {
        state.s2 = freshS2();
        state.tab = 'step2';
        render(); scrollToStage();
      }
    }));
    view.addEventListener('click', onClick);
    view.addEventListener('input', onInput);
    view.addEventListener('keydown', onKeydown);

    render();

    // debug / test hook (read-only helpers)
    window.__FIT__ = {
      state: state, AXES: AXES, CEO_QS: CEO_QS, CAND_QS: CAND_QS,
      calcAxes: calcAxes, buildReport: buildReport, currentReport: currentReport,
      encodeResult: encodeResult, decodeCeoAny: decodeCeoAny, parseResultCode: parseResultCode
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
