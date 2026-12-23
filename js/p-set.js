FILEV["p-set"] = "1.0.0";
/* =====================================================================
   p-set.js - 설정. 목표, 화면, 시트 연결
   목표를 고치면 시트의 [설정] 탭에 적히고, 시트의 색과 표도 함께 바뀐다
   ===================================================================== */
const THEME = [["auto", "기기에 맞춤"], ["light", "밝게"], ["dark", "어둡게"]];
function applyTheme(t = pref.get("theme", "auto")){
  if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme:dark)").matches), m = $("meta[name=theme-color]");
  if (m) m.content = dark ? "#151B1F" : "#F3F6F7";
}
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => applyTheme());

route("set", {
  tab: "set", title: "설정",
  render(el, p){
    const g = (k, t, u, st, note) => h`<div class="row"><span>${t}${note ? h`<small>${note}</small>` : ""}</span>${stepper({ a: "goal-" + k, v: T[k], min: 0, label: t, text: h`${f1(T[k])}${u}` })}</div>`;
    const bad = S.queue.filter(q => q.err), wait = S.queue.filter(q => !q.err), mix = Object.entries({ ...FILEV, style: getComputedStyle(document.documentElement).getPropertyValue("--ver").replace(/["'\s]/g, "") }).filter(([, v]) => v !== VERSION).map(x => x[0]), old = !S.demo && S.server && !verOk(S.server);
    put(el, h`${head({ title: "설정", back: R.stack.length > 1, plain: true })}
      ${S.demo ? h`<div class="bigcard"><p><b>가상 기록으로 둘러보는 중입니다.</b> 고쳐도 어디에도 저장되지 않습니다.</p><button type="button" class="btn main" data-a="endDemo">둘러보기 끝내기</button></div>` : ""}
      ${bad.length || wait.length ? sec("아직 시트에 저장하지 못한 것", h`<div class="rows">${S.queue.map((q, i) => h`<div class="row q"><span>${mdw(q.d)}<small>${Object.entries(q.set).map(([k, v]) => `${k}: ${v === "" ? "비움" : v === 1 ? "표시" : v}`).join(" / ")}${q.err ? ` (${q.err})` : ""}</small></span>${q.err ? h`<button type="button" class="btn sm" data-a="again" data-v="${i}">다시 보내기</button><button type="button" class="btn sm ghost" data-a="dropq" data-v="${i}">버리기</button>` : ""}</div>`)}</div>${wait.length ? h`<div class="btns"><button type="button" class="btn" data-a="flush">지금 저장하기</button></div>` : ""}`) : ""}
      ${old ? h`<p class="note un">${ic("warn")}<span>시트에 붙인 Code.gs 가 ${S.server} 판입니다. 저장소의 server/Code.gs 를 다시 붙여넣고 새 버전으로 배포해 주세요.</span></p>` : ""}
      <div class="cols2"><div class="left">
      ${sec("하루 목표", h`<div class="rows" id="goal">${g("최소", "단백질 최소", "g", 5)}${g("권장", "단백질 권장", "g", 5)}${g("수면", "잠", "시간", .5)}${g("공복시간", "공복", "시간", 1, "전날 마지막 끼니부터 첫 끼니까지")}</div>`)}
      ${sec("주간 목표", h`<div class="rows">${GOAL.map(x => g("주" + x.k, x.t, x.dir > 0 ? "일 이상" : "일 이하", 1))}</div>`)}
      </div><div class="right">
      ${sec("골격근 목표", h`<div class="rows">${g("근육1", "1차", "kg", .5)}${g("근육2", "2차", "kg", .5)}${g("근육3", "최종", "kg", .5)}</div>`)}
      ${sec("화면", h`<div class="picks">${THEME.map(([k, t]) => h`<button type="button" class="pick ${pref.get("theme", "auto") === k ? "on" : ""}" data-a="theme" data-v="${k}">${t}</button>`)}</div>`)}
      ${sec("기록과 연결", h`<div class="rows"><a class="row" href="#/foods"><span>음식사전</span><b>${num(S.foods.length)}개</b>${ic("next")}</a>
        ${S.url ? h`<a class="row" href="${S.url}" target="_blank" rel="noopener"><span>구글 시트 열기</span><b></b>${ic("sheet")}</a>` : ""}
        <button type="button" class="row" data-a="pull"><span>시트에서 새로 읽기</span><b class="nil">${S.demo ? "" : S.at ? `마지막 ${new Date(S.at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}` : ""}</b>${ic("redo")}</button>
        ${S.demo ? "" : h`<button type="button" class="row" data-a="lock"><span>이 기기 잠그기<small>담아 둔 기록을 지우고, 다시 열 때 비밀번호를 묻습니다</small></span><b></b>${ic("lock")}</button>`}</div>`)}
      <p class="note">${`식판일기 ${VERSION}`}${S.demo ? "" : `, 서버 ${S.server || "-"}`}. 기록 ${num(S.keys.length)}일, ${firstDay().replace(/-/g, ".")}부터.${mix.length ? ` 옛 판이 섞인 파일이 있습니다: ${mix.join(", ")}. 새로고침해 주세요.` : ""}</p>
      </div></div>`);
    const step = { 최소: 5, 권장: 5, 수면: .5, 공복시간: 1, 근육1: .5, 근육2: .5, 근육3: .5 };
    const on = {
      theme: b => { pref.set("theme", b.dataset.v); applyTheme(); paint(p); },
      pull: async b => { b.disabled = true; try { const n = S.demo ? false : await refresh(); toast(n ? "새로 바뀐 것을 가져왔습니다" : "시트와 같습니다"); } catch (e){ toast(e.message, { bad: true }); } paint(p); },
      lock: async () => { if (await confirmSheet({ title: "이 기기 잠그기", body: h`<p>${S.queue.length ? `아직 시트에 저장하지 못한 것 ${S.queue.length}건이 함께 지워집니다. 먼저 저장하는 편이 좋습니다.` : "이 기기에 담아 둔 기록을 지웁니다. 시트의 기록은 그대로입니다."}</p>`, ok: "잠그기", bad: S.queue.length > 0 })) logout(); },
      endDemo: () => { pref.set("demo", null); location.hash = "#/"; location.reload(); },
      flush: () => { _tries = 0; flush().then(() => paint(p)); },
      again: b => { const q = S.queue[+b.dataset.v]; delete q.err; saveQueue(); flush().then(() => paint(p)); },
      dropq: b => { const q = S.queue.splice(+b.dataset.v, 1)[0]; patchDay(q.d, q.was); build(); saveQueue(); savePack(); syncMark(); paint(p); },
    };
    /* 목표는 빠르게 여러 번 누르는 일이 많아, 손을 뗀 뒤에 한 번만 적는다 */
    SETS.forEach(([k]) => { on["goal-" + k] = b => {
      const v = clamp(round(T[k] + b.dataset.v * (step[k] || 1), 2), 0, k.startsWith("주") ? 7 : 400);
      T[k] = v; const out = $("b", b.parentNode); out.textContent = out.textContent.replace(/^[\d.]+/, f1(v));
      clearTimeout(_goal[k]); _goal[k] = setTimeout(() => saveSet(k, v).then(() => toast("목표를 저장했습니다")).catch(e => { build(); paint(p); toast("목표를 저장하지 못했습니다. " + e.message, { bad: true }); }), 900);
    }; });
    acts(el, on);
    if (p.args[0] === "goal" && !p.st.once){ p.st.once = true; setTimeout(() => { const x = $("#goal", el); if (x) window.scrollTo(0, x.getBoundingClientRect().top + scrollY - 90); }, 0); }
  },
});
const _goal = {};
