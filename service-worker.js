/* বহুবর্ষী ফাইন্যান্স — Service Worker
   শুধু অ্যাপের নিজের ফাইল ও ফন্ট ক্যাশ করে, যাতে ইন্টারনেট ছাড়াও অ্যাপ খোলে।
   সার্ভারের আর্থিক তথ্য (API) কখনো এখানে ক্যাশ হয় না; সেগুলো আলাদা, এনক্রিপ্ট করা জায়গায় থাকে। */
const V = 'mf-v4';
const FONTS = 'mf-fonts';
const SHELL = ['./', 'index.html', 'style.css', 'config.js', 'app.js', 'pages2.js', 'pages3.js', 'pages4.js', 'pages5.js', 'pages6.js', 'tx2.js', 'dash2.js', 'health.js', 'offline.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-48.png', 'profile.jpg'];

self.addEventListener('install', e => {
  // একটা ফাইল না পেলেও বাকিগুলো ক্যাশ হবে (পুরো ইনস্টল ব্যর্থ হবে না)
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;                       // সার্ভারের সাথে যোগাযোগ (POST) সরাসরি যায়
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    // অ্যাপের ফাইল: ইন্টারনেট থাকলে সবসময় নতুনটা, না থাকলে ক্যাশ থেকে
    e.respondWith(
      fetch(r).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(r, copy)); }
        return res;
      }).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./') : Response.error())))
    );
  } else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(c => c.match(r).then(m => m || fetch(r).then(res => { c.put(r, res.clone()); return res; }))));
  }
  // বাকি সব (script.google.com সহ) সরাসরি নেটওয়ার্কে, ক্যাশ ছাড়া
});
