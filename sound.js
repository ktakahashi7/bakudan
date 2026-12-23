/* どっかん迷路バトル：効果音とBGM（音声ファイルなしで合成） */
(function (S) {
'use strict';
let ac = null, out = null, noise = null, on = true, timer = 0, next = 0, beat = 0, fast = false, key = 0;
S.unlock = () => {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
};
S.set = v => { on = v; if (out) out.gain.value = v ? .8 : 0; };
function tone(f, t, len, type, vol, to) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02);
}
function hiss(t, len, vol, f) {
  if (!ac) return; const s = ac.createBufferSource(), g = ac.createGain(), l = ac.createBiquadFilter();
  s.buffer = noise; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(80, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(l); l.connect(g); g.connect(out); s.start(t, Math.random() * .3); s.stop(t + len);
}
const seq = (a, st, type, vol) => { if (ac) a.forEach((f, i) => f && tone(f, ac.currentTime + i * st, st * 1.5, type, vol)); };
S.play = (k, n) => {
  if (!ac || !on) return; const t = ac.currentTime;
  if (k === 'tap') tone(660, t, .07, 'triangle', .2);
  if (k === 'put') { tone(220, t, .1, 'square', .12, 120); tone(700, t + .04, .05, 'triangle', .12); }
  if (k === 'boom') { hiss(t, .55, .6, 1800); tone(120, t, .4, 'sine', .55, 35); if (n > 1) hiss(t + .08, .7, .5, 1200); }
  if (k === 'rock') { hiss(t, .3, .35, 900); tone(90, t, .2, 'sine', .3, 40); }
  if (k === 'crack') tone(1200, t, .08, 'square', .06, 500);
  if (k === 'item') seq([659, 880, 1175], .06, 'square', .1);
  if (k === 'bad') seq([392, 330], .08, 'triangle', .14);
  if (k === 'shield') seq([988, 740, 988], .05, 'triangle', .22);
  if (k === 'die') { tone(600, t, .6, 'sawtooth', .14, 80); }
  if (k === 'warp') tone(300, t, .25, 'sine', .2, 1200);
  if (k === 'count') tone(523, t, .15, 'square', .12);
  if (k === 'go') tone(1046, t, .4, 'square', .13);
  if (k === 'hurry') seq([880, 0, 880, 0, 880], .1, 'square', .13);
  if (k === 'win') seq([523, 659, 784, 1047, 784, 1047, 1319], .12, 'square', .12);
  if (k === 'lose') seq([392, 370, 349, 262], .22, 'triangle', .22);
};
// BGM：短い4小節のくり返し。残り時間が少なくなると速くなる
const BASS = [0, 0, 7, 0, 5, 5, 0, 5, 7, 7, 2, 7, 0, 0, 7, 11];
const MEL = [12, 0, 16, 19, 0, 16, 12, 0, 17, 0, 21, 17, 24, 0, 21, 0, 19, 0, 23, 19, 26, 0, 23, 0, 24, 19, 16, 19, 12, 0, 0, 0];
const hz = n => 110 * Math.pow(2, (n + key) / 12);
S.music = (stage) => { S.stop(); if (!ac) return; key = [3, 5, 8, 7, 0, -2, 2, -1, 4, -3][stage]; fast = false; beat = 0; next = ac.currentTime + .1; timer = setInterval(sched, 60); };
S.hurry = () => { fast = true; };
S.stop = () => { clearInterval(timer); timer = 0; };
function sched() {
  if (!ac || ac.state !== 'running') return;
  if (next < ac.currentTime) next = ac.currentTime + .05;
  while (next < ac.currentTime + .15) {
    const st = fast ? .1 : .145;
    if (on) {
      if (beat % 2 === 0) tone(hz(BASS[(beat / 2) % 16]), next, st * 1.6, 'triangle', .13);
      const m = MEL[beat % 32]; if (m) tone(hz(m + 12), next, st * 1.2, 'square', .025);
      if (beat % 4 === 2) hiss(next, .05, .05, 6000);
    }
    next += st; beat++;
  }
}
})(window.Snd = {});
