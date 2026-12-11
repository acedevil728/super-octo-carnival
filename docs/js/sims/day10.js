/* Day10 시뮬레이션: 첫 과제 고르기 점검 (세 기준을 켜고 끄면 판정이 바뀜) */
(function () {
  const { el } = DECK;
  const OK = "var(--ok)", BAD = "var(--bad)", MU = "var(--muted)";
  const head = (t, r) => el("div", { class: "st-title" }, el("span", {}, t), el("span", { style: "color:var(--muted);font-weight:400" }, r || ""));

  DECK.registerSim("firsttask", {
    mount(host) {
      const C = [
        ["문서가 이미 있다", "지금 가지고 있거나 요청하면 이번 주에 옵니다"],
        ["한 달에 끝난다", "작게 자르면 대개 끝납니다"],
        ["결과를 볼 사람이 있다", "답을 볼 사람이 있습니다"],
      ];
      const on = [true, true, true];
      const boxes = C.map((c, i) => {
        const b = el("button", { class: "btn on", style: "text-align:left;padding:10px 14px;flex:1;min-width:200px", onclick: () => { on[i] = !on[i]; draw(); } });
        b.append(el("div", { style: "font-weight:700;font-size:16px" }), el("div", { style: "font-size:13px;color:var(--muted);margin-top:3px" }, c[1]));
        return b;
      });
      const view = el("div", { style: "margin-top:10px" });
      function draw() {
        boxes.forEach((b, i) => {
          b.className = "btn" + (on[i] ? " on" : "");
          b.firstChild.textContent = (on[i] ? "✔ " : "✖ ") + C[i][0];
        });
        const n = on.filter(Boolean).length;
        const all = n === 3;
        const miss = C.filter((_, i) => !on[i]).map((c) => c[0]);
        view.innerHTML = "";
        view.append(
          el("div", { style: "display:flex;gap:14px;align-items:center;flex-wrap:wrap" },
            el("div", { class: "stat" }, el("div", { class: "n", style: "color:" + (all ? OK : BAD) }, n + " / 3"), el("div", { class: "l" }, "맞는 기준")),
            el("div", { style: "font-size:17px;font-weight:700;color:" + (all ? OK : BAD) },
              all ? "세 기준에 모두 맞습니다. 이 일로 시작합니다" : "하나라도 아니면 두 번째 후보를 봅니다"),
          ),
          all ? null : el("div", { style: "margin-top:6px;color:var(--muted);font-size:14.5px" }, "빠진 기준: " + miss.join(" · ")),
        );
      }
      host.append(head("첫 과제 점검", "기준을 눌러 켜고 끄기"), el("div", { style: "display:flex;gap:10px;flex-wrap:wrap" }, ...boxes), view);
      draw();
      return () => {};
    },
  });
})();
