// 왓집 인터랙티브 스토리맵 공용 엔진. ?town=동네id, #장소id 로 바로 열기.
import { Graph, Walker, Follower, d2 } from './fx/path.js';
import { Sound } from './fx/sound.js';
import { openScene } from './fx/scenes.js';
import { toast, flySticker, rollCount, confetti, highFive } from './fx/reward.js';
import { openBook } from './fx/book.js';

const $ = s => document.querySelector(s);
const qs = new URLSearchParams(location.search);
const townId = (qs.get('town') || 'pyoseon').replace(/[^a-z0-9_-]/gi, '');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const town = (await import(`../towns/${townId}/town.js`)).default;
document.title = `${town.title} | 왓집 인터랙티브 스토리맵`;
const KEY = `watjip-storymap:${town.id}`;
const fresh = () => ({ collected: {}, notes: {}, carrot: false, name: '', trail: [], pos: null, quality: 'auto', sound: false });
let state = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { } };

const graph = new Graph(town.ways);
const walker = new Walker(state.pos || town.start);
const follower = new Follower(walker.pos);
const sound = new Sound();
const order = town.places.map(p => p.id);
let R = null;                  // 현재 지도 렌더러
let quality = 'high', autoInfo = '';
let sceneOpen = false, busy = false, current = null, celebrate = false;

// ── 품질 정하기
function webglOK() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
function initialQuality() {
  if (reducedMotion) { autoInfo = '움직임 줄이기 설정'; return 'low'; }
  if (!webglOK()) { autoInfo = 'WebGL 미지원'; return 'low'; }
  if (['high', 'mid', 'low'].includes(qs.get('q'))) return qs.get('q');
  if (state.quality && state.quality !== 'auto') return state.quality;
  return 'high';
}
async function mountMap(q, opts = {}) {
  if (R) { R.destroy(); R = null; }
  $('#stage').innerHTML = '';
  quality = q;
  const common = {
    quality: q, walker, follower, carrotFound: state.carrot,
    progress: p => { $('#loadMsg').textContent = `지도를 펼치는 중… ${Math.round(p * 100)}%`; },
    onPick, onTick, onFrame, onStep: k => sound.step(k), onClover: () => sound.tone(1200, 1600, 0.06, 'triangle', 0.12), onPop: () => sound.tone(500, 900, 0.08, 'sine', 0.15)
  };
  try {
    if (q === 'low') R = await (await import('./fx/flatmap.js')).createFlatMap($('#stage'), town, common);
    else R = await (await import('./fx/diorama.js')).createDiorama($('#stage'), town, common);
  } catch (e) {
    console.warn('지도 준비 실패, 평면 지도로 전환', e);
    if (q !== 'low') return mountMap('low', opts);
    throw e;
  }
  R.addTrail(state.trail);
  buildPins();
  R.start();
  if (opts.intro) await R.intro(false); else await R.intro(true);
}

// ── 장소 표시(핀)
const pins = {}; let zoneRing = null;
function buildPins() {
  const L = $('#labels'); L.innerHTML = ''; zoneRing = null;
  for (const p of town.places) {
    const b = document.createElement('button'); b.className = 'pin' + (p.zone ? ' zone' : '') + (state.collected[p.id] ? ' done' : '');
    b.innerHTML = `<b><span>${p.n}</span></b>${p.name}`; b.setAttribute('aria-label', `${p.n}. ${p.name}${state.collected[p.id] ? ' (채집 완료)' : ''} 로 가기`);
    b.onclick = () => goPlace(p.id); L.appendChild(b); pins[p.id] = b;
    if (p.zone) { zoneRing = document.createElement('div'); zoneRing.className = 'zone-ring'; L.prepend(zoneRing); }
  }
}
function updatePins() {
  if (!R) return;
  for (const p of town.places) {
    const st = town.story[p.id], b = pins[p.id]; if (!b) continue;
    const anchor = st.illu && town.illus[st.illu].r ? town.illus[st.illu] : null;
    let pt;
    if (anchor && R.kind === 'diorama') { const [x0, x1, y0, y1] = anchor.r; const by = y0 + (y1 - y0) * anchor.box[3] / anchor.ih; pt = R.project((x0 + x1) / 2, by, R.cardTop(p.id)); }
    else if (anchor) { pt = R.project((anchor.r[0] + anchor.r[1]) / 2, anchor.r[2] + (anchor.r[3] - anchor.r[2]) * anchor.box[1] / anchor.ih); }
    else pt = R.project(p.x, p.y - 6, 0.05);
    b.style.transform = `translate(${pt.x}px, ${pt.y}px) translate(-50%, -100%)`;
    b.classList.toggle('dim', !pt.vis);
    if (p.zone && zoneRing) { const c = R.project(p.x, p.y), e = R.project(p.x + p.zone, p.y); const r = Math.abs(e.x - c.x); zoneRing.style.left = c.x + 'px'; zoneRing.style.top = c.y + 'px'; zoneRing.style.width = zoneRing.style.height = r * 2 + 'px'; }
  }
}

// ── 프레임마다
let fpsAcc = 0, fpsN = 0, measuring = false, measureT = 0, idleT = 0, trailSave = 0;
function onTick(dt) {
  const before = walker.trail.length;
  walker.update(dt); follower.update(dt, walker);
  if (walker.trail.length > before) { const add = walker.trail.slice(before - 1); R && R.addTrail(add.slice(1)); }
  // 오래 멈추면 하마 기다림 동작
  if (!walker.moving && !follower.busy && !sceneOpen) {
    idleT += dt;
    if (idleT > 6) { idleT = 2.5; if (Math.random() < 0.5) R && R.hamaWag(); else { const f = follower.facing; follower.facing = -f; setTimeout(() => follower.facing = f, 700); } }
  } else idleT = 0;
}
function onFrame(dt) {
  updatePins(); updateBubble();
  if (measuring) { measureT += dt; fpsAcc += dt; fpsN++; if (measureT >= 2) finishMeasure(); }
  trailSave += dt; if (trailSave > 2) { trailSave = 0; persistTrail(); }
}
function persistTrail() {
  const t = walker.trail; if (t.length > 1200) t.splice(0, t.length - 1200);
  state.trail = t.filter((p, i) => i % 2 === 0 || i === t.length - 1).map(p => [Math.round(p[0]), Math.round(p[1])]);
  state.pos = [Math.round(walker.pos[0]), Math.round(walker.pos[1])]; save();
}
function startMeasure() { if (state.quality !== 'auto' || quality === 'low') return; measuring = true; measureT = 0; fpsAcc = 0; fpsN = 0; }
async function finishMeasure() {
  measuring = false; const fps = fpsN / fpsAcc;
  autoInfo = `처음 2초 ${Math.round(fps)}fps`;
  if (fps < 24 && quality !== 'low') { autoInfo += ' → 저'; await mountMap('low'); toast('기기에 맞춰 가벼운 평면 지도로 바꿨어요'); }
  else if (fps < 42 && quality === 'high') { autoInfo += ' → 중'; await mountMap('mid'); }
}

// ── 말풍선
let bubble = null;
function say(text, who = 'juwaki', ms = 1600, tip = false, at = null) {
  const el = $('#bubble'); el.textContent = text; el.classList.toggle('tip', tip); el.classList.remove('hidden');
  bubble = { who, at, until: performance.now() + ms };
  window.gsap.fromTo(el, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2.5)' });
}
function updateBubble() {
  if (!bubble) return; const el = $('#bubble');
  if (performance.now() > bubble.until) { el.classList.add('hidden'); bubble = null; return; }
  const p = bubble.at || (bubble.who === 'hama' ? follower.pos : walker.pos);
  const pt = R.project(p[0], p[1], bubble.at ? 0.25 : 0.75);
  const x = Math.max(130, Math.min(innerWidth - 130, pt.x));
  el.style.transform = `translate(${x}px, ${pt.y - 8}px) translate(-50%, -100%)`;
}

// ── 이동
function showSkip(v) { $('#btnSkip').classList.toggle('hidden', !v); }
async function walkTo(target) {
  const path = graph.route(walker.pos, target);
  showSkip(true); sound.setSea(R && R.ground(target[0], target[1]) !== 'road');
  await walker.go(path);
  showSkip(false);
}
async function goPlace(id) {
  if (sceneOpen || busy) return; busy = true;
  const st = town.story[id], P = town.places.find(p => p.id === id); current = id;
  try {
    R.followOn && R.followOn(0.45);
    if (d2(walker.pos, st.stand) > 3) await walkTo(st.stand);
    say(st.arrive, 'juwaki', 1300); sound.chime();
    await new Promise(r => setTimeout(r, 650));
    const ir = st.illu && town.illus[st.illu].r; await R.focus(ir ? (ir[0] + ir[1]) / 2 : P.x, ir ? ir[3] - 20 : P.y);
    await new Promise(r => setTimeout(r, 200));
    openPlace(id);
  } finally { busy = false; }
}
function openPlace(id) {
  sceneOpen = true; current = id; R && R.pause(true);
  $('#hud').classList.add('hidden'); $('#dock').classList.add('hidden'); $('#labels').classList.add('hidden');
  history.replaceState(null, '', '#' + id);
  openScene({
    town, id, quality, reduced: reducedMotion, collected: state.collected, notes: state.notes, sound,
    onNote: (pid, v) => { state.notes[pid] = v.slice(0, 300); save(); },
    onCollect: btn => collect(id, btn),
    onNext: () => setTimeout(() => goPlace(nextPlace()), 300),
    onClose: () => {
      sceneOpen = false; R && R.pause(false); R && R.followOn && R.followOn(0.42);
      $('#hud').classList.remove('hidden'); $('#dock').classList.remove('hidden'); $('#labels').classList.remove('hidden');
      history.replaceState(null, '', location.pathname + location.search);
      if (celebrate) { celebrate = false; setTimeout(party, 500); }
    }
  });
}
function nextPlace() {
  const i = Math.max(-1, order.indexOf(current));
  for (let k = 1; k <= order.length; k++) { const id = order[(i + k) % order.length]; if (!state.collected[id]) return id; }
  return order[(i + 1) % order.length];
}
async function collect(id, btn) {
  state.collected[id] = true; save();
  sound.pop(); sound.vibrate(35);
  const st = town.story[id];
  const hud = $('#hud'); hud.classList.remove('hidden'); hud.classList.add('float');
  toast('이야기 채집 완료!', town.art.thumbs, 1700);
  const img = st.illu ? (town.illus[st.illu].full || town.illus[st.illu].src) : st.photo;
  await flySticker(btn, img, reducedMotion);
  const n = Object.keys(state.collected).filter(k => order.includes(k)).length;
  rollCount(n);
  setTimeout(() => { hud.classList.remove('float'); if (sceneOpen) hud.classList.add('hidden'); }, 1300);
  pins[id] && pins[id].classList.add('done');
  if (n === order.length) celebrate = true;
}
async function party() {
  sound.chime();
  if (!reducedMotion) confetti(3400);
  highFive(town, () => openBook({ town, state, save }));
}

// ── 지도 위 고르기
async function onPick(kind, id) {
  if (sceneOpen) return;
  if (kind === 'place') return goPlace(id);
  if (kind === 'clover') { const c = town.clovers[id]; say(c.text, 'juwaki', 4200, true, [c.x, c.y]); sound.blip(); return; }
  if (kind === 'deco') { if (id === 'trumpet') { say('천사의 나팔, 엔젤트럼펫! 뿌우~ ♪', 'juwaki', 1800); sound.tone(392, 523, 0.4, 'triangle', 0.2); sound.tone(523, 659, 0.4, 'triangle', 0.16, 0.25); } else if (id === 'sogeum') { const c = town.clovers.find(c => c.text.startsWith('소금왓')); say(c.text, 'juwaki', 4200, true, [1180, 760]); } return; }
  if (kind === 'carrot') return carrotHunt();
  if (kind === 'ground' && !busy) {
    const v = graph.p[graph.nearest(id)];
    const target = d2(v, id) < 40 ? id : v;
    busy = true; try { await walkTo(target); } finally { busy = false; }
  }
}
async function carrotHunt() {
  if (state.carrot || follower.busy) return;
  follower.busy = true; say('어? 당근이다!', 'hama', 1200); sound.boing();
  const c = town.carrot, from = [...follower.pos], o = { t: 0 };
  follower.facing = c[0] > from[0] ? 1 : -1; follower.moving = true;
  await new Promise(r => window.gsap.to(o, { t: 1, duration: Math.min(1.6, 0.4 + d2(from, c) / 260), ease: 'power1.inOut', onUpdate: () => { follower.pos = [from[0] + (c[0] + 8 - from[0]) * o.t, from[1] + (c[1] + 2 - from[1]) * o.t]; follower.phase += 0.5; }, onComplete: r }));
  follower.moving = false; R.hideCarrot(); R.hamaEat(true); sound.crunch();
  await new Promise(r => setTimeout(r, 1500));
  R.hamaEat(false); R.jump('hama'); R.sparkle(c[0], c[1], 0.3); sound.chime();
  state.carrot = true; save();
  toast('숨은 그림 발견! 하마가 당근을 냠냠', town.art.carrot, 2200);
  follower.busy = false;
}

// ── 화면 버튼
function wireUI() {
  $('#total').textContent = order.length;
  $('#count').innerHTML = `<span>${order.filter(k => state.collected[k]).length}</span>`;
  $('#btnSkip').onclick = () => walker.skip();
  $('#btnNext').onclick = () => goPlace(nextPlace());
  $('#btnAll').onclick = () => R && R.overview();
  $('#btnHome').onclick = () => { $('#cover').classList.remove('hidden'); $('#btnStart').textContent = '이어서 탐험하기'; $('#btnStart').disabled = false; };
  const sb = $('#btnSound');
  const setS = v => { state.sound = v; sound.setOn(v); sb.textContent = v ? '🔊' : '🔇'; sb.setAttribute('aria-pressed', v); sb.setAttribute('aria-label', v ? '소리 끄기' : '소리 켜기'); save(); };
  sb.onclick = () => setS(!sound.on);
  $('#btnNote').onclick = openNotebook;
  $('#btnMenu').onclick = openMenu;
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (town.story[id] && !sceneOpen) { walker.pos = [...town.story[id].stand]; openPlace(id); } });
}
function openNotebook() {
  const el = $('#notebook'); el.classList.remove('hidden');
  const n = order.filter(k => state.collected[k]).length;
  el.innerHTML = `<div class="sheet-in"><h2>탐험수첩 <button class="chip" data-x>닫기</button></h2>
    <p class="small-note">장소에 가서 이야기를 채집하면 스티커가 붙어요. (${n}/${order.length})</p>
    <div class="stickers">${town.places.map(p => { const st = town.story[p.id]; const img = st.illu ? (town.illus[st.illu].full || town.illus[st.illu].src) : st.photo; return `<button class="stk ${state.collected[p.id] ? 'on' : ''}" data-id="${p.id}">${state.collected[p.id] ? `<img src="${img}" alt=""><span>${p.name}</span>` : `${p.n}. ${p.name}`}</button>`; }).join('')}</div>
    <p class="small-note" style="margin-top:14px">${state.carrot ? '🥕 숨은 그림(하마의 당근)을 찾았어요!' : '🔎 숨은 그림이 하나 있어요. 밭 옆 흙길을 잘 살펴보세요.'}</p>
    <div class="menu-list" style="margin-top:12px"><button class="btn-line" data-book>나만의 동네책 ${n === order.length ? '만들기' : '미리 보기'}</button></div></div>`;
  el.querySelector('[data-x]').onclick = () => el.classList.add('hidden');
  el.onclick = e => { if (e.target === el) el.classList.add('hidden'); };
  el.querySelectorAll('.stk').forEach(b => b.onclick = () => { el.classList.add('hidden'); goPlace(b.dataset.id); });
  el.querySelector('[data-book]').onclick = () => { el.classList.add('hidden'); openBook({ town, state, save }); };
}
function openMenu() {
  const el = $('#menu'); el.classList.remove('hidden');
  const qn = { high: '고', mid: '중', low: '저' };
  el.innerHTML = `<div class="sheet-in"><h2>메뉴 <button class="chip" data-x>닫기</button></h2>
    <div class="menu-list">
      <div><b>화면 품질</b> <span class="small-note">지금: ${qn[quality]}${state.quality === 'auto' ? ' (자동' + (autoInfo ? ', ' + autoInfo : '') + ')' : ''}</span>
        <div class="seg" style="margin-top:6px">${['auto', 'high', 'mid', 'low'].map(q => `<button data-q="${q}" class="${state.quality === q ? 'on' : ''}">${{ auto: '자동', high: '고', mid: '중', low: '저' }[q]}</button>`).join('')}</div>
        <p class="small-note">고: 입체 지도+물결·불꽃 효과 / 중: 입체 지도 / 저: 평면 지도·정지 그림${reducedMotion ? '<br>‘움직임 줄이기’ 설정이 켜져 있어 저 품질로 고정돼요.' : ''}</p></div>
      <button class="btn-line" data-book>나만의 동네책</button>
      <a class="btn-line" style="text-align:center;text-decoration:none;color:inherit" href="${town.mapPage}" target="_blank" rel="noopener">표선리 동네탐험지도 (인쇄용 지도)</a>
      <button class="btn-line warn" data-reset>처음부터 다시</button>
      <p class="small-note">동네안내소 왓집 · 자기주도형 지역 탐험 방법론. 그림·사진·글: 왓집과 표선리 주민. 진행 상황은 이 기기에만 저장돼요.</p>
    </div></div>`;
  el.querySelector('[data-x]').onclick = () => el.classList.add('hidden');
  el.onclick = e => { if (e.target === el) el.classList.add('hidden'); };
  el.querySelectorAll('[data-q]').forEach(b => b.onclick = async () => {
    if (reducedMotion && b.dataset.q !== 'low') return; state.quality = b.dataset.q; save(); el.classList.add('hidden');
    const q = state.quality === 'auto' ? (webglOK() ? 'high' : 'low') : state.quality;
    if (state.quality === 'high' || state.quality === 'mid') { if (!webglOK()) return toast('이 기기는 입체 지도를 지원하지 않아요'); }
    await mountMap(q); startMeasure();
  });
  el.querySelector('[data-book]').onclick = () => { el.classList.add('hidden'); openBook({ town, state, save }); };
  el.querySelector('[data-reset]').onclick = () => {
    if (!confirm('채집한 이야기와 걸은 길을 모두 지우고 처음부터 시작할까요?')) return;
    const keep = { quality: state.quality, sound: state.sound }; state = Object.assign(fresh(), keep); save(); location.hash = ''; location.reload();
  };
}

// ── 시작
async function boot() {
  wireUI();
  const btn = $('#btnStart'); btn.disabled = true;
  const hashId = location.hash.slice(1);
  // 표지: 손 흔드는 두 캐릭터
  const wave = $('.cover-chars');
  wave.innerHTML = `<img src="${town.art.wave}" alt="손을 흔드는 주왁이와 하마">`;
  if (!reducedMotion) window.gsap.to(wave.firstChild, { rotation: 3, duration: 0.5, yoyo: true, repeat: -1, ease: 'sine.inOut', transformOrigin: '50% 95%' });
  if (Object.keys(state.collected).length || state.trail.length > 2) btn.textContent = '이어서 탐험하기';
  const q = initialQuality(); if (reducedMotion) state.quality = 'low';
  if (town.story[hashId]) { walker.pos = [...town.story[hashId].stand]; follower.pos = [walker.pos[0] + 22, walker.pos[1] + 4]; }
  const ready = mountMap(q, { intro: false });
  await ready; $('#loadMsg').textContent = ''; btn.disabled = false;
  if (state.sound) { sb_restore(); }
  // 점검용 캡처 모드(?shot=walk|collect|party) — 문서 캡처에만 사용
  const shot = qs.get('shot');
  if (shot) window.gsap.ticker.lagSmoothing(0);
  if (shot === 'walk') { $('#cover').classList.add('hidden'); showMap(); setTimeout(() => goPlace('beach'), 300); return; }
  if (shot === 'party') { order.forEach(k => state.collected[k] = true); $('#count').innerHTML = `<span>${order.length}</span>`; $('#cover').classList.add('hidden'); showMap(); setTimeout(party, 300); return; }
  if (town.story[hashId]) {
    $('#cover').classList.add('hidden'); showMap(); openPlace(hashId); startMeasure();
    if (shot === 'collect') setTimeout(() => { const b = $('#btnCollect'); b.scrollIntoView({ block: 'center' }); b.click(); }, 2600);
    return;
  }
  btn.onclick = async () => {
    btn.disabled = true;
    const first = !state.trail.length && !Object.keys(state.collected).length;
    if (!reducedMotion) await window.gsap.to('.cover-paper', { rotationX: 80, y: 60, opacity: 0, duration: 0.55, ease: 'power2.in' });
    $('#cover').classList.add('hidden'); window.gsap.set('.cover-paper', { clearProps: 'all' });
    showMap();
    if (R.kind === 'diorama' && !btn.dataset.played) { btn.dataset.played = '1'; $('#labels').classList.add('hidden'); await R.intro(false); $('#labels').classList.remove('hidden'); }
    if (first) setTimeout(() => say('하마야, 표선리 한 바퀴 가 보자!', 'juwaki', 2200), 200);
    if (first) setTimeout(() => say('혼저 옵서! 번호를 눌러 봐.', 'hama', 2200), 2500);
    startMeasure();
  };
}
function sb_restore() { const sb = $('#btnSound'); sb.textContent = '🔊'; sb.setAttribute('aria-pressed', 'true'); document.addEventListener('pointerdown', () => sound.setOn(true), { once: true }); }
function showMap() { $('#hud').classList.remove('hidden'); $('#dock').classList.remove('hidden'); }
boot().catch(e => { console.error(e); $('#loadMsg').textContent = '지도를 불러오지 못했어요. 새로고침해 주세요.'; });
