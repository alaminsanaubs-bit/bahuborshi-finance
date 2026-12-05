/* বহুবর্ষী ফাইন্যান্স — লেনদেন পেজ (উন্নত): সব আইটেমের ড্রপডাউন + ছোট খোঁজার ঘর
   এই ফাইল app.js-এর পরে লোড হয়। */
'use strict';
S.itm = '';

async function pTx2() {
  const ks = S.yr0 ? ['yr0', 'm0', 'ty', 'mn'] : ['yr0', 'ty', 'mn'], its = S.meta.items;
  if (S.itm && S.mn && !its.some(i => i.name === S.itm && i.main === S.mn)) S.itm = '';   // খাত বদলালে অমিল আইটেম সরে যায়
  const opt = i => `<option value="${esc(i.name)}" ${i.name === S.itm ? 'selected' : ''}>${esc(i.name)}</option>`;
  let sel;
  if (S.mn) sel = its.filter(i => i.main === S.mn).map(opt).join('');
  else {
    const known = S.meta.mains.map(m => { const l = its.filter(i => i.main === m); return l.length ? `<optgroup label="${esc(m)}">${l.map(opt).join('')}</optgroup>` : ''; }).join('');
    const rest = its.filter(i => !S.meta.mains.includes(i.main));
    sel = known + (rest.length ? `<optgroup label="অন্যান্য">${rest.map(opt).join('')}</optgroup>` : '');
  }
  return filters(ks) + `<div class="inrow"><label class="fl"><small>আইটেম</small><select data-k="itm"><option value="">সব আইটেম</option>${sel}</select></label><input class="srch" id="q" placeholder="খুঁজুন" value="${esc(S.q)}" aria-label="খুঁজুন"></div><div id="txres"></div>`;
}

// app.js-এর loadTx-এর মতোই, শুধু আইটেম দিয়েও ছাঁকে
loadTx = async function () {
  const my = ++txSeq, box = $('#txres'); if (!box) return;
  box.innerHTML = '<div class="panel empty">লোড হচ্ছে…</div>';
  const p = { limit: 20, offset: S.pg * 20 };
  if (S.ty) p.type = S.ty; if (S.mn) p.main = S.mn; if (S.itm) p.item = S.itm; if (S.q.trim()) p.q = S.q.trim();
  if (S.yr0) { const y = S.yr0, m = S.m0; p.from = m ? `${y}-${pad2(m)}-01` : `${y}-01-01`; p.to = m ? `${y}-${pad2(m)}-${pad2(new Date(y, m, 0).getDate())}` : `${y}-12-31`; }
  try { const r = await getData('transactions', p); if (my === txSeq) box.innerHTML = txHtml(r); }
  catch (e) { if (my === txSeq) box.innerHTML = `<div class="warn">${esc(errText(e))}</div>`; }
};

VIEWS.tx = pTx2;
