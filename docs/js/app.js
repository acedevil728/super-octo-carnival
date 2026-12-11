/* 앱: 홈 / 슬라이드 렌더 / 내비게이션 */
(function () {
  const { inline, esc, el } = DECK;
  const $ = (s) => document.querySelector(s);
  const stage = $("#stage");
  let cur = null;            // {n, i}
  let cleanups = [];
  let lastDir = 1;

  /* ---------- 데이터 조립 ---------- */
  function slidesOf(day) {
    const cover = { layout: "cover", title: day.title, blocks: [], notes: day.notes };
    return [cover, ...day.slides];
  }
  const dayByN = (n) => DECK.days.find((d) => d.n === n);

  /* 터미널 표기: 프롬프트(❯ $)와 줄 끝 주석(# …)만 색을 입힌다 */
  function termHtml(src) {
    return esc(src).split("\n").map((ln) => {
      let m = ln.match(/^(\s*)([$❯])(\s)(.*)$/);
      if (m) ln = `${m[1]}<span class="pr">${m[2]}</span>${m[3]}${m[4]}`;
      m = ln.match(/^(.*\S)(\s+)(#\s.*)$/);
      if (m) ln = `${m[1]}${m[2]}<span class="cm">${m[3]}</span>`;
      return ln;
    }).join("\n");
  }

  /* ---------- 블록 렌더 ---------- */
  function rBlocks(blocks, ctx) { return blocks.map((x) => rBlock(x, ctx)).join(""); }
  function rBlock(x, ctx) {
    const i = ctx.i++;
    const st = `style="--i:${i}"`;
    switch (x.t) {
      case "p": return `<p class="blk" ${st}>${inline(x.x)}</p>`;
      case "ul": return `<ul class="blk" ${st}>${x.items.map((s) => `<li>${inline(s)}</li>`).join("")}</ul>`;
      case "cards": {
        const c = x.cols || Math.min(x.items.length, 4);
        return `<div class="blk cards c${c}" ${st}>${x.items.map((it) =>
          `<div class="card"><div class="ch">${it.icon ? `<span class="ic">${it.icon}</span>` : ""}<span>${inline(it.h)}</span></div>${it.x ? `<div class="cx">${inline(it.x)}</div>` : ""}</div>`).join("")}</div>`;
      }
      case "table":
        return `<table class="blk tbl" ${st}><thead><tr>${x.head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${x.rows.map((r) => `<tr>${r.map((c) => `<td>${inline(String(c))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      case "code": return `<pre class="blk code" ${st}><code>${termHtml(x.x)}</code></pre>`;
      case "stats":
        return `<div class="blk stats" ${st}>${x.items.map((s) => `<div class="stat"><div class="n">${inline(s.n)}</div><div class="l">${inline(s.l)}</div></div>`).join("")}</div>`;
      case "steps":
        return `<div class="blk steps" ${st}>${x.items.map((s, k) => {
          const [a, bb] = Array.isArray(s) ? s : [s, ""];
          return `${k ? '<span class="ar">▶</span>' : ""}<div class="st">${inline(a)}${bb ? `<small>${inline(bb)}</small>` : ""}</div>`;
        }).join("")}</div>`;
      case "callout":
        return `<div class="blk callout ${x.kind}" ${st}><div class="ck">${{ tip: "TIP", warn: "주의", key: "핵심" }[x.kind] || "TIP"}</div>${inline(x.x)}</div>`;
      case "cols":
        return `<div class="blk cols ${x.ratio || ""}" ${st}><div>${rBlocks(x.left, ctx)}</div><div>${rBlocks(x.right, ctx)}</div></div>`;
      case "sim": {
        const k = ctx.sims.push({ id: x.id, props: x.props }) - 1;
        return `<div class="blk sim-host" ${st} data-k="${k}" style="--i:${i};display:flex;flex-direction:column;min-height:0"></div>`;
      }
    }
    return "";
  }

  /* ---------- 슬라이드 렌더 ---------- */
  function clean() { cleanups.forEach((f) => { try { f && f(); } catch (e) {} }); cleanups = []; }

  function renderSlide() {
    clean();
    const day = dayByN(cur.n);
    const slides = slidesOf(day);
    cur.i = Math.max(0, Math.min(slides.length - 1, cur.i));
    const s = slides[cur.i];
    const back = lastDir < 0 ? " back" : "";
    const foot = `<footer><span>Day ${day.n} · ${esc(day.title)}</span><span>${cur.i + 1} / ${slides.length}</span></footer>`;
    const ctx = { i: 0, sims: [] };
    let html;
    if (s.layout === "cover") {
      html = `<section class="slide cover${back}"><div class="daynum">DAY ${String(day.n).padStart(2, "0")}</div><h1>${esc(day.title)}</h1><div class="sub">${inline(day.subtitle || "")}</div><div class="goals">${(day.goals || []).map((g) => `<div><i>●</i>${inline(g)}</div>`).join("")}</div></section>`;
    } else if (s.layout === "section") {
      html = `<section class="slide section${back}"><div class="pt">${esc(s.tag || "")}</div><h2>${esc(s.title)}</h2><div class="desc">${inline(s.desc || "")}</div>${foot}</section>`;
    } else {
      html = `<section class="slide${back}"><header>${s.tag ? `<span class="tag">${esc(s.tag)}</span>` : ""}<h2>${esc(s.title)}</h2></header><div class="body">${rBlocks(s.blocks, ctx)}</div>${foot}</section>`;
    }
    stage.innerHTML = html;
    stage.querySelectorAll(".sim-host").forEach((h) => {
      const { id, props } = ctx.sims[+h.dataset.k];
      const def = DECK.sims[id];
      const box = el("div", { class: "sim" });
      h.append(box);
      if (!def) { box.textContent = "시뮬레이션 '" + id + "' 이(가) 아직 등록되지 않았습니다."; return; }
      try { cleanups.push(def.mount(box, props || {})); } catch (e) { box.textContent = "시뮬레이션 오류: " + e.message; console.error(e); }
    });
    $("#progress").style.width = ((cur.i + 1) / slides.length) * 100 + "%";
    renderNotes(s);
    document.title = `Day ${day.n} · ${s.title || day.title} — GenAI 세미나`;
    updateToc();
  }

  function renderNotes(s) {
    const n = $("#notes");
    n.innerHTML = `<div class="nh">발표자 노트</div>${s.notes ? inline(s.notes) : '<span class="small">이 슬라이드에는 노트가 없습니다.</span>'}`;
  }

  /* ---------- 홈 ---------- */
  function renderHome() {
    clean();
    const home = $("#home");
    const cards = [];
    for (let n = 1; n <= DECK.roadmap.length; n++) {
      const d = dayByN(n);
      const r = DECK.roadmap.find((x) => x.n === n) || { n, title: "준비 중", desc: "" };
      const ready = !!d;
      const tk = (DECK.tracks || {})[r.track] || null;
      const title = ready ? d.title : r.title;
      const desc = ready ? d.subtitle : r.desc;
      const meta = ready ? `${slidesOf(d).length}장 · 시뮬레이션 ${countSims(d)}개` : "예고 · 추후 추가";
      cards.push(`<div class="dcard ${ready ? "" : "soon"} ${tk ? "tracked" : ""}" ${tk ? `style="--tc:${tk.color}"` : ""} data-n="${n}" ${ready ? "" : 'aria-disabled="true"'}>
        <span class="badge">${ready ? "열기" : "준비 중"}</span>
        <div class="dn">DAY ${String(n).padStart(2, "0")}${tk ? ` · ${tk.label}` : ""}</div><h3>${esc(title)}</h3><p>${inline(desc || "")}</p><div class="meta">${meta}</div></div>`);
    }
    home.innerHTML = `<div class="hero"><div class="kicker">GENAI INTENSIVE · 세미나 자료</div>
      <h1>LLM에서 에이전트까지,<br>10일 여정의 지도</h1>
      <p>Agent가 궁금하지만 아직 낯선 분들을 위한 안내서입니다. 매 일차는 <b>개념 → 직접 만져 보는 시뮬레이션 → 다음 일차로의 연결</b> 순서로 이어지고, 앞 일차의 개념이 뒤 일차의 에이전트로 쌓여 갑니다.</p></div>
      <div class="tracks">${Object.values(DECK.tracks || {}).map((k) => `<span class="trk" style="--tc:${k.color}"><i></i>${k.label}</span>`).join("")}</div>
      <div class="path">${cards.join("")}</div>
      <div class="legend">조작: <kbd>←</kbd> <kbd>→</kbd> 슬라이드 이동 · <kbd>G</kbd> 목차 · <kbd>N</kbd> 발표자 노트 · <kbd>F</kbd> 전체 화면 · <kbd>T</kbd> 테마 · <kbd>Esc</kbd> 홈 · 숫자 <kbd>1</kbd>~<kbd>9</kbd> 일차 바로가기</div>`;
    home.querySelectorAll(".dcard:not(.soon)").forEach((c) => c.addEventListener("click", () => go(+c.dataset.n, 0)));
    document.title = "GenAI Intensive 세미나";
    $("#progress").style.width = "0";
  }
  function countSims(d) {
    let c = 0;
    const walk = (bs) => bs.forEach((x) => { if (x.t === "sim") c++; if (x.t === "cols") { walk(x.left); walk(x.right); } });
    d.slides.forEach((s) => walk(s.blocks || []));
    return c;
  }

  /* ---------- 라우팅 ---------- */
  function go(n, i) { location.hash = `#/d${n}/${i + 1}`; }
  function route() {
    const m = location.hash.match(/^#\/d(\d+)\/(\d+)/);
    const showSlides = !!(m && dayByN(+m[1]));
    $("#home").classList.toggle("hidden", showSlides);
    $("#app").classList.toggle("hidden", !showSlides);
    bSide.classList.toggle("hidden", !showSlides);
    closeOverlays();
    if (showSlides) { cur = { n: +m[1], i: +m[2] - 1 }; renderSlide(); fit(); }
    else { cur = null; renderHome(); }
  }
  function step(d) {
    if (!cur) return;
    const len = slidesOf(dayByN(cur.n)).length;
    const ni = cur.i + d;
    if (ni < 0 || ni >= len) return;
    lastDir = d; go(cur.n, ni);
  }

  /* ---------- 좌측 목차 패널 ---------- */
  const side = $("#side"), idx = $("#idx"), daysel = $("#daysel"), bSide = $("#b-side");
  function buildIndex() {
    if (!cur) return;
    const day = dayByN(cur.n);
    daysel.innerHTML = DECK.days.map((d) => `<option value="${d.n}"${d.n === cur.n ? " selected" : ""}>Day ${d.n} · ${esc(d.title)}</option>`).join("") + `<option value="home">홈 · 전체 지도</option>`;
    idx.innerHTML = slidesOf(day).map((s, i) => {
      if (s.layout === "section") return `<a data-i="${i}" class="sec${i === cur.i ? " cur" : ""}">${esc(s.tag ? s.tag + " · " + s.title : s.title)}</a>`;
      const lbl = s.layout === "cover" ? "표지" : s.title;
      return `<a data-i="${i}" class="${i === cur.i ? "cur" : ""}"><span class="no">${i + 1}</span>${esc(lbl)}</a>`;
    }).join("");
    const c = idx.querySelector("a.cur"); if (c) c.scrollIntoView({ block: "nearest" });
  }
  idx.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a && cur) go(cur.n, +a.dataset.i); });
  daysel.addEventListener("change", () => { if (daysel.value === "home") location.hash = "#/"; else go(+daysel.value, 0); daysel.blur(); });
  function updateToc() { buildIndex(); }
  function setSide(open) {
    side.classList.toggle("closed", !open);
    try { localStorage.setItem("deck-side", open ? "1" : "0"); } catch (e) {}
  }
  function toggleSide() { setSide(side.classList.contains("closed")); }
  function closeOverlays() {}
  function toggleNotes() { $("#notes").classList.toggle("show"); }
  (function initSide() {
    let v = null; try { v = localStorage.getItem("deck-side"); } catch (e) {}
    side.classList.toggle("closed", v === "0" || (v == null && innerWidth < 900));
  })();

  /* ---------- 화면 맞춤 ---------- */
  function fit() {
    const v = $("#viewport");
    if (!v.clientWidth) return;
    stage.style.setProperty("--s", Math.min(v.clientWidth / 1280, v.clientHeight / 720));
  }
  addEventListener("resize", fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe($("#viewport"));

  /* ---------- 입력 ---------- */
  addEventListener("keydown", (e) => {
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (!cur) { if (/^[1-9]$/.test(k) && dayByN(+k)) go(+k, 0); if (k === "t" || k === "T") toggleTheme(); return; }
    if (k === "ArrowRight" || k === "PageDown" || (k === " " && !(t && t.tagName === "BUTTON"))) { e.preventDefault(); step(1); }
    else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); step(-1); }
    else if (k === "Home") go(cur.n, 0);
    else if (k === "End") go(cur.n, slidesOf(dayByN(cur.n)).length - 1);
    else if (k === "g" || k === "G") toggleSide();
    else if (k === "n" || k === "N") toggleNotes();
    else if (k === "f" || k === "F") toggleFull();
    else if (k === "t" || k === "T") toggleTheme();
    else if (k === "Escape") location.hash = "#/";
  });
  let tx = null;
  addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
  addEventListener("touchend", (e) => {
    if (tx == null || !cur) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 70 && !e.target.closest(".sim")) step(dx < 0 ? 1 : -1);
  });
  function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); }
  function toggleTheme() {
    const r = document.documentElement;
    const nt = r.dataset.theme === "light" ? "dark" : "light";
    r.dataset.theme = nt;
    try { localStorage.setItem("deck-theme", nt); } catch (e) {}
  }
  try { const th = localStorage.getItem("deck-theme"); if (th) document.documentElement.dataset.theme = th; } catch (e) {}

  $("#b-home").onclick = () => (location.hash = "#/");
  bSide.onclick = toggleSide;
  $("#b-notes").onclick = toggleNotes;
  $("#b-theme").onclick = toggleTheme;
  $("#b-full").onclick = toggleFull;
  addEventListener("hashchange", route);
  route();
})();
