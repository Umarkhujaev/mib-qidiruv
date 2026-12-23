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
  let det = null, rec = null, keys = null, ready = null, busy = false, FRAME = 480, THREADS = 1;
  const base = () => new URL('ocr/', location.href).href;
  const sizeOf = s => [s.naturalWidth || s.videoWidth || s.width, s.naturalHeight || s.videoHeight || s.height];

  function init() {
    if (ready) return ready;
    ready = (async () => {
      if (!window.ort) throw new Error('ocr-missing');
      // O'qish alohida oqimda (Web Worker) — kamera tasviri va tugmalar qotmaydi.
      // Bir nechta yadro faqat sahifa izolyatsiyalangan bo'lsa (Android ilova) va avval xato bermagan bo'lsa.
      let mt = false; try { mt = !!self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined' && !localStorage.getItem('mibq.ort1'); } catch { }
      ort.env.wasm.wasmPaths = base(); ort.env.wasm.numThreads = mt ? Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
      ort.env.wasm.proxy = true; ort.env.logLevel = 'error'; THREADS = ort.env.wasm.numThreads;
      const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
      det = await ort.InferenceSession.create(base() + 'det.onnx', o);
      rec = await ort.InferenceSession.create(base() + 'rec.onnx', o);
      const t = await (await fetch(base() + 'keys.txt')).text();
      keys = [''].concat(t.split('\n').map(x => x.replace(/\r$/, ''))); if (keys[keys.length - 1] === '') keys.pop(); keys.push(' ');
      const c = document.createElement('canvas'); c.width = 96; c.height = 32; await detect(c, 96); await read(c, { x0: 0, y0: 0, x1: 96, y1: 32 });   // qizdirish: birinchi o'qish kutilmasin
      return true;
    })();
    ready.catch(() => { ready = null; try { if (THREADS > 1) localStorage.setItem('mibq.ort1', '1'); } catch { } });   // ko'p oqim ishlamasa — keyingi ochilishda bitta oqim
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



  /* --- 0. Tez yo'l: raqam belgisini klassik usulda topish (~20 ms) ---
     Belgi — oq fonda qora belgilar qatori: gorizontal keskin o'tishlar zich joylashgan to'rtburchak.
     Shunday joylar topiladi va faqat ular neyron tanib oluvchi bilan o'qiladi (detektor kerak bo'lmaydi). */
  function findPlates(src, max = 6, maxSide = 900) {
    const [SW, SH] = sizeOf(src), sc = Math.min(1, maxSide / Math.max(SW, SH)), W = Math.max(40, Math.round(SW * sc)), H = Math.max(40, Math.round(SH * sc));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, n = W * H, g = new Uint8Array(n);
    for (let i = 0; i < n; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 151 + d[i * 4 + 2] * 28) >> 8;
    const E = new Uint8Array(n);
    for (let y = 0; y < H; y++) for (let xx = 1; xx < W; xx++) { const i = y * W + xx; if (Math.abs(g[i] - g[i - 1]) > 34) E[i] = 1; }
    const r = Math.max(3, Math.round(W / 90)), D = new Uint8Array(n), pre = new Int32Array(W + 1);
    for (let y = 0; y < H; y++) {
      pre[0] = 0; for (let xx = 0; xx < W; xx++) pre[xx + 1] = pre[xx] + E[y * W + xx];
      for (let xx = 0; xx < W; xx++) { const a = Math.max(0, xx - r), b = Math.min(W, xx + r + 1); if (pre[b] - pre[a] >= 3) D[y * W + xx] = 1; }
    }
    const lab = new Uint8Array(n), st = [], out = [];
    for (let i = 0; i < n; i++) {
      if (!D[i] || lab[i]) continue;
      let minx = W, maxx = 0, miny = H, maxy = 0, cnt = 0; st.push(i); lab[i] = 1;
      while (st.length) { const j = st.pop(), jx = j % W, jy = (j / W) | 0; cnt++; if (jx < minx) minx = jx; if (jx > maxx) maxx = jx; if (jy < miny) miny = jy; if (jy > maxy) maxy = jy;
        if (jx > 0 && D[j - 1] && !lab[j - 1]) { lab[j - 1] = 1; st.push(j - 1); } if (jx < W - 1 && D[j + 1] && !lab[j + 1]) { lab[j + 1] = 1; st.push(j + 1); }
        if (jy > 0 && D[j - W] && !lab[j - W]) { lab[j - W] = 1; st.push(j - W); } if (jy < H - 1 && D[j + W] && !lab[j + W]) { lab[j + W] = 1; st.push(j + W); } }
      const bw = maxx - minx + 1, bh = maxy - miny + 1, ar = bw / bh, fill = cnt / (bw * bh);
      if (ar < .6 || ar > 10 || bh < 5 || bh > H * .3 || bw < 5 || bw > W * .9 || fill < .4) continue;
      let e = 0; for (let y = miny; y <= maxy; y++) for (let xx = minx; xx <= maxx; xx++) e += E[y * W + xx];
      const dens = e / (bw * bh); if (dens < .07 || dens > .6) continue;
      out.push({ x: minx, y: miny, w: bw, h: bh, score: dens * fill });
    }
    out.sort((a, b) => a.x - b.x);   // bir qatordagi bo'laklar (hudud kodi | raqam) birlashtiriladi
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j]; if (!a || !b) continue;
      const ov = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), hh = Math.max(a.h, b.h), gap = b.x - (a.x + a.w);
      if (ov > hh * .5 && Math.min(a.h, b.h) > hh * .55 && gap < hh * 1.4 && (b.x + b.w - a.x) / hh < 9) {
        out[i] = { x: a.x, y: Math.min(a.y, b.y), w: Math.max(a.x + a.w, b.x + b.w) - a.x, h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y), score: a.score + b.score }; out[j] = null;
      }
    }
    const all = out.filter(Boolean).filter(o => { const ar = o.w / o.h; return ar >= 2 && ar <= 10 && o.w >= W * .03; })
      .map(o => { const ar = o.w / o.h; return { ...o, score: o.score * Math.min(1, o.w / (W * .08)) / (1 + Math.abs(Math.log(ar / 4.6))) }; })
      .sort((a, b) => b.score - a.score);
    const keep = [];
    for (const o of all) { if (keep.some(k => !(o.x > k.x + k.w || o.x + o.w < k.x || o.y > k.y + k.h || o.y + o.h < k.y))) continue; keep.push(o); if (keep.length >= max) break; }
    // o'qish uchun chegara (asl o'lchamda), chap tomonda hudud kodi uchun zaxira
    const top = keep[0]?.score || 1;
    return keep.map(o => { const lx = o.w * (o.w / o.h < 4 ? .35 : .1); return { rel: o.score / top, x0: Math.max(0, (o.x - lx) / sc), y0: Math.max(0, (o.y - o.h * .3) / sc), x1: Math.min(SW, (o.x + o.w + o.w * .08) / sc), y1: Math.min(SH, (o.y + o.h * 1.3) / sc), p: .9, q: 1 }; });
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
    let cand = boxes.filter(b => { const w = b.x1 - b.x0, h = b.y1 - b.y0, r = w / h; return h >= 8 && r > .8 && r < 16; });
    if (!opt.keepOrder) cand.sort((a, b) => b.p * (b.x1 - b.x0) - a.p * (a.x1 - a.x0));
    cand = cand.slice(0, opt.max || 24);
    const txt = new Map(); let nRead = 0, nSure = 0;
    for (const b of cand) {
      if (opt.stop && nSure && nRead >= opt.stop && (b.rel ?? 0) < .55) break;   // ishonchli raqam topildi, qolganlari zaif — o'qimaymiz
      const pads = opt.fast ? [.2] : [0, .25], rs = [];
      for (const pd of pads) rs.push(await read(src, b, pd));
      txt.set(b, rs); raw.push(rs.map(r => r.t).join('/')); nRead++;
      if (opt.stop && rs.some(r => candidates(r.t, inBase).slice(0, 1).some(c => sure({ s: c.s + r.c * 12, k: c.k }, inBase)))) nSure++;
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

  /* Galereya rasmi yoki suratga olingan kadr */
  const SURE = 37; const sure = (x, inBase) => x.s >= SURE || (inBase && inBase(x.k));   // aniq qolip + to'g'ri hudud kodi
  function prepSrc(img) {   // juda katta suratni (12 MP) bir marta 2000 px ga kichraytiramiz — keyingi barcha amallar tezroq
    const [W0, H0] = sizeOf(img), k = Math.min(1, 2000 / Math.max(W0, H0)); if (k >= 1) return { src: img, k: 1 };
    const c = document.createElement('canvas'); c.width = Math.round(W0 * k); c.height = Math.round(H0 * k); c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height); return { src: c, k };
  }
  const scaleOut = (r, k) => k === 1 ? r : { ...r, list: r.list.map(x => ({ ...x, box: { x: x.box.x / k, y: x.box.y / k, w: x.box.w / k, h: x.box.h / k } })) };
  function readImage(img, inBase, onStep) {
    return lock(async () => {
      const { src, k } = prepSrc(img), [W0, H0] = sizeOf(src), raw = [];
      onStep?.(.1);
      // 1) tez yo'l: belgini klassik usulda topib, faqat o'sha joyni o'qish
      let r = await platesFrom(src, findPlates(src, 6), inBase, { fast: true, max: 6, keepOrder: true, stop: 2 }); raw.push(...r.raw); onStep?.(.3);
      // 2) neyron detektor (640 px), 3) aniqroq (1280 px), 4) kichik raqamlar uchun 1920 px
      const multi = r.list.length >= 2;   // bir nechta mashina — to'liqroq qidiramiz (aniq o'tish), natijalar birlashtiriladi
      const union = (a, b) => { const m = new Map(); for (const x of [...a.list, ...b.list]) { const o = m.get(x.k); if (!o || o.s < x.s) m.set(x.k, x); } return { list: [...m.values()].sort((p, q) => q.s - p.s), raw: [] }; };
      for (const [ms, fast] of [[640, true], [1280, false], [1920, false]]) {
        if (!multi && r.list.length && r.list.every(x => sure(x, inBase))) break;
        if (multi && ms === 640) continue;
        if (ms === 1920 && (r.list.length || Math.max(W0, H0) < 1400)) break;
        const r2 = await platesFrom(src, await detect(src, ms), inBase, fast ? { fast: true, max: 16 } : {}); raw.push(...r2.raw);
        r = union(r, r2);
        onStep?.(ms === 640 ? .55 : .85);
        if (multi) break;
      }
      onStep?.(1);
      r = scaleOut(r, k);
      return { best: r.list[0] || null, all: r.list, raw: raw.join(' | ') };
    }, true);
  }

  /* Jonli kamera kadri: faqat nishon atrofidagi qism o'qiladi (tez) */
  let fno = 0;
  function readFrame(src, inBase, roi) {
    return lock(async () => {
      const [VW, VH] = sizeOf(src); const [rx, ry, rw, rh] = roi || [0, 0, VW, VH];
      const c = document.createElement('canvas'), k = Math.min(1, 960 / Math.max(rw, rh)); c.width = Math.max(32, Math.round(rw * k)); c.height = Math.max(32, Math.round(rh * k));
      c.getContext('2d', { willReadFrequently: true }).drawImage(src, rx, ry, rw, rh, 0, 0, c.width, c.height);   // kadrning bir lahzalik nusxasi (protsessor xotirasida — keyingi o'qishlar tez)
      let r = await platesFrom(c, findPlates(c, 4, 640), inBase, { fast: true, max: 4, keepOrder: true, stop: 1 });
      if (!(r.list[0] && sure(r.list[0], inBase)) && (fno++ % 2 === 0 || !r.list.length)) {
        const r2 = await platesFrom(c, await detect(c, FRAME), inBase, { fast: true, max: 5 });
        if (r2.list.length && (!r.list.length || r2.list[0].s > r.list[0].s)) r = r2;
      }
      const map = x => ({ ...x, box: { x: rx + x.box.x / k, y: ry + x.box.y / k, w: x.box.w / k, h: x.box.h / k } });
      const list = r.list.map(map);
      return { best: list[0] || null, all: list, raw: r.raw.join(' | ') };
    }, false);
  }

  return { init, readImage, readFrame, candidates, findPlates, get threads() { return THREADS; }, get busy() { return busy; }, get ready() { return !!det; } };
})();
