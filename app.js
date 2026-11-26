const S = {
  screen: 'intro',
  salary: 20000,
  sso: true,
  company: 'basic', // none | basic | custom
  companyAmount: 30000,
  cart: [],          // { id, name, icon, price }
  ins: new Set(),    // ids ของโค้ดประกันที่เลือกซื้อ
};

const baht = n => (n < 0 ? '−฿' : '฿') + Math.round(Math.abs(n)).toLocaleString('th-TH');
const ico = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const months = n => (n / S.salary).toLocaleString('th-TH', { maximumFractionDigits: 1 });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// จำนวนเงินเป็นตัวเลข หรือ { salaryMonths } (ดู data.js)
const amount = (v, salary) => (typeof v === 'object' ? v.salaryMonths * salary : v) || 0;

// โค้ดส่วนลดที่ใช้อยู่ตอนนี้
function activeDiscounts(s) {
  return DATA.discounts.flatMap(d => {
    if (d.kind === 'sso') return s.sso ? [d] : [];
    if (d.kind === 'company') {
      if (s.company === 'none') return [];
      if (s.company === 'custom') return [{ ...d, covers: { ipd: s.companyAmount, accident: s.companyAmount } }];
      return [d];
    }
    return s.ins.has(d.id) ? [d] : [];
  });
}

// คำนวณทั้งหมด: ค่าส่งแต่ละความเสี่ยง, ส่วนลด, gap, งบ
function calc(s) {
  const ds = activeDiscounts(s);
  const risks = DATA.risks.map(r => {
    const cost = amount(r.cost, s.salary);
    let left = cost;
    const lines = [];
    for (const d of ds) {
      if (!(r.id in d.covers) || left <= 0) continue;
      const cut = Math.min(left, amount(d.covers[r.id], s.salary));
      if (cut > 0) { lines.push({ id: d.id, name: d.name, cut }); left -= cut; }
    }
    return { ...r, cost, lines, gap: left };
  });
  const cartTotal = s.cart.reduce((t, i) => t + (+i.price || 0), 0);
  const premiums = ds.reduce((t, d) => t + d.premium, 0);
  return {
    risks, cartTotal, premiums,
    spend: cartTotal + premiums,
    budgetLeft: s.salary - cartTotal - premiums,
    totalRisk: risks.reduce((t, r) => t + r.cost, 0),
    totalGap: risks.reduce((t, r) => t + r.gap, 0),
  };
}

// ส่วนลดรวมของโค้ดหนึ่งตัว ข้ามทุกความเสี่ยง
const saved = (c, id) => c.risks.reduce((t, r) => t + r.lines.filter(l => l.id === id).reduce((u, l) => u + l.cut, 0), 0);

// self-check ตรรกะคำนวณ
(() => {
  const t = calc({ salary: 20000, sso: false, company: 'custom', companyAmount: 100000, cart: [{ price: 5000 }], ins: new Set() });
  console.assert(t.risks.find(r => r.id === 'ipd').gap === 0, 'วงเงินบริษัทเกินค่าส่ง ต้องเหลือ gap 0 ไม่ติดลบ');
  console.assert(t.budgetLeft === 15000, 'งบคงเหลือ = เงินเดือน - ตะกร้า');
  const u = calc({ salary: 20000, sso: false, company: 'none', cart: [], ins: new Set(['incomeins']) });
  console.assert(u.risks.find(r => r.id === 'income').gap === 120000 && u.premiums === 400, 'salaryMonths ต้องคูณเงินเดือน');
  const v = calc({ salary: 20000, sso: true, company: 'basic', cart: [], ins: new Set(['health']) });
  console.assert(['sso', 'company', 'health'].reduce((t, id) => t + saved(v, id), 0) === v.totalRisk - v.totalGap, 'ส่วนลดรวมต้องเท่ากับค่าความเสี่ยงที่ลดได้');
})();

const app = document.getElementById('app');
const go = screen => {
  const swap = () => { S.screen = screen; render(); scrollTo(0, 0); };
  // ออกจากหน้าแรกแบบ transition ถ้า browser รองรับ ไม่งั้นสลับทันที
  const animate = S.screen === 'intro' && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (animate) document.startViewTransition(swap).ready.catch(() => {}); // ถูกยกเลิก (เช่นแท็บซ่อน) ก็ยังสลับหน้าตามปกติ
  else swap();
};

// selector ที่หา element เดิมได้อีกหลัง render (innerHTML ทำให้ focus หาย)
function focusKey(el) {
  if (!el || !app.contains(el)) return null;
  if (el.id) return '#' + el.id;
  const a = [...el.attributes].find(a => a.name.startsWith('data-'));
  if (a) return `[${a.name}="${CSS.escape(a.value)}"]`;
  if (el.form?.id) return `#${el.form.id} ` + (el.name ? `[name="${el.name}"]` : 'button');
  return null;
}

function render() {
  const key = focusKey(document.activeElement), y = scrollY;
  app.innerHTML = { intro: introView, profile: profileView, shop: shopView, checkout: checkoutView }[S.screen]();
  scrollTo(0, y);
  if (key) app.querySelector(key)?.focus({ preventScroll: true });
  // live region อยู่นอก #app จึงไม่โดนแทนที่ ประกาศงบ/gap เมื่อเปลี่ยน
  if (S.screen !== 'profile') {
    const c = calc(S);
    document.getElementById('status').textContent =
      `งบคงเหลือ ${baht(c.budgetLeft)}` + (S.screen === 'checkout' ? ` · gap ที่ต้องจ่าย ${baht(c.totalGap)}` : '');
  }
}

function introView() {
  return `
  <div class="intro">
    <div class="intro-body">
      <p class="intro-brand">${ico('shopping-bag')}ProtectTheGap</p>
      <h1>ถ้าพรุ่งนี้ป่วยหรือเกิดอุบัติเหตุ คุณจ่ายไหวไหม?</h1>
      <p>ทดลองใช้เงินเดือนแล้วดูว่าประกันสังคมกับสวัสดิการบริษัทช่วยได้แค่ไหน ส่วนที่เหลือคุณต้องจ่ายเองเท่าไหร่</p>
    </div>
    <div class="intro-foot">
      <button class="btn" data-go="profile">เริ่มเลย</button>
      <p>ใช้เวลา 3 นาที · ไม่ต้องสมัคร · ไม่ขายประกัน</p>
    </div>
  </div>`;
}

function profileView() {
  const radio = (name, val, text) =>
    `<label><input type="radio" name="${name}" value="${val}" ${String(S[name]) === val ? 'checked' : ''}>${text}</label>`;
  return `
  <header><h1>${ico('shopping-bag')}ProtectTheGap</h1></header>
  <section>
    <h2>เงินเดือนแรกมาแล้ว! ช้อปให้สุด…แต่อย่าลืมค่าความเสี่ยง</h2>
    <p class="hint">กรอก 3 ข้อ ใช้เวลาไม่ถึง 30 วินาที</p>
    <form id="profile">
      <label for="salary">เงินเดือน (บาท)</label>
      <input id="salary" name="salary" type="number" min="1" inputmode="numeric" required value="${S.salary}">
      <label>มีประกันสังคม (ม.33) ไหม</label>
      <div class="choices">${radio('sso', 'true', 'มี')}${radio('sso', 'false', 'ไม่มี')}</div>
      <label>สวัสดิการค่ารักษาจากบริษัท</label>
      <div class="choices">${radio('company', 'none', 'ไม่มี')}${radio('company', 'basic', 'มีแบบพื้นฐาน')}${radio('company', 'custom', 'รู้วงเงิน')}</div>
      <div id="customBox" ${S.company === 'custom' ? '' : 'hidden'}>
        <label for="companyAmount">วงเงินค่ารักษาต่อปี (บาท)</label>
        <input id="companyAmount" name="companyAmount" type="number" min="0" inputmode="numeric" value="${S.companyAmount}">
      </div>
    </form>
  </section>
  <div class="bottom"><div class="inner"><button class="btn" form="profile">เริ่มช้อป →</button></div></div>`;
}

function shopView() {
  const inCart = id => S.cart.some(i => i.id === id);
  const c = calc(S);
  return `
  <header><h1>${ico('shopping-bag')}ProtectTheGap</h1><button data-go="profile">แก้ข้อมูล</button></header>
  <section><h2>สิ่งที่ต้องจ่ายในเดือนนี้</h2><p class="hint">ราคาเป็นรายเดือน แก้ราคาได้ตอนชำระเงิน</p></section>
  <div class="grid">
    ${DATA.products.map(p => `
      <div class="card">
        <div class="pic">${ico(p.icon)}</div>
        <div class="name">${esc(p.name)}</div>
        <div class="price">${baht(p.price)}<span class="muted">/เดือน</span></div>
        <button data-toggle="${p.id}" class="${inCart(p.id) ? 'in' : ''}" aria-pressed="${inCart(p.id)}">${inCart(p.id) ? ico('check') + 'อยู่ในตะกร้า' : ico('plus') + 'ใส่ตะกร้า'}</button>
      </div>`).join('')}
  </div>
  <section>
    <h2>เพิ่มของเอง</h2>
    <form id="custom" class="choices">
      <input name="name" type="text" placeholder="ชื่อสินค้า" required aria-label="ชื่อสินค้า" style="flex:2">
      <input name="price" type="number" min="0" inputmode="numeric" placeholder="฿/เดือน" required aria-label="ราคาต่อเดือน" style="flex:1">
      <button class="btn" style="margin-top:0;width:auto;padding:0 16px">${ico('plus')}ใส่ตะกร้า</button>
    </form>
  </section>
  <div class="bottom"><div class="inner">
    ${budgetBar(c)}
    <button class="btn" data-go="checkout" ${S.cart.length ? '' : 'disabled'}>${ico('shopping-cart')}ตะกร้า (${S.cart.length}) ${baht(c.cartTotal)} · ชำระเงิน</button>
  </div></div>`;
}

function budgetBar(c) {
  const pct = Math.max(0, (c.budgetLeft / S.salary) * 100); // แถบ = ส่วนที่เหลือ ตรงกับป้าย "งบคงเหลือ"
  return `<div class="bar ${c.budgetLeft < 0 ? 'bad' : ''}">
    <div class="lbl"><span>${ico('wallet')}งบคงเหลือ</span><b class="money">${baht(c.budgetLeft)} / ${baht(S.salary)}</b></div>
    <div class="track"><div class="fill" style="width:${pct}%"></div></div></div>`;
}

function gapBar(c) {
  const pct = c.totalRisk ? (c.totalGap / c.totalRisk) * 100 : 0;
  return `<div class="bar ${c.totalGap > 0 ? 'bad' : ''}">
    <div class="lbl"><span>${ico('heart-crack')}gap ที่ต้องจ่าย</span><b class="money">${baht(c.totalGap)}</b></div>
    <div class="track"><div class="fill" style="width:${pct}%"></div></div></div>`;
}

function checkoutView() {
  const c = calc(S);
  const free = activeDiscounts(S).filter(d => d.premium === 0);
  const insurance = DATA.discounts.filter(d => d.kind === 'insurance');
  const coversText = d => DATA.risks.filter(r => r.id in d.covers).map(r => r.name).join(', ');
  return `
  <header><button data-go="shop" aria-label="กลับไปช้อป">${ico('arrow-left')}</button><h1>ทำการสั่งซื้อ</h1></header>

  <section>
    <h2>${ico('shopping-cart')}สินค้า (รายเดือน)</h2>
    ${S.cart.map((i, n) => `
      <div class="row">
        <span class="ic">${ico(i.icon)}</span>
        <span class="grow">${esc(i.name)}</span>
        <input type="number" min="0" inputmode="numeric" value="${i.price}" data-price="${n}" aria-label="ราคา ${esc(i.name)}">
        <button class="x" data-remove="${n}" aria-label="ลบ ${esc(i.name)}">${ico('x')}</button>
      </div>`).join('') || '<p class="hint">ตะกร้าว่าง</p>'}
    <div class="row"><span class="grow"><b>รวมค่าสินค้า</b></span><b class="money">${baht(c.cartTotal)}/เดือน</b></div>
  </section>

  <section>
    <h2>${ico('heart-crack')}ค่าความเสี่ยงที่ first jobber อาจเจอ</h2>
    <p class="hint">ค่าความเสี่ยงไม่ได้มาทุกเดือน แต่ถ้าเกิดเรื่องขึ้น จะมาเป็นบิลก้อนนี้ แตะ "เกิดอะไรขึ้นได้บ้าง" เพื่อดูตัวอย่าง</p>
    <div class="risk-total"><span>รวม ถ้าเกิดครบทุกเรื่อง<small>= เงินเดือนคุณ ${months(c.totalRisk)} เดือน</small></span><b class="money">${baht(c.totalRisk)}</b></div>
    ${c.risks.map(r => `
      <div class="risk">
        <div class="top">${ico(r.icon)}<span>${r.name}</span><span class="money">${baht(r.cost)}</span></div>
        <details><summary>${ico('info')}เกิดอะไรขึ้นได้บ้าง</summary>${r.desc}</details>
        ${r.lines.map(l => `<div class="line"><span>${ico('ticket')}${l.name}</span><span class="money">−${baht(l.cut)}</span></div>`).join('')}
        <div class="own ${r.gap > 0 ? 'bad' : 'green'}"><span>${r.gap > 0 ? 'คุณจ่ายเอง' : ico('check') + ' ครอบคลุมแล้ว'}</span><span class="money">${baht(r.gap)}</span></div>
      </div>`).join('')}
  </section>

  <section>
    <h2>${ico('ticket')}โค้ดส่วนลดค่าความเสี่ยง</h2>
    <p class="hint">โค้ดฟรีใช้ให้อัตโนมัติ แต่ลดค่าความเสี่ยงได้แค่บางส่วน</p>
    ${free.map(d => `
      <div class="voucher">${ico(d.icon)}
        <div class="grow">${d.name}<small>ลด: ${coversText(d)}</small></div><span class="free">${ico('check')}ฟรี · ใช้แล้ว</span></div>`).join('') || '<p class="hint">คุณยังไม่มีโค้ดฟรี</p>'}
    <p class="hint" style="margin-top:12px">โค้ดประกันต้องจ่าย "ค่าโค้ด" ทุกเดือน และค่าโค้ดจะบวกเข้ายอดรายเดือน</p>
    ${insurance.map(d => `
      <div class="voucher">${ico(d.icon)}
        <div class="grow">${d.name}<small>ลด: ${coversText(d)} · ${baht(d.premium)}/เดือน</small></div>
        <button data-ins="${d.id}" class="${S.ins.has(d.id) ? 'on' : ''}" aria-pressed="${S.ins.has(d.id)}">${S.ins.has(d.id) ? ico('check') + 'ซื้อแล้ว' : 'ซื้อโค้ด'}</button>
      </div>`).join('')}
  </section>

  <section>
    <div class="row"><span class="grow">ค่าสินค้า</span><span class="money">${baht(c.cartTotal)}</span></div>
    <div class="row"><span class="grow">ค่าโค้ดประกัน</span><span class="money">${baht(c.premiums)}</span></div>
    <div class="row"><span class="grow"><b>ยอดรวมต่อเดือน</b></span><b class="money">${baht(c.spend)}</b></div>
  </section>

  <div class="bottom"><div class="inner">
    ${budgetBar(c)}${gapBar(c)}
    <button class="btn" data-confirm>ยืนยันคำสั่งซื้อ</button>
  </div></div>`;
}

// mode 'none' = ไม่มีความคุ้มครองเลย (ไม่มีประกันสังคม บริษัท และโค้ดประกัน) ไว้เทียบกับแบบที่เลือก
function showSummary(mode = 'mine') {
  const none = mode === 'none';
  const st = none ? { ...S, sso: false, company: 'none', ins: new Set() } : S;
  const c = calc(st);
  const worst = [...c.risks].sort((a, b) => b.gap - a.gap)[0];
  const priciest = [...S.cart].sort((a, b) => b.price - a.price)[0];
  const tips = [];
  if (none) tips.push(`แบบที่คุณเลือกช่วยให้ gap น้อยกว่านี้ ${baht(c.totalGap - calc(S).totalGap)}`);
  if (c.budgetLeft < 0) tips.push(`ใช้เกินเงินเดือน ${baht(-c.budgetLeft)}` + (priciest ? ` ลองตัด "${esc(priciest.name)}" ออกดูไหม` : ''));
  if (worst.gap > 0) tips.push(`ถ้าเกิด "${worst.name}" คุณต้องจ่ายเอง ${baht(worst.gap)} เท่ากับเงินเดือน ${months(worst.gap)} เดือน`);
  if (!none && c.budgetLeft >= 0 && worst.gap > 0) tips.push(`ยังมีงบเหลือ ${baht(c.budgetLeft)}/เดือน ลองดูว่าโค้ดประกันตัวไหนช่วยลด gap ได้`);
  if (c.budgetLeft >= 0 && c.totalGap === 0) tips.push('ครอบคลุมครบและไม่เกินงบ แต่ชีวิตจริงยังควรมีเงินสำรองฉุกเฉิน 3–6 เดือน');
  tips.push('ไม่จำเป็นต้องอุด gap ให้เป็น 0 ทุกช่อง ให้เริ่มจากความเสี่ยงที่เกิดบ่อยและบิลแพงก่อน');
  const dlg = document.getElementById('summary');
  dlg.innerHTML = `
   <div class="sum-body">
    <h2 id="sumTitle">${none ? 'ถ้าไม่มีประกันอะไรเลย' : 'สรุปคำสั่งซื้อ'}</h2>
    <p>gap ที่ต้องจ่าย</p>
    <div class="big money ${c.totalGap > 0 ? 'red' : 'green'}">${baht(c.totalGap)}</div>
    ${c.totalGap > 0 ? `<p class="muted">= เงินเดือนคุณ ${months(c.totalGap)} เดือน</p>` : ''}
    <div class="sum-break">
      <div class="row"><span class="grow">ค่าความเสี่ยง ถ้าเกิดครบทุกเรื่อง</span><span class="money">${baht(c.totalRisk)}</span></div>
      ${activeDiscounts(st).map(d => `<div class="row cut"><span class="grow">${ico('ticket')}${d.name}${d.premium ? `<small>ค่าโค้ด ${baht(d.premium)}/เดือน</small>` : '<small>ฟรี</small>'}</span><span class="money">−${baht(saved(c, d.id))}</span></div>`).join('')}
      <div class="row total"><span class="grow">ช่วยลดไปทั้งหมด</span><span class="money">−${baht(c.totalRisk - c.totalGap)}</span></div>
    </div>
    <p>งบคงเหลือต่อเดือน <b class="money ${c.budgetLeft < 0 ? 'red' : 'green'}">${baht(c.budgetLeft)}</b></p>
    <button class="btn ghost sum-toggle" data-scenario="${none ? 'mine' : 'none'}">${none ? 'กลับไปดูแบบที่คุณเลือก' : 'เปรียบเทียบ ถ้าไม่มีประกันอะไรเลย'}</button>
    <ul>${tips.map(t => `<li>${t}</li>`).join('')}</ul>
    <p class="muted">เพื่อการศึกษาเท่านั้น ไม่ใช่คำแนะนำให้ซื้อผลิตภัณฑ์ใด${DATA.isTestData ? ' · ตัวเลขทดสอบ' : ''}</p>
   </div>
   <div class="sum-foot">
    <button class="btn" data-close>กลับไปปรับตะกร้า</button>
    <button class="btn ghost" data-restart>ลองเล่นใหม่</button>
   </div>`;
  dlg.classList.toggle('none', none);
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.sum-body').scrollTop = 0;
  if (mode !== 'mine' || dlg.dataset.mode) dlg.querySelector('[data-scenario]').focus();
  dlg.dataset.mode = mode;
}

app.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  if (e.target.id === 'profile') {
    S.salary = Math.max(1, +f.get('salary'));
    S.sso = f.get('sso') === 'true';
    S.company = f.get('company');
    S.companyAmount = Math.max(0, +f.get('companyAmount') || 0);
    go('shop');
  } else if (e.target.id === 'custom') {
    S.cart.push({ id: 'c' + Date.now(), name: f.get('name').trim(), icon: 'shopping-bag', price: Math.max(0, +f.get('price')) });
    render();
  }
});

app.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'company') document.getElementById('customBox').hidden = t.value !== 'custom';
  if (t.dataset.price) { S.cart[t.dataset.price].price = Math.max(0, +t.value || 0); render(); }
});

app.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.go) go(d.go);
  else if (d.toggle) {
    const i = S.cart.findIndex(x => x.id === d.toggle);
    i >= 0 ? S.cart.splice(i, 1) : S.cart.push({ ...DATA.products.find(p => p.id === d.toggle) });
    render();
  } else if (d.remove) { S.cart.splice(d.remove, 1); render(); }
  else if (d.ins) { S.ins.has(d.ins) ? S.ins.delete(d.ins) : S.ins.add(d.ins); render(); }
  else if ('confirm' in d) { delete document.getElementById('summary').dataset.mode; showSummary(); }
});

document.getElementById('summary').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) e.currentTarget.close();
  const sc = e.target.closest('[data-scenario]');
  if (sc) showSummary(sc.dataset.scenario);
  if (e.target.closest('[data-restart]')) {
    e.currentTarget.close();
    Object.assign(S, { salary: 20000, sso: true, company: 'basic', companyAmount: 30000, cart: [], ins: new Set() });
    go('intro');
  }
});

render();
