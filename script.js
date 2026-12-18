(() => {
'use strict';

/* ====== Settings ====== */
const HANDLE = 'Mona my lovely';
const YEAR = '2026';
const BPM = 72;

/* ====== Constants ====== */
const W = 720, H = 704, CW = 8, CH = 16, COLS = 90, ROWS = 44;
const HX = 360, CYS = 380, K = 19, HY = 360, IY = 325, A = 352;
const T_SPARK = 4.2, T_FILL = 4.6, FILL_DUR = 3.6, T_BEAT = 9, LAP = 5;

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const dpr = Math.min(window.devicePixelRatio || 1, 2);
cv.width = W * dpr; cv.height = H * dpr;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const lc = mk(W * dpr, H * dpr), lx = lc.getContext('2d');
const gc = mk(180, 176), gx = gc.getContext('2d');

/* ====== Curves ====== */
const NH = 260, NI = 330;
const hbx = new Float32Array(NH), hby = new Float32Array(NH);
for (let i = 0; i < NH; i++) {
  const th = Math.PI * (1 - i / (NH - 1)), c = Math.cos;
  const x = 16 * Math.pow(Math.sin(th), 3);
  const y = 13 * c(th) - 5 * c(2 * th) - 2 * c(3 * th) - c(4 * th);
  hbx[i] = HX + x * K;
  hby[i] = HY - (y + 2.54) * K;
}
const infPt = t => {
  const d = 1 + Math.sin(t) * Math.sin(t);
  return [HX + A * Math.cos(t) / d, IY - A * Math.sin(t) * Math.cos(t) / d];
};
const irx = new Float32Array(NI), iry = new Float32Array(NI);
const ilx = new Float32Array(NI), ily = new Float32Array(NI);
for (let i = 0; i < NI; i++) {
  const u = Math.PI * i / (NI - 1);
  let p = infPt(Math.PI / 2 - u); irx[i] = p[0]; iry[i] = p[1];
  p = infPt(Math.PI / 2 + u);     ilx[i] = p[0]; ily[i] = p[1];
}
const hx = new Float32Array(NH), hy = new Float32Array(NH);

/* ====== Heart mask (for the fill) ====== */
const mask = new Uint8Array(COLS * ROWS);
let tipY = 0, topY = H;
(() => {
  const m = mk(W, H), mx = m.getContext('2d');
  mx.fillStyle = '#fff'; mx.beginPath();
  for (let i = 0; i < NH; i++) i ? mx.lineTo(hbx[i], hby[i]) : mx.moveTo(hbx[i], hby[i]);
  for (let i = NH - 1; i >= 0; i--) mx.lineTo(2 * HX - hbx[i], hby[i]);
  mx.closePath(); mx.fill();
  const d = mx.getImageData(0, 0, W, H).data;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const on = d[((r * CH + 8) * W + c * CW + 4) * 4 + 3] > 128;
    mask[r * COLS + c] = on ? 1 : 0;
    if (on) { tipY = Math.max(tipY, r * CH + CH); topY = Math.min(topY, r * CH); }
  }
})();

/* ====== Stars ====== */
const stars = [];
for (let i = 0; i < 80; i++) stars.push({
  x: Math.random() * W, y: Math.random() * H,
  r: Math.random() * 1.1 + .3, p: Math.random() * 6.28
});

/* ====== Drawing helpers ====== */
const stamp = new Int32Array(COLS * ROWS);
let sid = 0, glyphs = 0;
const cellOf = (x, y) => {
  const c = Math.floor(x / CW), r = Math.floor(y / CH);
  return (x < 0 || y < 0 || c >= COLS || r >= ROWS) ? -1 : r * COLS + c;
};
const put = (ch, idx, col, al) => {
  if (idx < 0 || stamp[idx] === sid) return;
  stamp[idx] = sid; glyphs++;
  lx.globalAlpha = al; lx.fillStyle = col;
  lx.fillText(ch, (idx % COLS) * CW + CW / 2, Math.floor(idx / COLS) * CH + CH / 2 + 1);
};
const hash = idx => ((idx * 2654435761) >>> 0) % 97;

function trail(xs, ys, n, mirror, kind, full) {
  for (let i = n; i >= 0; i--) {
    const x = mirror ? 2 * HX - xs[i] : xs[i];
    const idx = cellOf(x, ys[i]);
    if (idx < 0 || stamp[idx] === sid) continue;
    const age = full ? 99 : n - i, h = hash(idx);
    let ch, col, al;
    if (kind === 'h') {
      if (age < 8)       { ch = 'WH8W'[h % 4];     col = '#ffc9a0'; al = 1; }
      else if (age < 50) { ch = '8&W?#&8'[h % 7];  col = '#ff6a2c'; al = .95; }
      else               { ch = '&&&8&8'[h % 6];   col = '#ff4a1c'; al = .9; }
    } else {
      if (age < 8)       { ch = 'W?8H#W'[h % 6];   col = '#ffffff'; al = 1; }
      else if (age < 50) { ch = '8&?#x8&'[h % 7];  col = '#f2f2f2'; al = .95; }
      else               { ch = '&&&8&8'[h % 6];   col = '#dcdcdc'; al = .85; }
    }
    put(ch, idx, col, al);
    const c = idx % COLS;                       // thicker line (3 cells wide)
    if (c > 0) put(ch, idx - 1, col, al * .9);
    if (c < COLS - 1) put(ch, idx + 1, col, al * .9);
  }
}

const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const FR = '.:-=+*/xo?%#&8W';

function fillHeart(t, f, s) {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const idx = r * COLS + c;
    if (stamp[idx] === sid) continue;
    const px = c * CW + CW / 2, py = r * CH + CH / 2;
    const sx = HX + (px - HX) / s, sy = CYS + (py - CYS) / s;
    const mc = Math.floor(sx / CW), mr = Math.floor(sy / CH);
    if (mc < 0 || mc >= COLS || mr < 0 || mr >= ROWS || !mask[mr * COLS + mc]) continue;
    const level = tipY - (tipY - topY + 24) * f + 7 * Math.sin(sx / 26 + t * 4);
    if (sy <= level) continue;
    const x = sx - HX;
    const spec = Math.exp(-(Math.pow((x + 105) / 50, 2) + Math.pow((sy - HY + 95) / 42, 2)));
    let lum = 0.5 + 0.2 * (1 - Math.min(1, Math.abs(x) / 300)) + 0.4 * spec
            + 0.3 * Math.exp(-Math.pow((sy - level) / 9, 2)) + (Math.random() - .5) * .08;
    lum = Math.max(0, Math.min(1, lum));
    const ch = FR[Math.min(FR.length - 1, Math.floor(lum * FR.length))];
    put(ch, idx, 'rgb(255,' + Math.floor(70 + lum * 120) + ',' + Math.floor(30 + lum * 60) + ')', .6 + lum * .4);
  }
}

/* ====== Sparks ====== */
const parts = [];
function emit(x, y, col) {
  parts.push({ x: x, y: y, vx: (Math.random() - .5) * 60, vy: (Math.random() - .8) * 60, life: .7, col: col });
}
function glowHead(x, y, col) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 26, y - 26, 52, 52);
}

/* ====== HUD ====== */
const l1 = document.getElementById('l1'), l2 = document.getElementById('l2'), l3 = document.getElementById('l3');

/* ====== Main loop ====== */
let t0 = 0, last = 0;
function frame(now) {
  const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  sid++; glyphs = 0;
  lx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lx.clearRect(0, 0, W, H);
  lx.font = 'bold 14px "Courier New",monospace';
  lx.textAlign = 'center'; lx.textBaseline = 'middle';

  let scene = 'spark', s = 1, bpm = 0, f = 0, pct = 0, laps = 0, pulse = 0;
  const heads = [];

  if (t >= T_BEAT) {
    scene = 'beat'; f = 1; bpm = BPM;
    const ph = (t * BPM / 60) % 1;
    pulse = Math.exp(-Math.pow((ph - .05) / .06, 2)) + .6 * Math.exp(-Math.pow((ph - .3) / .07, 2));
    s = 1 + .07 * pulse;
    laps = Math.floor((t - T_BEAT) / LAP);
  } else if (t >= T_SPARK) {
    scene = 'fill'; f = smooth((t - T_FILL) / FILL_DUR);
  }

  for (let i = 0; i < NH; i++) {
    hx[i] = HX + (hbx[i] - HX) * s;
    hy[i] = CYS + (hby[i] - CYS) * s;
  }

  if (scene === 'spark') {
    const p = Math.min(1, t / T_SPARK); pct = Math.round(p * 100);
    const nH = Math.floor(p * (NH - 1)), nI = Math.floor(p * (NI - 1));
    trail(irx, iry, nI, false, 'i'); trail(ilx, ily, nI, false, 'i');
    trail(hx, hy, nH, false, 'h');   trail(hx, hy, nH, true, 'h');
    if (p < 1) {
      heads.push([irx[nI], iry[nI], 'rgba(255,255,255,.9)'], [ilx[nI], ily[nI], 'rgba(255,255,255,.9)'],
                 [hx[nH], hy[nH], 'rgba(255,150,80,.8)'], [2 * HX - hx[nH], hy[nH], 'rgba(255,150,80,.8)']);
      heads.forEach(function (h) { if (Math.random() < .5) emit(h[0], h[1], h[2]); });
    }
  } else {
    if (scene === 'beat') {
      const ph = ((t - T_BEAT) / LAP) % 1, tt = Math.PI / 2 - ph * 2 * Math.PI;
      for (let k = 0; k < 55; k++) {
        const p = infPt(tt + k * .035), idx = cellOf(p[0], p[1]), h = hash(idx < 0 ? 0 : idx);
        if (k < 6) put('W?8H#W'[h % 6], idx, '#fff', 1);
        else put('8&?#x8&'[h % 7], idx, '#fff', Math.max(.4, 1 - k / 70));
      }
      const hp = infPt(tt); heads.push([hp[0], hp[1], 'rgba(255,255,255,.9)']);
      if (Math.random() < .6) emit(hp[0], hp[1], 'rgba(255,255,255,.9)');
    }
    trail(hx, hy, NH - 1, false, 'h', true); trail(hx, hy, NH - 1, true, 'h', true);
    trail(irx, iry, NI - 1, false, 'i', true); trail(ilx, ily, NI - 1, false, 'i', true);
    fillHeart(t, f, s);
    pct = Math.round(f * 100);
  }

  /* background + stars */
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < stars.length; i++) {
    const st = stars[i];
    ctx.globalAlpha = .25 + .35 * Math.sin(t * 1.5 + st.p);
    ctx.fillStyle = '#fff'; ctx.fillRect(st.x, st.y, st.r, st.r);
  }
  ctx.globalAlpha = 1;

  /* heart glow with the beat */
  if (scene !== 'spark') {
    const g = ctx.createRadialGradient(HX, CYS, 20, HX, CYS, 330);
    g.addColorStop(0, 'rgba(255,70,20,' + (.05 + f * .06 + pulse * .12) + ')');
    g.addColorStop(1, 'rgba(255,70,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  /* glyph glow */
  gx.clearRect(0, 0, 180, 176);
  gx.drawImage(lc, 0, 0, W * dpr, H * dpr, 0, 0, 180, 176);
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(gc, 0, 0, W, H); ctx.drawImage(gc, 0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lc, 0, 0, W * dpr, H * dpr, 0, 0, W, H);

  /* heads + particles */
  ctx.globalCompositeOperation = 'lighter';
  heads.forEach(function (h) { glowHead(h[0], h[1], h[2]); });
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.life -= dt;
    if (q.life <= 0) { parts.splice(i, 1); continue; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 40 * dt;
    ctx.globalAlpha = q.life / .7; ctx.fillStyle = q.col; ctx.fillRect(q.x, q.y, 2, 2);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  /* HUD */
  l1.textContent = HANDLE + ' \u00b7 ' + YEAR;
  l2.textContent = scene === 'spark'
    ? 'heart ' + pct + '%   infinity ' + pct + '%   sparks ' + parts.length
    : 'fill ' + pct + '%   laps ' + laps + '   bpm ' + bpm;
  l3.textContent = 'glyphs ' + glyphs + '   scene ' + scene;

  requestAnimationFrame(frame);
}

/* ====== Start + music ====== */
const song = document.getElementById('song');
const overlay = document.getElementById('start');
let started = false;

function start() {
  if (started) return; started = true;
  overlay.classList.add('hide');
  setTimeout(function () { overlay.style.display = 'none'; }, 900);
  try { song.currentTime = 0; } catch (e) {}
  const p = song.play(); if (p && p.catch) p.catch(function () {});
  t0 = performance.now(); last = t0;
  requestAnimationFrame(frame);
}
overlay.addEventListener('click', start);
overlay.addEventListener('touchend', function (e) { e.preventDefault(); start(); });
// try autoplay (works only if the browser allows it)
const ap = song.play();
if (ap && ap.then) ap.then(start).catch(function () {});
})();