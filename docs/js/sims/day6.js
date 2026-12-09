/* Day6 시뮬레이션: 채점 / LoRA / 학습 한 스텝 / 과적합 판정 / 학습 곡선 / GPU 한도 / 양자화 / 비용 경계 / 선택 트리 */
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
      host.append(head("실험 · 답의 첫 단어로 두 점수를 따로 센다", "※ 틀린 답은 실제 오답 일부(마지막 행은 설명용)"), cap("모델 답의 첫 단어를 바꿔 보세요 (유형 8종 밖의 말이면 형식을 못 지킨 답)"), tbl, out);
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

  /* 4) 과적합 가려내기: 두 점수와 기준으로 판정을 직접 계산 -------------------------- */
  DECK.registerSim("overfit", {
    mount(host) {
      const N = 30, PRE = { A: [30, 29], B: [30, 21], C: [21, 20] };
      let tr = 30, ev = 21, gapThr = 10, lowThr = 80;
      const body = el("div"), sl = {};
      const row = (lbl, key, max, val, on) => { const s = range(0, max, 1, val, on); sl[key] = s; return s; };
      function draw() {
        const ta = tr / N * 100, ea = ev / N * 100, gap = ta - ea;
        let name, col, why;
        if (gap >= gapThr) { name = "과적합"; col = "bad"; why = `차이 ${gap.toFixed(1)}%p ≥ ${gapThr}%p → 학습 데이터만 맞고 처음 보는 문항을 못 맞힘 · 에포크를 줄이거나 데이터를 늘림`; }
        else if (ta < lowThr) { name = "덜 학습"; col = "warn"; why = `차이는 작지만(${gap.toFixed(1)}%p) 학습 데이터 점수도 ${lowThr}% 미만 → 더 학습하거나 설정을 점검`; }
        else { name = "과적합 아님"; col = "ok"; why = `차이 ${gap.toFixed(1)}%p < ${gapThr}%p 이고 둘 다 ${lowThr}% 이상`; }
        const bar = (l, v, c) => el("div", { class: "bar" }, el("span", { class: "nm", style: "width:130px" }, l), el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${v}%;background:${c}` })), el("span", { class: "pc", style: "width:64px" }, v.toFixed(1)));
        body.innerHTML = "";
        body.append(bar("학습 데이터 정확도", ta, "var(--blue)"), bar("평가셋 정확도", ea, "var(--accent2)"),
          el("div", { style: "margin:6px 0;font-size:15.5px" }, "차이 = ", el("b", { class: "mono" }, `${ta.toFixed(1)} − ${ea.toFixed(1)} = ${gap.toFixed(1)}%p`), "  ", pill(name, col)),
          el("div", { style: "font-size:14.5px;color:var(--muted)" }, why));
        host.querySelector(".ov-v").textContent = `${tr}/${N}`; host.querySelector(".ov-e").textContent = `${ev}/${N}`;
        host.querySelector(".ov-g").textContent = gapThr + "%p"; host.querySelector(".ov-l").textContent = lowThr + "%";
      }
      const set = (a, b) => { tr = a; ev = b; sl.tr.value = a; sl.ev.value = b; draw(); };
      const ctl = (lbl, key, max, val, cls, on) => el("div", { class: "row" }, el("label", { style: "width:130px" }, lbl), row(lbl, key, max, val, on), el("span", { class: "val mono " + cls, style: "min-width:60px" }));
      host.append(head("실험 · 두 점수의 높이와 차이로 판정", "정답 수를 바꾸면 점수·차이·판정이 다시 계산됩니다 (각 30문항)"),
        el("div", { class: "row" }, el("label", {}, "연습 값"), ...["A", "B", "C"].map((k) => el("button", { class: "btn", onclick: () => set(...PRE[k]) }, "연습 " + k))),
        ctl("학습 데이터 정답", "tr", N, tr, "ov-v", (v) => { tr = v; draw(); }),
        ctl("평가셋 정답", "ev", N, ev, "ov-e", (v) => { ev = v; draw(); }),
        ctl("과적합 차이 기준", "g", 30, gapThr, "ov-g", (v) => { gapThr = v; draw(); }),
        ctl("덜 학습 기준", "l", 100, lowThr, "ov-l", (v) => { lowThr = v; draw(); }), body);
      draw();
    },
  });


  /* 6) 학습 곡선: 정답 문항 수 → 정확도, 기준선 대비 변화, 한 문항 오차 ---------------- */
  DECK.registerSim("datasize", {
    mount(host) {
      const N = 36, SZ = [[0, "프롬프트만"], [36, "25%"], [72, "50%"], [144, "100%"]], K = [29, 30, 32, 34];
      const list = el("div"), sum = el("div", { style: "font-size:15.5px;margin-top:8px;line-height:1.6" });
      function draw() {
        list.innerHTML = "";
        SZ.forEach(([n, lb], i) => {
          const a = K[i] / N * 100, d = K[i] - K[0];
          let v;
          if (i === 0) v = pill("기준선", "");
          else if (d <= 1) v = pill(`기준선 +${d}문항 · 상승으로 읽지 않음`, "warn");
          else v = pill(`기준선 +${d}문항 (+${(d / N * 100).toFixed(1)}%p) · 상승`, "ok");
          const s = range(0, N, 1, K[i], (x) => { K[i] = x; draw(); });
          list.append(el("div", { class: "row", style: "margin:4px 0" },
            el("b", { style: "width:92px" }, `${n}건`), el("span", { style: "width:70px;color:var(--muted);font-size:13px" }, lb), s,
            el("span", { class: "mono", style: "width:150px" }, `${K[i]}/${N} = ${a.toFixed(1)}%`),
            el("div", { class: "tr", style: "width:130px;height:12px" }, el("div", { class: "fl", style: `width:${a}%;background:var(--accent)` })), v));
        });
        const last = K[3] - K[2];
        sum.innerHTML = `한 문항 = 1/${N} = <b>${(100 / N).toFixed(1)}%p</b> · 마지막 구간(72→144건) <b>${last >= 0 ? "+" : ""}${last}문항</b> · ` +
          (last >= 2 ? "아직 오르는 중 → 더 모으면 더 오름" : last >= 0 ? "곡선이 평평해짐 → 데이터를 더 모으기보다 모델이나 방법을 바꿀 때" : "오히려 내려감 → 과적합·데이터 품질 점검") +
          (K[1] - K[0] <= 1 ? ` · 처음 구간(0→36건)은 기준선과 ${K[1] - K[0]}문항 차이라 평평` : "");
      }
      host.append(head("실험 · 학습 데이터가 몇 건이면 오를까", "같은 36문항 · 같은 설정, 건수만 변경 · 슬라이더 = 맞힌 문항 수"), list, sum, cap("기본값은 실측(29·30·32·34문항). 각 점은 한 번 측정한 값이라 한 문항(2.8%p) 차이는 상승으로 읽지 않습니다."));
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
