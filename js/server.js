FILEV.server = "1.0.0";
/* =====================================================================
   server.js - 시트와 주고받기
   화면을 먼저 바꾸고 뒤에서 보낸다. 못 보낸 것은 기기에 남겨 두었다가 이어서 보낸다.

   지켜야 할 것
     1) 보내기와 받기는 한 줄로 선다(inLine). 둘이 겹치면 받아 온 옛값이 방금 적은 것을 덮는다
     2) 고칠 때는 예전 값(was)을 함께 보낸다. 그사이 시트가 바뀌었으면 서버가 알려 주고, 앱이 물어본다
     3) 같은 것을 두 번 보내도 결과가 같다. 답을 못 받으면 그냥 다시 보내면 된다
   ===================================================================== */
const serverUrl = () => CONFIG.APPS_SCRIPT_URL || pref.get("url", "");
const okUrl = u => /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(u);
const signed = () => S.demo || !!pref.get("s", "");
const fail = (code, msg, x) => Object.assign(new Error(msg), { code }, x);
const verOk = (v, want = SERVER_WANT) => { const a = String(v).split(".").map(Number), b = want.split(".").map(Number); return a[0] > b[0] || (a[0] === b[0] && (a[1] || 0) >= (b[1] || 0)); };

async function call(body){
  if (S.demo) return demoCall(body);
  const u = serverUrl(), ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 45000);
  if (!u) throw fail("url", "서버 주소가 아직 없습니다");
  let txt;
  /* 머리글을 따로 붙이지 않는다. 붙이면 브라우저가 먼저 허락을 묻는데 Apps Script 는 거기에 답하지 못한다 */
  try { txt = await (await fetch(u, { method: "POST", body: JSON.stringify({ s: pref.get("s", ""), ...body }), signal: ctl.signal })).text(); }
  catch (e){ throw fail("net", "서버에 닿지 못했습니다. 인터넷 연결을 확인해 주세요"); }
  finally { clearTimeout(t); }
  let d;
  try { d = JSON.parse(txt); }
  catch (e){ throw fail("html", "서버가 엉뚱한 화면을 돌려줬습니다. 웹 앱의 액세스 권한이 '모든 사용자'인지 확인해 주세요"); }
  if (!d.ok) throw fail(d.code || "error", d.error || "저장하지 못했습니다", { now: d.now });
  return d;
}

let _line = Promise.resolve();
const inLine = f => { const p = _line.then(f, f); _line = p.catch(() => {}); return p; };

/* ---------- 들어오고 나가기 ---------- */
const devName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? "아이폰" : /iPad/.test(u) ? "아이패드" : /Android/.test(u) ? "안드로이드" : /Mac/.test(u) ? "맥" : /Windows/.test(u) ? "윈도우" : "브라우저"; };
async function login(pw){
  const d = await call({ a: "login", pw: String(pw).trim(), dev: devName() });
  pref.set("s", d.s); S.server = d.ver; _signedOut = false;
}
async function logout(){
  if (!S.demo){ call({ a: "logout" }).catch(() => {}); pref.set("s", null); await db.clear(); }
  location.hash = "#/"; location.reload();
}

/* ---------- 받기 ---------- */
let _pull = null, _signedOut = false;
/* 달라진 것이 있으면 true */
function refresh(){
  return _pull || (_pull = inLine(async () => {
    const d = await call({ a: "pull", have: S.have });
    const some = Object.keys(d.months || {}).length || d.body || d.foods || d.set || Object.keys(S.have).some(k => /^\d/.test(k) && !d.keys.includes(k));
    if (some) applyPull(d); else { S.at = Date.now(); S.url = d.url || S.url; S.server = d.ver; }
    savePack();
    return !!some;
  }).finally(() => { _pull = null; syncMark(); }));
}
/* 뒤에서 조용히 새로 읽는다. 적는 중에는 화면을 건드리지 않는다 */
async function quietRefresh(){
  if (S.demo || !signed()) return;
  try { if (await refresh() && !typing()) changed(); }
  catch (e){ if (e.code === "auth") signOut(e.message); }
  flush();
}
const typing = () => R.sheets.length > 0 || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName);
const changed = () => { if (typeof onChange === "function") onChange(); };

/* ---------- 하루 저장 ----------
   saveDay("2026-12-23", { 점심: "김밥" }, { say: "점심을 저장했습니다" })
   base 는 고치기 시작할 때의 값이다. 적는 사이에 다른 기기의 값을 받아 왔어도 겹친 것을 알아챈다 */
function saveDay(d, set, o = {}){
  const r = o.base || row(d), was = {}, now = {};
  Object.keys(set).forEach(f => { const a = fix(f, r[f]), b = fix(f, set[f]); if (a !== b){ was[f] = a; now[f] = b; } });
  if (!Object.keys(now).length) return false;
  patchDay(d, now); buildDays([d]);
  const q = S.queue.find(q => q.d === d && !q.go && !q.err);
  if (q){
    Object.keys(now).forEach(f => { if (!(f in q.set)) q.was[f] = was[f]; q.set[f] = now[f]; if (q.set[f] === q.was[f]){ delete q.set[f]; delete q.was[f]; } });
    if (!Object.keys(q.set).length) S.queue.splice(S.queue.indexOf(q), 1);
  } else S.queue.push({ a: "day", d, set: now, was, at: Date.now() });
  saveQueue(); savePack();
  if (!o.quiet) changed();
  const later = navigator.onLine === false || _tries > 0;
  if (o.say) toast(later ? "이 기기에 적어 두었습니다. 연결되면 시트에 저장합니다" : o.say, o.undo === false ? {} : { act: "되돌리기", fn: () => saveDay(d, was, { say: "되돌렸습니다", undo: false }) });
  clearTimeout(_soon); _soon = setTimeout(flush, o.wait || 250);
  return true;
}
let _soon = 0, _flush = null, _again = 0, _tries = 0;
const waiting = () => S.queue.filter(q => !q.err).length;
function flush(){
  clearTimeout(_again);
  if (_flush || !waiting() || !signed() || _signedOut){ syncMark(); return _flush || Promise.resolve(); }
  _flush = inLine(async () => {
    syncMark("go");
    let q;
    while ((q = S.queue.find(x => !x.err))){
      q.go = true;
      try {
        const d = await call({ a: "day", d: q.d, set: q.set, was: q.was, force: q.force });
        S.queue.splice(S.queue.indexOf(q), 1); _tries = 0;
        if (d.month){ const m = d.month, sig = () => JSON.stringify(S.keys.filter(k => k.startsWith(m.ym)).map(k => S.days[k])), was = sig(); applyPull({ months: { [m.ym]: m } }); if (sig() !== was && !typing()) changed(); }
      } catch (e){
        q.go = false;
        if (e.code === "conflict"){ if (!await settle(q, e.now)) break; continue; }
        if (e.code === "auth"){ signOut(e.message); break; }
        /* 인터넷이 없는 것은 끝까지 기다린다. 서버가 이상한 것은 여덟 번까지만 다시 해 본다 */
        if (e.code === "net" || (["busy", "html", "error"].includes(e.code) && _tries < 8)){ _tries++; _again = setTimeout(flush, Math.min(60000, 4000 * _tries)); if (_tries === 1 && e.code !== "net") toast(e.message, { bad: true }); break; }
        q.err = e.message;                         // 다시 보내도 안 될 것. 설정 화면에서 고르게 한다
        toast(`${md(q.d)} 기록을 시트에 저장하지 못했습니다. ${e.message}`, { bad: true });
      }
    }
  }).finally(() => { _flush = null; S.queue.forEach(q => { delete q.go; }); saveQueue(); savePack(); syncMark(); });
  return _flush;
}
/* 다른 곳에서 먼저 바뀐 칸이 있을 때. 어느 쪽을 남길지 묻는다 */
async function settle(q, now){
  const fs = Object.keys(now), show = v => v === "" || v == null ? "비어 있음" : v === 1 ? "표시함" : isBlank(v) ? "안 먹음" : String(v);
  const pick = await new Promise(async ok => {
    const s = await sheet({ title: "시트의 값이 먼저 바뀌어 있습니다", cls: "small", onClose: ok, body: h`<div class="say"><p>${mdw(q.d)} 기록을 저장하려는데, 다른 기기나 시트에서 고친 값이 있습니다. 어느 쪽을 남길까요?</p>
      <dl class="vs">${fs.map(f => h`<dt>${f}</dt><dd><small>시트에 있는 것</small>${show(now[f])}</dd><dd><small>지금 적은 것</small>${show(q.set[f])}</dd>`)}</dl></div>
      <div class="btns"><button type="button" class="btn main" data-v="mine">지금 적은 것으로</button><button type="button" class="btn" data-v="sheet">시트에 있는 것으로</button></div>` });
    $$("[data-v]", s.el).forEach(b => b.onclick = () => s.close(b.dataset.v));
  });
  /* 고르지 않고 닫으면 버리지 않는다. 설정 화면에 남겨 두고 나중에 다시 묻는다 */
  if (!pick) q.err = "시트의 값과 달라 고르기를 기다립니다";
  else if (pick === "mine") q.force = true;
  else {
    patchDay(q.d, now);
    fs.forEach(f => { delete q.set[f]; delete q.was[f]; });
    if (!Object.keys(q.set).length) S.queue.splice(S.queue.indexOf(q), 1);
    build(); changed();
  }
  return true;
}
function signOut(msg){
  if (_signedOut) return;
  _signedOut = true; syncMark();
  askPassword(msg).then(ok => { if (ok){ quietRefresh(); } });
}

/* ---------- 나머지 저장 ----------
   자주 하는 일이 아니라 줄에 쌓아 두지 않는다. 안 되면 창을 닫지 않고 이유를 보여 준다 */
const send = body => inLine(() => call(body)).then(d => { applyPull({ body: d.body, foods: d.foods, set: d.set }); savePack(); changed(); return d; }).catch(e => { if (e.code === "auth") signOut(e.message); throw e; });
const saveBody = (r, was) => send({ a: "body", row: [r.d, r.w ?? "", r.m ?? "", r.f ?? "", r.a ?? "", r.v ?? "", r.memo || ""], was });
const dropBody = d => send({ a: "body", del: true, was: d });
const saveFood = (f, was) => send({ a: "food", row: [f.name, f.p, f.per, f.tags.join(","), f.cat, f.src], was });
const dropFood = name => send({ a: "food", del: true, was: name });
const saveSet = (k, v) => { const s = SETS.find(x => x[0] === k); return send({ a: "set", part: s[1], name: s[2], v }); };

/* ---------- 저장 표시 ---------- */
function syncMark(go){
  const el = document.getElementById("sync");
  if (!el) return;
  const n = S.queue.length, bad = S.queue.some(q => q.err);
  el.hidden = !n && !_signedOut;
  el.className = bad ? "bad" : "";
  el.textContent = _signedOut ? "잠겨 있음" : bad ? `저장 못 한 것 ${S.queue.filter(q => q.err).length}건` : go || _flush ? "저장하는 중" : navigator.onLine === false ? `오프라인, 저장 대기 ${n}건` : `저장 대기 ${n}건`;
}
window.addEventListener("online", () => { _tries = 0; quietRefresh(); });
window.addEventListener("offline", () => syncMark());
