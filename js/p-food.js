FILEV["p-food"] = "1.0.0";
/* =====================================================================
   p-food.js - 음식사전
   단백질과 태그가 여기서 나온다. 고치면 지난 기록까지 다시 셈한다
   ===================================================================== */
route("foods", {
  title: "음식사전",
  render(el, p){
    const st = p.st, cat = p.q.c || "", mine = [...menus().values()], count = new Map();
    /* 사전 낱말마다 내가 몇 번 먹었는지 */
    mine.forEach(o => { const f = tokenInfo(o.name).food; if (f) count.set(f.name, (count.get(f.name) || 0) + o.n); });
    const miss = mine.filter(o => tokenInfo(o.name).unknown.length).sort((a, b) => a.last < b.last ? 1 : -1);
    put(el, h`${head({ title: "음식사전", back: true, right: h`<button type="button" class="chip" data-a="add">${ic("plus")}음식 추가</button>` })}
      <div class="bar"><label class="find">${ic("find")}<input type="search" id="fq" placeholder="음식 이름, 초성도 됩니다" value="${st.q || ""}" aria-label="음식 찾기"></label>${choose([["", "모든 분류"], ...KIND.map(k => [k, k.replace(",", ", ")])], cat, "fc", "분류")}</div>
      ${miss.length ? sec("사전에 없는 메뉴", h`<p class="note">적기는 했는데 사전에 없어 단백질을 못 센 메뉴입니다. 추가하면 지난 기록까지 다시 셈합니다.</p><div class="picks">${miss.slice(0, 24).map(o => h`<button type="button" class="pick un" data-a="miss" data-v="${o.name}">${o.name}<small>${o.n > 1 ? o.n + "번" : ago(o.last)}</small></button>`)}</div>`) : ""}
      <div id="flist"></div>`);
    const draw = n => {
      const q = $("#fq", el).value.trim(); st.q = q;
      let l = S.foods.filter(f => !cat || f.cat === cat).map(f => ({ f, h: q ? hit(q, f.name) : 0, n: count.get(f.name) || 0 })).filter(x => x.h >= 0);
      l.sort((a, b) => a.h - b.h || b.n - a.n || a.f.name.localeCompare(b.f.name, "ko"));
      put($("#flist", el), l.length ? h`<div class="flist">${l.slice(0, n).map(({ f, n }) => h`<button type="button" class="fd" data-a="edit" data-v="${f.name}"><span><b>${f.name}</b><small>${[f.per > 1 ? `1인분 ${f1(f.per)}개` : "", f.tags.map(tagName).join(", ") || "보통", n ? `${num(n)}번 먹음` : ""].filter(Boolean).join(", ")}</small></span><em>${f1(f.p)}g</em></button>`)}</div>${l.length > n ? h`<div class="btns"><button type="button" class="btn" data-a="more" data-n="${n + 100}">${num(l.length - n)}개 더 보기</button></div>` : ""}`
        : empty("찾는 음식이 없습니다", q ? "" : "이 분류에는 아직 음식이 없습니다", q ? h`<button type="button" class="btn main" data-a="addq">'${q}' 추가하기</button>` : ""));
    };
    draw(st.n || 60);
    $("#fq", el).oninput = () => draw(60);
    $("#fc", el).onchange = e => { setHash(p, "#/foods" + (e.target.value ? "?c=" + encodeURIComponent(e.target.value) : "")); paint(p); };
    acts(el, { add: () => foodSheet(null, {}), addq: () => foodSheet(null, { name: st.q }), miss: b => foodSheet(null, { name: b.dataset.v }), edit: b => foodSheet(b.dataset.v), more: b => { st.n = +b.dataset.n; draw(st.n); } });
  },
});

/* 음식 하나를 추가하거나 고치는 창 */
async function foodSheet(name, o = {}){
  const f = name ? S.foods.find(x => bare(x.name).toLowerCase() === bare(name).toLowerCase()) : null, tags = new Set(f ? f.tags : []);
  const v = f || { name: o.name || "", p: "", per: 1, cat: "", src: "" };
  const mid = c => { const l = S.foods.filter(x => x.cat === c && x.p > 0).map(x => x.p).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : null; };
  const s = await sheet({ title: f ? "음식 고치기" : "음식 추가", act: h`<button type="button" class="btn main sm" data-save>저장</button>`, body: h`<form class="form">
    <label class="f"><span>음식 이름</span><input type="text" name="name" value="${v.name}" required></label>
    <div class="f"><span>분류</span><div class="picks sm">${KIND.map(k => h`<button type="button" class="pick ${v.cat === k ? "on" : ""}" data-a="cat" data-v="${k}">${k.replace(",", ", ")}</button>`)}</div></div>
    <div class="two"><label class="f"><span>1인분 단백질 (g)</span><input type="number" name="p" inputmode="decimal" min="0" max="200" step="0.1" value="${v.p}"></label>
      <label class="f"><span>1인분 개수</span><input type="number" name="per" inputmode="decimal" min="0.1" max="100" step="0.1" value="${v.per}"></label></div>
    <p class="note" id="mid"></p>
    <div class="f"><span>태그</span><div class="picks">${TAGS.map(t => h`<button type="button" class="pick ${tags.has(t) ? "on" : ""}" aria-pressed="${tags.has(t)}" data-a="tag" data-v="${t}">${tagName(t)}</button>`)}</div></div>
    <p class="note">1인분 개수는 피자 8조각, 만두 10개처럼 세는 음식에만 적습니다. '피자 2조각'이라고 적으면 2/8 인분으로 셈합니다. 무열량은 물, 차, 블랙커피처럼 먹은 끼니로 치지 않을 것에 답니다.</p>
    ${f ? h`<p class="note">단백질 출처: ${f.src || "적혀 있지 않음"}</p><div class="btns"><a class="btn" href="${link("menu", menuKey(f.name))}">먹은 기록 보기</a><button type="button" class="btn ghost" data-a="del">${ic("trash")}사전에서 빼기</button></div>` : ""}
    <p class="err" role="alert"></p></form>` });
  const form = $("form", s.el), err = $(".err", s.el), btn = $("[data-save]", s.el); let cat = v.cat;
  const hint = () => { const m = cat && mid(cat); put($("#mid", s.el), m == null ? "" : h`${cat.replace(",", ", ")} 음식은 1인분에 보통 ${f1(m)}g입니다.`); }; hint();
  const run = async (fn, say) => { btn.disabled = true; err.textContent = ""; try { await fn(); await s.close(); toast(say); if (o.then) o.then(); } catch (e){ err.textContent = e.message; } btn.disabled = false; };
  const save = () => {
    const nm = form.name.value.trim(), p = toNum(form.p.value), per = toNum(form.per.value) || 1;
    if (!nm){ err.textContent = "음식 이름을 적어 주세요"; form.name.focus(); return; }
    if (p == null && !tags.has("무열량")){ err.textContent = "1인분 단백질을 적어 주세요. 거의 없으면 0"; form.p.focus(); return; }
    run(() => saveFood({ name: nm, p: p || 0, per, tags: TAGS.filter(t => tags.has(t)), cat, src: f && f.p === p ? f.src : "직접 입력" }, f ? f.name : undefined), `'${nm}' ${f ? "고쳤습니다" : "사전에 추가했습니다"}`);
  };
  btn.onclick = save; form.onsubmit = e => { e.preventDefault(); save(); };
  acts(s.box, {
    cat: b => { cat = cat === b.dataset.v ? "" : b.dataset.v; $$("[data-a=cat]", s.box).forEach(x => x.classList.toggle("on", x.dataset.v === cat)); hint(); },
    tag: b => { const t = b.dataset.v; tags.has(t) ? tags.delete(t) : tags.add(t); b.classList.toggle("on", tags.has(t)); b.setAttribute("aria-pressed", tags.has(t)); },
    del: async () => { if (await confirmSheet({ title: `'${f.name}' 빼기`, body: h`<p>사전에서 빼면 이 이름으로 적은 기록은 비슷한 다른 음식으로 셈하거나 단백질을 못 세게 됩니다. 기록 자체는 그대로 남습니다.</p>`, ok: "빼기", bad: true })) run(() => dropFood(f.name), `'${f.name}' 사전에서 뺐습니다`); },
  });
  if (!f && !v.name && matchMedia("(hover:hover)").matches) form.name.focus();
}
