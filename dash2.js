/* বহুবর্ষী ফাইন্যান্স — হোম ও ড্যাশবোর্ড (উন্নত)
   মোট ব্যয় = সঞ্চয় ও ঋণ শোধ সহ সব খরচ (শিটের "মোট বণ্টন")
   জীবনযাত্রার ব্যয় = সঞ্চয় ও ঋণ শোধ বাদে বাকি সব
   এই ফাইল pages5.js ও pages6.js-এর পরে এবং health.js-এর আগে লোড হয়। */
'use strict';
const TOTAL_LBL = 'মোট ব্যয় (সঞ্চয় ও ঋণ শোধ সহ)';
const LIVING_LBL = 'জীবনযাত্রার ব্যয় (সঞ্চয় ও ঋণ শোধ বাদে)';
const C_LIV = '#4fcf8d', C_SAV = '#e5b94e', C_DEBT = '#f0705f';

// ব্যয় তিন অংশে: একটা লম্বা বার + প্রতি অংশের টাকা ও শতাংশ
function spendSplit(liv, sav, debt) {
  const parts = [{ n: 'জীবনযাত্রা', v: liv, c: C_LIV }, { n: 'সঞ্চয়ে জমা', v: sav, c: C_SAV }, { n: 'ঋণ পরিশোধ', v: debt, c: C_DEBT }], t = liv + sav + debt;
  return `<div style="display:flex;height:18px;border-radius:9px;overflow:hidden;background:var(--bg);margin-bottom:6px">${parts.map(p => `<i style="width:${t ? Math.max(0, p.v) / t * 100 : 0}%;background:${p.c}"></i>`).join('')}</div>` +
    parts.map(p => `<div class="kv"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${p.c};margin-right:7px"></i>${p.n}</span><b>${tk(p.v)} <small style="color:var(--mute);font-weight:400">${t ? hlPct(p.v / t) : '0%'}</small></b></div>`).join('') +
    `<div class="kv"><span><b>মোট ব্যয়</b></span><b>${tk(t)}</b></div>`;
}
// অগ্রগতির বার (ঋণমুক্তি, বাজেট ব্যবহার)
const progress = (frac, clr) => `<div class="bar" style="margin:8px 0"><i style="width:${Math.max(0, Math.min(100, frac * 100))}%${clr ? ';background:' + clr : ''}"></i></div>`;

// মাসভিত্তিক স্তূপ-চার্ট: প্রতি মাসের বারে তিন অংশ, মাথায় মোট টাকা
function stackBars(labels, parts, h = 215) {
  const W = 360, pl = 4, pb = 22, pt = 46, n = labels.length, gw = (W - pl * 2) / n, bw = Math.min(22, gw - 6);
  const tot = labels.map((_, i) => parts.reduce((s, p) => s + (p.v[i] || 0), 0)), mx = Math.max(1, ...tot);
  let o = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="চার্ট">`;
  for (let g = 0; g <= 3; g++) { const y = pt + (h - pb - pt) * g / 3; o += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#1f5f44" stroke-width=".6"/>`; }
  labels.forEach((l, i) => {
    const x = pl + i * gw + (gw - bw) / 2; let y = h - pb;
    parts.forEach(p => { const v = p.v[i] || 0, bh = (h - pb - pt) * v / mx; if (v > 0) { y -= bh; o += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="${p.c}"/>`; } });
    if (tot[i]) o += `<text transform="rotate(-90 ${x + bw / 2 + 3} ${y - 4})" x="${x + bw / 2 + 3}" y="${y - 4}" font-size="8" fill="#f3f8f4">${fmt(tot[i])}</text>`;
    o += `<text x="${pl + i * gw + gw / 2}" y="${h - 7}" text-anchor="middle" font-size="8" fill="#9fbcad">${l}</text>`;
  });
  return o + '</svg>';
}
const splitLeg = () => leg([{ n: 'জীবনযাত্রা', c: C_LIV }, { n: 'সঞ্চয়ে জমা', c: C_SAV }, { n: 'ঋণ পরিশোধ', c: C_DEBT }]);


/* ---------- আয় বিশ্লেষণ: ধরন, উৎস ও উৎসের নাম ধরে বাছাই ---------- */
let INC_NONE = false;
Object.assign(FL, {
  it: ['আয়ের ধরন', () => [['', 'সব ধরন'], ['নিয়মিত', 'নিয়মিত'], ['অনিয়মিত', 'অনিয়মিত']]],
  is: ['আয়ের উৎস', () => [['', 'সব উৎস'], ...S.meta.sources.map(s => [s.name, s.name])]],
  inm: ['উৎসের নাম', () => [['', 'সব নাম'], ...S.meta.sourceNames.map(n => [n, n]), ...(INC_NONE ? [['__none__', '(নাম নেই)']] : [])]]
});
S.it = ''; S.is = ''; S.inm = '';

function incomeBlock(ir, y) {
  INC_NONE = ir.rows.some(r => !r.name);
  const M = S.month, mi = M - 1, lab = M ? S.meta.monthNames[M - 1] + ' ' + y : 'সম্পূর্ণ ' + y;
  const rows = ir.rows.filter(r => (!S.it || r.type === S.it) && (!S.is || r.source === S.is) && (!S.inm || (S.inm === '__none__' ? !r.name : r.name === S.inm)));
  const val = r => M ? r.byMonth[mi] : r.byMonth.reduce((a, b) => a + b, 0);
  const tot = rows.reduce((s, r) => s + val(r), 0), allTot = ir.rows.reduce((s, r) => s + val(r), 0);
  const reg = rows.filter(r => r.type === 'নিয়মিত').reduce((s, r) => s + val(r), 0), irr = tot - reg;
  const bySrc = {}, byName = {};
  rows.forEach(r => { bySrc[r.source] = (bySrc[r.source] || 0) + val(r); const nm = r.name || '(নাম নেই)'; byName[nm] = (byName[nm] || 0) + val(r); });
  const lst = o => Object.keys(o).filter(k => o[k]).sort((a, b) => o[b] - o[a]).map(k => ({ n: k, v: o[k] }));
  const monthly = SH.map((_, i) => rows.reduce((s, r) => s + r.byMonth[i], 0));
  let h = `<h3>আয় বিশ্লেষণ (${lab})</h3>` + filters(['it', 'is', 'inm']);
  if (!tot) return h + '<div class="panel empty">এই বাছাইয়ে তথ্য পাওয়া যায়নি</div>';
  h += `<div class="grid">${card('মোট আয় (বাছাই অনুযায়ী)', tk(tot), '', 'big')}${card('নিয়মিত আয়', tk(reg))}${card('অনিয়মিত আয়', tk(irr))}</div><p class="note" style="margin-top:6px">${S.it || S.is || S.inm ? 'এ সময়ের মোট আয়ের ' + (allTot ? hlPct(tot / allTot) : '—') + '। ' : ''}নিয়মিত ${tot ? hlPct(reg / tot) : '—'}, অনিয়মিত ${tot ? hlPct(irr / tot) : '—'}।</p>`;
  h += `<div class="panel"><div class="leg"><span><i style="background:#e5b94e"></i>মাসভিত্তিক আয়, ${y}</span></div>${bars(SH, [{ v: monthly, c: '#e5b94e' }])}</div>`;
  h += `<div class="two"><div><h3>উৎস অনুযায়ী</h3><div class="panel">${shareList(lst(bySrc), tot, C_SAV)}</div></div><div><h3>উৎসের নাম অনুযায়ী</h3><div class="panel">${shareList(lst(byName), tot, C_LIV)}</div></div></div>`;
  return h;
}

/* ---------- নিট সম্পদের গতি (রেখা-চার্ট; শূন্যের নিচের সংখ্যাও দেখায়) ---------- */
const sgn = v => (v < 0 ? '−' : '') + fmt(v);
function lineChart(labels, series, h = 240) {
  const W = 360, pl = 12, pr = 12, pt = 54, pb = 24, n = labels.length;
  const all = series.flatMap(s => s.v), mn = Math.min(0, ...all), mx = Math.max(0, ...all), span = (mx - mn) || 1;
  const X = i => n === 1 ? W / 2 : pl + (W - pl - pr) * i / (n - 1), Y = v => pt + (h - pt - pb) * (mx - v) / span;
  let o = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="চার্ট"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#9fbcad" stroke-width=".8" stroke-dasharray="4 3"/><text x="2" y="${Y(0) + 10}" font-size="8" fill="#9fbcad">শূন্য</text>`;
  series.forEach(s => {
    o += `<polyline fill="none" stroke="${s.c}" stroke-width="${s.w || 2}" stroke-linejoin="round" points="${s.v.map((v, i) => X(i) + ',' + Y(v)).join(' ')}"/>`;
    s.v.forEach((v, i) => {
      o += `<circle cx="${X(i)}" cy="${Y(v)}" r="${s.nums ? 3 : 2}" fill="${s.c}"/>`;
      if (s.nums) o += `<text transform="rotate(-90 ${X(i) + 3} ${Y(v) - 7})" x="${X(i) + 3}" y="${Y(v) - 7}" font-size="8" fill="#f3f8f4">${sgn(v)}</text>`;
    });
  });
  labels.forEach((l, i) => { o += `<text x="${X(i)}" y="${h - 7}" text-anchor="middle" font-size="8" fill="#9fbcad">${l}</text>`; });
  return o + '</svg>';
}
// year দিলে সেই বছরের ১২ মাস (শুরু = আগের বছর শেষ); না দিলে শেষ ১২ মাস
function nwBlock(nw, year) {
  const op = { year: 0, month: 0, assets: nw.opening.assets, debt: nw.opening.debt, net: nw.opening.net };
  let pts = nw.points, start;
  if (year) { start = pts.filter(p => p.year < year).pop() || op; pts = pts.filter(p => p.year === year); }
  else { pts = pts.slice(-12); start = pts.length < 12 ? op : null; }
  if (!pts.length) return '';
  const arr = start ? [start, ...pts] : pts, lbl = arr.map(p => p.month ? SH[p.month - 1] : 'শুরু');
  const ch = arr[arr.length - 1].net - arr[0].net;
  return `<h3>নিট সম্পদের গতি${year ? ', ' + year : ''}</h3><div class="panel">${leg([{ n: 'নিট সম্পদ', c: '#e5b94e' }, { n: 'সম্পদ', c: C_LIV }, { n: 'ঋণ', c: C_DEBT }])}${lineChart(lbl, [{ n: 'ঋণ', c: C_DEBT, v: arr.map(p => p.debt) }, { n: 'সম্পদ', c: C_LIV, v: arr.map(p => p.assets) }, { n: 'নিট', c: '#e5b94e', w: 3, nums: true, v: arr.map(p => p.net) }])}
  <p class="note" style="margin:6px 0 0">${lbl[0] === 'শুরু' ? 'শুরু' : lbl[0]} থেকে ${lbl[lbl.length - 1]} পর্যন্ত নিট সম্পদ ${tk(arr[0].net)} থেকে ${tk(arr[arr.length - 1].net)}; ${ch >= 0 ? 'বেড়েছে ' : 'কমেছে '}${tk(Math.abs(ch))}।</p>
  <details style="margin-top:8px"><summary style="cursor:pointer;color:var(--gold2)">মাসওয়ারি সংখ্যা</summary>${tbl(['মাস', 'সম্পদ', 'ঋণ', 'নিট সম্পদ'], arr.map((p, i) => [lbl[i], fmt(p.assets), fmt(p.debt), tk(p.net)]))}</details></div>`;
}

/* ---------- হোম ---------- */
async function pHome2() {
  const a = await getData('alltime');
  const hero = `<div class="hero"><img src="profile.jpg" alt=""><div><h1>বহুবর্ষী ফাইন্যান্স</h1><p>পারিবারিক আর্থিক হিসাব ২০২৬–২০৩৫</p></div></div>`;
  if (!a.available) return hero + noData();
  const last = a.years[a.years.length - 1].year, [d, nw] = await Promise.all([getData('dashboard', { year: last }), getData('networth')]);
  const t = a.totals, w = a.wealth, cr = a.breakdown.creditors;
  const dBase = cr.reduce((s, c) => s + c.opening + c.newDebt, 0), dPaid = cr.reduce((s, c) => s + c.paid, 0);
  return hero + `<h3>${a.years[0].year} থেকে আজ পর্যন্ত প্রকৃত হিসাব</h3><p class="note">শুধু এন্ট্রি করা তথ্য (${fmt(a.entries)}টি)। আজের পরের এন্ট্রি, বাজেট ও অনুমান ধরা হয়নি।${a.excludedFutureEntries ? ' ভবিষ্যতের ' + fmt(a.excludedFutureEntries) + 'টি এন্ট্রি বাদ আছে।' : ''}</p>
  <div class="grid">${card('নিট সম্পদ (সম্পদ + নগদ − ঋণ)', tk(w.netWorth), w.netWorth < 0 ? 'neg' : '', 'big')}
  ${card('মোট আয়', tk(t.income))}${card(TOTAL_LBL, tk(t.dist))}${card(LIVING_LBL, tk(t.livingExpenses))}${card('সঞ্চয়ে জমা', tk(t.savingsDist))}${card('ঋণ পরিশোধ', tk(t.debtPaid))}
  ${card('মোট সঞ্চয়', tk(w.savingsOnly))}${card('মোট বিনিয়োগ', tk(w.investments))}${card('মোট সম্পদ', tk(w.assets))}${card('ঋণ বাকি', tk(w.debt), 'neg')}</div>
  <p class="note" style="margin-top:8px">সম্পদ = শুরুর ব্যালেন্স + আজ পর্যন্ত এন্ট্রি। বিনিয়োগের বাজারমূল্য ধরা হয়নি।</p>
  <h3>মোট ব্যয় কোথায় গেছে</h3><div class="panel">${spendSplit(t.livingExpenses, t.savingsDist, t.debtPaid)}<p class="note" style="margin:8px 0 0">আয়ের ${t.income ? hlPct(t.dist / t.income) : '—'} ব্যয় হয়েছে; আয়ের ${t.income ? hlPct(t.savingsDist / t.income) : '—'} জমা, ${t.income ? hlPct(t.debtPaid / t.income) : '—'} ঋণ শোধে।</p></div>
  <h3>ঋণমুক্তির অগ্রগতি</h3><div class="panel"><div class="rl"><span>শুরুর ঋণ ও নতুন দেনা ${tk(dBase)}</span><span>${dBase ? hlPct(dPaid / dBase) : '—'} শোধ</span></div>${progress(dBase ? dPaid / dBase : 0, C_LIV)}<small style="color:var(--mute)">শোধ ${tk(dPaid)} · বাকি ${tk(w.debt)}</small></div>
  ${nwBlock(nw, 0)}
  <h3>মাসভিত্তিক আয় ও মোট ব্যয়, ${last}</h3><div class="panel">${leg([{ n: 'আয়', c: '#e5b94e' }, { n: 'মোট ব্যয়', c: '#4fcf8d' }])}${bars(SH, [{ v: d.months.map(m => m.income), c: '#e5b94e' }, { v: d.months.map(m => m.dist), c: '#4fcf8d' }])}</div>`;
}

/* ---------- ড্যাশবোর্ড ---------- */
async function pDash2() {
  const y = S.year, f = filters(['year', 'month', 'mn']), M = S.month;
  const [d, an, mo, sv, db, cm, ir, nw] = await Promise.all([getData('dashboard', { year: y }), getData('annual', { year: y }),
    M ? getData('month', { year: y, month: M }) : null, M ? null : getData('savings', { year: y }), M ? null : getData('debts', { year: y }), getData('compare'), getData('incomerows', { year: y }), getData('networth')]);
  if (!d.totals.income && !d.totals.dist) return f + noData();
  const ms = M ? [d.months[M - 1]] : d.months;
  if (M && !ms[0].income && !ms[0].dist) return f + noData();
  const inc = sum(ms, 'income'), dist = sum(ms, 'dist'), sav = sum(ms, 'savings'), reg = sum(ms, 'regular');
  const debtPaid = M ? mo.debtPaid : d.totals.debtPaid, living = dist - sav - debtPaid;
  const lab = M ? S.meta.monthNames[M - 1] + ' ' + y : 'সম্পূর্ণ ' + y;
  let h = f + `<p class="note">${lab}</p><div class="grid">${card('মোট আয়', tk(inc), '', 'big')}${card(TOTAL_LBL, tk(dist))}${card(LIVING_LBL, tk(living))}${card('সঞ্চয়ে জমা', tk(sav))}${card('ঋণ পরিশোধ', tk(debtPaid))}${card('আয় − মোট ব্যয়', tk(inc - dist), inc - dist < 0 ? 'neg' : '')}${card('সঞ্চয়ের হার', inc ? pctF.format(sav / inc) : '—')}${card('নিয়মিত আয়', tk(reg))}${card('বাড়তি আয়', tk(inc - reg))}</div>`;
  h += `<h3>মোট ব্যয় কোথায় গেছে (${lab})</h3><div class="panel">${spendSplit(living, sav, debtPaid)}</div>`;
  const tb = M ? sum(mo.mains, 'budget') : d.budget.total, ta = M ? sum(mo.mains, 'actual') : d.budget.actual;
  h += `<h3>বাজেট ব্যবহার (${lab})</h3><div class="panel"><div class="rl"><span>বাজেট ${tk(tb)}</span><span>${tb ? hlPct(ta / tb) : '—'} ব্যবহার</span></div>${progress(tb ? ta / tb : 0, ta > tb ? C_DEBT : C_LIV)}<small style="color:${ta > tb ? 'var(--bad)' : 'var(--mute)'}">মোট ব্যয় ${tk(ta)} · ${ta > tb ? 'বাজেটের চেয়ে ' + tk(ta - tb) + ' বেশি' : 'বাকি ' + tk(tb - ta)}</small></div>`;
  h += incomeBlock(ir, y);
  if (!M) {
    const w = d.wealth, wt = w.savingsOnly + w.investments;
    h += `<h3>বছর শেষে (${y})</h3><div class="grid">${card('মোট সম্পদ', tk(w.assets), '', 'big')}${card('মোট সঞ্চয়', tk(w.savingsOnly))}${card('মোট বিনিয়োগ', tk(w.investments))}${card('ঋণ বাকি', tk(w.debt), 'neg')}${card('নগদ', tk(w.cashEndOfYear))}${card('নিট সম্পদ', tk(w.netWorth), w.netWorth < 0 ? 'neg' : '')}</div>`;
    const inv = sv.accounts.filter(a => a.type === 'বিনিয়োগ'), sa = sv.accounts.filter(a => a.type !== 'বিনিয়োগ' && a.value);
    h += `<h3>সঞ্চয় বনাম বিনিয়োগ</h3><div class="panel"><div style="display:flex;height:18px;border-radius:9px;overflow:hidden;background:var(--bg);margin-bottom:6px"><i style="width:${wt ? w.savingsOnly / wt * 100 : 0}%;background:${C_SAV}"></i><i style="width:${wt ? w.investments / wt * 100 : 0}%;background:${C_LIV}"></i></div>
      <div class="kv"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${C_SAV};margin-right:7px"></i>সঞ্চয়</span><b>${tk(w.savingsOnly)} <small style="color:var(--mute);font-weight:400">${wt ? hlPct(w.savingsOnly / wt) : '0%'}</small></b></div>${sa.map(a => `<div class="kv"><span style="padding-left:17px">${esc(a.name)}</span><span>${tk(a.value)}</span></div>`).join('')}
      <div class="kv"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${C_LIV};margin-right:7px"></i>বিনিয়োগ</span><b>${tk(w.investments)} <small style="color:var(--mute);font-weight:400">${wt ? hlPct(w.investments / wt) : '0%'}</small></b></div>${inv.map(a => `<div class="kv"><span style="padding-left:17px">${esc(a.name)}</span><span>${tk(a.value)}</span></div>`).join('')}</div>`;
    if ((sv.fdr || []).length) h += `<h3>বিনিয়োগের সারাংশ (FDR)</h3><div class="panel">` + sv.fdr.map(x => `<div class="row"><div class="rl"><span>${esc(x.account)}</span><span>${tk(x.principal)}</span></div><small style="color:var(--mute)">${x.termMonths ? 'মেয়াদ ' + fmt(x.termMonths) + ' মাস' : ''}${x.startDate ? ', শুরু ' + dtf(x.startDate) : ''}${x.renewDate ? ', মেয়াদ শেষ ' + dtf(x.renewDate) : ''}${x.expectedInterest !== null ? ', প্রত্যাশিত সুদ ' + tk(x.expectedInterest) : ''}</small></div>`).join('') + '</div>';
    const dBase = db.totals.yearStart + db.totals.newDebt;
    h += `<h3>ঋণ পরিশোধের অগ্রগতি (${y})</h3><div class="panel"><div class="rl"><span>বছরের শুরুতে ও নতুন দেনা ${tk(dBase)}</span><span>${dBase ? hlPct(db.totals.paid / dBase) : '—'} শোধ</span></div>${progress(dBase ? db.totals.paid / dBase : 0, C_LIV)}<small style="color:var(--mute)">শোধ ${tk(db.totals.paid)} · বাকি ${tk(db.totals.closing)}</small></div>`;
  }
  h += nwBlock(nw, y);
  // মাসভিত্তিক চার্ট
  const sM = S.meta.savingsMain, dM = S.meta.debtMain, pm = fn => SH.map((_, i) => an.mainsActual.filter(fn).reduce((s, m) => s + m.byMonth[i], 0));
  const one = S.mn ? bars(SH, [{ v: an.mainsActual.find(x => x.name === S.mn).byMonth, c: '#e5b94e' }]) : bars(SH, [{ v: d.months.map(m => m.savings), c: '#e5b94e' }]);
  h += `<h3>মাসভিত্তিক মোট ব্যয়, তিন অংশে</h3><div class="panel">${splitLeg()}${stackBars(SH, [{ v: pm(m => m.name !== sM && m.name !== dM), c: C_LIV }, { v: pm(m => m.name === sM), c: C_SAV }, { v: pm(m => m.name === dM), c: C_DEBT }])}</div>`;
  h += `<div class="two"><div><h3>আয় বনাম মোট ব্যয়</h3><div class="panel">${leg([{ n: 'আয়', c: '#e5b94e' }, { n: 'মোট ব্যয়', c: '#4fcf8d' }])}${bars(SH, [{ v: d.months.map(m => m.income), c: '#e5b94e' }, { v: d.months.map(m => m.dist), c: '#4fcf8d' }])}</div></div><div><h3>${S.mn ? 'মাসভিত্তিক: ' + esc(S.mn) : 'মাসভিত্তিক সঞ্চয়'}</h3><div class="panel">${one}</div></div></div>`;
  const cy = cm.rows.filter(r => r.hasData);
  if (cy.length) h += `<h3>বছরভিত্তিক আয় ও মোট ব্যয়</h3><div class="panel">${leg([{ n: 'আয়', c: '#e5b94e' }, { n: 'মোট ব্যয়', c: '#4fcf8d' }])}${bars(cy.map(r => String(r.year)), [{ v: cy.map(r => r.income), c: '#e5b94e' }, { v: cy.map(r => r.dist), c: '#4fcf8d' }])}</div>`;
  const pick = (arr, n) => { const r = arr.find(x => x.name === n); return !r ? 0 : M ? r.byMonth[M - 1] : r.total; };
  h += `<h3>কোন খাতে কত বণ্টন (${lab})</h3><div class="panel">` + an.mainsActual.filter(m => !S.mn || m.name === S.mn).map(m => {
    const a = pick(an.mainsActual, m.name); if (!a) return '';
    const its = an.items.filter(i => i.main === m.name && (M ? i.byMonth[M - 1] : i.total)).map(i => `<div class="kv"><span>${esc(i.name)}</span><b>${tk(M ? i.byMonth[M - 1] : i.total)}</b></div>`).join('');
    return `<details style="border-top:1px solid var(--line);padding:10px 0"><summary class="rl" style="cursor:pointer;list-style:none"><span>${esc(m.name)}</span><span>${tk(a)} <small style="color:var(--mute)">${dist ? Math.round(a / dist * 100) : 0}%</small></span></summary><div class="bar" style="margin:8px 0"><i style="width:${dist ? a / dist * 100 : 0}%"></i></div>${its}</details>`;
  }).join('') + '</div>';
  h += `<h3>মাস অনুযায়ী ছক, ${y}</h3><div class="tw"><table><thead><tr><th>মাস</th><th style="text-align:right">আয়</th>${an.mainsActual.map(m => `<th style="text-align:right">${esc(m.name)}</th>`).join('')}</tr></thead><tbody>` +
    d.months.map((m, i) => (m.income || m.dist) ? `<tr><td>${esc(m.name)}</td><td class="n">${fmt(m.income)}</td>${an.mainsActual.map(x => `<td class="n">${fmt(x.byMonth[i])}</td>`).join('')}</tr>` : '').join('') +
    `<tr><td><b>মোট</b></td><td class="n">${fmt(d.totals.income)}</td>${an.mainsActual.map(x => `<td class="n">${fmt(x.total)}</td>`).join('')}</tr></tbody></table></div>`;
  return h;
}

// সর্বমোট হিসাব পেজেও একই নাম
const _d2All = VIEWS.all;
const d2Relabel = h => h.replace('<small>জীবনযাত্রা খরচ</small>', '<small>' + LIVING_LBL + '</small>').replace('<small>মোট বণ্টন</small>', '<small>' + TOTAL_LBL + '</small>');
VIEWS.all = async () => d2Relabel(await _d2All());
VIEWS.home = pHome2;
VIEWS.dash = pDash2;
