/* বহুবর্ষী ফাইন্যান্স — বণ্টন ছক: এ মাসে কোন খাতে কত দেওয়া উচিত (হিসাব-যন্ত্র, শুধু দেখার)
   আপনার Excel-এর 'বণ্টন_ছক' শিটের নিয়মে। লেখা আয়ের অঙ্ক শুধু এই স্ক্রিনে হিসাব হয়, কোথাও সংরক্ষণ হয় না।
   এই ফাইল pages4.js-এর পরে লোড হয়। */
'use strict';
Object.assign(FL, { pm: ['মাস', () => S.meta.monthNames.map((m, i) => [i + 1, m])] });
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
  const [b, mo] = await Promise.all([getData('budget', { year: y }), getData('month', { year: y, month: S.pm })]);
  PLAN = { b: b, mo: mo };
  const f = filters(['year', 'pm']);
  const inp = `<div class="fl" style="margin-bottom:12px"><small>ভাগ করার আয় (টাকা), ফাঁকা রাখলে এ মাসের আসল ভিত্তি আয় ধরা হবে</small><input class="srch" id="pinc" inputmode="numeric" autocomplete="off" placeholder="যেমন 45000" value="${esc(S.pinc)}" aria-label="ভাগ করার আয়" style="margin-bottom:0"></div>`;
  return f + inp + '<div id="planres">' + planHtml() + '</div>';
}

function planHtml() {
  const { b, mo } = PLAN, typed = Number(bnDigits(S.pinc)), custom = isFinite(typed) && typed > 0;
  const base = custom ? typed : mo.baseIncome, lab = S.meta.monthNames[S.pm - 1] + ' ' + S.year;
  const given = {}; mo.mains.forEach(x => { given[x.name] = x.actual; });
  const igiven = {}; mo.items.forEach(x => { igiven[x.name] = x.actual; });
  const mains = b.mains.map(m => { const sug = base * m.pct; return { name: m.name, pct: m.pct, sug: sug, given: given[m.name] || 0, rem: sug - (given[m.name] || 0) }; });
  const msug = {}; mains.forEach(m => { msug[m.name] = m.sug; });
  const tS = sum(mains, 'sug'), tG = sum(mains, 'given');
  let h = `<p class="note">${lab}। ধরা আয়: ${custom ? 'আপনার লেখা অঙ্ক' : 'এ মাসের আসল ' + esc(b.basis)} · শুধু হিসাব, কিছু সংরক্ষণ হয় না।</p>`;
  if (!custom && !base) h += `<div class="warn" style="margin-bottom:10px">এ মাসে এখনো আয়ের এন্ট্রি নেই। উপরের ঘরে আয় লিখলে কোন খাতে কত দেওয়া উচিত দেখা যাবে।</div>`;
  h += `<div class="grid">${card('ধরা আয়', tk(base), '', 'big')}${card('মোট প্রস্তাবিত', tk(tS))}${card('এ মাসে দেওয়া হয়েছে', tk(tG))}${card(tS - tG < 0 ? 'বেশি দেওয়া হয়েছে' : 'বাকি আছে', tk(Math.abs(tS - tG)), tS - tG < 0 ? 'neg' : 'pos')}</div>`;
  h += `<h3>১) প্রধান খাত</h3>` + tbl(['খাত', 'কার্যকর %', 'প্রস্তাবিত টাকা', 'এ মাসে দেওয়া হয়েছে', 'বাকি'],
    mains.map(m => [esc(m.name), pctF.format(m.pct), tk(m.sug), tk(m.given), planRem(m.rem)]),
    ['মোট', pctF.format(sum(mains, 'pct')), tk(tS), tk(tG), planRem(tS - tG)]);
  const items = b.items.map(i => { const sug = (msug[i.main] || 0) * i.pct, g = igiven[i.name] || 0; return { name: i.name, main: i.main, pct: i.pct, sug: sug, given: g, rem: sug - g }; }).filter(i => i.pct > 0 || i.given > 0);
  h += `<h3>২) খাত অনুযায়ী আইটেম, সদস্য, পাওনাদার ও অ্যাকাউন্ট</h3>`;
  h += items.length ? mains.filter(m => items.some(i => i.main === m.name)).map(m => {
    const its = items.filter(i => i.main === m.name);
    return `<details class="panel" open><summary style="cursor:pointer;font-weight:600">${esc(m.name)} <small style="color:var(--mute);font-weight:400">· প্রস্তাবিত ${tk(m.sug)}</small></summary>` +
      tbl(['আইটেম', '% (খাতের মধ্যে)', 'প্রস্তাবিত', 'দেওয়া হয়েছে', 'বাকি'], its.map(i => [esc(i.name), pctF.format(i.pct), tk(i.sug), tk(i.given), planRem(i.rem)]),
        ['মোট', pctF.format(sum(its, 'pct')), tk(sum(its, 'sug')), tk(sum(its, 'given')), planRem(sum(its, 'rem'))]) + '</details>';
  }).join('') : noData();
  return h;
}

document.addEventListener('input', e => {
  if (e.target.id !== 'pinc' || !PLAN) return;
  S.pinc = e.target.value;
  const box = $('#planres'); if (box) box.innerHTML = planHtml();
});

Object.assign(VIEWS, { plan: pPlan });
