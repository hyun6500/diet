FILEV.food = "1.0.0";
/* =====================================================================
   food.js - 적은 메뉴에서 단백질과 태그를 읽는다
   시트 [기록] 탭의 수식과 똑같은 규칙이다. 한쪽을 고치면 다른 쪽도 고쳐야 숫자가 어긋나지 않는다

   1) 괄호 안은 메모라 뺀다. 쉼표, 줄바꿈, +, & 로 나눈다
   2) 수량을 뗀 이름이 사전에 그대로 있으면 그 음식, 없으면 이름 속에 들어 있는 가장 긴 사전 낱말
   3) 1/2 은 1인분의 비율, 2개 는 1인분 개수로 나눈 값, 200g 은 고기 1인분 무게로 나눈 값
   4) 한 끼는 정해 둔 상한(보통 50g)까지만 더한다
   ===================================================================== */
const SLOT = ["아침", "점심", "간식", "저녁", "야식"];
const CAUTION = ["밀가루", "튀김", "단음료", "디저트", "기름진고기", "술"];
const TAGS = ["건강식", "채소", ...CAUTION, "무열량"];
const UNITS = "개|봉지|봉|공기|그릇|인분|잔|팩|컵|줄|판|마리|조각|점|캔|병|알|쪽|스쿱|접시|통|모금|pc";

const F = { list: [], words: [], exact: new Map(), seen: new Map(), meals: new Map(), gram: 180, cap: 50, units: UNITS };
const bare = s => String(s || "").replace(/ /g, "");

/* list: [{ name, p, per, tags[], cat, src }]. 시트에 적힌 차례 그대로 */
function setFoods(list, o = {}){
  F.list = list; F.gram = o.gram || 180; F.cap = o.cap || 50; F.units = o.units || UNITS;
  F.words = list.map((f, i) => ({ w: bare(f.name).toLowerCase(), i })).filter(x => x.w).sort((a, b) => b.w.length - a.w.length || a.i - b.i);
  F.exact = new Map(); F.words.forEach(x => { if (!F.exact.has(x.w)) F.exact.set(x.w, x.i); });
  F.reQty = new RegExp("[0-9]+(\\.[0-9]+)?(/[0-9]+)?(" + F.units + "|g|ml)?반?", "g");
  F.reNum = new RegExp("([0-9]+(?:\\.[0-9]+)?)(" + F.units + "|g)");
  F.seen = new Map(); F.meals = new Map();
}
/* 수량을 뗀 이름 */
const plain = s => bare(String(s || "").replace(/\([^)]*\)/g, "")).replace(F.reQty, "");
function findFood(t){
  t = t.toLowerCase();
  if (F.seen.has(t)) return F.seen.get(t);
  const k = t.replace(F.reQty, "");
  let i = F.exact.has(k) ? F.exact.get(k) : -1;
  if (i < 0){ const x = F.words.find(x => t.includes(x.w)); if (x) i = x.i; }
  F.seen.set(t, i);
  return i;
}
/* 몇 인분인지 */
function portion(t, per){
  let m = t.match(/([0-9]+)\/([0-9]+)/);
  if (m) return +m[1] / +m[2] * (per > 1 ? 2 : 1);
  m = t.match(F.reNum);
  if (!m) return 1;
  const n = +m[1], u = m[2];
  if (u === "g") return n / F.gram;
  if (u === "인분") return n;
  if (per > 1 && (u === "판" || u === "마리")) return n * 2;
  return n / per;
}
const isBlank = s => /^[\s-]*$/.test(String(s ?? ""));
const parts = s => String(s || "").replace(/\([^)]*\)/g, "").replace(/[\n+&]/g, ",").split(",").map(bare).filter(Boolean);
/* 메뉴 하나. { p, tags, unknown } */
function one(t){
  const i = findFood(t);
  if (i < 0) return { name: t, food: null, p: 0, tags: ["미등록"] };
  const f = F.list[i];
  return { name: t, food: f, p: f.p * portion(t, f.per || 1), tags: f.tags.length ? f.tags : ["보통"] };
}
/* 한 끼. level: none(안 먹음, 또는 "(기억 안 남)" 처럼 메모뿐) zero(물이나 차뿐) good plain c1 c2 */
function meal(text){
  text = String(text ?? "");
  if (F.meals.has(text)) return F.meals.get(text);
  let o;
  if (isBlank(text)) o = { text, items: [], p: 0, tags: [], level: "none", unknown: [] };
  else {
    const items = parts(text).map(one), tags = uniq(items.flatMap(x => x.tags)), n = CAUTION.filter(t => tags.includes(t)).length;
    o = { text, items, tags, p: round(Math.min(F.cap, sum(items.map(x => x.p))), 1), unknown: items.filter(x => !x.food).map(x => x.name),
      level: !items.length ? "none" : !tags.some(t => t !== "무열량") ? "zero" : n > 1 ? "c2" : n === 1 ? "c1" : tags.includes("건강식") || tags.includes("채소") ? "good" : "plain" };
  }
  if (F.meals.size > 6000) F.meals.clear();
  F.meals.set(text, o);
  return o;
}
const ate = m => m.level !== "none" && m.level !== "zero";

/* ---------- 적힌 글을 낱개로 ----------
   화면에서 하나씩 고칠 때 쓴다. 괄호 속 쉼표에서는 자르지 않는다: 과자 (빈츠, 콘칩) */
function tokens(text){
  const o = []; let cur = "", dep = 0;
  for (const c of String(text || "")){
    if (c === "(") dep++;
    if (c === ")") dep = Math.max(0, dep - 1);
    if ((c === "," && !dep) || c === "\n"){ o.push(cur); cur = ""; } else cur += c;
  }
  o.push(cur);
  return o.map(s => s.trim().replace(/\s+/g, " ")).filter(s => s && !isBlank(s));
}
const joinTokens = a => a.join(", ");
/* 낱개 하나의 단백질과 태그. '피자+콜라' 처럼 붙여 쓴 것도 나눠서 더한다 */
function tokenInfo(tk){
  const l = parts(tk).map(one), tags = uniq(l.flatMap(x => x.tags));
  const n = CAUTION.filter(t => tags.includes(t)).length;
  return { p: sum(l.map(x => x.p)), tags, unknown: l.filter(x => !x.food).map(x => x.name), food: l.length === 1 ? l[0].food : null,
    tone: tags.includes("미등록") ? "un" : n ? "warn" : tags.includes("건강식") || tags.includes("채소") ? "good" : "" };
}
/* 낱개를 이름, 수량, 괄호 메모로 가른다. "구운 계란 2개 (반숙)" -> 이름 구운 계란, 수량 2개 */
function splitQty(tk){
  let s = String(tk), note = "";
  s = s.replace(/\s*(\([^)]*\))/g, (m, x) => { note += (note ? " " : "") + x; return ""; }).trim();
  const re = new RegExp("\\s*([0-9]+(?:\\.[0-9]+)?(?:/[0-9]+)?(?:" + F.units + "|g|ml)?(?:\\s*반)?|반)$"), m = s.match(re);
  if (!m || !s.slice(0, m.index).trim()) return { name: s, qty: "", note };
  return { name: s.slice(0, m.index).trim(), qty: m[1].trim(), note };
}
const joinQty = o => [o.name, o.qty, o.note].filter(Boolean).join(" ");
