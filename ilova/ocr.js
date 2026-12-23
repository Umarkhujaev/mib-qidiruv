/* MIB Qidiruv — davlat raqamini qurilmaning o'zida o'qish (internetsiz).
   Neyron tarmoqlar: matn joyini topuvchi detektor (PP-OCRv4 det) va qatorni o'qiydigan tanib oluvchi (PP-OCRv4 rec),
   ONNX Runtime (WebAssembly) bilan ilova ichida ishlaydi. Usul Google ML Kit (RaqamQidiruv) bilan bir xil:
   avval rasmdagi barcha yozuvlar topiladi, keyin har biri o'qiladi va o'zbek raqam qoliplari bo'yicha tekshiriladi.
   Fayllar: ocr/det.onnx, ocr/rec.onnx, ocr/keys.txt, ocr/ort.wasm.min.js, ocr/ort-wasm-simd-threaded.(mjs|wasm). */
const OCR = (() => {
  const REG = ['01', '10', '20', '25', '30', '40', '50', '60', '70', '75', '80', '85', '90', '95'];
  const TO_D = { O: '0', Q: '0', D: '0', U: '0', C: '0', I: '1', L: '1', T: '1', J: '1', Z: '2', A: '4', S: '5', G: '6', B: '8', E: '8' };
  const TO_L = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '6': 'G', '7': 'T', '8': 'B' };
  const PAT = ['DDLDDDLL', 'DDDDDLLL'];
  let det = null, rec = null, keys = null, ready = null, busy = false, FRAME = 560;
  const base = () => new URL('ocr/', location.href).href;
  const sizeOf = s => [s.naturalWidth || s.videoWidth || s.width, s.naturalHeight || s.videoHeight || s.height];

  function init() {
    if (ready) return ready;
    ready = (async () => {
      if (!window.ort) throw new Error('ocr-missing');
      ort.env.wasm.wasmPaths = base(); ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;   // Android ilovada bir nechta yadro ort.env.wasm.proxy = false; ort.env.logLevel = 'error';
      const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
      det = await ort.InferenceSession.create(base() + 'det.onnx', o);
      rec = await ort.InferenceSession.create(base() + 'rec.onnx', o);
      const t = await (await fetch(base() + 'keys.txt')).text();
      keys = [''].concat(t.split('\n').map(x => x.replace(/\r$/, ''))); if (keys[keys.length - 1] === '') keys.pop(); keys.push(' ');
      const c = document.createElement('canvas'); c.width = 96; c.height = 32; await detect(c, 96); await read(c, { x0: 0, y0: 0, x1: 96, y1: 32 });   // qizdirish: birinchi o'qish kutilmasin
      return true;
    })();
    ready.catch(() => { ready = null; });
    return ready;
  }

  /* --- 1. Matn joyini topish (DB detektor) --- */
  async function detect(src, maxSide) {
    const [W0, H0] = sizeOf(src), sc = Math.min(1, maxSide / Math.max(W0, H0));
    const nw = Math.max(32, Math.round(W0 * sc / 32) * 32), nh = Math.max(32, Math.round(H0 * sc / 32) * 32);
    const c = document.createElement('canvas'); c.width = nw; c.height = nh; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, nw, nh);
    const d = x.getImageData(0, 0, nw, nh).data, n = nw * nh, f = new Float32Array(3 * n);
    for (let i = 0, j = 0; i < n; i++, j += 4) { f[i] = (d[j + 2] / 255 - .485) / .229; f[n + i] = (d[j + 1] / 255 - .456) / .224; f[2 * n + i] = (d[j] / 255 - .406) / .225; }
    const out = await det.run({ [det.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, nh, nw]) });
    const p = out[det.outputNames[0]].data;
    // bog'langan sohalar (8 qo'shni), har biriga chegara va o'rtacha ehtimollik
    const lab = new Int32Array(n), st = []; let cur = 0; const q = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      if (p[i] <= .3 || lab[i]) continue;
      cur++; let qh = 0, qt = 0; q[qt++] = i; lab[i] = cur; let x0 = nw, y0 = nh, x1 = 0, y1 = 0, a = 0, s = 0;
      while (qh < qt) {
        const k = q[qh++], ky = (k / nw) | 0, kx = k - ky * nw; a++; s += p[k];
        if (kx < x0) x0 = kx; if (kx > x1) x1 = kx; if (ky < y0) y0 = ky; if (ky > y1) y1 = ky;
        for (let dy = -1; dy <= 1; dy++) { const yy = ky + dy; if (yy < 0 || yy >= nh) continue; for (let dx = -1; dx <= 1; dx++) { const xx = kx + dx; if (xx < 0 || xx >= nw) continue; const m = yy * nw + xx; if (!lab[m] && p[m] > .3) { lab[m] = cur; q[qt++] = m; } } }
      }
      if (a < 10 || s / a < .5) continue;
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, u = a * 1.6 / (2 * (bw + bh)), rx = W0 / nw, ry = H0 / nh;
      st.push({ x0: Math.max(0, (x0 - u) * rx), y0: Math.max(0, (y0 - u) * ry), x1: Math.min(W0, (x1 + 1 + u) * rx), y1: Math.min(H0, (y1 + 1 + u) * ry), p: s / a });
    }
    return st;
  }

  /* --- 2. Qatorni o'qish (CTC) --- */
  async function read(src, b, padX = 0) {
    const [W0, H0] = sizeOf(src), h = b.y1 - b.y0;
    const x0 = Math.max(0, b.x0 - padX * h), x1 = Math.min(W0, b.x1 + padX * h), y0 = Math.max(0, b.y0 - padX * .4 * h), y1 = Math.min(H0, b.y1 + padX * .4 * h);
    const cw = x1 - x0, ch = y1 - y0; if (cw < 4 || ch < 4) return { t: '', c: 0 };
    const H = 48, W = Math.max(16, Math.min(640, Math.round(cw * H / ch)));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, x0, y0, cw, ch, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, n = W * H, f = new Float32Array(3 * n);
    for (let i = 0, j = 0; i < n; i++, j += 4) { f[i] = d[j + 2] / 127.5 - 1; f[n + i] = d[j + 1] / 127.5 - 1; f[2 * n + i] = d[j] / 127.5 - 1; }
    const o = (await rec.run({ [rec.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, H, W]) }))[rec.outputNames[0]];
    const [, T, C] = o.dims, a = o.data; let t = '', last = -1, ps = 0, np = 0;
    for (let i = 0; i < T; i++) { let bi = 0, bv = -1; for (let k = 0; k < C; k++) { const v = a[i * C + k]; if (v > bv) { bv = v; bi = k; } } if (bi !== last && bi !== 0) { t += keys[bi] || ''; ps += bv; np++; } last = bi; }
    return { t, c: np ? ps / np : 0 };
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


  /* --- 3. Topilgan yozuvlardan raqam yig'ish --- */
  // Raqam belgisi ba'zan ikki bo'lak bo'lib topiladi (hudud kodi «01» va «A 123 BC», yoki ikki qatorli belgi) — qo'shni bo'laklar ham birlashtiriladi.
  function groups(boxes) {
    const g = boxes.map(b => [b]);
    for (let i = 0; i < boxes.length; i++) for (let j = 0; j < boxes.length; j++) {
      if (i === j) continue; const a = boxes[i], b = boxes[j], ha = a.y1 - a.y0, hb = b.y1 - b.y0, hm = Math.max(ha, hb);
      const vov = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), gap = b.x0 - a.x1;
      if (vov > .5 * Math.min(ha, hb) && gap > -.3 * hm && gap < 1.6 * hm && Math.abs(ha - hb) < .6 * hm) g.push([a, b]);          // yonma-yon
      const hov = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), vg = b.y0 - a.y1;
      if (hov > .4 * Math.min(a.x1 - a.x0, b.x1 - b.x0) && vg > -.3 * hm && vg < .8 * hm) g.push([a, b]);                         // ustma-ust
    }
    return g;
  }
  async function platesFrom(src, boxes, inBase, opt = {}) {
    const [W0, H0] = sizeOf(src), found = new Map(), raw = [];
    const cand = boxes.filter(b => { const w = b.x1 - b.x0, h = b.y1 - b.y0, r = w / h; return h >= 8 && r > .8 && r < 16; })
      .sort((a, b) => b.p * (b.x1 - b.x0) - a.p * (a.x1 - a.x0)).slice(0, opt.max || 24);
    const txt = new Map();
    for (const b of cand) {
      const pads = opt.fast ? [.2] : [0, .25], rs = [];
      for (const pd of pads) rs.push(await read(src, b, pd));
      txt.set(b, rs); raw.push(rs.map(r => r.t).join('/'));
    }
    for (const g of groups(cand)) {
      const lists = g.map(b => txt.get(b) || []); if (lists.some(l => !l.length)) continue;
      const texts = g.length === 1 ? lists[0] : lists[0].flatMap(a => lists[1].map(b => ({ t: a.t + b.t, c: Math.min(a.c, b.c) })));
      const box = { x: Math.min(...g.map(b => b.x0)), y: Math.min(...g.map(b => b.y0)), w: 0, h: 0 }; box.w = Math.max(...g.map(b => b.x1)) - box.x; box.h = Math.max(...g.map(b => b.y1)) - box.y;
      const votes = new Map();
      for (const r of texts) for (const c of candidates(r.t, inBase).slice(0, 2)) {
        const s = c.s + r.c * 12 - (g.length > 1 ? 2 : 0), o = votes.get(c.k); votes.set(c.k, o ? { s: Math.max(o.s, s) + 4, n: o.n + 1 } : { s, n: 1 });
      }
      for (const [k, v] of votes) { if (v.s < 25) continue; const o = found.get(k); if (!o || o.s < v.s) found.set(k, { k, s: v.s, box }); }
    }
    // bir joydagi bir-birini qoplagan nomzodlardan eng yaxshisi qoladi
    const list = [...found.values()].sort((a, b) => b.s - a.s), keep = [];
    for (const it of list) { const b = it.box; if (keep.some(o => { const ix = Math.min(b.x + b.w, o.box.x + o.box.w) - Math.max(b.x, o.box.x), iy = Math.min(b.y + b.h, o.box.y + o.box.h) - Math.max(b.y, o.box.y); return ix > 0 && iy > 0 && ix * iy > .4 * Math.min(b.w * b.h, o.box.w * o.box.h); })) continue; keep.push(it); }
    return { list: keep, raw };
  }

  async function lock(fn, wait) {
    if (busy && !wait) return null;
    while (busy) await new Promise(r => setTimeout(r, 25));
    busy = true; try { await init(); return await fn(); } finally { busy = false; }
  }

  /* Galereya rasmi yoki suratga olingan kadr: barcha raqamlar */
  function readImage(img, inBase, onStep) {
    return lock(async () => {
      const [W0, H0] = sizeOf(img), raw = [];
      onStep?.(.1);
      // 1-o'tish: tez (960 px, bitta o'qish). Ishonchli raqam topilsa — darhol javob.
      let boxes = await detect(img, 640); onStep?.(.35);
      let r = await platesFrom(img, boxes, inBase, { fast: true, max: 16 }); raw.push(...r.raw); onStep?.(.6);
      const sure = x => x.s >= 40 || (inBase && inBase(x.k));
      if (!r.list.length || !r.list.every(sure)) {   // 2-o'tish: aniqroq (1280 px, ikki xil kesish)
        boxes = await detect(img, 1280); const r2 = await platesFrom(img, boxes, inBase); raw.push(...r2.raw); onStep?.(.85);
        if (r2.list.length >= r.list.length) r = r2;
      }
      if (!r.list.length && Math.max(W0, H0) > 1400) {   // kichik raqamlar uchun kattaroq o'lchamda yana bir marta
        boxes = await detect(img, 1920); const r3 = await platesFrom(img, boxes, inBase); raw.push(...r3.raw); r = r3;
      }
      onStep?.(1);
      return { best: r.list[0] || null, all: r.list, raw: raw.join(' | ') };
    }, true);
  }

  /* Jonli kamera kadri: tez, bitta o'tish */
  function readFrame(src, inBase) {
    return lock(async () => {
      const boxes = await detect(src, FRAME);
      const r = await platesFrom(src, boxes, inBase, { fast: true, max: 6 });
      return { best: r.list[0] || null, all: r.list, raw: r.raw.join(' | ') };
    }, false);
  }

  return { init, readImage, readFrame, candidates, get busy() { return busy; }, get ready() { return !!det; } };
})();
