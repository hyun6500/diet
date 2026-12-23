FILEV["p-cal"] = "1.0.0";
/* =====================================================================
   p-cal.js - 달력. 한 달은 작은 식판으로, 한 해는 칸 색으로
   ===================================================================== */
const LOOK = [["식판", "식판"], ["실천율", "실천율"], ["단백질", "단백질"], ...GOAL.map(g => [g.k, g.t])];
/* 다섯 단계 진하기. 실천율은 초록, 단백질은 파랑 */
const step = (v, cuts) => cuts.filter(c => v >= c).length;
const rateStep = r => step(r, [.4, .55, .7, .85]), proStep = p => step(p, [40, T.최소, (T.최소 + T.권장) / 2, T.권장]);
/* 칸 하나의 모양. 없으면 빈 칸 */
function look(x, k){
  if (k === "실천율") return x.rec ? { c: "g" + rateStep(x.rate), t: Math.round(x.rate * 100) } : null;
  if (k === "단백질") return x.rec ? { c: "b" + proStep(x.p), t: f0(x.p) } : null;
  const g = goalOf(k), on = x.has[k];
  if (!on && !x.rec) return null;
  return { c: on ? (g.dir > 0 ? "g3" : "o3") : "off", t: "" };
}
const calTabs = v => seg([["cal", "한 달"], ["year", "한 해"]], v, "view", "달력 보기");

route("cal", {
  tab: "cal", title: "달력",
  render(el, p){
    const t = today(), ym = /^\d{4}-\d{2}$/.test(p.args[0] || "") ? p.args[0] : ymOf(t), k = p.q.v || "식판", a = ym + "-01", cells = range(addDays(a, -wdIx(a)), addDays(ymEnd(ym), 6 - wdIx(ymEnd(ym))));
    const to = m => { setHash(p, link("cal", m) + (k === "식판" ? "" : "?v=" + encodeURIComponent(k))); paint(p); };
    put(el, h`<header class="hd day-h"><button type="button" class="ib" data-a="move" data-v="-1" data-k="prev" aria-label="지난달">${ic("back")}</button>
        <label class="date"><h1>${ymName(ym)}</h1><input type="month" id="pickym" value="${ym}" aria-label="달 고르기"></label>
        <button type="button" class="ib" data-a="move" data-v="1" data-k="next" aria-label="다음 달">${ic("next")}</button>
        <div class="hd-r">${ym === ymOf(t) ? "" : h`<button type="button" class="chip" data-a="now">이번 달로</button>`}<a class="ib only-s" href="#/set" aria-label="설정">${ic("set")}</a></div></header>
      <div class="bar">${calTabs("cal")}${choose(LOOK, k, "look", "달력에 볼 것")}</div>
      <div class="cols2 wide-l"><div class="left"><div class="cal ${k === "식판" ? "trays" : ""}">${WEEK.map((w, i) => h`<span class="cw ${i > 4 ? "we" : ""}">${w}</span>`)}
        ${cells.map(d => { const x = D(d), inn = ymOf(d) === ym, v = k === "식판" ? null : look(x, k); return !inn ? h`<span class="cd out"></span>` : h`<a class="cd ${d === t ? "now" : ""} ${d > t ? "yet" : ""}" href="${link("day", d)}" aria-label="${mdw(d)}${x.rec ? `, 단백질 ${f0(x.p)}그램` : ""}"><span class="dn">${+d.slice(8)}${x.has.운동 ? h`<i class="ex"></i>` : ""}</span>
          ${k === "식판" ? h`${mini(x)}<small class="${x.p >= T.최소 ? "in" : ""}">${x.rec ? f0(x.p) : ""}</small>` : v ? h`<span class="sq ${v.c}">${v.t}</span>` : h`<span class="sq nil"></span>`}</a>`; })}</div>
        ${k === "식판" ? h`${legend()}<p class="note">식판 아래 숫자는 단백질(g), 날짜 옆 점은 운동한 날입니다.</p>` : ""}</div>
      <div class="right">${monthBox(ym)}</div></div>`);
    $("#pickym", el).onchange = e => e.target.value && to(e.target.value);
    $("#look", el).onchange = e => { setHash(p, link("cal", ym) + (e.target.value === "식판" ? "" : "?v=" + encodeURIComponent(e.target.value))); paint(p); };
    swipe($(".cal", el), n => to(ymAdd(ym, n)));
    acts(el, { move: b => to(ymAdd(ym, +b.dataset.v)), now: () => to(ymOf(t)), view: b => b.dataset.v === "year" && go(link("year", ym.slice(0, 4)) + (k === "식판" ? "" : "?v=" + encodeURIComponent(k)), { replace: true }) });
  },
});

/* 한 달 정리와 지난달 비교 */
/* 두 기간을 나란히 놓은 표. 달과 해가 함께 쓴다 */
function cmpTable(a, b, n1, n2){
  const c = compare(a, b), say = d => !b ? "" : !d ? h`<span>비슷함</span>` : d > 0 ? h`<span class="good">좋아짐</span>` : h`<span class="bad">나빠짐</span>`;
  const tr = (n, goal, x, y, ok, d) => h`<tr class="${ok ? "ok" : ""}"><th scope="row">${n}<small>${goal}</small></th><td><b>${x}</b></td><td class="was">${y}</td><td class="chg">${say(d)}</td></tr>`;
  return h`<table class="cmp four"><thead><tr><th scope="col">주당 날수</th><th scope="col">${n1}</th><th scope="col">${n2}</th><th scope="col">변화</th></tr></thead><tbody>
    ${tr("단백질", `하루 ${T.최소}g 이상`, f0(a.p) + "g", b ? f0(b.p) + "g" : "-", a.p >= T.최소, b && Math.abs(a.p - b.p) >= 4 ? a.p - b.p : 0)}
    ${GOAL.map(g => tr(g.t, `${T["주" + g.k]}일 ${g.dir > 0 ? "이상" : "이하"}`, f1(a[g.k]) + "일", b ? f1(b[g.k]) + "일" : "-", okGoal(g.k, a[g.k]), ([...c.up, ...c.down].find(z => z.g === g) || { d: 0 }).d))}</tbody></table>
    <p class="note">초록 숫자는 목표를 지킨 값이고, 0.5일 넘게 달라졌을 때만 좋아짐이나 나빠짐으로 적습니다.</p>`;
}
function monthBox(ym){
  const a = aggMonth(ym), b = aggMonth(ymAdd(ym, -1)), now = ym === ymOf(today());
  if (!a) return empty(now ? "이번 달 기록은 내일부터 모입니다" : "이 달에는 적은 끼니가 없습니다", now ? "집계는 하루가 끝난 날까지만 셉니다" : "");
  const c = compare(a, b), body = S.body.filter(x => ymOf(x.d) === ym).pop();
  const line = (l, w) => l.slice(0, 3).map(x => `${x.g.t} ${f1(x.a)}일에서 ${f1(x.b)}일`).join(", ") + w;
  return h`<section class="sec first"><div class="sec-h"><h2>${now ? "이번 달" : +ym.slice(5) + "월"} 정리</h2></div>
    <p class="say">${now ? "어제까지 " : ""}${a.n}일을 적었고 평균 실천율은 ${Math.round(a.rate * 100)}%입니다.${c.up.length ? " 지난달보다 " + line(c.up, "로 좋아졌습니다.") : ""}${c.down.length ? (c.up.length ? " 아쉬운 것은 " : " 지난달보다 아쉬운 것은 ") + line(c.down, "입니다.") : ""}</p>
    ${cmpTable(a, b, now ? "이번 달" : +ym.slice(5) + "월", now ? "지난달" : +ymAdd(ym, -1).slice(5) + "월")}
    <p class="note">${[a.min ? `운동은 주당 ${f0(a.min)}분` : "", a.sleep != null ? `잠은 평균 ${f1(a.sleep)}시간` : "", a.am + a.noon ? `구내식당은 조식 ${a.am}번, 중식 ${a.noon}번으로 ${num(a.cost)}원` : "", body ? `인바디는 체중 ${body.w}, 골격근 ${body.m}, 체지방 ${body.f}kg` : ""].filter(Boolean).join(". ")}${a.min || a.sleep != null || a.am + a.noon || body ? "입니다." : ""}</p></section>`;
}

/* ---------- 한 해 ---------- */
route("year", {
  tab: "cal", title: "한 해",
  render(el, p){
    const y = /^\d{4}$/.test(p.args[0] || "") ? +p.args[0] : +today().slice(0, 4), k = p.q.v && p.q.v !== "식판" ? p.q.v : "실천율", t = today();
    const to = (yy, kk) => { setHash(p, link("year", yy) + (kk === "실천율" ? "" : "?v=" + encodeURIComponent(kk))); paint(p); };
    const ms = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`), all = agg(`${y}-01-01`, `${y}-12-31`), was = agg(`${y - 1}-01-01`, `${y - 1}-12-31`), g = goalOf(k);
    put(el, h`<header class="hd day-h"><button type="button" class="ib" data-a="move" data-v="-1" data-k="prev" aria-label="지난해">${ic("back")}</button><h1>${y}년</h1><button type="button" class="ib" data-a="move" data-v="1" data-k="next" aria-label="다음 해">${ic("next")}</button><div class="hd-r"><a class="ib only-s" href="#/set" aria-label="설정">${ic("set")}</a></div></header>
      <div class="bar">${calTabs("year")}${choose(LOOK.slice(1), k, "look", "달력에 볼 것")}</div>
      <div class="yr">${ms.map(m => { const a = aggMonth(m), last = +ymEnd(m).slice(8), v = !a ? "" : k === "실천율" ? Math.round(a.rate * 100) + "%" : k === "단백질" ? f0(a.p) : f1(a[k]); return h`<a class="ym" href="${link("cal", m)}">${+m.slice(5)}월</a>${Array.from({ length: 31 }, (_, i) => { const d = `${m}-${pad(i + 1)}`; if (i >= last) return h`<span class="yo"></span>`; const x = S.D.get(d), l = x && d <= t ? look(x, k) : null; return h`<a class="yc ${l ? l.c : ""} ${d === t ? "now" : ""}" href="${link("day", d)}" title="${md(d)}${l && l.t !== "" ? " " + l.t : ""}" tabindex="-1" aria-label="${md(d)}"></a>`; })}<span class="yv">${v}</span>`; })}</div>
      <p class="legend">${k === "실천율" ? ["40% 미만", "40", "55", "70", "85% 이상"].map((n, i) => h`<span><i class="g${i}"></i>${n}</span>`) : k === "단백질" ? ["40g 미만", "40", T.최소, (T.최소 + T.권장) / 2, T.권장 + "g 이상"].map((n, i) => h`<span><i class="b${i}"></i>${n}</span>`) : h`<span><i class="${g.dir > 0 ? "g3" : "o3"}"></i>${g.t} 있던 날</span><span><i class="off"></i>없던 날</span>`}</p>
      ${all ? sec(`${y}년 정리`, h`<p class="say">${all.n}일을 적었고 평균 실천율은 ${Math.round(all.rate * 100)}%입니다.${was ? ` ${y - 1}년에는 ${was.n}일, ${Math.round(was.rate * 100)}%였습니다.` : ""}</p>${cmpTable(all, was, y + "년", y - 1 + "년")}`) : empty("이 해에는 적은 끼니가 없습니다")}`);
    $("#look", el).onchange = e => to(y, e.target.value);
    swipe($(".yr", el), n => to(y + n, k));
    acts(el, { move: b => to(y + +b.dataset.v, k), view: b => b.dataset.v === "cal" && go(link("cal", y === +t.slice(0, 4) ? ymOf(t) : y + "-12") + (p.q.v ? "?v=" + encodeURIComponent(k) : ""), { replace: true }) });
  },
});
