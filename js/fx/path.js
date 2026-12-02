// 길 그래프·걷기·따라오기 (렌더러와 무관한 계산만). 좌표는 지도 px.
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class Graph {
  constructor(ways, join = 6) {
    this.p = []; this.adj = [];
    const idx = pt => {
      for (let i = 0; i < this.p.length; i++) if (d2(this.p[i], pt) <= join) return i;
      this.p.push(pt); this.adj.push([]); return this.p.length - 1;
    };
    for (const w of ways) {
      let prev = -1;
      for (const pt of w) {
        const i = idx(pt);
        if (prev >= 0 && prev !== i) { const L = d2(this.p[prev], this.p[i]); this.adj[prev].push([i, L]); this.adj[i].push([prev, L]); }
        prev = i;
      }
    }
  }
  nearest(pt) { let b = 0, bd = 1e9; this.p.forEach((q, i) => { const d = d2(q, pt); if (d < bd) { bd = d; b = i; } }); return b; }
  // 점 → 점 경로 (가장 가까운 꼭짓점끼리 최단 경로 + 양 끝 직선)
  route(from, to) {
    const s = this.nearest(from), t = this.nearest(to), n = this.p.length;
    const dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
    dist[s] = 0;
    for (;;) {
      let u = -1, ud = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
      if (u < 0 || u === t) break;
      done[u] = true;
      for (const [v, L] of this.adj[u]) if (dist[u] + L < dist[v]) { dist[v] = dist[u] + L; prev[v] = u; }
    }
    const chain = []; for (let v = t; v >= 0; v = prev[v]) { chain.unshift(this.p[v]); if (v === s) break; }
    const pts = [from, ...chain, to];
    // 너무 가까운 점 정리
    const out = [pts[0]];
    for (const q of pts.slice(1)) if (d2(out[out.length - 1], q) > 0.5) out.push(q);
    return out;
  }
}

export const polyLength = pts => pts.reduce((s, p, i) => i ? s + d2(pts[i - 1], p) : 0, 0);
export function pointAt(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const L = d2(pts[i - 1], pts[i]);
    if (s <= L || i === pts.length - 1) { const t = L ? Math.min(1, s / L) : 1; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]; }
    s -= L;
  }
  const p = pts[pts.length - 1]; return [p[0], p[1], 0, 0];
}

// 걷는 사람(주왁이). update(dt) 마다 pos·facing·moving·phase 갱신
export class Walker {
  constructor(pos) { this.pos = [...pos]; this.facing = -1; this.moving = false; this.phase = 0; this.path = null; this.s = 0; this.speed = 150; this.idle = 0; this.trail = [[...pos]]; }
  go(pts, speed) {
    this.path = pts; this.s = 0; this.len = polyLength(pts);
    // 먼 길은 빨리 (최대 약 6초)
    this.speed = speed || Math.max(150, this.len / 6);
    this.moving = this.len > 1;
    return new Promise(r => { this.done = r; if (!this.moving) this.finish(); });
  }
  finish() { if (this.path) { const e = this.path[this.path.length - 1]; this.pos = [e[0], e[1]]; } this.path = null; this.moving = false; const d = this.done; this.done = null; d && d(); }
  skip() { if (this.path) { const e = this.path[this.path.length - 1]; this.trail.push(...this.path.slice(1)); this.pos = [e[0], e[1]]; this.finish(); } }
  update(dt) {
    if (!this.moving) { this.idle += dt; this.phase *= 0.85; return; }
    this.idle = 0; this.s += this.speed * dt;
    const [x, y, dx] = pointAt(this.path, this.s);
    if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1;
    this.pos = [x, y]; this.phase += dt * 9;
    const last = this.trail[this.trail.length - 1];
    if (d2(last, this.pos) > 4) this.trail.push([x, y]);
    if (this.s >= this.len) this.finish();
  }
}

// 하마: 주왁이 발자취를 몇 걸음 뒤에서, 멈추면 옆으로
export class Follower {
  constructor(pos) { this.pos = [pos[0] + 22, pos[1] + 4]; this.facing = -1; this.moving = false; this.phase = 0; this.hist = [[...pos]]; this.idle = 0; this.busy = false; }
  update(dt, lead, gap = 46) {
    if (this.busy) return;
    const h = this.hist; const last = h[h.length - 1];
    if (d2(last, lead.pos) > 2) h.push([...lead.pos]);
    if (h.length > 400) h.splice(0, h.length - 400);
    let target;
    if (lead.moving) {
      // 발자취를 거꾸로 따라가 gap 만큼 뒤 지점
      let acc = 0, i = h.length - 1; target = h[0];
      while (i > 0) { const L = d2(h[i], h[i - 1]); if (acc + L >= gap) { const t = (gap - acc) / L; target = [h[i][0] + (h[i - 1][0] - h[i][0]) * t, h[i][1] + (h[i - 1][1] - h[i][1]) * t]; break; } acc += L; i--; }
    } else target = [lead.pos[0] - lead.facing * 24, lead.pos[1] + 5];
    const dx = target[0] - this.pos[0], dy = target[1] - this.pos[1], dist = Math.hypot(dx, dy);
    const sp = Math.max(lead.speed || 150, 120) * (lead.moving ? 1.05 : 0.9);
    if (dist > 1.5) {
      const st = Math.min(dist, sp * dt * (dist > 60 ? 1.6 : 1));
      this.pos[0] += dx / dist * st; this.pos[1] += dy / dist * st;
      if (Math.abs(dx) > 0.6) this.facing = dx > 0 ? 1 : -1;
      this.moving = true; this.phase += dt * 10; this.idle = 0;
    } else {
      this.moving = false; this.phase *= 0.85; this.idle += dt;
      if (!lead.moving && this.idle > 0.3) this.facing = lead.facing;
    }
  }
}
export { d2 };
