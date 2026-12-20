import "./style.css";
import { beanSVG } from "./bean.js";
import { estimateLocal } from "./menu.js";
import { analyzeWithAI, shrinkImage } from "./ai.js";

/* ---------- 저장 ---------- */
const KEY = "todays-coffee-v1";
const DEFAULTS = {
  settings: {
    sleep: "23:30",
    notify: false,
    banFrom: "15:00",
    banTo: "23:30",
    limitMode: "adult", // adult | pregnant | custom
    customLimit: 200,
    apiKey: "",
  },
  records: [], // {id, ts, name, size, mg, kcal, banned, source, thumb}
  periodStart: null, // 경고 10일 주기의 시작일 (YYYY-MM-DD)
  notifiedOn: null,
};
let state = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) return { ...DEFAULTS, ...s, settings: { ...DEFAULTS.settings, ...s.settings } };
  } catch {}
  return structuredClone(DEFAULTS);
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // 저장 공간이 꽉 차면 오래된 사진부터 지워요.
    state.records.forEach((r, i) => i < state.records.length - 20 && delete r.thumb);
    localStorage.setItem(KEY, JSON.stringify(state));
  }
}

/* ---------- 날짜/시간 ---------- */
const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const fromMin = (m) => `${pad(Math.floor(((m + 1440) % 1440) / 60))}:${pad((m + 1440) % 60)}`;
const parseDay = (k) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (k, n) => {
  const d = parseDay(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
const diffDays = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);

function isBanned(date) {
  const t = date.getHours() * 60 + date.getMinutes();
  const f = toMin(state.settings.banFrom);
  const e = toMin(state.settings.banTo);
  if (f === e) return false;
  return f < e ? t >= f && t < e : t >= f || t < e;
}

/* ---------- 계산 ---------- */
const WARN_MAX = 5;
const PERIOD = 10;
function rollPeriod() {
  const today = dayKey();
  if (!state.periodStart) state.periodStart = today;
  while (diffDays(state.periodStart, today) >= PERIOD) state.periodStart = addDays(state.periodStart, PERIOD);
}
function limit() {
  const s = state.settings;
  if (s.limitMode === "pregnant") return 300;
  if (s.limitMode === "custom") return Math.max(0, Number(s.customLimit) || 0);
  return 400;
}
const todays = () => state.records.filter((r) => dayKey(new Date(r.ts)) === dayKey());
function warnings() {
  rollPeriod();
  const start = parseDay(state.periodStart).getTime();
  return Math.min(WARN_MAX, state.records.filter((r) => r.banned && r.ts >= start).length);
}
const daysToReset = () => PERIOD - diffDays(state.periodStart, dayKey());
const totals = () =>
  todays().reduce((a, r) => ({ mg: a.mg + r.mg, kcal: a.kcal + r.kcal }), { mg: 0, kcal: 0 });

/* ---------- 공통 ---------- */
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
let toastTimer;
function toast(msg, warn = false) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.toggle("warn", warn);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}
const cupIcon = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#5B3A26" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/></svg>`;
const gearIcon = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#5B3A26" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>`;
const camIcon = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#8B5A3C" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`;
const moonIcon = `<svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>`;

/* ---------- 메인 화면 ---------- */
const form = { name: "", size: "M", photo: null, result: null, loading: false, seq: 0 };

function renderMain() {
  app.innerHTML = `<div class="wrap">
    <div class="top"><h1>오늘의 커피</h1><button class="icon-btn" id="go-set" aria-label="설정">${gearIcon}</button></div>
    <div class="card" id="char"></div>
    <div class="total" id="total"></div>
    <div class="card add">
      <h2>커피 추가하기</h2>
      <div class="add-row">
        <div class="photo" id="photo"></div>
        <div class="fields">
          <label for="name">메뉴 이름</label>
          <input id="name" class="text-in" placeholder="예: 아이스 아메리카노" autocomplete="off" enterkeyhint="done" />
          <div class="sizes" id="sizes">${["XS", "S", "M", "L"].map((s) => `<button data-s="${s}">${s}</button>`).join("")}</div>
        </div>
      </div>
      <div id="ana"></div>
      <div class="btns"><button class="btn cancel" id="cancel">취소</button><button class="btn primary" id="add">+ 추가하기</button></div>
    </div>
    <h2 class="sec-title">오늘의 기록</h2>
    <div id="list"></div>
  </div>`;
  document.getElementById("go-set").onclick = () => (location.hash = "#settings");
  const name = document.getElementById("name");
  name.value = form.name;
  name.oninput = () => {
    form.name = name.value;
    scheduleAnalyze();
  };
  document.getElementById("sizes").onclick = (e) => {
    const s = e.target.closest("button")?.dataset.s;
    if (!s) return;
    form.size = s;
    renderSizes();
    scheduleAnalyze(0);
  };
  document.getElementById("cancel").onclick = resetForm;
  document.getElementById("add").onclick = addRecord;
  document.getElementById("list").onclick = (e) => {
    const id = e.target.closest("[data-del]")?.dataset.del;
    if (id) removeRecord(id);
  };
  renderSizes();
  renderPhoto();
  renderAna();
  renderStats();
}

function renderStats() {
  const w = warnings();
  const ok = w < WARN_MAX;
  const left = daysToReset();
  document.getElementById("char").innerHTML = `<div class="char ${ok ? "" : "sad"}">
    <div class="avatar">${beanSVG(ok, 104)}</div>
    <div>
      <h2>${ok ? (w >= 3 ? "콩이가 조금 지쳤어요" : "콩이는 쌩쌩해요") : "콩이가 시들었어요"}</h2>
      <p>${ok ? (w >= 3 ? "금지 시간엔 커피를 쉬어 주세요." : "오늘도 적당히, 맛있게 마셔요!") : "금지 시간을 잘 지키면 다시 살아나요."}</p>
      <div class="dots">${Array.from({ length: WARN_MAX }, (_, i) => `<i class="dot ${i < w ? "on" : ""}"></i>`).join("")}<span>경고 ${w}/${WARN_MAX}</span></div>
      <div class="small">${left}일 뒤 경고 초기화 (10일마다)</div>
    </div></div>`;

  const { mg, kcal } = totals();
  const lim = limit();
  const pct = lim ? Math.min(100, (mg / lim) * 100) : 100;
  const rem = lim - mg;
  let msg;
  if (rem > 0) {
    const cups = Math.floor(rem / 150);
    msg = `오늘은 ${rem}mg 더 마실 수 있어요 · ${cups >= 1 ? `아메리카노 M ${cups}잔 정도` : "커피 대신 디카페인 어때요?"}`;
  } else if (rem === 0) msg = "오늘 적당량을 딱 채웠어요. 이제 물을 마셔요!";
  else msg = `적당량보다 ${-rem}mg 더 마셨어요. 오늘은 여기까지, 물 한 잔 어때요?`;
  document.getElementById("total").innerHTML = `
    <div class="lbl">오늘 마신 카페인</div>
    <div class="row"><div class="big">${mg}<small>mg</small></div><div class="lim">/ ${lim}mg</div></div>
    <div class="bar ${rem < 0 ? "over" : ""}"><i style="width:${pct}%"></i></div>
    <div class="kcal"><span>오늘 칼로리</span><b>${kcal}<small>kcal</small></b></div>
    <div class="msg">${msg}</div>`;

  const list = todays().sort((a, b) => a.ts - b.ts);
  document.getElementById("list").innerHTML = list.length
    ? list
        .map((r, i) => {
          const d = new Date(r.ts);
          return `<div class="rec">
          <div class="ic ${r.banned ? "ban" : i % 2 ? "b" : ""}">${r.thumb ? `<img src="${r.thumb}" alt="" />` : cupIcon}</div>
          <div class="info"><div class="name">${esc(r.name)}</div>
            <div class="meta">${hm(d)} · ${r.size} · ${r.kcal}kcal${r.banned ? ` · <span class="ban">금지 시간</span>` : ""}</div></div>
          <div class="mg ${r.banned ? "ban" : ""}">${r.mg}mg</div>
          <button class="del" data-del="${r.id}" aria-label="기록 취소">✕</button>
        </div>`;
        })
        .join("")
    : `<div class="emptylist">아직 오늘 마신 커피가 없어요 ☕</div>`;
}

function renderSizes() {
  document.querySelectorAll("#sizes button").forEach((b) => b.classList.toggle("on", b.dataset.s === form.size));
}

function renderPhoto() {
  const el = document.getElementById("photo");
  el.innerHTML = form.photo
    ? `<img src="${form.photo}" alt="커피 사진" /><button class="x" id="rm-photo" aria-label="사진 빼기">✕</button>`
    : `<div>${camIcon}<div>사진 찍기</div></div><input type="file" accept="image/*" capture="environment" id="file" aria-label="커피 사진" />`;
  const file = document.getElementById("file");
  if (file)
    file.onchange = async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        form.photo = await shrinkImage(f);
      } catch {
        toast("사진을 열지 못했어요");
        return;
      }
      renderPhoto();
      scheduleAnalyze(0);
    };
  const rm = document.getElementById("rm-photo");
  if (rm)
    rm.onclick = () => {
      form.photo = null;
      renderPhoto();
      scheduleAnalyze(0);
    };
}

function renderAna() {
  const el = document.getElementById("ana");
  const r = form.result;
  const add = document.getElementById("add");
  if (add) add.disabled = !r;
  if (!r) {
    el.innerHTML = `<div class="ana empty ${form.loading ? "loading" : ""}"><div class="head"><span class="spark">✦</span>${
      form.loading ? "AI가 분석하고 있어요" : "사진을 찍거나 메뉴 이름을 쓰면 카페인을 알려드려요"
    }</div></div>`;
    return;
  }
  const label = r.source === "ai" ? "AI 분석" : "예상";
  el.innerHTML = `<div class="ana ${form.loading ? "loading" : ""}">
    <div class="head"><span class="spark">✦</span>${label}: ${esc(r.menu_name)} ${form.size}${form.loading ? " · AI 확인 중" : ""}</div>
    <div class="vals"><div class="mg">카페인<b>${r.caffeine_mg}mg</b></div><div>칼로리<b>${r.calories_kcal}kcal</b></div></div>
    ${r.note ? `<div class="note">${esc(r.note)}</div>` : ""}
  </div>`;
}

let anaTimer;
function scheduleAnalyze(delay = 900) {
  clearTimeout(anaTimer);
  const seq = ++form.seq;
  if (!form.name.trim() && !form.photo) {
    form.result = null;
    form.loading = false;
    renderAna();
    return;
  }
  // 내장 메뉴표로 바로 보여주고, AI 키가 있으면 AI 결과로 바꿔요.
  if (form.name.trim()) form.result = estimateLocal(form.name, form.size);
  const key = state.settings.apiKey.trim();
  form.loading = !!key;
  if (!key && !form.name.trim()) {
    form.result = null;
    renderAna();
    document.querySelector("#ana .head").lastChild.textContent = "메뉴 이름도 써 주세요 (AI 키가 없으면 사진만으로는 분석할 수 없어요)";
    return;
  }
  renderAna();
  if (!key) return;
  anaTimer = setTimeout(async () => {
    try {
      const r = await analyzeWithAI({ apiKey: key, name: form.name.trim(), size: form.size, imageDataUrl: form.photo });
      if (seq !== form.seq) return;
      form.result = r;
    } catch (e) {
      if (seq !== form.seq) return;
      console.warn(e);
      const bad = e?.status === 401;
      toast(bad ? "AI 키가 맞지 않아요. 설정에서 확인해 주세요" : "AI 분석에 실패해서 메뉴표로 추정했어요");
      if (!form.result && form.name.trim()) form.result = estimateLocal(form.name, form.size);
    }
    form.loading = false;
    renderAna();
  }, delay);
}

function resetForm() {
  clearTimeout(anaTimer);
  Object.assign(form, { name: "", size: "M", photo: null, result: null, loading: false, seq: form.seq + 1 });
  document.getElementById("name").value = "";
  renderSizes();
  renderPhoto();
  renderAna();
}

async function makeThumb(dataUrl) {
  if (!dataUrl) return null;
  const res = await fetch(dataUrl);
  return shrinkImage(await res.blob(), 120);
}

async function addRecord() {
  const r = form.result;
  if (!r) return;
  const now = new Date();
  const banned = isBanned(now);
  const before = warnings();
  state.records.push({
    id: Math.random().toString(36).slice(2, 10),
    ts: now.getTime(),
    name: form.name.trim() || r.menu_name,
    size: form.size,
    mg: r.caffeine_mg,
    kcal: r.calories_kcal,
    banned,
    source: r.source,
    thumb: await makeThumb(form.photo).catch(() => null),
  });
  // 오래된 기록은 60일까지만 보관
  const cutoff = Date.now() - 60 * 86400000;
  state.records = state.records.filter((x) => x.ts >= cutoff);
  save();
  resetForm();
  renderStats();
  const w = warnings();
  if (banned) {
    toast(
      w >= WARN_MAX && before < WARN_MAX
        ? "경고 5개! 콩이가 시들었어요 🥀"
        : `금지 시간이에요! 경고가 1개 쌓였어요 (${w}/${WARN_MAX})`,
      true
    );
  } else {
    const { mg } = totals();
    toast(mg > limit() ? "적당량을 넘었어요. 오늘은 여기까지!" : "기록했어요 ☕");
  }
}

function removeRecord(id) {
  state.records = state.records.filter((r) => r.id !== id);
  save();
  renderStats();
  toast("기록을 취소했어요");
}

/* ---------- 설정 화면 ---------- */
// 휴대폰 언어와 상관없이 24시간 형식으로 보여주고, 누르면 휴대폰 시간 선택기가 열려요.
const timeBox = (id, v) => `<label class="time-in"><span>${v}</span><input type="time" id="${id}" value="${v}" /></label>`;
function notifText() {
  const remind = fromMin(toMin(state.settings.sleep) - 60);
  return {
    title: `곧 잘 시간이에요, ${remind}`,
    body: `오늘 카페인은 총 ${totals().mg}mg 마셨어요. 미지근한 물 한 잔, 5분 스트레칭, 휴대폰은 내려놓기 어때요?`,
  };
}

function renderSettings() {
  const s = state.settings;
  const n = notifText();
  rollPeriod();
  const next = parseDay(addDays(state.periodStart, PERIOD));
  const opt = (mode, title, sub, val) => `<button class="opt ${s.limitMode === mode ? "on" : ""}" data-mode="${mode}">
      <div><b>${title}</b>${sub ? `<span class="s">${sub}</span>` : ""}</div>${val}</button>`;
  app.innerHTML = `<div class="wrap set">
    <div class="set-top"><button class="icon-btn" id="back" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5B3A26" stroke-width="2.6" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button><h1>설정</h1></div>

    <div class="card"><h2>잠자기 알림</h2>
      <div class="line"><div><div class="t">예상 수면 시간</div><div class="s">자기 1시간 전에 알려드려요</div></div>
        ${timeBox("sleep", s.sleep)}</div>
      <div class="line"><div class="t">알림 받기</div><button class="toggle ${s.notify ? "on" : ""}" id="notify" aria-label="알림 받기"></button></div>
      <div class="preview-lbl">알림 미리보기</div>
      <div class="noti"><div class="moon">${moonIcon}</div><div><b>${n.title}</b><p>${n.body}</p></div></div>
    </div>

    <div class="card"><h2>커피 금지 시간</h2>
      <div class="ban-row">${timeBox("banFrom", s.banFrom)} 부터
        ${timeBox("banTo", s.banTo)} 까지</div>
      <div class="alert">이 시간에 커피를 추가하면 경고가 1개 쌓여요.<br/>경고 5개면 커피콩 콩이가 시들어요.</div>
    </div>

    <div class="card"><h2>하루 적당량</h2>
      ${opt("adult", "기본 (성인)", "처음엔 이걸로 시작해요", `<span class="v">400mg</span>`)}
      ${opt("pregnant", "임산부", "", `<span class="v">300mg</span>`)}
      ${opt("custom", "기타", "카페인에 예민하거나 청소년이면", s.limitMode === "custom" ? `<span class="v"><input type="number" inputmode="numeric" id="custom" value="${s.customLimit}" min="0" step="10" />mg</span>` : `<span class="s" style="font-size:15px">직접 입력</span>`)}
      <div class="small">식약처 권고 기준이에요</div>
    </div>

    <div class="card"><h2>AI 분석</h2>
      <div class="s" style="font-size:13px;color:var(--sub);line-height:1.5">Claude API 키를 넣으면 사진과 메뉴 이름으로 AI가 카페인을 분석해요. 키가 없으면 내장 메뉴표로 추정해요. 키는 이 휴대폰에만 저장돼요.</div>
      <input class="text-in key-in" id="apikey" type="password" placeholder="sk-ant-..." value="${esc(s.apiKey)}" autocomplete="off" style="margin-top:10px" />
    </div>

    <div class="card reset"><div>${beanSVG(true, 84)}</div>
      <div><h2>경고 초기화</h2><p>경고는 10일마다 0개로 돌아가요. 다음 초기화: ${next.getMonth() + 1}월 ${next.getDate()}일</p></div>
    </div>
  </div>`;

  document.getElementById("back").onclick = () => (location.hash = "");
  const bind = (id, key) => {
    const el = document.getElementById(id);
    el.onchange = () => {
      if (!el.value) return;
      s[key] = el.value;
      save();
      renderSettings();
    };
  };
  bind("sleep", "sleep");
  bind("banFrom", "banFrom");
  bind("banTo", "banTo");
  document.getElementById("notify").onclick = async () => {
    if (!s.notify && "Notification" in window && Notification.permission === "default") {
      await Notification.requestPermission().catch(() => {});
    }
    s.notify = !s.notify;
    save();
    renderSettings();
    if (s.notify) toast(`매일 ${fromMin(toMin(s.sleep) - 60)}에 알려드릴게요`);
  };
  document.querySelectorAll(".opt").forEach((b) => {
    b.onclick = (e) => {
      if (e.target.id === "custom") return;
      s.limitMode = b.dataset.mode;
      save();
      renderSettings();
      if (s.limitMode === "custom") document.getElementById("custom")?.focus();
    };
  });
  const custom = document.getElementById("custom");
  if (custom)
    custom.oninput = () => {
      s.customLimit = Math.max(0, Math.round(Number(custom.value) || 0));
      save();
    };
  const key = document.getElementById("apikey");
  key.onchange = () => {
    s.apiKey = key.value.trim();
    save();
    toast(s.apiKey ? "AI 키를 저장했어요" : "AI 키를 지웠어요");
  };
}

/* ---------- 잠자기 알림 (앱이 열려 있을 때) ---------- */
function checkSleepReminder() {
  const s = state.settings;
  if (!s.notify) return;
  const now = new Date();
  const at = toMin(s.sleep) - 60;
  const t = now.getHours() * 60 + now.getMinutes();
  const today = dayKey(now);
  if (state.notifiedOn === today) return;
  // 알림 시각부터 수면 시각 사이에 앱이 열려 있으면 한 번 알려요.
  const inWindow = ((t - at + 1440) % 1440) < 60;
  if (!inWindow) return;
  state.notifiedOn = today;
  save();
  const n = notifText();
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(n.title, { body: n.body });
    } catch {}
  }
  toast(`🌙 ${n.title}`);
}

/* ---------- 시작 ---------- */
function route() {
  if (location.hash === "#settings") renderSettings();
  else renderMain();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    if (location.hash !== "#settings") renderStats();
    checkSleepReminder();
  }
});
setInterval(checkSleepReminder, 30000);
rollPeriod();
save();
route();
checkSleepReminder();
