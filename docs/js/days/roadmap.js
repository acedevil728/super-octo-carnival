/* 로드맵 (홈 화면 카드). 일차 파일이 등록되면 그 파일의 제목·설명이 우선합니다. */
DECK.tracks = {
  llm: { label: "LLM", color: "#7aa7ff" },
  rag: { label: "RAG", color: "#5eead4" },
  ft: { label: "파인튜닝", color: "#c084fc" },
  agent: { label: "에이전트", color: "#fbbf24" },
  wrap: { label: "복습·실무", color: "#94a3b8" },
};
DECK.roadmap = [
  { n: 1, track: "llm", title: "LLM 원리와 한계, 프롬프트, Claude Code", desc: "모델이 어떻게 답을 만들고 어디서 틀리는지 보고, 업무 프롬프트 체인과 첫 Claude Code 작업을 만듭니다." },
  { n: 2, track: "llm", title: "코드로 호출하고, 문서에서 찾기", desc: "API 호출·구조화 출력·임베딩 검색. 채팅창에서 하던 일을 코드로 일괄 처리합니다." },
  { n: 3, track: "rag", title: "사내 문서로 첫 RAG 완성하기", desc: "벡터 DB, 문서 전처리·청킹, 출처가 붙은 답변까지 첫 RAG를 조립합니다." },
  { n: 4, track: "rag", title: "검색 품질을 고치고 답변까지 평가하기", desc: "하이브리드 검색·리랭킹, 평가셋과 LLM 채점, LLM Wiki와 온톨로지." },
  { n: 5, track: "rag", title: "사내 적용·보안 + RAG 미니 프로젝트", desc: "권한 필터, 문서 갱신 운영, 보안. 중간 평가(미니 프로젝트 25%). ※ 예고 기준(변경될 수 있음)" },
  { n: 6, track: "ft", title: "소형 모델 파인튜닝과 사내 sLM", desc: "답의 ‘내용’은 RAG로, ‘형식·말투’는 파인튜닝으로. 상용 API와 비교. ※ 예고 기준(변경될 수 있음)" },
  { n: 7, track: "agent", title: "에이전트 구현: 도구 호출", desc: "1일차의 ‘생각→행동→관찰’ 루프를 도구 정의(input_schema)로 직접 구현합니다. ※ 예고 기준(변경될 수 있음)" },
  { n: 8, track: "agent", title: "에이전트에 Skill을 달고 팀에 내놓기까지", desc: "Skill로 절차를 파일에 남기고, 작성·검토 서브에이전트와 승인·상한·로그를 걸고, 공유 범위를 정합니다." },
  { n: 9, track: "agent", title: "멀티 에이전트 팀과 개인 캡스톤 착수", desc: "조사·작성·검토 서브에이전트와 MCP 도구로 팀을 꾸리고, 내 업무 과제의 처리 순서·평가셋·시작 결과로 캡스톤을 시작합니다." },
  { n: 10, track: "wrap", title: "1~9일차 이론 복습과 현업 실무 팁", desc: "열흘의 핵심 이론을 순서대로 다시 짚고, 현업 첫 달에 쓸 조합·첫 과제 기준·첫 주 계획·계속 배우는 방법을 정리합니다." },
];
