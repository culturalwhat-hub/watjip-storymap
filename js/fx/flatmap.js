// 저품질: 평면 지도 + 정지 그림 (WebGL 없음·움직임 줄이기·느린 기기). 디오라마와 같은 api.
export async function createFlatMap(stage, town, opts) {
  const el = document.createElement('div'); el.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none'; stage.appendChild(el);
  const V = town.map.view, MW = V[2] - V[0], MH = V[3] - V[1];
  const wrap = document.createElement('div'); wrap.className = 'flat'; wrap.style.width = MW + 'px'; wrap.style.height = MH + 'px';
  const base = new Image(); base.className = 'base'; base.alt = '표선리 동네탐험지도'; base.src = town.map.small;
  await new Promise((ok, no) => { base.onload = ok; base.onerror = no; });
  wrap.appendChild(base);
  const px = (x, y) => [x - V[0], y - V[1]];
  const placeByIllu = {}; for (const id in town.story) if (town.story[id].illu) placeByIllu[town.story[id].illu] = id;
  for (const k in town.illus) {
    const it = town.illus[k]; if (it.sceneOnly) continue;
    const im = new Image(); im.src = it.full || it.src; im.alt = ''; im.className = 'it';
    const [x0, x1, y0, y1] = it.r; const [l, t] = px(x0, y0);
    Object.assign(im.style, { left: l + 'px', top: t + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
    if (placeByIllu[k]) im.addEventListener('click', e => { e.stopPropagation(); opts.onPick('place', placeByIllu[k]); });
    wrap.appendChild(im);
  }
  town.clovers.forEach((c, i) => { const im = new Image(); im.src = town.clover; im.className = 'it'; im.alt = '탐험가이드'; const [l, t] = px(c.x - 6, c.y - 6.5); Object.assign(im.style, { left: l + 'px', top: t + 'px', width: '12px' }); im.addEventListener('click', e => { e.stopPropagation(); opts.onPick('clover', i); }); wrap.appendChild(im); });
  const carrot = new Image(); carrot.src = town.art.carrot; carrot.className = 'it'; carrot.alt = '숨은 당근'; { const [l, t] = px(town.carrot[0] - 8, town.carrot[1] - 16); Object.assign(carrot.style, { left: l + 'px', top: t + 'px', width: '16px' }); }
  carrot.addEventListener('click', e => { e.stopPropagation(); opts.onPick('carrot'); }); if (opts.carrotFound) carrot.style.display = 'none'; wrap.appendChild(carrot);
  const cvs = document.createElement('canvas'); cvs.width = MW * 1.5; cvs.height = MH * 1.5; wrap.appendChild(cvs); const g = cvs.getContext('2d');
  const mkCh = (def) => { const d = document.createElement('div'); d.className = 'ch'; const im = new Image(); im.src = def.src + '.webp'; im.alt = def.name; d.appendChild(im); d.style.width = (def.height * 100 * def.w / def.h) + 'px'; wrap.appendChild(d); return { d, im }; };
  const ju = mkCh(town.chars.juwaki), ha = mkCh(town.chars.hama);
  const eatImg = town.chars.hama.eat;
  el.appendChild(wrap);
  // 바다·모래 판정
  const mi = new Image(); mi.src = town.map.mask; await new Promise(r => { mi.onload = r; mi.onerror = r; });
  const mc = document.createElement('canvas'); mc.width = mi.width || 1; mc.height = mi.height || 1; const mg = mc.getContext('2d', { willReadFrequently: true }); try { mg.drawImage(mi, 0, 0); } catch (e) { }
  const md = mg.getImageData(0, 0, mc.width, mc.height).data;
  const ground = (x, y) => { const u = Math.round((x - V[0]) / MW * (mc.width - 1)), v = Math.round((y - V[1]) / MH * (mc.height - 1)); if (u < 0 || v < 0 || u >= mc.width || v >= mc.height) return 'road'; const i = (v * mc.width + u) * 4; return md[i] > 128 ? 'sea' : md[i + 1] > 128 ? 'sand' : 'road'; };

  // 보기(이동·확대)
  const view = { s: 1, x: 0, y: 0, follow: true };
  const fit = () => Math.max(el.clientWidth / MW, el.clientHeight / MH);
  view.s = fit() * 1.6;
  const apply = () => {
    const s = view.s, W0 = el.clientWidth, H0 = el.clientHeight;
    view.x = Math.min(0, Math.max(W0 - MW * s, view.x)); view.y = Math.min(0, Math.max(H0 - MH * s, view.y));
    wrap.style.transform = `translate(${view.x}px,${view.y}px) scale(${s})`;
  };
  const centerOn = (x, y) => { view.x = el.clientWidth / 2 - (x - V[0]) * view.s; view.y = el.clientHeight / 2 - (y - V[1]) * view.s; apply(); };
  const pointers = new Map(); let drag = null, moved = 0, p0 = 0, s0 = 1;
  el.addEventListener('pointerdown', e => { pointers.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; if (pointers.size === 2) { const [a, b] = [...pointers.values()]; p0 = Math.hypot(a[0] - b[0], a[1] - b[1]); s0 = view.s; } });
  el.addEventListener('pointermove', e => { if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; view.s = Math.max(fit(), Math.min(fit() * 5, s0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / p0)); moved = 99; apply(); return; }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 6) { view.x = drag.vx + dx; view.y = drag.vy + dy; view.follow = false; apply(); } } });
  const toMap = (cx, cy) => { const r = el.getBoundingClientRect(); return [(cx - r.left - view.x) / view.s + V[0], (cy - r.top - view.y) / view.s + V[1]]; };
  el.addEventListener('pointerup', e => { const had = pointers.delete(e.pointerId); if (had && moved < 6 && !pointers.size && !e.target.classList.contains('it')) opts.onPick('ground', toMap(e.clientX, e.clientY)); if (!pointers.size) drag = null; });
  el.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); drag = null; });
  el.addEventListener('wheel', e => { e.preventDefault(); const c = toMap(e.clientX, e.clientY); view.s = Math.max(fit(), Math.min(fit() * 5, view.s * (1 - e.deltaY * 0.0015))); const r = el.getBoundingClientRect(); view.x = e.clientX - r.left - (c[0] - V[0]) * view.s; view.y = e.clientY - r.top - (c[1] - V[1]) * view.s; apply(); }, { passive: false });
  addEventListener('resize', apply);

  let last = null;
  const addTrail = pts => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(232,96,26,.85)'; g.lineWidth = 6; for (const p of pts) { if (last) { g.beginPath(); g.moveTo((last[0] - V[0]) * 1.5, (last[1] - V[1]) * 1.5); g.lineTo((p[0] - V[0]) * 1.5, (p[1] - V[1]) * 1.5); g.stroke(); } last = p; } };
  let raf = 0, paused = false, prev = performance.now();
  const pose = (c, st) => { c.d.style.left = (st.pos[0] - V[0]) + 'px'; c.d.style.top = (st.pos[1] - V[1]) + 'px'; c.im.style.transform = `scaleX(${st.facing > 0 ? -1 : 1})`; };
  function frame(now) {
    raf = requestAnimationFrame(frame); if (paused) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    opts.onTick && opts.onTick(dt);
    if (opts.walker.moving) view.follow = true;
    if (view.follow) centerOn(...opts.walker.pos);
    pose(ju, opts.walker); pose(ha, opts.follower);
    if (opts.walker.moving && Math.random() < dt * 6) opts.onStep && opts.onStep(ground(...opts.walker.pos));
    opts.onFrame && opts.onFrame(dt);
  }
  return {
    kind: 'flat', quality: 'low', ground,
    start() { apply(); centerOn(...opts.walker.pos); raf = requestAnimationFrame(frame); },
    intro: async () => { },
    pause(v) { paused = v; },
    addTrail, resetTrail() { g.clearRect(0, 0, cvs.width, cvs.height); last = null; },
    project(x, y) { return { x: (x - V[0]) * view.s + view.x, y: (y - V[1]) * view.s + view.y, vis: true }; },
    cardTop() { return 0; },
    focus(x, y) { view.follow = false; centerOn(x, y); return Promise.resolve(); },
    overview() { view.follow = false; view.s = fit(); view.x = 0; view.y = 0; apply(); },
    followOn() { view.follow = true; view.s = fit() * 1.6; },
    sparkle() { }, hamaWag() { }, jump() { },
    hamaEat(on) { ha.im.src = on ? eatImg : town.chars.hama.src + '.webp'; },
    hideCarrot() { carrot.style.display = 'none'; },
    screenToMap: toMap,
    destroy() { cancelAnimationFrame(raf); removeEventListener('resize', apply); el.remove(); }
  };
}
