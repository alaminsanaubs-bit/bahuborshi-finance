/* বহুবর্ষী ফাইন্যান্স — সর্বমোট হিসাব: শুরু থেকে আজ পর্যন্ত সব বছর একসাথে (শুধু দেখার পেজ)
   শুধু শিটে এন্ট্রি করা প্রকৃত তথ্য। আজের পরের এন্ট্রি, বাজেট ও অনুমান ধরা হয় না।
   এই ফাইল pages4.js-এর পরে লোড হয়। */
'use strict';
IC.all = '<path d="M17 4H6l6 8-6 8h11"/>';
PAGES.splice(PAGES.findIndex(p => p[0] === 'set'), 0, ['all', 'সর্বমোট হিসাব', 'all']);

async function pAll() {
  const a = await getData('alltime');
  if (!a.available) return noData();
  const b = a.breakdown, t = a.totals, w = a.wealth, ys = b.years, col = i => ys.map(y => fmt(i[y] === undefined ? 0 : i[y]));
  const sumBy = (arr, idx) => arr.reduce((s, x) => s + x.byYear[idx], 0);
  let h = `<p class="note">${dtf(a.firstEntry)} থেকে ${dtf(a.lastEntry)} পর্যন্ত, ${fmt(a.entries)}টি এন্ট্রি, ${ys.length}টি বছর।${a.excludedFutureEntries ? ' আজের পরের ' + fmt(a.excludedFutureEntries) + 'টি এন্ট্রি বাদ আছে।' : ''} শুধু প্রকৃত তথ্য, বাজেট বা অনুমান নয়।</p>`;
  h += `<div class="grid">${card('মোট আয়', tk(t.income), '', 'big')}${card('নিয়মিত আয়', tk(t.regular))}${card('বাড়তি আয়', tk(t.irregular))}${card('মোট বণ্টন', tk(t.dist))}${card('সঞ্চয়ে জমা', tk(t.savingsDist))}${card('ঋণ পরিশোধ', tk(t.debtPaid))}${card('জীবনযাত্রা খরচ', tk(t.livingExpenses))}${card('সঞ্চয়ের হার', t.income ? pctF.format(t.savingsRate) : '—')}</div>`;
  h += `<h3>এখনকার অবস্থা</h3><div class="grid">${card('মোট সম্পদ', tk(w.assets))}${card('ঋণ বাকি', tk(w.debt), 'neg')}${card('নগদ', tk(w.cash))}${card('নিট সম্পদ', tk(w.netWorth), w.netWorth < 0 ? 'neg' : '')}</div>`;
  h += `<h3>বছর অনুযায়ী</h3>` + tbl(['বছর', 'আয়', 'বণ্টন', 'সঞ্চয়ে জমা', 'ঋণ শোধ', 'সম্পদ', 'ঋণ বাকি', 'নিট সম্পদ'],
    a.years.map(r => [r.year, fmt(r.income), fmt(r.dist), fmt(r.savingsDist), fmt(r.debtPaid), fmt(r.assets), fmt(r.debt), tk(r.netWorth)]),
    ['মোট', fmt(t.income), fmt(t.dist), fmt(t.savingsDist), fmt(t.debtPaid), '', '', '']);

  const src = b.sources.filter(s => s.total);
  h += `<h3>আয়ের উৎস (সব বছর)</h3>` + (src.length ? tbl(['উৎস', ...ys, 'মোট', 'অংশ'],
    src.map(s => [esc(s.name) + ' <small style="color:var(--mute)">(' + esc(s.type) + ')</small>', ...s.byYear.map(fmt), fmt(s.total), pctF.format(s.total / t.income)]),
    ['মোট', ...ys.map((_, i) => fmt(sumBy(src, i))), fmt(t.income), '100%']) : noData());
  if (b.sourceNames.length) h += `<h3>আয়ের নাম অনুযায়ী</h3>` + tbl(['নাম', 'মোট'], b.sourceNames.map(x => [esc(x.name), tk(x.total)]));

  const mn = b.mains.filter(m => m.total);
  h += `<h3>বণ্টন: খাত অনুযায়ী (সব বছর)</h3>` + (mn.length ? tbl(['খাত', ...ys, 'মোট', 'অংশ'],
    mn.map(m => [esc(m.name), ...m.byYear.map(fmt), fmt(m.total), pctF.format(m.total / t.dist)]),
    ['মোট', ...ys.map((_, i) => fmt(sumBy(mn, i))), fmt(t.dist), '100%']) : noData());
  h += `<h3>বণ্টন: আইটেম অনুযায়ী (সব বছর)</h3><div class="panel">` + (mn.length ? mn.map(m => {
    const its = b.items.filter(i => i.main === m.name);
    return `<details style="border-top:1px solid var(--line);padding:10px 0"><summary class="rl" style="cursor:pointer;list-style:none"><span>${esc(m.name)}</span><span>${tk(m.total)} <small style="color:var(--mute)">${pctF.format(m.total / t.dist)}</small></span></summary>${its.map(i => `<div class="kv"><span>${esc(i.name)}</span><b>${tk(i.total)}</b></div>`).join('')}</details>`;
  }).join('') : '<p class="note">তথ্য পাওয়া যায়নি</p>') + '</div><p class="note">খাতের নামে ক্লিক করলে ভেতরের আইটেম দেখা যাবে।</p>';

  const ac = b.accounts.filter(x => x.opening || x.deposits || x.dividends || x.withdrawals || x.transferIn || x.transferOut || x.value);
  const as = k => ac.reduce((s, x) => s + x[k], 0);
  h += `<h3>সঞ্চয় ও বিনিয়োগ (শুরু থেকে আজ)</h3>` + tbl(['অ্যাকাউন্ট', 'শুরুর ব্যালেন্স', 'জমা', 'লভ্যাংশ', 'উত্তোলন', 'স্থানান্তর', 'এখন'],
    ac.map(x => [esc(x.name) + ' <small style="color:var(--mute)">(' + esc(x.type) + ')</small>', fmt(x.opening), fmt(x.deposits), fmt(x.dividends), fmt(x.withdrawals), tk(x.transferIn - x.transferOut), fmt(x.value)]),
    ['মোট', fmt(as('opening')), fmt(as('deposits')), fmt(as('dividends')), fmt(as('withdrawals')), tk(as('transferIn') - as('transferOut')), fmt(as('value'))]);

  const cr = b.creditors.filter(x => x.opening || x.newDebt || x.paid || x.closing);
  const cs = k => cr.reduce((s, x) => s + x[k], 0);
  h += `<h3>ঋণ (শুরু থেকে আজ)</h3>` + tbl(['পাওনাদার', 'শুরুর ঋণ', 'নতুন দেনা', 'পরিশোধ', 'বাকি'],
    cr.map(x => [esc(x.name), fmt(x.opening), fmt(x.newDebt), fmt(x.paid), tk(x.closing)]),
    ['মোট', fmt(cs('opening')), fmt(cs('newDebt')), fmt(cs('paid')), tk(cs('closing'))]);
  return h + `<p class="note" style="margin-top:10px">${esc(a.note)}</p>`;
}

Object.assign(VIEWS, { all: pAll });
