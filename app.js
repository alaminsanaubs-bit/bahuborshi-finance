/* বহুবর্ষী ফাইন্যান্স — ফ্রন্টএন্ড (শুধু দেখার অ্যাপ)
   কোনো গোপন তথ্য এখানে নেই। PIN সার্ভারে যাচাই হয়। */
'use strict';
const $ = s => document.querySelector(s);
const nf = new Intl.NumberFormat('bn-BD-u-nu-latn');
const fmt = n => nf.format(Math.round(Math.abs(n)));
const tk = n => (n < 0 ? '−' : '') + '৳ ' + fmt(n);
const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
const SH = ['জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুল', 'আগ', 'সেপ', 'অক্টো', 'নভে', 'ডিসে'];
const PAGES = [['home', 'হোম', 'home'], ['dash', 'ড্যাশবোর্ড', 'dash'], ['tx', 'লেনদেন', 'tx'], ['bud', 'বাজেট', 'bud'],
  ['sav', 'সঞ্চয় ও বিনিয়োগ', 'sav'], ['debt', 'ঋণ', 'debt'], ['cmp', 'বছর তুলনা', 'cmp'], ['set', 'সেটিংস', 'set']];
const BOT = ['home', 'dash', 'tx', 'bud', 'more'];
const TK = 'mf_token', TE = 'mf_exp';
const S = { role: '', page: 'home', year: 0, month: 0, mn: '', yr0: 0, m0: 0, ty: '', q: '', pg: 0, meta: null, ver: '', synced: null };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => (n < 10 ? '0' : '') + n;
const MEMO = new Map();
let expTimer = null, navSeq = 0;

const IC={home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',dash:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',tx:'<path d="M4 7h14l-3-3M20 17H6l3 3"/>',bud:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',sav:'<path d="M12 3v18M7 8c0-2 2-3 5-3s5 1 5 3-2 3-5 3-5 1-5 3 2 3 5 3 5-1 5-3"/>',debt:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>',cmp:'<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'};
const ic=k=>'<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+IC[k]+'</svg>';
function bars(labels,series,h=170){
 const W=360,pl=4,pb=22,pt=6,n=labels.length,gw=(W-pl*2)/n,bw=Math.max(3,(gw-6)/series.length);
 const mx=Math.max(1,...series.flatMap(s=>s.v));
 let o=`<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="চার্ট">`;
 for(let g=0;g<=3;g++){const y=pt+(h-pb-pt)*g/3;o+=`<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#1f5f44" stroke-width=".6"/>`}
 labels.forEach((l,i)=>{
  series.forEach((s,j)=>{const v=s.v[i]||0,bh=(h-pb-pt)*v/mx,x=pl+i*gw+3+j*bw;o+=`<rect x="${x}" y="${h-pb-bh}" width="${bw-1.5}" height="${bh}" rx="2" fill="${s.c}"/>`});
  o+=`<text x="${pl+i*gw+gw/2}" y="${h-7}" text-anchor="middle" font-size="${n>8?8:9.5}" fill="#9fbcad">${l}</text>`});
 return o+'</svg>';
}
const leg=a=>'<div class="leg">'+a.map(s=>`<span><i style="background:${s.c}"></i>${s.n}</span>`).join('')+'</div>';
const card=(l,v,cls='',big='')=>`<div class="c ${big}"><small>${l}</small><b class="${cls}">${v}</b></div>`;
const noData=()=>'<div class="panel empty">তথ্য পাওয়া যায়নি</div>';

/* ---------- সার্ভারের সাথে যোগাযোগ ---------- */
async function post(payload) {
  let r;
  try {
    // text/plain দিলে ব্রাউজার আগাম অনুমতি-পরীক্ষা (preflight) করে না, Apps Script-এ এটাই কাজ করে
    r = await fetch(CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
  } catch (e) { throw { error: 'OFFLINE', message: 'ইন্টারনেট সংযোগ নেই, অথবা সার্ভারে পৌঁছানো যাচ্ছে না।' }; }
  let j;
  try { j = await r.json(); } catch (e) { throw { error: 'BAD_RESPONSE', message: 'সার্ভারের উত্তর বোঝা যায়নি। একটু পরে আবার চেষ্টা করুন।' }; }
  if (!j.ok) throw j;
  return j;
}
async function call(action, params) {
  try {
    const j = await post({ action: action, params: params || {}, token: sessionStorage.getItem(TK) || undefined });
    if (j.dataVersion) S.ver = j.dataVersion;
    if (j.role) S.role = j.role;
    return j.data;
  } catch (e) {
    if (e.error === 'AUTH_REQUIRED') logout('সেশনের মেয়াদ শেষ হয়েছে। আবার PIN দিন।');
    throw e;
  }
}
async function getData(action, params, force) {
  const key = action + JSON.stringify(params || {});
  if (!force && MEMO.has(key)) return MEMO.get(key);
  const d = await call(action, params);
  MEMO.set(key, d);
  return d;
}
const errText = e => {
  if (e && e.error === 'LOCKED') return 'অনেকবার ভুল PIN দেওয়া হয়েছে। ' + Math.ceil((e.retryAfter || 60) / 60) + ' মিনিট পরে আবার চেষ্টা করুন।';
  if (e && e.error === 'BAD_PIN') return 'PIN সঠিক নয়।' + (e.attemptsLeft !== undefined ? ' আর ' + fmt(e.attemptsLeft) + 'বার চেষ্টা করা যাবে।' : '');
  return (e && e.message) || 'কিছু একটা সমস্যা হয়েছে।';
};

/* ---------- প্রবেশ ও বের হওয়া ---------- */
async function login() {
  const pin = $('#pin').value, lh = $('#lh'), btn = $('#go');
  lh.style.color = 'var(--mute)';
  if (!/^\d{4,12}$/.test(pin)) { lh.style.color = 'var(--bad)'; lh.textContent = 'PIN কমপক্ষে ৪টি সংখ্যার হতে হবে।'; return; }
  btn.disabled = true; lh.textContent = 'যাচাই হচ্ছে…';
  try {
    const j = await post({ action: 'login', pin: pin });
    sessionStorage.setItem(TK, j.token); sessionStorage.setItem(TE, String(j.expiresAt));
    S.role = j.role; $('#pin').value = '';
    await start();
  } catch (e) { lh.style.color = 'var(--bad)'; lh.textContent = errText(e); }
  btn.disabled = false;
}
function logout(msg) {
  const t = sessionStorage.getItem(TK);
  if (t) post({ action: 'logout', token: t }).catch(() => {});
  sessionStorage.removeItem(TK); sessionStorage.removeItem(TE);
  MEMO.clear(); S.meta = null; S.role = ''; clearTimeout(expTimer);
  $('#app').hidden = true; $('#login').hidden = false; $('#pin').value = '';
  $('#lh').style.color = msg ? 'var(--bad)' : 'var(--mute)';
  $('#lh').textContent = msg || 'আপনার PIN দিয়ে প্রবেশ করুন।';
}
async function start() {
  S.meta = await call('meta');
  const act = S.meta.activeYears;
  S.year = act.length ? act[act.length - 1] : S.meta.years[0];
  S.month = 0; S.mn = ''; S.page = 'home';
  $('#login').hidden = true; $('#app').hidden = false;
  const left = Number(sessionStorage.getItem(TE)) - Date.now();
  clearTimeout(expTimer); expTimer = setTimeout(() => logout('সেশনের মেয়াদ শেষ হয়েছে। আবার PIN দিন।'), Math.max(1000, left));
  await go('home');
}

/* ---------- ফিল্টার ও মেনু ---------- */
const FL = {
  year: ['বছর', () => S.meta.years.map(y => [y, y])],
  month: ['মাস', () => [[0, 'সব মাস'], ...S.meta.monthNames.map((m, i) => [i + 1, m])]],
  mn: ['খাত', () => [['', 'সব খাত'], ...S.meta.mains.map(m => [m, m])]],
  yr0: ['বছর', () => [[0, 'সব বছর'], ...S.meta.years.map(y => [y, y])]],
  m0: ['মাস', () => [[0, 'সব মাস'], ...S.meta.monthNames.map((m, i) => [i + 1, m])]],
  ty: ['লেনদেনের ধরন', () => [['', 'সব ধরন'], ...S.meta.transactionTypes.map(t => [t, t])]]
};
const filters = ks => '<div class="filters">' + ks.map(k => `<label class="fl"><small>${FL[k][0]}</small><select data-k="${k}">${FL[k][1]().map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(S[k]) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`).join('') + '</div>';
function nav() {
  $('#side').innerHTML = '<div class="brand"><img src="icon-192.png" alt="">বহুবর্ষী<br>ফাইন্যান্স</div>' + PAGES.map(p => `<button data-p="${p[0]}" class="${S.page === p[0] ? 'on' : ''}">${ic(p[2])}${p[1]}</button>`).join('');
  $('#bottom').innerHTML = BOT.map(k => { const p = PAGES.find(x => x[0] === k) || ['more', 'আরও', 'more']; return `<button data-p="${k}" class="${(S.page === k || (k === 'more' && !BOT.includes(S.page))) ? 'on' : ''}">${ic(p[2])}${p[1]}</button>`; }).join('');
  $('#more').innerHTML = PAGES.filter(p => !BOT.slice(0, 4).includes(p[0])).map(p => `<button class="nv" data-p="${p[0]}">${ic(p[2])}${p[1]}</button>`).join('');
}
const soon = n => `<div class="panel empty">“${n}” বিভাগ পরের ধাপে যোগ হবে।</div>`;

/* ---------- হোম ---------- */
async function pHome() {
  const a = await getData('alltime');
  const hero = `<div class="hero"><img src="profile.jpg" alt=""><div><h1>বহুবর্ষী ফাইন্যান্স</h1><p>পারিবারিক আর্থিক হিসাব ২০২৬–২০৩৫</p></div></div>`;
  if (!a.available) return hero + noData();
  const last = a.years[a.years.length - 1].year, d = await getData('dashboard', { year: last });
  const t = a.totals, w = a.wealth;
  return hero + `<h3>${a.years[0].year} থেকে আজ পর্যন্ত প্রকৃত হিসাব</h3><p class="note">শুধু এন্ট্রি করা তথ্য (${fmt(a.entries)}টি)। আজের পরের এন্ট্রি, বাজেট ও অনুমান ধরা হয়নি।${a.excludedFutureEntries ? ' ভবিষ্যতের ' + fmt(a.excludedFutureEntries) + 'টি এন্ট্রি বাদ আছে।' : ''}</p>
  <div class="grid">${card('নিট সম্পদ (সম্পদ + নগদ − ঋণ)', tk(w.netWorth), w.netWorth < 0 ? 'neg' : '', 'big')}
  ${card('মোট আয়', tk(t.income))}${card('মোট বণ্টন', tk(t.dist))}${card('সঞ্চয়ে জমা', tk(t.savingsDist))}${card('ঋণ পরিশোধ', tk(t.debtPaid))}
  ${card('জীবনযাত্রা খরচ', tk(t.livingExpenses))}${card('মোট সম্পদ', tk(w.assets))}${card('ঋণ বাকি', tk(w.debt), 'neg')}</div>
  <p class="note" style="margin-top:8px">সম্পদ = শুরুর ব্যালেন্স + আজ পর্যন্ত এন্ট্রি। বিনিয়োগের বাজারমূল্য ধরা হয়নি।</p>
  <h3>মাসভিত্তিক আয় ও বণ্টন, ${last}</h3><div class="panel">${leg([{ n: 'আয়', c: '#e5b94e' }, { n: 'বণ্টন', c: '#4fcf8d' }])}${bars(SH, [{ v: d.months.map(m => m.income), c: '#e5b94e' }, { v: d.months.map(m => m.dist), c: '#4fcf8d' }])}</div>`;
}

/* ---------- ড্যাশবোর্ড ---------- */
async function pDash() {
  const y = S.year, f = filters(['year', 'month', 'mn']);
  const [d, an] = await Promise.all([getData('dashboard', { year: y }), getData('annual', { year: y })]);
  if (!d.totals.income && !d.totals.dist) return f + noData();
  const ms = S.month ? [d.months[S.month - 1]] : d.months;
  if (S.month && !ms[0].income && !ms[0].dist) return f + noData();
  const inc = sum(ms, 'income'), dist = sum(ms, 'dist'), sav = sum(ms, 'savings'), reg = sum(ms, 'regular');
  const lab = S.month ? S.meta.monthNames[S.month - 1] + ' ' + y : 'সম্পূর্ণ ' + y;
  const pct = new Intl.NumberFormat('bn-BD-u-nu-latn', { style: 'percent', maximumFractionDigits: 1 });
  let h = f + `<p class="note">${lab}</p><div class="grid">${card('মোট আয়', tk(inc), '', 'big')}${card('মোট বণ্টন', tk(dist))}${card('আয় − বণ্টন', tk(inc - dist))}${card('সঞ্চয়ে জমা', tk(sav))}${card('সঞ্চয়ের হার', inc ? pct.format(sav / inc) : '—')}${card('নিয়মিত আয়', tk(reg))}${card('বাড়তি আয়', tk(inc - reg))}</div>`;
  if (!S.month) h += `<h3>বছর শেষে (${y})</h3><div class="grid">${card('মোট সম্পদ', tk(d.wealth.assets))}${card('ঋণ বাকি', tk(d.wealth.debt), 'neg')}${card('নিট সম্পদ', tk(d.wealth.netWorth), d.wealth.netWorth < 0 ? 'neg' : '')}${card('নগদ', tk(d.wealth.cashEndOfYear))}</div>`;
  const one = S.mn ? bars(SH, [{ v: an.mainsActual.find(x => x.name === S.mn).byMonth, c: '#e5b94e' }]) : bars(SH, [{ v: d.months.map(m => m.savings), c: '#e5b94e' }]);
  h += `<div class="two"><div><h3>আয় বনাম বণ্টন</h3><div class="panel">${leg([{ n: 'আয়', c: '#e5b94e' }, { n: 'বণ্টন', c: '#4fcf8d' }])}${bars(SH, [{ v: d.months.map(m => m.income), c: '#e5b94e' }, { v: d.months.map(m => m.dist), c: '#4fcf8d' }])}</div></div><div><h3>${S.mn ? 'মাসভিত্তিক: ' + esc(S.mn) : 'মাসভিত্তিক সঞ্চয়'}</h3><div class="panel">${one}</div></div></div>`;
  const pick = (arr, n) => { const r = arr.find(x => x.name === n); return !r ? 0 : S.month ? r.byMonth[S.month - 1] : r.total; };
  h += `<h3>কোন খাতে কত বণ্টন (${lab})</h3><div class="panel">` + an.mainsActual.filter(m => !S.mn || m.name === S.mn).map(m => {
    const a = pick(an.mainsActual, m.name); if (!a) return '';
    const its = an.items.filter(i => i.main === m.name && (S.month ? i.byMonth[S.month - 1] : i.total)).map(i => `<div class="kv"><span>${esc(i.name)}</span><b>${tk(S.month ? i.byMonth[S.month - 1] : i.total)}</b></div>`).join('');
    return `<details style="border-top:1px solid var(--line);padding:10px 0"><summary class="rl" style="cursor:pointer;list-style:none"><span>${esc(m.name)}</span><span>${tk(a)} <small style="color:var(--mute)">${dist ? Math.round(a / dist * 100) : 0}%</small></span></summary><div class="bar" style="margin:8px 0"><i style="width:${dist ? a / dist * 100 : 0}%"></i></div>${its}</details>`;
  }).join('') + '</div>';
  h += `<h3>মাস অনুযায়ী ছক, ${y}</h3><div class="tw"><table><thead><tr><th>মাস</th><th style="text-align:right">আয়</th>${an.mainsActual.map(m => `<th style="text-align:right">${esc(m.name)}</th>`).join('')}</tr></thead><tbody>` +
    d.months.map((m, i) => (m.income || m.dist) ? `<tr><td>${esc(m.name)}</td><td class="n">${fmt(m.income)}</td>${an.mainsActual.map(x => `<td class="n">${fmt(x.byMonth[i])}</td>`).join('')}</tr>` : '').join('') +
    `<tr><td><b>মোট</b></td><td class="n">${fmt(d.totals.income)}</td>${an.mainsActual.map(x => `<td class="n">${fmt(x.total)}</td>`).join('')}</tr></tbody></table></div>`;
  return h;
}

/* ---------- লেনদেন ---------- */
const dtf = d => new Intl.DateTimeFormat('bn-BD-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
async function pTx() {
  const ks = S.yr0 ? ['yr0', 'm0', 'ty', 'mn'] : ['yr0', 'ty', 'mn'];
  return filters(ks) + `<input class="srch" id="q" placeholder="খুঁজুন: নাম, বিবরণ, নোট, টাকা, তারিখ" value="${esc(S.q)}" aria-label="খুঁজুন"><div id="txres"></div>`;
}
let txSeq = 0;
async function loadTx() {
  const my = ++txSeq, box = $('#txres'); if (!box) return;
  box.innerHTML = '<div class="panel empty">লোড হচ্ছে…</div>';
  const p = { limit: 20, offset: S.pg * 20 };
  if (S.ty) p.type = S.ty; if (S.mn) p.main = S.mn; if (S.q.trim()) p.q = S.q.trim();
  if (S.yr0) { const y = S.yr0, m = S.m0; p.from = m ? `${y}-${pad2(m)}-01` : `${y}-01-01`; p.to = m ? `${y}-${pad2(m)}-${pad2(new Date(y, m, 0).getDate())}` : `${y}-12-31`; }
  try { const r = await getData('transactions', p); if (my === txSeq) box.innerHTML = txHtml(r); }
  catch (e) { if (my === txSeq) box.innerHTML = `<div class="warn">${esc(errText(e))}</div>`; }
}
function txHtml(r) {
  if (!r.total) return noData();
  const pages = Math.max(1, Math.ceil(r.total / r.limit)), cur = Math.floor(r.offset / r.limit) + 1;
  const chips = Object.keys(r.sumByType).map(t => card(esc(t) + ' (মোট)', tk(r.sumByType[t]))).join('');
  const rows = r.rows.map(x => {
    const d = [...new Set([x.item, x.source, x.sourceName].filter(Boolean))].join(' / ');
    return `<tr><td>${dtf(x.date)}</td><td>${esc(x.type)}</td><td style="white-space:normal;min-width:170px">${esc(d)}${x.note ? `<br><small style="color:var(--mute)">${esc(x.note)}</small>` : ''}</td><td>${esc(x.main || '—')}</td><td class="n">${tk(x.amount)}</td></tr>`;
  }).join('');
  return `<p class="note">${fmt(r.total)}টি লেনদেন পাওয়া গেছে। নিচের মোট সব ফলাফলের, শুধু এই পেজের নয়।</p><div class="grid">${chips}</div>
  <div class="tw" style="margin-top:10px"><table><thead><tr><th>তারিখ</th><th>ধরন</th><th>বিবরণ</th><th>খাত</th><th style="text-align:right">টাকা</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="pg"><button data-pg="-1" ${cur <= 1 ? 'disabled' : ''}>আগের</button><span>${fmt(cur)} / ${fmt(pages)}</span><button data-pg="1" ${cur >= pages ? 'disabled' : ''}>পরের</button></div>`;
}

/* ---------- পেজ বদল ও প্রদর্শন ---------- */
const VIEWS = { home: pHome, dash: pDash, tx: pTx };
async function go(page) {
  S.page = page; const my = ++navSeq, p = PAGES.find(x => x[0] === page);
  $('#ttl').textContent = p[1]; nav(); $('#more').hidden = true;
  $('#view').innerHTML = '<div class="panel empty">লোড হচ্ছে…</div>';
  let html;
  try { html = VIEWS[page] ? await VIEWS[page]() : soon(p[1]); }
  catch (e) { if (my !== navSeq) return; html = `<div class="warn">${errText(e)}</div><button class="btn" id="retry">আবার চেষ্টা করুন</button>`; }
  if (my !== navSeq) return;
  $('#view').innerHTML = html;
  const rt = $('#retry'); if (rt) rt.onclick = () => go(S.page);
  if (page === 'tx') loadTx();
  S.synced = new Date(); syncLabel(); window.scrollTo(0, 0);
}
function syncLabel() {
  const off = !navigator.onLine, s = $('#sync');
  s.className = 'chip ' + (off ? 'off' : 'ok');
  s.textContent = off ? 'অফলাইন' : 'আপডেট: ' + (S.synced ? new Intl.DateTimeFormat('bn-BD-u-nu-latn', { hour: 'numeric', minute: '2-digit' }).format(S.synced) : '—');
  $('#banner').innerHTML = off ? '<div class="warn">ইন্টারনেট নেই। নতুন তথ্য আনা যাচ্ছে না।</div>' : '';
}
async function refresh() { MEMO.clear(); await go(S.page); }

document.addEventListener('click', e => {
  const pg = e.target.closest('[data-pg]');
  if (pg) { S.pg = Math.max(0, S.pg + Number(pg.dataset.pg)); loadTx(); return; }
  const b = e.target.closest('[data-p]'); if (!b) return;
  if (b.dataset.p === 'more') { $('#more').hidden = !$('#more').hidden; return; }
  go(b.dataset.p);
});
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.k; if (!k) return;
  S[k] = ['year', 'month', 'yr0', 'm0'].includes(k) ? +e.target.value : e.target.value;
  if (k === 'year') S.month = 0;
  if (k === 'yr0') S.m0 = 0;
  S.pg = 0; go(S.page);
});
let qTimer;
document.addEventListener('input', e => {
  if (e.target.id !== 'q') return;
  clearTimeout(qTimer); const v = e.target.value;
  qTimer = setTimeout(() => { S.q = v; S.pg = 0; loadTx(); }, 350);
});
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !sessionStorage.getItem(TK) || !S.meta) return;
  try { const old = S.ver, v = await post({ action: 'version', token: sessionStorage.getItem(TK) }); if (v.dataVersion !== old) refresh(); } catch (e) { /* পরে আবার চেষ্টা */ }
});
window.addEventListener('online', syncLabel); window.addEventListener('offline', syncLabel);
$('#sync').onclick = refresh;
$('#go').onclick = login;
$('#pin').onkeydown = e => { if (e.key === 'Enter') login(); };
(async function boot() {
  if (!sessionStorage.getItem(TK)) return;
  try { await start(); } catch (e) { /* লগইন পর্দাই থাকবে */ }
})();
