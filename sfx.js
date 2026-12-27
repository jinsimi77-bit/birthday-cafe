/* 互动音效:全部用 WebAudio 现场合成,没有额外的音频文件。
   用法:SFX.play('cake', 延迟秒数)。开关是 SFX.on。 */
(() => {
  let ac = null, out = null, noiseBuf = null;

  function ready() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ac) {
      ac = new AC();
      const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      out = ac.createGain(); out.gain.value = .9; out.connect(comp);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }

  /* 一个音:起音很快,然后指数衰减;to 有值时音高滑过去 */
  function tone(t, f, dur, vol = .2, type = 'sine', to = 0, attack = .006) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
  }
  /* 一段过滤过的噪声:纸张、风、快门这类声音 */
  function hiss(t, dur, vol, f, to = f, q = 1, type = 'bandpass', attack = .01) {
    const s = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(f, t); flt.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(flt); flt.connect(g); g.connect(out); s.start(t); s.stop(t + dur + .02);
  }
  const bell = (t, f, dur = 1.1, vol = .14) => { tone(t, f, dur, vol); tone(t, f * 2.76, dur * .4, vol * .3); tone(t, f * 5.4, dur * .18, vol * .12); };
  const notes = (t, list, gap, fn) => list.forEach((f, i) => fn(t + i * gap, f));
  const pop = (t, f = 420, vol = .25) => tone(t, f, .12, vol, 'sine', f * 2.4);
  const paper = (t, vol = .16) => { hiss(t, .16, vol, 2600, 5200, .8); hiss(t + .09, .2, vol * .8, 4200, 1800, .8); };

  const SOUNDS = {
    cake: t => { hiss(t, .55, .3, 900, 350, .6, 'lowpass', .08); notes(t + .6, [784, 988, 1175, 1568], .11, (a, f) => bell(a, f)); },   // 吹蜡烛 + 许愿
    relight: t => { hiss(t, .12, .25, 5000, 2500, 2); hiss(t + .1, .5, .12, 700, 1800, .7, 'bandpass', .12); bell(t + .35, 1319, .8, .1); },  // 划火柴
    chandelier: t => notes(t, [2093, 2637, 2349, 3136, 2794, 3520], .085, (a, f) => bell(a, f, .9, .08)),                               // 水晶叮铃
    banner: t => { paper(t); notes(t + .12, [523, 659, 784, 1047], .1, (a, f) => tone(a, f, .5, .16, 'triangle')); },                   // 展开 + 小号角
    polaroid: t => { hiss(t, .05, .3, 3000, 3000, 1.5); paper(t + .06, .14); },
    menu: t => { bell(t, 1760, .5, .14); bell(t + .12, 2217, .6, .12); },                                                                // 茶杯轻碰
    notes: t => { paper(t, .12); notes(t + .1, [660, 880, 990], .09, (a, f) => pop(a, f, .12)); },                                       // 便签一张张贴上
    card: t => { hiss(t, .28, .2, 800, 6000, 1.2, 'bandpass', .1); bell(t + .24, 1568, .9, .12); },                                      // 抽卡
    roses: t => notes(t, [523, 659, 784, 988, 1175, 1319], .075, (a, f) => tone(a, f, .9, .1, 'triangle')),                              // 竖琴
    gacha: t => {                                                                                                                         // 拧旋钮、胶囊掉落、打开
      for (let i = 0; i < 6; i++) { hiss(t + i * .11, .045, .3, 1800, 1400, 3); tone(t + i * .11, 190, .05, .14, 'square'); }
      tone(t + .8, 240, .18, .3, 'sine', 90); tone(t + 1.05, 200, .12, .2, 'sine', 90); pop(t + 1.45, 500, .3); bell(t + 1.55, 1760, .7, .1);
    },
    window: t => { hiss(t, .8, .14, 300, 2400, .9, 'bandpass', .35); notes(t + .3, [1397, 1865, 2093], .16, (a, f) => bell(a, f, 1.2, .07)); },  // 风铃
    record: t => { hiss(t, .05, .25, 2200, 2200, 1); tone(t, 110, .09, .25, 'sine', 60); hiss(t + .06, .35, .05, 5000, 5000, .5, 'highpass'); },  // 唱针落下
    books: t => { paper(t, .2); paper(t + .28, .14); },                                                                                  // 翻书
    gifts: t => { hiss(t, .35, .18, 1200, 5000, 1, 'bandpass', .12); [0, .15, .3].forEach((d, i) => pop(t + .28 + d, 360 + i * 110)); notes(t + .8, [784, 988, 1175, 1568], .08, (a, f) => tone(a, f, .55, .13, 'triangle')); },
    teddy: t => { tone(t, 620, .16, .2, 'triangle', 980, .03); tone(t + .2, 880, .26, .18, 'triangle', 560, .03); },                     // 捏一下,吱呀
    photo: t => { tone(t, 1320, .09, .15); tone(t + .11, 1760, .14, .15); },                                                             // 相机开机
    count: t => tone(t, 880, .14, .2, 'triangle'),
    shutter: t => { hiss(t, .05, .5, 3500, 2500, .8); tone(t, 160, .06, .2, 'square'); hiss(t + .09, .07, .35, 2200, 1600, .8); },
    print: t => { for (let i = 0; i < 14; i++) hiss(t + i * .055, .045, .5,900 + (i % 2) * 250, 900, 4); },                            // 相纸吐出来
    tap: t => tone(t, 740, .07, .1, 'sine', 990),
    close: t => tone(t, 660, .09, .09, 'sine', 440),
    finale: t => { notes(t, [523, 659, 784, 1047], .14, (a, f) => tone(a, f, .6, .15, 'triangle')); [1047, 1319, 1568].forEach(f => tone(t + .6, f, 1.4, .09, 'triangle')); notes(t + .8, [2093, 2637, 3136], .12, (a, f) => bell(a, f, 1, .07)); }
  };

  const SFX = window.SFX = {
    on: true,
    names: Object.keys(SOUNDS),
    unlock: ready,
    play(name, delay = 0) {
      if (!this.on || !SOUNDS[name] || !ready()) return false;
      SOUNDS[name](ac.currentTime + .02 + delay);
      return true;
    }
  };

  // 浏览器要求先有点击才能出声
  addEventListener('pointerdown', () => { if (SFX.on) ready(); }, { capture: true });
  // 界面上的按钮统一给一个轻响(拍摄键自己有倒计时声)
  addEventListener('click', e => {
    const el = e.target.closest?.('button, a.btn, .flip');
    if (!el || el.id === 'sfx' || el.classList.contains('go')) return;
    SFX.play(el.id === 'mx' || el.classList.contains('x') ? 'close' : el.classList.contains('flip') ? 'card' : 'tap');
  }, true);
})();
