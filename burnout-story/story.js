/* ══════════════════════════════════════════════════════════════════════════
   『오늘도 버티는 나의 하루』 — 소진예방 분기 스토리텔링 웹앱 공용 데이터
   · host.html(진행자) 과 index.html(청중) 이 함께 읽습니다.
   · 직군 프리셋(토큰 치환) · 5단계 분기 트리 · 4가지 소진 축/유형
   · 현장 근거/통계(국내 보도 기사·조사 연구에서 확인된 수치만 수록)
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  /* ───────────── 4가지 소진 축 ───────────── */
  var AXES = {
    over:     { name: "과잉책임", icon: "🔥", color: "#FF6B5B" },
    suppress: { name: "감정억압", icon: "😶", color: "#A78BFA" },
    boundary: { name: "경계모호", icon: "🌀", color: "#38E1F0" },
    resil:    { name: "회복탄력", icon: "🛡️", color: "#34D399" }
  };
  var AXIS_KEYS = ["over", "suppress", "boundary", "resil"];

  /* ───────────── 4가지 소진 유형 ───────────── */
  var TYPES = {
    over: {
      key: "over", emoji: "🔥", name: "불타는 과잉책임형", tag: "‘내가 안 하면 누가 해?’",
      color: "#FF6B5B",
      desc: "책임감 하나로 오늘도 남의 짐까지 떠안았습니다. 신뢰는 두껍지만, 그 불은 결국 나를 먼저 태웁니다.",
      care: "내 책임의 범위를 ‘나’까지 넓혀 주세요. 오늘 밤 편히 쉬는 것도 책임입니다.",
      rel: "관계에서는 부탁을 거절하지 못하고 ‘내가 다 할게’가 먼저 나오는 편이었습니다. 다음 부탁 앞에서 ‘한 번만 생각해볼게요’를 먼저 말해보세요."
    },
    suppress: {
      key: "suppress", emoji: "😶", name: "웃는 가면 감정억압형", tag: "얼굴은 미소, 속은 소화제",
      color: "#A78BFA",
      desc: "오늘 하루, 화내지 않으려고 얼마나 많이 웃었을까요. 괜찮은 척은 잘했지만 마음은 아직 ‘억울하다’고 말하고 있습니다.",
      care: "‘괜찮아요’ 대신 ‘좀 힘들었어요’라고 한 번만 말해도 괜찮습니다.",
      rel: "관계에서는 상처를 웃음으로 덮고 ‘괜찮다’고 말해온 편이었습니다. 가까운 한 사람에게 오늘의 진짜 표정을 보여주는 것부터 시작해 보세요."
    },
    boundary: {
      key: "boundary", emoji: "🌀", name: "경계 실종 떠돌이형", tag: "거절 한 마디를 못 해서",
      color: "#38E1F0",
      desc: "내 일과 남의 일 사이의 선이 흐려지고, 정작 내 하루는 누구의 것이었는지 모르게 흘러갔습니다. 미움이 아니라 연습이 필요한 상태입니다.",
      care: "‘내 일’과 ‘남의 일’을 가르는 선 하나면 충분합니다. 내일 첫 부탁 앞에서 한 번만 멈춰 서세요.",
      rel: "관계에서는 거절을 못 해 애매하게 넘기거나 다 떠안아온 편이었습니다. ‘그건 제 담당이 아니라서요’ 한 문장을 미리 익혀 두면 경계가 생깁니다."
    },
    resil: {
      key: "resil", emoji: "🛡️", name: "단단한 회복탄력형", tag: "오늘을 버틴 게 아니라, 나를 지켰다",
      color: "#34D399",
      desc: "숨을 고르고, 선을 긋고, 도움을 요청할 줄 알았습니다. 완벽하진 않았어도 오늘 당신은 스스로를 잘 지켰습니다.",
      care: "오늘 지킨 그 감각을 내일도 반복해 주세요. 작은 경계와 짧은 회복이 쌓여 단단해집니다.",
      rel: "관계에서는 감정을 말로 꺼내고 경계를 분명히 한 편이었습니다. 그 소통 방식을 내일의 동료·상사·고객에게도 한 번 더 이어가 보세요."
    }
  };

  /* ───────────── 인간관계 대처 성향(4가지) ───────────── */
  var REL_STYLES = {
    boundary: { key: "boundary", icon: "🧱", name: "경계 설정형", color: "#34D399",
      desc: "‘안 되는 건 안 된다’를 말로 꺼낼 줄 압니다. 잠깐의 눈치보다 긴 신뢰를 택하는 소통 방식입니다." },
    express:  { key: "express", icon: "💬", name: "솔직 표현형", color: "#60A5FA",
      desc: "감정과 도움 요청을 말로 꺼냅니다. 약한 게 아니라 관계를 건강하게 만드는 소통입니다." },
    swallow:  { key: "swallow", icon: "🤐", name: "삼키는 평화주의형", color: "#A78BFA",
      desc: "겉으로는 괜찮아 보이지만 속으로 삼키는 쪽입니다. 웃음 뒤에 한숨이 쌓입니다." },
    carry:    { key: "carry", icon: "🎒", name: "떠안는 해결사형", color: "#FF8A5C",
      desc: "부탁이 오면 ‘내가’가 먼저 나옵니다. 신뢰는 두껍지만, 그 무게는 혼자 집니다." }
  };

  /* ───────────── 5단계 타임라인 ───────────── */
  var STAGES = [
    { n: 1, time: "08:40", label: "출근" },
    { n: 2, time: "10:30", label: "오전 위기" },
    { n: 3, time: "12:30", label: "점심" },
    { n: 4, time: "15:20", label: "오후 폭발" },
    { n: 5, time: "18:40", label: "퇴근길" },
    { n: 6, time: "21:20", label: "집에서" }
  ];

  /* ───────────── 직군 프리셋(토큰) ───────────── */
  var PRESETS = {
    kb: {
      key: "kb", label: "KB보험·금융", icon: "🛡️", short: "KB보험·금융",
      tokens: {
        NAME: "KB보험 김 대리", ROLE: "보험설계사",
        BOSS: "지점장님", PEER: "옆자리 동료 설계사", CLIENT: "고객님", PLACE: "지점",
        FIELD: "보험 청구·보장 설명",
        URGENT: "고객 보상·청구 관련 급한 카톡",
        TASK: "청구 서류와 보장 분석표",
        TASK2: "지점 실적 조회와 갱신 고객 명단",
        PRESSURE: "지점 실적 조회 압박",
        DEMAND: "까다로운 클레임과 해지 방어",
        SOCIAL: "지점 회식",
        CONTACT: "밤 9시 고객 카톡",
        DESK: "보장 분석서가 쌓인 책상"
      },
      rx: {
        over: "{CONTACT}에는 답하지 않는다 — ‘늦은 시간에는 내일 확인할게요’ 한 줄을 저장해 두자.",
        suppress: "가면을 벗는 10분 — 오늘 삼킨 말 한 줄을 베란다에서 소리 내어 말해본다.",
        boundary: "‘그 건은 제 담당이 아니라서요, 담당자와 연결해 드릴게요.’ 거절 문장 하나만 외운다.",
        resil: "오늘 나를 지킨 순간 1개(15분 산책·거절·도움 요청)를 메모에 적고, 내일도 그대로 해본다."
      }
    },
    office: {
      key: "office", label: "일반 직장인", icon: "💼", short: "일반 직장인",
      tokens: {
        NAME: "김 대리", ROLE: "영업팀 대리",
        BOSS: "팀장님", PEER: "옆자리 동료", CLIENT: "거래처 담당자", PLACE: "사무실",
        FIELD: "보고서·회의·실적",
        URGENT: "팀장님의 급한 보고서 요청",
        TASK: "보고서와 실적표",
        TASK2: "타 부서에서 넘어온 자료",
        PRESSURE: "이번 달 실적 압박",
        DEMAND: "거래처의 무리한 일정 변경과 추가 요청",
        SOCIAL: "팀 회식",
        CONTACT: "밤 9시 팀장님 카톡",
        DESK: "보고서가 쌓인 책상"
      },
      rx: {
        over: "퇴근 후 카톡 알림을 30분만 꺼둔다 — ‘지금 퇴근했어요, 내일 확인할게요’ 한 줄을 남기고.",
        suppress: "‘괜찮아요’ 대신 ‘저는 좀 힘들었어요’라고 오늘 딱 한 번 말해보기.",
        boundary: "업무 요청을 받으면 ‘제 일정 확인하고 30분 뒤에 답할게요’를 먼저 말한다.",
        resil: "오늘 좋았던 순간 1개를 적어두고, 내일 그 시간(산책·칼퇴)을 일부러 만든다."
      }
    },
    public: {
      key: "public", label: "공무원·공공기관", icon: "🏛️", short: "공무원·공공기관",
      tokens: {
        NAME: "박 주무관", ROLE: "주민복지팀 주무관",
        BOSS: "과장님", PEER: "같은 팀 주무관", CLIENT: "민원인", PLACE: "민원실",
        FIELD: "민원 응대·예산·감사",
        URGENT: "악성 민원 전화",
        TASK: "감사 자료와 예산 보고서",
        TASK2: "당직 일정과 민원 회신",
        PRESSURE: "감사·예산 마감 압박",
        DEMAND: "감정적인 민원과 반복 전화",
        SOCIAL: "부서 회식",
        CONTACT: "밤 9시 민원·당직 전화",
        DESK: "민원 서류가 쌓인 책상"
      },
      rx: {
        over: "오늘 밤엔 민원 전화 생각을 내려놓고, ‘그 사람의 민원’과 ‘나의 가치’를 분리해서 적어본다.",
        suppress: "민원 응대 중 삼킨 말 한 줄을 종이에 그대로 써서 찢어버린다.",
        boundary: "‘이 부분은 제 권한 밖입니다, 담당 부서를 안내해 드리겠습니다.’ 내일 첫 통화에 그대로 써본다.",
        resil: "오늘 나를 지켜준 동료·가족에게 ‘고맙다’ 한 마디, 그리고 10분 먼저 퇴근하기."
      }
    }
  };

  /* 직접 넣기 직군 사전 — 자주 쓰는 직군은 현실 맥락까지 맞춰 준다 */
  var CUSTOM_DICT = {
    "간호사": { boss: "수간호사님", peer: "동료 간호사", client: "환자와 보호자", place: "병동", field: "환자 케어·인수인계", urgent: "응급 호출과 인수인계 요청", task: "인수인계서와 투약 기록", task2: "밀린 기록과 다음 교대 준비", pressure: "병동 인력 부족 압박", demand: "보호자의 다그침과 반복 요청", social: "병원 회식", contact: "밤 9시 병동 문자", desk: "차트가 쌓인 간호사실" },
    "어린이집 교사": { boss: "원장님", peer: "옆 반 선생님", client: "학부모", place: "교실", field: "보육·학부모 상담", urgent: "학부모 연락과 준비물 요청", task: "보육 일지와 준비물", task2: "행사 준비와 원내 서류", pressure: "원아 모집·행사 준비 압박", demand: "학부모의 무리한 요청", social: "교사 회식", contact: "밤 9시 학부모 카톡", desk: "교구와 서류가 쌓인 책상" },
    "유치원 교사": { boss: "원장님", peer: "옆 반 선생님", client: "학부모", place: "교실", field: "보육·학부모 상담", urgent: "학부모 연락과 준비물 요청", task: "보육 일지와 준비물", task2: "행사 준비와 원내 서류", pressure: "원아 모집·행사 준비 압박", demand: "학부모의 무리한 요청", social: "교사 회식", contact: "밤 9시 학부모 카톡", desk: "교구와 서류가 쌓인 책상" },
    "교사": { boss: "부장 선생님", peer: "옆 반 선생님", client: "학부모", place: "교무실", field: "수업·생활지도·학부모 상담", urgent: "학부모 연락과 결재 요청", task: "수업 준비와 생활기록부", task2: "행사 준비와 각종 서류", pressure: "평가·행사 준비 압박", demand: "학부모의 무리한 요청", social: "교직원 회식", contact: "밤 9시 학부모 카톡", desk: "서류가 쌓인 교무실 책상" },
    "영업사원": { boss: "영업팀장님", peer: "옆자리 영업사원", client: "거래처 담당자", place: "영업팀", field: "거래처 영업·실적 관리", urgent: "거래처의 급한 견적 요청", task: "견적서와 실적 보고서", task2: "거래처 클레임과 다음 미팅 준비", pressure: "실적·목표 미달 압박", demand: "거래처의 무리한 납기 요구", social: "영업팀 회식", contact: "밤 9시 거래처 카톡", desk: "견적서가 쌓인 책상" },
    "개발자": { boss: "팀장님", peer: "옆자리 개발자", client: "기획자와 서비스 담당자", place: "개발팀", field: "개발·배포·장애 대응", urgent: "긴급 장애 알림과 추가 요청", task: "오늘 마감 기능과 코드 리뷰", task2: "갑자기 바뀐 요구사항", pressure: "일정·배포 마감 압박", demand: "갑자기 바뀐 요구사항", social: "개발팀 회식", contact: "밤 9시 장애 알림", desk: "모니터 세 대가 켜진 책상" },
    "상담사": { boss: "상담팀장님", peer: "옆자리 상담사", client: "고객", place: "상담센터", field: "고객 응대·상담", urgent: "밀려든 고객 통화와 클레임", task: "상담 일지와 콜백 목록", task2: "품질 평가와 추가 콜백", pressure: "콜 처리량·품질 평가 압박", demand: "고객의 반복 항의와 폭언", social: "상담팀 회식", contact: "밤 9시 업무 카톡", desk: "헤드셋과 일지가 놓인 책상" },
    "콜센터": { boss: "상담팀장님", peer: "옆자리 상담사", client: "고객", place: "상담센터", field: "고객 응대·상담", urgent: "밀려든 고객 통화와 클레임", task: "상담 일지와 콜백 목록", task2: "품질 평가와 추가 콜백", pressure: "콜 처리량·품질 평가 압박", demand: "고객의 반복 항의와 폭언", social: "상담팀 회식", contact: "밤 9시 업무 카톡", desk: "헤드셋과 일지가 놓인 책상" },
    "은행원": { boss: "지점장님", peer: "옆자리 행원", client: "고객님", place: "영업점", field: "금융 상담·실적 관리", urgent: "고객의 급한 송금·상품 문의", task: "실적표와 상담 일지", task2: "지점 실적 점검 자료", pressure: "실적·목표 압박", demand: "고객의 무리한 요구", social: "지점 회식", contact: "밤 9시 고객 카톡", desk: "서류가 쌓인 창구 책상" },
    "프리랜서": { boss: "발주처 담당자", peer: "협업 프리랜서", client: "클라이언트", place: "작업실", field: "프로젝트 납품·수정", urgent: "클라이언트의 급한 수정 요청", task: "납품 전 수정본과 견적서", task2: "추가 수정 요청과 다음 미팅", pressure: "납기·잔금 압박", demand: "클라이언트의 무리한 일정 변경", social: "업계 모임", contact: "밤 9시 클라이언트 카톡", desk: "작업물이 가득한 책상" },
    "사회복지사": { boss: "팀장님", peer: "동료 사회복지사", client: "이용자와 보호자", place: "복지관", field: "사례 관리·프로그램 운영", urgent: "이용자 응급 연락과 민원", task: "사례 기록과 프로그램 계획서", task2: "사업 보고서와 평가 자료", pressure: "사업 실적·평가 준비 압박", demand: "보호자의 무리한 요구", social: "기관 회식", contact: "밤 9시 보호자 문자", desk: "사례 파일이 쌓인 책상" },
    "디자이너": { boss: "디자인팀장님", peer: "옆자리 디자이너", client: "클라이언트", place: "디자인팀", field: "시안 작업·수정 대응", urgent: "클라이언트의 급한 시안 요청", task: "시안 수정본과 납품 파일", task2: "갑자기 바뀐 피드백", pressure: "일정·수정 횟수 압박", demand: "끝없는 무리한 수정 요청", social: "디자인팀 회식", contact: "밤 9시 클라이언트 카톡", desk: "모니터와 스케치북이 놓인 책상" },
    "마케터": { boss: "마케팅팀장님", peer: "옆자리 마케터", client: "광고주와 내부 담당자", place: "마케팅팀", field: "캠페인·콘텐츠 운영", urgent: "급한 캠페인 수정 요청", task: "캠페인 결과 보고서와 콘텐츠", task2: "타 부서의 급한 홍보 요청", pressure: "성과·지표 압박", demand: "일정 없는 무리한 요청", social: "팀 회식", contact: "밤 9시 업무 카톡", desk: "포스트잇이 붙은 모니터" },
    "회계": { boss: "회계팀장님", peer: "옆자리 회계 담당", client: "거래처와 내부 부서", place: "회계팀", field: "결산·세무·정산", urgent: "급한 정산·결재 요청", task: "결산 자료와 전표", task2: "마감 전 증빙과 수정 요청", pressure: "결산·마감 압박", demand: "부서들의 늦은 증빙 제출", social: "팀 회식", contact: "밤 9시 업무 카톡", desk: "전표와 서류가 쌓인 책상" }
  };

  var CUSTOM_RX = {
    over: "{ROLE}도 사람이다 — 오늘 밤 30분은 업무 연락을 끄고 내 것을 먼저 챙긴다.",
    suppress: "오늘 ‘괜찮아요’ 대신 ‘저는 좀 지쳤어요’라고 딱 한 번 말해본다.",
    boundary: "‘그 일은 제 담당이 아니라서요, 담당자와 연결해 드릴게요.’ 한 문장을 저장해 둔다.",
    resil: "오늘 나를 지킨 순간 1개를 메모에 적고, 내일 그대로 한 번 더 해본다."
  };

  /* ───────────── 현장 근거 / 통계 (확인된 국내 보도·조사만) ───────────── */
  var FACTS = {
    kb: [
      { stage: 1, k: "출근 전부터 실적 그래프가 하루를 연다",
        stat: "금융권 직원 10명 중 9명(88.9%) “기분과 관계없이 항상 웃는 표정을 지어야 한다” · 고객응대 담당 91.8%가 불쾌한 감정을 숨기고 응대",
        src: "한국노동사회연구소 금융권 감정노동 실태조사(2,456명) · 경향신문 2014.11.16" },
      { stage: 2, k: "성과 압박은 사무금융 노동자의 대표 위험요인",
        stat: "‘성과를 내야 한다는 압박’을 80% 이상이 경험 · 감정부조화 80% · 직무스트레스 고위험군 50% 이상 (보험 업종은 지지체계 부족·감정부조화 응답이 가장 높음)",
        src: "한국노동안전보건연구소 『사무금융 노동자 업무상 정신질환 실태 연구』(조합원 1,181명) 2021.02" },
      { stage: 3, k: "점심도 제 시간에 못 먹는 실적 주기",
        stat: "월말·실적 부진 시 ‘상당한 압박과 스트레스’ 44.2% · 매일 실적 독촉·전화 압박에 극심한 피로 27.9% · 수수료 환수 불안 37.2%",
        src: "부산노동권익센터 ‘보험인 권리 찾기’ 설문조사(보험설계사 43명) 2026 · 시민포커스 2026.11.28" },
      { stage: 4, k: "클레임·해지 방어 앞에서 감정을 삼킨다",
        stat: "보상업무 담당 67.3% 폭언 경험(폭언 주체 고객 90% 이상) · 보험설계사 37.2% “계약 후 민원·고객 관리를 무임금 감정노동으로 인식”",
        src: "한국노동사회연구소 2014 / 부산노동권익센터 2026" },
      { stage: 5, k: "퇴근 직전 추가 요청을 거절하기 어려운 이유",
        stat: "2024년 말 보험설계사 65만 1,256명 · 13회차 정착률 52.4% · 전속설계사 1인당 월평균 소득 338만원(생보 473만·손보 263만) · 생보 설계사 연소득 2,400만원 미만 19.6%",
        src: "금융감독원 ‘2024년 보험회사 판매채널 영업효율 분석’ 2025.04 / 생명보험협회 조사 2023 · 한국보험신문 2025.12" },
      { stage: 6, k: "밤 9시 고객 카톡 — 퇴근이 없는 ‘카톡 노동’",
        stat: "퇴근 후·휴일 업무 연락 경험 60.5%(‘매우 자주’ 14.5%) · 퇴근 후 집·카페에서 일한 경험 24.1% · 보험설계사 25.6% “수수료 방어 위해 고객 부당 요구에도 순응하는 감정노동 심화”",
        src: "직장갑질119·사무금융우분투재단 설문(직장인 1,000명) 2023 · 매일경제 2023.06.04 / 부산노동권익센터 2026" }
    ],
    office: [
      { stage: 1, k: "아침부터 밀려드는 보고서, ‘번아웃’은 보편 경험",
        stat: "직장인 69.0% 번아웃 경험 · 30대 75.3% · 번아웃 원인 1위 ‘과도한 업무량’ 42.4%",
        src: "잡코리아 ‘번아웃 증후군 경험’ 설문(직장인 342명) 2024 · 이데일리 2024.06.12" },
      { stage: 2, k: "오전의 갈등 — 번아웃은 관계에서도 온다",
        stat: "번아웃은 과도한 근무시간뿐 아니라 부당한 대우·상급자와의 소통 부재·마감 압박에서도 발생 · 주 45시간 초과 시 번아웃 발생률 14~20%로 급증",
        src: "갤럽 조사(미국 직장인) 2025 · 한국일보 2025.04.16" },
      { stage: 3, k: "점심도 일과 함께 — 한국 직장인 번아웃",
        stat: "한국 직장인 93% ‘번아웃 경험’, ‘매우 강한 수준’ 34% · 원하는 변화 1위 ‘일상 업무 관리 시간 단축’ 45%",
        src: "유아이패스 글로벌 지식근로자 설문(한국 554명) 2024 · 뉴시스·조선비즈 2024.07" },
      { stage: 4, k: "오후의 감정노동 — ‘괜찮은 척’의 비용",
        stat: "감정노동 종사자 93.4% “고객 응대 때 솔직한 감정을 숨긴다” · 41.0% 모욕·비난 경험 · 67.9% “퇴근 후에도 힘든 감정이 남는다”",
        src: "고양특례시 감정노동자 실태조사 연구(169명) 2024.04" },
      { stage: 5, k: "퇴근 직전과 퇴근 후 — 카톡이 부르는 잔업",
        stat: "퇴근 후·휴일 업무 연락 경험 60.5%(‘매우 자주’ 14.5%) · 퇴근 후 집·카페에서 일한 경험 24.1% · 직장 내 괴롭힘 제보 483건 중 업무시간 외 연락·지시 등 부당지시 179건",
        src: "직장갑질119·사무금융우분투재단 설문(1,000명) 2023 · 매일경제 2023.06.04" },
      { stage: 6, k: "쉴 때도 ‘불안’ — 번아웃 위험군 증가",
        stat: "2025년 상반기 번아웃 위험군 전년 대비 10.6%p 증가 · 번아웃 상담 21.8% 증가 · ‘쉴 때 자주·항상 불안’ 54.5%",
        src: "다인 EAP 심리진단 2025 · 이데일리 2025.08.01 / K-공감 MZ세대 설문 2024" }
    ],
    public: [
      { stage: 1, k: "출근하자마자 울리는 민원 전화",
        stat: "민원 업무 공무원 56% ‘악성 민원(반복 전화·면담 요구)’ 경험 · 1건당 30분 이상 76% · 주 1회 이상 62.5%",
        src: "행정안전부 설문(지자체 공무원 74,280명) 2024 · 연합뉴스 2024.10.07" },
      { stage: 2, k: "오전 위기 — 언어폭력과 무리한 요구",
        stat: "최근 1년간 언어폭력 경험 73.9% · 반복 민원·전화 78.2% · 무리한 요구 73.1% · 성희롱·성추행 9.5%",
        src: "일하는시민연구소 설문(시군구 공무원 850명, 2024) 2025 · 연합뉴스 2025.06.16" },
      { stage: 3, k: "점심시간마저 위협하는 민원 스트레스",
        stat: "민원 스트레스 74.4% · 조직 스트레스 해소 지원 부족 79.5% · 스트레스가 건강을 악화 74.1%",
        src: "전국시군구공무원노동조합연맹·한국노동사회연구소 조사(1,934명) 2025 · 안전신문 2025.08.08" },
      { stage: 4, k: "오후 폭발 — 특이민원 86%",
        stat: "최근 3년 특이민원 경험 86% · 응대한 특이민원인 1인당 평균 5.5명 · 유형: 반복 민원 70.9%, 폭언 63.1% · 법적 대응 4.9%",
        src: "국민권익위원회 특이민원 실태조사(공공기관 민원 담당 1,097명) 2025 · 영남일보 2025.09.16" },
      { stage: 5, k: "퇴근길에 따라오는 민원의 그림자",
        stat: "민원 항의로 상급자 질책 76.8% · 민원인에게 직접 전화·방문 사과 70.2% · 업무 외 시간 추가 교육 22.5%",
        src: "일하는시민연구소 설문(시군구 공무원 850명, 2024) 2025 · 연합뉴스 2025.06.16" },
      { stage: 6, k: "집에 와서도 남는 민원 — ‘공직을 떠나고 싶다’",
        stat: "악성민원 때문에 공직사회 이직 고려 43.0% · 악성민원으로 인한 어려움 1위 ‘근로 의욕 저하’ 34.8%",
        src: "시군구연맹·한국노동사회연구소 2025 / 행안부 설문 2024" }
    ],
    custom: [
      { stage: 1, k: "직군 공통 — 아침부터 찾아오는 번아웃",
        stat: "직장인 69.0% 번아웃 경험 · 번아웃 원인 1위 ‘과도한 업무량’ 42.4%",
        src: "잡코리아 설문(직장인 342명) 2024 · 이데일리 2024.06.12" },
      { stage: 2, k: "직군 공통 — 번아웃은 관계에서도 온다",
        stat: "번아웃은 부당한 대우·상급자와의 소통 부재·마감 압박에서도 발생 · 주 45시간 초과 시 번아웃 발생률 14~20%로 급증",
        src: "갤럽 조사(미국 직장인) 2025 · 한국일보 2025.04.16" },
      { stage: 3, k: "직군 공통 — 한국 직장인 93%가 번아웃",
        stat: "한국 직장인 93% ‘번아웃 경험’ · ‘매우 강한 수준’ 34%",
        src: "유아이패스 글로벌 지식근로자 설문(한국 554명) 2024" },
      { stage: 4, k: "직군 공통 — 감정노동의 보편성",
        stat: "감정노동 종사자 93.4% “고객 응대 때 솔직한 감정을 숨긴다” · 67.9% “퇴근 후에도 힘든 감정이 남는다”",
        src: "고양특례시 감정노동자 실태조사 연구(공공부문 중심, 169명) 2024.04" },
      { stage: 5, k: "직군 공통 — 퇴근길 업무 연락",
        stat: "퇴근 후·휴일 업무 연락 경험 60.5% · 퇴근 후 집·카페에서 일한 경험 24.1%",
        src: "직장갑질119·사무금융우분투재단 설문(1,000명) 2023" },
      { stage: 6, k: "직군 공통 — 쉴 때도 불안",
        stat: "2025년 상반기 번아웃 위험군 전년 대비 10.6%p 증가 · 쉴 때 ‘자주·항상 불안’ 54.5%",
        src: "다인 EAP 심리진단 2025 · 이데일리 2025.08.01 / K-공감 설문 2024" }
    ]
  };

  /* ───────────── 스토리 트리 (5단계 · 15개 노드) ─────────────
     각 선택지: text, short(진단 요약용), points(4축), rel(관계 성향), next */
  var NODES = {
    /* ══ 1단계 · 08:40 출근 ══ */
    s1: {
      id: "s1", stage: 1, title: "{NAME}의 아침, 두 갈래 부탁",
      bg: "sunrise", bgm: "dawn", bgmVar: { tr: 0, tempo: 1 }, art: "desk_morning", route: "start",
      scene: "출근하자마자 {BOSS}의 카톡이 울린다. “{URGENT} 건, 오늘 오전까지 되죠?” {PEER}도 슬쩍 다가와 말을 건넨다. “이것 좀 같이 봐줄 수 있어?”\n{NAME}의 하루는 벌써 두 갈래 길이다.",
      thought: "…일단 웃고 시작하자. 오늘도 무사히 넘어가야 하는데.",
      choices: [
        { key: "A", short: "무리해서 떠안기", text: "“네, 제가 다 할게요.” — 무리해서 떠안기", points: { over: 3, boundary: 1 }, rel: "carry", next: "s2a" },
        { key: "B", short: "정중히 선 긋기", text: "“죄송하지만 지금은 어렵습니다.” — 정중히 선 긋기", points: { resil: 3, suppress: 1 }, rel: "boundary", next: "s2b" },
        { key: "C", short: "웃으며 넘기고 혼자 처리", text: "“네에~” 웃으며 넘기고, 나중에 혼자 처리", points: { suppress: 2, boundary: 2, over: 1 }, rel: "swallow", next: "s2c" }
      ]
    },

    /* ══ 2단계 · 10:30 오전 위기 (3갈래 루트) ══ */
    s2a: {
      id: "s2a", stage: 2, title: "쌓여가는 서류, 빨라지는 숨",
      bg: "pressure", bgm: "tension", bgmVar: { tr: 0, tempo: 1.0 }, art: "paper_pile", route: "overload",
      scene: "{BOSS}의 요청, {PEER}의 부탁, 그리고 {URGENT}{이가} 한꺼번에 밀려온다. 하루 종일 잡아야 할 {TASK}. 그런데 {TASK2}까지 오늘 안에 끝내라며 {BOSS}{이가} 중간 점검을 예고했다. 12시가 되기도 전에 숨이 턱까지 차오른다. 바로 그때, 화면에 아차 싶은 실수 하나가 보인다.",
      thought: "다 내가 하겠다고 했으니까… 들키면 끝이다. 혼자 해결해야 해.",
      choices: [
        { key: "A", short: "혼자 밤새서라도 해결", text: "“혼자 밤새서라도 다 해결한다.”", points: { over: 3 }, rel: "carry", next: "s3a" },
        { key: "B", short: "실수 바로 보고 · 도움 요청", text: "“실수한 부분 바로 말씀드리고 도움을 요청한다.”", points: { resil: 3 }, rel: "express", next: "s3b" },
        { key: "C", short: "숨기고 나중에 수습", text: "“일단 숨기고, 나중에 조용히 수습한다.”", points: { suppress: 2, boundary: 1, over: 1 }, rel: "swallow", next: "s3c" }
      ]
    },
    s2b: {
      id: "s2b", stage: 2, title: "싸늘해진 공기, 수군거리는 목소리",
      bg: "chill", bgm: "tension", bgmVar: { tr: -3, tempo: 1.04 }, art: "cold_stare", route: "conflict",
      scene: "정중히 선을 그었더니 {PLACE}의 공기가 순식간에 싸늘해졌다. {BOSS}{은는} “요즘 팀워크가 좀 아쉽네요” 하고 지나가고, {PEER}{은는} 다른 동료와 눈을 맞추며 뭐라고 수군거린다. 그 사이 {URGENT}도 새로 들어왔다. 내가 너무 셌던 걸까, 아니면 잘한 걸까.",
      thought: "내가 너무 차가웠나… 그래도 내 일이 밀린 건 사실인데.",
      choices: [
        { key: "A", short: "사과하고 다시 떠안기", text: "“제가 너무 셌어요.” 사과하고 다시 떠안는다", points: { over: 2, suppress: 2 }, rel: "carry", next: "s3a" },
        { key: "B", short: "표현만 바꿔 다시 말하기", text: "“내 경계는 맞았어. 표현만 바꿔 다시 말해본다.”", points: { resil: 3 }, rel: "express", next: "s3b" },
        { key: "C", short: "웃으며 괜찮은 척 삼키기", text: "웃으며 괜찮은 척, 속으로는 상처를 삼킨다", points: { suppress: 3 }, rel: "swallow", next: "s3c" }
      ]
    },
    s2c: {
      id: "s2c", stage: 2, title: "아무도 모르는 내 책상",
      bg: "fog", bgm: "tension", bgmVar: { tr: -5, tempo: 0.92 }, art: "hidden_mask", route: "fog",
      scene: "“네에~” 하고 웃어넘긴 그 일은 결국 아무도 모르게 {NAME}의 책상 위에 남았다. {BOSS}{은는} {NAME}{이가} 맡은 줄 알고 다음 지시를 내리고, {PEER}{은는} 이미 그 일을 잊은 듯 웃고 있다. 도움을 요청할 타이밍은 아까 지나갔고, {URGENT}도 또 하나 쌓인다.",
      thought: "지금 와서 말하면 오히려 눈치 없어 보이겠지… 그냥 내가 다 하자.",
      choices: [
        { key: "A", short: "결국 다 내 일처럼 떠안기", text: "결국 다 내 일처럼 떠안고 혼자 처리한다", points: { over: 2, boundary: 2 }, rel: "carry", next: "s3a" },
        { key: "B", short: "지금이라도 솔직하게 도움 요청", text: "“지금이라도 도움이 필요해요” 솔직하게 말한다", points: { resil: 3 }, rel: "express", next: "s3b" },
        { key: "C", short: "감정 누르고 일단 버티기", text: "감정은 꾹 누르고, 일단 버틴다", points: { suppress: 2, boundary: 1 }, rel: "swallow", next: "s3c" }
      ]
    },

    /* ══ 3단계 · 12:30 점심 (3갈래 루트) ══ */
    s3a: {
      id: "s3a", stage: 3, title: "12시 30분, 식어가는 점심과 쌓인 서류",
      bg: "noon_heavy", bgm: "noon", bgmVar: { tr: -4, tempo: 0.96, heavy: true }, art: "lunch_desk", route: "overload",
      scene: "동료들이 삼삼오오 밥을 먹으러 나간다. “{NAME}, 밥은?” 누군가 묻지만 {DESK}{은는} 여전히 산더미다. {TASK}도 절반이나 남았고, {BOSS}{은는} 점심 먹고 들어오라며 오후에 또 회의를 잡아뒀다. 배는 고픈데, 시간이 아깝다.",
      thought: "점심 한 끼 거르면 30분은 벌지… 어차피 먹어도 불안할 바엔.",
      choices: [
        { key: "A", short: "점심 거르고 일 계속", text: "점심 거르고 자리에서 일을 계속한다", points: { over: 3 }, rel: "carry", next: "s4a" },
        { key: "B", short: "15분이라도 산책·식사", text: "15분이라도 밖에 나가 걷고 따뜻한 것 한 잔 챙긴다", points: { resil: 3 }, rel: "boundary", next: "s4d" },
        { key: "C", short: "멍때리다 다시 책상으로", text: "폰만 보며 멍때리다, 결국 책상에 다시 앉는다", points: { suppress: 2, boundary: 1 }, rel: "swallow", next: "s4b" }
      ]
    },
    s3b: {
      id: "s3b", stage: 3, title: "잠깐의 틈, 다시 고르는 하루",
      bg: "noon_breathe", bgm: "noon", bgmVar: { tr: 0, tempo: 0.88, heavy: false }, art: "walk", route: "recover",
      scene: "용기를 내 말했더니, 의외로 {BOSS}{은는} “그래요, 그건 다른 사람이 붙을게요” 하고 금방 정리해 줬다. 어깨가 조금 가볍다. 점심시간, {PEER}{이가} “밥 먹자”며 손짓한다. 창밖 햇살이 오랜만에 눈에 들어온다.",
      thought: "어? 생각보다 괜찮은데… 잠깐이라도 나를 챙겨도 되겠지.",
      choices: [
        { key: "A", short: "일 걱정하며 대충 먹고 복귀", text: "밥 먹으면서도 일 걱정, 대충 먹고 바로 복귀한다", points: { over: 2, suppress: 1 }, rel: "carry", next: "s4a" },
        { key: "B", short: "15분 산책하고 제대로 점심", text: "15분 산책하고 제대로 된 점심을 챙긴다", points: { resil: 3 }, rel: "boundary", next: "s4d" },
        { key: "C", short: "“난 괜찮아” 하며 혼자 일", text: "“난 괜찮아” 하고 웃으며 혼자 남아 일한다", points: { suppress: 2, boundary: 1 }, rel: "swallow", next: "s4b" }
      ]
    },
    s3c: {
      id: "s3c", stage: 3, title: "점심시간, 화장실 거울 앞에서",
      bg: "noon_heavy", bgm: "noon", bgmVar: { tr: -4, tempo: 0.96, heavy: true }, art: "mirror", route: "fog",
      scene: "오전의 자책이 목까지 차오른다. “밥은 먹었어?”라는 {PEER}의 말에 “응~” 하고 웃었지만 속은 울컥이다. 거울 속 얼굴이 조금 멀어 보인다. 화장실에 앉아 5분만 숨을 고르고 싶은데 {TASK2}도 아직 손도 못 댔다. 마침 {PEER}{이가} “이거 하나만 더 부탁해도 돼?” 하고 다가온다.",
      thought: "아니라고 말하면 또 눈치 보이겠지… 숨 한 번 쉬고 다시 웃자.",
      choices: [
        { key: "A", short: "점심 거르고 밀린 일 처리", text: "점심을 거르고 밀린 일을 일단 끝낸다", points: { over: 2, suppress: 1 }, rel: "carry", next: "s4a" },
        { key: "B", short: "5분 숨 고르고 할 일 정리", text: "거울 앞에서 5분 숨 고르고, 받을 일과 안 받을 일을 정리한다", points: { resil: 3 }, rel: "boundary", next: "s4d" },
        { key: "C", short: "“응, 내가 할게” 또 떠안기", text: "“응, 내가 할게” — 또 하나를 떠안는다", points: { boundary: 3 }, rel: "carry", next: "s4c" }
      ]
    },

    /* ══ 4단계 · 15:20 오후 폭발 (4갈래 루트) ══ */
    s4a: {
      id: "s4a", stage: 4, title: "오후 세 시 이십 분, 한계선",
      bg: "storm_red", bgm: "storm", bgmVar: { tr: 0, tempo: 1.02 }, art: "explosion", route: "overload",
      scene: "점심을 거른 몸이 먼저 신호를 보낸다. 어지럽고 손이 떨리고, {TASK}{은는} 오히려 손에 안 붙는다. 그때 {BOSS}{은는} “이거 언제 끝나요? 기다리고 있어요” 하고 다시 확인 전화를 건다. 실수 하나가 그제야 드러났다. 눈앞이 하얘진다.",
      thought: "이것 하나만 끝내면 돼… 안 버티면 여기서 다 무너진다.",
      choices: [
        { key: "A", short: "끝까지 혼자 다 해내기", text: "끝까지 혼자 다 해낸다 — 이를 악물고", points: { over: 3 }, rel: "carry", next: "d1" },
        { key: "B", short: "화를 누르고 웃으며 버티기", text: "화가 치밀지만 꾹 눌러 “죄송합니다, 금방 마무리하겠습니다” 하고 웃는다", points: { suppress: 3 }, rel: "swallow", next: "d2" },
        { key: "C", short: "일단 멈추고 숨 고르기", text: "일단 멈추고 숨을 고른다 — 지금 할 수 있는 것부터 다시 정리", points: { resil: 3 }, rel: "boundary", next: "d4" }
      ]
    },
    s4b: {
      id: "s4b", stage: 4, title: "까다로운 전화, 억지로 지은 미소",
      bg: "storm_mask", bgm: "storm", bgmVar: { tr: -2, tempo: 0.95 }, art: "angry_call", route: "suppress",
      scene: "{CLIENT}의 전화가 이어진다. “이게 말이 됩니까?” {DEMAND}{이가} 30분째 계속된다. 목소리를 높이지도, 끊지도 못한 채 {NAME}{은는} “네, 확인해 보겠습니다” 하고 또 웃는다. 수화기 너머로 ‘친절’을 요구하는 말이 끝나자마자, 옆에서 {BOSS}{이가} “그 {CLIENT}{은는} 중요한 분이에요. 잘 응대해 주세요” 하고 덧붙인다.",
      thought: "울컥 올라오는 걸 꾹 삼킨다. 화내면 나만 손해니까… 웃자, 웃자.",
      choices: [
        { key: "A", short: "화 삼키고 더 친절하게", text: "화를 삼키고 평소보다 더 친절하게 응대한다", points: { suppress: 3 }, rel: "swallow", next: "d2" },
        { key: "B", short: "“그 요청은 권한 밖” 정중히 경계", text: "“그 요청은 제 권한 밖이에요” — 정중히 경계를 말한다", points: { resil: 3, boundary: 1 }, rel: "boundary", next: "d4" },
        { key: "C", short: "통화 후 다른 사람 일까지 수습", text: "통화가 끝나고, 다른 사람 일까지 혼자 수습한다", points: { boundary: 2, over: 1 }, rel: "carry", next: "d3" }
      ]
    },
    s4c: {
      id: "s4c", stage: 4, title: "내 책상 위에 남의 일이 쌓인다",
      bg: "storm_drift", bgm: "storm", bgmVar: { tr: 3, tempo: 1.0 }, art: "handover", route: "boundary",
      scene: "“잠깐만 도와줘.” “이것만.” {PEER}의 부탁, 다른 팀의 요청, {TASK2}. 거절 한 마디 못 한 사이 {NAME}의 책상에는 남의 일이 산처럼 쌓였다. {BOSS}{은는} “역시 {NAME}{이가} 있으면 든든해요”라며 웃고, 정작 내 {TASK}{은는} 마감 10분 전까지 손도 못 댔다.",
      thought: "내 일은 내 일대로 밀렸는데, 왜 다들 나한테만… 아니, 내가 다 받은 거잖아.",
      choices: [
        { key: "A", short: "떠밀리는 대로 다 받아안기", text: "떠밀리는 대로 다 받아안고 밤까지 처리한다", points: { boundary: 3, over: 1 }, rel: "carry", next: "d3" },
        { key: "B", short: "“지금은 안 돼요” 첫 거절", text: "“지금은 안 돼요” — 첫 거절을 해보고, 내 일부터 다시 잡는다", points: { resil: 3 }, rel: "boundary", next: "d4" },
        { key: "C", short: "끙끙 앓다 눈치 보며 떠안기", text: "아무 말 못 하고 끙끙 앓다가, 결국 눈치 보며 다 떠안는다", points: { suppress: 2, boundary: 2 }, rel: "swallow", next: "d2" }
      ]
    },
    s4d: {
      id: "s4d", stage: 4, title: "세 시 이십 분, 숨 고르고 다시 본다",
      bg: "storm_calm", bgm: "storm", bgmVar: { tr: 4, tempo: 0.86, calm: true }, art: "breathe", route: "recover",
      scene: "점심 산책 덕일까, 오후의 같은 상황이 조금 다르게 보인다. {DEMAND}도, {BOSS}의 갑작스러운 지시도. {NAME}{은는} 깊게 숨을 쉬고, 지금 해야 할 일 세 가지를 적어본다. 그리고 {BOSS}에게 조심스럽게 묻는다. “이 일, 오늘 꼭 끝내야 해요? 우선순위를 정해 주세요.”",
      thought: "다 내 탓도, 다 내 일도 아니다. 나는 오늘, 나를 먼저 지켜도 된다.",
      choices: [
        { key: "A", short: "“네, 다 하겠습니다” 여유마저 접기", text: "“네, 다 하겠습니다” — 아까운 여유마저 접는다", points: { over: 2, suppress: 1 }, rel: "carry", next: "d1" },
        { key: "B", short: "웃으며 남의 일까지 받기", text: "“괜찮아요” 하고 웃으며 남의 일까지 받는다", points: { boundary: 2, suppress: 1 }, rel: "swallow", next: "d3" },
        { key: "C", short: "우선순위대로 하나씩 정면 처리", text: "우선순위대로 하나씩, 정면으로 처리한다", points: { resil: 3 }, rel: "boundary", next: "d4" }
      ]
    },

    /* ══ 5단계 · 18:40 퇴근길 — 추가 요청·퇴근 후 연락 경계 설정 (4갈래 루트) ══ */
    d1: {
      id: "d1", stage: 5, title: "퇴근 직전, 또 하나의 추가 요청",
      bg: "dusk_red", bgm: "dusk", bgmVar: { tr: 0, tempo: 1.0 }, art: "dusk_request", route: "overload",
      scene: "18시 40분, 드디어 가방을 쌌다. 그런데 {BOSS}{이가} “이것만 마무리하고 가요” 하며 새 일을 얹고, 그 순간 {CONTACT}도 벌써 울린다. 오늘 하루를 버텨낸 몸은 더 이상 거절할 힘도 없다.",
      thought: "딱 이것만 하고 갈까… 아니면 오늘은 여기서 끊어야 할까.",
      choices: [
        { key: "A", short: "“네, 마무리하고 갈게요”", text: "“네, 마무리하고 갈게요” — 밤까지 붙잡힌다", points: { over: 3 }, rel: "carry", next: "g1" },
        { key: "B", short: "“내일 오전에 하겠습니다”", text: "“내일 오전에 하겠습니다. 지금은 퇴근할게요.” — 경계 세우기", points: { resil: 3 }, rel: "boundary", next: "g4" },
        { key: "C", short: "한숨 쉬며 웃고 떠안기", text: "“하… 알겠습니다” 하고 웃으며 떠안는다", points: { suppress: 2, boundary: 1 }, rel: "swallow", next: "g2" }
      ]
    },
    d2: {
      id: "d2", stage: 5, title: "퇴근길, 다시 울리는 전화",
      bg: "dusk_mask", bgm: "dusk", bgmVar: { tr: -2, tempo: 0.96 }, art: "dusk_call", route: "suppress",
      scene: "지하철에 몸을 실었는데 {CLIENT}의 전화가 다시 온다. “아까 그 건, 다시 설명해 주세요.” {DEMAND}{이가} 아직도 끝나지 않았다. 주변 사람들 시선이 느껴진다. 마침 {PEER}에게서 “오늘 좀 힘들었지? 한잔할까?”라는 카톡이 온다.",
      thought: "여기서 또 웃으며 받아야 하나… 아니면 오늘은 내 마음부터 챙겨도 될까.",
      choices: [
        { key: "A", short: "전화 받으며 집까지 감정노동", text: "“네, 제가 다시 설명드릴게요” — 전화를 받으며 집까지 감정노동을 이어 간다", points: { suppress: 3 }, rel: "swallow", next: "g2" },
        { key: "B", short: "{PEER}에게 솔직하게 털어놓기", text: "“오늘 진짜 힘들었어” — {PEER}에게 솔직하게 털어놓고 마음을 내려놓는다", points: { resil: 3 }, rel: "express", next: "g4" },
        { key: "C", short: "끊고 나서 혼자 업무 자료를 연다", text: "전화를 끊고도 불안해서 혼자 업무 자료를 다시 연다", points: { over: 2, boundary: 1 }, rel: "carry", next: "g1" }
      ]
    },
    d3: {
      id: "d3", stage: 5, title: "퇴근길, 또 하나의 부탁",
      bg: "dusk_drift", bgm: "dusk", bgmVar: { tr: 2, tempo: 1.0 }, art: "dusk_handover", route: "boundary",
      scene: "현관을 나서는 순간 {PEER}{이가} 쫓아와 부탁한다. “이것만 내일 아침까지 해줄 수 있어?” 그리고 {BOSS}의 카톡. “그 건 내일 9시 전에 볼 수 있죠?” 가방은 무겁고, 어깨는 더 무겁다.",
      thought: "오늘은 여기서 끝내고 싶은데… 아니라고 말하면 내일 또 눈치 보이겠지.",
      choices: [
        { key: "A", short: "“이것도 내가 할게요”", text: "“이것도 내가 할게요” — 또 하나를 떠안고 퇴근한다", points: { boundary: 3 }, rel: "carry", next: "g3" },
        { key: "B", short: "“오늘은 여기까지!” 경계 세우기", text: "“내일 아침에 봐요. 오늘은 여기까지!” — 처음으로 선을 긋는다", points: { resil: 3 }, rel: "boundary", next: "g4" },
        { key: "C", short: "끙끙대다 밤 카톡에 다시 붙잡힘", text: "거절 못 하고 끙끙대다, 결국 밤 카톡에 다시 붙잡힌다", points: { suppress: 2, boundary: 1 }, rel: "swallow", next: "g2" }
      ]
    },
    d4: {
      id: "d4", stage: 5, title: "퇴근길, 알림을 끄는 용기",
      bg: "dusk_calm", bgm: "dusk", bgmVar: { tr: 4, tempo: 0.9 }, art: "dusk_walk", route: "recover",
      scene: "18시 40분, 오늘은 조금 다르다. {BOSS}{이가} “이것만” 하고 말을 걸지만 {NAME}{은는} 숨을 고르고 웃으며 답한다. “그건 내일 오전에 할게요. 오늘은 여기까지 하겠습니다.” 그 순간 {CONTACT}도 울린다. 저녁 노을이 퇴근길을 물들인다.",
      thought: "거절 한 번이 이렇게 떨리네… 그래도 오늘은 나를 지켜보자.",
      choices: [
        { key: "A", short: "불안해서 밤에 노트북을 다시 연다", text: "그래도 불안해서 밤에 노트북을 다시 연다", points: { over: 2 }, rel: "carry", next: "g1" },
        { key: "B", short: "{BOSS} 퇴근 후 메시지에 바로 답장", text: "{BOSS}의 퇴근 후 메시지에 바로 답장하며 경계가 흔들린다", points: { boundary: 2, suppress: 1 }, rel: "swallow", next: "g3" },
        { key: "C", short: "알림을 ‘내일 아침’으로 맞추고 걷는다", text: "알림을 ‘내일 아침 9시’로 맞춰두고, 노을 속을 유유히 걸어간다", points: { resil: 3 }, rel: "boundary", next: "g4" }
      ]
    },

    /* ══ 6단계 · 21:20 밤, 집에 돌아와 오늘을 생각하는 성찰 씬 + 오늘 밤 마지막 선택 ══ */
    g1: {
      id: "g1", stage: 6, title: "집, 현관 불을 켜고",
      bg: "night_over", bgm: "night", bgmVar: { tr: -2, tempo: 0.96 }, art: "night_desk", route: "overload",
      scene: "21시 20분, 겨우 집에 도착했다. 신발도 벗기 전에 소파에 앉는다. 방금까지 울리던 {CONTACT}. 오늘의 {TASK}와 {BOSS}의 말, {PEER}의 부탁이 머릿속을 한 바퀴 돈다. 책상처럼 머리도 어지럽다. 불을 끄기 전, 오늘 밤 나는 무엇을 선택할까?",
      thought: "오늘 나는… 나를 얼마나 지켰을까?",
      question: "오늘 밤, 나는 무엇을 선택할까?",
      choices: [
        { key: "A", short: "밤늦게까지 업무 톡·자료 다시 보기", text: "내일 걱정하며 밤늦게까지 업무 톡·자료를 다시 본다", points: { over: 2, suppress: 1 }, rel: "carry",
          end: { headline: "밤에도 일은 끝나지 않는다", line: "화면 불빛 아래서 또 ‘내일 걱정’을 미리 사 온다. 오늘은 여기서 멈춰도 괜찮았다." } },
        { key: "B", short: "서운했던 말 곱씹으며 혼자 억누르기", text: "오늘 인간관계에서 서운했던 말을 곱씹으며 혼자 억누른다", points: { suppress: 2 }, rel: "swallow",
          end: { headline: "혼자 곱씹은 서운한 말", line: "그 말은 그 사람의 것이지, 내 잘못이 아니다. 오늘 밤만큼은 그 말을 내려놓자." } },
        { key: "C", short: "폰 내려놓고 ‘수고했다’ 한마디", text: "폰을 내려놓고 오늘 하루 버틴 나에게 ‘수고했다’ 한마디 건네며 호흡을 가다듬는다", points: { resil: 3 }, rel: "express",
          end: { headline: "오늘의 나에게 수고라고 말해준다", line: "잘 버틴 것만으로 오늘은 충분했다. 이 문장을 오늘 밤, 꼭 소리 내어 말해보자." } }
      ]
    },
    g2: {
      id: "g2", stage: 6, title: "거울 앞, 가면을 벗는 밤",
      bg: "night_mask", bgm: "night", bgmVar: { tr: -4, tempo: 0.92 }, art: "night_mask", route: "suppress",
      scene: "현관 거울 앞. 오늘 하루 지어 왔던 미소를 천천히 벗는다. 얼굴 근육이 아프다. {CLIENT}의 말, {BOSS}의 그 한마디가 다시 떠오른다. 아무도 보지 않는 지금, 문소리 나게 한숨을 쉬어본다. 불을 끄기 전, 오늘 밤 나는 무엇을 선택할까?",
      thought: "오늘 나는… 나를 얼마나 지켰을까?",
      question: "오늘 밤, 나는 무엇을 선택할까?",
      choices: [
        { key: "A", short: "밤늦게까지 업무 톡·자료 다시 보기", text: "내일 걱정하며 밤늦게까지 업무 톡·자료를 다시 본다", points: { over: 2, suppress: 1 }, rel: "carry",
          end: { headline: "가면을 쓴 채 밤을 보낸다", line: "일 얘기로 머리를 채우면 마음은 더 외로워진다. 오늘 밤엔 일 대신 나를 돌봐 주자." } },
        { key: "B", short: "서운했던 말 곱씹으며 혼자 억누르기", text: "오늘 인간관계에서 서운했던 말을 곱씹으며 혼자 억누른다", points: { suppress: 2 }, rel: "swallow",
          end: { headline: "웃는 가면 뒤에 남은 한숨", line: "‘괜찮아 보이는 것’이 오늘의 생존 기술이었다. 다만 가면은 벗을 줄 알아야 얼굴이 쉰다." } },
        { key: "C", short: "폰 내려놓고 ‘수고했다’ 한마디", text: "폰을 내려놓고 오늘 하루 버틴 나에게 ‘수고했다’ 한마디 건네며 호흡을 가다듬는다", points: { resil: 3 }, rel: "express",
          end: { headline: "오늘의 나에게 수고라고 말해준다", line: "웃지 않아도 괜찮았던 단 몇 분. 그 시간이 오늘의 나를 다시 살려 놓는다." } }
      ]
    },
    g3: {
      id: "g3", stage: 6, title: "가방 속 남의 서류",
      bg: "night_drift", bgm: "night", bgmVar: { tr: 0, tempo: 0.98 }, art: "night_bags", route: "boundary",
      scene: "가방을 열자 남의 일이 아직 들어 있다. {PEER}의 부탁, 다른 팀의 요청, {TASK2}. 오늘 내 하루는 도대체 누구의 것이었던가. 창밖 불빛이 하나둘 꺼져간다. 불을 끄기 전, 오늘 밤 나는 무엇을 선택할까?",
      thought: "오늘 나는… 나를 얼마나 지켰을까?",
      question: "오늘 밤, 나는 무엇을 선택할까?",
      choices: [
        { key: "A", short: "밤늦게까지 업무 톡·자료 다시 보기", text: "내일 걱정하며 밤늦게까지 업무 톡·자료를 다시 본다", points: { over: 2, suppress: 1 }, rel: "carry",
          end: { headline: "남의 서류가 내 밤까지 따라왔다", line: "‘어쩔 수 없지’가 반복되는 날이 길어지면, 지치는 건 몸보다 마음이다." } },
        { key: "B", short: "서운했던 말 곱씹으며 혼자 억누르기", text: "오늘 인간관계에서 서운했던 말을 곱씹으며 혼자 억누른다", points: { suppress: 2 }, rel: "swallow",
          end: { headline: "서운했던 말, 혼자 묻어두기", line: "아무도 미워할 수 없어서 결국 나만 지치고 말았다. ‘내 일’과 ‘남의 일’을 가르는 선 하나부터." } },
        { key: "C", short: "폰 내려놓고 ‘수고했다’ 한마디", text: "폰을 내려놓고 오늘 하루 버틴 나에게 ‘수고했다’ 한마디 건네며 호흡을 가다듬는다", points: { resil: 3 }, rel: "express",
          end: { headline: "오늘의 나에게 수고라고 말해준다", line: "남의 짐까지 들었으니, 최소한 나만이라도 나를 다독여 주자. 수고했어, 오늘의 나." } }
      ]
    },
    g4: {
      id: "g4", stage: 6, title: "따뜻한 차 한 잔, 오늘의 나에게",
      bg: "night_home", bgm: "hope", bgmVar: { tr: 0, tempo: 0.94 }, art: "night_home", route: "recover",
      scene: "21시 20분. 집에 돌아와 따뜻한 차를 한 잔 올린다. 창밖 도시 불빛이 잔잔하다. 오늘의 {NAME}{은는} 숨을 고르고, 선을 긋고, 도움을 요청했다. 완벽하진 않았지만 — 어제의 나보다 조금 더 나를 지켰다. 불을 끄기 전, 오늘 밤 나는 무엇을 선택할까?",
      thought: "오늘 나는… 나를 얼마나 지켰을까?",
      question: "오늘 밤, 나는 무엇을 선택할까?",
      choices: [
        { key: "A", short: "밤늦게까지 업무 톡·자료 다시 보기", text: "내일 걱정하며 밤늦게까지 업무 톡·자료를 다시 본다", points: { over: 2, suppress: 1 }, rel: "carry",
          end: { headline: "잘한 날에도 불안은 찾아온다", line: "나를 지키긴 했지만, 마지막까지 자신에게는 엄격했다. 내일은 나에게도 조금 다정해지자." } },
        { key: "B", short: "서운했던 말 곱씹으며 혼자 억누르기", text: "오늘 인간관계에서 서운했던 말을 곱씹으며 혼자 억누른다", points: { suppress: 2 }, rel: "swallow",
          end: { headline: "작은 흔들림, 내일의 아쉬움", line: "경계는 하루아침에 완성되지 않는다. 오늘 흔들린 만큼, 내일은 조금 더 단단하면 된다." } },
        { key: "C", short: "폰 내려놓고 ‘수고했다’ 한마디", text: "폰을 내려놓고 오늘 하루 버틴 나에게 ‘수고했다’ 한마디 건네며 호흡을 가다듬는다", points: { resil: 3 }, rel: "express",
          end: { headline: "오늘의 나에게 수고라고 말해준다", line: "오늘을 버틴 게 아니라, 나를 지킨 당신. 오늘 밤만큼은 마음 놓고 쉬어가자." } }
      ]
    }
  };

  /* ───────────── 토큰 치환 + 조사(은/는, 이/가 …) 자동 처리 ───────────── */
  function normalizeRole(s) {
    return String(s || "").replace(/\s+/g, " ").trim().slice(0, 16);
  }

  function tokensFor(presetKey, customRole) {
    if (presetKey === "custom") {
      var role = normalizeRole(customRole) || "우리 직군";
      var hit = null, bestLen = 0;
      Object.keys(CUSTOM_DICT).forEach(function (k) {
        if (role === k || role.indexOf(k) >= 0 || k.indexOf(role) >= 0) {
          if (k.length > bestLen) { bestLen = k.length; hit = CUSTOM_DICT[k]; }
        }
      });
      var d = hit || {
        boss: "팀장님", peer: "동료", client: "상대", place: "일터",
        field: role + " 현장 업무", urgent: "급한 연락과 요청", task: "밀린 업무와 서류",
        task2: "추가로 밀려든 요청", pressure: "성과와 마감 압박", demand: "무리한 요구와 일정 변경",
        social: "회식", contact: "밤 9시 업무 연락", desk: "서류가 쌓인 책상"
      };
      var t = {};
      Object.keys(d).forEach(function (k) { t[k.toUpperCase()] = d[k]; });
      t.NAME = role; t.ROLE = role;
      return t;
    }
    var p = PRESETS[presetKey] || PRESETS.kb;
    return p.tokens;
  }

  function batchim(word) {
    var w = String(word || "").replace(/[\s"'”’)\]}>,.!?~…·]+$/g, "");
    if (!w) return false;
    var ch = w.charAt(w.length - 1);
    var c = ch.charCodeAt(0);
    if (c >= 0xAC00 && c <= 0xD7A3) return ((c - 0xAC00) % 28) !== 0;
    if (ch >= "0" && ch <= "9") return "013678".indexOf(ch) >= 0;
    return false;
  }

  var JOSA = { "은는": ["은", "는"], "이가": ["이", "가"], "을를": ["을", "를"], "과와": ["과", "와"] };

  function resolveJosa(s) {
    /* 마커 앞의 마지막 글자 기준 — 문장 앞쪽 텍스트까지 함께 보존 */
    s = s.replace(/([^\n]{1,60}?)\{(은는|이가|을를|과와)\}/g, function (all, pre, key) {
      var pair = JOSA[key];
      return pre + (batchim(pre) ? pair[0] : pair[1]);
    });
    s = s.replace(/([^\n]{1,60}?)\{으로로\}/g, function (all, pre) {
      var w = pre.replace(/[\s"'”’)\]}>,.!?~…]+$/g, "");
      var c = w.charCodeAt(w.length - 1);
      var rieul = (c >= 0xAC00 && c <= 0xD7A3) && ((c - 0xAC00) % 28) === 8;
      return pre + ((rieul || !batchim(pre)) ? "로" : "으로");
    });
    return s;
  }

  function renderText(text, tokens) {
    if (text == null) return "";
    var s = String(text);
    s = s.replace(/\{([A-Z0-9_]+)\}/g, function (all, key) {
      return (tokens && tokens[key] != null) ? tokens[key] : all;
    });
    s = resolveJosa(s);
    /* 남아 있는 중첩 토큰(예: 기본값 안의 {ROLE}) 한 번 더 치환 */
    s = s.replace(/\{([A-Z0-9_]+)\}/g, function (all, key) {
      return (tokens && tokens[key] != null) ? tokens[key] : all;
    });
    return s;
  }

  function rxFor(presetKey, typeKey, tokens) {
    if (presetKey === "custom") return renderText(CUSTOM_RX[typeKey] || "", tokens);
    var p = PRESETS[presetKey] || PRESETS.kb;
    return renderText(p.rx[typeKey] || "", tokens);
  }

  function factFor(presetKey, stage) {
    var arr = FACTS[presetKey === "custom" ? "custom" : (FACTS[presetKey] ? presetKey : "kb")];
    var n = Math.max(1, Math.min(6, Number(stage) || 1));
    return arr[n - 1];
  }

  /* 점수 → 유형 (동점이면 회복탄력 우선, 그다음 과잉책임·감정억압·경계모호) */
  function pickType(scores) {
    var sc = scores || {};
    var best = "resil", bv = -1;
    ["resil", "over", "suppress", "boundary"].forEach(function (k) {
      var v = Number(sc[k]) || 0;
      if (v > bv) { bv = v; best = k; }
    });
    if (bv <= 0) return "resil";
    return best;
  }

  function pickRel(relCounts) {
    var rc = relCounts || {};
    var order = ["boundary", "express", "carry", "swallow"];
    var best = "carry", bv = -1;
    order.forEach(function (k) {
      var v = Number(rc[k]) || 0;
      if (v > bv) { bv = v; best = k; }
    });
    return best;
  }

  /* 내 선택(단계별) → 점수/관계 카운트 계산
     picks: [{nodeId, key}] (단계 오름차순) */
  function scorePicks(picks) {
    var scores = { over: 0, suppress: 0, boundary: 0, resil: 0 };
    var rel = { boundary: 0, express: 0, swallow: 0, carry: 0 };
    (picks || []).forEach(function (p) {
      var n = NODES[p.nodeId]; if (!n) return;
      var c = null;
      (n.choices || []).forEach(function (x) { if (x.key === p.key) c = x; });
      if (!c) return;
      Object.keys(c.points || {}).forEach(function (k) { scores[k] = (scores[k] || 0) + c.points[k]; });
      if (c.rel) rel[c.rel] = (rel[c.rel] || 0) + 1;
    });
    return { scores: scores, rel: rel };
  }

  /* ───────────── 장면 일러스트 매핑 (레퍼런스 화풍 과슈 일러스트 8장, 1280×720) ─────────────
     노드의 art 키 → assets/s*.jpg. 같은 그림을 쓰는 분기 노드는 하나의 장면 일러스트로 묶어 보여 준다. */
  var SCENE_IMGS = {
    cover: "assets/s1_morning.jpg",          /* 인트로 대기 화면 */
    desk_morning: "assets/s1_morning.jpg",    /* 1단계 08:40 출근 */
    paper_pile: "assets/s2_overload.jpg",     /* 2단계 10:30 과부하 루트 */
    hidden_mask: "assets/s2_overload.jpg",    /* 2단계 10:30 혼자 버티기 루트 */
    cold_stare: "assets/s2_conflict.jpg",     /* 2단계 10:30 눈치·갈등 루트 */
    lunch_desk: "assets/s3_lunch_desk.jpg",   /* 3단계 12:30 점심 · 책상 버티기 */
    mirror: "assets/s3_lunch_desk.jpg",       /* 3단계 12:30 점심 · 안갯속 루트 */
    walk: "assets/s3_lunch_rest.jpg",         /* 3단계 12:30 점심 · 잠시 숨 돌리기 */
    breathe: "assets/s3_lunch_rest.jpg",      /* 4단계 15:20 회복의 틈 */
    explosion: "assets/s4_storm.jpg",         /* 4단계 15:20 오후 폭발 · 과부하 */
    angry_call: "assets/s4_storm.jpg",        /* 4단계 15:20 오후 폭발 · 감정 억압 */
    handover: "assets/s4_storm.jpg",          /* 4단계 15:20 오후 폭발 · 경계 실종 */
    dusk_request: "assets/s5_dusk.jpg",       /* 5단계 18:40 퇴근길 */
    dusk_call: "assets/s5_dusk.jpg",
    dusk_handover: "assets/s5_dusk.jpg",
    dusk_walk: "assets/s5_dusk.jpg",
    night_desk: "assets/s6_night_home.jpg",   /* 6단계 21:20 밤 집 · 성찰 */
    night_mask: "assets/s6_night_home.jpg",
    night_bags: "assets/s6_night_home.jpg",
    night_home: "assets/s6_night_home.jpg"
  };

  window.STORY = {
    TITLE: "오늘도 버티는 나의 하루",
    START: "s1",
    AXES: AXES, AXIS_KEYS: AXIS_KEYS, TYPES: TYPES, REL_STYLES: REL_STYLES,
    STAGES: STAGES, PRESETS: PRESETS, FACTS: FACTS,
    NODES: NODES, CUSTOM_DICT: CUSTOM_DICT, SCENE_IMGS: SCENE_IMGS,
    tokensFor: tokensFor, renderText: renderText, rxFor: rxFor, factFor: factFor,
    pickType: pickType, pickRel: pickRel, scorePicks: scorePicks, normalizeRole: normalizeRole
  };
})();
