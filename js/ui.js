FILEV.ui = "1.0.0";
/* =====================================================================
   ui.js - 여러 화면이 함께 쓰는 부품
   아이콘, 식판, 단백질 젓가락, 알림, 확인 창, 비밀번호 창
   ===================================================================== */
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const put = (el, x) => { el.innerHTML = x instanceof Raw ? x.s : hval(x); return el; };
/* 화면 하나의 누르기를 한 곳에서 받는다. <button data-a="이름"> 이면 acts.이름(버튼, 이벤트) */
function acts(el, map){
  el.onclick = e => {
    const b = e.target.closest("[data-a]");
    if (!b || !el.contains(b) || !map[b.dataset.a]) return;
    if (b.tagName === "A") e.preventDefault();
    map[b.dataset.a](b, e);
  };
}

/* ---------- 아이콘: 24 격자, 선 ---------- */
const ICON = {
  day: '<rect x="2.5" y="4.5" width="19" height="15" rx="3.2"/><path d="M6 8.3h2M11 8.3h2M16 8.3h2"/><rect x="5.6" y="11.8" width="6" height="4.7" rx="1.2"/><circle cx="16.4" cy="14.2" r="2.4"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  trend: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V7M16 16v-6"/>',
  find: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m20 20-4.3-4.3"/>',
  set: '<path d="M4 7.5h9M18 7.5h2M4 16.5h2M11 16.5h9"/><circle cx="15.5" cy="7.5" r="2.3"/><circle cx="8.5" cy="16.5" r="2.3"/>',
  body: '<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M8 11.5a4 4 0 0 1 8 0zM12 11.5l1.6-2.4"/>',
  book: '<path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v12.5H7.5A2.5 2.5 0 0 1 5 17zM5 17a2.5 2.5 0 0 1 2.5-2.5H19M9 8.5h6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', down: '<path d="m6 9.5 6 6 6-6"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  sheet: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9.5h16M4 14.7h16M10 4v16"/>', lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="1.8"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  text: '<path d="M5 6h14M5 11h14M5 16h9"/>', redo: '<path d="M20 5v5h-5M19.5 10A8 8 0 1 0 20 14"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', dn: '<path d="M12 5v14M6 13l6 6 6-6"/>', warn: '<path d="M12 4 2.8 19.5h18.4zM12 10v4.5M12 17v.4"/>',
};
const ic = (n, c) => raw(`<svg class="ic${c ? " " + c : ""}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ""}</svg>`);

/* ---------- 머리글과 공통 조각 ---------- */
function head(o){
  return h`<header class="hd">${o.back ? h`<button class="ib" data-goback aria-label="뒤로">${ic("back")}</button>` : ""}
    <h1>${o.title || ""}</h1><div class="hd-r">${o.right || ""}${o.plain ? "" : h`<a class="ib only-s" href="#/set" aria-label="설정">${ic("set")}</a>`}</div></header>`;
}
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-goback]")) goBack(); });
const sec = (title, body, more) => body ? h`<section class="sec"><div class="sec-h"><h2>${title}</h2>${more || ""}</div>${body}</section>` : "";
const empty = (t, d, b) => h`<div class="empty"><p>${t}</p>${d ? h`<span>${d}</span>` : ""}${b || ""}</div>`;
const seg = (items, on, name, label) => h`<div class="seg" role="tablist" aria-label="${label || ""}">${items.map(([v, t, x]) => h`<button type="button" role="tab" aria-selected="${String(v) === String(on)}" class="${String(v) === String(on) ? "on" : ""}" data-a="${name}" data-v="${v}" data-k="${name}-${v}">${t}${x || ""}</button>`)}</div>`;
/* 고르는 목록. 글자 너비만큼만 자리를 차지하게 하고 진짜 select 는 그 위에 투명하게 겹친다 */
const choose = (items, on, id, label) => h`<label class="sel"><span>${(items.find(x => String(x[0]) === String(on)) || items[0])[1]}</span><select id="${id}" aria-label="${label}">${items.map(([k, t]) => h`<option value="${k}" ${raw(String(k) === String(on) ? "selected" : "")}>${t}</option>`)}</select>${ic("down")}</label>`;

/* ---------- 식판 ----------
   위 작은 칸에 아침, 간식, 야식. 아래 큰 칸에 점심과 저녁. 칸 색은 시트와 같은 규칙이다 */
const LV = { good: "건강식이나 채소가 있음", plain: "보통", c1: "주의 음식 한 가지", c2: "주의 음식 두 가지 이상", zero: "물이나 차만", none: "안 먹음" };
const cautions = m => CAUTION.filter(t => m.tags.includes(t));
function tray(x, o = {}){
  return h`<div class="tray ${o.cls || ""}">${SLOT.map((s, i) => {
    const m = x.ms[i], t = x.r[s] || "", c = cautions(m), skip = t && isBlank(t);
    return h`<button type="button" class="well w${i} ${t ? m.level : "yet"} ${skip ? "skip" : ""}" data-a="meal" data-i="${i}" data-k="well${i}" aria-label="${s}, ${!t ? "아직 안 적음" : skip ? "안 먹음" : t + (ate(m) ? `, 단백질 ${f0(m.p)}그램, ${LV[m.level]}` : "")}">
      <b>${s}</b>${!t ? ic("plus", "add") : skip ? h`<span class="no">안 먹음</span>` : h`<span class="menu">${tokens(t).join(", ") || t}</span>`}
      ${ate(m) ? h`<span class="foot"><small>${c.map(tagName).join(", ")}</small><em>${f0(m.p)}<i>g</i></em></span>` : ""}</button>`;
  })}</div>`;
}
/* 달력에 놓는 작은 식판 */
const MINI = [[2, 2, 9, 7], [2, 11, 15, 11], [13, 2, 8, 7], [19, 11, 11, 11], [23, 2, 7, 7]];
const mini = x => raw(`<svg class="mini" viewBox="0 0 32 24" aria-hidden="true"><rect class="pan" x=".4" y=".4" width="31.2" height="23.2" rx="4"/>${SLOT.map((s, i) => { const [a, b, w, k] = MINI[i], t = x && x.r[s]; return `<rect class="${!t ? "yet" : x.ms[i].level}" x="${a}" y="${b}" width="${w}" height="${k}" rx="${i === 3 ? 5 : 1.8}"/>`; }).join("")}</svg>`);
const legend = () => h`<p class="legend">${[["good", "건강식, 채소"], ["plain", "보통"], ["c1", "주의 1종"], ["c2", "주의 2종 이상"]].map(([k, t]) => h`<span><i class="${k}"></i>${t}</span>`)}</p>`;

/* ---------- 단백질 젓가락 ----------
   식판 아래 젓가락 한 벌이 찬 만큼 물든다. 눈금은 최소와 권장 */
let _cid = 0;
function sticks(p){
  const max = Math.max(150, Math.ceil(((p || 0) + 10) / 10) * 10, T.권장 + 20), id = "st" + ++_cid, w = clamp((p || 0) / max * 360, 0, 360), at = v => v / max * 100;
  const one = '<path d="M1 3.2 C1 1.8 2.6 1 4 1 L357 5.2 a1.4 1.4 0 0 1 0 2.8 L4 10.4 C2.6 10.4 1 9.4 1 8z"/><path d="M1 16 C1 14.6 2.6 13.8 4 13.8 L357 12.4 a1.4 1.4 0 0 1 0 2.8 L4 23.2 C2.6 23.2 1 22.2 1 20.8z"/>';
  return h`<div class="sticks" role="img" aria-label="단백질 ${f0(p || 0)}그램, 최소 ${T.최소}그램, 권장 ${T.권장}그램">
    ${raw(`<svg viewBox="0 0 360 24" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="${id}"><rect width="${w}" height="24"/></clipPath></defs><g class="bare">${one}</g><g class="full" clip-path="url(#${id})">${one}</g></svg>`)}
    ${[[T.최소, "최소"], [T.권장, "권장"]].map(([v, t]) => h`<span class="tick ${(p || 0) >= v ? "in" : ""}" style="left:${at(v)}%">${t} ${v}</span>`)}</div>`;
}
/* 앞으로 얼마나 남았는지 */
const left = p => { const n = round(p); return p >= T.권장 ? `권장 ${T.권장}g을 채웠습니다` : p >= T.최소 ? `최소는 채웠고, 권장까지 ${T.권장 - n}g 남았습니다` : `최소까지 ${T.최소 - n}g, 권장까지 ${T.권장 - n}g 남았습니다`; };

/* ---------- 알림 ---------- */
function toast(msg, o = {}){
  const box = $("#toasts"), t = document.createElement("div");
  t.className = "toast" + (o.bad ? " bad" : "");
  put(t, h`<span>${msg}</span>${o.act ? h`<button type="button">${o.act}</button>` : ""}`);
  const off = () => { t.classList.add("out"); setTimeout(() => t.remove(), 200); };
  if (o.act) $("button", t).onclick = () => { off(); o.fn(); };
  while (box.children.length) box.firstChild.remove();
  box.appendChild(t);
  setTimeout(off, o.ms || (o.act ? 6000 : o.bad ? 6500 : 2800));
}

/* ---------- 확인 창과 비밀번호 창 ---------- */
function confirmSheet(o){
  return new Promise(async ok => {
    const s = await sheet({ title: o.title, cls: "small", onClose: v => ok(!!v), body: h`<div class="say">${o.body || ""}</div>
      <div class="btns"><button type="button" class="btn ${o.bad ? "bad" : "main"}" data-ok>${o.ok || "계속"}</button><button type="button" class="btn" data-close>${o.no || "그만두기"}</button></div>` });
    $("[data-ok]", s.el).onclick = () => s.close(true);
    $("[data-ok]", s.el).focus();
  });
}
/* 저장하지 않은 것이 있는 창을 닫을 때 */
async function askLeave(s, save){
  const v = await new Promise(async ok => {
    const c = await sheet({ title: "저장하지 않은 내용이 있습니다", cls: "small", onClose: ok, body: h`<div class="btns col"><button type="button" class="btn main" data-v="save">저장하고 닫기</button><button type="button" class="btn" data-v="drop">저장하지 않고 닫기</button><button type="button" class="btn ghost" data-close>계속 고치기</button></div>` });
    $$("[data-v]", c.el).forEach(b => b.onclick = () => c.close(b.dataset.v));
    $("[data-v]", c.el).focus();
  });
  if (v === "save") save(); else if (v === "drop") s.close();
}
let _pw = null;
function askPassword(why){
  return _pw || (_pw = new Promise(async ok => {
    const s = await sheet({ title: "비밀번호", cls: "small", onClose: v => ok(!!v), body: h`<form class="form"><p class="say">${why || "비밀번호를 넣어 주세요"}. 적어 둔 것은 이 기기에 남아 있고, 들어오면 이어서 저장합니다.</p>
      <label class="f"><span>비밀번호</span><input type="password" name="pw" autocomplete="current-password" required></label><p class="err" role="alert"></p>
      <div class="btns"><button class="btn main">들어가기</button><button type="button" class="btn" data-close>나중에</button></div></form>` });
    pwForm($("form", s.el), () => s.close(true));
  }).finally(() => { _pw = null; }));
}
function pwForm(f, done){
  const b = $(".btn.main", f), t = b.textContent;
  setTimeout(() => f.pw && f.pw.focus(), 60);
  f.onsubmit = async e => {
    e.preventDefault();
    b.disabled = true; b.textContent = "확인하는 중"; $(".err", f).textContent = "";
    try { await login(f.pw.value); await done(); }
    catch (x){ $(".err", f).textContent = x.message; f.pw.select(); }
    b.disabled = false; b.textContent = t;
  };
}

/* 옆으로 밀어 넘기기. 화면 가장자리에서 시작한 것은 휴대폰의 뒤로가기라 건드리지 않는다 */
function swipe(el, fn){
  let a = null;
  el.addEventListener("touchstart", e => { const t = e.touches[0]; a = e.touches.length === 1 && t.clientX > 28 && t.clientX < innerWidth - 28 ? [t.clientX, t.clientY] : null; }, { passive: true });
  el.addEventListener("touchend", e => { if (!a) return; const t = e.changedTouches[0], x = t.clientX - a[0], y = t.clientY - a[1]; a = null; if (Math.abs(x) > 60 && Math.abs(y) < 42) fn(x < 0 ? 1 : -1); }, { passive: true });
}
/* 값이 바뀔 때 단추 하나의 상태만 뒤집는다 */
const stepper = (o) => h`<span class="stepper"><button type="button" class="ib" data-a="${o.a}" data-v="-1" aria-label="${o.label} 줄이기" ${raw(o.min != null && o.v <= o.min ? "disabled" : "")}>${ic("minus")}</button><b>${o.text}</b><button type="button" class="ib" data-a="${o.a}" data-v="1" aria-label="${o.label} 늘리기">${ic("plus")}</button></span>`;
