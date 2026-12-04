/* বহুবর্ষী ফাইন্যান্স — ড্যাশবোর্ড (উন্নত): মোট ব্যয়, ঋণ পরিশোধ, মোট সঞ্চয় ও মোট বিনিয়োগসহ
   "মোট ব্যয়" = সঞ্চয় ও ঋণ শোধ বাদে সব বণ্টন।
   এই ফাইল pages5.js ও pages6.js-এর পরে এবং health.js-এর আগে লোড হয়। */
'use strict';
const SPEND_LBL = 'মোট ব্যয় (সঞ্চয় ও ঋণ শোধ বাদে)';

async function pDash2() {
  const y = S.year, f = filters(['year', 'month', 'mn']);
  const [d, an, mo] = await Promise.all([getData('dashboard', { year: y }), getData('annual', { year: y }), S.month ? getData('month', { year: y, month: S.month }) : Promise.resolve(null)]);
  if (!d.totals.income && !d.totals.dist) return f + noData();
  const ms = S.month ? [d.months[S.month - 1]] : d.months;
  if (S.month && !ms[0].income && !ms[0].dist) return f + noData();
  const inc = sum(ms, 'income'), dist = sum(ms, 'dist'), sav = sum(ms, 'savings'), reg = sum(ms, 'regular');
  const debtPaid = S.month ? mo.debtPaid : d.totals.debtPaid, spend = dist - sav - debtPaid;
  const lab = S.month ? S.meta.monthNames[S.month - 1] + ' ' + y : 'সম্পূর্ণ ' + y;
  let h = f + `<p class="note">${lab}</p><div class="grid">${card('মোট আয়', tk(inc), '', 'big')}${card(SPEND_LBL, tk(spend))}${card('মোট বণ্টন', tk(dist))}${card('সঞ্চয়ে জমা', tk(sav))}${card('ঋণ পরিশোধ', tk(debtPaid))}${card('আয় − বণ্টন', tk(inc - dist))}${card('সঞ্চয়ের হার', inc ? pctF.format(sav / inc) : '—')}${card('নিয়মিত আয়', tk(reg))}${card('বাড়তি আয়', tk(inc - reg))}</div>`;
  if (!S.month) {
    const w = d.wealth;
    h += `<h3>বছর শেষে (${y})</h3><div class="grid">${card('মোট সম্পদ', tk(w.assets), '', 'big')}${card('মোট সঞ্চয়', tk(w.savingsOnly))}${card('মোট বিনিয়োগ', tk(w.investments))}${card('ঋণ বাকি', tk(w.debt), 'neg')}${card('নগদ', tk(w.cashEndOfYear))}${card('নিট সম্পদ', tk(w.netWorth), w.netWorth < 0 ? 'neg' : '')}</div>`;
  }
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

// হোম ও সর্বমোট পেজে "জীবনযাত্রা খরচ" কার্ডের নাম "মোট ব্যয়" করি
const _d2Home = VIEWS.home, _d2All = VIEWS.all;
const d2Relabel = h => h.replace('<small>জীবনযাত্রা খরচ</small>', '<small>' + SPEND_LBL + '</small>');
VIEWS.home = async () => d2Relabel(await _d2Home());
VIEWS.all = async () => d2Relabel(await _d2All());
VIEWS.dash = pDash2;
