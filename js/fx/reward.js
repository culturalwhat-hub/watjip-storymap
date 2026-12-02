// 채집 보상 연출: 엄지척 알림, 스티커 포물선 비행, 숫자 굴리기, 종이 꽃가루, 하이파이브
const gsap = () => window.gsap;
const $ = s => document.querySelector(s);

export function toast(html, img, ms = 1800) {
  const t = $('#toast'); t.innerHTML = (img ? `<img src="${img}" alt="">` : '') + `<span>${html}</span>`; t.classList.remove('hidden');
  gsap().fromTo(t, { y: -30, scale: 0.6, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2.2)' });
  clearTimeout(t._h); t._h = setTimeout(() => gsap().to(t, { y: -20, opacity: 0, duration: 0.3, onComplete: () => t.classList.add('hidden') }), ms);
}

// 시작 요소(위치) → 탐험수첩 버튼으로 포물선 비행 후 '탁'
export function flySticker(fromEl, img, reduced) {
  return new Promise(res => {
    const note = $('#btnNote'); const a = fromEl.getBoundingClientRect(), b = note.getBoundingClientRect();
    const s = document.createElement('div'); s.className = 'sticker-fly'; s.style.backgroundImage = `url("${img}")`;
    document.getElementById('app').appendChild(s);
    const x0 = a.left + a.width / 2 - 43, y0 = a.top + a.height / 2 - 43, x1 = b.left + 14 - 43, y1 = b.top + b.height / 2 - 43;
    if (reduced) { s.remove(); note.classList.add('shake'); setTimeout(() => note.classList.remove('shake'), 500); return res(); }
    const peak = Math.min(y0, y1) - 140;
    const o = { t: 0 };
    gsap().set(s, { x: x0, y: y0, scale: 0.4, rotation: -20 });
    gsap().timeline()
      .to(s, { scale: 1.25, rotation: 8, duration: 0.25, ease: 'back.out(3)' })
      .to(o, { t: 1, duration: 0.85, ease: 'power1.inOut', onUpdate() { const t = o.t; const x = x0 + (x1 - x0) * t; const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * peak + t * t * y1; gsap().set(s, { x, y, scale: 1.25 - 0.85 * t, rotation: 8 + 340 * t }); } })
      .add(() => { note.classList.remove('shake'); void note.offsetWidth; note.classList.add('shake'); s.remove(); res(); });
  });
}

// 숫자가 굴러가듯 바뀜
export function rollCount(n) {
  const r = $('#count'); const cur = r.querySelector('span:last-child').textContent;
  if (String(n) === cur) return;
  r.innerHTML = `<span>${cur}</span><span>${n}</span>`;
  const h = r.getBoundingClientRect().height || 18;
  gsap().fromTo(r.children, { y: 0 }, { y: -h, duration: 0.55, ease: 'back.out(2)', onComplete: () => { r.innerHTML = `<span>${n}</span>`; } });
}

// 종이 꽃가루 (fxLayer 캔버스)
export function confetti(ms = 3200) {
  const c = $('#fxLayer'), g = c.getContext('2d'); const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = ['#F5BE00', '#E8601A', '#2F6DB5', '#6BBF59', '#F7A6B5', '#FFFFFF'];
  const ps = Array.from({ length: 160 }, () => ({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.6, w: 6 + Math.random() * 8, h: 8 + Math.random() * 10, vy: 90 + Math.random() * 160, vx: (Math.random() - 0.5) * 70, r: Math.random() * 6, vr: (Math.random() - 0.5) * 10, c: cols[(Math.random() * cols.length) | 0], s: Math.random() * 6 }));
  let t0 = performance.now(), prev = t0;
  return new Promise(res => {
    const step = now => {
      const dt = (now - prev) / 1000; prev = now; g.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of ps) { p.y += p.vy * dt; p.x += p.vx * dt + Math.sin(now / 300 + p.s) * 0.8; p.r += p.vr * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(now / 160 + p.s)); g.fillStyle = p.c; g.strokeStyle = '#2B2622'; g.lineWidth = 1; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
      if (now - t0 < ms) requestAnimationFrame(step); else { g.clearRect(0, 0, innerWidth, innerHeight); res(); }
    };
    requestAnimationFrame(step);
  });
}

// 두 캐릭터 하이파이브 → 동네책 버튼
export function highFive(town, onBook) {
  const p = document.createElement('div'); p.className = 'party';
  p.innerHTML = `<div class="hf"><img class="a" src="${town.chars.juwaki.src}.webp" alt="주왁이"><img class="b" src="${town.chars.hama.src}.webp" alt="하마"></div>
    <img class="star" src="${town.art.sparkle}" alt="" style="opacity:0">
    <div class="msg"><p>표선리 이야기 모두 채집!</p><button class="chip main">나만의 동네책 만들기 📖</button></div>`;
  document.getElementById('app').appendChild(p);
  const G = gsap(); const a = p.querySelector('.a'), b = p.querySelector('.b'), star = p.querySelector('.star');
  G.set(b, { scaleX: -1 });
  G.timeline()
    .from(a, { x: -260, duration: 0.6, ease: 'power3.out' }, 0).from(b, { x: 260, duration: 0.6, ease: 'power3.out' }, 0)
    .to([a, b], { y: -40, duration: 0.25, ease: 'power2.out' })
    .to(a, { rotation: 12, x: 18, duration: 0.12 }, '<0.1').to(b, { rotation: -12, x: -18, duration: 0.12 }, '<')
    .to(star, { opacity: 1, scale: 1.6, duration: 0.2, ease: 'back.out(4)' })
    .to([a, b], { y: 0, rotation: 0, x: 0, duration: 0.5, ease: 'bounce.out' })
    .to(star, { opacity: 0, scale: 2.4, duration: 0.5 }, '<')
    .from(p.querySelector('.msg'), { y: 40, opacity: 0, duration: 0.4 });
  p.querySelector('button').onclick = () => { p.remove(); onBook(); };
  setTimeout(() => { if (p.isConnected) p.addEventListener('click', e => { if (e.target === p) p.remove(); }); }, 2000);
}
