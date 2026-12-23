FILEV.main = "1.0.0";
/* =====================================================================
   main.js - 시작
   기기에 담아 둔 것으로 먼저 그리고, 그사이 시트를 새로 읽어 달라진 것만 고친다
   ===================================================================== */
const TABS = [["day", "#/", "day", "오늘"], ["cal", "#/cal", "cal", "달력"], ["add", "", "plus", "끼니 적기"], ["trend", "#/trend", "trend", "흐름"], ["find", "#/find", "find", "찾기"], ["set", "#/set", "set", "설정"]];
let _started = false;
function startApp(){
  if (_started){ repaint(); return; }
  _started = true;
  put($("#tabs"), h`<a class="brand" href="#/">${ic("day")}<b>식판일기</b></a>${TABS.map(([k, href, i, t]) => k === "add" ? h`<button type="button" class="add" id="add" aria-label="${t}">${ic(i)}<span>${t}</span></button>` : h`<a href="${href}" data-tab="${k}" class="${k === "set" ? "only-w" : ""}">${ic(i)}<span>${t}</span></a>`)}`);
  $("#add").onclick = quickAdd;
  /* 보고 있는 탭을 다시 누르면 맨 위로. 오늘 탭은 다른 날짜를 보고 있을 때 오늘로 돌아온다 */
  $("#tabs").addEventListener("click", e => {
    const a = e.target.closest("a[data-tab]"), p = cur();
    if (!a || !p || R.sheets.length || !a.classList.contains("on") || p.def.tab !== a.dataset.tab) return;
    e.preventDefault(); e.stopPropagation();
    if (p.def === R.defs.day && dayArg(p) !== today()) jump(p, today()); else window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("#sync").onclick = () => { if (_signedOut){ _signedOut = false; signOut("비밀번호를 다시 넣어 주세요"); } else if (S.queue.some(q => q.err)) go("#/set"); else { _tries = 0; flush(); } };
  startRouter();
  syncMark();
  const dr = pref.get("draft", null);
  if (dr && Date.now() - dr.at < 432e5) toast(`${md(dr.d)}에 적다 만 끼니가 있습니다`, { act: "이어 적기", ms: 12000, fn: () => mealSheet(dr.d, dr.i) });
}

(async function boot(){
  applyTheme();
  const show = () => document.body.classList.remove("booting");
  if (pref.get("demo", null)){ demoFill(); document.body.classList.add("demo"); show(); startApp(); return; }
  const pack = await db.get("pack"), queue = await db.get("queue");
  if (Array.isArray(queue)) S.queue = queue.map(({ go, ...q }) => q);
  if (!serverUrl() || !pref.get("s", "")){ show(); hello(); return; }
  if (pack && pack.days){ packKeys.forEach(k => { if (pack[k] != null) S[k] = pack[k]; }); overlay(); build(); show(); startApp(); quietRefresh(); return; }
  try { await refresh(); show(); startApp(); flush(); }
  catch (e){
    show();
    if (e.code === "auth"){ pref.set("s", null); hello(); $("#hello .err").textContent = e.message; return; }
    const b = $("#boot"); b.classList.add("bad"); document.body.classList.add("booting");
    $("p", b).textContent = "기록을 불러오지 못했습니다. " + e.message; $("button", b).hidden = false; $("button", b).onclick = () => location.reload();
  }
})();

/* 떠나 있다가 돌아오면 다시 읽는다. 날짜가 바뀌었으면 오늘 화면도 넘긴다 */
let _day = today();
function wake(e){
  if (document.hidden || !_started) return;
  if (today() !== _day){ _day = today(); build(); if (!typing()) repaint(); }
  if (cur().ver !== S.ver && !typing()) repaint();
  if (!S.demo && Date.now() - S.at > (e ? 2 : 15) * 6e4) quietRefresh(); else flush();
}
document.addEventListener("visibilitychange", e => {
  const a = document.activeElement;
  if (document.hidden && a && a.id === "memo") a.blur();      // 메모를 적다가 앱을 나가도 남게
  wake(e);
});
setInterval(() => wake(), 6e4);

/* 인터넷이 끊겨도 열리게 앱 파일을 기기에 담아 둔다. 늘 새것을 먼저 찾으므로 옛 화면이 남지 않는다 */
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
