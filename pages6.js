/* বহুবর্ষী ফাইন্যান্স — বণ্টন ছক: কোন খাতে কত দেওয়া উচিত আর এই বছরে এ পর্যন্ত কত দেওয়া হলো (হিসাব-যন্ত্র, শুধু দেখার)
   আপনার Excel-এর 'বণ্টন_ছক' শিটের নিয়মে। লেখা আয়ের অঙ্ক শুধু এই স্ক্রিনে হিসাব হয়, কোথাও সংরক্ষণ হয় না।
   এই ফাইল pages4.js-এর পরে লোড হয়। */
'use strict';
Object.assign(FL, { pm: ['মাস (এ পর্যন্ত)', () => S.meta.monthNames.map((m, i) => [i + 1, m])] });
IC.plan = '<path d="M4 6h16M4 12h10M4 18h6"/><circle cx="18" cy="16" r="3"/>';
PAGES.splice(PAGES.findIndex(p => p[0] === 'set'), 0, ['plan', 'বণ্টন ছক', 'plan']);
S.pm = 0; S.pinc = '';
let PLAN = null;

const bnDigits = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/[,\s৳]/g, '');
const planRem = v => v < 0 ? `<span class="neg">${tk(v)}</span>` : tk(v);

async function pPlan() {
  const y = S.year;
  if (!S.pm) {
    try { const d = await getData('dashboard', { year: y }); S.pm = d.lastActiveMonth || (new Date().getMonth() + 1); } catch (e) { S.pm = new Date().getMonth() + 1; }
  }
  const [b, an, d] = await Promise.all([getData('budget', { year: y }), getData('annual', { year: y }), getData('dashboard', { year: y })]);
  PLAN = { b: b, an: an, d: d };
  const f = filters(['year', 'pm']);
  const inp = `<div class="fl" style="margin-bottom:12px"><small>এ মাসের ভাগ করার আয় (টাকা), ফাঁকা রাখলে এ মাসের আসল ভিত্তি আয় ধরা হবে</small><input class="srch" id="pinc" inputmode="numeric" autocomplete="off" placeholder="যেমন 45000" value="${esc(S.pinc)}" aria-label="ভাগ করার আয়" style="margin-bottom:0"></div>`;
  return f + inp + '<div id="planres">' + planHtml() + '</div>';
}

function planHtml() {
  const { b, an, d } = PLAN, M = Number(S.pm), typed = Number(bnDigits(S.pinc)), custom = isFinite(typed) && typed > 0;
  const bm = d.months.map(m => b.basis === 'মোট আয়' ? m.income : m.regular);          // প্রতি মাসের আসল ভিত্তি আয়
  const baseM = custom ? typed : bm[M - 1];                                              // বাছা মাসে লেখা আয় (না লিখলে আসল)
  const ytdBase = bm.slice(0, M - 1).reduce((s, v) => s + v, 0) + baseM;                 // জানুয়ারি থেকে বাছা মাস পর্যন্ত ভিত্তি আয়
  const mn = S.meta.monthNames, per = M === 1 ? mn[0] : mn[0] + ' থেকে ' + mn[M - 1], lab = mn[M - 1] + ' ' + S.year;
  const ytd = r => r.byMonth.slice(0, M).reduce((s, v) => s + v, 0);
  const gMain = {}; an.mainsActual.forEach(x => { gMain[x.name] = ytd(x); });
  const gItem = {}; an.items.forEach(x => { gItem[x.name] = ytd(x); });
  const mains = b.mains.map(m => { const sm = baseM * m.pct, sy = ytdBase * m.pct, g = gMain[m.name] || 0; return { name: m.name, pct: m.pct, sm: sm, sy: sy, g: g, rem: sy - g }; });
  const sYtd = {}; mains.forEach(m => { sYtd[m.name] = m.sy; });
  const tM = sum(mains, 'sm'), tY = sum(mains, 'sy'), tG = sum(mains, 'g');
  let h = `<p class="note">${per}, ${S.year}। ধরা আয়: ${custom ? lab + '-এর জন্য আপনার লেখা অঙ্ক' : 'আসল ' + esc(b.basis)}। এ পর্যন্ত প্রস্তাবিত = জানুয়ারি থেকে ${mn[M - 1]} পর্যন্ত প্রতি মাসের আসল আয়ে (শুধু ${mn[M - 1]} আপনার লেখা অঙ্কে)। শুধু হিসাব, কিছু সংরক্ষণ হয় না।</p>`;
  if (!custom && !baseM) h += `<div class="warn" style="margin-bottom:10px">${mn[M - 1]} মাসে এখনো আয়ের এন্ট্রি নেই। উপরের ঘরে আয় লিখলে এ মাসের প্রস্তাবিত দেখা যাবে।</div>`;
  h += `<div class="grid">${card(lab + '-এর ধরা আয়', tk(baseM), '', 'big')}${card('এ মাসের প্রস্তাবিত', tk(tM))}${card('এই বছরে দেওয়া হয়েছে (' + per + ')', tk(tG))}${card('এ পর্যন্ত প্রস্তাবিত', tk(tY))}${card(tY - tG < 0 ? 'এ পর্যন্ত বেশি দেওয়া হয়েছে' : 'এ পর্যন্ত আরও দেওয়া বাকি', tk(Math.abs(tY - tG)), tY - tG < 0 ? 'neg' : 'pos')}</div>`;
  h += `<h3>১) প্রধান খাত</h3>` + tbl(['খাত', 'কার্যকর %', 'এ মাসের প্রস্তাবিত', 'এ পর্যন্ত প্রস্তাবিত', 'এই বছরে দেওয়া হয়েছে', 'বাকি (+) / বেশি (−)'],
    mains.map(m => [esc(m.name), pctF.format(m.pct), tk(m.sm), tk(m.sy), tk(m.g), planRem(m.rem)]),
    ['মোট', pctF.format(sum(mains, 'pct')), tk(tM), tk(tY), tk(tG), planRem(tY - tG)]);
  const items = b.items.map(i => { const sy = (sYtd[i.main] || 0) * i.pct, g = gItem[i.name] || 0; return { name: i.name, main: i.main, pct: i.pct, sm: (mains.find(m => m.name === i.main) || { sm: 0 }).sm * i.pct, sy: sy, g: g, rem: sy - g }; }).filter(i => i.pct > 0 || i.g > 0);
  h += `<h3>২) খাত অনুযায়ী আইটেম, সদস্য, পাওনাদার ও অ্যাকাউন্ট</h3>`;
  h += items.length ? mains.filter(m => items.some(i => i.main === m.name)).map(m => {
    const its = items.filter(i => i.main === m.name);
    return `<details class="panel" open><summary style="cursor:pointer;font-weight:600">${esc(m.name)} <small style="color:var(--mute);font-weight:400">· এ পর্যন্ত প্রস্তাবিত ${tk(m.sy)}, দেওয়া হয়েছে ${tk(m.g)}</small></summary>` +
      tbl(['আইটেম', '% (খাতের মধ্যে)', 'এ মাসের প্রস্তাবিত', 'এ পর্যন্ত প্রস্তাবিত', 'এই বছরে দেওয়া হয়েছে', 'বাকি (+) / বেশি (−)'], its.map(i => [esc(i.name), pctF.format(i.pct), tk(i.sm), tk(i.sy), tk(i.g), planRem(i.rem)]),
        ['মোট', pctF.format(sum(its, 'pct')), tk(sum(its, 'sm')), tk(sum(its, 'sy')), tk(sum(its, 'g')), planRem(sum(its, 'rem'))]) + '</details>';
  }).join('') : noData();
  return h;
}

document.addEventListener('input', e => {
  if (e.target.id !== 'pinc' || !PLAN) return;
  S.pinc = e.target.value;
  const box = $('#planres'); if (box) box.innerHTML = planHtml();
});

Object.assign(VIEWS, { plan: pPlan });
