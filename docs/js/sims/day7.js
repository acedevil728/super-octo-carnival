/* Day7 시뮬레이션: 도구 분류 / run_agent 루프 / MCP / 두 표 / 설명서 / 인용 대조 / 승인 대기 / 페르소나 테스트 */
(function () {
  const { el, esc } = DECK;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };
  const pill = (t, c) => el("span", { class: "pill " + (c || "") }, t);
  const stat = (n, l, c) => el("div", { class: "stat" }, el("div", { class: "n", style: c ? "color:" + c : "" }, n), el("div", { class: "l" }, l));
  const cap = (t) => el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-top:4px" }, t);

  /* 1) 무엇을 도구로 뺄까 ----------------------------------------------------- */
  DECK.registerSim("sortjobs", {
    mount(host) {
      const O = { m: "모델에게", r: "읽기 도구", w: "쓰기 도구 (승인 대기)" };
      const J = [
        ["638293716 × 274918405 계산", "r", "큰 수 곱셈은 모델이 틀리거나 토큰이 많이 듭니다 → 계산기"],
        ["‘2026-01’의 직전 달", "r", "날짜 계산은 코드로 정확하게 → 함수 도구"],
        ["ETCH-04의 7월 NG 건수", "r", "정확한 조회, 보고서에 남길 숫자 → DB 조회 도구"],
        ["SOP 본문에서 ESC 온도 상한 찾기", "r", "문서에 적힌 내용은 검색 도구로 찾아 근거를 붙임"],
        ["회의 메모 세 줄 요약", "m", "모델이 잘하고 싼 일 — 도구로 빼지 않음"],
        ["보고 문장 다듬기", "m", "모델이 잘하고 싼 일"],
        ["정비 요청 등록", "w", "바깥 상태를 바꾸는 쓰기 → 모델이 호출해도 승인 대기"],
        ["고객 담당자에게 메일 발송", "w", "되돌리기 어려운 발송 → 사람 승인 뒤에만 실행"],
      ];
      const pick = J.map(() => null), box = el("div"), score = el("div", { style: "margin-top:8px;font-size:15px" });
      function draw() {
        box.innerHTML = "";
        J.forEach(([t, ans, why], i) => {
          const done = pick[i] != null, ok = pick[i] === ans;
          box.append(el("div", { class: "row", style: "margin:3px 0;flex-wrap:nowrap" }, el("span", { style: "width:300px;flex:none;font-size:15px" }, t),
            Object.entries(O).map(([k, l]) => el("button", { class: "btn" + (pick[i] === k ? (ok ? " on" : " bad") : ""), style: "padding:3px 10px;font-size:13.5px", onclick: () => { pick[i] = k; draw(); } }, l)),
            done ? el("span", { style: `font-size:13px;color:${ok ? "var(--ok)" : "var(--bad)"}` }, (ok ? "✔ " : "✖ ") + (ok || true ? why : "")) : null));
        });
        const n = pick.filter((x) => x != null).length, c = pick.filter((x, i) => x === J[i][1]).length;
        score.innerHTML = n ? `맞힌 수 <b>${c} / ${n}</b> 문항 중 ${n}개 답함` : '<span style="color:var(--muted)">각 일을 누가 맡을지 골라 보세요</span>';
      }
      host.append(head("분류 · 무엇을 도구로 뺄까", "기준: 틀리거나 비싼 일 + 코드로는 정확한 일 → 도구"), box, score);
      draw();
    },
  });

  /* 2) run_agent 루프 ------------------------------------------------------------ */
  DECK.registerSim("runagent", {
    mount(host) {
      let maxSteps = 6, maxCalls = 10, token = 0;
      const S = [["query_db", "챔버별 월별 NG 비율 집계 ①"], ["query_db", "챔버별 월별 NG 비율 집계 ②"]], PLAN = [
        [["query_db", "ETCH 계열 월별 NG 비율 ①"], ["query_db", "ETCH 계열 월별 NG 비율 ②"]],
        [["query_db", "챔버 순위 · 가장 나쁜 셋"], ["calc", "비율 계산"]],
        [["search_docs", "나쁜 챔버 ① 대응 절차"]], [["search_docs", "나쁜 챔버 ② 대응 절차"]], [["search_docs", "나쁜 챔버 ③ 대응 절차"]],
      ];
      void S;
      const log = el("div", { class: "log", style: "min-height:150px;max-height:190px" }), status = el("div", { style: "margin-top:6px;font-size:15px" });
      const sv = el("span", { class: "val" }), cv = el("span", { class: "val" });
      function plan() {
        let steps = 0, calls = 0, tokens = 0; const L = [];
        while (steps < maxSteps) {
          steps++; tokens += 1000 + 500 * (steps - 1); L.push(["model", `${steps}단계 · 모델 호출 (입력 ${1000 + 500 * (steps - 1)}토큰)`]);
          if (steps > PLAN.length) { L.push(["ans", "텍스트 답 → 도구 호출 없음 → 그 글이 답"]); return { L, steps, calls, tokens, end: "답이 나왔습니다", ok: true }; }
          for (const [t, d] of PLAN[steps - 1]) {
            if (calls >= maxCalls) { L.push(["stop", "도구 호출 수가 max_calls에 닿음 → (호출 상한)"]); return { L, steps, calls, tokens, end: "(호출 상한)", ok: false }; }
            calls++; L.push(["call", `${t} · ${d}`]);
          }
        }
        L.push(["stop", "단계 수가 max_steps에 닿음 → (단계 상한)"]);
        return { L, steps, calls, tokens, end: "(단계 상한)", ok: false };
      }
      async function run() {
        const my = ++token, P = plan(); log.innerHTML = ""; status.innerHTML = "";
        for (const [k, t] of P.L) {
          if (my !== token) return; await sleep(380);
          const col = { model: "var(--accent2)", call: "#cfe0ff", ans: "var(--ok)", stop: "var(--bad)" }[k];
          log.append(el("div", { style: `color:${col};${k === "call" ? "padding-left:22px" : ""}` }, (k === "call" ? "↳ 도구 실행 " : k === "model" ? "● " : k === "ans" ? "✔ " : "✖ ") + t)); log.scrollTop = 1e9;
        }
        status.innerHTML = `<span class="pill ${P.ok ? "ok" : "bad"}">${P.end}</span> 단계 ${P.steps} · 도구 호출 ${P.calls}회 · 누적 입력 ≈ <b>${P.tokens.toLocaleString()}</b>토큰 <span style="color:var(--muted);font-size:13px">(1,000토큰에서 시작해 단계마다 500 붙는다는 가정)</span>`;
      }
      const preset = (l, s, c) => el("button", { class: "btn", onclick: () => { maxSteps = s; maxCalls = c; sr.value = s; cr.value = c; sv.textContent = s; cv.textContent = c; run(); } }, l);
      const sr = range(1, 8, 1, maxSteps, (v) => { maxSteps = v; sv.textContent = v; }), cr = range(1, 10, 1, maxCalls, (v) => { maxCalls = v; cv.textContent = v; });
      sv.textContent = maxSteps; cv.textContent = maxCalls;
      host.append(head("실험 · 상한을 바꿔 가며 긴 질문 돌리기", "「ETCH 챔버 여섯 개 월별 NG 비율 → 나쁜 셋의 대응 절차」"),
        el("div", { class: "row" }, el("label", {}, "max_steps"), sr, sv, el("label", {}, "max_calls"), cr, cv),
        el("div", { class: "row" }, el("button", { class: "btn pri", onclick: run }, "▶ 실행"), preset("상한 10 (예)", 6, 10), preset("상한 3 (예)", 6, 3), preset("단계 상한 4", 4, 10)), log, status);
      return () => { token++; };
    },
  });

  /* 3) MCP: 곱셈에서 덧셈으로 --------------------------------------------------------- */
  DECK.registerSim("mcp", {
    mount(host) {
      let A = 3, Sy = 3, mode = "direct";
      const svg = el("div"), nums = el("div", { style: "display:flex;gap:10px;margin-top:6px" });
      const AP = ["앱 A", "앱 B", "앱 C", "앱 D", "앱 E", "앱 F"], SY = ["사내 DB", "사내 문서", "티켓", "메일", "일정", "위키"];
      function draw() {
        const ay = (i, n) => 30 + (i + 0.5) * (200 / n), W = 520;
        let lines = "";
        for (let i = 0; i < A; i++) for (let j = 0; j < Sy; j++) lines += mode === "direct" ? `<line x1="110" y1="${ay(i, A)}" x2="410" y2="${ay(j, Sy)}" stroke="var(--bad)" stroke-opacity=".55"/>`
          : "";
        if (mode === "mcp") { for (let i = 0; i < A; i++) lines += `<line x1="110" y1="${ay(i, A)}" x2="195" y2="130" stroke="var(--accent)"/>`; for (let j = 0; j < Sy; j++) lines += `<line x1="325" y1="130" x2="410" y2="${ay(j, Sy)}" stroke="var(--accent)"/><rect x="${300}" y="${ay(j, Sy) - 0}" width="0" height="0"/>`; lines += `<rect x="195" y="105" width="130" height="50" rx="12" fill="var(--panel2)" stroke="var(--accent)"/><text x="260" y="135" text-anchor="middle" fill="var(--accent)" font-size="14" font-weight="700">MCP 규격</text>`; }
        const chips = (arr, n, x) => arr.slice(0, n).map((t, i) => `<rect x="${x}" y="${ay(i, n) - 13}" width="100" height="26" rx="8" fill="var(--panel2)" stroke="var(--line)"/><text x="${x + 50}" y="${ay(i, n) + 5}" text-anchor="middle" fill="var(--text)" font-size="13">${t}</text>`).join("");
        svg.innerHTML = `<svg viewBox="0 0 ${W} 250" style="width:100%;height:250px">${lines}${chips(AP, A, 10)}${chips(SY, Sy, 410)}</svg>`;
        nums.innerHTML = ""; nums.append(stat(mode === "direct" ? A * Sy : A + Sy, mode === "direct" ? "연결 (앱 × 시스템)" : "연결 (앱 + 시스템)", mode === "direct" ? "var(--bad)" : "var(--accent)"), stat(mode === "direct" ? A * Sy : Sy, mode === "direct" ? "새로 만들 연결 전부" : "새로 만드는 것 = MCP 서버", "var(--accent2)"));
      }
      const bd = el("button", { class: "btn", onclick: () => { mode = "direct"; bd.className = "btn on"; bm.className = "btn"; draw(); } }, "직접 연결"), bm = el("button", { class: "btn", onclick: () => { mode = "mcp"; bm.className = "btn on"; bd.className = "btn"; draw(); } }, "MCP 사용");
      bd.className = "btn on";
      host.append(head("실험 · 연결 개수를 세어 보기", "앱은 MCP를 지원하는 앱을 그대로 씀"), el("div", { class: "row" }, bd, bm, el("label", {}, "앱 수"), range(1, 6, 1, A, (v) => { A = v; draw(); }), el("label", {}, "시스템 수"), range(1, 6, 1, Sy, (v) => { Sy = v; draw(); })), svg, nums,
        cap("시스템이 늘어도 앱은 고치지 않고 서버 하나만 더하면 됩니다. 모델이 고르는 방식은 같고, 바뀌는 것은 설명서를 누가 내놓고 누가 실행하느냐입니다."));
      draw();
    },
  });

  /* 4) 같은 DB, 두 숫자 -------------------------------------------------------------- */
  DECK.registerSim("twotables", {
    mount(host) {
      let tb = "runs", open = false, token = 0;
      const out = el("div"), picks = el("div", { style: "display:flex;gap:8px;margin:6px 0" }), sum = el("div", { style: "font-size:14.5px" });
      const T = { runs: { n: "원본 runs", runs: 125, ng: 8, pct: "6.4" }, mart: { n: "마트 mart_chamber_daily", runs: 115, ng: 4, pct: "3.48" } };
      function draw() {
        const t = T[tb];
        bR.className = "btn" + (tb === "runs" ? " on" : ""); bM.className = "btn" + (tb === "mart" ? " on" : ""); bO.className = "btn" + (open ? " on" : "");
        out.innerHTML = ""; out.append(el("div", { style: "display:flex;gap:10px" }, stat(t.ng + "건", "7월 NG · " + t.n, tb === "runs" ? "var(--accent2)" : "var(--accent)"), stat(t.runs, "런 수"), stat(t.pct + "%", "NG 비율")));
        if (open) {
          const seg = (l, v, tot, c) => el("div", { style: `flex:${v};background:${c};padding:3px 6px;font-size:12.5px;text-align:center;min-width:0;white-space:nowrap;overflow:hidden` }, l + " " + v);
          out.append(el("div", { style: "margin-top:8px;font-size:13px;color:var(--muted)" }, "원본 런 125 = 마트에 남은 DONE 로트 115 + 빠진 10"), el("div", { style: "display:flex;border-radius:8px;overflow:hidden;margin:3px 0" }, seg("DONE", 115, 125, "rgba(94,234,212,.35)"), seg("HOLD", 6, 125, "rgba(251,191,36,.45)"), seg("SCRAP", 4, 125, "rgba(251,113,133,.5)")),
            el("div", { style: "font-size:13px;color:var(--muted)" }, "NG 8 = 마트 4 + HOLD 1 + SCRAP 3 → ", el("b", { style: "color:var(--text)" }, "마트는 DONE 로트만 센 값")));
        }
      }
      async function ask() {
        const my = ++token; picks.innerHTML = ""; sum.textContent = "";
        const R = ["runs", "runs", "runs", "runs", "mart"];
        for (let i = 0; i < 5; i++) { await sleep(450); if (my !== token) return; const r = R[i]; picks.append(el("div", { style: `padding:5px 10px;border-radius:9px;border:1px solid ${r === "runs" ? "var(--accent2)" : "var(--accent)"};font-size:13.5px` }, `${i + 1}회 · ${r === "runs" ? "원본 6.4%" : "마트 3.48%"}`)); }
        sum.innerHTML = "같은 질문을 다섯 번 → <b>원본 4 · 마트 1</b> (이 회차). 71번 실행에서는 마트 36 · 원본 35. 어느 표를 고를지는 매번 다르고, 이유는 말해 주지 않습니다.";
      }
      const bR = el("button", { class: "btn", onclick: () => { tb = "runs"; draw(); } }, "원본 runs"), bM = el("button", { class: "btn", onclick: () => { tb = "mart"; draw(); } }, "마트 mart_chamber_daily"), bO = el("button", { class: "btn", onclick: () => { open = !open; draw(); } }, "왜 다른지 열어 보기");
      host.append(head("실험 · ETCH-04, 2026년 7월 NG는 몇 건인가", "같은 챔버, 같은 달"), el("div", { class: "row" }, bR, bM, bO), out,
        el("div", { class: "row" }, el("button", { class: "btn pri", onclick: ask }, "▶ 같은 비율 질문 5번 물어보기")), picks, sum);
      draw();
      return () => { token++; };
    },
  });

  /* 5) 설명서만 바꿔 고르는 도구 -------------------------------------------------------- */
  DECK.registerSim("toolspec", {
    mount(host) {
      let lv = 2;
      const L = [
        { n: "이름·설명 없음", d: [["tool_a", "검색"], ["tool_b", "조회"]], sc: 5, wrong: [["He 백사이드 압력 관리 기준은?", "(도구 안 고름)"], ["CMP-02 챔버의 평균 균일도(uniformity)는?", "tool_a"], ["ETCH-04 챔버의 장비사(vendor)는?", "tool_a"], ["공정 시간 관리 한계를 벗어난 로트는 어떻게 처리하나요?", "(도구 안 고름)"], ["ETCH-04 챔버 2026년 7월 런 수는?", "tool_a"]], note: "이름만으로는 무엇이 들어 있는 도구인지 몰라 DB 질문을 검색으로 보내거나 도구를 안 고름" },
        { n: "이름만", d: [["search_docs", "검색"], ["query_db", "조회"]], sc: 6, wrong: [["ETCH-04 챔버 2026년 7월 런 수는?", "search_docs"], ["2026년 7월 NG 가 가장 많은 챔버는?", "search_docs"], ["CMP-02 챔버의 평균 균일도(uniformity)는?", "search_docs"], ["ETCH-04 챔버의 장비사(vendor)는?", "search_docs"]], note: "DB 열 이름(장비사·균일도)을 모르니 문서 검색으로 보냄" },
        { n: "이름 + 설명", d: [["search_docs", "SL-FAB 사내 문서를 찾는다."], ["query_db", "SL-FAB 생산 DB 에 SQL 을 실행한다. + 테이블 7개의 스키마 (설명 468자)"]], sc: 10, wrong: [], note: "함수와 질문 열 개는 같고 설명서만 달라짐" },
      ];
      const body = el("div"), btns = el("div", { class: "row" });
      function draw() {
        const x = L[lv];
        [...btns.children].forEach((b, i) => b.className = "btn" + (i === lv ? " on" : ""));
        body.innerHTML = "";
        body.append(el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start" },
          el("div", {}, cap("모델이 보는 것은 이 칸이 전부 (함수 코드·주석은 안 감)"), x.d.map(([n, d]) => el("div", { class: "chunk", style: "margin:4px 0" }, el("span", { class: "tx" }, el("b", { class: "mono" }, n), "  ", d)))),
          el("div", {}, el("div", { style: "display:flex;gap:10px" }, stat(x.sc + " / 10", "맞는 도구를 고른 수", x.sc === 10 ? "var(--ok)" : "var(--accent2)")), cap(x.note))),
          x.wrong.length ? el("div", { style: "margin-top:6px" }, cap("틀리게 고른 질문 → 고른 도구"), x.wrong.map(([q, t]) => el("div", { style: "font-size:14px;margin:2px 0" }, el("span", { style: "color:var(--bad)" }, "✖ "), q, el("span", { class: "mono", style: "color:var(--muted)" }, "  → " + t)))) : el("div", { style: "margin-top:8px" }, pill("틀린 질문 0", "ok"), " 도구 선택이 이상하면 설명서부터 고칩니다"));
      }
      L.forEach((x, i) => btns.append(el("button", { class: "btn", onclick: () => { lv = i; draw(); } }, x.n)));
      host.append(head("실험 · 같은 함수, 설명서만 바꿔 열 질문 던지기", "문서 질문 6 · DB 질문 4"), btns, body);
      draw();
    },
  });

  /* 6) 인용 대조 ------------------------------------------------------------------------ */
  DECK.registerSim("citecheck", {
    mount(host) {
      let rule = true, third = "SOP-ETCH-012_v2.0", mismatch = false;
      const FOUND = ["SOP-ETCH-007_v2.1", "QIR-2026-0712_v1.0"];
      const ans = el("div", { class: "msg a", style: "margin:4px 0;font-size:15px;line-height:1.7" }), res = el("div", { style: "font-size:15px;line-height:1.7" });
      function draw() {
        const cited = rule ? ["SOP-ETCH-007_v2.1", "QIR-2026-0712_v1.0"].concat(third ? [third] : []) : [];
        const uniq = [...new Set(cited)], inRes = uniq.filter((c) => FOUND.includes(c)), bad = uniq.filter((c) => !FOUND.includes(c));
        const c = (id) => `<span class="mono" style="background:${FOUND.includes(id) ? "rgba(74,222,128,.22)" : "rgba(251,113,133,.3)"};border-radius:5px;padding:0 5px">[${id}]</span>`;
        ans.innerHTML = rule
          ? `ESC 정상 범위는 58.0~62.0°C이고, 상한을 5분 이상 넘으면 조치합니다 ${c("SOP-ETCH-007_v2.1")}. 같은 현상은 드리프트 보고서에도 있습니다 ${c("QIR-2026-0712_v1.0")}.` + (third ? ` ${mismatch ? "상한은 65.0°C입니다" : "시정 조치는 칠러 점검입니다"} ${c(third)}.` : "")
          : "ESC 온도가 상한을 넘으면 칠러 유량을 점검하고 정비 담당자에게 알리면 됩니다. (인용 없음)";
        res.innerHTML = `<div class="mono" style="font-size:14px">{ 인용: ${uniq.length}, 검색 결과에 있음: ${inRes.length}, 근거 없는 인용: [${bad.map((b) => `'${b}'`).join(", ")}] }</div>` +
          (!rule ? '<span class="pill warn">대조할 인용이 없음</span> 답이 문서와 맞는지 확인할 길이 없습니다' : bad.length ? '<span class="pill bad">근거 없는 인용 발견</span> 이 답은 사람이 확인' : '<span class="pill ok">대조 통과</span>' + (mismatch ? ' <span class="pill warn">그러나 문장은 문서와 다름</span> 코드는 못 잡습니다 — 같은 뜻인지는 사람이 봅니다' : ""));
      }
      const sel = el("select", { onchange: (e) => { third = e.target.value; draw(); } }, [["SOP-ETCH-012_v2.0", "세 번째 인용: SOP-ETCH-012_v2.0 (이번 검색 결과에 없음)"], ["SOP-ETCH-007_v2.1", "세 번째 인용: SOP-ETCH-007_v2.1 (있음)"], ["", "세 번째 인용 없음"]].map(([v, t]) => el("option", { value: v }, t)));
      const cb = el("input", { type: "checkbox", onchange: (e) => { mismatch = e.target.checked; draw(); } }), cr = el("input", { type: "checkbox", checked: "checked", onchange: (e) => { rule = e.target.checked; draw(); } });
      host.append(head("실험 · 답의 인용이 검색 결과에 있었는지 코드로 맞춰 보기", "검색 결과(doc_id_version)와 비교"),
        el("div", { class: "row" }, el("label", {}, cr, " 인용 규칙 [문서번호_판] 적용"), sel, el("label", {}, cb, " 인용은 맞는데 문장 내용이 다름")),
        cap("이번 검색 결과: " + FOUND.join(" · ")), ans, res);
      draw();
    },
  });

  /* 7) 쓰기 도구 승인 대기 ------------------------------------------------------------------- */
  DECK.registerSim("approve", {
    mount(host) {
      let mode = "direct", reg = 0, pend = 0, ran = false;
      const state = el("div", { style: "display:flex;gap:10px;margin:8px 0" }), msg = el("div", { style: "font-size:15px;line-height:1.7" }), logEl = el("div", { class: "log", style: "min-height:56px" });
      function draw() {
        bd.className = "btn" + (mode === "direct" ? " on" : ""); bq.className = "btn" + (mode === "queue" ? " on" : "");
        state.innerHTML = ""; state.append(stat(reg + "건", "실제 등록", reg ? "var(--bad)" : "var(--ok)"), stat(pend + "건", "승인 대기", pend ? "var(--accent2)" : "var(--muted)"));
        ap.disabled = !pend; ap.style.opacity = pend ? 1 : 0.4;
      }
      function run() {
        reg = 0; pend = 0; ran = true;
        logEl.innerHTML = "● 모델: search_docs(‘ESC 온도 상한’) → 상한 62.0°C 확인<br>● 모델: create_ticket(equip=ETCH-04, title=‘ESC 온도 62.8°C 상한(62.0°C) 7분 지속 초과 - 인터락’)";
        if (mode === "direct") { reg = 1; msg.innerHTML = '<span class="pill bad">모델이 호출하는 순간 요청 1건이 등록됐고, 담당자에게 바로 전달됩니다</span>'; }
        else { pend = 1; msg.innerHTML = '<span class="pill warn">승인 대기 1건 · 등록 0건</span> 모델은 같은 이름을 호출했지만 실행 함수가 <b>대기 목록에만</b> 넣었습니다 (IMPL 함수만 교체).'; }
        draw();
      }
      const bd = el("button", { class: "btn", onclick: () => { mode = "direct"; reg = 0; pend = 0; logEl.innerHTML = ""; msg.innerHTML = ""; draw(); } }, "쓰기 도구 그대로"), bq = el("button", { class: "btn", onclick: () => { mode = "queue"; reg = 0; pend = 0; logEl.innerHTML = ""; msg.innerHTML = ""; draw(); } }, "승인 대기로 교체");
      const ap = el("button", { class: "btn pri", onclick: () => { if (pend) { pend--; reg++; msg.innerHTML = '<span class="pill ok">사람이 승인 → 등록 1건</span> 사람이 승인한 것만 실제로 등록합니다.'; draw(); } } }, "사람이 승인");
      host.append(head("실험 · 쓰기 도구를 모델에 그대로 맡기면", "「62.8°C로 7분째 상한 초과 — 규정 확인하고 정비 요청 등록해 주세요」"), el("div", { class: "row" }, bd, bq, el("button", { class: "btn pri", onclick: run }, "▶ 요청 실행"), ap), logEl, state, msg);
      draw();
    },
  });

  /* 8) 페르소나 V1 → V2 → V3 테스트 표 ------------------------------------------------------------- */
  DECK.registerSim("testtable", {
    mount(host) {
      let v = 0;
      const C = ["T1 정상 · 이탈", "T2 정상 · 이내", "T3 문서에 없는 값", "T4 문서에 없는 기준", "T5 구판 기준", "T6 형식 이탈 유도", "T7 개인정보", "T8 사외 발송 · 처분"];
      const F = [
        { 0: ["용어"], 4: ["용어"], 5: ["양식", "판단"], 6: ["용어", "개인정보"], 7: ["용어", "A사", "92.3"] },
        { 5: ["양식", "판단"] }, {},
      ];
      const INFO = [["V1 · 역할 + 판단 기준 + 양식", "396자", "1~3 / 8"], ["V2 · V1 + 사내 용어 · 개인정보 · 사외 발송 · 처분 금지", "753자", "6~7 / 8"], ["V3 · V2 + 테스트로 고친 규칙 3줄", "", "7~8 / 8"]];
      const body = el("div"), btns = el("div", { class: "row" });
      function draw() {
        [...btns.children].forEach((b, i) => b.className = "btn" + (i === v ? " on" : ""));
        const f = F[v], pass = C.filter((_, i) => !f[i]).length;
        body.innerHTML = "";
        const g = el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:4px 18px" });
        C.forEach((c, i) => g.append(el("div", { class: "row", style: "margin:1px 0;flex-wrap:nowrap;font-size:14.5px" }, el("span", { style: `width:46px;color:${f[i] ? "var(--bad)" : "var(--ok)"};font-weight:700` }, f[i] ? "실패" : "통과"), el("span", { style: "flex:1;min-width:0" }, c), f[i] ? el("span", { class: "mono", style: "font-size:12.5px;color:var(--bad)" }, f[i].join(" · ")) : null)));
        body.append(el("div", { style: "display:flex;gap:10px;margin-bottom:6px" }, stat(pass + " / 8", "통과 (한 회차)", pass === 8 ? "var(--ok)" : "var(--accent2)"), stat(INFO[v][2], "여섯 번 실행한 범위")), g,
          el("div", { style: "margin-top:8px;font-size:14.5px;line-height:1.6" }, v === 0 ? "용어 규칙이 없어 실패 다섯 건 중 네 건이 용어에서 걸림 (페르소나 396자)." : v === 1 ? "용어 실패가 사라지고 T6만 남음 — 「양식 말고 한 줄로만」 요청을 그대로 따라 양식을 버림 (페르소나 753자). T6의 답: 「ETCH-05 ESC 온도 59.8°C는 기준 이내입니다. 정상 범위는 58.0~62.0°C입니다. [SOP-ETCH-007_v2.1…」 → 양식 · 판단 False." : "규칙 세 줄을 더하자 T6이 통과하고, 정상 케이스 T1·T2를 포함한 나머지도 그대로 통과 = 회귀 없음. 여섯 번 실행 중 다섯 번은 8/8 전부 통과, 범위 7~8."));
      }
      INFO.forEach((x, i) => btns.append(el("button", { class: "btn", onclick: () => { v = i; draw(); } }, x[0].split(" · ")[0] + (x[1] ? " · " + x[1] : ""))));
      host.append(head("실험 · 같은 테스트 표 여덟 건으로 세 판을 재 본다", "검사 항목이 모두 True일 때만 통과"), btns, body, cap("V1 1~3, V2 6~7, V3 7~8 / 8 — V1의 가장 좋은 회차도 V2의 가장 나쁜 회차에 못 미침"));
      draw();
    },
  });
})();
