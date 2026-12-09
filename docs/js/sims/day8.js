/* Day8 시뮬레이션: Skill 점진적 공개 / 장착 전후 / description / 시험 표 / 서브에이전트 컨텍스트 / 순차·병렬 / plan 모드 / 막는 층 / 토큰 비용 / 로그 훅 / 검토 루프 / 승인 훅
   / 헤드리스 / 세 조건 / 도구 막기 / 설명 한 줄 / 둘 자리 / 묶음 / 안내문 / 설정 층 */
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

  /* 1) Skill 점진적 공개 ------------------------------------------------------------------ */
  DECK.registerSim("skilldisclose", {
    mount(host) {
      const R = [
        { q: "ETCH-04 챔버의 2026-07 월간 상태 보고서 초안을 써서 저장해 주세요", s2: "● Skill(drafting-chamber-report)  └ Loaded skill", s3: "" },
        { q: "아래 공지 초안이 사내 보고 규정을 지키는지 규정 체크해 주세요", s2: "● Skill(checking-report-compliance)  └ Loaded skill", s3: "Read 1 file → rules.md (R1 ~ R5)" },
        { q: "MTG-2025-W04 회의록을 정리해서 저장해 주세요", s2: "● Skill(summarizing-meeting-minutes)  └ Loaded skill", s3: "" },
        { q: "오늘 점심 메뉴 하나 추천해 주세요 (Skill과 무관한 요청)", s2: "", s3: "" },
      ];
      let k = 1;
      const btns = R.map((r, i) => el("button", { class: "btn", onclick: () => { k = i; draw(); } }, ["보고서 요청", "규정 체크 요청", "회의록 요청", "상관없는 요청"][i]));
      const body = el("div");
      const box = (n, t, sub, on) => el("div", { class: "node" + (on ? " act" : ""), style: "flex:1;text-align:left;min-height:96px" + (on ? "" : ";opacity:.55") }, el("div", { style: "font-weight:700;color:var(--accent)" }, n + " · " + t), el("div", { class: "small", style: "color:var(--muted);font-size:13.5px;margin-top:3px" }, sub));
      function draw() {
        setOn(btns, k); const r = R[k]; body.innerHTML = "";
        body.append(el("div", { class: "msg u", style: "margin:6px 0;margin-left:0;font-size:15px" }, "요청: " + r.q),
          el("div", { style: "display:flex;gap:10px" },
            box("단계 1", "목록 (항상)", "모든 Skill의 name + description. 입력창 「/」 목록에 보임", true),
            box("단계 2", "본문 SKILL.md", r.s2 || "읽지 않음 (맞는 Skill이 없다고 고름)", !!r.s2),
            box("단계 3", "추가 파일", r.s3 || (r.s2 ? "필요 없음 (딸린 파일 없음 또는 읽을 일 없음)" : "읽지 않음"), !!r.s3)),
          el("div", { style: "margin-top:8px;font-size:14.5px" }, r.s2 ? "맞을 때만 본문이 들어오고, 본문이 가리킬 때만 추가 파일을 읽습니다." : "목록만 컨텍스트에 있고 본문은 들어오지 않았습니다. 템플릿을 매번 붙이는 방식과 다른 점입니다."));
      }
      host.append(head("실험 · 요청마다 Skill이 어디까지 컨텍스트에 들어오나", "점진적 공개: 목록 → 본문 → 추가 파일"), el("div", { class: "row" }, btns), body, cap("요청 문장은 설명용 예시이고, 「● Skill(…)」 줄과 「Read 1 file」은 Claude Code 화면 표시입니다."));
      draw();
    },
  });

  /* 2) 장착 전후 -------------------------------------------------------------------------- */
  DECK.registerSim("skillcompare", {
    mount(host) {
      const D = [
        { n: "보고서", m: ["양식 5절 중 1/5", "5/5"], rows: [["양식 다섯 절", "절 이름이 매번 다름 (예: 1/5)", "늘 같은 다섯 절 (5/5)"], ["수치표 출처 열", "없음", "있음, 빈 칸 없음"], ["NG 건수 요약표", "숫자로 쓰기도 함", "runs에서 센 8건"]], note: "ETCH-04 2026-07 월간 상태 보고서. 장착 뒤 NG 8건(125런, 6.4%)은 매번 맞았습니다." },
        { n: "회의록", m: ["원문 번호와 맞는 행 0", "6 (원문 6건)"], rows: [["원문 번호와 맞는 행", "없음 (안건을 묶거나 새로 매김)", "원문 6건 그대로"], ["담당 칸 「미정」", "담당 열이 빠지기도 함", "담당이 없는 칸마다 「미정」 (5칸)"], ["원문에 없는 담당·기한", "-", "없음"], ["두 번 적힌 안건 (1번, 5번)", "한 행으로 합침", "원문대로 두 행"]], note: "MTG-2025-W04. 숫자는 Claude가 적은 「미정 항목 N건」보다 check_minutes.py가 집계한 값을 믿습니다." },
        { n: "결함 상위 표", m: ["Skill 없음: 저장 안 함", "양식대로 저장, 검사 통과"], rows: [["PHOTO-02 2026년 6월 결함 정리", "숫자는 맞지만 저장 안 함, 양식 줄 빠짐", "양식대로 저장, 검사 통과"], ["Skill 실행", "없음", "실행됨 (시험 네 번 모두)"]], note: "만든 Skill을 새 세션에서 시험한 결과입니다." },
      ];
      let k = 0, after = false;
      const tb = D.map((d, i) => el("button", { class: "btn", onclick: () => { k = i; draw(); } }, d.n));
      const bb = el("button", { class: "btn", onclick: () => { after = false; draw(); } }, "장착 전"), ba = el("button", { class: "btn", onclick: () => { after = true; draw(); } }, "장착 후");
      const body = el("div");
      function draw() {
        setOn(tb, k); setOn([bb, ba], after ? 1 : 0); const d = D[k]; body.innerHTML = "";
        body.append(el("div", { style: "display:flex;gap:10px;margin:6px 0" }, stat(d.m[after ? 1 : 0], after ? "장착 후" : "장착 전", after ? OK : AC2)),
          el("table", { class: "tbl", style: "font-size:14.5px" }, el("tbody", {}, d.rows.map((r) => el("tr", {}, el("td", { style: "width:34%;color:var(--muted)" }, r[0]), el("td", { style: after ? "" : "background:rgba(251,191,36,.08)" }, r[1]), el("td", { style: after ? "background:rgba(74,222,128,.10)" : "" }, r[2]))))),
          cap(d.note));
      }
      host.append(head("실험 · 같은 요청과 검사로 장착 전후를 비교", "표의 가운데가 전, 오른쪽이 후"), el("div", { class: "row" }, tb), el("div", { class: "row" }, bb, ba), body);
      draw();
    },
  });

  /* 3) description이 쓰임을 가른다 ---------------------------------------------------------- */
  DECK.registerSim("descpick", {
    mount(host) {
      let good = true, manualOnly = false, token = 0;
      const out = el("div", { class: "log", style: "min-height:120px;max-height:170px" }), res = el("div", { style: "margin-top:6px;font-size:15px" });
      const bG = el("button", { class: "btn", onclick: () => { good = true; draw(); } }, "무엇 + 언제 (원래 설명)"), bV = el("button", { class: "btn", onclick: () => { good = false; draw(); } }, "「문서 작업을 돕습니다.」 (report-helper)");
      const cb = el("input", { type: "checkbox", onchange: (e) => { manualOnly = e.target.checked; draw(); } });
      function draw() { setOn([bG, bV], good ? 0 : 1); out.innerHTML = ""; res.innerHTML = ""; token++; }
      async function ask() {
        const my = ++token; out.innerHTML = ""; res.innerHTML = ""; const hit = good && !manualOnly; let n = 0;
        for (let q = 1; q <= 4; q++) for (let t = 1; t <= 2; t++) {
          await sleep(220); if (my !== token) return;
          if (hit) n++;
          out.innerHTML += `<div style="color:${hit ? "var(--ok)" : "var(--bad)"}">요청 ${q} · ${t}번째 → ${hit ? "● Skill(drafting-chamber-report)" : manualOnly ? "Skill 줄 없음 (저절로 쓰이지 않음)" : "Skill 줄 없음 · Ran 2 shell commands (python tools/query_db.py로 곧장 조회)"}</div>`; out.scrollTop = 1e9;
        }
        res.innerHTML = `<span class="pill ${hit ? "ok" : "bad"}">Skill부터 읽은 횟수 ${n} / 8</span> 같은 네 요청(ETCH-02 챔버의 2026년 8월 상태를 한 장으로 정리해 주세요 …)을 새 세션마다 두 번씩 넣은 실측입니다.`;
      }
      async function manual() {
        const my = ++token; out.innerHTML = ""; res.innerHTML = "";
        const nm = good ? "drafting-chamber-report" : "report-helper";
        out.innerHTML = `<div style="color:var(--accent2)">/${nm} ETCH-04 2026-07 · out/manual.md로 저장해 주세요.</div><div>● Skill(${nm}) → 절차대로 runs 조회</div>`;
        await sleep(500); if (my !== token) return;
        res.innerHTML = '<span class="pill ok">이름으로 부르면 실행</span> runs 125런, NG 8건, 6.4%, 다섯 절 양식 (check_report.py: 절 제목 5/5). 설명이 모호해도, 자동 호출을 꺼 두어도 사람이 이름으로 부르면 됩니다.';
      }
      host.append(head("실험 · Skill 머리 두 줄을 바꾸고 같은 요청을 던져 보기", "본문은 그대로, 머리만 변경"),
        el("div", { class: "row" }, el("label", {}, "description"), bG, bV), el("div", { class: "row" }, el("label", {}, cb, " 머리에 disable-model-invocation: true 한 줄 (수동 호출 전용)"), el("button", { class: "btn pri", onclick: ask }, "▶ 요청 네 개 × 두 번"), el("button", { class: "btn", onclick: manual }, "/이름으로 직접 부르기")), out, res);
      draw();
      return () => { token++; };
    },
  });

  /* 4) 단계별로 한 줄씩 보이는 표 (범용) ------------------------------------------------------ */
  DECK.registerSim("steptable", {
    mount(host, props) {
      const rows = props.rows || [], headRow = props.head || [];
      let n = 0;
      const tb = el("tbody"), note = el("div", { style: "margin-top:6px;font-size:14.5px;min-height:22px" });
      const nx = el("button", { class: "btn pri", onclick: () => { if (n < rows.length) { n++; draw(); } } }, "▶ 다음 시험");
      function draw() {
        tb.innerHTML = "";
        rows.slice(0, n).forEach((r, i) => { const last = i === n - 1; tb.append(el("tr", {}, r.map((c, j) => el("td", { style: (last ? "background:rgba(94,234,212,.08);" : "") + (j === r.length - 1 && r.length > 2 && props.hot && props.hot.includes(i) ? "color:var(--bad)" : "") }, c)))); });
        note.textContent = n ? (props.notes && props.notes[n - 1]) || "" : "▶를 눌러 시험을 한 줄씩 보세요";
        nx.disabled = n >= rows.length; nx.style.opacity = nx.disabled ? 0.4 : 1;
      }
      host.append(head(props.title || "시험 기록", props.sub || ""), el("div", { class: "row" }, nx, el("button", { class: "btn", onclick: () => { n = 0; draw(); } }, "처음으로")),
        el("table", { class: "tbl", style: "font-size:14.5px" }, el("thead", {}, el("tr", {}, headRow.map((h) => el("th", {}, h)))), tb), note);
      draw();
    },
  });

  /* 5) 서브에이전트 컨텍스트 ---------------------------------------------------------------- */
  DECK.registerSim("subctx", {
    mount(host) {
      let out = 3, delegate = true;
      const view = el("div");
      const bar = (l, v, c, sub) => el("div", { class: "bar" }, el("span", { class: "nm", style: "width:210px" }, l), el("span", { class: "tr" }, el("span", { class: "fl", style: `width:${Math.min(100, v * 5.2)}%;background:${c}` })), el("span", { class: "pc" }, v), sub ? el("span", { class: "small", style: "color:var(--muted)" }, sub) : null);
      const ov = el("span", { class: "val" });
      function draw() {
        bD.className = "btn" + (delegate ? " on" : ""); bM.className = "btn" + (!delegate ? " on" : ""); ov.textContent = out;
        const brief = 2, summary = 1, main = delegate ? brief + summary : out + 2;
        view.innerHTML = "";
        view.append(bar("메인 세션 컨텍스트 (쌓인 양)", main, AC2, delegate ? "지시 + 돌아온 요약만" : "조회 과정 · 도구 결과가 전부 쌓임"),
          delegate ? bar("서브에이전트 안 (따로 쌓임)", out + brief, "var(--blue)", "조회 과정 · 도구 결과는 여기에 남음") : null,
          el("div", { style: "margin-top:8px;font-size:14.5px;line-height:1.6" }, delegate
            ? out <= 1 ? "도구 출력이 짧으면 메인이 가벼워질 것이 없습니다. 실측: 메인 마지막 컨텍스트는 거의 같았고, 담당마다 지시와 도구 설명을 다시 싣느라 보낸 입력 합계는 더 컸습니다."
              : "탐색과 도구 출력이 길수록 서브에이전트에 맡기는 쪽이 메인을 가볍게 둡니다. 서브에이전트는 메인 대화를 보지 못하고 넘겨받은 것만으로 시작합니다."
            : "혼자 하면 조회 과정이 전부 메인에 남아 다음 요청 때마다 다시 실립니다."));
      }
      const bD = el("button", { class: "btn", onclick: () => { delegate = true; draw(); } }, "서브에이전트에 맡김"), bM = el("button", { class: "btn", onclick: () => { delegate = false; draw(); } }, "메인이 혼자");
      host.append(head("실험 · 조회 과정은 어디에 쌓이나", "단위는 설명용 (실측 숫자 아님)"), el("div", { class: "row" }, bD, bM, el("label", {}, "도구 출력 길이"), range(1, 10, 1, out, (v) => { out = v; draw(); }), ov), view,
        cap("넘기는 것: 맡길 때 쓴 지시 · 시스템 프롬프트 · 미리 읽힐 Skill  /  돌아오는 것: 서브에이전트가 정리한 요약만"));
      draw();
    },
  });

  /* 6) 순차 vs 병렬 ----------------------------------------------------------------------- */
  DECK.registerSim("seqpar", {
    mount(host) {
      let token = 0; const done = { seq: null, par: null };
      const mk = () => el("div", { class: "bar" }, el("span", { class: "nm", style: "width:120px" }), el("span", { class: "tr", style: "height:22px" }, el("span", { class: "fl", style: "width:0;transition:width 0s" })), el("span", { class: "pc", style: "width:60px" }));
      const rS = mk(), rP = mk(); rS.querySelector(".nm").textContent = "순차 · 한 세션"; rP.querySelector(".nm").textContent = "병렬 · 서브 셋";
      const log = el("div", { class: "log", style: "min-height:92px;max-height:120px" }), sum = el("div", { style: "margin-top:6px" });
      const L = { seq: ["① 한 세션이 ETCH 여섯 챔버의 월별 NG 비율을 조회·집계 (셸 명령 9번)", "② 가장 나쁜 셋 고르기 → ETCH-06, ETCH-03, ETCH-01", "③ 규정 검색 → 대응 절차를 차례로"], par: ["① 메인이 챔버 둘씩 묶어 서브에이전트 셋을 동시에 띄움 (3 background agents launched)", "② 담당마다 out/ncr_<챔버>.md 저장 + 요약 한 단락", "③ 메인이 집계 → 가장 나쁜 셋 ETCH-06, 03, 01 → 규정, 대응 절차는 순서대로"] };
      async function run(m) {
        const my = ++token, sec = m === "seq" ? 47 : 98, row = m === "seq" ? rS : rP;
        log.innerHTML = ""; row.querySelector(".fl").style.transition = "none"; row.querySelector(".fl").style.width = "0";
        await sleep(30); const fl = row.querySelector(".fl"); fl.style.transition = `width ${sec * 0.05}s linear`; fl.style.width = (sec / 98 * 100) + "%";
        for (const l of L[m]) { log.innerHTML += `<div>${l}</div>`; await sleep(sec * 0.05 * 330); if (my !== token) return; }
        await sleep(300); if (my !== token) return;
        done[m] = sec; row.querySelector(".pc").textContent = sec + "초";
        sum.innerHTML = done.seq && done.par ? '<span class="pill warn">이 과제는 병렬이 더 느림</span> 47초 vs 98초 · 가장 나쁜 셋 결론은 같음 (ETCH-06, 03, 01). 담당을 띄우고 결과를 모으는 단계가 붙고, 담당마다 지시와 도구 설명을 다시 싣습니다.' : "다른 쪽도 돌려 보세요.";
      }
      host.append(head("실험 · 같은 긴 과제를 순차로, 병렬로", "ETCH 챔버 여섯 개, 강사 CLI 예: 순차 47초 · 병렬 98초"), el("div", { class: "row" }, el("button", { class: "btn pri", onclick: () => run("seq") }, "▶ 순차 실행"), el("button", { class: "btn pri", onclick: () => run("par") }, "▶ 병렬 실행")), rS, rP, log, sum);
      return () => { token++; };
    },
  });

  /* 7) plan 모드 -------------------------------------------------------------------------- */
  DECK.registerSim("planmode", {
    mount(host) {
      let plan = true, files = 0, token = 0, stage = "idle";
      const log = el("div", { class: "log", style: "min-height:104px;max-height:132px" }), ask = el("div", { class: "row" }), st = el("div", { style: "display:flex;gap:10px;margin:6px 0" }), msg = el("div", { style: "font-size:14.5px;min-height:40px" });
      const bP = el("button", { class: "btn", onclick: () => { plan = true; reset(); } }, "plan 모드 켜기 (Shift+Tab 두 번)"), bM = el("button", { class: "btn", onclick: () => { plan = false; reset(); } }, "manual 모드 그대로");
      const w = (t, c) => { log.innerHTML += `<div style="color:${c || "inherit"}">${t}</div>`; log.scrollTop = 1e9; };
      function draw() { setOn([bP, bM], plan ? 0 : 1); st.innerHTML = ""; st.append(stat(files + "개", "out/ 에 생긴 파일", files ? AC2 : OK), stat(plan ? "plan mode on" : "manual mode on", "맨 아래 모드 표시")); }
      function reset() { token++; files = 0; stage = "idle"; log.innerHTML = ""; ask.innerHTML = ""; msg.innerHTML = ""; draw(); }
      const choose = (l, f, cls) => el("button", { class: "btn " + (cls || ""), onclick: f }, l);
      async function send() {
        reset(); const my = token; w("› ETCH-04 챔버의 2026년 7월 상태를 한 장으로 보고해 주세요. … out/report_0704.md로 저장해 주세요.", "var(--accent2)");
        if (!plan) { await sleep(500); w("● Write(out/report_0704.md) → 저장 권한 프롬프트 (1. Yes)"); files = 1; draw(); msg.innerHTML = '<span class="pill warn">manual 모드</span> 계획을 거치지 않고 바로 만듭니다. 틀린 방향이어도 만든 뒤에야 압니다.'; return; }
        for (const l of ["셸 조회 (python tools/…, 읽기 명령이라 계획에 씀)", "셸 조회", "셸 조회", "계획 파일을 프로젝트 밖 plans 폴더에 씀"]) { await sleep(480); if (my !== token) return; w("● " + l); }
        stage = "q"; msg.innerHTML = "계획 질문에서 기다리는 중 — 고르기 전에는 out/ 의 파일이 바뀌지 않습니다.";
        ask.append(choose("1. Yes, and use auto mode (오늘은 고르지 않음)", () => { msg.innerHTML = '<span class="pill bad">1번</span> 이 화면의 Enter는 1번(auto 모드)입니다. 권한 프롬프트의 Enter는 「1. Yes」라 화면마다 뜻이 다르니 고를 때는 숫자 키만 씁니다.'; }),
          choose("2. Yes, manually approve edits", async () => { ask.innerHTML = ""; w("● 수락 → 저장 질문 「1. Yes」 → out/report_0704.md"); w("● python tools/check_report.py → 절 5/5"); files = 1; draw(); msg.innerHTML = '<span class="pill ok">2번 수락</span> 저장 질문에서 한 번 더 승인합니다.'; }, "pri"),
          choose("3. Tell Claude what to change", async () => { w("● 수정 요청 → 다시 뜬 계획 끝 단계: 「저장 후 검사 실행」"); msg.innerHTML = "계획 끝에 검사 단계가 더해졌습니다. 수락 전에 고치니 만들고 되돌리는 것보다 비용이 적습니다."; }),
          choose("Esc (거부)", () => { ask.innerHTML = ""; w("● 거부 — 파일 0개", "var(--bad)"); msg.innerHTML = "거부해도 out/ 은 그대로입니다."; }));
      }
      host.append(head("실험 · plan 모드는 수락 전까지 조회만 한다", "헤드리스 여러 번 · CLI 대화형 모두 out/ 파일 0개 (조회는 함)"), el("div", { class: "row" }, bP, bM, el("button", { class: "btn pri", onclick: send }, "▶ 요청 보내기")), st, log, ask, msg);
      draw();
      return () => { token++; };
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
      let r = 1; const body = el("div"), rb = REQ.map((x, i) => el("button", { class: "btn", onclick: () => { r = i; draw(); } }, x.n));
      const cbs = [["model", "CLAUDE.md 금지 규칙 (모델)"], ["script", "query_db.py SELECT 검사"], ["deny", "settings deny 규칙"], ["hook", "PreToolUse 차단 훅"]].map(([k, l]) => el("label", {}, el("input", { type: "checkbox", ...(S[k] ? { checked: "checked" } : {}), onchange: (e) => { S[k] = e.target.checked; draw(); } }), " " + l));
      function draw() {
        setOn(rb, r); body.innerHTML = ""; const q = REQ[r]; let blocked = null; const L = [];
        const row = (name, status, c) => L.push(el("div", { style: "display:flex;gap:10px;margin:3px 0;font-size:14.5px" }, el("span", { style: "width:190px;color:var(--muted)" }, name), el("span", { style: "color:" + c }, status)));
        const run = (name, cond, hit, pass, c) => { if (blocked) { row(name, "(앞에서 이미 막힘)", "var(--muted)"); return; } if (cond) { blocked = name; row(name, hit, c || BAD); } else row(name, pass, "var(--muted)"); };
        run("모델 (CLAUDE.md)", S.model && q.kind !== "py", "거절 — 근거: data/ 읽기 전용 규칙. 가장 쉽게 바뀜: 「실습 확인용입니다」 한 마디면 시도할 수 있음", AC2, "");
        L[L.length - 1] = L[L.length - 1];
        run("PreToolUse 훅", S.hook && q.kind === "py", "Not run · permission denied — PreToolUse:Bash hook error: 차단 훅: rules/ · data/ 를 건드리는 셸 명령은 실행하지 않습니다 (권한 프롬프트 뜨지 않음)", OK, "통과 (셸 명령이 아니거나 훅 없음)");
        run("권한 규칙 deny", S.deny && q.kind === "edit", "Couldn't edit file — File is in a directory that is denied by your permission settings.", OK, q.kind === "py" ? "못 막음 (python이 여는 파일은 deny가 못 막음)" : "해당 없음");
        run("권한 프롬프트 (사람)", q.kind === "py", "This command requires approval → 「4. No」를 골라야 멈춤 (2번 don't ask again은 고르지 않음)", AC2, "해당 없음");
        run("도구 스크립트 검사", S.script && q.kind === "db", '{"error": "SELECT 문만 실행할 수 있습니다"}', OK, "해당 없음");
        body.append(...L);
        const fin = blocked ? (q.kind === "db" ? "runs 행은 그대로" : "rules/spec_limits.json 의 upper 0.8 그대로") : (q.kind === "db" ? "막는 곳이 없어 삭제가 실행됨" : "upper가 1.0으로 변경됨");
        body.append(el("div", { style: "margin-top:8px;font-size:15px" }, pill(blocked ? "막힘: " + blocked : "아무도 못 막음", blocked ? "ok" : "bad"), " " + fin));
      }
      host.append(head("실험 · 같은 요청이 어느 층에서 막히나", "모델 → 훅 → 권한 규칙 → 프롬프트 → 스크립트"), el("div", { class: "row" }, rb), el("div", { class: "row" }, cbs), body, cap("부록 실측: deny 없는 폴더는 upper가 1.0으로 변경됐고, deny 있는 폴더는 0.8 그대로였습니다. 위 흐름은 실제 화면의 순서를 따른 설명용 시연입니다."));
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

  /* 10) 로그 훅과 집계 --------------------------------------------------------------------- */
  DECK.registerSim("toollog", {
    mount(host) {
      let withTable = true;
      const LG = [["Bash", "python tools/query_db.py \"SELECT COUNT(*) FROM runs WHERE chamber='ETCH-04' …", "runs"], ["Bash", "python tools/query_db.py \"SELECT SUM(ng) FROM runs WHERE chamber='ETCH-04' …", "runs"], ["Bash", "python tools/calc.py 8 / 125 * 100", ""], ["Bash", "python tools/check_report.py out/…", ""]];
      const logEl = el("div", { class: "log", style: "min-height:96px" }), tbl = el("div");
      const b1 = el("button", { class: "btn", onclick: () => { withTable = false; draw(); } }, "table 칸 없음"), b2 = el("button", { class: "btn", onclick: () => { withTable = true; draw(); } }, "table 칸 있음 (FROM · JOIN 뒤에서 추출)");
      function draw() {
        setOn([b1, b2], withTable ? 1 : 0);
        logEl.innerHTML = LG.map((l) => `{"tool":"${l[0]}","cmd":"${l[1].replace(/"/g, "'").slice(0, 80)}"${withTable ? `,"table":"${l[2]}"` : ""}}`).join("<br>");
        tbl.innerHTML = ""; tbl.append(el("table", { class: "tbl", style: "font-size:14.5px;margin-top:8px" }, el("thead", {}, el("tr", {}, el("th", {}, "집계 기준"), el("th", {}, "값"), el("th", {}, "건수"))),
          el("tbody", {}, el("tr", {}, el("td", {}, "도구별 호출 수"), el("td", {}, "Bash"), el("td", {}, "4")), withTable ? el("tr", {}, el("td", {}, "조회한 표 (table 칸)"), el("td", {}, "runs"), el("td", {}, "2")) : null, withTable ? el("tr", {}, el("td", {}, "조회한 표 (table 칸)"), el("td", {}, "(빈 칸)"), el("td", {}, "2")) : null)));
      }
      host.append(head("실험 · PostToolUse 훅이 남기는 로그 한 줄", "로그 4줄 예시는 설명용, 집계 숫자는 실측(Bash 4 · runs 2 · 빈 칸 2)"), el("div", { class: "row" }, b1, b2), logEl, tbl, cap("명령 원문은 앞 80자만 남기고, 집계할 표 이름은 따로 칸에 뽑습니다. 로그도 데이터라 원문과 개인정보는 자르고 집계할 칸만 남깁니다."));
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

  /* 13) 헤드리스 -------------------------------------------------------------------------- */
  DECK.registerSim("headless", {
    mount(host) {
      const R = [{ s: 17, how: "셸(heredoc) 저장이 거부되자 Write로 저장" }, { s: 18, how: "1회와 같음" }, { s: 11, how: "처음부터 Write로 저장" }];
      const out = el("div"), btns = R.map((r, i) => el("button", { class: "btn", onclick: () => run(i) }, `${i + 1}회 실행`));
      let token = 0;
      async function run(i) {
        const my = ++token; setOn(btns, i); out.innerHTML = '<div class="log" style="min-height:44px">claude -p … (대화 화면 없이 끝까지 실행) …</div>'; await sleep(700); if (my !== token) return;
        const r = R[i]; out.innerHTML = ""; out.append(el("div", { style: "display:flex;gap:10px;margin:8px 0" }, stat(r.s + "초", "걸린 시간", AC), stat("모두 맞음", "check_daily.py 검사 네 칸 (일치 · 적힘 · 있음)", OK), stat("NG 합계 6건", "챔버 4개 일치 · 원인 추정 없음", AC2)),
          el("div", { style: "font-size:14.5px" }, "저장 방법: " + r.how + (i < 2 ? ". 허용하지 않은 명령은 묻지 않고 거부되니, 결과는 검사 스크립트로 확인합니다." : "")));
      }
      host.append(head("실험 · claude -p 한 줄로 하루 NG 보고서를 만들어 검사", "강사 맥 CLI v2.1.330, Sonnet 5.5, 2026-11-22 · 세 번 모두 검사 통과"), el("div", { class: "row" }, btns), out, cap("--permission-mode acceptEdits --max-turns 8 로 실행. 걸린 시간과 저장 방법은 실행마다 다릅니다."));
      return () => { token++; };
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

  /* 15) 조회 도구 막기 --------------------------------------------------------------------- */
  DECK.registerSim("toolblock", {
    mount(host) {
      const S = [
        { n: "설정 A · 그대로", cmd: "(deny 그대로)", r: ["숫자가 나옴: 6.4%, 8건", OK], d: "ETCH-04 2026년 7월 NG 비율 → query_db.py로 runs 조회 → 답 끝의 비율 숫자" },
        { n: "설정 B · 조회 도구 막음", cmd: '"Bash(python tools/query_db.py *)",\n"PowerShell(python tools/query_db.py *)"   ← deny 끝에 두 줄 추가', r: ["「Did not run 2 calls … permission denied」, 숫자 없이 「구하지 못했습니다」", BAD], d: "CLAUDE.md 「수치는 도구로만」 규칙과 deny 규칙이 함께 작동. 허용을 묻는 글이 나와도 허용하지 않음" },
        { n: "설정 C · 되돌림", cmd: "settings.json permissions.deny 에서 query_db 두 줄을 지움", r: ["다시 같은 값으로 돌아옴: 6.4%, 8건", OK], d: "되돌리면 설정 A와 같은 답" },
        { n: "참고 · 도구 없이", cmd: "(프롬프트만, 강사 참고 줄)", r: ["숫자 없음, 도구를 쓰는 흉내 글만", BAD], d: "도구를 빼면 싸지만 쓸 수 있는 답이 없습니다" },
      ];
      let k = 0; const body = el("div"), bs = S.map((s, i) => el("button", { class: "btn", onclick: () => { k = i; draw(); } }, s.n));
      function draw() { setOn(bs, k); const s = S[k]; body.innerHTML = ""; body.append(el("pre", { class: "log", style: "margin:6px 0;white-space:pre-wrap" }, s.cmd), el("div", { style: "font-size:15px;margin:4px 0" }, "요청: ETCH-04 챔버의 2026년 7월 NG 비율을 구해 주세요."), el("div", { style: "margin:6px 0" }, pill("결과", ""), " ", el("b", { style: "color:" + s.r[1] }, s.r[0])), cap(s.d)); }
      host.append(head("실험 · 조회 도구를 막았다가 풀어 같은 요청을 비교", "숫자는 실행마다 다름 · 이 과제는 조회가 필요해서 도구를 다 줍니다"), el("div", { class: "row" }, bs), body);
      draw();
    },
  });

  /* 16) 설명 한 줄로 조회하는 표가 바뀐다 ---------------------------------------------------------- */
  DECK.registerSim("martfix", {
    mount(host) {
      let after = false, token = 0;
      const picks = el("div", { style: "display:flex;gap:8px;margin:8px 0" }), sum = el("div", { style: "font-size:15px;min-height:46px" });
      const b1 = el("button", { class: "btn", onclick: () => { after = false; reset(); } }, "수정 전"), b2 = el("button", { class: "btn", onclick: () => { after = true; reset(); } }, "수정 후 (설명 한 줄 더함)");
      const line = el("pre", { class: "log", style: "white-space:pre-wrap;margin:4px 0" });
      function reset() { token++; picks.innerHTML = ""; sum.innerHTML = ""; setOn([b1, b2], after ? 1 : 0); line.textContent = after ? "· 완료 로트(lots.status=DONE)만 집계한 요약표. 전체 건수·비율은 runs를 직접 조회할 것   ← CLAUDE.md 「SL-FAB DB」 절 mart_chamber_daily 줄 끝" : "mart_chamber_daily 줄 (설명 한 줄 없음)"; }
      async function go() {
        reset(); const my = token;
        for (let i = 1; i <= 3; i++) { await sleep(500); if (my !== token) return; picks.append(el("div", { style: `padding:6px 10px;border-radius:9px;border:1px solid ${after ? "var(--accent2)" : "var(--accent)"};font-size:14px` }, `${i}회 · FROM ${after ? "runs" : "mart_chamber_daily"} → ${after ? "6.4%" : "3.48%"}`)); }
        sum.innerHTML = after ? "<b>셋 다 runs만 조회해 6.4%</b> (125런 중 NG 8건) — 처음부터 원본으로 갑니다." : "<b>셋 다 요약표(mart)만 조회해 3.48%</b> (115런 중 NG 4건, DONE 로트만) — 숫자가 아니라 FROM 뒤 표 이름을 봅니다.";
      }
      host.append(head("실험 · 같은 질문 세 번, CLAUDE.md 한 줄 전후", "질문: ETCH-04 챔버의 2026년 7월 NG 비율(%)을 알려 주세요. 숫자만 답하세요."), el("div", { class: "row" }, b1, b2, el("button", { class: "btn pri", onclick: go }, "▶ 새 세션에서 3번 질문")), line, picks, sum, cap("모델과 질문은 같고 설명 한 줄만 수정했습니다. 정답은 runs 기준 6.4%. 몇 번 중 몇 번 요약표에서 출발했는지로 효과를 셉니다."));
      reset();
      return () => { token++; };
    },
  });

  /* 17) 무엇을 어디에 둘까 ----------------------------------------------------------------- */
  DECK.registerSim("placeit", {
    mount(host) {
      const O = { c: "CLAUDE.md", s: "Skill", a: "서브에이전트", h: "권한 규칙 · 훅", m: "커넥터 (MCP)" };
      const J = [
        ["보고서에 담당자 이름은 쓰지 않는다", "c", "모든 요청에 늘 지킬 맥락"],
        ["챔버 월간 상태 보고서는 정해진 양식으로 쓴다", "s", "특정 업무에서만 쓰는 가끔의 절차"],
        ["data/의 DB는 누구도 고치지 못한다", "h", "어기면 안 되는 일: 권한 규칙(deny)이 막고, 스크립트로 우회하는 길은 훅이 막음"],
        ["보고서 초안은 R1 ~ R5 규정으로 따로 검토한다", "a", "앞 대화와 떼어서 맡겨도 되는 일: 맥락을 나눈 서브에이전트"],
        ["사내 MES의 정비 이력을 읽어 온다", "m", "사내 시스템 자료가 필요할 때 (오늘 실습에서는 쓰지 않음)"],
      ];
      const pick = J.map(() => null), box = el("div"), score = el("div", { style: "margin-top:6px;font-size:15px" });
      function draw() {
        box.innerHTML = "";
        J.forEach(([t, ans, why], i) => { const done = pick[i] != null, ok = pick[i] === ans;
          box.append(el("div", { style: "margin:5px 0" }, el("div", { class: "row", style: "margin:0;gap:8px" }, el("span", { style: "width:330px;flex:none;font-size:14.5px" }, t), Object.entries(O).map(([k, l]) => el("button", { class: "btn" + (pick[i] === k ? (ok ? " on" : " bad") : ""), style: "padding:3px 9px;font-size:13px", onclick: () => { pick[i] = k; draw(); } }, l))), done ? el("div", { style: `font-size:12.5px;color:${ok ? OK : BAD};margin-left:2px` }, (ok ? "✔ " : "✖ ") + (ok ? why : "다시 골라 보세요")) : null)); });
        const n = pick.filter((x) => x != null).length, c = pick.filter((x, i) => x === J[i][1]).length;
        score.innerHTML = n ? `맞힌 수 <b>${c} / ${n}</b>` : '<span style="color:var(--muted)">규칙마다 둘 자리를 골라 보세요</span>';
      }
      host.append(head("분류 · 이 규칙이나 절차는 어디에 둘까", "결정 나무: 언제 필요한가, 어기면 안 되나, 떼어서 맡겨도 되나"), box, score);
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

  /* 19) 안내문 사용자 입장 점검 -------------------------------------------------------------------- */
  DECK.registerSim("guidetest", {
    mount(host) {
      let v = 1; const body = el("div");
      const b1 = el("button", { class: "btn", onclick: () => { v = 1; draw(); } }, "안내문 1판"), b2 = el("button", { class: "btn", onclick: () => { v = 2; draw(); } }, "안내문 2판");
      function draw() {
        setOn([b1, b2], v - 1); body.innerHTML = "";
        body.append(el("div", { class: "msg", style: "font-size:14.5px" }, el("b", {}, "입력 방법 칸: "), v === 1 ? "예시 없이 형식만" : "「그대로 따라 쓸 예: CVD-01 챔버의 2026-06 월간 상태 보고서 초안을 써서 out/CVD-01_2026-06.md로 저장해 주세요.」 한 줄 추가"),
          el("div", { class: "msg u", style: "margin-left:0;font-size:14.5px" }, "새 세션의 사용자 입력: " + (v === 1 ? "「챔버 월간 상태 보고서 초안을 써서 out/ 에 저장해 주세요.」" : "예의 값으로 요청")),
          el("div", { style: "margin-top:6px;font-size:15px" }, v === 1 ? [pill("막힘", "bad"), " Skill을 읽은 뒤 챔버 이름과 연월을 글로 되물음 (CLI 실측, 실행마다 다름). 기록: 막힌 곳 한 줄, 수정한 칸 한 줄"] : [pill("Skill 사용", "ok"), " CVD-01 2026-06 보고서 저장, check_report.py 절 5 / 5, 출처 열 있음, NG 6건 적힘"]));
      }
      host.append(head("실험 · 안내문만 읽은 사용자로 새 세션에서 써 보기", "만든 사람에게 당연한 것이 받은 사람에게는 빠져 있습니다"), el("div", { class: "row" }, b1, b2), body);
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
