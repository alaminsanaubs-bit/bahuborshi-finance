/* বহুবর্ষী ফাইন্যান্স — বাজেট, সঞ্চয় ও বিনিয়োগ, ঋণ (শুধু দেখার পেজ)
   এই ফাইল app.js-এর পরে লোড হয়। */
'use strict';
Object.assign(FL, {
  st: ['অ্যাকাউন্টের ধরন', () => [['', 'সঞ্চয় ও বিনিয়োগ'], ['সঞ্চয়', 'শুধু সঞ্চয়'], ['বিনিয়োগ', 'শুধু বিনিয়োগ']]],
  ct: ['পাওনাদার', () => [['', 'সব পাওনাদার'], ...S.meta.creditors.map(c => [c, c])]]
});
const lastActive = () => { const a = S.meta.activeYears; return a.length ? a[a.length - 1] : 0; };
const ST = { ok: 'ঠিক আছে', watch: 'সতর্ক: 80%-এর বেশি খরচ হয়েছে', over: 'বাজেটের বেশি', none: 'খরচ নেই', no_budget: 'বাজেট নেই, কিন্তু খরচ হয়েছে' };
const stOf = (b, a) => b === 0 ? (a > 0 ? 'no_budget' : 'none') : a > b ? 'over' : a >= 0.8 * b ? 'watch' : 'ok';
const stClr = s => s === 'over' || s === 'no_budget' ? 'var(--bad)' : s === 'watch' ? 'var(--gold2)' : 'var(--mute)';
const yearBars = (labels, vals) => bars(labels, [{ v: vals, c: '#e5b94e' }]);
// চার্ট: প্রতিটি বারের মাথায় টাকার অঙ্ক দেখায়। বেশি বার হলে অঙ্ক খাড়া করে লেখে, যাতে মোবাইলেও পড়া যায়
function bars(labels, series, h = 170) {
  const n = labels.length, many = n > 4;
  if (many) h = Math.max(h, 215);
  const W = 360, pl = 4, pb = 22, pt = many ? 46 : 18, gw = (W - pl * 2) / n, bw = Math.min(26, Math.max(3, (gw - 6) / series.length));
  const mx = Math.max(1, ...series.flatMap(s => s.v));
  let o = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="চার্ট">`;
  for (let g = 0; g <= 3; g++) { const y = pt + (h - pb - pt) * g / 3; o += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#1f5f44" stroke-width=".6"/>`; }
  labels.forEach((l, i) => {
    const x0 = pl + i * gw + (gw - series.length * bw) / 2;
    series.forEach((s, j) => {
      const v = s.v[i] || 0, bh = (h - pb - pt) * v / mx, x = x0 + j * bw, cx = x + (bw - 1.5) / 2, top = h - pb - bh;
      o += `<rect x="${x}" y="${top}" width="${bw - 1.5}" height="${bh}" rx="2" fill="${s.c}"/>`;
      if (v) o += many
        ? `<text transform="rotate(-90 ${cx + 3} ${top - 4})" x="${cx + 3}" y="${top - 4}" font-size="8" fill="#f3f8f4">${fmt(v)}</text>`
        : `<text x="${cx}" y="${top - 4}" text-anchor="middle" font-size="10" fill="#f3f8f4">${fmt(v)}</text>`;
    });
    o += `<text x="${pl + i * gw + gw / 2}" y="${h - 7}" text-anchor="middle" font-size="${n > 8 ? 8 : 9.5}" fill="#9fbcad">${l}</text>`;
  });
  return o + '</svg>';
}
const shareList = (rows, total, clr) => rows.filter(r => r.v > 0).map(r => `<div class="row"><div class="rl"><span>${esc(r.n)}</span><span>${tk(r.v)} <small style="color:var(--mute)">${total ? Math.round(r.v / total * 100) : 0}%</small></span></div><div class="bar"><i style="width:${total ? r.v / total * 100 : 0}%${clr ? ';background:' + clr : ''}"></i></div></div>`).join('');
const trendBlock = (title, ys, tr, note) => ys.length >= 2 ? `<h3>${title}</h3><div class="panel">${yearBars(ys.map(String), tr)}</div>` : `<p class="note">${note}</p>`;

/* ---------- বাজেট ---------- */
async function pBud() {
  const y = S.year, m = S.month, f = filters(['year', 'month']);
  const [b, an] = await Promise.all([getData('budget', { year: y }), getData('annual', { year: y })]);
  let mains, items, base, lab;
  if (m) {
    const d = await getData('month', { year: y, month: m });
    if (!d.income && !d.dist) return f + noData();
    base = d.baseIncome; lab = S.meta.monthNames[m - 1] + ' ' + y;
    mains = d.mains.map(x => ({ name: x.name, budget: x.budget, actual: x.actual }));
    items = d.items.map(x => ({ name: x.name, main: x.main, budget: x.budget, actual: x.actual }));
  } else {
    base = b.baseIncome; lab = 'সম্পূর্ণ ' + y;
    mains = b.mains.map(x => ({ name: x.name, budget: x.budget, actual: x.actual }));
    items = b.items.map(i => ({ name: i.name, main: i.main, budget: i.budget, actual: (an.items.find(a => a.name === i.name) || {}).total || 0 }));
  }
  const tb = sum(mains, 'budget'), ta = sum(mains, 'actual');
  if (!base && !ta) return f + noData();
  const ps = (b.pctSumByYear.find(x => x.year === y) || {}).sum || 0;
  const tgt = (b.targetByYear.find(x => x.year === y) || {}).target;
  let h = f + `<p class="note">${lab}। বাজেট = ${m ? 'ওই মাসের' : 'বছরের'} ${esc(b.basis)} × খাতের শতাংশ</p>`;
  if (ps > 0 && Math.abs(ps - 1) > 1e-6) h += `<div class="warn" style="margin-bottom:10px">প্রধান খাতগুলোর শতাংশের যোগফল ${+(ps * 100).toFixed(1)}%, 100% নয়। বাজেট শিট দেখুন।</div>`;
  h += `<div class="grid">${card('বাজেটের ভিত্তি আয়', tk(base), '', 'big')}${card('মোট বাজেট', tk(tb))}${card('মোট বণ্টন (খরচ)', tk(ta))}${card(tb - ta < 0 ? 'অতিরিক্ত খরচ' : 'অবশিষ্ট বাজেট', tk(Math.abs(tb - ta)), tb - ta < 0 ? 'neg' : 'pos')}${!m && tgt ? card('বছরের লক্ষ্য আয়', tk(tgt)) : ''}</div>`;
  h += `<h3>খাতভিত্তিক বাজেট বনাম প্রকৃত (${lab})</h3><div class="panel">` + mains.map(x => {
    const u = x.budget ? x.actual / x.budget : 0, s = stOf(x.budget, x.actual);
    const its = items.filter(i => i.main === x.name && (i.budget || i.actual)).map(i => { const is = stOf(i.budget, i.actual); return `<div class="kv"><span>${esc(i.name)}<br><small style="color:${stClr(is)}">${ST[is]}</small></span><b>${tk(i.actual)} / ${tk(i.budget)}</b></div>`; }).join('');
    return `<details style="border-top:1px solid var(--line);padding:10px 0"><summary class="rl" style="cursor:pointer;list-style:none"><span>${esc(x.name)}</span><span>${tk(x.actual)} / ${tk(x.budget)}</span></summary><div class="bar" style="margin:8px 0"><i class="${s === 'over' ? 'over' : s === 'watch' ? 'watch' : ''}" style="width:${Math.min(100, u * 100)}%"></i></div><small style="color:${stClr(s)}">${s === 'over' ? 'বাজেটের চেয়ে ' + tk(x.actual - x.budget) + ' বেশি' : ST[s] + (x.budget ? '। বাকি ' + tk(x.budget - x.actual) : '')}</small>${its}</details>`;
  }).join('') + '</div><p class="note">খাতের নামে ক্লিক করলে ভেতরের আইটেম দেখা যাবে।</p>';
  return h;
}

/* ---------- সঞ্চয় ও বিনিয়োগ ---------- */
async function pSav() {
  const y = S.year, f = filters(['year', 'st']);
  if (y > lastActive()) return f + noData();
  const d = await getData('savings', { year: y });
  const L = d.accounts.filter(a => !S.st || a.type === S.st);
  if (!L.length) return f + noData();
  const sv = sum(d.accounts.filter(a => a.type !== 'বিনিয়োগ'), 'value'), iv = sum(d.accounts.filter(a => a.type === 'বিনিয়োগ'), 'value');
  const la = lastActive(), ys = d.years.filter(yy => yy <= la);
  const tr = ys.map((_, i) => d.trend.filter(a => !S.st || a.type === S.st).reduce((s, a) => s + a.byYear[i], 0));
  let h = f + `<p class="note">বছর শেষে মূল্য, ${y}</p><div class="grid">${card('মোট ' + (S.st || 'সঞ্চয় ও বিনিয়োগ'), tk(sum(L, 'value')), '', 'big')}${S.st ? '' : card('শুধু সঞ্চয়', tk(sv)) + card('শুধু বিনিয়োগ', tk(iv))}${card('এ বছর জমা', tk(sum(L, 'deposits')))}${card('লভ্যাংশ', tk(sum(L, 'dividends')))}${card('উত্তোলন', tk(sum(L, 'withdrawals')))}</div>`;
  h += `<h3>অ্যাকাউন্ট অনুযায়ী মূল্য, ${y}</h3><div class="panel">${shareList(L.map(a => ({ n: a.name, v: a.value })), sum(L, 'value'))}</div>` + trendBlock('বছর শেষে মোট মূল্য', ys, tr, 'একাধিক বছরের এন্ট্রি এলে বছর অনুযায়ী গ্রাফ এখানে আসবে।');
  h += `<h3>অ্যাকাউন্ট, ${y}</h3><div class="tw"><table><thead><tr><th>অ্যাকাউন্ট</th><th>ধরন</th><th style="text-align:right">বছরের শুরুতে</th><th style="text-align:right">জমা</th><th style="text-align:right">লভ্যাংশ</th><th style="text-align:right">উত্তোলন</th><th style="text-align:right">স্থানান্তর</th><th style="text-align:right">বছর শেষে</th></tr></thead><tbody>` +
    L.map(a => `<tr><td>${esc(a.name)}</td><td>${esc(a.type)}</td><td class="n">${fmt(a.yearStart)}</td><td class="n">${fmt(a.deposits)}</td><td class="n">${fmt(a.dividends)}</td><td class="n">${fmt(a.withdrawals)}</td><td class="n">${tk(a.transferIn - a.transferOut)}</td><td class="n">${fmt(a.value)}${a.marketValue !== null ? '<br><small style="color:var(--mute)">বাজারমূল্য</small>' : ''}</td></tr>`).join('') +
    `<tr><td><b>মোট</b></td><td></td><td class="n">${fmt(sum(L, 'yearStart'))}</td><td class="n">${fmt(sum(L, 'deposits'))}</td><td class="n">${fmt(sum(L, 'dividends'))}</td><td class="n">${fmt(sum(L, 'withdrawals'))}</td><td class="n">${tk(sum(L, 'transferIn') - sum(L, 'transferOut'))}</td><td class="n">${fmt(sum(L, 'value'))}</td></tr></tbody></table></div>`;
  const types = {}; d.accounts.forEach(a => { types[a.name] = a.type; });
  const fd = (d.fdr || []).filter(x => !S.st || types[x.account] === S.st);
  if (fd.length) {
    const rate = r => r ? +((r < 1 ? r * 100 : r)).toFixed(2) + '%' : '—';
    h += `<h3>FDR / মেয়াদি জমা</h3><div class="panel">` + fd.map(x => `<div class="row"><div class="rl"><span>${esc(x.account)}</span><span>${tk(x.principal)}</span></div><small style="color:var(--mute)">সুদের হার ${rate(x.ratePct)}, মেয়াদ ${fmt(x.termMonths)} মাস${x.startDate ? ', শুরু ' + dtf(x.startDate) : ''}${x.renewDate ? ', মেয়াদ শেষ ' + dtf(x.renewDate) : ''}</small>${x.expectedInterest !== null ? `<small style="color:var(--mute)">প্রত্যাশিত সুদ ${tk(x.expectedInterest)}${x.status ? ' · ' + esc(x.status) : ''}</small>` : ''}</div>`).join('') + '</div>';
  }
  return h;
}

/* ---------- ঋণ ---------- */
async function pDebt() {
  const y = S.year, f = filters(['year', 'ct']);
  if (y > lastActive()) return f + noData();
  const d = await getData('debts', { year: y });
  const L = d.creditors.filter(c => !S.ct || c.name === S.ct);
  if (!L.length) return f + noData();
  const la = lastActive(), ys = d.years.filter(yy => yy <= la);
  const tr = ys.map((_, i) => d.trend.filter(c => !S.ct || c.name === S.ct).reduce((s, c) => s + c.byYear[i], 0));
  let h = f + `<p class="note">বছর শেষে ঋণের অবস্থা, ${y}</p><div class="grid">${card((S.ct ? esc(S.ct) + ' — ' : '') + 'ঋণ বাকি', tk(sum(L, 'closing')), 'neg', 'big')}${card('এ বছর পরিশোধ', tk(sum(L, 'paid')))}${card('নতুন দেনা', tk(sum(L, 'newDebt')))}${card('বছরের শুরুতে', tk(sum(L, 'yearStart')))}${card('শুরুর মোট ঋণ', tk(sum(L, 'opening')))}</div>`;
  h += `<h3>পাওনাদার অনুযায়ী ঋণ বাকি, ${y}</h3><div class="panel">${shareList(L.map(c => ({ n: c.name, v: c.closing })), sum(L, 'closing'), '#f0705f')}</div>` + trendBlock('বছর শেষে ঋণ বাকি', ys, tr, 'একাধিক বছরের এন্ট্রি এলে ঋণ কমার গ্রাফ এখানে আসবে।');
  h += `<h3>পাওনাদার, ${y}</h3><div class="panel">` + L.map(c => `<div class="row"><div class="rl"><span>${esc(c.name)}</span><span>${tk(c.closing)} বাকি</span></div><div class="bar"><i style="width:${Math.min(100, c.payRate * 100)}%"></i></div><small style="color:var(--mute)">বছরের শুরুতে ${tk(c.yearStart)}${c.newDebt ? ', নতুন ' + tk(c.newDebt) : ''}, পরিশোধ ${tk(c.paid)}</small></div>`).join('') + '</div>';
  return h;
}

Object.assign(VIEWS, { bud: pBud, sav: pSav, debt: pDebt });
