/* বহুবর্ষী ফাইন্যান্স — লগইনের ফোন-স্টাইল PIN প্যাড
   সংখ্যা দিলেই নিজে থেকে ঢোকে (বাটন চাপতে হয় না)। কম্পিউটারে কিবোর্ড (সংখ্যা, Backspace, Enter, Esc) চলে।
   PIN-এর দৈর্ঘ্য প্রতিটি ডিভাইস নিজে শিখে রাখে: প্রথমবার ✓ চাপলে পরের বার থেকে ওই সংখ্যায় নিজে ঢোকে।
   এই ফাইল offline.js-এর পরে লোড হয়। */
'use strict';
(function () {
  const pin = $('#pin'), dots = $('#dots'), box = $('#login'), MAX = 12;
  let busy = false;
  const expected = () => { try { const v = Number(localStorage.getItem('mf_pinlen_' + S.selRole)); return v >= 4 && v <= MAX ? v : 6; } catch (e) { return 6; } };
  function render() {
    const n = pin.value.length, tot = Math.max(n, expected());
    dots.innerHTML = Array.from({ length: tot }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  }
  function clear() { pin.value = ''; render(); }
  async function submit() {
    if (busy) return;
    const len = pin.value.length, role = S.selRole;
    if (len < 4) { $('#lh').style.color = 'var(--bad)'; $('#lh').textContent = 'PIN কমপক্ষে ৪টি সংখ্যার হতে হবে।'; return; }
    busy = true;
    try { await login(); } finally { busy = false; }
    if (!box.hidden) { dots.classList.add('err'); setTimeout(() => dots.classList.remove('err'), 400); clear(); }   // ঢোকা না গেলে সংখ্যা মুছে আবার নেয়
    else { try { localStorage.setItem('mf_pinlen_' + role, String(len)); } catch (e) { /* ঠিক আছে */ } render(); }
  }
  function add(d) { if (busy || pin.value.length >= MAX) return; pin.value += d; render(); if (pin.value.length === expected()) submit(); }
  function del() { if (busy) return; pin.value = pin.value.slice(0, -1); render(); }

  $('#pad').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'back') del(); else if (k === 'ok') submit(); else add(k);
  });
  document.addEventListener('keydown', e => {
    if (box.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) { add(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { del(); e.preventDefault(); }
    else if (e.key === 'Enter') { submit(); e.preventDefault(); }
    else if (e.key === 'Escape') { clear(); }
  });
  document.querySelectorAll('.roles button').forEach(b => b.addEventListener('click', clear));
  new MutationObserver(() => { if (!box.hidden) clear(); }).observe(box, { attributes: true, attributeFilter: ['hidden'] });
  render();
})();
