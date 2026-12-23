/* =====================================================================
   식판일기 서버 1.0  (Google Apps Script)

   식단일기 시트의 [기록] [인바디] [음식사전] [설정] 탭을 앱에 이어 준다.
   이 파일에는 비밀번호도 시트 주소도 없다. 그래서 저장소에 함께 올려 둔다.

   처음 설치
     1. 식단일기 시트에서 [확장 프로그램 > Apps Script] 를 열고 이 파일 내용을 통째로 붙여넣은 뒤 저장
     2. 시트를 새로고침하면 위쪽에 [식판일기] 메뉴가 생긴다. [비밀번호 정하기] 를 눌러 정한다
     3. Apps Script 화면에서 [배포 > 새 배포 > 웹 앱]. 실행 계정은 나, 액세스 권한은 모든 사용자
     4. 나온 주소(/exec 로 끝남)를 앱의 첫 화면에 붙여넣는다

   새 판으로 바꿀 때
     내용을 덮어쓰고 [배포 > 배포 관리 > 연필 > 버전: 새 버전 > 배포]. 그래야 주소가 그대로다
   ===================================================================== */
const VER = "1.0";
const TAB = { log: "기록", body: "인바디", food: "음식사전", set: "설정" };
const LOG_TOP = 4, BODY_TOP = 5, FOOD_TOP = 4;           // 자료가 시작하는 줄
const KEEP_DAYS = 180;                                   // 한 번 들어온 기기를 기억하는 날수
const MAX_FAIL = 8;                                      // 비밀번호를 이만큼 틀리면 10분 쉰다

/* 앱이 부르는 이름과 [기록] 탭 셋째 줄의 이름. 이름으로 찾으므로 적는 칸끼리는 자리를 바꿔도 된다 */
const HEAD = {
  "아침": "아침", "점심": "점심", "간식": "간식", "저녁": "저녁", "야식": "야식", "운동": "운동", "분": "분", "운동메모": "운동 메모",
  "취침": "취침", "기상": "기상", "약": "약", "조식": "조식", "중식": "중식", "물": "물", "컨디션": "컨디션", "단백질직접": "단백질 직접", "메모": "메모",
};
const FIELDS = Object.keys(HEAD);
const NUMS = ["분", "취침", "기상", "물", "컨디션", "단백질직접"];
const BOOLS = ["약", "조식", "중식"];

/* ---------- 들어오는 문 ---------- */
function doGet() {
  return ContentService.createTextOutput("식판일기 서버 " + VER + " 이 켜져 있습니다. 이 주소를 앱의 첫 화면에 붙여넣으세요.");
}
function doPost(e) {
  let out;
  try {
    const q = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    out = route_(q);
  } catch (err) {
    out = { ok: false, code: err.code || "error", error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function route_(q) {
  if (q.a === "ping") return { ok: true, ver: VER, pw: !!props_().getProperty("PW") };
  if (q.a === "login") return login_(q);
  who_(q);
  if (q.a === "logout") { props_().deleteProperty(key_(q.s)); return { ok: true }; }
  if (q.a === "pull") return pull_(q);
  const job = { day: day_, body: body_, food: food_, set: set_ }[q.a];
  if (!job) return { ok: false, code: "old", error: "서버가 모르는 요청입니다. Code.gs 를 새 판으로 바꿔 주세요" };
  /* 쓰기는 한 번에 하나씩. 휴대폰과 컴퓨터에서 같이 저장해도 섞이지 않게 한다 */
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, code: "busy", error: "다른 저장이 끝나지 않았습니다. 잠시 뒤 다시 해 주세요" };
  try { const r = job(q); SpreadsheetApp.flush(); return r; }
  finally { lock.releaseLock(); }
}
const stop_ = (code, msg) => { const e = new Error(msg); e.code = code; throw e; };
const props_ = () => PropertiesService.getScriptProperties();
/* 웹 앱으로 불릴 때는 '지금 열린 시트' 를 쓸 수 없다고 구글 문서에 적혀 있다.
   그래서 메뉴를 누를 때 이 시트의 번호를 스크립트 속성에 적어 두고, 웹 앱에서는 그 번호로 연다 */
let book = null;
function book_() {
  if (!book) {
    const id = props_().getProperty("BOOK");
    book = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  }
  return book || stop_("tab", "어느 시트인지 모릅니다. 시트의 [식판일기 > 비밀번호 정하기] 를 한 번 눌러 주세요");
}
const markBook_ = () => props_().setProperty("BOOK", SpreadsheetApp.getActiveSpreadsheet().getId());
const tab_ = name => book_().getSheetByName(name) || stop_("tab", "시트에서 [" + name + "] 탭을 찾지 못했습니다");
const hex_ = b => b.map(x => ("0" + (x & 255).toString(16)).slice(-2)).join("");
const sha_ = s => hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
const md5_ = s => hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)).slice(0, 12);

/* ---------- 비밀번호와 기기 ----------
   비밀번호는 소금을 쳐서 섞은 값만 스크립트 속성에 둔다. 맞으면 기기마다 출입증을 하나씩 준다 */
function login_(q) {
  const p = props_(), pw = p.getProperty("PW"), c = CacheService.getScriptCache(), miss = Number(c.get("miss") || 0);
  if (!pw) return { ok: false, code: "nopw", error: "비밀번호를 아직 정하지 않았습니다. 시트의 [식판일기 > 비밀번호 정하기] 를 먼저 눌러 주세요" };
  if (miss >= MAX_FAIL) return { ok: false, code: "wait", error: "비밀번호를 여러 번 틀려 잠시 막았습니다. 10분 뒤에 다시 해 주세요" };
  const [salt, mix] = pw.split(":");
  if (sha_(salt + String(q.pw || "")) !== mix) {
    c.put("miss", String(miss + 1), 600);
    return { ok: false, code: "pw", error: "비밀번호가 맞지 않습니다" };
  }
  c.remove("miss");
  const s = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  sweep_();
  p.setProperty(key_(s), JSON.stringify({ at: Date.now(), dev: String(q.dev || "").slice(0, 60) }));
  return { ok: true, s: s, ver: VER };
}
const key_ = s => "S_" + sha_(String(s || "")).slice(0, 32);
function who_(q) {
  const p = props_(), k = key_(q.s), v = q.s && p.getProperty(k);
  if (!v) stop_("auth", "비밀번호를 다시 넣어 주세요");
  const o = JSON.parse(v), day = 864e5;
  if (Date.now() - o.at > KEEP_DAYS * day) { p.deleteProperty(k); stop_("auth", "오래 쓰지 않아 잠갔습니다. 비밀번호를 다시 넣어 주세요"); }
  if (Date.now() - o.at > day) { o.at = Date.now(); p.setProperty(k, JSON.stringify(o)); }
}
function sweep_() {
  const p = props_(), all = p.getProperties();
  Object.keys(all).forEach(k => {
    if (k.indexOf("S_") !== 0) return;
    let at = 0; try { at = JSON.parse(all[k]).at; } catch (e) {}
    if (Date.now() - at > KEEP_DAYS * 864e5) p.deleteProperty(k);
  });
}

/* ---------- 읽기 ----------
   달마다 지문을 만들어 앱이 가진 것과 견주고, 바뀐 달만 보낸다 */
function pull_(q) {
  const have = q.have || {}, sh = tab_(TAB.log), c = cols_(sh), all = months_(sh, c, LOG_TOP, sh.getLastRow() - LOG_TOP + 1), months = {};
  Object.keys(all).forEach(ym => { const h = md5_(JSON.stringify(all[ym])); if (have[ym] !== h) months[ym] = { h: h, rows: all[ym] }; });
  const out = { ok: true, ver: VER, at: Date.now(), url: book_().getUrl(), keys: Object.keys(all), months: months, ex: exercises_(sh, c) };
  [["body", bodyRows_], ["foods", foodRows_], ["set", setRows_]].forEach(x => {
    const rows = x[1](), h = md5_(JSON.stringify(rows));
    if (have[x[0]] !== h) out[x[0]] = { h: h, rows: rows };
  });
  return out;
}
/* 칸 이름 -> 열 번호 */
function cols_(sh) {
  const all = sh.getRange(LOG_TOP - 1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(x => x.replace(/\s+/g, " ").trim()), c = {};
  /* 자동 칸은 '채소' 부터다. 거기에도 '점심' 같은 이름이 있어, 적는 칸을 그 앞에서만 찾아야 수식을 덮어쓰지 않는다 */
  const head = all.slice(0, all.indexOf("채소") < 0 ? 20 : all.indexOf("채소"));
  FIELDS.forEach(f => {
    const i = head.findIndex(x => x === HEAD[f] || x.indexOf(HEAD[f] + " (") === 0);
    if (i < 0) stop_("col", "[기록] 탭 셋째 줄에서 '" + HEAD[f] + "' 칸을 찾지 못했습니다");
    c[f] = i + 1;
  });
  c.max = Math.max.apply(null, FIELDS.map(f => c[f]));
  return c;
}
/* 여러 줄을 읽어 { "2026-12": [[날짜, 값...]] }. 적은 것이 없는 날은 뺀다 */
function months_(sh, c, top, n) {
  const out = {};
  if (n < 1) return out;
  const R = sh.getRange(top, 1, n, c.max), D = R.getDisplayValues(), V = R.getValues();
  for (let i = 0; i < n; i++) {
    const d = day10_(D[i][0], V[i][0]);
    if (!d) continue;
    const r = FIELDS.map(f => cell_(f, D[i][c[f] - 1], V[i][c[f] - 1]));
    if (!r.some(x => x !== "")) continue;
    while (r[r.length - 1] === "") r.pop();
    const ym = d.slice(0, 7);
    (out[ym] = out[ym] || []).push([d].concat(r));
  }
  return out;
}
/* 한 칸을 앱이 쓰는 값으로. 없으면 빈 글자 */
function cell_(f, disp, val) {
  if (BOOLS.indexOf(f) >= 0) return val === true || disp === "TRUE" ? 1 : "";
  if (f === "취침" || f === "기상") return hour_(f, disp, val);
  if (NUMS.indexOf(f) >= 0) { const n = typeof val === "number" ? val : Number(String(disp).replace(/,/g, "")); return disp === "" || !isFinite(n) ? "" : r2_(n); }
  return String(disp).trim();
}
const r2_ = n => Math.round(n * 100) / 100;
/* 23.5 로도 23:30 으로도 적을 수 있다. 23:30 은 시트 안에서 0.979 로 들어 있어 24 를 곱한다 */
function hour_(f, disp, val) {
  if (disp === "") return "";
  const m = String(disp).match(/(\d{1,2}):(\d{2})/);
  if (m) { let h = +m[1]; if (/오후|PM/i.test(disp) && h < 12) h += 12; if (/오전|AM/i.test(disp) && h === 12) h = 0; return r2_(h + m[2] / 60); }
  const n = typeof val === "number" ? val : Number(disp);
  if (!isFinite(n)) return "";
  const part = f === "취침" ? (n > 0 && n < 0.2) || (n > 0.8 && n < 1.2 && n !== 1) : n > 0 && n < 1;
  return r2_(part ? n * 24 : n);
}
function day10_(disp, val) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(disp)) return disp;
  return val instanceof Date ? Utilities.formatDate(val, book_().getSpreadsheetTimeZone(), "yyyy-MM-dd") : "";
}
/* 운동 칸의 고르는 목록. 시트에서 목록을 바꾸면 앱도 따라간다 */
function exercises_(sh, c) {
  try {
    const v = sh.getRange(LOG_TOP, c["운동"]).getDataValidation().getCriteriaValues()[0];
    return Array.isArray(v) ? v.map(String) : [];
  } catch (e) { return []; }
}
function bodyRows_() {
  const sh = tab_(TAB.body), n = sh.getLastRow() - BODY_TOP + 1;
  if (n < 1) return [];
  const R = sh.getRange(BODY_TOP, 1, n, 10), D = R.getDisplayValues(), V = R.getValues();
  const num = x => typeof x === "number" ? r2_(x) : "";
  return V.map((r, i) => [day10_(D[i][0], r[0]), num(r[1]), num(r[2]), num(r[3]), num(r[5]), num(r[6]), D[i][9]]).filter(r => r[0]);
}
function foodRows_() {
  const sh = tab_(TAB.food), n = sh.getLastRow() - FOOD_TOP + 1;
  if (n < 1) return [];
  return sh.getRange(FOOD_TOP, 1, n, 6).getValues().filter(r => r[0] !== "")
    .map(r => [String(r[0]), Number(r[1]) || 0, Number(r[2]) || 1, String(r[3]).replace(/\s/g, ""), String(r[4]), String(r[5])]);
}
/* [묶음 제목, 이름, 값]. C 열이 빈 줄은 묶음 제목이다 */
function setRows_() {
  const sh = tab_(TAB.set), out = []; let part = "";
  sh.getRange(1, 2, sh.getLastRow(), 2).getValues().forEach((r, i) => {
    if (r[0] === "") return;
    if (r[1] === "") part = String(r[0]);
    else out.push([part, String(r[0]), r[1], i + 1]);
  });
  return out;
}

/* ---------- 하루 적기 ----------
   바뀐 칸만 받는다. was 는 앱이 알고 있던 예전 값이다. 그사이 시트가 달라졌으면 쓰지 않고 알려 준다 */
function day_(q) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(q.d || "")) stop_("bad", "날짜가 이상합니다");
  const sh = tab_(TAB.log), c = cols_(sh), row = rowOf_(sh, c, q.d), set = q.set || {}, was = q.was || {}, now = readRow_(sh, c, row), bad = {};
  Object.keys(set).forEach(f => {
    if (!HEAD[f]) stop_("bad", "모르는 칸입니다: " + f);
    const a = same_(f, now[f]);
    if (!q.force && a !== same_(f, was[f]) && a !== same_(f, set[f])) bad[f] = now[f] === undefined ? "" : now[f];
  });
  if (Object.keys(bad).length) return { ok: false, code: "conflict", error: "그사이 시트의 값이 바뀌었습니다", now: bad };
  Object.keys(set).forEach(f => write_(sh.getRange(row, c[f]), f, set[f]));
  return { ok: true, month: month_(sh, c, q.d, row) };
}
const same_ = (f, v) => {
  if (v === undefined || v === null || v === "" || v === false) return "";
  if (BOOLS.indexOf(f) >= 0) return "1";
  if (NUMS.indexOf(f) >= 0) return String(r2_(Number(v)));
  return String(v).replace(/\s+/g, " ").trim();
};
function readRow_(sh, c, row) {
  const m = months_(sh, c, row, 1), k = Object.keys(m)[0], o = {};
  if (k) m[k][0].slice(1).forEach((v, i) => { if (v !== "") o[FIELDS[i]] = v; });
  return o;
}
function write_(cell, f, v) {
  if (BOOLS.indexOf(f) >= 0) { cell.setValue(!!v); return; }
  if (v === "" || v === null || v === undefined) { cell.clearContent(); return; }
  if (NUMS.indexOf(f) >= 0) { const n = Number(v); if (!isFinite(n)) stop_("bad", f + " 칸에는 숫자만 적을 수 있습니다"); cell.setValue(n); return; }
  text_(cell, String(v).slice(0, 2000));
}
/* 3-4 는 날짜로, 012 는 12 로, =로 시작하면 수식으로 바뀐다. 적은 글이 그대로 남지 않으면 글자로 못박는다 */
function text_(cell, s) {
  if (!/^[=+'@]/.test(s)) { cell.setValue(s); if (cell.getValue() === s) return; }
  cell.setValue("'" + s);
  if (cell.getValue() !== s) cell.setNumberFormat("@").setValue(s);
}
/* 그달을 통째로 돌려준다. 앱이 가진 그달이 낡았어도 이때 맞춰진다 */
function month_(sh, c, d, row) {
  const day = Number(d.slice(8)), top = Math.max(LOG_TOP, row - day - 4), n = Math.min(42, sh.getLastRow() - top + 1), ym = d.slice(0, 7);
  const rows = months_(sh, c, top, n)[ym] || [];
  return { ym: ym, h: rows.length ? md5_(JSON.stringify(rows)) : "", rows: rows };
}
const days_ = (a, b) => Math.round((Date.UTC(b.slice(0, 4), b.slice(5, 7) - 1, b.slice(8)) - Date.UTC(a.slice(0, 4), a.slice(5, 7) - 1, a.slice(8))) / 864e5);
/* 날짜가 적힌 줄. 마지막 줄 다음 날짜면 줄을 이어 붙인다 */
function rowOf_(sh, c, d) {
  const at = r => { const x = sh.getRange(r, 1); return day10_(x.getDisplayValue(), x.getValue()); };
  const last = sh.getLastRow(), first = at(LOG_TOP), row = LOG_TOP + days_(first, d);
  if (row < LOG_TOP) stop_("bad", first + " 보다 앞의 날짜는 적을 줄이 없습니다");
  if (row <= last && at(row) === d) return row;
  const R = sh.getRange(LOG_TOP, 1, last - LOG_TOP + 1, 1), D = R.getDisplayValues(), V = R.getValues();
  for (let i = 0; i < D.length; i++) if (day10_(D[i][0], V[i][0]) === d) return LOG_TOP + i;
  const end = at(last), more = end ? days_(end, d) : 0;
  if (more < 1) stop_("row", "[기록] 탭에서 " + d + " 줄을 찾지 못했습니다");
  if (more > 800) stop_("bad", "너무 먼 날짜입니다");
  return grow_(sh, c, last, end, more);
}
function grow_(sh, c, last, end, more) {
  const w = sh.getMaxColumns();
  sh.insertRowsAfter(last, more);
  sh.getRange(last, 1, 1, w).copyTo(sh.getRange(last + 1, 1, more, w));
  FIELDS.forEach(f => { const r = sh.getRange(last + 1, c[f], more, 1); BOOLS.indexOf(f) >= 0 ? r.setValue(false) : r.clearContent(); });
  const y = Number(end.slice(0, 4)), m = Number(end.slice(5, 7)) - 1, d = Number(end.slice(8)), dates = [];
  for (let i = 1; i <= more; i++) dates.push([new Date(y, m, d + i)]);
  sh.getRange(last + 1, 1, more, 1).setValues(dates);
  return last + more;
}

/* ---------- 인바디 ----------
   수식 칸(E, H, I, K~P)은 건드리지 않고 적는 칸만 날짜순으로 다시 놓는다 */
function body_(q) {
  const sh = tab_(TAB.body), n = Math.max(sh.getLastRow() - BODY_TOP + 1, 0), R = n ? sh.getRange(BODY_TOP, 1, n, 10) : null;
  const D = R ? R.getDisplayValues() : [], V = R ? R.getValues() : [];
  let rows = V.map((r, i) => ({ d: day10_(D[i][0], r[0]), v: r })).filter(x => x.d);
  const was = q.was || "", gone = rows.length;
  if (was) rows = rows.filter(x => x.d !== was);
  if (q.del) { if (rows.length === gone) stop_("none", "지울 측정 기록을 찾지 못했습니다"); }
  else {
    const b = q.row || [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b[0] || "")) stop_("bad", "측정일을 확인해 주세요");
    const num = x => x === "" || x === null || x === undefined ? "" : Number(x), p = b[0].split("-").map(Number), old = rows.filter(x => x.d === b[0])[0];
    if (old) {
      /* 저장은 됐는데 답이 앱까지 못 간 뒤 다시 보낸 것이면 그대로 둔다 */
      const twin = [1, 2, 3, 5, 6].every((k, i) => String(old.v[k]) === String(num(b[[1, 2, 3, 4, 5][i]])));
      if (!twin || was) stop_("dup", b[0] + " 측정 기록이 이미 있습니다");
      const same = bodyRows_();
      return { ok: true, body: { h: md5_(JSON.stringify(same)), rows: same } };
    }
    rows.push({ d: b[0], v: [new Date(p[0], p[1] - 1, p[2]), num(b[1]), num(b[2]), num(b[3]), "", num(b[4]), num(b[5]), "", "", String(b[6] || "")] });
  }
  rows.sort((a, b) => a.d < b.d ? -1 : 1);
  const len = Math.max(rows.length, gone), at = (i, k) => rows[i] ? rows[i].v[k] : "";
  if (BODY_TOP + len - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 20);
  const block = (col, w) => { const a = []; for (let i = 0; i < len; i++){ const r = []; for (let k = 0; k < w; k++) r.push(at(i, col - 1 + k)); a.push(r); } if (len) sh.getRange(BODY_TOP, col, len, w).setValues(a); };
  block(1, 4); block(6, 2); block(10, 1);
  SpreadsheetApp.flush();
  const out = bodyRows_();
  return { ok: true, body: { h: md5_(JSON.stringify(out)), rows: out } };
}

/* ---------- 음식사전 ---------- */
const bare_ = s => String(s || "").replace(/ /g, "").toLowerCase();
function food_(q) {
  const sh = tab_(TAB.food), n = Math.max(sh.getMaxRows() - FOOD_TOP + 1, 1), names = sh.getRange(FOOD_TOP, 1, n, 1).getValues().map(r => bare_(r[0]));
  const f = q.row || [], name = String(f[0] || "").trim(), at = names.indexOf(bare_(q.was || name));
  if (q.del) {
    if (at < 0) stop_("none", "사전에서 '" + q.was + "' 을 찾지 못했습니다");
    sh.getRange(FOOD_TOP + at, 1, 1, 6).clearContent();
  } else {
    if (!name) stop_("bad", "음식 이름을 적어 주세요");
    if (q.was && at < 0) stop_("none", "사전에서 '" + q.was + "' 을 찾지 못했습니다");
    const dup = names.indexOf(bare_(name));
    if (dup >= 0 && (!q.was || dup !== at)) stop_("dup", "'" + name + "' 은 이미 사전에 있습니다");
    let i = at;
    if (i < 0) { i = names.length; while (i > 0 && names[i - 1] === "") i--; }
    if (FOOD_TOP + i > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
    const row = FOOD_TOP + i;
    text_(sh.getRange(row, 1), name);
    sh.getRange(row, 2, 1, 5).setValues([[Number(f[1]) || 0, Number(f[2]) || 1, String(f[3] || "").split(",").filter(String).join(", "), String(f[4] || ""), String(f[5] || "직접 입력")]]);
  }
  SpreadsheetApp.flush();
  const out = foodRows_();
  return { ok: true, foods: { h: md5_(JSON.stringify(out)), rows: out } };
}

/* ---------- 설정 ---------- */
function set_(q) {
  const hit = setRows_().filter(r => r[0].indexOf(q.part) === 0 && (r[1] === q.name || r[1].indexOf(q.name + " (") === 0))[0];
  if (!hit) stop_("none", "[설정] 탭에서 '" + q.name + "' 을 찾지 못했습니다");
  const v = Number(q.v);
  if (!isFinite(v) || v < 0) stop_("bad", "숫자를 확인해 주세요");
  tab_(TAB.set).getRange(hit[3], 3).setValue(v);
  SpreadsheetApp.flush();
  const out = setRows_();
  return { ok: true, set: { h: md5_(JSON.stringify(out)), rows: out } };
}

/* ---------- 시트 메뉴 ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu("식판일기")
    .addItem("비밀번호 정하기", "setPassword").addItem("연결 점검", "checkUp").addSeparator().addItem("모든 기기에서 잠그기", "lockAll").addToUi();
}
function setPassword() {
  const ui = SpreadsheetApp.getUi(), r = ui.prompt("식판일기 비밀번호", "앱에서 쓸 비밀번호를 적어 주세요. 여섯 글자 이상이면 됩니다. 새로 정하면 쓰던 기기도 다시 물어봅니다.", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pw = r.getResponseText().trim();
  if (pw.length < 6) { ui.alert("여섯 글자 이상으로 정해 주세요."); return; }
  const salt = Utilities.getUuid().replace(/-/g, "");
  props_().setProperty("PW", salt + ":" + sha_(salt + pw));
  markBook_();
  dropAll_();
  ui.alert("비밀번호를 정했습니다. 이제 앱에서 이 비밀번호로 들어오면 됩니다.");
}
function checkUp() {
  const ui = SpreadsheetApp.getUi(), say = [];
  try {
    markBook_();
    const sh = tab_(TAB.log), c = cols_(sh), m = months_(sh, c, LOG_TOP, sh.getLastRow() - LOG_TOP + 1), ks = Object.keys(m).sort();
    say.push("기록: " + ks.reduce((n, k) => n + m[k].length, 0) + "일 (" + ks[0] + " ~ " + ks[ks.length - 1] + ")");
    say.push("인바디: " + bodyRows_().length + "번", "음식사전: " + foodRows_().length + "개", "설정: " + setRows_().length + "개");
    say.push("비밀번호: " + (props_().getProperty("PW") ? "정해 둠" : "아직 정하지 않음"));
    say.push("쓰고 있는 기기: " + Object.keys(props_().getProperties()).filter(k => k.indexOf("S_") === 0).length + "대");
  } catch (e) { say.push("문제: " + e.message); }
  ui.alert("식판일기 서버 " + VER, say.join("\n"), ui.ButtonSet.OK);
}
function lockAll() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert("모든 기기에서 잠그기", "휴대폰과 컴퓨터 모두 비밀번호를 다시 넣어야 합니다. 잠글까요?", ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  dropAll_();
  ui.alert("모두 잠갔습니다.");
}
function dropAll_() {
  const p = props_();
  Object.keys(p.getProperties()).forEach(k => { if (k.indexOf("S_") === 0) p.deleteProperty(k); });
}
