FILEV["p-meal"] = "1.0.0";
/* =====================================================================
   p-meal.js - 끼니 적기
   메뉴를 하나씩 조각으로 담는다. 시트에는 지금까지처럼 쉼표로 이어 적는다.
   [중요] 글 넣는 칸(#q)은 다시 만들지 않는다. 한글을 조합하는 중에 칸이 바뀌면 글자가 깨진다
   ===================================================================== */

/* 지금 적을 끼니. 때가 지난 끼니가 비어 있으면 그것부터. 새벽 4시 전이면 어제 야식 */
function slotNow(d){
  const h = new Date().getHours(), r = row(d);
  if (d !== today()) return Math.max(0, SLOT.findIndex(s => !r[s]));
  const i = h < 10 ? 0 : h < 15 ? 1 : h < 17 ? 2 : h < 20 ? 3 : 4;
  if (i === 4 && !r.저녁) return 3;
  if (i === 2 && !r.점심) return 1;
  return i;
}
function quickAdd(){
  const p = cur(), h = new Date().getHours();
  if (p && p.def === R.defs.day && dayArg(p) !== today()) return mealSheet(dayArg(p), slotNow(dayArg(p)));
  if (h < 4 && !row(today()).아침) return mealSheet(addDays(today(), -1), 4);
  return mealSheet(today(), slotNow(today()));
}

async function mealSheet(d, i){
  if (R.sheets.some(s => s.meal)) return;
  const r = row(d), list = SLOT.map(s => isBlank(r[s]) ? [] : tokens(r[s])), none = SLOT.map(s => !!r[s] && isBlank(r[s])), old = SLOT.map(() => null);
  const touched = new Set(), saved = pref.get("draft", null), draft = saved && saved.d === d && Date.now() - saved.at < 432e5 ? saved : null;
  /* 적다가 앱이 꺼졌으면 이어서 보여 준다. 창을 닫으면 지운다 */
  if (draft) Object.entries(draft.t).forEach(([k, v]) => { list[k] = isBlank(v) ? [] : tokens(v); none[k] = !!v && isBlank(v); touched.add(+k); });
  let sel = -1, hi = -1, sug = [], textMode = false;
  const textOf = k => list[k].length ? joinTokens(list[k]) : none[k] ? "-" : "";
  const dirty = () => { grab(); return [...touched].some(k => textOf(k) !== (r[SLOT[k]] || "")); };

  const s = await sheet({
    title: mdw(d), cls: "tall meal-v", act: h`<button type="button" class="btn main sm" data-save>저장</button>`, guard: () => dirty() || !!$("#q", s.el).value.trim(), ask: s => askLeave(s, save), onClose: () => pref.set("draft", null),
    body: h`<div class="seg slots" role="tablist" aria-label="끼니"></div>
      <div class="mbox"><div class="toks"></div><form autocomplete="off"><input id="q" type="text" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="메뉴 적기" role="combobox" aria-expanded="false" aria-controls="mlist"></form></div>
      <textarea id="raw" rows="4" hidden aria-label="글로 고치기"></textarea>
      <div class="mtot"></div><div class="mqty"></div><div class="mpick" id="mlist"></div>` });
  s.meal = true;
  const q = $("#q", s.el), box = $(".toks", s.el), pickBox = $(".mpick", s.el), qtyBox = $(".mqty", s.el), rawBox = $("#raw", s.el);

  /* ---------- 그리기 ---------- */
  const drawSlots = () => put($(".slots", s.el), h`${SLOT.map((n, k) => { const m = meal(textOf(k)); return h`<button type="button" role="tab" aria-selected="${k === i}" class="${k === i ? "on" : ""}" data-a="slot" data-v="${k}">${n}<i class="${textOf(k) ? m.level : "yet"}"></i></button>`; })}`);
  const drawToks = () => {
    put(box, h`${list[i].map((t, k) => { const x = tokenInfo(t), z = splitQty(t); return h`<button type="button" class="tok ${x.tone} ${k === sel ? "on" : ""}" data-a="tok" data-v="${k}" aria-label="${t}, 수량 고치기">${z.name}${z.qty ? h`<b>${z.qty}</b>` : ""}${z.note ? h`<small>${z.note}</small>` : ""}</button>`; })}`);
    q.placeholder = list[i].length ? "더 적기" : none[i] ? "안 먹음으로 적혀 있습니다" : "메뉴 이름을 적고 쉼표나 완료";
    drawTotal(); drawSlots(); drawQty(); keep();
  };
  const keep = () => {
    if (S.demo) return;
    const t = {}; touched.forEach(k => { t[k] = textOf(k); });
    if (textMode && rawBox.value.trim() !== textOf(i)) t[i] = rawBox.value.trim();
    pref.set("draft", Object.keys(t).length || q.value.trim() ? { d, i, t, q: q.value.trim(), at: Date.now() } : null);
  };
  const drawTotal = () => {
    const m = meal(textOf(i)), c = cautions(m), all = sum(SLOT.map((_, k) => meal(textOf(k)).p));
    put($(".mtot", s.el), none[i] && !list[i].length ? h`<span class="mt-n nil">안 먹음</span>` : !list[i].length ? h`<span class="mt-n nil">아직 담은 것이 없습니다</span>` : h`<span class="mt-n"><b>${f0(m.p)}</b>g</span><span class="mt-t"><strong class="${m.level}">${c.length ? c.map(tagName).join(", ") : LV[m.level]}</strong>하루 합계 ${f0(r.단백질직접 ?? all)}g</span>`);
  };
  const drawQty = () => {
    const t = list[i][sel];
    if (t == null || textMode){ put(qtyBox, ""); return; }
    const z = splitQty(t), x = tokenInfo(t), f = tokenInfo(z.name).food;
    put(qtyBox, h`<div class="qh"><strong>${z.name}</strong><span>${x.unknown.length ? "사전에 없는 메뉴라 단백질을 못 셉니다" : f && f.tags.includes("무열량") ? "단백질 없음" : `단백질 ${f1(x.p)}g${f && plain(f.name).toLowerCase() !== menuKey(z.name) ? `, ${f.name} 기준` : ""}`}</span></div>
      <div class="picks sm">${qtyOpts(z.name).map(v => h`<button type="button" class="pick ${v === z.qty ? "on" : ""}" data-a="qty" data-v="${v}">${v || (f && f.per > 1 ? `1인분(${f1(f.per)}개)` : "1인분")}</button>`)}</div>
      <div class="two"><label class="f"><span>수량 직접 적기</span><input type="text" id="qv" value="${z.qty}" placeholder="3개, 200g, 1/3"></label><label class="f"><span>괄호 메모</span><input type="text" id="qn" value="${z.note.replace(/^\(|\)$/g, "")}" placeholder="빈츠, 반쯤 남김"></label></div>
      <div class="qb"><button type="button" class="btn sm" data-a="rename">${ic("edit")}이름 고치기</button>${x.unknown.length ? h`<button type="button" class="btn sm" data-a="dict">${ic("book")}사전에 추가</button>` : f ? h`<button type="button" class="btn sm" data-a="dict">${ic("book")}사전 보기</button>` : ""}<button type="button" class="btn sm bad" data-a="drop">${ic("trash")}빼기</button></div>`);
    const set = () => { const n = $("#qn", s.el).value.trim().replace(/[()]/g, ""); swap(joinQty({ name: z.name, qty: $("#qv", s.el).value.trim(), note: n ? `(${n})` : "" }), true); };
    $("#qv", s.el).onchange = set; $("#qn", s.el).onchange = set;
    $$("input", qtyBox).forEach(x => x.onkeydown = e => { if (e.key === "Enter" && !e.isComposing){ e.preventDefault(); x.blur(); } });
  };
  const inList = k => list[i].findIndex(t => menuKey(splitQty(t).name) === k);
  const drawPick = () => {
    if (textMode){ put(pickBox, h`<p class="note">쉼표로 나눠 적습니다. 괄호 안은 계산에서 빠집니다.</p><div class="qb"><button type="button" class="btn sm" data-a="mode">${ic("check")}조각으로 보기</button></div>`); return; }
    const v = q.value.trim(); hi = -1;
    if (v){
      sug = suggest(v);
      const same = sug.some(x => x.name === v || x.key === menuKey(v));
      q.setAttribute("aria-expanded", "true");
      put(pickBox, h`<div class="sug" role="listbox">${sug.map((x, k) => { const t = tokenInfo(x.name), c = CAUTION.filter(g => t.tags.includes(g)); return h`<button type="button" role="option" class="sg" data-a="sug" data-v="${k}"><span><b>${x.name}</b><small>${x.own ? `${num(x.own.n)}번, ${ago(x.own.last)}` : "음식사전"}${c.length ? ", " + c.map(tagName).join(", ") : ""}</small></span><em>${t.unknown.length ? "" : f0(t.p) + "g"}</em></button>`; })}
        ${same ? "" : h`<button type="button" role="option" class="sg raw" data-a="asis"><span><b>${v}</b><small>적은 그대로 담기</small></span>${ic("plus")}</button>`}</div>`);
      return;
    }
    q.setAttribute("aria-expanded", "false"); sug = [];
    const a = often(i, d, 14), b = combos(i, d, 5);
    put(pickBox, h`<div class="mp"><h3>${SLOT[i]}에 자주 먹는 것</h3><div class="picks">${a.map(o => h`<button type="button" class="pick ${inList(o.key) >= 0 ? "on" : ""}" aria-pressed="${inList(o.key) >= 0}" data-a="often" data-v="${usualName(o)}" data-key="${o.key}">${usualName(o)}</button>`)}<button type="button" class="pick no ${none[i] && !list[i].length ? "on" : ""}" aria-pressed="${none[i] && !list[i].length}" data-a="none">안 먹음</button></div></div>
      ${b.length ? h`<div class="mp"><h3>지난 ${SLOT[i]} 그대로</h3>${b.map(c => h`<button type="button" class="combo" data-a="combo" data-v="${c.text}"><span>${c.text}</span><small>${ago(c.d)}</small></button>`)}</div>` : ""}
      <div class="qb"><button type="button" class="btn sm ghost" data-a="mode">${ic("text")}글로 고치기</button></div>`);
  };
  const draw = () => { drawToks(); drawPick(); };

  /* ---------- 고치기 ---------- */
  const mark = () => touched.add(i);
  const add = t => { t = t.trim().replace(/\s+/g, " "); if (!t || isBlank(t)) return; list[i].push(t); none[i] = false; sel = -1; mark(); };
  const swap = (t, keep) => { list[i][sel] = t; mark(); if (!keep) sel = -1; drawToks(); };
  const commit = () => { const v = q.value; tokens(v).forEach(add); q.value = ""; draw(); setTimeout(() => { if (q.value && v.endsWith(q.value) && q.value.length < 2){ q.value = ""; drawPick(); } }, 0); };
  /* 글로 고치던 것을 조각으로 되돌린다 */
  const grab = () => { if (!textMode) return; const v = rawBox.value.trim(); if (v !== textOf(i)){ list[i] = isBlank(v) ? [] : tokens(v); none[i] = !!v && isBlank(v); mark(); } };
  const setMode = on => { grab(); textMode = on; sel = -1; rawBox.hidden = !on; $(".mbox", s.el).hidden = on; if (on){ rawBox.value = textOf(i); rawBox.focus(); } draw(); };
  const toSlot = k => { grab(); if (q.value.trim()) commit(); i = k; sel = -1; if (textMode) rawBox.value = textOf(i); draw(); s.el.querySelector(".sheet-b").scrollTop = 0; };
  const save = () => {
    grab(); if (q.value.trim()) commit();
    const set = {}; touched.forEach(k => { if (textOf(k) !== (r[SLOT[k]] || "")) set[SLOT[k]] = textOf(k); });
    const ks = Object.keys(set);
    s.close().then(() => { if (ks.length) saveDay(d, set, { base: r, say: ks.length === 1 ? `${josa(ks[0], "을", "를")} ${set[ks[0]] ? "저장했습니다" : "비웠습니다"}` : `${ks.join(", ")} 기록을 저장했습니다` }); });
  };

  q.oninput = e => {
    const v = q.value.replace(/[，、\n]/g, ","), cut = lastCut(v);
    if (cut >= 0){ tokens(v.slice(0, cut)).forEach(add); q.value = v.slice(cut + 1).trimStart(); drawToks(); }
    if (sel >= 0){ sel = -1; drawToks(); }
    drawPick(); keep();
  };
  rawBox.oninput = keep;
  q.onkeydown = e => {
    if (e.isComposing) return;
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && sug.length){
      e.preventDefault(); hi = clamp(hi + (e.key === "ArrowDown" ? 1 : -1), -1, sug.length - 1);
      $$(".sg", pickBox).forEach((b, k) => b.classList.toggle("hi", k === hi));
    }
    if (e.key === "Backspace" && !q.value && list[i].length){ e.preventDefault(); q.value = list[i].pop(); mark(); draw(); }
  };
  $("form", s.box).onsubmit = e => { e.preventDefault(); if (hi >= 0 && sug[hi]){ const n = sug[hi].name; q.value = ""; add(n); draw(); } else if (q.value.trim()) commit(); else if (list[i].length) save(); };
  $("[data-save]", s.el).onclick = save;
  acts(s.box, {
    slot: b => toSlot(+b.dataset.v),
    tok: b => { sel = sel === +b.dataset.v ? -1 : +b.dataset.v; drawToks(); if (sel >= 0) qtyBox.scrollIntoView({ block: "nearest" }); },
    qty: b => { const z = splitQty(list[i][sel]); swap(joinQty({ ...z, qty: b.dataset.v }), true); },
    drop: () => { list[i].splice(sel, 1); sel = -1; mark(); draw(); },
    rename: () => { q.value = list[i][sel]; list[i].splice(sel, 1); sel = -1; mark(); draw(); q.focus(); },
    dict: () => { const z = splitQty(list[i][sel]), f = tokenInfo(z.name).food; foodSheet(f ? f.name : null, { name: z.name, then: () => { drawToks(); drawPick(); } }); },
    sug: b => { const n = sug[+b.dataset.v].name; q.value = ""; add(n); draw(); q.focus(); },
    asis: () => { commit(); q.focus(); },
    often: b => { const k = inList(b.dataset.key); if (k >= 0){ list[i].splice(k, 1); sel = -1; mark(); } else add(b.dataset.v); draw(); },
    combo: b => { tokens(b.dataset.v).forEach(t => { if (inList(menuKey(splitQty(t).name)) < 0) add(t); }); draw(); s.el.querySelector(".sheet-b").scrollTop = 0; },
    none: () => { if (none[i] && !list[i].length){ none[i] = false; list[i] = old[i] || []; } else { old[i] = list[i]; list[i] = []; none[i] = true; } sel = -1; mark(); draw(); },
    mode: () => setMode(!textMode),
  });
  if (draft && draft.q){ q.value = draft.q; }
  draw();
  if (draft) toast("적다 만 것을 이어서 보여 드립니다");
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) q.focus();
}
/* 괄호 밖에 있는 마지막 쉼표 자리 */
function lastCut(v){
  let dep = 0, at = -1;
  [...v].forEach((c, k) => { if (c === "(") dep++; else if (c === ")") dep = Math.max(0, dep - 1); else if (c === "," && !dep) at = k; });
  return at;
}
/* 고를 만한 수량. 내가 적어 온 것이 먼저, 그다음 흔한 것. 적은 양부터 늘어놓는다 */
function qtyOpts(name){
  const o = menus().get(menuKey(name)), f = tokenInfo(name).food, per = f ? f.per : 1;
  const mine = o ? [...o.qty.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]) : [];
  const unit = mine.map(x => x.replace(/^[\d./\s]+/, "")).find(Boolean) || "개";
  const more = per > 1 ? [1, 2, 3, 4].map(n => n + unit) : ["1/2", "2" + (unit === "개" ? "인분" : unit)];
  const size = q => q ? portion(bare(q), per) : 1;
  return uniq(["", ...mine, ...more]).slice(0, 7).sort((a, b) => size(a) - size(b));
}
