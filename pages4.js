/* বহুবর্ষী ফাইন্যান্স — বার্ষিক ও মাসিক রিপোর্ট এবং PDF সংরক্ষণ (শুধু দেখার পেজ)
   এই ফাইল app.js, pages2.js, pages3.js-এর পরে লোড হয়। */
'use strict';
IC.rep = '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>';
PAGES.splice(6, 0, ['rep', 'বার্ষিক রিপোর্ট', 'rep']);

// প্রিন্ট/PDF-এর সময় সাদা পাতা, শুধু রিপোর্ট দেখায়
if (document.head) {
  const st = document.createElement('style');
  st.textContent = `@media print{
:root{--bg:#fff;--bg2:#f3f3f3;--card:#fff;--card2:#f3f3f3;--line:#bbb;--tx:#000;--mute:#444;--gold2:#6b4e00;--gold:#6b4e00;--ok:#0a6b3b;--bad:#b3261e}
html,body{height:auto;background:#fff;color:#000;font-size:12px}
#side,#bottom,#more,.top,#banner,.filters,.noprint,#sync{display:none!important}
#app{display:block}main{padding:0;max-width:none}
.panel,.c,.tw{border:1px solid #bbb;background:#fff;box-shadow:none;break-inside:avoid}
.c.big{background:#fff}.c.big b{color:#000}
table{min-width:0}th,td{white-space:normal;padding:5px 7px;font-size:11px}
h3{break-after:avoid;color:#000;border-bottom:1px solid #999;padding-bottom:2px}
.rhead{border:2px solid #000;padding:8px 10px;margin-bottom:10px}
}`;
  document.head.appendChild(st);
}

const tbl = (heads, rows, foot) => `<div class="tw"><table><thead><tr>${heads.map((h, i) => `<th${i ? ' style="text-align:right"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => '<tr>' + r.map((c, i) => `<td class="${i ? 'n' : ''}">${c}</td>`).join('') + '</tr>').join('')}${foot ? '<tr>' + foot.map((c, i) => `<td class="${i ? 'n' : ''}"><b>${c}</b></td>`).join('') + '</tr>' : ''}</tbody></table></div>`;

async function pRep() {
  const y = S.year, m = S.month, f = filters(['year', 'month']);
  const lab = m ? S.meta.monthNames[m - 1] + ' ' + y : 'সম্পূর্ণ ' + y;
  const head = `<div class="rhead"><b style="font-size:18px">বহুবর্ষী ফাইন্যান্স — ${m ? 'মাসিক' : 'বার্ষিক'} রিপোর্ট</b><br>সময়কাল: <b>${lab}</b><br><small style="color:var(--mute)">তৈরি: ${dtm(new Date())}। এতে শুধু শিটে এন্ট্রি করা প্রকৃত তথ্য আছে।</small></div>`;
  const bar = `<div class="noprint" style="margin-bottom:12px"><button class="btn" id="pdf" style="margin-top:0">PDF হিসেবে সংরক্ষণ করুন (${lab})</button><p class="note" style="margin-top:6px">বাটন চাপলে প্রিন্টের পর্দা আসবে। সেখানে "Save as PDF" বা "PDF হিসেবে সংরক্ষণ" বেছে নিন। iPhone-এ: শেয়ার → প্রিন্ট → পর্দায় দুই আঙুলে ছড়ালে PDF হয়।</p></div>`;
  if (m) {
    const [d, an] = await Promise.all([getData('month', { year: y, month: m }), getData('annual', { year: y })]);
    if (!d.income && !d.dist) return f + noData();
    const src = an.sources.map(s => [esc(s.name), esc(s.type), tk(s.byMonth[m - 1])]).filter(r => r[2] !== '৳ 0');
    const its = d.items.filter(i => i.actual).map(i => [esc(i.name), esc(i.main), tk(i.actual)]);
    return f + bar + `<div id="report">${head}
    <h3>সারসংক্ষেপ</h3><div class="grid">${card('মোট আয়', tk(d.income), '', 'big')}${card('নিয়মিত আয়', tk(d.regular))}${card('বাড়তি আয়', tk(d.irregular))}${card('মোট বণ্টন', tk(d.dist))}${card('আয় − বণ্টন', tk(d.remaining), d.remaining < 0 ? 'neg' : '')}${card('সঞ্চয়ে জমা', tk(d.savingsDist))}${card('ঋণ পরিশোধ', tk(d.debtPaid))}</div>
    <h3>খাত অনুযায়ী বাজেট বনাম প্রকৃত</h3>${tbl(['খাত', 'শতাংশ', 'বাজেট', 'প্রকৃত', 'পার্থক্য', 'অবস্থা'], d.mains.map(x => [esc(x.name), pctF.format(x.pct), tk(x.budget), tk(x.actual), tk(x.diff), ST[stOf(x.budget, x.actual)]]), ['মোট', '', tk(sum(d.mains, 'budget')), tk(sum(d.mains, 'actual')), tk(sum(d.mains, 'budget') - sum(d.mains, 'actual')), ''])}
    <h3>আইটেম অনুযায়ী বণ্টন</h3>${its.length ? tbl(['আইটেম', 'খাত', 'টাকা'], its, ['মোট', '', tk(sum(d.items, 'actual'))]) : noData()}
    <h3>আয়ের উৎস</h3>${src.length ? tbl(['উৎস', 'ধরন', 'টাকা'], src, ['মোট', '', tk(d.income)]) : noData()}
    <h3>নগদের হিসাব</h3>${tbl(['বিবরণ', 'টাকা'], [['মাসের শুরুতে নগদ', tk(d.cash.opening)], ['মাসের আয়', tk(d.income)], ['উত্তোলন', tk(d.cash.withdrawals)], ['নতুন দেনা', tk(d.cash.newDebt)], ['মোট হাতে', tk(d.cash.available)], ['বণ্টন', tk(d.dist)]], ['বণ্টনহীন অবশিষ্ট', tk(d.cash.unallocated)])}
    </div>`;
  }
  const [d, an, sv, db] = await Promise.all([getData('dashboard', { year: y }), getData('annual', { year: y }), getData('savings', { year: y }), getData('debts', { year: y })]);
  if (!d.totals.income && !d.totals.dist) return f + noData();
  const t = d.totals, w = d.wealth;
  const its = an.items.filter(i => i.total).map(i => [esc(i.name), esc(i.main), tk(i.total)]);
  const src = an.sources.filter(s => s.total).map(s => [esc(s.name), esc(s.type), tk(s.total)]);
  const mon = d.months.filter(x => x.income || x.dist).map(x => [esc(x.name), tk(x.income), tk(x.dist), tk(x.balance), tk(x.savings)]);
  return f + bar + `<div id="report">${head}
  <h3>সারসংক্ষেপ</h3><div class="grid">${card('মোট আয়', tk(t.income), '', 'big')}${card('নিয়মিত আয়', tk(t.regular))}${card('বাড়তি আয়', tk(t.irregular))}${card('মোট বণ্টন', tk(t.dist))}${card('আয় − বণ্টন', tk(t.balance), t.balance < 0 ? 'neg' : '')}${card('সঞ্চয়ে জমা', tk(t.savingsDist))}${card('ঋণ পরিশোধ', tk(t.debtPaid))}${card('সঞ্চয়ের হার', t.income ? pctF.format(t.savingsRate) : '—')}</div>
  <h3>বছর শেষের অবস্থা</h3><div class="grid">${card('মোট সম্পদ', tk(w.assets))}${card('ঋণ বাকি', tk(w.debt), 'neg')}${card('নগদ', tk(w.cashEndOfYear))}${card('নিট সম্পদ', tk(w.netWorth), w.netWorth < 0 ? 'neg' : '')}</div>
  <h3>খাত অনুযায়ী বাজেট বনাম প্রকৃত</h3>${tbl(['খাত', 'শতাংশ', 'বাজেট', 'প্রকৃত', 'পার্থক্য', 'অবস্থা'], d.budget.mains.map(x => [esc(x.name), pctF.format(x.pct), tk(x.budget), tk(x.actual), tk(x.budget - x.actual), ST[stOf(x.budget, x.actual)]]), ['মোট', '', tk(d.budget.total), tk(d.budget.actual), tk(d.budget.total - d.budget.actual), ''])}
  <h3>আইটেম অনুযায়ী বণ্টন</h3>${its.length ? tbl(['আইটেম', 'খাত', 'টাকা'], its, ['মোট', '', tk(t.dist)]) : noData()}
  <h3>আয়ের উৎস</h3>${src.length ? tbl(['উৎস', 'ধরন', 'টাকা'], src, ['মোট', '', tk(t.income)]) : noData()}
  <h3>মাস অনুযায়ী ছক</h3>${tbl(['মাস', 'আয়', 'বণ্টন', 'আয় − বণ্টন', 'সঞ্চয়ে জমা'], mon, ['মোট', tk(t.income), tk(t.dist), tk(t.balance), tk(t.savingsDist)])}
  <h3>সঞ্চয় ও বিনিয়োগ</h3>${tbl(['অ্যাকাউন্ট', 'বছরের শুরুতে', 'জমা', 'লভ্যাংশ', 'উত্তোলন', 'বছর শেষে'], sv.accounts.map(a => [esc(a.name) + ' <small>(' + esc(a.type) + ')</small>', tk(a.yearStart), tk(a.deposits), tk(a.dividends), tk(a.withdrawals), tk(a.value)]), ['মোট', tk(sv.totals.yearStart), tk(sv.totals.deposits), tk(sv.totals.dividends), tk(sv.totals.withdrawals), tk(sv.totals.value)])}
  <h3>ঋণ</h3>${tbl(['পাওনাদার', 'বছরের শুরুতে', 'নতুন', 'পরিশোধ', 'বাকি'], db.creditors.map(c => [esc(c.name), tk(c.yearStart), tk(c.newDebt), tk(c.paid), tk(c.closing)]), ['মোট', tk(db.totals.yearStart), tk(db.totals.newDebt), tk(db.totals.paid), tk(db.totals.closing)])}
  </div>`;
}

document.addEventListener('click', e => {
  if (!e.target.closest('#pdf')) return;
  const old = document.title, m = S.month ? S.meta.monthNames[S.month - 1] + '-' : '';
  document.title = 'বহুবর্ষী-ফাইন্যান্স-রিপোর্ট-' + m + S.year;
  window.addEventListener('afterprint', () => { document.title = old; }, { once: true });
  window.print();
});

Object.assign(VIEWS, { rep: pRep });
