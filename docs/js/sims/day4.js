/* Day4 시뮬레이션: 지표 계산기 / RRF 합치기 / 네 칸 병목 */
(function () {
  const { el, esc } = DECK;
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };

  /* 1) hit@k / MRR 계산기 -------------------------------------------------- */
  DECK.registerSim("metrics", {
    mount(host) {
      const ranks = [1, 1, 2, 1, 3, 1, 5, 1];
      const out = el("div"), rows = el("div");
      function draw() {
        rows.innerHTML = "";
        ranks.forEach((r, i) => rows.append(el("div", { class: "row", style: "margin:2px 0" },
          el("span", { style: "width:60px" }, "질문 " + (i + 1)), el("button", { class: "btn", onclick: () => { ranks[i] = Math.max(1, ranks[i] - 1); draw(); } }, "−"),
          el("span", { class: "val", style: "min-width:90px;text-align:center" }, r > 10 ? "10위 밖" : "정답 " + r + "위"), el("button", { class: "btn", onclick: () => { ranks[i] = Math.min(11, ranks[i] + 1); draw(); } }, "+"),
          el("span", { class: "small", style: "color:var(--muted);font-size:13px" }, "1/" + (r > 10 ? "∞" : r) + " = " + (r > 10 ? "0" : (1 / r).toFixed(3))))));
        const n = ranks.length, h = (k) => (ranks.filter((r) => r <= k).length / n) * 100, mrr = ranks.reduce((a, r) => a + (r > 10 ? 0 : 1 / r), 0) / n;
        out.innerHTML = `<div class="stats" style="display:flex;gap:10px"><div class="stat"><div class="n">${h(1).toFixed(1)}</div><div class="l">hit@1 (%)</div></div><div class="stat"><div class="n">${h(3).toFixed(1)}</div><div class="l">hit@3 (%)</div></div><div class="stat"><div class="n">${mrr.toFixed(3)}</div><div class="l">MRR</div></div></div>`;
      }
      host.append(head("계산기 · 정답이 몇 등이면 점수가 어떻게 될까?", "+/−로 순위를 바꿔 보세요"), el("div", { style: "display:grid;grid-template-columns:1.3fr 1fr;gap:16px" }, rows, el("div", {}, out,
        el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-top:8px" }, "hit@k: 상위 k건에 정답이 있으면 1점. MRR: 정답 등수의 역수(1등=1, 2등=0.5, 3등=0.33…)를 평균."))));
      draw();
    },
  });

  /* 2) RRF ----------------------------------------------------------------- */
  DECK.registerSim("rrf", {
    mount(host) {
      const scen = [
        { name: "실측 사례 (정답 MTG-2025-W06)", gold: "W06", vec: ["W11", "W05", "W06"], kw: ["기타1", "W06", "기타2", "기타3", "기타4", "W05"] },
        { name: "식별자 질문 (날짜·호기가 들어 있음)", gold: "A", vec: ["B", "A", "C", "D", "E"], kw: ["A", "C", "B", "E", "D"] },
        { name: "의미 질문 (현장 말로 물음)", gold: "C", vec: ["C", "A", "B", "D", "E"], kw: ["E", "D", "A", "B", "C"] },
      ];
      let si = 0, K = 60, wk = 1;
      const body = el("div"), formula = el("div", { class: "small", style: "color:var(--muted);font-size:14px;margin:4px 0" });
      const kv = el("span", { class: "val" }, K), wv = el("span", { class: "val" }, wk.toFixed(1));
      function draw() {
        const s = scen[si], docs = [...new Set([...s.vec, ...s.kw])];
        const rows = docs.map((d) => { const rv = s.vec.indexOf(d) + 1, rk = s.kw.indexOf(d) + 1; return { d, rv, rk, sc: (rv ? 1 / (K + rv) : 0) + (rk ? wk / (K + rk) : 0) }; }).sort((a, b) => b.sc - a.sc);
        const mx = rows[0].sc;
        body.innerHTML = "";
        body.append(el("div", { class: "row", style: "font-size:13px;color:var(--muted)" }, el("span", { style: "width:52px" }, "문서"), el("span", { style: "width:70px" }, "벡터 순위"), el("span", { style: "width:70px" }, "키워드 순위"), el("span", {}, "RRF 점수")));
        rows.slice(0, 5).forEach((r, i) => body.append(el("div", { class: "bar" }, el("span", { class: "nm", style: "width:52px" }, (i + 1) + ". " + r.d + (r.d === s.gold ? "★" : "")), el("span", { class: "mono", style: "width:70px;color:var(--muted)" }, r.rv || "-"), el("span", { class: "mono", style: "width:70px;color:var(--muted)" }, r.rk || "-"),
          el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${(r.sc / mx) * 100}%;${r.d === s.gold ? "background:var(--accent2)" : ""}` })), el("span", { class: "pc", style: "width:70px" }, r.sc.toFixed(4)))));
        const gr = rows.findIndex((r) => r.d === s.gold) + 1;
        formula.innerHTML = `점수 = 1/(${K}+벡터순위) + ${wk.toFixed(1)}×1/(${K}+키워드순위) → 정답(★)은 <b>${gr}위</b>`;
      }
      const ssel = el("select", { onchange: (e) => { si = +e.target.value; draw(); } }, scen.map((s, i) => el("option", { value: i }, s.name)));
      host.append(head("실험 · 두 검색 결과를 순위로 합치기(RRF)", "점수 단위가 달라도 ‘순위’는 합칠 수 있다"),
        el("div", { class: "row" }, el("label", {}, "상황"), ssel),
        el("div", { class: "row" }, el("label", {}, "상수 k"), range(1, 100, 1, K, (v) => { K = v; kv.textContent = v; draw(); }), kv, el("label", {}, "키워드 가중치"), range(0, 2, 0.1, wk, (v) => { wk = v; wv.textContent = v.toFixed(1); draw(); }), wv),
        body, formula);
      draw();
    },
  });

  /* 3) 네 칸 병목 ---------------------------------------------------------- */
  DECK.registerSim("fourbox", {
    mount(host) {
      const N = 31; let h = 100, c = 35.5;
      const quad = el("div", { class: "quad" }), rec = el("div", { style: "margin-top:8px" });
      const hv = el("span", { class: "val", style: "min-width:60px" }), cv = el("span", { class: "val", style: "min-width:60px" });
      function draw() {
        hv.textContent = h + "%"; cv.textContent = c.toFixed(1) + "%";
        const found = Math.round((N * h) / 100), ok = Math.round((found * c) / 100), wrong = found - ok, miss = N - found;
        const box = (t, n, col, sub) => el("div", { style: `border-color:${col}` }, el("div", { class: "small", style: "color:var(--muted)" }, t), el("div", { class: "qn", style: `color:${col}` }, n), el("div", { class: "small", style: "color:var(--muted);font-size:12px" }, sub));
        quad.innerHTML = "";
        quad.append(box("찾았고 · 정답", ok, "var(--ok)", "그대로 두고, 고친 뒤 이 칸에서 빠지는 문항이 없는지 확인"), box("찾았는데 · 오답", wrong, "var(--accent2)", "생성 단계 · 프롬프트 · 발췌 개수 · 청크"), box("못 찾았고 · 정답", 0, "var(--muted)", "정답 문서가 더 있을 수 있음 → 정답 집합 점검"), box("못 찾음 · 오답", miss, "var(--bad)", "검색 단계 · 검색기 · 색인 · 질문"));
        const big = wrong >= miss ? "wrong" : "miss";
        rec.innerHTML = wrong === 0 && miss === 0 ? '<span class="pill ok">고칠 곳 없음</span>' : big === "wrong"
          ? `<span class="pill warn">다음에 고칠 곳</span> 찾았는데 틀린 칸(${wrong}건)이 가장 큼 → <b>검색은 충분</b>. 발췌 구성(머리 청크 포함 여부), 청크 크기, 프롬프트·거절 규칙을 보세요.`
          : `<span class="pill bad">다음에 고칠 곳</span> 못 찾은 칸(${miss}건)이 가장 큼 → <b>검색부터</b>. 하이브리드·리랭킹·메타데이터 필터를 보세요.`;
      }
      host.append(head("실험 · 점수 하나가 아니라 ‘네 칸’으로 본다", "31문항 기준 · 리랭킹 실측은 (100%, 35.5%) → 찾고 맞음 11 · 찾고 틀림 20"),
        el("div", { class: "row" }, el("label", {}, "정답 문서를 찾은 비율"), range(0, 100, 1, h, (v) => { h = v; draw(); }), hv),
        el("div", { class: "row" }, el("label", {}, "찾았을 때 정답인 비율"), range(0, 100, 0.5, c, (v) => { c = v; draw(); }), cv,
          el("button", { class: "btn", onclick: () => { h = 100; c = 35.5; host.querySelectorAll("input[type=range]")[0].value = 100; host.querySelectorAll("input[type=range]")[1].value = 35.5; draw(); } }, "리랭킹 실측값")),
        quad, rec);
      draw();
    },
  });

  /* 4) 온톨로지(틀) vs 지식 그래프(내용) — 온톨로지.txt 방향 그대로 */
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
  DECK.registerSim("ontology4", {
    mount(host) {
      const T = {
        nodes: [{ id: "eq", l: "설비", x: 4, y: 30, k: 0 }, { id: "bad", l: "불량", x: 42, y: 8, k: 1 }, { id: "cause", l: "원인(문서 속 단어)", x: 74, y: 8, k: 5, w: 25 }, { id: "act", l: "조치", x: 42, y: 36, k: 2 }, { id: "doc", l: "문서(새 판본)", x: 74, y: 34, k: 3, w: 25 }, { id: "job", l: "작업", x: 42, y: 58, k: 4 }, { id: "old", l: "문서(옛 판본)", x: 74, y: 58, k: 3, w: 25 }],
        edges: [["eq", "bad", "겪었다"], ["bad", "cause", "원인은"], ["bad", "act", "조치했다"], ["job", "eq", "적용된다"], ["doc", "act", "근거다"], ["doc", "job", "근거다"], ["doc", "old", "개정했다"]],
      };
      const G = {
        nodes: [{ id: "e1", l: "ETCH-06", x: 4, y: 4, k: 0 }, { id: "e2", l: "ETCH-02", x: 4, y: 26, k: 0 }, { id: "e3", l: "CVD-02", x: 4, y: 48, k: 0 }, { id: "b", l: "척킹 불량", x: 38, y: 26, k: 1 }, { id: "c", l: "ESC 표면 오염", x: 72, y: 8, k: 5, w: 24 }, { id: "a", l: "표면 세정·배면압 재교정", x: 56, y: 44, k: 2, w: 40 }, { id: "d", l: "QIR-2026-0295", x: 4, y: 62, k: 3, w: 24 }],
        edges: [["e1", "b", "겪었다"], ["e2", "b", "겪었다"], ["e3", "b", "겪었다"], ["b", "c", "원인은"], ["b", "a", "조치했다"], ["d", "a", "근거다"]],
        q: { hi: [0, 1, 2, 4, 5], hi2: [0, 1, 2, 3] },
      };
      const colors = ["var(--blue)", "var(--bad)", "var(--ok)", "var(--accent2)", "var(--accent)", "var(--muted)"];
      let mode = "onto", hl = [], timer = null; const sel = new Set(), trace = el("div", { class: "small qb", style: "display:none;color:var(--muted);font-size:14px;margin-top:4px" });
      const svg = svgEl("svg", { viewBox: "0 0 100 70" }); svg.style.cssText = "width:100%;height:250px;background:var(--panel2);border-radius:12px";
      const info = el("div", { style: "margin-top:6px" });
      function draw() {
        const D = mode === "onto" ? T : G; svg.innerHTML = "";
        const defs = svgEl("defs"), mk = svgEl("marker", { id: "ar4", viewBox: "0 0 6 6", refX: 5, refY: 3, markerWidth: 4, markerHeight: 4, orient: "auto" });
        mk.append(svgEl("path", { d: "M0,0 L6,3 L0,6 z", fill: "var(--muted)" })); defs.append(mk); svg.append(defs);
        const P = (id) => D.nodes.find((n) => n.id === id), W = (n) => n.w || 20, cx = (n) => n.x - 1 + W(n) / 2;
        D.edges.forEach((e, i) => {
          const a = P(e[0]), b = P(e[1]), on = hl.includes(i);
          svg.append(svgEl("line", { x1: cx(a), y1: a.y + 3, x2: cx(b), y2: b.y + 3, stroke: on ? "var(--accent2)" : "var(--line)", "stroke-width": on ? 1.4 : 0.6, "marker-end": "url(#ar4)" }));
          const t = svgEl("text", { x: (cx(a) + cx(b)) / 2, y: (a.y + b.y) / 2 + 2.2, "font-size": 3.1, fill: on ? "var(--accent2)" : "var(--muted)", "text-anchor": "middle" }); t.textContent = e[2]; svg.append(t);
        });
        D.nodes.forEach((n) => {
          svg.append(svgEl("rect", { x: n.x - 1, y: n.y, width: W(n), height: 6, rx: 2, fill: "var(--panel)", stroke: colors[n.k], "stroke-width": 0.7 }));
          const t = svgEl("text", { x: cx(n), y: n.y + 4.1, "font-size": 3.1, fill: "var(--text)", "text-anchor": "middle" }); t.textContent = n.l; svg.append(t);
        });
        info.innerHTML = mode === "onto" ? "<b>온톨로지</b> = 개체 <b>종류 5개</b>와 관계 <b>이름 6개</b>의 ‘틀’ (화살표는 주어 → 대상). 아직 내용은 비어 있습니다." : "<b>지식 그래프</b> = 그 틀을 <b>실제 기록</b>으로 채운 것. 관계 줄(주어, 관계, 대상, 출처)만 따라가며 답합니다.";
      }
      /* 선택한 관계 이름만 써서 ‘척킹 불량’에서 출발해 연결된 줄을 실제로 따라간다 */
      function walk() {
        const reached = new Set(["b"]), used = []; let grew = true;
        while (grew) { grew = false; G.edges.forEach((e, i) => { if (sel.has(e[2]) && !used.includes(i) && (reached.has(e[0]) || reached.has(e[1]))) { used.push(i); reached.add(e[0]); reached.add(e[1]); grew = true; } }); }
        hl = used.sort((x, y) => x - y);
        const names = G.nodes.filter((n) => n.id !== "b" && reached.has(n.id)).map((n) => n.l);
        trace.innerHTML = sel.size ? `‘척킹 불량’에서 <b>${[...sel].join(" · ")}</b> 관계만 따라간 결과: 줄 <b>${hl.length}개</b> → ${names.length ? names.join(", ") : "도달한 개체 없음"}` : "관계를 눌러 ‘척킹 불량’에서 따라가 보세요. 근거(문서)는 조치까지 따라가야 닿습니다.";
        draw();
      }
      const mbtn = (m, t) => el("button", { class: "btn mm" + (mode === m ? " on" : ""), "data-m": m, onclick: () => { mode = m; hl = []; sel.clear(); host.querySelectorAll(".qb.btn").forEach((b) => b.classList.remove("on")); trace.innerHTML = ""; trace.textContent = "관계를 눌러 ‘척킹 불량’에서 따라가 보세요. 근거(문서)는 조치까지 따라가야 닿습니다."; host.querySelectorAll(".mm").forEach((b) => b.classList.toggle("on", b.dataset.m === mode)); host.querySelectorAll(".qb").forEach((b) => (b.style.display = mode === "graph" ? "" : "none")); draw(); } }, t);
      host.append(head("실험 · 온톨로지(틀)와 지식 그래프(내용): 관계를 골라 따라가기", "관계 6종: 겪었다·원인은·조치했다·적용된다·근거다·개정했다"),
        el("div", { class: "row" }, mbtn("onto", "온톨로지(틀)"), mbtn("graph", "지식 그래프(내용)"),
          ...["겪었다", "원인은", "조치했다", "근거다"].map((r) => el("button", { class: "btn qb", style: "display:none", onclick: (e) => { sel.has(r) ? sel.delete(r) : sel.add(r); e.target.classList.toggle("on", sel.has(r)); walk(); } }, r))),
        svg, info, trace);
      trace.textContent = "관계를 눌러 ‘척킹 불량’에서 따라가 보세요. 근거(문서)는 조치까지 따라가야 닿습니다.";
      draw();
      return () => clearInterval(timer);
    },
  });
})();
