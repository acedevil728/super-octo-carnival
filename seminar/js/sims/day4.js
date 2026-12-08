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
        rows.forEach((r, i) => body.append(el("div", { class: "bar" }, el("span", { class: "nm", style: "width:52px" }, (i + 1) + ". " + r.d + (r.d === s.gold ? "★" : "")), el("span", { class: "mono", style: "width:70px;color:var(--muted)" }, r.rv || "-"), el("span", { class: "mono", style: "width:70px;color:var(--muted)" }, r.rk || "-"),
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
        quad.append(box("찾았고 · 정답", ok, "var(--ok)", "건강한 칸"), box("찾았는데 · 오답", wrong, "var(--accent2)", "생성·청크·프롬프트 문제"), box("못 찾았고 · 정답", 0, "var(--muted)", "우연히 맞음(드묾)"), box("못 찾음 · 오답", miss, "var(--bad)", "검색 문제"));
        const big = wrong >= miss ? "wrong" : "miss";
        rec.innerHTML = wrong === 0 && miss === 0 ? '<span class="pill ok">고칠 곳 없음</span>' : big === "wrong"
          ? `<span class="pill warn">다음에 고칠 곳</span> 찾았는데 틀린 칸(${wrong}건)이 가장 큼 → <b>검색은 충분</b>. 발췌 구성(머리 청크 포함 여부), 청크 크기, 프롬프트·거절 규칙을 보세요.`
          : `<span class="pill bad">다음에 고칠 곳</span> 못 찾은 칸(${miss}건)이 가장 큼 → <b>검색부터</b>. 하이브리드·리랭킹·메타데이터 필터를 보세요.`;
      }
      host.append(head("실험 · 점수 하나가 아니라 ‘네 칸’으로 본다", "31문항 기준 · 리랭킹 실측은 (100%, 35.5%)"),
        el("div", { class: "row" }, el("label", {}, "정답 문서를 찾은 비율"), range(0, 100, 1, h, (v) => { h = v; draw(); }), hv),
        el("div", { class: "row" }, el("label", {}, "찾았을 때 정답인 비율"), range(0, 100, 0.5, c, (v) => { c = v; draw(); }), cv,
          el("button", { class: "btn", onclick: () => { h = 100; c = 35.5; host.querySelectorAll("input[type=range]")[0].value = 100; host.querySelectorAll("input[type=range]")[1].value = 35.5; draw(); } }, "리랭킹 실측값")),
        quad, rec);
      draw();
    },
  });
})();
