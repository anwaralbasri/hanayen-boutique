(() => {
  "use strict";
  const CFG = window.STORE_CONFIG || {};
  const ALL = (window.PRODUCTS || []);
  const CUR = CFG.currency || "د.ع";
  const PAGE = 24;

  const CATS = [
    { id: "perfume", name: "العطور" },
    { id: "bakhoor", name: "البخور ومعطرات الجو" },
    { id: "musk",    name: "المسك" },
    { id: "sets",    name: "بكجات وهدايا" },
    { id: "makeup",  name: "المكياج" },
    { id: "skin",    name: "العناية بالبشرة" },
    { id: "hair",    name: "العناية بالشعر" },
    { id: "body",    name: "العناية بالجسم" },
    { id: "acc",     name: "اكسسوارات وعبايات" }
  ];
  const catName = Object.fromEntries(CATS.map(c => [c.id, c.name]));
  const byId = new Map(ALL.map(p => [p.id, p]));

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const fmt = n => n.toLocaleString("en-US");
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const img = p => p.img ? `images/products/p${p.id}.webp?v=2` : placeholder(p.c);
  function placeholder(c) {
    return "data:image/svg+xml;utf8," + encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><rect width='200' height='200' fill='#F7F0E1'/><circle cx='100' cy='100' r='46' fill='none' stroke='#C98A8F' stroke-width='5' stroke-dasharray='0 13' stroke-linecap='round'/><text x='100' y='112' font-family='serif' font-size='34' text-anchor='middle' fill='#111'>HB</text></svg>`).replace(/'/g, "%27");
  }

  /* ===== State ===== */
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  let cart = store.get("hanayen_cart", {});
  let favs = new Set(store.get("hanayen_favs", []));
  const state = { cat: "all", brand: "all", q: "", sort: "default", price: "all", stock: false, shown: PAGE };

  /* منتج "ask": ما إله سعر محدد، الزبونة تسأل عنه بالواتساب */
  const askUrl = p => `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(`هلا ${CFG.name || "بوتيك حناين"}\nأريد أسأل عن سعر وتوفر: ${p.n} (رقم ${p.id})`)}`;
  const askBtn = p => `<a class="add-btn" href="${esc(askUrl(p))}" target="_blank" rel="noopener" aria-label="اسألي عن السعر بالواتساب"><svg viewBox="0 0 24 24"><path d="M4 20l1.4-4.2A8 8 0 1 1 8.5 18.7z"/></svg></a>`;
  const priceHtml = p => p.ask ? `<span class="price price--ask">السعر عند الطلب</span>` : `<span class="price">${fmt(p.p)} <small>${CUR}</small></span>`;

  /* ===== Card ===== */
  function card(p) {
    const out = !p.ask && p.q <= 0;
    return `<article class="card" data-id="${p.id}">
      <div class="card__media" data-open="${p.id}">
        <img src="${img(p)}" alt="${esc(p.n)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${placeholder(p.c)}'">
        ${out ? `<span class="card__tag card__tag--out">نفذت الكمية</span>` : (!p.ask && p.q <= 2 ? `<span class="card__tag">آخر ${p.q} قطع</span>` : "")}
      </div>
      <button class="card__fav ${favs.has(p.id) ? "on" : ""}" data-fav="${p.id}" aria-label="مفضلة">
        <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.3 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.7 0 5.9 3.8 4.5 7.2C19.5 16.4 12 21 12 21z"/></svg>
      </button>
      <div class="card__body">
        <span class="card__cat">${p.b && p.b !== "ماركات أخرى" ? esc(p.b) : (catName[p.c] || "")}</span>
        <h3 class="card__name" data-open="${p.id}">${esc(p.n)}</h3>
        <div class="card__foot">
          ${priceHtml(p)}
          ${p.ask ? askBtn(p) : `<button class="add-btn" data-add="${p.id}" ${out ? "disabled" : ""} aria-label="أضف للسلة">
            <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
          </button>`}
        </div>
      </div>
    </article>`;
  }

  /* ===== Filtering ===== */
  const norm = s => s.toLowerCase()
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
  ALL.forEach(p => p._s = norm(p.n + " " + (catName[p.c] || "") + " " + (p.b || "")));

  const BRANDED = ["perfume", "sets"]; // الأقسام اللي بيها فلتر الشركات
  const rank = p => p.q > 0 ? 0 : p.ask ? 1 : 2; // المتوفر، بعدين السعر عند الطلب، بعدين النافذ

  function filtered() {
    let list = ALL;
    if (state.cat === "fav") list = list.filter(p => favs.has(p.id));
    else if (state.cat !== "all") list = list.filter(p => p.c === state.cat);
    if (BRANDED.includes(state.cat) && state.brand !== "all") list = list.filter(p => p.b === state.brand);
    if (state.q) {
      const words = norm(state.q).split(" ");
      list = list.filter(p => words.every(w => p._s.includes(w)));
    }
    if (state.price !== "all") {
      const [a, b] = state.price.split("-").map(Number);
      list = list.filter(p => !p.ask && p.p >= a && p.p < b);
    }
    if (state.stock) list = list.filter(p => p.q > 0);
    list = [...list];
    if (state.sort === "price-asc") list.sort((a, b) => (a.ask || 0) - (b.ask || 0) || a.p - b.p);
    else if (state.sort === "price-desc") list.sort((a, b) => b.p - a.p);
    else if (state.sort === "name") list.sort((a, b) => a.n.localeCompare(b.n, "ar"));
    else list.sort((a, b) => rank(a) - rank(b) || (b.img ? 1 : 0) - (a.img ? 1 : 0));
    return list;
  }

  function render() {
    const list = filtered();
    $("#grid").innerHTML = list.slice(0, state.shown).map(card).join("");
    $("#resultCount").textContent = `${fmt(list.length)} منتج`;
    $("#loadMore").hidden = state.shown >= list.length;
    $("#empty").hidden = list.length > 0;
    $("#shopTitle").textContent = state.cat === "all" ? "كل المنتجات" : state.cat === "fav" ? "المفضلة" : catName[state.cat];
    $$(".chip[data-cat]").forEach(c => c.classList.toggle("active", c.dataset.cat === state.cat));
    $("#brands").hidden = !BRANDED.includes(state.cat);
    if (BRANDED.includes(state.cat)) renderBrands();
    $$(".chip[data-brand]").forEach(c => c.classList.toggle("active", c.dataset.brand === state.brand));
    if (BRANDED.includes(state.cat) && state.brand !== "all") $("#shopTitle").textContent = (state.cat === "sets" ? "بكجات " : "عطور ") + state.brand;
  }

  function renderChips() {
    const counts = ALL.reduce((m, p) => (m[p.c] = (m[p.c] || 0) + 1, m), {});
    $("#chips").innerHTML = `<button class="chip" data-cat="all">الكل <small>${fmt(ALL.length)}</small></button>` +
      CATS.map(c => `<button class="chip" data-cat="${c.id}">${c.name} <small>${counts[c.id] || 0}</small></button>`).join("");
  }

  let brandsFor = "";
  function renderBrands() {
    if (brandsFor === state.cat) return;
    brandsFor = state.cat;
    const bc = ALL.filter(p => p.c === state.cat).reduce((m, p) => (p.b && (m[p.b] = (m[p.b] || 0) + 1), m), {});
    const OTHER = "ماركات أخرى";
    const names = Object.keys(bc).filter(b => b !== OTHER).sort((a, b) => bc[b] - bc[a] || a.localeCompare(b, "ar"));
    if (bc[OTHER]) names.push(OTHER);
    $("#brands").innerHTML = `<span class="brands__label">الشركة</span><button class="chip chip--sm" data-brand="all">كل الشركات</button>` +
      names.map(b => `<button class="chip chip--sm" data-brand="${esc(b)}">${esc(b)} <small>${bc[b]}</small></button>`).join("");
  }

  function renderCats() {
    const counts = ALL.reduce((m, p) => (m[p.c] = (m[p.c] || 0) + 1, m), {});
    $("#cats").innerHTML = CATS.map((c, i) => {
      const cover = ALL.filter(p => p.c === c.id && p.img).sort((a, b) => b.p - a.p)[0];
      return `<div class="cat reveal" data-cat="${c.id}" style="transition-delay:${i * 60}ms">
        <div class="cat__media"><img src="${cover ? img(cover) : placeholder(c.id)}" alt="${c.name}" loading="lazy"></div>
        <div class="cat__info"><div><h3>${c.name}</h3><span>${counts[c.id] || 0} منتج</span></div>
        <span class="cat__arrow"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></span></div>
      </div>`;
    }).join("");
    $("#footerCats").innerHTML = CATS.map(c => `<li><a href="#shop" data-cat="${c.id}">${c.name}</a></li>`).join("");
  }

  function renderFeatured() {
    const picks = ALL.filter(p => p.img && p.q > 0 && (p.c === "perfume" || p.c === "sets"))
      .sort((a, b) => b.p - a.p).slice(0, 14);
    $("#featured").innerHTML = picks.map(card).join("");
    const hero = picks.filter(p => !/CHANEL EDP/i.test(p.n)).slice(0, 2);
    $("#heroCards").innerHTML = hero.map(p => `<div class="hcard" data-open="${p.id}">
      <img src="${img(p)}" alt="${esc(p.n)}"><b>${esc(p.n)}</b><small>${fmt(p.p)} ${CUR}</small></div>`).join("");
  }

  function heroStats() {
    $("#heroCount").textContent = fmt(ALL.length);
    $$("[data-count]").forEach(el => {
      const target = ALL.filter(p => p.c === el.dataset.count).length;
      let n = 0; const step = Math.max(1, Math.ceil(target / 40));
      const t = setInterval(() => { n = Math.min(target, n + step); el.textContent = n; if (n >= target) clearInterval(t); }, 30);
    });
  }

  /* ===== Modal ===== */
  function openProduct(id) {
    const p = byId.get(+id); if (!p) return;
    let qty = 1;
    const out = !p.ask && p.q <= 0;
    $("#modalBody").innerHTML = `<div class="pd">
      <div class="pd__media"><img src="${img(p)}" alt="${esc(p.n)}" onerror="this.onerror=null;this.src='${placeholder(p.c)}'"></div>
      <div class="pd__info">
        <span class="eyebrow">${catName[p.c]}${p.b && p.b !== "ماركات أخرى" ? " · " + esc(p.b) : ""}</span>
        <h3>${esc(p.n)}</h3>
        ${p.ask ? `<div class="pd__price pd__price--ask">السعر عند الطلب</div>
        <p class="pd__stock">راسلينا بالواتساب ونخبرچ بالسعر والتوفر.</p>` : `<div class="pd__price">${fmt(p.p)} <small>${CUR}</small></div>
        <p class="pd__stock ${out ? "out" : ""}">الحالة: <b>${out ? "نفذت الكمية" : "متوفر"}</b></p>`}
        ${out || p.ask ? "" : `<div class="qty"><button data-q="+">+</button><span id="pdQty">1</span><button data-q="-">−</button></div>`}
        <div class="pd__actions">
          ${p.ask ? `<a class="btn btn--ink" href="${esc(askUrl(p))}" target="_blank" rel="noopener">اسألي عن السعر</a>` : `<button class="btn btn--ink" id="pdAdd" ${out ? "disabled" : ""}>ضيفي للسلة</button>`}
          <button class="btn btn--ghost" id="pdFav">${favs.has(p.id) ? "♥ بالمفضلة" : "♡ للمفضلة"}</button>
        </div>
      </div></div>`;
    $$("[data-q]", $("#modalBody")).forEach(b => b.onclick = () => {
      qty = Math.max(1, Math.min(p.q, qty + (b.dataset.q === "+" ? 1 : -1)));
      $("#pdQty").textContent = qty;
    });
    if (!p.ask) $("#pdAdd").onclick = () => { addToCart(p.id, qty); closeModal(); };
    $("#pdFav").onclick = e => { toggleFav(p.id); e.target.textContent = favs.has(p.id) ? "♥ بالمفضلة" : "♡ للمفضلة"; };
    $("#modal").classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function closeModal() { $("#modal").classList.remove("open"); document.body.style.overflow = ""; }

  /* ===== Cart & Favs ===== */
  function saveCart() { store.set("hanayen_cart", cart); updateBadges(); }
  function addToCart(id, n = 1) {
    const p = byId.get(+id); if (!p || p.q <= 0) return;
    cart[id] = Math.min(p.q, (cart[id] || 0) + n);
    saveCart(); toast("انضاف للسلة");
    bump("#cartCount");
    if ($("#drawer").classList.contains("open")) renderDrawer();
  }
  function toggleFav(id) {
    id = +id;
    favs.has(id) ? favs.delete(id) : favs.add(id);
    store.set("hanayen_favs", [...favs]);
    $$(`[data-fav="${id}"]`).forEach(b => b.classList.toggle("on", favs.has(id)));
    updateBadges(); bump("#favCount");
    if (state.cat === "fav") render();
    if ($("#drawer").classList.contains("open") && drawerMode === "fav") renderDrawer();
  }
  function updateBadges() {
    const c = Object.values(cart).reduce((a, b) => a + b, 0);
    $("#cartCount").textContent = c; $("#cartCount").classList.toggle("show", c > 0);
    $("#favCount").textContent = favs.size; $("#favCount").classList.toggle("show", favs.size > 0);
  }
  function bump(sel) { const el = $(sel); el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

  let drawerMode = "cart";
  function openDrawer(mode) { drawerMode = mode; renderDrawer(); $("#drawer").classList.add("open"); document.body.style.overflow = "hidden"; }
  function closeDrawer() { $("#drawer").classList.remove("open"); document.body.style.overflow = ""; }

  function renderDrawer() {
    const list = $("#drawerList"), foot = $("#drawerFoot");
    if (drawerMode === "checkout") return renderCheckout();
    if (drawerMode === "fav") {
      $("#drawerTitle").textContent = "المفضلة";
      const items = [...favs].map(id => byId.get(id)).filter(Boolean);
      list.innerHTML = items.length ? items.map(p => `<div class="ditem">
        <img src="${img(p)}" alt="" onerror="this.onerror=null;this.src='${placeholder(p.c)}'">
        <div><b>${esc(p.n)}</b><small>${p.ask ? "السعر عند الطلب" : `${fmt(p.p)} ${CUR}`}</small></div>
        <div style="display:grid;gap:.4rem;justify-items:end">
          ${p.ask ? askBtn(p) : `<button class="add-btn" data-add="${p.id}" ${p.q <= 0 ? "disabled" : ""}><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>`}
          <button class="ditem__rm" data-fav="${p.id}">إزالة</button>
        </div></div>`).join("") : `<p class="drawer__empty">بعدچ ما ضفتي شي للمفضلة</p>`;
      foot.innerHTML = "";
      return;
    }
    $("#drawerTitle").textContent = "سلة التسوق";
    const items = Object.entries(cart).map(([id, n]) => ({ p: byId.get(+id), n })).filter(x => x.p);
    if (!items.length) {
      list.innerHTML = `<p class="drawer__empty">السلة فارغة</p>`;
      foot.innerHTML = `<a href="#shop" class="btn btn--ghost btn--block" data-dclose>تسوّقي الآن</a>`;
      return;
    }
    list.innerHTML = items.map(({ p, n }) => `<div class="ditem">
      <img src="${img(p)}" alt="" onerror="this.onerror=null;this.src='${placeholder(p.c)}'">
      <div><b>${esc(p.n)}</b><small>${fmt(p.p * n)} ${CUR}</small></div>
      <div style="display:grid;gap:.4rem;justify-items:end">
        <div class="qty"><button data-cq="+" data-id="${p.id}">+</button><span>${n}</span><button data-cq="-" data-id="${p.id}">−</button></div>
        <button class="ditem__rm" data-rm="${p.id}">حذف</button>
      </div></div>`).join("");
    const total = items.reduce((s, { p, n }) => s + p.p * n, 0);
    foot.innerHTML = `<div class="total"><span>المجموع</span><span>${fmt(total)} ${CUR}</span></div>
      <button class="btn btn--ink btn--block" id="checkout">إتمام الطلب</button>`;
    $("#checkout").onclick = () => openDrawer("checkout");
  }

  /* ===== Checkout ===== */
  const PROVINCES = ["بغداد", "البصرة", "نينوى", "أربيل", "السليمانية", "دهوك", "كركوك", "الأنبار", "بابل", "كربلاء", "النجف", "القادسية", "المثنى", "ذي قار", "ميسان", "واسط", "ديالى", "صلاح الدين", "حلبجة"];
  const cartItems = () => Object.entries(cart).map(([id, n]) => ({ p: byId.get(+id), n })).filter(x => x.p);
  const latinDigits = s => s.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
  function cleanPhone(s) {
    const d = latinDigits(s).replace(/\D/g, "").replace(/^(00)?964/, "");
    return d.startsWith("0") ? d : "0" + d;
  }
  function newOrderId() {
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    return "HB-" + [...crypto.getRandomValues(new Uint8Array(8))].map(b => abc[b % 32]).join("");
  }
  function waOrderUrl(items, total, o) {
    const lines = items.map(({ p, n }, i) => `${i + 1}. ${p.n} × ${n} = ${fmt(p.p * n)} ${CUR}`);
    const who = o ? `\n\nالاسم: ${o.name}\nالموبايل: ${o.phone}\nالعنوان: ${o.province} - ${o.address}${o.note ? "\nملاحظة: " + o.note : ""}` : "";
    const msg = `هلا ${CFG.name || "بوتيك حناين"}\nأريد أطلب${o && o.id ? ` (رقم الطلب ${o.id})` : ""}:\n\n${lines.join("\n")}\n\nالمجموع: ${fmt(total)} ${CUR}${who}`;
    return `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(msg)}`;
  }

  // يحفظ الطلب بقاعدة البيانات حتى يطلع بلوحة التحكم
  let attempt = null; // نفس رقم الطلب إذا انعادت المحاولة، حتى ما يتكرر الطلب
  async function saveOrder(order) {
    const key = JSON.stringify(order);
    if (!attempt || attempt.key !== key) attempt = { key, id: newOrderId(), unsure: false };
    const { projectId, apiKey } = CFG.firebase;
    const root = `projects/${projectId}/databases/(default)/documents`;
    const fields = Object.fromEntries(Object.entries({ ...order, status: "new" })
      .map(([k, v]) => [k, typeof v === "number" ? { integerValue: String(v) } : { stringValue: v }]));
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
    let res;
    try {
      res = await fetch(`https://firestore.googleapis.com/v1/${root}:commit?key=${apiKey}`, {
        method: "POST", keepalive: true, signal: ctl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ writes: [{
          update: { name: `${root}/orders/${attempt.id}`, fields },
          updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
          currentDocument: { exists: false }
        }] })
      });
    } catch (e) { attempt.unsure = true; throw e; }
    finally { clearTimeout(timer); }
    // إذا المحاولة السابقة انقطعت بعد ما وصلت، السيرفر يرفض التكرار، يعني الطلب محفوظ
    if (!res.ok && !(attempt.unsure && (res.status === 409 || res.status === 403))) throw new Error("save " + res.status);
    const id = attempt.id; attempt = null; return id;
  }

  function renderCheckout() {
    const list = $("#drawerList"), foot = $("#drawerFoot");
    const items = cartItems();
    if (!items.length) return openDrawer("cart");
    const total = items.reduce((s, { p, n }) => s + p.p * n, 0);
    const c = store.get("hanayen_customer", {});
    $("#drawerTitle").textContent = "معلومات التوصيل";
    list.innerHTML = `<form class="cform" id="cform" novalidate>
      <label>الاسم<input name="name" maxlength="60" autocomplete="name" value="${esc(c.name || "")}"></label>
      <label>رقم الموبايل<input name="phone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="07XX XXX XXXX" value="${esc(c.phone || "")}"></label>
      <label>المحافظة<select name="province"><option value="">اختاري المحافظة</option>${PROVINCES.map(p => `<option ${p === c.province ? "selected" : ""}>${p}</option>`).join("")}</select></label>
      <label>العنوان<input name="address" maxlength="200" autocomplete="street-address" placeholder="المنطقة، أقرب نقطة دالة" value="${esc(c.address || "")}"></label>
      <label>ملاحظة (اختياري)<textarea name="note" maxlength="300" rows="2"></textarea></label>
      <p class="cform__err" id="cErr" role="alert" hidden></p>
    </form>`;
    foot.innerHTML = `<div class="total"><span>المجموع</span><span>${fmt(total)} ${CUR}</span></div>
      <button class="btn btn--ink btn--block" id="sendOrder" type="submit" form="cform">تأكيد الطلب</button>
      <button class="btn btn--ghost btn--block" id="backCart" type="button">رجوع للسلة</button>`;
    $("#backCart").onclick = () => openDrawer("cart");
    const form = $("#cform"), err = $("#cErr"), btn = $("#sendOrder");
    const fail = (msg, field) => { err.textContent = msg; err.hidden = false; if (field) form.elements[field].focus(); };
    let busy = false;
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      err.hidden = true;
      const v = k => form.elements[k].value.trim();
      const order = { name: v("name"), phone: cleanPhone(v("phone")), province: v("province"), address: v("address"), note: v("note") };
      if (order.name.length < 2) return fail("اكتبي الاسم", "name");
      if (!/^07\d{9}$/.test(order.phone)) return fail("رقم الموبايل لازم يكون 11 رقم ويبدي بـ 07", "phone");
      if (!order.province) return fail("اختاري المحافظة", "province");
      if (order.address.length < 3) return fail("اكتبي العنوان", "address");
      store.set("hanayen_customer", { name: order.name, phone: order.phone, province: order.province, address: order.address });
      busy = true; btn.disabled = true; btn.textContent = "جاري الإرسال...";
      try {
        const id = await saveOrder({ ...order, items: items.map(({ p, n }) => `${p.id}:${n}:${p.p}`).join(","), total });
        cart = {}; saveCart();
        renderDone(id, waOrderUrl(items, total, { ...order, id }));
      } catch {
        busy = false; btn.disabled = false; btn.textContent = "إعادة المحاولة";
        fail("ما انحفظ الطلب، تأكدي من الإنترنت وحاولي مرة ثانية، أو أرسليه بالواتساب:");
        err.insertAdjacentHTML("beforeend", ` <a href="${esc(waOrderUrl(items, total, order))}" target="_blank" rel="noopener">إرسال بالواتساب</a>`);
      }
    };
  }

  function renderDone(id, url) {
    drawerMode = "done";
    $("#drawerTitle").textContent = "وصل طلبچ";
    $("#drawerList").innerHTML = `<div class="cdone"><b>شكراً إلچ</b><p>رقم الطلب</p><strong class="ltr">${id}</strong><p>راح نتواصل وياچ لتأكيد الطلب والتوصيل.</p></div>`;
    $("#drawerFoot").innerHTML = `<a class="btn btn--ink btn--block" href="${esc(url)}" target="_blank" rel="noopener">أرسلي نسخة بالواتساب</a>
      <button class="btn btn--ghost btn--block" data-dclose>رجوع للمتجر</button>`;
  }

  let toastT;
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 1800); }

  /* ===== Events ===== */
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-open],[data-add],[data-fav],[data-cat],[data-brand],[data-close],[data-dclose],[data-cq],[data-rm]");
    if (!t) return;
    if (t.dataset.add) return addToCart(t.dataset.add);
    if (t.dataset.fav) return toggleFav(t.dataset.fav);
    if (t.dataset.open) return openProduct(t.dataset.open);
    if (t.dataset.cq) {
      const id = t.dataset.id, p = byId.get(+id);
      cart[id] = (cart[id] || 0) + (t.dataset.cq === "+" ? 1 : -1);
      if (cart[id] > p.q) cart[id] = p.q;
      if (cart[id] <= 0) delete cart[id];
      saveCart(); return renderDrawer();
    }
    if (t.dataset.rm) { delete cart[t.dataset.rm]; saveCart(); return renderDrawer(); }
    if ("close" in t.dataset) return closeModal();
    if ("dclose" in t.dataset) return closeDrawer();
    if (t.dataset.brand) { state.brand = t.dataset.brand; state.shown = PAGE; return render(); }
    if (t.dataset.cat) {
      state.cat = t.dataset.cat; state.brand = "all"; state.shown = PAGE; render();
      if (!t.classList.contains("chip")) $("#shop").scrollIntoView({ behavior: "smooth" });
    }
  });

  let qT;
  $("#searchInput").addEventListener("input", e => {
    clearTimeout(qT);
    qT = setTimeout(() => { state.q = e.target.value; state.shown = PAGE; render(); }, 180);
  });
  $("#sortSelect").onchange = e => { state.sort = e.target.value; state.shown = PAGE; render(); };
  $("#priceSelect").onchange = e => { state.price = e.target.value; state.shown = PAGE; render(); };
  $("#stockOnly").onchange = e => { state.stock = e.target.checked; state.shown = PAGE; render(); };
  $("#loadMore").onclick = () => { state.shown += PAGE; render(); };
  $("#cartToggle").onclick = () => openDrawer("cart");
  $("#favToggle").onclick = () => openDrawer("fav");
  $("#searchToggle").onclick = () => { $("#shop").scrollIntoView({ behavior: "smooth" }); setTimeout(() => $("#searchInput").focus(), 500); };
  $("#menuToggle").onclick = () => $("#nav").classList.toggle("open");
  $$("#nav a").forEach(a => a.onclick = () => $("#nav").classList.remove("open"));
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeModal(); closeDrawer(); } });
  addEventListener("scroll", () => $("#header").classList.toggle("scrolled", scrollY > 30), { passive: true });

  // infinite scroll near bottom of grid
  const sentinel = $(".more-wrap");
  new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting && !$("#loadMore").hidden) { state.shown += PAGE; render(); }
  }), { rootMargin: "400px" }).observe(sentinel);

  /* ===== Init ===== */
  $("#year").textContent = new Date().getFullYear();
  $("#waLink").href = $("#waFloat").href = `https://wa.me/${CFG.whatsapp}`;
  if (!(Date.now() < Date.parse(CFG.offerEnds))) $("#newYear").remove();
  else $("#nyLink").href = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(`هلا ${CFG.name || "بوتيك حناين"}\nأريد أعرف خصومات راس السنة`)}`;
  $("#phoneText").textContent = CFG.phoneDisplay || CFG.whatsapp;
  $("#telLink").href = `tel:+${CFG.whatsapp}`;
  $("#igLink").href = CFG.instagram || "#";
  $("#addrText").textContent = CFG.address || "";
  renderCats(); renderChips(); renderFeatured(); heroStats(); render(); updateBadges();

  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: .12 });
  $$(".reveal").forEach(el => io.observe(el));
  // الواجهة الأولى تظهر مباشرة بدون انتظار التمرير
  requestAnimationFrame(() => $$(".hero .reveal").forEach(el => el.classList.add("in")));
})();
