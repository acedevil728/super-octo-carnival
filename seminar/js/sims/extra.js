/* 추가 애니메이션: 어텐션 / 벡터 DB 갱신 / 단계 흐름(chain) / 리랭킹 / 온톨로지 */
(function () {
  const { el, esc } = DECK;
  const NS = "http://www.w3.org/2000/svg";
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* 1) 어텐션: 단어가 서로를 얼마나 ‘보는가’ ------------------------------- */
  DECK.registerSim("attention", {
    mount(host) {
      const toks = ["3호기", "PM이", "끝나서", "그것을"];
      /* 「그것을」 행은 [3호기 0.70 · PM이 0.20 · 끝나서 0.10]. 앞쪽 단어 행은 설명용 숫자(앞 단어만 봄) */
      const W = [[1, 0, 0, 0], [.3, .7, 0, 0], [.15, .35, .5, 0], [.7, .2, .1, 0]];
      let sel = 3, timer = null;
      const wrap = el("div", { style: "position:relative;padding-top:78px" });
      const svg = svgEl("svg"); svg.style.cssText = "position:absolute;left:0;top:0;width:100%;height:78px;overflow:visible";
      const row = el("div", { style: "display:flex;justify-content:center;gap:34px" });
      const cols = toks.map((t, i) => {
        const lab = el("div", { class: "mono", style: "text-align:center;font-size:15px;margin-top:4px;min-height:22px" });
        const b = el("button", { class: "btn", style: "font-size:24px;padding:10px 20px", onclick: () => { stop(); sel = i; draw(); } }, t);
        const c = el("div", { style: "display:flex;flex-direction:column;align-items:center" }, b, lab);
        c._b = b; c._l = lab; return c;
      });
      cols.forEach((c) => row.append(c));
      wrap.append(svg, row);
      const note = el("div", { class: "msg", style: "margin-top:10px;font-size:17px" });
      function draw() {
        svg.innerHTML = "";
        const cx = (c) => c.offsetLeft + c.offsetWidth / 2;
        cols.forEach((c, j) => {
          c._b.className = "btn" + (j === sel ? " on" : "");
          c._l.textContent = j === sel ? "(보는 자리)" : (W[sel][j]).toFixed(2);
          c._l.style.color = j === sel ? "var(--muted)" : "var(--accent2)";
          if (j === sel || !W[sel][j]) return;
          const x1 = cx(cols[sel]), x2 = cx(c), dx = Math.abs(x2 - x1), y = 74, cy = y - 20 - dx * 0.22;
          svg.append(svgEl("path", { d: `M${x1},${y} Q${(x1 + x2) / 2},${cy} ${x2},${y}`, fill: "none", stroke: "var(--accent)", "stroke-width": 1 + W[sel][j] * 12, opacity: 0.25 + W[sel][j] * 0.75, "stroke-linecap": "round" }));
        });
        note.innerHTML = sel === 3 ? "‘<b>그것을</b>’ 자리는 ‘<b>3호기</b>’에 가장 큰 가중치(0.70)를 줍니다 → <b>그것 = 3호기</b>, 그래서 ‘가동했다’의 대상이 3호기로 이어집니다. ‘다시’·‘가동했다’는 아직 나오지 않은 토큰이라 보지 않습니다." : `‘${esc(toks[sel])}’ 단어가 뜻을 정할 때 다른 단어를 얼마나 참고하는지 보여 줍니다. 단어를 눌러 바꿔 보세요.`;
      }
      function stop() { clearInterval(timer); timer = null; }
      host.append(head("애니메이션 · 어텐션: 「3호기 PM이 끝나서 그것을 다시 가동했다」", "가중치는 설명용 예시"), wrap, note,
        el("div", { class: "row" }, el("button", { class: "btn pri", onclick: () => { stop(); timer = setInterval(() => { sel = (sel + 1) % 4; draw(); }, 1400); } }, "▶ 자동 재생"), el("button", { class: "btn", onclick: stop }, "■ 멈춤")));
      setTimeout(draw, 30);
      return stop;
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

  /* 4) 리랭킹: 순위가 다시 정렬된다 ---------------------------------------- */
  DECK.registerSim("rerank", {
    mount(host) {
      const scen = [
        { name: "정답이 위로 올라가는 경우 (hit@1 ↑)", gold: "MAN-023", before: ["MAN-013", "MAN-014", "MAN-023", "SOP-ETCH-009", "EHS-001", "EDU-016"], after: ["MAN-023", "MAN-013", "MAN-014", "SOP-ETCH-009", "EHS-001", "EDU-016"], sc: { "MAN-023": 0.91, "MAN-013": 0.74, "MAN-014": 0.7, "SOP-ETCH-009": 0.33, "EHS-001": 0.2, "EDU-016": 0.1 } },
        { name: "정답이 오히려 밀려나는 경우 (hit@3 ↓)", gold: "SOP-ETCH-011", before: ["SOP-ETCH-007", "SOP-ETCH-011", "MAN-023", "MAN-013", "EHS-001", "EDU-016"], after: ["SOP-ETCH-007", "MAN-023", "MAN-013", "SOP-ETCH-011", "EHS-001", "EDU-016"], sc: { "SOP-ETCH-007": 0.88, "MAN-023": 0.8, "MAN-013": 0.77, "SOP-ETCH-011": 0.52, "EHS-001": 0.3, "EDU-016": 0.1 } },
      ];
      const H = 40; let si = 0, after = false;
      const box = el("div", { style: "position:relative;height:" + H * 6 + "px;margin:8px 0" }), info = el("div"); let rows = {};
      function build() {
        box.innerHTML = ""; rows = {};
        const s = scen[si];
        s.before.forEach((id) => { const r = el("div", { class: "msg", style: `position:absolute;left:0;right:0;height:${H - 6}px;margin:0;display:flex;align-items:center;justify-content:space-between;transition:top .9s ease,background .3s;${id === s.gold ? "border:1px solid var(--accent2);" : ""}` }); r._id = id; rows[id] = r; box.append(r); });
        place();
      }
      function place() {
        const s = scen[si], order = after ? s.after : s.before;
        order.forEach((id, i) => {
          const r = rows[id]; r.style.top = i * H + "px";
          r.innerHTML = `<span><b style="color:var(--accent)">${i + 1}</b>　${esc(id)}${id === s.gold ? " ★" : ""}</span><span class="mono" style="color:var(--muted)">${after ? "재채점 " + s.sc[id].toFixed(2) : ""}</span>`;
        });
        const gb = s.before.indexOf(s.gold) + 1, ga = s.after.indexOf(s.gold) + 1;
        info.innerHTML = `정답(★) 순위: ${after ? `<b>${gb}위 → ${ga}위</b> ` : `<b>${gb}위</b> `}` + (after ? `<span class="pill ${ga < gb ? "ok" : "bad"}">${ga < gb ? "올라감" : "내려감"}</span> <span class="small" style="color:var(--muted);font-size:14px">${ga === 1 ? "hit@1 달성" : ga > 3 ? "top-3 밖으로 밀림 → 평균으로 보면 이득이 없을 수도" : ""}</span>` : '<span class="small" style="color:var(--muted);font-size:14px">하이브리드 검색 결과 (상위 30개 중 6개만 표시)</span>');
      }
      const ssel = el("select", { onchange: (e) => { si = +e.target.value; after = false; build(); } }, scen.map((s, i) => el("option", { value: i }, s.name)));
      host.append(head("애니메이션 · 리랭킹: 후보를 질문과 함께 다시 읽어 순서 바꾸기", "점수는 설명용"),
        el("div", { class: "row" }, el("label", {}, "상황"), ssel, el("button", { class: "btn pri", onclick: () => { after = !after; place(); } }, "▶ 리랭킹 실행 / 되돌리기")),
        box, info);
      build();
    },
  });

  /* 5) 온톨로지 vs 지식 그래프 --------------------------------------------- */
  DECK.registerSim("ontology", {
    mount(host) {
      const T = {
        nodes: [{ id: "eq", l: "설비", x: 14, y: 30, k: 0 }, { id: "bad", l: "불량", x: 50, y: 16, k: 1 }, { id: "act", l: "조치", x: 50, y: 52, k: 2 }, { id: "doc", l: "문서", x: 86, y: 34, k: 3 }, { id: "job", l: "작업", x: 86, y: 58, k: 4 }, { id: "cause", l: "원인(글자)", x: 84, y: 8, k: 5 }],
        edges: [["eq", "bad", "겪었다"], ["bad", "cause", "원인은"], ["act", "bad", "조치했다"], ["doc", "act", "근거다"], ["doc", "eq", "적용된다"], ["job", "doc", "개정했다"]],
      };
      const G = {
        nodes: [{ id: "e1", l: "ETCH-04", x: 10, y: 14, k: 0 }, { id: "e2", l: "ETCH-05", x: 10, y: 50, k: 0 }, { id: "b1", l: "척킹 불량 #1", x: 42, y: 6, k: 1 }, { id: "b2", l: "척킹 불량 #2", x: 42, y: 26, k: 1 }, { id: "b3", l: "척킹 불량 #3", x: 42, y: 46, k: 1 }, { id: "c", l: "ESC 표면 오염", x: 76, y: 22, k: 5 }, { id: "a", l: "ESC 세정", x: 42, y: 60, k: 2 }, { id: "d", l: "SOP-ETCH-011", x: 80, y: 52, k: 3 }],
        edges: [["e1", "b1", "겪었다"], ["e1", "b2", "겪었다"], ["e2", "b3", "겪었다"], ["b1", "c", "원인은"], ["b2", "c", "원인은"], ["b3", "c", "원인은"], ["a", "b3", "조치했다"], ["d", "a", "근거다"], ["d", "e1", "적용된다"]],
        q: { name: "‘척킹 불량들의 공통 원인은?’ → 원인은 관계만 따라가기", hi: [3, 4, 5] , name2: "‘ETCH-05 불량은 어떻게 조치했고 근거는?’ → 겪었다 → 조치했다 → 근거다", hi2: [2, 6, 7] },
      };
      const colors = ["var(--blue)", "var(--bad)", "var(--ok)", "var(--accent2)", "var(--accent)", "var(--muted)"];
      let mode = "onto", hl = [], timer = null;
      const svg = svgEl("svg", { viewBox: "0 0 100 68" }); svg.style.cssText = "width:100%;height:235px;background:var(--panel2);border-radius:12px";
      const info = el("div", { style: "margin-top:6px" });
      function draw() {
        const D = mode === "onto" ? T : G; svg.innerHTML = "";
        const defs = svgEl("defs"), mk = svgEl("marker", { id: "ar", viewBox: "0 0 6 6", refX: 5, refY: 3, markerWidth: 4, markerHeight: 4, orient: "auto" });
        mk.append(svgEl("path", { d: "M0,0 L6,3 L0,6 z", fill: "var(--muted)" })); defs.append(mk); svg.append(defs);
        const P = (id) => D.nodes.find((n) => n.id === id);
        D.edges.forEach((e, i) => {
          const a = P(e[0]), b = P(e[1]), on = hl.includes(i);
          svg.append(svgEl("line", { x1: a.x + 9, y1: a.y + 3, x2: b.x + 9, y2: b.y + 3, stroke: on ? "var(--accent2)" : "var(--line)", "stroke-width": on ? 1.4 : 0.6, "marker-end": "url(#ar)" }));
          const t = svgEl("text", { x: (a.x + b.x) / 2 + 9, y: (a.y + b.y) / 2 + 2.2, "font-size": 3.1, fill: on ? "var(--accent2)" : "var(--muted)", "text-anchor": "middle" }); t.textContent = e[2]; svg.append(t);
        });
        D.nodes.forEach((n) => {
          svg.append(svgEl("rect", { x: n.x - 1, y: n.y, width: 20, height: 6, rx: 2, fill: "var(--panel)", stroke: colors[n.k], "stroke-width": 0.7 }));
          const t = svgEl("text", { x: n.x + 9, y: n.y + 4.1, "font-size": 3.3, fill: "var(--text)", "text-anchor": "middle" }); t.textContent = n.l; svg.append(t);
        });
        info.innerHTML = mode === "onto" ? '<b>온톨로지</b> = 개체의 <b>종류 5개</b>와 관계 <b>이름 6개</b>의 ‘틀’. 아직 내용은 비어 있습니다.' : '<b>지식 그래프</b> = 그 틀을 <b>실제 기록</b>으로 채운 것. 관계만 따라가며 질문에 답합니다.';
      }
      function play(hi, n) { clearInterval(timer); hl = []; draw(); let k = 0; timer = setInterval(() => { if (k >= hi.length) { clearInterval(timer); return; } hl = hi.slice(0, ++k); draw(); }, 900); }
      const mbtn = (m, t) => el("button", { class: "btn mm" + (mode === m ? " on" : ""), "data-m": m, onclick: () => { mode = m; hl = []; clearInterval(timer); host.querySelectorAll(".mm").forEach((b) => b.classList.toggle("on", b.dataset.m === mode)); host.querySelectorAll(".qb").forEach((b) => (b.style.display = mode === "graph" ? "" : "none")); draw(); } }, t);
      host.append(head("애니메이션 · 온톨로지(틀) 와 지식 그래프(내용)", "관계 6종: 겪었다·원인은·조치했다·적용된다·근거다·개정했다"),
        el("div", { class: "row" }, mbtn("onto", "온톨로지(틀)"), mbtn("graph", "지식 그래프(내용)"),
          el("button", { class: "btn pri qb", style: "display:none", onclick: () => { mode = "graph"; play(G.q.hi); } }, "▶ 공통 원인 질문"),
          el("button", { class: "btn pri qb", style: "display:none", onclick: () => play(G.q.hi2) }, "▶ 조치·근거 질문")),
        svg, info);
      draw();
      return () => clearInterval(timer);
    },
  });
})();
