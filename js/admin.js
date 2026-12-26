import * as data from "./admin-data.js?v=2";

const $ = s => document.querySelector(s);
const fmt = n => n.toLocaleString("en-US");
const esc = s => String(s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const CUR = window.STORE_CONFIG.currency;
const products = new Map(window.PRODUCTS.map(p => [p.id, p]));
const STATUS = { new: "جديد", preparing: "قيد التجهيز", shipping: "بالتوصيل", done: "تم التسليم", cancelled: "ملغي" };
const NEXT = { new: ["preparing", "تأكيد وتجهيز"], preparing: ["shipping", "طلع للتوصيل"], shipping: ["done", "تم التسليم"] };
const PAGE = 200;

let orders = [], tab = "new", q = "", max = PAGE, stop = null, known = null, sound = false, audio = null;

const show = id => ["boot", "login", "reset", "gate", "app"].forEach(k => { $("#" + k).hidden = k !== id; });
const say = (sel, text, ok) => { const el = $(sel); el.textContent = text; el.hidden = !text; el.classList.toggle("msg--ok", !!ok); };

/* ===== الدخول ===== */
const ERR = {
  "auth/invalid-credential": "الإيميل أو كلمة السر غلط",
  "auth/invalid-email": "الإيميل مو صحيح",
  "auth/missing-password": "اكتب كلمة السر",
  "auth/email-already-in-use": "هذا الإيميل عنده حساب، سجل دخول أو اختار نسيت كلمة السر",
  "auth/weak-password": "كلمة السر لازم 8 أحرف أو أكثر",
  "auth/password-does-not-meet-requirements": "كلمة السر ضعيفة، اختار وحدة أقوى",
  "auth/too-many-requests": "محاولات هواية، انتظر شوية وحاول مرة ثانية",
  "auth/invalid-action-code": "الرابط منتهي أو مستخدم من قبل، اطلب رسالة جديدة",
  "auth/expired-action-code": "الرابط منتهي، اطلب رسالة جديدة",
  "auth/network-request-failed": "ماكو اتصال بالإنترنت"
};
const errText = e => ERR[e.code] || "صار خطأ، حاول مرة ثانية";
let signupMode = false;

$("#modeBtn").onclick = () => {
  signupMode = !signupMode;
  $("#loginTitle").textContent = signupMode ? "حساب جديد" : "دخول لوحة الطلبات";
  $("#loginBtn").textContent = signupMode ? "إنشاء الحساب" : "دخول";
  $("#modeBtn").textContent = signupMode ? "عندي حساب" : "أول مرة؟ سوّي حساب";
  $("#password").autocomplete = signupMode ? "new-password" : "current-password";
  $("#forgotBtn").hidden = signupMode;
  say("#loginMsg", "");
};
$("#loginForm").onsubmit = async e => {
  e.preventDefault();
  const email = $("#email").value.trim(), pass = $("#password").value;
  if (!email || !pass) return say("#loginMsg", "اكتب الإيميل وكلمة السر");
  if (signupMode && pass.length < 8) return say("#loginMsg", ERR["auth/weak-password"]);
  $("#loginBtn").disabled = true; say("#loginMsg", "");
  try { await (signupMode ? data.signup : data.login)(email, pass); $("#password").value = ""; }
  catch (x) { say("#loginMsg", errText(x)); }
  finally { $("#loginBtn").disabled = false; }
};
$("#forgotBtn").onclick = async () => {
  const email = $("#email").value.trim();
  if (!email) return say("#loginMsg", "اكتب الإيميل أول");
  try { await data.forgot(email); say("#loginMsg", "إذا الإيميل مسجل، راح توصلك رسالة لتغيير كلمة السر", true); }
  catch (x) { say("#loginMsg", errText(x)); }
};
document.querySelectorAll("[data-logout]").forEach(b => b.onclick = () => data.logout());

async function enter(user) {
  let a;
  try { a = await data.access(); }
  catch { a = "error"; }
  if (a === "admin") { show("app"); return listen(); }
  const T = {
    unverified: ["أكد إيميلك", `دزينا رسالة تأكيد إلى ${user.email}. افتح الرابط اللي بيها وارجع هنا. إذا ما لكيتها شوف الـ Spam.`],
    denied: ["هذا الحساب ما عنده صلاحية", `الإيميل ${user.email} مو مضاف كمدير.`],
    error: ["تعذر الاتصال", "تأكد من الإنترنت وحاول مرة ثانية."]
  }[a];
  $("#gateTitle").textContent = T[0]; $("#gateText").textContent = T[1];
  $("#gateResend").hidden = a !== "unverified";
  show("gate");
}
let current = null;

/* ===== روابط الإيميل (تأكيد الحساب وتغيير كلمة السر) تفتح هنا ===== */
async function emailLink(link) {
  const mode = link.get("mode"), code = link.get("oobCode");
  if (!code) return;
  if (mode === "verifyEmail") {
    try { await data.confirmEmail(code); say("#loginMsg", "تأكد إيميلك، سجل دخول هسه", true); say("#gateMsg", ""); if (current) await enter(current); }
    catch (x) { say("#loginMsg", errText(x)); say("#gateMsg", errText(x)); }
  }
  if (mode === "resetPassword") {
    show("reset");
    await new Promise(done => {
      $("#resetForm").onsubmit = async e => {
        e.preventDefault();
        const p = $("#newPass").value;
        if (p.length < 8) return say("#resetMsg", ERR["auth/weak-password"]);
        $("#resetBtn").disabled = true;
        try { await data.resetPassword(code, p); say("#loginMsg", "تغيرت كلمة السر، سجل دخول هسه", true); done(); }
        catch (x) { say("#resetMsg", errText(x)); $("#resetBtn").disabled = false; }
      };
      $("#resetBack").onclick = done;
    });
  }
}
$("#gateCheck").onclick = async () => { $("#gateCheck").disabled = true; await enter(current); $("#gateCheck").disabled = false; };
$("#gateResend").onclick = async () => {
  try { await data.resend(); say("#gateMsg", "انرسلت الرسالة", true); } catch (x) { say("#gateMsg", errText(x)); }
};
// رابط ملصوق من الإيميل، حتى لو Gmail لافّه برابط google.com/url
function parseLink(s) {
  for (let i = 0; i < 3 && !/[?&]oobCode=/.test(s); i++) { try { s = decodeURIComponent(s); } catch { break; } }
  const pick = k => (s.match(new RegExp("[?&]" + k + "=([\\w-]+)")) || [])[1] || "";
  return new URLSearchParams({ mode: pick("mode"), oobCode: pick("oobCode") });
}
document.querySelectorAll("[data-paste]").forEach(i => i.oninput = async () => {
  if (!i.value.trim()) return;
  const link = parseLink(i.value), where = current ? "#gateMsg" : "#loginMsg";
  if (!link.get("oobCode")) return say(where, "هذا مو رابط التأكيد، انسخ الرابط كامل من الرسالة");
  i.value = ""; say(where, "جاري التأكيد...", true);
  await emailLink(link);
  if (!$("#reset").hidden) show(current ? "gate" : "login");
});

const startLink = new URLSearchParams(location.search);
if (startLink.get("oobCode")) history.replaceState(null, "", location.pathname);
emailLink(startLink).then(() => data.watchUser(u => {
  current = u;
  if (u) return enter(u);
  if (stop) stop();
  stop = null; known = null; orders = []; $("#orders").innerHTML = ""; $("#stats").innerHTML = ""; document.title = "لوحة الطلبات | بوتيك حناين";
  show("login");
}));

/* ===== الطلبات ===== */
function listen() {
  if (stop) stop();
  stop = data.watchOrders(max, list => {
    say("#appMsg", "");
    const fresh = known ? list.filter(o => o.status === "new" && !known.has(o.id) && Date.now() - o.createdAt < 864e5) : [];
    known = new Set([...(known || []), ...list.map(o => o.id)]);
    orders = list;
    render();
    if (fresh.length) alertNew(fresh);
  }, () => say("#appMsg", "انقطع الاتصال بالطلبات، حدّث الصفحة"));
}
$("#more").onclick = () => { max += PAGE; listen(); };

function parseItems(o) {
  return o.items.split(",").map(s => {
    const [id, n, price] = s.split(":").map(Number);
    return { p: products.get(id), id, n, price };
  });
}
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const sum = l => l.reduce((s, o) => s + realTotal(o), 0);
const realTotal = o => parseItems(o).reduce((s, x) => s + x.n * x.price, 0);

function when(d) {
  const time = d.toLocaleTimeString("ar-IQ-u-nu-latn", { hour: "numeric", minute: "2-digit" });
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (sameDay(d, new Date())) return "اليوم " + time;
  if (sameDay(d, y)) return "البارحة " + time;
  return d.toLocaleDateString("en-GB") + " " + time;
}

function orderHtml(o) {
  const items = parseItems(o), wa = "964" + o.phone.slice(1);
  const odd = items.some(x => !x.p || x.p.p !== x.price);
  const msg = `هلا ${o.name}، وياچ بوتيك حناين بخصوص طلبچ رقم ${o.id} بمبلغ ${fmt(realTotal(o))} ${CUR}.`;
  const next = NEXT[o.status];
  return `<article class="order order--${o.status}" data-id="${esc(o.id)}">
    <header class="order__head">
      <div><h2>${esc(o.name)}</h2><span class="order__meta"><bdi>${esc(o.id)}</bdi> · ${when(o.createdAt)}</span></div>
      <label class="order__status"><span class="sr">حالة الطلب</span><select data-status>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${v}</option>`).join("")}</select></label>
    </header>
    <p class="order__addr"><a href="tel:${esc(o.phone)}" dir="ltr">${esc(o.phone)}</a><br>${esc(o.province)}، ${esc(o.address)}</p>
    ${o.note ? `<p class="order__note">ملاحظة الزبون: ${esc(o.note)}</p>` : ""}
    <ul class="items">${items.map(x => `<li>
      ${x.p && x.p.img ? `<img src="images/products/p${x.id}.webp?v=2" alt="" loading="lazy" width="46" height="46">` : `<span class="noimg"></span>`}
      <span class="items__name">${x.p ? esc(x.p.n) : "منتج محذوف #" + x.id}</span><span class="items__n">× ${x.n}</span><span class="num">${fmt(x.n * x.price)}</span></li>`).join("")}</ul>
    <p class="order__total"><span>المجموع</span><span><span class="num">${fmt(realTotal(o))}</span> ${CUR}</span></p>
    ${odd ? `<p class="order__warn">الأسعار بالطلب تختلف عن أسعار الموقع هسه، تأكد قبل التجهيز.</p>` : ""}
    <label class="order__mynote">ملاحظتك<input data-note maxlength="500" value="${esc(o.adminNote || "")}" placeholder="للإدارة بس، الزبون ما يشوفها"></label>
    <footer class="order__foot">
      ${next ? `<button class="btn btn--ink" data-next="${next[0]}">${next[1]}</button>` : ""}
      <a class="btn" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">واتساب</a>
      ${o.status === "cancelled" ? `<button class="btn btn--danger" data-del>حذف نهائي</button>` : ""}
    </footer>
  </article>`;
}

function render() {
  const now = new Date(), live = orders.filter(o => o.status !== "cancelled");
  const today = live.filter(o => sameDay(o.createdAt, now));
  const month = live.filter(o => o.createdAt.getMonth() === now.getMonth() && o.createdAt.getFullYear() === now.getFullYear());
  const count = k => orders.filter(o => o.status === k).length;
  $("#stats").innerHTML = [["طلبات جديدة", count("new"), ""], ["طلبات اليوم", today.length, ""], ["مبلغ طلبات اليوم", fmt(sum(today)), CUR], ["مبلغ طلبات الشهر", fmt(sum(month)), CUR]]
    .map(([k, v, u]) => `<div><dt>${k}</dt><dd><span class="num">${v}</span> <small>${u}</small></dd></div>`).join("");
  $("#tabs").innerHTML = [...Object.entries(STATUS), ["all", "الكل"]]
    .map(([k, v]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${v} <small>${k === "all" ? orders.length : count(k)}</small></button>`).join("");
  document.title = (count("new") ? `(${count("new")}) ` : "") + "لوحة الطلبات | بوتيك حناين";

  // لا تعيد الرسم والمدير دا يكتب ملاحظة
  if (document.activeElement?.matches("[data-note]")) return;
  const words = q.trim().toLowerCase();
  const list = orders.filter(o => words
    ? [o.id, o.name, o.phone, o.province, o.address].join(" ").toLowerCase().includes(words)
    : tab === "all" || o.status === tab);
  $("#orders").innerHTML = list.map(orderHtml).join("") ||
    `<p class="none">${words ? "ماكو طلب يطابق البحث" : tab === "new" ? "ماكو طلبات جديدة. أول ما يوصل طلب يطلع هنا مباشرة." : "ماكو طلبات بهالقسم"}</p>`;
  $("#more").hidden = orders.length < max;
}

async function run(p) { try { await p; say("#appMsg", ""); } catch { say("#appMsg", "ما انحفظ التغيير، حاول مرة ثانية"); render(); } }
$("#tabs").onclick = e => { const b = e.target.closest("[data-tab]"); if (b) { tab = b.dataset.tab; q = $("#search").value = ""; render(); } };
$("#search").oninput = e => { q = e.target.value; render(); };
const idOf = el => el.closest("[data-id]").dataset.id;
$("#orders").addEventListener("click", e => {
  const n = e.target.closest("[data-next]"), d = e.target.closest("[data-del]");
  if (n) { n.disabled = true; run(data.setStatus(idOf(n), n.dataset.next)); }
  if (d && confirm(`حذف الطلب ${idOf(d)} نهائياً؟ ما يرجع بعد الحذف.`)) run(data.removeOrder(idOf(d)));
});
$("#orders").addEventListener("change", e => {
  if (e.target.matches("[data-status]")) run(data.setStatus(idOf(e.target), e.target.value));
  if (e.target.matches("[data-note]")) run(data.setNote(idOf(e.target), e.target.value.trim()));
});
$("#orders").addEventListener("focusout", e => { if (e.target.matches("[data-note]")) setTimeout(render, 300); });
$("#orders").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-note]")) e.target.blur(); });

/* ===== التنبيه ===== */
function beep() {
  if (!audio) return;
  [0, .22].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), s = audio.currentTime + t;
    o.frequency.value = i ? 1175 : 880; o.connect(g).connect(audio.destination);
    g.gain.setValueAtTime(.3, s); g.gain.exponentialRampToValueAtTime(.001, s + .4);
    o.start(s); o.stop(s + .4);
  });
}
function alertNew(list) {
  if (!sound) return;
  beep();
  if (window.Notification?.permission === "granted") {
    const o = list[0];
    try { new Notification(list.length > 1 ? `${list.length} طلبات جديدة` : `طلب جديد من ${o.name}`, { body: `${fmt(realTotal(o))} ${CUR} · ${o.province}`, icon: "images/brand/icon-180.png" }); } catch {}
  }
}
$("#soundBtn").onclick = async () => {
  sound = !sound;
  if (sound) {
    audio ||= new AudioContext(); await audio.resume(); beep();
    if (window.Notification?.permission === "default") Notification.requestPermission();
  }
  $("#soundBtn").textContent = sound ? "صوت التنبيه مفعّل" : "تفعيل صوت التنبيه";
  $("#soundBtn").setAttribute("aria-pressed", sound);
};
