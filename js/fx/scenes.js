// 장소 장면: popup(팝업북) / parallax(사진 패럴랙스+뒤집기) / paint(그림→실제→영상) + 대화·채집
const G = () => window.gsap;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const STYLE = `
@keyframes sway { 0%,100% { transform: rotate(-1.2deg) } 50% { transform: rotate(1.4deg) } }
@keyframes flick { 0%,100% { transform: scale(1,1); filter: brightness(1) } 30% { transform: scale(1.05,1.12); filter: brightness(1.12) } 60% { transform: scale(.97,1.04) } }
@keyframes bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
.sway { animation: sway 3.2s ease-in-out infinite; transform-origin: 50% 85%; }
.flick { animation: flick .45s ease-in-out infinite; transform-origin: 50% 100%; }
.bob { animation: bob 1.8s ease-in-out infinite; }
.photo-layer { position:absolute; inset:0; z-index:8; background:#000 center/cover no-repeat; opacity:0; pointer-events:none; transition: opacity .5s; }
.photo-layer.on { opacity:1; pointer-events:auto; }
.photo-layer video { width:100%; height:100%; object-fit:contain; background:rgba(20,16,12,.55); backdrop-filter: blur(6px); }
.paint > .ill-box { position:absolute; inset:auto; top:0; bottom:46px; left:50%; width:auto; height:auto; transform:translateX(-50%); aspect-ratio: var(--ar); max-width:100%; }
.ill-box > img { width:100%; height:100%; display:block; }
`;

export function openScene(ctx) {
  const { town, id, quality } = ctx; const P = town.places.find(p => p.id === id), st = town.story[id];
  const low = quality === 'low', reduced = ctx.reduced;
  const root = document.getElementById('scene'); root.innerHTML = ''; root.classList.remove('hidden');
  if (!document.getElementById('sceneStyle')) { const s = document.createElement('style'); s.id = 'sceneStyle'; s.textContent = STYLE; document.head.appendChild(s); }
  const done = !!ctx.collected[id];
  root.innerHTML = `
  <div class="sc-head"><button class="chip" data-a="close">← 지도</button><h2 id="sceneTitle"><small>장소 ${P.n} · ${esc(st.scene === 'popup' ? '팝업북' : st.scene === 'paint' ? '그림 속으로' : '사진 속으로')}</small>${esc(P.name)}</h2></div>
  <div class="sc-body">
    <div class="sc-stage" id="scStage"></div>
    <div class="sc-content">
      <div class="sec"><h3>주왁이와 하마의 대화</h3><div class="talk" id="talk"></div></div>
      <div class="sec"><h3>장소 소개</h3><p class="txt">${esc(P.text)}</p>${P.addr ? `<p class="addr">📍 ${esc(P.addr)}</p>` : ''}</div>
      ${st.residents.length ? `<div class="sec"><h3>주민 이야기</h3>${st.residents.map(r => `<div class="quote"><b>${r.keep ? '오래 지켜졌으면 · ' : '동네 매력 · '}${esc(r.title)}</b><p>${esc(r.text)}</p><span>— ${esc(r.by)}</span>${r.photo ? `<img loading="lazy" src="${r.photo}" alt="${esc(r.title)} 사진">` : ''}</div>`).join('')}</div>` : ''}
      ${st.memory ? `<div class="sec"><h3>기억할 이야기</h3><div class="memory"><img loading="lazy" src="${st.memory.photo}" alt="표선해수욕장 바다"><p>${esc(st.memory.text)}</p><span>— ${esc(st.memory.by)}</span></div></div>` : ''}
      <div class="sec"><h3>관찰 질문</h3><div class="ask"><img src="${town.art.bulb}" alt=""><div style="flex:1">${esc(st.question)}<textarea id="note" placeholder="현장에서 발견한 것을 적어 두면 나만의 동네책에 들어가요">${esc(ctx.notes[id] || '')}</textarea></div></div></div>
      <div class="sec"><h3>제주어 발견</h3><div class="jeju" id="jeju" role="button" tabindex="0" aria-label="제주어 카드 뒤집기"><div class="jeju-in"><div class="jeju-f"><div>${esc(st.jeju.word)}<small>눌러서 뜻 보기</small></div></div><div class="jeju-b">'${esc(st.jeju.word)}' = ${esc(st.jeju.mean)}</div></div></div></div>
      ${st.splat ? `<button class="chip splat" data-a="splat">3D로 둘러보기</button>` : ''}
      <button class="collect ${done ? 'done' : ''}" id="btnCollect" ${done ? 'disabled' : ''}>${done ? '채집 완료 ✓' : '이야기 채집하기'}</button>
      <div class="after"><button class="chip" data-a="close">전체 지도</button><button class="chip main" data-a="next">다음 장소 →</button></div>
    </div>
  </div>`;
  const stage = root.querySelector('#scStage');
  const cleanup = [];
  // 대화 하나씩
  const talk = root.querySelector('#talk');
  const lines = st.dialog.map(([who, s]) => { const d = document.createElement('div'); d.className = 'line ' + who; d.innerHTML = `<img src="${who === 'j' ? town.faces.juwaki : town.faces.hama}" alt="${who === 'j' ? '주왁이' : '하마'}"><p>${esc(s)}</p>`; d.style.display = 'none'; talk.appendChild(d); return d; });
  let li = 0; const showLine = () => { if (li >= lines.length) return; const d = lines[li++]; d.style.display = ''; if (!low && !reduced) G().from(d, { y: 14, opacity: 0, scale: 0.94, duration: 0.35, ease: 'back.out(2)' }); ctx.sound && ctx.sound.blip(); };
  const talkTimer = setInterval(() => { showLine(); if (li >= lines.length) clearInterval(talkTimer); }, low || reduced ? 120 : 1100);
  cleanup.push(() => clearInterval(talkTimer));
  setTimeout(showLine, low ? 0 : 500);
  talk.addEventListener('click', () => { while (li < lines.length) showLine(); });
  // 제주어
  const jj = root.querySelector('#jeju'); const flipJ = () => { jj.classList.toggle('flip'); ctx.sound && ctx.sound.boing(); }; jj.onclick = flipJ; jj.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipJ(); } };
  root.querySelector('#note').addEventListener('input', e => ctx.onNote(id, e.target.value));
  // 버튼
  root.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'close') close(); else if (a === 'next') { close(); ctx.onNext(); } else if (a === 'splat') window.open(st.splat, '_blank', 'noopener'); });
  const btn = root.querySelector('#btnCollect');
  btn.onclick = async () => { if (btn.disabled) return; btn.disabled = true; await ctx.onCollect(btn); btn.classList.add('done'); btn.textContent = '채집 완료 ✓'; };
  function close() { cleanup.forEach(f => f()); root.classList.add('hidden'); root.innerHTML = ''; ctx.onClose(); }
  root._close = close;

  // 무대
  if (st.scene === 'popup') popup(stage, ctx, st, cleanup, low || reduced);
  else if (st.scene === 'parallax') parallax(stage, ctx, st, cleanup, low || reduced);
  else paint(stage, ctx, st, cleanup, low || reduced);
  return { close };
}

function photoLayer(stage, st) {
  const ph = document.createElement('div'); ph.className = 'photo-layer'; ph.style.backgroundImage = `url("${st.photo}")`; ph.setAttribute('role', 'img'); ph.setAttribute('aria-label', st.photoCaption + ' 사진');
  ph.innerHTML = `<span class="cap">${esc(st.photoCaption)}</span>`; stage.appendChild(ph); return ph;
}
function playVideo(ph, src, onEnd) {
  ph.querySelector('video')?.remove();
  const v = document.createElement('video'); v.src = src; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.controls = false; v.preload = 'auto';
  ph.prepend(v); ph.classList.add('on');
  v.play().catch(() => { v.controls = true; });
  v.onended = () => { onEnd && onEnd(v); };
  return v;
}
function tools(stage, list) {
  const t = document.createElement('div'); t.className = 'tools';
  list.forEach(([label, fn, cls]) => { const b = document.createElement('button'); b.className = 'chip ' + (cls || ''); b.textContent = label; b.onclick = () => fn(b); t.appendChild(b); });
  stage.appendChild(t); return t;
}
// 마우스·손가락·기울기로 깊이 시차
function depth(stage, layers, cleanup) {
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const mv = e => { const r = stage.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; tx = ((p.clientX - r.left) / r.width - 0.5) * 2; ty = ((p.clientY - r.top) / r.height - 0.5) * 2; stage.style.setProperty('--gx', (tx * 50 + 50) + '%'); stage.style.setProperty('--gy', (ty * 50 + 50) + '%'); };
  const ori = e => { if (e.gamma == null) return; tx = Math.max(-1, Math.min(1, e.gamma / 25)); ty = Math.max(-1, Math.min(1, (e.beta - 40) / 25)); };
  stage.addEventListener('pointermove', mv); stage.addEventListener('touchmove', mv, { passive: true }); addEventListener('deviceorientation', ori);
  const loop = () => { raf = requestAnimationFrame(loop); cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08; layers.forEach(([el, d, base = '']) => el.style.transform = `${base} translate3d(${(-cx * d).toFixed(2)}px, ${(-cy * d * 0.5).toFixed(2)}px, 0) rotateY(${(cx * d * 0.08).toFixed(2)}deg)`); };
  loop(); cleanup.push(() => { cancelAnimationFrame(raf); removeEventListener('deviceorientation', ori); });
}

// ── 팝업북 (할망당·불턱)
function popup(stage, ctx, st, cleanup, still) {
  const { town } = ctx; const it = town.illus[st.illu];
  stage.innerHTML = `<div class="pop"><div class="pop-page"><div class="pop-base"></div><div class="pop-fold"></div></div></div>`;
  const page = stage.querySelector('.pop-page');
  const mkLayer = (html, w, left, bottom, z) => { const d = document.createElement('div'); d.className = 'pop-layer'; d.style.width = w; d.style.marginLeft = left; d.style.bottom = bottom; d.style.zIndex = z; d.innerHTML = html + '<div class="shade"></div>'; page.appendChild(d); return d; };
  // 배경: 지도 조각(종이 위 인쇄 느낌)
  const bg = document.createElement('div'); bg.className = 'pop-layer'; Object.assign(bg.style, { left: '4%', right: '4%', top: '6%', bottom: '30%', width: 'auto', marginLeft: 0, borderRadius: '8px', border: '2px solid #2B2622', background: `url("${town.map.small}") ${mapPos(town, it.r)} / ${mapSize(town, it.r)} no-repeat`, opacity: 0.55, filter: 'saturate(.8)' });
  page.appendChild(bg);
  const placeW = '78%';
  let inner = `<img src="${it.full || it.src}" alt="${esc(st.illu)} 그림">`;
  if (it.leaves) inner = `<div style="position:relative"><img src="${it.src}" alt="당케 세명주할망당 그림"><img class="${still ? '' : 'sway'}" src="${it.leaves}" alt="" style="position:absolute;inset:0"></div>`;
  if (it.fire) { const f = it.fire; inner = `<div style="position:relative"><img src="${it.src}" alt="해녀 불턱 그림"><img class="${still ? '' : 'flick'}" src="${f.src}" alt="" style="position:absolute;left:${f.x / it.iw * 100}%;top:${f.y / it.ih * 100}%;width:${f.w / it.iw * 100}%"></div>`; }
  const place = mkLayer(inner, placeW, `calc(-${placeW} / 2)`, '-4%', 3);
  const ju = mkLayer(`<img class="${still ? '' : 'bob'}" src="${town.chars.juwaki.src}.webp" alt="주왁이">`, '17%', '-46%', '6%', 5);
  const ha = mkLayer(`<img class="${still ? '' : 'bob'}" src="${town.chars.hama.src}.webp" alt="하마" style="transform:scaleX(-1);animation-delay:.4s">`, '24%', '22%', '6%', 5);
  const ph = photoLayer(stage, st);
  const tl = [['실제 사진 보기', b => { const on = ph.classList.toggle('on'); ph.querySelector('video')?.remove(); b.textContent = on ? '그림으로 돌아가기' : '실제 사진 보기'; }]];
  if (st.video) tl.push(['영상 보기', () => playVideo(ph, st.video, v => { v.controls = true; })]);
  if (st.photo2) tl.push(['불턱 안쪽', b => { ph.style.backgroundImage = `url("${ph.dataset.alt ? st.photo : st.photo2}")`; ph.dataset.alt = ph.dataset.alt ? '' : '1'; ph.classList.add('on'); }]);
  tools(stage, tl);
  if (still) return;
  // 책장 넘김 → 배경 → 장소 → 캐릭터 순으로 솟아오름
  const turn = document.createElement('div'); turn.className = 'pop-turn'; page.appendChild(turn);
  const T = G().timeline();
  G().set([bg, place, ju, ha], { rotateX: -88, opacity: 0 });
  T.fromTo(turn, { rotateY: 0 }, { rotateY: -178, duration: 0.9, ease: 'power2.inOut' })
    .set(turn, { display: 'none' })
    .to(bg, { rotateX: 12, z: -30, opacity: 0.5, duration: 0.6, ease: 'back.out(1.6)' }, '-=0.15')
    .to(place, { rotateX: 0, opacity: 1, duration: 0.9, ease: 'elastic.out(1, 0.5)' }, '-=0.25')
    .to([ju, ha], { rotateX: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: 'back.out(2.4)' }, '-=0.5')
    .add(() => ctx.sound && ctx.sound.boing(), 0.95);
  T.eventCallback('onComplete', () => depth(stage, [[bg, 6, 'translateZ(-30px) rotateX(12deg)'], [place, 14, 'translateZ(6px)'], [ju, 26], [ha, 26]], cleanup));
  cleanup.push(() => T.kill());
}
function mapPos(town, r) { const V = town.map.view, MW = V[2] - V[0], MH = V[3] - V[1]; const cx = ((r[0] + r[1]) / 2 - V[0]) / MW, cy = ((r[2] + r[3]) / 2 - V[1]) / MH; return `${(cx * 100).toFixed(1)}% ${(cy * 100).toFixed(1)}%`; }
function mapSize(town, r) { const V = town.map.view, MW = V[2] - V[0]; return `${(MW / ((r[1] - r[0]) * 1.6) * 100).toFixed(0)}% auto`; }

// ── 사진 패럴랙스 + 종이 뒤집기 (사거리·문추관·식물 집)
function parallax(stage, ctx, st, cleanup, still) {
  const { town } = ctx; const it = st.illu && town.illus[st.illu];
  const V = town.map.view;
  const frontArt = it ? `<img class="plx-img" src="${it.full || it.src}" alt="${esc(town.places.find(p => p.id === ctx.id).name)} 그림" style="height:86%;width:auto;max-width:96%;bottom:3%">`
    : `<div class="plx" style="background:url('${town.map.small}') ${((st.crop[0] + st.crop[2]) / 2 - V[0]) / (V[2] - V[0]) * 100}% ${((st.crop[1] + st.crop[3]) / 2 - V[1]) / (V[3] - V[1]) * 100}% / ${(V[2] - V[0]) / (st.crop[2] - st.crop[0]) * 100}% auto no-repeat"></div><div class="zone-ring" style="left:50%;top:50%;width:62%;aspect-ratio:1"></div>`;
  stage.innerHTML = `<div class="flip"><div class="flip-in">
    <div class="face f"><div class="plx sky" style="background:linear-gradient(#CFEAF7,#FFF6DE 70%)"></div>${frontArt}
      ${st.chars === false ? '' : `<img class="plx-img chj" src="${town.chars.juwaki.src}.webp" alt="주왁이" style="width:15%;left:16%;bottom:2%">
      <img class="plx-img chh" src="${town.chars.hama.src}.webp" alt="하마" style="width:22%;left:84%;bottom:2%;transform:translateX(-50%) scaleX(-1)">`}
      <div class="glint"></div><span class="cap">그림</span></div>
    <div class="face b"><div class="plx p1"></div><div class="plx p2"></div><div class="plx p3"></div><div class="glint"></div><span class="cap">${esc(st.photoCaption)}</span></div>
  </div></div>`;
  const flip = stage.querySelector('.flip');
  // 사진을 위·가운데·아래 세 겹으로 나눈 듯 (마스크)
  const bands = [['p1', 'linear-gradient(#000 0 42%, transparent 58%)'], ['p2', 'linear-gradient(transparent 28%, #000 40% 68%, transparent 80%)'], ['p3', 'linear-gradient(transparent 58%, #000 72%)']];
  bands.forEach(([c, m]) => { const e = stage.querySelector('.' + c); e.style.backgroundImage = `url("${st.photo}")`; e.style.webkitMaskImage = e.style.maskImage = m; });
  const tl = [['실제 사진으로 보기', b => { const on = flip.classList.toggle('back'); b.textContent = on ? '그림으로 보기' : '실제 사진으로 보기'; ctx.sound && ctx.sound.boing(); }]];
  let ph = null;
  if (st.video) tl.push(['영상 보기', () => { ph = ph || photoLayer(stage, st); playVideo(ph, st.video, v => { v.controls = true; }); ph.onclick = () => { ph.classList.remove('on'); ph.querySelector('video')?.remove(); }; }]);
  tools(stage, tl);
  if (still) return;
  const q = s => stage.querySelector(s);
  depth(stage, [[q('.f .sky'), 4], [q('.f .plx-img'), 12, 'translateX(-50%)'], ...(q('.chj') ? [[q('.chj'), 24, 'translateX(-50%)'], [q('.chh'), 24, 'translateX(-50%) scaleX(-1)']] : []), [q('.p1'), 4], [q('.p2'), 10], [q('.p3'), 18]], cleanup);
  G().from(flip, { rotateY: -70, scale: 0.8, opacity: 0, duration: 0.9, ease: 'back.out(1.5)' });
}

// ── 그림 → 실제 → 영상 + 밀물·썰물 (표선해수욕장)
function paint(stage, ctx, st, cleanup, still) {
  const { town } = ctx; const it = town.illus[st.illu];
  stage.innerHTML = `<div class="paint"><div class="ill-box" style="--ar:${it.iw}/${it.ih}"><img class="illu" src="${it.src}" alt="표선 백사장 그림">
     <div class="tide"><svg viewBox="0 0 ${it.iw} ${it.ih}" preserveAspectRatio="none" aria-hidden="true">
       <defs><clipPath id="sandClip"><path d="M48 382 H676 V600 Q676 690 560 690 H160 Q48 690 48 600 Z"/></clipPath></defs>
       <g clip-path="url(#sandClip)" style="mix-blend-mode:multiply">
         <ellipse id="lake" cx="372" cy="560" rx="0" ry="0" fill="#6EC3EE" opacity=".62"/>
         <path id="ripple" d="" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>
       </g></svg></div></div>
     <canvas class="bleed"></canvas></div>`;
  const box = stage.querySelector('.ill-box'), illu = stage.querySelector('.illu'), cvs = stage.querySelector('canvas.bleed');
  const ph = photoLayer(stage, st);
  const lake = stage.querySelector('#lake'), rip = stage.querySelector('#ripple');
  let tideV = 0, tRaf = 0;
  const drawRipple = () => { tRaf = requestAnimationFrame(drawRipple); const t = performance.now() / 600; const rx = +lake.getAttribute('rx'), ry = +lake.getAttribute('ry'); if (rx < 20) { rip.setAttribute('d', ''); return; } let d = ''; for (let k = 0; k < 3; k++) { const y = 560 - ry * 0.5 + k * ry * 0.45, w = rx * (0.7 - k * 0.12); d += `M${372 - w} ${y + Math.sin(t + k) * 4} q${w / 2} -10 ${w} 0 t${w} 0 `; } rip.setAttribute('d', d); };
  if (!still) drawRipple(); cleanup.push(() => cancelAnimationFrame(tRaf));
  const setTide = (v, b) => {
    tideV = v; const rx = v ? 300 : 0, ry = v ? 120 : 0;
    if (still) { lake.setAttribute('rx', rx); lake.setAttribute('ry', ry); } else G().to(lake, { attr: { rx, ry }, duration: 1.6, ease: 'sine.inOut' });
    tb.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); ctx.sound && ctx.sound.boing();
  };
  const tb = tools(stage, [
    ['🌊 밀물', b => setTide(1, b)], ['🏖️ 썰물', b => setTide(0, b)],
    ['그림→실제 다시', () => run()], ['실제 사진', b => { const on = ph.classList.toggle('on'); ph.querySelector('video')?.remove(); }]
  ]);
  ph.onclick = () => { ph.classList.remove('on'); ph.querySelector('video')?.remove(); };
  let photoImg = null;
  async function run() {
    if (still) { ph.classList.add('on'); return; }
    ph.classList.remove('on'); ph.querySelector('video')?.remove();
    const r = stage.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1); cvs.width = r.width * dpr; cvs.height = r.height * dpr;
    const g = cvs.getContext('2d'); g.clearRect(0, 0, cvs.width, cvs.height); cvs.style.opacity = 1;
    if (!photoImg) { photoImg = new Image(); photoImg.src = st.photo; await photoImg.decode().catch(() => { }); }
    await G().fromTo(illu, { scale: 1 }, { scale: 1.45, duration: 1.1, ease: 'power2.in' });
    // 물감 번짐: 커지는 얼룩 마스크로 사진을 드러냄
    const blobs = Array.from({ length: 16 }, () => ({ x: Math.random() * cvs.width, y: Math.random() * cvs.height, r: 0, v: (0.25 + Math.random() * 0.5) * Math.max(cvs.width, cvs.height) }));
    const mask = document.createElement('canvas'); mask.width = cvs.width; mask.height = cvs.height; const mg = mask.getContext('2d');
    const iw = photoImg.width, ih = photoImg.height, s = Math.max(cvs.width / iw, cvs.height / ih);
    await new Promise(res => { const t0 = performance.now(); const step = now => { const p = Math.min(1, (now - t0) / 1700);
      mg.clearRect(0, 0, mask.width, mask.height); mg.filter = 'blur(' + (14 * dpr) + 'px)'; mg.fillStyle = '#000';
      blobs.forEach(b => { b.r = b.v * p * (0.8 + 0.2 * Math.sin(now / 90 + b.x)); mg.beginPath(); for (let a = 0; a < 6.3; a += 0.5) { const rr = b.r * (0.85 + 0.25 * Math.sin(a * 3 + b.y)); mg.lineTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr); } mg.fill(); });
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cvs.width, cvs.height); g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'source-in';
      g.drawImage(photoImg, (cvs.width - iw * s) / 2, (cvs.height - ih * s) / 2, iw * s, ih * s); g.globalCompositeOperation = 'source-over';
      if (p < 1) requestAnimationFrame(step); else res(); }; requestAnimationFrame(step); });
    // 영상
    if (st.video) await new Promise(res => { const v = playVideo(ph, st.video, () => res()); G().fromTo(ph, { opacity: 0 }, { opacity: 1, duration: 0.5 }); setTimeout(res, 12000); cleanup.push(res); });
    // 지도 그림으로 복귀
    G().to(cvs, { opacity: 0, duration: 0.6 }); G().set(ph, { clearProps: 'opacity' }); ph.classList.remove('on'); ph.style.backgroundImage = `url("${st.photo}")`; setTimeout(() => ph.querySelector('video')?.remove(), 500);
    G().to(illu, { scale: 1, duration: 0.8, ease: 'back.out(1.4)' });
  }
  setTimeout(run, 500);
}
