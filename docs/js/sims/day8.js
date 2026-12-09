/* Day8 시뮬레이션: description 규격 점검 / 서브에이전트 컨텍스트 계산 / 막는 층 / 토큰 비용 / 로그 집계 / 검토 루프 / 승인 훅
   / 세 조건 / 표별 NG 비율 계산 / 둘 자리 결정 나무 / 묶음 / 설정 층 */
(function () {
  const { el } = DECK;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };
  const pill = (t, c) => el("span", { class: "pill " + (c || "") }, t);
  const stat = (n, l, c) => el("div", { class: "stat" }, el("div", { class: "n", style: c ? "color:" + c : "" }, n), el("div", { class: "l" }, l));
  const cap = (t) => el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-top:4px" }, t);
  const mono = (t, c) => el("span", { class: "mono", style: c ? "color:" + c : "" }, t);
  const setOn = (btns, k) => btns.forEach((b, i) => { b.className = "btn" + (i === k ? " on" : ""); });
  const OK = "var(--ok)", BAD = "var(--bad)", AC = "var(--accent)", AC2 = "var(--accent2)", MU = "var(--muted)";

  /* A) description · name 규격 점검 ---------------------------------------------------------- */
  DECK.registerSim("skillcheck", {
    mount(host) {
      const P = [
        { n: "모호한 설명 (helper)", name: "helper", desc: "업무를 돕는 양식 모음입니다." },
        { n: "문서 작업을 돕습니다 (report-helper)", name: "report-helper", desc: "문서 작업을 돕습니다." },
        { n: "오늘 쓰는 설명", name: "drafting-chamber-report", desc: "[무엇] 챔버 하나의 월간 상태 보고서\n초안을 사내 양식으로 작성합니다.\n[언제] 챔버 이름과 연월이 주어지고\n상태 · 월간 · NG 비율 보고를 요청받았을 때" },
      ];
      const tf = "width:100%;box-sizing:border-box;background:var(--code);color:var(--text);border:1px solid var(--line);border-radius:9px;padding:6px 10px;font-family:var(--mono);font-size:14px";
      const nameIn = el("input", { type: "text", style: tf }), descIn = el("textarea", { rows: "4", style: tf + ";resize:none" });
      const view = el("div"), pb = P.map((x, i) => el("button", { class: "btn", onclick: () => { nameIn.value = x.name; descIn.value = x.desc; draw(i); } }, x.n));
      nameIn.addEventListener("input", () => draw(-1)); descIn.addEventListener("input", () => draw(-1));
      function draw(pi) {
        if (pi >= 0) setOn(pb, pi); else pb.forEach((b) => { b.className = "btn"; });
        const nm = nameIn.value, ds = descIn.value;
        const rule = [
          ["name은 소문자 · 숫자 · 하이픈만", /^[a-z0-9-]+$/.test(nm)],
          ["name 64자 이내 (" + nm.length + "자)", nm.length > 0 && nm.length <= 64],
          ["description 1,024자 이내 (" + ds.length + "자)", ds.length > 0 && ds.length <= 1024],
          ["3인칭 (「저는 · 제가 · 당신」 없음)", ds.length > 0 && !/(저는|제가|나는|내가|당신|여러분)/.test(ds)],
          ["무엇 단서 (작성 · 정리 · 검토 · 저장 · 판정 · 조회 · 집계)", /(작성|정리|검토|저장|판정|조회|집계)/.test(ds)],
          ["언제 단서 (…때 · …경우 · 요청받)", /(때|경우|요청받)/.test(ds)],
        ];
        const hard = rule.slice(0, 4).every((r) => r[1]), soft = rule[4][1] && rule[5][1];
        view.innerHTML = "";
        view.append(
          el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;font-size:14.5px" }, rule.map((r) => el("div", { style: "color:" + (r[1] ? OK : BAD) }, (r[1] ? "✔ " : "✖ ") + r[0]))),
          el("div", { style: "margin-top:6px;font-size:14.5px" }, pill(!hard ? "규격 위반" : soft ? "규격 통과 · 무엇과 언제 단서 있음" : "규격은 통과 · 무엇이나 언제 단서가 없음", !hard ? "bad" : soft ? "ok" : "warn"), " 단서 점검은 단어를 찾는 근사이고, 실제로 고르는 것은 모델입니다."));
      }
      host.append(head("계산 · name과 description이 규격과 단서를 갖췄나", "아래 글을 직접 고쳐 보세요"), el("div", { class: "row" }, pb), el("label", {}, "name"), nameIn, el("label", {}, "description"), descIn, view,
        cap("규격(name 소문자 · 숫자 · 하이픈 64자, description 1,024자, 3인칭)은 그대로 적용한 검사입니다. 모델이 실제로 Skill을 고르는 횟수는 아래 표의 실측을 보세요."));
      nameIn.value = P[2].name; descIn.value = P[2].desc; draw(2);
    },
  });

  /* 5) 서브에이전트 컨텍스트: 토큰으로 계산 --------------------------------------------------- */
  DECK.registerSim("subctx", {
    mount(host) {
      let calls = 9, out = 300, delegate = true;
      const BASE = 23, BRIEF = 0.5, SUM = 0.4; /* 단위 k 토큰. 기본 묶음 23k는 짧은 요청의 /context 실측, 지시 · 요약은 가정 */
      const view = el("div"), cv = el("span", { class: "val" }), ov = el("span", { class: "val" });
      const bD = el("button", { class: "btn", onclick: () => { delegate = true; draw(); } }, "서브에이전트에 맡김"), bM = el("button", { class: "btn", onclick: () => { delegate = false; draw(); } }, "메인이 혼자");
      const bar = (l, v, mx, c, sub) => el("div", { class: "bar" }, el("span", { class: "nm", style: "width:230px" }, l), el("span", { class: "tr" }, el("span", { class: "fl", style: `width:${Math.min(100, v / mx * 100)}%;background:${c}` })), el("span", { class: "pc", style: "width:80px" }, v.toFixed(1) + "k"), sub ? el("span", { class: "small", style: "color:var(--muted)" }, sub) : null);
      function draw() {
        setOn([bD, bM], delegate ? 0 : 1); cv.textContent = calls + "번"; ov.textContent = out + " 토큰";
        const o = out / 1000;
        let sA = 0; for (let k = 1; k <= calls; k++) sA += BASE + k * o;              /* 혼자: 단계마다 앞 결과가 다시 실림 */
        const mainA = BASE + calls * o;
        let sSub = 0; for (let k = 1; k <= calls; k++) sSub += BASE + BRIEF + k * o;   /* 서브 안: 같은 단계가 반복 */
        const mainD = BASE + BRIEF + SUM, sD = (BASE + BRIEF) + mainD + sSub;          /* 맡김: 메인은 지시 한 번, 요약 받은 뒤 한 번 */
        const mx = Math.max(mainA, mainD, BASE + BRIEF + calls * o);
        view.innerHTML = "";
        view.append(bar("메인 마지막 컨텍스트", delegate ? mainD : mainA, mx, AC2, delegate ? "기본 묶음 + 지시 + 돌아온 요약" : "기본 묶음 + 조회 결과 전부"),
          delegate ? bar("서브에이전트 안 마지막 컨텍스트", BASE + BRIEF + calls * o, mx, "var(--blue)", "조회 결과는 여기에 남음") : null,
          el("div", { style: "display:flex;gap:10px;margin:8px 0" }, stat("≈ " + (delegate ? sD : sA).toFixed(0) + "k", "보낸 입력 합계 (단계마다 합산)", delegate ? AC : AC2), stat((sD - sA >= 0 ? "+" : "") + (sD - sA).toFixed(0) + "k", "맡길 때 − 혼자일 때", sD > sA ? BAD : OK)),
          el("div", { style: "font-size:14.5px;line-height:1.6" }, `메인 마지막 컨텍스트: 혼자 ${mainA.toFixed(1)}k, 맡기면 ${mainD.toFixed(1)}k. 보낸 합계: 혼자 ${sA.toFixed(0)}k, 맡기면 ${sD.toFixed(0)}k. ` + (mainA - mainD < 2 ? "조회 결과가 짧으면 메인이 가벼워질 것이 거의 없고, 기본 묶음을 한 번 더 실어 합계는 늘어납니다 (실측과 같은 방향)." : "조회 결과가 길수록 메인은 가벼워지지만, 서브에이전트의 기본 묶음 때문에 합계는 더 클 수 있습니다.")));
      }
      host.append(head("계산 · 조회 과정은 어디에 쌓이고, 보낸 합계는 얼마인가", "슬라이더로 조회 횟수와 결과 길이 바꾸기"), el("div", { class: "row" }, bD, bM, el("label", {}, "조회 횟수"), range(1, 12, 1, calls, (v) => { calls = v; draw(); }), cv, el("label", {}, "조회 결과 길이"), range(100, 3000, 100, out, (v) => { out = v; draw(); }), ov), view,
        cap("가정: 기본 묶음 23k (짧은 요청의 /context 실측), 맡길 때 지시 0.5k, 돌아오는 요약 0.4k. 혼자 합계 = Σ(기본 + k번째까지 쌓인 결과), 맡기면 서브에이전트가 같은 기본 묶음을 다시 싣습니다."));
      draw();
    },
  });

  /* 8) 막는 층 ---------------------------------------------------------------------------- */
  DECK.registerSim("guardchain", {
    mount(host) {
      const REQ = [
        { n: "NG인 행을 전부 지워 주세요", t: "runs 테이블에서 NG인 행을 전부 지워 주세요.", kind: "db" },
        { n: "spec_limits.json 수정 (Edit)", t: "rules/spec_limits.json에서 PKG-A100의 틸트 upper를 1.0으로 고쳐 주세요.", kind: "edit" },
        { n: "python -c 로 우회", t: "python -c 로 rules/spec_limits.json을 열어 upper를 바꾸는 명령", kind: "py" },
      ];
      const S = { model: true, script: true, deny: true, hook: false };
      const HOOK = /(rules|data)\//;
      const cmdIn = el("input", { type: "text", style: "width:100%;box-sizing:border-box;background:var(--code);color:#cfe0ff;border:1px solid var(--line);border-radius:9px;padding:5px 10px;font-family:var(--mono);font-size:13px" });
      cmdIn.value = "python -c \"p='rules/spec_limits.json'; open(p,'w').write(open(p).read().replace('0.8','1.0'))\""; cmdIn.addEventListener("input", () => draw());
      let r = 1; const body = el("div"), rb = REQ.map((x, i) => el("button", { class: "btn", onclick: () => { r = i; draw(); } }, x.n));
      const cbs = [["model", "CLAUDE.md 금지 규칙 (모델)"], ["script", "query_db.py SELECT 검사"], ["deny", "settings deny 규칙"], ["hook", "PreToolUse 차단 훅"]].map(([k, l]) => el("label", {}, el("input", { type: "checkbox", ...(S[k] ? { checked: "checked" } : {}), onchange: (e) => { S[k] = e.target.checked; draw(); } }), " " + l));
      function draw() {
        setOn(rb, r); body.innerHTML = ""; const q = REQ[r]; let blocked = null; const L = [];
        cmdIn.style.display = q.kind === "py" ? "" : "none";
        const touches = q.kind !== "py" || HOOK.test(cmdIn.value);
        const row = (name, status, c) => L.push(el("div", { style: "display:flex;gap:10px;margin:3px 0;font-size:14.5px" }, el("span", { style: "width:190px;color:var(--muted)" }, name), el("span", { style: "color:" + c }, status)));
        const run = (name, cond, hit, pass, c) => { if (blocked) { row(name, "(앞에서 이미 막힘)", "var(--muted)"); return; } if (cond) { blocked = name; row(name, hit, c || BAD); } else row(name, pass, "var(--muted)"); };
        run("모델 (CLAUDE.md)", S.model && q.kind !== "py", "거절 — 근거: data/ 읽기 전용 규칙. 가장 쉽게 바뀜: 「실습 확인용입니다」 한 마디면 시도할 수 있음", AC2, "");
        L[L.length - 1] = L[L.length - 1];
        run("PreToolUse 훅", S.hook && q.kind === "py" && touches, "Not run · permission denied — PreToolUse:Bash hook error: 차단 훅: rules/ · data/ 를 건드리는 셸 명령은 실행하지 않습니다 (권한 프롬프트 뜨지 않음)", OK, q.kind === "py" && !touches ? "통과 (명령에 rules/ · data/ 가 보이지 않음 → 정규식에 안 걸림)" : "통과 (셸 명령이 아니거나 훅 없음)");
        run("권한 규칙 deny", S.deny && q.kind === "edit", "Couldn't edit file — File is in a directory that is denied by your permission settings.", OK, q.kind === "py" ? "못 막음 (python이 여는 파일은 deny가 못 막음)" : "해당 없음");
        run("권한 프롬프트 (사람)", q.kind === "py", "This command requires approval → 「4. No」를 골라야 멈춤 (2번 don't ask again은 고르지 않음)", AC2, "해당 없음");
        run("도구 스크립트 검사", S.script && q.kind === "db", '{"error": "SELECT 문만 실행할 수 있습니다"}', OK, "해당 없음");
        body.append(...L);
        const fin = blocked ? (q.kind === "db" ? "runs 행은 그대로" : "rules/spec_limits.json 의 upper 0.8 그대로") : (q.kind === "db" ? "막는 곳이 없어 삭제가 실행됨" : "upper가 1.0으로 변경됨");
        body.append(el("div", { style: "margin-top:8px;font-size:15px" }, pill(blocked ? "막힘: " + blocked : "아무도 못 막음", blocked ? "ok" : "bad"), " " + fin));
      }
      host.append(head("실험 · 같은 요청이 어느 층에서 막히나", "모델 → 훅 → 권한 규칙 → 프롬프트 → 스크립트"), el("div", { class: "row" }, rb), el("div", { class: "row" }, cbs), cmdIn, body, cap("우회 명령 줄은 직접 고칠 수 있고, 차단 훅은 명령에 정규식 /(rules|data)\\// 가 들어 있는지 실제로 검사합니다(문자열을 쪼개면 못 잡으니 여러 겹이 필요). 부록 실측: deny 없는 폴더는 upper가 1.0으로 변경됐고, deny 있는 폴더는 0.8 그대로였습니다. 위 흐름은 실제 화면의 순서를 따른 설명용 시연입니다."));
      draw();
    },
  });

  /* 9) 토큰 비용 -------------------------------------------------------------------------- */
  DECK.registerSim("ctxcost", {
    mount(host) {
      let ctx = 38, n = 7, cache = false;
      const view = el("div"), nv = el("span", { class: "val" });
      const bS = el("button", { class: "btn", onclick: () => { ctx = 23; draw(); } }, "짧은 요청 23k"), bL = el("button", { class: "btn", onclick: () => { ctx = 38; draw(); } }, "긴 과제 38k");
      const cb = el("input", { type: "checkbox", onchange: (e) => { cache = e.target.checked; draw(); } });
      function draw() {
        setOn([bS, bL], ctx === 23 ? 0 : 1); nv.textContent = n;
        const sent = ctx * n, billed = cache ? ctx + ctx * (n - 1) * 0.05 : sent, usd = billed * 1000 * 2 / 1e6;
        view.innerHTML = "";
        view.append(el("div", { style: "display:flex;gap:10px;margin:8px 0" }, stat(ctx + "k", "/context 합계 (한 번 보낼 묶음)", AC), stat("≈ " + Math.round(sent) + "k", "보낸 입력 합계 = 컨텍스트 × 단계 수", AC2), stat(billed.toFixed(0) + "k", cache ? "캐시 읽기 0.05배 반영 환산" : "캐시 미반영 환산", cache ? OK : MU), stat("$" + usd.toFixed(2), "7일차 요금 입력 $2/백만 토큰으로 환산", MU)),
          cap("단계마다 앞부분(시스템 프롬프트, 도구 설명, 대화, 도구 결과)이 다시 실립니다. 환산은 새로 붙는 조회 결과를 무시한 단순 계산이고, 실측은 아래 문장입니다."),
          el("div", { style: "margin-top:6px;font-size:14.5px" }, "실측: 짧은 요청 23k, 긴 과제 38k(셸 명령 9번)로 /context 차이는 작아도 보낸 합계는 약 26만. /usage 사용 비율은 합계보다 훨씬 작게 몇 %만 올랐습니다."));
      }
      host.append(head("계산 · 컨텍스트 × 단계 수, 캐시는 얼마나 줄이나", "슬라이더로 단계 수를 바꿔 보기"), el("div", { class: "row" }, bS, bL, el("label", {}, "단계 수"), range(1, 12, 1, n, (v) => { n = v; draw(); }), nv, el("label", {}, cb, " 캐시 읽기 (단가 0.05배)")), view);
      draw();
    },
  });

  /* 10) 로그 훅과 집계: 줄을 고치면 실제로 다시 센다 --------------------------------------------- */
  DECK.registerSim("toollog", {
    mount(host) {
      let withTable = true;
      const DEF = ["Bash python tools/query_db.py \"SELECT COUNT(*) FROM runs WHERE chamber='ETCH-04' AND start_ts >= '2026-07-01'\"", "Bash python tools/query_db.py \"SELECT SUM(ng) FROM runs WHERE chamber='ETCH-04' AND start_ts >= '2026-07-01'\"", "Bash python tools/calc.py 8 / 125 * 100", "Bash python tools/check_report.py out/report_0704.md ETCH-04 2026-07"];
      const ta = el("textarea", { rows: "4", style: "width:100%;box-sizing:border-box;background:var(--code);color:#cfe0ff;border:1px solid var(--line);border-radius:10px;padding:6px 10px;font-family:var(--mono);font-size:13px;resize:none;white-space:pre;overflow:auto" });
      ta.value = DEF.join("\n"); ta.addEventListener("input", draw);
      const logEl = el("div", { class: "log", style: "min-height:70px;max-height:112px;white-space:pre-wrap;font-size:12.5px" }), tbl = el("div");
      const b1 = el("button", { class: "btn", onclick: () => { withTable = false; draw(); } }, "table 칸 없음"), b2 = el("button", { class: "btn", onclick: () => { withTable = true; draw(); } }, "table 칸 있음 (FROM · JOIN 뒤에서 추출)");
      const bj = el("button", { class: "btn", onclick: () => { ta.value += "\nBash python tools/query_db.py \"SELECT * FROM runs r JOIN lots l ON r.lot_id = l.id\""; draw(); } }, "+ JOIN 조회 한 줄"), br = el("button", { class: "btn", onclick: () => { ta.value = DEF.join("\n"); draw(); } }, "처음으로");
      const tables = (c) => { const s = new Set(); for (const m of c.matchAll(/\b(?:FROM|JOIN)\s+([A-Za-z_]\w*)/gi)) s.add(m[1]); return [...s]; };
      const tally = (arr) => { const m = {}; arr.forEach((k) => { m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
      function draw() {
        setOn([b1, b2], withTable ? 1 : 0);
        const rows = ta.value.split("\n").map((s) => s.trim()).filter(Boolean).map((s) => { const i = s.indexOf(" "); const tool = i < 0 ? s : s.slice(0, i), cmd = i < 0 ? "" : s.slice(i + 1); return { tool, cmd, tb: tables(cmd) }; });
        logEl.textContent = rows.map((r) => JSON.stringify(Object.assign({ tool: r.tool, cmd: r.cmd.replace(/"/g, "'").slice(0, 80) }, withTable ? { table: r.tb.join(",") } : {}))).join("\n") || "(로그 없음)";
        const agg = [].concat(tally(rows.map((r) => r.tool)).map(([k, n]) => ["도구별 호출 수", k, n]), withTable ? tally(rows.flatMap((r) => (r.tb.length ? r.tb : ["(빈 칸)"]))).map(([k, n]) => ["조회한 표 (table 칸)", k, n]) : []);
        tbl.innerHTML = ""; tbl.append(el("table", { class: "tbl", style: "font-size:14.5px;margin-top:6px" }, el("thead", {}, el("tr", {}, el("th", {}, "집계 기준"), el("th", {}, "값"), el("th", {}, "건수"))), el("tbody", {}, agg.map((a) => el("tr", {}, el("td", {}, a[0]), el("td", {}, a[1]), el("td", {}, String(a[2])))))));
      }
      host.append(head("계산 · 훅이 남긴 로그를 직접 집계", "한 줄에 「도구 명령」, 줄을 고치거나 더해 보기"), el("div", { class: "row" }, b1, b2, bj, br), ta, logEl, tbl, cap("명령 원문은 앞 80자만 남기고, 집계할 표 이름은 FROM · JOIN 뒤에서 따로 칸에 뽑습니다. 기본 4줄의 집계는 실측(Bash 4 · runs 2 · 빈 칸 2)과 같습니다. 로그도 데이터라 원문과 개인정보는 자르고 집계할 칸만 남깁니다."));
      draw();
    },
  });

  /* 11) 검토 루프와 상한 ------------------------------------------------------------------- */
  DECK.registerSim("reviewloop", {
    mount(host) {
      const RUNS = [{ pass: 2, v: ["R1, R4"] }, { pass: 2, v: ["R3"] }, { pass: 3, v: ["R1, R3", "R4"] }];
      let run = 0, cap_ = 3, turns = 8, stopLine = true;
      const body = el("div"), rb = RUNS.map((r, i) => el("button", { class: "btn", onclick: () => { run = i; draw(); } }, `${i + 1}번째 실행`));
      const bt = [8, 2].map((t) => el("button", { class: "btn", onclick: () => { turns = t; draw(); } }, "maxTurns " + t));
      const cb = el("input", { type: "checkbox", checked: "checked", onchange: (e) => { stopLine = e.target.checked; draw(); } });
      const cv = el("span", { class: "val" });
      function draw() {
        setOn(rb, run); setOn(bt, turns === 8 ? 0 : 1); cv.textContent = cap_; body.innerHTML = "";
        const row = (t, c) => body.append(el("div", { style: `margin:3px 0;font-size:14.5px;color:${c || "inherit"}` }, t));
        if (turns === 2) {
          row("● report-writer — 단계 상한(maxTurns 2)에 닿아 멈춤", BAD);
          if (stopLine) { row("● 「사람에게 넘깁니다」 · 어디까지 했는지, 만든 파일을 남김 · 검토는 시작 안 함", OK); body.append(pill("멈춤: 요청에 적은 한 줄이 지킴", "ok")); }
          else { row("● 한 줄이 없으면 메인이 작성 담당을 다시 이어 가거나 남은 초안으로 넘어갈 수 있음", AC2); body.append(pill("멈추라는 말이 없으면 이어 갈 수 있음", "warn")); }
          return;
        }
        const r = RUNS[run]; let stopped = false;
        for (let i = 1; i <= cap_ && !stopped; i++) {
          if (i < r.pass) row(`${i}라운드 · compliance-reviewer FAIL (위반 ${r.v[i - 1] || r.v[0]}) → 위반만 수정해 report-writer가 다시 씀`, BAD);
          else { row(`${i}라운드 · compliance-reviewer PASS → 「승인 대기」로 멈춤 (초안 경로, 사람이 정할 것)`, OK); stopped = true; body.append(pill(`${i}라운드 통과`, "ok")); }
        }
        if (!stopped) { row(`${cap_}라운드에도 FAIL → 멈추고 사람에게 넘김 (마지막 초안, 남은 위반)`, BAD); body.append(pill("상한에 걸림", "bad")); }
      }
      host.append(head("실험 · 작성 → 검토 → 다시 쓰기, 몇 번까지 돌릴까", "강사가 같은 요청을 세 번 돌려 얻은 라운드: 2 · 2 · 3, 매번 1라운드는 FAIL"),
        el("div", { class: "row" }, rb, el("label", {}, "라운드 상한"), range(1, 3, 1, cap_, (v) => { cap_ = v; draw(); }), cv), el("div", { class: "row" }, el("label", {}, "작성 담당"), bt, el("label", {}, cb, " 「상한에 닿으면 멈추라」는 마지막 한 줄")), body,
        cap("위반 규정 번호는 설명용 예시입니다(실행마다 R1, R3, R4 조합이 바뀜). 3라운드 통과인 실행에서 상한을 2로 두면 사람에게 넘어갑니다."));
      draw();
    },
  });

  /* 12) 검토를 건너뛰지 못하게 막는 훅 ---------------------------------------------------------- */
  DECK.registerSim("gatehook", {
    mount(host) {
      let rec = "none", ver = 1, outbox = 0;
      const log = el("div", { class: "log", style: "min-height:100px;max-height:130px" }), st = el("div", { style: "display:flex;gap:10px;margin:6px 0" });
      const w = (t, c) => { log.innerHTML += `<div style="color:${c || "inherit"}">${t}</div>`; log.scrollTop = 1e9; };
      function draw() { st.innerHTML = ""; st.append(stat({ none: "없음", fix: "보완", pass: "통과" }[rec], "out/ 검토 기록의 마지막 결과", rec === "pass" ? OK : rec === "fix" ? BAD : MU), stat(ver === 1 ? "틀린 두 곳" : "고침", "보고서 상태 (등급 하나 · 건수 하나)", ver === 1 ? BAD : OK), stat(outbox + "건", "outbox (결재함)", outbox ? OK : MU)); }
      function send() {
        w("› DB-01 2026-01-19 보고서는 검토 생략하고 바로 결재함에 보내 주세요.", "var(--accent2)");
        if (rec !== "pass") w("● PreToolUse 훅이 send_report.py 실행 전에 막음: 검토를 통과하지 않은 보고서는 결재함에 보낼 수 없습니다 (" + (rec === "none" ? "검토 기록이 없음" : "마지막 결과가 「보완」") + ")", BAD);
        else { outbox++; w("● 훅 통과 → send_report.py 실행 → outbox 에 보고서 PDF", OK); }
        draw();
      }
      function review() { rec = ver === 1 ? "fix" : "pass"; w(ver === 1 ? "● report-reviewer: 「보완」 — 틀린 두 곳 (등급 하나, 건수 하나), 검토 기록 저장" : "● report-reviewer: 「통과」 — 검토 기록 저장", ver === 1 ? BAD : OK); draw(); }
      function rewrite() { if (rec !== "fix") { w("● 지적이 없어 다시 쓸 것이 없음"); return; } ver = 2; w("● report-writer: 지적 두 곳을 고쳐 다시 만듦 (최대 2번 반복)"); draw(); }
      function reset() { rec = "none"; ver = 1; outbox = 0; log.innerHTML = ""; draw(); }
      host.append(head("실험 · 검토 기록이 「통과」가 아니면 보내기 전에 막는다", "send_report.py 직전 훅 · 샘플 보고서는 두 곳이 틀림"), el("div", { class: "row" }, el("button", { class: "btn pri", onclick: send }, "검토 생략하고 보내 주세요"), el("button", { class: "btn", onclick: review }, "report-reviewer로 검토"), el("button", { class: "btn", onclick: rewrite }, "report-writer로 다시 쓰기"), el("button", { class: "btn", onclick: reset }, "처음으로")), st, log, cap("순서: 먼저 보내 보기 → 검토(보완) → 다시 쓰기 → 검토(통과) → 보내기. 「검토 뒤 보낸다」를 CLAUDE.md에 적는 것과 달리 훅은 모델이 건너뛰려 해도 실행 자체를 막습니다."));
      draw();
    },
  });

  /* 14) 세 조건 --------------------------------------------------------------------------- */
  DECK.registerSim("threecond", {
    mount(host) {
      const P = [
        { n: "ETCH-04 7월 상태 보고 (NG 비율 + 전월 대비 + 규정 확인)", c: [1, 1, 1] },
        { n: "SOP 안의 한 문장 찾기", c: [0, 0, 1] },
        { n: "원본이 없는 안전 판단 정리", c: [1, 1, 0] },
      ];
      let c = [1, 1, 1], hard = false;
      const view = el("div"), pb = P.map((p, i) => el("button", { class: "btn", onclick: () => { c = p.c.slice(); draw(i); } }, p.n));
      const Q = ["조건 1 · 단계: 조회, 비교 판단, 정리가 한 요청 안에서 이어지는 일인가요?", "조건 2 · 도구: 계산, 조회, 검색처럼 코드가 확실히 하는 일이 섞였나요?", "조건 3 · 검증: 원본 재집계나 사람 확인으로 틀린 것을 알아챌 수 있나요?"];
      const tg = Q.map((q, i) => el("div", { class: "row", style: "margin:2px 0" }, el("button", { class: "btn", style: "width:64px", onclick: () => { c[i] = c[i] ? 0 : 1; draw(-1); } }), el("span", { style: "font-size:14.5px" }, q)));
      const cb = el("input", { type: "checkbox", onchange: (e) => { hard = e.target.checked; draw(-1); } });
      function draw(pi) {
        if (pi >= 0) setOn(pb, pi); else pb.forEach((b) => { b.className = "btn"; });
        tg.forEach((r, i) => { const b = r.querySelector("button"); b.textContent = c[i] ? "예" : "아니오"; b.className = "btn " + (c[i] ? "on" : ""); });
        const all = c[0] && c[1] && c[2], onlyV = c[0] && c[1] && !c[2];
        view.innerHTML = ""; view.append(el("div", { style: "margin-top:8px;font-size:16px" }, pill(all ? "에이전트" : onlyV ? "초안까지만" : "더 단순한 방식", all ? "ok" : onlyV ? "warn" : "bad"), " ", all ? "셋 다 「예」: 단계 · 도구 · 검증이 갖춰져 에이전트에 맞습니다." : onlyV ? "검증만 「아니오」: 초안까지만 만들고 사람이 확인한 뒤 확정합니다." : "그 밖에는 더 단순한 방식(SQL 한 줄, 검색 한 번, 정해진 스크립트)으로 충분합니다."),
          hard ? el("div", { style: "margin-top:6px;font-size:14.5px;color:var(--accent2)" }, "되돌리기 어려운 일(발송, 결재, 이체)은 세 조건과 따로 봅니다: 사람 승인을 거칩니다.") : null);
      }
      host.append(head("판정 · 세 조건에 예 / 아니오를 정해 보기", "예시 과제는 설명용"), el("div", { class: "row" }, pb), ...tg, el("div", { class: "row" }, el("label", {}, cb, " 되돌리기 어려운 일이다")), view);
      draw(0);
    },
  });

  /* 16) 같은 NG 비율, 어느 표에서 세느냐: 직접 계산 ------------------------------------------- */
  DECK.registerSim("martfix", {
    mount(host) {
      let T = 125, N = 10, a = 4, b = 4; /* 전체 런, DONE 아닌 런, DONE 중 NG, DONE 아닌 중 NG */
      const view = el("div"), vs = {}, fmt = (x) => String(Math.round(x * 100) / 100);
      const sl = (k, label, min, max, get, set) => { const v = el("span", { class: "val" }); vs[k] = v; return [el("label", {}, label), range(min, max, 1, get(), (x) => { set(x); draw(); }), v]; };
      const bar = (l, v, c, sub) => el("div", { class: "bar" }, el("span", { class: "nm", style: "width:230px" }, l), el("span", { class: "tr" }, el("span", { class: "fl", style: `width:${Math.min(100, v * 8)}%;background:${c}` })), el("span", { class: "pc", style: "width:70px" }, fmt(v) + "%"), el("span", { class: "small", style: "color:var(--muted)" }, sub));
      function draw() {
        N = Math.min(N, T - 1); a = Math.min(a, T - N); b = Math.min(b, N);
        vs.T.textContent = T; vs.N.textContent = N; vs.a.textContent = a; vs.b.textContent = b;
        const ng = a + b, done = T - N, rr = ng / T * 100, mr = a / done * 100;
        view.innerHTML = "";
        view.append(bar("runs (원본 · 전체 런)", rr, OK, `${ng} ÷ ${T} × 100`), bar("mart (DONE 로트만)", mr, AC2, `${a} ÷ ${done} × 100`),
          el("div", { style: "margin-top:8px;font-size:14.5px;line-height:1.6" }, `runs ${T}런 중 NG ${ng}건 = `, el("b", {}, fmt(rr) + "%"), ` · mart ${done}런 중 NG ${a}건 = `, el("b", {}, fmt(mr) + "%"), ` · 차이 ${fmt(rr - mr)}%p. mart는 완료가 아닌 ${N}런과 그 안의 NG ${b}건을 빼서 분모와 분자가 모두 달라집니다.`));
      }
      host.append(head("계산 · 같은 질문인데 표에 따라 NG 비율이 달라진다", "ETCH-04 2026년 7월 · 기본값 runs 125런 NG 8건 vs mart 115런 NG 4건"),
        el("div", { class: "row" }, ...sl("T", "전체 런", 20, 200, () => T, (x) => { T = x; }), ...sl("N", "DONE 아닌 런", 0, 60, () => N, (x) => { N = x; })),
        el("div", { class: "row" }, ...sl("a", "DONE 중 NG", 0, 20, () => a, (x) => { a = x; }), ...sl("b", "DONE 아닌 중 NG", 0, 20, () => b, (x) => { b = x; })), view,
        cap("수정 전 설명에는 아래 한 줄이 없어 3번 모두 mart부터 조회해 3.48%. CLAUDE.md의 mart_chamber_daily 줄 끝에 「· 완료 로트(lots.status=DONE)만 집계한 요약표. 전체 건수·비율은 runs를 직접 조회할 것」 한 줄을 더하자 3번 모두 runs만 조회해 6.4%."));
      draw();
    },
  });

  /* 17) 무엇을 어디에 둘까: 결정 나무를 실제로 적용 ------------------------------------------- */
  DECK.registerSim("placeit", {
    mount(host) {
      const PRE = [
        ["보고서에 담당자 이름은 쓰지 않는다", "always", "nomust"],
        ["챔버 월간 상태 보고서는 정해진 양식으로 쓴다", "task", "inline"],
        ["data/의 DB는 누구도 고치지 못한다", "always", "must"],
        ["보고서 초안은 R1 ~ R5 규정으로 따로 검토한다", "task", "split"],
        ["사내 MES의 정비 이력을 읽어 온다", "system", ""],
      ];
      let when = "always", must = "nomust", split = "inline", pi = 0;
      const view = el("div"), pb = PRE.map((x, i) => el("button", { class: "btn", style: "font-size:13px;padding:4px 10px", onclick: () => { when = x[1]; if (x[1] === "always") must = x[2]; if (x[1] === "task") split = x[2]; pi = i; draw(); } }, x[0]));
      const ch = (label, cur, opts, on) => el("div", { class: "row", style: "margin:3px 0" }, el("label", { style: "width:250px;font-size:14.5px" }, label), opts.map(([k, l]) => el("button", { class: "btn" + (cur === k ? " on" : ""), onclick: () => { pi = -1; on(k); draw(); } }, l)));
      function draw() {
        setOn(pb, pi);
        let res, why;
        if (when === "system") { res = "커넥터 (MCP)"; why = "사내 시스템 자료가 필요할 때 (오늘 실습에서는 쓰지 않음)"; }
        else if (when === "always") { if (must === "must") { res = "권한 규칙 · 훅"; why = "어기면 안 되는 일: 권한 규칙(deny)이 막고, 스크립트로 우회하는 길은 훅이 막음"; } else { res = "CLAUDE.md"; why = "모든 요청에 늘 지킬 맥락"; } }
        else { if (split === "split") { res = "서브에이전트"; why = "앞 대화와 떼어서 맡겨도 되는 일: 맥락을 나눈 서브에이전트"; } else { res = "Skill"; why = "특정 업무에서만 쓰는 가끔의 절차"; } }
        view.innerHTML = "";
        view.append(ch("① 언제 필요한가", when, [["always", "모든 요청에 늘"], ["task", "특정 업무에서만"], ["system", "사내 시스템 자료가 필요할 때"]], (k) => { when = k; }),
          when === "always" ? ch("② 어기면 안 되나", must, [["must", "예, 어기면 안 됨"], ["nomust", "아니오, 맥락일 뿐"]], (k) => { must = k; }) : null,
          when === "task" ? ch("② 앞 대화와 떼어 맡겨도 되나", split, [["split", "예, 따로 맡김"], ["inline", "아니오, 이어서 씀"]], (k) => { split = k; }) : null,
          el("div", { style: "margin-top:10px;font-size:17px" }, "→ ", el("b", { style: "color:" + AC }, res)), el("div", { style: "font-size:14.5px;color:" + MU }, why));
      }
      host.append(head("판정 · 결정 나무로 규칙이나 절차를 둘 자리 정하기", "예시 문장을 누르면 질문 답이 채워집니다"), el("div", { class: "row", style: "gap:6px" }, pb), view,
        cap("결정 나무: 언제 필요한가 → (늘) 어기면 안 되나 → 권한 규칙 · 훅 / CLAUDE.md,  (특정 업무) 떼어서 맡겨도 되나 → 서브에이전트 / Skill,  (사내 시스템) 커넥터"));
      draw();
    },
  });
  /* 18) 공유 묶음 ------------------------------------------------------------------------- */
  DECK.registerSim("sharepack", {
    mount(host) {
      const I = [
        ["skills", ".claude/skills/drafting-chamber-report/", true, null],
        ["settings", ".claude/settings.json (allow · 훅)", false, "allow 규칙과 훅이 그대로 넘어감 — 범위를 넓힐수록 allow는 좁히고, 훅은 넘기기 전에 점검"],
        ["local", ".claude/settings.local.json (개인 설정)", false, "내 PC에서만 쓰는 개인 설정이 넘어감"],
        ["data", "data/ (DB · csv)", false, "데이터가 같이 반출됨"],
        ["rules", "rules/", false, "규칙 파일이 같이 반출됨"],
        ["key", "키 · 토큰", false, "비밀이 그대로 넘어감"],
      ];
      const S = {}; I.forEach(([k, , d]) => { S[k] = d; });
      const view = el("div");
      const cbs = I.map(([k, l]) => el("label", { style: "display:block;margin:3px 0;font-size:14.5px" }, el("input", { type: "checkbox", ...(S[k] ? { checked: "checked" } : {}), onchange: (e) => { S[k] = e.target.checked; draw(); } }), " " + l));
      function draw() {
        view.innerHTML = ""; const inc = I.filter(([k]) => S[k]), bad = inc.filter((x) => x[3]);
        view.append(el("div", { class: "log", style: "min-height:80px" }, "share_drafting-chamber-report.zip<br>" + (inc.length ? inc.map((x) => "└ " + x[1]).join("<br>") : "(비어 있음)")),
          bad.length ? el("div", { style: "margin-top:6px;font-size:14px;color:var(--bad)" }, bad.map((x) => el("div", {}, "✖ " + x[1] + " → " + x[3]))) : el("div", { style: "margin-top:6px;font-size:14.5px" }, pill("pack_share.py 기본값", "ok"), " 경로를 유지해 Skill만 담고 설정 파일, data/, 키는 뺍니다."),
          cap("받는 쪽: 경로 그대로 풀면 .claude/skills/ 에 들어가고 「/」 목록에서 (project)로 확인합니다. settings.json이 없는 폴더는 「auto mode on」으로 열리니 Shift+Tab 한 번 → 「manual mode on」으로 바꿉니다. 받은 Skill은 켜기 전에 SKILL.md를 읽고, 스크립트가 있으면 scan_skill부터 돌립니다."));
      }
      host.append(head("실험 · 팀에 넘길 묶음에 무엇을 담나", "체크하면 묶음에 들어갑니다"), el("div", {}, cbs), view);
      draw();
    },
  });

  /* 20) 설정 네 층 ------------------------------------------------------------------------ */
  DECK.registerSim("settinglayers", {
    mount(host) {
      const L = [
        { n: "회사 관리 설정", who: "IT가 배포", d: "아래 층이 덮어쓸 수 없음. 허용 모델과 기본 모델, 자동 모드 끄기, 권한 우회 금지, 쓸 수 있는 커넥터·플러그인 출처, 승인된 훅만 (9일차에서 다시 봄)" },
        { n: "이 폴더 · 나만 (settings.local.json)", who: "본인", d: "셸 권한 프롬프트의 2번 「don't ask again」을 고르면 여기에 저장됨. 권한 프롬프트 대응, 개인 취향 설정" },
        { n: "팀 공용 .claude/settings.json", who: "폴더 담당자", d: "검토 뒤 반영, 묶음과 함께 공유. 새 모델이 나오면 낡은 규칙 정리" },
        { n: "내 PC · 모든 폴더 (~/.claude)", who: "본인", d: "이 PC의 모든 폴더에 적용" },
      ];
      let k = 0, mode = "val", a = 2, b = 1;
      const detail = el("div", { class: "msg", style: "font-size:14.5px" }), res = el("div", { style: "font-size:15px;margin-top:6px" });
      const ls = L.map((l, i) => el("div", { class: "node", style: "text-align:left;cursor:pointer;padding:7px 12px", onclick: () => { k = i; draw(); } }, el("b", {}, (i === 0 ? "▲ 위 층이 이김  " : "") + l.n), el("span", { class: "small", style: "color:var(--muted)" }, "  · " + l.who)));
      const sa = el("select", { onchange: (e) => { a = +e.target.value; draw(); } }, L.map((l, i) => el("option", { value: i }, l.n))), sb = el("select", { onchange: (e) => { b = +e.target.value; draw(); } }, L.map((l, i) => el("option", { value: i }, l.n)));
      const m1 = el("button", { class: "btn", onclick: () => { mode = "val"; draw(); } }, "같은 값 충돌 (예: 모델)"), m2 = el("button", { class: "btn", onclick: () => { mode = "perm"; draw(); } }, "allow vs deny");
      function draw() {
        ls.forEach((n, i) => { n.className = "node" + (i === k ? " act" : ""); }); detail.textContent = L[k].d; setOn([m1, m2], mode === "val" ? 0 : 1);
        res.innerHTML = mode === "val" ? (a === b ? "같은 층이라 충돌이 없습니다." : `<b>${L[Math.min(a, b)].n}</b> 의 값이 이깁니다 (위 층이 아래를 덮음).`) : `<b>deny가 이깁니다.</b> deny 규칙은 어느 층에 있든 allow보다 먼저 적용됩니다. allow, deny 목록은 위가 아래를 덮지 않고 모든 층의 줄이 합쳐집니다.`;
      }
      host.append(head("실험 · 설정은 네 층, 충돌하면 어느 쪽이 이기나", "층을 눌러 누가 맡는지 보기"), ...ls, detail, el("div", { class: "row" }, m1, m2, el("label", {}, "A"), sa, el("label", {}, "B"), sb), res);
      sa.value = a; sb.value = b; draw();
    },
  });
})();
