/* =========================================================
   Yalla Dukkan — seller app logic (demo, vanilla JS)
   Parses a customer DM into an order, computes fees,
   simulates dispatch + instant payout, tracks today's total.
   KWD to 3 decimals. Dispatch/payout are SIMULATED.
   ========================================================= */

/* ---------- Fee model ----------
   Per order:
   - Delivery 1.500 KWD (in-zone) — billed to the BUYER, on top of COD.
   - Platform fee 0.250 KWD — from the seller.
   - Instant-cash fee 2.5% of COD, min 0.250 — from the seller (for fronting COD).
   Seller-gets = orderValue - 0.250 platform - max(0.250, orderValue*0.025).
   (Plan tiers can lower the cash %, but the demo uses the 2.5% base rate.)
*/
var PLATFORM_FEE = 0.250;
var DELIVERY_FEE = 1.500;     // billed to buyer, shown for context
var CASH_RATE = 0.025;        // 2.5%
var CASH_MIN = 0.250;

function round3(n) { return Math.round((n + Number.EPSILON) * 1000) / 1000; }
function kwd(n) { return round3(n).toFixed(3); }

function cashFee(orderValue) {
  return round3(Math.max(CASH_MIN, orderValue * CASH_RATE));
}
function sellerGets(orderValue) {
  return round3(orderValue - PLATFORM_FEE - cashFee(orderValue));
}

/* ---------- Sample DMs (incl. Arabic) ---------- */
var SAMPLES = [
  {
    label: "Cake order (EN)",
    lang: "en",
    text: "Hi! I saw your chocolate fudge cake on Insta 😍 Can I get one for 12 people? Deliver to Salmiya, Block 10. I'll pay 14 KWD cash on delivery. Need it today before 6pm please 🙏"
  },
  {
    label: "طلب عبايات (AR)",
    lang: "ar",
    text: "السلام عليكم، أبي عباية سوداء مطرزة مقاس M توصيل حولي قطعة ٧ الدفع عند الاستلام ٢٢ دينار ضروري اليوم 🌸"
  },
  {
    label: "Perfume (EN)",
    lang: "en",
    text: "Loved the oud perfume reel! I want 2 bottles of the musk one. Send to Hawally near Muhallab Mall. COD 9.500. Thank you!"
  }
];

/* ---------- DM parser (lightweight heuristics) ---------- */

// Arabic-Indic & Arabic numbers spelled out → digits
var AR_NUM_WORDS = {
  "صفر":0,"واحد":1,"وحده":1,"اثنين":2,"اثنان":2,"ثنتين":2,"ثلاثة":3,"ثلاث":3,
  "اربعة":4,"أربعة":4,"اربع":4,"خمسة":5,"خمس":5,"ستة":6,"ست":6,"سبعة":7,"سبع":7,
  "ثمانية":8,"ثمان":8,"تسعة":9,"تسع":9,"عشرة":10,"عشر":10,
  "احدعش":11,"حداعش":11,"اثنعش":12,"اطنعش":12,"عشرين":20,"خمسة عشر":15,"خمستعش":15,
  "اثنين وعشرين":22
};

function normalizeDigits(s) {
  // Arabic-Indic (٠-٩) and Eastern → ASCII
  var map = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9",
              "۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9" };
  return s.replace(/[٠-٩۰-۹]/g, function(d){ return map[d] || d; });
}

var AREAS = [
  { keys: ["salmiya","السالمية","سالمية"], en: "Salmiya", ar: "السالمية" },
  { keys: ["hawally","hawalli","حولي"],     en: "Hawally", ar: "حولي" },
  { keys: ["jabriya","الجابرية","جابرية"],  en: "Jabriya", ar: "الجابرية" },
  { keys: ["mishref","مشرف"],               en: "Mishref", ar: "مشرف" },
  { keys: ["rumaithiya","الرميثية","رميثية"], en: "Rumaithiya", ar: "الرميثية" },
  { keys: ["bayan","بيان"],                 en: "Bayan",   ar: "بيان" }
];

function detectArea(text, lower) {
  for (var i = 0; i < AREAS.length; i++) {
    var a = AREAS[i];
    for (var k = 0; k < a.keys.length; k++) {
      if (lower.indexOf(a.keys[k]) !== -1 || text.indexOf(a.keys[k]) !== -1) return a;
    }
  }
  return { en: "Salmiya zone", ar: "نطاق السالمية" }; // default in-zone fallback
}

// item dictionary → friendly label + EN/AR + accent color + svg key
var ITEMS = [
  { keys: ["cake","fudge","gateau","كيك","كيكة","تورتة","قاتوه"], en: "Chocolate cake", ar: "كيك شوكولاتة", color: "#ff7a59", ic: "cake" },
  { keys: ["abaya","abayas","عباية","عبايات","عبايه"],            en: "Embroidered abaya", ar: "عباية مطرزة", color: "#6c5ce7", ic: "dress" },
  { keys: ["perfume","oud","musk","عطر","عود","مسك","عطور"],       en: "Oud perfume", ar: "عطر عود", color: "#1dd882", ic: "perfume" },
  { keys: ["jewelry","ring","necklace","gold","ذهب","خاتم","قلادة","مجوهرات"], en: "Gold jewelry", ar: "مجوهرات ذهب", color: "#ffb547", ic: "gem" },
  { keys: ["dates","معمول","تمر","حلى","dessert","sweets"],        en: "Sweets box", ar: "علبة حلى", color: "#ff7a59", ic: "box" }
];

function detectItem(lower, text) {
  for (var i = 0; i < ITEMS.length; i++) {
    var it = ITEMS[i];
    for (var k = 0; k < it.keys.length; k++) {
      if (lower.indexOf(it.keys[k]) !== -1 || text.indexOf(it.keys[k]) !== -1) return it;
    }
  }
  return { en: "Custom order", ar: "طلب خاص", color: "#00b894", ic: "box" };
}

function detectQty(lower) {
  // "2 bottles", "x2", "قطعتين"
  var m = lower.match(/(?:^|\s)x?\s?(\d{1,2})\s*(?:bottle|piece|pcs|قطع|قطعة|حبة)/);
  if (m) return parseInt(m[1], 10);
  m = lower.match(/(\d{1,2})\s*(?:bottle|bottles|pieces|pcs)/);
  if (m) return parseInt(m[1], 10);
  return 1;
}

// extract COD value: prefer money phrased near "cod / pay / دينار / kwd"
function detectValue(text, lower) {
  // collect candidate numbers with decimals
  var nums = [];
  var re = /(\d{1,3}(?:\.\d{1,3})?)/g, m;
  while ((m = re.exec(lower)) !== null) {
    var v = parseFloat(m[1]);
    // skip obvious non-money (block numbers, times like 6pm, people count near 'people')
    var around = lower.slice(Math.max(0, m.index - 14), m.index + m[1].length + 14);
    var isBlock = /block|قطعة|قطع|street|شارع|st\.|building|منزل/.test(around);
    var isTime = /pm|am|مساء|صباح|الساعة|:\d/.test(around);
    var isPeople = /people|persons|اشخاص|أشخاص|نفر|فرد/.test(around);
    nums.push({ v: v, money: /kwd|kd|dinar|دينار|د\.ك|cod|pay|الدفع|سعر|بـ|ب|الاستلام/.test(around), isBlock: isBlock, isTime: isTime, isPeople: isPeople });
  }
  // 1) explicitly money-tagged
  var moneyNums = nums.filter(function(n){ return n.money && !n.isBlock && !n.isTime; });
  if (moneyNums.length) {
    return moneyNums.sort(function(a,b){ return b.v - a.v; })[0].v;
  }
  // 2) plausible price range, not a block/time/people count
  var plaus = nums.filter(function(n){ return n.v >= 2 && n.v <= 300 && !n.isBlock && !n.isTime && !n.isPeople; });
  if (plaus.length) return plaus.sort(function(a,b){ return b.v - a.v; })[0].v;
  return 0;
}

function detectSameDay(lower) {
  return /today|اليوم|الحين|ضروري|asap|urgent|before|قبل/.test(lower);
}

function parseDM(raw) {
  var text = (raw || "").trim();
  var norm = normalizeDigits(text);
  var lower = norm.toLowerCase();
  var isAr = /[؀-ۿ]/.test(text);

  var item = detectItem(lower, text);
  var qty = detectQty(lower);
  var area = detectArea(norm, lower);
  var value = detectValue(norm, lower);
  var sameDay = detectSameDay(lower);

  var label = item.en;
  if (qty > 1) label = qty + "× " + item.en;
  var labelAr = item.ar;
  if (qty > 1) labelAr = item.ar + " ×" + qty;

  return {
    item: label, itemAr: labelAr, color: item.color, ic: item.ic,
    area: area.en, areaAr: area.ar,
    qty: qty,
    value: value,
    sameDay: sameDay,
    isAr: isAr,
    raw: text
  };
}

/* ---------- Inline SVG icon set ---------- */
var SVG = {
  cake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21h16"/><path d="M5 21v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6"/><path d="M5 16c1.5 1 2.5 1 4 0s2.5-1 4 0 2.5 1 4 0"/><path d="M12 9V6"/><circle cx="12" cy="4" r="1"/></svg>',
  dress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3l3 3 3-3"/><path d="M9 3l-2 4 2 2-1 12h8l-1-12 2-2-2-4"/></svg>',
  perfume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="9" width="10" height="12" rx="2"/><path d="M10 9V6h4v3"/><path d="M11 4h2"/></svg>',
  gem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3 6 9l6 12 6-12-3-6"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v9a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 17V8"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  scooter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 18h7M19 18l-3-9h-3M5 9h3l1.5 4"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2"/><path d="M21 11h-5a2 2 0 0 0 0 4h5v-4Z"/><path d="M3 9V7a2 2 0 0 1 2-2h11"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  checkc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5L16 9"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1V2l-2 1-2-1-2 1-2-1-2 1-2-1Z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5 5h14l3 7v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6Z"/></svg>',
  woman: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6" r="3"/><path d="M12 9v8m-3 0h6m-7 4 1-4h6l1 4"/></svg>'
};

/* ---------- App state ---------- */
var state = {
  current: null,   // parsed order awaiting dispatch
  orders: [],      // dispatched orders today
  paidTotal: 0,
  lang: "en"
};

var DRIVERS = [
  { en: "Noura A.", ar: "نورة ع.", rating: "4.9", eta: "6 min" },
  { en: "Fatima H.", ar: "فاطمة ح.", rating: "5.0", eta: "8 min" },
  { en: "Maryam S.", ar: "مريم س.", rating: "4.8", eta: "5 min" },
  { en: "Dana K.", ar: "دانة ك.", rating: "4.9", eta: "7 min" }
];

/* ---------- DOM refs ---------- */
var $ = function (id) { return document.getElementById(id); };
var dmBox, orderArea, dispatchArea, ordersList, summaryAmt, summaryCount, summaryAvg, toastEl;

document.addEventListener("DOMContentLoaded", function () {
  dmBox = $("dmBox");
  orderArea = $("orderArea");
  dispatchArea = $("dispatchArea");
  ordersList = $("ordersList");
  summaryAmt = $("summaryAmt");
  summaryCount = $("summaryCount");
  summaryAvg = $("summaryAvg");
  toastEl = $("toast");

  buildSamples();
  renderEmptyOrder();
  renderOrders();

  $("createBtn").addEventListener("click", onCreate);
  $("langToggle").addEventListener("click", toggleLang);
});

/* ---------- Samples ---------- */
function buildSamples() {
  var box = $("samples");
  if (!box) return;
  box.innerHTML = SAMPLES.map(function (s, i) {
    return '<button class="sample-chip' + (s.lang === "ar" ? " ar" : "") + '" data-i="' + i + '">' +
      SVG.inbox + s.label + '</button>';
  }).join("");
  Array.prototype.forEach.call(box.querySelectorAll(".sample-chip"), function (btn) {
    btn.addEventListener("click", function () {
      dmBox.value = SAMPLES[+btn.getAttribute("data-i")].text;
      dmBox.focus();
    });
  });
}

/* ---------- Create order from DM ---------- */
function onCreate() {
  var raw = (dmBox.value || "").trim();
  if (!raw) { toast("Paste a customer DM first ✱"); dmBox.focus(); return; }

  var p = parseDM(raw);
  if (!p.value) {
    // ask seller to set a value when none found
    p.value = 10.000;
    toast("No amount found — set the COD value");
  }
  state.current = p;
  renderOrderCard(p);
  // hide any prior dispatch UI
  dispatchArea.innerHTML = "";
  dispatchArea.classList.add("hidden");
}

function renderEmptyOrder() {
  orderArea.innerHTML =
    '<div class="empty-state">' + SVG.receipt +
    '<b>Your order card appears here</b>' +
    '<span>Paste a DM and tap “Create order” — we’ll read it for you.</span></div>';
}

function renderOrderCard(p) {
  var cf = cashFee(p.value);
  var gets = sellerGets(p.value);

  var html =
    '<div class="order-card">' +
      '<div class="oc-head">' +
        '<div>' +
          '<div class="oc-item">' + escapeHtml(p.item) + '</div>' +
          '<div class="oc-meta">' +
            '<span class="oc-tag">' + SVG.pin + escapeHtml(p.area) + '</span>' +
            (p.sameDay ? '<span class="oc-tag">' + SVG.clock + 'Same-day</span>' : '') +
            '<span class="oc-tag">' + SVG.cash + 'Cash on delivery</span>' +
          '</div>' +
        '</div>' +
        '<div class="oc-cod">' +
          '<div class="lbl">COD value</div>' +
          '<div class="val">' + kwd(p.value) + ' <small style="font-size:13px;font-weight:700;color:var(--ink-3)">KWD</small></div>' +
        '</div>' +
      '</div>' +

      '<div class="breakdown">' +
        row("Customer pays (COD)", kwd(p.value), "") +
        row("Delivery (billed to buyer)", "+ " + kwd(DELIVERY_FEE), "", "Buyer pays " + kwd(p.value + DELIVERY_FEE) + " at the door") +
        '<div style="height:8px"></div>' +
        row("Platform fee", "− " + kwd(PLATFORM_FEE), "minus") +
        row("Instant-cash fee (2.5%, min 0.250)", "− " + kwd(cf), "minus") +
        '<div class="bd-row total">' +
          '<div class="k">' + SVG.wallet + ' You get paid today' + '</div>' +
          '<div class="v">' + kwd(gets) + ' KWD</div>' +
        '</div>' +
      '</div>' +

      '<button class="btn btn-primary btn-block btn-lg" id="dispatchBtn" style="margin-top:16px">' +
        SVG.bolt + 'Dispatch driver &amp; pay me' +
      '</button>' +
    '</div>';

  orderArea.innerHTML = html;
  $("dispatchBtn").addEventListener("click", function () { runDispatch(p); });
}

function row(k, v, cls, info) {
  return '<div class="bd-row ' + (cls || "") + '">' +
    '<div class="k">' + escapeHtml(k) + (info ? ' <span class="info">(' + escapeHtml(info) + ')</span>' : '') + '</div>' +
    '<div class="v">' + v + '</div></div>';
}

/* ---------- Dispatch + payout animation ---------- */
function runDispatch(p) {
  var btn = $("dispatchBtn");
  if (btn) { btn.disabled = true; btn.style.opacity = ".6"; btn.style.pointerEvents = "none"; }

  var driver = DRIVERS[Math.floor(Math.random() * DRIVERS.length)];
  var gets = sellerGets(p.value);

  dispatchArea.classList.remove("hidden");
  dispatchArea.innerHTML =
    '<div class="panel" style="margin-top:0">' +
      '<div class="panel-head"><div class="ic violet">' + SVG.scooter + '</div><h2>Dispatching</h2></div>' +
      '<div class="dispatch" id="dz">' +
        dzStep("find", SVG.search, "Finding a vetted driver", "Women-friendly, daytime pool") +
        dzStep("assign", SVG.scooter, "Driver assigned", "Heading to pickup") +
        dzStep("pay", SVG.wallet, "Paying you now", "Instant cash on pickup") +
      '</div>' +
      '<div class="driver-card" id="driverCard">' +
        '<div class="av">' + initials(driver.en) + '</div>' +
        '<div><div class="nm">' + driver.en + '</div><div class="det">★ ' + driver.rating + ' · ETA ' + driver.eta + '</div></div>' +
        '<div class="badge">' + SVG.shield + 'Vetted</div>' +
      '</div>' +
      '<div class="paid-splash" id="paidSplash">' +
        '<div class="ring">' + SVG.check + '</div>' +
        '<div class="lbl">Paid to your wallet</div>' +
        '<div class="amt">' + kwd(gets) + ' KWD</div>' +
        '<div class="note">Yalla fronted the cash · we collect COD from the buyer</div>' +
      '</div>' +
    '</div>';

  // staged timeline
  setTimeout(function () { setStep("find", "active"); }, 150);
  setTimeout(function () {
    setStep("find", "done");
    setStep("assign", "active");
    $("driverCard").classList.add("show");
  }, 1500);
  setTimeout(function () {
    setStep("assign", "done");
    setStep("pay", "active");
  }, 3000);
  setTimeout(function () {
    setStep("pay", "done");
    $("paidSplash").classList.add("show");
    commitOrder(p, driver);
  }, 4300);
}

function dzStep(id, ic, title, sub) {
  return '<div class="dz-step" id="dz-' + id + '">' +
    '<div class="dz-ic">' + ic + '</div>' +
    '<div class="dz-txt"><b>' + title + '</b><span>' + sub + '</span></div>' +
    '<div class="dz-end" id="dzend-' + id + '"></div>' +
  '</div>';
}

function setStep(id, mode) {
  var el = $("dz-" + id);
  var end = $("dzend-" + id);
  if (!el) return;
  el.classList.remove("active", "done");
  el.classList.add(mode);
  if (mode === "active") {
    el.querySelector(".dz-end").innerHTML = '<div class="dz-spin"><div class="spinner"></div></div>';
  } else if (mode === "done") {
    end.innerHTML = '<div class="dz-check">' + SVG.checkc + '</div>';
  }
}

/* ---------- Commit a completed order ---------- */
function commitOrder(p, driver) {
  var gets = sellerGets(p.value);
  state.orders.unshift({
    item: p.item, itemAr: p.itemAr, area: p.area, areaAr: p.areaAr,
    color: p.color, ic: p.ic, value: p.value, gets: gets,
    driver: driver.en, time: nowTime()
  });
  state.paidTotal = round3(state.paidTotal + gets);
  renderOrders();
  toast("Paid " + kwd(gets) + " KWD to your wallet");

  // reset input panel after a beat so seller can do the next one
  setTimeout(function () {
    state.current = null;
    dmBox.value = "";
    renderEmptyOrder();
    dispatchArea.innerHTML = "";
    dispatchArea.classList.add("hidden");
  }, 2600);
}

/* ---------- Today's orders + summary ---------- */
function renderOrders() {
  // summary
  summaryAmt.innerHTML = kwd(state.paidTotal) + ' <small>KWD</small>';
  summaryCount.textContent = state.orders.length;
  var avg = state.orders.length ? round3(state.paidTotal / state.orders.length) : 0;
  summaryAvg.textContent = kwd(avg);

  if (!state.orders.length) {
    ordersList.innerHTML = '<div class="olist-empty">No orders yet today — dispatch one to see it here.</div>';
    return;
  }
  ordersList.innerHTML = state.orders.map(function (o) {
    return '<div class="order-row">' +
      '<div class="av" style="background:' + o.color + '">' + SVG[o.ic] + '</div>' +
      '<div class="ix">' +
        '<div class="it">' + escapeHtml(o.item) + '</div>' +
        '<div class="ar2">' + SVG.pin + escapeHtml(o.area) + ' · ' + o.time + '</div>' +
      '</div>' +
      '<div class="rt">' +
        '<div class="got">' + kwd(o.gets) + ' KWD</div>' +
        '<div class="stt">' + SVG.checkc + ' Paid</div>' +
      '</div>' +
    '</div>';
  }).join("");
}

/* ---------- Lang toggle (light demo) ---------- */
function toggleLang() {
  state.lang = state.lang === "en" ? "ar" : "en";
  var t = $("langToggle");
  t.textContent = state.lang === "en" ? "العربية" : "EN";
  toast(state.lang === "en" ? "Showing English labels" : "عرض التسميات بالعربي");
  // Re-render order card / orders with localized item names
  if (state.current) renderOrderCard(state.current);
  // swap displayed item names in the orders list
  Array.prototype.forEach.call(ordersList.querySelectorAll(".order-row"), function (rowEl, i) {
    var o = state.orders[i];
    if (!o) return;
    var itEl = rowEl.querySelector(".it");
    if (itEl) itEl.textContent = state.lang === "ar" ? o.itemAr : o.item;
  });
}

/* ---------- Helpers ---------- */
function initials(name) {
  return name.split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase();
}
function nowTime() {
  var d = new Date();
  var h = d.getHours(), m = d.getMinutes();
  var ap = h >= 12 ? "PM" : "AM";
  h = h % 12; if (h === 0) h = 12;
  return h + ":" + (m < 10 ? "0" + m : m) + " " + ap;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
var toastTimer;
function toast(msg) {
  if (!toastEl) return;
  toastEl.innerHTML = SVG.checkc + '<span>' + escapeHtml(msg) + '</span>';
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
}
