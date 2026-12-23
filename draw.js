/* どっかん迷路バトル：絵。1マス=100の大きさで描き、画面に合わせて縮小する */
(function (D) {
'use strict';
const THEMES = [
  { a: '#9fd86b', b: '#8fcb5a', bg: '#2f6b3a', pil: 'tree', soft: 'crate', c1: '#2f8f46', c2: '#1c6331', s1: '#d99a55', s2: '#a5682c' },
  { a: '#f7df9e', b: '#f0d389', bg: '#1f8fa8', pil: 'rock', soft: 'sand', c1: '#8aa0ad', c2: '#5d7381', s1: '#e8b45c', s2: '#b98232' },
  { a: '#d6eefb', b: '#c5e4f6', bg: '#2b6ca3', pil: 'ice', soft: 'snow', c1: '#6fc3ee', c2: '#3487bb', s1: '#ffffff', s2: '#a9c9de' },
  { a: '#ffd9e4', b: '#ffcadb', bg: '#b8446c', pil: 'candy', soft: 'choco', c1: '#ff6f91', c2: '#c93b62', s1: '#9a5a36', s2: '#663519' },
  { a: '#cfd3d2', b: '#c1c6c5', bg: '#3e4a52', pil: 'gear', soft: 'barrel', c1: '#6d7b85', c2: '#46525b', s1: '#f0a030', s2: '#b36c10' },
  { a: '#8d86a0', b: '#817a95', bg: '#2a2438', pil: 'tomb', soft: 'crate', c1: '#5e5872', c2: '#3b364b', s1: '#a2764f', s2: '#6b482b' },
  { a: '#f2c987', b: '#e9bb73', bg: '#a4582a', pil: 'cactus', soft: 'brick', c1: '#4d9a57', c2: '#2d6a39', s1: '#d98a4b', s2: '#a45c28' },
  { a: '#7b5a55', b: '#6f504c', bg: '#3a1a18', pil: 'lava', soft: 'stone', c1: '#4a3634', c2: '#2a1d1c', s1: '#a89a92', s2: '#74675f' },
  { a: '#3c4a7d', b: '#354272', bg: '#141a35', pil: 'planet', soft: 'stone', c1: '#e78b5a', c2: '#a9532b', s1: '#9aa6c9', s2: '#66719a' },
  { a: '#a49a8d', b: '#978d80', bg: '#3b1f2b', pil: 'tower', soft: 'brick', c1: '#6a5566', c2: '#432f41', s1: '#c4655a', s2: '#8c3a33' }
];
const T = Math.PI * 2;
const circ = (g, x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, T); g.fillStyle = f; g.fill(); };
const ell = (g, x, y, a, b, f, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, T); g.fillStyle = f; g.fill(); };
const rr = (g, x, y, w, h, r, f) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fillStyle = f; g.fill(); };
const poly = (g, p, f) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = f; g.fill(); };
const line = (g, p, w, s) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineWidth = w; g.strokeStyle = s; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const block = (g, a, b) => { rr(g, 3, 6, 94, 92, 14, b); rr(g, 3, 3, 94, 76, 14, a); };

const PIL = {
  tree(g, t) { rr(g, 40, 62, 20, 34, 6, '#7a4c28'); circ(g, 50, 46, 43, t.c2); circ(g, 47, 40, 37, t.c1); circ(g, 36, 28, 12, '#5dbb68'); circ(g, 62, 44, 7, '#5dbb68'); },
  rock(g, t) { ell(g, 50, 86, 46, 12, 'rgba(0,0,0,.15)'); poly(g, [[8, 86], [14, 38], [38, 10], [70, 14], [92, 46], [92, 86]], t.c2); poly(g, [[14, 72], [20, 38], [40, 14], [68, 18], [80, 44], [66, 72]], t.c1); poly(g, [[28, 38], [42, 20], [56, 24], [44, 42]], '#b6c8d2'); },
  ice(g, t) { poly(g, [[50, 2], [92, 34], [82, 94], [18, 94], [8, 34]], t.c2); poly(g, [[50, 2], [60, 40], [50, 94], [18, 94], [8, 34]], t.c1); poly(g, [[50, 2], [34, 42], [22, 34]], '#dff5ff'); },
  candy(g, t) { circ(g, 50, 52, 45, t.c2); circ(g, 50, 47, 44, '#fff'); for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(50, 47); g.arc(50, 47, 44, i * T / 6, (i + .5) * T / 6); g.fillStyle = t.c1; g.fill(); } circ(g, 50, 47, 9, '#fff'); ell(g, 32, 26, 12, 6, 'rgba(255,255,255,.7)', -.7); },
  gear(g, t) { block(g, '#8f9ca5', t.c2); g.save(); g.translate(50, 41); for (let i = 0; i < 8; i++) { g.rotate(T / 8); rr(g, -7, -34, 14, 16, 3, '#dfe5e8'); } g.restore(); circ(g, 50, 41, 25, '#dfe5e8'); circ(g, 50, 41, 11, t.c2); },
  tomb(g, t) { rr(g, 8, 76, 84, 20, 6, t.c2); g.beginPath(); g.moveTo(20, 84); g.lineTo(20, 40); g.arc(50, 40, 30, Math.PI, 0); g.lineTo(80, 84); g.fillStyle = '#a9a3bb'; g.fill(); rr(g, 45, 26, 10, 40, 3, t.c1); rr(g, 34, 36, 32, 10, 3, t.c1); },
  cactus(g, t) { ell(g, 50, 90, 38, 9, 'rgba(0,0,0,.15)'); line(g, [[20, 40], [20, 58], [50, 58]], 17, t.c2); line(g, [[80, 28], [80, 48], [50, 48]], 17, t.c2); rr(g, 34, 6, 32, 86, 16, t.c1); line(g, [[44, 18], [44, 82]], 3, t.c2); line(g, [[56, 18], [56, 82]], 3, t.c2); circ(g, 50, 9, 9, '#ff6f91'); },
  lava(g, t) { block(g, t.c1, t.c2); line(g, [[20, 14], [38, 36], [28, 56], [44, 76]], 6, '#ff7a1a'); line(g, [[38, 36], [66, 30], [84, 50]], 6, '#ff7a1a'); line(g, [[38, 36], [66, 30]], 2.5, '#ffe08a'); },
  planet(g, t) { circ(g, 50, 50, 38, t.c2); circ(g, 46, 46, 34, t.c1); ell(g, 34, 34, 9, 5, '#ffc49b', -.6); g.save(); g.translate(50, 50); g.rotate(-.35); g.beginPath(); g.ellipse(0, 0, 49, 13, 0, 0, Math.PI); g.lineWidth = 7; g.strokeStyle = '#ffe3a3'; g.stroke(); g.restore(); },
  tower(g, t) { rr(g, 8, 22, 84, 76, 6, t.c2); rr(g, 8, 22, 84, 58, 6, t.c1); for (const x of [8, 39, 70]) rr(g, x, 4, 22, 26, 4, t.c1); rr(g, 40, 42, 20, 38, 10, '#ffcf5a'); }
};
const SOFT = {
  crate(g, t) { block(g, t.s1, t.s2); line(g, [[18, 18], [82, 64]], 9, t.s2); line(g, [[82, 18], [18, 64]], 9, t.s2); rr(g, 3, 3, 94, 13, 8, '#f0c083'); rr(g, 3, 66, 94, 13, 8, '#f0c083'); },
  sand(g, t) { poly(g, [[4, 96], [16, 36], [84, 36], [96, 96]], t.s2); poly(g, [[6, 82], [16, 36], [84, 36], [94, 82]], t.s1); for (const x of [14, 41, 68]) rr(g, x, 14, 18, 28, 4, t.s1); circ(g, 50, 64, 11, t.s2); },
  snow(g, t) { rr(g, 4, 8, 92, 90, 26, t.s2); rr(g, 4, 4, 92, 78, 26, t.s1); ell(g, 32, 24, 16, 8, '#eaf6ff', -.4); circ(g, 66, 54, 7, '#dbeaf5'); },
  choco(g, t) { block(g, t.s1, t.s2); for (const x of [13, 53]) for (const y of [12, 44]) { rr(g, x, y, 34, 26, 5, t.s2); rr(g, x, y, 31, 22, 5, '#b8744c'); } },
  barrel(g, t) { rr(g, 12, 6, 76, 91, 18, t.s2); rr(g, 12, 4, 76, 78, 18, t.s1); rr(g, 10, 22, 80, 9, 4, '#5a4326'); rr(g, 10, 58, 80, 9, 4, '#5a4326'); poly(g, [[50, 33], [62, 55], [38, 55]], '#3a2a14'); },
  brick(g, t) { block(g, t.s1, t.s2); for (const y of [27, 53]) line(g, [[5, y], [95, y]], 5, t.s2); for (const [x, y] of [[35, 5], [70, 5], [20, 29], [54, 29], [84, 29], [35, 55], [70, 55]]) line(g, [[x, y], [x, y + 21]], 5, t.s2); },
  stone(g, t) { block(g, t.s1, t.s2); circ(g, 30, 28, 11, t.s2); circ(g, 68, 50, 14, t.s2); circ(g, 66, 20, 6, t.s2); circ(g, 34, 60, 7, t.s2); }
};
function hard(g, t) { block(g, '#aeb8c4', '#5f6b79'); for (const [x, y] of [[16, 16], [84, 16], [16, 66], [84, 66]]) circ(g, x, y, 6, '#5f6b79'); rr(g, 28, 22, 44, 38, 8, '#8794a3'); line(g, [[36, 30], [58, 30]], 5, '#dce4ec'); }

const FLOOR = {
  i(g) { rr(g, 1, 1, 98, 98, 8, '#8fd4f7'); line(g, [[20, 44], [44, 20]], 6, '#d9f3ff'); line(g, [[52, 78], [78, 52]], 5, '#c1e9fd'); },
  s(g) { rr(g, 1, 1, 98, 98, 10, '#c98f45'); for (const r of [38, 25, 12]) { g.beginPath(); g.arc(50, 50, r, 0, T); g.lineWidth = 5; g.strokeStyle = '#ab7431'; g.stroke(); } },
  '>'(g) { belt(g, 1); }, '<'(g) { belt(g, -1); },
  w(g) { circ(g, 50, 50, 46, '#5b2a86'); circ(g, 50, 50, 36, '#8f4fc4'); circ(g, 50, 50, 24, '#d08bf0'); circ(g, 50, 50, 11, '#fff'); }
};
function belt(g, d) { rr(g, 0, 6, 100, 88, 0, '#4b555c'); rr(g, 0, 6, 100, 8, 0, '#f0c030'); rr(g, 0, 86, 100, 8, 0, '#f0c030'); for (const x of [30, 72]) line(g, [[x - 9 * d, 30], [x + 9 * d, 50], [x - 9 * d, 70]], 10, '#a8b4bc'); }

function bomb(g, t) { // t=残り秒
  const k = 1 + Math.sin(t * 11) * .06, hot = t < .6 && Math.sin(t * 50) > 0;
  ell(g, 50, 86, 32, 9, 'rgba(0,0,0,.25)');
  g.save(); g.translate(50, 54); g.scale(k, 2 - k);
  circ(g, 0, 0, 36, hot ? '#e8452c' : '#26222e'); ell(g, -13, -14, 10, 6, 'rgba(255,255,255,.75)', -.7);
  rr(g, 10, -42, 17, 14, 4, '#6d6878'); line(g, [[20, -40], [28, -52], [38, -48]], 5, '#c9a06a');
  g.restore(); circ(g, 88, 7, 7 + Math.sin(t * 40) * 3, '#ffd23c'); circ(g, 88, 7, 3, '#fff');
}
const ITEM = {
  f(g) { poly(g, [[50, 12], [66, 36], [74, 30], [80, 56], [68, 80], [32, 80], [20, 56], [30, 34], [40, 42]], '#ff5a1f'); poly(g, [[50, 40], [62, 60], [58, 78], [42, 78], [38, 60]], '#ffd23c'); },
  F(g) { ITEM.f(g); line(g, [[50, 72], [50, 22]], 9, '#fff'); line(g, [[34, 38], [50, 20], [66, 38]], 9, '#fff'); },
  b(g) { circ(g, 47, 55, 26, '#26222e'); ell(g, 38, 45, 7, 4, '#fff', -.7); line(g, [[62, 34], [72, 22]], 6, '#c9a06a'); circ(g, 75, 19, 7, '#ffd23c'); },
  s(g) { poly(g, [[24, 24], [48, 24], [50, 48], [78, 56], [82, 72], [22, 72]], '#2b8fd6'); rr(g, 18, 70, 66, 9, 4, '#fff'); line(g, [[34, 36], [46, 36]], 5, '#fff'); line(g, [[36, 47], [48, 47]], 5, '#fff'); },
  h(g) { poly(g, [[50, 14], [80, 24], [76, 58], [50, 84], [24, 58], [20, 24]], '#1fa87a'); poly(g, [[50, 24], [70, 31], [67, 54], [50, 72]], '#8ff0cc'); }
};
const ICOL = { f: '#ffe9c9', F: '#ffd23c', b: '#dfe3ff', s: '#d2efff', h: '#d6ffe9' };
function item(g, k) { rr(g, 8, 10, 84, 84, 16, 'rgba(0,0,0,.28)'); rr(g, 8, 6, 84, 84, 16, '#fff'); rr(g, 13, 11, 74, 74, 12, ICOL[k]); ITEM[k](g); }

/* キャラクター：0=たぬき 1=きつね。足もとが(50,92)くらい */
const SKIN = [{ m: '#9a6a43', d: '#5b3a24', l: '#f3ddbf', sc: '#1f7fd1' }, { m: '#f08a2c', d: '#b9551a', l: '#fff3e2', sc: '#d8262f' }];
function chara(g, who, face, walk, o = {}) {
  const k = SKIN[who], sw = Math.sin(walk * 9) * 7, up = face === 0, dx = face === 1 ? 7 : face === 3 ? -7 : 0;
  ell(g, 50, 92, 27, 7, 'rgba(0,0,0,.28)');
  // しっぽ
  const tx = face === 1 ? 20 : face === 3 ? 80 : 78;
  ell(g, tx, 72, 12, 19, k.m, tx > 50 ? .7 : -.7); ell(g, tx + (tx > 50 ? 9 : -9), 62, 8, 9, who ? k.l : k.d);
  ell(g, 39, 88 + Math.min(0, sw), 9, 7, k.d); ell(g, 61, 88 - Math.max(0, sw), 9, 7, k.d);
  ell(g, 50, 72, 21, 18, k.m); if (!up) ell(g, 50 + dx * .5, 75, 13, 12, k.l);
  ell(g, 28, 70 + sw * .5, 7, 9, k.d, .4); ell(g, 72, 70 - sw * .5, 7, 9, k.d, -.4);
  // 耳
  if (who) { poly(g, [[18, 30], [22, -4], [46, 16]], k.m); poly(g, [[82, 30], [78, -4], [54, 16]], k.m); if (!up) { poly(g, [[24, 22], [26, 6], [38, 16]], k.d); poly(g, [[76, 22], [74, 6], [62, 16]], k.d); } }
  else { circ(g, 25, 14, 12, k.d); circ(g, 75, 14, 12, k.d); if (!up) { circ(g, 25, 15, 6, k.l); circ(g, 75, 15, 6, k.l); } }
  ell(g, 50, 35, 35, 28, k.m);
  if (!up) {
    if (who) { ell(g, 34 + dx, 45, 17, 14, k.l); ell(g, 66 + dx, 45, 17, 14, k.l); }
    else { ell(g, 50 + dx, 46, 19, 15, k.l); ell(g, 34 + dx, 35, 13, 10, k.d, -.35); ell(g, 66 + dx, 35, 13, 10, k.d, .35); }
    const ey = 35;
    if (o.ko) for (const x of [35, 65]) { line(g, [[x - 5, ey - 5], [x + 5, ey + 5]], 4, '#fff'); line(g, [[x + 5, ey - 5], [x - 5, ey + 5]], 4, '#fff'); }
    else for (const x of [36, 64]) { ell(g, x + dx, ey, 6, 7.5, '#fff'); circ(g, x + dx * 1.35, ey + 1, 4, '#1d1512'); }
    ell(g, 50 + dx * 1.3, 45, 5, 4, '#1d1512');
    line(g, [[44 + dx, 52], [50 + dx, 55], [56 + dx, 52]], 3, '#1d1512');
  }
  // マフラー
  rr(g, 28, 57, 44, 11, 5, k.sc); rr(g, up ? 54 : 33, 62, 10, 18, 4, k.sc);
}
function heart(g, f) { g.beginPath(); g.moveTo(50, 86); g.bezierCurveTo(-10, 44, 18, 2, 50, 30); g.bezierCurveTo(82, 2, 110, 44, 50, 86); g.fillStyle = f; g.fill(); }

function url(fn, px = 96) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.scale(px / 100, px / 100); fn(g); return c.toDataURL(); }
function sprite(fn, px) { const c = document.createElement('canvas'); c.width = c.height = Math.ceil(px); const g = c.getContext('2d'); g.scale(px / 100, px / 100); fn(g); return c; }

/* 床と柱（動かないもの）を1枚に */
function board(E, stage, s) {
  const t = THEMES[stage], st = E.STAGES[stage], c = document.createElement('canvas');
  c.width = s * E.W; c.height = s * E.H; const g = c.getContext('2d');
  for (let i = 0; i < E.N; i++) {
    const x = E.X(i), y = E.Y(i);
    g.save(); g.translate(x * s, y * s); g.scale(s / 100, s / 100);
    g.fillStyle = (x + y) % 2 ? t.a : t.b; g.fillRect(-1, -1, 102, 102);
    const h = (x * 37 + y * 53) % 7;
    if (h === 0) { circ(g, 30, 64, 5, 'rgba(255,255,255,.25)'); circ(g, 44, 74, 4, 'rgba(255,255,255,.25)'); } else if (h === 3) ell(g, 66, 32, 9, 4, 'rgba(0,0,0,.08)');
    const f = st.floor(x, y); if (FLOOR[f]) FLOOR[f](g);
    if (st.pill(x, y)) { ell(g, 52, 92, 48, 11, 'rgba(0,0,0,.2)'); PIL[t.pil](g, t); }
    g.restore();
  }
  return c;
}
Object.assign(D, { THEMES, SOFT, hard, bomb, item, chara, heart, url, sprite, board, circ, ell, rr, poly, line });
})(window.Draw = {});
