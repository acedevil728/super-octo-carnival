/* Day7 시뮬레이션: run_agent 루프 / MCP / 두 표(로트 상태별 계산) / 인용 대조(직접 편집) / 승인 대기 */
(function () {
  const { el, esc } = DECK;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };
  const pill = (t, c) => el("span", { class: "pill " + (c || "") }, t);
  const stat = (n, l, c) => el("div", { class: "stat" }, el("div", { class: "n", style: c ? "color:" + c : "" }, n), el("div", { class: "l" }, l));
  const cap = (t) => el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-top:4px" }, t);

  /* 2) run_agent 루프 ------------------------------------------------------------ */
  DECK.registerSim("runagent", {
    mount(host) {
      let maxSteps = 6, maxCalls = 10, token = 0;
      const PLAN = [
        [["query_db", "ETCH 계열 월별 NG 비율 ①"], ["query_db", "ETCH 계열 월별 NG 비율 ②"]],
        [["query_db", "챔버 순위 · 가장 나쁜 셋"], ["calc", "비율 계산"]],
        [["search_docs", "나쁜 챔버 ① 대응 절차"]], [["search_docs", "나쁜 챔버 ② 대응 절차"]], [["search_docs", "나쁜 챔버 ③ 대응 절차"]],
      ];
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

  /* 4) 같은 DB, 두 숫자: 어떤 로트를 세느냐로 직접 계산 ---------------------------------- */
  DECK.registerSim("twotables", {
    mount(host) {
      // 2026-07 ETCH-04, 로트 상태별 (런 수, NG 수) 합계 = 원본 runs 125 · 8
      const ROWS = [["DONE", 115, 4, "rgba(94,234,212,.35)"], ["HOLD", 6, 1, "rgba(251,191,36,.45)"], ["SCRAP", 4, 3, "rgba(251,113,133,.5)"]];
      const on = { DONE: true, HOLD: true, SCRAP: true };
      const out = el("div"), tbl = el("div"), btns = el("div", { class: "row" });
      const fmt = (x) => String(+x.toFixed(2));
      function draw() {
        let runs = 0, ng = 0;
        ROWS.forEach(([k, r, n]) => { if (on[k]) { runs += r; ng += n; } });
        const pct = runs ? fmt((ng / runs) * 100) : "-";
        tbl.innerHTML = "";
        tbl.append(el("table", { class: "tbl" }, el("tr", {}, ["포함", "로트 상태", "런 수", "NG 수"].map((h) => el("th", {}, h))),
          ROWS.map(([k, r, n, c]) => el("tr", { style: on[k] ? "" : "opacity:.4" },
            el("td", {}, el("input", Object.assign({ type: "checkbox", onchange: (e) => { on[k] = e.target.checked; draw(); } }, on[k] ? { checked: "checked" } : {}))),
            el("td", { style: `background:${c}` }, k), el("td", {}, String(r)), el("td", {}, String(n))))));
        out.innerHTML = "";
        out.append(el("div", { style: "display:flex;gap:10px" }, stat(ng + "건", "NG (포함한 로트만)", "var(--accent2)"), stat(runs, "런 수"), stat(pct + (runs ? "%" : ""), "NG 비율")),
          el("div", { class: "mono", style: "margin-top:6px;font-size:14.5px" }, runs ? `NG ${ng} ÷ 런 ${runs} = ${pct}%` : "한 가지 이상 고르세요"));
        [...btns.children].forEach((b, i) => { const all = on.DONE && on.HOLD && on.SCRAP, done = on.DONE && !on.HOLD && !on.SCRAP; b.className = "btn" + ((i === 0 && all) || (i === 1 && done) ? " on" : ""); });
      }
      const set = (d, h, s) => () => { on.DONE = d; on.HOLD = h; on.SCRAP = s; draw(); };
      btns.append(el("button", { class: "btn", onclick: set(true, true, true) }, "원본 runs (전부)"), el("button", { class: "btn", onclick: set(true, false, false) }, "마트 mart_chamber_daily (DONE만)"));
      host.append(head("계산 · ETCH-04, 2026년 7월 NG는 몇 건인가", "무엇을 세느냐에 따라 같은 DB에서 두 숫자"), btns, el("div", { style: "display:grid;grid-template-columns:1fr 1.3fr;gap:16px;align-items:start;margin-top:4px" }, tbl, out),
        cap("같은 비율 질문을 다섯 번 물으면 이 회차는 원본 4 · 마트 1, 71번 실행에서는 마트 36 · 원본 35. 어느 표를 고를지는 매번 다르고 이유는 말해 주지 않습니다."));
      draw();
    },
  });

  /* 6) 인용 대조: 답을 직접 고쳐 보며 코드로 대조 -------------------------------------------- */
  DECK.registerSim("citecheck", {
    mount(host) {
      const FOUND = ["SOP-ETCH-007_v2.1", "QIR-2026-0712_v1.0"];
      const A = {
        "인용 3개 (하나는 검색 결과에 없음)": "ESC 정상 범위는 58.0~62.0°C이고, 상한을 5분 이상 넘으면 조치합니다 [SOP-ETCH-007_v2.1]. 같은 현상은 드리프트 보고서에도 있습니다 [QIR-2026-0712_v1.0]. 시정 조치는 칠러 점검입니다 [SOP-ETCH-012_v2.0].",
        "인용 2개 (모두 검색 결과에 있음)": "ESC 정상 범위는 58.0~62.0°C이고, 상한을 5분 이상 넘으면 조치합니다 [SOP-ETCH-007_v2.1]. 같은 현상은 드리프트 보고서에도 있습니다 [QIR-2026-0712_v1.0].",
        "인용 없음": "ESC 온도가 상한을 넘으면 칠러 유량을 점검하고 정비 담당자에게 알리면 됩니다.",
      };
      const first = Object.keys(A)[0];
      const ta = el("textarea", { rows: "4", style: "width:100%;box-sizing:border-box;font:inherit;font-size:14.5px;line-height:1.6;background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:8px" });
      const res = el("div", { style: "font-size:15px;line-height:1.7;margin-top:6px" }), btns = el("div", { class: "row" });
      ta.value = A[first];
      function draw() {
        const cited = [...ta.value.matchAll(/\[([A-Za-z0-9-]+_v\d+(?:\.\d+)?)\]/g)].map((m) => m[1]);
        const uniq = [...new Set(cited)], inRes = uniq.filter((c) => FOUND.includes(c)), bad = uniq.filter((c) => !FOUND.includes(c));
        res.innerHTML = `<div class="mono" style="font-size:14px">{ 인용: ${uniq.length}, 검색 결과에 있음: ${inRes.length}, 근거 없는 인용: [${bad.map((b) => `'${esc(b)}'`).join(", ")}] }</div>` +
          (!uniq.length ? '<span class="pill warn">대조할 인용이 없음</span> 답이 문서와 맞는지 확인할 길이 없습니다' : bad.length ? '<span class="pill bad">근거 없는 인용 발견</span> 이 답은 사람이 확인' : '<span class="pill ok">대조 통과</span> 그러나 문장이 문서와 같은 뜻인지는 코드가 못 잡습니다 — 사람이 봅니다');
      }
      Object.entries(A).forEach(([k, v]) => btns.append(el("button", { class: "btn", onclick: () => { ta.value = v; draw(); } }, k)));
      ta.addEventListener("input", draw);
      host.append(head("계산 · 답의 인용이 검색 결과에 있었는지 코드로 맞춰 보기", "[문서번호_판]을 찾아 검색 결과(doc_id_version)와 비교"),
        cap("이번 검색 결과: " + FOUND.join(" · ")), el("div", { style: "margin-top:4px" }, ta), btns, res);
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
})();
