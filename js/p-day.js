FILEV["p-day"] = "1.0.0";
/* =====================================================================
   p-day.js - 오늘(하루) 화면
   식판, 단백질, 그날의 체크, 이번 주 목표, 예전의 오늘
   ===================================================================== */
const dayArg = p => isYmd(p.args[0]) ? p.args[0] : today();
route("day", {
  tab: "day",
  title: p => dayArg(p) === today() ? "오늘" : md(dayArg(p)),
  render(el, p){
    const d = dayArg(p), x = D(d), t = today(), y = addDays(d, -1);
    put(el, h`<header class="hd day-h">
        <button type="button" class="ib" data-a="move" data-v="-1" data-k="prev" aria-label="하루 앞으로">${ic("back")}</button>
        <label class="date"><h1>${mdw(d)}</h1><input type="date" value="${d}" id="pickday" aria-label="날짜 고르기"></label>
        <button type="button" class="ib" data-a="move" data-v="1" data-k="next" aria-label="하루 뒤로">${ic("next")}</button>
        <div class="hd-r"><a class="ib only-s" href="#/set" aria-label="설정">${ic("set")}</a></div>
      </header>
      <div class="cols2">
        <div class="left">
          ${d !== t ? h`<p class="when two-end"><span>${d.slice(0, 4) === t.slice(0, 4) ? "" : d.slice(0, 4) + "년, "}${ago(d)}</span><button type="button" class="lk" data-a="today" data-k="today">오늘로 가기</button></p>` : ""}
          ${tray(x)}
          <button type="button" class="pro" data-a="protein" data-k="pro" aria-label="단백질 자세히 보기">
            <span class="pro-n"><b>${f0(x.p || 0)}</b><i>g</i></span>
            <span class="pro-t"><strong>단백질${x.r.단백질직접 != null ? " (직접 적음)" : ""}</strong>${x.p == null && d < t ? "적은 끼니가 없습니다" : left(x.p || 0)}</span>
          </button>
          ${sticks(x.p)}
          ${x.unknown.length ? h`<p class="note un">${ic("warn")}<span>음식사전에 없어 단백질을 못 셌습니다: ${uniq(x.unknown).map(u => h`<button type="button" class="lk" data-a="newfood" data-v="${u}">${u}</button> `)}</span></p>` : ""}
        </div>
        <div class="right">
          ${checks(d, x, t, y)}
        </div>
      </div>
      <div class="cols2"><div>${weekBox(d)}</div><div>${pastBox(d)}</div></div>`);
    $("#pickday", el).onchange = e => { if (isYmd(e.target.value)) jump(p, e.target.value); };
    const memo = $("#memo", el);
    const grow = () => { memo.style.height = "auto"; memo.style.height = memo.scrollHeight + 2 + "px"; };
    grow(); memo.oninput = grow;
    memo.onblur = () => saveDay(d, { 메모: memo.value }, { say: "메모를 저장했습니다", quiet: true });
    swipe($(".left", el), n => jump(p, addDays(d, n)));
    acts(el, {
      move: b => jump(p, addDays(d, +b.dataset.v)), today: () => jump(p, t),
      meal: b => mealSheet(d, +b.dataset.i), protein: () => proteinSheet(d), newfood: b => foodSheet(null, { name: plain(b.dataset.v) }),
      ex: () => exSheet(d), sleep: b => sleepSheet(b.dataset.d),
      flip: b => { const k = b.dataset.v; saveDay(d, { [k]: x.r[k] ? "" : 1 }); },
      water: b => { const v = clamp(round((x.r.물 || 0) + b.dataset.v * .25, 2), 0, 10); saveDay(d, { 물: v || "" }, { wait: 1200 }); },
      mood: b => saveDay(d, { 컨디션: +b.dataset.v === x.r.컨디션 ? "" : +b.dataset.v }),
      goday: b => jump(p, b.dataset.d),
    });
  },
});
function jump(p, d){ setHash(p, d === today() ? "#/" : link("day", d)); paint(p); afterShow(p); }

const sleepText = x => x.sleep == null ? "" : `${hourText(x.r.취침)} ~ ${hourText(x.r.기상)}, ${f1(x.sleep)}시간`;
const MOOD = ["", "나쁨", "별로", "보통", "좋음", "아주 좋음"];
function checks(d, x, t, y){
  const r = x.r, last = D(y), night = d === t && last.sleep == null;
  const ex = x.ex.length ? [x.ex.join(", "), r.분 ? r.분 + "분" : ""].filter(Boolean).join(", ") : "";
  return h`<div class="rows">
    <button type="button" class="row" data-a="ex" data-k="ex"><span>운동</span><b class="${ex ? "" : "nil"}">${ex || "적기"}${r.운동메모 ? h`<small>${r.운동메모}</small>` : ""}</b>${ic("next")}</button>
    ${night || d === t ? h`<button type="button" class="row" data-a="sleep" data-d="${y}" data-k="sleep0"><span>어젯밤 잠</span><b class="${last.sleep == null ? "nil" : ""}">${sleepText(last) || "적기"}</b>${ic("next")}</button>` : h`<button type="button" class="row" data-a="sleep" data-d="${d}" data-k="sleep1"><span>이날 밤 잠</span><b class="${x.sleep == null ? "nil" : ""}">${sleepText(x) || "적기"}</b>${ic("next")}</button>`}
    <div class="row"><span>체크</span><span class="flips">${[["약", "약"], ["조식", "구내 조식"], ["중식", "구내 중식"]].map(([k, n]) => h`<button type="button" class="flip ${r[k] ? "on" : ""}" aria-pressed="${!!r[k]}" data-a="flip" data-v="${k}" data-k="flip-${k}">${r[k] ? ic("check") : ""}${n}</button>`)}</span></div>
    <div class="row"><span>물</span>${stepper({ a: "water", v: r.물 || 0, min: 0, label: "물", text: r.물 ? r.물 + "L" : h`<i class="nil">0L</i>` })}</div>
    <div class="row"><span>컨디션</span><span class="mood" role="group" aria-label="컨디션">${[1, 2, 3, 4, 5].map(n => h`<button type="button" class="${r.컨디션 === n ? "on" : ""}" aria-pressed="${r.컨디션 === n}" aria-label="${n}, ${MOOD[n]}" data-a="mood" data-v="${n}" data-k="mood${n}">${n}</button>`)}<small>${MOOD[r.컨디션 || 0]}</small></span></div>
    <label class="row memo"><span>메모</span><textarea id="memo" rows="1" placeholder="회식, 여행, 몸 상태처럼 나중에 찾아볼 말">${r.메모 || ""}</textarea></label>
  </div>`;
}

/* ---------- 이번 주 목표 ----------
   칸이 차면 그날 있었던 일이다. 채소, 운동, 공복은 찰수록 좋고 나머지는 비어 있을수록 좋다 */
function weekBox(d){
  const m = monday(d), ds = range(m, addDays(m, 6)), t = today(), xs = ds.map(D), this_ = m === monday(t);
  const line = g => {
    const n = xs.filter(x => x.d <= t && x.has[g.k]).length, goal = T["주" + g.k], up = g.dir > 0, ok = up ? n >= goal : n <= goal, over = !up && n > goal;
    return h`<tr class="${up ? "up" : "dn"} ${ok ? "ok" : ""} ${over ? "over" : ""}"><th scope="row">${g.k === "공복" ? `공복 ${f1(T.공복시간)}시간` : g.t}</th>${xs.map(x => h`<td>${x.d > t ? "" : x.has[g.k] ? h`<i class="on" title="${md(x.d)} ${g.t}"></i>` : x.rec || (g.k === "운동" && S.days[x.d]) ? h`<i></i>` : ""}</td>`)}
      <td class="res"><b>${n}</b><small>${goal}일 ${up ? "이상" : "이하"}</small>${over ? ic("warn") : up && ok ? ic("check") : ""}</td></tr>`;
  };
  const pr = xs.filter(x => x.rec && x.d < t), mean = avg(pr.map(x => x.p));      // 평균은 하루가 끝난 날만. 시트와 같다
  return sec(this_ ? "이번 주 목표" : `${md(m)} 주 목표`, h`<div class="wk-w"><table class="wk"><thead><tr><th scope="col"><span class="vh">항목</span></th>${xs.map((x, i) => h`<th scope="col" class="${x.d === d ? "now" : ""}"><button type="button" data-a="goday" data-d="${x.d}" aria-label="${mdw(x.d)} 보기">${WEEK[i]}<small>${+x.d.slice(8)}</small></button></th>`)}<th scope="col" class="res">날수</th></tr></thead>
    <tbody><tr class="prow"><th scope="row">단백질</th>${xs.map(x => h`<td>${x.rec && x.d <= t ? h`<em class="${x.p >= T.최소 ? "in" : ""}">${f0(x.p)}</em>` : ""}</td>`)}<td class="res"><b>${f0(mean)}</b><small>하루 평균 g</small></td></tr>${GOAL.map(line)}</tbody></table></div>`,
    h`<a class="lk" href="#/set/goal">목표 바꾸기</a>`);
}

/* ---------- 예전의 오늘 ---------- */
function pastBox(d){
  const l = [];
  for (let y = +d.slice(0, 4) - 1; y >= +firstDay().slice(0, 4); y--){ const k = y + d.slice(4); if (isYmd(k) && S.days[k] && D(k).rec) l.push(D(k)); }
  return l.length ? sec(d === today() ? "예전의 오늘" : `예전의 ${md(d)}`, h`<div class="past">${l.map(x => h`<a href="${link("day", x.d)}"><span class="pt">${mini(x)}<b>${x.d.slice(0, 4)}</b></span><p>${SLOT.map(s => x.r[s] && !isBlank(x.r[s]) ? h`<span><i>${s}</i> ${x.r[s]}</span>` : "")}</p></a>`)}</div>`) : "";
}

/* ---------- 단백질 자세히 ---------- */
async function proteinSheet(d){
  const x = D(d);
  const s = await sheet({ title: `${md(d)} 단백질`, act: h`<button type="button" class="btn main sm" data-save>저장</button>`, body: h`<p class="say">음식사전의 1인분 값으로 어림한 수치입니다. 한 끼는 ${T.상한}g까지만 더합니다.</p>
    ${SLOT.map((k, i) => ate(x.ms[i]) ? h`<div class="brk"><h3>${k} <b>${f1(x.ms[i].p)}g</b>${sum(x.ms[i].items.map(z => z.p)) > T.상한 ? h`<small>상한 적용</small>` : ""}</h3>${x.ms[i].items.map(z => h`<p class="${z.food ? "" : "un"}"><span>${z.name}</span><small>${z.food ? (z.food.name.replace(/ /g, "").toLowerCase() === plain(z.name).toLowerCase() ? "" : z.food.name + " 기준") : "사전에 없음"}</small><b>${z.food ? f1(z.p) : "-"}</b></p>`)}</div>` : "")}
    <label class="f"><span>정확히 아는 값이 있으면 직접 적기 (g)</span><input type="number" inputmode="decimal" min="0" max="400" step="0.1" id="direct" value="${x.r.단백질직접 ?? ""}" placeholder="비워 두면 어림한 값을 씁니다"></label>` });
  $("[data-save]", s.el).onclick = () => { const v = toNum($("#direct", s.el).value); if (v != null && (v < 0 || v > 400)) return toast("0에서 400 사이로 적어 주세요", { bad: true }); s.close().then(() => saveDay(d, { 단백질직접: v ?? "" }, { say: v == null ? "어림한 값을 씁니다" : `단백질을 ${f1(v)}g으로 적었습니다` })); };
}

/* ---------- 운동 ---------- */
async function exSheet(d){
  const r = row(d), on = new Set(exList(r)), cnt = {}, memos = [];
  [...S.keys].reverse().forEach(k => { exList(S.days[k]).forEach(e => { cnt[e] = (cnt[e] || 0) + (k >= addDays(today(), -180) ? 30 : 1); }); const m = S.days[k].운동메모; if (m && k !== d && !memos.includes(m) && memos.length < 5) memos.push(m); });
  const list = [...S.ex].sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0));
  const s = await sheet({ title: `${md(d)} 운동`, act: h`<button type="button" class="btn main sm" data-save>저장</button>`, guard: () => dirty(), ask: s => askLeave(s, save), body: h`
    <div class="picks">${list.map(e => h`<button type="button" class="pick ${on.has(e) ? "on" : ""}" aria-pressed="${on.has(e)}" data-a="ex" data-v="${e}">${e}</button>`)}</div>
    <label class="f"><span>시간 (분). 여러 가지를 했으면 합쳐서</span><input type="number" inputmode="numeric" min="0" max="1000" id="mins" value="${r.분 ?? ""}"></label>
    <div class="picks sm">${[30, 50, 60, 90, 120].map(n => h`<button type="button" class="pick" data-a="min" data-v="${n}">${n}분</button>`)}</div>
    <label class="f"><span>메모</span><input type="text" id="exm" value="${r.운동메모 || ""}" placeholder="푸시업 50개, 등"></label>
    ${memos.length ? h`<div class="picks sm">${memos.map(m => h`<button type="button" class="pick" data-a="memo" data-v="${m}">${m}</button>`)}</div>` : ""}` });
  const get = () => ({ 운동: S.ex.filter(e => on.has(e)).concat([...on].filter(e => !S.ex.includes(e))).join(", "), 분: on.size ? toNum($("#mins", s.el).value) ?? "" : "", 운동메모: $("#exm", s.el).value.trim() });
  const dirty = () => { const v = get(); return Object.keys(v).some(k => fix(k, v[k]) !== fix(k, r[k]) && !(k === "운동" && [...on].sort().join() === exList(r).sort().join())); };
  const save = () => { const v = get(); if ([...on].sort().join() === exList(r).sort().join()) delete v.운동; s.close().then(() => saveDay(d, v, { say: on.size ? "운동을 저장했습니다" : "운동 기록을 비웠습니다" })); };
  $("[data-save]", s.el).onclick = save;
  acts(s.box, {
    ex: b => { const e = b.dataset.v; on.has(e) ? on.delete(e) : on.add(e); b.classList.toggle("on", on.has(e)); b.setAttribute("aria-pressed", on.has(e)); },
    min: b => { $("#mins", s.el).value = b.dataset.v; }, memo: b => { $("#exm", s.el).value = b.dataset.v; },
  });
}

/* ---------- 잠 ----------
   시트 규칙: 취침은 그날 밤 잠든 시각, 기상은 다음날 일어난 시각이고 둘 다 그날 줄에 적는다 */
/* 자정 무렵의 0.5 같은 값은 시트 수식이 23:30 꼴로 적은 것(하루의 0.98)과 헷갈린다. 그 구간만 24 를 더해 적는다 */
const late = (h, wake) => round((wake ? h > 0 && h < 1 : (h > 0 && h < .2) || (h > .8 && h < 1.2 && h !== 1)) ? h + 24 : h, 2);
async function sleepSheet(d){
  const r = row(d), lastIn = [...S.keys].reverse().map(k => S.days[k]).find(x => x.취침 != null && x.기상 != null) || {};
  const a = r.취침 != null ? hourText(r.취침) : "", b = r.기상 != null ? hourText(r.기상) : "";
  const s = await sheet({ title: `${md(d)} 밤 잠`, cls: "small", act: h`<button type="button" class="btn main sm" data-save>저장</button>`, body: h`
    <p class="say">${md(d)} 밤에 잠들어 ${md(addDays(d, 1))}에 일어난 시각입니다.</p>
    <div class="two"><label class="f"><span>잠든 시각</span><input type="time" id="t1" value="${a || hourText(lastIn.취침 ?? 23.5)}"></label><label class="f"><span>일어난 시각</span><input type="time" id="t2" value="${b || hourText(lastIn.기상 ?? 7)}"></label></div>
    <p class="big" id="len"></p>${a || b ? h`<div class="btns"><button type="button" class="btn ghost" data-clear>${ic("trash")}지우기</button></div>` : ""}` });
  const t1 = $("#t1", s.el), t2 = $("#t2", s.el), calc = () => { const x = toHour(t1.value), y = toHour(t2.value), n = x == null || y == null ? null : (((y - x) % 24) + 24) % 24; put($("#len", s.el), n == null ? "" : h`<b>${f1(n)}</b>시간 잠 <small>${n >= T.수면 ? "목표를 지켰습니다" : `목표 ${T.수면}시간까지 ${f1(T.수면 - n)}시간 모자랍니다`}</small>`); };
  t1.oninput = t2.oninput = calc; calc();
  $("[data-save]", s.el).onclick = () => { if (!t1.value || !t2.value) return toast("두 시각을 모두 넣어 주세요", { bad: true }); const v = { 취침: late(toHour(t1.value)), 기상: late(toHour(t2.value), true) }; s.close().then(() => saveDay(d, v, { say: "잠을 저장했습니다" })); };
  const c = $("[data-clear]", s.el); if (c) c.onclick = () => s.close().then(() => saveDay(d, { 취침: "", 기상: "" }, { say: "잠 기록을 비웠습니다" }));
}
