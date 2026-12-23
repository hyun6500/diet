FILEV.router = "1.0.0";
/* =====================================================================
   router.js - 화면 옮기기
   화면마다 주소가 있다(#/day/2026-12-23). 새로고침, 뒤로가기, 홈 화면 바로가기가 그대로 된다.

   history 를 직접 부르지 말고 go(), back(), sheet(), setHash() 만 쓴다. history.back() 은 나중에 실행되기 때문에
   닫자마자 다른 창을 열면 새 창이 닫힌다. 그래서 뒤로 가는 중이면(R.wait) 끝날 때까지 기다린 뒤에 연다
   ===================================================================== */
const R = { defs: {}, stack: [], sheets: [], seq: Date.now(), wait: null, done: null };
const route = (name, def) => { R.defs[name] = def; };
const cur = () => R.stack[R.stack.length - 1];
function parseHash(s){
  const [p, qs] = String(s || "").replace(/^#\/?/, "").split("?");
  const dec = x => { try { return decodeURIComponent(x); } catch (e){ return x; } };
  const l = p.split("/").filter(Boolean).map(dec);
  return { name: l[0] || "day", args: l.slice(1), q: Object.fromEntries(new URLSearchParams(qs || "")) };
}
const link = (name, ...a) => "#/" + [name, ...a].filter(x => x !== "" && x != null).map(encodeURIComponent).join("/");

function startRouter(){
  history.scrollRestoration = "manual";
  const id = ++R.seq;
  history.replaceState({ id, sheet: 0 }, "");
  openPage(id);
}
function openPage(id){
  const was = cur();
  if (was){ was.y = window.scrollY; was.el.hidden = true; }
  const p = { id, hash: location.hash, ...parseHash(location.hash), y: 0, ver: -1, st: {}, el: document.createElement("section") };
  p.def = R.defs[p.name] || R.defs.day;
  p.el.className = "page p-" + (R.defs[p.name] ? p.name : "day");
  document.getElementById("pages").appendChild(p.el);
  R.stack.push(p);
  if (R.stack.length > 12) R.stack.shift().el.remove();
  paint(p); window.scrollTo(0, 0); afterShow(p);
}
function paint(p){
  p.ver = S.ver;
  try { p.def.render(p.el, p); }
  catch (e){ console.error("[diet]", p.name, e); put(p.el, h`${head({ title: "이 화면을 그리지 못했습니다", back: true })}<p class="note">${e.message}</p>`); }
}
function showPage(p){
  p.el.hidden = false;
  if (p.ver !== S.ver) paint(p);
  window.scrollTo(0, p.y || 0);
  afterShow(p);
}
function afterShow(p){
  const tab = p.def.tab || ([...R.stack].reverse().find(x => x.def.tab) || { def: {} }).def.tab;
  document.querySelectorAll("#tabs [data-tab]").forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle("on", on); on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  const t = typeof p.def.title === "function" ? p.def.title(p) : p.def.title;
  document.title = (t ? t + " | " : "") + "식판일기";
}
/* 값이 바뀌면 지금 화면만 다시 그린다. 뒤에 깔린 화면은 돌아갔을 때 그린다 */
function repaint(){
  const p = cur();
  if (!p) return;
  const y = window.scrollY, a = document.activeElement, key = a && p.el.contains(a) && (a.id || a.dataset.k);
  paint(p); window.scrollTo(0, y); afterShow(p);
  if (key){ const n = [...p.el.querySelectorAll("[id],[data-k]")].find(x => (x.id || x.dataset.k) === key); if (n) n.focus({ preventScroll: true }); }
}
const onChange = () => repaint();

async function go(hash, o = {}){
  if (R.wait) await R.wait;
  if (R.sheets.length){
    if (R.sheets.length > 1) await back(R.sheets.length - 1);
    const s = R.sheets.pop();
    if (s) s.drop();
    const id = ++R.seq;
    history.replaceState({ id, sheet: 0 }, "", hash);
    openPage(id);
    return;
  }
  if (!o.replace && cur() && (location.hash || "#/") === hash){ window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  const id = ++R.seq;
  if (o.replace){ const x = R.stack.pop(); if (x) x.el.remove(); history.replaceState({ id, sheet: 0 }, "", hash); }
  else history.pushState({ id, sheet: 0 }, "", hash);
  openPage(id);
}
/* 같은 화면에서 주소만 바꾼다(날짜, 달, 찾는 말). 뒤로가기 칸은 늘지 않는다 */
function setHash(p, hash){
  if (R.sheets.length || !p || p !== cur()) return;
  history.replaceState({ id: p.id, sheet: 0 }, "", hash);
  p.hash = hash; Object.assign(p, parseHash(hash));
}
function back(n = 1){
  if (R.wait) return R.wait.then(() => back(n));
  R.wait = new Promise(ok => { R.done = ok; history.go(-n); setTimeout(ok, 900); }).then(() => { R.wait = null; R.done = null; });
  return R.wait;
}
const goBack = () => R.stack.length > 1 || R.sheets.length ? back() : go("#/", { replace: true });

window.addEventListener("popstate", e => {
  const st = e.state;
  if (!st || !st.id){                                  // 주소창에 직접 적었거나 밖에서 온 링크
    while (R.sheets.length) R.sheets.pop().drop();
    const id = ++R.seq;
    history.replaceState({ id, sheet: 0 }, "");
    openPage(id);
  } else {
    /* 고친 것이 남은 창은 뒤로가기로 그냥 닫지 않는다. 칸을 되살려 놓고 물어본다 */
    const top = R.sheets[R.sheets.length - 1];
    if (top && R.sheets.length > (st.sheet || 0) && top.guard && !top.sure && top.guard()){
      history.pushState({ id: cur().id, sheet: R.sheets.length }, "");
      top.ask();
      if (R.done) R.done();
      return;
    }
    while (R.sheets.length > (st.sheet || 0)) R.sheets.pop().drop();
    const i = R.stack.findIndex(p => p.id === st.id);
    if (i < 0) openPage(st.id);
    else if (i < R.stack.length - 1){ R.stack.splice(i + 1).forEach(p => p.el.remove()); showPage(R.stack[i]); }
  }
  if (R.done) R.done();
});
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest('a[href^="#/"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go(a.getAttribute("href"));
});

/* ---------- 창 ----------
   const s = await sheet({ title, body, act, onClose, guard, ask }); s.close(값) 은 다 닫힌 뒤에 끝난다.
   guard() 가 참이면 닫기 전에 ask() 를 부른다. 저장 단추는 휴대폰 자판에 가리지 않게 늘 위쪽에 둔다 */
async function sheet(o){
  if (R.wait) await R.wait;
  const el = document.createElement("div");
  el.className = "veil " + (o.cls || "");
  put(el, h`<div class="sheet" role="dialog" aria-modal="true" aria-label="${o.title || "창"}">
    <div class="sheet-h"><button class="ib" data-close aria-label="닫기">${ic("close")}</button><h2>${o.title || ""}</h2>${o.act || h`<span class="ib"></span>`}</div>
    <div class="sheet-b">${o.body || ""}</div></div>`);
  const was = document.activeElement;
  const s = {
    el, box: el.querySelector(".sheet-b"), result: undefined, guard: o.guard, sure: false, ask: () => o.ask && o.ask(s),
    title(t){ el.querySelector(".sheet-h h2").textContent = t; },
    drop(){
      el.classList.add("out"); setTimeout(() => el.remove(), 180);
      if (!R.sheets.length){ document.body.classList.remove("locked"); setTimeout(() => { if (!R.sheets.length && cur() && cur().ver !== S.ver) repaint(); }, 0); }      // 창이 열린 사이에 받아 온 것
      if (was && was.focus && document.contains(was)) was.focus({ preventScroll: true });
      if (o.onClose) o.onClose(s.result);
    },
    close(v){ const i = R.sheets.indexOf(s); if (i < 0) return Promise.resolve(); s.result = v; s.sure = true; return back(R.sheets.length - i); },
    leave(){ if (s.guard && s.guard()) s.ask(); else s.close(); },
  };
  /* 바깥을 눌러 닫는 것은 누르기 시작한 곳도 바깥일 때만. 창을 연 손가락이 떨어지며 생긴 click 에 닫히지 않게 한다 */
  let out = false;
  el.addEventListener("pointerdown", e => { out = e.target === el; });
  el.addEventListener("click", e => { if ((e.target === el && out) || e.target.closest("[data-close]")) s.leave(); out = false; });
  $$("#toasts .toast:not(.bad)").forEach(t => t.remove());      // 알림이 새 창의 단추를 가리지 않게
  document.body.appendChild(el);
  document.body.classList.add("locked");
  R.sheets.push(s);
  history.pushState({ id: cur() ? cur().id : 0, sheet: R.sheets.length }, "");
  return s;
}
document.addEventListener("keydown", e => {
  const s = R.sheets[R.sheets.length - 1];
  /* 컴퓨터에서는 좌우 화살표로 하루나 한 달을 넘긴다 */
  if (!s){
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && cur() && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){ const b = cur().el.querySelector(`[data-a=move][data-v="${e.key === "ArrowLeft" ? -1 : 1}"]`); if (b){ e.preventDefault(); b.click(); } }
    return;
  }
  if (e.key === "Escape"){ e.preventDefault(); s.leave(); }
  /* 창이 열려 있는 동안 초점이 뒤 화면으로 새지 않게 한다 */
  if (e.key === "Tab"){
    const l = [...s.el.querySelectorAll("button,input,select,textarea,a[href]")].filter(x => !x.disabled && x.offsetParent);
    const i = l.indexOf(document.activeElement);
    if (!l.length) return;
    if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === l.length - 1)){ e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
  }
});
