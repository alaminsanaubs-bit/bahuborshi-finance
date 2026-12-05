/* বহুবর্ষী ফাইন্যান্স — অফলাইন সুবিধা ও Install
   তথ্য ডিভাইসে রাখা হয় AES-GCM দিয়ে এনক্রিপ্ট করে; চাবি তৈরি হয় PIN থেকে (PBKDF2)।
   PIN বা চাবি কোথাও লেখা থাকে না। এই ফাইল app.js, pages2.js, pages3.js-এর পরে লোড হয়। */
'use strict';

const OFF = (() => {
  const DB = 'mf_secure', ITER = 600000, MAXN = 150;
  let key = null, fails = 0, lockUntil = 0;
  const u8 = s => new TextEncoder().encode(s);
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('cache'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  async function run(store, mode, fn) {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode), req = fn(t.objectStore(store));
      t.oncomplete = () => { d.close(); res(req ? req.result : undefined); };
      t.onerror = t.onabort = () => { d.close(); rej(t.error); };
    });
  }
  const get = (s, k) => run(s, 'readonly', o => o.get(k));
  const put = (s, k, v) => run(s, 'readwrite', o => o.put(v, k));
  const del = (s, k) => run(s, 'readwrite', o => o.delete(k));
  const clr = s => run(s, 'readwrite', o => o.clear());
  const all = s => run(s, 'readonly', o => o.getAll());

  async function derive(pin, salt) {
    const base = await crypto.subtle.importKey('raw', u8(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function enc(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, u8(JSON.stringify(obj)));
    return { iv: iv, ct: ct };
  }
  async function dec(rec) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, key, rec.ct);
    return JSON.parse(new TextDecoder().decode(pt));
  }
  async function kid(salt, s) {
    const b = new Uint8Array(salt.length + u8(s).length); b.set(salt, 0); b.set(u8(s), salt.length);
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const cacheName = (a, p) => a + JSON.stringify(p || {});

  return {
    hasKey: () => key !== null,
    lock: () => { key = null; },
    // ইন্টারনেট দিয়ে সফলভাবে ঢোকার পর: PIN থেকে চাবি বানাই
    async unlock(pin, role) {
      try {
        const meta = await get('meta', 'm');
        const salt = (meta && meta.salt) || crypto.getRandomValues(new Uint8Array(16));
        key = await derive(pin, salt);
        let good = false;
        if (meta && meta.check) { try { const c = await dec(meta.check); good = !!c && c.ok === 1; } catch (e) { good = false; } }
        if (!good) {                       // প্রথমবার, অথবা PIN বদলেছে: পুরোনো সংরক্ষিত তথ্য মুছে নতুন করে শুরু
          await clr('cache');
          await put('meta', 'm', { salt: salt, check: await enc({ ok: 1, role: role }) });
        }
      } catch (e) {                        // ডিভাইসের সংরক্ষণ বন্ধ (যেমন প্রাইভেট ট্যাব): অ্যাপ চলবে, কিন্তু অফলাইনে রাখা হবে না
        key = await derive(pin, crypto.getRandomValues(new Uint8Array(16)));
      }
    },
    // ইন্টারনেট ছাড়া PIN যাচাই: সঠিক PIN হলেই সংরক্ষিত তথ্য খোলে
    async offlineLogin(pin) {
      if (Date.now() < lockUntil) throw { error: 'LOCKED', retryAfter: Math.ceil((lockUntil - Date.now()) / 1000) };
      const meta = await get('meta', 'm');
      if (!meta) throw { error: 'NO_OFFLINE', message: 'এই ডিভাইসে অফলাইন তথ্য নেই। প্রথমবার ইন্টারনেট দিয়ে প্রবেশ করুন।' };
      const k = await derive(pin, meta.salt);
      try {
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: meta.check.iv }, k, meta.check.ct);
        const c = JSON.parse(new TextDecoder().decode(pt));
        if (c.ok !== 1) throw new Error('bad');
        key = k; fails = 0; return c.role;
      } catch (e) {
        fails++; if (fails >= 5) { lockUntil = Date.now() + 300000; fails = 0; }
        throw { error: 'BAD_PIN', message: 'PIN সঠিক নয়।' };
      }
    },
    async save(action, params, data) {
      if (!key) return;
      try {
        const meta = await get('meta', 'm'); if (!meta) return;
        const id = await kid(meta.salt, cacheName(action, params)), rec = await enc({ d: data });
        await put('cache', id, { k: id, iv: rec.iv, ct: rec.ct, t: Date.now() });
        const rows = await all('cache');
        if (rows.length > MAXN) { rows.sort((a, b) => a.t - b.t); for (const r of rows.slice(0, rows.length - MAXN)) await del('cache', r.k); }
      } catch (e) { /* সংরক্ষণ না হলেও অ্যাপ চলবে */ }
    },
    async load(action, params) {
      if (!key) return null;
      try {
        const meta = await get('meta', 'm'); if (!meta) return null;
        const rec = await get('cache', await kid(meta.salt, cacheName(action, params)));
        if (!rec) return null;
        return { data: (await dec(rec)).d, t: rec.t };
      } catch (e) { return null; }
    },
    async count() { try { return (await all('cache')).length; } catch (e) { return 0; } },
    async wipe() { key = null; await clr('cache'); await del('meta', 'm'); }
  };
})();

/* ---------- app.js-এর কাজগুলোর সাথে জোড়া ---------- */
const _call = call, _logout = logout, _syncLabel = syncLabel, _go = go;
let deferredInstall = null;

call = async function (action, params) {
  const tok = sessionStorage.getItem(TK);
  if (!OFF.hasKey()) {                       // পেজ রিফ্রেশের পর চাবি থাকে না: আবার PIN
    if (tok) logout('নিরাপত্তার জন্য আবার PIN দিয়ে প্রবেশ করুন।');
    throw { error: 'AUTH_REQUIRED', message: 'আবার PIN দিয়ে প্রবেশ করুন।' };
  }
  let last = null;
  if (tok !== 'offline') {
    try {
      const d = await _call(action, params);
      if (S.stale) { S.stale = 0; MEMO.clear(); }
      OFF.save(action, params, d);
      return d;
    } catch (e) { if (e && e.error === 'AUTH_REQUIRED') throw e; last = e; }
  }
  const c = await OFF.load(action, params);
  if (c) { S.stale = c.t; return c.data; }
  if (last && last.error !== 'OFFLINE') throw last;
  throw { error: 'NOT_CACHED', message: 'এই বিভাগ আগে লোড করা হয়নি, তাই অফলাইনে পাওয়া যাবে না। ইন্টারনেট থাকলে আবার প্রবেশ করুন।' };
};

logout = function (msg) {
  OFF.lock(); S.stale = 0; $('#rolebadge').textContent = '';
  if (sessionStorage.getItem(TK) === 'offline') sessionStorage.removeItem(TK);
  _logout(msg);
};

go = async function (page) {
  if (!OFF.hasKey()) { logout('নিরাপত্তার জন্য আবার PIN দিয়ে প্রবেশ করুন।'); return; }
  return _go(page);
};

// লগইনের "মালিক / পরিবার" বাটন: শুধু সুবিধার জন্য; আসল অনুমতি সার্ভার PIN দেখে ঠিক করে
S.selRole = (function () { try { return localStorage.getItem('mf_role') === 'owner' ? 'owner' : 'family'; } catch (e) { return 'family'; } })();
const roleMsg = () => S.selRole === 'owner' ? 'এটা মালিকের PIN নয়। পরিবারের PIN হলে ওপরে "পরিবার" বাছুন।' : 'এটা পরিবারের PIN নয়, মালিকের PIN। ওপরে "মালিক" বাছুন।';
function paintRoles() { document.querySelectorAll('.roles button').forEach(b => b.classList.toggle('on', b.dataset.role === S.selRole)); }
paintRoles();
document.querySelectorAll('.roles button').forEach(b => b.addEventListener('click', () => { S.selRole = b.dataset.role; try { localStorage.setItem('mf_role', S.selRole); } catch (e) { /* ঠিক আছে */ } paintRoles(); }));

login = async function () {
  const pin = $('#pin').value, lh = $('#lh'), btn = $('#go');
  lh.style.color = 'var(--mute)';
  if (!/^\d{4,12}$/.test(pin)) { lh.style.color = 'var(--bad)'; lh.textContent = 'PIN কমপক্ষে ৪টি সংখ্যার হতে হবে।'; return; }
  btn.disabled = true; lh.textContent = 'যাচাই হচ্ছে…';
  try {
    let j = null;
    try { j = await post({ action: 'login', pin: pin }); }
    catch (e) { if (!(e && e.error === 'OFFLINE')) throw e; }
    if (j) {
      if (j.role !== S.selRole) { post({ action: 'logout', token: j.token }).catch(() => {}); throw { error: 'ROLE_MISMATCH', message: roleMsg() }; }
      sessionStorage.setItem(TK, j.token); sessionStorage.setItem(TE, String(j.expiresAt));
      S.role = j.role; await OFF.unlock(pin, j.role);
    } else {                                   // ইন্টারনেট নেই: ডিভাইসে রাখা তথ্য PIN দিয়ে খুলি
      const r = await OFF.offlineLogin(pin);
      if (r !== S.selRole) { OFF.lock(); throw { error: 'ROLE_MISMATCH', message: roleMsg() }; }
      S.role = r;
      sessionStorage.setItem(TK, 'offline'); sessionStorage.setItem(TE, String(Date.now() + 4 * 3600 * 1000));
    }
    $('#pin').value = ''; $('#rolebadge').textContent = S.role === 'owner' ? 'মালিক' : 'পরিবার'; await start();
  } catch (e) { lh.style.color = 'var(--bad)'; lh.textContent = errText(e); }
  btn.disabled = false;
};
$('#go').onclick = login;
$('#pin').onkeydown = e => { if (e.key === 'Enter') login(); };

syncLabel = function () {
  _syncLabel();
  const s = $('#sync'), b = $('#banner'), offMode = sessionStorage.getItem(TK) === 'offline';
  if (offMode) {
    s.className = 'chip off'; s.textContent = 'অফলাইন মোড';
    b.innerHTML = '<div class="warn">অফলাইন মোড: ডিভাইসে রাখা সর্বশেষ তথ্য দেখানো হচ্ছে।' + (navigator.onLine ? ' <button id="relog" style="text-decoration:underline;color:inherit">ইন্টারনেট এসেছে। নতুন তথ্যের জন্য আবার প্রবেশ করুন</button>' : '') + '</div>';
  } else if (S.stale) {
    s.className = 'chip off'; s.textContent = 'সংরক্ষিত তথ্য';
    b.innerHTML += '<div class="warn" style="margin-top:8px">সার্ভার থেকে নতুন তথ্য আনা যায়নি। সর্বশেষ সংরক্ষিত তথ্য দেখানো হচ্ছে (' + dtm(new Date(S.stale)) + ')।</div>';
  }
};
window.addEventListener('online', syncLabel); window.addEventListener('offline', syncLabel);

/* ---------- সেটিংসে Install ও অফলাইন ডেটা ---------- */
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
const _pSet = VIEWS.set;
VIEWS.set = async function () {
  const base = await _pSet(), n = await OFF.count();
  return base + `<h3>অ্যাপ হিসেবে Install করুন</h3><div class="panel">${deferredInstall ? '<button class="btn" id="inst" style="margin-top:0">Install করুন</button>' : ''}
  <p class="note" style="margin:${deferredInstall ? '10px' : '0'} 0 0">Android (Chrome): ব্রাউজারের মেনু ⋮ → "Install app" বা "হোম স্ক্রিনে যোগ করুন"।<br>iPhone (Safari): নিচের শেয়ার বাটন → "Add to Home Screen"।<br>কম্পিউটার (Chrome/Edge): ঠিকানা-বারের ডানে Install আইকন।</p></div>
  <h3>অফলাইন তথ্য</h3><div class="panel"><div class="kv"><span>এই ডিভাইসে সংরক্ষিত</span><b>${fmt(n)}টি পেজ</b></div><p class="note" style="margin:8px 0">তথ্য এনক্রিপ্ট করা। PIN ছাড়া খোলে না। অফলাইনে শুধু আগে দেখা পেজগুলো পাওয়া যাবে।</p><button class="btn" id="wipe" style="margin-top:0;background:var(--card2);color:var(--tx);border:1px solid var(--line)">এই ডিভাইসের সংরক্ষিত তথ্য মুছুন</button></div>`;
};
document.addEventListener('click', async e => {
  if (e.target.closest('#relog')) { logout(); return; }
  if (e.target.closest('#inst') && deferredInstall) { deferredInstall.prompt(); deferredInstall = null; return; }
  if (e.target.closest('#wipe')) {
    if (!confirm('এই ডিভাইসে রাখা সব সংরক্ষিত তথ্য মুছে যাবে। ইন্টারনেট থাকলে আবার পাওয়া যাবে। মুছবেন?')) return;
    await OFF.wipe(); logout('সংরক্ষিত তথ্য মোছা হয়েছে। আবার প্রবেশ করুন।');
  }
});

/* ---------- Service Worker (শুধু অ্যাপের ফাইল ক্যাশ করে; আর্থিক তথ্য নয়) ---------- */
if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('service-worker.js').catch(() => {}); });
