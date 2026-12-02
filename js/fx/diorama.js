// 2.5D 디오라마 지도 (Three.js). quality: 'high'(셰이더·파티클) | 'mid'(셰이더·파티클 끔)
import * as THREE from 'three';
const gsap = window.gsap;
const K = 0.01;                       // 지도 1px = 0.01 단위
const TILT = 35 * Math.PI / 180;      // 기본 눕힘 각도
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error('이미지 실패 ' + src)); i.src = src; });
function tex(img) { const t = new THREE.Texture(img); t.needsUpdate = true; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t; }
// 이미지 알파 영역(가로 중심 등) 구하기
function alphaBox(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2 };
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; }
const radial = (rgba) => canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, rgba); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });

const SEA_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SEA_FS = `
uniform sampler2D map; uniform sampler2D mask; uniform float t;
varying vec2 vUv;
void main(){
  float m = texture2D(mask, vUv).r;
  float mb = 0.0;
  for (int i=-2;i<=2;i++) for (int j=-2;j<=2;j++) mb += texture2D(mask, vUv + vec2(float(i),float(j))*0.0035).r;
  mb /= 25.0;
  vec2 off = vec2(sin(vUv.y*90.0+t*1.3)+sin(vUv.x*55.0-t*0.9), cos(vUv.x*80.0+t*1.1)) * 0.0008 * m;
  vec4 c = texture2D(map, vUv + off);
  float g = sin(vUv.x*430.0+t*2.3)*sin(vUv.y*390.0-t*1.9)*sin((vUv.x+vUv.y)*140.0+t*0.7);
  g = smoothstep(0.8, 1.0, g) * m;
  c.rgb += g * 0.6;
  c.rgb += m * 0.03 * sin(vUv.x*60.0 + vUv.y*40.0 + t*1.4);
  float th = 0.52 + 0.1*sin(t*0.8);
  float foam = smoothstep(th-0.09, th, mb) * (1.0 - smoothstep(th, th+0.07, mb));
  foam *= 0.55 + 0.45*sin(vUv.x*260.0 + vUv.y*120.0 + t*2.6);
  c.rgb = mix(c.rgb, vec3(1.0), clamp(foam,0.0,1.0) * 0.85);
  gl_FragColor = c;
}`;
const LEAF_VS = `uniform float t; uniform float gust; varying vec2 vUv;
void main(){ vUv = uv; vec3 p = position; float h = clamp(uv.y - 0.3, 0.0, 1.0);
  float w = sin(t*2.1 + p.x*7.0)*0.012 + sin(t*3.6 + p.y*11.0 + p.x*3.0)*0.006;
  p.x += w * h * h * 6.0 * gust; p.y += sin(t*2.7 + p.x*9.0) * 0.004 * h * gust;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`;
const TEX_FS = `uniform sampler2D map; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.03) discard; gl_FragColor = c; }`;

export async function createDiorama(el, town, opts) {
  const Q = opts.quality; const HIGH = Q === 'high';
  const V = town.map.view, CX = (V[0] + V[2]) / 2, CY = (V[1] + V[3]) / 2;
  const BW = (V[2] - V[0]) * K, BH = (V[3] - V[1]) * K;
  const W = (x, y, h = 0) => new THREE.Vector3((x - CX) * K, h, (y - CY) * K);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, HIGH ? 2 : 1.5));
  renderer.setClearColor(0x000000, 0);
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);

  // 그림 불러오기
  const [baseImg, maskImg] = await Promise.all([loadImg(town.map.base), loadImg(town.map.mask)]);
  opts.progress && opts.progress(0.4);
  const baseTex = tex(baseImg); baseTex.generateMipmaps = true; baseTex.minFilter = THREE.LinearMipmapLinearFilter;
  const maskTex = tex(maskImg);
  // 모래·바다 판정용 (CPU)
  const mc = document.createElement('canvas'); mc.width = maskImg.width; mc.height = maskImg.height;
  const mg = mc.getContext('2d', { willReadFrequently: true }); mg.drawImage(maskImg, 0, 0);
  const md = mg.getImageData(0, 0, mc.width, mc.height).data;
  const ground = (x, y) => { const u = Math.round((x - V[0]) / (V[2] - V[0]) * (mc.width - 1)), v = Math.round((y - V[1]) / (V[3] - V[1]) * (mc.height - 1)); if (u < 0 || v < 0 || u >= mc.width || v >= mc.height) return 'road'; const i = (v * mc.width + u) * 4; return md[i] > 128 ? 'sea' : md[i + 1] > 128 ? 'sand' : 'road'; };

  // ── 바닥 판 (책: 왼쪽·오른쪽 반쪽, 오른쪽이 펼쳐짐)
  const book = new THREE.Group(); scene.add(book);
  const boardMat = HIGH ? new THREE.ShaderMaterial({ uniforms: { map: { value: baseTex }, mask: { value: maskTex }, t: { value: 0 } }, vertexShader: SEA_VS, fragmentShader: SEA_FS })
    : new THREE.MeshBasicMaterial({ map: baseTex });
  const half = (u0, u1) => { const g = new THREE.PlaneGeometry(BW / 2, BH); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, lerp(u0, u1, uv.getX(i))); g.rotateX(-Math.PI / 2); return g; };
  const left = new THREE.Mesh(half(0, 0.5), boardMat); left.position.x = -BW / 4; left.renderOrder = 0; book.add(left);
  const rightPivot = new THREE.Group(); book.add(rightPivot);
  const right = new THREE.Mesh(half(0.5, 1), boardMat); right.position.x = BW / 4; rightPivot.add(right);
  const backMat = new THREE.MeshBasicMaterial({ color: 0xF1E4C6, side: THREE.BackSide });
  const rightBack = new THREE.Mesh(half(0.5, 1), backMat); rightBack.position.x = BW / 4; rightPivot.add(rightBack);
  // 책 표지(아래 두께)
  const cover = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.34, 0.14, BH + 0.34), new THREE.MeshBasicMaterial({ color: 0xE8601A }));
  cover.position.y = -0.085; book.add(cover);
  const coverEdge = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.06, 0.06, BH + 0.06), new THREE.MeshBasicMaterial({ color: 0xFFF6E3 }));
  coverEdge.position.y = -0.04; book.add(coverEdge);
  const spine = new THREE.Mesh(new THREE.PlaneGeometry(0.22, BH).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(32, 4, (g, w) => { const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, 'rgba(90,60,20,0)'); r.addColorStop(.5, 'rgba(90,60,20,.22)'); r.addColorStop(1, 'rgba(90,60,20,0)'); g.fillStyle = r; g.fillRect(0, 0, w, 4); }), transparent: true, depthWrite: false }));
  spine.position.y = 0.004; spine.renderOrder = 3; book.add(spine);

  // ── 걸은 길 칠하기 (캔버스 텍스처)
  const TS = 1.6, trailC = document.createElement('canvas'); trailC.width = Math.round((V[2] - V[0]) * TS); trailC.height = Math.round((V[3] - V[1]) * TS);
  const tg = trailC.getContext('2d'); const trailTex = new THREE.CanvasTexture(trailC); trailTex.colorSpace = THREE.NoColorSpace;
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: trailTex, transparent: true, depthWrite: false }));
  trail.position.y = 0.003; trail.renderOrder = 2; book.add(trail);
  function paintSeg(a, b) {
    const ax = (a[0] - V[0]) * TS, ay = (a[1] - V[1]) * TS, bx = (b[0] - V[0]) * TS, by = (b[1] - V[1]) * TS;
    tg.lineCap = 'round'; tg.lineJoin = 'round';
    tg.strokeStyle = 'rgba(232,96,26,0.10)'; tg.lineWidth = 15 * TS / 1.6; tg.beginPath(); tg.moveTo(ax, ay); tg.lineTo(bx, by); tg.stroke();
    tg.strokeStyle = 'rgba(232,96,26,0.18)'; tg.lineWidth = 9 * TS / 1.6; tg.beginPath(); tg.moveTo(ax + 0.8, ay - 0.6); tg.lineTo(bx + 0.8, by - 0.6); tg.stroke();
    tg.strokeStyle = 'rgba(232,96,26,0.85)'; tg.lineWidth = 4.6 * TS / 1.6; tg.beginPath(); tg.moveTo(ax, ay); tg.lineTo(bx, by); tg.stroke();
    trailTex.needsUpdate = true;
  }
  let trailLast = null;
  const addTrail = pts => { for (const p of pts) { if (trailLast) paintSeg(trailLast, p); trailLast = p; } };
  const resetTrail = () => { tg.clearRect(0, 0, trailC.width, trailC.height); trailTex.needsUpdate = true; trailLast = null; };

  // 그림자 텍스처
  const shadowTex = radial('rgba(70,45,15,0.55)');
  const mkShadow = (w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6 })); m.position.y = 0.006; m.renderOrder = 4; return m; };

  // ── 장소 그림 스탠드
  const cards = {}; const pickables = []; const animated = [];
  const ill = town.illus;
  const imgs = {};
  const needed = new Set();
  for (const k in ill) { if (ill[k].sceneOnly) continue; needed.add(ill[k].src); if (ill[k].leaves) needed.add(ill[k].leaves); if (ill[k].fire) needed.add(ill[k].fire.src); if (ill[k].flowers) ill[k].flowers.forEach(f => needed.add(f.src)); if (ill[k].sea) { needed.add(ill[k].sea.src); needed.add(ill[k].clouds.src); } }
  needed.add(town.clover); needed.add(town.art.carrot); needed.add(town.art.sparkle);
  for (const c of Object.values(town.chars)) { needed.add(c.src + '-body.webp'); needed.add(c.src + '-leg-l.webp'); needed.add(c.src + '-leg-r.webp'); if (c.eat) needed.add(c.eat); }
  await Promise.all([...needed].map(async s => { imgs[s] = await loadImg(s); }));
  opts.progress && opts.progress(0.8);
  const texCache = {}; const T = s => texCache[s] || (texCache[s] = tex(imgs[s]));

  const placeByIllu = {}; for (const id in town.story) if (town.story[id].illu) placeByIllu[town.story[id].illu] = id;
  for (const k in ill) {
    const it = ill[k]; if (it.sceneOnly) continue;
    const [x0, x1, y0, y1] = it.r; const w = (x1 - x0) * K, h = (y1 - y0) * K;
    const b = it.box[3] / it.ih;                                  // 내용 아래끝 비율
    const pivot = W((x0 + x1) / 2, y0 + (y1 - y0) * b, 0);
    const g = new THREE.Group(); g.position.copy(pivot); book.add(g);
    if (x0 > CX * 1 && (x0 + x1) / 2 > CX) { /* 오른쪽 반쪽 위 그림은 펼침에 따라감 */ }
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h * (0.5 - (1 - b)) , 0);
    // 아래로 내려간 만큼: 평면 아래끝 = -h(1-b), 위끝 = h*b
    geo.translate(0, 0, 0);
    const mat = new THREE.MeshBasicMaterial({ map: T(it.src), transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat); mesh.userData = { kind: placeByIllu[k] ? 'place' : 'deco', id: placeByIllu[k] || k };
    g.add(mesh); pickables.push(mesh);
    const parts = [mesh];
    const sub = (p, src, z = 0.002) => { // 그림 안 부품 평면 (픽셀 위치 → 카드 좌표)
      const pw = p.w / it.iw * w, ph = p.h / it.ih * h;
      const px = (p.x + p.w / 2) / it.iw * w - w / 2, py = h * b - (p.y + p.h) / it.ih * h; // 부품 아래끝
      const pg = new THREE.Group(); pg.position.set(px, py, z); g.add(pg);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph).translate(0, ph / 2, 0), new THREE.MeshBasicMaterial({ map: T(src), transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide }));
      pg.add(m); parts.push(m); return pg;
    };
    if (it.leaves) {
      const lg = new THREE.PlaneGeometry(w, h, 18, 18); lg.translate(0, h * (0.5 - (1 - b)), 0);
      const lm = HIGH ? new THREE.ShaderMaterial({ uniforms: { map: { value: T(it.leaves) }, t: { value: 0 }, gust: { value: 1 } }, vertexShader: LEAF_VS, fragmentShader: TEX_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide })
        : new THREE.MeshBasicMaterial({ map: T(it.leaves), transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide });
      const leaves = new THREE.Mesh(lg, lm); leaves.position.z = 0.003; g.add(leaves); parts.push(leaves);
      animated.push({ type: 'leaves', mesh: leaves, place: k, at: W(...[(x0 + x1) / 2, y0 + (y1 - y0) * 0.6]) });
    }
    if (it.fire) { const fg = sub(it.fire, it.fire.src); animated.push({ type: 'fire', g: fg, mat: fg.children[0].material, w, h }); }
    if (it.flowers) it.flowers.forEach((f, i) => { const fg = sub(f, f.src); fg.children[0].geometry.translate(0, -f.h / it.ih * h / 2, 0); fg.position.y += f.h / it.ih * h / 2; animated.push({ type: 'flower', g: fg, i }); });
    if (it.sea) { const sg = sub(it.sea, it.sea.src); const cg = sub(it.clouds, it.clouds.src, 0.003); animated.push({ type: 'beachsea', g: sg, base: sg.position.x }); animated.push({ type: 'clouds', g: cg, base: cg.position.x }); }
    const sh = mkShadow((it.box[2] - it.box[0]) / it.iw * w * 1.05, h * 0.22); sh.position.set(pivot.x, 0.006, pivot.z + h * 0.02); book.add(sh);
    cards[k] = { g, parts, shadow: sh, pivot, w, h, stand: 0, id: placeByIllu[k] };
    parts.forEach((m, i) => m.renderOrder = 10 + i);
  }

  // ── 클로버
  const cloverTex = T(town.clover); const clovers = [];
  town.clovers.forEach((c, i) => {
    const g = new THREE.Group(); g.position.copy(W(c.x, c.y)); book.add(g);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12 * K, 13 * K).translate(0, 6.5 * K, 0), new THREE.MeshBasicMaterial({ map: cloverTex, transparent: true, alphaTest: 0.05, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.z = 6.5 * K * 0; m.renderOrder = 6; m.userData = { kind: 'clover', id: i };
    g.add(m); pickables.push(m); clovers.push({ g, m, x: c.x, y: c.y, cool: 0 });
  });
  // 반짝이
  const sparkTex = T(town.art.sparkle);
  const sparks = [];
  function sparkle(pos, n = 5, scale = 1) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, depthTest: false }));
      s.scale.set(0.07 * scale, 0.11 * scale, 1); s.position.copy(pos); s.renderOrder = 900; scene.add(s);
      const a = Math.random() * Math.PI * 2, r = 0.12 + Math.random() * 0.12;
      gsap.to(s.position, { x: pos.x + Math.cos(a) * r, y: pos.y + 0.1 + Math.random() * 0.2, z: pos.z + Math.sin(a) * r * 0.5, duration: 0.6, ease: 'power2.out' });
      gsap.to(s.material, { opacity: 0, duration: 0.6, delay: 0.15, onComplete: () => { scene.remove(s); s.material.dispose(); } });
    }
  }

  // ── 당근(숨은 그림)
  const carrotImg = imgs[town.art.carrot];
  const carrot = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16 * carrotImg.height / carrotImg.width).translate(0, 0.08 * carrotImg.height / carrotImg.width, 0), new THREE.MeshBasicMaterial({ map: T(town.art.carrot), transparent: true, alphaTest: 0.05, depthWrite: false, side: THREE.DoubleSide }));
  carrot.position.copy(W(...town.carrot)); carrot.userData = { kind: 'carrot' }; carrot.renderOrder = 50; book.add(carrot); pickables.push(carrot);
  carrot.visible = !opts.carrotFound;

  // ── 캐릭터
  function makeChar(def) {
    const bImg = imgs[def.src + '-body.webp'], lImg = imgs[def.src + '-leg-l.webp'], rImg = imgs[def.src + '-leg-r.webp'];
    const sc = def.height / def.h;
    const root = new THREE.Group(); const inner = new THREE.Group(); root.add(inner); book.add(root);
    const flip = new THREE.Group(); inner.add(flip);
    const mk = (img, src) => new THREE.Mesh(new THREE.PlaneGeometry(img.width * sc, img.height * sc), new THREE.MeshBasicMaterial({ map: T(src), transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide }));
    const body = mk(bImg, def.src + '-body.webp'); body.position.set(0, def.h * sc - def.bodyH * sc / 2, 0.001); flip.add(body);
    const legs = [[lImg, def.src + '-leg-l.webp', 0], [rImg, def.src + '-leg-r.webp', def.splitX]].map(([img, src, ox], i) => {
      const ab = alphaBox(img); const pg = new THREE.Group();
      pg.position.set((ox + ab.cx - def.w / 2) * sc, (def.h - def.legY) * sc, i ? -0.001 : 0.0005);
      const m = mk(img, src); m.position.set((img.width / 2 - ab.cx) * sc, -img.height * sc / 2, 0); pg.add(m); flip.add(pg); return pg;
    });
    let eat = null;
    if (def.eat) { const ei = imgs[def.eat]; const eh = def.height * 1.0, ew = eh * ei.width / ei.height * (def.h / def.h); eat = new THREE.Mesh(new THREE.PlaneGeometry(def.w * sc * ei.width / def.w * (def.h / ei.height) * ei.height / def.h, ei.height * (def.w * sc / def.w) * (def.w / ei.width) * ei.width / def.w), new THREE.MeshBasicMaterial({ map: T(def.eat), transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide })); eat.geometry = new THREE.PlaneGeometry(def.w * sc, def.w * sc * ei.height / ei.width).translate(0, def.w * sc * ei.height / ei.width / 2, 0); eat.visible = false; flip.add(eat); }
    const sh = mkShadow(def.w * sc * 0.8, 0.12); root.add(sh); sh.position.y = 0.007;
    [body, ...legs.map(l => l.children[0])].forEach(m => m.renderOrder = 100);
    return { root, inner, flip, body, legs, eat, sh, flipCur: 1, wag: 0, mv: 0, mats: [body, ...legs.map(l => l.children[0]), eat].filter(Boolean) };
  }
  const ju = makeChar(town.chars.juwaki), ha = makeChar(town.chars.hama);

  // ── 구름 그림자, 갈매기
  const cloudTex = radial('rgba(60,70,90,0.32)');
  const cloudShadows = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2 + i, 1.8 + i * 0.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.5 })); m.position.set(-BW / 2 + i * 4.5, 0.008, -BH / 3 + i * 2.4); m.renderOrder = 5; book.add(m); return { m, v: 0.12 + i * 0.05 }; });
  const gullTex = canvasTex(128, 64, (g) => { g.strokeStyle = '#2B2622'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(10, 30); g.quadraticCurveTo(36, 8, 62, 34); g.quadraticCurveTo(88, 8, 118, 30); g.stroke(); });
  const gulls = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gullTex, transparent: true, depthWrite: false })); s.scale.set(0.34, 0.17, 1); s.visible = false; s.renderOrder = 800; book.add(s); return { s, t: 0, on: false, wait: 3 + Math.random() * 8 }; });

  // ── 파티클 (high)
  const particles = [];
  const fireSpark = HIGH ? (() => { const n = 40, geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xFFB13B, size: 0.035, transparent: true, depthWrite: false, opacity: 0.9 })); pts.renderOrder = 400; book.add(pts); return { pts, pos, life: new Float32Array(n).map(() => Math.random()), n }; })() : null;
  const noteTex = canvasTex(64, 64, g => { g.fillStyle = '#2B2622'; g.font = 'bold 50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♪', 32, 34); });
  const leafTex = canvasTex(32, 32, g => { g.fillStyle = '#4c9a4a'; g.strokeStyle = '#2B2622'; g.lineWidth = 2; g.beginPath(); g.ellipse(16, 16, 12, 6, 0.6, 0, Math.PI * 2); g.fill(); g.stroke(); });
  const dustTex = radial('rgba(245,235,215,0.95)');
  const footTex = canvasTex(32, 32, g => { g.fillStyle = 'rgba(150,115,70,0.55)'; g.beginPath(); g.ellipse(16, 18, 6, 10, 0, 0, Math.PI * 2); g.fill(); });
  function spawn(texr, pos, o) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texr, transparent: true, depthWrite: false, opacity: o.opacity ?? 1 }));
    s.position.copy(pos); s.scale.setScalar(o.size || 0.06); s.renderOrder = o.order || 300; book.add(s);
    particles.push({ s, v: o.v || new THREE.Vector3(), life: o.life || 1, age: 0, grow: o.grow || 0, spin: o.spin || 0, fade: o.fade ?? 1 });
  }
  const feet = [];
  function footprint(x, y, facing) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.07).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: footTex, transparent: true, depthWrite: false }));
    m.position.copy(W(x, y)); m.position.y = 0.005; m.rotation.y = facing > 0 ? -1.4 : 1.4; m.renderOrder = 3; book.add(m);
    feet.push({ m, age: 0 }); if (feet.length > 40) { const f = feet.shift(); book.remove(f.m); f.m.material.dispose(); }
  }

  // ── 카메라
  const cam = { target: W(...opts.walker.pos), z: 0.42, follow: true, tilt: TILT };
  function placeCamera() {
    const z = cam.z, tilt = TILT * (1 - smooth(0.62, 1, z)) + 0.0001; cam.tilt = tilt;
    const aspect = camera.aspect; const far = Math.max(BH * 1.2, BW / aspect * 0.95) * 1.25;
    const near0 = 7.2; const dist = z < 0.3 ? lerp(far, near0, smooth(0, 0.3, z)) : lerp(near0, 2.2, (z - 0.3) / 0.7);
    cam.target.x = Math.max(-BW / 2, Math.min(BW / 2, cam.target.x)); cam.target.z = Math.max(-BH / 2, Math.min(BH / 2, cam.target.z));
    camera.position.set(cam.target.x, dist * Math.cos(tilt), cam.target.z + dist * Math.sin(tilt));
    camera.lookAt(cam.target);
  }
  function resize() { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  resize(); const ro = new ResizeObserver(resize); ro.observe(el);

  // ── 입력: 끌기·핀치·휠·탭
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  const pointers = new Map(); let drag = null, pinch0 = 0, z0 = 0, moved = 0;
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function screenToMap(cx, cy) { const r = el.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(groundPlane, p)) return null; return [p.x / K + CX, p.z / K + CY]; }
  const el2 = renderer.domElement;
  el2.addEventListener('pointerdown', e => { el2.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, t: cam.target.clone() }; if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = cam.z; } });
  el2.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); cam.z = Math.max(0, Math.min(1, z0 + (d / pinch0 - 1) * 0.6)); moved = 99; return; }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 6) { const a = screenToMap(drag.x, drag.y), b = screenToMap(e.clientX, e.clientY); if (a && b) { cam.target.x = drag.t.x - (b[0] - a[0]) * K; cam.target.z = drag.t.z - (b[1] - a[1]) * K; cam.follow = false; } } }
  });
  const up = e => {
    const was = pointers.has(e.pointerId); pointers.delete(e.pointerId);
    if (was && moved < 6 && pointers.size === 0) tap(e.clientX, e.clientY);
    if (pointers.size === 0) drag = null;
  };
  el2.addEventListener('pointerup', up); el2.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); drag = null; });
  el2.addEventListener('wheel', e => { e.preventDefault(); cam.z = Math.max(0, Math.min(1, cam.z - e.deltaY * 0.0012)); }, { passive: false });
  function tap(cx, cy) {
    const r = el.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables.filter(m => m.visible), false);
    for (const h of hits) { // 투명한 곳은 통과
      const m = h.object; const img = m.material.map && m.material.map.image; if (!img || !h.uv) { opts.onPick(m.userData.kind, m.userData.id); return; }
      if (!m._alpha) { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 128, 128); m._alpha = g.getImageData(0, 0, 128, 128).data; }
      const ax = Math.min(127, Math.floor(h.uv.x * 128)), ay = Math.min(127, Math.floor((1 - h.uv.y) * 128));
      if (m._alpha[(ay * 128 + ax) * 4 + 3] > 30 || m.userData.kind === 'clover' || m.userData.kind === 'carrot') { opts.onPick(m.userData.kind, m.userData.id); return; }
    }
    const p = screenToMap(cx, cy); if (p) opts.onPick('ground', p);
  }

  // ── 매 프레임
  const clock = new THREE.Clock(); let running = true, paused = false, raf = 0, t = 0, introT = 1;
  const v3 = new THREE.Vector3();
  function poseChar(c, st, dt, scaleBob = 1) {
    c.root.position.copy(W(st.pos[0], st.pos[1]));
    c.inner.quaternion.copy(camera.quaternion);
    const target = st.facing > 0 ? -1 : 1; c.flipCur += (target - c.flipCur) * Math.min(1, dt * 12); c.flip.scale.x = c.flipCur;
    const mv = st.moving ? 1 : 0; c.mv = (c.mv || 0) + (mv - (c.mv || 0)) * Math.min(1, dt * 10);
    const sw = Math.sin(st.phase) * 0.5 * c.mv;
    c.legs[0].rotation.z = sw; c.legs[1].rotation.z = -sw;
    c.flip.position.y = Math.abs(Math.sin(st.phase)) * 0.028 * c.mv * scaleBob;
    c.flip.rotation.z = (c.wag || 0) + 0.07 * c.mv * (st.facing > 0 ? -1 : 1);
  }
  let lastFoot = 0, lastDust = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    if (paused) return;
    const dt = Math.min(0.05, clock.getDelta()); t += dt;
    opts.onTick && opts.onTick(dt);
    const wk = opts.walker, fo = opts.follower;
    if (cam.follow || wk.moving) { if (wk.moving) cam.follow = true; const tp = W(...wk.pos); cam.target.lerp(tp, Math.min(1, dt * 3)); }
    placeCamera();
    // 카드 세우기: 기울기에 따라 (평면에서는 눕고, 디오라마에서는 섬)
    const s = cam.tilt / TILT;
    for (const k in cards) { const cd = cards[k]; const ang = -Math.PI / 2 * (1 - cd.stand * 0.9 * s); cd.g.rotation.x = ang; cd.shadow.material.opacity = 0.55 * cd.stand * s; }
    clovers.forEach(c => { c.g.rotation.x = c.g.rotation.x; });
    poseChar(ju, wk, dt); poseChar(ha, fo, dt, 1.3);
    // 깊이 순서 (앞쪽일수록 나중에)
    const ord = (o, z, base) => o.forEach((m, i) => m.renderOrder = 1000 + Math.round(z * 100) * 4 + base + i);
    for (const k in cards) ord(cards[k].parts, cards[k].pivot.z, 0);
    ord(ju.mats, ju.root.position.z + 0.02, 2); ord(ha.mats, ha.root.position.z + 0.01, 2);
    carrot.renderOrder = 1000 + Math.round(carrot.position.z * 100) * 4;
    carrot.quaternion.copy(camera.quaternion);
    // 발자국·먼지
    if (wk.moving) {
      lastFoot += dt;
      if (lastFoot > 0.16) { lastFoot = 0; const gnd = ground(wk.pos[0], wk.pos[1]); if (gnd === 'sand') { footprint(wk.pos[0] + (Math.random() - 0.5) * 3, wk.pos[1] + 2, wk.facing); opts.onStep && opts.onStep('sand'); } else { opts.onStep && opts.onStep('road'); if (HIGH && (lastDust += 1) % 2 === 0) spawn(dustTex, W(wk.pos[0] - wk.facing * 6, wk.pos[1] + 3, 0.03), { size: 0.06, v: new THREE.Vector3(-wk.facing * 0.05, 0.12, 0), life: 0.7, grow: 0.12, opacity: 0.8 }); } }
      if (fo.moving && ground(fo.pos[0], fo.pos[1]) === 'sand' && Math.random() < dt * 5) footprint(fo.pos[0], fo.pos[1] + 2, fo.facing);
    }
    feet.forEach(f => { f.age += dt; f.m.material.opacity = Math.max(0, 1 - f.age / 3); });
    while (feet.length && feet[0].age > 3) { const f = feet.shift(); book.remove(f.m); f.m.material.dispose(); }
    // 클로버: 지나가면 튀어오름
    clovers.forEach(c => {
      c.cool -= dt; const d = Math.hypot(c.x - wk.pos[0], c.y - wk.pos[1]);
      if (d < 26 && c.cool <= 0 && wk.moving) { c.cool = 4; gsap.timeline().to(c.m.position, { y: 0.16, duration: 0.22, ease: 'power2.out' }).to(c.m.position, { y: 0, duration: 0.5, ease: 'bounce.out' }); gsap.timeline().to(c.m.rotation, { x: -0.3, duration: 0.22 }).to(c.m.rotation, { x: -Math.PI / 2, duration: 0.5 }); gsap.fromTo(c.m.scale, { x: 1, y: 1 }, { x: 1.6, y: 1.6, duration: 0.22, yoyo: true, repeat: 1 }); sparkle(c.g.position.clone().add(v3.set(0, 0.15, 0)), 4, 0.8); opts.onClover && opts.onClover(); }
    });
    // 살아 있는 장소
    for (const a of animated) {
      if (a.type === 'leaves') { if (a.mesh.material.uniforms) { a.mesh.material.uniforms.t.value = t; a.mesh.material.uniforms.gust.value = 1 + 2.2 * Math.pow(Math.max(0, Math.sin(t * 0.33)), 10); }
        if (HIGH) { const d = Math.hypot(wk.pos[0] - (a.at.x / K + CX), wk.pos[1] - (a.at.z / K + CY)); if (d < 110 && Math.random() < dt * 6) spawn(leafTex, v3.copy(a.at).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 0.7, 0)), { size: 0.05, v: new THREE.Vector3(0.35 + Math.random() * 0.3, -0.12, 0.05), life: 2.2, spin: 4, order: 950 }); } }
      if (a.type === 'fire') { const f = 1 + 0.08 * Math.sin(t * 17) + 0.05 * Math.sin(t * 29 + 1) + 0.04 * Math.random(); a.g.scale.set(1 + (f - 1) * 0.5, f, 1); a.mat.color.setScalar(0.88 + 0.12 * Math.sin(t * 23)); }
      if (a.type === 'flower') a.g.rotation.z = Math.sin(t * 2.2 + a.i * 1.7) * 0.09;
      if (a.type === 'beachsea') a.g.position.x = a.base + Math.sin(t * 1.6) * 0.012;
      if (a.type === 'clouds') a.g.position.x = a.base + Math.sin(t * 0.25) * 0.05;
    }
    // 불티
    if (fireSpark && cards.bultuk) {
      const fa = animated.find(a => a.type === 'fire'); fa.g.getWorldPosition(v3);
      for (let i = 0; i < fireSpark.n; i++) { let l = fireSpark.life[i] += dt * 0.7; if (l > 1) { l = fireSpark.life[i] = 0; } fireSpark.pos[i * 3] = v3.x - book.position.x + Math.sin(i * 7.1 + t * 2) * 0.05 * l + (i % 5 - 2) * 0.01; fireSpark.pos[i * 3 + 1] = v3.y + 0.05 + l * 0.45; fireSpark.pos[i * 3 + 2] = v3.z + 0.02; }
      fireSpark.pts.geometry.attributes.position.needsUpdate = true; fireSpark.pts.material.opacity = 0.8; fireSpark.pts.renderOrder = 1000 + Math.round(cards.bultuk.pivot.z * 100) * 4 + 30;
    }
    // 음표 (엔젤트럼펫)
    if (cards.trumpet && Math.random() < dt * (HIGH ? 1.4 : 0.8)) { cards.trumpet.g.getWorldPosition(v3); spawn(noteTex, v3.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.9 + Math.random() * 0.4, 0.05)), { size: 0.12, v: new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.25, 0), life: 2, order: 1500 }); }
    // 파티클 갱신
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.age += dt; p.s.position.addScaledVector(p.v, dt); p.s.material.rotation += p.spin * dt; if (p.grow) p.s.scale.addScalar(p.grow * dt); p.s.material.opacity = Math.max(0, 1 - p.age / p.life) * p.fade; if (p.age >= p.life) { book.remove(p.s); p.s.material.dispose(); particles.splice(i, 1); } }
    // 구름 그림자·갈매기
    cloudShadows.forEach(c => { c.m.position.x += c.v * dt; if (c.m.position.x > BW / 2 + 2) c.m.position.x = -BW / 2 - 2; });
    gulls.forEach((gl, i) => { if (!gl.on) { gl.wait -= dt; if (gl.wait < 0) { gl.on = true; gl.t = 0; gl.y = lerp(-BH * 0.35, -BH * 0.05, Math.random()); gl.dir = Math.random() < 0.5 ? 1 : -1; } return; }
      gl.t += dt; const x = gl.dir * (-BW * 0.05 + gl.t * 0.8) + (gl.dir < 0 ? BW * 0.45 : 0); gl.s.visible = true; gl.s.position.set(x, 1.1 + Math.sin(gl.t * 2) * 0.05, gl.y + Math.sin(gl.t) * 0.2); gl.s.scale.y = 0.17 * (0.6 + 0.4 * Math.abs(Math.sin(gl.t * 7)));
      if (gl.t > 9) { gl.on = false; gl.s.visible = false; gl.wait = 6 + Math.random() * 10; } });
    if (HIGH) boardMat.uniforms.t.value = t;
    renderer.render(scene, camera);
    opts.onFrame && opts.onFrame(dt);
  }

  // ── 펼침·퐁퐁
  function setIntro(p) { rightPivot.rotation.z = Math.PI * (1 - p); }
  async function intro(skip) {
    const order = Object.keys(cards).sort((a, b) => cards[a].pivot.x - cards[b].pivot.x);
    const hide = v => { for (const k in cards) cards[k].g.visible = v; [ju.root, ha.root, carrot].forEach(o => o.visible = v && (o !== carrot || !opts.carrotFound)); clovers.forEach(c => c.g.visible = v); trail.visible = v; };
    if (skip) { setIntro(1); for (const k of order) cards[k].stand = 1; return; }
    hide(false); setIntro(0); const z1 = cam.z; cam.z = 0.0; cam.follow = false; cam.target.set(0, 0, 0);
    await new Promise(r => gsap.to({ p: 0 }, { p: 1, duration: 1.3, ease: 'power2.inOut', onUpdate() { setIntro(this.targets()[0].p); }, onComplete: r }));
    hide(true); ju.root.visible = ha.root.visible = false;
    for (const k of order) cards[k].stand = 0;
    order.forEach((k, i) => gsap.to(cards[k], { stand: 1, duration: 0.9, delay: i * 0.15, ease: 'elastic.out(1, 0.45)', onStart: () => opts.onPop && opts.onPop(i) }));
    clovers.forEach((c, i) => gsap.from(c.m.scale, { x: 0, y: 0, duration: 0.4, delay: 0.3 + i * 0.04, ease: 'back.out(3)' }));
    await new Promise(r => setTimeout(r, order.length * 150 + 600));
    ju.root.visible = ha.root.visible = true;
    gsap.from(ju.root.position, { y: 1.4, duration: 0.6, ease: 'bounce.out' }); gsap.from(ha.root.position, { y: 1.6, duration: 0.7, delay: 0.12, ease: 'bounce.out' });
    gsap.to(cam, { z: z1, duration: 1.4, ease: 'power2.inOut' }); cam.follow = true;
    await new Promise(r => setTimeout(r, 900));
  }

  const api = {
    kind: 'diorama', quality: Q, ground,
    start() { clock.getDelta(); frame(); },
    intro,
    pause(v) { paused = v; if (!v) clock.getDelta(); },
    addTrail, resetTrail,
    project(x, y, h = 0) { v3.copy(W(x, y, h)); v3.project(camera); const r = el.getBoundingClientRect(); return { x: (v3.x + 1) / 2 * r.width, y: (1 - v3.y) / 2 * r.height, vis: v3.z < 1 && Math.abs(v3.x) < 1.2 && Math.abs(v3.y) < 1.2 }; },
    cardTop(id) { const k = town.story[id] && town.story[id].illu; const c = k && cards[k]; if (!c) return 0.5; return c.h * (0.9 * cam.tilt / TILT) * c.stand * 0.85 + 0.15; },
    focus(x, y) { cam.follow = false; return new Promise(r => { gsap.to(cam.target, { x: (x - CX) * K, z: (y - CY) * K + 0.25, duration: 0.9, ease: 'power2.inOut' }); gsap.to(cam, { z: 0.6, duration: 0.9, ease: 'power2.inOut', onComplete: r }); }); },
    overview() { cam.follow = false; gsap.to(cam.target, { x: 0, z: 0, duration: 0.9, ease: 'power2.inOut' }); gsap.to(cam, { z: 0, duration: 0.9, ease: 'power2.inOut' }); },
    followOn(zv = 0.42) { cam.follow = true; gsap.to(cam, { z: zv, duration: 0.8 }); },
    sparkle(x, y, h = 0.2) { sparkle(W(x, y, h), 8, 1.2); },
    hamaWag() { gsap.fromTo(ha, { wag: 0 }, { wag: 0.12, duration: 0.09, yoyo: true, repeat: 7, ease: 'sine.inOut', onComplete: () => ha.wag = 0 }); },
    hamaEat(on) { if (!ha.eat) return; ha.eat.visible = on; ha.body.visible = !on; ha.legs.forEach(l => l.visible = !on); if (on) gsap.fromTo(ha.eat.scale, { y: 1 }, { y: 0.9, duration: 0.14, yoyo: true, repeat: 7 }); },
    hideCarrot() { gsap.to(carrot.scale, { x: 0, y: 0, duration: 0.6, ease: 'steps(3)', onComplete: () => carrot.visible = false }); },
    jump(who) { const c = who === 'hama' ? ha : ju; return gsap.timeline().to(c.root.position, { y: 0.35, duration: 0.22, ease: 'power2.out' }).to(c.root.position, { y: 0, duration: 0.3, ease: 'bounce.out' }); },
    screenToMap,
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); }); Object.values(texCache).forEach(x => x.dispose()); baseTex.dispose(); }
  };
  return api;
}
