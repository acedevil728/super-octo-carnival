/* 추가 애니메이션: 어텐션 / 벡터 DB 갱신 / 단계 흐름(chain) / 리랭킹 */
(function () {
  const { el, esc } = DECK;
  const NS = "http://www.w3.org/2000/svg";
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* 1) 어텐션: 관련도 점수 → softmax → 가중치 (직접 계산) ----------------------- */
  DECK.registerSim("attention", {
    mount(host) {
      const toks = ["3호기", "PM이", "끝나서", "그것을"];
      /* 관련도 점수(예시). 「그것을」 행 [1.95, 0.69, 0] → softmax = 0.70 · 0.20 · 0.10. 각 자리는 앞 단어만 봄 */
      const SC = [[0], [0], [0, 0.85], [1.95, 0.69, 0]];
      let sel = 3;
      const wts = (i) => { const ex = SC[i].map((v) => Math.exp(v)), z = ex.reduce((a, b) => a + b, 0); return ex.map((x) => x / z); };
      const wrap = el("div", { style: "position:relative;padding-top:78px" });
      const svg = svgEl("svg"); svg.style.cssText = "position:absolute;left:0;top:0;width:100%;height:78px;overflow:visible";
      const row = el("div", { style: "display:flex;justify-content:center;gap:30px" });
      const cols = toks.map((t, j) => {
        const lab = el("div", { class: "mono", style: "text-align:center;font-size:15px;margin-top:4px;min-height:22px" });
        const sv = el("span", { class: "mono", style: "font-size:13px;color:var(--muted)" });
        const sl = el("input", { type: "range", min: 0, max: 4, step: 0.01, style: "width:110px" });
        sl.addEventListener("input", () => { SC[sel][j] = +sl.value; draw(); });
        const b = el("button", { class: "btn", style: "font-size:24px;padding:10px 20px", onclick: () => { sel = j; draw(); } }, t);
        const c = el("div", { style: "display:flex;flex-direction:column;align-items:center;min-width:130px" }, b, lab, el("div", { style: "min-height:42px;text-align:center" }, sv, el("br"), sl));
        c._b = b; c._l = lab; c._sv = sv; c._sl = sl; return c;
      });
      cols.forEach((c) => row.append(c));
      wrap.append(svg, row);
      const note = el("div", { class: "msg", style: "margin-top:10px;font-size:17px" });
      const formula = el("div", { class: "mono", style: "color:var(--muted);font-size:14px;margin-top:6px" });
      function draw() {
        svg.innerHTML = "";
        const cx = (c) => c.offsetLeft + c.offsetWidth / 2;
        const w = wts(sel);
        cols.forEach((c, j) => {
          c._b.className = "btn" + (j === sel ? " on" : "");
          c._sl.style.visibility = c._sv.style.visibility = j < sel ? "visible" : "hidden";
          if (j < sel) { c._sl.value = SC[sel][j]; c._sv.textContent = "점수 " + SC[sel][j].toFixed(2); }
          c._l.textContent = j === sel ? (sel === 0 ? "1.00 (자기 자신)" : "(보는 자리)") : j > sel ? "가림" : w[j].toFixed(2);
          c._l.style.color = j === sel ? "var(--muted)" : j > sel ? "var(--muted)" : "var(--accent2)";
          if (j >= sel) return;
          const x1 = cx(cols[sel]), x2 = cx(c), dx = Math.abs(x2 - x1), y = 74, cy = y - 20 - dx * 0.22;
          svg.append(svgEl("path", { d: `M${x1},${y} Q${(x1 + x2) / 2},${cy} ${x2},${y}`, fill: "none", stroke: "var(--accent)", "stroke-width": 1 + w[j] * 12, opacity: 0.25 + w[j] * 0.75, "stroke-linecap": "round" }));
        });
        if (sel === 0) { note.innerHTML = "첫 단어는 앞에 볼 단어가 없어 자기 자신만 봅니다."; formula.textContent = ""; return; }
        let k = 0; w.forEach((v, j) => { if (v > w[k]) k = j; });
        note.innerHTML = `‘<b>${esc(toks[sel])}</b>’ 자리는 ‘<b>${esc(toks[k])}</b>’에 가장 큰 가중치(${w[k].toFixed(2)})를 줍니다.` + (sel === 3 ? ` → <b>그것 = ${esc(toks[k])}</b>일 때 ‘가동했다’의 대상이 이어집니다. ‘다시’·‘가동했다’는 아직 나오지 않아 가려져 있습니다.` : " 점수 막대를 올리면 그 단어의 가중치가 커지고 나머지는 줄어듭니다.");
        formula.textContent = "가중치 = exp(점수) ÷ 앞 단어 exp(점수)의 합 → " + w.map((v) => v.toFixed(2)).join(" + ") + " = " + w.reduce((a, b) => a + b, 0).toFixed(2);
      }
      host.append(head("계산 · 어텐션: 「3호기 PM이 끝나서 그것을 다시 가동했다」", "관련도 점수는 설명용 예시"), wrap, note, formula);
      setTimeout(draw, 30);
    },
  });

  /* 2) 벡터 DB 갱신 ------------------------------------------------------- */
  DECK.registerSim("vectordb", {
    mount(host) {
      const init = () => ({
        E: [{ n: "SOP-ETCH-005", v: "v1.0", h: 200 }, { n: "SOP-ETCH-007", v: "v1.2", h: 20 }, { n: "EHS-001", v: "v1.0", h: 300 }, { n: "NOTI-001", v: "v1.0", h: 120 }, { n: "MAN-023", v: "v1.0", h: 60 }],
        names: ["SOP-ETCH-005", "SOP-ETCH-007", "EHS-001", "NOTI-001", "MAN-023"],
      });
      let st = init(), flash = -1, msg = "배열 E의 행과 이름표(names)는 같은 순서로 짝지어져 있습니다.";
      const grid = el("div", { style: "display:grid;grid-template-columns:1.2fr 1fr;gap:14px" }), status = el("div", { style: "margin-top:6px" });
      const cell = (h, k) => `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;margin-right:3px;background:hsl(${(h + k * 37) % 360},65%,${48 + (k % 3) * 7}%)"></span>`;
      function draw() {
        const L = el("div"), R = el("div");
        L.append(el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-bottom:4px" }, "E (벡터 배열) — 행 수 " + st.E.length));
        R.append(el("div", { class: "small", style: "color:var(--muted);font-size:13px;margin-bottom:4px" }, "names (이름표) — 개수 " + st.names.length));
        const n = Math.max(st.E.length, st.names.length);
        for (let i = 0; i < n; i++) {
          const e = st.E[i], nm = st.names[i];
          L.append(el("div", { class: "msg", style: `margin:3px 0;padding:5px 10px;${i === flash ? "border:1px solid var(--accent);" : ""}`, html: e ? `<span class="mono" style="color:var(--muted)">${i}</span> ${[0, 1, 2, 3, 4, 5].map((k) => cell(e.h, k)).join("")} <small>${esc(e.n)} ${e.v}</small>` : '<span class="small" style="color:var(--muted)">(빈 행)</span>' }));
          R.append(el("div", { class: "msg", style: "margin:3px 0;padding:5px 10px" }, el("span", { class: "mono", style: "color:var(--muted)" }, i + " "), nm || "(빈 칸)"));
        }
        grid.innerHTML = ""; grid.append(L, R);
        const ok = st.E.length === st.names.length && st.E.every((e, i) => e.n === st.names[i]);
        status.innerHTML = `<span class="pill ${ok ? "ok" : "bad"}">assert len(E)==len(names) ${ok ? "통과" : "✖ 어긋남"}</span> <span class="small" style="color:var(--muted);font-size:14px">${esc(msg)}</span>`;
      }
      const act = (f, m) => () => { flash = -1; f(); msg = m; draw(); };
      host.append(head("애니메이션 · 벡터 DB 갱신: 개정 · 신규 · 폐기", "E와 이름표는 항상 같이 고친다"),
        el("div", { class: "row" },
          el("button", { class: "btn pri", onclick: act(() => { const i = st.names.indexOf("SOP-ETCH-007"); if (i >= 0) { st.E[i] = { n: "SOP-ETCH-007", v: "v2.0", h: 150 }; flash = i; } }, "개정: 그 행 하나만 다시 임베딩해서 교체") }, "개정"),
          el("button", { class: "btn pri", onclick: act(() => { if (!st.names.includes("NOTI-101")) { st.E.push({ n: "NOTI-101", v: "v1.0", h: 340 }); st.names.push("NOTI-101"); flash = st.E.length - 1; } }, "신규: np.vstack으로 행 추가 + 이름표도 추가") }, "신규"),
          el("button", { class: "btn pri", onclick: act(() => { const i = st.names.indexOf("NOTI-001"); if (i >= 0) { st.E.splice(i, 1); st.names.splice(i, 1); } }, "폐기: np.delete로 행 삭제 + 이름표도 삭제") }, "폐기"),
          el("button", { class: "btn bad", onclick: act(() => { st.names.splice(0, 1); }, "실수: 이름표만 지웠더니 모든 행이 한 칸씩 어긋남 → 엉뚱한 문서를 답으로 냄") }, "실수: 이름표만 삭제"),
          el("button", { class: "btn", onclick: () => { st = init(); flash = -1; msg = "처음 상태"; draw(); } }, "초기화")),
        grid, status);
      draw();
    },
  });

  /* 3) 단계 흐름(chain): 데이터가 단계를 지나간다 --------------------------- */
  DECK.registerSim("chain", {
    mount(host, props) {
      const steps = props.steps || [], title = props.title || "애니메이션 · 단계별로 흘려 보내기";
      const errAt = props.errAt, retryTo = props.retryTo == null ? 0 : props.retryTo;
      let token = 0, inject = false;
      const rowEl = el("div", { style: "display:flex;align-items:stretch;gap:6px;flex-wrap:nowrap;position:relative;margin:8px 0" });
      const nodes = steps.map((s, i) => { const n = el("div", { class: "node", style: "flex:1;min-width:0" }, el("div", { style: "font-weight:700" }, s[0]), el("div", { class: "small", style: "color:var(--muted);font-size:12.5px" }, s[1] || "")); n._i = i; return n; });
      nodes.forEach((n, i) => { if (i) rowEl.append(el("span", { style: "align-self:center;color:var(--accent)" }, "▶")); rowEl.append(n); });
      const outBox = el("div", { class: "log", style: "min-height:110px;max-height:190px" }), status = el("div", { style: "margin-top:6px" });
      const light = (i, cls) => nodes.forEach((n, k) => { n.className = "node" + (k === i ? " " + (cls || "act") : (cls === "bad" ? "" : k < i ? " done" : "")); });
      const log = (html, c) => { outBox.innerHTML += `<div style="color:${c || "inherit"}">${html}</div>`; outBox.scrollTop = 1e9; };
      async function run() {
        const my = ++token; outBox.innerHTML = ""; status.innerHTML = ""; light(-1);
        let i = 0, failed = false;
        while (i < steps.length) {
          if (my !== token) return;
          light(i); log(`<b>${esc(steps[i][0])}</b> → ${esc(steps[i][2] || "")}`);
          await sleep(900);
          if (my !== token) return;
          if (inject && !failed && i === errAt) {
            failed = true; light(i, "bad"); log("✖ " + esc(props.errMsg || "검증 실패"), "var(--bad)"); await sleep(900);
            if (my !== token) return;
            log(`↩ ${esc(steps[retryTo][0])} 단계로 돌아가 다시 시도`, "var(--accent2)"); i = retryTo; continue;
          }
          i++;
        }
        light(steps.length); nodes.forEach((n) => n.classList.add("done"));
        status.innerHTML = '<span class="pill ok">완료</span> ' + esc(props.done || "");
      }
      const cb = el("input", { type: "checkbox", onchange: (e) => { inject = e.target.checked; } });
      host.append(head(title, props.sub || "▶를 눌러 데이터가 단계를 지나가는 모습을 보세요"), rowEl,
        el("div", { class: "row" }, el("button", { class: "btn pri", onclick: run }, "▶ 실행"), errAt != null ? el("label", {}, cb, " " + (props.injectLabel || "중간에 오류 넣어 보기")) : null,
          el("button", { class: "btn", onclick: () => { token++; outBox.innerHTML = ""; status.innerHTML = ""; light(-1); } }, "처음으로")),
        outBox, status);
      return () => { token++; };
    },
  });

  /* 4) 리랭킹: 점수를 매기면 그 점수 순으로 다시 정렬된다 -------------------- */
  DECK.registerSim("rerank", {
    mount(host) {
      const scen = [
        { name: "정답이 위로 올라가는 경우", gold: "MAN-023", before: ["MAN-013", "MAN-014", "MAN-023", "SOP-ETCH-009", "EHS-001", "EDU-016"], sc: { "MAN-023": 0.91, "MAN-013": 0.74, "MAN-014": 0.7, "SOP-ETCH-009": 0.33, "EHS-001": 0.2, "EDU-016": 0.1 } },
        { name: "정답이 오히려 밀려나는 경우", gold: "SOP-ETCH-011", before: ["SOP-ETCH-007", "SOP-ETCH-011", "MAN-023", "MAN-013", "EHS-001", "EDU-016"], sc: { "SOP-ETCH-007": 0.88, "MAN-023": 0.8, "MAN-013": 0.77, "SOP-ETCH-011": 0.52, "EHS-001": 0.3, "EDU-016": 0.1 } },
      ];
      let si = 0, sc = {};
      const left = el("div"), right = el("div"), info = el("div", { style: "margin-top:8px" });
      const metric = (r) => `hit@1 <b>${r === 1 ? 1 : 0}</b> · hit@3 <b>${r <= 3 ? 1 : 0}</b> · 1/등수 <b>${(1 / r).toFixed(3)}</b>`;
      function load() { sc = Object.assign({}, scen[si].sc); build(); }
      function build() {
        const s = scen[si]; left.innerHTML = "";
        left.append(el("div", { class: "small", style: "color:var(--muted);font-size:13px" }, "1차 순위(하이브리드) · 재채점 점수를 직접 바꿔 보세요"));
        s.before.forEach((id, i) => {
          const val = el("span", { class: "mono", style: "width:38px;text-align:right" }, sc[id].toFixed(2));
          const inp = el("input", { type: "range", min: 0, max: 1, step: 0.01, value: sc[id], style: "flex:1" });
          inp.addEventListener("input", () => { sc[id] = +inp.value; val.textContent = sc[id].toFixed(2); show(); });
          left.append(el("div", { class: "row", style: "margin:2px 0;gap:8px" }, el("span", { class: "mono", style: "width:150px;font-size:14px" }, (i + 1) + "　" + id + (id === s.gold ? " ★" : "")), inp, val));
        });
        show();
      }
      function show() {
        const s = scen[si], after = s.before.slice().sort((a, b) => sc[b] - sc[a]);
        right.innerHTML = "";
        right.append(el("div", { class: "small", style: "color:var(--muted);font-size:13px" }, "재채점 점수 순 (높은 점수가 위)"));
        after.forEach((id, i) => right.append(el("div", { class: "bar", style: "margin:2px 0" }, el("span", { class: "nm", style: "width:150px;font-size:14px" }, (i + 1) + "　" + id + (id === s.gold ? " ★" : "")),
          el("div", { class: "tr" }, el("div", { class: "fl", style: `width:${sc[id] * 100}%;${id === s.gold ? "background:var(--accent2)" : ""}` })), el("span", { class: "pc" }, sc[id].toFixed(2)))));
        const gb = s.before.indexOf(s.gold) + 1, ga = after.indexOf(s.gold) + 1;
        info.innerHTML = `정답(★) 순위 <b>${gb}위 → ${ga}위</b> <span class="pill ${ga < gb ? "ok" : ga > gb ? "bad" : ""}">${ga < gb ? "올라감" : ga > gb ? "내려감" : "그대로"}</span>　<span class="small" style="color:var(--muted);font-size:14px">전: ${metric(gb)} → 후: ${metric(ga)}</span>`;
      }
      const ssel = el("select", { onchange: (e) => { si = +e.target.value; load(); } }, scen.map((s, i) => el("option", { value: i }, s.name)));
      host.append(head("실험 · 리랭킹: 점수를 매기면 그 순서로 다시 정렬", "점수는 설명용 예시 값, 정렬·hit@k·1/등수는 실제 계산"),
        el("div", { class: "row" }, el("label", {}, "상황"), ssel, el("button", { class: "btn", onclick: load }, "처음 점수로")),
        el("div", { style: "display:grid;grid-template-columns:1.1fr 1fr;gap:16px" }, left, right), info);
      load();
    },
  });
})();
