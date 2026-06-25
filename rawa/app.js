/* ================================================================
   RAWA — رواء  ·  Store logic
   Products, cart, free-delivery logic, simulated checkout.
   Vanilla JS. No build step. Works from file://.
   ================================================================ */
(function () {
  'use strict';

  /* ---------------- Config ---------------- */
  var FREE_SHIP_THRESHOLD = 10.0;   // KWD
  var SHIP_FEE = 1.0;               // KWD, waived over threshold

  var FLAVORS = {
    mint:   { id: 'mint',   name: "Laymoon-Na'na", ar: 'ليمون ونعناع', cls: 'sw-mint',   ciCls: 'ci-mint' },
    date:   { id: 'date',   name: 'Date-Cardamom', ar: 'تمر وهيل',     cls: 'sw-date',   ciCls: 'ci-date' },
    rumman: { id: 'rumman', name: 'Rumman',        ar: 'رمان',         cls: 'sw-rumman', ciCls: 'ci-rumman' }
  };

  /* ---------------- Products (the 4 SKUs + intro box) ---------------- */
  var PRODUCTS = [
    {
      id: 'intro',
      name: 'Launch Intro Box',
      ar: 'علبة التجربة',
      desc: 'New here? An 8-stick starter across all three flavors — about 25% off your first taste of RAWA.',
      price: 4.900,
      perServe: '0.613 / serve',
      tag: 'INTRO ~25% OFF',
      tagCls: '',
      flavorClass: 'f-date',
      pickFlavor: false,
      featured: false
    },
    {
      id: 'daily15',
      name: 'Daily Sticks · 15-box',
      ar: 'علبة 15 ستيك',
      desc: 'Two weeks of daily hydration. Pick your flavor — the everyday best-seller.',
      price: 6.500,
      perServe: '0.433 / serve',
      tag: 'BEST SELLER',
      tagCls: '',
      flavorClass: 'f-mint',
      pickFlavor: true,
      featured: true
    },
    {
      id: 'ramadan30',
      name: 'Ramadan Suhoor/Iftar · 30-box',
      ar: 'علبة رمضان · 30 ستيك',
      desc: 'A full month of fasting-day hydration, date-cardamom forward. Seasonal.',
      price: 12.900,
      perServe: '0.430 / serve',
      tag: 'SEASONAL',
      tagCls: 'season',
      flavorClass: 'f-date',
      pickFlavor: true,
      featured: false
    },
    {
      id: 'tub40',
      name: '40-Serve Tub',
      ar: 'علبة 40 حصة',
      desc: 'Scoop at home, refill on the go. Our lowest cost per serve — best value.',
      price: 14.900,
      perServe: '0.373 / serve',
      tag: 'BEST VALUE',
      tagCls: 'value',
      flavorClass: 'f-rumman',
      pickFlavor: true,
      featured: false
    }
  ];

  /* ---------------- State ---------------- */
  var cart = [];                 // { key, productId, name, ar, flavorId, price }
  var selectedFlavor = {};       // productId -> flavorId

  /* ---------------- Helpers ---------------- */
  function kwd(n) { return Number(n).toFixed(3); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function getProduct(id) {
    for (var i = 0; i < PRODUCTS.length; i++) { if (PRODUCTS[i].id === id) return PRODUCTS[i]; }
    return null;
  }
  function flavorClassFor(flavorId) {
    var map = { mint: 'f-mint', date: 'f-date', rumman: 'f-rumman' };
    return map[flavorId] || 'f-mint';
  }

  var ICONS = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    cart:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1.6"/><circle cx="18" cy="21" r="1.6"/><path d="M2 3h2.2l2.3 12.4a2 2 0 002 1.6h8.7a2 2 0 002-1.6L21 7H5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    bag:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 016 0"/></svg>',
    arrowL:'<svg viewBox="0 0 24 24" width="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
  };

  /* ---------------- Render product grid ---------------- */
  function renderProducts() {
    var grid = $('#shopGrid');
    if (!grid) return;
    grid.innerHTML = '';

    PRODUCTS.forEach(function (p) {
      if (p.pickFlavor) selectedFlavor[p.id] = selectedFlavor[p.id] || 'mint';

      var card = el('article', 'product' + (p.featured ? ' is-featured' : ''));

      var tag = p.tag ? '<span class="tag-pill ' + p.tagCls + '">' + p.tag + '</span>' : '';

      var swatches = '';
      if (p.pickFlavor) {
        swatches = '<div class="flavor-pick"><span class="lbl">Flavor · النكهة</span><div class="swatches" data-pid="' + p.id + '">';
        Object.keys(FLAVORS).forEach(function (fid) {
          var f = FLAVORS[fid];
          var on = selectedFlavor[p.id] === fid;
          swatches += '<button type="button" class="swatch ' + f.cls + '" data-flavor="' + fid + '" aria-pressed="' + on + '">' +
                      '<span class="dot"></span>' + f.name + '</button>';
        });
        swatches += '</div></div>';
      }

      card.innerHTML =
        tag +
        '<div class="product-art">' +
          '<div class="sachet ' + p.flavorClass + '" data-art="' + p.id + '">' +
            '<div class="s-mark">RAWA</div><div class="s-ar">رواء</div>' +
            '<div class="s-orb"></div><div class="s-tag">ELECTROLYTES</div>' +
            '<div class="s-flavor" data-flavorlabel="' + p.id + '">' + (p.pickFlavor ? FLAVORS[selectedFlavor[p.id]].name : 'Mixed') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="product-body">' +
          '<h3>' + p.name + '</h3>' +
          '<div class="p-ar">' + p.ar + '</div>' +
          '<p class="p-desc">' + p.desc + '</p>' +
          '<div class="p-price"><span class="amt">' + kwd(p.price) + '</span><span class="cur">KWD</span><span class="per">' + p.perServe + '</span></div>' +
          swatches +
          '<div class="add-row"><button class="btn btn-primary add-btn" data-add="' + p.id + '">' + ICONS.cart + ' Add to cart</button></div>' +
        '</div>';

      grid.appendChild(card);
    });

    // Swatch handlers
    grid.querySelectorAll('.swatches').forEach(function (group) {
      group.addEventListener('click', function (e) {
        var btn = e.target.closest('.swatch');
        if (!btn) return;
        var pid = group.getAttribute('data-pid');
        var fid = btn.getAttribute('data-flavor');
        selectedFlavor[pid] = fid;
        group.querySelectorAll('.swatch').forEach(function (s) {
          s.setAttribute('aria-pressed', s === btn ? 'true' : 'false');
        });
        // update art + label
        var art = grid.querySelector('[data-art="' + pid + '"]');
        if (art) { art.className = 'sachet ' + flavorClassFor(fid); }
        var label = grid.querySelector('[data-flavorlabel="' + pid + '"]');
        if (label) { label.textContent = FLAVORS[fid].name; }
      });
    });

    // Add-to-cart handlers
    grid.querySelectorAll('[data-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = btn.getAttribute('data-add');
        addToCart(pid);
        // micro feedback
        var original = btn.innerHTML;
        btn.innerHTML = ICONS.check + ' Added';
        btn.style.background = 'var(--mint-deep)';
        setTimeout(function () { btn.innerHTML = original; btn.style.background = ''; }, 1100);
      });
    });
  }

  /* ---------------- Cart operations ---------------- */
  function addToCart(productId) {
    var p = getProduct(productId);
    if (!p) return;
    var flavorId = p.pickFlavor ? (selectedFlavor[productId] || 'mint') : 'mixed';
    var key = productId + '::' + flavorId;

    var existing = null;
    for (var i = 0; i < cart.length; i++) { if (cart[i].key === key) { existing = cart[i]; break; } }
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({
        key: key,
        productId: productId,
        name: p.name,
        ar: p.ar,
        flavorId: flavorId,
        flavorName: p.pickFlavor ? FLAVORS[flavorId].name : 'Mixed flavors',
        ciCls: p.pickFlavor ? FLAVORS[flavorId].ciCls : 'ci-date',
        price: p.price,
        qty: 1
      });
    }
    updateCart();
    openDrawer();
  }

  function setQty(key, delta) {
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].key === key) {
        cart[i].qty += delta;
        if (cart[i].qty <= 0) cart.splice(i, 1);
        break;
      }
    }
    updateCart();
  }

  function removeItem(key) {
    cart = cart.filter(function (c) { return c.key !== key; });
    updateCart();
  }

  function cartSubtotal() {
    return cart.reduce(function (sum, c) { return sum + c.price * c.qty; }, 0);
  }
  function cartCount() {
    return cart.reduce(function (sum, c) { return sum + c.qty; }, 0);
  }

  /* ---------------- Render cart ---------------- */
  function updateCart() {
    var count = cartCount();
    var badge = $('#cartCount');
    if (badge) {
      badge.textContent = count;
      badge.classList.toggle('show', count > 0);
    }

    var body = $('#cartBody');
    var foot = $('#cartFoot');
    if (!body) return;

    if (cart.length === 0) {
      body.innerHTML =
        '<div class="cart-empty">' +
          '<div class="ic">' + ICONS.bag + '</div>' +
          '<h3>Your cart is empty</h3>' +
          '<p>Add some sticks and stay ready for the heat.</p>' +
        '</div>';
      if (foot) foot.style.display = 'none';
      return;
    }

    if (foot) foot.style.display = 'block';

    var html = '';
    cart.forEach(function (c) {
      html +=
        '<div class="cart-item">' +
          '<div class="ci-art ' + c.ciCls + '"></div>' +
          '<div class="ci-info">' +
            '<h4>' + c.name + '</h4>' +
            '<div class="ci-flav">' + c.flavorName + '</div>' +
            '<div class="ci-price">' + kwd(c.price) + ' KWD each</div>' +
          '</div>' +
          '<div class="ci-right">' +
            '<div class="stepper">' +
              '<button type="button" data-dec="' + c.key + '" aria-label="Decrease">−</button>' +
              '<span class="qty">' + c.qty + '</span>' +
              '<button type="button" data-inc="' + c.key + '" aria-label="Increase">+</button>' +
            '</div>' +
            '<button class="ci-remove" data-rm="' + c.key + '">Remove</button>' +
          '</div>' +
        '</div>';
    });
    body.innerHTML = html;

    body.querySelectorAll('[data-inc]').forEach(function (b) {
      b.addEventListener('click', function () { setQty(b.getAttribute('data-inc'), 1); });
    });
    body.querySelectorAll('[data-dec]').forEach(function (b) {
      b.addEventListener('click', function () { setQty(b.getAttribute('data-dec'), -1); });
    });
    body.querySelectorAll('[data-rm]').forEach(function (b) {
      b.addEventListener('click', function () { removeItem(b.getAttribute('data-rm')); });
    });

    renderTotals();
  }

  function renderTotals() {
    var subtotal = cartSubtotal();
    var freeShip = subtotal >= FREE_SHIP_THRESHOLD;
    var shipping = (subtotal > 0 && !freeShip) ? SHIP_FEE : 0;
    var total = subtotal + shipping;

    // Free-delivery progress
    var pct = Math.min(100, (subtotal / FREE_SHIP_THRESHOLD) * 100);
    var fill = $('#shipFill');
    var msg = $('#shipMsg');
    if (fill) fill.style.width = pct + '%';
    if (msg) {
      if (freeShip) {
        msg.innerHTML = ICONS.check + ' You\'ve unlocked <b>FREE delivery</b>!';
      } else {
        var remain = FREE_SHIP_THRESHOLD - subtotal;
        msg.innerHTML = 'Add <b>' + kwd(remain) + ' KWD</b> more for free delivery.';
      }
    }

    var sub = $('#tSubtotal'); if (sub) sub.textContent = kwd(subtotal) + ' KWD';
    var shipEl = $('#tShipping');
    if (shipEl) {
      shipEl.innerHTML = freeShip ? '<span class="free">FREE</span>' : (kwd(shipping) + ' KWD');
    }
    var tot = $('#tTotal'); if (tot) tot.textContent = kwd(total) + ' KWD';

    // Mirror onto checkout summary if present
    var coTotal = $('#coTotal'); if (coTotal) coTotal.textContent = kwd(total) + ' KWD';
    var coItems = $('#coItems'); if (coItems) coItems.textContent = cartCount() + (cartCount() === 1 ? ' item' : ' items');
  }

  /* ---------------- Drawer ---------------- */
  function openDrawer() {
    var d = $('#drawer'), s = $('#scrim');
    if (d) { d.classList.add('open'); d.classList.remove('checkout', 'confirmed'); }
    if (s) s.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawer() {
    var d = $('#drawer'), s = $('#scrim');
    if (d) d.classList.remove('open');
    if (s) s.classList.remove('open');
    document.body.style.overflow = '';
  }
  function goCheckout() {
    if (cart.length === 0) return;
    var d = $('#drawer');
    if (d) { d.classList.add('checkout'); d.classList.remove('confirmed'); }
    renderTotals();
  }
  function backToCart() {
    var d = $('#drawer');
    if (d) d.classList.remove('checkout');
  }

  function completeOrder(e) {
    if (e) e.preventDefault();
    var d = $('#drawer');
    var orderId = 'RW-' + Math.floor(100000 + Math.random() * 899999);
    var oid = $('#orderId'); if (oid) oid.textContent = orderId;
    if (d) { d.classList.add('confirmed'); d.classList.remove('checkout'); }
    // reset cart after confirmation
    cart = [];
    updateCart();
  }

  /* ---------------- Wire up ---------------- */
  function init() {
    renderProducts();
    updateCart();

    var openBtns = document.querySelectorAll('[data-cart-open]');
    openBtns.forEach(function (b) { b.addEventListener('click', openDrawer); });

    var closeBtn = $('#cartClose'); if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    var scrim = $('#scrim'); if (scrim) scrim.addEventListener('click', closeDrawer);

    var coBtn = $('#checkoutBtn'); if (coBtn) coBtn.addEventListener('click', goCheckout);
    var backBtn = $('#backToCart'); if (backBtn) backBtn.addEventListener('click', backToCart);

    var form = $('#checkoutForm'); if (form) form.addEventListener('submit', completeOrder);

    var keepBtn = $('#keepShopping'); if (keepBtn) keepBtn.addEventListener('click', closeDrawer);

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

    // Mobile nav
    var t = $('#navToggle'), l = $('#navLinks');
    if (t && l) t.addEventListener('click', function () { l.classList.toggle('show'); });

    // Scroll reveal
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { threshold: 0.12 });
      document.querySelectorAll('.reveal').forEach(function (el2) { io.observe(el2); });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
