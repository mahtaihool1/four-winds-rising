// Four Winds Rising: all sound is synthesized, so there are no audio files.
const Snd = (() => {
  let ac, out, noise, on = true, mood = 'calm', next = 0, step = 0;
  function init() {
    if (ac) { ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .5 : 0;
      const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ac = null; }
  }
  function tone(f0, f1, dur, type = 'square', vol = .15, at = 0) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
  }
  function hiss(f0, f1, dur, vol = .2, q = 1, type = 'bandpass', at = 0) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  const FX = {
    jump: () => tone(220, 420, .1, 'triangle', .12), land: () => hiss(300, 120, .07, .12, 1, 'lowpass'),
    water: () => { hiss(600, 2600, .16, .22, 3); tone(500, 900, .1, 'sine', .08); }, earth: () => { tone(110, 38, .26, 'square', .2); hiss(500, 90, .3, .35, 1, 'lowpass'); },
    fire: () => { hiss(1800, 500, .12, .25, .8); tone(190, 90, .09, 'sawtooth', .07); }, air: () => hiss(900, 3200, .22, .18, 4),
    hit: () => { hiss(1400, 300, .08, .3, 1); tone(180, 70, .09, 'square', .14); }, clink: () => { tone(1500, 1300, .07, 'square', .06); tone(2300, 2100, .05, 'square', .04); },
    crack: () => { hiss(900, 100, .35, .4, 1, 'lowpass'); tone(300, 50, .25, 'square', .15); }, hurt: () => { tone(300, 90, .2, 'sawtooth', .16); hiss(700, 200, .14, .2); },
    parry: () => { tone(1320, 1760, .3, 'triangle', .22); tone(1980, 2640, .35, 'sine', .14, .02); hiss(4000, 7000, .08, .15, 2); }, block: () => { tone(420, 260, .09, 'triangle', .16); hiss(800, 400, .08, .12); },
    swap: () => { tone(520, 780, .07, 'triangle', .1); tone(780, 1040, .06, 'triangle', .08, .05); }, flow: () => [0, .05, .1].forEach((a, i) => tone(660 * [1, 1.25, 1.5][i], 660 * [1, 1.25, 1.5][i], .14, 'triangle', .12, a)),
    ice: () => { [0, .03, .07, .12].forEach((a, i) => tone(1800 + i * 420, 1500 + i * 400, .12, 'sine', .07, a)); hiss(5000, 2000, .25, .12, 2); }, shatter: () => { [0, .02, .05, .09, .14].forEach((a, i) => tone(2600 - i * 260, 1200, .12, 'triangle', .09, a)); hiss(6000, 900, .3, .3, .8); },
    blaze: () => { hiss(300, 1600, .4, .35, .7); tone(90, 160, .35, 'sawtooth', .1); }, gust: () => { hiss(400, 2200, .45, .35, 1.4); }, warn: () => tone(880, 880, .07, 'square', .05), orb: () => tone(700, 260, .2, 'sine', .12),
    die: () => { tone(420, 50, .35, 'sawtooth', .11); hiss(1600, 200, .3, .2); }, pick: () => { tone(880, 880, .06, 'triangle', .12); tone(1318, 1318, .1, 'triangle', .12, .06); }, no: () => tone(140, 110, .1, 'square', .08),
    shrine: () => [0, .09, .18, .3].forEach((a, i) => tone([392, 523, 659, 1046][i], [392, 523, 659, 1046][i], .5, 'triangle', .13, a)), surge: () => { tone(110, 880, .6, 'sawtooth', .12); hiss(300, 6000, .7, .3, 1); [0, .1, .2, .3].forEach((a, i) => tone(440 * [1, 1.25, 1.5, 2][i], 440 * [1, 1.25, 1.5, 2][i], .5, 'triangle', .1, .25 + a)); },
    slam: () => { tone(80, 28, .5, 'square', .28); hiss(300, 60, .5, .5, 1, 'lowpass'); }, win: () => [0, .14, .28, .42, .7].forEach((a, i) => tone([523, 659, 784, 1046, 1318][i], [523, 659, 784, 1046, 1318][i], .6, 'triangle', .15, a)),
  };
  // A small generative score in a minor pentatonic scale; drums join in fights.
  const SC = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3], MEL = [0, -1, 4, 3, -1, 2, -1, 1, 0, -1, 5, 4, -1, 3, 2, -1, 2, -1, 4, 6, -1, 5, -1, 4, 3, -1, 2, 1, -1, 0, -1, -1], BASS = [110, 110, 87.3, 98];
  function tick() {
    if (!ac || !on || mood === 'off' || ac.state !== 'running') { next = 0; return; }
    const fight = mood !== 'calm', len = mood === 'boss' ? .14 : fight ? .16 : .25; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const a = next - ac.currentTime, m = MEL[step % 32], b = BASS[(step >> 4) % 4];
      if (m >= 0 && (fight || step % 2 === 0 || step % 7 === 0)) tone(SC[m], SC[m], len * 2.4, 'triangle', .055, a); if (step % 8 === 0) tone(b, b, len * 7, 'sine', .11, a);
      if (fight) { if (step % 4 === 0) tone(130, 40, .12, 'sine', .22, a); if (step % 8 === 4) hiss(1800, 700, .1, .1, .7, 'bandpass', a); if (step % 2) hiss(7000, 6000, .03, .04, 1, 'highpass', a); if (step % 4 === 2) tone(b * 2, b * 2, len, 'square', .03, a); }
      if (mood === 'boss' && step % 4 === 3) tone(b * 1.06, b, len * 2, 'sawtooth', .035, a); step++; next += len;
    }
  }
  return { init, tick, play(n) { if (ac && on && ac.state === 'running') FX[n](); }, set mood(m) { mood = m; }, get on() { return on; }, toggle(v = !on) { on = v; if (ac) out.gain.value = on ? .5 : 0; return on; } };
})();
