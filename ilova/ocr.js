/* MIB Qidiruv — davlat raqamini qurilmaning o'zida o'qish (internetsiz).
   Tesseract (LSTM) + o'zbek raqam qoliplari bo'yicha tuzatish. Hamma fayllar ilova ichida: ocr/ papkasi. */
const OCR = (() => {
  const REG = ['01', '10', '20', '25', '30', '40', '50', '60', '70', '75', '80', '85', '90', '95'];
  const TO_D = { O: '0', Q: '0', D: '0', U: '0', C: '0', I: '1', L: '1', T: '1', J: '1', Z: '2', A: '4', S: '5', G: '6', B: '8', E: '8' };
  const TO_L = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '6': 'G', '7': 'T', '8': 'B' };
  const PAT = ['DDLDDDLL', 'DDDDDLLL'];
  let worker = null, ready = null, busy = false;
  const base = () => new URL('ocr/', location.href).href;

  function init() {
    if (ready) return ready;
    ready = (async () => {
      if (!window.Tesseract) throw new Error('ocr-missing');
      worker = await Tesseract.createWorker('eng', 1, {
        workerPath: base() + 'worker.min.js', corePath: base(), langPath: base(),
        workerBlobURL: false, cacheMethod: 'none', gzip: location.host !== 'appassets.androidplatform.net', // APK ichida til fayli ochiq holda logger: () => { }, errorHandler: () => { }
      });
      await worker.setParameters({ tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', tessedit_pageseg_mode: '7', user_defined_dpi: '300', preserve_interword_spaces: '0' });
      return worker;
    })();
    ready.catch(() => { ready = null; });
    return ready;
  }

  /* --- raqam belgisining o'zini topish: eng katta yorug' to'rtburchak (nisbati 2.5–7) --- */
  function locate(src, sx, sy, sw, sh) {
    const sc = Math.min(1, 360 / sw), W = Math.max(30, Math.round(sw * sc)), H = Math.max(10, Math.round(sh * sc));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, n = W * H, g = new Uint8Array(n);
    for (let i = 0; i < n; i++) g[i] = d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114;
    let best = null;
    for (const q of [0.6, 0.5, 0.7, 0.4]) {
      const sorted = Array.from(g).sort((a, b) => a - b), th = Math.max(90, sorted[Math.floor(n * q)]);
      const lab = new Int32Array(n).fill(-1); let id = 0; const st = [], comps = [];
      for (let i = 0; i < n; i++) {
        if (g[i] < th || lab[i] >= 0) continue;
        let minx = W, miny = H, maxx = 0, maxy = 0, area = 0; st.push(i); lab[i] = id;
        while (st.length) { const j = st.pop(), jx = j % W, jy = (j / W) | 0; area++; if (jx < minx) minx = jx; if (jx > maxx) maxx = jx; if (jy < miny) miny = jy; if (jy > maxy) maxy = jy;
          for (const k of [j - 1, j + 1, j - W, j + W]) { if (k < 0 || k >= n || lab[k] >= 0 || g[k] < th) continue; if ((k === j - 1 && jx === 0) || (k === j + 1 && jx === W - 1)) continue; lab[k] = id; st.push(k); } }
        const bw = maxx - minx + 1, bh = maxy - miny + 1;
        if (area > 12 && area / (bw * bh) > 0.45 && !(bw > W * .97 && bh > H * .9)) comps.push({ x0: minx, y0: miny, x1: maxx, y1: maxy, area });
        id++;
      }
      // yonma-yon bo'laklarni (hudud kodi | raqam | bayroq) birlashtirish
      comps.sort((a, b) => a.x0 - b.x0);
      for (let i = 0; i < comps.length; i++) {
        let r = { ...comps[i] };
        for (let j = 0; j < comps.length; j++) {
          if (j === i) continue; const o = comps[j], h = r.y1 - r.y0 + 1;
          const ov = Math.min(r.y1, o.y1) - Math.max(r.y0, o.y0), oh = o.y1 - o.y0 + 1;
          const gap = Math.max(o.x0 - r.x1, r.x0 - o.x1);
          if (ov > h * .6 && oh < h * 1.35 && oh > h * .6 && gap < h * .5) { r = { x0: Math.min(r.x0, o.x0), y0: Math.min(r.y0, o.y0), x1: Math.max(r.x1, o.x1), y1: Math.max(r.y1, o.y1), area: r.area + o.area }; }
        }
        const bw = r.x1 - r.x0 + 1, bh = r.y1 - r.y0 + 1, ar = bw / bh;
        if (ar > 2.3 && ar < 7.5 && bw > W * 0.12 && bh > 6) {
          const score = r.area;
          if (!best || score > best.score) best = { score, x: r.x0 / sc + sx, y: r.y0 / sc + sy, w: bw / sc, h: bh / sc };
        }
      }
      if (best) break;
    }
    return best;
  }

  /* --- tasvirni tayyorlash: kulrang, Otsu, bayroq va ajratuvchi chiziqni olib tashlash --- */
  function prep(src, sx, sy, sw, sh, targetH = 110, mode = 'auto') {
    const pl = mode === 'raw' ? null : locate(src, sx, sy, sw, sh);
    if (pl) { // chapda alohida oq quti (hudud kodi) bo'lsa — qo'shib olish
      const ext = Math.min(pl.w * 0.34, pl.x - sx);
      if (ext > pl.w * 0.15) {
        const t = document.createElement('canvas'); t.width = 40; t.height = 10; const tx = t.getContext('2d', { willReadFrequently: true });
        const lum = (x0, w) => { tx.drawImage(src, x0, pl.y + pl.h * .1, w, pl.h * .8, 0, 0, 40, 10); const d = tx.getImageData(0, 0, 40, 10).data; let v = 0, hi = 0; for (let i = 0; i < d.length; i += 4) { const g = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; v += g; if (g > 150) hi++; } return [v / 400, hi / 400]; };
        const [inL] = lum(pl.x, pl.w), [lfL, lfHi] = lum(pl.x - ext, ext);
        if (mode === 'ext' || (lfHi > 0.35 && lfL > inL * 0.55)) { pl.x -= ext; pl.w += ext; }
      }
    }
    if (pl) { const ix = pl.w * 0.015, iy = pl.h * 0.08; sx = pl.x + ix; sy = pl.y + iy; sw = pl.w - ix * 2; sh = pl.h - iy * 2; }
    const sc = Math.min(4, Math.max(0.25, targetH / sh));
    const W = Math.max(40, Math.round(sw * sc)), H = Math.max(20, Math.round(sh * sc));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
    x.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
    const im = x.getImageData(0, 0, W, H), d = im.data, n = W * H;
    const g = new Uint8ClampedArray(n), sat = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
      g[i] = r * .299 + gg * .587 + b * .114;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); sat[i] = mx - mn > 60 && mx > 70 ? 1 : 0;
    }
    const hist = new Uint32Array(256); for (let i = 0; i < n; i++) hist[g[i]]++;
    let sum = 0; for (let v = 0; v < 256; v++) sum += v * hist[v];
    let sB = 0, wB = 0, best = 0, th = 128;
    for (let v = 0; v < 256; v++) { wB += hist[v]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += v * hist[v]; const mB = sB / wB, mF = (sum - sB) / wF, bw = wB * wF * (mB - mF) ** 2; if (bw > best) { best = bw; th = v; } }
    const bin = new Uint8Array(n); let dark = 0;
    for (let i = 0; i < n; i++) { bin[i] = g[i] < th && !sat[i] ? 1 : 0; dark += bin[i]; }
    if (dark > n * .58) for (let i = 0; i < n; i++) bin[i] = (!bin[i] && !sat[i]) ? 1 : 0;
    // chiziqlar: ramka qoldig'i va hudud ajratuvchisi
    // uzun to'g'ri chiziqlar (ramka, hudud ajratuvchisi) — faqat chiziqning o'zi o'chiriladi
    const vcut = [], hcut = [];
    for (let xx = 0; xx < W; xx++) { let r = 0; for (let yy = 0; yy <= H; yy++) { if (yy < H && bin[yy * W + xx]) r++; else { if (r > H * .86) vcut.push([xx, yy - r, yy]); r = 0; } } }
    for (let yy = 0; yy < H; yy++) { let r = 0; for (let xx = 0; xx <= W; xx++) { if (xx < W && bin[yy * W + xx]) r++; else { if (r > W * .28) hcut.push([yy, xx - r, xx]); r = 0; } } }
    for (const [xx, a, b] of vcut) for (let yy = a; yy < b; yy++) bin[yy * W + xx] = 0;
    for (const [yy, a, b] of hcut) for (let xx = a; xx < b; xx++) bin[yy * W + xx] = 0;
    // chetga tegib turgan kichik bo'laklar
    const keep = new Uint8Array(n), lab = new Int32Array(n).fill(-1), st = []; let id = 0;
    for (let i = 0; i < n; i++) {
      if (!bin[i] || lab[i] >= 0) continue;
      const pts = []; st.push(i); lab[i] = id; let minx = W, maxx = 0, miny = H, maxy = 0;
      while (st.length) { const j = st.pop(), jx = j % W, jy = (j / W) | 0; pts.push(j); if (jx < minx) minx = jx; if (jx > maxx) maxx = jx; if (jy < miny) miny = jy; if (jy > maxy) maxy = jy;
        for (const k of [j - 1, j + 1, j - W, j + W]) { if (k < 0 || k >= n || lab[k] >= 0 || !bin[k]) continue; if ((k === j - 1 && jx === 0) || (k === j + 1 && jx === W - 1)) continue; lab[k] = id; st.push(k); } }
      const bh = maxy - miny + 1, bw = maxx - minx + 1;
      const edge = minx <= 0 || maxx >= W - 1; const ok = !edge && bh > H * .3 && bh < H * .97 && bw < W * .2 && pts.length > 12;
      if (ok) for (const j of pts) keep[j] = 1;
      id++;
    }
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let i = 0; i < n; i++) if (keep[i]) { const xx = i % W, yy = (i / W) | 0; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    if (x1 <= x0) { x0 = 0; x1 = W - 1; y0 = 0; y1 = H - 1; for (let i = 0; i < n; i++) keep[i] = bin[i]; }
    const pad = 16, ow = x1 - x0 + 1 + pad * 2, oh = y1 - y0 + 1 + pad * 2;
    const o = document.createElement('canvas'); o.width = ow; o.height = oh;
    const ox = o.getContext('2d'), od = ox.createImageData(ow, oh);
    for (let i = 0; i < ow * oh; i++) { od.data[i * 4] = od.data[i * 4 + 1] = od.data[i * 4 + 2] = 255; od.data[i * 4 + 3] = 255; }
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if (keep[yy * W + xx]) { const j = ((yy - y0 + pad) * ow + (xx - x0 + pad)) * 4; od.data[j] = od.data[j + 1] = od.data[j + 2] = 0; }
    ox.putImageData(od, 0, 0);
    o.found = !!pl;
    return o;
  }

  /* --- matndan raqam nomzodlarini olish --- */
  function fix(s, pat) {
    let out = '';
    for (let i = 0; i < 8; i++) {
      const ch = s[i], want = pat[i];
      if (want === 'D') { if (/\d/.test(ch)) out += ch; else if (TO_D[ch]) out += TO_D[ch]; else return null; }
      else { if (/[A-Z]/.test(ch)) out += ch; else if (TO_L[ch]) out += TO_L[ch]; else return null; }
    }
    return out;
  }
  function candidates(text, inBase) {
    const lines = String(text || '').toUpperCase().split(/\n+/);
    const seen = new Map();
    for (const ln of lines) {
      let c = ln.replace(/[^A-Z0-9]/g, '');
      c = c.replace(/UZ$/, '');
      for (let i = 0; i + 8 <= c.length; i++) {
        const w = c.slice(i, i + 8);
        for (const p of PAT) {
          const k = fix(w, p); if (!k) continue;
          let sc = 10 - Math.abs(c.length - 8) * 0.4;
          if (REG.includes(k.slice(0, 2))) sc += 20;
          let changed = 0; for (let j = 0; j < 8; j++) if (k[j] !== w[j]) changed++; sc -= changed * 3;
          if (inBase && inBase(k)) sc += 100;
          if (!seen.has(k) || seen.get(k) < sc) seen.set(k, sc);
        }
      }
    }
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([k, s]) => ({ k, s }));
  }

  async function readCanvas(cv, psm = '7') {
    const w = await init();
    await w.setParameters({ tessedit_pageseg_mode: psm });
    const r = await w.recognize(cv);
    return { text: r.data.text || '', conf: r.data.confidence || 0 };
  }

  /* Kameradan yoki rasmdan belgilangan sohani o'qish: bir nechta usul, birinchi to'g'ri natijada to'xtaydi */
  async function readRegion(src, sx, sy, sw, sh, inBase) {
    if (busy) return null; busy = true;
    try {
      const tries = []; let cand = [];
      const good = c => c.length && c[0].s >= 25;
      for (const mode of ['auto', 'ext', 'raw']) {
        const cv = prep(src, sx, sy, sw, sh, 110, mode);
        const r = await readCanvas(cv, '7'); tries.push(r.text);
        cand = candidates(tries.join('\n'), inBase);
        if (good(cand)) break;
        if (mode === 'auto' && !cv.found) { /* belgi topilmadi */ }
      }
      return { best: cand[0] || null, all: cand.slice(0, 4), raw: tries.map(t => t.trim()).join(' | ') };
    } finally { busy = false; }
  }

  /* Galereyadagi butun rasm: plitkalar bo'yicha qidirish */
  async function readImage(img, inBase, onStep) {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    const all = new Map(); let raw = [];
    const push = (res) => { if (!res) return; raw.push(res.raw); for (const c of res.all) if (!all.has(c.k) || all.get(c.k) < c.s) all.set(c.k, c.s); };
    const ar = 4.5;
    const scales = [0.5, 0.36, 0.26, 0.18];
    let step = 0, total = 0; const plan = [];
    for (const s of scales) {
      const bw = W * s, bh = Math.min(H, bw / ar * 1.6);
      const nx = Math.max(1, Math.ceil((W - bw) / (bw * .5)) + 1), ny = Math.max(1, Math.ceil((H - bh) / (bh * .5)) + 1);
      for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) plan.push([Math.min(W - bw, ix * bw * .5), Math.min(H - bh, iy * bh * .5), bw, bh]);
    }
    // markazga yaqin sohalar oldin
    plan.sort((a, b) => Math.hypot(a[0] + a[2] / 2 - W / 2, a[1] + a[3] / 2 - H * .6) / a[2] - Math.hypot(b[0] + b[2] / 2 - W / 2, b[1] + b[3] / 2 - H * .6) / b[2]);
    total = Math.min(plan.length, 40);
    for (const [x, y, w, h] of plan.slice(0, total)) {
      step++; onStep?.(step / total);
      push(await readRegion(img, x, y, w, h, inBase));
      const top = [...all.entries()].sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] >= 120) break;      // bazadagi raqam topildi
      if (top && top[1] >= 28 && step >= 10) break;
    }
    const list = [...all.entries()].sort((a, b) => b[1] - a[1]).map(([k, s]) => ({ k, s }));
    return { best: list[0] || null, all: list.slice(0, 4), raw: raw.join(' | ') };
  }

  return { init, readRegion, readImage, candidates, prep, locate, get busy() { return busy; } };
})();
