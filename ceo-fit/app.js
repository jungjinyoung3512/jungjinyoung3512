/* 결에 맞는 사람 · 대표님 전용 협업 케미 진단 — 100% 정적, 서버 없음, 외부 전송 없음
   흐름: 대표님 30문항 + 마지막 1문항 → 면접자용 링크(?p=) → 지원자 20문항 + 주관식 1문항 → 결과 링크(?r=) → 대표님 심층 리포트 */
(function () {
  'use strict';

  /* ════════════════════════════════════════════════════════════════
     1. 6축 정의 — low(0) ↔ high(100)
     ════════════════════════════════════════════════════════════════ */
  const AXES = [
    {
      key: 'report', name: '보고·소통 속도', short: '보고·소통',
      low: '중간보고 수시', high: '완성본 한 방',
      lowShort: '수시 보고', highShort: '완성본 한 방',
      match: '보고 주기와 공유 방식의 감각이 비슷해요.',
      gapHigh: '후보는 완성될 때까지 정리해서 한 번에 보고하는 쪽이에요. 대표님이 기대하는 수시 보고와 정면으로 부딪힐 수 있어요.',
      gapLow: '후보는 진행 중에도 자주 공유받아야 안심하는 쪽이에요. 완성본을 기다리는 대표님은 보고가 잦다고 느낄 수 있어요.',
      commHigh: '‘매일 오후 5시 한 줄 보고, 금요일 요약’처럼 최소 보고 주기를 숫자로 정해 주세요.',
      commLow: '‘급한 일은 바로, 나머지는 하루 두 번(12시·5시)만’처럼 보고 시간을 정해 주세요.',
      onboardHigh: '보고 주기를 숫자로 정해요 — “매일 오후 5시 한 줄, 금요일 요약”처럼.',
      onboardLow: '보고 횟수를 정해요 — “급한 일은 바로, 나머지는 하루 두 번”처럼.',
      qHigh: { q: '진행 중인 일을 상사가 “지금 어디까지 했어요?”라고 물으면 평소 어떻게 답하나요?', probes: ['완성 전에 공유하면 부담스러운 이유가 따로 있나요?', '어느 시점부터 중간 보고를 하는 게 편하다고 느끼나요?'] },
      qLow: { q: '업무를 하다가 사소한 것도 확인받고 싶어지는 순간이 있나요?', probes: ['어디까지는 내가 결정해도 된다고 느끼나요?', '보고 없이 진행했다가 어긋났던 경험이 있나요?'] },
      scenarioHigh: '입사 후 첫 주, 맡은 일이 예상보다 늦어졌을 때 상사에게 언제·어떻게 알렸는지 실제 경험 하나로 말씀해 주세요.',
      scenarioLow: '중간 보고 없이 끝까지 정리해서 보고하려다 일이 어긋났던 경험, 또는 반대로 자주 공유해서 좋았던 경험을 하나 들어 주세요.'
    },
    {
      key: 'deleg', name: '자율·지시 스타일', short: '자율·지시',
      low: '결과 중심 위임', high: '매뉴얼·체크리스트',
      lowShort: '결과 위임', highShort: '매뉴얼 관리',
      match: '어디까지 알아서 하고 어디부터 확인받을지의 감각이 비슷해요.',
      gapHigh: '후보는 단계별 지시와 체크리스트가 있어야 안심하는 쪽이에요. 결과 중심으로 위임하는 대표님과 부딪힐 수 있어요.',
      gapLow: '후보는 결과만 정해 주면 알아서 판단해 밀어붙이는 쪽이에요. 매뉴얼대로 챙기는 대표님은 ‘통제가 안 된다’고 느낄 수 있어요.',
      commHigh: '첫 두 달은 업무별 체크리스트를 함께 만들고, 세 번째 달부터 하나씩 떼어 주세요.',
      commLow: '‘어디까지는 알아서 결정해도 된다’는 위임 범위를 한 장으로 정리해 주세요.',
      onboardHigh: '업무별 체크리스트 1장을 함께 만들어요 — 단계와 완료 기준까지 적어서요.',
      onboardLow: '결정해도 되는 범위와 보고해야 하는 선을 한 장으로 정리해요.',
      qHigh: { q: '업무를 맡았을 때 지시가 어느 정도까지 구체적이어야 안심되나요?', probes: ['지시가 없으면 스스로 기준을 세울 수 없나요?', '매뉴얼이 없을 때 가장 먼저 하는 일은 무엇인가요?'] },
      qLow: { q: '상사가 “결과만 알려줘”라고 하고 손을 떼면, 어디까지 혼자 결정할 수 있다고 느끼나요?', probes: ['혼자 결정했다가 방향이 틀렸던 경험이 있나요?', '판단이 어려울 때 주변에 언제 도움을 요청하나요?'] },
      scenarioHigh: '매뉴얼이나 지시가 거의 없는 일을 맡아 본 경험이 있나요? 그때 첫 하루 동안 무엇을 했나요?',
      scenarioLow: '“알아서 해”라고만 하고 방법은 알려주지 않은 일을 맡아 본 경험이 있나요? 어디까지 혼자 정하고, 어디서 확인했나요?'
    },
    {
      key: 'feed', name: '갈등·피드백 방식', short: '피드백',
      low: '즉시 직설 피드백', high: '완충·1:1 조율',
      lowShort: '직설 피드백', highShort: '완충 조율',
      match: '좋은 말과 아쉬운 말을 전하는 방식의 온도가 비슷해요.',
      gapHigh: '후보는 부드럽게, 따로 불러 조율받는 쪽이에요. 그 자리에서 직설로 짚는 대표님의 피드백이 상처로 남을 수 있어요.',
      gapLow: '후보는 그 자리에서 직설적으로 말하는 편이에요. 완충형 대표님은 ‘분위기가 싸해진다’고 느낄 수 있어요.',
      commHigh: '사람들 앞에서는 칭찬만, 아쉬운 점은 반드시 1:1로 꺼내 주세요.',
      commLow: '그 자리에서 말하되 “좋은 점 한 가지 → 아쉬운 점 → 바라는 점” 순서를 지켜 주세요.',
      onboardHigh: '아쉬운 점은 사람들 앞이 아니라 1:1로, 말 꺼내기 전에 상대 기분을 한 번 확인해요.',
      onboardLow: '피드백은 “좋은 점 하나 → 아쉬운 점 하나 → 바라는 점 하나” 순서로 정해요.',
      qHigh: { q: '지적을 들어야 할 때, 어떤 방식으로 들어야 가장 잘 받아들일 수 있나요?', probes: ['사람들 앞에서 지적받으면 실제로 어떻게 반응하나요?', '불편한 이야기를 미루다가 더 커진 적이 있나요?'] },
      qLow: { q: '솔직한 말을 그 자리에서 해야 하는 상황, 말을 꺼내기 전에 보통 무엇을 생각하나요?', probes: ['상대가 상처받았을 때 본인은 어떻게 알게 되나요?', '“할 말은 한다”가 통하는 팀과 그렇지 않은 팀의 차이는 뭐라고 보시나요?'] },
      scenarioHigh: '상사가 회의 중에 내 의견을 그 자리에서 반대한 적이 있나요? 그 뒤 어떻게 행동했고, 기분은 어땠나요?',
      scenarioLow: '내 실수를 한참 뒤에 1:1로 조용히 알려준 상사가 있었다면, 그때 어떻게 받아들였나요? 그 자리에서 바로 들었다면 어땠을까요?'
    },
    {
      key: 'change', name: '돌발·변화 대응', short: '변화 대응',
      low: '즉흥 유연 돌파', high: '계획·원칙 준수',
      lowShort: '즉흥 돌파', highShort: '계획 준수',
      match: '계획이 틀어졌을 때 다시 움직이는 속도가 비슷해요.',
      gapHigh: '후보는 계획과 원칙을 지키는 쪽이에요. 즉석에서 방향을 바꾸는 대표님의 지시가 ‘자꾸 흔들린다’고 느껴질 수 있어요.',
      gapLow: '후보는 즉석에서 유연하게 바꾸는 쪽이에요. 계획과 절차를 중시하는 대표님과 부딪힐 수 있어요.',
      commHigh: '방향이 바뀌면 “왜 바뀌었는지 한 줄”을 함께 적어 주세요. 이유가 보이면 후보가 훨씬 빨리 따라옵니다.',
      commLow: '즉흥적으로 바꿀 때는 “이건 임시 조치야”라고 표시하고, 하루 안에 기준을 다시 적어 주세요.',
      onboardHigh: '변수가 생기면 바뀐 이유와 새 기준을 한 줄로 적어 서로 확인해요.',
      onboardLow: '즉석 변경은 “오늘 하루만” 같은 기한을 붙여서, 나중에 기준으로 굳지 않게 해요.',
      qHigh: { q: '진행하던 일이 갑자기 바뀌면, 어느 정도부터 스트레스를 받나요?', probes: ['계획이 깨졌을 때 첫 30분에 무엇을 하나요?', '즉석에서 바꿔야 하는 상황을 버텨 본 경험이 있나요?'] },
      qLow: { q: '일정에 없는 일이 들어왔을 때, 원래 하던 일은 어떻게 되나요?', probes: ['급하게 처리하다 빠뜨린 일이 있었나요?', '원칙 없이 움직인다고 느껴질 때 어떻게 확인하나요?'] },
      scenarioHigh: '이미 잡아 둔 계획이 하루 전에 뒤집힌 경험을 하나 들어 주세요. 그때 무엇부터 다시 정리했나요?',
      scenarioLow: '하던 일을 멈추고 즉석에서 방향을 바꿔 본 경험을 말씀해 주세요. 준비 없이 움직여서 어디서 막혔나요?'
    },
    {
      key: 'perf', name: '성과·시간 기준', short: '성과·시간',
      low: '몰입·마감 우선', high: '정시·지속가능',
      lowShort: '몰입·마감', highShort: '정시·지속',
      match: '마감을 대하는 태도와 일하는 리듬이 비슷해요.',
      gapHigh: '후보는 정시 퇴근과 꾸준함을 중시하는 쪽이에요. 몰입·마감을 우선하는 대표님은 ‘아쉽다’고 느낄 수 있어요.',
      gapLow: '후보는 몰입과 마감 우선 성향이에요. 정시 퇴근과 지속 가능성을 중시하는 대표님과 부딪힐 수 있어요.',
      commHigh: '마감 직전에만 집중력을 끌어올려야 하는 날을 미리 알려 주고, 그 대신 평소 정시 퇴근을 지켜 주세요.',
      commLow: '야근이 길어지면 “무엇 때문인지”를 함께 보고, 다음 주 일정에서 빼 줄 일을 정해 주세요.',
      onboardHigh: '중요한 마감이 있는 주를 미리 공유하고, 그 주에만 몰입할 수 있게 일정을 비워 줘요.',
      onboardLow: '야근이 이어지면 일정이 문제인지 방식이 문제인지 2주에 한 번 함께 점검해요.',
      qHigh: { q: '마감이 임박했는데 체력이 바닥이면, 어떻게 하시나요?', probes: ['남들보다 일찍 퇴근할 때 눈치가 보이지는 않나요?', '몰입해서 끝내야 하는 순간에 대한 기준은 무엇인가요?'] },
      qLow: { q: '정시 퇴근을 못 하는 날이 잦아지면, 무엇부터 돌아보시나요?', probes: ['야근이 길어질 때 스스로 아쉬운 점은 무엇인가요?', '몸이 지쳐 실수가 생겼던 경험이 있나요?'] },
      scenarioHigh: '마감이 몰린 한 주를 실제로 어떻게 보냈는지, 최근 사례로 말씀해 주세요. 정시 퇴근은 지켰나요?',
      scenarioLow: '큰 마감을 위해 평소보다 오래 몰입했던 최근 경험을 말씀해 주세요. 끝낸 뒤 몸과 다음 주는 어땠나요?'
    },
    {
      key: 'rel', name: '관계·팀 온도', short: '관계·온도',
      low: '프로페셔널 거리', high: '친밀한 동료 케미',
      lowShort: '거리 두기', highShort: '친밀 케미',
      match: '팀 안에서 어느 정도 가까워야 편한지의 감각이 비슷해요.',
      gapHigh: '후보는 친밀한 동료 관계를 원하는 쪽이에요. 거리를 두는 대표님은 ‘선을 넘는다’고 느낄 수 있어요.',
      gapLow: '후보는 프로페셔널한 거리를 원하는 쪽이에요. 친밀한 팀을 원하는 대표님은 ‘벽이 있다’고 느낄 수 있어요.',
      commHigh: '사적인 이야기와 업무 이야기의 경계를 첫 1:1에서 정해 두고, 회식도 참석 여부를 자유로 두세요.',
      commLow: '팀 분위기를 밝히는 인사·칭찬 같은 작은 표현은 남겨 두고, 개인 일은 먼저 묻지 않기로 해요.',
      onboardHigh: '업무 대화와 사적인 대화의 선을 첫 1:1에서 정하고, 참석은 자유로 둬요.',
      onboardLow: '인사·칭찬 같은 작은 표현은 남기고, 개인사는 먼저 묻지 않기로 해요.',
      qHigh: { q: '팀이 친목 중심으로 흘러가도 일의 집중도가 유지된다고 보시나요?', probes: ['사적인 부탁을 거절해야 할 때 어떻게 하나요?', '일과 개인 사이의 경계는 어디라고 생각하나요?'] },
      qLow: { q: '함께 일하는 사람과 어디까지 친해져야 편한가요?', probes: ['팀 회식·모임이 잦으면 어느 정도가 적당하다고 보시나요?', '직원의 고민을 들었을 때 어떤 선을 지키고 싶나요?'] },
      scenarioHigh: '팀 회식이나 개인 모임이 잦은 팀에서 어떻게 지냈는지, 최근 경험으로 말씀해 주세요.',
      scenarioLow: '친하게 지내던 동료에게 업무상 선을 그어야 했던 상황이 있었나요? 그때 어떻게 말했나요?'
    }
  ];

  /* ════════════════════════════════════════════════════════════════
     2. 질문 데이터 — 대표님 30문항 (6축 × 5), 지원자 20문항
     answer 0·1 = 왼쪽(low) 성향, 2·3 = 오른쪽(high) 성향
     ════════════════════════════════════════════════════════════════ */
  const CEO_RAW = [
    // 1. 보고·소통 속도 (0–4)
    ['직원이 맡은 일을 진행할 때, 대표님은 어느 쪽에 더 가깝나요?', '중간중간 짧게라도 진행 상황을 들어야 안심된다', '완성될 때까지 정리해서 한 번에 보고받는 게 깔끔하다'],
    ['회의 중 떠오른 아이디어를 직원에게 전할 때는?', '“지금 10분만 와서 얘기하자” 하고 바로 부른다', '“정리해서 메모로 남겨 줘, 다음 미팅에서 보자”고 한다'],
    ['직원이 “진행 중에 확인받고 싶어요”라고 하면?', '좋다, 초안 단계에서 얼마든지 확인받으라고 한다', '어느 정도 완성하고 물어봐야 서로 시간이 아깝지 않다고 한다'],
    ['업무 중 메신저·전화 응대는 어느 쪽인가요?', '궁금한 건 업무 중에 바로바로 물어봐도 된다', '집중할 땐 한 번에 모아서 답하는 게 편하다'],
    ['월요일 아침, 직원의 보고 방식은?', '이번 주 계획을 매일 아침 한 줄이라도 공유받는다', '주간 결과가 나온 금요일 보고 한 번이면 충분하다'],
    // 2. 자율·지시 스타일 (5–9)
    ['새 업무를 맡길 때, 대표님의 방식은?', '결과만 정해 주고 방법은 알아서 하게 맡긴다', '단계별로 할 일을 정해 주고 체크리스트를 함께 만든다'],
    ['직원이 시키지 않은 방식으로 더 좋은 결과를 가져오면?', '결과가 좋으면 과정은 상관없다, 잘했다고 한다', '방식이 달라졌으면 중간에 왜 바꿨는지 확인이 필요하다'],
    ['실수가 생기면 어떻게 하나요?', '결과로 판단하고, 같은 실수만 안 하면 된다', '어느 단계에서 어긋났는지 절차를 다시 점검해 기준을 만든다'],
    ['업무 우선순위가 겹쳐 직원이 판단해야 하면?', '알아서 판단하고 결과만 알려 달라고 한다', '내가 판단 기준을 알려주면 그 기준에 맞춰 처리하게 한다'],
    ['신입 직원의 첫 한 달은?', '일단 맡겨보고 부딪히며 배우게 한다', '업무별 매뉴얼과 체크리스트를 먼저 주고 따르게 한다'],
    // 3. 갈등·피드백 방식 (10–14)
    ['회의에서 직원의 제안이 별로라고 생각되면?', '그 자리에서 바로 “그건 아닌 것 같다”고 짚는다', '회의 뒤 1:1로 불러 이유를 듣고 조용히 말한다'],
    ['다른 직원들 앞에서 잘못을 지적해야 하는 상황이면?', '모두가 있는 자리에서 짚어야 반복되지 않는다', '사람 앞에서는 절대 짚지 않고 따로 불러 말한다'],
    ['실수한 직원에게 건네는 첫마디는?', '“이게 왜 이렇게 됐어?” 하고 원인부터 묻는다', '“많이 바빴지? 우선 괜찮은지 보자” 하고 시작한다'],
    ['감정이 상해 보이는 직원이 있으면?', '원인이 있으면 오늘 바로 풀어야 한다', '하루 정도 두고 상대가 정리한 뒤에 이야기한다'],
    ['피드백할 때 대표님의 스타일은?', '좋은 건 좋게, 나쁜 건 나쁘게 그 자리에서 말한다', '상대 기분과 타이밍을 먼저 보고 표현을 다듬어서 말한다'],
    // 4. 돌발·변화 대응 (15–19)
    ['내일 납품·강연 건에 돌발 변수가 생겼다면?', '일단 현장에서 임기응변으로 뚫고 본다', '원칙대로 대안 계획 A·B를 세우고 움직인다'],
    ['직원이 갑자기 “방향을 이렇게 바꾸자”고 제안하면?', '재밌네, 당장 해보자고 한다', '기존 일정과 기준에 맞는지 먼저 검토해 보자고 한다'],
    ['일정이 갑자기 당겨졌을 때는?', '오늘 밤 새도 밀어붙이면 된다', '범위를 줄이거나 일정을 조정하는 게 원칙이다'],
    ['직원이 “계획에 없던 일”을 벌이면?', '결과가 좋으면 변칙도 환영한다', '계획에 없으면 먼저 상의하고 승인받아야 한다'],
    ['평소 대표님의 업무 처리 방식은?', '즉석에서 결정하는 게 빠르고 좋다', '중요한 건 미리 정해 둔 룰대로 간다'],
    // 5. 성과·시간 기준 (20–24)
    ['중요한 마감이 내일 아침이라면?', '오늘 밤 늦게까지 붙어서라도 끝낸다', '퇴근 전에 끝낼 수 있게 낮부터 집중하고, 안 되면 일정을 협의한다'],
    ['직원이 정시 퇴근을 철저히 지키면?', '마감 전에 끝냈으면 뭐라 안 하지만 뭔가 아쉽다', '정시에 끝내는 게 오래 일하는 비결이라고 믿는다'],
    ['야근이 잦은 직원을 보면?', '열심히 하니까 그런 거지, 인정한다', '일하는 방식에 문제가 있으니 시간 안에 끝내도록 고쳐야 한다'],
    ['주말에 급한 업무 연락이 오면?', '당연히 확인하고 처리한다', '정말 불가피한 게 아니면 월요일에 본다'],
    ['성과를 평가할 때 더 중요한 것은?', '이번 마감을 얼마나 밀어붙였는지', '지치지 않고 오래 꾸준히 갔는지'],
    // 6. 관계·팀 온도 (25–29)
    ['퇴근 후 팀 회식·모임에 대해?', '일과 개인은 분리하는 게 편하다', '함께 밥 먹고 수다 떠는 시간이 팀을 굳게 한다'],
    ['직원의 사적인 고민을 알게 되면?', '업무에 집중하는 게 서로 편하다', '한 번쯤 들어주고 챙겨주는 게 당연하다'],
    ['사무실 분위기는 어느 쪽이 좋나요?', '존댓말과 적당한 거리, 프로페셔널하게', '농담도 오가고 서로 반말도 편하게'],
    ['직원 생일·기념일은 어떻게 하나요?', '챙기면 오히려 부담일 수 있어 넘어간다', '작은 선물이나 케이크라도 함께 챙긴다'],
    ['직원이 “집에 일이 있어요”라고 하면?', '업무 조정만 하고 원칙대로 처리한다', '“괜찮아요, 먼저 다녀오세요” 하며 내가 봐준다']
  ];
  const CEO_Q = CEO_RAW.map(function (r, i) {
    return { axis: Math.floor(i / 5), t: r[0], a: r[1], b: r[2] };
  });
  const CEO_COUNTS = [5, 5, 5, 5, 5, 5];

  const CAND_RAW = [
    // 0
    ['report', '맡은 일을 진행할 때 나는?', '중간중간 짧게라도 진행 상황을 공유한다', '완성될 때까지 정리해서 한 번에 보고한다'],
    // 1
    ['deleg', '새로운 일을 맡으면?', '방법은 내가 찾아서 결과로 보여준다', '단계별로 해야 할 일을 먼저 정해 받는 게 편하다'],
    // 2
    ['feed', '내 제안이 회의에서 “별로”라고 평가받는다면?', '그 자리에서 솔직하게 말해 주면 좋다', '시간을 두고 1:1로 부드럽게 말해 주면 좋다'],
    // 3
    ['change', '일정 중에 갑자기 변수가 생기면?', '일단 당장 할 수 있는 방법으로 뚫는다', '원칙과 계획을 다시 점검하고 차근차근 조정한다'],
    // 4
    ['perf', '일하는 시간 기준은?', '일이 끝날 때까지 몰입해서 끝내는 편이다', '정해진 시간 안에 집중해서 끝내는 편이다'],
    // 5
    ['rel', '회식·개인 모임에 대해?', '일과 개인은 분리하고 싶다', '동료들과 편하게 어울리며 친해지고 싶다'],
    // 6
    ['report', '업무 중 궁금한 게 생기면?', '일단 물어보고 진행한다', '혼자 찾아보고 정리된 것만 질문한다'],
    // 7
    ['deleg', '상사가 시킨 방식보다 더 좋은 방법이 떠오르면?', '더 좋다고 판단되면 바꿔서 진행하고 보고한다', '먼저 확인받고 지시대로 진행한다'],
    // 8
    ['feed', '내 실수를 누군가 지적할 때?', '돌려 말하는 것보다 바로 직설로 듣는 게 좋다', '사람들 앞에서는 아니고, 따로 불러 말해 주면 좋다'],
    // 9
    ['change', '계획에 없던 일이 갑자기 들어오면?', '유연하게 받아서 바로 처리에 들어간다', '기존 일정에 문제가 없는지 먼저 정리한다'],
    // 10
    ['perf', '정시 퇴근에 대한 생각은?', '마감이 임박하면 조금 늦어질 수 있다', '특별한 일이 없으면 정시 퇴근이 기본이다'],
    // 11
    ['rel', '어려운 일을 겪고 있을 때 주변에?', '가능하면 혼자 정리한다', '동료나 상사에게 편하게 얘기한다'],
    // 12
    ['report', '메신저·전화 응대는?', '업무 시간엔 되도록 바로 답장한다', '집중이 필요할 땐 모아뒀다가 한 번에 답한다'],
    // 13
    ['deleg', '우선순위가 겹칠 때?', '내가 판단해서 정하고 결과를 알린다', '기준을 확인받고 그대로 처리한다'],
    // 14
    ['feed', '솔직함과 배려 중 무엇을 먼저 챙기나요?', '틀린 건 틀렸다고 말하는 솔직함', '어떻게 받아들일지 보고 타이밍을 맞추는 배려'],
    // 15
    ['change', '마감이 촉박해지면?', '밤을 새워서라도 일단 밀어붙인다', '범위를 줄이거나 순서를 바꿔 현실적인 계획을 세운다'],
    // 16
    ['perf', '주말 밤에 상사에게 전화가 오면?', '일이면 받고 처리한다', '정말 급한 게 아니면 월요일에 확인한다'],
    // 17
    ['rel', '사무실 대화 분위기는?', '적당한 거리와 존중이 편하다', '농담과 반말이 오가는 편안함이 좋다'],
    // 18
    ['report', '상사가 보고 시점을 정해 주지 않으면?', '내가 주기적으로 중간 보고를 잡는다', '중간에 불릴 때까지 완성에 집중한다'],
    // 19
    ['rel', '상사에게 바라는 한 가지는?', '일과 개인 사이의 선을 지켜주는 것', '내 하루와 상태를 챙겨주는 것']
  ];
  const AXIS_INDEX = {};
  AXES.forEach(function (ax, i) { AXIS_INDEX[ax.key] = i; });
  const CAND_Q = CAND_RAW.map(function (r) {
    return { axis: AXIS_INDEX[r[0]], t: r[1], a: r[2], b: r[3] };
  });
  const CAND_COUNTS = [4, 3, 3, 3, 3, 4];
  const CAND_SUBJ = '가장 일하기 편했던 상사·동료는 어떤 사람이었나요?';

  /* ════════════════════════════════════════════════════════════════
     3. 대표님이 제일 못 참는 직원 유형 Top 1
     ════════════════════════════════════════════════════════════════ */
  const KILLERS = [
    {
      key: 'late', label: '연락 두절·늦은 보고형', sub: '중간 공유 없이 잠수 타다가 뒤늦게 나타나는 유형',
      risk: function (a) { return a[0] / 100; },
      alert: function (a) { return '대표님이 제일 못 참는 유형은 ‘연락 두절·늦은 보고형’. 후보는 완성본을 한 번에 보고하는 쪽(' + a[0] + '점)이라, 바쁜 시기에 연락이 뜸해지면 정확히 이 지점에서 부딪힐 수 있어요.'; },
      check: '진행 중 공유가 어느 시점부터 가능한지 확인',
      probe: '오늘 오전에 시작한 일이 예상보다 오래 걸릴 때, 점심 전에 상사에게 뭐라고 말할 것 같아요?',
      probes: ['보고를 미루게 되는 진짜 이유는 무엇인가요?', '일정이 밀렸을 때 가장 먼저 연락하는 기준은요?'],
      tip: '중간 보고 기준을 문자로 남기세요 — “오늘 오후 5시 한 줄, 막히면 30분 안에 연락”처럼 숫자로 합의해요.'
    },
    {
      key: 'excuse', label: '핑계·책임 회피형', sub: '일이 틀어지면 남 탓·상황 탓부터 하는 유형',
      risk: function (a) { return (a[2] + a[4]) / 200; },
      alert: function (a) { return '대표님이 제일 못 참는 유형은 ‘핑계·책임 회피형’. 후보는 갈등을 완충하려 하고(완충 조율 ' + a[2] + '점) 일정을 지키는 쪽(' + a[4] + '점)이라, 일이 어긋난 순간 원인을 흐리는 말로 비칠 수 있어요.'; },
      check: '“내 책임”을 먼저 말하는지 확인',
      probe: '지난해 일 중 가장 크게 틀어졌던 일은 무엇이었고, 그때 본인 책임은 어디까지였다고 생각하나요?',
      probes: ['그 상황에서 가장 먼저 바꿨던 내 행동은 무엇이었나요?', '변명이 아니라 원인을 말할 때 가장 중요한 건 무엇이라고 보나요?'],
      tip: '결과가 어긋났을 때 “원인 → 내 책임 → 다음 조치” 순서로 말하는 10분 회고를 함께 해 보세요.'
    },
    {
      key: 'stubborn', label: '시켜도 안 바꾸는 고집형', sub: '지시를 받아도 자기 방식만 고집하는 유형',
      risk: function (a) { return (a[3] + (100 - a[1])) / 200; },
      alert: function (a) { return '대표님이 제일 못 참는 유형은 ‘시켜도 안 바꾸는 고집형’. 후보는 원칙을 지키고(계획 준수 ' + a[3] + '점) 스스로 판단해 밀어붙이는 쪽(' + (100 - a[1]) + '점)이라, 방향이 다를 때 고집으로 비칠 수 있어요.'; },
      check: '지시와 본인 판단이 다를 때 어떻게 하는지 확인',
      probe: '상사가 다른 방식을 제안했는데 본인이 더 낫다고 확신하면, 어떻게 하시겠어요?',
      probes: ['실제로 내 방식이 틀렸다고 확인됐을 때는 어떻게 하시나요?', '바꾸기까지 얼마만큼의 근거가 있어야 하나요?'],
      tip: '“다르게 해보자”는 지시를 받았을 때 48시간 안에 시도해 보고 결과로 이야기하는 규칙을 정해 두세요.'
    },
    {
      key: 'sloppy', label: '디테일 대충·실수 반복형', sub: '빠르게는 하는데 작은 실수가 계속 나오는 유형',
      risk: function (a) { return ((100 - a[4]) + (100 - a[3])) / 200; },
      alert: function (a) { return '대표님이 제일 못 참는 유형은 ‘디테일 대충·실수 반복형’. 후보는 속도와 유연함 쪽(몰입·마감 ' + a[4] + '점 · 즉흥 돌파 ' + (100 - a[3]) + '점)이라, 바쁜 날에 작은 실수가 반복될 수 있어요.'; },
      check: '마감 전 스스로 확인하는 루틴이 있는지 확인',
      probe: '빠르게 해야 하는 일과 꼼꼼하게 해야 하는 일이 겹칠 때, 무엇을 먼저 놓치나요?',
      probes: ['최근에 같은 실수를 반복했던 일은 무엇이었나요?', '마감 직전에 스스로 확인하는 루틴이 있나요?'],
      tip: '제출 전 스스로 점검하는 체크리스트 3줄을 첫 달에 함께 만들어요.'
    },
    {
      key: 'blunt', label: '눈치 없이 직설·분위기 싸함형', sub: '맞는 말이어도 분위기를 싸하게 만드는 유형',
      risk: function (a) { return ((100 - a[2]) + (100 - a[5])) / 200; },
      alert: function (a) { return '대표님이 제일 못 참는 유형은 ‘눈치 없이 직설·분위기 싸함형’. 후보는 솔직하고 거리를 두는 쪽(직설 피드백 ' + (100 - a[2]) + '점 · 프로페셔널 거리 ' + (100 - a[5]) + '점)이라, 회의에서 한마디가 분위기를 싸하게 할 수 있어요.'; },
      check: '솔직함과 배려 중 무엇을 먼저 챙기는지 확인',
      probe: '회의에서 동료의 제안이 틀렸다고 확신하면, 그 자리에서 바로 말하는 편인가요?',
      probes: ['그 말이 상대에게 어떻게 들릴지 생각해 본 적이 있나요?', '솔직함과 배려 중 무엇을 먼저 챙기시나요?'],
      tip: '피드백 전에 “좋은 점 한 가지 → 아쉬운 점 → 바라는 점” 순서를 함께 연습해요.'
    },
    {
      key: 'passive', label: '수동적·매번 물어보는 의존형', sub: '하나하나 다 물어봐야 움직이는 유형',
      risk: function (a) { return (a[1] + a[3]) / 200; },
      alert: function (a) { return '대표님이 제일 못 참는 유형은 ‘수동적·매번 물어보는 의존형’. 후보는 매뉴얼과 원칙이 있어야 안심하는 쪽(매뉴얼 ' + a[1] + '점 · 계획 준수 ' + a[3] + '점)이라, 지시가 없으면 멈춰 서는 모습으로 보일 수 있어요.'; },
      check: '지시 없이 판단해 처리해 본 경험이 있는지 확인',
      probe: '지시 없이 판단해서 처리하다가 혼나 본 경험이 있나요? 그때 어떻게 하셨어요?',
      probes: ['무엇을 결정할 수 있고 무엇은 물어봐야 한다고 생각하나요?', '한 번도 안 해본 일이 주어지면 첫 30분에 무엇을 하나요?'],
      tip: '“이건 물어보지 말고 결정해도 된다”는 범위를 3개 적어 위임해 보세요.'
    }
  ];

  /* ════════════════════════════════════════════════════════════════
     4. 유틸
     ════════════════════════════════════════════════════════════════ */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var view = $('#view');
  var toastEl = $('#toast');
  var headNote = $('#headNote');
  var headHome = $('#headHome');
  var toastTimer = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(t) {
    var d = new Date(t || Date.now());
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }
  function fmtDateInput(ymd) {
    if (!ymd || ymd.length !== 8) return '';
    return ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8);
  }
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2400);
  }
  function copyText(text, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(okMsg || '복사했어요.'); }
      catch (e) { toast('복사가 안 됐어요. 길게 눌러 직접 복사해 주세요.'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg || '복사했어요.'); }, fallback);
    } else fallback();
  }
  function baseUrl() { return location.origin + location.pathname; }

  /* ── 인코딩: UTF-8 → base64url ── */
  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(s) {
    s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function encodePayload(o) { return b64urlEncode(JSON.stringify(o)); }
  function decodePayload(s) { return JSON.parse(b64urlDecode(s)); }

  /* ── localStorage ── */
  var LS_CEO = 'ceofit.v1.ceo';
  var LS_BOARD = 'ceofit.v1.board';
  function loadJSON(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function loadCEO() { var o = loadJSON(LS_CEO, null); return o && o.ceo ? o : null; }
  function loadBoard() { var b = loadJSON(LS_BOARD, []); return Array.isArray(b) ? b : []; }
  function saveBoard(list) { saveJSON(LS_BOARD, list); }

  /* ════════════════════════════════════════════════════════════════
     4-B. 유료 심층 리포트 — 결제(포트원 V2 + 이지페이(KICC)) · 잠금 해제
     - 상품: 심층 리포트 1건 19,000원 (PAY.PRICE) · 5명 패키지 69,000원(건당 13,800원 · 27% 할인)은 도입 문의 안내만
     - 결제 검증: saju-payment 워커 /verify-payment 에 product:'ceo-fit' 으로 요청
       → 서버가 포트원에서 결제를 다시 조회해 금액(19,000원)·상태(PAID)를 확인한 뒤에만 ok
     - 잠금 해제 기록: 이 브라우저 localStorage(ceofit.v1.paid)에 리포트 링크(enc)별로 저장
     ════════════════════════════════════════════════════════════════ */
  var LS_PAID = 'ceofit.v1.paid';
  /* 베타 무료 모드 스위치 — true면 잠금 해제가 결제 없이 ‘베타 무료’ 모달로 열린다.
     false로 바꾸면 아래 이지페이(KICC) 결제 코드는 그대로 살아 있어 즉시 19,000원 유료로 복귀한다. */
  var BETA_FREE = true;
  var PAY = {
    STORE_ID: 'store-1884eb8a-c506-4d95-af9c-c3e742cbd981',
    CHANNEL_KEY: 'channel-key-24d6cfdf-43c8-4691-a8c9-8e8078984475',
    VERIFY_URL: 'https://saju-payment.saju-jungjinyoung.workers.dev/verify-payment',
    PRODUCT: 'ceo-fit',
    PRICE: 19000,
    PRICE_PACK5: 69000,
    PRICE_PACK5_PER: 13800,
    PRICE_PACK5_OFF: 27,
    NAME: '결에 맞는 사람 · 협업 케미 심층 리포트',
    BIZ: {
      name: '스마일브라더', ceo: '정진영', num: '661-48-00393',
      mopt: '제2026-서울중랑-0639호',
      addr: '서울특별시 중랑구 동일로129길 35, 2층 태능에셈빌 215-212호',
      tel: '010-8544-7009', mail: 'star1010245@gmail.com',
      bank: '신한은행 110-378-485990 · 예금주 정진영'
    }
  };
  function fmtWon(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function reportKey(enc) {
    enc = String(enc || '');
    var h = 5381;
    for (var i = 0; i < enc.length; i++) h = (((h << 5) + h) ^ enc.charCodeAt(i)) >>> 0;
    return 'r' + h.toString(36) + '-' + enc.length;
  }
  function paidMap() {
    var m = loadJSON(LS_PAID, {});
    return (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};
  }
  function paidRecord(enc) { return paidMap()[reportKey(enc)] || null; }
  function savePaid(enc, rec) {
    var m = paidMap();
    m[reportKey(enc)] = rec;
    return saveJSON(LS_PAID, m);
  }
  var portOnePromise = null;
  function loadPortOne() {
    if (window.PortOne && window.PortOne.requestPayment) return Promise.resolve(window.PortOne);
    if (portOnePromise) return portOnePromise;
    portOnePromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://cdn.portone.io/v2/browser-sdk.js';
      s.async = true;
      s.onload = function () {
        if (window.PortOne && window.PortOne.requestPayment) resolve(window.PortOne);
        else { portOnePromise = null; reject(new Error('sdk')); }
      };
      s.onerror = function () { portOnePromise = null; reject(new Error('sdk-load')); };
      document.head.appendChild(s);
    });
    return portOnePromise;
  }

  /* ════════════════════════════════════════════════════════════════
     5. 삼주(년·월·일 6글자) 참고 계산 — 출생시간 없음 · 절기표(KST) 기반
     ════════════════════════════════════════════════════════════════ */
  var GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var GAN_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var GAN_EL = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  var ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var ZHI_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ZHI_EL = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var EL_ORDER = ['목', '화', '토', '금', '수'];
  var DATA = window.CEO_FIT_DATA || { jieqi: {}, lunar: {} };

  /* 음력 → 양력 (한국천문연구원 음양력 표 기반, 평달) */
  function lunarToSolar(y, m, d) {
    var T = DATA.lunar || {};
    var a = T[y];
    if (!a) return { error: '음력 변환은 1925~2025년 사이만 지원해요.' };
    function isLeapY(yy) { return (yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0; }
    function solarDim(yy, mm) { return mm === 2 ? (isLeapY(yy) ? 29 : 28) : [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mm - 1]; }
    function dayNo(yy, mm, dd) { return Math.round(Date.UTC(yy, mm - 1, dd) / 86400000); }
    var leapMonth = a[2];
    // 음력 달 길이: 비트 n이 1이면 30일
    var dim = (a[3] & (1 << (m - 1))) ? 30 : 29;
    if (!(m >= 1 && m <= 12)) return { error: '음력 달은 1~12월만 있어요.' };
    if (!(d >= 1 && d <= dim)) return { error: y + '년 음력 ' + m + '월은 ' + dim + '일까지예요.' };
    var n = dayNo(y, a[0], a[1]);
    for (var mm = 1; mm <= 12; mm++) {
      var days = (a[3] & (1 << (mm - 1))) ? 30 : 29;
      if (mm === m) { n += d - 1; break; }
      n += days;
      if (leapMonth === mm) n += a[4] ? 30 : 29; // 윤달은 평달 뒤에 온다
    }
    var dt = new Date(n * 86400000);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }

  /* 생년월일 문자열 YYYYMMDD + 양력/음력 → 양력 {y,m,d} */
  function resolveBirth(bd, bc) {
    if (!bd || String(bd).length !== 8) return { missing: true };
    var y = +bd.slice(0, 4), m = +bd.slice(4, 6), d = +bd.slice(6, 8);
    if (bc === 'l') {
      var s = lunarToSolar(y, m, d);
      if (s.error) return { error: s.error };
      return { y: s.y, m: s.m, d: s.d, note: '음력 ' + y + '.' + pad2(m) + '.' + pad2(d) + ' → 양력 ' + s.y + '.' + pad2(s.m) + '.' + pad2(s.d) + ' (평달 기준)' };
    }
    return { y: y, m: m, d: d, note: '양력 ' + y + '.' + pad2(m) + '.' + pad2(d) };
  }

  /* 양력 (y,m,d) → 삼주(년·월·일) 계산. 절기표(KST 입절 시각) 기준, 출생시간은 정오로 가정 */
  function sajuOf(y, m, d) {
    if (!(DATA.jieqi[String(y)] && DATA.jieqi[String(y - 1)])) return null;
    var names = ['소한', '입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설'];
    var terms = [];
    [y - 1, y, y + 1].forEach(function (yy) {
      var row = DATA.jieqi[String(yy)];
      if (!row) return;
      for (var i = 0; i < 12; i++) {
        var s = row[i]; // "MMDDTHHmm" (KST)
        var mm = +s.slice(0, 2), dd = +s.slice(2, 4), hh = +s.slice(5, 7), mi = +s.slice(7, 9);
        terms.push({ name: names[i], idx: i, t: Date.UTC(yy, mm - 1, dd, hh - 9, mi) });
      }
    });
    terms.sort(function (a, b) { return a.t - b.t; });
    var tBirth = Date.UTC(y, m - 1, d, 12 - 9, 0); // 정오(KST) 가정
    var last = terms[0];
    for (var i = 0; i < terms.length; i++) if (terms[i].t <= tBirth) last = terms[i];
    // 입춘(그 해 KST 기준)을 지났으면 그 해가 사주년, 아니면 전 년도
    var lichun = null;
    for (var j = 0; j < terms.length; j++) {
      if (terms[j].name === '입춘' && new Date(terms[j].t + 9 * 3600000).getUTCFullYear() === y) { lichun = terms[j]; break; }
    }
    var sajuYear = (lichun && tBirth >= lichun.t) ? y : y - 1;
    var ys = ((sajuYear - 4) % 10 + 10) % 10;
    var yb = ((sajuYear - 4) % 12 + 12) % 12;
    var mb = (last.idx + 1) % 12; // 소한(0)→丑(1), 입춘(1)→寅(2), …, 대설(11)→子(0)
    var ms = ((((ys % 5) * 2 + 2) % 10) + ((mb - 2 + 12) % 12)) % 10;
    var di = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 1)) / 86400000); // 1900-01-01 = 甲戌
    var ds = ((di % 10) + 10) % 10;
    var db = (((di + 10) % 12) + 12) % 12;
    var el = { '목': 0, '화': 0, '토': 0, '금': 0, '수': 0 };
    [ys, ms, ds].forEach(function (g) { el[GAN_EL[g]]++; });
    [yb, mb, db].forEach(function (z) { el[ZHI_EL[z]]++; });
    return {
      year: { s: ys, b: yb, ganji: GAN[ys] + ZHI[yb], ko: GAN_KO[ys] + ZHI_KO[yb], el: GAN_EL[ys] + '·' + ZHI_EL[yb] },
      month: { s: ms, b: mb, ganji: GAN[ms] + ZHI[mb], ko: GAN_KO[ms] + ZHI_KO[mb], el: GAN_EL[ms] + '·' + ZHI_EL[mb] },
      day: { s: ds, b: db, ganji: GAN[ds] + ZHI[db], ko: GAN_KO[ds] + ZHI_KO[db], el: GAN_EL[ds] + '·' + ZHI_EL[db] },
      dayStem: ds, dayBranch: db, elements: el, solar: { y: y, m: m, d: d }
    };
  }

  function sajuRelation(cs, vs) {
    var gen = { '목': '화', '화': '토', '토': '금', '금': '수', '수': '목' };
    var ctrl = { '목': '토', '토': '수', '수': '화', '화': '금', '금': '목' };
    var ce = GAN_EL[cs.dayStem], ve = GAN_EL[vs.dayStem];
    var stemLine;
    if ((cs.dayStem + 5) % 10 === vs.dayStem) stemLine = '일간 ' + GAN[cs.dayStem] + '·' + GAN[vs.dayStem] + ' 천간합 — 말이 통하고 서로의 부족한 결을 채워주는 짝이에요.';
    else if (ce === ve) stemLine = '일간이 둘 다 ' + ce + ' — 같은 결이라 서로의 속도를 잘 알아요. 다만 같은 고집이 겹치면 양보가 어려울 수 있어요.';
    else if (gen[ce] === ve) stemLine = '대표님의 ' + ce + ' 기운이 지원자의 ' + ve + ' 기운을 키워주는 관계 — 대표님이 밀어주고 지원자가 성장하는 결이에요.';
    else if (gen[ve] === ce) stemLine = '지원자의 ' + ve + ' 기운이 대표님의 ' + ce + ' 기운을 채워주는 관계 — 지원자가 대표님의 빈자리를 받쳐주는 결이에요.';
    else if (ctrl[ce] === ve) stemLine = '대표님의 ' + ce + ' 기운이 지원자의 ' + ve + ' 기운을 누르는 관계 — 지도가 강해지면 지원자가 위축될 수 있어요.';
    else stemLine = '지원자의 ' + ve + ' 기운이 대표님의 ' + ce + ' 기운을 누르는 관계 — 지원자가 할 말을 할 때 기 싸움이 생길 수 있어요.';

    var b1 = cs.dayBranch, b2 = vs.dayBranch;
    var yukhap = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
    var chung = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
    var samhap = [[8, 0, 4], [2, 6, 10], [11, 3, 7], [5, 9, 1]];
    function pair(arr, x, y) { return arr.some(function (p) { return (p[0] === x && p[1] === y) || (p[0] === y && p[1] === x); }); }
    var branchLine;
    if (pair(yukhap, b1, b2)) branchLine = '일지 육합 — 생활 리듬과 일하는 템포가 은근히 잘 맞아요.';
    else if (pair(chung, b1, b2)) branchLine = '일지 충 — 생활 습관에서 부딪히기 쉬워요. 규칙을 정해 두면 오히려 선명해져요.';
    else if (samhap.some(function (g) { return g.indexOf(b1) >= 0 && g.indexOf(b2) >= 0; })) branchLine = '일지 삼합 — 같은 방향으로 힘을 모으기 좋은 결이에요.';
    else if (b1 === b2) branchLine = '일지가 같음 — 서로 많이 닮아 편하지만, 같은 약점도 함께 나타날 수 있어요.';
    else branchLine = '일지가 서로 다른 결 — 부딪힘이 적고 무난한 조합이에요.';

    var ceoVals = EL_ORDER.map(function (e) { return cs.elements[e]; });
    var candVals = EL_ORDER.map(function (e) { return vs.elements[e]; });
    var missing = EL_ORDER.filter(function (e) { return cs.elements[e] === 0; });
    var filled = missing.filter(function (e) { return vs.elements[e] >= 1; });
    var compLine;
    if (missing.length && filled.length) {
      compLine = '대표님에게 없는 ' + filled.join('·') + ' 기운을 지원자가 ' + filled.map(function (e) { return vs.elements[e]; }).join('·') + '개 갖고 있어요 — 그 빈자리를 채워주는 결이에요.';
    } else if (missing.length) {
      compLine = '대표님에게 없는 ' + missing.join('·') + ' 기운을 지원자도 갖고 있지 않아요. 두 사람 모두 그 기운은 팀의 다른 자리에서 채우면 좋아요.';
    } else {
      var minC = Math.min.apply(null, ceoVals);
      var maxV = Math.max.apply(null, candVals);
      var weak = EL_ORDER.filter(function (e) { return cs.elements[e] === minC; });
      var strong = EL_ORDER.filter(function (e) { return vs.elements[e] === maxV && vs.elements[e] >= 2; });
      if (strong.length && strong.some(function (e) { return weak.indexOf(e) >= 0; })) {
        compLine = '대표님에게 가장 적은 ' + weak.join('·') + ' 기운을 지원자는 ' + strong.join('·') + ' 쪽에서 보태줄 수 있어요.';
      } else {
        compLine = '두 사람의 오행이 크게 치우치지 않아 서로 부담을 주지 않는 결이에요.';
      }
    }
    return { stemLine: stemLine, branchLine: branchLine, compLine: compLine };
  }

  /* ════════════════════════════════════════════════════════════════
     6. 분석 — 6축 점수·차이·케미 지수·마찰·질문·팁
     ════════════════════════════════════════════════════════════════ */
  function calcAxes(ans, counts) {
    var out = [], k = 0;
    for (var i = 0; i < 6; i++) {
      var sum = 0, n = counts[i];
      for (var j = 0; j < n; j++) sum += (ans[k++] != null ? ans[k - 1] : 1.5);
      out.push(Math.round(sum / n / 3 * 100));
    }
    return out;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fitLabel(score) {
    if (score >= 85) return '매우 편한 조합 — 큰 충돌 없이 바로 손발을 맞출 수 있어요.';
    if (score >= 70) return '잘 맞는 편 — 두어 가지만 미리 맞추면 오래 편해요.';
    if (score >= 55) return '기준만 맞추면 좋은 조합 — 면접에서 아래 지점을 꼭 확인하세요.';
    return '확인할 지점이 많은 조합 — 맞춤 면접 질문 16개로 기준을 먼저 맞춰보세요.';
  }
  function poleWord(ax, v) { return v < 45 ? ax.low : (v > 55 ? ax.high : '중간'); }
  function archetypeName(scores) {
    var idx = [0, 1, 2, 3, 4, 5].slice().sort(function (a, b) { return Math.abs(scores[b] - 50) - Math.abs(scores[a] - 50); });
    var parts = [];
    for (var i = 0; i < idx.length && parts.length < 3; i++) {
      var k = idx[i], s = scores[k];
      if (Math.abs(s - 50) < 8) continue;
      parts.push(s >= 50 ? AXES[k].highShort : AXES[k].lowShort);
    }
    if (!parts.length) parts.push('균형 잡힌 중도');
    return parts.join(' · ') + '형';
  }

  function analyze(C, V) {
    var ceo = calcAxes(C.a, CEO_COUNTS);
    var cand = calcAxes(V.a, CAND_COUNTS);
    var gaps = AXES.map(function (ax, i) {
      return { i: i, key: ax.key, gap: cand[i] - ceo[i], abs: Math.abs(cand[i] - ceo[i]), dir: cand[i] - ceo[i] >= 0 ? 'high' : 'low' };
    });
    var sorted = gaps.slice().sort(function (a, b) { return b.abs - a.abs; });
    var killer = KILLERS[C.k] || KILLERS[0];
    var risk = clamp(killer.risk(cand), 0, 1);
    var meanAbs = gaps.reduce(function (s, g) { return s + g.abs; }, 0) / 6;
    var fit = clamp(Math.round(100 - meanAbs * 0.9 - risk * 8), 5, 100);

    // 마찰 3가지: 가장 큰 축 차이 2개 + 제일 못 참는 유형
    var alerts = [];
    for (var i = 0; i < 2; i++) {
      var g = sorted[i], ax = AXES[g.i];
      var txt = (g.abs >= 8) ? (g.dir === 'high' ? ax.gapHigh : ax.gapLow)
        : '차이는 크지 않지만(' + g.abs + '점) ' + (g.dir === 'high' ? ax.gapHigh : ax.gapLow);
      alerts.push({
        kind: 'gap', i: g.i,
        title: ax.name + ' 차이 ' + g.abs + '점',
        sub: '대표님 ' + ceo[g.i] + '점(' + poleWord(ax, ceo[g.i]) + ') · 지원자 ' + cand[g.i] + '점(' + poleWord(ax, cand[g.i]) + ')',
        text: txt,
        check: g.dir === 'high' ? ax.commHigh : ax.commLow
      });
    }
    alerts.push({
      kind: 'killer',
      title: '제일 못 참는 유형 · ' + killer.label,
      sub: '대표님이 고른 1순위 못 참는 유형과 후보의 겹침 위험도 ' + Math.round(risk * 100) + '%',
      text: killer.alert(cand),
      check: killer.check
    });

    // 깊은 면접 질문 16개 = 핵심 질문 6개 + 꼬리 질문 10개
    //   핵심 5개: 축 차이 상위 질문 + 제일 못 참는 유형 질문(항상 포함), 각각 꼬리 질문 2개(합 10개)
    //   핵심 1개: 가장 큰 차이 축을 실제 경험으로 확인하는 실전 질문(꼬리 없음)
    //   무료 맛보기 2개: 가장 차이 큰 축 2곳의 핵심 질문 → 나머지 14개(핵심 4 + 꼬리 10)는 잠금 해제 후 공개
    var gapPool = gaps.map(function (g) {
      var ax = AXES[g.i];
      var src = g.dir === 'high' ? ax.qHigh : ax.qLow;
      return {
        kind: 'axis',
        tag: ax.name, q: src.q, probes: src.probes,
        why: ax.name + ' 차이 ' + g.abs + '점 — ' + (g.dir === 'high' ? '지원자가 더 ‘' + ax.high + '’ 쪽' : '지원자가 더 ‘' + ax.low + '’ 쪽'),
        score: g.abs, axisKey: ax.key, axisIndex: g.i, dir: g.dir, free: false
      };
    });
    var gapSorted = gapPool.slice().sort(function (a, b) { return b.score - a.score; });
    var killerQ = {
      kind: 'killer',
      tag: '제일 못 참는 유형', q: killer.probe, probes: killer.probes,
      why: '대표님 1순위 못 참는 유형 · ' + killer.label + ' (겹침 위험 ' + Math.round(risk * 100) + '%)',
      score: 70 + risk * 25, axisKey: 'killer', free: false
    };
    var pool = gapPool.concat([killerQ]);
    pool.sort(function (a, b) { return b.score - a.score; });
    var core = pool.slice(0, 5);
    if (!core.some(function (q) { return q.axisKey === 'killer'; })) {
      core[4] = killerQ;
    }
    // 무료 맛보기 2개 = 가장 차이 큰 축 2곳의 핵심 질문
    var freeQuestions = gapSorted.slice(0, 2);
    freeQuestions.forEach(function (q) { q.free = true; });

    // 실전 질문 1개: 가장 큰 차이 축 + 제일 못 참는 유형을 실제 경험으로 검증
    var gBig = sorted[0], axBig = AXES[gBig.i];
    var scenarioQ = {
      kind: 'scenario',
      tag: '실전 질문 · ' + axBig.name,
      q: gBig.dir === 'high' ? axBig.scenarioHigh : axBig.scenarioLow,
      probes: [],
      why: '가장 큰 차이인 ' + axBig.name + '(' + gBig.abs + '점)을 실제 경험으로 확인 · 대표님 1순위 못 참는 유형 ‘' + killer.label + '’과 겹치는지 함께 봅니다',
      score: gBig.abs, axisKey: axBig.key, free: false
    };
    var restCore = core.filter(function (q) { return freeQuestions.indexOf(q) < 0; })
      .sort(function (a, b) { return b.score - a.score; });
    var questions = freeQuestions.concat(restCore, [scenarioQ]);

    // 3개월 온보딩·피드백 팁
    var g1 = sorted[0], g2 = sorted[1], ax1 = AXES[g1.i], ax2 = AXES[g2.i];
    var tips = [
      { month: '1개월 차', title: '기준 맞추기 · ' + ax1.short, text: (g1.dir === 'high' ? ax1.onboardHigh : ax1.onboardLow) + ' 첫 주 1:1에서 서로의 기준을 말로 확인하고, 합의한 내용은 문자나 메모로 남겨 두세요.' },
      { month: '2개월 차', title: '피드백 리듬 · ' + ax2.short, text: (g2.dir === 'high' ? ax2.onboardHigh : ax2.onboardLow) + ' 2주에 한 번 10분, “잘하고 있는 것 한 가지 · 바라는 것 한 가지”를 주고받는 자리를 잡아 두세요.' },
      { month: '3개월 차', title: '자율 확장 · ' + killer.label, text: killer.tip + ' 3개월 차 1:1에서 이 부분이 다시 보이지 않는지 함께 점검하세요.' }
    ];

    return {
      ceo: ceo, cand: cand, gaps: gaps, sorted: sorted, killer: killer, killerIndex: C.k, risk: risk,
      meanAbs: meanAbs, fit: fit, fitText: fitLabel(fit), alerts: alerts, questions: questions, tips: tips,
      freeQuestions: freeQuestions, qCounts: { core: 6, probes: 10, total: 16 },
      ceoArch: archetypeName(ceo), candArch: archetypeName(cand)
    };
  }

  /* ════════════════════════════════════════════════════════════════
     7. 화면 상태
     ════════════════════════════════════════════════════════════════ */
  var state = {
    screen: 'landing', // landing | ceo | candidate | report
    ceoStage: 'info', // info | q | killer | done
    ceoDraft: null,     // { info, answers[30], killer, page }
    ceoObj: null,
    ceoEncP: null,
    candC: null,
    candEncP: null,
    candStage: 'intro', // intro | q | subj | done
    candDraft: null,     // { nm, ph, bd, bc, agree, answers[20], subj, page }
    candResultEnc: null,
    report: null         // { C, V, an, enc }
  };

  function resetHeaderForLanding() {
    headNote.hidden = false;
    headNote.textContent = '이력서로는 안 보이는 ‘부딪힘’과 맞춤 면접 질문 16개';
    headHome.hidden = true;
  }
  function resetHeaderForCeo() {
    headNote.hidden = false;
    headNote.textContent = '대표님 진단 · 30문항 + 마지막 1문항';
    headHome.hidden = true;
  }
  function resetHeaderForCandidate() {
    headNote.hidden = true;
    headHome.hidden = true;
  }
  function resetHeaderForReport(C) {
    headNote.hidden = false;
    headNote.textContent = '대표님 전용 심층 리포트 · 지원자에게 보이지 않아요';
    headHome.hidden = false;
    headHome.textContent = '대표님 화면으로';
    headHome.setAttribute('href', './?mode=ceo');
  }

  /* ════════════════════════════════════════════════════════════════
     8. 랜딩
     ════════════════════════════════════════════════════════════════ */
  function landingHTML() {
    var saved = loadCEO();
    var board = loadBoard();
    return '' +
      '<section class="hero">' +
        '<div class="hero-grid">' +
          '<div class="hero-copy">' +
            '<div class="kicker hero-kicker">대표님 전용 <span class="k-sep">·</span> <span class="k-sub">6축 협업 케미 진단</span></div>' +
            '<h1>잘못 뽑아서 3개월 만에<br><em>나가는 비용 절감</em></h1>' +
            '<div class="hero-loss" id="heroLoss" aria-label="잘못 뽑았을 때의 손실과 사전 점검 비용 비교">' +
              '<div class="hl-side hl-bad">' +
                '<span class="hl-cap">잘못 뽑으면</span>' +
                '<span class="hl-num">최소 800~1,000만<span class="hl-unit"> 원</span></span>' +
                '<span class="hl-desc">손실 · 월 급여 250만 × 3개월 + 채용·온보딩 교육비</span>' +
              '</div>' +
              '<span class="hl-vs" aria-hidden="true">VS</span>' +
              (BETA_FREE
                ? '<div class="hl-side hl-good">' +
                    '<span class="hl-cap">베타 무료 (1호 한정)</span>' +
                    '<span class="hl-num">0<span class="hl-unit">원</span></span>' +
                    '<span class="hl-was">정가 19,000원</span>' +
                    '<span class="hl-desc">1호 도입 피드백 · 익명 후기 한 줄 조건</span>' +
                  '</div>'
                : '<div class="hl-side hl-good">' +
                    '<span class="hl-cap">사전 점검</span>' +
                    '<span class="hl-num">19,000<span class="hl-unit">원</span></span>' +
                    '<span class="hl-desc">지원자 1명 심층 리포트</span>' +
                  '</div>') +
              '<p class="hl-basis">※ 통상 3개월 급여·채용·온보딩 비용 기준 · 실제 금액은 직무·급여에 따라 다릅니다</p>' +
            '</div>' +
            '<p class="lead">이력서로는 안 보이는 <b>‘나랑 일할 때 부딪히는 지점’</b>과 면접에서 꼭 던져야 할 <b>맞춤 면접 질문 16개</b>. 30문항으로 대표님의 일하는 결을 먼저 읽고, 지원자에게는 딱 20문항짜리 링크 하나만 보내세요.</p>' +
            '<div class="hero-flow" id="heroFlow" aria-label="작동 순서">' +
              '<span class="hf-step"><i class="hf-no">1</i>대표 30문항 세팅</span>' +
              '<span class="hf-arrow" aria-hidden="true">→</span>' +
              '<span class="hf-step"><i class="hf-no">2</i>지원자 링크 전송</span>' +
              '<span class="hf-arrow" aria-hidden="true">→</span>' +
              '<span class="hf-step hf-end"><i class="hf-no">3</i>결 점수·맞춤 질문 16개</span>' +
            '</div>' +
            '<div class="hero-cta">' +
              '<button class="btn btn-primary" type="button" data-act="start">대표님 진단 시작하기 <span aria-hidden="true">→</span></button>' +
              (saved ? '<button class="btn btn-outline" type="button" data-act="open-saved-ceo">지난 진단 결과 보기</button>'
                     : '<button class="btn btn-outline" type="button" data-act="show-board">지원자 비교 보드 보기</button>') +
            '</div>' +
            '<div class="hero-price" id="heroPrice" aria-label="이용 요금">' +
              '<span class="hp-item hp-free"><b>무료</b> 대표 성향·지원자 결 점수</span>' +
              '<span class="hp-div" aria-hidden="true"></span>' +
              (BETA_FREE
                ? '<span class="hp-item hp-paid"><b>심층 리포트</b>(지원자 1명) <s class="hp-was">19,000원</s> <strong>0원</strong></span>' +
                  '<span class="hp-pack">베타 기간 무료 · 정식 오픈 후 건당 19,000원 / 5명 69,000원 <small>(건당 13,800원 · 27% 할인 · 도입 문의)</small></span>'
                : '<span class="hp-item hp-paid"><b>심층 리포트</b>(지원자 1명) <strong>19,000원</strong></span>' +
                  '<span class="hp-pack">5명 패키지 69,000원 <small>(건당 13,800원 · 27% 할인 · 도입 문의)</small></span>') +
            '</div>' +
            '<div class="notice"><span>약 3분이면 끝나요. 입력한 내용은 이 브라우저에만 저장되고 서버·로그인·외부 전송이 없습니다.</span></div>' +
          '</div>' +
          '<aside class="film-card" aria-label="진단 안내">' +
            '<div class="film-inner">' +
              '<div class="film-top"><span><b>결에 맞는 사람</b> · 대표님 판</span><span>정진영 · 팀핏 진단 랩</span></div>' +
              '<p class="film-quote">“이 사람과 일하면,<br><em>어디서 부딪힐까?</em>”</p>' +
              '<ol class="film-list">' +
                '<li><b>01</b><span>대표님의 일하는 결을 6축으로 읽기 — 30문항 + 제일 못 참는 유형 1문항</span></li>' +
                '<li><b>02</b><span>면접자 전용 링크로 지원자의 일하는 스타일 사전 체크 — 20문항</span></li>' +
                '<li><b>03</b><span>6축 레이더 · 부딪히기 쉬운 순간 3 · 맞춤 면접 질문 16개 · 3개월 온보딩 팁</span></li>' +
              '</ol>' +
              '<div class="film-foot"><span>이력서에 없는 것을 봅니다</span><span class="film-stamp">2026 · 대표님 판</span></div>' +
            '</div>' +
          '</aside>' +
        '</div>' +
        '<figure class="hero-banner"><img src="./hero-sketch.jpg" width="1280" height="720" alt="회의 책상 위에서 손과 노트북, 서류, 커피 잔이 함께 놓인 모습을 연필과 하늘빛 워시로 그린 스케치" fetchpriority="high"></figure>' +
        '<div class="feat-grid">' +
          '<article class="feat"><span class="feat-num">하나</span><h3>부딪히기 쉬운 순간 3</h3><p>6축 차이 중 가장 큰 두 곳과, 대표님이 제일 못 참는 유형이 겹치는 지점을 콕 집어 보여 드려요.</p></article>' +
          '<article class="feat"><span class="feat-num">둘</span><h3>맞춤 면접 질문 16개</h3><p>가장 큰 차이에 맞춰 뽑은 핵심 질문 6개와 꼬리 질문 10개, 총 16개 — 면접 자리에서 그대로 읽어도 됩니다. 그중 2개는 무료 미리보기에서 먼저 보여 드려요.</p></article>' +
          '<article class="feat"><span class="feat-num">셋</span><h3>3개월 온보딩·피드백 팁</h3><p>뽑고 끝이 아니라, 첫 달·둘째 달·셋째 달에 무엇을 맞춰야 3개월 뒤에 틀어지지 않는지 알려 드려요.</p></article>' +
        '</div>' +
        (board.length ? '<div class="land-foot"><span class="saved-strip"><b>비교 보드</b> · 이 브라우저에 저장된 지원자 ' + board.length + '명</span><button class="btn btn-soft btn-sm" type="button" data-act="show-board">비교 보드 보기</button></div>' : '') +
      '</section>' +
      '<section id="boardSection" class="board" aria-label="지원자 비교 보드">' + boardHTML() + '</section>';
  }

  function renderLanding() {
    state.screen = 'landing';
    document.title = '결에 맞는 사람 — 대표님용 협업 케미 진단';
    resetHeaderForLanding();
    view.innerHTML = landingHTML();
    window.scrollTo(0, 0);
  }

  /* ════════════════════════════════════════════════════════════════
     9. 비교 보드
     ════════════════════════════════════════════════════════════════ */
  function boardHTML() {
    var board = loadBoard();
    var items = board.map(function (it, idx) {
      var ax = AXES[it.i != null ? it.i : 0];
      var gapTxt = it.gapName ? ('가장 큰 차이 <b>' + esc(it.gapName) + ' ' + it.gap + '점</b> · 지원자가 더 ‘' + esc(it.dir === 'high' ? ax.high : ax.low) + '’ 쪽') : '';
      return '' +
        '<div class="board-item">' +
          '<div class="bi-main">' +
            '<div class="bi-name">' + esc(it.n) + '<span class="bi-date">' + fmtDate(it.t) + (it.co ? ' · ' + esc(it.co) : '') + '</span></div>' +
            '<div class="bi-gap">' + gapTxt + '</div>' +
          '</div>' +
          '<div class="bi-score">' + it.fit + '<small>참고 지수</small></div>' +
          '<div class="bi-actions">' +
            '<button class="btn btn-ink btn-sm" type="button" data-act="board-open" data-idx="' + idx + '">리포트 열기</button>' +
            '<button class="btn btn-soft btn-sm" type="button" data-act="board-del" data-idx="' + idx + '" aria-label="삭제">삭제</button>' +
          '</div>' +
        '</div>';
    }).join('');
    return '' +
      '<div class="board-head">' +
        '<h3>내 브라우저에 저장된 지원자 비교 보드</h3>' +
        '<span class="bh-note">이 기기에만 저장돼요 · 서버 전송 없음</span>' +
      '</div>' +
      (board.length ? '<div class="board-list">' + items + '</div>' : '<div class="board-empty">아직 저장된 지원자 결과가 없어요.<br>지원자가 보내온 결과 링크를 열거나, 아래에 결과 코드를 붙여 넣으면 여기에 쌓입니다.</div>') +
      '<div class="board-import">' +
        '<input id="boardImportInput" type="text" placeholder="결과 링크(?r=…) 또는 결과 코드를 붙여 넣으세요" aria-label="결과 코드 붙여넣기">' +
        '<button class="btn btn-soft btn-sm" type="button" data-act="board-import">리포트 열기</button>' +
      '</div>' +
      (board.length ? '<div class="board-tools"><span></span><button class="btn btn-soft btn-sm" type="button" data-act="board-clear">비교 보드 전체 비우기</button></div>' : '');
  }
  function refreshBoard() {
    var sec = $('#boardSection');
    if (sec) sec.innerHTML = boardHTML();
  }
  function extractResultCode(text) {
    text = String(text || '').trim();
    if (!text) return '';
    var m = text.match(/[?&]r=([A-Za-z0-9_\-]+)/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_\-]+$/.test(text)) return text;
    return '';
  }
  function addToBoard(enc, C, V, an) {
    var list = loadBoard();
    if (list.some(function (x) { return x.r === enc; })) return;
    var g = an.sorted[0];
    list.unshift({ r: enc, n: V.nm || '지원자', t: V.t || Date.now(), fit: an.fit, gapName: AXES[g.i].name, gap: g.abs, dir: g.dir, i: g.i, co: C.co || '' });
    saveBoard(list.slice(0, 60));
  }

  /* ════════════════════════════════════════════════════════════════
     10. 대표님 흐름 — 기본 정보 → 6축(30문항) → 마지막 1문항 → 링크
     ════════════════════════════════════════════════════════════════ */
  function newCeoDraft(prefill) {
    var saved = loadCEO();
    var info = { co: '', nm: '', ind: '', sz: '1~5인', em: '', bd: '', bc: 's', rb: 1 };
    if (prefill && saved && saved.info) {
      Object.keys(info).forEach(function (k) { if (saved.info[k] != null) info[k] = saved.info[k]; });
    }
    return { info: info, answers: new Array(30).fill(null), killer: null, page: 0 };
  }

  function renderCeoInfo() {
    state.screen = 'ceo'; state.ceoStage = 'info';
    resetHeaderForCeo();
    var inf = state.ceoDraft.info;
    view.innerHTML = '' +
      '<section class="wizard">' +
        '<div class="wiz-top">' +
          '<div><div class="wiz-step">1단계 · 대표님 기본 정보</div><h2 class="wiz-title">먼저, 대표님의 일하는 결부터 읽습니다</h2></div>' +
          '<div class="wiz-count">기본 정보 → 30문항 → 마지막 1문항</div>' +
        '</div>' +
        '<div class="prog"><div class="prog-bar" style="width:8%"></div></div>' +
        '<div class="panel">' +
          '<div class="form-grid">' +
            '<div class="field"><label for="fCo">회사·팀명 <span class="req">*</span></label><input type="text" id="fCo" maxlength="30" placeholder="예: 가나다컴퍼니, 미스토리" value="' + esc(inf.co) + '"><span class="err" id="errCo"></span></div>' +
            '<div class="field"><label for="fNm">대표님 호칭·이름 <span class="req">*</span></label><input type="text" id="fNm" maxlength="20" placeholder="예: 김대표님 / 박지훈" value="' + esc(inf.nm) + '"><span class="err" id="errNm"></span></div>' +
            '<div class="field"><label for="fInd">업종 <span class="lbl-opt">(선택)</span></label><input type="text" id="fInd" maxlength="30" placeholder="예: 교육, 제조, 카페, 대리점" value="' + esc(inf.ind) + '"></div>' +
            '<div class="field"><label for="fSz">팀 규모</label><select id="fSz">' +
              ['1~5인', '6~15인', '16~30인', '30인+'].map(function (s) { return '<option value="' + s + '"' + (inf.sz === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="field full"><label for="fEm">결과 받을 이메일 <span class="lbl-opt">(표시·저장용)</span></label><input type="email" id="fEm" maxlength="60" placeholder="예: ceo@company.com" value="' + esc(inf.em) + '" autocomplete="email">' +
              '<span class="hint">넣어 두면 지원자 결과 화면에 ‘메일로 보내기’ 버튼이 생겨요. 서버 자동 발송은 아니고, 지원자의 메일 앱이 열리는 방식이에요.</span><span class="err" id="errEm"></span></div>' +
            '<div class="field"><label for="fBd">대표님 생년월일 <span class="req">*</span></label>' +
              '<div class="inline-row"><input class="grow" type="date" id="fBd" min="1930-01-01" max="2020-12-31" value="' + fmtDateInput(inf.bd) + '">' +
              '<select class="cal" id="fBc" aria-label="양력·음력 선택"><option value="s"' + (inf.bc === 's' ? ' selected' : '') + '>양력</option><option value="l"' + (inf.bc === 'l' ? ' selected' : '') + '>음력</option></select></div>' +
              '<span class="hint">출생시간 없이 년·월·일 6글자 삼주만 대표님 전용 참고 섹션에 조용히 쓰여요. 지원자 화면에는 절대 보이지 않습니다.</span><span class="err" id="errBd"></span></div>' +
            '<div class="field"><label>지원자에게 생년월일 받기</label>' +
              '<div class="seg" role="radiogroup" aria-label="지원자 생년월일 필수 또는 선택">' +
                '<label><input type="radio" name="fRb" value="1"' + (String(inf.rb) === '1' ? ' checked' : '') + '><span>필수</span></label>' +
                '<label><input type="radio" name="fRb" value="0"' + (String(inf.rb) === '0' ? ' checked' : '') + '><span>선택</span></label>' +
              '</div>' +
              '<span class="hint">지원자 화면에는 ‘생년월일(본인 확인·동명이인 구분용)’으로 표시돼요. 선택으로 바꾸면 비워 두고 제출해도 됩니다.</span></div>' +
          '</div>' +
          '<div class="wiz-nav">' +
            '<button class="btn btn-soft" type="button" data-act="go-landing">← 처음으로</button>' +
            '<span class="wiz-msg" id="ceoInfoMsg"></span><span class="spacer"></span>' +
            '<button class="btn btn-primary" type="button" data-act="ceo-info-next">30문항 시작하기 →</button>' +
          '</div>' +
        '</div>' +
      '</section>';
    window.scrollTo(0, 0);
  }

  function readCeoInfo() {
    var inf = state.ceoDraft.info;
    inf.co = ($('#fCo').value || '').trim();
    inf.nm = ($('#fNm').value || '').trim();
    inf.ind = ($('#fInd').value || '').trim();
    inf.sz = $('#fSz').value;
    inf.em = ($('#fEm').value || '').trim();
    inf.bd = ($('#fBd').value || '').replace(/-/g, '');
    inf.bc = $('#fBc').value;
    var rb = document.querySelector('input[name="fRb"]:checked');
    inf.rb = rb && rb.value === '0' ? 0 : 1;
  }

  function validateCeoInfo() {
    var inf = state.ceoDraft.info;
    ['errCo', 'errNm', 'errEm', 'errBd'].forEach(function (id) { var el = $('#' + id); if (el) el.textContent = ''; });
    var ok = true;
    if (!inf.co) { $('#errCo').textContent = '회사·팀명을 입력해 주세요.'; ok = false; }
    if (!inf.nm) { $('#errNm').textContent = '대표님 호칭이나 이름을 입력해 주세요.'; ok = false; }
    if (inf.em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inf.em)) { $('#errEm').textContent = '이메일 형식을 확인해 주세요.'; ok = false; }
    if (!inf.bd || inf.bd.length !== 8) { $('#errBd').textContent = '생년월일을 골라 주세요.'; ok = false; }
    else {
      var y = +inf.bd.slice(0, 4);
      if (y < 1930 || y > 2020) { $('#errBd').textContent = '생년월일은 1930~2020년 사이로 골라 주세요.'; ok = false; }
      else {
        var r = resolveBirth(inf.bd, inf.bc);
        if (r.error) { $('#errBd').textContent = r.error; ok = false; }
      }
    }
    return ok;
  }

  function qcardHTML(q, idx, num, axisLabel, sel) {
    var isCand = num === null;
    var o = [];
    var labels = ['매우 가깝다', '가깝다', '가깝다', '매우 가깝다'];
    for (var v = 0; v < 4; v++) {
      var ar = v === 0 ? '◀◀' : (v === 1 ? '◀' : (v === 2 ? '▶' : '▶▶'));
      o.push('<button class="opt' + (sel === v ? ' is-on' : '') + '" type="button" role="radio" aria-checked="' + (sel === v ? 'true' : 'false') + '" data-act="q-opt" data-q="' + idx + '" data-v="' + v + '"><span class="ar" aria-hidden="true">' + ar + '</span><span>' + (v < 2 ? 'A에 ' : 'B에 ') + labels[v] + '</span></button>');
    }
    return '' +
      '<article class="qcard" data-qcard="' + idx + '">' +
        '<div class="qhead">' +
          '<span class="qnum">' + (isCand ? 'Q' + (idx + 1) : 'Q' + (idx + 1)) + '</span>' +
          (axisLabel ? '<span class="qaxis">' + esc(axisLabel) + '</span>' : '') +
        '</div>' +
        '<h3 class="qtext">' + esc(q.t) + '</h3>' +
        '<div class="qpoles">' +
          '<div class="pole pole-a"><b>A</b>' + esc(q.a) + '</div>' +
          '<span class="pole-vs" aria-hidden="true">↔</span>' +
          '<div class="pole pole-b"><b>B</b>' + esc(q.b) + '</div>' +
        '</div>' +
        '<div class="opts" role="radiogroup" aria-label="' + esc(q.t) + '">' + o.join('') + '</div>' +
      '</article>';
  }

  function renderCeoPage() {
    state.screen = 'ceo'; state.ceoStage = 'q';
    resetHeaderForCeo();
    var p = state.ceoDraft.page, ax = AXES[p];
    var cards = [];
    for (var k = 0; k < 5; k++) {
      var idx = p * 5 + k;
      cards.push(qcardHTML(CEO_Q[idx], idx, 0, ax.name, state.ceoDraft.answers[idx]));
    }
    var allDone = state.ceoDraft.answers.slice(p * 5, p * 5 + 5).every(function (v) { return v != null; });
    view.innerHTML = '' +
      '<section class="wizard">' +
        '<div class="wiz-top">' +
          '<div><div class="wiz-step">2단계 · ' + (p + 1) + ' / 6 · ' + esc(ax.name) + '</div><h2 class="wiz-title">' + esc(ax.name) + ' — 평소 대표님은 어느 쪽인가요?</h2></div>' +
          '<div class="wiz-count">질문 ' + (p * 5 + 1) + '–' + (p * 5 + 5) + ' / 30</div>' +
        '</div>' +
        '<div class="prog"><div class="prog-bar" style="width:' + Math.round(((p + 1) / 8) * 100) + '%"></div></div>' +
        '<p class="wiz-hint">정답은 없어요. <b>평소 실제로 그렇게 하는 쪽</b>을 고르시면 됩니다. ‘A’는 왼쪽 결, ‘B’는 오른쪽 결이에요.</p>' +
        '<div class="qlist">' + cards.join('') + '</div>' +
        '<div class="wiz-nav">' +
          '<button class="btn btn-soft" type="button" data-act="ceo-prev">← ' + (p === 0 ? '기본 정보로' : '이전 축으로') + '</button>' +
          '<span class="wiz-msg" id="ceoQMsg">' + (allDone ? '' : '5문항을 모두 골라 주세요.') + '</span><span class="spacer"></span>' +
          '<button class="btn btn-primary" type="button" data-act="ceo-next"' + (allDone ? '' : ' disabled') + '>' + (p < 5 ? '다음 축으로 →' : '마지막 질문으로 →') + '</button>' +
        '</div>' +
      '</section>';
    window.scrollTo(0, 0);
  }

  function renderCeoKiller() {
    state.screen = 'ceo'; state.ceoStage = 'killer';
    resetHeaderForCeo();
    var list = KILLERS.map(function (k, i) {
      var on = state.ceoDraft.killer === i;
      return '<button class="killer-opt' + (on ? ' is-on' : '') + '" type="button" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-act="killer-opt" data-v="' + i + '"><span class="kmark" aria-hidden="true">✓</span><span><b>' + esc(k.label) + '</b><span class="ksub">' + esc(k.sub) + '</span></span></button>';
    }).join('');
    view.innerHTML = '' +
      '<section class="wizard">' +
        '<div class="wiz-top">' +
          '<div><div class="wiz-step">3단계 · 마지막 질문</div><h2 class="wiz-title">내가 제일 못 참는 직원 유형 Top 1</h2></div>' +
          '<div class="wiz-count">딱 하나만 골라 주세요</div>' +
        '</div>' +
        '<div class="prog"><div class="prog-bar" style="width:88%"></div></div>' +
        '<p class="wiz-hint">이 유형이 지원자에게 보일 때 가장 크게 부딪힙니다. 리포트의 ‘부딪히기 쉬운 순간 3’과 면접 질문에 바로 반영돼요.</p>' +
        '<div class="killer-list" role="radiogroup" aria-label="제일 못 참는 직원 유형">' + list + '</div>' +
        '<div class="wiz-nav">' +
          '<button class="btn btn-soft" type="button" data-act="ceo-killer-prev">← 이전 축으로</button>' +
          '<span class="wiz-msg" id="ceoKMsg">' + (state.ceoDraft.killer == null ? '하나를 골라 주세요.' : '') + '</span><span class="spacer"></span>' +
          '<button class="btn btn-primary" type="button" data-act="ceo-finish"' + (state.ceoDraft.killer == null ? ' disabled' : '') + '>우리 회사 전용 면접 링크 만들기 →</button>' +
        '</div>' +
      '</section>';
    window.scrollTo(0, 0);
  }

  function axisTrackHTML(ax, score, extra) {
    return '' +
      '<div class="axis-row">' +
        '<div class="axis-name">' + esc(ax.name) + '<small>' + esc(ax.lowShort) + ' ↔ ' + esc(ax.highShort) + '</small></div>' +
        '<div class="axis-bar"><div class="axis-track"><div class="axis-dot ' + (extra || 'ceo') + '" style="left:' + score + '%"></div></div></div>' +
        '<div class="axis-val"><b>' + score + '</b>' + esc(poleWord(ax, score)) + '</div>' +
      '</div>';
  }

  function renderCeoDone() {
    state.screen = 'ceo'; state.ceoStage = 'done';
    resetHeaderForCeo();
    var C = state.ceoObj, encP = state.ceoEncP;
    var ceoAxes = calcAxes(C.a, CEO_COUNTS);
    var ceoArch = archetypeName(ceoAxes);
    var link = baseUrl() + '?p=' + encP;
    var board = loadBoard();
    view.innerHTML = '' +
      '<section class="wizard">' +
        '<div class="profile-card">' +
          '<div class="pc-top">' +
            '<div>' +
              '<div class="pc-kicker">대표님 리더십 프로필 카드</div>' +
              '<h2 class="pc-name">' + esc(C.nm) + ' · <em>' + esc(ceoArch) + '</em></h2>' +
              '<div class="pc-company">' + esc(C.co) + (C.ind ? ' · ' + esc(C.ind) : '') + ' · ' + esc(C.sz) + '</div>' +
            '</div>' +
            '<span class="pc-stamp">30문항 진단 완료</span>' +
          '</div>' +
          '<div class="pc-arche">가장 크게 드러난 결은 <b>' + esc(ceoArch) + '</b>입니다. 아래 6축에서 대표님의 일하는 온도를 확인해 보세요.</div>' +
          '<div class="axis-list">' +
            AXES.map(function (ax, i) { return axisTrackHTML(ax, ceoAxes[i], 'ceo'); }).join('') +
          '</div>' +
          '<div class="pc-killer">제일 못 참는 직원 유형 Top 1 <b>' + esc(KILLERS[C.k].label) + '</b></div>' +
        '</div>' +
        '<div class="panel" style="margin-top:18px">' +
          '<div class="linkbox" style="box-shadow:none;border:0;padding:0;background:transparent">' +
            '<h3>면접자에게 보낼 링크가 만들어졌어요</h3>' +
            '<p>이 링크를 지원자에게 보내면, 지원자는 회사명만 보이는 <b>‘일하는 스타일 사전 체크’</b> 20문항에 답하고 결과 링크를 받아요. 그 결과 링크를 대표님이 열면 이 지원자만의 심층 리포트가 나옵니다.</p>' +
            '<input id="candLink" type="text" readonly value="' + esc(link) + '" aria-label="면접자용 링크">' +
            '<div class="share-actions">' +
              '<button class="btn btn-primary" type="button" data-act="copy-cand-link">면접자용 링크 복사</button>' +
              '<button class="btn btn-ink" type="button" data-act="copy-share-text">카카오톡·문자 전송 문구 복사</button>' +
              '<a class="btn btn-soft" href="' + esc(link) + '" target="_blank" rel="noopener">면접자 화면 미리보기</a>' +
            '</div>' +
            '<div class="copy-note">링크 안에는 대표님의 진단 결과가 압축돼 들어가고, 그 외 서버에는 아무것도 저장되지 않아요. 링크를 받은 사람은 누구나 열 수 있으니 지원자에게만 보내 주세요.</div>' +
          '</div>' +
          '<hr class="divider">' +
          '<ul class="steps-hint">' +
            '<li><b>01</b><span>지원자가 20문항을 마치면 <b>결과 링크(또는 결과 코드)</b>를 받아요.</span></li>' +
            '<li><b>02</b><span>그 링크를 대표님이 열면 <b>6축 레이더 · 부딪히기 쉬운 순간 3 · 맞춤 면접 질문 16개 · 3개월 팁</b>이 바로 나와요.</span></li>' +
            '<li><b>03</b><span>연 지원자 결과는 이 브라우저의 <b>비교 보드</b>에 자동으로 쌓여요.</span></li>' +
          '</ul>' +
          '<div class="wiz-nav">' +
            '<button class="btn btn-soft" type="button" data-act="restart-ceo">처음부터 다시 진단</button>' +
            '<span class="spacer"></span>' +
            '<button class="btn btn-outline" type="button" data-act="go-landing">처음 화면으로</button>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<section id="boardSection" class="board" aria-label="지원자 비교 보드">' + boardHTML() + '</section>';
    window.scrollTo(0, 0);
  }

  function shareTextFor(C, link) {
    return '안녕하세요, ' + (C.co || '우리 팀') + '입니다.\n' +
      '면접 전에 미리 여쭤보는 ‘일하는 스타일 사전 체크’예요.\n' +
      '정답은 없고 2~3분이면 끝납니다. 아래 링크에서 편하게 답해 주세요.\n\n' + link;
  }

  /* ════════════════════════════════════════════════════════════════
     11. 지원자 흐름 (?p=)
     ════════════════════════════════════════════════════════════════ */
  function renderCandidate() {
    state.screen = 'candidate';
    resetHeaderForCandidate();
    var C = state.candC, d = state.candDraft;
    document.title = (C.co ? C.co + ' ' : '') + '일하는 스타일 사전 체크';
    var html = '';

    if (state.candStage === 'intro') {
      html = '' +
        '<div class="cand-wrap">' +
          '<div class="cand-head">' +
            '<span class="cand-kicker">면접 전 사전 체크 · 약 2분</span>' +
            '<h1 class="cand-title"><em>' + esc(C.co || '우리 회사') + '</em><br>일하는 스타일 사전 체크</h1>' +
            '<p class="cand-lead">대표님이 면접 전에 미리 여쭤보는 질문이에요. 정답은 없으니 <b>평소 일하는 방식에 가까운 쪽</b>을 편하게 골라 주세요. 답변은 대표님께 그대로 전달돼요.</p>' +
          '</div>' +
          '<div class="cand-panel">' +
            '<div class="form-grid">' +
              '<div class="field"><label for="cNm">이름 <span class="req">*</span></label><input type="text" id="cNm" maxlength="20" placeholder="성함" value="' + esc(d.nm) + '"><span class="err" id="errCNm"></span></div>' +
              '<div class="field"><label for="cPh">연락처 <span class="lbl-opt">(선택)</span></label><input type="tel" id="cPh" maxlength="20" placeholder="예: 010-0000-0000" value="' + esc(d.ph) + '"></div>' +
              '<div class="field full"><label for="cBd">생년월일 <span class="lbl-opt">본인 확인·동명이인 구분용' + (C.rb ? '' : ' · 선택') + '</span>' + (C.rb ? ' <span class="req">*</span>' : '') + '</label>' +
                '<div class="inline-row"><input class="grow" type="date" id="cBd" min="1930-01-01" max="2020-12-31" value="' + fmtDateInput(d.bd) + '">' +
                '<select class="cal" id="cBc" aria-label="양력·음력 선택"><option value="s"' + (d.bc === 's' ? ' selected' : '') + '>양력</option><option value="l"' + (d.bc === 'l' ? ' selected' : '') + '>음력</option></select></div>' +
                '<span class="hint">본인 확인과 동명이인 구분을 위해 여쭤봐요.</span><span class="err" id="errCBd"></span></div>' +
            '</div>' +
            '<div class="notice" style="margin-top:14px"><span>입력한 내용은 이 링크 안에만 담겨 대표님께 전달돼요. 별도 서버에 저장되지 않습니다. 20문항 · 주관식 1문항이에요.</span></div>' +
            '<label class="cand-consent" for="cAgree"><input type="checkbox" id="cAgree"' + (d.agree ? ' checked' : '') + '>' +
              '<span><b>[필수]</b> 협업 방식 설문 참여 및 응답·생년월일 수집·활용에 동의합니다.<br><small>응답은 채용 결과 자동 판정에 쓰이지 않으며, 면접·협업 참고용으로만 사용됩니다.</small></span></label>' +
            '<div class="wiz-nav">' +
              '<span class="wiz-msg" id="candErr"></span><span class="spacer"></span>' +
              '<button class="btn btn-olive" type="button" data-act="cand-start" id="candStartBtn"' + (d.agree ? '' : ' disabled') + '>20문항 시작하기 →</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    } else if (state.candStage === 'q') {
      var p = d.page, cards = [];
      for (var k = 0; k < 5; k++) {
        var idx = p * 5 + k;
        cards.push(qcardHTML(CAND_Q[idx], idx, 0, '', d.answers[idx]));
      }
      var allDone = d.answers.slice(p * 5, p * 5 + 5).every(function (v) { return v != null; });
      html = '' +
        '<div class="cand-wrap">' +
          '<div class="cand-step"><span class="cs-do">' + esc(C.co || '우리 회사') + ' · 일하는 스타일 사전 체크</span><span>' + (p + 1) + ' / 4</span></div>' +
          '<div class="cand-prog"><div class="bar" style="width:' + Math.round(((p + 1) / 5) * 100) + '%"></div></div>' +
          '<p class="wiz-hint">평소 일할 때의 <b>나와 더 가까운 쪽</b>을 골라 주세요. 정답은 없어요.</p>' +
          '<div class="qlist">' + cards.join('') + '</div>' +
          '<div class="wiz-nav">' +
            '<button class="btn btn-soft" type="button" data-act="cand-prev">← ' + (p === 0 ? '기본 정보로' : '이전 페이지') + '</button>' +
            '<span class="wiz-msg" id="candQMsg">' + (allDone ? '' : '5문항을 모두 골라 주세요.') + '</span><span class="spacer"></span>' +
            '<button class="btn btn-olive" type="button" data-act="cand-next"' + (allDone ? '' : ' disabled') + '>' + (p < 3 ? '다음 페이지 →' : '마지막 한 질문 →') + '</button>' +
          '</div>' +
        '</div>';
    } else if (state.candStage === 'subj') {
      html = '' +
        '<div class="cand-wrap">' +
          '<div class="cand-step"><span class="cs-do">' + esc(C.co || '우리 회사') + ' · 일하는 스타일 사전 체크</span><span>5 / 5</span></div>' +
          '<div class="cand-prog"><div class="bar" style="width:100%"></div></div>' +
          '<div class="cand-panel">' +
            '<div class="qhead"><span class="qnum">Q21</span><span class="qaxis">주관식 · 짧게 적어 주셔도 좋아요</span></div>' +
            '<h2 class="qtext" style="font-size:20px">' + esc(CAND_SUBJ) + '</h2>' +
            '<div class="field full"><label for="cSubj" class="sr-only">주관식 답변</label>' +
              '<textarea id="cSubj" maxlength="400" placeholder="예: 말보다 먼저 챙겨 주고, 왜 그렇게 하는지 끝까지 설명해 주던 상사였어요.">' + esc(d.subj) + '</textarea>' +
              '<span class="hint">최대 400자 · 비워 두고 제출해도 괜찮아요.</span></div>' +
            '<div class="wiz-nav">' +
              '<button class="btn btn-soft" type="button" data-act="cand-subj-prev">← 이전 페이지</button>' +
              '<span class="wiz-msg" id="candSubjMsg"></span><span class="spacer"></span>' +
              '<button class="btn btn-primary" type="button" data-act="cand-submit">제출하기 →</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    } else {
      var C2 = state.candC, V = state.candV, link = baseUrl() + '?r=' + state.candResultEnc;
      var enc = state.candResultEnc;
      var mailHref = C2.em ? ('mailto:' + encodeURIComponent(C2.em) +
        '?subject=' + encodeURIComponent('[일하는 스타일 사전 체크] ' + V.nm + '님 결과') +
        '&body=' + encodeURIComponent((C2.co ? C2.co + ' ' : '') + '대표님,\n\n‘일하는 스타일 사전 체크’ 결과를 보내드립니다.\n아래 링크를 열면 정리된 결과가 보여요.\n\n' + link + '\n\n— ' + V.nm)) : '';
      html = '' +
        '<div class="cand-wrap">' +
          '<div class="cand-head">' +
            '<span class="cand-kicker">제출 완료</span>' +
            '<h1 class="cand-title">작성해 주셔서<br>감사합니다, <em>' + esc(V.nm) + '</em>님</h1>' +
            '<p class="cand-lead">아래 <b>결과 링크</b>를 대표님께 전달해 주세요. 링크를 열면 대표님 화면에서 정리된 결과가 바로 보여요.</p>' +
          '</div>' +
          '<div class="cand-panel">' +
            '<div class="result-link" id="resultLinkText">' + esc(link) + '</div>' +
            '<div class="result-actions">' +
              '<button class="btn btn-primary" type="button" data-act="submit-result">결과 제출하기 (복사' + (mailHref ? ' + 메일 앱 열기' : '') + ')</button>' +
              '<button class="btn btn-olive" type="button" data-act="copy-result-link">결과 링크만 복사</button>' +
              (mailHref ? '<a class="btn btn-outline" id="mailtoLink" href="' + esc(mailHref) + '">메일 앱으로 보내기</a>' : '') +
            '</div>' +
            '<details class="code-box"><summary>결과 코드만 따로 복사하기 (문자·메신저용)</summary>' +
              '<div class="code-inner" id="resultCodeText">' + esc(enc) + '</div>' +
              '<div class="share-actions"><button class="btn btn-soft btn-sm" type="button" data-act="copy-result-code">결과 코드 복사</button></div>' +
            '</details>' +
            '<div class="result-note">' +
              '<b>안내</b> — ‘결과 링크 복사’와 ‘결과 코드 복사’는 이 기기에서 바로 복사돼요(서버 전송 없음). ' +
              (mailHref ? '‘메일 앱 열기’는 이 기기에 설정된 메일 앱을 여는 방식이고, 자동 발송 서버는 쓰지 않아요. ' : '대표님이 이메일을 남기지 않아 메일 버튼은 없어요. 링크나 코드를 문자로 보내 주세요. ') +
              '이 화면을 닫아도 링크는 남아 있으니, 복사해 두고 전달해 주세요.' +
            '</div>' +
          '</div>' +
        '</div>';
    }
    view.innerHTML = html;
    window.scrollTo(0, 0);
  }

  function candValidateIntro() {
    var C = state.candC, d = state.candDraft;
    d.nm = ($('#cNm').value || '').trim();
    d.ph = ($('#cPh').value || '').trim();
    d.bd = ($('#cBd').value || '').replace(/-/g, '');
    d.bc = $('#cBc').value;
    var e1 = $('#errCNm'), e2 = $('#errCBd'), e3 = $('#candErr');
    if (e1) e1.textContent = ''; if (e2) e2.textContent = ''; if (e3) e3.textContent = '';
    var ok = true;
    var consent = $('#cAgree');
    d.agree = !!(consent && consent.checked);
    if (!d.agree) { if (e3) e3.textContent = '[필수] 동의 항목에 체크해야 20문항을 시작할 수 있어요.'; ok = false; }
    if (!d.nm) { e1.textContent = '이름을 입력해 주세요.'; ok = false; }
    if (C.rb && !d.bd) { e2.textContent = '생년월일을 골라 주세요.'; ok = false; }
    if (d.bd) {
      if (d.bd.length !== 8) { e2.textContent = '생년월일을 정확히 골라 주세요.'; ok = false; }
      else {
        var r = resolveBirth(d.bd, d.bc);
        if (r.error) { e2.textContent = r.error; ok = false; }
      }
    }
    return ok;
  }

  /* ════════════════════════════════════════════════════════════════
     12. 리포트 (?r=)
     ════════════════════════════════════════════════════════════════ */
  function radarSVG(ceo, cand) {
    var cx = 220, cy = 205, R = 128, N = 6;
    function ang(i) { return (-90 + i * 60) * Math.PI / 180; }
    function pt(i, v) { return [cx + Math.cos(ang(i)) * R * v / 100, cy + Math.sin(ang(i)) * R * v / 100]; }
    var s = '<svg class="radar-svg" viewBox="0 0 440 410" role="img" aria-label="6축 협업 케미 레이더 차트 — 대표님과 지원자 비교">';
    for (var ring = 1; ring <= 4; ring++) {
      var p = [];
      for (var i = 0; i < N; i++) { var q = pt(i, ring * 25); p.push(q[0].toFixed(1) + ',' + q[1].toFixed(1)); }
      s += '<polygon points="' + p.join(' ') + '" fill="' + (ring === 4 ? 'rgba(246,250,253,.92)' : 'none') + '" stroke="' + (ring === 4 ? '#34495E' : '#CBD8E2') + '" stroke-width="' + (ring === 4 ? 1.5 : 1) + '"/>';
    }
    for (var i2 = 0; i2 < N; i2++) { var q2 = pt(i2, 100); s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + q2[0].toFixed(1) + '" y2="' + q2[1].toFixed(1) + '" stroke="#D5E3EE" stroke-width="1"/>'; }
    function poly(arr, stroke, fill) {
      var pp = arr.map(function (v, i3) { var q3 = pt(i3, v); return q3[0].toFixed(1) + ',' + q3[1].toFixed(1); }).join(' ');
      return '<polygon points="' + pp + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.4" stroke-linejoin="round"/>';
    }
    s += poly(ceo, '#4BA3D9', 'rgba(75,163,217,.22)');
    s += poly(cand, '#2C4A5E', 'rgba(44,74,94,.16)');
    for (var i4 = 0; i4 < N; i4++) { var q4 = pt(i4, ceo[i4]); s += '<circle cx="' + q4[0].toFixed(1) + '" cy="' + q4[1].toFixed(1) + '" r="4.2" fill="#4BA3D9" stroke="#FFFFFF" stroke-width="1.6"/>'; }
    for (var i5 = 0; i5 < N; i5++) { var q5 = pt(i5, cand[i5]); s += '<circle cx="' + q5[0].toFixed(1) + '" cy="' + q5[1].toFixed(1) + '" r="4.2" fill="#2C4A5E" stroke="#FFFFFF" stroke-width="1.6"/>'; }
    for (var i6 = 0; i6 < N; i6++) {
      var q6 = pt(i6, 122);
      var anchor = Math.abs(q6[0] - cx) < 14 ? 'middle' : (q6[0] > cx ? 'start' : 'end');
      s += '<text x="' + q6[0].toFixed(1) + '" y="' + (q6[1] + 4).toFixed(1) + '" text-anchor="' + anchor + '" font-size="12.5" font-weight="700" fill="#1F2933">' + esc(AXES[i6].short) + '</text>';
    }
    s += '</svg>';
    return s;
  }

  function sajuSectionHTML(C, V) {
    var cb = resolveBirth(C.bd, C.bc);
    var vb = V.bd ? resolveBirth(V.bd, V.bc) : { missing: true };
    var head = '' +
      '<div class="private-badge">대표님만 보는 섹션 · 지원자 화면에는 표시되지 않아요</div>' +
      '<h2 class="sec-title">[대표님 전용 · 재미 기질 참고 (합불 무관)]</h2>' +
      '<p class="sec-lead">출생시간 없이 년·월·일 6글자(삼주)만으로 가볍게 보는 재미 콘텐츠예요. 면접 질문이나 채용 판단의 기준이 아니라, 대표님과 지원자의 기운이 어디서 서로를 채워주는지 웃으며 참고하는 용도입니다.</p>';
    if (vb.missing) {
      return '<section class="panel private" id="sajuSection" aria-label="대표님 전용 재미 기질 참고">' + head +
        '<p class="disclaimer">지원자가 생년월일을 입력하지 않아 이번 리포트에서는 재미 기질 참고를 생략했어요.</p></section>';
    }
    if (cb.error || vb.error) {
      return '<section class="panel private" id="sajuSection" aria-label="대표님 전용 재미 기질 참고">' + head +
        '<p class="disclaimer">생년월일을 양력으로 바꾸지 못해 계산을 생략했어요. (' + esc(cb.error || vb.error) + ')</p></section>';
    }
    var cs = sajuOf(cb.y, cb.m, cb.d), vs = sajuOf(vb.y, vb.m, vb.d);
    if (!cs || !vs) {
      return '<section class="panel private" id="sajuSection" aria-label="대표님 전용 재미 기질 참고">' + head +
        '<p class="disclaimer">이 생년월일은 참고 계산 범위(양력 1930~2020년) 밖이라 이번 리포트에서는 생략했어요.</p></section>';
    }
    function pillars(s) {
      var arr = [['년주', s.year, ''], ['월주', s.month, ''], ['일주', s.day, ' day']];
      return '<div class="saju-pillars">' + arr.map(function (a) {
        return '<div class="saju-pillar' + a[2] + '"><span class="sp-role">' + a[0] + '</span><span class="sp-ganji" data-ganji="' + a[1].ganji + '">' + a[1].ganji + '</span><span class="sp-el">' + a[1].ko + ' · ' + a[1].el + '</span></div>';
      }).join('') + '</div>';
    }
    function elBars(s) {
      return '<div class="el-bars">' + EL_ORDER.map(function (e) {
        var n = s.elements[e], w = Math.max(n > 0 ? 8 : 0, Math.round(n / 6 * 100));
        return '<div class="el-row"><span class="el-name">' + e + '</span><div class="el-track"><div class="el-fill e-' + ({ '목': 'mok', '화': 'hwa', '토': 'to', '금': 'geum', '수': 'su' })[e] + '" style="width:' + w + '%"></div></div><span class="el-count">' + n + '개</span></div>';
      }).join('') + '</div>';
    }
    var rel = sajuRelation(cs, vs);
    return '' +
      '<section class="panel private" id="sajuSection" aria-label="대표님 전용 재미 기질 참고">' +
        head +
        '<div class="saju-grid">' +
          '<div class="saju-card" data-who="ceo">' +
            '<h4>대표님 · ' + esc(C.nm) + '</h4>' +
            '<p class="sc-date">' + esc(cb.note) + '</p>' +
            pillars(cs) + elBars(cs) +
          '</div>' +
          '<div class="saju-card" data-who="cand">' +
            '<h4>지원자 · ' + esc(V.nm || '지원자') + '</h4>' +
            '<p class="sc-date">' + esc(vb.note) + '</p>' +
            pillars(vs) + elBars(vs) +
          '</div>' +
        '</div>' +
        '<div class="saju-notes">' +
          '<div class="saju-note"><b>일간</b><span>' + esc(rel.stemLine) + '</span></div>' +
          '<div class="saju-note"><b>일지</b><span>' + esc(rel.branchLine) + '</span></div>' +
          '<div class="saju-note"><b>오행 보완</b><span>' + esc(rel.compLine) + '</span></div>' +
        '</div>' +
        '<p class="disclaimer">※ 출생시간 없는 삼주 기반의 참고용 재미 콘텐츠이며, 실제 채용 결정의 근거가 아닙니다.</p>' +
      '</section>';
  }

  function axisDetailHTML(an) {
    var rows = AXES.map(function (ax, i) {
      var c = an.ceo[i], v = an.cand[i], diff = Math.abs(v - c), dir = v - c >= 0 ? 'high' : 'low';
      var tag = diff >= 25 ? '차이 큼' : (diff >= 12 ? '조금 다름' : '잘 맞음');
      var cls = diff >= 25 ? 'big' : (diff >= 12 ? 'mid' : 'good');
      var body = diff < 12 ? ax.match : (dir === 'high' ? ax.gapHigh : ax.gapLow);
      var tip = dir === 'high' ? ax.commHigh : ax.commLow;
      return '' +
        '<div class="axd" data-axis="' + i + '">' +
          '<div class="axd-head">' +
            '<span class="axd-name">' + esc(ax.name) + '</span>' +
            '<span class="axd-score">대표 <b>' + c + '</b> ↔ 지원자 <i>' + v + '</i> · 차이 <b>' + diff + '</b>점</span>' +
            '<span class="axd-tag ' + cls + '">' + tag + '</span>' +
          '</div>' +
          '<p class="axd-text">' + esc(body) + '</p>' +
          '<p class="axd-tip"><b>처방</b> ' + esc(tip) + '</p>' +
        '</div>';
    }).join('');
    var k = an.killer, riskPct = Math.round(an.risk * 100);
    return '' +
      '<section class="panel" id="axisDetailPanel">' +
        '<p class="sec-kicker">심층 ① · 6축 상세 해석 &amp; 제일 못 참는 유형</p>' +
        '<h2 class="sec-title">어느 축이 어떻게 어긋나는지, 한 축씩 풀어봤습니다</h2>' +
        '<p class="sec-lead">차이가 큰 축은 “서로 어느 쪽으로 다른지”와 “무엇을 정해 두면 되는지”까지. 잘 맞는 축은 왜 편한지 적었습니다.</p>' +
        '<div class="axd-list">' + rows + '</div>' +
        '<div class="killer-box">' +
          '<span class="kb-tag">제일 못 참는 유형 충돌 포인트 · ' + esc(k.label) + ' · 겹침 위험 <b>' + riskPct + '%</b></span>' +
          '<p class="kb-text">' + esc(k.alert(an.cand)) + '</p>' +
          '<p class="kb-check">면접에서 확인 → ' + esc(k.check) + '</p>' +
          '<p class="kb-tip">처방 → ' + esc(k.tip) + '</p>' +
        '</div>' +
      '</section>';
  }

  function bizFootHTML() {
    var B = PAY.BIZ;
    return '' +
      '<div class="biz-foot" id="bizFoot">' +
        '<p><b>' + esc(B.name) + '</b> · 대표자명: ' + esc(B.ceo) + ' · 사업자등록번호: ' + esc(B.num) + ' · 통신판매업신고번호: ' + esc(B.mopt) + '</p>' +
        '<p>사업장 소재지: ' + esc(B.addr) + ' · 고객센터: ' + esc(B.tel) + ' · 이메일: ' + esc(B.mail) + '</p>' +
        '<p><b>환불·이용 안내</b> — 이 리포트는 결제 즉시 열람되는 디지털 콘텐츠입니다. 잠금을 열기 전에는 결제일로부터 7일 이내 전액 환불받을 수 있고, 잠금을 연 뒤에는 콘텐츠 제공이 개시되어 환불이 제한됩니다(전자상거래법 제17조 제2항). 콘텐츠에 하자가 있거나 제공되지 않은 경우에는 전액 환불합니다. 환불 문의: ' + esc(B.mail) + ' / ' + esc(B.tel) + '</p>' +
        '<p class="biz-copy">진단 답변은 서버로 보내지 않습니다. 결제 확인 때만 결제번호와 상품 정보를 결제 확인 서버로 보냅니다.</p>' +
        '<p class="biz-copy">© ' + esc(B.name) + '. 이 리포트의 내용을 무단으로 복제·재판매할 수 없습니다.</p>' +
      '</div>';
  }

  function lockCard(no, title) {
    return '' +
      '<div class="lock-card">' +
        '<div class="lc-top"><span class="lc-no">' + no + '</span><span class="lc-lock">🔒 잠금</span></div>' +
        '<div class="lc-title">' + title + '</div>' +
        '<div class="lc-blur" aria-hidden="true"><i></i><i></i><i class="s"></i></div>' +
      '</div>';
  }

  function freeQPreviewHTML(an) {
    var fq = an.freeQuestions || [];
    var cards = fq.map(function (q, i) {
      return '' +
        '<div class="fq-card" data-fq="' + i + '" data-axis="' + esc(q.axisKey) + '">' +
          '<div class="fq-top"><span class="fq-no">무료 ' + (i + 1) + '</span><span class="fq-tag">' + esc(q.tag) + '</span><span class="fq-badge">무료 공개</span></div>' +
          '<p class="fq-q">' + esc(q.q) + '</p>' +
          '<p class="fq-why"><b>왜 이 질문?</b> ' + esc(q.why) + '</p>' +
          '<p class="fq-lock">↳ 이 질문의 꼬리 질문 2개는 심층 리포트에서 열려요</p>' +
        '</div>';
    }).join('');
    return '' +
      '<section class="panel free-q" id="freeQPanel" aria-label="무료 맛보기 면접 질문 2개">' +
        '<div class="fq-head">' +
          '<div>' +
            '<p class="sec-kicker">무료 맛보기 · 맞춤 면접 질문 2개</p>' +
            '<h2 class="sec-title">가장 차이 큰 축 2곳의 질문은 무료로 먼저 드려요</h2>' +
            '<p class="sec-lead">질문과 질문 근거까지 그대로 읽어 보세요. 나머지 <b>14개 질문</b>(핵심 질문 4개 + 꼬리 질문 10개)은 심층 리포트 잠금을 열면 함께 이어집니다. 총 <b>16개</b> 중 2개가 열려 있어요.</p>' +
          '</div>' +
          '<div class="fq-count" aria-hidden="true"><b>2</b><span>/ 16 공개</span></div>' +
        '</div>' +
        '<div class="fq-list" id="freeQList">' + cards + '</div>' +
      '</section>';
  }

  function paywallHTML(rep) {
    var beta = BETA_FREE;
    return '' +
      '<section class="panel paywall" id="paywall" aria-label="심층 리포트 잠금 해제">' +
        '<div class="pw-top">' +
          '<div>' +
            '<p class="sec-kicker">' + (beta ? 'BETA · 선착순 무료 체험 — 심층 리포트 잠금 해제' : '심층 리포트 잠금 해제') + '</p>' +
            '<h2 class="sec-title">점수 아래의 ‘진짜 답’은 심층 리포트에 있어요</h2>' +
            '<p class="sec-lead">무료 미리보기로 핵심만 먼저 보셨습니다. ' + (beta ? '베타 무료로 열면' : '결제가 승인되면') + ' 아래 5가지가 <b>즉시</b> 열립니다. 무료로 공개한 맞춤 면접 질문 2개 뒤의 나머지 <b>14개 질문</b>도 여기서 이어집니다.</p>' +
          '</div>' +
          '<div class="pw-lock" aria-hidden="true"><span>🔒</span><small>잠금 상태</small></div>' +
        '</div>' +
        '<ol class="pw-inc">' +
          '<li><span class="pi-no">①</span><div><b>6축 상세 해석 &amp; 제일 못 참는 유형 충돌 포인트</b><small>어느 축이 어떻게 어긋나는지, 대표님이 제일 못 참는 유형과 어디서 겹치는지 풀어드려요.</small></div></li>' +
          '<li><span class="pi-no">②</span><div><b>3개월 차 갈등 지뢰 &amp; 실제 처방 가이드</b><small>3개월 안에 터질 수 있는 지점 3곳과, 그 자리에서 바로 쓸 처방 문장을 드려요.</small></div></li>' +
          '<li><span class="pi-no">③</span><div><b>맞춤 면접 질문 16개 — 나머지 14개 잠금 해제</b><small>무료 2개 맛보기 뒤의 핵심 질문 4개 + 꼬리 질문 10개(총 16개)와 각 질문의 근거까지.</small></div></li>' +
          '<li><span class="pi-no">④</span><div><b>삼주 기질 협업 포인트 (대표님 화면 전용)</b><small>생년월일 6글자로 보는 두 사람의 기운 보완 포인트 — 대표님만 봅니다.</small></div></li>' +
          '<li><span class="pi-no">⑤</span><div><b>심층 리포트 PNG 2종 저장 + 인쇄</b><small>1080×1920 · 1080×1600 이미지 저장과 종이 인쇄까지.</small></div></li>' +
        '</ol>' +
        '<div class="pw-box">' +
          (beta
            ? '<div class="pw-price"><span class="pw-won">0<small>원</small></span><span class="pw-once">베타 · 선착순 무료 체험 · 정가 <s>' + fmtWon(PAY.PRICE) + '원</s></span></div>' +
              '<button class="btn btn-primary pw-cta" type="button" data-act="open-pay" id="payOpenBtn">베타 무료로 심층 리포트 열기 · 0원</button>' +
              '<p class="pw-sub">정식 오픈 전 무료 베타 · 1호 도입 피드백 · 익명 후기 한 줄 조건 · 카드 결제 없음</p>' +
              '<p class="pw-pack">정식 오픈 후 지원자 1명 심층 리포트 ' + fmtWon(PAY.PRICE) + '원 · 5명 패키지 ' + fmtWon(PAY.PRICE_PACK5) + '원 (건당 ' + fmtWon(PAY.PRICE_PACK5_PER) + '원 · ' + PAY.PRICE_PACK5_OFF + '% 할인 · 도입 문의) · ' + esc(PAY.BIZ.mail) + ' / ' + esc(PAY.BIZ.tel) + '</p>'
            : '<div class="pw-price"><span class="pw-won">' + fmtWon(PAY.PRICE) + '<small>원</small></span><span class="pw-once">1건 · 결제 후 이 리포트 영구 열람</span></div>' +
              '<button class="btn btn-primary pw-cta" type="button" data-act="open-pay" id="payOpenBtn">카드로 결제하고 심층 리포트 열기 · ' + fmtWon(PAY.PRICE) + '원</button>' +
              '<p class="pw-sub">이지페이(KICC) · 신용·체크카드 · 결제 승인 즉시 잠금 해제</p>' +
              '<p class="pw-pack">지원자 1명 심층 리포트 ' + fmtWon(PAY.PRICE) + '원 · 5명 패키지 ' + fmtWon(PAY.PRICE_PACK5) + '원 (건당 ' + fmtWon(PAY.PRICE_PACK5_PER) + '원 · ' + PAY.PRICE_PACK5_OFF + '% 할인 · 도입 문의) · ' + esc(PAY.BIZ.mail) + ' / ' + esc(PAY.BIZ.tel) + '</p>') +
        '</div>' +
        (beta
          ? '<p class="pw-note">베타 기간에는 결제 정보를 받지 않습니다. 써 보신 뒤 솔직한 피드백·익명 후기 한 줄만 남겨 주시면 큰 도움이 됩니다.</p>'
          : '<p class="pw-note">결제는 결제대행사 이지페이(KICC)·포트원이 처리하며, 카드 정보는 이 사이트에 저장되지 않습니다. 결제 전 이용약관·환불 규정을 확인해 주세요.</p>') +
      '</section>' +
      '<section class="locked-preview" id="lockedPreview" aria-label="잠긴 심층 리포트 미리보기">' +
        '<div class="lp-head"><span class="lp-badge">🔒 잠긴 심층 리포트 5종</span><span class="lp-hint">' + (beta ? '무료로 열면 이 자리에 그대로 열립니다' : '결제 후 이 자리에 그대로 열립니다') + '</span></div>' +
        '<div class="lp-grid">' +
          lockCard('①', '6축 상세 해석 &amp; 제일 못 참는 유형 충돌 포인트') +
          lockCard('②', '3개월 차 갈등 지뢰 &amp; 실제 처방 가이드') +
          lockCard('③', '맞춤 면접 질문 16개 (무료 2개 맛보기 + 14개 잠금)') +
          lockCard('④', '삼주 기질 협업 포인트 (대표님 화면 전용)') +
          lockCard('⑤', '심층 리포트 PNG 2종 저장 + 인쇄') +
        '</div>' +
      '</section>';
  }

  /* 베타 무료 모달 — BETA_FREE === true일 때만 결제 모달 대신 뜬다. 결제창·카드 정보 없음. */
  function betaModalHTML(rep) {
    var nm = rep.V.nm || '지원자';
    var B = PAY.BIZ;
    return '' +
      '<div class="pay-modal beta-modal" id="betaModal" role="dialog" aria-modal="true" aria-labelledby="betaTitle">' +
        '<div class="pm-back" data-act="pay-close"></div>' +
        '<div class="pm-card">' +
          '<button class="pm-x" type="button" data-act="pay-close" aria-label="닫기">✕</button>' +
          '<p class="pm-kicker">BETA · 선착순 무료 체험</p>' +
          '<h2 class="pm-title" id="betaTitle">베타 무료로 열어 드립니다</h2>' +
          '<p class="pm-lead">현재 정식 오픈 전 무료 베타 기간입니다. 써 보신 뒤 솔직한 피드백·익명 후기 한 줄만 남겨 주시면 큰 도움이 됩니다.</p>' +
          '<div class="pm-order">' +
            '<div class="pm-line"><span>' + esc(PAY.NAME) + '</span><b><s class="pm-was">' + fmtWon(PAY.PRICE) + '원</s> 0원</b></div>' +
            '<div class="pm-sub">' + esc(nm) + ' 지원자 · 베타 기간 무료 · 결제 없이 이 리포트가 바로 열립니다</div>' +
          '</div>' +
          '<ul class="pm-inc">' +
            '<li>6축 상세 해석 &amp; 제일 못 참는 유형 충돌 포인트</li>' +
            '<li>3개월 차 갈등 지뢰 &amp; 실제 처방 가이드</li>' +
            '<li>맞춤 면접 질문 16개 (무료 2개 맛보기 + 14개 잠금)</li>' +
            '<li>삼주 기질 협업 포인트 (대표님 전용)</li>' +
            '<li>심층 리포트 PNG 2종 저장 + 인쇄</li>' +
          '</ul>' +
          '<button class="btn btn-primary pm-pay" type="button" data-act="beta-unlock" id="betaUnlockBtn">무료로 전체 열기 <span aria-hidden="true">→</span></button>' +
          '<p class="pm-sub2">카드 정보·결제 없이 이 브라우저에 열림 기록만 저장됩니다. 열어 보신 뒤 솔직한 피드백·익명 후기 한 줄 부탁드립니다.</p>' +
          '<p class="pm-biz">' + esc(B.name) + ' · 대표 ' + esc(B.ceo) + ' · 사업자등록번호 ' + esc(B.num) + ' · 고객센터 ' + esc(B.tel) + '</p>' +
        '</div>' +
      '</div>';
  }

  function payModalHTML(rep) {
    var nm = rep.V.nm || '지원자';
    var B = PAY.BIZ;
    return '' +
      '<div class="pay-modal" id="payModal" role="dialog" aria-modal="true" aria-labelledby="payTitle">' +
        '<div class="pm-back" data-act="pay-close"></div>' +
        '<div class="pm-card">' +
          '<button class="pm-x" type="button" data-act="pay-close" aria-label="닫기">✕</button>' +
          '<p class="pm-kicker">결제 확인 · 이지페이(KICC)</p>' +
          '<h2 class="pm-title" id="payTitle">심층 리포트 잠금 해제</h2>' +
          '<div class="pm-order">' +
            '<div class="pm-line"><span>' + esc(PAY.NAME) + '</span><b>' + fmtWon(PAY.PRICE) + '원</b></div>' +
            '<div class="pm-sub">' + esc(nm) + ' 지원자 · 1건 · 결제 승인 즉시 이 리포트가 열립니다</div>' +
          '</div>' +
          '<ul class="pm-inc">' +
            '<li>6축 상세 해석 &amp; 제일 못 참는 유형 충돌 포인트</li>' +
            '<li>3개월 차 갈등 지뢰 &amp; 실제 처방 가이드</li>' +
            '<li>맞춤 면접 질문 16개 (무료 2개 맛보기 + 14개 잠금)</li>' +
            '<li>삼주 기질 협업 포인트 (대표님 전용)</li>' +
            '<li>심층 리포트 PNG 2종 저장 + 인쇄</li>' +
          '</ul>' +
          '<label class="pm-agree" for="payAgree"><input type="checkbox" id="payAgree">' +
            '<span><b>[필수]</b> 결제 및 환불 규정에 동의합니다.<br><small>결제 즉시 열람되는 디지털 콘텐츠로, 잠금을 열기 전에는 결제일로부터 7일 이내 전액 환불, 열람 후에는 환불이 제한됩니다.</small></span></label>' +
          '<details class="pm-terms"><summary>환불·이용 안내 자세히 보기</summary>' +
            '<p>본 상품은 결제 즉시 열람되는 디지털 콘텐츠입니다. 잠금을 열기 전에는 결제일로부터 7일 이내 청약철회(전액 환불)가 가능하며, 잠금을 연 뒤에는 콘텐츠 제공이 개시되어 환불이 제한됩니다(전자상거래법 제17조 제2항). 콘텐츠에 하자가 있거나 제공되지 않은 경우에는 전액 환불합니다. 환불 문의: ' + esc(B.mail) + ' / ' + esc(B.tel) + '</p>' +
            '<p>결제는 결제대행사 이지페이(KICC)와 결제 연동 서비스 포트원(PortOne)이 처리합니다. 카드 정보는 이 사이트로 오지 않으며, 이 사이트는 결제번호·금액·승인 결과만 받습니다.</p>' +
          '</details>' +
          '<button class="btn btn-primary pm-pay" type="button" data-act="pay-go" id="payGoBtn">카드로 결제하기 · ' + fmtWon(PAY.PRICE) + '원</button>' +
          '<p class="pm-err" id="payErr" role="alert"></p>' +
          '<p class="pm-sub2">이지페이(KICC) 신용·체크카드 결제창이 열립니다. 카드 정보는 결제대행사가 처리하며 이 사이트에 저장되지 않습니다.</p>' +
          '<details class="pm-bank"><summary>계좌이체(무통장)로 하고 싶다면</summary>' +
            '<p>아래 계좌로 입금하신 뒤 고객센터로 지원자 이름과 결과 링크를 보내주시면, 확인 후 이 리포트의 잠금을 열어드립니다.<br><b>' + esc(B.bank) + '</b> · 문의 ' + esc(B.mail) + ' / ' + esc(B.tel) + '</p>' +
          '</details>' +
          '<p class="pm-biz">' + esc(B.name) + ' · 대표 ' + esc(B.ceo) + ' · 사업자등록번호 ' + esc(B.num) + ' · 고객센터 ' + esc(B.tel) + '</p>' +
        '</div>' +
      '</div>';
  }

  function reportHTML(rep, paid) {
    var C = rep.C, V = rep.V, an = rep.an;
    var unlocked = !!paid;
    var dateStr = fmtDate(V.t);
    var scoreChips = '<span class="chip"><b>6축 차이 평균</b> ' + Math.round(an.meanAbs) + '점</span>' +
      '<span class="chip"><b>못 참는 유형 위험도</b> ' + Math.round(an.risk * 100) + '%</span>' +
      '<span class="chip"><b>응답일</b> ' + dateStr + '</span>';

    var axisBreakdown = AXES.map(function (ax, i) {
      var c = an.ceo[i], v = an.cand[i];
      return '' +
        '<div class="ab-row">' +
          '<div class="ab-name">' + esc(ax.name) + '<small>' + esc(ax.lowShort) + ' ↔ ' + esc(ax.highShort) + '</small></div>' +
          '<div>' +
            '<div class="ab-bar"><div class="ab-track"><span class="tick"></span>' +
              '<span class="ab-dot ceo" style="left:' + c + '%" title="대표님 ' + c + '점"></span>' +
              '<span class="ab-dot cand" style="left:' + v + '%" title="지원자 ' + v + '점"></span>' +
            '</div></div>' +
            '<div class="ab-poles"><span class="' + (c < 50 ? 'on' : '') + '">' + esc(ax.low) + '</span><span class="' + (c >= 50 ? 'on' : '') + '">' + esc(ax.high) + '</span></div>' +
            '<div class="ab-score">대표님 <b>' + c + '</b>점 · 지원자 <i>' + v + '</i>점 · 차이 <b>' + Math.abs(v - c) + '</b>점</div>' +
          '</div>' +
        '</div>';
    }).join('');

    var alertsHTML = an.alerts.map(function (al, i) {
      return '' +
        '<div class="alert' + (al.kind === 'killer' ? ' pin' : '') + '" data-alert="' + al.kind + '">' +
          '<div class="al-num">' + (i + 1) + '</div>' +
          '<div>' +
            '<div class="al-title">' + esc(al.title) + '</div>' +
            '<p class="al-text">' + esc(al.text) + '</p>' +
            '<div class="al-check">' + esc(al.check) + '</div>' +
          '</div>' +
        '</div>';
    }).join('');

    var iqNo = 0;
    var iqHTML = an.questions.map(function (q, i) {
      var myNo = ++iqNo;
      var probesHTML = (q.probes && q.probes.length)
        ? '<ul class="iq-probes">' + q.probes.map(function (p) {
            var pn = ++iqNo;
            return '<li data-qnum="' + pn + '"><span class="iq-pn" aria-hidden="true">' + pn + '</span><span>' + esc(p) + '</span></li>';
          }).join('') + '</ul>'
        : '';
      return '' +
        '<div class="iq' + (q.free ? ' is-free' : '') + (q.kind === 'scenario' ? ' is-scenario' : '') + '" data-iq="' + i + '" data-qnum="' + myNo + '" data-kind="' + esc(q.kind) + '">' +
          '<div class="iq-num">' + myNo + '</div>' +
          '<div class="iq-body">' +
            '<span class="iq-tag">' + esc(q.tag) + (q.free ? ' <em class="iq-free">무료 공개</em>' : '') + '</span>' +
            '<p class="iq-q">' + esc(q.q) + '</p>' +
            probesHTML +
            '<p class="iq-why"><b>왜 이 질문?</b> ' + esc(q.why) + '</p>' +
          '</div>' +
        '</div>';
    }).join('');

    var tipsHTML = an.tips.map(function (t) {
      return '<div class="tip"><span class="tip-month">' + esc(t.month) + '</span><h4 class="tip-title">' + esc(t.title) + '</h4><p class="tip-text">' + esc(t.text) + '</p></div>';
    }).join('');

    var subjHTML = V.s
      ? '<div class="subj-answer" id="subjAnswer">' + esc(V.s) + '</div>'
      : '<p class="sec-lead" style="margin:0">지원자가 주관식 답변을 비워 두었어요.</p>';

    var paidBadgeHTML = paid
      ? (paid.beta
        ? '<div class="paid-badge" id="paidBadge"><span class="pb-ok">✅ 베타 무료로 잠금 해제됨</span>' +
            '<span class="pb-meta">베타 0원 · 정가 ' + fmtWon(PAY.PRICE) + '원 · ' + fmtDate(paid.at) + '</span></div>' +
            '<p class="beta-fb" id="betaFeedbackNote">베타 무료 열람 중입니다 · 써 보신 뒤 솔직한 피드백·익명 후기 한 줄 부탁드립니다.</p>'
        : '<div class="paid-badge" id="paidBadge"><span class="pb-ok">✅ 심층 리포트 잠금 해제됨</span>' +
            '<span class="pb-meta">결제번호 ' + esc(paid.paymentId || '') + ' · ' + fmtWon(paid.amount || PAY.PRICE) + '원 · ' + fmtDate(paid.at) + '</span></div>')
      : '';
    var paidSections = unlocked
      ? ('' +
        paidBadgeHTML +

        axisDetailHTML(an) +

        '<section class="panel" id="alertPanel">' +
          '<p class="sec-kicker">심층 ② · 3개월 차 갈등 지뢰 &amp; 실제 처방 가이드</p>' +
          '<h2 class="sec-title">3개월 안에 먼저 부딪힐 지점 3곳과, 그때 바로 쓸 처방</h2>' +
          '<p class="sec-lead">6축 차이가 가장 큰 두 곳과, 대표님이 고른 ‘제일 못 참는 유형’이 겹치는 지점입니다. 면접에서 이 세 가지를 먼저 확인해 보세요.</p>' +
          '<div class="alert-list">' + alertsHTML + '</div>' +
        '</section>' +

        '<section class="panel" id="iqPanel">' +
          '<p class="sec-kicker">심층 ③ · 맞춤 면접 질문 16개 (핵심 6개 + 꼬리 10개)</p>' +
          '<h2 class="sec-title">이 지원자에게만 맞춘 질문 16개</h2>' +
          '<p class="sec-lead">가장 큰 차이와 ‘제일 못 참는 유형’, 그리고 가장 큰 차이 축의 실전 질문 1개까지 — 핵심 질문 6개 + 꼬리 질문 10개, 총 16개입니다. <b>무료 공개 표시가 붙은 2개</b>는 무료 미리보기에서 먼저 공개한 질문이고, 나머지 14개가 이번에 열린 질문이에요. 질문 아래 번호가 붙은 꼬리 질문까지 이어서 물어보면 답이 훨씬 선명해집니다.</p>' +
          '<div class="iq-list" id="iqList16">' + iqHTML + '</div>' +
        '</section>' +

        '<section class="panel" id="tipPanel">' +
          '<p class="sec-kicker">심층 ② · 3개월을 맞추는 온보딩 처방</p>' +
          '<h2 class="sec-title">뽑고 끝이 아니라, 3개월을 이렇게 맞춰 보세요</h2>' +
          '<div class="tips">' + tipsHTML + '</div>' +
        '</section>' +

        '<p class="sec-kicker paid-kicker">심층 ④ · 삼주 기질 협업 포인트</p>' +
        sajuSectionHTML(C, V) +

        '<div class="rep-actions">' +
          '<button class="btn btn-primary" type="button" data-act="png-1920">1080×1920 리포트 PNG 저장</button>' +
          '<button class="btn btn-ink" type="button" data-act="png-1600">1080×1600 요약 PNG 저장</button>' +
          '<button class="btn btn-outline" type="button" data-act="print-report">🖨 인쇄 / PDF로 저장</button>' +
          '<button class="btn btn-soft" type="button" data-act="copy-cand-link2">면접자용 링크 복사</button>' +
          '<span class="spacer"></span>' +
          '<button class="btn btn-outline" type="button" data-act="go-landing">처음 화면으로</button>' +
        '</div>' +
        bizFootHTML())
      : (freeQPreviewHTML(an) + paywallHTML(rep) + bizFootHTML());

    return '' +
      '<section class="report" id="reportRoot">' +
        '<div class="rep-head">' +
          '<div class="rep-kicker">대표님 전용 심층 리포트 <i>·</i> ' + esc(C.co || '우리 회사') + ' <i>·</i> ' + dateStr + ' <i>·</i> 지원자에게 보이지 않아요</div>' +
          '<h1 class="rep-title"><em>' + esc(V.nm || '지원자') + '</em> 지원자님과의<br>협업 케미 리포트</h1>' +
          '<p class="rep-sub">이력서로는 안 보이는 ‘나랑 일할 때 부딪히는 지점’과, 면접에서 꼭 던져야 할 맞춤 면접 질문 16개를 정리했어요.</p>' +
        '</div>' +

        '<div class="score-hero" id="scoreHero">' +
          '<div class="score-num"><span id="fitScore">' + an.fit + '</span><small>점</small></div>' +
          '<div class="score-side">' +
            '<span class="score-label">협업 케미 참고 지수 — 합불 무관</span>' +
            '<p class="score-desc">' + esc(an.fitText) + '</p>' +
            '<p class="score-meta">대표님 아키타입 <b>' + esc(an.ceoArch) + '</b> · 지원자 <b>' + esc(an.candArch) + '</b></p>' +
            '<div class="chips" style="margin-top:8px">' + scoreChips + '</div>' +
          '</div>' +
        '</div>' +

        '<section class="panel" id="radarPanel">' +
          '<p class="sec-kicker">6축 한눈에 보기 · 무료 미리보기</p>' +
          '<h2 class="sec-title">대표님과 지원자는 어디가 닮고, 어디가 다른가</h2>' +
          '<div class="radar-grid">' +
            '<div>' + radarSVG(an.ceo, an.cand) +
              '<div class="legend"><span><i class="lg-ceo"></i>대표님</span><span><i class="lg-cand"></i>지원자</span></div>' +
            '</div>' +
            '<div class="axis-breakdown">' + axisBreakdown + '</div>' +
          '</div>' +
        '</section>' +

        '<section class="panel" id="subjPanel">' +
          '<p class="sec-kicker">지원자의 주관식 답변 (원문 그대로)</p>' +
          '<p class="subj-q">“' + esc(CAND_SUBJ) + '”</p>' +
          subjHTML +
        '</section>' +

        paidSections +
      '</section>' +
      '<section id="boardSection" class="board" aria-label="지원자 비교 보드">' + boardHTML() + '</section>';
  }

  function renderReport(R, enc) {
    state.screen = 'report';
    var C = R.c, V = R.v;
    var an = analyze(C, V);
    var paid = paidRecord(enc);
    state.report = { C: C, V: V, an: an, enc: enc, R: R, paid: paid, dateStr: fmtDate(V.t) };
    document.title = (V.nm || '지원자') + ' 지원자님 협업 케미 리포트 · ' + (C.co || '결에 맞는 사람');
    resetHeaderForReport(C);
    addToBoard(enc, C, V, an);
    view.innerHTML = reportHTML(state.report, paid);
    window.scrollTo(0, 0);
  }

  /* ════════════════════════════════════════════════════════════════
     13. PNG 리포트 (1080×1920 / 1080×1600) — canvas 직접 그리기
     ════════════════════════════════════════════════════════════════ */
  var P = { paper: '#FFFFFF', paper2: '#F6FAFD', ink: '#1F2933', soft: '#4A5968', dim: '#6E7D8C', line: '#CBD8E2', pen: '#34495E', sky: '#4BA3D9', skyDeep: '#2678A8', skyMid: '#BAE0F5', skySoft: '#E1F1FC', slate: '#2C4A5E', rose: '#C85C50', roseSoft: '#FBEEEC' };
  function fSerif(px, w) { return (w || 900) + ' ' + px + 'px "Noto Serif KR","Apple SD Gothic Neo",serif'; }
  function fSans(px, w) { return (w || 500) + ' ' + px + 'px "Noto Sans KR","Apple SD Gothic Neo",sans-serif'; }
  function wrapLines(g, text, maxW) {
    var lines = [], cur = '';
    var t = String(text == null ? '' : text);
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      if (g.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function drawWrapped(g, text, x, y, maxW, lh, maxLines) {
    var lines = wrapLines(g, text, maxW);
    var shown = lines, truncated = false;
    if (maxLines && lines.length > maxLines) { shown = lines.slice(0, maxLines); truncated = true; }
    for (var i = 0; i < shown.length; i++) {
      var ln = shown[i];
      if (truncated && i === shown.length - 1) {
        while (g.measureText(ln + '…').width > maxW && ln.length > 1) ln = ln.slice(0, -1);
        ln += '…';
      }
      g.fillText(ln, x, y + i * lh);
    }
    return y + shown.length * lh;
  }
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function drawRadarCanvas(g, cx, cy, R, ceo, cand) {
    var N = 6;
    function ang(i) { return (-90 + i * 60) * Math.PI / 180; }
    function pt(i, v) { return [cx + Math.cos(ang(i)) * R * v / 100, cy + Math.sin(ang(i)) * R * v / 100]; }
    for (var ring = 1; ring <= 4; ring++) {
      g.beginPath();
      for (var i = 0; i < N; i++) { var p = pt(i, ring * 25); if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }
      g.closePath();
      g.fillStyle = ring === 4 ? P.paper2 : 'transparent';
      if (ring === 4) g.fill();
      g.strokeStyle = ring === 4 ? P.pen : P.line; g.lineWidth = ring === 4 ? 2 : 1.4; g.stroke();
    }
    for (var i2 = 0; i2 < N; i2++) { var q = pt(i2, 100); g.beginPath(); g.moveTo(cx, cy); g.lineTo(q[0], q[1]); g.strokeStyle = '#D5E3EE'; g.lineWidth = 1.4; g.stroke(); }
    function poly(arr, stroke, fill) {
      g.beginPath();
      for (var k = 0; k < N; k++) { var q2 = pt(k, arr[k]); if (k === 0) g.moveTo(q2[0], q2[1]); else g.lineTo(q2[0], q2[1]); }
      g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 3.4; g.lineJoin = 'round'; g.stroke();
    }
    poly(ceo, P.sky, 'rgba(75,163,217,.22)');
    poly(cand, P.slate, 'rgba(44,74,94,.16)');
    for (var a = 0; a < N; a++) { var q3 = pt(a, ceo[a]); g.beginPath(); g.arc(q3[0], q3[1], 6, 0, Math.PI * 2); g.fillStyle = P.sky; g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 2.2; g.stroke(); }
    for (var b = 0; b < N; b++) { var q4 = pt(b, cand[b]); g.beginPath(); g.arc(q4[0], q4[1], 6, 0, Math.PI * 2); g.fillStyle = P.slate; g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 2.2; g.stroke(); }
    g.font = fSans(21, 700); g.fillStyle = P.ink; g.textBaseline = 'middle';
    for (var c = 0; c < N; c++) {
      var q5 = pt(c, 123);
      var anchor = Math.abs(q5[0] - cx) < 16 ? 'center' : (q5[0] > cx ? 'left' : 'right');
      g.textAlign = anchor;
      g.fillText(AXES[c].short, q5[0], q5[1]);
    }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  }

  function drawReportCanvas(rep, H) {
    var W = 1080, compact = H < 1800;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    var C = rep.C, V = rep.V, an = rep.an;
    var M = 60, CW = W - M * 2;

    g.fillStyle = P.paper; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';

    // ── 상단 마스트헤드 ──
    g.fillStyle = P.soft; g.font = fSans(22, 700); g.fillText('정진영 · 팀핏 진단 랩 · 결에 맞는 사람', M, 50);
    g.font = fSerif(44, 900);
    var hTitle = '협업 케미 심층 리포트';
    var htW = g.measureText(hTitle).width;
    g.fillStyle = P.skyMid; g.fillRect(M - 6, 78, htW + 16, 26);
    g.fillStyle = P.ink; g.fillText(hTitle, M, 110);
    g.textAlign = 'right';
    g.fillStyle = P.dim; g.font = fSans(21, 500); g.fillText((C.co || '우리 회사') + ' · ' + rep.dateStr, W - M, 54);
    g.fillStyle = P.skyDeep; g.font = fSans(21, 700); g.fillText('대표님 전용 · 합불 무관 참고', W - M, 100);
    g.textAlign = 'left';
    g.fillStyle = P.ink; g.fillRect(0, 130, W, 2);
    g.fillStyle = P.sky; g.fillRect(0, 132, W, 6);

    // ── 이름 줄 ──
    var y = compact ? 176 : 184;
    g.fillStyle = P.ink; g.font = fSerif(compact ? 32 : 35, 900);
    g.fillText((V.nm || '지원자') + ' 지원자님 × ' + (C.nm || '대표님'), M, y + 20);
    g.fillStyle = P.dim; g.font = fSans(compact ? 18 : 19, 500);
    g.fillText('6축 차이 평균 ' + Math.round(an.meanAbs) + '점 · 못 참는 유형 위험 ' + Math.round(an.risk * 100) + '% · 응답일 ' + rep.dateStr, M, y + (compact ? 48 : 52));
    y += compact ? 64 : 74;

    // ── 점수 블록 ──
    var sh = compact ? 156 : 176;
    g.fillStyle = P.paper2; rr(g, M, y, CW, sh, 22); g.fill();
    g.strokeStyle = P.pen; g.lineWidth = 2; g.stroke();
    g.fillStyle = P.skyDeep; rr(g, M, y, 8, sh, 4); g.fill();
    var scoreStr = String(an.fit);
    g.fillStyle = P.ink; g.font = fSerif(compact ? 92 : 106, 900);
    var sw = g.measureText(scoreStr).width;
    var numBase = y + sh - (compact ? 30 : 38);
    g.fillStyle = P.skyMid; rr(g, M + 28, numBase - (compact ? 34 : 40), sw + 24, compact ? 40 : 46, 6); g.fill();
    g.fillStyle = P.ink; g.fillText(scoreStr, M + 36, numBase);
    g.font = fSans(compact ? 21 : 23, 800); g.fillStyle = P.dim; g.fillText('점', M + 36 + sw + 34, numBase - 4);
    var sx = compact ? 330 : 366;
    g.fillStyle = P.skySoft; rr(g, sx, y + (compact ? 12 : 16), compact ? 384 : 404, compact ? 36 : 40, 18); g.fill();
    g.strokeStyle = P.skyMid; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = P.skyDeep; g.font = fSans(compact ? 18 : 20, 800); g.fillText('협업 케미 참고 지수 — 합불 무관', sx + 17, y + (compact ? 37 : 43));
    g.fillStyle = P.ink; g.font = fSerif(compact ? 22 : 25, 700);
    drawWrapped(g, an.fitText, sx, y + (compact ? 74 : 86), compact ? 660 : 620, compact ? 28 : 31, 2);
    g.fillStyle = P.soft; g.font = fSans(compact ? 17 : 18, 500);
    g.fillText('대표님 ' + an.ceoArch + '  ·  지원자 ' + an.candArch, sx, y + sh - (compact ? 10 : 12));
    y += sh + (compact ? 18 : 22);

    // ── 레이더 + 6축 ──
    g.fillStyle = P.skyDeep; g.font = fSans(compact ? 18 : 19, 800); g.fillText('6축 한눈에 보기', M, y + 14);
    g.fillStyle = P.ink; g.font = fSerif(compact ? 26 : 28, 900); g.fillText('대표님과 지원자는 어디가 닮고, 어디가 다른가', M, y + (compact ? 51 : 58));
    y += compact ? 66 : 80;
    var R = compact ? 118 : 136;
    var cxR = M + R + (compact ? 44 : 50);
    var cyR = y + R * 1.2 + (compact ? 2 : 4);
    drawRadarCanvas(g, cxR, cyR, R, an.ceo, an.cand);
    // 범례 (레이더 아래 라벨 밑에)
    var legY = cyR + R * 1.2 + (compact ? 34 : 40);
    g.fillStyle = P.sky; g.beginPath(); g.arc(cxR - 70, legY - 6, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = P.soft; g.font = fSans(compact ? 17 : 18, 700); g.fillText('대표님', cxR - 57, legY);
    g.fillStyle = P.slate; g.beginPath(); g.arc(cxR + 24, legY - 6, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = P.soft; g.font = fSans(compact ? 17 : 18, 700); g.fillText('지원자', cxR + 37, legY);

    // 축 목록
    var ax = cxR + R * 1.2 + (compact ? 76 : 84);
    var aw = W - M - ax;
    var ry = cyR - R;
    var rowH = (R * 2) / 6;
    for (var i = 0; i < 6; i++) {
      var a = AXES[i], c = an.ceo[i], v = an.cand[i];
      g.fillStyle = P.ink; g.font = fSans(compact ? 16 : 18, 800); g.fillText(a.name, ax, ry + (compact ? 13 : 16));
      g.textAlign = 'right'; g.fillStyle = P.skyDeep; g.font = fSans(compact ? 15 : 17, 700);
      g.fillText('대표 ' + c, ax + aw - (compact ? 82 : 92), ry + (compact ? 13 : 16));
      g.fillStyle = P.slate; g.fillText('지원자 ' + v, ax + aw, ry + (compact ? 13 : 16));
      g.textAlign = 'left';
      var ty = ry + (compact ? 19 : 24);
      g.fillStyle = P.skySoft; rr(g, ax, ty, aw, compact ? 7 : 9, 4); g.fill(); g.strokeStyle = P.line; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = P.sky; g.beginPath(); g.arc(ax + aw * c / 100, ty + (compact ? 3.5 : 4.5), compact ? 6 : 7, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.stroke();
      g.fillStyle = P.slate; g.beginPath(); g.arc(ax + aw * v / 100, ty + (compact ? 3.5 : 4.5), compact ? 6 : 7, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.stroke();
      ry += rowH;
    }
    y = legY + (compact ? 14 : 18);

    // ── 부딪히기 쉬운 순간 3 ──
    g.fillStyle = P.skyDeep; g.font = fSans(compact ? 18 : 19, 800); g.fillText('부딪히기 쉬운 순간 3', M, y + 14);
    g.fillStyle = P.ink; g.font = fSerif(compact ? 26 : 28, 900); g.fillText('이 세 지점에서 먼저 부딪힐 수 있어요', M, y + (compact ? 51 : 58));
    y += compact ? 64 : 76;
    var ah = compact ? 72 : 88, agap = compact ? 6 : 8;
    for (var j = 0; j < an.alerts.length; j++) {
      var al = an.alerts[j];
      g.fillStyle = j === 2 ? P.roseSoft : P.paper2; rr(g, M, y, CW, ah, 14); g.fill();
      g.strokeStyle = j === 2 ? 'rgba(200,92,80,.55)' : P.pen; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = j === 2 ? P.rose : P.sky; g.beginPath(); g.arc(M + 30, y + (compact ? 25 : 28), compact ? 14 : 15, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FFFFFF'; g.font = fSans(compact ? 17 : 18, 900); g.textAlign = 'center';
      g.fillText(String(j + 1), M + 30, y + (compact ? 31 : 34)); g.textAlign = 'left';
      g.fillStyle = P.ink; g.font = fSans(compact ? 20 : 21, 800); g.fillText(al.title, M + 56, y + (compact ? 25 : 27));
      g.fillStyle = P.soft; g.font = fSans(compact ? 16 : 17, 500);
      if (compact) {
        var cl = wrapLines(g, al.text, CW - 56 - 18);
        var c1 = cl[0] || '';
        if (cl.length > 1) { while (g.measureText(c1 + '…').width > CW - 56 - 18 && c1.length > 1) c1 = c1.slice(0, -1); c1 += '…'; }
        g.fillText(c1, M + 56, y + 51);
      } else {
        drawWrapped(g, al.text, M + 56, y + 52, CW - 56 - 18, 23, 2);
      }
      y += ah + agap;
    }
    y += compact ? 6 : 10;

    // ── 맞춤 면접 질문 16개 (핵심 6 + 꼬리 10) ──
    g.fillStyle = P.skyDeep; g.font = fSans(compact ? 18 : 19, 800); g.fillText('맞춤 면접 질문 16개 (핵심 6개 + 꼬리 10개)', M, y + 14);
    g.fillStyle = P.ink; g.font = fSerif(compact ? 26 : 28, 900); g.fillText('이 지원자에게만 맞춘 질문과 꼬리 질문', M, y + (compact ? 51 : 58));
    y += compact ? 60 : 70;
    for (var k = 0; k < an.questions.length; k++) {
      var q = an.questions[k];
      if (compact) {
        g.fillStyle = P.ink; g.font = fSans(19, 800); g.fillText((k + 1) + '.', M, y + 19);
        g.fillStyle = P.soft; g.font = fSans(18, 500);
        var ql = wrapLines(g, q.q, CW - 38);
        var one = ql[0] || '';
        if (ql.length > 1) { while (g.measureText(one + '…').width > CW - 38 && one.length > 1) one = one.slice(0, -1); one += '…'; }
        g.fillText(one, M + 38, y + 19);
        y += 42;
      } else {
        var sy = y;
        g.fillStyle = P.ink; g.font = fSans(21, 800); g.fillText((k + 1) + '.', M, sy + 21);
        g.fillStyle = P.ink; g.font = fSerif(22, 700);
        var lines = wrapLines(g, q.q, CW - 40).slice(0, 2);
        for (var li = 0; li < lines.length; li++) g.fillText(lines[li], M + 40, sy + 21 + li * 28);
        var qBottom = sy + 21 + (lines.length - 1) * 28;
        if (q.probes && q.probes.length) {
          g.fillStyle = P.skyDeep; g.font = fSans(16, 600);
          var pl = wrapLines(g, '↳ ' + q.probes[0], CW - 40);
          var p1 = pl[0] || '';
          if (pl.length > 1) { while (g.measureText(p1 + '…').width > CW - 40 && p1.length > 1) p1 = p1.slice(0, -1); p1 += '…'; }
          g.fillText(p1, M + 40, qBottom + 24);
          y = qBottom + 24 + 10 + 8;
        } else {
          y = qBottom + 10 + 8;
        }
      }
    }

    // ── 푸터 ──
    g.strokeStyle = P.line; g.lineWidth = 2; g.beginPath(); g.moveTo(M, H - 88); g.lineTo(W - M, H - 88); g.stroke();
    g.fillStyle = P.ink; g.font = fSans(19, 800); g.fillText('결에 맞는 사람 · 정진영 · 팀핏 진단 랩', M, H - 52);
    g.fillStyle = P.dim; g.font = fSans(16, 500);
    g.fillText('※ 협업 케미 참고 지수는 합불 판정이 아닌 참고용이며, 실제 채용 결정의 근거가 아닙니다. 결과는 링크와 브라우저에만 저장됩니다.', M, H - 24);

    window.CEO_FIT_LAST_CANVAS = { w: W, h: H, dataUrl: cv.toDataURL('image/png'), contentBottom: y };
    return cv;
  }

  function exportReportPNG(H) {
    var rep = state.report;
    if (!rep) return;
    var finish = function () {
      try {
        var cv = drawReportCanvas(rep, H);
        var name = '협업케미리포트_' + (rep.V.nm || '지원자') + '_' + H + '.png';
        if (cv.toBlob) {
          cv.toBlob(function (blob) {
            if (!blob) { toast('PNG 저장에 실패했어요.'); return; }
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = name;
            document.body.appendChild(a); a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 1500);
            toast(H + ' 리포트 PNG를 만들었어요.');
          }, 'image/png');
        } else {
          var a2 = document.createElement('a'); a2.href = cv.toDataURL('image/png'); a2.download = name; a2.click();
          toast(H + ' 리포트 PNG를 만들었어요.');
        }
      } catch (e) { toast('PNG 생성 중 문제가 생겼어요.'); }
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(finish, finish);
    else finish();
  }

  /* ── 결제 모달 · 포트원 V2 + 이지페이(KICC) ─────────────────
   * 결제창 호출 → 포트원 승인 → /verify-payment 서버 검증 → 잠금 해제 순서로만 연다.
   * 결제창을 닫거나 승인되지 않으면 잠금은 절대 열리지 않는다.
   */
  function openPay() {
    var rep = state.report; if (!rep) return;
    var root = document.getElementById('payModalRoot'); if (!root) return;
    root.innerHTML = BETA_FREE ? betaModalHTML(rep) : payModalHTML(rep);
    root.hidden = false;
    document.body.classList.add('modal-open');
    setTimeout(function () { var f = BETA_FREE ? $('#betaUnlockBtn') : $('#payAgree'); if (f) f.focus(); }, 40);
  }
  /* 베타 무료 잠금 해제 — 결제 없이 ceofit.v1.paid 에 beta 기록을 남기고 리포트를 다시 그린다. */
  function unlockBetaFree() {
    var rep = state.report; if (!rep) return;
    var enc = rep.enc;
    savePaid(enc, {
      paymentId: 'beta-free', amount: 0, at: new Date().toISOString(),
      product: PAY.PRODUCT, beta: true, receiptUrl: null
    });
    closePay();
    renderReport(rep.R, enc);
    toast('베타 무료로 심층 리포트 잠금이 열렸습니다.');
    setTimeout(function () { var el = $('#paidBadge'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
  }
  function closePay() {
    var root = document.getElementById('payModalRoot'); if (!root) return;
    root.hidden = true; root.innerHTML = '';
    document.body.classList.remove('modal-open');
  }
  function payByCard() {
    var rep = state.report; if (!rep) return;
    var err = $('#payErr'), agree = $('#payAgree'), btn = $('#payGoBtn');
    if (err) err.textContent = '';
    if (!agree || !agree.checked) {
      if (err) err.innerHTML = '이용약관 및 환불 규정에 <b>동의</b>해야 결제할 수 있습니다.';
      return;
    }
    if (btn) btn.disabled = true;
    loadPortOne().then(function (PortOne) {
      var paymentId = 'ceofit-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      var orderName = PAY.NAME + ' · ' + (rep.V.nm || '지원자') + ' 지원자 (1건)';
      return PortOne.requestPayment({
        storeId: PAY.STORE_ID,
        channelKey: PAY.CHANNEL_KEY,
        paymentId: paymentId,
        orderName: orderName,
        totalAmount: PAY.PRICE,
        currency: 'KRW',
        payMethod: 'CARD'
      }).then(function (res) {
        if (btn) btn.disabled = false;
        if (!res || res.code) {
          if (err) err.innerHTML = '결제가 완료되지 않았습니다. ' + esc(res && res.message ? res.message : '결제창을 닫으셨다면 다시 시도해 주세요.');
          return;
        }
        verifyCardPayment(paymentId);
      }, function (e) {
        if (btn) btn.disabled = false;
        if (err) err.textContent = '결제창을 여는 중 문제가 생겼습니다. ' + (e && e.message ? e.message : '잠시 후 다시 시도해 주세요.');
      });
    }, function () {
      if (btn) btn.disabled = false;
      if (err) err.textContent = '결제 모듈을 불러오지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.';
    });
  }
  function verifyCardPayment(paymentId) {
    var rep = state.report; if (!rep) return;
    var err = $('#payErr');
    if (err) err.innerHTML = '<span class="spinner"></span>결제를 확인하는 중…';
    fetch(PAY.VERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ paymentId: paymentId, product: PAY.PRODUCT })
    }).then(function (r) { return r.json(); }).then(function (vb) {
      if (!vb || !vb.ok) {
        if (err) err.innerHTML = '결제는 됐는데 확인에 실패했습니다. 고객문의 ' + esc(PAY.BIZ.mail) + ' 로 알려 주세요.' + (vb && vb.code ? ' (' + esc(vb.code) + ')' : '');
        return;
      }
      if (Number(vb.paidAmount) !== PAY.PRICE) {
        if (err) err.innerHTML = '결제 금액이 상품 금액과 달라 잠금을 열지 않았습니다. 고객문의 ' + esc(PAY.BIZ.mail) + ' 로 알려 주세요.';
        return;
      }
      var enc = rep.enc;
      savePaid(enc, {
        paymentId: vb.paymentId || paymentId, amount: vb.paidAmount,
        at: vb.verifiedAt || new Date().toISOString(), product: PAY.PRODUCT, receiptUrl: vb.receiptUrl || null
      });
      closePay();
      renderReport(rep.R, enc);
      toast('심층 리포트 잠금이 열렸습니다.');
      setTimeout(function () { var el = $('#paidBadge'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
    }).catch(function () {
      if (err) err.innerHTML = '결제는 됐는데 확인에 실패했습니다. 고객문의 ' + esc(PAY.BIZ.mail) + ' 로 알려 주세요.';
    });
  }

  /* ════════════════════════════════════════════════════════════════
     14. 이벤트
     ════════════════════════════════════════════════════════════════ */
  function onOptionClick(btn) {
    var q = +btn.getAttribute('data-q'), v = +btn.getAttribute('data-v');
    var isCand = state.screen === 'candidate';
    var answers = isCand ? state.candDraft.answers : state.ceoDraft.answers;
    answers[q] = v;
    var card = btn.closest('[data-qcard]');
    if (card) {
      var opts = card.querySelectorAll('.opt');
      for (var i = 0; i < opts.length; i++) {
        var on = opts[i] === btn;
        opts[i].classList.toggle('is-on', on);
        opts[i].setAttribute('aria-checked', on ? 'true' : 'false');
      }
    }
    // 페이지 완료 여부 갱신
    var page = isCand ? state.candDraft.page : state.ceoDraft.page;
    var done = answers.slice(page * 5, page * 5 + 5).every(function (x) { return x != null; });
    if (isCand) {
      var nb = $('[data-act="cand-next"]');
      if (nb) nb.disabled = !done;
      var msg = $('#candQMsg'); if (msg) msg.textContent = done ? '' : '5문항을 모두 골라 주세요.';
    } else {
      var nb2 = $('[data-act="ceo-next"]');
      if (nb2) nb2.disabled = !done;
      var msg2 = $('#ceoQMsg'); if (msg2) msg2.textContent = done ? '' : '5문항을 모두 골라 주세요.';
    }
  }

  function onClick(e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');

    /* ── 랜딩 ── */
    if (act === 'start') {
      state.ceoDraft = newCeoDraft(true);
      renderCeoInfo();
      return;
    }
    if (act === 'open-saved-ceo') {
      var saved = loadCEO();
      if (saved && saved.ceo) {
        state.ceoObj = saved.ceo; state.ceoEncP = saved.p;
        state.ceoDraft = newCeoDraft(false);
        renderCeoDone();
      }
      return;
    }
    if (act === 'show-board') {
      var sec = $('#boardSection');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (act === 'go-landing') { state.report = null; renderLanding(); return; }

    /* ── 대표님 정보 ── */
    if (act === 'ceo-info-next') {
      readCeoInfo();
      if (!validateCeoInfo()) return;
      state.ceoDraft.page = 0;
      renderCeoPage();
      return;
    }
    if (act === 'ceo-prev') {
      if (state.ceoDraft.page === 0) { renderCeoInfo(); return; }
      state.ceoDraft.page -= 1; renderCeoPage(); return;
    }
    if (act === 'ceo-next') {
      if (state.ceoDraft.page < 5) { state.ceoDraft.page += 1; renderCeoPage(); }
      else renderCeoKiller();
      return;
    }
    if (act === 'ceo-killer-prev') { state.ceoDraft.page = 5; renderCeoPage(); return; }
    if (act === 'ceo-finish') {
      if (state.ceoDraft.killer == null) return;
      var inf = state.ceoDraft.info;
      var C = {
        v: 1, co: inf.co, nm: inf.nm, ind: inf.ind, sz: inf.sz, em: inf.em,
        bd: inf.bd, bc: inf.bc, rb: inf.rb ? 1 : 0,
        a: state.ceoDraft.answers.slice(), k: state.ceoDraft.killer
      };
      var encP = encodePayload(C);
      state.ceoObj = C; state.ceoEncP = encP;
      saveJSON(LS_CEO, { info: inf, ceo: C, p: encP, savedAt: Date.now() });
      renderCeoDone();
      return;
    }
    if (act === 'restart-ceo') {
      state.ceoDraft = newCeoDraft(false);
      renderCeoInfo();
      return;
    }
    if (act === 'copy-cand-link' || act === 'copy-cand-link2') {
      var C2 = state.ceoObj || (state.report && state.report.C);
      if (!C2) return;
      var enc2 = state.ceoEncP || encodePayload(C2);
      copyText(baseUrl() + '?p=' + enc2, '면접자용 링크를 복사했어요.');
      return;
    }
    if (act === 'copy-share-text') {
      var C3 = state.ceoObj;
      if (!C3) return;
      copyText(shareTextFor(C3, baseUrl() + '?p=' + state.ceoEncP), '카카오톡·문자용 문구를 복사했어요.');
      return;
    }

    /* ── 비교 보드 ── */
    if (act === 'board-open') {
      var idx = +t.getAttribute('data-idx');
      var list = loadBoard(), it = list[idx];
      if (it && it.r) openResult(it.r);
      return;
    }
    if (act === 'board-del') {
      var idx2 = +t.getAttribute('data-idx');
      var list2 = loadBoard(); list2.splice(idx2, 1); saveBoard(list2);
      refreshBoard(); toast('비교 보드에서 지웠어요.');
      return;
    }
    if (act === 'board-clear') {
      if (!window.confirm('이 브라우저에 저장된 지원자 비교 보드를 모두 비울까요?')) return;
      saveBoard([]); refreshBoard(); toast('비교 보드를 비웠어요.');
      return;
    }
    if (act === 'board-import') {
      var inp = $('#boardImportInput');
      var code = extractResultCode(inp ? inp.value : '');
      if (!code) { toast('결과 링크나 결과 코드를 확인해 주세요.'); return; }
      openResult(code);
      return;
    }

    /* ── 대표님 질문/마지막 문항 ── */
    if (act === 'q-opt') { onOptionClick(t); return; }
    if (act === 'killer-opt') {
      var kv = +t.getAttribute('data-v');
      state.ceoDraft.killer = kv;
      var all = view.querySelectorAll('.killer-opt');
      for (var i = 0; i < all.length; i++) {
        var on = all[i] === t;
        all[i].classList.toggle('is-on', on);
        all[i].setAttribute('aria-checked', on ? 'true' : 'false');
      }
      var fb = $('[data-act="ceo-finish"]'); if (fb) fb.disabled = false;
      var km = $('#ceoKMsg'); if (km) km.textContent = '';
      return;
    }

    /* ── 지원자 ── */
    if (act === 'cand-start') {
      if (!candValidateIntro()) return;
      state.candStage = 'q'; state.candDraft.page = 0;
      renderCandidate();
      return;
    }
    if (act === 'cand-prev') {
      if (state.candDraft.page === 0) { state.candStage = 'intro'; renderCandidate(); return; }
      state.candDraft.page -= 1; renderCandidate(); return;
    }
    if (act === 'cand-next') {
      if (state.candDraft.page < 3) { state.candDraft.page += 1; renderCandidate(); }
      else { state.candStage = 'subj'; renderCandidate(); }
      return;
    }
    if (act === 'cand-subj-prev') { state.candStage = 'q'; state.candDraft.page = 3; renderCandidate(); return; }
    if (act === 'cand-submit') {
      var ta = $('#cSubj'); state.candDraft.subj = ta ? ta.value.trim().slice(0, 400) : '';
      var C0 = state.candC, d0 = state.candDraft;
      var V = { nm: d0.nm, ph: d0.ph, bd: d0.bd, bc: d0.bc, a: d0.answers.slice(), s: d0.subj, t: Date.now() };
      var R = { c: C0, v: V };
      state.candV = V;
      state.candResultEnc = encodePayload(R);
      state.candStage = 'done';
      renderCandidate();
      return;
    }
    if (act === 'copy-result-link') {
      copyText(baseUrl() + '?r=' + state.candResultEnc, '결과 링크를 복사했어요. 대표님께 전달해 주세요.');
      return;
    }
    if (act === 'submit-result') {
      var link = baseUrl() + '?r=' + state.candResultEnc;
      copyText(link, '결과 링크를 복사했어요.');
      var ml = $('#mailtoLink');
      if (ml && ml.href) { setTimeout(function () { window.location.href = ml.href; }, 350); }
      return;
    }
    if (act === 'copy-result-code') {
      copyText(state.candResultEnc, '결과 코드를 복사했어요.');
      return;
    }

    /* ── 리포트 ── */
    if (act === 'open-pay') { openPay(); return; }
    if (act === 'beta-unlock') { unlockBetaFree(); return; }
    if (act === 'pay-close') { closePay(); return; }
    if (act === 'pay-go') { payByCard(); return; }
    if (act === 'print-report') {
      if (!state.report || !paidRecord(state.report.enc)) { toast('심층 리포트 잠금을 먼저 열어 주세요.'); return; }
      window.print(); return;
    }
    if (act === 'png-1920' || act === 'png-1600') {
      if (!state.report || !paidRecord(state.report.enc)) { toast('심층 리포트 잠금을 먼저 열어 주세요.'); return; }
      exportReportPNG(act === 'png-1920' ? 1920 : 1600); return;
    }
  }

  function openResult(enc) {
    try {
      var R = decodePayload(enc);
      if (!R || !R.c || !R.v || !Array.isArray(R.c.a) || !Array.isArray(R.v.a)) throw new Error('bad');
      history.pushState(null, '', baseUrl() + '?r=' + enc);
      renderReport(R, enc);
    } catch (e) {
      toast('결과 링크나 코드를 읽지 못했어요. 링크가 잘리지 않았는지 확인해 주세요.');
    }
  }

  /* ════════════════════════════════════════════════════════════════
     15. 라우팅 / 초기화
     ════════════════════════════════════════════════════════════════ */
  function renderError(msg) {
    state.screen = 'error';
    resetHeaderForLanding();
    view.innerHTML = '<div class="err-box"><h2>링크를 열지 못했어요</h2><p>' + esc(msg) + '</p><a class="btn btn-primary" href="./">대표님 진단으로 가기</a></div>';
  }

  function route() {
    var params = new URLSearchParams(location.search);
    var p = params.get('p');
    var r = params.get('r');
    if (p) {
      try {
        var C = decodePayload(p);
        if (!C || !Array.isArray(C.a) || C.a.length !== 30) throw new Error('bad');
        state.candC = C; state.candEncP = p;
        state.candStage = 'intro';
        state.candDraft = { nm: '', ph: '', bd: '', bc: 's', agree: false, answers: new Array(20).fill(null), subj: '', page: 0 };
        renderCandidate();
      } catch (e) { renderError('면접자용 링크가 올바르지 않아요. 대표님께 링크를 다시 요청해 주세요.'); }
      return;
    }
    if (r) {
      try {
        var R = decodePayload(r);
        if (!R || !R.c || !R.v || !Array.isArray(R.c.a) || !Array.isArray(R.v.a)) throw new Error('bad');
        renderReport(R, r);
      } catch (e) { renderError('결과 링크나 코드가 올바르지 않아요. 링크가 잘리지 않았는지 확인해 주세요.'); }
      return;
    }
    renderLanding();
  }

  function onChange(e) {
    if (e.target && e.target.id === 'cAgree') {
      var checked = !!e.target.checked;
      if (state.candDraft) state.candDraft.agree = checked;
      var b = $('#candStartBtn'); if (b) b.disabled = !checked;
      var m = $('#candErr'); if (m && checked) m.textContent = '';
    }
  }
  window.addEventListener('popstate', route);
  view.addEventListener('click', onClick);
  view.addEventListener('change', onChange);
  var payRootEl = document.getElementById('payModalRoot');
  if (payRootEl) payRootEl.addEventListener('click', onClick);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var t = $('#toast'); if (t) t.classList.remove('on');
      var root = document.getElementById('payModalRoot');
      if (root && !root.hidden) closePay();
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route);
  else route();

  /* 테스트용 노출 (읽기 전용 참고) */
  window.CEO_FIT = {
    sajuOf: sajuOf, resolveBirth: resolveBirth, lunarToSolar: lunarToSolar, analyze: analyze,
    encodePayload: encodePayload, decodePayload: decodePayload, AXES: AXES, KILLERS: KILLERS,
    PAY: PAY, BETA_FREE: BETA_FREE, reportKey: reportKey, paidRecord: paidRecord, isUnlocked: function (enc) { return !!paidRecord(enc); },
    state: state
  };
})();
