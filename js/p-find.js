FILEV["p-find"] = "1.0.0";
/* =====================================================================
   p-find.js - 찾기와 메뉴 하나의 이력
   "김치찌개 마지막으로 언제 먹었지?" 에 답하는 화면
   ===================================================================== */
route("find", {
  tab: "find", title: "찾기",
  render(el, p){
    put(el, h`${head({ title: "찾기" })}<div class="bar"><label class="find">${ic("find")}<input type="search" id="fq" placeholder="메뉴, 메모, 초성으로 찾기" value="${p.q.q || ""}" aria-label="메뉴나 메모 찾기" autocomplete="off"></label></div><div id="fr"></div>`);
    const q = $("#fq", el), out = $("#fr", el);
    const draw = () => {
      const v = q.value.trim();
      setHash(p, v ? "#/find?q=" + encodeURIComponent(v) : "#/find");
      put(out, v ? found(v) : browse());
    };
    q.oninput = draw; draw();
    acts(el, { all: () => { put($("[data-memos]", el), memoRows(memoHits(q.value.trim()), 999)); } });
  },
});
const menuRow = (o, t) => h`<a class="mrow" href="${link("menu", o.key)}"><span><b>${o.name}</b><small>${t || `${num(o.n)}번 먹음`}</small></span><i>${ago(o.last)}</i>${ic("next")}</a>`;
function found(v){
  const all = [...menus().values()].map(o => ({ o, h: hit(v, o.name) })).filter(x => x.h >= 0).sort((a, b) => b.o.n - a.o.n || (a.o.last < b.o.last ? 1 : -1)), memo = memoHits(v);
  const n = sum(all.map(x => x.o.n)), last = all.map(x => x.o.last).sort().pop(), days = new Set(all.flatMap(x => x.o.log.map(l => l.d))).size;
  if (!all.length && !memo.length) return empty(`'${v}' 기록이 없습니다`, "다른 이름으로 적었을 수 있습니다. 짧게 줄여서 찾아보세요");
  return h`${all.length ? h`<p class="say lead">${all.length > 1 ? `'${v}'${jo(v, "이", "가")} 들어간 메뉴 ${all.length}가지를 ${num(days)}일 먹었습니다. ` : ""}마지막은 ${ymdw(last)}, ${ago(last)}입니다.</p>
    ${all.length > 1 && !isCho(v) ? h`<a class="btn" href="${link("menu", menuKey(v))}?all=1">'${v}' 전부 모아 보기</a>` : ""}<div class="mrows">${all.slice(0, 40).map(x => menuRow(x.o))}</div>${all.length > 40 ? h`<p class="note">많이 먹은 40가지만 보여 줍니다. 더 길게 적으면 좁혀집니다.</p>` : ""}` : ""}
    ${memo.length ? sec(`메모 ${memo.length}건`, h`<div data-memos>${memoRows(memo, 8)}</div>`) : ""}`;
}
const memoHits = v => [...S.keys].reverse().flatMap(d => ["메모", "운동메모"].filter(k => S.days[d][k] && hit(v, S.days[d][k]) >= 0).map(k => ({ d, k, t: S.days[d][k] })));
const memoRows = (l, n) => h`${l.slice(0, n).map(x => h`<a class="mrow" href="${link("day", x.d)}"><span><b>${x.t}</b><small>${x.k === "메모" ? "그날 메모" : "운동 메모"}</small></span><i>${x.d.slice(2).replace(/-/g, ".")}</i>${ic("next")}</a>`)}${l.length > n ? h`<div class="btns"><button type="button" class="btn" data-a="all">${l.length - n}건 더 보기</button></div>` : ""}`;
/* 찾는 말이 없을 때: 요즘 자주 먹은 것, 뜸해진 단골 */
function browse(){
  const t = today(), l = [...menus().values()], a = addDays(t, -60);
  if (!l.length) return empty("아직 적은 메뉴가 없습니다", "끼니를 적으면 여기에서 찾을 수 있습니다");
  const now = l.map(o => ({ o, n: o.log.filter(x => x.d >= a).length })).filter(x => x.n > 1).sort((x, y) => y.n - x.n).slice(0, 14);
  const old = l.filter(o => o.n >= 8 && o.last < addDays(t, -120)).sort((x, y) => y.n - x.n).slice(0, 10), fresh = l.filter(o => o.first >= addDays(t, -30) && o.n === 1 && !isBlank(o.name)).sort((x, y) => x.first < y.first ? 1 : -1).slice(0, 10);
  return h`${now.length ? sec("요즘 자주 먹는 것", h`<div class="picks">${now.map(x => h`<a class="pick" href="${link("menu", x.o.key)}">${x.o.name}<small>${x.n}번</small></a>`)}</div><p class="note">지난 60일 기준입니다.</p>`) : ""}
    ${fresh.length ? sec("한 달 안에 처음 먹은 것", h`<div class="picks">${fresh.map(o => h`<a class="pick" href="${link("menu", o.key)}">${o.name}</a>`)}</div>`) : ""}
    ${old.length ? sec("뜸해진 단골", h`<div class="mrows">${old.map(o => menuRow(o, `모두 ${num(o.n)}번 먹음`))}</div>`) : ""}
    ${sec("음식사전", h`<p class="say">단백질과 태그는 음식사전에서 나옵니다. 값이 이상하면 여기에서 고칩니다.</p><a class="btn" href="#/foods">${ic("book")}음식사전 열기</a>`)}`;
}

/* ---------- 메뉴 하나 ----------
   주소의 이름과 똑같은 메뉴만. ?all=1 이면 그 말이 들어간 메뉴를 모두 */
route("menu", {
  title: p => p.args[0] || "메뉴",
  render(el, p){
    const key = p.args[0] || "", all = p.q.all === "1", M = menus(), os = all ? [...M.values()].filter(o => o.key.includes(key)) : [M.get(key)].filter(Boolean);
    if (!os.length){ put(el, h`${head({ title: "메뉴", back: true })}${empty(`'${key}' 기록이 없습니다`, "아직 먹은 적이 없거나 이름을 바꿔 적었습니다", h`<a class="btn" href="#/find">찾기로 가기</a>`)}`); return; }
    const log = os.flatMap(o => o.log).sort((a, b) => a.d < b.d ? 1 : -1), name = all ? key : os[0].name, ds = uniq(log.map(x => x.d)), n = ds.length;
    const ys = []; for (let y = +ds[n - 1].slice(0, 4); y <= +today().slice(0, 4); y++) ys.push([y, ds.filter(d => d.startsWith(y)).length]);
    const slot = SLOT.map((s, i) => [s, log.filter(x => x.i === i).length]), ym = Math.max(...ys.map(x => x[1])), sm = Math.max(...slot.map(x => x[1]));
    const year = ds.filter(d => d > addDays(today(), -365)).length, info = tokenInfo(all ? key : name), qty = !all && os[0].qty.size ? [...os[0].qty.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4) : [];
    const mate = new Map(); log.forEach(x => tokens(S.days[x.d][SLOT[x.i]]).flatMap(bits).forEach(t => { const k = menuKey(splitQty(t).name); if (!k || os.some(o => o.key === k)) return; mate.set(k, (mate.get(k) || 0) + 1); }));
    const mates = [...mate.entries()].filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
    put(el, h`${head({ title: name, back: true })}
      <p class="say lead">${all ? "이 말이 들어간 메뉴를 " : ""}${num(n)}일 먹었습니다. 마지막은 ${ymdw(ds[0])}, ${ago(ds[0])}입니다.${year > 1 ? ` 지난 1년에는 ${year}번, 보통 ${Math.max(1, Math.round(365 / year))}일에 한 번꼴입니다.` : year ? " 지난 1년에는 한 번 먹었습니다." : " 지난 1년에는 먹지 않았습니다."}</p>
      <div class="two-s">${sec("해마다", h`<div class="hb thin">${ys.map(([y, c]) => h`<div><span><b>${y}</b><i>${c}번</i></span><em style="width:${c / ym * 100}%"></em></div>`)}</div>`)}
      ${sec("어느 끼니에", h`<div class="hb thin">${slot.filter(x => x[1]).map(([s, c]) => h`<div><span><b>${s}</b><i>${c}번</i></span><em style="width:${c / sm * 100}%"></em></div>`)}</div>`)}</div>
      ${mates.length ? sec("같이 먹은 것", h`<div class="picks">${mates.map(([k, c]) => h`<a class="pick" href="${link("menu", k)}">${M.has(k) ? M.get(k).name : k}<small>${c}번</small></a>`)}</div>`) : ""}
      ${all ? "" : sec("사전 정보", h`<p class="say">${info.unknown.length ? "음식사전에 없는 메뉴입니다." : info.food ? `1인분 단백질 ${f1(info.food.p)}g, ${info.food.tags.map(tagName).join(", ") || "보통"}.${plain(info.food.name).toLowerCase() !== key ? ` '${info.food.name}' 값을 씁니다.` : ""}` : `단백질 ${f1(info.p)}g.`}${qty.length ? ` 수량은 ${qty.map(([q, c]) => `${q}(${c}번)`).join(", ")}로 적었습니다.` : ""}</p><button type="button" class="btn" data-a="dict">${ic("book")}${info.unknown.length ? "사전에 추가" : "사전에서 고치기"}</button>`)}
      ${sec("먹은 날", h`<div class="mrows">${log.slice(0, p.st.n || 30).map(x => h`<a class="mrow" href="${link("day", x.d)}"><span><b>${ymdw(x.d)}</b><small>${SLOT[x.i]}: ${S.days[x.d][SLOT[x.i]]}</small></span>${ic("next")}</a>`)}</div>${log.length > (p.st.n || 30) ? h`<div class="btns"><button type="button" class="btn" data-a="more">${num(log.length - (p.st.n || 30))}건 더 보기</button></div>` : ""}`)}`);
    acts(el, { more: () => { p.st.n = (p.st.n || 30) + 100; paint(p); }, dict: () => { const f = info.food; foodSheet(f ? f.name : null, { name }); } });
  },
});
