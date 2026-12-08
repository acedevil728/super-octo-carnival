/* Day2 시뮬레이션: 재시도 / 구조화 출력 / 임베딩 지도 / 비용 계산기 */
(function () {
  const { el, esc } = DECK;
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };
  const fmt = (n) => n.toLocaleString("en-US");

  /* 1) 재시도 -------------------------------------------------------------- */
  DECK.registerSim("retry", {
    mount(host) {
      let p = 6, n = 3, kind = "transient", res = null;
      const N = 200;
      const grid = el("div", { class: "dotgrid", style: "grid-template-columns:repeat(40,1fr);gap:3px" }), out = el("div"), theory = el("div", { class: "small", style: "color:var(--muted);font-size:14px" });
      const pv = el("span", { class: "val" }, p + "%"), nv = el("span", { class: "val" }, n + "번");
      function run() {
        let fails = 0, calls = 0, dots = [];
        for (let i = 0; i < N; i++) {
          let ok = false, tries = 0;
          if (kind === "transient") { while (tries < n && !ok) { tries++; ok = Math.random() * 100 >= p; } }
          else { tries = n; ok = false; }
          calls += tries; if (!ok) fails++;
          dots.push(ok ? (tries > 1 ? "retry" : "ok") : "bad");
        }
        res = { fails, calls, dots };
        draw();
      }
      function draw() {
        grid.innerHTML = "";
        (res ? res.dots : Array(N).fill("")).forEach((d) => grid.append(el("div", { class: "dot " + d })));
        const th = kind === "transient" ? (Math.pow(p / 100, n) * 100) : 100;
        theory.innerHTML = kind === "transient"
          ? `이론상 최종 실패율 = ${p}%<sup>${n}</sup> = <b>${th < 0.01 ? th.toExponential(1) : th.toFixed(3)}%</b>`
          : `<b>영구 오류(400·401·404)</b>는 몇 번을 다시 보내도 같은 결과입니다. 재시도하면 호출만 낭비됩니다.`;
        out.innerHTML = res ? `<span class="pill ok">성공 ${N - res.fails}</span> <span class="pill ${res.fails ? "bad" : "ok"}">최종 실패 ${res.fails}</span> <span class="pill warn">총 호출 ${res.calls}회 (요청 ${N}건)</span>` : '<span class="small" style="color:var(--muted)">‘200건 보내기’를 눌러 보세요.</span>';
      }
      host.append(head("실험 · 실패해도 다시 보내면?", "초록=한 번에 성공 · 노랑=재시도로 성공 · 빨강=최종 실패"),
        el("div", { class: "row" }, el("label", {}, "한 번 실패 확률"), range(1, 40, 1, p, (v) => { p = v; pv.textContent = v + "%"; res = null; draw(); }), pv,
          el("label", {}, "시도 횟수"), range(1, 5, 1, n, (v) => { n = v; nv.textContent = v + "번"; res = null; draw(); }), nv),
        el("div", { class: "row" }, el("label", {}, "오류 종류"),
          el("select", { onchange: (e) => { kind = e.target.value; res = null; draw(); } }, el("option", { value: "transient" }, "일시적 (429 · 5xx · 연결 · 시간 초과)"), el("option", { value: "permanent" }, "영구적 (400 · 401 · 404)")),
          el("button", { class: "btn pri", onclick: run }, "200건 보내기")),
        grid, el("div", { style: "margin-top:8px" }, out), theory);
      draw();
    },
  });

  /* 2) 구조화 출력 --------------------------------------------------------- */
  DECK.registerSim("schema", {
    mount(host) {
      const samples = [
        { q: "[Q101] ETCH-03 챔버 압력이 흔들려요. 지금 바로 봐주세요.", free: "이 문의는 긴급한 설비 문제로 보입니다. 카테고리는 긴급이고 장비는 ETCH-03입니다.", json: { category: "긴급", urgent: true, equipment: "ETCH-03" } },
        { q: "[Q102] 예방정비 주기 문서는 어디서 보나요?", free: "문서 안내 문의 같아요. 급하진 않아 보입니다.", json: { category: "문서안내", urgent: false, equipment: null } },
        { q: "[Q103] 신규 입사자 계정 신청 절차 알려 주세요.", free: "절차 안내에 해당해요. 장비 이야기는 없네요.", json: { category: "절차안내", urgent: false, equipment: null } },
        { q: "[Q104] ESC 전원 알람이 떴어요. 즉시 확인 부탁드립니다.", free: "절차 안내 문의인데 급한 것 같아요.", json: { category: "절차안내", urgent: true, equipment: null }, trap: true },
      ];
      let si = 0, mode = "struct", checkRule = false;
      const outBox = el("pre", { class: "log", style: "white-space:pre-wrap;margin:0" }), parseBox = el("div", { style: "margin-top:6px" }), ruleBox = el("div", { style: "margin-top:6px" });
      function response() {
        const s = samples[si], js = JSON.stringify(s.json, null, 2);
        if (mode === "free") return s.free;
        if (mode === "prompt") return "네, JSON으로 정리하면 다음과 같습니다:\n```json\n" + js + "\n```";
        return js;
      }
      function draw() {
        const s = samples[si], r = response();
        outBox.textContent = r;
        parseBox.innerHTML = "";
        let parsed = null;
        try { parsed = JSON.parse(r); parseBox.innerHTML = '<span class="pill ok">json.loads 성공</span> 프로그램이 바로 읽을 수 있습니다.'; }
        catch (e) { parseBox.innerHTML = '<span class="pill bad">json.loads 실패</span> <span class="small" style="color:var(--muted)">' + esc(e.message.slice(0, 70)) + "</span>"; }
        ruleBox.innerHTML = "";
        if (checkRule) {
          if (!parsed) ruleBox.innerHTML = '<span class="small" style="color:var(--muted)">파싱이 안 되면 업무 규칙 검사도 못 합니다.</span>';
          else if (!["긴급", "절차안내", "문서안내", "데이터요청"].includes(parsed.category)) ruleBox.innerHTML = '<span class="pill bad">분류값 이상</span> 허용값 밖의 분류 → <b>status = review</b> 로 표시해 사람이 봅니다.';
          else if (parsed.urgent && parsed.category !== "긴급") ruleBox.innerHTML = '<span class="pill bad">긴급 표시 불일치</span> urgent=true인데 분류가 ‘긴급’이 아님 → <b>status = review</b> 로 표시해 사람이 봅니다.';
          else ruleBox.innerHTML = '<span class="pill ok">업무 규칙 통과</span>';
        }
      }
      const sel = el("select", { onchange: (e) => { si = +e.target.value; draw(); } }, samples.map((s, i) => el("option", { value: i }, s.q.slice(0, 40))));
      const msel = el("select", { onchange: (e) => { mode = e.target.value; draw(); } },
        el("option", { value: "free" }, "① 형식 지정 없이 묻기"), el("option", { value: "prompt" }, "② 프롬프트로 ‘JSON으로 줘’"), el("option", { value: "struct", selected: "" }, "③ 구조화 출력(스키마 강제)"));
      const cb = el("input", { type: "checkbox", onchange: (e) => { checkRule = e.target.checked; draw(); } });
      host.append(head("실험 · 같은 문의, 세 가지 받는 법", "설명용 예시"),
        el("div", { class: "row" }, el("label", {}, "문의"), sel), el("div", { class: "row" }, el("label", {}, "방식"), msel, el("label", {}, cb, " 업무 규칙 검사 (urgent=true인데 분류가 긴급이 아니면 review)")),
        outBox, parseBox, ruleBox,
        el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-top:6px" }, "Q104를 ③으로 보고 규칙 검사를 켜 보세요. 형식은 맞는데 값이 모순입니다. 형식 보장 ≠ 값이 맞음."));
      draw();
    },
  });

  /* 3) 임베딩 지도: 키워드 vs 의미 검색 ------------------------------------ */
  DECK.registerSim("embed", {
    mount(host) {
      const docs = [
        { id: "SOP-ETCH-007_v2.1", t: "칠러·챔버 정지 기준", x: 18, y: 24, kw: ["칠러", "인터락", "챔버", "정지", "기준"] },
        { id: "SOP-ETCH-009", t: "칠러 유량 점검", x: 27, y: 32, kw: ["칠러", "유량", "점검"] },
        { id: "SOP-ETCH-021", t: "ESC 온도 상한", x: 68, y: 22, kw: ["ESC", "온도", "상한", "PM"] },
        { id: "SOP-ETCH-011", t: "ESC 세정 주기", x: 77, y: 33, kw: ["ESC", "세정", "주기", "오염"] },
        { id: "MAN-023", t: "주간 PM 체크리스트", x: 20, y: 72, kw: ["PM", "주간", "체크리스트"] },
        { id: "MAN-013", t: "월간 PM 체크리스트", x: 30, y: 80, kw: ["PM", "월간", "체크리스트"] },
        { id: "EHS-001", t: "화학물질 취급", x: 70, y: 68, kw: ["화학", "취급", "안전"] },
        { id: "EHS-007", t: "비상 정지 절차", x: 80, y: 78, kw: ["비상", "정지", "절차"] },
        { id: "EDU-016", t: "신입 교육", x: 50, y: 52, kw: ["교육", "신입"] },
      ];
      const queries = [
        { q: "칠러가 안 도는 것 같은데 챔버가 멈추는 기준이 뭔가요", gold: "SOP-ETCH-007_v2.1", x: 20, y: 27, note: "조사가 붙은 말(칠러가·챔버가)은 사전의 ‘칠러’와 글자가 달라 못 찾음" },
        { q: "정전척이 더러울 때 얼마나 자주 닦아요", gold: "SOP-ETCH-011", x: 75, y: 31, note: "현장 말(정전척·닦다)과 문서 말(ESC·세정)이 다름" },
        { q: "예방정비는 매주 해야 하나요", gold: "MAN-023", x: 21, y: 70, note: "약어 PM과 ‘예방정비’는 글자가 다름" },
      ];
      let qi = 0, mode = "kw", strip = false;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 100 100"); svg.style.cssText = "width:100%;height:100%;background:var(--panel2);border-radius:12px";
      const list = el("div"), info = el("div", { class: "small", style: "color:var(--muted);font-size:14px;margin-bottom:6px" });
      const josa = (w) => w.replace(/(이|가|은|는|을|를|에|의|도|로|에서)$/, "");
      function scores() {
        const q = queries[qi];
        if (mode === "kw") {
          const toks = q.q.split(/\s+/).map((w) => (strip ? josa(w) : w));
          return docs.map((d) => ({ d, s: d.kw.filter((k) => toks.includes(k)).length })).sort((a, b) => b.s - a.s);
        }
        return docs.map((d) => { const dist = Math.hypot(d.x - q.x, d.y - q.y); return { d, s: Math.max(0, 1 - dist / 90) }; }).sort((a, b) => b.s - a.s);
      }
      function draw() {
        const q = queries[qi], sc = scores();
        const top = sc.slice(0, 3).map((o) => o.d.id), zero = mode === "kw" && sc[0].s === 0;
        svg.innerHTML = "";
        const ns = "http://www.w3.org/2000/svg";
        const mkt = (x, y, t, c, sz) => { const e = document.createElementNS(ns, "text"); e.setAttribute("x", x); e.setAttribute("y", y); e.setAttribute("fill", c); e.setAttribute("font-size", sz || 4); e.setAttribute("text-anchor", "middle"); e.textContent = t; return e; };
        if (mode === "emb") top.forEach((id) => { const d = docs.find((z) => z.id === id); const l = document.createElementNS(ns, "line"); l.setAttribute("x1", q.x); l.setAttribute("y1", q.y); l.setAttribute("x2", d.x); l.setAttribute("y2", d.y); l.setAttribute("stroke", "var(--accent)"); l.setAttribute("stroke-dasharray", "1.5 1.5"); l.setAttribute("stroke-width", .4); svg.append(l); });
        docs.forEach((d) => {
          const hit = !zero && top.includes(d.id), gold = d.id === q.gold;
          const c = document.createElementNS(ns, "circle"); c.setAttribute("cx", d.x); c.setAttribute("cy", d.y); c.setAttribute("r", hit ? 2.6 : 1.8);
          c.setAttribute("fill", hit ? "var(--accent)" : "var(--line)"); c.setAttribute("stroke", gold ? "var(--accent2)" : "none"); c.setAttribute("stroke-width", gold ? 0.9 : 0); svg.append(c);
          svg.append(mkt(d.x, d.y + 6.2, d.t, hit ? "var(--text)" : "var(--muted)", 3.8));
        });
        if (mode === "emb") { const c = document.createElementNS(ns, "circle"); c.setAttribute("cx", q.x); c.setAttribute("cy", q.y); c.setAttribute("r", 2.2); c.setAttribute("fill", "var(--accent2)"); svg.append(c); svg.append(mkt(q.x, q.y - 3.8, "질문", "var(--accent2)", 4.2)); }
        info.innerHTML = `<b>정답</b> ${q.gold} · ${esc(q.note)}`;
        list.innerHTML = "";
        if (zero) list.append(el("div", { class: "pill bad" }, "전 문서 0점 — 아무것도 찾지 못함"));
        sc.slice(0, 4).forEach((o, i) => list.append(el("div", { class: "bar" }, el("span", { class: "nm", style: "width:185px;font-size:13px;white-space:nowrap" }, (i + 1) + ". " + o.d.id + (o.d.id === q.gold ? " ★" : "")),
          el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${mode === "kw" ? Math.min(100, o.s * 30) : o.s * 100}%` })), el("span", { class: "pc" }, mode === "kw" ? o.s + "점" : q.gold === "SOP-ETCH-007_v2.1" ? ["0.861", "…", "…", "0.839"][i] : (0.75 + o.s * 0.15).toFixed(3)))));
      }
      const qsel = el("select", { onchange: (e) => { qi = +e.target.value; draw(); } }, queries.map((x, i) => el("option", { value: i }, x.q)));
      const mbtn = (m, t) => el("button", { class: "btn mm" + (mode === m ? " on" : ""), "data-m": m, onclick: () => { mode = m; host.querySelectorAll(".mm").forEach((b) => b.classList.toggle("on", b.dataset.m === mode)); draw(); } }, t);
      const cb = el("input", { type: "checkbox", onchange: (e) => { strip = e.target.checked; draw(); } });
      host.append(head("실험 · 키워드 검색 vs 임베딩(의미) 검색", "문서 ID·점수는 설명용 · 칠러 질문 실제값: 정답 SOP-ETCH-007_v2.1 1위 0.861, 4위 0.839"),
        el("div", { class: "row" }, el("label", {}, "질문"), qsel),
        el("div", { class: "row" }, mbtn("kw", "키워드(TF-IDF)"), mbtn("emb", "임베딩(의미 지도)"), el("label", {}, cb, " 키워드 쪽 조사 제거해 보기")),
        info,
        el("div", { style: "display:grid;grid-template-columns:1.15fr 1fr;gap:14px;align-items:stretch" }, el("div", { style: "height:300px" }, svg), list));
      draw();
    },
  });

  /* 4) 비용 계산기 --------------------------------------------------------- */
  DECK.registerSim("cost", {
    mount(host) {
      const price = { Haiku: [1, 5], Sonnet: [2, 10], Opus: [4, 20] };
      let model = "Sonnet", nreq = 118, tin = 134, tout = 30, batch = false;
      const out = el("div"), cmp = el("div", { style: "margin-top:8px" });
      const vals = {};
      const sl = (key, label, min, max, step, get, set) => { const v = el("span", { class: "val", style: "min-width:70px" }); vals[key] = v; return el("div", { class: "row" }, el("label", { style: "width:140px" }, label), range(min, max, step, get(), (x) => { set(x); draw(); }), v); };
      function draw() {
        vals.n.textContent = fmt(nreq) + "건"; vals.i.textContent = fmt(tin) + "토큰"; vals.o.textContent = fmt(tout) + "토큰";
        const [pi, po] = price[model], k = batch ? 0.5 : 1;
        const cost = ((nreq * tin * pi + nreq * tout * po) / 1e6) * k;
        out.innerHTML = `<div class="row"><span>총 입력 <b>${fmt(nreq * tin)}</b> 토큰 · 총 출력 <b>${fmt(nreq * tout)}</b> 토큰</span></div><div style="font-size:30px;font-weight:800;color:var(--accent)">$${cost.toFixed(4)} <span class="small" style="color:var(--muted);font-size:14px">(약 ${Math.round(cost * 1400).toLocaleString()}원, 1달러=1,400원 가정)</span></div>`;
        const allT = 67917, oneT = 660, perAll = (allT * pi) / 1e6, perOne = (oneT * pi) / 1e6;
        cmp.innerHTML = `<div class="st-title" style="margin-top:6px"><span>문서 전부 붙이기 vs 한 건만 붙이기 (질문 1000번/일)</span></div>
          <div class="bar"><span class="nm" style="width:150px">전부 (67,917토큰)</span><div class="tr"><div class="fl" style="width:100%;background:var(--bad)"></div></div><span class="pc" style="width:90px">$${(perAll * 1000 * k).toFixed(2)}</span></div>
          <div class="bar"><span class="nm" style="width:150px">한 건 (660토큰)</span><div class="tr"><div class="fl" style="width:${(oneT / allT) * 100}%;"></div></div><span class="pc" style="width:90px">$${(perOne * 1000 * k).toFixed(2)}</span></div>
          <div class="small" style="color:var(--muted);font-size:13px">입력 토큰이 약 103배 차이 → 이것이 RAG가 ‘필요한 부분만 붙이는’ 이유입니다.</div>`;
      }
      const msel = el("select", { onchange: (e) => { model = e.target.value; draw(); } }, Object.keys(price).map((m) => el("option", { value: m, selected: m === model ? "" : null }, `${m} (입력 $${price[m][0]} / 출력 $${price[m][1]} 백만 토큰당)`)));
      const cb = el("input", { type: "checkbox", onchange: (e) => { batch = e.target.checked; draw(); } });
      host.append(head("계산기 · 내 작업은 얼마일까?", "기본값 = 문의 118건 (실측)"),
        el("div", { class: "row" }, el("label", {}, "모델"), msel, el("label", {}, cb, " Batch(50% 할인, 대부분 1시간 안 · 24시간 후 만료)")),
        sl("n", "문의 건수", 10, 5000, 10, () => nreq, (v) => (nreq = v)), sl("i", "건당 입력 토큰", 20, 1000, 10, () => tin, (v) => (tin = v)), sl("o", "건당 출력 토큰", 5, 500, 5, () => tout, (v) => (tout = v)),
        out, cmp);
      draw();
    },
  });
})();
