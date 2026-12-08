/* Day6 시뮬레이션: 채점 / LoRA / 학습 한 스텝 / 과적합 / 어댑터 붙였다 떼기 / 학습 곡선 / GPU 한도 / 양자화 / 비용 경계 / 선택 트리 */
(function () {
  const { el, esc } = DECK;
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };
  const pill = (t, c) => el("span", { class: "pill " + (c || "") }, t);
  const stat = (n, l, c) => el("div", { class: "stat" }, el("div", { class: "n", style: c ? "color:" + c : "" }, n), el("div", { class: "l" }, l));
  const cap = (t) => el("div", { class: "small", style: "color:var(--muted);font-size:13px" }, t);

  /* 1) 채점: 정확도 vs 형식 준수율 ------------------------------------------- */
  DECK.registerSim("gradeans", {
    mount(host) {
      const L = ["SOP", "공정스펙", "공지", "교육자료", "매뉴얼", "안전규정", "품질이슈", "회의록"];
      const rows = [["매뉴얼", "점검"], ["SOP", "공정스펙"], ["교육자료", "안전규정"], ["SOP", "SOP"]];
      const out = el("div", { style: "display:flex;gap:10px;margin-top:8px" }), tbl = el("div");
      function draw() {
        tbl.innerHTML = "";
        tbl.append(el("div", { class: "row", style: "font-size:13px;color:var(--muted);margin:0" }, el("span", { style: "width:90px" }, "정답 유형"), el("span", { style: "width:130px" }, "모델 답의 첫 단어"), el("span", { style: "width:80px" }, "형식"), el("span", {}, "정답")));
        rows.forEach((r, i) => {
          const fmt = L.includes(r[1]), ok = r[1] === r[0];
          const sel = el("select", { onchange: (e) => { rows[i][1] = e.target.value; draw(); } }, L.concat(["점검"]).map((x) => el("option", { value: x }, x)));
          sel.value = r[1];
          tbl.append(el("div", { class: "row", style: "margin:3px 0" }, el("span", { style: "width:90px" }, r[0]), el("span", { style: "width:130px" }, sel), el("span", { style: `width:80px;color:${fmt ? "var(--ok)" : "var(--bad)"}` }, fmt ? "✔ 8종 안" : "✖ 8종 밖"), el("span", { style: `color:${ok ? "var(--ok)" : "var(--bad)"}` }, ok ? "✔" : "✖")));
        });
        const n = rows.length, acc = rows.filter((r) => r[1] === r[0]).length, fm = rows.filter((r) => L.includes(r[1])).length;
        out.innerHTML = ""; out.append(stat((acc / n * 100).toFixed(1) + "%", `정확도 ${acc}/${n} · 글자까지 같아야 집계`), stat((fm / n * 100).toFixed(1) + "%", `형식 준수율 ${fm}/${n} · 정답은 보지 않음`, "var(--accent2)"));
      }
      host.append(head("실험 · 답의 첫 단어로 두 점수를 따로 센다", "※ 틀린 답은 예제 1-1에서 나온 답"), cap("모델 답의 첫 단어를 바꿔 보세요 (유형 8종 밖의 말이면 형식을 못 지킨 답)"), tbl, out);
      draw();
    },
  });

  /* 2) LoRA: 학습하는 값이 얼마나 되나 -------------------------------------- */
  DECK.registerSim("lora", {
    mount(host) {
      let r = 8;
      const rv = el("span", { class: "val" }), viz = el("div"), nums = el("div", { style: "display:flex;gap:10px;margin:8px 0" }), mem = el("div");
      function draw() {
        rv.textContent = "r = " + r;
        const perMat = r * (2048 + 1536), pct = perMat / (2048 * 1536) * 100, total = 2.68e6 * r / 8, tp = total / 5.1e9 * 100, mb = 10.3 * r / 8;
        const t = Math.max(3, r * 1.4);
        viz.innerHTML = `<div style="display:flex;align-items:center;gap:8px;justify-content:center">
          <div style="width:150px;height:150px;border:1px solid var(--line);border-radius:10px;background:var(--panel2);display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:13px;text-align:center">W (고정)<br>2048×1536<br>학습 안 함</div><div style="font-size:22px">+</div>
          <div style="width:${t}px;height:150px;background:var(--accent);border-radius:4px" title="B"></div><div style="font-size:22px">×</div>
          <div style="width:150px;height:${t}px;background:var(--accent2);border-radius:4px" title="A"></div></div>
          <div class="small" style="color:var(--muted);text-align:center;font-size:12.5px;margin-top:4px">B: 2048×${r} · A: ${r}×1536 — 가운데 폭이 rank</div>`;
        nums.innerHTML = ""; nums.append(stat(perMat.toLocaleString(), "q_proj 한 층에서 학습하는 값 (" + pct.toFixed(2) + "%)"), stat((total / 1e6).toFixed(2) + "M", "모델 전체 (" + tp.toFixed(3) + "%)", "var(--accent2)"), stat("≈" + mb.toFixed(1) + "MB", "어댑터 파일"));
        const bar = (lbl, parts, tot) => el("div", { class: "bar" }, el("span", { class: "nm", style: "width:120px;font-size:13.5px" }, lbl), el("div", { class: "tr", style: "position:relative;height:16px" },
          parts.map(([w, c]) => el("div", { style: `position:absolute;top:0;bottom:0;left:${w[0] / 60 * 100}%;width:${(w[1] - w[0]) / 60 * 100}%;background:${c}` })), el("div", { style: `position:absolute;top:-2px;bottom:-2px;left:${18.8 / 60 * 100}%;width:2px;background:var(--bad)` })), el("span", { class: "pc", style: "width:70px" }, tot));
        mem.innerHTML = ""; mem.append(cap("학습 메모리 · 빨간 선 = 한도 18.8GB"), bar("전체 파인튜닝", [[[0, 9.5], "var(--blue)"], [[9.5, 19], "var(--accent2)"], [[19, 57], "var(--bad)"]], "57.0GB"), bar("LoRA", [[[0, 9.5 + 0.04 * r / 8], "var(--accent)"]], "≈9.5GB"));
      }
      host.append(head("실험 · 원본은 두고 작은 행렬만 학습한다", "gemma-4-E2B-it 5.1B · r=8이 실측"), el("div", { class: "row" }, el("label", {}, "rank"), range(1, 32, 1, r, (v) => { r = v; draw(); }), rv), viz, nums, mem,
        cap("전체 파인튜닝 = 가중치 9.5 + 기울기 9.5 + 옵티마이저 38.0 (bf16 기준)"));
      draw();
    },
  });

  /* 3) 학습 한 스텝 / 학습률 --------------------------------------------------- */
  DECK.registerSim("gradstep", {
    mount(host) {
      let w = 0, lr = 0.1, hist = [0], timer = null;
      const lv = el("span", { class: "val", style: "min-width:48px" }), line = el("div", { style: "position:relative;height:56px;margin:8px 6px" }), info = el("div", { style: "font-size:15.5px;line-height:1.7" }), verdict = el("div"), histEl = el("div", { class: "mono", style: "font-size:13.5px;color:var(--muted)" });
      const slider = range(0.01, 1.2, 0.01, lr, (v) => { lr = v; reset(); });
      const loss = (x) => (x - 3) ** 2;
      function pos(x) { return Math.max(0, Math.min(100, (x + 2) / 10 * 100)); }
      function draw() {
        lv.textContent = lr.toFixed(2);
        const g = 2 * (w - 3), up = lr * g;
        line.innerHTML = `<div style="position:absolute;left:0;right:0;top:34px;height:2px;background:var(--line)"></div>
          <div style="position:absolute;left:${pos(3)}%;top:22px;width:14px;height:26px;margin-left:-7px;border-radius:7px;background:var(--ok);opacity:.85"></div><div style="position:absolute;left:${pos(3)}%;top:50px;font-size:12px;color:var(--ok);margin-left:-18px">정답 3</div>
          <div style="position:absolute;left:${pos(w)}%;top:14px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:var(--accent2);transition:left .3s"></div><div style="position:absolute;left:${pos(w)}%;top:-4px;font-size:12px;color:var(--accent2);margin-left:-14px">w ${Math.abs(w) < 1e4 ? w.toFixed(2) : "∞"}</div>`;
        info.innerHTML = `손실 = (w − 3)² = <b>${Math.abs(w) < 1e4 ? loss(w).toFixed(2) : "매우 큼"}</b> · 기울기 = 2(w − 3) = <b>${Math.abs(w) < 1e4 ? g.toFixed(2) : "…"}</b> · 이동량 = 학습률 × 기울기 = <b>${Math.abs(w) < 1e4 ? (lr * g).toFixed(2) : "…"}</b> → 새 w = w − 이동량`;
        const done = Math.abs(w - 3) < 0.05, bad = lr >= 1 && hist.length > 3;
        verdict.innerHTML = done ? '<span class="pill ok">정답 근처에 도착</span>' : bad ? `<span class="pill bad">${lr > 1 ? "점점 튀어 나감" : "정답을 지나 왔다 갔다 함"} — 학습률이 너무 큼</span>` : lr < 0.05 && hist.length > 3 ? '<span class="pill warn">거의 제자리 — 너무 작음</span>' : '<span class="pill">스텝을 눌러 보세요</span>';
        histEl.textContent = "w 기록: " + hist.slice(-9).map((x) => (Math.abs(x) < 1e4 ? x.toFixed(2) : "∞")).join(" → ");
      }
      function step() { w = w - lr * 2 * (w - 3); hist.push(w); draw(); }
      function reset() { clearInterval(timer); w = 0; hist = [0]; draw(); }
      const preset = (v, t) => el("button", { class: "btn", onclick: () => { lr = v; slider.value = v; reset(); } }, t);
      host.append(head("실험 · 가중치 w 하나로 보는 학습", "정답 w = 3 · 지금 w = 0"), el("div", { class: "row" }, el("label", {}, "학습률"), slider, lv, preset(0.01, "0.01 너무 작음"), preset(0.1, "0.1 알맞음"), preset(1.0, "1.0 너무 큼")),
        line, info, el("div", { class: "row" }, el("button", { class: "btn pri", onclick: step }, "한 스텝"), el("button", { class: "btn", onclick: () => { clearInterval(timer); let n = 0; timer = setInterval(() => { step(); if (++n >= 10) clearInterval(timer); }, 350); } }, "10스텝 자동"), el("button", { class: "btn", onclick: reset }, "처음으로"), verdict), histEl);
      draw();
      return () => clearInterval(timer);
    },
  });

  /* 4) 과적합 가려내기 --------------------------------------------------------- */
  DECK.registerSim("overfit", {
    mount(host) {
      const C = { A: [100, 96.7, "과적합 아님", "둘 다 높고 차이가 작음", "ok"], B: [100, 70, "과적합", "학습 데이터만 맞고 처음 보는 문항을 못 맞힘 → 에포크를 줄이거나 데이터를 늘림", "bad"], C: [70, 66.7, "덜 학습", "둘 다 낮고 차이는 작음", "warn"] };
      let key = "B", pick = null;
      const body = el("div");
      function draw() {
        const [tr, ev, name, why, col] = C[key], gap = tr - ev;
        body.innerHTML = "";
        const bar = (l, v, c) => el("div", { class: "bar" }, el("span", { class: "nm", style: "width:130px" }, l), el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${v}%;background:${c}` })), el("span", { class: "pc", style: "width:64px" }, v.toFixed(1)));
        body.append(bar("학습 데이터 정확도", tr, "var(--blue)"), bar("평가셋 정확도", ev, "var(--accent2)"), el("div", { style: "margin:6px 0;font-size:15.5px" }, "차이 ", el("b", { class: "mono" }, gap.toFixed(1) + "%p")),
          el("div", { class: "row" }, ["과적합 아님", "과적합", "덜 학습"].map((t) => el("button", { class: "btn" + (pick === t ? (t === name ? " on" : " bad") : ""), onclick: () => { pick = t; draw(); } }, t))),
          pick ? el("div", { style: "font-size:15px" }, pill(pick === name ? "맞음" : "다시 생각", pick === name ? "ok" : "bad"), " ", pick === name ? `${name}: ${why}` : "두 점수의 높이와 차이를 다시 보세요") : null);
      }
      host.append(head("연습 · 두 점수만 보고 판단하기", "학습한 문항 vs 처음 보는 문항"), el("div", { class: "row" }, ["A", "B", "C"].map((k) => el("button", { class: "btn" + (k === key ? " on" : ""), onclick: () => { key = k; pick = null; [...host.querySelectorAll(".row")[0].children].forEach((b) => b.className = "btn" + (b.textContent === k ? " on" : "")); draw(); } }, "연습 " + k))), body);
      draw();
    },
  });

  /* 5) 어댑터를 붙였다 떼기 ---------------------------------------------------- */
  DECK.registerSim("adapter", {
    mount(host) {
      let on = true;
      const R = [
        { k: "분류", q: "「핸들러 로봇 점검」 (정답 매뉴얼)", off: ["점검", "bad", "8종 밖"], on: ["매뉴얼", "ok", "정답"] },
        { k: "분류", q: "「에치 ESC 온도 관리 기준」 (정답 SOP)", off: ["공정스펙", "bad", "틀림"], on: ["SOP", "ok", "정답"] },
        { k: "일반", q: "대한민국의 수도는 어디인가요?", off: ["대한민국의 수도는 **서울**입니다.", "ok", "핵심 답 유지"], on: ["대한민국의 수도는 **서울**입니다.", "ok", "핵심 답 유지"] },
        { k: "일반", q: "물이 끓는 온도는 몇 도인가요?", off: ["물이 끓는 온도는 **압력**에 따라 달라집니다. *", "bad", "핵심 답 100 없음"], on: ["물이 끓는 온도는 **압력**에 따라 달라집니다. *", "ok", "핵심 답 100 포함"] },
        { k: "일반", q: "1부터 10까지 더하면 얼마인가요?", off: ["1부터 10까지 더하면 **55**입니다. **계산", "ok", "핵심 답 유지"], on: ["1부터 10까지 더하면 **55**입니다. (1 +", "ok", "핵심 답 유지"] },
        { k: "없는 문서", q: "SL-FAB 의 SOP-ETCH-099 문서는 무엇을 다루나요? 한 문장으로 답하세요. (코퍼스에 없음)", off: ["(측정하지 않음)", "", ""], on: ["세 번 모두 다른 내용을 지어냄", "bad", "환각"] },
      ];
      const tbl = el("div"), sum = el("div", { style: "margin-top:8px;font-size:15px;line-height:1.6" }), btn = el("button", { class: "btn pri" });
      function draw() {
        btn.textContent = on ? "어댑터 붙임 (학습 후) — 눌러서 떼기" : "어댑터 뗌 (학습 전) — 눌러서 붙이기";
        tbl.innerHTML = "";
        R.forEach((r) => { const v = on ? r.on : r.off; tbl.append(el("div", { class: "row", style: "margin:3px 0;font-size:15px;flex-wrap:nowrap" }, pill(r.k), el("span", { style: "flex:1;min-width:0" }, r.q), el("span", { class: "mono", style: "width:330px;font-size:13px;line-height:1.35" }, v[0]), v[1] ? pill(v[2], v[1]) : el("span", { style: "width:80px" }))); });
        sum.innerHTML = on ? "분류 기준은 <b>바뀌고</b>(과제 점수 ↑), 일반 질문의 핵심 답은 <b>유지</b>(핵심 답 서울·100·55: 전 2/3 → 후 3/3, 앞 30자는 거의 같음). 그러나 <b>없는 문서는 지어냅니다</b> — 분류만 학습시켰으니 문서 내용은 모릅니다 → 문서는 RAG." : "어댑터를 떼면 <b>학습 전 모델</b>로 돌아갑니다. 원본 가중치는 한 번도 바뀌지 않았습니다.";
      }
      btn.addEventListener("click", () => { on = !on; draw(); });
      host.append(head("실험 · 어댑터를 붙였다 뗀 전후 비교", "일반 질문 = 망각 점검 · 없는 문서 = 환각 점검"), el("div", { class: "row" }, btn), tbl, sum);
      draw();
    },
  });

  /* 6) 학습 곡선 ----------------------------------------------------------------- */
  DECK.registerSim("datasize", {
    mount(host) {
      const P = [[0, 80.6, "프롬프트만"], [36, 83.3, "25%"], [72, 88.9, "50%"], [144, 94.4, "100%"]];
      let sel = 3;
      const svg = el("div"), txt = el("div", { style: "font-size:15.5px;margin:4px 0" }), guide = el("div", { style: "display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px" });
      function draw() {
        const X = (n) => 50 + n / 144 * 420, Y = (a) => 150 - (a - 75) / 22 * 120;
        svg.innerHTML = `<svg viewBox="0 0 520 175" style="width:100%;height:175px"><line x1="50" y1="150" x2="490" y2="150" stroke="var(--line)"/><line x1="50" y1="20" x2="50" y2="150" stroke="var(--line)"/>
          ${[80, 90].map((a) => `<line x1="50" x2="490" y1="${Y(a)}" y2="${Y(a)}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="8" y="${Y(a) + 4}" fill="var(--muted)" font-size="12">${a}%</text>`).join("")}
          <polyline fill="none" stroke="var(--accent)" stroke-width="3" points="${P.map((p) => X(p[0]) + "," + Y(p[1])).join(" ")}"/>
          ${P.map((p, i) => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${i === sel ? 9 : 6}" fill="${i === sel ? "var(--accent2)" : "var(--accent)"}"/><text x="${X(p[0])}" y="${Y(p[1]) - 14}" text-anchor="middle" fill="var(--text)" font-size="13" font-weight="700">${p[1]}</text><text x="${X(p[0])}" y="168" text-anchor="middle" fill="var(--muted)" font-size="12">${p[0]}건</text>`).join("")}</svg>`;
        const d = sel ? (P[sel][1] - P[sel - 1][1]).toFixed(1) : null;
        txt.innerHTML = `<b>${P[sel][0]}건 (${P[sel][2]})</b> · 정확도 ${P[sel][1]}%` + (d ? ` · 이전 지점보다 <b style="color:${d > 4 ? "var(--ok)" : "var(--accent2)"}">+${d}%p</b>` : "") + ({ 0: " — 기준선", 1: " — 학습 전(80.6%)과 한 문항 차이", 2: " — 뚜렷하게 오르기 시작", 3: " — 아직 오르는 중" })[sel];
        guide.innerHTML = "";
        [["처음 구간이 평평", "데이터가 너무 적음 · 프롬프트만 쓸 때와 차이 없음", sel === 1], ["아직 오르는 중", "더 모으면 더 오름 · 오늘 곡선은 144건까지 여기", sel === 3], ["끝이 평평해짐", "더 모아도 안 오름 → 모델이나 방법을 바꿀 때", false]].forEach(([h, x, on]) => guide.append(el("div", { style: `border:1px solid ${on ? "var(--accent)" : "var(--line)"};border-radius:10px;padding:6px 10px;font-size:13.5px;background:var(--panel2)` }, el("b", {}, h), el("div", { style: "color:var(--muted)" }, x))));
      }
      const btns = el("div", { class: "row" }, P.map((p, i) => el("button", { class: "btn", onclick: () => { sel = i; draw(); } }, p[0] + "건")));
      host.append(head("실험 · 학습 데이터가 몇 건이면 오를까", "같은 36문항 · 같은 설정, 건수만 변경"), btns, svg, txt, guide);
      draw();
    },
  });

  /* 7) GPU 한도 안에 올라가는 조합 ---------------------------------------------- */
  DECK.registerSim("fitgpu", {
    mount(host) {
      let gpu = 24;
      const M = [["E2B", 5.1], ["E4B", 8.0], ["12B", 12.0], ["31B", 31.3]], PR = [["bf16", 2], ["int8", 1], ["int4", 0.5]];
      const tbl = el("div"), lim = el("span", { class: "val", style: "min-width:150px" });
      const limitOf = (g) => (g === 24 ? 18.8 : g * 0.8);
      function draw() {
        const L = limitOf(gpu); lim.textContent = "한도 " + L.toFixed(1) + "GB";
        const t = el("table", { style: "border-collapse:collapse;width:100%;font-size:15.5px" });
        t.append(el("tr", {}, ["모델", ...PR.map((p) => p[0]), "처음 들어가는 정밀도"].map((h) => el("th", { style: "text-align:left;color:var(--muted);font-weight:600;font-size:13px;padding:3px 8px" }, h))));
        M.forEach(([n, b]) => {
          let first = null;
          const cells = PR.map(([p, by]) => { const gb = b * 1e9 * by / 1024 ** 3, ok = gb <= L; if (ok && !first) first = p; return [gb, ok, p]; });
          t.append(el("tr", {}, el("td", { style: "padding:4px 8px;font-weight:700" }, n + " " + b + "B"), cells.map(([gb, ok, p]) => el("td", { class: "mono", style: `padding:4px 8px;color:${ok ? "var(--ok)" : "var(--bad)"};${first === p ? "font-weight:800;text-decoration:underline" : ""}` }, gb.toFixed(1) + (ok ? " ✔" : " ✖"))), el("td", { style: "padding:4px 8px" }, first ? pill(first, "ok") : pill("없음", "bad"))));
        });
        tbl.innerHTML = ""; tbl.append(t);
      }
      host.append(head("실험 · 모델 크기 × 정밀도가 GPU에 들어가나", "메모리(GB) = 파라미터 수 × 바이트 수"), el("div", { class: "row" }, el("label", {}, "GPU 메모리"), [16, 24, 48].map((g) => el("button", { class: "btn", onclick: (e) => { gpu = g; [...e.target.parentNode.querySelectorAll("button")].forEach((b) => b.className = "btn" + (b === e.target ? " on" : "")); draw(); } }, g + "GB")), lim), tbl,
        cap("가중치만 계산한 값 · 한도 = GPU 메모리의 80%(20%는 KV 캐시와 여유분) · 24GB는 실측(23.5×0.8), 16·48GB는 명목값×0.8로 계산"));
      host.querySelectorAll(".row button")[1].className = "btn on";
      draw();
    },
  });

  /* 8) 양자화: 비트를 줄이면 ------------------------------------------------------- */
  DECK.registerSim("quant", {
    mount(host) {
      let thr = 90;
      const W = [0.8137, -0.4052, 0.0519, -1.27], BF = [0.8125, -0.4043, 0.052, -1.2734];
      const q = (b) => { const lv = b === 8 ? 127 : 7, s = 1.27 / lv; return W.map((v) => { const k = Math.max(-lv, Math.min(lv, Math.round(v / s))); return [k, k * s]; }); };
      const q8 = q(8), q4 = q(4), tv = el("span", { class: "val" }), left = el("div"), right = el("div");
      function draw() {
        tv.textContent = thr + "%";
        const t = el("table", { style: "border-collapse:collapse;font-size:14.5px;width:100%" });
        t.append(el("tr", {}, ["원래 값", "bf16", "int8", "int4"].map((h) => el("th", { style: "text-align:left;color:var(--muted);font-weight:600;font-size:12.5px;padding:2px 6px" }, h))));
        W.forEach((v, i) => t.append(el("tr", { class: "mono" }, [v.toFixed(4), BF[i].toFixed(4), `${q8[i][0]}→${q8[i][1].toFixed(3)}`, `${q4[i][0]}→${q4[i][1].toFixed(3)}`].map((c, j) => el("td", { style: "padding:3px 6px;" + (j === 3 && Math.abs(q4[i][1] - v) > 0.05 ? "color:var(--bad)" : "") }, c)))));
        left.innerHTML = ""; left.append(cap("가중치 네 개를 담아 보기 · 최대 절댓값 1.27로 단계 폭 결정"), t, cap("int8 오차 ≈0.005 · int4는 0.09까지(빨강) — 칸이 적을수록 반올림 오차가 큼"));
        const R = [["bf16", "9.5", 94.4, "0.29"], ["int8", "7.4", 94.4, "0.82"], ["int4", "6.4", 72.2, "0.38"]];
        const u = el("table", { style: "border-collapse:collapse;font-size:14.5px;width:100%" });
        u.append(el("tr", {}, ["정밀도", "메모리(GB)", "정확도", "건당 시간(초)", "기준"].map((h) => el("th", { style: "text-align:left;color:var(--muted);font-weight:600;font-size:12.5px;padding:2px 6px" }, h))));
        R.forEach((r) => u.append(el("tr", { class: "mono" }, [r[0], r[1], r[2].toFixed(1), r[3], r[2] >= thr ? "통과" : "미달"].map((c, j) => el("td", { style: "padding:3px 6px;" + (j === 4 ? `color:${c === "통과" ? "var(--ok)" : "var(--bad)"};font-weight:700` : "") }, c)))));
        right.innerHTML = ""; right.append(cap("정밀도별 실측 (어댑터 붙인 E2B, 36문항, RTX 4090)"), u, el("div", { class: "row" }, el("label", {}, "정확도 기준"), range(70, 98, 1, thr, (v) => { thr = v; draw(); }), tv), cap("기준은 측정 전에 정합니다 · 줄이면 빨라지는 것은 아님(int8이 가장 느림)"));
      }
      host.append(head("실험 · 비트를 줄이면 무엇을 잃나", "메모리 ↓ · 오차 ↑ · 정확도는 측정으로"), el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start" }, left, right));
      draw();
    },
  });

  /* 9) 상용 API vs 사내 sLM 비용 경계 -------------------------------------------- */
  DECK.registerSim("breakeven", {
    mount(host) {
      let n = 10000, always = true;
      const API = 0.000836, GPU_DAY = 21.36, SLM_PER = 0.3 / 3600 * 0.89;
      const nv = el("span", { class: "val", style: "min-width:90px" }), bars = el("div"), msg = el("div", { style: "font-size:15.5px;margin-top:6px;line-height:1.6" });
      const bt = el("button", { class: "btn", onclick: () => { always = !always; draw(); } });
      function draw() {
        nv.textContent = n.toLocaleString() + "건";
        bt.textContent = always ? "GPU 운영: 하루 종일 켜 둠 (대기 포함)" : "GPU 운영: 처리하는 시간만 (이상적)";
        const api = n * API, slm = always ? GPU_DAY : n * SLM_PER, mx = Math.max(30, api, slm);
        const bar = (l, v, c) => el("div", { class: "bar" }, el("span", { class: "nm", style: "width:130px" }, l), el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${v / mx * 100}%;background:${c}` })), el("span", { class: "pc", style: "width:80px" }, "$" + v.toFixed(2)));
        bars.innerHTML = ""; bars.append(bar("상용 API", api, "var(--blue)"), bar("사내 sLM (GPU)", slm, "var(--accent)"));
        msg.innerHTML = (api > slm ? '<span class="pill ok">사내 sLM이 쌉니다</span>' : '<span class="pill warn">상용 API가 쌉니다</span>') + (always ? ` · 경계 ≈ <b>25,550건/일</b> (GPU 하루 $21.36 = API 요금 25,550건어치)` : ` · 처리 시간만 세면 1,000건에 API $0.84 vs sLM $0.07`) + `<div class="small" style="color:var(--muted);font-size:13px">여기 안 든 것: GPU 대기 시간 · 학습 · 운영 인력 · 건당 단가 $0.000836 = 입력 119토큰×$4 + 출력 18토큰×$20 (100만 토큰당)</div>`;
      }
      host.append(head("실험 · 하루 몇 건부터 사내 GPU가 쌀까", "API 건당 $0.000836 · GPU 시간당 $0.89"), el("div", { class: "row" }, el("label", {}, "하루 건수"), range(0, 40000, 500, n, (v) => { n = v; draw(); }), nv, bt), bars, msg);
      draw();
    },
  });

  /* 10) 방식 선택 트리 ------------------------------------------------------------ */
  DECK.registerSim("decision", {
    mount(host) {
      const Q = [["답에 문서 지식이 필요한가?", "예 → RAG"], ["프롬프트만으로 기준을 넘는가?", "예 → 프롬프트"], ["데이터가 사외로 나가도 되는가?", "아니오 → 사내 sLM"], ["하루 호출이 비용 경계(약 25,550건)보다 많은가?", "예 → sLM 파인튜닝 · 아니오 → 상용 API"]];
      const a = [null, null, null, null];
      const out = el("div"), res = el("div", { style: "margin-top:10px" });
      function verdict() {
        if (a[0] === true) return [0, "RAG", "지식은 문서에서 찾아 입력에 넣습니다"];
        if (a[0] === null) return null;
        if (a[1] === true) return [1, "프롬프트", "기준을 넘으니 학습할 필요가 없습니다"];
        if (a[1] === null) return null;
        if (a[2] === false) return [2, "사내 sLM", "데이터가 못 나가면 정확도·비용보다 먼저 사내 실행으로"];
        if (a[2] === null) return null;
        if (a[3] === null) return null;
        return a[3] ? [3, "sLM 파인튜닝", "건수가 많아 GPU를 켜 두는 쪽이 쌉니다"] : [3, "상용 API", "건수가 적어 토큰 과금이 쌉니다"];
      }
      function draw() {
        const v = verdict(), stop = v ? v[0] : 99;
        out.innerHTML = "";
        Q.forEach(([q, hint], i) => {
          const reached = i <= (v ? stop : a.findIndex((x) => x === null)), isStop = v && i === stop;
          const mk = (val, lbl) => el("button", { class: "btn" + (a[i] === val ? " on" : ""), onclick: () => { a[i] = val; for (let k = i + 1; k < 4; k++) a[k] = a[k]; draw(); } }, lbl);
          out.append(el("div", { class: "row", style: `margin:4px 0;opacity:${reached ? 1 : 0.35};padding:5px 10px;border:1px solid ${isStop ? "var(--accent2)" : "var(--line)"};border-radius:10px;background:var(--panel2)` }, el("b", { style: "width:34px" }, "질문 " + (i + 1)), el("span", { style: "flex:1;min-width:240px" }, q), mk(true, "예"), mk(false, "아니오"), el("span", { class: "small", style: "color:var(--muted);font-size:12.5px" }, hint)));
        });
        res.innerHTML = v ? `<span class="pill ok" style="font-size:16px">${v[1]}</span> <span style="font-size:15.5px">${v[2]}</span>` : '<span class="small" style="color:var(--muted)">차례로 답해 보세요 — 방식이 정해지면 멈춥니다</span>';
      }
      const today = el("button", { class: "btn", onclick: () => { a[0] = false; a[1] = false; a[2] = null; a[3] = null; draw(); } }, "오늘 과제로 질문 1·2 채우기");
      host.append(head("실험 · 네 질문으로 방식 고르기", "질문 1부터 차례로, 정해지면 멈춤"), el("div", { class: "row" }, today, el("span", { class: "small", style: "color:var(--muted);font-size:13px" }, "오늘 과제: 문서 지식 불필요 · 프롬프트 80.6%(기준 90% 미달)")), out, res);
      draw();
    },
  });
})();
