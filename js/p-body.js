FILEV["p-body"] = "1.0.0";
/* =====================================================================
   p-body.js - 몸(인바디). 변화 그래프, 체지방이 줄 때와 늘 때의 식습관, 측정 적기
   ===================================================================== */
route("body", {
  tab: "trend", title: "몸",
  render(el, p){
    const B = S.body.filter(x => x.w != null).sort((a, b) => a.d < b.d ? -1 : 1), n = B.length, L = B[n - 1], P = B[n - 2];
    const top = h`${head({ title: "흐름", right: h`<button type="button" class="chip" data-a="add">${ic("plus")}측정 추가</button>` })}<div class="bar">${trendTabs("body")}</div>`;
    const on = { view: b => b.dataset.v === "trend" && go("#/trend", { replace: true }), add: () => bodySheet(null), edit: b => bodySheet(b.dataset.v), more: () => { p.st.all = true; paint(p); } };
    if (!L){ put(el, h`${top}${empty("아직 측정 기록이 없습니다", "인바디를 잰 날 체중, 골격근량, 체지방량을 적어 두면 변화가 그려집니다")}`); acts(el, on); return; }
    const next = [T.근육1, T.근육2, T.근육3].find(v => L.m < v), diff = (a, b, good) => a == null || b == null ? "" : h`<small class="${a === b || !good ? "" : (a - b) * good > 0 ? "good" : "bad"}">${a === b ? "그대로" : `${f1(Math.abs(a - b))} ${a > b ? "늘었음" : "줄었음"}`}</small>`;
    const pct = x => x.f != null && x.w ? x.f / x.w * 100 : null;
    put(el, h`${top}
      <section class="now-b"><p class="when">${ymdw(L.d)}, ${ago(L.d)}</p>
        <dl><div><dt>체중</dt><dd><b>${fx(L.w)}</b>kg</dd>${P ? diff(L.w, P.w, 0) : ""}</div><div><dt>골격근량</dt><dd><b>${fx(L.m)}</b>kg</dd>${P ? diff(L.m, P.m, 1) : ""}</div><div><dt>체지방량</dt><dd><b>${fx(L.f)}</b>kg</dd>${P ? diff(L.f, P.f, -1) : ""}</div><div><dt>체지방률</dt><dd><b>${fx(pct(L))}</b>%</dd>${P ? diff(round(pct(L), 1), round(pct(P), 1), -1) : ""}</div></dl>
        <p class="note">${P ? `늘고 준 것은 바로 앞 측정(${ymdw(P.d)})과 견준 값입니다. ` : ""}${next ? `골격근 목표 ${next}kg까지 ${f1(next - L.m)}kg 남았습니다.` : "골격근 목표를 모두 이뤘습니다."}</p></section>
      ${n > 1 ? h`<div class="lcs" data-lines>${[["w", "체중", null], ["m", "골격근량", next], ["f", "체지방량", null]].map(([k, t, g]) => lineChart(B, k, t, g))}<p class="cap" data-lcap>그래프를 짚으면 그날 값이 나옵니다</p></div>` : ""}
      <div class="cols2"><div>${habits(B)}</div><div>${sec(`측정 기록 ${n}번`, h`<div class="scroll"><table class="mt bt"><thead><tr><th scope="col">날짜</th><th scope="col">체중</th><th scope="col">골격근</th><th scope="col">체지방</th><th scope="col">지방률</th><th scope="col">복부</th><th scope="col">내장</th></tr></thead><tbody>${[...B].reverse().slice(0, p.st.all ? n : 12).map(x => h`<tr><th scope="row"><button type="button" class="lk" data-a="edit" data-v="${x.d}" aria-label="${x.d} 측정 고치기">${x.d.slice(2).replace(/-/g, ".")}</button>${x.memo ? h`<small>${x.memo}</small>` : ""}</th><td>${fx(x.w)}</td><td>${fx(x.m)}</td><td>${fx(x.f)}</td><td>${fx(pct(x))}</td><td>${x.a == null ? "-" : x.a.toFixed(2)}</td><td>${x.v ?? "-"}</td></tr>`)}</tbody></table></div>${!p.st.all && n > 12 ? h`<div class="btns"><button type="button" class="btn" data-a="more">${n - 12}번 더 보기</button></div>` : ""}<p class="note">날짜를 누르면 고치거나 지울 수 있습니다.</p>`)}</div></div>`);
    acts(el, on);
    lineTips(el, B);
  },
});

/* 선 그래프. 세 장이 같은 날짜 축을 쓴다 */
const LC = { w: 340, h: 92, l: 4, r: 40, t: 10, b: 14 };
const lx = (B, d) => LC.l + dayDiff(B[0].d, d) / Math.max(1, dayDiff(B[0].d, B[B.length - 1].d)) * (LC.w - LC.l - LC.r);
function lineChart(B, k, t, goal){
  const l = B.filter(x => x[k] != null), v = l.map(x => x[k]).concat(goal ? [goal] : []), lo = Math.min(...v), hi = Math.max(...v), sp = Math.max(hi - lo, 1), y = z => LC.t + (hi - z) / sp * (LC.h - LC.t - LC.b), last = l[l.length - 1];
  /* 넉 달 넘게 재지 않은 사이는 어떻게 변했는지 알 수 없으므로 점선으로 잇는다 */
  const at = x => `${lx(B, x.d).toFixed(1)} ${y(x[k]).toFixed(1)}`, solid = [], gap = [];
  l.forEach((x, i) => { if (i && dayDiff(l[i - 1].d, x.d) > 120){ gap.push(`M${at(l[i - 1])}L${at(x)}`); solid.push("M" + at(x)); } else solid.push((i ? "L" : "M") + at(x)); });
  const ys = []; for (let yy = +B[0].d.slice(0, 4) + 1; yy <= +B[B.length - 1].d.slice(0, 4); yy++) ys.push(String(yy));
  return h`<figure class="lc"><figcaption><b>${t}</b><small>${fx(Math.min(...l.map(x => x[k])))}에서 ${fx(Math.max(...l.map(x => x[k])))} 사이 (kg)</small></figcaption>${raw(`<svg viewBox="0 0 ${LC.w} ${LC.h}" role="img" aria-label="${t} ${f1(l[0][k])}에서 ${f1(last[k])}으로">
    ${ys.map(yy => { const x = lx(B, yy + "-01-01").toFixed(1); return `<path class="gr" d="M${x} ${LC.t - 4}V${LC.h - LC.b}"/><text class="ax" x="${x}" y="${LC.h - 2}" text-anchor="middle">${yy}</text>`; }).join("")}
    ${goal ? `<path class="gl" d="M${LC.l} ${y(goal)}H${LC.w - LC.r}"/><text class="gt" x="${LC.w - LC.r + 5}" y="${y(goal) + 4}">목표 ${goal}</text>` : ""}
    <path class="ln gap ${k}" d="${gap.join("")}"/><path class="ln ${k}" d="${solid.join("")}"/>${l.map((x, i) => i === l.length - 1 ? "" : `<circle class="pt ${k}" cx="${lx(B, x.d).toFixed(1)}" cy="${y(x[k]).toFixed(1)}" r="1.5"/>`).join("")}
    <circle class="pt end ${k}" cx="${lx(B, last.d).toFixed(1)}" cy="${y(last[k]).toFixed(1)}" r="4"/><text class="vl" x="${lx(B, last.d) + 8}" y="${y(last[k]) + 4 + (goal && Math.abs(y(goal) - y(last[k])) < 12 ? 12 : 0)}">${fx(last[k])}</text>
    <path class="cr" d="M0 ${LC.t - 4}V${LC.h - LC.b}" visibility="hidden"/></svg>`)}</figure>`;
}
function lineTips(el, B){
  const box = $("[data-lines]", el);
  if (!box) return;
  const cap = $("[data-lcap]", box), svgs = $$("svg", box);
  const at = e => {
    const r = svgs[0].getBoundingClientRect(), x = (e.clientX - r.left) / r.width * LC.w, b = B.reduce((m, z) => Math.abs(lx(B, z.d) - x) < Math.abs(lx(B, m.d) - x) ? z : m, B[0]);
    svgs.forEach(s => { const c = $(".cr", s); c.setAttribute("visibility", "visible"); c.setAttribute("transform", `translate(${lx(B, b.d).toFixed(1)} 0)`); });
    cap.textContent = `${ymdw(b.d)}: 체중 ${fx(b.w)}, 골격근 ${fx(b.m)}, 체지방 ${fx(b.f)}kg`;
  };
  box.onpointermove = e => { if (e.target.closest("svg")) at(e); }; box.onpointerdown = e => { if (e.target.closest("svg")) at(e); };
}

/* 측정 전 4주의 식습관을, 체지방이 줄어든 때와 늘어난 때로 나눠 견준다 */
function habits(B){
  const l = B.map((x, i) => ({ x, p: B[i - 1] })).filter(z => z.p && z.x.f != null && z.p.f != null && z.x.f !== z.p.f).map(z => ({ d: z.x.f - z.p.f, a: agg(addDays(z.x.d, -28), addDays(z.x.d, -1)) })).filter(z => z.a && z.a.n >= 14);
  const dn = l.filter(z => z.d < 0), up = l.filter(z => z.d > 0);
  if (dn.length < 3 || up.length < 3) return "";
  const R = [["단백질", "p", "g", 1], ...GOAL.map(g => [g.t, g.k, "일", g.dir])].map(([t, k, u, dir]) => { const a = avg(dn.map(z => z.a[k])), b = avg(up.map(z => z.a[k])); return { t, u, a, b, good: (a - b) * dir > 0, size: Math.abs(a - b) / Math.max(a, b, .1) }; });
  const big = R.filter(r => r.u === "일" && Math.abs(r.a - r.b) >= .3 && r.good).sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b)).slice(0, 2);
  return sec("체지방이 줄 때와 늘 때", h`<p class="say">${big.length ? `체지방이 줄어든 측정 전 4주에는 ${big.map(r => `${josa(r.t, "이", "가")} 주 ${f1(r.a)}일`).join(", ")}이었고, 늘어난 때에는 ${big.map(r => `${f1(r.b)}일`).join(", ")}이었습니다.` : "두 때의 식습관에 뚜렷한 차이가 없습니다."}</p>
    <table class="cmp"><thead><tr><th scope="col">측정 전 4주</th><th scope="col">줄었을 때</th><th scope="col">늘었을 때</th></tr></thead><tbody>${R.map(r => { const f = r.u === "g" ? f0 : f1; return h`<tr><th scope="row">${r.t}</th><td><b>${f(r.a)}${r.u}</b></td><td class="was">${f(r.b)}${r.u}</td></tr>`; })}</tbody></table>
    <p class="note">줄어든 측정 ${dn.length}번과 늘어난 측정 ${up.length}번의 평균입니다. 함께 나타난 모습일 뿐 원인이라고 할 수는 없습니다.</p>`);
}

/* ---------- 측정 적기 ---------- */
async function bodySheet(d){
  const x = d ? S.body.find(b => b.d === d) : null, last = S.body[S.body.length - 1] || {}, v = x || { d: today() };
  const f = (k, t, st, ph) => h`<label class="f"><span>${t}</span><input type="number" name="${k}" inputmode="decimal" step="${st}" min="0" max="300" value="${v[k] ?? ""}" placeholder="${ph ?? ""}"></label>`;
  const s = await sheet({ title: x ? "측정 고치기" : "측정 추가", act: h`<button type="button" class="btn main sm" data-save>저장</button>`, body: h`<form class="form">
    <label class="f"><span>잰 날</span><input type="date" name="d" value="${v.d}" max="${today()}" required></label>
    <div class="two">${f("w", "체중 (kg)", .1, last.w)}${f("m", "골격근량 (kg)", .1, last.m)}</div><div class="two">${f("f", "체지방량 (kg)", .1, last.f)}${f("a", "복부지방률", .01, last.a)}</div><div class="two">${f("v", "내장지방 레벨", 1, last.v)}<label class="f"><span>메모</span><input type="text" name="memo" value="${v.memo || ""}"></label></div>
    <p class="note">체지방률은 체중과 체지방량으로 저절로 셈합니다. 흐린 숫자는 지난번 값입니다.</p><p class="err" role="alert"></p>
    ${x ? h`<div class="btns"><button type="button" class="btn ghost" data-a="del">${ic("trash")}이 측정 지우기</button></div>` : ""}</form>` });
  const form = $("form", s.el), err = $(".err", s.el), btn = $("[data-save]", s.el);
  const run = async (fn, say) => { btn.disabled = true; err.textContent = ""; try { await fn(); await s.close(); toast(say); } catch (e){ err.textContent = e.message; } btn.disabled = false; };
  const save = () => {
    const r = { d: form.d.value, memo: form.memo.value.trim() }; ["w", "m", "f", "a", "v"].forEach(k => { r[k] = toNum(form[k].value); });
    if (!isYmd(r.d)){ err.textContent = "잰 날을 골라 주세요"; return; }
    if (r.w == null || r.m == null || r.f == null){ err.textContent = "체중, 골격근량, 체지방량은 꼭 필요합니다"; return; }
    if (r.m + r.f >= r.w){ err.textContent = "골격근량과 체지방량을 더하면 체중보다 큽니다. 숫자를 확인해 주세요"; return; }
    run(() => saveBody(r, x ? x.d : undefined), "측정을 저장했습니다");
  };
  btn.onclick = save; form.onsubmit = e => { e.preventDefault(); save(); };
  acts(s.box, { del: async () => { if (await confirmSheet({ title: "측정 지우기", body: h`<p>${ymdw(x.d)} 측정을 지웁니다. 되돌릴 수 없습니다.</p>`, ok: "지우기", bad: true })) run(() => dropBody(x.d), "측정을 지웠습니다"); } });
}
