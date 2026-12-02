/* বহুবর্ষী ফাইন্যান্স — বছর তুলনা ও সেটিংস (শুধু দেখার পেজ)
   এই ফাইল app.js ও pages2.js-এর পরে লোড হয়। */
'use strict';
Object.assign(FL, {
  y1: ['শুরুর বছর', () => S.meta.years.map(y => [y, y])],
  y2: ['শেষ বছর', () => S.meta.years.map(y => [y, y])],
  au: ['অটো রিফ্রেশ', () => [['0', 'বন্ধ'], ['5', 'প্রতি 5 মিনিটে'], ['15', 'প্রতি 15 মিনিটে'], ['30', 'প্রতি 30 মিনিটে']]]
});
const pctF = new Intl.NumberFormat('bn-BD-u-nu-latn', { style: 'percent', maximumFractionDigits: 1 });
const dtm = d => new Intl.DateTimeFormat('bn-BD-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }).format(d);

/* ---------- বছর তুলনা ---------- */
async function pCmp() {
  if (!S.y1) { S.y1 = S.meta.years[0]; S.y2 = lastActive() || S.meta.years[0]; }
  const la = lastActive(), a = Math.min(+S.y1, +S.y2), b = Math.max(+S.y1, +S.y2), f = filters(['y1', 'y2']);
  const to = Math.min(b, la);
  if (!la || a > to) return f + noData();
  const [c, r] = await Promise.all([getData('compare'), getData('range', { from: a, to: to })]);
  const y0 = c.years[0], rows = c.rows.filter(x => x.year >= a && x.year <= b), dat = rows.filter(x => x.hasData);
  const t = r.totals, w = r.wealth, av = r.averages;
  let h = f + `<p class="note">${a} থেকে ${to} সালের প্রকৃত হিসাব${b > la ? '। ' + (la + 1) + ' থেকে ' + b + ' সালে এখনো কোনো এন্ট্রি নেই, তাই ধরা হয়নি।' : ''}</p>`;
  h += `<div class="grid">${card('মোট আয়', tk(t.income), '', 'big')}${card('মোট বণ্টন', tk(t.dist))}${card('সঞ্চয়ে জমা', tk(t.savingsDist))}${card('ঋণ পরিশোধ', tk(t.debtPaid))}${card('সঞ্চয়ের হার', t.income ? pctF.format(t.savingsRate) : '—')}${card('বছরে গড় আয়', tk(av.perYear.income))}${card('মাসে গড় আয়', tk(av.perMonth.income))}${card('মাসে গড় বণ্টন', tk(av.perMonth.dist))}</div>`;
  h += `<h3>সম্পদ ও ঋণের পরিবর্তন</h3><div class="grid">${card('শুরুতে নিট সম্পদ', tk(w.netStart), w.netStart < 0 ? 'neg' : '')}${card('শেষে নিট সম্পদ', tk(w.netEnd), w.netEnd < 0 ? 'neg' : '')}${card('নিট সম্পদের বদল', (w.netChange >= 0 ? '+' : '') + tk(w.netChange), w.netChange < 0 ? 'neg' : 'pos')}${card('ঋণ কমেছে', tk(w.debtReduced), 'pos')}${card('সম্পদ বেড়েছে', tk(w.assetsChange))}${w.netGrowth !== null ? card('নিট সম্পদের প্রবৃদ্ধি', pctF.format(w.netGrowth)) : ''}</div>`;
  h += `<div class="two"><div><h3>আয় বনাম বণ্টন</h3><div class="panel">${leg([{ n: 'আয়', c: '#e5b94e' }, { n: 'বণ্টন', c: '#4fcf8d' }])}${bars(dat.map(x => String(x.year)), [{ v: dat.map(x => x.income), c: '#e5b94e' }, { v: dat.map(x => x.dist), c: '#4fcf8d' }])}</div></div>` +
    `<div><h3>সম্পদ ও ঋণ (বছর শেষে)</h3><div class="panel">${leg([{ n: 'সম্পদ', c: '#4fcf8d' }, { n: 'ঋণ', c: '#f0705f' }])}${bars(dat.map(x => String(x.year)), [{ v: dat.map(x => x.assets), c: '#4fcf8d' }, { v: dat.map(x => x.debt), c: '#f0705f' }])}</div></div></div>`;
  h += `<h3>বছর অনুযায়ী ছক</h3><div class="tw"><table><thead><tr><th>বছর</th><th style="text-align:right">আয়</th><th style="text-align:right">বণ্টন</th><th style="text-align:right">সঞ্চয়ে জমা</th><th style="text-align:right">ঋণ শোধ</th><th style="text-align:right">সম্পদ</th><th style="text-align:right">ঋণ বাকি</th><th style="text-align:right">নিট সম্পদ</th></tr></thead><tbody>` +
    rows.map(x => x.hasData ? `<tr><td>${x.year}</td><td class="n">${fmt(x.income)}</td><td class="n">${fmt(x.dist)}</td><td class="n">${fmt(x.savingsDist)}</td><td class="n">${fmt(x.debtPaid)}</td><td class="n">${fmt(x.assets)}</td><td class="n">${fmt(x.debt)}</td><td class="n">${tk(x.netWorth)}</td></tr>` : `<tr><td>${x.year}</td><td colspan="7" style="color:var(--mute)">তথ্য পাওয়া যায়নি</td></tr>`).join('') + '</tbody></table></div>';
  const yc = dat.map(x => `<th style="text-align:right">${x.year}</th>`).join('');
  const mt = c.mains.filter(m => dat.some(x => m.byYear[x.year - y0])).map(m => `<tr><td>${esc(m.name)}</td>${dat.map(x => `<td class="n">${fmt(m.byYear[x.year - y0])}</td>`).join('')}<td class="n">${fmt(dat.reduce((s, x) => s + m.byYear[x.year - y0], 0))}</td></tr>`).join('');
  if (mt) h += `<h3>খাত অনুযায়ী বণ্টন</h3><div class="tw"><table><thead><tr><th>খাত</th>${yc}<th style="text-align:right">মোট</th></tr></thead><tbody>${mt}</tbody></table></div>`;
  const st = c.sources.filter(s => dat.some(x => s.byYear[x.year - y0])).map(s => `<tr><td>${esc(s.name)}</td>${dat.map(x => `<td class="n">${fmt(s.byYear[x.year - y0])}</td>`).join('')}<td class="n">${fmt(dat.reduce((q, x) => q + s.byYear[x.year - y0], 0))}</td></tr>`).join('');
  if (st) h += `<h3>আয়ের উৎস অনুযায়ী</h3><div class="tw"><table><thead><tr><th>উৎস</th>${yc}<th style="text-align:right">মোট</th></tr></thead><tbody>${st}</tbody></table></div>`;
  return h;
}

/* ---------- অটো রিফ্রেশ ---------- */
let autoTimer = null;
try { S.au = localStorage.getItem('mf_au') || '0'; } catch (e) { S.au = '0'; }
function applyAuto() {
  clearInterval(autoTimer); autoTimer = null;
  try { localStorage.setItem('mf_au', S.au); } catch (e) { /* ঠিক আছে */ }
  const mins = Number(S.au);
  if (!mins) return;
  autoTimer = setInterval(async () => {
    if (document.visibilityState !== 'visible' || !sessionStorage.getItem(TK) || !S.meta) return;
    try { const old = S.ver, v = await post({ action: 'version', token: sessionStorage.getItem(TK) }); if (v.dataVersion !== old) refresh(); } catch (e) { /* পরের বার */ }
  }, mins * 60000);
}

/* ---------- সেটিংস ---------- */
async function pSet() {
  applyAuto();
  const owner = S.role === 'owner', m = S.meta;
  let h = filters(['au']) + `<p class="note">${S.au === '0' ? 'অটো রিফ্রেশ বন্ধ। উপরের "আপডেট" বাটন চাপলে নতুন তথ্য আসবে।' : 'অ্যাপ খোলা থাকলে প্রতি ' + S.au + ' মিনিটে দেখবে শিটে নতুন তথ্য এসেছে কি না।'}</p>`;
  h += `<div class="panel"><div class="kv"><span>প্রবেশের ধরন</span><b>${owner ? 'মালিক' : 'পরিবার (শুধু দেখা)'}</b></div><div class="kv"><span>সর্বশেষ আপডেট</span><b>${S.synced ? dtm(S.synced) : '—'}</b></div><div class="kv"><span>তথ্য পরিবর্তন</span><b>অ্যাপ থেকে সম্ভব নয়</b></div><div class="kv"><span>হিসাবের সময়কাল</span><b>${m.years[0]}–${m.years[m.years.length - 1]}</b></div></div>`;
  if (owner) {
    const ms = Number(String(S.ver).split(':')[0]);
    h += `<h3>মালিকের তথ্য</h3><div class="panel"><div class="kv"><span>শিট সর্বশেষ বদলেছে</span><b>${ms ? dtm(new Date(ms)) : '—'}</b></div><div class="kv"><span>গণনায় আসা লেনদেন</span><b>${fmt(m.stats.rowsCounted)}টি</b></div><div class="kv"><span>তারিখ ভুল (বাদ গেছে)</span><b>${fmt(m.stats.badDate)}টি</b></div><div class="kv"><span>টাকা সংখ্যা নয়</span><b>${fmt(m.stats.badAmount)}টি</b></div></div>`;
    try {
      const v = await getData('verify');
      h += `<h3>ফাইলের যাচাই</h3><div class="panel"><p style="margin-bottom:6px">${esc(v.overall)}</p>` + v.checks.map(x => `<div class="kv"><span>${fmt(x.no)}. ${esc(x.title)}</span><b style="${x.status.startsWith('✔') ? 'color:var(--ok)' : 'color:var(--gold2)'}">${esc(x.status)}</b></div>`).join('') + '</div>';
      const g = await getData('guide');
      h += `<details class="panel"><summary style="cursor:pointer">শিটের ব্যবহার-নির্দেশিকা ('শুরু' শিট)</summary>` + g.lines.map(l => `<div class="kv"><span>${esc(l.title)}</span><b style="font-weight:400;text-align:right">${esc(l.text)}</b></div>`).join('') + '</details>';
    } catch (e) { h += `<div class="warn">${esc(errText(e))}</div>`; }
  }
  return h + '<button class="btn" id="rf">এখনই রিফ্রেশ করুন</button><button class="btn" id="lo" style="background:var(--card2);color:var(--tx);border:1px solid var(--line)">বের হোন</button>';
}
document.addEventListener('click', e => {
  if (e.target.closest('#rf')) refresh();
  else if (e.target.closest('#lo')) logout();
});

Object.assign(VIEWS, { cmp: pCmp, set: pSet });
