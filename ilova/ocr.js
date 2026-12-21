/* MIB Qidiruv — davlat raqamini qurilmaning o'zida o'qish (internetsiz).
   Tesseract (LSTM) + o'zbek raqam qoliplari bo'yicha tuzatish. Hamma fayllar ilova ichida: ocr/ papkasi. */
const OCR = (() => {
  const REG = ['01', '10', '20', '25', '30', '40', '50', '60', '70', '75', '80', '85', '90', '95'];
  const TO_D = { O: '0', Q: '0', D: '0', U: '0', C: '0', I: '1', L: '1', T: '1', J: '1', Z: '2', A: '4', S: '5', G: '6', B: '8', E: '8' };
  const TO_L = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '6': 'G', '7': 'T', '8': 'B' };
  const PAT = ['DDLDDDLL', 'DDDDDLLL'];
  let worker = null, ready = null, busy = false, lastPsm = '7';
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
  function prep(src, sx, sy, sw, sh, targetH = 110, mode = 'auto', rotated = false) {
    const pl = mode === 'raw' ? null : locate(src, sx, sy, sw, sh);
    if (pl) { // chapda alohida oq quti (hudud kodi) bo'lsa — qo'shib olish
      const ext = Math.min(pl.w * (mode === 'ext' ? 0.46 : 0.34), pl.x - sx);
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
    // qiyalikni aniqlash: qator proyeksiyasi eng keskin bo'ladigan burchak
    if (!rotated) {
      const pts = []; for (let i = 0; i < n; i += 3) if (bin[i]) pts.push(i % W, (i / W) | 0);
      if (pts.length > 60) {
        let bestA = 0, bestV = -1;
        for (let a = -12; a <= 12; a += 1.5) {
          const t = Math.tan(a * Math.PI / 180), bins = new Float32Array(H * 2 + 4);
          for (let k = 0; k < pts.length; k += 2) { const yy = Math.round(pts[k + 1] - (pts[k] - W / 2) * t) + H; if (yy >= 0 && yy < bins.length) bins[yy]++; }
          let m = 0; for (const v of bins) m += v; m /= bins.length; let v2 = 0; for (const v of bins) v2 += (v - m) * (v - m);
          if (v2 > bestV) { bestV = v2; bestA = a; }
        }
        if (Math.abs(bestA) >= 2) {
          const pad = Math.round(Math.max(sw, sh) * .12), rc = document.createElement('canvas'); rc.width = Math.round(sw + pad * 2); rc.height = Math.round(sh + pad * 2);
          const rx = rc.getContext('2d'); rx.fillStyle = '#888'; rx.fillRect(0, 0, rc.width, rc.height);
          rx.translate(rc.width / 2, rc.height / 2); rx.rotate(-bestA * Math.PI / 180); rx.drawImage(src, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
          const o2 = prep(rc, 0, 0, rc.width, rc.height, targetH, mode === 'raw' ? 'raw' : 'auto', true); o2.found = o2.found || !!pl; o2.angle = bestA; return o2;
        }
      }
    }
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
          let sc = 10 - Math.abs(c.length - 8) * 0.25;
          if (REG.includes(k.slice(0, 2))) sc += 20;
          let changed = 0; for (let j = 0; j < 8; j++) if (k[j] !== w[j]) changed++; sc -= changed * 1.2;
          if (inBase && inBase(k)) sc += 100;
          if (!seen.has(k) || seen.get(k) < sc) seen.set(k, sc);
        }
      }
    }
    // Diqqat: o'xshash belgilarni almashtirib bazadan «topish» qilinmaydi — bu boshqa mashinani qidiruvdagi deb ko'rsatishi mumkin.
    // Bunday raqamlar natija ekranida «Shuni nazarda tutdingizmi?» bo'lib, ijrochi tasdig'i bilan taklif qilinadi.
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([k, s]) => ({ k, s }));
  }

  async function readCanvas(cv, psm = '7') {
    const w = await init();
    if (lastPsm !== psm) { await w.setParameters({ tessedit_pageseg_mode: psm }); lastPsm = psm; }
    const r = await w.recognize(cv, {}, { text: true, blocks: false, layoutBlocks: false, hocr: false, tsv: false, box: false, unlv: false, osd: false, pdf: false, imageColor: false, imageGrey: false, imageBinary: false, debug: false });
    return { text: r.data.text || '', conf: r.data.confidence || 0 };
  }

  /* Kameradan yoki rasmdan belgilangan sohani o'qish.
     Bir nechta usulda o'qiladi va natijalar ovozga qo'yiladi: bir necha usulda bir xil chiqqan raqam ishonchli. */
  const VAR = { raw: ['raw', 64], raw2: ['raw', 100], auto: ['auto', 80], ext: ['ext', 80] };
  async function readRegion(src, sx, sy, sw, sh, inBase, modes = ['raw', 'auto', 'raw2', 'ext'], wait = false) {
    if (busy && !wait) return null;
    while (busy) await new Promise(r => setTimeout(r, 30));
    busy = true;
    try {
      const tries = [], votes = new Map(), hits = new Map();
      let best = null;
      for (const m of modes) {
        const [mode, th] = VAR[m] || VAR.auto;
        const cv = prep(src, sx, sy, sw, sh, th, mode);
        const r = await readCanvas(cv, '7'); tries.push(r.text.trim());
        const cand = candidates(r.text, inBase).slice(0, 3);
        cand.forEach((c, i) => { votes.set(c.k, (votes.get(c.k) || 0) + c.s * (i ? .5 : 1)); if (!i) hits.set(c.k, (hits.get(c.k) || 0) + 1); });
        best = [...votes.entries()].sort((x, y) => y[1] - x[1])[0];
        if (best && (hits.get(best[0]) >= 2 || (inBase && inBase(best[0]))) && best[1] >= 25) break;   // ikki usul mos keldi
        if (best && tries.length >= 3 && tries.filter(t => t.toUpperCase().replace(/[^A-Z0-9]/g, '').includes(best[0].slice(2))).length >= 3) break;
        if (modes.length === 1) break;
        if (tries.length >= 2 && !votes.size) break;   // raqamga o'xshamaydi — vaqt sarflamaymiz
      }
      // raqamning asosiy qismi (hudud kodisiz) nechta o'qishda takrorlangani
      const clean = tries.map(t => t.toUpperCase().replace(/[^A-Z0-9]/g, ''));
      const tailN = k => clean.filter(c => c.includes(k.slice(2))).length;
      const list = [...votes.entries()].map(([k, v]) => ({ k, s: v, n: hits.get(k) || 0, t: tailN(k) }))
        .sort((x, y) => (y.n * 2 + y.t + y.s / 40) - (x.n * 2 + x.t + x.s / 40));
      let top = list[0] || null;
      if (top && modes.length > 1 && top.n < 2 && top.t < 2 && !(inBase && inBase(top.k))) top = { ...top, s: Math.min(top.s, 24) }; // yolg'iz o'qish — ishonchsiz
      return { best: top, all: list.slice(0, 4), raw: tries.join(' | ') };
    } finally { busy = false; }
  }

  /* Rasmdan raqam belgisiga o'xshash joylarni tez topish (OCR'dan oldin): zich tik qirralar polosasi */
  function findPlates(src, max = 10) {
    const SW = src.width || src.naturalWidth, SH = src.height || src.naturalHeight;
    const sc = Math.min(1, 900 / Math.max(SW, SH)), W = Math.max(40, Math.round(SW * sc)), H = Math.max(40, Math.round(SH * sc));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, n = W * H, g = new Int16Array(n);
    for (let i = 0; i < n; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 151 + d[i * 4 + 2] * 28) >> 8;
    const E = new Uint8Array(n);
    for (let y = 0; y < H; y++) for (let xx = 1; xx < W; xx++) { const i = y * W + xx; if (Math.abs(g[i] - g[i - 1]) > 34) E[i] = 1; }
    const r = Math.max(3, Math.round(W / 90)), D = new Uint8Array(n), pre = new Int32Array(W + 1);
    for (let y = 0; y < H; y++) {
      pre[0] = 0; for (let xx = 0; xx < W; xx++) pre[xx + 1] = pre[xx] + E[y * W + xx];
      for (let xx = 0; xx < W; xx++) { const a = Math.max(0, xx - r), b = Math.min(W, xx + r + 1); if (pre[b] - pre[a] >= 3) D[y * W + xx] = 1; }
    }
    const lab = new Int32Array(n).fill(-1), st = [], out = [];
    for (let i = 0; i < n; i++) {
      if (!D[i] || lab[i] >= 0) continue;
      let minx = W, maxx = 0, miny = H, maxy = 0, cnt = 0; st.push(i); lab[i] = 1;
      while (st.length) { const j = st.pop(), jx = j % W, jy = (j / W) | 0; cnt++; if (jx < minx) minx = jx; if (jx > maxx) maxx = jx; if (jy < miny) miny = jy; if (jy > maxy) maxy = jy;
        if (jx > 0 && D[j - 1] && lab[j - 1] < 0) { lab[j - 1] = 1; st.push(j - 1); } if (jx < W - 1 && D[j + 1] && lab[j + 1] < 0) { lab[j + 1] = 1; st.push(j + 1); }
        if (jy > 0 && D[j - W] && lab[j - W] < 0) { lab[j - W] = 1; st.push(j - W); } if (jy < H - 1 && D[j + W] && lab[j + W] < 0) { lab[j + W] = 1; st.push(j + W); } }
      const bw = maxx - minx + 1, bh = maxy - miny + 1, ar = bw / bh, fill = cnt / (bw * bh);
      if (ar < .6 || ar > 10 || bh < 5 || bh > H * .22 || bw < 5 || bw > W * .85 || fill < .4) continue;   // bo'laklar ham (hudud kodi) — keyin birlashtiriladi
      let e = 0; for (let y = miny; y <= maxy; y++) for (let xx = minx; xx <= maxx; xx++) e += E[y * W + xx];
      const dens = e / (bw * bh); if (dens < .07 || dens > .6) continue;
      out.push({ x: minx / sc, y: miny / sc, w: bw / sc, h: bh / sc, score: dens * fill, dens });
    }
    // bir qatordagi yaqin bo'laklarni (hudud kodi | raqam) birlashtirish
    out.sort((a, b) => a.x - b.x);
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j]; if (!a || !b) continue;
      const ov = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), hh = Math.max(a.h, b.h), gap = b.x - (a.x + a.w);
      if (ov > hh * .5 && Math.min(a.h, b.h) > hh * .55 && gap < hh * 1.4 && (b.x + b.w - a.x) / hh < 9) {
        out[i] = { x: a.x, y: Math.min(a.y, b.y), w: Math.max(a.x + a.w, b.x + b.w) - a.x, h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y), score: a.score + b.score }; out[j] = null;
      }
    }
    const Wf = W / sc;
    const all = out.filter(Boolean).filter(o => { const ar = o.w / o.h; return ar >= 2 && ar <= 10 && o.w >= Wf * .035; })
      .map(o => { const ar = o.w / o.h; return { ...o, score: o.score * Math.min(1, o.w / (Wf * .08)) / (1 + Math.abs(Math.log(ar / 4.6))) }; })
      .sort((a, b) => b.score - a.score);
    const keep = [];
    for (const o of all) { if (keep.some(k => !(o.x > k.x + k.w || o.x + o.w < k.x || o.y > k.y + k.h || o.y + o.h < k.y))) continue; keep.push(o); if (keep.length >= max) break; }
    return keep;
  }

  /* Galereyadagi rasm: avval belgilarni topamiz, faqat o'sha joylarni o'qiymiz. Bir rasmda bir nechta raqam bo'lishi mumkin. */
  async function readImage(img, inBase, onStep) {
    const SW = img.naturalWidth || img.width, SH = img.naturalHeight || img.height;
    const sc = Math.min(1, 1600 / Math.max(SW, SH));
    const cv = document.createElement('canvas'); cv.width = Math.round(SW * sc); cv.height = Math.round(SH * sc);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);   // qidirish kichik nusxada, o'qish asl suratdan
    const W = cv.width, H = cv.height, found = new Map(), raw = [];
    const add = (res, box) => { if (!res) return; raw.push(res.raw); const b = res.best; if (b && b.s >= 25) { const o = found.get(b.k); if (!o || o.s < b.s) found.set(b.k, { k: b.k, s: b.s, box: { x: box[0], y: box[1], w: box[2], h: box[3] } }); } };
    const all0 = findPlates(cv, 10), top = all0[0]?.score || 0;
    const plates = all0.filter(p => p.score >= top * .2);   // juda past ballik joylarni o'qimaymiz
    const total = plates.length || 1;
    for (let i = 0; i < plates.length; i++) {
      onStep?.((i + 1) / (total + 1)); const p = plates[i];
      const lx = Math.min(p.x, p.w * (p.w / p.h < 4 ? .4 : .14)); const t = [(p.x - lx) / sc, Math.max(0, p.y - p.h * .55) / sc, Math.min(W, p.w + lx + p.w * .14) / sc, Math.min(H, p.h * 2.1) / sc];
      t[2] = Math.min(SW - t[0], t[2]); t[3] = Math.min(SH - t[1], t[3]);
      let r = await readRegion(img, ...t, inBase, ['raw', 'auto', 'raw2', 'ext'], true);
      if (!r?.best || r.best.s < 25) { const mx = p.w * .3, my = p.h * 1.1; const b = [Math.max(0, p.x - mx) / sc, Math.max(0, p.y - my) / sc, (p.w + mx * 2) / sc, (p.h + my * 2) / sc]; b[2] = Math.min(SW - b[0], b[2]); b[3] = Math.min(SH - b[1], b[3]); const r2 = await readRegion(img, ...b, inBase, ['auto', 'ext', 'raw2'], true); if (r2?.best && (!r?.best || r2.best.s > r.best.s)) r = r2; }
      add(r, t);
    }
    if (!found.size) { // zaxira: kattaroq plitkalar (cheklangan)
      const plan = []; for (const f of [0.5, 0.34]) { const bw = SW * f, bh = Math.min(SH, bw / 2.6); for (let y = SH * .25; y + bh <= SH; y += bh * .6) for (let x = 0; x + bw <= SW + 1; x += bw * .5) plan.push([Math.min(x, SW - bw), y, bw, bh]); }
      plan.sort((a, b) => Math.hypot(a[0] + a[2] / 2 - SW / 2, a[1] + a[3] / 2 - SH * .6) - Math.hypot(b[0] + b[2] / 2 - SW / 2, b[1] + b[3] / 2 - SH * .6));
      const lim = Math.min(plan.length, 10);
      for (let i = 0; i < lim; i++) { onStep?.((total + i / lim) / (total + 1)); add(await readRegion(img, ...plan[i], inBase, ['auto', 'ext', 'raw'], true), plan[i]); if (found.size) break; }
    }
    onStep?.(1);
    const list = [...found.values()].sort((a, b) => b.s - a.s);
    return { best: list[0] || null, all: list, raw: raw.join(' | ') };
  }

  return { init, readRegion, readImage, findPlates, candidates, prep, locate, get busy() { return busy; } };
})();
