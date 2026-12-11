/* বহুবর্ষী ফাইন্যান্স — হালকা এনিমেশন
   পেজ নরমভাবে ভেসে ওঠে · কার্ডের সংখ্যা গুনে গুনে বসে · চার্টের বার নিচ থেকে ওঠে, রেখা আঁকা হয় ·
   প্রগ্রেস বার ভরে · স্বাস্থ্য বাতি মৃদু স্পন্দিত হয়। সেটিংস থেকে বন্ধ করা যায়; ফোনে "অ্যানিমেশন কমান" চালু থাকলে নিজে বন্ধ থাকে।
   এই ফাইল offline.js ও pinpad.js-এর পরে লোড হয়। */
'use strict';
(function () {
  const root = document.documentElement;
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const enabled = () => { try { return localStorage.getItem('mf_anim') !== '0'; } catch (e) { return true; } };
  const sync = () => root.classList.toggle('noanim', !enabled());
  sync();

  const st = document.createElement('style');
  st.textContent = `
html.noanim *,html.noanim *::before,html.noanim *::after{animation:none!important;transition:none!important}
@media (prefers-reduced-motion:no-preference){
#view.mf-in{animation:mfFade .3s ease both}
@keyframes mfFade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.grid .c{animation:mfRise .4s ease both}
@keyframes mfRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.panel svg rect{transform-box:fill-box;transform-origin:50% 100%;animation:mfGrow .6s cubic-bezier(.2,.8,.2,1) both}
@keyframes mfGrow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.panel svg polyline.mf-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:mfDraw 1.1s ease forwards}
@keyframes mfDraw{to{stroke-dashoffset:0}}
.panel svg circle,.panel svg text{animation:mfFade .5s ease .5s both}
.bar i{transform-origin:left;animation:mfBar .8s cubic-bezier(.2,.8,.2,1) both}
@keyframes mfBar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
#hl>div:first-child>span{animation:mfPulse 2.8s ease-in-out infinite}
@keyframes mfPulse{0%,100%{opacity:1}50%{opacity:.5}}
.btn,.chip,#bottom button,#side button,.pad button{transition:transform .08s ease}
.btn:active,.chip:active,#bottom button:active,#side button:active{transform:scale(.96)}
}`;
  document.head.appendChild(st);

  // সংখ্যা গুনে গুনে বসানো: ৳ 4,42,625 · −৳ 47,000 · 16.5% ইত্যাদি
  const nf = new Intl.NumberFormat('bn-BD-u-nu-latn');
  const RX = /^(−?)(৳ )?(\d[\d,]*)(\.\d+)?(%)?$/;
  function countUp(el) {
    const txt = el.textContent.trim(), m = RX.exec(txt); if (!m) return;
    const neg = m[1], cur = m[2] || '', dec = m[4] ? m[4].length - 1 : 0, pct = m[5] || '';
    const target = Number(m[3].replace(/,/g, '') + (m[4] || '')); if (!isFinite(target) || target === 0) return;
    const dur = 650, t0 = performance.now();
    el.dataset.mfFinal = txt;
    (function step(now) {
      if (!el.isConnected || el.dataset.mfFinal !== txt) return;
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3), v = target * e;
      el.textContent = p >= 1 ? txt : neg + cur + (dec ? v.toFixed(dec) : nf.format(Math.round(v))) + pct;
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  function afterRender() {
    if (!enabled() || reduced()) return;
    const view = $('#view'); if (!view) return;
    view.classList.remove('mf-in'); void view.offsetWidth; view.classList.add('mf-in');
    view.querySelectorAll('.grid .c').forEach((c, i) => { c.style.animationDelay = Math.min(i, 10) * 35 + 'ms'; });
    view.querySelectorAll('.panel svg').forEach(svg => {
      svg.querySelectorAll('rect').forEach((r, i) => { r.style.animationDelay = Math.min(i, 40) * 18 + 'ms'; });
      svg.querySelectorAll('polyline').forEach((pl, i) => { pl.setAttribute('pathLength', '1'); pl.classList.add('mf-draw'); pl.style.animationDelay = i * 120 + 'ms'; });
    });
    view.querySelectorAll('.c b').forEach(countUp);
  }

  const _go = go;
  go = async function (page) { const r = await _go(page); afterRender(); return r; };

  // সেটিংসে চালু/বন্ধের বাটন
  const _set = VIEWS.set;
  VIEWS.set = async function () {
    const base = await _set(), on = enabled();
    return base + `<h3>এনিমেশন</h3><div class="panel"><div class="kv"><span>হালকা এনিমেশন (সংখ্যা গুনে বসা, চার্ট ওঠা)</span><b>${on ? 'চালু' : 'বন্ধ'}</b></div><button class="btn" id="animtog" style="margin-top:8px;background:var(--card2);color:var(--tx);border:1px solid var(--line)">${on ? 'বন্ধ করুন' : 'চালু করুন'}</button></div>`;
  };
  document.addEventListener('click', e => {
    if (!e.target.closest('#animtog')) return;
    try { localStorage.setItem('mf_anim', enabled() ? '0' : '1'); } catch (x) { /* ঠিক আছে */ }
    sync(); go('set');
  });
})();
