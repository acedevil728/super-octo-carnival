/* 코어: 일차/시뮬레이션 등록소 + 슬라이드 블록 헬퍼 */
(function () {
  const DECK = (window.DECK = { days: [], sims: {}, roadmap: [] });

  DECK.registerDay = (d) => {
    DECK.days = DECK.days.filter((x) => x.n !== d.n);
    DECK.days.push(d);
    DECK.days.sort((a, b) => a.n - b.n);
  };
  DECK.registerSim = (id, def) => { DECK.sims[id] = def; };

  DECK.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // **굵게**  `코드`  ==강조==  줄바꿈
  DECK.inline = (s) =>
    DECK.esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/==([^=]+)==/g, "<mark>$1</mark>")
      .replace(/\n/g, "<br>");

  DECK.el = function (tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v;
      else if (k === "style") e.style.cssText = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const c of kids.flat()) {
      if (c == null || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(c));
    }
    return e;
  };

  /* ---- 슬라이드 작성 헬퍼 (day 파일에서 const {S,SEC,p,ul,...} = DECK.b 로 사용) ---- */
  const b = (DECK.b = {});
  b.p = (x) => ({ t: "p", x });
  b.ul = (...items) => ({ t: "ul", items: items.flat() });
  b.cards = (items, cols) => ({ t: "cards", items, cols });
  b.table = (head, rows) => ({ t: "table", head, rows });
  b.code = (x) => ({ t: "code", x });
  b.stats = (items) => ({ t: "stats", items });
  b.steps = (items) => ({ t: "steps", items });
  b.callout = (x, kind) => ({ t: "callout", x, kind: kind || "tip" });
  b.sim = (id, props) => ({ t: "sim", id, props: props || {} });
  b.cols = (a, bb, ratio) => {
    // cols([좌블록들],[우블록들],비율)  또는  cols([[좌],[우]], 비율)
    if (Array.isArray(a) && a.length === 2 && Array.isArray(a[0]) && Array.isArray(a[1]) && (bb === undefined || typeof bb === "string"))
      return { t: "cols", left: a[0], right: a[1], ratio: bb };
    return { t: "cols", left: a, right: bb, ratio };
  };
  // S(제목, [블록...], {tag, notes, appendix})
  b.S = (title, blocks, opt) => Object.assign({ layout: "content", title, blocks }, opt || {});
  b.SEC = (tag, title, desc, notes) => ({ layout: "section", tag, title, desc, notes, blocks: [] });
})();
