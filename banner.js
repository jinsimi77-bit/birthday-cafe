/* 墙上的长条应援横幅：drawBanner(canvas) 画完后返回 Promise */
(() => {
  const W = 1800, H = 620, PW = 760;
  const LINE = 'my favorite person in the world ♡';
  const EN = 'italic 600 46px "Playfair Display", serif';
  const PHOTOS = [   // 左、右两张；fx/fy 是脸在原图里的位置
    { src: 'photos/banner2.jpg', fx: .52, fy: .36, z: 1.05 },
    { src: 'photos/banner1.jpg', fx: .48, fy: .383, z: 1 },
  ];
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = new URL(src, base).href; });
  const base = new URL('.', document.currentScript.src).href;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // 调色：统一亮度、提一点暗部、降一点饱和、偏暖粉。逐像素做，因为 iPhone 不支持 ctx.filter
  function grade(q, w, h) {
    const img = q.getImageData(0, 0, w, h), d = img.data;
    let sum = 0; for (let i = 0; i < d.length; i += 16) sum += .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2];
    const gain = Math.max(.86, Math.min(1, 132 / (sum / (d.length / 16))));
    for (let i = 0; i < d.length; i += 4) {
      const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2];
      const mix = v => 6 + (l + (v - l) * .98) * gain * .96;
      d[i] = mix(d[i]) + 4; d[i + 1] = mix(d[i + 1]) - 1; d[i + 2] = mix(d[i + 2]) + 1;
    }
    q.putImageData(img, 0, 0);
  }

  function panel(im, p, right) {
    const c = canvas(PW, H), q = c.getContext('2d');
    const k = Math.max(PW / im.width, H / im.height) * p.z, sw = PW / k, sh = H / k;
    const sx = Math.max(0, Math.min(im.width - sw, p.fx * im.width - sw / 2)), sy = Math.max(0, Math.min(im.height - sh, p.fy * im.height - sh * .46));
    q.drawImage(im, sx, sy, sw, sh, 0, 0, PW, H);
    grade(q, PW, H);
    // 柔光：缩小再放大得到模糊层，滤色叠回去
    const small = canvas(PW / 10, H / 10); small.getContext('2d').drawImage(c, 0, 0, small.width, small.height);
    q.globalCompositeOperation = 'screen'; q.globalAlpha = .02; q.drawImage(small, 0, 0, PW, H); q.globalAlpha = 1;
    // 脸以外的背景罩一层粉雾，咖啡店的棕和绿就不跳了
    q.globalCompositeOperation = 'source-over';
    const fx = (p.fx * im.width - sx) * k, fy = (p.fy * im.height - sy) * k;
    const haze = q.createRadialGradient(fx, fy, 210, fx, fy, 520);
    haze.addColorStop(0, 'rgba(249,222,226,0)'); haze.addColorStop(1, 'rgba(249,222,226,.26)');
    q.fillStyle = haze; q.fillRect(0, 0, PW, H);
    // 靠文字的一侧长过渡淡出
    q.globalCompositeOperation = 'destination-in';
    const m = right ? q.createLinearGradient(0, 0, PW, 0) : q.createLinearGradient(PW, 0, 0, 0);
    [[0, 0], [.12, .08], [.24, .35], [.36, .72], [.48, .95], [.56, 1], [1, 1]].forEach(([t, a]) => m.addColorStop(t, `rgba(0,0,0,${a})`));
    q.fillStyle = m; q.fillRect(0, 0, PW, H);
    return c;
  }

  const pearl = (g, x, y, r) => { const f = g.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r); f.addColorStop(0, '#fff'); f.addColorStop(.55, '#f4ccd4'); f.addColorStop(1, 'rgba(255,255,255,.3)'); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const star = (g, x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
  function bubble(g, t, x, y, px) {
    g.save(); g.translate(x, y); g.rotate(-.07); g.font = px + 'px Pacifico, cursive'; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 44; g.strokeStyle = 'rgba(150,70,95,.18)'; g.strokeText(t, 6, 10);
    g.strokeStyle = '#eeb9c2'; g.strokeText(t, 0, 0); g.lineWidth = 24; g.strokeStyle = '#f7d3d9'; g.strokeText(t, 0, 0);
    g.fillStyle = '#fff'; g.fillText(t, 0, 0); g.restore();
  }

  window.drawBanner = async (cv) => {
    cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const [a, b] = await Promise.all(PHOTOS.map(p => load(p.src)));
    await Promise.all(['180px Pacifico', EN].map(f => document.fonts.load(f, 'Happy Birthday ' + LINE))).catch(() => {});
    const bg = g.createLinearGradient(0, 0, W, 0); bg.addColorStop(0, '#f6dfe2'); bg.addColorStop(.5, '#fdf3f2'); bg.addColorStop(1, '#f6dfe2');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.drawImage(panel(a, PHOTOS[0], false), 0, 0); g.drawImage(panel(b, PHOTOS[1], true), W - PW, 0);
    [[668, 88, 50], [735, 515, 38], [1170, 82, 36], [1190, 522, 56], [630, 425, 20]].forEach(p => pearl(g, ...p));
    [[750, 135, 24], [1225, 262, 30], [665, 278, 15]].forEach(p => star(g, ...p));
    bubble(g, 'Happy', 840, 195, 180); bubble(g, 'Birthday', 940, 395, 196);
    g.fillStyle = '#b05c70'; g.textAlign = 'center'; g.font = EN; g.fillText(LINE, 900, 570);
    return cv;
  };
})();
