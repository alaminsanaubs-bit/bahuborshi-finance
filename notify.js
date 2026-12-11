/* বহুবর্ষী ফাইন্যান্স — শব্দ ও নোটিফিকেশন
   ১) যেকোনো বাটনে চাপলে হালকা শব্দ, পেজ খুললে নরম শব্দ, নতুন নোটিফিকেশনে ঘণ্টির শব্দ (সেটিংসে বন্ধ করা যায়)
   ২) ওপরে 🔔 আইকন: স্বয়ংক্রিয় বার্তা (ঋণ পরিশোধ, জরুরি তহবিল, বাজেট, FDR, নতুন এন্ট্রি...) ও মালিকের বার্তা
   ৩) মালিক PIN-এ ঢুকলে বার্তা লিখে পাঠানো/মোছা যায়; পরিবার শুধু পড়তে পারে। এটা শিটে কিছু লেখে না।
   এই ফাইল offline.js, pinpad.js ও motion.js-এর পরে লোড হয়। */
'use strict';
(function () {
  /* ---------- শব্দ ---------- */
  const snd = { ctx: null };
  const soundOn = () => { try { return localStorage.getItem('mf_snd') !== '0'; } catch (e) { return true; } };
  function ac() {
    try {
      if (!snd.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; snd.ctx = new C(); }
      if (snd.ctx.state === 'suspended') snd.ctx.resume();
      return snd.ctx;
    } catch (e) { return null; }
  }
  function tone(f, t0, d, v, type) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.03);
  }
  const SND = {
    tap() { tone(900, 0, 0.05, 0.035); },
    open() { tone(520, 0, 0.09, 0.05); tone(780, 0.08, 0.12, 0.05); },
    notify() { tone(880, 0, 0.2, 0.09, 'triangle'); tone(1319, 0.14, 0.34, 0.08, 'triangle'); },
    err() { tone(200, 0, 0.15, 0.05, 'sawtooth'); }
  };
  const play = n => { if (!soundOn()) return; try { SND[n](); } catch (e) { /* শব্দ না হলেও অ্যাপ চলবে */ } };
  document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('button,a,summary,select,[data-p],.chip')) { ac(); play('tap'); } }, { passive: true });
  new MutationObserver(() => { if ($('#dots').classList.contains('err')) play('err'); }).observe($('#dots'), { attributes: true, attributeFilter: ['class'] });

  /* ---------- 🔔 আইকন ও প্যানেল ---------- */
  const st = document.createElement('style');
  st.textContent = `
#bell{position:relative;padding:6px 10px}
#bell svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;display:block}
#bellN{position:absolute;top:-6px;right:-5px;min-width:18px;height:18px;border-radius:9px;background:var(--bad);color:#fff;font-size:11px;font-style:normal;font-weight:700;display:grid;place-items:center;padding:0 4px}
@media (prefers-reduced-motion:no-preference){#bell.ring svg{animation:mfRing .9s ease}@keyframes mfRing{0%,100%{transform:rotate(0)}20%{transform:rotate(16deg)}40%{transform:rotate(-14deg)}60%{transform:rotate(9deg)}80%{transform:rotate(-5deg)}}}
.top h2{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width:380px){#rolebadge{display:none}}
#np{position:fixed;inset:0;z-index:30;background:#000a;display:flex;justify-content:center;align-items:flex-start;padding:calc(env(safe-area-inset-top,0px) + 56px) 10px 10px}
#np .sheet{width:100%;max-width:460px;max-height:82vh;overflow:auto;background:var(--bg2);border:1px solid var(--line);border-radius:18px;padding:14px}
#np .nh{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
#np .nh span{display:flex;gap:6px}
.nt{display:flex;gap:10px;align-items:flex-start;padding:11px 0;border-top:1px solid var(--line)}
.nt.un{background:linear-gradient(90deg,#ffffff0d,transparent)}
.nt .ndot{width:11px;height:11px;border-radius:50%;margin-top:6px;flex:none;background:var(--mute)}
.nt .ndot.ok{background:var(--ok)}.nt .ndot.warn{background:var(--gold)}.nt .ndot.bad{background:var(--bad)}.nt .ndot.owner{background:var(--gold2);box-shadow:0 0 8px var(--gold2)}
.nt div{min-width:0;flex:1}
.nt small{display:block;color:var(--mute);font-size:13px;overflow-wrap:anywhere}
.nt em{display:block;color:var(--mute);font-size:11px;font-style:normal;margin-top:2px}
.nt .tag{display:inline-block;margin-left:6px;padding:0 8px;border-radius:9px;background:var(--gold);color:#2b2100;font-size:11px;font-weight:700}
.comp{border:1px solid var(--line);border-radius:14px;padding:10px;margin:8px 0;background:var(--card)}
.comp textarea{width:100%;background:transparent;border:0;color:inherit;resize:none;outline:none}`;
  document.head.appendChild(st);

  const bell = document.createElement('button');
  bell.type = 'button'; bell.className = 'chip'; bell.id = 'bell'; bell.setAttribute('aria-label', 'নোটিফিকেশন');
  bell.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><i id="bellN" hidden></i>';
  $('.top').insertBefore(bell, $('#rolebadge'));
  const np = document.createElement('div'); np.id = 'np'; np.hidden = true; document.body.appendChild(np);

  const NT = { owner: [], auto: [], last: -1, pollAt: 0 };
  const seen = () => { try { return new Set(JSON.parse(localStorage.getItem('mf_seen') || '[]')); } catch (e) { return new Set(); } };
  const saveSeen = s => { try { localStorage.setItem('mf_seen', JSON.stringify([...s].slice(-400))); } catch (e) { /* ঠিক আছে */ } };
  const items = () => [...NT.owner.map(n => ({ id: 'o' + n.id, kind: 'owner', level: 'owner', title: 'মালিকের বার্তা', text: n.text, at: n.at, nid: n.id })), ...NT.auto];
  const unread = () => { const s = seen(); return items().filter(x => !s.has(x.id)); };
  function badge() { const n = unread().length, el = $('#bellN'); el.hidden = !n; el.textContent = n > 9 ? '9+' : String(n); }
  function ring() { bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring'); }
  function refreshUI() {
    const n = unread().length; badge();
    if ((NT.last < 0 && n > 0) || (NT.last >= 0 && n > NT.last)) { play('notify'); ring(); }
    NT.last = n;
    if (!np.hidden && !(document.activeElement && document.activeElement.id === 'npT')) renderPanel();
  }

  /* ---------- মালিকের বার্তা ---------- */
  async function loadOwner() { try { const r = await call('notices'); NT.owner = (r && r.notices) || []; NT.pollAt = Date.now(); } catch (e) { /* অফলাইনে আগেরটাই থাকে */ } }

  /* ---------- স্বয়ংক্রিয় বার্তা (ডেটা থেকে) ---------- */
  async function buildAuto() {
    const la = lastActive(); if (!la) { NT.auto = []; return; }
    const g = (a, p) => getData(a, p).catch(() => null);
    const [h, a, tx, db, sv] = await Promise.all([g('health'), g('alltime'), g('transactions', { type: 'বণ্টন', main: S.meta.debtMain, limit: 3 }), g('debts', { year: la }), g('savings', { year: la })]);
    const out = [];
    if (a && a.available) {
      let base = null; try { base = localStorage.getItem('mf_entries'); } catch (e) { /* ঠিক আছে */ }
      if (base === null) { try { localStorage.setItem('mf_entries', String(a.entries)); } catch (e) { /* ঠিক আছে */ } }
      else if (a.entries > Number(base)) out.push({ raw: 1, id: 'new-' + a.entries, level: 'info', title: 'নতুন এন্ট্রি', text: fmt(a.entries - Number(base)) + 'টি নতুন এন্ট্রি এসেছে (মোট ' + fmt(a.entries) + 'টি)', at: a.lastEntry, entries: a.entries });
    }
    if (tx && tx.rows) tx.rows.forEach(r => {
      const c = db && db.creditors.find(x => x.name === r.item);
      out.push({ raw: 1, id: 'pay' + r.row, level: 'ok', title: esc(r.item) + ' — ঋণ পরিশোধ', text: tk(r.amount) + ' শোধ হয়েছে (' + dtf(r.date) + ')' + (c ? '। এখনো বাকি ' + tk(c.closing) : ''), at: r.date });
    });
    if (h && h.available) {
      const lv = c => c === 'green' ? 'ok' : c === 'red' ? 'bad' : 'warn', o = h.overall;
      h.items.forEach(i => {
        if (i.code === 'info') return;
        if (i.key === 'emergency') out.push({ raw: 1, id: 'ef-' + (i.v.months === null ? 'x' : i.v.months.toFixed(1)) + '-' + i.v.target, level: lv(i.code), title: 'জরুরি তহবিল কতদিন চলবে', text: hlText(i), at: h.asOf });
        else if (i.key === 'debt') out.push({ raw: 1, id: 'debt-' + i.v.closing + '-' + Math.round((i.v.dsr || 0) * 1000), level: lv(i.code), title: 'ঋণের চাপ ও ঋণমুক্তি', text: hlText(i), at: h.asOf });
        else if (i.key === 'budget' && i.code !== 'green') out.push({ raw: 1, id: 'bud-' + i.v.over.map(x => x.name + Math.round((x.usage || 0) * 100)).join(','), level: lv(i.code), title: 'বাজেট', text: hlText(i), at: h.asOf });
      });
      out.push({ raw: 1, id: 'hl-' + o.code + o.score, level: lv(o.code), title: 'স্বাস্থ্য বাতি: ' + HL_LBL[o.code], text: o.score + '/' + o.max + ' নম্বর' + (o.weakest ? ' · সবচেয়ে দুর্বল: ' + HL_TTL[o.weakest] : ''), at: h.asOf });
    }
    if (sv && sv.fdr) {
      const t0 = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z'), dd = d => d ? Math.round((new Date(d + 'T00:00:00Z') - t0) / 86400000) : null;
      sv.fdr.forEach(f => {
        const ds = dd(f.startDate), dr = dd(f.renewDate);
        if (ds !== null && ds > 0 && ds <= 45) out.push({ raw: 1, id: 'fdrs-' + f.account + f.startDate, level: 'info', title: 'FDR শুরু হবে (' + esc(f.account) + ')', text: tk(f.principal) + ' · ' + dtf(f.startDate) + ' (' + fmt(ds) + ' দিন পরে)', at: f.startDate });
        else if (dr !== null && dr >= 0 && dr <= 45) out.push({ raw: 1, id: 'fdrr-' + f.account + f.renewDate, level: 'warn', title: 'FDR-এর মেয়াদ শেষ হবে (' + esc(f.account) + ')', text: tk(f.principal) + ' · ' + dtf(f.renewDate) + ' (' + fmt(dr) + ' দিন পরে)', at: f.renewDate });
      });
    }
    NT.auto = out;
  }

  /* ---------- প্যানেল ---------- */
  function itemHtml(x, s, owner) {
    const when = x.kind === 'owner' ? dtm(new Date(x.at)) : (x.at ? dtf(String(x.at).slice(0, 10)) : 'আজ');
    return `<div class="nt ${s.has(x.id) ? '' : 'un'}"><i class="ndot ${x.level}"></i><div><b>${x.raw ? x.title : esc(x.title)}</b>${x.kind === 'owner' ? '<span class="tag">মালিক</span>' : ''}<small>${x.raw ? x.text : esc(x.text)}</small><em>${when}</em></div>${owner && x.kind === 'owner' ? `<button type="button" class="chip" data-del="${esc(x.nid)}">মুছুন</button>` : ''}</div>`;
  }
  function renderPanel() {
    const s = seen(), owner = S.role === 'owner', list = items();
    const comp = owner ? `<div class="comp"><textarea id="npT" maxlength="280" rows="2" placeholder="পরিবারের জন্য বার্তা লিখুন (সর্বোচ্চ ২৮০ অক্ষর)"></textarea><div class="rl"><small id="npC" style="color:var(--mute)">0/280</small><button type="button" id="npSend" class="btn" style="width:auto;margin:0;padding:8px 20px">পাঠান</button></div><p id="npE" class="note" style="color:var(--bad);margin:4px 0 0"></p></div>` : '';
    np.innerHTML = `<div class="sheet"><div class="nh"><b style="font-size:18px">নোটিফিকেশন</b><span><button type="button" id="npSnd" class="chip">শব্দ ${soundOn() ? 'চালু' : 'বন্ধ'}</button><button type="button" id="npX" class="chip" aria-label="বন্ধ করুন">✕</button></span></div>${comp}${list.length ? list.map(x => itemHtml(x, s, owner)).join('') : '<p class="note" style="margin:10px 0">এখন কোনো নোটিফিকেশন নেই।</p>'}</div>`;
  }
  function openP() { np.hidden = false; renderPanel(); play('open'); loadOwner().then(refreshUI); }
  function closeP() {
    np.hidden = true; const s = seen(); items().forEach(x => s.add(x.id)); saveSeen(s);
    const ne = NT.auto.find(x => x.entries); if (ne) { try { localStorage.setItem('mf_entries', String(ne.entries)); } catch (e) { /* ঠিক আছে */ } }
    badge(); NT.last = unread().length;
  }
  async function send() {
    const t = $('#npT').value.trim(), e = $('#npE'); e.textContent = '';
    if (!t) { e.textContent = 'আগে বার্তা লিখুন।'; return; }
    if (!navigator.onLine) { e.textContent = 'ইন্টারনেট নেই, এখন পাঠানো যাবে না।'; return; }
    try {
      const r = await call('noticeadd', { text: t }); NT.owner = r.notices;
      const s = seen(); s.add('o' + r.notice.id); saveSeen(s); NT.last = unread().length; badge(); play('open'); renderPanel();
    } catch (x) { e.textContent = errText(x); }
  }
  async function remove(id) {
    try { const r = await call('noticedel', { id: id }); NT.owner = r.notices; NT.last = unread().length; badge(); renderPanel(); }
    catch (x) { const e = $('#npE'); if (e) e.textContent = errText(x); }
  }
  bell.addEventListener('click', () => (np.hidden ? openP() : closeP()));
  np.addEventListener('click', e => {
    const t = e.target;
    if (t === np || t.closest('#npX')) closeP();
    else if (t.closest('#npSnd')) { try { localStorage.setItem('mf_snd', soundOn() ? '0' : '1'); } catch (x) { /* ঠিক আছে */ } renderPanel(); play('open'); }
    else if (t.closest('#npSend')) send();
    else if (t.closest('[data-del]')) remove(t.closest('[data-del]').dataset.del);
  });
  np.addEventListener('input', e => { if (e.target.id === 'npT') $('#npC').textContent = e.target.value.length + '/280'; });

  /* ---------- পেজ খোলা, লগআউট, নিয়মিত পরীক্ষা ---------- */
  let pend = null, poll = null;
  function upd(force) {
    clearTimeout(pend);
    pend = setTimeout(async () => {
      if (!sessionStorage.getItem(TK)) return;
      await Promise.all([force || Date.now() - NT.pollAt > 60000 ? loadOwner() : null, buildAuto()]);
      refreshUI();
    }, 500);
  }
  const _go = go;
  go = async function (page) { const r = await _go(page); play('open'); upd(); return r; };
  const _logout = logout;
  logout = function (msg) {
    clearTimeout(pend); clearInterval(poll); poll = null; np.hidden = true; NT.owner = []; NT.auto = []; NT.last = -1; NT.pollAt = 0; badge();
    return _logout(msg);
  };
  poll = setInterval(async () => {
    if (document.visibilityState !== 'visible' || !sessionStorage.getItem(TK) || sessionStorage.getItem(TK) === 'offline') return;
    await loadOwner(); refreshUI();
  }, 120000);
  window.mfNotify = { poll: async () => { await loadOwner(); refreshUI(); } };   // পরীক্ষার জন্য

  /* ---------- সেটিংসে শব্দের সুইচ ---------- */
  const _set = VIEWS.set;
  VIEWS.set = async function () {
    const base = await _set(), on = soundOn();
    return base + `<h3>শব্দ</h3><div class="panel"><div class="kv"><span>বাটনে চাপলে, পেজ খুললে ও নোটিফিকেশনে শব্দ</span><b>${on ? 'চালু' : 'বন্ধ'}</b></div><div style="display:flex;gap:8px;margin-top:8px"><button class="btn" id="sndtog" style="margin:0;background:var(--card2);color:var(--tx);border:1px solid var(--line)">${on ? 'বন্ধ করুন' : 'চালু করুন'}</button><button class="btn" id="sndtest" style="margin:0;background:var(--card2);color:var(--tx);border:1px solid var(--line)">শব্দ শুনুন</button></div></div>`;
  };
  document.addEventListener('click', e => {
    if (e.target.closest('#sndtog')) { try { localStorage.setItem('mf_snd', soundOn() ? '0' : '1'); } catch (x) { /* ঠিক আছে */ } go('set'); }
    else if (e.target.closest('#sndtest')) { SND.notify(); }
  });
})();
