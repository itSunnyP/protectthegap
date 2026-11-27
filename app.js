const S = {
  screen: 'intro',
  salary: 20000,
  // คำตอบในหน้าแรกเริ่มว่าง ผู้ใช้ต้องเลือกเอง
  rights: null,      // sso | gold | unsure
  hospital: null,    // rights | private (รพ.นอกสิทธิ กรณีไม่ฉุกเฉิน)
  company: null,     // none | basic (มีแต่ไม่รู้วงเงิน) | custom | unsure
  companyAmount: 30000,
  savings: null,
  quit: false,       // ลองดู "ถ้าลาออกเดือนหน้า" = สวัสดิการบริษัทหาย
  accident: 'road',  // road | home (ล้มที่บ้าน พ.ร.บ.รถใช้ไม่ได้)
  cart: [],          // { id, name, icon, price }
  ins: new Set(),    // ids ของประกันที่ลองเพิ่ม
};

const baht = n => (n < 0 ? '−฿' : '฿') + Math.round(Math.abs(n)).toLocaleString('th-TH');
const ico = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtMonths = n => n.toLocaleString('th-TH', { maximumFractionDigits: 1 });
// จำนวนเงินเป็นตัวเลข, { salaryMonths } หรือ { wagePct, wageCap, months } (ดู data.js)
const amount = (v, salary) => (typeof v !== 'object' ? v
  : 'wagePct' in v ? v.wagePct * Math.min(salary, v.wageCap) * v.months : v.salaryMonths * salary) || 0;
// ยอดที่เพิ่มขึ้นเพราะลาออก แยกทีละสถานการณ์ (ไม่บวกรวม)
const quitText = c => {
  const base = calc({ ...S, quit: false });
  const up = c.risks.filter((r, i) => r.gap > base.risks[i].gap).map((r, i) => `${r.name} +${baht(r.gap - base.risks.find(b => b.id === r.id).gap)}`);
  return up.length ? up.join(' · ') : 'ยอดไม่เปลี่ยน สิทธิที่เหลือยังครอบคลุมเท่าเดิม';
};
const isIncome = r => r.id === 'income';
const gapLabel = r => (isIncome(r) ? `รายได้ที่หายไปใน ${r.months} เดือน หลังหักเงินชดเชยและเงินเก็บ` : 'ค่ารักษาที่ต้องจ่ายเองต่อเหตุการณ์');
const pct = r => (r.cost ? Math.round((r.gap / r.cost) * 100) : 0);
// เรื่องที่หนักที่สุด = gap มากที่สุด (แต่ละเรื่องเป็นคนละสถานการณ์ ไม่บวกรวม)
const worstOf = c => c.risks.reduce((a, r) => (r.gap > a.gap ? r : a), c.risks[0]);
// "มี แต่ไม่รู้วงเงิน": ไม่หักให้ แต่บอกยอดถ้าเบิกได้ตามวงเงินตัวอย่าง (null = ไม่เกี่ยว)
const companyEx = DATA.discounts.find(d => d.id === 'company').covers;
const unknownCo = r => (S.company === 'basic' && !S.quit && r.id in companyEx && r.gap > 0
  ? { amount: companyEx[r.id], left: Math.max(0, r.gap - companyEx[r.id]) } : null);
// ถ้ารายได้หาย เงินเก็บจ่ายรายจ่ายต่อเดือน (ตะกร้า + ค่าโค้ด) ได้กี่เดือน
const savingsMonths = c => (c.spend ? (S.savings || 0) / c.spend : Infinity);

// โค้ดส่วนลดที่ใช้อยู่ตอนนี้
function activeDiscounts(s) {
  return DATA.discounts.flatMap(d => {
    if (d.kind === 'rights') {
      if (d.id !== s.rights) return [];
      // ลาออก: เงินทดแทนการขาดรายได้หายไป (ไม่มีค่าจ้างให้ขาด) เหลือสิทธิค่ารักษา 6 เดือน
      const covers = { ...d.covers };
      if (s.quit) delete covers.income;
      // ไป รพ.นอกสิทธิ สิทธิรักษาใช้ไม่ได้ เหลือแค่เงินชดเชยรายได้
      if (s.hospital === 'private') { for (const k of Object.keys(covers)) if (k !== 'income') delete covers[k]; }
      return Object.keys(covers).length ? [{ ...d, covers }] : [];
    }
    // law = สิทธิตามกฎหมายที่ไม่ต้องซื้อ (rights = ใช้ได้เฉพาะสิทธินั้น, employer = หายเมื่อลาออก)
    if (d.kind === 'law') return (!d.rights || d.rights === s.rights) && !(d.employer && s.quit) && !(d.road && s.accident === 'home') ? [d] : [];
    if (d.kind === 'company') {
      // ไม่รู้วงเงิน (basic) ไม่หัก ดู unknownCo
      if (s.company !== 'custom' || s.quit) return [];
      return [{ ...d, covers: { ipd: s.companyAmount, accident: s.companyAmount } }];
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
      const cut = d.covers[r.id] === 'full' ? left : Math.min(left, amount(d.covers[r.id], s.salary));
      if (cut > 0) { lines.push({ id: d.id, name: d.name, cut, note: d.notes?.[r.id] }); left -= cut; }
    }
    // เงินเก็บหักเป็นอย่างสุดท้าย (สูตรโจทย์: ความเสียหาย − สิทธิ − สวัสดิการ − ประกัน − เงินสำรอง)
    const own = Math.min(left, Math.max(0, +s.savings || 0));
    if (own > 0) { lines.push({ id: 'savings', name: 'เงินเก็บของคุณ', cut: own }); left -= own; }
    const home = r.homeName && s.accident === 'home';
    return { ...r, name: home ? r.homeName : r.name, desc: home ? r.homeDesc : r.desc, cost, lines, gap: left };
  });
  const cartTotal = s.cart.reduce((t, i) => t + (+i.price || 0), 0);
  const premiums = ds.reduce((t, d) => t + d.premium, 0);
  return {
    risks, cartTotal, premiums,
    spend: cartTotal + premiums,
    budgetLeft: s.salary - cartTotal - premiums,
  };
}

// self-check ตรรกะคำนวณ
(() => {
  const g = (c, id) => c.risks.find(r => r.id === id).gap;
  const t = calc({ salary: 20000, rights: 'unsure', company: 'custom', companyAmount: 100000, cart: [{ price: 5000 }], ins: new Set() });
  console.assert(g(t, 'ipd') === 0, 'วงเงินบริษัทเกินค่าส่ง ต้องเหลือ gap 0 ไม่ติดลบ');
  console.assert(t.budgetLeft === 15000, 'งบคงเหลือ = เงินเดือน - ตะกร้า');
  const u = calc({ salary: 20000, rights: 'unsure', company: 'none', cart: [], ins: new Set(['hb']) });
  console.assert(g(u, 'income') === 60000 - 4000 && u.premiums === 125, 'ชดเชยรายวันจ่ายแค่วันนอน รพ.');
  const v = calc({ salary: 20000, rights: 'sso', hospital: 'rights', company: 'none', cart: [], ins: new Set() });
  console.assert(g(v, 'ci') === 0 && g(v, 'income') === 60000 - 20000 - 17500, 'รพ.ตามสิทธิ: ค่ารักษาครบ, ขาดรายได้ = 3 เดือน − นายจ้าง 1 เดือน − 50% × min(เงินเดือน, เพดาน) × 2');
  const w = calc({ salary: 20000, rights: 'sso', hospital: 'private', company: 'none', cart: [], ins: new Set() });
  console.assert(g(w, 'ipd') === 59000 && g(w, 'income') === 22500, 'รพ.นอกสิทธิ: ประกันสังคมเหลือแค่ชดเชยรายได้');
  const x = calc({ salary: 20000, rights: 'unsure', company: 'basic', accident: 'home', cart: [], ins: new Set() });
  console.assert(g(x, 'ipd') === 59000 && g(x, 'accident') === 60000, 'ไม่รู้วงเงินบริษัทไม่หัก, ล้มที่บ้านไม่มี พ.ร.บ.');
  const q = calc({ salary: 20000, rights: 'sso', hospital: 'rights', company: 'none', quit: true, cart: [], ins: new Set() });
  console.assert(g(q, 'ipd') === 0 && g(q, 'income') === 60000, 'ลาออก: ค่ารักษายังได้ แต่ไม่มีค่าจ้างวันลาป่วยและเงินทดแทน');
  const sv = calc({ salary: 20000, rights: 'unsure', company: 'none', savings: 50000, cart: [], ins: new Set() });
  console.assert(g(sv, 'ci') === 950000 && g(sv, 'ipd') === 9000, 'เงินเก็บหักทุกสถานการณ์แยกกัน');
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
      `งบคงเหลือ ${baht(c.budgetLeft)}` + (S.screen === 'checkout' ? ` · เรื่องที่หนักที่สุด ${worstOf(c).name} จ่ายเอง ${baht(worstOf(c).gap)}` : '');
  }
}

function introView() {
  return `
  <div class="intro">
    <div class="intro-body">
      <p class="intro-brand">${ico('shopping-cart')}GapCart</p>
      <h1>ถ้าพรุ่งนี้ป่วยหรือเกิดอุบัติเหตุ คุณจ่ายไหวไหม?</h1>
      <p>ทดลองใช้เงินเดือนแล้วดูว่าประกันสังคมกับสวัสดิการบริษัทช่วยได้แค่ไหน ส่วนที่เหลือคุณต้องจ่ายเองเท่าไหร่</p>
    </div>
    <div class="intro-foot">
      <button class="btn" data-go="profile">เริ่มเลย</button>
      <p>ใช้เวลา 3 นาที · ไม่ต้องสมัคร · ไม่ขายประกัน</p>
      <p>ตัวเลขที่กรอกคำนวณบนเครื่องของคุณเท่านั้น ไม่ถูกส่งหรือเก็บไว้ที่ไหน</p>
      ${DATA.forms.pre ? `<p><a href="${esc(DATA.forms.pre)}" target="_blank" rel="noopener">ตอบแบบสอบถามก่อนเริ่ม (1 นาที)</a></p>` : ''}
    </div>
  </div>`;
}

function profileView() {
  const radio = (name, val, text) =>
    `<label><input type="radio" name="${name}" value="${val}" required ${String(S[name]) === val ? 'checked' : ''}>${text}</label>`;
  return `
  <header><h1>${ico('shopping-cart')}GapCart</h1></header>
  <section>
    <h2 style="display:block">เงินเดือนแรกมาแล้ว!<br>มาดูกันว่าถ้าเจ็บป่วย คุณพร้อมแค่ไหน</h2>
    <p class="hint">กรอก 5 ข้อ ใช้เวลาไม่ถึง 30 วินาที</p>
    <form id="profile">
      <label for="salary">เงินเดือน (บาท)</label>
      <input id="salary" name="salary" type="number" min="1" inputmode="numeric" required value="${S.salary}">
      <label>สิทธิรักษาพยาบาลหลักของคุณ</label>
      <div class="choices">${radio('rights', 'sso', 'ประกันสังคม ม.33')}${radio('rights', 'gold', 'บัตรทอง')}${radio('rights', 'unsure', 'ไม่แน่ใจ')}</div>
      <label>ถ้าป่วยหนักแต่ไม่ฉุกเฉิน คุณจะไปรักษาที่ไหน</label>
      <div class="choices">${radio('hospital', 'rights', 'รพ.ตามสิทธิ')}${radio('hospital', 'private', 'รพ.นอกสิทธิ')}</div>
      <label>สวัสดิการค่ารักษาจากบริษัท</label>
      <div class="choices">${radio('company', 'none', 'ไม่มี')}${radio('company', 'basic', 'มี แต่ไม่รู้วงเงิน')}${radio('company', 'custom', 'รู้วงเงิน')}${radio('company', 'unsure', 'ไม่แน่ใจว่ามี')}</div>
      <div id="customBox" ${S.company === 'custom' ? '' : 'hidden'}>
        <label for="companyAmount">วงเงินค่ารักษาต่อปี (บาท)</label>
        <input id="companyAmount" name="companyAmount" type="number" min="0" inputmode="numeric" value="${S.companyAmount}">
      </div>
      <label for="savings">เงินเก็บที่ถอนใช้ได้ทันที (บาท)</label>
      <input id="savings" name="savings" type="number" min="0" inputmode="numeric" required placeholder="ไม่มีให้ใส่ 0" value="${S.savings ?? ''}">
    </form>
    <button type="button" class="btn ghost" data-persona>ลองด้วยข้อมูลตัวอย่าง</button>
  </section>
  <div class="bottom"><div class="inner"><button class="btn" form="profile">เริ่มช้อป →</button></div></div>`;
}

function shopView() {
  const inCart = id => S.cart.some(i => i.id === id);
  const c = calc(S);
  return `
  <header><h1>${ico('shopping-cart')}GapCart</h1><button data-go="profile">แก้ข้อมูล</button></header>
  <section><h2>สิ่งที่ต้องจ่ายในเดือนนี้</h2><p class="hint">ราคาเป็นรายเดือน แก้ราคาได้ในหน้าถัดไป</p></section>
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
    <button class="btn" data-go="checkout" ${S.cart.length ? '' : 'disabled'}>${ico('shopping-cart')}ตะกร้า (${S.cart.length}) ${baht(c.cartTotal)} · ดูความเสี่ยง</button>
  </div></div>`;
}

function budgetBar(c) {
  const pct = Math.max(0, (c.budgetLeft / S.salary) * 100); // แถบ = ส่วนที่เหลือ ตรงกับป้าย "งบคงเหลือ"
  return `<div class="bar ${c.budgetLeft < 0 ? 'bad' : ''}">
    <div class="lbl"><span>${ico('wallet')}งบคงเหลือ</span><b class="money">${baht(c.budgetLeft)} / ${baht(S.salary)}</b></div>
    <div class="track"><div class="fill" style="width:${pct}%"></div></div></div>`;
}

function gapBar(c) {
  const w = worstOf(c);
  return `<div class="bar ${w.gap ? 'bad' : ''}">
    <div class="lbl"><span>${ico('heart-crack')}หนักที่สุด: ${w.name}</span><b class="money">${baht(w.gap)} (${pct(w)}%)</b></div>
    <div class="track"><div class="fill" style="width:${pct(w)}%"></div></div></div>`;
}

const lineHtml = l => `<div class="line"><span>${ico(l.id === 'savings' ? 'wallet' : 'ticket')}${l.name}${l.note ? `<small>${l.note}</small>` : ''}</span><span class="money">−${baht(l.cut)}</span></div>`;

function checkoutView() {
  const c = calc(S);
  const free = activeDiscounts(S).filter(d => d.premium === 0);
  const insurance = DATA.discounts.filter(d => d.kind === 'insurance');
  const coversText = d => c.risks.filter(r => r.id in d.covers).map(r => r.name).join(', ');
  return `
  <header><button data-go="shop" aria-label="กลับไปช้อป">${ico('arrow-left')}</button><h1>ตะกร้าและความเสี่ยง</h1></header>

  <section>
    <h2>${ico('shopping-cart')}ค่าใช้จ่ายประจำเดือน</h2>
    ${S.cart.map((i, n) => `
      <div class="row">
        <span class="ic">${ico(i.icon)}</span>
        <span class="grow">${esc(i.name)}</span>
        <input type="number" min="0" inputmode="numeric" value="${i.price}" data-price="${n}" aria-label="ราคา ${esc(i.name)}">
        <button class="x" data-remove="${n}" aria-label="ลบ ${esc(i.name)}">${ico('x')}</button>
      </div>`).join('') || '<p class="hint">ตะกร้าว่าง</p>'}
    <div class="row"><span class="grow"><b>รวมค่าใช้จ่ายประจำเดือน</b></span><b class="money">${baht(c.cartTotal)}/เดือน</b></div>
  </section>

  <section>
    <h2>${ico('heart-crack')}ค่าความเสี่ยงที่ first jobber อาจเจอ</h2>
    ${scenarioNote()}
    <p class="hint">แตะ "เกิดอะไรขึ้น" เพื่อดูตัวอย่าง</p>
    ${c.risks.map(r => {
      const u = unknownCo(r);
      return `
      <div class="risk">
        <div class="top">${ico(r.icon)}<span>${r.name}</span><span class="money">${baht(r.cost)}</span></div>
        <p class="prob">โอกาสเกิด: ${r.prob}</p>
        <details><summary>${ico('info')}เกิดอะไรขึ้น</summary>${r.desc}<small>ที่มาค่าความเสียหาย: ${r.src}</small></details>
        ${r.id === 'accident' ? `<button class="swap" data-accident>${S.accident === 'home' ? 'ถ้าเป็นมอเตอร์ไซค์ล้มแทน' : 'ถ้าล้มที่บ้านแทน'}</button>` : ''}
        ${r.lines.filter(l => l.id !== 'savings').map(lineHtml).join('')}
        ${u ? `<div class="line unknown"><span>${ico('ticket')}สวัสดิการบริษัท<small>ยังไม่ทราบวงเงิน ถ้าเบิกได้ ${baht(u.amount)} จะเหลือ ${baht(u.left)} ถ้าเบิกไม่ได้ เหลือ ${baht(r.gap)}</small></span><span class="money">?</span></div>` : ''}
        ${r.lines.filter(l => l.id === 'savings').map(lineHtml).join('')}
        <div class="own ${r.gap > 0 ? 'bad' : 'green'}"><span>${r.gap > 0 ? (u ? 'ยังคำนวณยอดของคุณไม่ได้' : gapLabel(r)) : ico('check') + ' ครอบคลุมแล้ว'}</span>
          <span class="money">${u ? `${baht(u.left)}–${baht(r.gap)}` : `${baht(r.gap)}${r.gap ? ` (${pct(r)}%)` : ''}`}</span></div>
      </div>`;
    }).join('')}
    ${S.rights === 'sso' || S.rights === 'gold' ? `<p class="hint" style="margin-bottom:6px">ลองเปลี่ยนสถานการณ์: ถ้าป่วยแล้วไปรักษาที่</p>
    <div class="seg">${[['rights', 'รพ.ตามสิทธิ'], ['private', 'รพ.นอกสิทธิ']].map(([v, t]) =>
      `<button class="${S.hospital === v ? 'on' : ''}" aria-pressed="${S.hospital === v}" data-hospital="${v}">${t}</button>`).join('')}</div>` : ''}
  </section>

  <section>
    <h2>${ico('ticket')}สิทธิที่มีอยู่แล้ว</h2>
    <p class="hint">ใช้ให้อัตโนมัติ ไม่ต้องจ่ายเพิ่ม แต่ช่วยได้แค่บางส่วน</p>
    ${free.map(d => `
      <div class="voucher">${ico(d.icon)}
        <div class="grow">${d.name}<small>ช่วย: ${coversText(d)}</small></div><span class="free">${ico('check')}ใช้แล้ว</span></div>`).join('') || '<p class="hint">ยังไม่มีสิทธิที่ใช้ได้</p>'}
    ${S.company === 'basic' || S.company === 'custom' ? `
    <div class="voucher">${ico('briefcase')}
      <div class="grow">ถ้าลาออกเดือนหน้า<small>${!S.quit ? 'สวัสดิการบริษัท ค่าจ้างวันลาป่วย และเงินทดแทนรายได้หายไปทันที ประกันสังคมยังคุ้มครองค่ารักษาต่ออีก 6 เดือน' : quitText(c)}</small></div>
      <button data-quit class="${S.quit ? 'on' : ''}" aria-pressed="${S.quit}">${S.quit ? ico('check') + 'ลาออกแล้ว' : 'ลองดู'}</button></div>` : ''}
  </section>

  <section>
    <h2>${ico('wallet')}ทำได้โดยไม่ต้องซื้อเพิ่ม</h2>
    <div class="voucher">${ico('id-card')}
      <div class="grow">เช็กสิทธิเดิม<small>สิทธิรักษา รพ.ตามสิทธิ และวงเงินบริษัทที่ถาม HR มาแล้ว</small></div>
      <button data-go="profile">แก้ข้อมูลสิทธิ</button></div>
    <div class="voucher">${ico('wallet')}
      <label class="grow" for="savingsTry">ลองเพิ่มเงินสำรอง<small>${c.spend ? `ถ้ารายได้หาย จ่ายรายจ่ายต่อเดือนได้อีก ${fmtMonths(savingsMonths(c))} เดือน` : 'ใส่ของในตะกร้าก่อน'}</small></label>
      <input id="savingsTry" type="number" min="0" inputmode="numeric" value="${S.savings || 0}" data-savings></div>
  </section>

  <section>
    <h2>${ico('heart-pulse')}ลองเพิ่มความคุ้มครอง</h2>
    <p class="hint">ประกันต้องจ่ายเบี้ยทุกเดือน และจะบวกเข้ายอดรายเดือน ราคาเป็นช่วงราคาตลาดสำหรับอายุประมาณ 25 ปี ไม่ใช่แผนของบริษัทใด</p>
    ${insurance.map(d => `
      <div class="voucher">${ico(d.icon)}
        <div class="grow">${d.name}<small>ช่วย: ${coversText(d)} · ${baht(d.premium)}/เดือน</small>${d.tip ? `<small class="tip">รู้ไว้: ${d.tip}</small>` : ''}</div>
        <button data-ins="${d.id}" class="${S.ins.has(d.id) ? 'on' : ''}" aria-pressed="${S.ins.has(d.id)}">${S.ins.has(d.id) ? ico('check') + 'เพิ่มแล้ว' : 'ลองเพิ่ม'}</button>
      </div>`).join('')}
  </section>

  <section>
    <div class="row"><span class="grow">ค่าใช้จ่ายประจำเดือน</span><span class="money">${baht(c.cartTotal)}</span></div>
    <div class="row"><span class="grow">เบี้ยประกันที่ลองเพิ่ม</span><span class="money">${baht(c.premiums)}</span></div>
    <div class="row"><span class="grow"><b>ยอดรวมต่อเดือน</b></span><b class="money">${baht(c.spend)}</b></div>
    ${sourcesBtn}
  </section>

  <div class="bottom"><div class="inner">
    ${budgetBar(c)}${gapBar(c)}
    <button class="btn" data-confirm>ดูผลจำลอง</button>
  </div></div>`;
}

const sourcesBtn = '<button type="button" class="btn ghost" data-sources>ที่มาของตัวเลข</button>';
function showSources() {
  const dlg = document.getElementById('sources');
  const groups = [...new Set(DATA.sources.map(x => x.group))];
  const ref = x => (x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(new URL(x.url).hostname.replace('www.', ''))}</a>`
    : `<span class="muted">${x.market ? 'ช่วงราคาจากเอกสารเผยแพร่หลายบริษัท ไม่ระบุแบรนด์ (รายการเต็มอยู่ในภาคผนวกของสไลด์)' : 'ไม่มีแหล่งอ้างอิง'}</span>`);
  dlg.innerHTML = `
   <div class="sum-body">
    <h2 id="srcTitle">ที่มาของตัวเลข</h2>
    <p class="hint">ต้นแบบเพื่อการศึกษา ตรวจแหล่งล่าสุด พ.ย. 2569 · "ปีข้อมูล" คือปีที่เก็บตัวเลข ไม่ใช่ปีที่เผยแพร่</p>
    ${groups.map(gr => `<h3 class="src-h">${gr}</h3><ul class="src">${DATA.sources.filter(x => x.group === gr).map(x => `<li><b>${x.label}</b>
      <small>${x.detail} · ปีข้อมูล ${x.year}</small>${x.note ? `<small class="lim">ข้อจำกัด: ${x.note}</small>` : ''}${ref(x)}</li>`).join('')}</ul>`).join('')}
   </div>
   <div class="sum-foot"><button class="btn" data-close>ปิด</button></div>`;
  dlg.showModal();
}
document.getElementById('sources').addEventListener('click', e => { if (e.target.closest('[data-close]')) e.currentTarget.close(); });

const scenarioNote = () => `<p class="scenario">${ico('info')}<span>ตัวเลขบางส่วนเป็นค่าประมาณ ดูที่มาได้ที่ปุ่ม "ที่มาของตัวเลข" ด้านล่าง</span></p>`;

// คำแนะนำในหน้าสรุป: เรียงสิ่งที่ทำได้ฟรีก่อน แล้วค่อยพูดถึงประกัน (ไม่ระบุผลิตภัณฑ์)
function advice(c) {
  const out = [];
  if (S.rights === 'unsure') out.push('เช็กสิทธิรักษาของตัวเอง: ประกันสังคมโทร 1506 · บัตรทองโทร 1330 (ฟรี)');
  if (S.rights !== 'unsure' && S.hospital === 'private') out.push('เช็กว่าโรงพยาบาลตามสิทธิของคุณคือที่ไหน ถ้ารักษาที่นั่น ค่ารักษาส่วนใหญ่ไม่ต้องจ่ายเอง (ฟรี)');
  if (S.company === 'basic' || S.company === 'unsure') out.push('ถาม HR 3 ข้อ: วงเงินผู้ป่วยในต่อปี · เพดานค่าห้องต่อคืน · ลาออกแล้วคุ้มครองถึงวันไหน (ฟรี)');
  const spend = c.spend;
  if (spend && (S.savings || 0) < 3 * spend) out.push(`ตั้งเป้าเงินสำรอง 3–6 เดือนของรายจ่าย = ${baht(3 * spend)}–${baht(6 * spend)} ตอนนี้มี ${baht(S.savings || 0)}`);
  if (S.rights === 'sso') out.push('ก่อนลาออก: สวัสดิการบริษัทหยุดทันที ประกันสังคมคุ้มครองค่ารักษาต่อ 6 เดือน ถ้าจะคงสิทธิ สมัคร ม.39 ภายใน 6 เดือน (432 บาท/เดือน)');
  const w = worstOf(c);
  if (w.gap > 0) out.push(`ถ้าอยากลด "${w.name}" ลองเทียบในหน้าตะกร้าว่าความคุ้มครองประเภทไหนช่วยได้ ก่อนซื้อจริงให้อ่านเงื่อนไข ระยะรอคอย และข้อยกเว้น`);
  return out;
}

// view 'base' = สิทธิที่มีอยู่แล้ว, 'ins' = สิทธิเดิม + ประกันที่ลองเพิ่ม (ปุ่มเปรียบเทียบสลับ)
function showSummary(view = 'base') {
  const base = calc({ ...S, ins: new Set() });
  const c = view === 'ins' ? calc(S) : base;
  const sm = savingsMonths(c);
  // ตัวเลขหลัก = ยอดที่สิทธิ/ประกันช่วยจ่าย บรรทัดเล็กสีแดง = ส่วนที่ยังเหลือเอง
  const cell = r => `<td class="money"><b class="${r.cost - r.gap ? 'green' : 'muted'}">${r.cost - r.gap ? '−' : ''}${baht(r.cost - r.gap)}</b>
    <small class="${r.gap ? 'red' : 'green'}">${r.gap ? `จ่ายเอง ${baht(r.gap)} (${pct(r)}%)` : 'ครอบคลุมทั้งหมด'}</small></td>`;
  const tab = (v, text) => `<button class="${view === v ? 'on' : ''}" aria-pressed="${view === v}" data-view="${v}" ${v === 'ins' && !S.ins.size ? 'disabled' : ''}>${text}</button>`;
  const dlg = document.getElementById('summary');
  dlg.innerHTML = `
   <div class="sum-body">
    <h2 id="sumTitle" tabindex="-1">ผลจำลอง</h2>
    <div class="seg">${tab('base', 'สิทธิที่มีอยู่แล้ว')}${tab('ins', '+ ประกันที่ลองเพิ่ม')}</div>
    ${S.ins.size ? '' : '<p class="hint">ยังไม่ได้ลองเพิ่มความคุ้มครอง กลับไปที่ตะกร้าเพื่อลองเพิ่มแล้วเทียบได้</p>'}
    ${(() => { const w = worstOf(c); return w.gap
      ? `<div class="headline"><small>เรื่องที่หนักที่สุดสำหรับคุณ</small><b>${w.name}</b><span class="money red">จ่ายเอง ${baht(w.gap)}</span><small>${pct(w)}% ของความเสียหาย ${baht(w.cost)} · เท่ากับเงินเดือน ${fmtMonths(w.gap / S.salary)} เดือน</small></div>`
      : `<div class="headline"><b>ทุกเรื่องครอบคลุมแล้ว</b></div>`; })()}
    <p class="hint">แต่ละเรื่องเป็นคนละสถานการณ์ ไม่บวกรวมกัน · สีเขียว = เงินที่ไม่ต้องจ่ายเอง</p>
    <table class="cmp">
      <tbody>
      ${c.risks.map((r, i) => {
        const u = unknownCo(r);
        return `<tr><th>${r.name}<small>${isIncome(r) ? `รายได้ที่หายไป ${r.months} เดือน` : 'บิลค่ารักษา'} ${baht(r.cost)}${r.id === 'ci' ? r.lines.filter(l => l.note).map(l => ' · ' + l.note).join('') : ''}${u ? ` · ไม่ทราบวงเงินบริษัท ถ้าเบิกได้ ${baht(u.amount)} จะเหลือ ${baht(u.left)}` : ''}</small></th>
          ${cell(r)}</tr>`;
      }).join('')}
      </tbody>
    </table>
    ${base.spend ? `<p>ถ้ารายได้หาย เงินเก็บของคุณจะพอช่วยคุณได้ <b class="money ${sm < 3 ? 'red' : 'green'}">${fmtMonths(sm)} เดือน</b></p>` : ''}
    <h3 class="src-h">รู้ไว้ก่อนเลือก</h3>
    <ul class="advice facts">${DATA.facts.map(f => `<li>${f}</li>`).join('')}</ul>
    <h3 class="src-h">ทำอะไรก่อนดี (เริ่มจากสิ่งที่ฟรี)</h3>
    <ol class="advice">${advice(c).map(a => `<li>${a}</li>`).join('')}</ol>
    ${DATA.forms.post ? `<a class="btn ghost" href="${esc(DATA.forms.post)}" target="_blank" rel="noopener">ตอบแบบสอบถามหลังเล่น (1 นาที)</a>` : ''}
    ${scenarioNote()}
    ${sourcesBtn}
    <p class="muted">เพื่อการศึกษาเท่านั้น ไม่ใช่คำแนะนำให้ซื้อผลิตภัณฑ์ใด</p>
   </div>
   <div class="sum-foot">
    <button class="btn" data-close>กลับไปปรับตะกร้า</button>
    <button class="btn ghost" data-restart>ลองเล่นใหม่</button>
   </div>`;
  if (!dlg.open) { dlg.showModal(); dlg.querySelector('h2').focus(); }
  else dlg.querySelector(`[data-view="${view}"]`).focus();
}

app.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  if (e.target.id === 'profile') {
    S.salary = Math.max(1, +f.get('salary'));
    S.rights = f.get('rights');
    S.hospital = f.get('hospital');
    S.savings = Math.max(0, +f.get('savings') || 0);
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
  if ('savings' in t.dataset) { S.savings = Math.max(0, +t.value || 0); render(); }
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
  else if ('quit' in d) { S.quit = !S.quit; render(); }
  else if (d.hospital) { S.hospital = d.hospital; render(); }
  else if ('accident' in d) { S.accident = S.accident === 'home' ? 'road' : 'home'; render(); }
  else if ('persona' in d) {
    const p = DATA.persona;
    Object.assign(S, { ...p, quit: false, accident: 'road', ins: new Set(), cart: p.cart.map(id => ({ ...DATA.products.find(x => x.id === id) })) });
    go('shop');
  }
  else if (d.ins) { S.ins.has(d.ins) ? S.ins.delete(d.ins) : S.ins.add(d.ins); render(); }
  else if ('confirm' in d) showSummary();
  else if ('sources' in d) showSources();
});

document.getElementById('summary').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) e.currentTarget.close();
  if (e.target.closest('[data-sources]')) showSources();
  const v = e.target.closest('[data-view]');
  if (v) showSummary(v.dataset.view);
  if (e.target.closest('[data-restart]')) {
    e.currentTarget.close();
    Object.assign(S, { salary: 20000, rights: null, hospital: null, company: null, companyAmount: 30000, savings: null, quit: false, accident: 'road', cart: [], ins: new Set() });
    go('intro');
  }
});

render();
