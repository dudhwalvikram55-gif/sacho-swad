const PRODUCTS = [
  {
    id: 'kashmiri-chilli',
    nameEn: 'Red Chilli Powder',
    category: 'masale',
    badgeEn: 'Spicy',
    badgeClass: 'tangy',
    usePouch: false,
    image: 'assets/spice-box-red-chilli.png',
    ingredientsEn: '100% stemless whole Kashmiri red chillies, slow cold-ground.',
    usageEn: 'Essential for paneer tikka, chole, curries, and tandoori marinades.',
    packs: [
      { label: '200g Pack', price: 245, mrp: 299 },
      { label: '500g Pack', price: 569, mrp: 699 }
    ]
  },
  {
    id: 'haldi-powder',
    nameEn: 'Turmeric Powder',
    category: 'masale',
    badgeEn: 'Pure',
    badgeClass: 'golden',
    usePouch: false,
    image: 'assets/spice-pouch-transparent.png',
    ingredientsEn: '100% pure sun-dried Lakadong turmeric roots (no added color or starch).',
    usageEn: 'Perfect for daily dal, sabzi, khichdi, and warm turmeric milk.',
    packs: [
      { label: '200g Pack', price: 199, mrp: 245 },
      { label: '500g Pack', price: 465, mrp: 560 }
    ]
  },
  {
    id: 'dhaniya-powder',
    nameEn: 'Dhaniya Powder',
    category: 'masale',
    badgeEn: 'Aromatic',
    badgeClass: 'tangy',
    usePouch: false,
    image: 'assets/sacho-swad-dhaniya.png',
    ingredientsEn: '100% pure whole Ramganj green coriander seeds.',
    usageEn: 'Core spice for rich gravies, dry sabzis, and chutneys.',
    packs: [
      { label: '100g Pack', price: 79, mrp: 99 }
    ]
  },
  {
    id: 'garam-masala',
    nameEn: 'Garam Masala',
    category: 'whole-spices',
    badgeEn: 'Royal',
    badgeClass: 'golden',
    usePouch: false,
    image: 'assets/sacho-swad-garam-masala.png',
    ingredientsEn: 'Green cardamom, black cardamom, cloves, cinnamon, star anise, nutmeg, mace, black pepper, cumin, coriander.',
    usageEn: 'Add 1/2 tsp at the end of cooking and cover for 2 minutes to lock aroma.',
    packs: [
      { label: '100g Pack', price: 145, mrp: 175 }
    ]
  },
  {
    id: 'mustard-oil',
    nameEn: 'Cold Pressed Mustard Oil',
    category: 'oils',
    badgeEn: 'Pure Oil',
    badgeClass: 'golden',
    usePouch: false,
    image: 'assets/sacho-swad-mustard-oil.png',
    ingredientsEn: '100% pure yellow & black mustard seeds cold-pressed in a traditional wooden ghani.',
    usageEn: 'Ideal for daily cooking, tadka, pickles, and authentic Indian recipes.',
    packs: [
      { label: '500 ml', price: 199, mrp: 245 },
      { label: '1 Litre', price: 379, mrp: 450 },
      { label: '2 Litre', price: 739, mrp: 880 },
      { label: '5 Litre', price: 1799, mrp: 2150 }
    ]
  }
];

const FREE_SHIP = 499;
const SHIP_FEE = 49;
const WHATSAPP_NUMBER = '919799122334';

// Override anytime via: localStorage.setItem('sacho_n8n_url', 'https://your-n8n.example.com')
const N8N_CONFIG = {
  baseUrl: (typeof window !== 'undefined' && (window.SACHO_N8N_URL || localStorage.getItem('sacho_n8n_url'))) || 'http://127.0.0.1:5678',
  orderPath: '/webhook/sacho-order',
  newsletterPath: '/webhook/sacho-newsletter',
  timeoutMs: 3500
};

async function postToN8n(path, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), N8N_CONFIG.timeoutMs);
  try {
    const res = await fetch(`${N8N_CONFIG.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    return null;
  }
}

function buildWhatsAppOrderUrl(orderId, customer, items, sub, ship, total, paymentMethod) {
  const lines = [
    `Hello Sacho Swad! I placed an order.`,
    `Order ID: ${orderId}`,
    `Name: ${customer.name}`,
    `Phone: ${customer.phone}`,
    `Address: ${customer.address}, ${customer.city} - ${customer.pin}`,
    `Payment: ${paymentMethod}`,
    ``,
    `Items:`,
    ...items.map((item, idx) => `${idx + 1}. ${item.name} (${item.label}) x ${item.qty} = Rs.${item.price * item.qty}`),
    ``,
    `Subtotal: Rs.${sub}`,
    `Shipping: ${ship === 0 ? 'FREE' : 'Rs.' + ship}`,
    `Total: Rs.${total}`
  ];
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

let state = {
  category: (typeof document !== 'undefined' && document.body && document.body.dataset.pageCategory) || 'all',
  search: '',
  selectedPack: {},
  cart: JSON.parse(localStorage.getItem('sacho_swad_cart') || '[]'),
  pay: 'Cash on Delivery'
};

const fmt = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

function saveCart() {
  localStorage.setItem('sacho_swad_cart', JSON.stringify(state.cart));
}

function getPackIdx(p) {
  if (state.selectedPack[p.id] === undefined) state.selectedPack[p.id] = 0;
  return state.selectedPack[p.id];
}

function getQty(pid, label) {
  const f = state.cart.find((c) => c.key === `${pid}__${label}`);
  return f ? f.qty : 0;
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function getShortWeight(label) {
  const m = label.match(/(\d+\s*(?:g|ml|Litre|L))/i);
  return m ? m[1].toUpperCase() : label;
}

function renderMedia(p, name) {
  if (p.image.endsWith('.png')) {
    return `<div class="real-pouch-stage"><img src="${p.image}" alt="${name}" loading="lazy" style="max-height:92%; max-width:92%; object-fit:contain; filter:drop-shadow(0 10px 16px rgba(28,22,16,0.2));" /></div>`;
  }
  return `<img src="${p.image}" alt="${name}" loading="lazy" />`;
}

function buildProductCard(p) {
  const idx = getPackIdx(p);
  const pack = p.packs[idx];
  const qty = getQty(p.id, pack.label);

  const options = p.packs
    .map((pk, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${pk.label}</option>`)
    .join('');

  const action =
    qty > 0
      ? `<div class="qty-stepper">
           <button type="button" data-qty="-1" data-pid="${p.id}" data-label="${pack.label}">−</button>
           <span>${qty}</span>
           <button type="button" data-qty="1" data-pid="${p.id}" data-label="${pack.label}">+</button>
         </div>`
      : `<button type="button" class="add-btn" data-add="${p.id}">ADD TO CART</button>`;

  return `
    <article class="product-card">
      <div class="product-media" data-qv="${p.id}">
        ${renderMedia(p, p.nameEn, pack)}
        <span class="attr-badge ${p.badgeClass}">${p.badgeEn}</span>
      </div>
      <h3 class="product-title" data-qv="${p.id}">${p.nameEn}</h3>
      <div class="price-row">
        <span class="price-std">${fmt(pack.price)}</span>
        <span class="price-mrp">${fmt(pack.mrp)}</span>
      </div>
      <select class="variant-select" data-pack="${p.id}" aria-label="Pack size">${options}</select>
      ${action}
    </article>
  `;
}

function renderCatalog() {
  const q = state.search.trim().toLowerCase();
  const filtered = PRODUCTS.filter((p) => {
    const matchCat = state.category === 'all' || p.category === state.category;
    const matchQ = !q || p.nameEn.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const grid = document.getElementById('productGrid');
  if (!filtered.length) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px; background:#fff; border-radius:16px;"><h3>No products found</h3></div>`;
  } else {
    grid.innerHTML = filtered.map(buildProductCard).join('');
  }
}

function getTotals() {
  const sub = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  const ship = sub === 0 || sub >= FREE_SHIP ? 0 : SHIP_FEE;
  const total = sub + ship;
  const count = state.cart.reduce((s, i) => s + i.qty, 0);
  return { sub, ship, total, count };
}

function renderCart() {
  const { sub, ship, total, count } = getTotals();
  document.getElementById('cartBadge').textContent = count;

  const pct = Math.min(100, (sub / FREE_SHIP) * 100);
  document.getElementById('shippingBarFill').style.width = `${pct}%`;
  document.getElementById('shippingBarText').innerHTML =
    sub >= FREE_SHIP
      ? '🎉 Congrats! You unlocked <strong>FREE Shipping</strong>'
      : `Add ${fmt(FREE_SHIP - sub)} more for <strong>FREE Shipping</strong>`;

  const itemsEl = document.getElementById('cartItems');
  const footer = document.getElementById('cartFooter');
  if (!state.cart.length) {
    itemsEl.innerHTML = `<div style="text-align:center; padding:48px 16px; color:var(--text-muted);">Your spice bag is empty</div>`;
    footer.style.display = 'none';
    return;
  }
  footer.style.display = 'block';
  itemsEl.innerHTML = state.cart
    .map((item) => {
      const p = PRODUCTS.find((x) => x.id === item.pid);
      if (!p) return '';
      return `
        <div class="cart-item">
          <img src="${p.image}" alt="${p.nameEn}" />
          <div>
            <div style="display:flex; justify-content:space-between; gap:8px;">
              <span class="cart-item-title">${p.nameEn}</span>
              <button data-remove="${item.key}" style="font-size:0.75rem; color:var(--terracotta);">Remove</button>
            </div>
            <div class="cart-item-sub">${item.label}</div>
            <div style="display:flex; align-items:center; justify-content:space-between; margin-top:8px;">
              <div class="qty-stepper" style="width:96px;">
                <button type="button" style="width:28px; height:28px;" data-qty="-1" data-pid="${item.pid}" data-label="${item.label}">−</button>
                <span style="font-size:0.85rem;">${item.qty}</span>
                <button type="button" style="width:28px; height:28px;" data-qty="1" data-pid="${item.pid}" data-label="${item.label}">+</button>
              </div>
              <strong>${fmt(item.price * item.qty)}</strong>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  document.getElementById('subtotalVal').textContent = fmt(sub);
  document.getElementById('shippingVal').textContent = ship === 0 ? 'FREE' : fmt(ship);
  document.getElementById('totalVal').textContent = fmt(total);
  document.getElementById('checkoutPayable').textContent = fmt(total);
}

function addItem(pid) {
  const p = PRODUCTS.find((x) => x.id === pid);
  if (!p) return;
  const pack = p.packs[getPackIdx(p)];
  const key = `${pid}__${pack.label}`;
  const ex = state.cart.find((c) => c.key === key);
  if (ex) ex.qty += 1;
  else state.cart.push({ key, pid, label: pack.label, price: pack.price, qty: 1 });
  saveCart();
  renderCatalog();
  renderCart();
  toast(`${p.nameEn} added to bag`);
}

function changeQty(pid, label, delta) {
  const key = `${pid}__${label}`;
  const idx = state.cart.findIndex((c) => c.key === key);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
  saveCart();
  renderCatalog();
  renderCart();
}

function openQuickView(pid) {
  const p = PRODUCTS.find((x) => x.id === pid);
  if (!p) return;
  const pack = p.packs[getPackIdx(p)];
  const content = document.getElementById('quickViewContent');
  content.innerHTML = `
    <button class="icon-close modal-close-abs" id="qvCloseBtn">&times;</button>
    <div class="qv-grid">
      <div style="min-height:280px;">${renderMedia(p, p.nameEn, pack)}</div>
      <div class="qv-body">
        <span class="attr-badge ${p.badgeClass}" style="position:static; width:fit-content;">${p.badgeEn}</span>
        <h2 style="color:var(--forest); font-size:1.35rem; font-family:var(--font-display); font-weight:400;">${p.nameEn}</h2>
        <div class="price-row"><span class="price-std" style="font-size:1.25rem;">${fmt(pack.price)}</span><span class="price-mrp">${fmt(pack.mrp)}</span></div>
        <div class="qv-box"><strong>Ingredients:</strong> ${p.ingredientsEn}</div>
        <div class="qv-box"><strong>How to Use:</strong> ${p.usageEn}</div>
        <button class="btn btn-forest w-full" id="qvAddBtn">Add to Cart (${pack.label})</button>
      </div>
    </div>
  `;
  document.getElementById('quickViewBackdrop').classList.add('open');
  document.getElementById('qvCloseBtn').onclick = () => document.getElementById('quickViewBackdrop').classList.remove('open');
  document.getElementById('qvAddBtn').onclick = () => {
    addItem(pid);
    document.getElementById('quickViewBackdrop').classList.remove('open');
  };
}

document.addEventListener('DOMContentLoaded', () => {
  renderCatalog();
  renderCart();

  document.getElementById('searchToggleBtn').onclick = () => {
    document.getElementById('searchDropdown').classList.toggle('open');
    document.getElementById('searchInput').focus();
  };
  document.getElementById('searchCloseBtn').onclick = () => {
    document.getElementById('searchDropdown').classList.remove('open');
    state.search = '';
    document.getElementById('searchInput').value = '';
    renderCatalog();
  };
  document.getElementById('searchInput').oninput = (e) => {
    state.search = e.target.value;
    renderCatalog();
  };

  const toggleNav = (open) => {
    document.getElementById('mobileNav').classList.toggle('open', open);
    document.getElementById('mobileNavBackdrop').classList.toggle('open', open);
  };
  document.getElementById('menuOpenBtn').onclick = () => toggleNav(true);
  document.getElementById('menuCloseBtn').onclick = () => toggleNav(false);
  document.getElementById('mobileNavBackdrop').onclick = () => toggleNav(false);
  document.querySelectorAll('.mobile-nav-link').forEach((a) => (a.onclick = () => toggleNav(false)));

  const toggleCart = (open) => {
    document.getElementById('cartDrawer').classList.toggle('open', open);
    document.getElementById('cartBackdrop').classList.toggle('open', open);
  };
  document.getElementById('cartOpenBtn').onclick = () => toggleCart(true);
  document.getElementById('cartCloseBtn').onclick = () => toggleCart(false);
  document.getElementById('cartBackdrop').onclick = () => toggleCart(false);

  document.querySelectorAll('.cat-tab').forEach((btn) => {
    btn.onclick = () => {
      state.category = btn.dataset.category;
      document.querySelectorAll('.cat-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderCatalog();
    };
  });

  document.querySelectorAll('[data-jump-cat]').forEach((card) => {
    card.onclick = () => {
      const cat = card.dataset.jumpCat;
      state.category = cat;
      document.querySelectorAll('.cat-tab').forEach((b) => b.classList.toggle('active', b.dataset.category === cat));
      renderCatalog();
      document.getElementById('top-picks').scrollIntoView({ behavior: 'smooth' });
    };
  });

  const resetBtn = document.getElementById('resetFilterLink');
  if (resetBtn) {
    resetBtn.onclick = () => {
      state.category = 'all';
      document.querySelectorAll('.cat-tab').forEach((b) => b.classList.toggle('active', b.dataset.category === 'all'));
      renderCatalog();
    };
  }

  document.body.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-pack]');
    if (sel) {
      state.selectedPack[sel.dataset.pack] = Number(sel.value);
      renderCatalog();
    }
  });

  document.body.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-add]');
    if (addBtn) return addItem(addBtn.dataset.add);

    const qtyBtn = e.target.closest('[data-qty]');
    if (qtyBtn) return changeQty(qtyBtn.dataset.pid, qtyBtn.dataset.label, Number(qtyBtn.dataset.qty));

    const rem = e.target.closest('[data-remove]');
    if (rem) {
      state.cart = state.cart.filter((c) => c.key !== rem.dataset.remove);
      saveCart();
      renderCatalog();
      renderCart();
      return;
    }

    const qv = e.target.closest('[data-qv]');
    if (qv) return openQuickView(qv.dataset.qv);
  });

  document.getElementById('quickViewBackdrop').onclick = (e) => {
    if (e.target.id === 'quickViewBackdrop') e.target.classList.remove('open');
  };

  document.getElementById('checkoutOpenBtn').onclick = () => {
    toggleCart(false);
    document.getElementById('checkoutFormView').style.display = 'block';
    document.getElementById('checkoutSuccessView').style.display = 'none';
    document.getElementById('checkoutBackdrop').classList.add('open');
  };
  document.getElementById('checkoutCloseBtn').onclick = () => document.getElementById('checkoutBackdrop').classList.remove('open');

  document.querySelectorAll('.pay-opt').forEach((btn) => {
    btn.onclick = () => {
      state.pay = btn.dataset.pay;
      document.querySelectorAll('.pay-opt').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    };
  });

  document.getElementById('checkoutForm').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.textContent : 'Place Order';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Processing Order...';
    }

    const customer = {
      name: document.getElementById('custName').value.trim(),
      phone: document.getElementById('custPhone').value.trim(),
      address: document.getElementById('custAddress').value.trim(),
      city: document.getElementById('custCity').value.trim(),
      pin: document.getElementById('custPin').value.trim()
    };

    const items = state.cart.map((c) => {
      const prod = PRODUCTS.find((p) => p.id === c.pid);
      return {
        id: c.pid,
        name: prod ? prod.nameEn : c.pid,
        label: c.label,
        price: c.price,
        qty: c.qty
      };
    });

    const { sub, ship, total, count } = getTotals();
    const payload = {
      source: 'sacho-swad-web',
      timestamp: new Date().toISOString(),
      customer,
      items,
      subtotal: sub,
      shipping: ship,
      total,
      paymentMethod: state.pay
    };

    const n8nRes = await postToN8n(N8N_CONFIG.orderPath, payload);
    const orderId = (n8nRes && n8nRes.ok && n8nRes.orderId)
      ? n8nRes.orderId
      : '#SR-' + Math.floor(1000 + Math.random() * 9000);
    const waUrl = (n8nRes && n8nRes.whatsappUrl)
      ? n8nRes.whatsappUrl
      : buildWhatsAppOrderUrl(orderId, customer, items, sub, ship, total, state.pay);

    document.getElementById('orderIdText').textContent = orderId;
    const badge = document.getElementById('orderSyncBadge');
    if (badge) {
      badge.style.display = 'inline-block';
      if (n8nRes && n8nRes.ok) {
        badge.textContent = 'Synced via n8n Automation';
        badge.style.background = '#e8f5e9';
        badge.style.color = '#1b5e20';
      } else {
        badge.textContent = 'Saved Locally · Tap below to send on WhatsApp';
        badge.style.background = '#fff8e1';
        badge.style.color = '#7c5300';
      }
    }

    const waBtn = document.getElementById('whatsappOrderBtn');
    if (waBtn) waBtn.href = waUrl;

    const summaryBox = document.getElementById('orderSummaryBox');
    summaryBox.textContent = '';
    const appendLine = (label, value, suffix = '') => {
      const line = document.createElement('div');
      line.append(label);
      const strong = document.createElement('strong');
      strong.textContent = value;
      line.append(strong);
      if (suffix) line.append(suffix);
      summaryBox.append(line);
    };
    appendLine('Customer: ', customer.name);
    const cityLine = document.createElement('div');
    cityLine.textContent = `City: ${customer.city} (${customer.pin})`;
    summaryBox.append(cityLine);
    appendLine(`Items: ${count} · Total: `, fmt(total), ` (${state.pay})`);

    document.getElementById('checkoutFormView').style.display = 'none';
    document.getElementById('checkoutSuccessView').style.display = 'block';

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = originalBtnText;
    }

    state.cart = [];
    saveCart();
    renderCatalog();
    renderCart();
  };

  document.getElementById('doneOrderBtn').onclick = () => {
    document.getElementById('checkoutBackdrop').classList.remove('open');
    document.getElementById('checkoutForm').reset();
  };

  const newsletterForm = document.getElementById('newsletterForm');
  if (newsletterForm) {
    newsletterForm.onsubmit = async (e) => {
      e.preventDefault();
      const input = document.getElementById('newsletterEmail');
      const email = input.value.trim();
      const btn = newsletterForm.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;

      const n8nRes = await postToN8n(N8N_CONFIG.newsletterPath, {
        email,
        source: 'sacho-swad-web',
        timestamp: new Date().toISOString()
      });

      if (btn) btn.disabled = false;
      if (n8nRes && n8nRes.ok) {
        input.value = '';
        toast('Subscribed via n8n! Thank you.');
      } else if (n8nRes && n8nRes.status === 'invalid_email') {
        toast('Please enter a valid email address.');
      } else {
        input.value = '';
        toast('Thank you for subscribing to Sacho Swad!');
      }
    };
  }
});
