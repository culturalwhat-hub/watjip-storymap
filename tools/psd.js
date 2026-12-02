// 개발용 최소 PSD 읽기 (8비트 RGB, 레이어·그룹 이름·RLE). 결과: { width, height, layers:[{name, path, top,left,w,h, canvas, hidden, opacity}] }
export async function readPSD(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const dv = new DataView(buf); let o = 0;
  const u8 = () => dv.getUint8(o++), u16 = () => { const v = dv.getUint16(o); o += 2; return v; },
    i16 = () => { const v = dv.getInt16(o); o += 2; return v; }, u32 = () => { const v = dv.getUint32(o); o += 4; return v; },
    i32 = () => { const v = dv.getInt32(o); o += 4; return v; }, str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8()); return s; };
  if (str(4) !== '8BPS') throw new Error('not psd');
  const ver = u16(); o += 6; const chN = u16(), height = u32(), width = u32(), depth = u16(), mode = u16();
  if (ver !== 1 || depth !== 8) throw new Error('지원 안 함 ver ' + ver + ' depth ' + depth);
  { const n = u32(); o += n; } // color mode data
  { const n = u32(); o += n; } // image resources
  const lmLen = u32(), lmEnd = o + lmLen;
  const liLen = u32(), liEnd = o + liLen;
  let count = i16(); count = Math.abs(count);
  const recs = [];
  for (let i = 0; i < count; i++) {
    const r = { top: i32(), left: i32(), bottom: i32(), right: i32() };
    const nc = u16(); r.ch = [];
    for (let c = 0; c < nc; c++) r.ch.push({ id: i16(), len: u32() });
    str(4); r.blend = str(4); r.opacity = u8(); r.clip = u8(); r.flags = u8(); u8();
    const exLen = u32(), exEnd = o + exLen;
    { const n = u32(); o += n; } // mask
    { const n = u32(); o += n; } // blending ranges
    const nl = u8(); r.name = new TextDecoder('latin1').decode(new Uint8Array(buf, o, nl)); o += nl; o += (4 - ((nl + 1) % 4)) % 4;
    while (o + 12 <= exEnd) {
      const sig = str(4), key = str(4), len = u32(), st = o;
      if (key === 'luni') { const n = u32(); let s = ''; for (let k = 0; k < n; k++) s += String.fromCharCode(u16()); r.name = s; }
      if (key === 'lsct' || key === 'lsdk') r.section = u32();
      o = st + len + (len % 2 && sig === '8BIM' ? 0 : 0);
    }
    o = exEnd; recs.push(r);
  }
  // 채널 이미지
  for (const r of recs) {
    const w = r.right - r.left, h = r.bottom - r.top; r.w = w; r.h = h;
    const px = w > 0 && h > 0 ? new Uint8ClampedArray(w * h * 4).fill(255) : null;
    for (const c of r.ch) {
      const end = o + c.len; const comp = u16();
      if (px && c.id >= -1 && c.id <= 2) {
        const off = c.id === -1 ? 3 : c.id; const out = new Uint8Array(w * h);
        if (comp === 0) out.set(new Uint8Array(buf, o, w * h));
        else if (comp === 1) {
          const lens = []; for (let y = 0; y < h; y++) lens.push(u16());
          let k = 0;
          for (let y = 0; y < h; y++) {
            const le = o + lens[y]; let x = 0;
            while (o < le) { let n = dv.getInt8(o++); if (n >= 0) { for (let j = 0; j <= n; j++) out[k + x++] = u8(); } else if (n !== -128) { const v = u8(); for (let j = 0; j < 1 - n; j++) out[k + x++] = v; } }
            k += w;
          }
        }
        for (let p = 0; p < w * h; p++) px[p * 4 + off] = out[p];
      }
      o = end;
    }
    if (px) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); r.canvas = cv; }
    r.hidden = !!(r.flags & 2);
  }
  // 그룹 경로 (레코드는 아래→위 순서, 그룹 끝 표시가 먼저 나옴)
  const stack = [], layers = [];
  for (let i = recs.length - 1; i >= 0; i--) {
    const r = recs[i];
    if (r.section === 1 || r.section === 2) { stack.push(r.name); continue; }
    if (r.section === 3) { stack.pop(); continue; }
    layers.push({ name: r.name, path: [...stack, r.name].join('/'), top: r.top, left: r.left, w: r.w, h: r.h, canvas: r.canvas, hidden: r.hidden, opacity: r.opacity, blend: r.blend });
  }
  return { width, height, mode, layers }; // layers: 위→아래 순서
}
