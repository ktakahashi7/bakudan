/* どっかん迷路バトル：画面・操作・2台対戦 */
{
'use strict';
const E = window.Engine, D = window.Draw, S = window.Snd, $ = id => document.getElementById(id);
const PREVIEW = /claude/.test(location.hostname) || !!window.claude; // Claude上の表示では2台の通信が使えない
const WHO = ['たぬき', 'きつね'];
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('dokkan.' + k)) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem('dokkan.' + k, JSON.stringify(v)); } catch (e) {} };

let level = load('level', 2), lives = load('lives', 3), sound = load('sound', true), best = load('best', {});
let mode = 'cpu';            // cpu / host / guest
let G = null, me = 0, brain = null, running = false, paused = false, stage = 0;
let disp = [], fx = [], shake = 0, said = '', lastSec = -1, hurried = false;
const inp = { dir: -1, alt: -1, bomb: false };
S.set(sound);

/* ---------- 画面切りかえ ---------- */
const show = id => { for (const s of document.querySelectorAll('.scr')) s.classList.toggle('on', s.id === id); $(id).scrollTop = 0; };
const box = h => { $('ov').innerHTML = `<div class="box">${h}</div>`; $('ov').classList.add('on'); };
const unbox = () => { $('ov').classList.remove('on'); $('ov').innerHTML = ''; };
const btn = (a, t, c = '', v = '') => `<button class="big ${c}" data-a="${a}" data-v="${v}">${t}</button>`;
const IMG = {}; for (const k of 'fFbsh') IMG[k] = D.url(g => D.item(g, k));
IMG.heart = D.url(g => D.heart(g, '#ff5a4a'), 48); IMG.bomb = D.url(g => D.bomb(g, 1.2), 160);
const face = (i, ko) => D.url(g => D.chara(g, i, 2, 0, { ko }), 240);
IMG.p = [face(0), face(1)]; $('bombb').firstElementChild.src = IMG.bomb;

function poster() {
  const g = $('poster').getContext('2d'), at = (x, y, s, r, f) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s / 100, s / 100); g.translate(-50, -50); f(g); g.restore(); };
  const star = (x, y, r, n, c, q) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, R = i % 2 ? r * q : r; p.push([x + Math.cos(a) * R, y + Math.sin(a) * R * .8]); } D.poly(g, p, c); };
  star(420, 250, 330, 14, '#ff8a1f', .72); star(420, 250, 260, 14, '#ffd23c', .7); star(420, 250, 170, 12, '#fff6e6', .7);
  const t = D.THEMES[0];
  at(70, 420, 130, -.15, g => D.SOFT.crate(g, t)); at(770, 425, 130, .12, g => D.SOFT.brick(g, D.THEMES[9])); at(690, 80, 90, .5, g => D.SOFT.crate(g, t)); at(130, 90, 84, -.6, g => D.SOFT.brick(g, D.THEMES[9]));
  at(230, 300, 340, -.07, g => D.chara(g, 0, 1, .1)); at(610, 300, 340, .07, g => D.chara(g, 1, 3, .3)); at(420, 385, 190, 0, g => D.bomb(g, 1.55));
}
poster();

function pick() {
  const host = mode === 'host';
  $('lvbox').style.display = host ? 'none' : '';
  $('lvname').textContent = E.LEVELS[level];
  $('lvseg').innerHTML = [1, 2, 3, 4, 5].map(i => `<button data-a="level" data-v="${i}" aria-pressed="${i === level}">${i}</button>`).join('');
  $('lfseg').innerHTML = [1, 3, 5].map(i => `<button data-a="lives" data-v="${i}" aria-pressed="${i === lives}">${i}</button>`).join('');
  if (!$('stages').children.length) {
    $('stages').innerHTML = E.STAGES.map((s, i) => `<button class="st" data-a="stage" data-v="${i}" style="background:${D.THEMES[i].bg}"><canvas width="330" height="180"></canvas><div><b>${i + 1}. ${s.name}</b><small>${s.note}</small><i></i></div></button>`).join('');
    [...$('stages').children].forEach((el, i) => {
      const g = el.querySelector('canvas').getContext('2d'), t = D.THEMES[i], G = E.create({ stage: i, seed: 7 });
      g.translate(0, -105); g.drawImage(D.board(E, i, 30), 0, 0);
      for (let c = 0; c < E.N; c++) if (G.grid[c] > 1) { g.save(); g.translate(E.X(c) * 30, E.Y(c) * 30); g.scale(.3, .3); G.grid[c] === 3 ? D.hard(g, t) : D.SOFT[t.soft](g, t); g.restore(); }
      if (E.STAGES[i].dark) { const r = g.createRadialGradient(165, 195, 20, 165, 195, 120); r.addColorStop(0, 'rgba(10,6,20,0)'); r.addColorStop(1, 'rgba(10,6,20,.88)'); g.fillStyle = r; g.fillRect(0, 0, 330, 400); }
    });
  }
  [...$('stages').querySelectorAll('i')].forEach((el, i) => { el.textContent = host ? '' : best[i] ? `強さ${best[i]}をクリア` : 'まだクリアしていません'; });
}

const HELP = `<h2>あそびかた</h2>
<p>左のパッドで動き、右のボタンで爆弾を置きます。壁を壊してアイテムを集め、相手を爆風に巻きこもう。相手の残りを先になくした方が勝ちです。自分の爆弾にも当たります。</p>
<div class="its"><img src="${IMG.f}" alt=""><span><b>炎</b>　爆風が1マスのびる</span><img src="${IMG.F}" alt=""><span><b>大炎</b>　爆風が一気に最大になる</span><img src="${IMG.b}" alt=""><span><b>爆弾</b>　同時に置ける数が1つ増える</span><img src="${IMG.s}" alt=""><span><b>くつ</b>　足が速くなる</span><img src="${IMG.h}" alt=""><span><b>たて</b>　爆風を1回だけ防ぐ</span></div>
<p>やられると、炎・爆弾・くつが1つずつ減ります。残り${E.HURRY}秒からは空から火の玉が降ってきます。3分たったら残りの多い方が勝ちです。</p>
<p>パソコンでは矢印キーとスペースキーでも遊べます。</p>${btn('close', 'とじる', 'sun')}`;

/* ---------- 対戦のはじめと終わり ---------- */
function begin(o) {
  G = E.create(o); stage = o.stage; me = mode === 'guest' ? 1 : 0;
  brain = mode === 'cpu' ? E.newBrain(level) : null;
  if (mode === 'host') G.p[1].remote = true;
  disp = G.p.map(p => { const [x, y] = E.pos(p); return { x, y }; });
  fx = []; shake = 0; lastSec = -1; hurried = false; said = ''; netEv = []; pend = null; inp.bomb = false; stick(null); acc = 0; prev = 0; ended = 0;
  unbox(); show('play'); $('play').style.background = D.THEMES[stage].bg;
  $('pauseb').textContent = mode === 'cpu' ? 'とめる' : 'やめる';
  running = true; paused = false; layout(); hud(true); S.music(stage); awake();
}
const startCpu = i => { mode = 'cpu'; begin({ stage: i, seed: (Math.random() * 1e9) | 0, lives }); };
function startHost(i) { const o = { stage: i, seed: (Math.random() * 1e9) | 0, lives }; send({ k: 'cfg', ...o }); begin(o); }
let lock = null;
function awake() { try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => lock = l, () => {}); } catch (e) {} }
function quit() { running = false; G = null; S.stop(); try { lock && lock.release(); } catch (e) {} lock = null; }
function finish() {
  running = false; S.stop();
  const w = G.winner, win = w === me, draw = w < 0;
  S.play(draw ? 'bad' : win ? 'win' : 'lose');
  if (mode === 'cpu' && win && level > (best[stage] || 0)) { best[stage] = level; save('best', best); }
  const head = draw ? 'ひきわけ' : win ? '勝ち！' : '負け…';
  const sub = `${E.STAGES[stage].name}　残り ${G.p[me].lives} 対 ${G.p[1 - me].lives}`;
  let b;
  if (mode === 'cpu') b = (win && stage < 9 ? btn('stage', '次のステージへ', 'sun', stage + 1) : '') + btn('stage', 'もう一度', win && stage < 9 ? '' : 'sun', stage) + (win && level < 5 ? btn('harder', `強さ${level + 1}で挑戦`) : !win && level > 1 ? btn('easier', `強さ${level - 1}にする`) : '') + btn('cpu', 'ステージを選ぶ');
  else if (mode === 'host') b = btn('stage', 'もう一度', 'sun', stage) + btn('stage', '次のステージへ', '', (stage + 1) % 10) + btn('hostpick', 'ステージを選ぶ') + btn('leave', 'おわる');
  else b = `<p style="text-align:center">部屋を作った人が次のステージを選んでいます</p>` + btn('leave', 'おわる');
  box(`<img class="hero" src="${draw ? face(me) : face(me, !win)}" alt=""><h2>${head}</h2><p style="text-align:center">${sub}</p>${b}`);
}

/* ---------- 大きさ ---------- */
const cv = $('cv'), cx = cv.getContext('2d'); let s = 30, spr = {}, back = null, veil = document.createElement('canvas');
function layout() {
  if (!G) return;
  const land = innerWidth > innerHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
  const cs = getComputedStyle($('play')), pv = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), ph = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  const w = land ? innerWidth - ph - 2 * 180 : innerWidth - ph - 4, h = land ? innerHeight - pv - 4 : innerHeight - pv - 58 - 12 - 138;
  const t = Math.max(18, Math.min(w / E.W, h / E.H, 62));
  s = Math.round(t * dpr); cv.width = s * E.W; cv.height = s * E.H; cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px';
  veil.width = cv.width >> 1; veil.height = cv.height >> 1;
  const th = D.THEMES[G.stage]; back = D.board(E, G.stage, s);
  spr = { 2: D.sprite(g => D.SOFT[th.soft](g, th), s), 3: D.sprite(g => D.hard(g, th), s) };
  for (const k of 'fFbsh') spr[k] = D.sprite(g => D.item(g, k), s);
}
addEventListener('resize', () => setTimeout(layout, 60));

/* ---------- 上の表示 ---------- */
let hudKey = '';
function hud(force) {
  const k = G.p.map(p => [p.lives, p.range, p.bombs, p.speed, p.shield]).join('|');
  if (force || k !== hudKey) {
    hudKey = k;
    [[me, 'me'], [1 - me, 'foe']].forEach(([i, id]) => {
      const p = G.p[i], nm = id === 'me' ? 'じぶん' : mode === 'cpu' ? 'スマホ 強さ' + level : 'あいて';
      $(id).innerHTML = `<img src="${IMG.p[i]}" alt="${WHO[i]}"><div><div class="nm">${nm}</div><div class="lv" aria-label="残り${p.lives}">${p.lives > 0 ? `<img src="${IMG.heart}" alt="">`.repeat(p.lives) : '0'}</div><div class="pw"><img src="${IMG.f}" alt="炎"><span>${p.range}</span><img src="${IMG.b}" alt="爆弾"><span>${p.bombs}</span><img src="${IMG.s}" alt="くつ"><span>${p.speed}</span>${p.shield ? `<img src="${IMG.h}" alt="たて">` : ''}</div></div>`;
    });
  }
  const t = Math.ceil(Math.max(0, G.time)), x = `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`;
  if ($('time').textContent !== x) { $('time').textContent = x; $('time').classList.toggle('hot', G.time < E.HURRY); }
}
const say = t => { if (t !== said) { said = t; $('say').textContent = t; } };

/* ---------- 出来事 → 音と飛びちり ---------- */
function burst(c, n, cols, sp = 3) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (.3 + Math.random()); fx.push({ x: E.X(c) + .5, y: E.Y(c) + .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, t: .5 + Math.random() * .3, r: .06 + Math.random() * .1, c: cols[i % cols.length] }); } }
function react(ev) {
  const th = D.THEMES[G.stage];
  for (const [k, c, a, b] of ev) {
    if (k === 'put') { if (!(mode === 'guest' && a === me)) S.play('put'); }
    else if (k === 'boom') { S.play('boom', a); shake = Math.min(.35, shake + .12 + a * .04); }
    else if (k === 'wall') burst(c, 9, [th.s1, th.s2]);
    else if (k === 'crack') { S.play('crack'); burst(c, 4, ['#dce4ec']); }
    else if (k === 'item') { S.play(a === me ? 'item' : 'bad'); burst(c, 8, ['#ffd23c', '#fff']); }
    else if (k === 'burn') burst(c, 5, ['#555', '#999']);
    else if (k === 'rock') { S.play('rock'); burst(c, 8, ['#ff7a1a', '#ffd23c']); }
    else if (k === 'shield') { S.play('shield'); burst(c, 10, ['#8ff0cc', '#1fa87a']); }
    else if (k === 'die') { S.play('die'); burst(c, 16, ['#fff', '#ffd23c', '#ff5a1f'], 5); if (a === me) try { navigator.vibrate && navigator.vibrate(120); } catch (e) {} }
    else if (k === 'warp') S.play('warp');
    else if (k === 'go') { S.play('go'); say('スタート！'); setTimeout(() => said === 'スタート！' && say(''), 700); }
  }
}

/* ---------- 描く ---------- */
function draw(dt, now) {
  const g = cx, W = cv.width, H = cv.height;
  shake = Math.max(0, shake - dt);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (shake > 0) g.translate((Math.random() - .5) * shake * s * .5, (Math.random() - .5) * shake * s * .5);
  g.drawImage(back, 0, 0);
  const at = (x, y, f, k = 1) => { g.save(); g.translate((x + .5) * s, (y + .5) * s); g.scale(s / 100 * k, s / 100 * k); g.translate(-50, -50); f(g); g.restore(); };
  for (const c in G.items) g.drawImage(spr[G.items[c]], E.X(+c) * s, E.Y(+c) * s + Math.sin(now * 5 + +c) * s * .04);
  for (const h of G.hz) at(E.X(h.c), E.Y(h.c), g => {
    const k = 1 - Math.max(0, h.t) / 1.6; D.ell(g, 50, 60, 14 + 32 * k, 9 + 22 * k, 'rgba(20,0,0,.5)');
    g.beginPath(); g.arc(50, 58, 42, 0, 6.3); g.lineWidth = 6; g.strokeStyle = Math.sin(now * 22) > 0 ? '#ff2b1a' : '#ffd23c'; g.stroke();
    if (h.t < .5) { const y = 50 - h.t * 900; D.circ(g, 50, y, 30, '#ff5a1f'); D.circ(g, 50, y, 17, '#ffd23c'); }
  });
  for (const b of G.bombs) at(E.X(b.c), E.Y(b.c), g => D.bomb(g, Math.max(0, b.t)));
  for (let c = 0; c < E.N; c++) if (G.grid[c] > 1) g.drawImage(spr[G.grid[c]], E.X(c) * s, E.Y(c) * s);
  // 炎
  for (const f of G.flames) at(E.X(f.c), E.Y(f.c), g => {
    const k = Math.min(1, f.t / .22) * (1 + Math.sin(now * 45 + f.c) * .07);
    for (const [w, col] of [[44, '#ff5a1f'], [31, '#ffb21f'], [16, '#fffbe0']]) {
      const r = w * k; if (r <= 0) continue; D.circ(g, 50, 50, r, col);
      for (let d = 0; d < 4; d++) if (f.m & (1 << d)) { const L = 51; g.fillStyle = col; if (d === 0) g.fillRect(50 - r, 50 - L, 2 * r, L); if (d === 2) g.fillRect(50 - r, 50, 2 * r, L); if (d === 1) g.fillRect(50, 50 - r, L, 2 * r); if (d === 3) g.fillRect(50 - L, 50 - r, L, 2 * r); }
    }
  });
  // キャラクター（奥から順に）
  G.p.forEach((p, i) => {
    const [x, y] = E.pos(p), o = disp[i], far = Math.abs(o.x - x) + Math.abs(o.y - y) > 1.4, k = far || (i === me) || mode === 'cpu' ? 1 : 1 - Math.exp(-dt * 20);
    o.x += (x - o.x) * k; o.y += (y - o.y) * k;
  });
  for (const i of [0, 1].sort((a, b) => disp[a].y - disp[b].y)) {
    const p = G.p[i], o = disp[i]; if (p.lives <= 0 && p.dead <= 0) continue;
    if (p.dead > 0) { const q = Math.max(0, p.dead / 1.3); at(o.x, o.y - .12 - (1 - q) * .5, g => { g.globalAlpha = Math.min(1, q * 2); g.translate(50, 50); g.rotate((1 - q) * 5); g.translate(-50, -50); D.chara(g, i, 2, 0, { ko: true }); }, 1.1); continue; }
    if (p.inv > 0 && Math.sin(now * 28) > .3) continue;
    for (const wx of E.STAGES[G.stage].wrap ? [0, o.x < .5 ? E.W : o.x > E.W - 1.5 ? -E.W : 0] : [0]) for (const wy of E.STAGES[G.stage].wrap ? [0, o.y < .5 ? E.H : o.y > E.H - 1.5 ? -E.H : 0] : [0])
      at(o.x + wx, o.y + wy - .12, g => { if (p.shield) { D.circ(g, 50, 52, 54, 'rgba(120,255,210,.35)'); } D.chara(g, i, p.face, p.walk); }, 1.12);
  }
  for (const f of fx) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 9 * dt; g.globalAlpha = Math.max(0, Math.min(1, f.t * 3)); g.fillStyle = f.c; const r = f.r * s; g.fillRect(f.x * s - r, f.y * s - r, 2 * r, 2 * r); }
  g.globalAlpha = 1; fx = fx.filter(f => f.t > 0);
  if (E.STAGES[G.stage].dark) { // くらやみ
    const v = veil.getContext('2d'), q = s / 2; v.globalCompositeOperation = 'source-over'; v.clearRect(0, 0, veil.width, veil.height); v.fillStyle = 'rgba(12,7,24,.95)'; v.fillRect(0, 0, veil.width, veil.height); v.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => { const G2 = v.createRadialGradient(x * q, y * q, r * q * .35, x * q, y * q, r * q); G2.addColorStop(0, '#000'); G2.addColorStop(1, 'rgba(0,0,0,0)'); v.fillStyle = G2; v.fillRect((x - r) * q, (y - r) * q, 2 * r * q, 2 * r * q); };
    hole(disp[me].x + .5, disp[me].y + .5, 3.4); for (const f of G.flames) hole(E.X(f.c) + .5, E.Y(f.c) + .5, 1.6); for (const b of G.bombs) hole(E.X(b.c) + .5, E.Y(b.c) + .5, .9);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(veil, 0, 0, W, H);
  }
}

/* ---------- 毎コマ ---------- */
const TICK = 1 / 60; let prev = 0, acc = 0, ended = 0, sendT = 0, netEv = [], pend = null;
function frame(ms) {
  requestAnimationFrame(frame);
  const now = ms / 1000; let dt = prev ? Math.min(.1, now - prev) : 0; prev = now;
  if (!running || !G) return;
  const lost = mode !== 'cpu' && performance.now() - heard > 1500;
  if (!paused && !lost) {
    acc += dt;
    while (acc >= TICK) { acc -= TICK; mode === 'guest' ? tickGuest() : tickHost(); }
  }
  if (mode !== 'cpu') {
    if (lost && !G.over) say('通信待ち…'); else if (said === '通信待ち…') say('');
    if (performance.now() - heard > 12000 && !G.over) { drop('相手との通信が切れました。'); return; }
    sendT += dt; if (sendT > 1 / 30) { sendT = 0; mode === 'host' ? sendState() : sendMove(); }
  }
  if (!lost && G.count > 0) { const n = Math.ceil(G.count); if (n !== lastSec) { lastSec = n; S.play('count'); say(String(n)); } }
  if (!hurried && G.count <= 0 && G.time < E.HURRY) { hurried = true; S.hurry(); S.play('hurry'); say('火の玉注意！'); setTimeout(() => said === '火の玉注意！' && say(''), 1500); }
  hud(); draw(paused ? 0 : dt, now);
  if (G.over) { ended += dt; if (ended > .5) finish(); }
}
function tickHost() {
  const a = [inp, null]; if (mode === 'cpu' && G.count <= 0) a[1] = E.think(G, 1, brain, TICK);
  E.step(G, TICK, a); if (G.count <= 0) inp.bomb = false;
  if (G.ev.length) { react(G.ev); if (mode === 'host') netEv.push(...G.ev); G.ev.length = 0; }
}
/* 部屋に入った側：自分の移動だけ手元で計算し、ほかは相手から届いた状態を使う */
function tickGuest() {
  if (G.over) return;
  if (G.count > 0) { G.count = Math.max(.001, G.count - TICK); return; }
  G.time -= TICK; const p = G.p[me];
  if (p.dead > 0) p.dead = Math.max(.001, p.dead - TICK);
  if (p.dead <= 0 && p.lives > 0) {
    E.move(G, p, inp.dir, inp.alt, TICK);
    if (inp.bomb && !pend) {
      const c = E.near(G, p);
      if (E.place(G, p)) { G.ev.length = 0; pend = { c, until: performance.now() + 500, b: G.bombs[G.bombs.length - 1] }; send({ k: 'b', c }); S.play('put'); }
    }
  }
  inp.bomb = false;
  if (G.ev.length) { react(G.ev.filter(e => e[0] === 'warp')); G.ev.length = 0; }
  for (const b of G.bombs) b.t -= TICK; for (const f of G.flames) f.t -= TICK; for (const h of G.hz) h.t -= TICK;
  G.flames = G.flames.filter(f => f.t > 0); G.hz = G.hz.filter(h => h.t > 0);
}

/* ---------- 2台の通信（PeerJS / WebRTC） ---------- */
let peer = null, con = null, heard = 0, beatT = 0;
const PRE = 'dokkan-meiro-', send = m => { try { con && con.open && con.send(m); } catch (e) {} };
const r3 = v => Math.round(v * 1000) / 1000;
function sendState() {
  send({ k: 's', g: Array.from(G.grid).join(''), i: Object.entries(G.items), b: G.bombs.map(b => [b.c, r3(b.t), b.r, b.o, b.id]), f: G.flames.map(f => [f.c, r3(f.t), f.m]), h: G.hz.map(h => [h.c, r3(h.t)]),
    p: G.p.map(p => ({ c: p.c, d: p.d, pr: r3(p.pr), face: p.face, walk: r3(p.walk), lives: p.lives, bombs: p.bombs, range: p.range, speed: p.speed, shield: p.shield, inv: r3(p.inv), dead: r3(p.dead), ep: p.ep, last: p.last })),
    t: r3(G.time), n: r3(G.count), o: G.over, w: G.winner, e: netEv, sd: G.startSeed }); netEv = [];
}
function sendMove() { const p = G.p[me]; send({ k: 'm', c: p.c, d: p.d, pr: r3(p.pr), last: p.last, face: p.face, walk: r3(p.walk), ep: p.ep, sd: G.startSeed }); }
const cell = c => Number.isInteger(c) && c >= 0 && c < E.N;
function onData(m) {
  heard = performance.now();
  if (!m || typeof m !== 'object') return;
  if (mode === 'guest') {
    if (m.k === 'cfg' && E.STAGES[m.stage]) { begin({ stage: m.stage, seed: m.seed | 0, lives: Math.min(5, Math.max(1, m.lives | 0)) }); }
    if (m.k === 's' && G && running && m.sd === G.startSeed) {
      for (let c = 0; c < E.N; c++) G.grid[c] = +m.g[c];
      G.items = Object.fromEntries(m.i.filter(x => spr[x[1]])); G.bombs = m.b.map(([c, t, r, o, id]) => ({ c, t, r, o, id }));
      if (pend) { if (G.bombs.some(b => b.c === pend.c) || performance.now() > pend.until) pend = null; else G.bombs.push(pend.b); }
      G.flames = m.f.map(([c, t, m]) => ({ c, t, m })); G.hz = m.h.map(([c, t]) => ({ c, t }));
      m.p.forEach((q, i) => { const p = G.p[i], own = i === me && q.ep === p.ep && !(q.dead > 0); for (const k in q) if (k in p && !(own && 'c d pr face walk last'.split(' ').includes(k))) p[k] = q[k]; });
      G.time = m.t; G.count = m.n; G.over = m.o; G.winner = m.w; if (m.e.length) react(m.e);
    }
  } else if (mode === 'host' && G && running) {
    const p = G.p[1];
    if (m.k === 'm' && m.sd === G.startSeed && m.ep === p.ep && p.dead <= 0 && cell(m.c) && m.d >= -1 && m.d < 4 && m.pr >= 0 && m.pr < 1) { p.c = m.c; p.d = m.d; p.pr = m.pr; p.last = m.last; p.face = m.face & 3; p.walk = +m.walk || 0; }
    if (m.k === 'b' && cell(m.c) && !G.grid[m.c]) E.place(G, p, m.c);
  }
  if (m.k === 'bye') drop('相手が対戦をおわりました。');
}
function hook(c) {
  con = c; let up = false;
  const opened = () => {
    if (up) return; up = true; heard = performance.now(); S.play('item');
    clearInterval(beatT); beatT = setInterval(() => { send({ k: 'hi' }); if (!running && performance.now() - heard > 15000) drop('相手との通信が切れました。'); }, 1000);
    if (mode === 'host') { pick(); show('pick'); } else { $('nbody').innerHTML = '<h2 style="margin:30px 0 10px">つながりました</h2>'; nmsg('相手がステージを選ぶまで待ってください。'); }
  };
  c.on('open', opened); c.on('data', onData); c.on('close', () => con === c && drop('相手との通信が切れました。')); if (c.open) opened();
}
const nmsg = t => { $('nmsg').textContent = t; };
function hang() { clearInterval(beatT); const p = peer; peer = con = null; try { p && p.destroy(); } catch (e) {} }
function drop(t) { if (!con) return; quit(); hang(); unbox(); netHome(); nmsg(t); }
const ERR = { 'peer-unavailable': 'その番号の部屋が見つかりません。番号を確かめてください。', 'browser-incompatible': 'このブラウザでは2台対戦が使えません。SafariかChromeで開いてください。', network: '通信サーバーにつながりません。電波やWi-Fiを確かめてください。', 'server-error': '通信サーバーが混み合っています。少し待ってからもう一度ためしてください。', webrtc: '相手のスマホと直接つながりませんでした。2台を同じWi-Fiにつないでためしてください。' };
function mkPeer(id, ok) {
  hang();
  if (!window.Peer) { nmsg('通信の部品を読みこめませんでした。電波のある所で開き直してください。'); return; }
  const o = Object.assign({ debug: 0 }, window.PEER_OPTS), p = peer = id ? new Peer(id, o) : new Peer(o);
  p.on('open', () => ok(p));
  p.on('disconnected', () => { if (peer === p && !con) try { p.reconnect(); } catch (e) {} });
  p.on('error', e => {
    if (peer !== p) return;
    if (e.type === 'unavailable-id') { makeRoom(); return; }
    if (con && con.open) return; // 対戦中はつながったまま続ける
    hang(); netHome(); nmsg(ERR[e.type] || '通信できませんでした（' + e.type + '）。もう一度ためしてください。');
  });
}
function netHome() {
  mode = 'cpu'; show('net'); nmsg('');
  $('nbody').innerHTML = PREVIEW ? `<p>2台の対戦は、Claudeの中の試し遊び画面では使えません。お渡ししたファイルをNetlifyやGitHub Pagesで公開すると使えます。</p>` :
    `<p>1台目で部屋を作り、出てきた5けたの番号を2台目に入れるとつながります。同じWi-Fiだとつながりやすくなります。</p>${btn('make', '部屋を作る<small>ステージを選ぶ側・たぬき</small>', 'sun')}${btn('join', '部屋に入る<small>番号を入れる側・きつね</small>')}`;
}
function makeRoom() {
  mode = 'host'; const code = String(10000 + Math.floor(Math.random() * 90000));
  $('nbody').innerHTML = '<p>部屋を作っています…</p>'; nmsg('');
  mkPeer(PRE + code, p => {
    $('nbody').innerHTML = `<p style="text-align:center;margin:20px 0 0">もう1台にこの番号を入れてください</p><div id="code" class="t">${code}</div>`; nmsg('相手を待っています…');
    p.on('connection', c => { if (con) { c.on('open', () => c.close()); return; } hook(c); });
  });
}
function joinForm() {
  $('nbody').innerHTML = `<label for="codein" class="lab" style="display:block">部屋の番号（5けた）</label><input id="codein" type="tel" inputmode="numeric" maxlength="5" autocomplete="off">${btn('enter', '入る', 'sun')}`; nmsg(''); $('codein').focus();
}
function joinRoom() {
  const code = $('codein').value.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\D/g, '');
  if (code.length !== 5) { nmsg('5けたの数字を入れてください。'); return; }
  mode = 'guest'; nmsg('つないでいます…');
  mkPeer('', p => {
    const c = p.connect(PRE + code, { reliable: true, serialization: 'json' }); hook(c);
    setTimeout(() => { if (peer === p && !c.open) { hang(); netHome(); nmsg(ERR.webrtc); } }, 15000);
  });
}

/* ---------- 操作 ---------- */
let padId = null; const pad = $('pad');
function stick(e) {
  let dx = 0, dy = 0;
  if (e) { const r = pad.firstElementChild.getBoundingClientRect(), k = 172 / Math.min(r.width, r.height); dx = (e.clientX - r.left - r.width / 2) * k; dy = (e.clientY - r.top - r.height / 2) * k; }
  const ax = Math.abs(dx), ay = Math.abs(dy), h = dx > 0 ? 1 : 3, v = dy > 0 ? 2 : 0;
  if (Math.max(ax, ay) < 13) inp.dir = inp.alt = -1;
  else { inp.dir = ax > ay ? h : v; inp.alt = Math.min(ax, ay) > Math.max(ax, ay) * .45 ? (ax > ay ? v : h) : -1; }
  const l = Math.hypot(dx, dy) || 1, q = Math.min(1, 46 / l); $('knob').setAttribute('cx', 86 + dx * q); $('knob').setAttribute('cy', 86 + dy * q);
  for (let d = 0; d < 4; d++) $('ar' + d).setAttribute('fill', d === inp.dir ? '#ffd23c' : '#fff');
}
pad.addEventListener('pointerdown', e => { e.preventDefault(); padId = e.pointerId; try { pad.setPointerCapture(padId); } catch (x) {} S.unlock(); stick(e); });
pad.addEventListener('pointermove', e => { if (e.pointerId === padId) stick(e); });
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, e => { if (e.pointerId === padId) { padId = null; stick(null); } });
const bw = $('bombw');
bw.addEventListener('pointerdown', e => { e.preventDefault(); S.unlock(); inp.bomb = true; $('bombb').classList.add('dn'); });
for (const k of ['pointerup', 'pointercancel', 'pointerleave']) bw.addEventListener(k, () => $('bombb').classList.remove('dn'));
$('play').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
$('play').addEventListener('contextmenu', e => e.preventDefault());
const KEY = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }, held = [];
addEventListener('keydown', e => {
  if (!running || paused) return;
  if (e.key in KEY) { e.preventDefault(); if (!held.includes(e.key)) held.unshift(e.key); inp.dir = KEY[held[0]]; inp.alt = held[1] ? KEY[held[1]] : -1; }
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) inp.bomb = true; }
});
addEventListener('keyup', e => { const i = held.indexOf(e.key); if (i >= 0) { held.splice(i, 1); inp.dir = held[0] ? KEY[held[0]] : -1; inp.alt = held[1] ? KEY[held[1]] : -1; } });
addEventListener('blur', () => { held.length = 0; inp.dir = inp.alt = -1; });

function pause() {
  if (!running || G.over) return;
  if (mode === 'cpu') { paused = true; S.stop(); box(`<h2>ひとやすみ</h2>${btn('resume', 'つづける', 'sun')}${btn('stage', 'はじめから', '', stage)}${btn('cpu', 'ステージを選ぶ')}`); }
  else box(`<h2>おわりますか？</h2><p>対戦は止まりません。</p>${btn('close', 'つづける', 'sun')}${btn('leave', '対戦をやめる')}`);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'cpu' && !paused) pause(); } else { prev = 0; S.unlock(); if (running && !paused) awake(); } });

const ACT = {
  home() { quit(); send({ k: 'bye' }); setTimeout(hang, 150); mode = 'cpu'; show('home'); },
  cpu() { quit(); unbox(); mode = 'cpu'; pick(); show('pick'); },
  hostpick() { quit(); unbox(); pick(); show('pick'); },
  net() { netHome(); }, make() { makeRoom(); }, join() { joinForm(); }, enter() { joinRoom(); },
  level(v) { level = +v; save('level', level); pick(); }, lives(v) { lives = +v; save('lives', lives); pick(); },
  stage(v) { mode === 'host' ? startHost(+v) : startCpu(+v); },
  harder() { level++; save('level', level); startCpu(stage); }, easier() { level--; save('level', level); startCpu(stage); },
  help() { box(HELP); }, close() { unbox(); }, pause, resume() { paused = false; prev = 0; unbox(); S.music(stage); if (hurried) S.hurry(); },
  leave() { unbox(); ACT.home(); },
  snd() { sound = !sound; save('sound', sound); S.set(sound); sndLabel(); }
};
const sndLabel = () => { $('sndb').textContent = '音：' + (sound ? 'あり' : 'なし'); };
sndLabel();
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; S.unlock(); S.play('tap'); ACT[b.dataset.a](b.dataset.v); });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
if (!PREVIEW && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__game = { get G() { return G; }, inp, get mode() { return mode; } };
requestAnimationFrame(frame);
}
