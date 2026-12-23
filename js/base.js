/* =====================================================================
   base.js - 맨 먼저 읽는 파일
   버전, 작은 도구, 날짜, 한글 찾기. 화면과 상관없는 순수 함수만 둔다.
   검증 스크립트가 Node 에서도 불러 쓴다
   ===================================================================== */
const VERSION = "1.0.0";
const SERVER_WANT = "1.0";            // 이 판이 바라는 Code.gs 버전. 서버를 고쳤을 때만 올린다
const FILEV = { base: "1.0.0" };      // 파일마다 첫 줄에 자기 판을 적는다. 설정 화면이 옛 파일이 섞였는지 살핀다
const CONFIG = Object.assign({ APPS_SCRIPT_URL: "", OWNER: "" }, (typeof window !== "undefined" && window.DIET_CONFIG) || {});

/* ---------- 글자 ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* h`<b>${값}</b>` 는 값을 저절로 이스케이프한다. 이미 만든 조각(Raw)과 배열은 그대로 잇는다 */
class Raw { constructor(s){ this.s = s; } toString(){ return this.s; } }
const raw = s => new Raw(String(s));
function hval(x){
  if (x == null || x === false || x === true) return "";
  if (x instanceof Raw) return x.s;
  if (Array.isArray(x)) return x.map(hval).join("");
  return esc(x);
}
function h(st, ...v){
  let o = st[0];
  for (let i = 0; i < v.length; i++) o += hval(v[i]) + st[i + 1];
  return new Raw(o);
}
const pad = n => String(n).padStart(2, "0");
const num = n => Number(n || 0).toLocaleString("ko-KR");
const uniq = a => [...new Set(a)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sum = a => a.reduce((x, y) => x + y, 0);
const avg = a => a.length ? sum(a) / a.length : null;
const round = (n, k = 0) => { const p = 10 ** k; return Math.round((n + Number.EPSILON) * p) / p; };
/* 1.0 은 1 로, 2.5 는 2.5 로 */
const f1 = n => n == null ? "-" : String(round(n, 1));
const f0 = n => n == null ? "-" : String(round(n));
const fx = n => n == null ? "-" : round(n, 1).toFixed(1);          // 표에서 소수점 자리를 맞출 때
const toNum = v => { const s = String(v ?? "").replace(/,/g, "").replace(/%$/, "").trim(); if (s === "") return null; const n = Number(s); return isFinite(n) ? n : null; };
/* 받침에 맞는 조사. josa("운동","이","가") */
const jo = (w, a, b) => { const c = String(w).slice(-1).charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? a : b; };
const josa = (w, a, b) => w + jo(w, a, b);

/* ---------- 날짜 ----------
   toISOString 은 세계표준시라 아침 9시 전에는 어제 날짜가 나온다. 늘 이 기기의 날짜를 쓴다 */
const WD = ["일", "월", "화", "수", "목", "금", "토"];
const WEEK = ["월", "화", "수", "목", "금", "토", "일"];
const ymdOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
let _today = null;                    // 검증할 때 오늘을 붙들어 둔다
const today = () => _today || ymdOf(new Date());
const toDate = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d || 1); };
const isYmd = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && ymdOf(toDate(s)) === s;
const dayDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymdOf(d); };
const wdOf = s => WD[toDate(s).getDay()];
const wdIx = s => (toDate(s).getDay() + 6) % 7;                   // 월요일이 0
const monday = s => addDays(s, -wdIx(s));
const ymOf = s => String(s).slice(0, 7);
const ymAdd = (ym, n) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const ymEnd = ym => { const [y, m] = ym.split("-").map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; };
const ymName = ym => `${ym.slice(0, 4)}년 ${+ym.slice(5, 7)}월`;
const md = s => `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일`;
const mdw = s => `${md(s)} ${wdOf(s)}요일`;
const ymdw = s => `${s.slice(0, 4)}년 ${mdw(s)}`;
function range(a, b){ const o = []; for (let d = a; d <= b; d = addDays(d, 1)) o.push(d); return o; }
function ago(s){
  const n = dayDiff(s, today());
  if (n === 0) return "오늘"; if (n === 1) return "어제"; if (n === 2) return "그저께"; if (n === -1) return "내일";
  if (n < 0) return `${-n}일 뒤`;
  if (n < 60) return `${n}일 전`;
  if (n < 730) return `${Math.floor(n / 30.4)}달 전`;
  return `${Math.floor(n / 365)}년 전`;
}
/* 23.5 와 "23:30" 을 모두 시간으로 읽는다. 24시를 넘긴 25 는 새벽 1시다 */
function toHour(v){
  const s = String(v ?? "").trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (m) return +m[1] + +m[2] / 60;
  return toNum(s);
}
const hourText = n => { if (n == null) return ""; const t = Math.round((((n % 24) + 24) % 24) * 60) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };

/* ---------- 한글 찾기 ----------
   글자를 자모로 풀어 견준다. 그래서 조합 중인 '고다' 로도 '고단백' 이, 'ㄱㄷㅂ' 으로도 '고단백' 이 잡힌다 */
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
const JONG = ["", "ㄱ", "ㄲ", "ㄱㅅ", "ㄴ", "ㄴㅈ", "ㄴㅎ", "ㄷ", "ㄹ", "ㄹㄱ", "ㄹㅁ", "ㄹㅂ", "ㄹㅅ", "ㄹㅌ", "ㄹㅍ", "ㄹㅎ", "ㅁ", "ㅂ", "ㅂㅅ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const jamo = s => { let o = ""; for (const c of String(s || "").toLowerCase()){ const n = c.charCodeAt(0) - 0xAC00; if (n >= 0 && n < 11172) o += CHO[Math.floor(n / 588)] + JUNG[Math.floor(n % 588 / 28)] + JONG[n % 28]; else if (c !== " ") o += c; } return o; };
const cho = s => [...String(s || "").replace(/\s/g, "")].map(c => { const n = c.charCodeAt(0) - 0xAC00; return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)] : c; }).join("");
const isCho = q => /^[ㄱ-ㅎ]+$/.test(String(q).replace(/\s/g, ""));
/* 찾는 말이 앞에서 맞으면 0, 중간에서 맞으면 1, 안 맞으면 -1 */
function hit(q, name){
  q = String(q || "").replace(/\s/g, "");
  if (!q) return -1;
  const i = isCho(q) ? cho(name).indexOf(q) : jamo(name).indexOf(jamo(q));
  return i < 0 ? -1 : i === 0 ? 0 : 1;
}
