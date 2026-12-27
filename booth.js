/* 自拍大头贴(参考 4minutes 的流程:选版式 → 倒计时连拍 → 装饰 → 保存)
   照片只在浏览器里处理,不会上传。摄像头需要 https 或 localhost;打不开时可以上传照片。 */
(() => {
  const LAYOUTS = {
    single: { name: '单张', n: 1, w: 900, h: 1100, cols: 1 },
    strip: { name: '四连拍', n: 4, w: 640, h: 480, cols: 1 },
    grid: { name: '四宫格', n: 4, w: 540, h: 660, cols: 2 }
  };
  const FRAMES = [
    { id: 'pink', name: '奶油粉', bg: '#fbd3dc', ink: '#a8385c' },
    { id: 'cream', name: '奶白', bg: '#fff6ef', ink: '#c4617c' },
    { id: 'gingham', name: '格纹', bg: '#fff3f5', ink: '#a8385c', check: true },
    { id: 'wine', name: '酒红', bg: '#8e2f4a', ink: '#ffe3ea' }
  ];
  const FILTERS = [
    { id: 'none', name: '原图', css: 'none' },
    { id: 'milk', name: '奶霜', css: 'brightness(1.08) contrast(.92) saturate(.94) sepia(.08)' },
    { id: 'bw', name: '黑白', css: 'grayscale(1) contrast(1.08)' }
  ];

  const style = document.createElement('style');
  style.textContent = `
  #booth{position:fixed;inset:0;z-index:35;display:none;gap:14px;padding:12px calc(14px + env(safe-area-inset-right)) 12px calc(14px + env(safe-area-inset-left));
    background:#fff3f5;color:#7a3a4f;align-items:stretch;justify-content:center;box-sizing:border-box}
  #booth.show{display:flex}
  #booth .view{flex:1;min-width:0;min-height:0;display:flex;align-items:center;justify-content:center;position:relative}
  #booth .stage{position:relative;height:100%;max-width:100%;background:#f6d5dd;border-radius:14px;overflow:hidden}
  #booth video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1);display:block}
  #booth .count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:110px;color:#fff;text-shadow:0 4px 18px rgba(120,30,60,.6);pointer-events:none}
  #booth .msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:16px;font-size:14px;line-height:1.7}
  #booth .result{max-width:100%;max-height:100%;box-shadow:0 8px 24px rgba(150,70,90,.28);border-radius:6px}
  #booth .side{width:min(270px,36vw);display:flex;flex-direction:column;gap:8px;overflow-y:auto;font-size:13px}
  #booth h2{margin:0;font-family:"Playfair Display",serif;font-style:italic;font-weight:600;font-size:24px;color:#c4516f}
  #booth .row{display:flex;flex-wrap:wrap;gap:6px}
  #booth button,#booth .btn{border:2px solid #f6c4cf;background:#fff;color:#a8385c;border-radius:99px;padding:7px 12px;font-size:13px;cursor:pointer;text-decoration:none;text-align:center}
  #booth button.on{background:#e98aa2;border-color:#e98aa2;color:#fff}
  #booth .main{background:#c4516f;border-color:#c4516f;color:#fff;font-size:15px;padding:10px}
  #booth button:disabled{opacity:.45}
  #booth .x{position:absolute;top:8px;left:8px;width:34px;height:34px;padding:0;z-index:2}
  #booth small{color:#a86d7e;line-height:1.5}
  @media (orientation:portrait){#booth{flex-direction:column}#booth .side{width:auto;max-height:44vh}}`;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'booth';
  document.body.appendChild(root);
  const el = s => root.querySelector(s);

  let opts = {}, stream = null, run = 0, last = null;
  const S = { layout: 'strip', sec: 3, filter: 'milk', frame: 'pink', deco: true, shots: [] };

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const chips = (key, list) => list.map(([v, label]) => `<button data-k="${key}" data-v="${v}" class="${String(S[key]) === String(v) ? 'on' : ''}">${label}</button>`).join('');

  function stopCamera() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }

  async function startCamera() {
    const msg = el('.msg'), video = el('video'), go = el('.go');
    if (!navigator.mediaDevices?.getUserMedia) { msg.textContent = '这种打开方式用不了摄像头(需要 https 或本机 localhost),可以先用右边的"上传照片"'; return; }
    const id = ++run;
    msg.textContent = '正在打开摄像头…(请点"允许")';
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      if (id !== run) { s.getTracks().forEach(t => t.stop()); return; }   // 打开途中已经关掉了
      stream = s; video.srcObject = s; await video.play().catch(() => {});
      msg.textContent = ''; go.disabled = false;
    } catch (e) {
      if (id === run) msg.textContent = e.name === 'NotAllowedError' ? '没有拿到摄像头权限。在浏览器设置里允许后再试,或者用"上传照片"' : '摄像头打不开,可以用"上传照片"';
    }
  }

  /* 把画面按版式比例居中裁切到一格里,再套滤镜。滤镜用逐像素计算,iPhone 上 canvas 的 filter 不生效 */
  function toCell(src, sw, sh, mirror) {
    const L = LAYOUTS[S.layout], c = document.createElement('canvas'); c.width = L.w; c.height = L.h;
    const g = c.getContext('2d', { willReadFrequently: true }), k = Math.max(L.w / sw, L.h / sh), cw = L.w / k, ch = L.h / k;
    if (mirror) { g.translate(L.w, 0); g.scale(-1, 1); }
    g.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, L.w, L.h);
    return c;
  }
  function filtered(cell) {
    if (S.filter === 'none') return cell;
    const c = document.createElement('canvas'); c.width = cell.width; c.height = cell.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(cell, 0, 0);
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (S.filter === 'bw') {
        const v = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11 - 128) * 1.08 + 128;
        d[i] = d[i + 1] = d[i + 2] = v;
      } else { d[i] = d[i] * .87 + 38; d[i + 1] = d[i + 1] * .86 + 33; d[i + 2] = d[i + 2] * .86 + 34; }
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  function heart(g, x, y, r, color) {
    g.fillStyle = color; g.beginPath(); g.moveTo(x, y + r * .9);
    g.bezierCurveTo(x - r * 1.5, y - r * .1, x - r * .8, y - r * 1.2, x, y - r * .4);
    g.bezierCurveTo(x + r * .8, y - r * 1.2, x + r * 1.5, y - r * .1, x, y + r * .9); g.fill();
  }
  function bow(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    g.fillStyle = '#e0587f'; g.strokeStyle = '#fff'; g.lineWidth = 3;
    for (const k of [-1, 1]) {
      g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(k * 16, 36, k * 22, 66); g.lineTo(k * 32, 52); g.lineTo(k * 44, 62); g.quadraticCurveTo(k * 30, 28, k * 8, 2); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(k * 28, -44, k * 76, -36, k * 66, -2); g.bezierCurveTo(k * 74, 32, k * 30, 30, 0, 0); g.fill(); g.stroke();
    }
    g.beginPath(); g.ellipse(0, 0, 13, 15, 0, 0, 7); g.fillStyle = '#c43f68'; g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fillStyle = '#fff7ee'; g.fill();
    g.restore();
  }

  function compose() {
    const L = LAYOUTS[S.layout], F = FRAMES.find(f => f.id === S.frame), pad = 42, gap = 22, foot = 190;
    const rows = Math.ceil(L.n / L.cols);
    const c = document.createElement('canvas');
    c.width = pad * 2 + L.cols * L.w + (L.cols - 1) * gap;
    c.height = pad + rows * L.h + (rows - 1) * gap + foot;
    const g = c.getContext('2d');
    g.fillStyle = F.bg; g.fillRect(0, 0, c.width, c.height);
    if (F.check) {
      g.fillStyle = 'rgba(233,138,162,.28)';
      for (let x = 0; x < c.width; x += 64) g.fillRect(x, 0, 32, c.height);
      for (let y = 0; y < c.height; y += 64) g.fillRect(0, y, c.width, 32);
    }
    S.shots.forEach((shot, i) => {
      const x = pad + (i % L.cols) * (L.w + gap), y = pad + Math.floor(i / L.cols) * (L.h + gap);
      g.drawImage(filtered(shot), x, y, L.w, L.h);
    });
    const fy = c.height - foot;
    g.fillStyle = F.ink; g.textAlign = 'center';
    g.strokeStyle = F.ink; g.globalAlpha = .45; g.lineWidth = 3; g.beginPath(); g.ellipse(c.width / 2, fy + 92, Math.min(c.width * .46, 330), 62, -.07, 0, 7); g.stroke(); g.globalAlpha = 1;
    g.font = 'italic 600 60px "Playfair Display", serif'; g.fillText(opts.title || 'Happy Birthday', c.width / 2, fy + 92);
    const d = new Date();
    g.font = '30px Quicksand, "Microsoft YaHei", sans-serif';
    g.fillText(`${opts.name || ''} · ${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`, c.width / 2, fy + 144);
    if (S.deco) {
      bow(g, 74, 62, 1, -.35); bow(g, c.width - 74, 62, 1, .35);
      heart(g, 66, fy + 70, 20, '#ee7a97'); heart(g, 104, fy + 126, 12, '#f4a9b9');
      heart(g, c.width - 66, fy + 112, 20, '#ee7a97'); heart(g, c.width - 104, fy + 58, 12, '#f4a9b9');
    }
    return c;
  }

  function showSetup() {
    stopCamera(); run++; S.shots = [];
    const L = LAYOUTS[S.layout];
    root.innerHTML = `<button class="x">×</button>
      <div class="view"><div class="stage" style="aspect-ratio:${L.w}/${L.h}"><video autoplay playsinline muted></video><div class="msg"></div><div class="count"></div></div></div>
      <div class="side"><h2>Say cheese!</h2>
        <div class="row">${chips('layout', Object.entries(LAYOUTS).map(([k, v]) => [k, v.name]))}</div>
        <div class="row">${chips('sec', [[3, '3 秒'], [5, '5 秒']])}</div>
        <div class="row">${chips('filter', FILTERS.map(f => [f.id, f.name]))}</div>
        <button class="main go" disabled>开始拍摄</button>
        <div class="row"><button class="up">上传照片</button><button class="sys">用系统相机拍</button></div>
        <input type="file" class="fileUp" accept="image/*" multiple hidden><input type="file" class="fileSys" accept="image/*" capture="user" hidden>
        <small>照片只留在这台设备的浏览器里,不会上传。</small></div>`;
    el('video').style.filter = FILTERS.find(f => f.id === S.filter).css;
    startCamera();
  }

  async function shoot() {
    const L = LAYOUTS[S.layout], video = el('video'), count = el('.count'), go = el('.go'), id = ++run;
    root.querySelectorAll('.side button').forEach(b => { b.disabled = true; });
    S.shots = [];
    for (let i = 0; i < L.n; i++) {
      go.textContent = `第 ${i + 1} / ${L.n} 张`;
      for (let s = +S.sec; s > 0; s--) { count.textContent = s; window.SFX?.play('count'); await sleep(1000); if (id !== run) return; }
      count.textContent = '';
      S.shots.push(toCell(video, video.videoWidth, video.videoHeight, true));   // 和预览一样左右镜像
      window.SFX?.play('shutter');
      const fl = document.getElementById('flash');
      if (fl) { fl.classList.add('on'); setTimeout(() => fl.classList.remove('on'), 90); }
      await sleep(700); if (id !== run) return;
    }
    showResult();
  }

  async function useFiles(files) {
    const L = LAYOUTS[S.layout], list = [...files].slice(0, L.n);
    if (!list.length) return;
    const imgs = [];
    for (const f of list) {
      const img = new Image(), url = URL.createObjectURL(f);
      img.src = url;
      try { await img.decode(); imgs.push(img); } catch { /* 不是能读的图片就跳过 */ }
      URL.revokeObjectURL(url);
    }
    if (!imgs.length) { el('.msg').textContent = '这张图片读不出来,换一张试试'; return; }
    S.shots = Array.from({ length: L.n }, (_, i) => { const m = imgs[i % imgs.length]; return toCell(m, m.naturalWidth, m.naturalHeight, false); });
    showResult();
  }

  function showResult() {
    stopCamera(); run++;
    last = compose();
    const url = last.toDataURL('image/jpeg', .92);
    root.innerHTML = `<button class="x">×</button>
      <div class="view"><img class="result" src="${url}"></div>
      <div class="side"><h2>So cute!</h2>
        <div class="row">${chips('frame', FRAMES.map(f => [f.id, f.name]))}</div>
        <div class="row">${chips('filter', FILTERS.map(f => [f.id, f.name]))}</div>
        <div class="row">${chips('deco', [[true, '带贴纸'], [false, '不带贴纸']])}</div>
        <a class="btn main" href="${url}" download="yuemei-birthday.jpg">保存照片</a>
        <button class="again">再拍一次</button>
        <small>手机上也可以长按图片保存。</small></div>`;
  }

  function close() {
    stopCamera(); run++;
    root.classList.remove('show'); root.innerHTML = '';
    window.Booth.isOpen = false;
    opts.onClose?.(last);
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.classList.contains('x')) return close();
    if (b.classList.contains('go')) return shoot();
    if (b.classList.contains('up')) return el('.fileUp').click();
    if (b.classList.contains('sys')) return el('.fileSys').click();
    if (b.classList.contains('again')) return showSetup();
    const k = b.dataset.k; if (!k) return;
    S[k] = k === 'deco' ? b.dataset.v === 'true' : b.dataset.v;
    if (el('.result')) return showResult();
    if (k === 'layout') return showSetup();
    root.querySelectorAll(`[data-k="${k}"]`).forEach(x => x.classList.toggle('on', x === b));
    if (k === 'filter') el('video').style.filter = FILTERS.find(f => f.id === S.filter).css;
  });
  root.addEventListener('change', e => { if (e.target.type === 'file') useFiles(e.target.files); });

  window.Booth = {
    isOpen: false,
    open(o = {}) { opts = o; last = null; this.isOpen = true; root.classList.add('show'); showSetup(); }
  };
})();
