/* Day1 시뮬레이션: 다음 토큰 / 컨텍스트 / 프롬프트 층쌓기 / 에이전트 루프 */
(function () {
  const { el, esc } = DECK;
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };

  /* 1) 다음 토큰 뽑기 ------------------------------------------------------ */
  DECK.registerSim("nexttoken", {
    mount(host) {
      const START = "CMP 공정에서";
      /* 후보 확률(예시): 슬러리 42% · 연마 31% · 패드 9% · 그 밖의 후보 18% → 로짓은 ln(p)로 두어 T=1에서 그대로 나옴 */
      const cands = [["슬러리", Math.log(0.42)], ["연마", Math.log(0.31)], ["패드", Math.log(0.09)], ["그 밖의 후보", Math.log(0.18)]];
      let T = 1.0, text = START, counts = {};
      const barsBox = el("div"), sentence = el("div", { class: "msg", style: "font-size:18px" }), hist = el("div", { class: "small", style: "color:var(--muted);font-size:14px" });
      const tv = el("span", { class: "val" }, "1.0");
      const probs = () => { const ex = cands.map(([, l]) => Math.exp(l / T)); const s = ex.reduce((a, b) => a + b, 0); return ex.map((x) => x / s); };
      const sample = () => { const p = probs(); let r = Math.random(), a = 0; for (let i = 0; i < p.length; i++) { a += p[i]; if (r <= a) return i; } return p.length - 1; };
      function draw() {
        const p = probs();
        barsBox.innerHTML = "";
        cands.forEach(([w], i) => barsBox.append(el("div", { class: "bar" }, el("span", { class: "nm" }, w), el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${p[i] * 100}%` })), el("span", { class: "pc" }, (p[i] * 100).toFixed(1) + "%"))));
        sentence.innerHTML = esc(text) + ' <span style="color:var(--accent)">▌</span>';
        const n = Object.values(counts).reduce((a, b) => a + b, 0);
        hist.textContent = n ? "뽑기 기록(" + n + "회): " + cands.map(([w]) => (counts[w] ? w + " " + counts[w] : "")).filter(Boolean).join(" · ") : "아직 뽑지 않았습니다.";
      }
      host.append(
        head("실험 · 다음 토큰은 ‘확률’로 뽑힌다", "「CMP 공정에서」 다음 · 확률 숫자는 예시"),
        sentence, barsBox,
        el("div", { class: "row" }, el("label", {}, "Temperature"), range(0.2, 2.5, 0.1, 1, (v) => { T = v; tv.textContent = v.toFixed(1); draw(); }), tv,
          el("span", { class: "small", style: "color:var(--muted);font-size:13px" }, "낮음=확률 높은 후보 위주(매번 비슷한 답) / 높음=낮은 확률 후보도 고름. AI Studio 기본값 1")),
        el("div", { class: "row" },
          el("button", { class: "btn pri", onclick: () => { const i = sample(); text += " " + cands[i][0]; counts[cands[i][0]] = (counts[cands[i][0]] || 0) + 1; draw(); } }, "한 토큰 뽑기"),
          el("button", { class: "btn", onclick: () => { for (let k = 0; k < 20; k++) { const i = sample(); counts[cands[i][0]] = (counts[cands[i][0]] || 0) + 1; } draw(); } }, "20번 뽑아 보기"),
          el("button", { class: "btn", onclick: () => { text = START; counts = {}; draw(); } }, "초기화")),
        hist);
      draw();
    },
  });

  /* 2) 컨텍스트: 대화 이력은 매번 다시 보낸다 ---------------------------- */
  DECK.registerSim("context", {
    mount(host) {
      const SYS = 40, WIN = 400;
      const turns = [
        { u: "칠러가 뭐예요?", ut: 10, a: "장비를 일정한 온도로 식혀 주는 냉각 장치예요.", at: 38 },
        { u: "그럼 그게 멈추면 어떻게 돼요?", ut: 14, a: "챔버 온도가 올라가서 장비가 안전 정지해요.", at: 40 },
        { u: "점검 주기는 어떻게 되죠?", ut: 12, a: "문서마다 달라서 해당 SOP를 확인해야 해요.", at: 36 },
        { u: "방금 말한 안전 정지 기준은요?", ut: 14, a: "챔버 온도 상한을 넘을 때 걸려요. 기준값은 SOP에 있어요.", at: 44 },
        { u: "정리해서 표로 만들어 줘요.", ut: 12, a: "(위 대화를 표로 정리한 답변)", at: 70 },
      ];
      let n = 0, withHist = true;
      const chat = el("div", { style: "max-height:210px;overflow:auto" }), info = el("div"), gauge = el("div");
      function inTok(i) { let t = SYS + turns[i].ut; if (withHist) for (let k = 0; k < i; k++) t += turns[k].ut + turns[k].at; return t; }
      function draw() {
        chat.innerHTML = "";
        for (let i = 0; i < n; i++) {
          chat.append(el("div", { class: "msg u" }, turns[i].u, " ", el("small", {}, "입력 " + inTok(i) + "토큰")));
          const forgot = !withHist && i > 0;
          chat.append(el("div", { class: "msg a" }, forgot ? "무엇을 말씀하시는지 알려 주시겠어요? (앞 대화를 기억하지 못함)" : turns[i].a, " ", el("small", {}, "출력 " + turns[i].at)));
        }
        if (!n) chat.append(el("div", { class: "small", style: "color:var(--muted)" }, "‘다음 질문 보내기’를 눌러 보세요."));
        const last = n ? inTok(n - 1) : 0;
        info.innerHTML = "";
        const over = last > WIN;
        info.append(el("div", { class: "row" }, el("span", {}, "이번 호출에서 모델이 읽는 입력: "), el("span", { class: "val", style: "font-size:22px;" + (over ? "color:var(--bad)" : "") }, last + " 토큰"),
          over ? el("span", { class: "pill bad" }, "창 초과 → 앞부분이 밀려남") : el("span", { class: "pill ok" }, "창 안")));
        gauge.innerHTML = "";
        gauge.append(el("div", { class: "bar" }, el("span", { class: "nm", style: "width:120px" }, "컨텍스트 창(예: " + WIN + ")"), el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${Math.min(100, last / WIN * 100)}%;background:${over ? "var(--bad)" : ""}` }))));
      }
      host.append(
        head("실험 · API는 대화를 기억하지 못한다", "토큰 수는 교육용 가짜 값"),
        el("div", { class: "row" },
          el("button", { class: "btn pri", onclick: () => { if (n < turns.length) { n++; draw(); } } }, "다음 질문 보내기"),
          el("button", { class: "btn", onclick: () => { n = 0; draw(); } }, "처음부터"),
          el("button", { class: "btn on", id: "hbtn", onclick: (e) => { withHist = !withHist; e.target.className = "btn " + (withHist ? "on" : ""); e.target.textContent = withHist ? "이전 대화 함께 보냄 (ON)" : "이전 대화 안 보냄 (OFF)"; draw(); } }, "이전 대화 함께 보냄 (ON)")),
        chat, info, gauge,
        el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-top:4px" }, "ON: 질문마다 앞 대화를 통째로 다시 보내 입력이 계속 불어납니다. OFF: 싸지만 ‘그게’, ‘방금’ 같은 말을 이해하지 못합니다."));
      draw();
    },
  });

  /* 3) 프롬프트 층쌓기 (0~4층 문구와 실측 요지) ------------------------------ */
  DECK.registerSim("promptlayers", {
    mount(host) {
      const MEMO = "[장비팀 주간회의록 - 8월 1주차]\n(회의록 7줄은 앞 슬라이드)";
      const ROLE = "너는 반도체 장비팀 파트장이다.";
      const CTX = "내일 아침 팀장 보고에 쓸 자료다.\n팀장은 설비 가동률에 영향을 주는 리스크를 가장 궁금해한다.";
      const FMT = "형식:\n- 핵심 3줄 요약\n- 결정사항 표 (안건 | 결정 | 비고)\n- 액션아이템 목록 (담당자와 기한 포함)";
      const CON = "제약:\n- 회의록에 없는 내용을 추가하지 마\n- 담당자나 기한이 불명확하면 '확인 필요'로 표기해\n- 존댓말 보고체로 써줘";
      const layers = [
        { n: "0층 · 한 줄", prompt: "다음 회의록을 요약해줘.\n" + MEMO, out: "네 묶음 요약 (묶음 수는 실행마다 다름)", warn: "읽는 사람이 정해지지 않았습니다", bad: [] },
        { n: "1층 · 역할", prompt: ROLE + "\n팀장 보고용으로 다음 회의록을 요약해줘.\n" + MEMO, out: "보고체로 바뀜. 실행에 따라 「목요일(8/X)」 같은 자리 표시 날짜가 생김", warn: "말투는 바뀌었지만 무엇을 앞에 둘지는 정해지지 않았습니다", bad: [] },
        { n: "2층 · 맥락", prompt: ROLE + "\n" + CTX + "\n다음 회의록을 요약해줘.\n" + MEMO, out: "가동률 리스크(3호기 PM 지연, 2라인 파티클, 4호기 펌프)가 맨 앞으로", warn: "관점이 맞춰졌지만 바로 쓸 형식은 아닙니다", bad: [] },
        { n: "3층 · 형식", prompt: ROLE + "\n" + CTX + "\n다음 회의록을 요약해줘.\n" + FMT + "\n" + MEMO, out: "3줄 요약 + 결정사항 표 + 액션아이템. 회의록에 없는 담당·기한이 생김: ", hl: ["ASAP", "8/2(금)"], warn: "형식은 지켰지만 회의록에 없는 담당·기한(ASAP, 8/2(금))이 지어졌습니다", bad: [] },
        { n: "4층 · 제약", prompt: ROLE + "\n" + CTX + "\n다음 회의록을 요약해줘.\n" + FMT + "\n" + CON + "\n" + MEMO, out: "담당이 없는 항목이 「확인 필요」로 표시됨. 보고체 유지", warn: "모르는 칸이 ‘확인 필요’로 드러남 → 사람이 확인할 자리가 생깁니다", bad: [] },
      ];
      let lv = 0;
      const promptBox = el("div", { class: "log", style: "max-height:330px;min-height:330px;white-space:pre-wrap;font-size:13px;line-height:1.45" }), outBox = el("div", { class: "msg a", style: "margin:0;font-size:18px" }), warn = el("div", { style: "margin-top:8px" });
      const btns = el("div", { class: "row" });
      function draw() {
        btns.innerHTML = "";
        layers.forEach((l, i) => btns.append(el("button", { class: "btn" + (i === lv ? " on" : ""), onclick: () => { lv = i; draw(); } }, l.n)));
        const L = layers[lv];
        promptBox.textContent = L.prompt;
        outBox.innerHTML = esc(L.out) + (L.hl ? L.hl.map((h) => `<span class="hl-bad">${esc(h)}</span>`).join(" ") : "");
        warn.innerHTML = `<span class="pill ${lv === 4 ? "ok" : lv === 3 ? "bad" : "warn"}">${lv === 4 ? "개선" : lv === 3 ? "위험" : "한계"}</span> ${esc(L.warn)}`;
      }
      host.append(head("실험 · 프롬프트를 한 층씩 쌓아 보기", "실측 요지 (실행마다 다름)"), btns,
        el("div", { style: "display:grid;grid-template-columns:1.25fr 1fr;gap:14px;align-items:start" },
          el("div", {}, el("div", { class: "small", style: "color:var(--muted);font-size:13px" }, "입력 프롬프트"), promptBox),
          el("div", {}, el("div", { class: "small", style: "color:var(--muted);font-size:13px" }, "모델 출력 (실측 요지)"), outBox, warn)));
      draw();
    },
  });

  /* 4) 에이전트 루프 ------------------------------------------------------- */
  DECK.registerSim("agentloop", {
    mount(host) {
      const goal = "8월 3주차 회의록에서 담당·기한이 빠진 항목을 찾아 표로 만들어 줘";
      const agent = [
        { think: "먼저 폴더에 어떤 파일이 있는지 봐야겠다.", tool: "📂 폴더 목록 읽기", obs: "회의록 10건 발견" },
        { think: "10건을 모두 읽고 담당·기한이 없는 항목을 골라야겠다.", tool: "📖 파일 10건 읽기", obs: "담당·기한 누락 후보 3건" },
        { think: "표를 파일로 저장해 두자.", tool: "✍ 파일 쓰기: 결과/요약표.md", obs: "저장 완료", perm: true },
        { think: "저장된 표가 맞는지 개수를 검산하자.", tool: "🔎 결과 파일 다시 읽기", obs: "후보 3건 = 표 3행 ✓" },
      ];
      const chat = [{ think: "붙여 넣은 회의록 1건만 보여요. 그 안에서 찾아볼게요.", tool: "(도구 없음)", obs: "1건 기준 1개 항목" }];
      let mode = "agent", idx = 0, perm = "ask", denied = false, done = false, logs = [], timer = null, waiting = false;
      const nodes = {}, logBox = el("div", { class: "log", style: "max-height:230px;min-height:150px" }), ask = el("div"), final = el("div", { style: "margin-top:6px" });
      const mk = (k, t) => (nodes[k] = el("div", { class: "node" }, t));
      const loop = el("div", { style: "display:flex;align-items:center;gap:8px;flex-wrap:wrap" }, mk("goal", "🎯 목표"), "▶", mk("think", "🧠 생각"), "▶", mk("act", "🛠 행동(도구)"), "▶", mk("obs", "👀 관찰"), el("span", { style: "color:var(--accent)" }, "↻ 반복"), "▶", mk("end", "✅ 끝"));
      const list = () => (mode === "agent" ? agent : chat);
      const light = (k) => { Object.values(nodes).forEach((n) => n.classList.remove("act")); if (k) nodes[k].classList.add("act"); };
      function append(txt, c) { logs.push(`<div style="color:${c || "inherit"}">${txt}</div>`); logBox.innerHTML = logs.join(""); logBox.scrollTop = 1e9; }
      function reset() { clearInterval(timer); busy = false; idx = 0; denied = false; done = false; logs = []; waiting = false; ask.innerHTML = ""; final.innerHTML = ""; logBox.innerHTML = ""; light("goal"); append("목표: " + esc(goal), "var(--accent2)"); }
      function finish() {
        done = true; light("end");
        final.innerHTML = mode === "chat" ? `<span class="pill warn">챗봇</span> 한 번 답하고 끝. 나머지 9건은 확인하지 못했습니다.` : denied ? `<span class="pill warn">에이전트</span> 파일 저장이 거절되어 답변 안에 표를 직접 적었습니다. 사람이 막아도 계속 방법을 찾습니다.` : `<span class="pill ok">에이전트</span> 읽기 → 정리 → 저장 → 검산까지 스스로 끝냈습니다.`;
      }
      let busy = false;
      function next() {
        if (done || waiting || busy) return;
        const L = list();
        if (idx >= L.length) return finish();
        const s = L[idx];
        busy = true;
        light("think"); append("🧠 " + esc(s.think));
        setTimeout(() => {
          light("act"); append("🛠 " + esc(s.tool), "var(--blue)");
          if (s.perm && perm === "ask") {
            waiting = true;
            ask.innerHTML = "";
            ask.append(el("div", { class: "callout warn", style: "font-size:15px;margin-top:6px" }, el("div", { class: "ck" }, "권한 카드"), "에이전트가 ‘결과/요약표.md’ 파일을 쓰려 합니다. 허용할까요?",
              el("div", { class: "row" },
                el("button", { class: "btn pri", onclick: () => { ask.innerHTML = ""; waiting = false; observe(s); } }, "허용"),
                el("button", { class: "btn bad", onclick: () => { ask.innerHTML = ""; waiting = false; denied = true; append("⛔ 사용자가 거절함", "var(--bad)"); observe({ obs: "쓰기 거절됨 → 대신 답변에 표를 직접 적자" }); idx = L.length; } }, "거절"))));
            return;
          }
          observe(s);
        }, 350);
      }
      function observe(s) { light("obs"); append("👀 " + esc(s.obs), "var(--ok)"); idx++; busy = false; }
      function setMode(m) { mode = m; reset(); draw(); }
      function draw() { host.querySelectorAll(".mbtn").forEach((b) => b.classList.toggle("on", b.dataset.m === mode)); host.querySelector(".pbtn").textContent = "권한: " + (perm === "ask" ? "수동(묻고 실행)" : "자동(묻지 않음)"); }
      host.append(head("실험 · 챗봇 vs 에이전트", "생각 → 행동 → 관찰을 끝날 때까지 반복"),
        el("div", { class: "row" },
          el("button", { class: "btn mbtn", "data-m": "chat", onclick: () => setMode("chat") }, "챗봇 모드"),
          el("button", { class: "btn mbtn on", "data-m": "agent", onclick: () => setMode("agent") }, "에이전트 모드"),
          el("button", { class: "btn pbtn", onclick: () => { perm = perm === "ask" ? "auto" : "ask"; draw(); } }, ""),
          el("button", { class: "btn pri", onclick: next }, "다음 단계 ▶"),
          el("button", { class: "btn", onclick: () => { clearInterval(timer); timer = setInterval(() => { if (done) clearInterval(timer); else if (!waiting) next(); }, 1300); } }, "자동 재생"),
          el("button", { class: "btn", onclick: reset }, "처음으로")),
        loop, logBox, ask, final);
      reset(); draw();
      return () => clearInterval(timer);
    },
  });
})();
