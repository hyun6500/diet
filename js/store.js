FILEV.store = "1.0.0";
/* =====================================================================
   store.js - 저장고와 집계
   시트에서 온 값(S.days, S.body, S.foods, S.set)이 원본이고, 화면이 쓰는 값은 모두 build() 가 다시 만든다.
   집계 규칙은 시트의 [기록] [월별] 탭 수식과 같다
   ===================================================================== */

/* ---------- 기기 저장 ----------
   같은 주소를 쓰는 다른 앱들과 localStorage 5MB 를 나눠 쓰지 않으려고 기록은 IndexedDB 에 둔다 */
const db = (() => {
  let p = null;
  const open = () => p || (p = new Promise((ok, no) => {
    const r = indexedDB.open("diet1", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
  const run = (mode, f) => open().then(d => new Promise((ok, no) => {
    const q = f(d.transaction("kv", mode).objectStore("kv"));
    q.onsuccess = () => ok(q.result === undefined ? null : q.result);
    q.onerror = () => no(q.error);
  })).catch(() => null);
  return {
    get: k => run("readonly", s => s.get(k)),
    set: (k, v) => run("readwrite", s => s.put(v, k)),
    del: k => run("readwrite", s => s.delete(k)),
    clear: () => run("readwrite", s => s.clear()),
  };
})();
/* 작은 설정은 localStorage. 막혀 있어도 앱은 돈다 */
const pref = {
  get(k, d){ try { const v = localStorage.getItem("diet." + k); return v == null ? d : JSON.parse(v); } catch (e){ return d; } },
  set(k, v){ try { v == null ? localStorage.removeItem("diet." + k) : localStorage.setItem("diet." + k, JSON.stringify(v)); } catch (e){} },
};

/* ---------- 하루의 칸 ---------- 서버의 HEAD 와 같은 이름, 같은 차례 */
const FIELDS = [...SLOT, "운동", "분", "운동메모", "취침", "기상", "약", "조식", "중식", "물", "컨디션", "단백질직접", "메모"];
const NUMS = ["분", "취침", "기상", "물", "컨디션", "단백질직접"], BOOLS = ["약", "조식", "중식"];
const EX = ["홈트", "헬스", "수영", "러닝", "걷기", "자전거", "등산", "댄스", "요가", "필라테스", "재활", "크로스핏", "클라이밍", "F45", "기타"];
const KIND = ["단백질식", "고기", "해산물", "채소,반찬", "밥,죽", "국,찌개", "면", "분식,중식", "치킨,패스트푸드", "빵,디저트", "음료", "구황,과일", "술"];

/* 주간 목표. dir 1 은 많을수록, -1 은 적을수록 좋다 */
const GOAL = [
  { k: "채소", dir: 1, t: "채소" }, { k: "운동", dir: 1, t: "운동" }, { k: "공복", dir: 1, t: "공복" },
  { k: "야식", dir: -1, t: "야식" }, { k: "단음료", dir: -1, t: "단 음료" }, { k: "디저트", dir: -1, t: "디저트" }, { k: "튀김", dir: -1, t: "튀김" },
  { k: "밀가루", dir: -1, t: "밀가루" }, { k: "기름진고기", dir: -1, t: "기름진 고기" }, { k: "술", dir: -1, t: "술" },
];
const goalOf = k => GOAL.find(g => g.k === k);
const tagName = t => ({ 단음료: "단 음료", 기름진고기: "기름진 고기" }[t] || t);

/* 설정 탭의 줄. [앱 이름, 묶음 제목 앞부분, 시트 이름, 기본값] */
const SETS = [
  ["최소", "하루 목표", "단백질 최소", 80], ["권장", "하루 목표", "단백질 권장", 120], ["상한", "하루 목표", "한 끼 반영 상한", 50], ["수면", "하루 목표", "수면", 7], ["공복시간", "하루 목표", "공복", 16],
  ...[["채소", 4], ["운동", 3], ["공복", 4], ["야식", 1], ["단음료", 2], ["디저트", 3], ["튀김", 2], ["밀가루", 4], ["기름진고기", 2], ["술", 1]].map(([k, v]) => ["주" + k, "주간 목표", k, v]),
  ...SLOT.map((k, i) => ["시" + k, "끼니 기본 시각", k, [8, 12, 16, 19, 21][i]]),
  ["조식값", "구내식당", "조식", 1100], ["중식값", "구내식당", "중식", 2100],
  ["근육1", "골격근량", "1차", 34], ["근육2", "골격근량", "2차", 36], ["근육3", "골격근량", "최종", 38],
  ["단위", "계산용", "수량 단위", UNITS], ["고기", "계산용", "고기 1인분 무게", 180],
];
const T = Object.fromEntries(SETS.map(s => [s[0], s[3]]));

const S = {
  days: {}, body: [], foods: [], set: [], ex: EX,          // 시트에서 온 것
  have: {},                                                // 달과 표마다 지문. 서버가 바뀐 것만 보내게 한다
  queue: [],                                               // 아직 시트에 못 보낸 것
  D: new Map(), keys: [], menu: null, menuVer: -1,         // build() 가 만드는 것
  ver: 0, at: 0, server: "", url: "", demo: false,
};

/* ---------- 받아 온 것 담기 ---------- */
function rowIn(r){
  const o = {};
  FIELDS.forEach((f, i) => { const v = fix(f, r[i + 1]); if (v !== "") o[f] = v; });
  return o;
}
/* 칸에 맞는 값으로. 빈 값은 늘 "" */
function fix(f, v){
  if (v == null || v === "" || v === false) return "";
  if (BOOLS.includes(f)) return v === true || v === 1 || v === "1" || v === "TRUE" ? 1 : "";
  if (NUMS.includes(f)){ const n = toNum(v); return n == null ? "" : round(n, 2); }
  return String(v).replace(/[ \t]+/g, " ").trim();
}
function putMonth(ym, rows){
  Object.keys(S.days).forEach(d => { if (d.startsWith(ym)) delete S.days[d]; });
  rows.forEach(r => { S.days[r[0]] = rowIn(r); });
}
function applyPull(p){
  if (p.keys) Object.keys(S.have).forEach(k => { if (/^\d{4}-/.test(k) && !p.keys.includes(k)){ putMonth(k, []); delete S.have[k]; } });
  Object.entries(p.months || {}).forEach(([ym, m]) => { putMonth(ym, m.rows); if (m.h) S.have[ym] = m.h; else delete S.have[ym]; });
  if (p.body){ S.body = p.body.rows.map(bodyIn); S.have.body = p.body.h; }
  if (p.foods){ S.foods = p.foods.rows.map(foodIn); S.have.foods = p.foods.h; }
  if (p.set){ S.set = p.set.rows; S.have.set = p.set.h; }
  if (p.ex && p.ex.length) S.ex = p.ex;
  if (p.ver) S.server = p.ver;
  if (p.url) S.url = p.url;
  if (p.at) S.at = Date.now();
  overlay();
  const ms = Object.keys(p.months || {});
  if (ms.length === 1 && !p.keys && !p.body && !p.foods && !p.set && S.keys.length) buildDays(range(ms[0] + "-01", ymEnd(ms[0])));
  else build();
}
/* 아직 못 보낸 것은 받아 온 값 위에 다시 얹는다. 화면에서 사라지면 안 된다 */
function overlay(){
  S.queue.forEach(q => { if (q.a === "day") patchDay(q.d, q.set); });
}
function patchDay(d, set){
  const r = { ...(S.days[d] || {}) };
  Object.entries(set).forEach(([f, v]) => { v = fix(f, v); if (v === "") delete r[f]; else r[f] = v; });
  if (Object.keys(r).length) S.days[d] = r; else delete S.days[d];
}
const bodyIn = r => ({ d: r[0], w: toNum(r[1]), m: toNum(r[2]), f: toNum(r[3]), a: toNum(r[4]), v: toNum(r[5]), memo: r[6] || "" });
const foodIn = r => ({ name: String(r[0]), p: +r[1] || 0, per: +r[2] || 1, tags: String(r[3] || "").split(",").map(x => x.trim()).filter(Boolean), cat: r[4] || "", src: r[5] || "" });

const packKeys = ["days", "body", "foods", "set", "ex", "have", "at", "server", "url"];
const savePack = () => S.demo ? null : db.set("pack", Object.fromEntries(packKeys.map(k => [k, S[k]])));
const saveQueue = () => S.demo ? null : db.set("queue", S.queue);

/* ---------- 다시 셈하기 ---------- */
let _foodSig = "";
function build(){
  S.ver++;
  SETS.forEach(([k, part, name, def]) => {
    const r = S.set.find(x => String(x[0]).startsWith(part) && (x[1] === name || String(x[1]).startsWith(name + " (")));
    const v = r ? r[2] : def;
    T[k] = typeof def === "number" ? toNum(v) ?? def : String(v || def);
  });
  const sig = [S.have.foods, S.foods.length, T.고기, T.상한, T.단위].join("|");
  if (sig !== _foodSig || !S.have.foods){ _foodSig = sig; setFoods(S.foods, { gram: T.고기, cap: T.상한, units: T.단위 }); }
  S.keys = Object.keys(S.days).sort();
  S.D = new Map(); S.keys.forEach(d => S.D.set(d, derive(d)));
}
/* 며칠만 바뀌었을 때. 공복은 전날에 달려 있어 다음 날도 함께 다시 센다 */
function buildDays(ds){
  S.ver++;
  uniq(ds.flatMap(d => [d, addDays(d, 1)])).forEach(d => { if (S.days[d]) S.D.set(d, derive(d)); else S.D.delete(d); });
  const n = Object.keys(S.days).length;
  if (n !== S.keys.length || ds.some(d => !!S.days[d] !== S.keys.includes(d))) S.keys = Object.keys(S.days).sort();
}
const EMPTY = Object.freeze({});
const row = d => S.days[d] || EMPTY;
const exList = r => String(r.운동 || "").split(",").map(x => x.trim()).filter(Boolean);

/* 하루 셈. 적은 끼니가 하나도 없으면(rec 거짓) 단백질과 표시는 비운다 */
function derive(d){
  const r = row(d), ms = SLOT.map(k => meal(r[k])), on = ms.map(ate), rec = on.some(Boolean);
  const hrs = SLOT.map(k => T["시" + k]).filter((_, i) => on[i]);
  const o = { d, r, ms, on, rec, ex: exList(r), first: rec ? Math.min(...hrs) : null, last: rec ? Math.max(...hrs) : null, unknown: ms.flatMap(m => m.unknown) };
  const tags = uniq(ms.flatMap(m => m.tags));
  o.p = !rec ? null : r.단백질직접 != null ? r.단백질직접 : round(sum(ms.map(m => m.p)), 1);
  o.has = Object.fromEntries(["채소", ...CAUTION].map(t => [t, rec && tags.includes(t)]));
  o.has.야식 = rec && on[4]; o.has.운동 = !!r.운동;
  const y = lastOf(addDays(d, -1));
  o.fast = rec && y != null ? 24 - y + o.first : null;
  o.has.공복 = o.fast != null && o.fast >= T.공복시간;
  o.sleep = r.취침 == null || r.기상 == null ? null : round((((r.기상 - r.취침) % 24) + 24) % 24, 2);
  o.rate = !rec ? null : [o.p >= T.최소, o.has.채소, !o.has.야식, !o.has.튀김, !o.has.단음료, !o.has.술, ...(o.sleep == null ? [] : [o.sleep >= T.수면])].reduce((a, x, i, l) => a + (x ? 1 / l.length : 0), 0);
  return o;
}
/* 그날 마지막으로 먹은 시각 */
function lastOf(d){
  const r = S.days[d];
  if (!r) return null;
  for (let i = 4; i >= 0; i--) if (ate(meal(r[SLOT[i]]))) return T["시" + SLOT[i]];
  return null;
}
const D = d => S.D.get(d) || derive(d);
const firstDay = () => S.keys[0] || today();

/* 기간 셈. 오늘은 아직 끝나지 않아 어제까지만 넣는다(o.now 면 오늘까지).
   주당 며칠은 기록한 날 7일에 며칠꼴인지다. 기록이 7일이 안 되면 그대로 센다 */
function agg(a, b, o = {}){
  const end = o.now ? today() : addDays(today(), -1);
  if (b > end) b = end;
  const l = S.keys.filter(d => d >= a && d <= b).map(D), n = l.filter(x => x.rec).length;
  if (!n) return null;
  const rec = l.filter(x => x.rec), wk = c => c / Math.max(n, 7) * 7, out = { a, b, n, days: l };
  out.p = avg(rec.map(x => x.p));
  out.pOk = wk(rec.filter(x => x.p >= T.최소).length);
  GOAL.forEach(g => { out[g.k] = wk(l.filter(x => x.has[g.k]).length); });
  out.min = wk(sum(l.map(x => x.r.분 || 0)));
  out.sleep = avg(l.map(x => x.sleep).filter(x => x != null));
  out.rate = avg(rec.map(x => x.rate));
  out.am = l.filter(x => x.r.조식).length; out.noon = l.filter(x => x.r.중식).length;
  out.cost = out.am * T.조식값 + out.noon * T.중식값;
  return out;
}
const aggMonth = (ym, o) => agg(ym + "-01", ymEnd(ym), o);
/* 목표를 지켰는지. 단백질은 하루 평균, 나머지는 주당 날수 */
const okGoal = (k, v) => v == null ? null : k === "단백질" ? v >= T.최소 : goalOf(k).dir > 0 ? round(v, 1) >= T["주" + k] : round(v, 1) <= T["주" + k];
/* 두 기간에서 좋아진 것과 나빠진 것. 0.5일 넘게 달라진 것만 */
function compare(now, was){
  if (!now || !was) return { up: [], down: [] };
  const l = GOAL.map(g => ({ g, a: was[g.k], b: now[g.k], d: (now[g.k] - was[g.k]) * g.dir })).filter(x => Math.abs(x.d) >= .5).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  return { up: l.filter(x => x.d > 0), down: l.filter(x => x.d < 0) };
}

/* ---------- 메뉴 이력 ----------
   수량과 괄호를 뗀 이름으로 묶는다. 쓰는 화면에서 처음 부를 때 한 번 만든다 */
/* "제로콜라 등", "김치찜 조금" 은 제로콜라, 김치찜과 같은 메뉴로 본다 */
const trim2 = s => String(s).replace(/\s+(등|조금|약간|많이|소량|살짝|한 ?입|두 ?입|한 ?줌)$/, "");
const menuKey = s => plain(trim2(s)).toLowerCase();
const bits = t => t.includes("(") ? [t] : t.split(/[+&]/).map(x => x.trim()).filter(Boolean);
function menus(){
  if (S.menuVer === S.ver) return S.menu;
  const m = new Map();
  S.keys.forEach(d => SLOT.forEach((s, i) => {
    const t = S.days[d][s];
    if (!t || isBlank(t)) return;
    tokens(t).flatMap(bits).forEach(tk => {
      const q = splitQty(tk), k = menuKey(q.name);
      if (!k) return;
      let o = m.get(k);
      if (!o) m.set(k, o = { key: k, name: trim2(q.name), n: 0, first: d, last: d, slot: [0, 0, 0, 0, 0], qty: new Map(), log: [] });
      o.name = trim2(q.name); o.last = d; o.n++; o.slot[i]++;
      if (q.qty) o.qty.set(q.qty, (o.qty.get(q.qty) || 0) + 1);
      o.log.push({ d, i, tk });
    });
  }));
  S.menu = m; S.menuVer = S.ver;
  return m;
}
/* 늘 먹던 양. 절반 넘게 같은 수량으로 적었을 때만 붙인다 */
const usual = o => { const q = [...o.qty.entries()].sort((a, b) => b[1] - a[1])[0]; return q && q[1] * 2 >= o.n ? q[0] : ""; };
const usualName = o => [o.name, usual(o)].filter(Boolean).join(" ");
/* 이 끼니에 자주 먹는 것. 요즘 것에 무게를 더 준다(반년이면 절반) */
function often(i, d, k = 12){
  const w = x => 2 ** (-Math.max(0, dayDiff(x.d, d)) / 180);
  return [...menus().values()].map(o => ({ o, s: sum(o.log.filter(x => x.i === i && x.d < d).map(w)) })).filter(x => x.s > .3).sort((a, b) => b.s - a.s).slice(0, k).map(x => x.o);
}
/* 이 끼니의 지난 조합. 같은 조합은 한 번만 */
function combos(i, d, k = 6){
  const seen = new Set(), out = [];
  for (let j = S.keys.length - 1; j >= 0 && out.length < k; j--){
    const x = S.keys[j], t = x < d ? S.days[x][SLOT[i]] : "";
    if (!t || isBlank(t)) continue;
    const l = tokens(t), key = l.map(menuKey).sort().join("|");
    if (l.length < 2 || seen.has(key)) continue;
    seen.add(key); out.push({ d: x, text: t, list: l });
  }
  return out;
}
/* 이름으로 찾기: 내가 먹은 것 먼저, 그다음 음식사전 */
function suggest(q, k = 8){
  const own = [], seen = new Set();
  menus().forEach(o => { const h = hit(q, o.name); if (h >= 0) own.push({ o, h, s: Math.log2(1 + o.n) + (o.last >= addDays(today(), -120) ? 2 : 0) + (h === 0 ? 3 : 0) }); });
  own.sort((a, b) => b.s - a.s);
  const out = own.slice(0, k).map(x => { seen.add(x.o.key); return { name: usualName(x.o), key: x.o.key, own: x.o }; });
  if (out.length < k) S.foods.map(f => ({ f, h: hit(q, f.name) })).filter(x => x.h >= 0).sort((a, b) => a.h - b.h || a.f.name.length - b.f.name.length).some(x => { const key = menuKey(x.f.name); if (!seen.has(key)){ seen.add(key); out.push({ name: x.f.name, key, food: x.f }); } return out.length >= k; });
  return out;
}
