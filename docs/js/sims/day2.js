/* Day2 시뮬레이션: 재시도 / 구조화 출력 검사 / TF-IDF 검색 / recall@k / 비용 계산기 */
(function () {
  const { el, esc } = DECK;
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };
  const fmt = (n) => n.toLocaleString("en-US");
  const seeded = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* 1) 재시도 -------------------------------------------------------------- */
  DECK.registerSim("retry", {
    mount(host) {
      let p = 6, n = 3, kind = "transient", res = null;
      const N = 200;
      const grid = el("div", { class: "dotgrid", style: "grid-template-columns:repeat(40,1fr);gap:3px" }), out = el("div"), theory = el("div", { class: "small", style: "color:var(--muted);font-size:14px" });
      const pv = el("span", { class: "val" }, p + "%"), nv = el("span", { class: "val" }, n + "번");
      function run() {
        const rng = seeded(7);
        let fails = 0, calls = 0, dots = [];
        for (let i = 0; i < N; i++) {
          let ok = false, tries = 0;
          if (kind === "transient") { while (tries < n && !ok) { tries++; ok = rng() * 100 >= p; } }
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
        let expCalls = 0; for (let i = 0; i < n; i++) expCalls += Math.pow(p / 100, i);
        theory.innerHTML = kind === "transient"
          ? `이론상 최종 실패율 = ${p}%<sup>${n}</sup> = <b>${th < 0.01 ? th.toExponential(1) : th.toFixed(3)}%</b> · 요청 1건당 기대 호출 = 1 + p + … + p<sup>${n - 1}</sup> = <b>${expCalls.toFixed(3)}회</b> (200건이면 약 ${Math.round(expCalls * N)}회). 위의 점은 시드를 고정한 무작위 추출 예시입니다.`
          : `<b>영구 오류(400·401·404)</b>는 몇 번을 다시 보내도 같은 결과입니다. 재시도하면 호출만 낭비됩니다.`;
        out.innerHTML = res ? `<span class="pill ok">성공 ${N - res.fails}</span> <span class="pill ${res.fails ? "bad" : "ok"}">최종 실패 ${res.fails}</span> <span class="pill warn">총 호출 ${res.calls}회 (요청 ${N}건)</span>` : '<span class="small" style="color:var(--muted)">‘200건 보내기’를 눌러 시뮬레이션해 보세요.</span>';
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

  /* 2) 구조화 출력: 스키마·업무 규칙 검사기 ---------------------------------- */
  DECK.registerSim("schema", {
    mount(host) {
      const CATS = ["긴급", "절차안내", "문서안내", "데이터요청"];
      const presets = [
        ["프롬프트로 요청한 응답", "네, JSON으로 정리하면 다음과 같습니다:\n```json\n{\"category\": \"긴급\", \"urgent\": true, \"equipment\": \"ETCH-03\"}\n```"],
        ["구조화 출력 (Q101)", "{\"category\": \"긴급\", \"urgent\": true, \"equipment\": \"ETCH-03\"}"],
        ["장비 없는 문의", "{\"category\": \"문서안내\", \"urgent\": false, \"equipment\": null}"],
        ["Q104: 형식은 맞는데 모순", "{\"category\": \"절차안내\", \"urgent\": true, \"equipment\": null}"],
        ["허용값 밖 분류", "{\"category\": \"긴급함\", \"urgent\": true, \"equipment\": \"ESC\"}"],
      ];
      const ta = el("textarea", { rows: 5, spellcheck: "false", style: "width:100%;box-sizing:border-box;font-family:var(--mono);font-size:14px;background:var(--code);color:#cfe0ff;border:1px solid var(--line);border-radius:10px;padding:8px 10px;resize:none" });
      const outBox = el("div");
      const row = (ok, name, why) => `<div style="margin:3px 0;font-size:14px"><span class="pill ${ok ? "ok" : "bad"}">${ok ? "통과" : "실패"}</span> <b>${name}</b> <span style="color:var(--muted)">${why || ""}</span></div>`;
      const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
      function check() {
        const text = ta.value; let h = "", parsed;
        try { parsed = JSON.parse(text); h += row(true, "① json.loads", "파싱 성공"); }
        catch (e) { outBox.innerHTML = row(false, "① json.loads", esc(String(e.message).slice(0, 60))) + '<div class="small" style="color:var(--muted);font-size:14px">앞뒤에 말이나 코드 펜스(```)가 붙으면 파싱이 깨집니다. 아래 검사는 파싱이 된 뒤에야 가능합니다.</div>'; return; }
        if (typeOf(parsed) !== "object") { outBox.innerHTML = h + row(false, "② 스키마: 객체", "type=" + typeOf(parsed)); return; }
        const keys = Object.keys(parsed), req = ["category", "urgent", "equipment"];
        const missing = req.filter((k) => !keys.includes(k)), extra = keys.filter((k) => !req.includes(k));
        h += row(!missing.length, "② required 세 필드", missing.length ? "없음: " + missing.join(", ") : "category · urgent · equipment 모두 있음");
        h += row(!extra.length, "③ additionalProperties=False", extra.length ? "허용하지 않은 필드: " + extra.map(esc).join(", ") : "추가 필드 없음");
        const c = parsed.category;
        const okEnum = CATS.includes(c);
        h += row(okEnum, "④ category가 enum 안", okEnum ? "‘" + esc(String(c)) + "’ 허용" : "‘" + esc(String(c)) + "’는 허용값 4개 밖");
        const okU = typeof parsed.urgent === "boolean";
        h += row(okU, "⑤ urgent는 boolean", "현재 " + typeOf(parsed.urgent));
        const okE = parsed.equipment === null || typeof parsed.equipment === "string";
        h += row(okE, "⑥ equipment는 string 또는 null", "현재 " + typeOf(parsed.equipment));
        const formOk = !missing.length && !extra.length && okEnum && okU && okE;
        let status = formOk ? "auto" : "review (형식)";
        h += '<div style="margin-top:6px;font-weight:700">형식 검사: ' + (formOk ? "통과" : "실패") + "</div>";
        if (formOk) {
          const bad = parsed.urgent && c !== "긴급";
          h += row(!bad, "⑦ 업무 규칙", bad ? "urgent=true인데 분류가 ‘긴급’이 아님 → ‘긴급 표시 불일치’" : "urgent=true이면 분류는 ‘긴급’");
          if (bad) status = "review (긴급 표시 불일치)";
        }
        h += '<div style="margin-top:6px">status = <span class="pill ' + (status === "auto" ? "ok" : "bad") + '">' + status + "</span></div>";
        outBox.innerHTML = h;
      }
      ta.addEventListener("input", check);
      const btns = presets.map(([t, v]) => el("button", { class: "btn", style: "padding:4px 10px;font-size:13px", onclick: () => { ta.value = v; check(); } }, t));
      ta.value = presets[1][1];
      host.append(head("검사기 · 응답을 직접 고쳐 보며 형식과 업무 규칙 확인", "스키마와 규칙이 입력에 그대로 적용됩니다"),
        el("div", { class: "row", style: "flex-wrap:wrap;gap:6px" }, el("label", {}, "예시 불러오기"), ...btns),
        el("div", { style: "display:grid;grid-template-columns:1fr 1.1fr;gap:14px;align-items:start" },
          el("div", {}, el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-bottom:4px" }, "모델이 돌려준 응답 (직접 수정해 보세요)"), ta,
            el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-top:6px" }, "Q104를 불러온 뒤 urgent · category를 바꿔 보세요. 형식 보장 ≠ 값이 맞음.")), outBox));
      check();
    },
  });

  /* 3) 키워드(TF-IDF) 검색 계산기 ------------------------------------------- */
  DECK.registerSim("tfidf", {
    mount(host) {
      const docs = [
        { id: "SOP-ETCH-007_v2.1", t: "칠러 유량 인터락 챔버 정지 기준 온도 알람 시 정지 기준" },
        { id: "SOP-ETCH-009", t: "칠러 유량 점검 주기 점검 항목" },
        { id: "SOP-ETCH-021", t: "ESC 온도 상한 기준 알람 ESC 교체" },
        { id: "SOP-ETCH-011", t: "ESC 세정 주기 오염 확인 세정 절차" },
        { id: "MAN-023", t: "PM 주간 체크리스트 점검 항목 주간 확인" },
        { id: "MAN-013", t: "PM 월간 체크리스트 점검 항목" },
        { id: "EHS-001", t: "화학물질 취급 안전 보관 기준" },
        { id: "EHS-007", t: "비상 정지 절차 안전 알람" },
        { id: "EDU-016", t: "신입 교육 안전 절차 기준" },
      ].map((d) => ({ ...d, w: d.t.split(/\s+/) }));
      const presets = [
        ["칠러가 안 도는 것 같은데 챔버가 멈추는 기준이 뭔가요", "SOP-ETCH-007_v2.1", "칠러 질문"],
        ["정전척이 더러울 때 얼마나 자주 닦아요", "SOP-ETCH-011", "정전척 질문"],
        ["예방정비는 매주 해야 하나요", "MAN-023", "예방정비 질문"],
        ["칠러 챔버 정지 기준", "SOP-ETCH-007_v2.1", "조사 뺀 질문"],
      ];
      let q = presets[0][0], gold = presets[0][1], strip = false;
      const N = docs.length;
      const josa = (w) => w.replace(/(에서|이|가|은|는|을|를|에|의|도|로)$/, "");
      const inp = el("input", { type: "text", value: q, style: "flex:1;min-width:300px;background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:9px;padding:6px 10px;font-size:15px" });
      const termBox = el("div"), listBox = el("div"), note = el("div", { class: "small", style: "color:var(--muted);font-size:14px;margin-top:6px" });
      function draw() {
        const toks = [...new Set(q.split(/\s+/).filter(Boolean).map((w) => (strip ? josa(w) : w)))];
        const info = toks.map((t) => { const df = docs.filter((d) => d.w.includes(t)).length; return { t, df, idf: df ? Math.log(N / df) : 0 }; });
        const sc = docs.map((d) => ({ d, s: info.reduce((a, x) => a + (d.w.filter((w) => w === x.t).length / d.w.length) * x.idf, 0) })).sort((a, b) => b.s - a.s);
        const mx = Math.max(sc[0].s, 1e-9), zero = sc[0].s === 0;
        termBox.innerHTML = '<div style="font-size:14px;color:var(--muted)">질문 단어 → 나온 문서 수 df · IDF = ln(' + N + '/df)</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">' +
          info.map((x) => '<span class="pill ' + (x.df ? "ok" : "bad") + '">' + esc(x.t) + " · df " + x.df + " · " + (x.df ? "IDF " + x.idf.toFixed(2) : "사전에 없음") + "</span>").join("") + "</div>";
        listBox.innerHTML = "";
        if (zero) listBox.append(el("div", { class: "pill bad", style: "margin:6px 0" }, N + "건 모두 0점: 질문의 어떤 단어도 문서에 글자 그대로 나오지 않음"));
        sc.slice(0, 4).forEach((o, i) => listBox.append(el("div", { class: "bar" }, el("span", { class: "nm", style: "width:185px;font-size:13px;white-space:nowrap" }, (zero ? "-" : i + 1) + ". " + o.d.id + (o.d.id === gold ? " ★" : "")),
          el("div", { class: "tr" }, el("div", { class: "fl", style: "width:" + (o.s / mx) * 100 + "%" })), el("span", { class: "pc", style: "width:60px" }, o.s.toFixed(3)))));
        const g = sc.findIndex((o) => o.d.id === gold);
        note.innerHTML = "문서 점수 = Σ (TF × IDF), TF = 단어 횟수 ÷ 문서 단어 수." + (g >= 0 ? " 정답(★)은 " + (sc[g].s === 0 ? "<b>0점</b>" : "<b>" + (g + 1) + "위</b>") + "." : "") + " 실제 문서 253건의 칠러 질문도 같은 이유로 전부 0점이었고, 의미를 보는 임베딩은 정답을 1위(0.861)로 찾았습니다.";
      }
      inp.addEventListener("input", () => { q = inp.value; const m = presets.find((x) => x[0] === q); gold = m ? m[1] : ""; draw(); });
      const cb = el("input", { type: "checkbox", onchange: (e) => { strip = e.target.checked; draw(); } });
      const btns = presets.map(([t, g, name]) => el("button", { class: "btn", style: "padding:4px 10px;font-size:13px", onclick: () => { q = t; gold = g; inp.value = t; draw(); } }, name));
      host.append(head("계산기 · 키워드(TF-IDF) 검색은 글자가 같아야 찾는다", "문서 9건과 문장은 설명용 가상 값"),
        el("div", { class: "row" }, el("label", {}, "질문"), inp),
        el("div", { class: "row", style: "flex-wrap:wrap;gap:6px" }, ...btns, el("label", {}, cb, " 질문 단어의 조사(가·이·는 …) 떼기")),
        termBox, listBox, note);
      draw();
    },
  });

  /* 3-2) recall@k 계산기 ---------------------------------------------------- */
  DECK.registerSim("recallk", {
    mount(host) {
      const qs = [["칠러, 챔버 멈춤 기준", 1], ["에치 리크 체크", 1], ["CVD 알람", 1], ["He 배면압 기준 (1위는 구판 v1.2)", 2], ["포토 수동 투입", 1]];
      let k = 3;
      const ranks = qs.map((x) => x[1]);
      const left = el("div"), right = el("div"), kv = el("span", { class: "val" }, "k=" + k);
      const stat = qs.map(() => el("span", { class: "pill", style: "width:36px;text-align:center" }));
      const sels = qs.map((x, i) => el("select", { onchange: (e) => { ranks[i] = +e.target.value; draw(); } }, [1, 2, 3, 4, 5, 0].map((r) => el("option", { value: r, selected: r === x[1] ? "" : null }, r ? r + "위" : "5위 밖"))));
      qs.forEach((x, i) => left.append(el("div", { style: "display:flex;gap:8px;align-items:center;margin:4px 0;font-size:14px" }, stat[i], el("span", { style: "flex:1" }, x[0]), sels[i])));
      function draw() {
        const hit = (r, kk) => r > 0 && r <= kk, n = qs.length;
        const rec = (kk) => ranks.filter((r) => hit(r, kk)).length / n;
        const mrr = ranks.reduce((a, r) => a + (r ? 1 / r : 0), 0) / n;
        const hits = ranks.filter((r) => hit(r, k)).length;
        stat.forEach((s, i) => { const h = hit(ranks[i], k); s.className = "pill " + (h ? "ok" : "bad"); s.textContent = h ? "적중" : "놓침"; });
        let h = '<div style="font-size:28px;font-weight:800;color:var(--accent)">recall@' + k + " = " + hits + " / " + n + " = " + Math.round((hits / n) * 100) + "%</div>";
        h += '<div class="small" style="color:var(--muted);font-size:14px;margin:4px 0 8px">정답이 상위 k위 안에 든 질문 ÷ 전체 질문 · MRR = 평균(1/정답 순위) = <b>' + mrr.toFixed(3) + "</b></div>";
        h += [1, 2, 3, 4, 5].map((kk) => '<div class="bar"><span class="nm" style="width:70px;' + (kk === k ? "color:var(--accent);font-weight:700" : "") + '">recall@' + kk + '</span><div class="tr"><div class="fl" style="width:' + rec(kk) * 100 + "%;" + (kk === k ? "background:var(--accent2)" : "") + '"></div></div><span class="pc">' + Math.round(rec(kk) * 100) + "%</span></div>").join("");
        h += '<div class="small" style="color:var(--muted);font-size:14px;margin-top:4px">k=' + k + "이면 질문마다 문서 " + k + "건을 가져오므로 관계없는 문서가 최대 " + (n * k - hits) + "건 함께 들어옵니다.</div>";
        right.innerHTML = h;
      }
      host.append(head("계산기 · recall@k를 직접 계산", "기본값 = 질문 5개의 실측 순위"),
        el("div", { class: "row" }, el("label", {}, "상위 k건"), range(1, 5, 1, k, (v) => { k = v; kv.textContent = "k=" + v; draw(); }), kv, el("span", { class: "small", style: "color:var(--muted)" }, "질문별 ‘정답 문서 순위’도 바꿔 보세요")),
        el("div", { style: "display:grid;grid-template-columns:1.1fr 1fr;gap:16px" }, left, right));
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
