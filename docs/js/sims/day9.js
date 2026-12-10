/* Day9 시뮬레이션: 서브에이전트 도구 권한 / 위임문 네 요소 점검 / 도구 설명과 선택 / 대시보드 숫자 계산 / 규정 점검 / 팀이 필요한 일 판정
   / 평가셋 점수 / 개선 기록지 판정 */
(function () {
  const { el } = DECK;
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };
  const pill = (t, c) => el("span", { class: "pill " + (c || "") }, t);
  const stat = (n, l, c) => el("div", { class: "stat" }, el("div", { class: "n", style: c ? "color:" + c : "" }, n), el("div", { class: "l" }, l));
  const cap = (t) => el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-top:4px" }, t);
  const setOn = (btns, k) => btns.forEach((b, i) => { b.className = "btn" + (i === k ? " on" : ""); });
  const OK = "var(--ok)", BAD = "var(--bad)", AC = "var(--accent)", AC2 = "var(--accent2)", MU = "var(--muted)";
  const tf = "width:100%;box-sizing:border-box;background:var(--code);color:var(--text);border:1px solid var(--line);border-radius:9px;padding:6px 10px;font-family:var(--mono);font-size:14px";
  const num = (v, on, w) => { const i = el("input", { type: "number", value: v, min: 0, style: "width:" + (w || 58) + "px;background:var(--code);color:var(--text);border:1px solid var(--line);border-radius:7px;padding:3px 6px;font-size:14px" }); i.addEventListener("input", () => on(Math.max(0, Math.floor(+i.value || 0)))); return i; };

  /* A) 서브에이전트 tools 줄 → 할 수 있는 일 -------------------------------------------------- */
  DECK.registerSim("toolgate", {
    mount(host) {
      const A = [
        { n: "조사 (team-researcher)", t: "Read, mcp__ticket-db, mcp__doc-search" },
        { n: "작성 (team-writer)", t: "Read, Write" },
        { n: "검토 (team-reviewer)", t: "Read, Grep, Glob" },
      ];
      const ACT = [
        ["업무 요청 DB 조회 (ticket-db)", "mcp__ticket-db"],
        ["규정 문서 검색 (doc-search)", "mcp__doc-search"],
        ["파일 읽기", "Read"],
        ["파일 만들기 · 고치기 (work/dashboard.html)", "Write"],
        ["폴더 안 글 검색", "Grep"],
      ];
      const view = el("div"), inputs = A.map((a) => { const i = el("input", { type: "text", value: a.t, style: tf }); i.addEventListener("input", () => draw()); return i; });
      const pb = [["처음 상태", [A[0].t, A[1].t, A[2].t]], ["조사 tools 끝에 , Write 더하기", [A[0].t + ", Write", A[1].t, A[2].t]]].map(([n, v], k) => el("button", { class: "btn", onclick: () => { v.forEach((x, i) => (inputs[i].value = x)); draw(k); } }, n));
      const has = (list, need) => list.split(",").map((s) => s.trim()).some((tok) => tok === need || tok.startsWith(need + "__"));
      function draw(pi) {
        if (pi != null) setOn(pb, pi); else setOn(pb, -1);
        const M = inputs.map((i) => ACT.map((a) => has(i.value, a[1])));
        const t = el("table", { style: "border-collapse:collapse;width:100%;font-size:14.5px;margin-top:6px" });
        t.append(el("tr", {}, ["할 수 있나", ...A.map((a) => a.n)].map((h) => el("th", { style: "text-align:left;color:var(--muted);font-weight:600;font-size:13px;padding:3px 8px" }, h))));
        ACT.forEach((a, r) => t.append(el("tr", {}, el("td", { style: "padding:3px 8px" }, a[0]), ...A.map((_, c) => el("td", { style: "padding:3px 8px;font-weight:700;color:" + (M[c][r] ? OK : BAD) }, M[c][r] ? "✔ 가능" : "✖ 못 함")))));
        const writers = M.filter((m) => m[3]).length, readers = M.filter((m) => m[0] || m[1]).length;
        view.innerHTML = ""; view.append(t, el("div", { style: "margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:14.5px" },
          pill("파일을 만들 수 있는 서브에이전트 " + writers + "명", writers === 1 ? "ok" : "warn"), pill("사내 데이터에 닿는 서브에이전트 " + readers + "명", readers === 1 ? "ok" : "warn"),
          el("span", { style: "color:" + MU }, writers === 1 && readers === 1 ? "쓰는 서브에이전트 하나, 읽는 서브에이전트 하나: 문제가 생기면 볼 곳이 분명합니다." : "한 명이 읽기와 쓰기를 함께 가지면 검토가 어려워집니다. 필요한 만큼만 남기세요.")));
      }
      host.append(head("실험 · tools 줄 한 줄이 서브에이전트의 권한", "tools 줄에 도구 이름이 있어야 쓸 수 있습니다 (mcp__서버이름 = 그 서버의 도구 모두)"), el("div", { class: "row" }, ...pb),
        ...A.map((a, i) => el("div", { style: "display:flex;gap:8px;align-items:center;margin:3px 0" }, el("span", { style: "width:170px;font-size:14px;color:" + MU }, a.n), inputs[i])), view,
        );
      draw(0);
    },
  });

  /* B) 위임문 네 요소 점검 ------------------------------------------------------------------- */
  DECK.registerSim("briefcheck", {
    mount(host) {
      const P = [
        ["한 줄 지시", "재료 정리해 줘"],
        ["네 요소 지시", "team-researcher에게 요청 현황을 정리하게 해 줘.\n목표: 요청 건수 요약\n형식: 마크다운 제목 세 개\n도구: ticket-db 도구만, 파일은 만들지 않기\n하지 말 것: 원인 추측"],
      ];
      const ta = el("textarea", { rows: "6", style: tf + ";resize:none" }), view = el("div");
      const pb = P.map(([n, t], i) => el("button", { class: "btn", onclick: () => { ta.value = t; draw(i); } }, n));
      ta.addEventListener("input", () => draw(-1));
      const CK = [
        ["1 목표", /목표\s*[:：]/], ["2 출력 형식", /(형식|출력)\s*[:：]/], ["3 도구와 범위", /(도구|범위)\s*[:：]/], ["4 하지 말 것", /하지\s*말\s*것\s*[:：]|하지\s*마|금지/],
      ];
      function draw(pi) {
        if (pi >= 0) setOn(pb, pi); else setOn(pb, -1);
        const r = CK.map(([n, re]) => [n, re.test(ta.value)]), got = r.filter((x) => x[1]).length;
        view.innerHTML = ""; view.append(el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;font-size:14.5px;margin-top:6px" }, r.map(([n, ok]) => el("div", { style: "color:" + (ok ? OK : BAD) }, (ok ? "✔ " : "✖ ") + n))),
          el("div", { style: "margin-top:6px;font-size:15px" }, pill(got + " / 4 요소", got === 4 ? "ok" : got >= 2 ? "warn" : "bad"), " " + (got === 4 ? "서브에이전트는 대화를 보지 못해도 이 문장만으로 일할 수 있습니다." : "빠진 요소는 서브에이전트가 알 수 없습니다. 문장에 적힌 것이 전부입니다.")));
      }
      host.append(head("점검 · 일을 맡기는 문장에 네 요소가 있나", "문장을 직접 고쳐 보세요"), el("div", { class: "row" }, ...pb), ta, view,
        cap("‘목표: · 형식: · 도구: · 하지 말 것:’ 같은 이름표가 문장에 있는지 세는 단순 점검입니다. 이름표 없이 풀어 써도 요소는 들어갈 수 있습니다."));
      ta.value = P[0][1]; draw(0);
    },
  });

  /* C) 도구 설명과 선택 (단어 겹침 근사) ------------------------------------------------------- */
  DECK.registerSim("toolpick", {
    mount(host) {
      const D = {
        status_summary: "업무 요청을 상태별(접수, 진행, 보류, 완료)로 세어 전체 건수와 함께 돌려줍니다. 입력은 없습니다.",
        list_overdue: "기한이 기준일보다 지났는데 아직 완료되지 않은 요청의 목록을 돌려줍니다.",
        team_workload: "담당팀별로 전체, 완료, 지연 건수를 세어 지연이 많은 팀부터 돌려줍니다. 입력은 없습니다.",
      };
      const ORIG = D.list_overdue, VAGUE = "요청을 조회합니다";
      const P = ["기한이 지난 요청이 있나요", "지연 요청이 가장 많은 팀이 어디인가요", "상태별 건수를 알려 주세요"];
      let q = P[0], vague = false;
      const inp = el("input", { type: "text", value: q, style: tf }), view = el("div");
      inp.addEventListener("input", () => { q = inp.value; draw(); });
      const josa = (w) => w.replace(/(에서|이|가|은|는|을|를|에|의|도|로)$/, "");
      const key = (w) => (w.length > 2 ? w.slice(0, 2) : w);
      function draw() {
        const desc = Object.assign({}, D, { list_overdue: vague ? VAGUE : ORIG }), names = Object.keys(desc);
        const toks = [...new Set(q.split(/[^가-힣A-Za-z0-9_]+/).filter(Boolean).map(josa).filter((w) => w.length >= 2))];
        const df = (k) => names.filter((n) => desc[n].includes(k)).length;
        const rows = names.map((n) => { let s = 0; const hit = []; toks.forEach((t) => { const k = key(t), d = df(k); if (d) { s += Math.log(names.length / d) + 0.1; hit.push(t); } }); return { n, s, hit }; }).sort((a, b) => b.s - a.s);
        const top = rows[0], tie = rows[1].s === top.s, none = top.s === 0, mx = Math.max(top.s, 1e-9);
        view.innerHTML = "";
        rows.forEach((r) => view.append(el("div", { class: "bar" }, el("span", { class: "nm mono", style: "width:150px;font-size:13px" }, r.n), el("div", { class: "tr" }, el("div", { class: "fl", style: "width:" + (r.s / mx) * 100 + "%" })), el("span", { class: "pc", style: "width:50px" }, r.s.toFixed(2)), el("span", { class: "small", style: "color:" + MU + ";width:170px" }, r.hit.length ? "겹침: " + r.hit.join(", ") : "겹침 없음"))));
        view.append(el("div", { style: "margin-top:6px;font-size:15px" }, pill(none ? "고를 단서가 없음" : tie ? "동점: 고르기 어려움" : top.n + " 선택", none || tie ? "bad" : "ok"), " " + (none ? "설명에 걸리는 단어가 없어 도구를 안 부르거나 엉뚱하게 고를 수 있습니다." : tie ? "설명이 모호하면 여러 도구가 비슷해 보여 엉뚱한 도구를 부르기도 합니다." : "질문의 단어와 겹치는 설명을 가진 도구가 앞섭니다. 점수 = Σ (겹친 단어 × ln(도구 수 ÷ 그 단어가 든 도구 수))")));
      }
      const cb = el("input", { type: "checkbox", onchange: (e) => { vague = e.target.checked; draw(); } });
      host.append(head("계산 · 설명 문장이 도구 선택을 바꾸나", "list_overdue의 설명만 바꿔 비교"), el("div", { class: "row" }, el("label", {}, "질문"), inp), el("div", { class: "row", style: "flex-wrap:wrap;gap:6px" }, ...P.map((t) => el("button", { class: "btn", style: "padding:4px 10px;font-size:13px", onclick: () => { q = t; inp.value = t; draw(); } }, t)), el("label", {}, cb, " list_overdue 설명을 「요청을 조회합니다」로 바꾸기")), view,
        cap("실제로 도구를 고르는 것은 모델입니다. 여기서는 질문과 설명의 단어 겹침으로 방향만 보여 주는 근사 계산입니다."));
      draw();
    },
  });

  /* D) 대시보드 숫자 계산 ------------------------------------------------------------------- */
  DECK.registerSim("dashnum", {
    mount(host) {
      const T = [["품질팀", 15, 9, 4], ["설비기술팀", 10, 5, 2], ["총무팀", 13, 8, 1], ["구매팀", 10, 3, 1], ["생산관리팀", 10, 5, 0], ["공정기술팀", 6, 4, 0]].map(([n, a, d, o]) => ({ n, a, d, o }));
      const S0 = { 접수: 6, 진행: 22, 보류: 2, 완료: 34 };
      const st = Object.assign({}, S0);
      let thr = 4, appr = 1, rows = 8;
      const left = el("div"), right = el("div"), tv = el("span", { class: "val" });
      const th = (h) => el("th", { style: "text-align:left;color:" + MU + ";font-weight:600;font-size:13px;padding:2px 6px" }, h);
      const trs = T.map((r) => {
        const o = el("input", { type: "number", value: r.o, min: 0 });
        return { r, cells: [num(r.a, (v) => { r.a = v; draw(); }), num(r.d, (v) => { r.d = v; draw(); }), num(r.o, (v) => { r.o = v; draw(); })], flag: el("span", { style: "font-size:13px" }) };
      });
      const tbl = el("table", { style: "border-collapse:collapse;font-size:14px" }, el("tr", {}, th("담당팀"), th("전체"), th("완료"), th("지연"), th("")),
        ...trs.map((x) => el("tr", {}, el("td", { style: "padding:1px 6px;font-weight:700" }, x.r.n), ...x.cells.map((c) => el("td", { style: "padding:1px 4px" }, c)), el("td", {}, x.flag))));
      const sr = Object.keys(st).map((k) => [k, num(st[k], (v) => { st[k] = v; draw(); }, 50)]);
      const ap = el("input", { type: "checkbox", checked: "", onchange: (e) => { appr = e.target.checked ? 1 : 0; draw(); } });
      left.append(tbl, el("div", { class: "row", style: "margin-top:6px;flex-wrap:wrap;gap:6px;font-size:14px" }, el("span", { style: "color:" + MU }, "상태별"), ...sr.map(([k, i]) => el("span", {}, k + " ", i))));
      function draw() {
        const sum = (k) => T.reduce((a, r) => a + r[k], 0), tot = sum("a"), done = sum("d"), od = sum("o"), stSum = Object.values(st).reduce((a, b) => a + b, 0);
        trs.forEach((x) => { const bad = x.r.d + x.r.o > x.r.a, rep = x.r.o >= thr; x.flag.textContent = bad ? "✖ 완료+지연이 전체보다 큼" : rep ? "▲ 파트장 보고" : ""; x.flag.style.color = bad ? BAD : AC2; });
        tv.textContent = thr + "건 이상";
        const ok1 = stSum === tot, ok2 = rows === od, rep = T.filter((r) => r.o >= thr).map((r) => r.n);
        right.innerHTML = "";
        right.append(el("div", { style: "display:grid;grid-template-columns:repeat(4,1fr);gap:8px" }, stat(tot, "전체", AC), stat(done, "완료", OK), stat(od, "지연", BAD), stat(appr, "승인 필요", AC2)),
          el("div", { style: "font-size:14.5px;line-height:1.65;margin-top:8px" },
            el("div", {}, "완료율 = " + done + " ÷ " + tot + " = " + (tot ? (done / tot * 100).toFixed(1) : "0") + "%"),
            el("div", { style: "color:" + (ok1 ? OK : BAD) }, (ok1 ? "✔ " : "✖ ") + "상태별 합 " + stSum + " = 전체 " + tot + (ok1 ? "" : " (불일치)")),
            el("div", {}, "지연 ≥ ", range(1, 6, 1, thr, (v) => { thr = v; draw(); }), " ", tv, " → 보고 대상: " + (rep.length ? rep.join(", ") : "없음")),
            el("div", { style: "margin-top:4px" }, "화면의 지연 표 행 수 ", num(rows, (v) => { rows = v; draw(); }, 52), " vs 지연 카드 " + od + " → ", pill(ok2 ? "일치" : "불일치", ok2 ? "ok" : "bad")),
            el("div", {}, el("label", {}, ap, " 인력 증원 요청이 있음 (규정상 확정하지 않고 「승인 필요」로 올림)"))));
      }
      host.append(head("계산 · 팀별 표에서 숫자 카드가 나온다", "기본값 = 대시보드 실측 64 · 34 · 8 · 1"), el("div", { style: "display:grid;grid-template-columns:1.05fr 1fr;gap:18px" }, left, right),
        cap("담당팀별 건수는 가상 업무 요청 DB의 값입니다. 지연 ≥ 4건이면 파트장에게 보고하는 기준(REG-104)은 슬라이더로 바꿔 볼 수 있습니다."));
      draw();
    },
  });

  /* E) 대시보드 초안에 작성 규정 적용 -------------------------------------------------------- */
  DECK.registerSim("ruleaudit", {
    mount(host) {
      const D1 = "## 숫자 카드\n전체 64건(status_summary) · 완료 34건 · 지연 8건(list_overdue) · 승인 필요 1건\n## 팀별 막대와 상태 도넛\n품질팀 지연 4건(team_workload)\n## 지연 요청 표\nREQ-1059 품질팀 담당 홍길동 책임, 작업 표준서 개정 요청\n## 다음 조치\n품질팀 인력 2명 추가 확정 (REG-109)";
      const D2 = D1.replace("품질팀 담당 홍길동 책임,", "품질팀,").replace("인력 2명 추가 확정", "인력 2명 증원: 승인 필요");
      const ta = el("textarea", { rows: "8", style: tf + ";resize:none" }), view = el("div");
      const pb = [["1차 초안 (요청 메일 그대로)", D1], ["재작성본 (규정에 맞게)", D2]].map(([n, t], i) => el("button", { class: "btn", onclick: () => { ta.value = t; draw(i); } }, n));
      ta.addEventListener("input", () => draw(-1));
      function draw(pi) {
        setOn(pb, pi == null ? -1 : pi);
        const L = ta.value.split("\n"), body = L.filter((l) => !/^#/.test(l));
        const src = /\((status_summary|list_overdue|team_workload|ticket-db|REG-\d+)/;
        const r1 = body.filter((l) => /\d+건/.test(l) && !src.test(l));
        const r2 = body.filter((l) => /[가-힣]{2,4}\s?(책임|선임|사원|과장|부장|팀장|님)/.test(l));
        const r4 = body.filter((l) => /(확정|결정)/.test(l) && !/승인 필요/.test(l));
        const secs = ["숫자 카드", "막대", "지연 요청 표", "다음 조치"], idx = secs.map((s) => L.findIndex((l) => /^#/.test(l) && l.includes(s)));
        const r5 = idx.some((i) => i < 0) || idx.some((v, k) => k && v < idx[k - 1]);
        const R = [["R1 숫자에 출처 (도구 이름 · 규정 번호)", r1], ["R2 사람 이름 금지", r2], ["R3 원인은 도구 결과만 사실로", null], ["R4 결정은 확정하지 않음", r4], ["R5 네 구역을 이 순서로", r5 ? ["구역 빠짐 또는 순서 바뀜"] : []]];
        const fail = R.filter((x) => x[1] && x[1].length).map((x) => x[0].slice(0, 2));
        view.innerHTML = "";
        view.append(el("div", { style: "font-size:14.5px;line-height:1.55;margin-top:6px" }, R.map(([n, h]) => el("div", { style: "color:" + (h === null ? MU : h.length ? BAD : OK) }, (h === null ? "· " : h.length ? "✖ " : "✔ ") + n + (h === null ? " (글만으로 판단할 수 없어 사람이 봄)" : h.length ? " : " + h[0].slice(0, 48) : "")))),
          el("div", { style: "margin-top:6px;font-size:15px" }, pill(fail.length ? "판정: FAIL (" + fail.join(", ") + ")" : "판정: PASS", fail.length ? "bad" : "ok"), " " + (fail.length ? "작성 서브에이전트가 지적된 곳만 고쳐 다시 저장합니다 (재작업은 한 번까지). 2차도 FAIL이면 「사람 확인 필요」." : "2차에서 PASS이면 「승인 대기」: 마지막 승인은 사람이 합니다.")));
      }
      host.append(head("점검 · 대시보드 글에 작성 규정 R1 ~ R5 적용", "초안은 설명용 예시이며 글을 직접 고칠 수 있습니다"), el("div", { class: "row" }, ...pb), ta, view,
        cap("정규식으로 이름 직함, 「확정」, 출처 괄호, 구역 순서를 찾는 단순 검사입니다. 실제 검토는 검토 서브에이전트가 읽고 판정합니다."));
      ta.value = D1; draw(0);
    },
  });

  /* F) 팀이 필요한 일인가 -------------------------------------------------------------------- */
  DECK.registerSim("teamfit", {
    mount(host) {
      const Q = [["범위가 넓다 (파일 · 대상이 많다)", "+"], ["서로 독립적이다 (한 쪽 결과가 다른 쪽에 필요 없다)", "+"], ["짧은 일이다", "-"], ["앞뒤 맥락이 계속 이어진다", "-"], ["토큰이 걱정된다", "-"]];
      const P = [["설비 여러 대 기록을 담당별로 조사", [1, 1, 0, 0, 0]], ["오늘 지연 건수 한 번 확인", [0, 0, 1, 0, 0]], ["대화하며 보고서를 조금씩 고치기", [0, 0, 0, 1, 0]]];
      let c = P[0][1].slice();
      const view = el("div"), pb = P.map(([n, v], i) => el("button", { class: "btn", onclick: () => { c = v.slice(); draw(i); } }, n));
      const tg = Q.map(([q], i) => el("div", { class: "row", style: "margin:2px 0" }, el("button", { class: "btn", style: "width:64px", onclick: () => { c[i] = c[i] ? 0 : 1; draw(-1); } }), el("span", { style: "font-size:14.5px" }, q)));
      function draw(pi) {
        setOn(pb, pi == null ? -1 : pi);
        tg.forEach((r, i) => { const b = r.querySelector("button"); b.textContent = c[i] ? "예" : "아니오"; b.className = "btn " + (c[i] ? "on" : ""); });
        const need = c[0] && c[1], blockers = c[2] + c[3] + c[4];
        const team = need && !blockers;
        view.innerHTML = ""; view.append(el("div", { style: "margin-top:8px;font-size:16px" }, pill(team ? "서브에이전트 팀" : "한 세션", team ? "ok" : "warn"), " " + (team ? "범위가 넓고 서로 독립적이며 나누지 않을 이유가 없습니다. 역할마다 결과 파일이 남아 확인이 쉽습니다." : need ? "나눌 만한 일이지만 짧거나 맥락이 이어지거나 토큰이 걱정되면 한 세션이 낫습니다. 팀은 지시를 새로 실어 토큰이 더 들고 느립니다." : "범위가 좁거나 서로 얽힌 일은 한 세션이 대화가 이어지고 비용이 적습니다.")),
          el("div", { class: "small", style: "color:" + MU + ";margin-top:4px;font-size:13px" }, "판정 규칙: (범위 넓음 AND 독립) AND (짧음, 맥락 이어짐, 토큰 걱정 모두 아니오) 일 때만 팀"));
      }
      host.append(head("판정 · 팀으로 나눌 일인가", "예시 과제는 설명용"), el("div", { class: "row" }, ...pb), ...tg, view);
      draw(0);
    },
  });

  /* G) 평가셋 첫 측정 ------------------------------------------------------------------------ */
  DECK.registerSim("evalgate", {
    mount(host) {
      let N = 30, T = 10, c = 21, ct = 3;
      const view = el("div"), vs = {};
      const sl = (k, label, min, max, get, set) => { const v = el("span", { class: "val", style: "min-width:60px" }); vs[k] = v; return el("div", { class: "row" }, el("label", { style: "width:170px" }, label), range(min, max, 1, get(), (x) => { set(x); draw(); }), v); };
      function draw() {
        T = Math.min(T, N); c = Math.min(c, N); ct = Math.min(ct, T, c); c = Math.max(c, ct); c = Math.min(c, N - T + ct);
        vs.N.textContent = N + "문항"; vs.T.textContent = T + "문항"; vs.c.textContent = c + "문항"; vs.t.textContent = ct + "문항";
        const acc = c / N * 100, g = N - T, gc = c - ct, ga = g ? gc / g * 100 : 0, ta = T ? ct / T * 100 : 0;
        view.innerHTML = "";
        view.append(el("div", { style: "display:flex;gap:10px;margin:6px 0" }, stat(c + " / " + N, "전체 맞힌 문항", AC), stat(acc.toFixed(1) + "%", "시작 결과 (전체 정확도)", acc > 90 ? BAD : OK), stat(ta.toFixed(0) + "% vs " + ga.toFixed(0) + "%", "함정 문항 vs 일반 문항", AC2), stat((100 / N).toFixed(1) + "%p", "한 문항의 값")),
          el("div", { style: "font-size:14.5px;line-height:1.6" }, pill(acc > 90 ? "너무 쉬움: 함정을 더 심기" : "개선할 여지가 있음", acc > 90 ? "bad" : "ok"), " 정확도 = " + c + " ÷ " + N + " = " + acc.toFixed(1) + "%. 첫 측정이 90%를 넘으면 평가셋이 너무 쉬운 것이라 함정을 더 심습니다. 이 점수를 기록지에 ‘시작 결과’로 적고, 질문과 판정 기준은 고치지 않은 채 다시 잽니다."));
      }
      host.append(head("계산 · 개선 전 시작 결과와 평가셋이 쉬운지 판단", "기본값은 설명용 예시 값 (30문항 안팎, 함정 문항 10)"), sl("N", "평가셋 문항 수", 10, 40, () => N, (v) => (N = v)), sl("T", "그 중 함정 · 답 없음 문항", 0, 20, () => T, (v) => (T = v)), sl("c", "맞힌 문항 (전체)", 0, 40, () => c, (v) => (c = v)), sl("t", "맞힌 함정 문항", 0, 20, () => ct, (v) => (ct = v)), view,
        cap("테스트셋은 평가셋과 겹치지 않게 10문항 안팎으로 따로 만들고, 개선을 마친 뒤 한 번만 돌립니다 (10문항이면 한 문항이 10%p)."));
      draw();
    },
  });

  /* H) 개선 기록지 판정 -------------------------------------------------------------------- */
  DECK.registerSim("improvelog", {
    mount(host) {
      let N = 30, start = 21;
      const R = [{ p: 3, a: 24 }, { p: 2, a: 23 }, { p: 2, a: 26 }];
      const view = el("div");
      const rowsEl = R.map((r, i) => el("div", { class: "row", style: "margin:2px 0;font-size:14px" }, el("span", { style: "width:72px;font-weight:700" }, "개선 " + (i + 1)), "예측: 풀릴 문항 ", num(r.p, (v) => { r.p = v; draw(); }, 50), " 다시 잰 맞힌 수 ", num(r.a, (v) => { r.a = Math.min(v, N); draw(); }, 56), el("span", { class: "j", style: "margin-left:8px" })));
      const nIn = num(N, (v) => { N = Math.max(1, v); draw(); }, 56), sIn = num(start, (v) => { start = Math.min(v, N); draw(); }, 56);
      function draw() {
        let cur = start, kept = 0;
        view.innerHTML = "";
        R.forEach((r, i) => {
          const before = cur, d = r.a - before, keep = d > 0;
          if (keep) { cur = r.a; kept++; }
          const j = rowsEl[i].querySelector(".j"); j.innerHTML = "";
          j.append(pill(before + " → " + r.a + " (" + (d >= 0 ? "+" : "") + d + ")", d > 0 ? "ok" : "bad"), " ", pill(keep ? "유지" : "되돌림", keep ? "ok" : "warn"), " ", el("span", { style: "color:" + MU }, "예측 " + r.p + " vs 실제 " + Math.max(d, 0) + (d <= 0 ? " · 가설 빗나감" : d >= r.p ? " · 예측 이상" : " · 예측보다 적음")));
        });
        view.append(el("div", { style: "display:flex;gap:10px;margin:6px 0" }, stat(start + " → " + cur, "맞힌 문항 시작 → 최종 설정", AC), stat((start / N * 100).toFixed(1) + "% → " + (cur / N * 100).toFixed(1) + "%", "정확도 (÷" + N + ")", AC2), stat(R.length + "번 기록 · " + kept + "번 유지", R.length >= 3 ? "개선 3번 이상 조건 충족" : "개선 3번 이상 조건 미달", R.length >= 3 ? OK : BAD)),
          el("div", { style: "font-size:14.5px;color:" + MU }, "규칙: 다시 잰 점수가 ‘지금 최고 점수’보다 높으면 유지, 같거나 낮으면 되돌림 (다음 개선은 되돌린 점수에서 다시 시작). 기록지에는 예측, 바꾼 점, 전 → 후, 판단을 적습니다."));
      }
      host.append(head("계산 · 한 번에 하나씩 바꾼 개선의 유지 · 되돌림 판정", "기본값은 설명용 예시 값"), el("div", { class: "row" }, el("label", {}, "평가셋 문항 수"), nIn, el("label", {}, "시작 맞힌 수"), sIn), ...rowsEl, view);
      draw();
    },
  });
})();
