FILEV["p-trend"] = "1.0.0";
/* =====================================================================
   p-trend.js - 흐름(식습관). 달마다의 변화, 요일 버릇, 늘고 준 메뉴
   작은 그래프는 같은 달을 같은 자리에 놓아 위아래로 견주어 볼 수 있다
   ===================================================================== */
const trendTabs = v => seg([["trend", "식습관"], ["body", "몸"]], v, "view", "흐름 보기");
const SPAN = [["6", "6달"], ["13", "13달"], ["25", "2년"], ["all", "전체"]];
route("trend", {
  tab: "trend", title: "흐름",
  render(el, p){
    const n = p.q.n || String(pref.get("span", 13)), end = ymOf(today()), first = ymOf(firstDay());
    let ms = []; for (let m = end; m >= first && (n === "all" || ms.length < +n); m = ymAdd(m, -1)) ms.unshift(m);
    const A = ms.map(m => ({ m, a: aggMonth(m) })), L = [...A].reverse().find(x => x.a);
    if (!L){ put(el, h`${head({ title: "흐름" })}<div class="bar">${trendTabs("trend")}</div>${empty("아직 흐름을 그릴 기록이 없습니다", "하루가 지나면 여기에 달마다의 변화가 모입니다")}`); acts(el, { view: b => b.dataset.v === "body" && go("#/body", { replace: true }) }); return; }
    const a0 = ms[0] + "-01", b0 = today(), len = dayDiff(a0, b0) + 1;
    put(el, h`${head({ title: "흐름" })}<div class="bar">${trendTabs("trend")}${choose(SPAN, n, "span", "기간")}</div>
      <p class="say lead">${headline(A)}</p>
      <div class="mcs">${bars({ t: "단백질", k: "p", A, unit: "g", goal: T.최소, goal2: T.권장, dir: 1, say: "하루 평균" })}${GOAL.map(g => bars({ t: g.t, k: g.k, A, unit: "일", goal: T["주" + g.k], dir: g.dir, max: 7, say: "주당" }))}${bars({ t: "실천율", k: "rate", A, unit: "%", x: 100, dir: 1, max: 100, say: "평균" })}</div>
      <p class="legend"><span><i class="g3"></i>목표를 지킨 달</span><span><i class="rest"></i>못 지킨 달</span><span><i class="ln"></i>목표</span></p>
      <p class="note">실천율은 단백질 최소, 채소, 야식 없음, 튀김 없음, 단 음료 없음, 술 없음, 잠(적은 날만) 가운데 지킨 비율입니다.</p>
      <details class="more"><summary>표로 보기</summary>${monthTable(A)}</details>
      <div class="cols2 wide-l"><div>${weekdays(a0, b0)}</div><div>${menuTop(a0)}</div></div>
      ${menuMoves(a0, len)}`);
    $("#span", el).onchange = e => { pref.set("span", e.target.value); setHash(p, "#/trend?n=" + e.target.value); paint(p); };
    acts(el, { view: b => b.dataset.v === "body" && go("#/body", { replace: true }) });
    barTips(el);
  },
});
/* 맨 위 한 줄. 요즘 석 달과 그 앞 석 달을 견준다. 이번 달은 아직 끝나지 않아 뺀다 */
function headline(A){
  const end = addDays(ymOf(today()) + "-01", -1), a = ymAdd(ymOf(end), -2) + "-01", now = agg(a, end), was = agg(ymAdd(ymOf(a), -3) + "-01", addDays(a, -1));
  if (!now || !was) return "두 달 넘게 적으면 좋아진 것과 나빠진 것을 여기에 알려 드립니다.";
  const c = compare(now, was), f = x => `${josa(x.g.t, "이", "가")} 주 ${f1(x.a)}일에서 ${f1(x.b)}일로`;
  const span = `${+a.slice(5, 7)}월부터 ${+end.slice(5, 7)}월까지는 그 앞 석 달보다 `;
  if (!c.up.length && !c.down.length) return span + "크게 달라진 것이 없습니다.";
  return span + [c.up[0] ? f(c.up[0]) + " 좋아졌" : "", c.down[0] ? f(c.down[0]) + " 나빠졌" : ""].filter(Boolean).join("고, ") + "습니다.";
}
/* 작은 막대그래프 하나 */
function bars(o){
  const v = o.A.map(z => z.a ? z.a[o.k] * (o.x || 1) : null), max = o.max || Math.max(...v.filter(z => z != null), o.goal2 || 0, 1) * 1.08, L = v.length - 1 - [...v].reverse().findIndex(z => z != null), now = v[L], f = o.unit === "일" ? f1 : f0;
  const ok = z => z == null ? false : o.goal == null ? false : o.dir > 0 ? round(z, 1) >= o.goal : round(z, 1) <= o.goal;
  const say = i => v[i] == null ? `${ymName(o.A[i].m)}, 기록 없음` : `${ymName(o.A[i].m)} ${o.say} ${f(v[i])}${o.unit}`;
  return h`<figure class="mc ${o.goal == null ? "plain" : ""}"><figcaption><b>${o.t}</b><span>${f(now)}<i>${o.unit}</i></span></figcaption>
    <div class="bars" data-bars="${JSON.stringify(v.map((_, i) => say(i)))}" data-now="${L}" role="img" aria-label="${o.t}, ${say(0)}, ${say(L)}${o.goal != null ? `, 목표 ${o.goal}${o.unit} ${o.dir > 0 ? "이상" : "이하"}` : ""}">
      ${o.goal != null ? h`<u style="bottom:${o.goal / max * 100}%"></u>` : ""}${o.goal2 ? h`<u style="bottom:${o.goal2 / max * 100}%"></u>` : ""}
      ${v.map((z, i) => h`<span class="${i === L ? "last" : ""}">${z == null ? "" : h`<i class="${ok(z) ? "ok" : ""}" style="height:${Math.max(1.5, Math.min(100, z / max * 100))}%"></i>`}</span>`)}</div>
    <p class="cap"><span data-cap>${o.A[L].m === ymOf(today()) ? "이번 달" : ymName(o.A[L].m)} ${o.say}</span><small>${o.goal != null ? `목표 ${o.goal}${o.unit} ${o.dir > 0 ? "이상" : "이하"}` : ""}</small></p></figure>`;
}
/* 막대 위를 짚으면 그달 값을 아래 줄에 보여 준다 */
function barTips(el){
  $$("[data-bars]", el).forEach(b => {
    const say = JSON.parse(b.dataset.bars), cap = $("[data-cap]", b.parentNode), was = cap.textContent, sp = $$("span", b);
    const at = e => { const r = b.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left) / r.width * say.length), 0, say.length - 1); sp.forEach((x, k) => x.classList.toggle("hi", k === i)); cap.textContent = say[i]; };
    b.onpointermove = at; b.onpointerdown = at;
    b.onpointerleave = e => { if (e.pointerType === "mouse"){ sp.forEach(x => x.classList.remove("hi")); cap.textContent = was; } };
  });
}
function monthTable(A){
  const rows = [...A].reverse().filter(x => x.a);
  return h`<div class="scroll"><table class="mt"><thead><tr><th scope="col">달</th><th scope="col">기록</th><th scope="col">단백질</th>${GOAL.map(g => h`<th scope="col">${g.t}</th>`)}<th scope="col">운동 시간</th><th scope="col">실천율</th></tr></thead><tbody>${rows.map(({ m, a }) => h`<tr><th scope="row"><a href="${link("cal", m)}">${m.slice(2).replace("-", ".")}</a></th><td>${a.n}일</td><td class="${a.p >= T.최소 ? "ok" : ""}">${f0(a.p)}</td>${GOAL.map(g => h`<td class="${okGoal(g.k, a[g.k]) ? "ok" : ""}">${f1(a[g.k])}</td>`)}<td>${f0(a.min)}분</td><td>${Math.round(a.rate * 100)}%</td></tr>`)}</tbody></table></div><p class="note">단백질은 하루 평균 g, 항목은 주당 날수입니다. 초록은 목표를 지킨 값입니다.</p>`;
}
/* 요일 버릇: 그 요일에 기록한 날 가운데 며칠이나 그랬는지 */
function weekdays(a, b){
  const l = S.keys.filter(d => d >= a && d < b).map(D).filter(x => x.rec), by = WEEK.map((_, i) => l.filter(x => wdIx(x.d) === i));
  if (by.some(x => x.length < 3)) return "";
  const R = GOAL.map(g => ({ g, v: by.map(x => x.filter(z => z.has[g.k]).length / x.length) }));
  const top = R.filter(r => r.g.dir < 0).map(r => ({ r, hi: Math.max(...r.v), lo: Math.min(...r.v) })).sort((x, y) => (y.hi - y.lo) - (x.hi - x.lo))[0];
  const w = v => WEEK[top.r.v.indexOf(v)] + "요일";
  return sec("요일 버릇", h`<p class="say">${josa(top.r.g.t, "은", "는")} ${w(top.hi)}에 가장 잦고(${Math.round(top.hi * 100)}%) ${w(top.lo)}에 가장 드뭅니다(${Math.round(top.lo * 100)}%).</p>
    <table class="wd"><thead><tr><th scope="col"><span class="vh">항목</span></th>${WEEK.map(x => h`<th scope="col">${x}</th>`)}</tr></thead><tbody>
    <tr><th scope="row">단백질</th>${by.map(x => { const v = avg(x.map(z => z.p)); return h`<td class="s${step(v, [70, 80, 90, 100])}">${f0(v)}</td>`; })}</tr>
    ${R.map(r => h`<tr><th scope="row">${r.g.t}</th>${r.v.map(v => h`<td class="s${step(v, [.15, .3, .5, .7])}">${Math.round(v * 100)}</td>`)}</tr>`)}</tbody></table>
    <p class="note">단백질은 평균 g, 나머지는 그 요일에 그랬던 날의 비율(%)입니다. 진할수록 많습니다.</p>`);
}
/* 이 기간에 자주 먹은 것 */
function menuTop(a){
  const top = [...menus().values()].map(o => ({ o, n: o.log.filter(x => x.d >= a).length })).filter(x => x.n).sort((x, y) => y.n - x.n).slice(0, 10);
  return top.length ? sec("자주 먹은 것", h`<div class="hb">${top.map(x => h`<a href="${link("menu", x.o.key)}"><span><b>${x.o.name}</b><i>${x.n}번</i></span><em style="width:${x.n / top[0].n * 100}%"></em></a>`)}</div>`) : "";
}
/* 바로 앞 같은 길이의 기간보다 늘고 준 것. 견줄 기록이 모자라면 보여 주지 않는다 */
function menuMoves(a, len){
  const a2 = addDays(a, -len);
  if (firstDay() > addDays(a2, 30)) return "";
  const mv = [...menus().values()].map(o => { const n = o.log.filter(x => x.d >= a).length, w = o.log.filter(x => x.d >= a2 && x.d < a).length; return { o, n, w, d: n - w }; });
  const up = mv.filter(x => x.d >= 3).sort((x, y) => y.d - x.d).slice(0, 6), dn = mv.filter(x => x.d <= -3).sort((x, y) => x.d - y.d).slice(0, 6), ls = l => h`<ul class="mv">${l.map(x => h`<li><a href="${link("menu", x.o.key)}"><b>${x.o.name}</b><small>${x.w}번에서 ${x.n}번</small></a></li>`)}</ul>`;
  return up.length + dn.length ? h`<div class="two-s">${up.length ? sec("늘어난 것", ls(up)) : ""}${dn.length ? sec("줄어든 것", ls(dn)) : ""}</div><p class="note">바로 앞 같은 길이의 기간과 견주었습니다.</p>` : "";
}
