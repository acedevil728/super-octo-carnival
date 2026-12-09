/* Day3 시뮬레이션: 청크 자르기  */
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
})();
