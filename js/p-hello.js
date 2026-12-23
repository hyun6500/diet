FILEV["p-hello"] = "1.0.0";
/* =====================================================================
   p-hello.js - 첫 화면. 서버 주소, 비밀번호, 둘러보기
   ===================================================================== */
function hello(){
  const el = $("#hello"), url = serverUrl(), fixed = !!CONFIG.APPS_SCRIPT_URL;
  document.body.classList.add("out"); el.hidden = false;
  const demo = meal => ({ r: Object.fromEntries(SLOT.map((s, i) => [s, meal[i]])), ms: meal.map((m, i) => ({ level: ["good", "c1", "plain", "good", ""][i] || "none" })) });
  put(el, h`<div class="hello"><span class="mark">${mini(demo(["a", "a", "a", "a", ""]))}</span><h1>식판일기</h1>
    <p class="say">${CONFIG.OWNER ? CONFIG.OWNER + "의 " : ""}끼니, 운동, 몸의 변화를 식판 한 장에 하루씩 적습니다. 기록은 내 구글 시트에만 남습니다.</p>
    ${url ? h`<form class="form" id="pwf"><label class="f"><span>비밀번호</span><input type="password" name="pw" autocomplete="current-password" required></label><p class="err" role="alert"></p>
        <div class="btns col"><button class="btn main">들어가기</button></div></form>${fixed ? "" : h`<button type="button" class="lk" data-a="url">서버 주소 바꾸기</button>`}`
    : h`<form class="form" id="urlf"><label class="f"><span>서버 주소</span><input type="url" name="u" placeholder="https://script.google.com/macros/s/.../exec" required autocomplete="off"></label>
        <p class="note">식단일기 시트에 server/Code.gs 를 붙이고 웹 앱으로 배포하면 나오는 주소입니다. 이 기기에만 저장됩니다.</p><p class="err" role="alert"></p>
        <div class="btns col"><button class="btn main">연결하기</button></div></form>`}
    <div class="btns col"><button type="button" class="btn" data-a="demo">가상 기록으로 둘러보기</button></div></div>`);
  acts(el, {
    url: () => { pref.set("url", null); hello(); },
    demo: () => { pref.set("demo", 1); location.hash = "#/"; location.reload(); },
  });
  const f = $("#urlf", el);
  if (f) f.onsubmit = async e => {
    e.preventDefault();
    const u = f.u.value.trim(), b = $(".btn.main", f), err = $(".err", f);
    if (!okUrl(u)){ err.textContent = /\/dev$/.test(u) ? "/dev 로 끝나는 시험 주소입니다. [배포 > 배포 관리] 에서 /exec 로 끝나는 주소를 복사해 주세요" : "https://script.google.com/macros/s/ 로 시작하고 /exec 로 끝나는 주소를 넣어 주세요"; return; }
    b.disabled = true; b.textContent = "확인하는 중"; err.textContent = ""; pref.set("url", u);
    try { const d = await call({ a: "ping" }); if (!d.pw) throw new Error("서버는 연결됐습니다. 시트를 새로고침하고 [식판일기 > 비밀번호 정하기] 를 먼저 눌러 주세요"); hello(); }
    catch (x){ err.textContent = x.message; pref.set("url", null); b.disabled = false; b.textContent = "연결하기"; }
  };
  const w = $("#pwf", el);
  if (w) pwForm(w, async () => { put($(".say", el), "시트에서 기록을 가져오고 있습니다"); await refresh(); el.hidden = true; document.body.classList.remove("out"); startApp(); });
}
