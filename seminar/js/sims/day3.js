/* Day3 시뮬레이션: 청크 자르기 / RAG 파이프라인 */
(function () {
  const { el, esc } = DECK;
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const range = (min, max, step, val, on) => { const i = el("input", { type: "range", min, max, step, value: val }); i.addEventListener("input", () => on(+i.value)); return i; };

  /* 1) 청크 자르기 --------------------------------------------------------- */
  DECK.registerSim("chunk", {
    mount(host) {
      const TITLE = "SOP-ETCH-007 ESC 온도 관리";
      const doc = "## 목적\n식각 장비의 정전척(ESC) 온도를 관리하는 기준을 정한다.\n## 기준\nESC 온도 상한은 62.0°C이며 하한은 58.0°C이다. 상한을 넘으면 즉시 공정을 중단한다.\n## 조치\n상한 초과 시 칠러 배관 폐색 여부를 점검하고 담당 엔지니어에게 보고한다.";
      const KEY = "ESC 온도 상한은 62.0°C이며 하한은 58.0°C이다.";
      const k0 = doc.indexOf(KEY), k1 = k0 + KEY.length;
      let mode = "fixed", size = 60, ov = 0, prefix = true;
      const box = el("div", { style: "max-height:250px;overflow:auto" }), sum = el("div", { style: "margin-top:6px" });
      const sv = el("span", { class: "val" }, size), ovv = el("span", { class: "val" }, ov);
      function chunks() {
        if (mode === "fixed") {
          const arr = [], stepn = Math.max(1, size - ov);
          for (let s = 0; s < doc.length; s += stepn) { arr.push({ s, e: Math.min(doc.length, s + size) }); if (s + size >= doc.length) break; }
          return arr;
        }
        const arr = []; const re = /## /g; let m, pos = [];
        while ((m = re.exec(doc))) pos.push(m.index);
        pos.forEach((s, i) => arr.push({ s, e: i + 1 < pos.length ? pos[i + 1] : doc.length }));
        return arr;
      }
      function draw() {
        sv.textContent = size; ovv.textContent = ov;
        const cs = chunks(); let whole = 0;
        box.innerHTML = "";
        cs.forEach((c, i) => {
          const full = c.s <= k0 && c.e >= k1, part = !full && c.s < k1 && c.e > k0;
          if (full) whole++;
          let tx = esc(doc.slice(c.s, c.e)).replace(/\n/g, "↵ ");
          const a = Math.max(c.s, k0), z = Math.min(c.e, k1);
          if (z > a) { const pre = esc(doc.slice(c.s, a)).replace(/\n/g, "↵ "), mid = esc(doc.slice(a, z)), post = esc(doc.slice(z, c.e)).replace(/\n/g, "↵ "); tx = pre + `<span class="${full ? "hl-ok" : "hl-bad"}">${mid}</span>` + post; }
          const pf = mode === "struct" && prefix ? `<span style="color:var(--accent2)">[${TITLE}]</span> ` : "";
          box.append(el("div", { class: "chunk" }, el("div", { class: "tx", html: `<span class="small" style="color:var(--muted)">#${i + 1}</span> ${pf}${tx}` }), el("span", { class: "pill " + (full ? "ok" : part ? "bad" : "") }, full ? "정답 온전" : part ? "✂ 잘림" : "무관")));
        });
        sum.innerHTML = `청크 <b>${cs.length}</b>개 · 정답 문장이 온전히 들어간 청크 <b style="color:${whole ? "var(--ok)" : "var(--bad)"}">${whole}</b>개 ` + (whole ? "" : '<span class="pill bad">검색해도 근거가 깨져 있음</span>') + (mode === "struct" && prefix ? ' <span class="pill ok">제목 접두 → 맥락 유지</span>' : mode === "struct" ? ' <span class="pill warn">제목 없음 → 어느 문서의 절인지 모름</span>' : "");
      }
      const msel = el("select", { onchange: (e) => { mode = e.target.value; draw(); } }, el("option", { value: "fixed" }, "고정 길이로 자르기"), el("option", { value: "struct" }, "구조(## 절) 단위로 자르기"));
      const cb = el("input", { type: "checkbox", checked: "", onchange: (e) => { prefix = e.target.checked; draw(); } });
      host.append(head("실험 · 어떻게 자르느냐에 따라 근거가 깨진다", "초록=정답 문장 · 빨강=절반만 포함"),
        el("div", { class: "row" }, el("label", {}, "방식"), msel, el("label", {}, cb, " 제목 접두(구조 단위)")),
        el("div", { class: "row" }, el("label", {}, "청크 길이(자)"), range(30, 200, 5, size, (v) => { size = v; draw(); }), sv, el("label", {}, "겹치기(자)"), range(0, 40, 5, ov, (v) => { ov = Math.min(v, size - 5); draw(); }), ovv),
        box, sum);
      draw();
    },
  });

  /* 2) RAG 파이프라인 ------------------------------------------------------ */
  DECK.registerSim("rag", {
    mount(host) {
      const scen = [
        { label: "ESC 상한·조치 질문 (실측)", q: "에치 장비 ESC 온도 상한이 몇 도이고, 초과하면 어떻게 조치해야 하나요?", ret: [{ id: "SOP-ETCH-007_v2.1", sec: "초과 시 조치 절차", s: "초과 시 조치 절차 (상한값 없음)", v: 0.890 }, { id: "SOP-ETCH-007_v2.1", sec: "관리 기준", s: "관리 기준: 정상 58.0 ~ 62.0°C, 상한 62.0°C", v: 0.887 }, { id: "QIR-2026-0712_v1.0", sec: "현상", s: "현상 (QIR이 섞임, 기준 문서 아님)", v: 0.880 }, { id: "SOP-ETCH-007_v2.1", sec: "SOP-ETCH-007 에치 장비 ESC", s: "문서 제목 절", v: 0.879 }], need: 2, ans: "정상 운전 범위는 58.0 ~ 62.0°C이고, 상한은 62.0°C입니다. [SOP-ETCH-007]", none: "사내 문서에서 근거를 찾지 못했습니다." },
        { label: "ETCH-07 호기 질문 (그런 호기는 없음 · 점수는 설명용 예시)", q: "ETCH-07 호기 ESC 온도 기준은?", ret: [{ id: "SOP-ETCH-007_v2.1", sec: "관리 기준", s: "ETCH-01 ~ ETCH-06 호기 기준: 58.0 ~ 62.0°C", v: 0.914 }, { id: "SOP-ETCH-007_v2.1", sec: "초과 시 조치 절차", s: "초과 시 조치 절차", v: 0.905 }, { id: "QIR-2026-0712_v1.0", sec: "현상", s: "품질 이슈 (노이즈)", v: 0.896 }, { id: "SOP-ETCH-011_v1.0", sec: "개요", s: "ESC 세정 주기", v: 0.887 }], need: 99, ans: "", none: "사내 문서에서 근거를 찾지 못했습니다.", leak: "**답변: ETCH-07 호기의 ESC 온도 기준은 제공된 발췌만으로는 확인할 수 없습니다.**\n- 참고로 ETCH-01 ~ ETCH-06 호기의 ESC 정상 운전 범위는 58.0 ~ 62.0°C입니다. [SOP-ETCH-007_v2.1]" },
      ];
      let si = 0, k = 4, rule = true, stage = 0;
      const names = ["① 질문", "② 임베딩·검색", "③ 근거 선택(top-k)", "④ 프롬프트 조립", "⑤ 답 + 출처"];
      const flow = el("div", { class: "row", style: "gap:6px" }), detail = el("div", { style: "min-height:190px" });
      function draw() {
        const s = scen[si];
        flow.innerHTML = "";
        names.forEach((n, i) => flow.append(el("div", { class: "node" + (i === stage ? " act" : i < stage ? " done" : ""), style: "flex:1;min-width:100px" }, n)));
        detail.innerHTML = "";
        const picked = s.ret.slice(0, k);
        if (stage === 0) detail.append(el("div", { class: "msg u", style: "margin:0" }, s.q), el("div", { class: "small", style: "color:var(--muted);margin-top:6px" }, "질문이 들어옵니다. 모델은 아직 문서를 모릅니다."));
        if (stage === 1) { detail.append(el("div", { class: "small", style: "color:var(--muted)" }, "질문을 숫자(벡터)로 바꿔 모든 청크와 비교해 점수 순으로 세웁니다."));
          s.ret.forEach((r, i) => detail.append(el("div", { class: "bar" }, el("span", { class: "nm", style: "width:200px;font-size:13px" }, (i + 1) + "위 " + r.id), el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${(r.v - 0.8) / 0.12 * 100}%` })), el("span", { class: "pc" }, r.v.toFixed(3))))); }
        if (stage === 2) { detail.append(el("div", { class: "small", style: "color:var(--muted)" }, "상위 k=" + k + "개만 모델에게 보여 줍니다."));
          s.ret.forEach((r, i) => detail.append(el("div", { class: "msg", style: "margin:3px 0;opacity:" + (i < k ? 1 : 0.35) }, (i < k ? "✅ " : "✖ ") + r.id + " (" + r.sec + ") — " + r.s))); }
        if (stage === 3) detail.append(el("pre", { class: "log", style: "white-space:pre-wrap;margin:0;max-height:200px" },
          "너는 SL-FAB 공정기술 담당자다.\n아래 사내 문서 발췌만 근거로 답한다.\n\n[발췌]\n" + (picked.map((r) => "[" + r.id + "] (" + r.sec + ")\n" + r.s + " …").join("\n\n")) + "\n\n규칙: 문장마다 근거 [문서번호]를 붙인다.\n" + (rule ? "발췌에 없으면 '사내 문서에서 근거를 찾지 못했습니다' 라고만 답한다.\n" : "") + "\n질문: " + s.q));
        if (stage === 4) {
          const has = picked.length >= s.need && s.need < 99;
          let ans, tag;
          if (s.need === 99) { ans = rule ? s.none : s.leak; tag = rule ? ["ok", "근거 없음 규칙이 작동"] : ["bad", "규칙이 없어 옆 호기 값이 ‘참고’로 딸려 옴"]; }
          else { ans = has ? s.ans : s.none; tag = has ? ["ok", "정답 + 출처"] : ["bad", "정답 청크가 발췌에 없어 ‘근거 없음’ — 검색 문제"]; }
          detail.append(el("div", { class: "msg a", style: "margin:0;font-size:17px", html: DECK.inline(ans) }), el("div", { style: "margin-top:8px" }, el("span", { class: "pill " + tag[0] }, tag[1])));
        }
      }
      const ssel = el("select", { onchange: (e) => { si = +e.target.value; stage = 0; draw(); } }, scen.map((s, i) => el("option", { value: i }, s.label)));
      const kv = el("span", { class: "val" }, k);
      const cb = el("input", { type: "checkbox", checked: "", onchange: (e) => { rule = e.target.checked; draw(); } });
      host.append(head("실험 · RAG 한 바퀴", "k를 줄이거나 규칙을 빼 보세요"),
        el("div", { class: "row" }, el("label", {}, "질문"), ssel),
        el("div", { class: "row" }, el("label", {}, "붙일 발췌 수 k"), range(1, 4, 1, k, (v) => { k = v; kv.textContent = v; draw(); }), kv, el("label", {}, cb, " ‘근거 없음’ 규칙(프롬프트 4번째 칸)")),
        flow,
        el("div", { class: "row" }, el("button", { class: "btn", onclick: () => { stage = Math.max(0, stage - 1); draw(); } }, "◀ 이전"), el("button", { class: "btn pri", onclick: () => { stage = Math.min(4, stage + 1); draw(); } }, "다음 단계 ▶"), el("button", { class: "btn", onclick: () => { stage = 4; draw(); } }, "결과로 건너뛰기")),
        detail);
      draw();
    },
  });
})();
