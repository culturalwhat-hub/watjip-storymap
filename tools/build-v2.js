// 개발용 v2: 작업 폴더 원본(PSD 레이어·캐릭터 PNG·사진·영상) 우선으로 부품을 만든다.
// build-assets.html 의 도우미(img, cv, toCanvas, data, put, save, split, keepLargest, trim, bbox, dilate, log, OUT)를 사용.
import { readPSD } from './psd.js';
const RAW = '/__raw/';
const raw = p => RAW + encodeURI(p);
const ICON = '새 폴더/지도아이콘/';
const PNGD = '새 폴더/(png) 주왁이와 하마/';
const P = OUT + 'parts/';
const S = window.S;

// PSD 합성: 숨김·배경(레이어 0) 제외, 곱하기 레이어 반영. only=포함할 레이어 이름 목록
function composite(psd, only) {
  const c = cv(psd.width, psd.height), g = c.getContext('2d');
  for (const l of [...psd.layers].reverse()) {
    if (!l.canvas || l.hidden || l.name === '레이어 0') continue;
    if (only && !only.includes(l.name)) continue;
    g.globalCompositeOperation = l.blend === 'mul ' ? 'multiply' : 'source-over';
    g.globalAlpha = l.opacity / 255;
    g.drawImage(l.canvas, l.left, l.top);
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  // 곱하기 레이어가 투명 영역에 칠해진 경우 방지: 다른 레이어 알파로 제한하지 않음(원본 그대로)
  return c;
}
const layerCanvas = (psd, name) => { const l = psd.layers.find(x => x.name === name); const c = cv(psd.width, psd.height); if (l && l.canvas) c.getContext('2d').drawImage(l.canvas, l.left, l.top); return c; };
// 색 레이어에서 고른 마스크(+팽창)로 합성본을 잘라냄
function cutByMask(full, colorLayer, pick, grow = 4) {
  const d = data(colorLayer).data, w = full.width, h = full.height; let m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 20 && pick(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], i % w, (i / w) | 0)) m[i] = 1;
  m = dilate(m, w, h, grow);
  const o = cv(w, h), od = data(o), fd = data(full).data;
  for (let i = 0; i < w * h; i++) if (m[i]) for (let k = 0; k < 4; k++) od.data[i * 4 + k] = fd[i * 4 + k];
  put(o, od); o.mask = m; return o;
}
// 잘라낸 부품을 내용 영역만 남기고 위치 정보와 함께 저장
async function savePart(c, name, iw, ih) {
  const t = trim(c, 2); await save(t, P + name + '.webp', 'image/webp', 0.9);
  const b = t.box; return { src: name, x: b.x0 - 2, y: b.y0 - 2, w: t.width, h: t.height, iw, ih };
}

S.psd = async () => {
  const meta = {}, L = {};
  const load = async n => (L[n] = await readPSD(raw(ICON + n + '.psd')));
  const files = { crossroad: '2025_표선_대문없는집', munchugwan: '2025_표선_문추관 뱃머리', bultuk: '2025_표선_불턱', sogeum: '2025_표선_소금왓파도대비', beach: '2025_표선_표선백사장', halmang: '2025_표선_할망당', trumpet: '2025_화북_엔젤스트럼펫' };
  for (const k in files) {
    const psd = await load(files[k]);
    log(k + ' blends: ' + psd.layers.map(l => l.name + ':' + l.blend + (l.hidden ? '(숨김)' : '')).join(', '));
    const full = composite(psd);
    await save(full, P + k + '.webp', 'image/webp', 0.9);
    meta[k] = { iw: psd.width, ih: psd.height, box: (b => [b.x0, b.y0, b.x1, b.y1])(bbox(full)) };
  }
  // 할망당 잎: 색 레이어(8)의 초록 + 그 둘레 선
  { const psd = L[files.halmang], full = composite(psd), col = layerCanvas(psd, '레이어 8');
    const leaves = cutByMask(full, col, (r, g, b) => g > r + 18 && g > b + 8, 3);
    await save(leaves, P + 'halmang-leaves.webp');
    const base = full, bd = data(base), cd = data(col).data;
    for (let i = 0; i < leaves.mask.length; i++) if (leaves.mask[i] && bd.data[i * 4 + 3] > 0 && cd[i * 4 + 3] > 20) { bd.data[i * 4] = 52; bd.data[i * 4 + 1] = 118; bd.data[i * 4 + 2] = 60; }
    put(base, bd); await save(base, P + 'halmang-base.webp'); }
  // 불턱 불꽃: 불 레이어(9·4) 중 빨강·주황(장작 갈색 제외)
  { const psd = L[files.bultuk], fireAll = composite(psd, ['레이어 4', '레이어 9']), col = layerCanvas(psd, '레이어 9');
    const flame = cutByMask(fireAll, col, (r, g, b) => r > 150 && (r - g > 40 || g > 150) && !(r < 160 && g < 110), 3);
    meta.fire = await savePart(flame, 'bultuk-fire', psd.width, psd.height); }
  // 엔젤트럼펫: 주왁이(7·8·11) / 하마(6·10·12) / 분홍·노랑 꽃
  { const psd = L[files.trumpet];
    const ju = composite(psd, ['레이어 7', '레이어 8', '레이어 11']);
    const pink = cutByMask(composite(psd), layerCanvas(psd, '레이어 8'), (r, g, b) => r > 200 && b > 140 && r - g > 40, 4);
    const yel = cutByMask(composite(psd), layerCanvas(psd, '레이어 10'), (r, g, b) => r > 200 && g > 180 && b < 170, 4);
    meta.flowerPink = await savePart(keepLargest(pink, 0.3), 'trumpet-flower-pink', psd.width, psd.height);
    meta.flowerYellow = await savePart(keepLargest(yel, 0.3), 'trumpet-flower-yellow', psd.width, psd.height);
    window.JUWAKI = ju; }
  // 백사장: 색 레이어(11)의 파랑 바다 띠, 흰 구름
  { const psd = L[files.beach], full = composite(psd), col = layerCanvas(psd, '레이어 11');
    const sea = cutByMask(full, col, (r, g, b, x, y) => b > 170 && b - r > 50 && y < 420, 2);
    meta.sea = await savePart(sea, 'beach-sea', psd.width, psd.height);
    const cloud = cutByMask(full, col, (r, g, b, x, y) => r > 235 && g > 235 && b > 235 && y < 330, 3);
    meta.clouds = await savePart(cloud, 'beach-clouds', psd.width, psd.height); }
  window.PSDMETA = meta;
  return JSON.stringify(meta);
};

// 다리 나누기: 아래 legFrac 를 splitX 기준 좌·우 조각으로
async function splitLegs(name, c, legFrac, splitFrac, ov = 6) {
  const W = c.width, H = c.height, ly = Math.round(H * (1 - legFrac)), sx = Math.round(W * splitFrac);
  const body = cv(W, ly + ov); body.getContext('2d').drawImage(c, 0, 0);
  const l = cv(sx, H - ly), r = cv(W - sx, H - ly);
  l.getContext('2d').drawImage(c, 0, ly, sx, H - ly, 0, 0, sx, H - ly);
  r.getContext('2d').drawImage(c, sx, ly, W - sx, H - ly, 0, 0, W - sx, H - ly);
  await save(c, P + name + '.webp', 'image/webp', 0.9);
  await save(body, P + name + '-body.webp', 'image/webp', 0.9);
  await save(l, P + name + '-leg-l.webp', 'image/webp', 0.9);
  await save(r, P + name + '-leg-r.webp', 'image/webp', 0.9);
  return { w: W, h: H, legY: ly, splitX: sx, bodyH: ly + ov };
}
const shrink = (c, maxW) => { const s = Math.min(1, maxW / c.width); return toCanvas(c, 0, 0, c.width, c.height, c.width * s, c.height * s); };

S.chars2 = async (juLeg = 0.122, juSplit = 0.77, hamaLeg = 0.33, hamaSplit = 0.5) => {
  const meta = {};
  // 주왁이: 엔젤트럼펫 PSD 의 주왁이 레이어만 (꽃을 든 전신)
  if (!window.JUWAKI) await S.psd();
  const ju = shrink(trim(keepLargest(toCanvas(window.JUWAKI), 0.05), 2), 300);
  meta.juwaki = await splitLegs('juwaki', ju, juLeg, juSplit);
  // 하마: (모음)-05 전신. 입에 문 당근을 지운 사본은 걷기용, 원본은 당근 먹기용
  const m05 = await img(raw(PNGD + '(모음) 주왁이와 하마-05.png'));
  const eat = trim(keepLargest(toCanvas(m05), 0.5), 2);
  await save(shrink(eat, 420), P + 'hama-eat.webp', 'image/webp', 0.9);
  const walk = toCanvas(m05), g = walk.getContext('2d');
  // 당근 지우기 (원본 2363px 좌표): 턱 아래 당근 영역을 비우고 입 속 흰 부분은 몸 색으로
  const wd = data(walk), p = wd.data, W = walk.width;
  for (let y = 930; y < 1300; y++) for (let x = 370; x < 730; x++) {
    const i = (y * W + x) * 4;
    if (y >= 1003 && !(x > 700 && y < 1070 && p[i + 2] > p[i])) p[i + 3] = 0; // 스카프(파랑)는 남김
    else if (y < 1003 && p[i] > 200 && p[i + 1] > 200 && p[i + 2] > 200) { p[i] = 236; p[i + 1] = 99; p[i + 2] = 4; }
  }
  put(walk, wd);
  g.strokeStyle = '#111'; g.lineWidth = 15; g.lineCap = 'round';
  g.beginPath(); g.moveTo(520, 990); g.quadraticCurveTo(620, 1012, 725, 1000); g.stroke();
  const hw = shrink(trim(keepLargest(walk, 0.5), 2), 420);
  meta.hama = await splitLegs('hama', hw, hamaLeg, hamaSplit);
  // 바닥의 작은 당근(숨은 그림)
  const carrots = toCanvas(m05); const cd = data(carrots);
  for (let y = 0; y < m05.height; y++) for (let x = 0; x < m05.width; x++) if (!(x < 600 && y > 1350)) cd.data[(y * m05.width + x) * 4 + 3] = 0;
  put(carrots, cd);
  await save(shrink(trim(carrots, 2), 160), P + 'carrot.webp', 'image/webp', 0.9);
  return JSON.stringify(meta);
};

S.stickers = async () => {
  const one = async (file, out, maxW, crop) => {
    const a = await img(raw(PNGD + file));
    let c = crop ? toCanvas(a, ...crop) : toCanvas(a);
    c = shrink(trim(c, 2), maxW); return save(c, P + out, 'image/webp', 0.9);
  };
  await one('(모음) 주왁이와 하마-19.png', 'wave.webp', 700);        // 표지: 손 흔드는 두 캐릭터
  await one('(모음) 주왁이와 하마-09.png', 'thumbs.webp', 500);      // 채집 알림: 엄지척
  await one('(모음) 주왁이와 하마-10.png', 'face-juwaki.webp', 240, [0, 0, 1180, 2363]);
  await one('(모음) 주왁이와 하마-10.png', 'face-hama.webp', 240, [1180, 0, 1183, 2363]);
  await one('(모음) 주왁이와 하마-08.png', 'hug.webp', 600);          // 전부 채집 후 함께
  await one('(png) 동네탐험 스티커-05.png', 'icon-thumb.webp', 160);
  await one('(png) 동네탐험 스티커-14.png', 'icon-sparkle.webp', 96);
  await one('(png) 동네탐험 스티커-02.png', 'icon-clover.webp', 120);
  await one('(png) 동네탐험 스티커-06.png', 'icon-flag.webp', 160);
  await one('(png) 동네탐험 스티커-12.png', 'icon-bulb.webp', 120);
  return 'ok';
};

S.photos2 = async () => {
  const O = '동네탐구 표선/오일장 표선사거리/', M = '매력발견 표선/';
  const list = [
    [O + '(수정)표선사거리.jpg', 'crossroad.webp'],
    [O + '(수정)KakaoTalk_20251022_124836206.jpg', 'beach.webp'],
    [M + '7-표선해수욕장.jpg', 'beach-memory.webp'],
    [O + '(수정)문추관뱃머리.jpg', 'munchugwan.webp'],
    [O + '(수정)당캐 세명주할망당.jpg', 'halmang.webp'],
    [M + '9-미경 당케포구.jpg', 'dangke.webp'],
    [O + 'KakaoTalk_20251022_123609550_04.jpg', 'bultuk.webp'],
    [M + '1-빈둥이 (1).jpg', 'plants.webp']
  ];
  for (const [src, out] of list) await S.photo(raw(src), out, 1600, [0, 0, 1, 1], 0.8);
  return 'ok';
};

// 영상: 720p 이하·30초 이내면 그대로 복사, 넘으면 브라우저에서 720p 로 다시 녹화(mp4 지원 시 mp4)
S.video = async (src, out) => {
  const v = document.createElement('video'); v.src = raw(src); v.muted = true; v.playsInline = true;
  await new Promise(r => v.onloadedmetadata = r);
  const short = Math.min(v.videoWidth, v.videoHeight), dur = Math.min(30, v.duration);
  if (short <= 720 && v.duration <= 30) {
    const b = await (await fetch(raw(src))).blob();
    await fetch('/__save?path=' + encodeURIComponent(OUT + 'video/' + out), { method: 'POST', body: b });
    return log(`${out} 복사 ${v.videoWidth}x${v.videoHeight} ${v.duration.toFixed(1)}s ${(b.size / 1024).toFixed(0)}KB`);
  }
  const s = 720 / short, c = cv(Math.round(v.videoWidth * s / 2) * 2, Math.round(v.videoHeight * s / 2) * 2), g = c.getContext('2d');
  const type = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9'].find(t => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 2_500_000 }); const chunks = [];
  rec.ondataavailable = e => chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  await v.play(); rec.start();
  await new Promise(r => { const draw = () => { g.drawImage(v, 0, 0, c.width, c.height); if (v.currentTime >= dur || v.ended) r(); else requestAnimationFrame(draw); }; draw(); });
  rec.stop(); v.pause(); await done;
  const b = new Blob(chunks, { type }); const name = type.startsWith('video/mp4') ? out : out.replace('.mp4', '.webm');
  await fetch('/__save?path=' + encodeURIComponent(OUT + 'video/' + name), { method: 'POST', body: b });
  return log(`${name} 변환 ${c.width}x${c.height} ${dur.toFixed(1)}s ${type} ${(b.size / 1024).toFixed(0)}KB`);
};
S.videos = async () => {
  const O = '동네탐구 표선/오일장 표선사거리/';
  await S.video(O + '표선해수욕장 모래사장.mp4', 'beach.mp4');
  await S.video(O + '해녀불턱.mp4', 'bultuk.mp4');
  await S.video(O + '당캐 세명주할망당.mp4', 'halmang.mp4');
  await S.video(O + '문추관뱃머리.mp4', 'munchugwan.mp4');
  return 'ok';
};
// 지도 클로버 아이콘: 폴더에 단독 원본이 없어 PDF 2쪽 이미지(p2_1)를 사용
S.clover = async () => save(toCanvas(await img(SRC + 'p2_1.png')), P + 'clover.webp', 'image/webp', 0.9);
// 순서: S.map()(지도 바탕·마스크, v1) → S.psd() → S.chars2() → S.stickers() → S.clover() → S.photos2() → S.videos()
log('v2 ready');
