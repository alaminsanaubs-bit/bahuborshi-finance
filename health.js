/* বহুবর্ষী ফাইন্যান্স — স্বাস্থ্য বাতি (৫টি বিষয় মিলিয়ে)
   ফাইল ও নগদ · জরুরি তহবিল · ঋণের চাপ · বাজেট · সম্পদের গতি
   এই ফাইল app.js, pages2.js, pages3.js, pages4.js-এর পরে এবং offline.js-এর আগে লোড হয়। */
'use strict';
const HL_CLR = { green: 'var(--ok)', yellow: 'var(--gold)', red: 'var(--bad)', info: 'var(--mute)' };
const HL_LBL = { green: 'সব ভালো', yellow: 'নজর দিন', red: 'ঠিক করুন' };
const HL_TTL = { file: 'ফাইল ও নগদ', emergency: 'জরুরি তহবিল', debt: 'ঋণের চাপ', budget: 'বাজেট', wealth: 'সম্পদের গতি' };
const hlDot = (c, sz = 14) => `<span style="display:inline-block;width:${sz}px;height:${sz}px;border-radius:50%;background:${HL_CLR[c]};box-shadow:0 0 10px ${HL_CLR[c]};flex:none"></span>`;
const hlPct = x => (x * 100).toFixed(1).replace(/\.0$/, '') + '%';

function hlText(i) {
  const v = i.v;
  if (i.key === 'file') {
    if (i.code === 'red') return 'ফাইলে ভুল (⚠) আছে অথবা হাতের নগদ ঋণাত্মক। মালিক সেটিংসে যাচাই দেখুন।';
    if (v.cash > 0) return 'হাতে অবণ্টিত নগদ ' + tk(v.cash) + ' আছে। কোনো খাতে বণ্টন দিন, নয়তো হাতে রাখুন।';
    if (v.info) return 'ফাইলের যাচাইয়ে তথ্য-বার্তা (ℹ) আছে' + (v.detail ? ' — ' + esc(v.detail) : '') + '। ভুল নয়, নজরে রাখার জন্য।';
    return 'ফাইলের সব যাচাই ঠিক আছে।';
  }
  if (i.key === 'emergency') {
    if (v.months === null) return 'গড় জীবনযাত্রা খরচ হিসাব করা যায়নি।';
    let t = 'জরুরি তহবিলে ' + tk(v.balance) + ', মাসে গড় জীবনযাত্রা খরচ ' + tk(v.living) + '। এতে ' + v.months.toFixed(1) + ' মাস চলবে (লক্ষ্য ' + v.target + ' মাস)।';
    if (v.planned > 0 && v.months < v.target) t += ' পরিকল্পিত ' + tk(v.planned) + ' জমা হলে প্রায় ' + v.plannedMonths.toFixed(1) + ' মাস চলবে।';
    return t;
  }
  if (i.key === 'debt') {
    if (v.closing <= 0) return 'কোনো ঋণ বাকি নেই।';
    if (v.paid <= 0) return 'ঋণ ' + tk(v.closing) + ' বাকি, কিন্তু এ বছর কিছু পরিশোধ হয়নি।';
    return 'আয়ের ' + hlPct(v.dsr) + ' ঋণ শোধে যাচ্ছে (30%-এর নিচে ভালো, 40%-এর বেশি চাপ)। বাকি ' + tk(v.closing) + (v.payoffMonths ? '; এই গতিতে প্রায় ' + Math.ceil(v.payoffMonths) + ' মাসে ঋণমুক্ত।' : '।');
  }
  if (i.key === 'budget') {
    if (!v.over.length) return 'জীবনযাত্রার সব খাত বাজেটের মধ্যে আছে।';
    return v.over.map(o => esc(o.name) + (o.usage ? ' ' + hlPct(o.usage) : ' (বাজেট নেই)')).join(', ') + ' বাজেটের বেশি।' + (v.goodOver.length ? ' (সঞ্চয় ও ঋণ শোধ বেশি দেওয়া ভালো, তাই ধরা হয়নি।)' : '');
  }
  if (i.key === 'wealth') {
    return 'নিট সম্পদ বছরের শুরুতে ' + tk(v.start) + ', এখন ' + tk(v.end) + (v.change >= 0 ? '। বেড়েছে ' : '। কমেছে ') + tk(Math.abs(v.change)) + '। সঞ্চয়ের হার ' + hlPct(v.savingsRate) + '।';
  }
  return '';
}

function healthBlock(h, open) {
  if (!h || !h.available) return '';
  const o = h.overall, r = h.rules;
  const rows = h.items.map(i => `<div style="display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line)">${hlDot(i.code, 12)}<div style="min-width:0"><b style="font-weight:600">${HL_TTL[i.key]}</b><br><small style="color:var(--mute);font-size:13px;display:block;overflow-wrap:anywhere">${hlText(i)}</small></div></div>`).join('');
  return `<div class="panel" id="hl"><div style="display:flex;align-items:center;gap:12px">${hlDot(o.code, 22)}<div style="min-width:0"><b style="font-size:18px">স্বাস্থ্য বাতি: ${HL_LBL[o.code]}</b><br><small style="color:var(--mute)">আজ পর্যন্ত, ${h.year} সালের হিসাবে · ${o.score}/${o.max} নম্বর${o.weakest ? ' · সবচেয়ে দুর্বল: ' + HL_TTL[o.weakest] : ''}</small></div></div>
  <details${open ? ' open' : ''} style="margin-top:8px"><summary style="cursor:pointer;color:var(--gold2)">৫টি বিষয় দেখুন</summary>${rows}
  <small style="color:var(--mute);font-size:12px;display:block;margin-top:8px">সীমাগুলো অ্যাপের প্রস্তাব, আপনার Excel-এর নিয়ম নয়: জরুরি তহবিল ${r.EF_TARGET_MONTHS} মাসের খরচ, ঋণ শোধ আয়ের ${Math.round(r.DSR_YELLOW * 100)}%/${Math.round(r.DSR_RED * 100)}%, বাজেট ${Math.round(r.BUDGET_RED_OVER * 100)}%। প্রতিটি বিষয়ে 🟢=2, 🟡=1, 🔴=0 নম্বর।</small></details></div>`;
}

const _hlHome = VIEWS.home, _hlDash = VIEWS.dash, _hlSet = VIEWS.set;
async function withHealth(orig, tag, open) {
  const page = await orig();
  let blk = '';
  try { blk = healthBlock(await getData('health'), open); } catch (e) { blk = ''; }   // পুরোনো সার্ভার হলে বাতি বাদ, বাকি পেজ ঠিক
  if (!blk) return page;
  const i = page.indexOf(tag);
  return i >= 0 ? page.slice(0, i) + blk + page.slice(i) : page + blk;
}
VIEWS.home = () => withHealth(_hlHome, '<h3>', false);
VIEWS.dash = () => withHealth(_hlDash, '<p class="note">', false);
// সেটিংসে লক্ষ্য ও সীমা দেখাই; মালিককে বদলানোর নিয়মও বলি (এটা Apps Script-এর Script Properties-এ বদলাতে হয়)
function limitsBlock(h) {
  if (!h || !h.available) return '';
  const r = h.rules, owner = S.role === 'owner';
  return `<h3>স্বাস্থ্য বাতির লক্ষ্য ও সীমা</h3><div class="panel"><div class="kv"><span>জরুরি তহবিলের লক্ষ্য</span><b>${r.EF_TARGET_MONTHS} মাসের খরচ</b></div><div class="kv"><span>ঋণ শোধ: সতর্ক / চাপ</span><b>আয়ের ${Math.round(r.DSR_YELLOW * 100)}% / ${Math.round(r.DSR_RED * 100)}%</b></div><div class="kv"><span>বাজেট: লাল সীমা</span><b>${Math.round(r.BUDGET_RED_OVER * 100)}%</b></div>${owner ? '<p class="note" style="margin:10px 0 0">লক্ষ্য বদলাতে (যেমন ৩ থেকে ৬ মাস): Apps Script → ⚙ Project Settings → Script Properties → নাম <b>EF_TARGET_MONTHS</b>, মান <b>6</b> → Save। কোড বদলাতে বা আবার Deploy করতে হবে না।</p>' : ''}</div>`;
}
VIEWS.set = async () => {
  const page = await withHealth(_hlSet, '<p class="note">', true);
  try { return page + limitsBlock(await getData('health')); } catch (e) { return page; }
};
