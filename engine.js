/* どっかん迷路バトル：ルール・ステージ・CPUの思考（画面には触らない） */
(function (E) {
'use strict';
const W = 11, H = 13, N = W * H;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // 0上 1右 2下 3左
const FUSE = 2.4, FLAME = 0.5;                // 爆弾が爆発するまで / 炎が残る秒数
const HURRY = 40;                             // 残りこの秒数から空から爆弾が降る
const MAX = { bombs: 6, range: 8, speed: 5 };
const EMPTY = 0, PILLAR = 1, SOFT = 2, HARD = 3;
const X = c => c % W, Y = c => (c / W) | 0, C = (x, y) => y * W + x;

/* ---------- ステージ ---------- */
/* ステージはすべて盤の中心で点対称。どちらの側でも条件が同じになる */
const lat = (x, y) => x % 2 === 1 && y % 2 === 1;
const ax = x => Math.abs(x - 5), ay = y => Math.abs(y - 6);
const none = () => '.';
const STAGES = [
  { name: 'はじまりの草原', note: 'しかけなし。まずはここから', pill: lat, floor: none, soft: .62 },
  { name: 'なぎさの砂浜', note: '柱が少なく、爆風がよく通る', pill: (x, y) => lat(x, y) && !(ax(x) === 2 && ay(y) <= 3), floor: none, soft: .6 },
  { name: 'こおりの湖', note: '氷の上では、手をはなすとすべる', pill: lat, floor: (x, y) => ax(x) <= 3 && ay(y) <= 3 ? 'i' : '.', soft: .7 },
  { name: 'おかしの国', note: 'ワープの穴が2つつながっている', pill: lat, floor: (x, y) => (x === 2 && y === 4) || (x === 8 && y === 8) ? 'w' : '.', soft: .6 },
  { name: 'からくり工場', note: 'ベルトコンベアに流される', pill: lat, floor: (x, y) => y === 4 ? '>' : y === 8 ? '<' : '.', soft: .68 },
  { name: 'おばけ屋敷', note: 'まっくら。自分のまわりしか見えない', pill: (x, y) => lat(x, y) || (y === 6 && ax(x) === 2), floor: none, soft: .58, dark: true },
  { name: 'さばくの遺跡', note: '流砂に入ると足がおそくなる', pill: lat, floor: (x, y) => Math.max(ax(x), ay(y) - 1) === 3 ? 's' : '.', soft: .6 },
  { name: 'ふんか火山', note: '火山弾が降る。影が出たらにげろ', pill: (x, y) => lat(x, y) && !(x === 5 && ay(y) === 1), floor: none, soft: .58, erupt: 3.2 },
  { name: '星くず宇宙', note: '画面の端から反対側へ通りぬける', pill: lat, floor: none, soft: .55, wrap: true, spawn: [[2, 10], [8, 2]] },
  { name: '大魔王の城', note: 'かたい壁・ワープ・火の玉の全部入り', pill: lat, floor: (x, y) => (x === 2 && y === 2) || (x === 8 && y === 10) ? 'w' : '.', soft: .62, erupt: 4.2, hard: .3 }
];
const LEVELS = ['', 'とてもよわい', 'よわい', 'ふつう', 'つよい', 'さいきょう'];

function rnd(G) { // 種つき乱数
  let t = G.seed = (G.seed + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function create(o) {
  const st = STAGES[o.stage];
  const G = { stage: o.stage, seed: o.seed | 0, startSeed: o.seed | 0, wrap: !!st.wrap, grid: new Uint8Array(N), floor: [], hidden: new Array(N).fill(''),
    items: {}, bombs: [], flames: [], hz: [], time: o.time || 180, count: 3, over: false, winner: -1, ev: [], erupt: 4, warp: [], p: [], id: 1 };
  const sp = (st.spawn || [[0, 12], [10, 0]]).map(a => C(a[0], a[1]));
  for (let c = 0; c < N; c++) {
    if (st.pill(X(c), Y(c))) G.grid[c] = PILLAR;
    G.floor[c] = st.floor(X(c), Y(c));
    if (G.floor[c] === 'w') G.warp.push(c);
  }
  const keep = new Set(sp);
  for (const s of sp) for (let d = 0; d < 4; d++) { const n = nb(G, s, d, true); if (n >= 0) keep.add(n); }
  // 半分だけ作って点対称に写す
  const cells = [];
  for (let c = 0; c <= (N - 1) / 2; c++) if (!G.grid[c] && G.floor[c] === '.' && !keep.has(c)) cells.push(c);
  const soft = [];
  for (const c of cells) if (rnd(G) < st.soft) {
    const k = st.hard && rnd(G) < st.hard ? HARD : SOFT;
    G.grid[c] = G.grid[N - 1 - c] = k; soft.push(c);
  }
  // アイテムを隠す（片側ぶん。反対側にも同じものが入る）
  const bag = ['f', 'f', 'f', 'b', 'b', 'b', 's', 's', 'h', rnd(G) < .5 ? 'F' : 'f'];
  for (let i = soft.length - 1; i > 0; i--) { const j = (rnd(G) * (i + 1)) | 0; [soft[i], soft[j]] = [soft[j], soft[i]]; }
  soft.slice(0, bag.length).forEach((c, i) => { G.hidden[c] = G.hidden[N - 1 - c] = bag[i]; });
  for (let i = 0; i < 2; i++) G.p.push({ i, sp: sp[i], c: sp[i], d: -1, pr: 0, last: -1, face: i ? 2 : 0, lives: o.lives || 3, bombs: 1, range: 2, speed: 0,
    shield: 0, inv: 0, dead: 0, ep: 0, walk: 0, mul: 1, remote: false });
  return G;
}

/* ---------- 盤の基本 ---------- */
function nb(G, c, d, noWrap) {
  let x = X(c) + DX[d], y = Y(c) + DY[d];
  if (G.wrap && !noWrap) { x = (x + W) % W; y = (y + H) % H; }
  return x < 0 || y < 0 || x >= W || y >= H ? -1 : C(x, y);
}
const bombAt = (G, c) => G.bombs.find(b => b.c === c);
const open = (G, c) => c >= 0 && G.grid[c] === EMPTY && !bombAt(G, c);
const near = (G, p) => p.d >= 0 && p.pr >= .5 ? nb(G, p.c, p.d) : p.c; // いま立っているマス
const out = (G, p) => G.bombs.reduce((n, b) => n + (b.o === p.i ? 1 : 0), 0);
const partner = (G, c) => G.warp[0] === c ? G.warp[1] : G.warp[0];
function pos(p) { return p.d < 0 ? [X(p.c), Y(p.c)] : [X(p.c) + DX[p.d] * p.pr, Y(p.c) + DY[p.d] * p.pr]; }
const vel = p => (3.5 + p.speed * .45) * p.mul;
function mod(f, d) { // 床による速さの変化
  if (f === 's') return .55;
  if (f === '>') return d === 1 ? 1.45 : d === 3 ? .6 : 1;
  if (f === '<') return d === 3 ? 1.45 : d === 1 ? .6 : 1;
  return 1;
}

/* 移動：マスからマスへ進む。dir=行きたい向き alt=ふさがっていた時の向き */
function move(G, p, dir, alt, dt) {
  if (p.dead > 0) return;
  let left = vel(p) * dt * mod(G.floor[near(G, p)], p.d >= 0 ? p.d : dir);
  for (let guard = 0; guard < 4; guard++) {
    if (p.d >= 0) {
      if (dir >= 0 && dir === (p.d + 2) % 4 && open(G, p.c)) { // 途中で引き返す
        p.c = nb(G, p.c, p.d); p.d = dir; p.pr = 1 - p.pr;
      }
      p.face = p.d; p.walk += left;
      if (p.pr + left < 1) { p.pr += left; return; }
      left -= 1 - p.pr; p.c = nb(G, p.c, p.d); p.last = p.d; p.d = -1; p.pr = 0;
      if (G.floor[p.c] === 'w') { p.c = partner(G, p.c); G.ev.push(['warp', p.c, p.i]); }
      if (p.ai) return; // CPUはマスごとに考え直す
    }
    let go = -1; const f = G.floor[p.c];
    if (dir >= 0) { p.face = dir; if (open(G, nb(G, p.c, dir))) go = dir; else if (alt >= 0 && open(G, nb(G, p.c, alt))) go = alt; }
    else if (f === 'i' && p.last >= 0) go = p.last;
    else if (f === '>') go = 1; else if (f === '<') go = 3;
    if (go < 0 || !open(G, nb(G, p.c, go))) { p.last = -1; return; }
    p.d = go; p.pr = 0;
  }
}

function place(G, p, at) {
  if (G.over || G.count > 0 || p.dead > 0) return false;
  const c = at === undefined ? near(G, p) : at;
  if (c < 0 || G.grid[c] || G.floor[c] === 'w' || bombAt(G, c) || out(G, p) >= p.bombs) return false;
  G.bombs.push({ c, t: FUSE, r: p.range, o: p.i, id: G.id++ });
  G.ev.push(['put', c, p.i]);
  return true;
}

/* 爆風が届くマス。cb(cell, dir, last) */
function blast(G, c, r, cb) {
  cb(c, -1, false);
  for (let d = 0; d < 4; d++) {
    let n = c;
    for (let k = 1; k <= r; k++) {
      n = nb(G, n, d);
      if (n < 0 || n === c || G.grid[n] === PILLAR) break;
      const stop = G.grid[n] !== EMPTY || !!bombAt(G, n);
      cb(n, d, k === r || stop);
      if (stop) break;
    }
  }
}
function flame(G, c, mask) {
  const f = G.flames.find(f => f.c === c);
  if (f) { f.t = FLAME; f.m |= mask; } else G.flames.push({ c, t: FLAME, m: mask });
}
function explode(G, first) {
  const q = [first], hit = new Set();
  first.t = -1;
  for (let i = 0; i < q.length; i++) {
    const b = q[i];
    blast(G, b.c, b.r, (c, d, last) => {
      if (G.grid[c]) { hit.add(c); return; }
      const o = c !== b.c && bombAt(G, c);
      if (o && !q.includes(o)) q.push(o);
      if (G.items[c]) { delete G.items[c]; G.ev.push(['burn', c]); }
      flame(G, c, d < 0 ? 15 : last ? 1 << ((d + 2) % 4) : (1 << d) | (1 << ((d + 2) % 4)));
    });
  }
  G.bombs = G.bombs.filter(b => !q.includes(b));
  for (const c of hit) {
    if (G.grid[c] === HARD) { G.grid[c] = SOFT; G.ev.push(['crack', c]); continue; }
    G.grid[c] = EMPTY; G.ev.push(['wall', c]);
    if (G.hidden[c]) { G.items[c] = G.hidden[c]; G.hidden[c] = ''; }
  }
  G.ev.push(['boom', first.c, q.length]);
}

function take(G, p, k) {
  if (k === 'f') p.range = Math.min(MAX.range, p.range + 1);
  if (k === 'F') p.range = MAX.range;
  if (k === 'b') p.bombs = Math.min(MAX.bombs, p.bombs + 1);
  if (k === 's') p.speed = Math.min(MAX.speed, p.speed + 1);
  if (k === 'h') p.shield = 1;
}

/* 1コマ進める。inp=[{dir,alt,bomb},{...}] */
function step(G, dt, inp) {
  if (G.over) return;
  if (G.count > 0) { G.count -= dt; if (G.count <= 0) G.ev.push(['go']); return; }
  G.time -= dt;
  for (const p of G.p) {
    if (p.inv > 0) p.inv -= dt;
    if (p.dead > 0) {
      p.dead -= dt;
      if (p.dead <= 0 && p.lives > 0) { p.dead = 0; p.c = p.sp; p.d = -1; p.pr = 0; p.last = -1; p.inv = 2.5; p.ep++; G.ev.push(['back', p.c, p.i]); }
      continue;
    }
    const n = inp[p.i];
    if (!p.remote && n) { move(G, p, n.dir, n.alt === undefined ? -1 : n.alt, dt); if (n.bomb) place(G, p); }
  }
  for (const b of G.bombs) b.t -= dt;
  for (let b; (b = G.bombs.find(b => b.t <= 0));) explode(G, b);
  for (const f of G.flames) f.t -= dt;
  G.flames = G.flames.filter(f => f.t > 0);
  // 空から降る火の玉
  const st = STAGES[G.stage], every = G.time < HURRY ? Math.max(.35, G.time / 40) : st.erupt;
  if (every) {
    G.erupt -= dt;
    if (G.erupt <= 0) {
      G.erupt = every * (.7 + rnd(G) * .6);
      const free = []; for (let c = 0; c < N; c++) if (!G.grid[c] && !G.hz.some(h => h.c === c)) free.push(c);
      if (free.length) G.hz.push({ c: free[(rnd(G) * free.length) | 0], t: 1.6 });
    }
  }
  for (const h of G.hz) if ((h.t -= dt) <= 0) {
    flame(G, h.c, 0); delete G.items[h.c]; G.ev.push(['rock', h.c]);
    const b = bombAt(G, h.c); if (b) explode(G, b);
  }
  G.hz = G.hz.filter(h => h.t > 0);
  for (const p of G.p) {
    if (p.dead > 0 || p.lives <= 0) continue;
    const c = near(G, p);
    if (G.items[c]) { take(G, p, G.items[c]); G.ev.push(['item', c, p.i, G.items[c]]); delete G.items[c]; }
    if (p.inv <= 0 && G.flames.some(f => f.c === c)) {
      if (p.shield) { p.shield = 0; p.inv = 1.5; G.ev.push(['shield', c, p.i]); }
      else {
        p.lives--; p.dead = 1.3; G.ev.push(['die', c, p.i]);
        p.bombs = Math.max(1, p.bombs - 1); p.range = Math.max(2, p.range - 1); p.speed = Math.max(0, p.speed - 1);
      }
    }
  }
  const [a, b] = G.p;
  if ((a.lives <= 0 && a.dead <= .1) || (b.lives <= 0 && b.dead <= .1) || G.time <= 0) {
    G.over = true; G.time = Math.max(0, G.time);
    G.winner = a.lives === b.lives ? -1 : a.lives > b.lives ? 0 : 1;
    G.ev.push(['end', G.winner]);
  }
}

/* ---------- CPU ---------- */
/* see:爆弾に気づくまでの秒 miss:見落とす確率 slow:足の速さ margin:安全の見積もり
   aggr:攻めっ気 think:立ち止まる間隔 lazy:ぼんやりする確率 trap:追いつめる手を読む */
const AI = [null,
  { see: 1.1, miss: .26, own: .05, slow: .68, margin: .02, aggr: .3, think: .5, lazy: .42, trap: 0 },
  { see: .7, miss: .13, own: .02, slow: .8, margin: .05, aggr: .8, think: .3, lazy: .22, trap: 0 },
  { see: .4, miss: .05, own: 0, slow: .9, margin: .08, aggr: 1.6, think: .18, lazy: .08, trap: 0 },
  { see: .2, miss: .012, own: 0, slow: 1, margin: .12, aggr: 2.6, think: .1, lazy: .02, trap: .5 },
  { see: 0, miss: 0, own: 0, slow: 1, margin: .16, aggr: 4, think: .05, lazy: 0, trap: 1 }
];
function newBrain(level) { return { L: AI[level], dir: -1, wait: 0, goal: -1, seen: {} }; }

/* マスごとの「いつ炎が来て、いつ消えるか」 */
function danger(G, list) {
  const s = new Float32Array(N).fill(Infinity), e = new Float32Array(N);
  const t = list.map(b => Math.max(0, b.t)), reach = list.map(b => { const r = []; blast(G, b.c, b.r, c => r.push(c)); return r; });
  for (let ch = true; ch;) {
    ch = false;
    for (let i = 0; i < list.length; i++) for (let j = 0; j < list.length; j++)
      if (t[j] > t[i] && reach[i].includes(list[j].c)) { t[j] = t[i]; ch = true; }
  }
  reach.forEach((r, i) => { for (const c of r) { s[c] = Math.min(s[c], t[i]); e[c] = Math.max(e[c], t[i] + FLAME); } });
  for (const f of G.flames) { s[f.c] = 0; e[f.c] = Math.max(e[f.c], f.t); }
  for (const h of G.hz) { s[h.c] = Math.min(s[h.c], h.t); e[h.c] = Math.max(e[h.c], h.t + FLAME); }
  return { s, e };
}
/* start から炎を避けて行けるマス */
function search(G, start, v, D, m, block) {
  const t = new Float32Array(N).fill(-1), first = new Int8Array(N).fill(-1), q = [start];
  t[start] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    for (let d = 0; d < 4; d++) {
      let n = nb(G, c, d);
      if (n < 0 || G.grid[n] || n === block || bombAt(G, n)) continue;
      if (G.floor[n] === 'w') n = partner(G, n);
      if (t[n] >= 0) continue;
      const dt = 1 / (v * mod(G.floor[n], d)), a = t[c] + dt * .4, z = t[c] + dt * 1.6;
      if (a - m < D.e[n] && z + m > D.s[n]) continue;
      if (t[c] + dt * .6 + m > D.s[c] && t[c] < D.e[c]) continue; // 出る前に炎が来る
      t[n] = t[c] + dt; first[n] = c === start ? d : first[c]; q.push(n);
    }
  }
  return { t, first, q };
}
const stable = (G, c) => G.floor[c] === '.' || G.floor[c] === 's' || G.floor[c] === 'w';
function escape(G, c, v, list, bomb, m) { // そこに置いても逃げられるか
  const D = danger(G, bomb ? list.concat(bomb) : list), S = search(G, c, v, D, m, -1);
  let n = 0; for (const k of S.q) if (D.s[k] === Infinity && stable(G, k)) n++;
  return n;
}

function think(G, me, B, dt) {
  const p = G.p[me], foe = G.p[1 - me], L = B.L;
  p.mul = L.slow; p.ai = true;
  if (p.dead > 0) { B.dir = -1; B.goal = -1; return { dir: -1, bomb: false }; }
  B.wait -= dt;
  if (p.d >= 0) { // 移動中：行き先に急に炎が来るなら引き返す
    if (L.see < .5 && !B.turned) {
      const n = nb(G, p.c, p.d), hot = c => G.flames.some(f => f.c === c);
      if (hot(n) && !hot(p.c) && open(G, p.c)) { B.dir = (p.d + 2) % 4; B.turned = true; }
    }
    return { dir: B.dir, bomb: false };
  }
  B.turned = false;
  if (B.wait > 0 && B.dir < 0) return { dir: -1, bomb: false };
  // 気づいている爆弾だけで考える
  const known = G.bombs.filter(b => {
    if (B.seen[b.id] === undefined) B.seen[b.id] = Math.random() < (b.o === me ? L.own : L.miss) ? 1 : 0;
    return b.o === me ? !B.seen[b.id] : FUSE - b.t >= L.see && !(B.seen[b.id] && b.t > .5);
  });
  const c = p.c, v = vel(p), D = danger(G, known), S = search(G, c, v, D, L.margin, -1);
  const act = (dir, bomb) => { B.dir = dir; B.wait = dir < 0 ? L.think : 0; return { dir, bomb: !!bomb }; };
  if (D.s[c] < Infinity) { // 危ない：いちばん近い安全なマスへ
    let best = -1, bs = Infinity;
    for (const k of S.q) if (D.s[k] === Infinity && stable(G, k)) { const sc = S.t[k]; if (sc < bs) { bs = sc; best = k; } }
    if (best >= 0) { B.goal = best; return act(S.first[best]); }
    let late = c; for (const k of S.q) if (D.s[k] > D.s[late]) late = k;
    return act(late === c ? -1 : S.first[late]);
  }
  if (Math.random() < L.lazy) { B.wait = L.think; B.dir = -1; return { dir: -1, bomb: false }; }
  const can = out(G, p) < p.bombs, mine = k => ({ c: k, t: FUSE, r: p.range, o: me }), fc = near(G, foe);
  const target = foe.dead <= 0 && foe.inv <= .3;
  if (can && G.floor[c] !== 'w' && target && L.trap && Math.random() < L.trap) { // 相手の逃げ道をつぶせるなら置く
    let inBlast = false; blast(G, c, p.range, k => { if (k === fc) inBlast = true; });
    const dist = Math.abs(X(c) - X(fc)) + Math.abs(Y(c) - Y(fc));
    if ((inBlast || dist <= 3) && escape(G, c, v, known, mine(c), L.margin)) {
      const G2 = Object.assign({}, G, { bombs: G.bombs.concat(mine(c)) });
      const left = escape(G2, fc, vel(foe), G2.bombs, null, .05);
      if (left === 0 || (inBlast && left <= 4)) return act(-1, true);
    }
  }
  const cand = [];
  for (const k of S.q) {
    if (D.s[k] < Infinity) continue;
    let v0 = 0, bomb = false;
    if (G.items[k]) v0 += G.items[k] === 'F' ? 14 : 9;
    if (can && G.floor[k] !== 'w') {
      let w = 0, f = 0;
      blast(G, k, p.range, x => { if (G.grid[x]) w++; if (x === fc) f = 1; });
      const b = w * 3 + (target ? f * L.aggr * 2.2 : 0);
      if (b > 0) { bomb = true; v0 += b; }
    }
    if (v0 <= 0) continue;
    if (k === B.goal) v0 *= 1.4;
    cand.push([v0 / (S.t[k] + .5), k, bomb]);
  }
  cand.sort((a, b) => b[0] - a[0]);
  for (const [, k, bomb] of cand.slice(0, 7)) {
    if (bomb && !G.items[k]) {
      if (!escape(G, k, v, known, mine(k), L.margin)) continue;
      if (k === c) { B.goal = -1; return act(-1, true); }
    }
    if (k === c) continue;
    B.goal = k; return act(S.first[k]);
  }
  // することがない：強いCPUは相手に近づき、弱いCPUはうろうろ
  let best = -1, bs = Infinity;
  for (const k of S.q) if (k !== c && D.s[k] === Infinity && stable(G, k)) {
    const far = Math.abs(X(k) - X(fc)) + Math.abs(Y(k) - Y(fc));
    const sc = (can ? Math.abs(far - 2) : Math.abs(far - 5)) * Math.min(1, L.aggr) + S.t[k] * .5 + Math.random() * 3;
    if (sc < bs) { bs = sc; best = k; }
  }
  if (best >= 0 && Math.random() < .8) return act(S.first[best]);
  return act(-1);
}

Object.assign(E, { W, H, N, DX, DY, FUSE, FLAME, HURRY, MAX, STAGES, LEVELS, X, Y, C, create, step, move, place, nb, near, open, out, pos, bombAt, newBrain, think, vel });
})(typeof module !== 'undefined' ? module.exports : (window.Engine = {}));
