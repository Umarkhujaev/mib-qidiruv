'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ic = (n, s = 20) => `<svg width="${s}" height="${s}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const pad = n => String(n).padStart(2, '0');
const dmy = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const isoTxt = s => { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const store = { get(k, d) { try { const v = localStorage.getItem('mibq.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('mibq.' + k, JSON.stringify(v)); } catch { } } };

/* ---------- Til ---------- */
const LANGS = [['uz', 'O‘zbekcha', 'Lotin yozuvi', 'UZ'], ['uzc', 'Ўзбекча', 'Кирилл ёзуви', 'ЎЗ'], ['ru', 'Русский', 'Русский язык', 'RU']];
function cyr(s) {
  const out = []; const parts = s.split(/(\[\[.*?\]\]|\{\d+\}|https?:\S+)/);
  for (const p of parts) {
    if (/^\[\[|^\{\d+\}$|^https?:/.test(p)) { out.push(p); continue; }
    let r = p.replace(/(^|[\s«(“"—-])E/g, '$1Э').replace(/(^|[\s«(“"—-])e/g, '$1э');
    const M = [['O‘', 'Ў'], ['o‘', 'ў'], ['G‘', 'Ғ'], ['g‘', 'ғ'], ['SH', 'Ш'], ['Sh', 'Ш'], ['sh', 'ш'], ['CH', 'Ч'], ['Ch', 'Ч'], ['ch', 'ч'], ['YO', 'Ё'], ['Yo', 'Ё'], ['yo', 'ё'], ['YU', 'Ю'], ['Yu', 'Ю'], ['yu', 'ю'], ['YA', 'Я'], ['Ya', 'Я'], ['ya', 'я'], ['YE', 'Е'], ['Ye', 'Е'], ['ye', 'е'], ['’', 'ъ'], ['ʼ', 'ъ']];
    for (const [a, b] of M) r = r.split(a).join(b);
    const L = { a: 'а', b: 'б', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з', c: 'с', w: 'в' };
    r = r.replace(/[A-Za-z]/g, c => { const l = L[c.toLowerCase()]; return !l ? c : c === c.toLowerCase() ? l : l.toUpperCase(); });
    out.push(r);
  }
  return out.join('');
}
const memo = {};
function tr(k, ...a) {
  const e = T[k]; let s = !e ? k : S.lang === 'ru' ? e[1] : e[0];
  if (S.lang === 'uzc' && e) s = memo[k] || (memo[k] = cyr(e[0]));
  s = s.replace(/\[\[(.*?)\]\]/g, '$1');
  return a.length ? s.replace(/\{(\d+)\}/g, (_, i) => a[i]) : s;
}
const L2 = pair => { const s = S.lang === 'ru' ? pair[1] : pair[0]; return (S.lang === 'uzc' ? cyr(s) : s).replace(/\[\[(.*?)\]\]/g, '$1'); };

/* ---------- Ovoz va tebranish ---------- */
const SFX = (() => {
  let ctx;
  const ac = () => { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  function tone(f, t0, dur, type = 'sine', vol = .08, f2) {
    const c = ac(); if (!c) return; const t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .03);
  }
  function noise(t0, dur, vol, f) {
    const c = ac(); if (!c) return; const t = c.currentTime + t0, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = .9; g.gain.value = vol;
    s.connect(fl).connect(g).connect(c.destination); s.start(t);
  }
  const on = () => S.sound;
  return {
    tap: () => on() && tone(2200, 0, .025, 'sine', .025),
    key: () => on() && tone(1400, 0, .035, 'triangle', .04),
    nav: () => on() && tone(900, 0, .05, 'sine', .03, 1300),
    ok: () => on() && (tone(660, 0, .14, 'sine', .08), tone(990, .09, .26, 'sine', .08)),
    login: () => on() && (tone(523, 0, .12, 'sine', .07), tone(784, .08, .14, 'sine', .07), tone(1046, .16, .3, 'sine', .06)),
    alert: () => on() && [0, .22, .44].forEach(t => { tone(988, t, .16, 'square', .045, 830); tone(494, t, .16, 'sine', .05); }),
    err: () => on() && (tone(220, 0, .14, 'sawtooth', .04, 160), tone(180, .12, .2, 'sawtooth', .035, 120)),
    shutter: () => on() && (noise(0, .05, .5, 3200), noise(.06, .06, .35, 1800)),
    bio: () => on() && tone(1200, 0, .08, 'sine', .05, 1800)
  };
})();
const buzz = p => { if (S.vib) try { navigator.vibrate?.(p); } catch { } };

/* ---------- Ma’lumotlar ---------- */
const PERMS = ['search', 'details', 'journal_own', 'journal_all', 'base', 'users', 'roles', 'settings'];
const ROLES0 = [
  { id: 'admin', sys: true, perms: PERMS.slice() },
  { id: 'chief', perms: ['search', 'details', 'journal_all'] },
  { id: 'officer', perms: ['search', 'details', 'journal_own'] },
  { id: 'viewer', perms: ['search'] }
];
const DEMO_PW = { admin: 'Admin2026', nazorat: 'Nazorat2026', ijrochi: 'Ijro2026', tekshiruv: 'Tekshir2026' };
const USERS0 = [
  { id: 1, login: 'admin', name: 'G‘aniyev Axrorjon Komilboy o‘g‘li', title: 'Tizim administratori', dept: 'Viloyat boshqarmasi', role: 'admin', until: '2027-12-31', status: 'active', must: false, last: null, fails: 0, c: 0 },
  { id: 2, login: 'nazorat', name: 'Karimova Nodira Akmalovna', title: 'Bo‘lim boshlig‘i', dept: 'Namangan sh. bo‘limi', role: 'chief', until: '2027-12-31', status: 'active', must: false, last: null, fails: 0, c: 1 },
  { id: 3, login: 'ijrochi', name: 'To‘xtasinov Jasur Ilhomovich', title: 'Davlat ijrochisi', dept: 'Namangan sh. bo‘limi', role: 'officer', until: '2027-06-30', status: 'active', must: false, last: null, fails: 0, c: 2 },
  { id: 4, login: 'tekshiruv', name: 'Rahimov Bekzod Olimovich', title: 'Stajyor', dept: 'Pop t. bo‘limi', role: 'viewer', until: '2027-03-31', status: 'active', must: false, last: null, fails: 0, c: 3 }
];
let PW = {};   // login -> { s: tuz, h: PBKDF2-SHA256 xesh }; ochiq parol hech qayerda saqlanmaydi
/* --- parol xeshi (qurilmada) --- */
function sha256hex(str) { // zaxira: WebCrypto bo'lmasa
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const b = new TextEncoder().encode(str), l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n); m.set(b); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8); let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]; const w = new Uint32Array(64);
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < n; o += 64) { for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4); for (let i = 16; i < 64; i++) { const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, bb, c, d, e, f, g, h] = H; for (let i = 0; i < 64; i++) { const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0; }
    H = H.map((x, i) => (x + [a, bb, c, d, e, f, g, h][i]) | 0); }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
async function pwHash(p, salt) {
  try { if (crypto?.subtle) { const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(p), 'PBKDF2', false, ['deriveBits']); const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode(salt), iterations: 60000 }, k, 256); return 'p2$' + [...new Uint8Array(bits)].map(x => x.toString(16).padStart(2, '0')).join(''); } } catch { }
  let h = p + salt; for (let i = 0; i < 3000; i++) h = sha256hex(h + salt); return 's2$' + h;
}
const newSalt = () => { const a = new Uint8Array(16); (crypto?.getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256)); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
async function setPw(login, p) { const s = newSalt(); PW[login] = { s, h: await pwHash(p, s) }; saveAuth(); }
async function setPwFor(login, p) {   // administrator boshqa xodimga parol beradi: avval xodim hujjati serverga yetishi kerak
  await setPw(login, p); if (!SV.tok) return;
  await svSync(true); const r = await api('setpw', { login, password: p }); if (!r.ok) toast(tr(r.net ? 'svFail' : 'svLater'), 'alert');
}
async function checkPw(login, p) { const r = PW[login]; if (!r || !r.h) return false; return (await pwHash(p, r.s)) === r.h; }
/* --- foydalanuvchilar, rollar, sozlamalar va jurnal qurilmada saqlanadi --- */
let saveT;
function saveAuth() { clearTimeout(saveT); saveT = setTimeout(() => store.set('auth', { v: 1, users: S.users, roles: S.roles, nextId: S.nextId, cfg: S.cfg, pw: PW }), 120); }
function saveWork() { store.set('work', { log: S.log, acts: S.acts }); }
async function loadAuth() {
  const a = store.get('auth', null);
  if (a && Array.isArray(a.users) && a.users.length && a.pw) { S.users = a.users; S.roles = a.roles || S.roles; S.nextId = a.nextId || S.nextId; S.cfg = Object.assign(S.cfg, a.cfg || {}); PW = a.pw; S.users.forEach(u => { if (u.login === 'admin' && u.name === 'Aliyev Sherzod Baxtiyorovich') u.name = USERS0[0].name; }); }
  else { PW = {}; for (const [lg, p] of Object.entries(DEMO_PW)) { const s = newSalt(); PW[lg] = { s, h: await pwHash(p, s) }; } saveAuth(); }
  const w = store.get('work', null); if (w) { if (Array.isArray(w.log)) S.log = w.log; if (Array.isArray(w.acts)) S.acts = w.acts; }
}

const prefs = store.get('prefs', {});
const S = {
  lang: prefs.lang || null, season: prefs.season || 'auto', recent: prefs.recent || [], acts: [], sound: prefs.sound ?? true, vib: prefs.vib ?? true, lastLogin: prefs.lastLogin || '',
  view: 'splash', stack: [], me: null,
  roles: ROLES0.map(r => ({ ...r, perms: r.perms.slice() })), users: USERS0.map(u => ({ ...u })), nextId: 5,
  base: { cols: [], rows: [], pc: 0, file: '', loaded: '', by: '', until: addDays(30) },
  log: [], cfg: { autolock: 5, attempts: 5, org: '', logo: '' },
  car: 0, cam: 'live', photo: '', torch: false, res: null, gt: 0, uid: 0, rid: '', jf: 'all', uq: '', imp: null, form: {}
};

const user = id => S.users.find(u => u.id === id);
const me = () => user(S.me);
const roleOf = u => S.roles.find(r => r.id === u?.role);
const can = p => !!roleOf(me())?.perms.includes(p);
const roleName = id => { const r = S.roles.find(x => x.id === id); return r?.name || tr('r_' + id); };
const initials = n => n.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const ustat = u => u.status === 'blocked' ? 'blocked' : u.until < iso(new Date()) ? 'expired' : u.must ? 'pending' : 'active';
const statChip = u => ({ active: `<span class="chip g"><i></i>${tr('active')}</span>`, blocked: `<span class="chip r"><i></i>${tr('blockedS')}</span>`, expired: `<span class="chip y"><i></i>${tr('expiredS')}</span>`, pending: `<span class="chip b"><i></i>${tr('pending')}</span>` }[ustat(u)]);
const activeAdmins = () => S.users.filter(u => u.role === 'admin' && u.status === 'active').length;

/* ---------- Raqam ---------- */
const key = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
function fmt(k) {
  let m = k.match(/^(\d{2})([A-Z])(\d{3})([A-Z]{2})$/); if (m) return [m[1], `${m[2]} ${m[3]} ${m[4]}`];
  m = k.match(/^(\d{2})(\d{3})([A-Z]{3})$/); if (m) return [m[1], `${m[2]} ${m[3]}`];
  return [k.slice(0, 2), k.slice(2)];
}
const pretty = k => fmt(k).join(' ');
const plate = (k, cls = '') => { const [a, b] = fmt(k); return `<span class="pl ${cls}"><span>${esc(a)}</span><span>${esc(b)}</span><em>UZ</em></span>`; };
const isPlate = k => /^\d{2}[A-Z]\d{3}[A-Z]{2}$|^\d{5}[A-Z]{3}$/.test(k);
const baseOk = () => S.base.rows.length > 0;
const expired = () => iso(new Date()) > S.base.until;
let IDX = null;   // raqam -> yozuvlar (tez qidirish uchun indeks)
function baseIdx() {
  const b = S.base, sig = b.rows.length + '|' + b.pc + '|' + b.file + '|' + b.loaded;
  if (IDX && IDX.sig === sig && IDX.rows === b.rows) return IDX.m;
  const m = new Map(); for (const r of b.rows) { const k = key(r[b.pc]); if (!k) continue; const a = m.get(k); a ? a.push(r) : m.set(k, [r]); }
  IDX = { sig, rows: b.rows, m }; return m;
}
const findRecs = k => baseIdx().get(k) || [];
const inBase = k => findRecs(k).length > 0;
const NEAR_CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function near(k) {   // bitta belgi farq qiladigan raqamlar — indeks bo'yicha, ro'yxat katta bo'lsa ham tez
  const m = baseIdx(), out = [];
  for (let i = 0; i < k.length && out.length < 4; i++) for (const c of NEAR_CH) { if (c === k[i]) continue; const v = k.slice(0, i) + c + k.slice(i + 1); if (m.has(v)) { out.push(v); if (out.length >= 4) break; } }
  return out;
}
function cellTxt(col, v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number' && /summa|qarz|сумм/i.test(col)) return v.toLocaleString('ru-RU').replace(/,/g, ' ') + ' ' + tr('sumLbl');
  return String(v);
}

/* ---------- Ko‘rinishlar ---------- */
const mark = (s = 22) => `<span class="mark">${S.cfg.logo ? `<img src="${S.cfg.logo}" alt="${esc(tr('orgLogo'))}">` : `<img class="appic" src="img/icon.png" alt="">`}</span>`;
const backHd = title => `<button class="ib" data-a="back" aria-label="${esc(tr('back'))}">${ic('back')}</button><div class="ttl"><b>${esc(title)}</b></div>`;
const tabHd = (title, sub) => `<div class="ttl"><b style="font-size:21px">${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
const TABS = [['admin', 'admin', 'tAdmin'], ['journal', 'list', 'tJournal'], ['scan', 'cam', 'tCam'], ['guide', 'book', 'tGuide'], ['profile', 'user', 'tProfile']];

const V = {
  lang: { hd: () => '', body: () => `<div class="auth st"><div class="top">${mark(44)}<h1>MIB Qidiruv</h1><p>${esc(tr('tagline'))}</p></div>
<h2 class="gh" style="font-size:18px">${esc(tr('chooseLang'))}</h2><p class="gp">${esc(tr('langHint'))}</p>
<div class="langs">${LANGS.map(([c, n, s, a]) => `<button data-a="setlang" data-l="${c}" aria-pressed="${S.lang === c}"><span class="ab">${a}</span><span><b>${n}</b><small>${s}</small></span><span class="tick">${ic('check', 14)}</span></button>`).join('')}</div>
<div class="bottom"><button class="btn" data-a="langok">${esc(tr('cont'))}${ic('go', 18)}</button></div></div>` },

  login: { hd: () => '', body: () => {
    const last = S.users.find(u => u.login === S.lastLogin && u.status === 'active');
    const f = S.form;
    return `<div class="auth st"><div class="top"><span class="seas">${ic(seasonIcon(season()), 15)}${esc(tr('seasonChip', tr('s_' + season()), duskTxt()))}</span>${mark(44)}<h1>${esc(tr('signin'))}</h1>${S.cfg.org ? `<p class="org">${esc(S.cfg.org)}</p>` : ''}<p>${esc(tr('signinSub'))}</p></div>
${last && f.quick !== false ? `<div class="who"><span class="av c${last.c % 4}">${initials(last.name)}</span><div class="tx"><b>${esc(last.name)}</b><small>${esc(roleName(last.role))} · <i class="bx">${esc(last.login)}</i></small></div><button data-a="otheruser">${esc(tr('otherUser'))}</button></div>` : ''}
<form data-f="login" novalidate id="lf">
${last && f.quick !== false ? `<input type="hidden" id="lg" value="${esc(last.login)}">` : `<label class="lbl" for="lg">${esc(tr('login'))}</label><input class="field sec" id="lg" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(f.lg || '')}">`}
<label class="lbl" for="pw" style="margin-top:12px">${esc(tr('password'))}</label>
<div class="pwbox"><input class="field sec" id="pw" type="password" autocomplete="current-password" value="${esc(f.pw || '')}"><button type="button" data-a="eye" data-t="pw" aria-label="${esc(tr('showPw'))}">${ic('eye2')}</button></div>
<p class="err" id="lerr" role="alert">${esc(f.err || '')}</p>
<button class="btn" id="lbtn">${esc(tr('enter'))}</button></form>
<div class="bottom">${last && f.quick !== false ? `<button class="bio" data-a="bio">${ic('finger', 24)}${esc(tr('bio'))}</button>` : ''}
<span class="demo">${esc(tr('demoNote'))}</span></div></div>`;
  } },

  newpw: { hd: () => '', body: () => `<div class="auth st"><div class="top"><span class="empty" style="padding:0"><span class="big">${ic('key', 32)}</span></span><h1 style="font-size:21px">${esc(tr('newPwTitle'))}</h1><p>${esc(tr('newPwSub'))}</p></div>
<form data-f="newpw" novalidate><label class="lbl" for="np1">${esc(tr('newPw'))}</label><div class="pwbox"><input class="field" id="np1" type="password" autocomplete="new-password"><button type="button" data-a="eye" data-t="np1" aria-label="${esc(tr('showPw'))}">${ic('eye2')}</button></div>
<label class="lbl" for="np2" style="margin-top:12px">${esc(tr('newPw2'))}</label><input class="field" id="np2" type="password" autocomplete="new-password">
<p class="err" id="nperr">${esc(tr('pwRule'))}</p><button class="btn" style="margin-top:6px">${esc(tr('save'))}</button></form></div>` },

  scan: { tab: 1, hd: () => '', body: () => {
    if (!can('search')) return `<div class="blocked">${bigIc('lock')}<h2>${esc(tr('noSearchPerm'))}</h2><p>${esc(tr('noSearchPermSub'))}</p></div>`;
    if (!baseOk()) return `<div class="blocked">${bigIc('db')}<h2>${esc(tr('noBase'))}</h2><p>${esc(tr('noBaseSub'))}</p>${can('base') ? `<button class="btn sm" data-a="go" data-v="base">${esc(tr('base'))}</button>` : ''}</div>`;
    if (expired()) return `<div class="blocked">${bigIc('clock')}<h2>${esc(tr('expiredBase'))}</h2><p>${esc(tr('expiredBaseSub', isoTxt(S.base.until)))}</p>${can('base') ? `<button class="btn sm" data-a="go" data-v="base">${esc(tr('base'))}</button>` : ''}</div>`;
    const c = CARS[S.car], md = S.cam;
    return `<div class="scan"><div class="cam ${S.torch ? 'torch' : ''} m-${md}" id="cam">
<div class="feed" id="feed">${md === 'sample' ? `<img src="${c.src}" alt="" id="camimg">` : md === 'photo' ? `<img src="${S.photo}" alt="" id="camimg">` : `<video id="vid" playsinline muted autoplay></video>`}<div class="det" id="det"><span class="tag"><span>${md === 'sample' ? esc(pretty(c.p)) : ''}</span><small>${md === 'sample' ? '98%' : ''}</small></span><span class="laser"></span></div></div>
<div class="camerr" id="camerr" hidden><span class="big">${ic('cam', 30)}</span><b></b><p></p><div class="row2"><button class="btn sm" data-a="gallery">${esc(tr('gallery'))}</button><button class="btn sm ghost" data-a="manual">${esc(tr('manualShort'))}</button></div><button class="link" data-a="samples">${esc(tr('useSamples'))}</button></div>
<div class="vig"></div><div class="sweep"></div><div class="reticle"></div><div class="torchglow"></div><div class="flash"></div><i class="blade t"></i><i class="blade b"></i>
<div class="camtop"><div class="ttl">${mark(19)}<b>MIB Qidiruv</b></div><span class="offc" id="netc" data-s="${SV.st}">${netBadge()}</span>${(() => { const dl = Math.ceil((new Date(S.base.until) - new Date(iso(new Date()))) / 864e5); return dl <= 7 ? `<span class="valid warn"><i></i>${esc(tr('daysLeft', dl))}</span>` : `<span class="valid"><i></i>${esc(tr('until', isoTxt(S.base.until)))}</span>`; })()}</div>
<p class="aim" id="aim"><i></i><span>${esc(tr('aim'))}</span></p>
<p class="busytag"><span class="spin"></span><span id="busyt">${esc(tr('checking'))}</span></p>
<p class="darkhint" id="darkhint" hidden>${ic('torch', 14)}<span></span></p>
${md === 'sample' ? `<div class="frames"><button data-a="car" data-d="-1" aria-label="‹">${ic('back', 16)}</button><span>${esc(tr('sample', S.car + 1, CARS.length))}</span><button data-a="car" data-d="1" aria-label="›">${ic('go', 16)}</button></div>` : ''}
${md !== 'live' ? `<button class="tolive" data-a="livecam">${ic('cam', 16)}${esc(tr('backToCam'))}</button>` : `<p class="ocrst" id="ocrst"><i></i><span>${esc(tr('ocrLoading'))}</span></p>`}</div>
<div class="ctrl"><button class="cb" data-a="gallery"><span class="ib">${ic('img', 22)}</span>${esc(tr('gallery'))}</button>
<button class="shut" data-a="shoot" aria-label="${esc(tr('shoot'))}"></button>
<button class="cb" data-a="torch" aria-pressed="${S.torch}"><span class="ib">${ic('torch', 22)}</span>${esc(tr('torch'))}</button></div>
<button class="manualbar" data-a="manual">${ic('edit', 20)}<span>${esc(tr('manual'))}</span><b>50 A 123 BC</b></button></div>`;
  } },

  result: { hd: () => backHd(tr('result')), body: () => {
    const { k, recs, i } = S.res;
    if (recs.length) {
      const r = recs[i], det = can('details');
      return `<div class="res st"><div class="ban r" role="alert"><span class="o">${ic('alert', 28)}</span><div><b>${esc(tr('found'))}</b><small>${esc(tr('foundSub'))}</small></div></div>
<div class="plwrap"><p class="lbl">${esc(tr('plateLbl'))}</p>${plate(k)}</div>
${det ? `${recs.length > 1 ? `<div class="pager"><span>${esc(tr('record', i + 1, recs.length))}</span><div><button class="ib" data-a="rec" data-d="-1" aria-label="${esc(tr('prevRec'))}">${ic('back', 18)}</button><button class="ib" data-a="rec" data-d="1" aria-label="${esc(tr('nextRec'))}">${ic('go', 18)}</button></div></div>` : ''}
<div class="card"><dl class="kv">${S.base.cols.map((c, j) => j === S.base.pc || r[j] == null || r[j] === '' ? '' : `<div><dt>${esc(c)}</dt><dd class="${/summa|сумм/i.test(c) ? 'hi' : ''}"${/summa|сумм/i.test(c) && typeof r[j] === 'number' ? ` data-n="${r[j]}"` : ''}>${esc(cellTxt(c, r[j]))}</dd></div>`).join('')}</dl></div>
<p class="src">${esc(tr('srcFile', S.base.file))}</p>` : `<div class="lock-note">${ic('lock', 20)}<span>${esc(tr('noDetails'))}</span></div>`}
<div class="acts">${(() => { const a = S.acts.find(x => x.lid === S.res.lid); return a ? `<button class="btn ghost actdone" data-a="viewact" data-n="${a.no}">${ic('doc', 20)}${esc(tr('actDone', a.no))}</button>` : `<button class="btn amber" data-a="act">${ic('doc', 20)}${esc(tr('act'))}</button>`; })()}<button class="btn" data-a="tab" data-t="scan">${ic('cam', 20)}${esc(tr('newSearch'))}</button><button class="btn ghost" data-a="fix">${esc(tr('fix'))}</button></div></div>`;
    }
    const n = near(k);
    return `<div class="res st"><div class="ban g" role="status"><span class="o">${ic('check', 28)}</span><div><b>${esc(tr('notFound'))}</b><small>${esc(tr('notFoundSub'))}</small></div></div>
<div class="plwrap"><p class="lbl">${esc(tr('plateLbl'))}</p>${plate(k)}</div>
${n.length ? `<div class="card sug"><h3>${esc(tr('didYouMean'))}</h3><p>${esc(tr('didYouMeanSub'))}</p>${n.map(x => `<button data-a="open" data-k="${x}">${plate(x, 's')}<span class="chip r"><i></i>${esc(tr('inBase'))}</span>${ic('go', 18)}</button>`).join('')}</div>` : `<p class="gp" style="text-align:center">${esc(tr('noNear'))}</p>`}
<div class="acts"><button class="btn" data-a="tab" data-t="scan">${ic('cam', 20)}${esc(tr('newSearch'))}</button><button class="btn ghost" data-a="fix">${esc(tr('fix'))}</button></div></div>`;
  } },

  journal: { tab: 1, hd: () => tabHd(tr('journalTitle'), can('journal_all') ? tr('journalAll') : tr('journalMine')), body: () => {
    if (!can('journal_own') && !can('journal_all')) return `<div class="empty">${bigIc('lock')}<b>${esc(tr('noJournalPerm'))}</b></div>`;
    let L = can('journal_all') ? S.log : S.log.filter(l => l.u === S.me);
    const hasAct = l => S.acts.some(a => a.lid === l.id);
    const cnt = { all: L.length, f: L.filter(l => l.f).length, n: L.filter(l => !l.f).length, a: L.filter(hasAct).length };
    const chart = can('journal_all') ? weekChart(L) : '';
    if (S.jf === 'f') L = L.filter(l => l.f); if (S.jf === 'n') L = L.filter(l => !l.f); if (S.jf === 'a') L = L.filter(hasAct);
    const filt = chart + `<div class="filt">${[['all', 'fAll'], ['f', 'fFound'], ['n', 'fNot'], ['a', 'fAct']].map(([f, k]) => `<button data-a="jf" data-f="${f}" aria-pressed="${S.jf === f}">${esc(tr(k))} · ${cnt[f]}</button>`).join('')}</div>`;
    if (!L.length) return filt + `<div class="empty"><span class="big">${ic('list', 34)}</span><b>${esc(tr('journalEmpty'))}</b><p>${esc(tr('journalEmptySub'))}</p></div>`;
    let day = '', h = filt;
    L.slice(0, 200).forEach((l, i) => {
      if (l.d !== day) { day = l.d; h += `<p class="jday">${l.d === dmy(new Date()) ? esc(tr('todayAt', l.d)).replace(/,.*/, '') : l.d}</p>`; }
      const u = user(l.u);
      const ac = S.acts.find(a => a.lid === l.id);
      h += `<button class="jrow" data-a="entry" data-id="${l.id || ''}" style="animation-delay:${Math.min(i, 10) * .03}s"><time>${l.t}</time><div class="tx">${plate(l.k, 's')}<small>${can('journal_all') ? esc(u ? u.name.split(' ').slice(0, 2).join(' ') : '—') + ' · ' : ''}${esc(tr('via_' + l.via))}</small></div>${ac ? `<span class=\"docb\" title=\"${ac.no}\">${ic('doc', 14)}</span>` : ''}${l.f ? `<span class="chip r"><i></i>${esc(tr('fFound'))}</span>` : `<span class="chip g"><i></i>${esc(tr('fNot'))}</span>`}</button>`;
    });
    return h;
  } },

  guide: { tab: 1, hd: () => tabHd(tr('guideTitle'), tr('guideSub')), body: () => `<div class="gl st">${GUIDE.filter(g => !['xodimlar', 'baza'].includes(g.id) || can(g.id === 'baza' ? 'base' : 'users')).map(g => `<button class="row" data-a="gt" data-i="${GUIDE.indexOf(g)}"><span class="ic">${ic(g.ic)}</span><span class="tx"><b>${esc(L2(g.t))}</b><small>${esc(L2(g.s))}${g.v ? ' · ▶︎ video' : ''}</small></span><span class="go">${ic('go', 18)}</span></button>`).join('')}</div>` },
  gtopic: { hd: () => backHd(tr('guideTitle')), body: () => {
    const g = GUIDE[S.gt];
    return `<div class="st"><h2 class="gh">${esc(L2(g.t))}</h2><p class="gp">${esc(L2(g.d))}</p>
${g.v ? `<div class="vid"><video src="videos/${g.v}.mp4" poster="videos/${g.v}.jpg" controls playsinline preload="none"></video></div>` : ''}
${g.steps ? `<ol class="steps">${g.steps.map(s => { const x = S.lang === 'ru' ? s[1] : s[0]; const c = S.lang === 'uzc' ? x.map(cyr) : x; return `<li><div><b>${esc(c[0])}</b><span>${esc(c[1])}</span></div></li>`; }).join('')}</ol>` : ''}
${g.rules ? `<ul class="rules">${g.rules.map(r => `<li>${ic('check', 18)}<span>${esc(L2(r))}</span></li>`).join('')}</ul>` : ''}</div>`;
  } },

  admin: { tab: 1, hd: () => tabHd(tr('adminTitle'), S.cfg.org || roleName(me().role)), body: () => {
    const td = dmy(new Date()), today = S.log.filter(l => l.d === td);
    const act = S.users.filter(u => ustat(u) === 'active').length;
    const rows = [];
    if (can('users')) rows.push(['users', 'users', tr('users'), tr('usersSub', S.users.length, act)]);
    if (can('roles')) rows.push(['roles', 'roles', tr('roles'), tr('rolesSub', S.roles.length)]);
    if (can('base')) rows.push(['base', 'xls', tr('base'), baseOk() ? tr('baseSub', S.base.rows.length, tr('until', isoTxt(S.base.until))) : tr('baseNone')]);
    const set = [];
    if (can('settings')) set.push(['security', 'shield', tr('security'), tr('securitySub')], ['org', 'building', tr('org'), S.cfg.org || tr('orgSub')]);
    return `<div class="st"><div class="stats">
<div class="stat"><b data-count="${S.base.rows.length}">0</b><small>${esc(tr('stRecords'))}</small>${spark('M0 26 L14 22 L28 24 L42 16 L56 18 L70 10 L84 12 L100 4')}</div>
<div class="stat"><b data-count="${act}">0</b><small>${esc(tr('stUsers'))}</small>${spark('M0 20 L16 20 L32 16 L48 16 L64 12 L80 12 L100 8')}</div>
<div class="stat"><b data-count="${today.length}">0</b><small>${esc(tr('stToday'))}</small>${spark('M0 28 L12 18 L24 22 L36 10 L48 16 L60 6 L72 14 L86 8 L100 12')}</div>
<div class="stat r"><b data-count="${today.filter(l => l.f).length}">0</b><small>${esc(tr('stFound'))}</small>${spark('M0 26 L20 24 L40 18 L55 22 L70 12 L85 14 L100 6')}</div></div>
${can('base') ? `<button class="drop" data-a="pickfile"><span class="di">${ic('upload', 26)}</span><span class="tx"><b>${esc(tr('dropTitle'))}</b><small>${esc(tr('dropSub'))}</small><span class="ft"><i class="x">XLSX</i><i class="x">CSV</i><i class="w">DOCX</i></span></span></button>` : ''}
${netCard()}
${rows.length ? `<p class="sec">${esc(tr('adminTitle'))}</p>` : ''}<div class="rows">${rows.map(([v, i, t, s]) => `<button class="row" data-a="go" data-v="${v}"><span class="ic">${ic(i)}</span><span class="tx"><b>${esc(t)}</b><small>${esc(s)}</small></span><span class="go">${ic('go', 18)}</span></button>`).join('')}</div>
${set.length ? `<p class="sec">${esc(tr('security'))}</p><div class="rows">${set.map(([v, i, t, s]) => `<button class="row" data-a="go" data-v="${v}"><span class="ic">${ic(i)}</span><span class="tx"><b>${esc(t)}</b><small>${esc(s)}</small></span><span class="go">${ic('go', 18)}</span></button>`).join('')}
<button class="row dng" data-a="wipeask"><span class="ic">${ic('trash')}</span><span class="tx"><b>${esc(tr('danger'))}</b><small>${esc(tr('dangerSub'))}</small></span></button></div>` : ''}</div>`;
  } },

  users: { hd: () => `${backHd(tr('users'))}<button class="ib" data-a="adduser" aria-label="${esc(tr('addUser'))}" style="background:linear-gradient(180deg,#4a84ff,#1f52e0);border:0">${ic('plus')}</button>`, body: () => {
    const q = S.uq.toLowerCase();
    const L = S.users.filter(u => !q || u.name.toLowerCase().includes(q) || u.login.includes(q));
    return `<div class="search">${ic('search', 18)}<input class="field" id="uq" placeholder="${esc(tr('findUser'))}" value="${esc(S.uq)}" autocomplete="off"></div>
<div class="rows st" style="margin-top:12px" id="ulist">${L.map(u => `<button class="row urow" data-a="user" data-id="${u.id}"><span class="av c${u.c % 4}">${initials(u.name)}</span><span class="tx"><b>${esc(u.name)}</b><small><i class="bx">${esc(u.login)}</i> · ${esc(u.dept)}</small><span class="meta"><span class="chip b">${esc(roleName(u.role))}</span>${statChip(u)}</span></span><span class="go">${ic('go', 18)}</span></button>`).join('')}</div>
<button class="btn" data-a="adduser" style="margin-top:16px">${ic('plus', 20)}${esc(tr('addUser'))}</button>`;
  } },

  user: { hd: () => backHd(tr('users')), body: () => {
    const u = user(S.uid); if (!u) return '';
    const self = u.id === S.me, blocked = u.status === 'blocked';
    return `<div class="st"><div class="hero"><span class="av c${u.c % 4}">${initials(u.name)}</span><div style="min-width:0"><b>${esc(u.name)}</b><small>${esc(u.title)} · ${esc(u.dept)}</small><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${statChip(u)}</div></div></div>
<div class="card" style="margin-top:12px"><dl class="kv"><div><dt>${esc(tr('login'))}</dt><dd><i class="bx">${esc(u.login)}</i></dd></div><div><dt>${esc(tr('access'))}</dt><dd>${esc(tr('until', isoTxt(u.until)))}</dd></div><div><dt>${esc(tr('lastLogin'))}</dt><dd>${esc(u.last || tr('never'))}</dd></div></dl></div>
${can('roles') || can('users') ? `<p class="sec">${esc(tr('role'))}</p><div class="rolepick">${S.roles.map(r => `<label><input type="radio" name="urole" value="${r.id}" ${u.role === r.id ? 'checked' : ''} ${self && u.role === 'admin' ? 'disabled' : ''} data-a2="setrole"><span><b>${esc(roleName(r.id))}</b><small>${esc(tr('permsOn', r.perms.length))}</small></span></label>`).join('')}</div>` : ''}
<p class="sec">${esc(tr('access'))}</p><div class="seg">${[[90, tr('days', 90)], [180, tr('days', 180)], [365, tr('days', 365)]].map(([n, t]) => `<button data-a="uaccess" data-n="${n}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
<div class="rows" style="margin-top:18px">
<button class="row" data-a="resetpw"><span class="ic">${ic('key')}</span><span class="tx"><b>${esc(tr('resetPw'))}</b><small>${esc(tr('tempPw'))}</small></span><span class="go">${ic('go', 18)}</span></button>
<button class="row ${blocked ? '' : 'dng'}" data-a="toggleblock"><span class="ic">${ic(blocked ? 'unlock' : 'lock')}</span><span class="tx"><b>${esc(tr(blocked ? 'unblock' : 'block'))}</b></span></button>
<button class="row dng" data-a="deluserask"><span class="ic">${ic('trash')}</span><span class="tx"><b>${esc(tr('delUser'))}</b></span></button></div></div>`;
  } },

  adduser: { hd: () => backHd(tr('addUser')), body: () => {
    const f = S.form;
    const fld = (id, lbl, ph = '', extra = '') => `<label class="lbl" for="${id}" style="margin-top:12px">${esc(lbl)}</label><input class="field" id="${id}" value="${esc(f[id] || '')}" placeholder="${esc(ph)}" autocomplete="off" ${extra}><p class="err" id="${id}-e"></p>`;
    return `<form data-f="adduser" novalidate class="st">
<div>${fld('nf', tr('fio'), 'Sobirov Ulug‘bek Tolibovich')}</div><div>${fld('nt', tr('jobTitle'), 'Davlat ijrochisi')}${fld('nd', tr('dept'), 'Chust t. bo‘limi')}</div>
<div>${fld('nl', tr('login'), 'u.sobirov', 'autocapitalize="none" spellcheck="false"')}</div>
<div><p class="sec" style="margin-left:0">${esc(tr('role'))}</p><div class="rolepick">${S.roles.map(r => `<label><input type="radio" name="nr" value="${r.id}" ${(f.nr || 'officer') === r.id ? 'checked' : ''}><span><b>${esc(roleName(r.id))}</b><small>${r.perms.map(p => tr('p_' + p)).slice(0, 3).join(', ')}${r.perms.length > 3 ? '…' : ''}</small></span></label>`).join('')}</div></div>
<div><p class="sec" style="margin-left:0">${esc(tr('access'))}</p><div class="seg" id="nacc">${[90, 180, 365].map(n => `<button type="button" data-a="nacc" data-n="${n}" aria-pressed="${(f.na || 180) === n}">${esc(tr('days', n))}</button>`).join('')}</div></div>
<button class="btn" style="margin-top:20px">${esc(tr('createUser'))}</button></form>`;
  } },

  roles: { hd: () => backHd(tr('roles')), body: () => `<div class="rows st">${can('roles') ? `<button class="btn sm" data-a="addrole" style="margin-bottom:12px">${ic('plus', 18)} ${esc(tr('addRole'))}</button>` : ''}${S.roles.map(r => `<button class="row" data-a="role" data-r="${r.id}"><span class="ic">${ic(r.id === 'admin' ? 'shield' : r.id === 'chief' ? 'users' : r.id === 'officer' ? 'user' : 'eye')}</span><span class="tx"><b>${esc(roleName(r.id))}</b><small>${esc(tr('roleUsers', S.users.filter(u => u.role === r.id).length))} · ${esc(tr('permsOn', r.perms.length))}</small></span><span class="go">${ic('go', 18)}</span></button>`).join('')}</div>` },
  role: { hd: () => backHd(roleName(S.rid)), body: () => {
    const r = S.roles.find(x => x.id === S.rid);
    return `<div class="st"><div class="hero"><span class="av">${ic(r.id === 'admin' ? 'shield' : 'users', 24)}</span><div><b>${esc(roleName(r.id))}</b><small>${esc(tr('roleUsers', S.users.filter(u => u.role === r.id).length))}</small></div></div>
${r.sys ? `<p class="gp" style="margin-top:12px">${ic('lock', 14)} ${esc(tr('sysRole'))}</p>` : ''}
${!r.sys && !['chief', 'officer', 'viewer'].includes(r.id) && can('roles') ? `<button class="btn sm ghost" data-a="delrole" style="margin-top:12px">${ic('trash', 16)} ${esc(tr('delRole'))}</button>` : ''}
<p class="sec">${esc(tr('rolePerms'))}</p><div class="card" style="padding:4px 14px">${PERMS.map(p => `<div class="perm"><div class="tx"><b>${esc(tr('p_' + p))}</b><small>${esc(tr('p_' + p + '_d'))}</small></div><button class="sw" role="switch" aria-checked="${r.perms.includes(p)}" aria-label="${esc(tr('p_' + p))}" ${r.sys ? 'aria-disabled="true"' : `data-a="perm" data-p="${p}"`}></button></div>`).join('')}</div></div>`;
  } },

  base: { hd: () => backHd(tr('base')), body: () => `<div class="st">${baseOk() ? `<div class="card"><dl class="kv">
<div><dt>${esc(tr('baseFile'))}</dt><dd>${esc(S.base.file)}</dd></div><div><dt>${esc(tr('baseRecords'))}</dt><dd>${S.base.rows.length}</dd></div>
<div><dt>${esc(tr('baseCols'))}</dt><dd>${S.base.cols.length}</dd></div><div><dt>${esc(tr('baseLoaded'))}</dt><dd>${esc(S.base.loaded)}</dd></div>
<div><dt>${esc(tr('baseBy'))}</dt><dd>${esc(S.base.by)}</dd></div><div><dt>${ic('lock', 13)} ${esc(tr('stored'))}</dt><dd style="color:#9ff3d0">${S.base.stored === false ? '—' : '✓'}</dd></div><div><dt>${esc(tr('baseValid'))}</dt><dd style="color:${expired() ? '#ffb3bb' : '#9ff3d0'}">${esc(tr('until', isoTxt(S.base.until)))}</dd></div></dl></div>` : `<div class="empty" style="padding:10px 0 4px"><span class="big">${ic('db', 34)}</span><b>${esc(tr('noBase'))}</b></div>`}
<div class="rows" style="margin-top:14px">
<button class="row" data-a="pickfile"><span class="ic">${ic('upload')}</span><span class="tx"><b>${esc(tr('upload'))}</b><small>${esc(tr('uploadSub'))}</small></span><span class="go">${ic('go', 18)}</span></button>
<button class="row" data-a="sample"><span class="ic">${ic('xls')}</span><span class="tx"><b>${esc(tr('loadSample'))}</b><small>${esc(tr('loadSampleSub'))}</small></span><span class="go">${ic('go', 18)}</span></button>
<button class="row" data-a="validask"><span class="ic">${ic('clock')}</span><span class="tx"><b>${esc(tr('setValid'))}</b><small>${esc(tr('setValidSub'))}</small></span><span class="go">${ic('go', 18)}</span></button>
${baseOk() ? `<button class="row dng" data-a="clearbaseask"><span class="ic">${ic('trash')}</span><span class="tx"><b>${esc(tr('clearBase'))}</b></span></button>` : ''}</div></div>` },

  picker: { hd: () => backHd(tr('importTitle')), body: () => {
    const m = S.imp, pc = m.pc ?? m.guess, A = analyze(m, pc), pct = A.total ? Math.round(A.valid / A.total * 100) : 0, mx = A.reg[0]?.[1] || 1;
    return `<div class="st"><div class="ifile big">${ic(m.kind.startsWith('docx') ? 'doc' : 'xls', 24)}<div><b>${esc(m.name)}</b><small>${esc(tr('k_' + m.kind))} · ${m.cols.length} ${esc(tr('baseCols').toLowerCase())}</small></div></div>
<label class="lbl" for="pcsel" style="margin-top:14px">${esc(tr('plateCol'))}</label><select class="field" id="pcsel">${m.cols.map((c, j) => `<option value="${j}" ${j === pc ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
<div class="an"><div class="ring" style="--p:${pct}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="v" cx="60" cy="60" r="52" pathLength="100"/></svg><b data-count="${pct}">0</b><small>%</small></div>
<div class="an4"><div><b data-count="${A.total}">0</b><small>${esc(tr('anTotal'))}</small></div><div class="g"><b data-count="${A.valid}">0</b><small>${esc(tr('anValid'))}</small></div><div class="r"><b data-count="${A.bad.length}">0</b><small>${esc(tr('anBad'))}</small></div><div class="y"><b data-count="${A.multi}">0</b><small>${esc(tr('anMulti'))}</small></div></div></div>
${A.sumCol >= 0 && A.sum ? `<div class="card ansum"><small>${esc(tr('anSum'))}</small><b data-money="${A.sum}">0</b></div>` : ''}
${A.reg.length ? `<p class="sec">${esc(tr('anReg'))}</p><div class="card regs">${A.reg.slice(0, 6).map(([r, n], i) => `<div class="rg"><span class="code">${r}</span><span class="nm">${esc(REG[r] ? L2(REG[r]) : r)}</span><span class="bar"><i style="--w:${n / mx * 100}%;--d:${i * 70}ms"></i></span><b>${n}</b></div>`).join('')}</div>` : ''}
<p class="sec">${esc(tr('anIssues'))}</p>${A.bad.length ? `<div class="card issues">${A.bad.slice(0, 8).map(x => `<div><span>${esc(tr('rowN', x.i + 2))}</span><code>${esc(String(x.v || '—'))}</code><em>${esc(tr('why_' + x.why))}</em></div>`).join('')}${A.bad.length > 8 ? `<div><span>…</span><code>+${A.bad.length - 8}</code><em></em></div>` : ''}</div>` : `<div class="card okline">${ic('check', 18)}${esc(tr('anOk'))}</div>`}
<p class="sec">${esc(tr('previewRows'))}</p><div class="tbl" id="prev">${prevTable(m, pc)}</div>
<button class="btn" data-a="saveimp" style="margin-top:16px" ${A.valid ? '' : 'disabled'}>${ic('db', 20)}${esc(tr('saveN', A.valid))}</button>${A.bad.length ? `<p class="gp" style="text-align:center;font-size:12.5px">${esc(tr('badSkip'))}</p>` : ''}</div>`;
  } },

  security: { hd: () => backHd(tr('security')), body: () => `<div class="st">
<p class="sec">${esc(tr('autolock'))} · ${esc(tr('autolockSub'))}</p><div class="seg">${[1, 5, 15].map(n => `<button data-a="cfg" data-k="autolock" data-n="${n}" aria-pressed="${S.cfg.autolock === n}">${esc(tr('minutes', n))}</button>`).join('')}</div>
<p class="sec">${esc(tr('attempts'))} · ${esc(tr('attemptsSub'))}</p><div class="seg">${[3, 5, 10].map(n => `<button data-a="cfg" data-k="attempts" data-n="${n}" aria-pressed="${S.cfg.attempts === n}">${n}</button>`).join('')}</div>
<div class="card" style="margin-top:20px;padding:4px 14px">${[['shotBlock', 'shotBlockSub'], ['offline', 'offlineSub'], ['encrypt', 'encryptSub']].map(([a, b]) => `<div class="perm"><div class="tx"><b>${esc(tr(a))}</b><small>${esc(tr(b))}</small></div><span class="sw" role="switch" aria-checked="true" aria-disabled="true" aria-label="${esc(tr(a))}"></span></div>`).join('')}</div></div>` },

  org: { hd: () => backHd(tr('org')), body: () => `<div class="st"><div class="card" style="display:grid;justify-items:center;gap:12px;padding:22px">${mark(40).replace('class="mark"', 'class="mark" style="width:84px;height:84px;border-radius:24px"')}
<div style="display:flex;gap:8px"><button class="btn ghost sm" data-a="logo">${ic('upload', 18)}${esc(tr('uploadLogo'))}</button>${S.cfg.logo ? `<button class="btn ghost sm" data-a="nologo">${esc(tr('removeLogo'))}</button>` : ''}</div>
<p class="gp" style="text-align:center;font-size:12.5px">${esc(tr('logoNote'))}</p></div>
<label class="lbl" for="orgn" style="margin-top:16px">${esc(tr('orgName'))}</label><input class="field" id="orgn" value="${esc(S.cfg.org)}" placeholder="${esc(tr('orgNamePh'))}" maxlength="60"></div>` },

  profile: { tab: 1, hd: () => tabHd(tr('tProfile')), body: () => {
    const u = me();
    return `<div class="st"><div class="hero"><span class="av c${u.c % 4}">${initials(u.name)}</span><div style="min-width:0"><b>${esc(u.name)}</b><small>${esc(u.title)} · ${esc(u.dept)}</small><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><span class="chip b">${esc(roleName(u.role))}</span><span class="chip g"><i></i>${esc(tr('until', isoTxt(u.until)))}</span></div></div></div>
<p class="sec">${esc(tr('language'))}</p><div class="seg">${LANGS.map(([c, n]) => `<button data-a="setlang2" data-l="${c}" aria-pressed="${S.lang === c}">${n}</button>`).join('')}</div>
<p class="sec">${esc(tr('season'))} · ${esc(tr('seasonSub'))}</p><div class="seg seas5">${['auto', 'winter', 'spring', 'summer', 'autumn'].map(k => `<button data-a="setseason" data-k="${k}" aria-pressed="${S.season === k}">${k === 'auto' ? '' : ic(seasonIcon(k), 15)}${esc(tr('s_' + k))}</button>`).join('')}</div>
<div class="card" style="margin-top:14px;padding:4px 14px">
<div class="perm"><div class="tx"><b>${esc(tr('sounds'))}</b><small>${esc(tr('soundsSub'))}</small></div><button class="sw" role="switch" aria-checked="${S.sound}" data-a="pref" data-k="sound" aria-label="${esc(tr('sounds'))}"></button></div>
<div class="perm"><div class="tx"><b>${esc(tr('vibration'))}</b><small>${esc(tr('vibrationSub'))}</small></div><button class="sw" role="switch" aria-checked="${S.vib}" data-a="pref" data-k="vib" aria-label="${esc(tr('vibration'))}"></button></div></div>
<div class="rows" style="margin-top:14px">
<button class="row" data-a="changepw"><span class="ic">${ic('key')}</span><span class="tx"><b>${esc(tr('changePw'))}</b></span><span class="go">${ic('go', 18)}</span></button>
<button class="row" data-a="whatsnew"><span class="ic">${ic('gift')}</span><span class="tx"><b>${esc(tr('newTitle'))}</b><small>2.8.0</small></span><span class="go">${ic('go', 18)}</span></button>
<button class="row" data-a="about"><span class="ic">${ic('info')}</span><span class="tx"><b>${esc(tr('about'))}</b><small>${esc(tr('aboutSub'))}</small></span><span class="go">${ic('go', 18)}</span></button>
<button class="row" data-a="lock"><span class="ic">${ic('lock')}</span><span class="tx"><b>${esc(tr('lock'))}</b></span></button>
<button class="row dng" data-a="logout"><span class="ic">${ic('logout')}</span><span class="tx"><b>${esc(tr('logout'))}</b></span></button></div></div>`;
  } }
};
const spark = d => `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
function weekChart(L) {
  const days = []; const now = new Date();
  const sample = [[14, 2], [19, 3], [11, 1], [23, 4], [17, 2], [9, 1]];
  for (let i = 6; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); const k = dmy(d); const real = L.filter(l => l.d === k); days.push({ w: (d.getDay() + 6) % 7, c: i ? sample[6 - i][0] : real.length, f: i ? sample[6 - i][1] : real.filter(l => l.f).length, today: !i }); }
  const mx = Math.max(...days.map(d => d.c), 4), wd = tr('wd').split(',');
  return `<div class="card week"><div class="wk-h"><div><b>${esc(tr('weekly'))}</b><small>${esc(tr('weeklySub'))}</small></div><div class="lg"><span><i class="c"></i>${esc(tr('chkL'))}</span><span><i class="f"></i>${esc(tr('fndL'))}</span></div></div>
<div class="bars">${days.map((d, i) => `<div class="bc ${d.today ? 'today' : ''}"><div class="bt"><span class="b1" style="--h:${d.c / mx * 100}%;--d:${i * 60}ms"><em>${d.c}</em></span><span class="b2" style="--h:${d.f / mx * 100}%;--d:${i * 60 + 120}ms"></span></div><small>${wd[d.w]}</small></div>`).join('')}</div></div>`;
}
let NET = 0;
const bigIc = n => `<span class="empty" style="padding:0"><span class="big">${ic(n, 34)}</span></span>`;
function prevTable(m, pc) {
  const cols = m.cols.slice(0, 5); if (!cols.includes(m.cols[pc])) cols[0] = m.cols[pc];
  const idx = cols.map(c => m.cols.indexOf(c));
  return `<table><thead><tr>${idx.map(j => `<th class="${j === pc ? 'pc' : ''}">${esc(m.cols[j])}</th>`).join('')}</tr></thead><tbody>${m.rows.slice(0, 4).map(r => `<tr>${idx.map(j => `<td class="${j === pc ? 'pc' : ''}">${esc(cellTxt(m.cols[j], r[j]))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/* ---------- Chizish ---------- */
const app = $('#app'), hd = $('#hd'), view = $('#view'), nav = $('#nav'), sheet = $('#sheet');
let dir = 'fade';
function render() {
  const v = V[S.view]; if (!v) return;
  if (S.view !== 'scan' || S.cam !== 'live') camStop();
  if (S.me) saveAuth();
  document.documentElement.lang = S.lang === 'ru' ? 'ru' : 'uz';
  const h = v.hd ? v.hd() : ''; hd.innerHTML = h; hd.hidden = !h;
  view.innerHTML = v.body();
  view.className = ''; void view.offsetWidth; view.className = dir; dir = 'fade';
  view.scrollTop = 0;
  view.style.paddingBottom = S.view === 'scan' ? '0' : '';
  nav.hidden = !v.tab;
  app.dataset.v = S.view; app.dataset.season = season(); FX.set(season(), ['login', 'lang', 'newpw', 'splash'].includes(S.view) || (S.view === 'scan' && baseOk() && S.cam === 'sample')); FX.clip(S.view === 'scan' ? $('#cam') : null);
  if (v.tab) { nav.className = 'tabs'; nav.innerHTML = '<span class="ind"></span>' + TABS.map(([t, i, l]) => `<button data-a="tab" data-t="${t}" ${S.view === t ? 'aria-current="page"' : ''}>${ic(i, 23)}${esc(tr(l))}</button>`).join(''); moveInd(); }
  after();
  snap();
}
let indPos = null;
function moveInd() {
  const ind = nav.querySelector('.ind'), b = nav.querySelector('[aria-current]'); if (!ind || !b) return;
  const to = { l: b.offsetLeft, w: b.offsetWidth };
  if (indPos) { ind.style.transition = 'none'; ind.style.left = indPos.l + 'px'; ind.style.width = indPos.w + 'px'; void ind.offsetWidth; ind.style.transition = ''; }
  ind.style.left = to.l + 'px'; ind.style.width = to.w + 'px'; indPos = to;
}
function after() {
  if (S.view === 'scan') armScan();
  if (S.view === 'result') { const sp = view.querySelectorAll('.plwrap .pl span'); sp.forEach((x, i) => { const f = x.textContent; x.textContent = ''; setTimeout(() => scramble(x, f, 600), 200 + i * 120); }); view.querySelectorAll('dd[data-n]').forEach(dd => { const n = +dd.dataset.n, t0 = performance.now() + 450, suf = ' ' + tr('sumLbl'); const f = t => { const p = Math.max(0, Math.min(1, (t - t0) / 1100)); dd.textContent = Math.round(n * (1 - (1 - p) ** 3)).toLocaleString('ru-RU').replace(/,/g, ' ') + suf; if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }
  view.querySelectorAll('[data-money]').forEach(el => { const n = +el.dataset.money, t0 = performance.now(); const f = t => { const p = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(n * (1 - (1 - p) ** 3)).toLocaleString('ru-RU').replace(/,/g, ' ') + ' ' + tr('sumLbl'); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  view.querySelectorAll('.ring').forEach(r => requestAnimationFrame(() => requestAnimationFrame(() => r.classList.add('go'))));
  view.querySelectorAll('.spark path').forEach(pth => { const L = pth.getTotalLength?.() || 200; pth.style.strokeDasharray = L; pth.style.strokeDashoffset = L; requestAnimationFrame(() => requestAnimationFrame(() => { pth.style.transition = 'stroke-dashoffset 1.3s cubic-bezier(.2,.8,.2,1) .2s'; pth.style.strokeDashoffset = 0; })); });
  view.querySelectorAll('[data-count]').forEach(el => { const n = +el.dataset.count, t0 = performance.now(); const f = t => { const p = Math.min(1, (t - t0) / 700); el.textContent = Math.round(n * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
}
const go = (v, back = false) => { if (!back) S.stack.push(S.view); dir = back ? 'bk' : 'fwd'; S.view = v; closeSheet(); render(); };
const tab = t => { S.stack = []; dir = 'fade'; S.view = t; closeSheet(); render(); };
const back = () => { const p = S.stack.pop() || 'scan'; dir = 'bk'; S.view = p; closeSheet(); render(); };
let tt;
function toast(m, icon = 'check') { clearTimeout(tt); const t = $('#toast'); t.innerHTML = `<div>${ic(icon, 18)}<span>${esc(m)}</span></div>`; tt = setTimeout(() => { t.firstChild?.classList.add('out'); tt = setTimeout(() => t.innerHTML = '', 300); }, 2400); }
function openSheet(html) { sheet.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; sheet.hidden = false; setTimeout(() => sheet.querySelector('input:not([type=hidden]),button.btn')?.focus(), 60); }
function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }

/* ---------- Mavsum ---------- */
const SEAS = { winter: { m: [12, 1, 2], dusk: [17, 25], dawn: [7, 40] }, spring: { m: [3, 4, 5], dusk: [19, 5], dawn: [6, 0] }, summer: { m: [6, 7, 8], dusk: [20, 15], dawn: [5, 0] }, autumn: { m: [9, 10, 11], dusk: [18, 0], dawn: [6, 40] } };
const season = () => S.season !== 'auto' ? S.season : Object.keys(SEAS).find(k => SEAS[k].m.includes(new Date().getMonth() + 1));
const duskTxt = () => SEAS[season()].dusk.map(pad).join(':');
function isDark() { const z = SEAS[season()], d = new Date(), m = d.getHours() * 60 + d.getMinutes(); return m >= z.dusk[0] * 60 + z.dusk[1] || m < z.dawn[0] * 60 + z.dawn[1]; }
const FX = (() => {
  const cv = document.createElement('canvas'); cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true'); app.insertBefore(cv, app.querySelector('.sb'));
  const ctx = cv.getContext('2d'); let clipEl = null; let P = [], kind = '', raf = 0, last = 0, W = 0, H = 0;
  const R = (a, b) => a + Math.random() * (b - a);
  function size() { const dpr = Math.min(2, devicePixelRatio || 1); W = app.offsetWidth; H = app.offsetHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function make(k, y) {
    if (k === 'winter') { const z = Math.random() < .15; return { x: R(0, W), y: y ?? R(-H, 0), r: z ? R(3.5, 6) : R(1, 2.6), vy: R(22, 55) * (z ? 1.3 : 1), sw: R(.5, 1.6), ph: R(0, 6), a: z ? .35 : R(.55, .95), blur: z }; }
    if (k === 'spring') return { x: R(0, W), y: y ?? R(-H, 0), r: R(4, 7), vy: R(18, 36), vx: R(8, 22), rot: R(0, 6), vr: R(-1.5, 1.5), c: ['#ffc4d6', '#ffd9e4', '#fff0f4', '#f7a8c0'][Math.floor(R(0, 4))], ph: R(0, 6) };
    if (k === 'summer') return { x: R(0, W), y: y ?? R(0, H), r: R(.8, 2.2), vy: -R(4, 12), vx: R(-4, 4), ph: R(0, 6), a: R(.25, .7) };
    return { x: R(0, W), y: y ?? R(-H, 0), r: R(6, 10), vy: R(28, 50), vx: R(-10, 14), rot: R(0, 6), vr: R(-2.4, 2.4), c: ['#e8732a', '#d9481f', '#f2b134', '#b8541c', '#c99a2e'][Math.floor(R(0, 5))], ph: R(0, 6) };
  }
  function leaf(p) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.sin(p.ph * 1.7)) * .55 + .45); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.quadraticCurveTo(p.r * .9, -p.r * .2, 0, p.r); ctx.quadraticCurveTo(-p.r * .9, -p.r * .2, 0, -p.r); ctx.fill(); ctx.strokeStyle = 'rgba(80,30,10,.35)'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(0, p.r); ctx.stroke(); ctx.restore(); }
  function petal(p) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.sin(p.ph * 1.3)) * .6 + .4); ctx.fillStyle = p.c; ctx.globalAlpha = .9; ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * .62, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  function tick(t) {
    raf = requestAnimationFrame(tick); const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    ctx.clearRect(0, 0, W, H);
    let clipped = false;
    if (clipEl) { if (!clipEl.isConnected) clipEl = (S.view === 'scan' && $('#cam')) || clipEl; if (!clipEl.isConnected) return; const a = app.getBoundingClientRect(), r = clipEl.getBoundingClientRect(), z = a.width / app.offsetWidth || 1; ctx.save(); ctx.beginPath(); ctx.roundRect((r.left - a.left) / z, (r.top - a.top) / z, r.width / z, r.height / z, [0, 0, 34, 34]); ctx.clip(); clipped = true; }
    if (kind === 'summer') { const g = ctx.createRadialGradient(W * .85, -20, 10, W * .85, -20, H * .7); g.addColorStop(0, 'rgba(255,200,110,.28)'); g.addColorStop(1, 'rgba(255,200,110,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    for (const p of P) {
      p.ph += dt;
      if (kind === 'winter') { p.y += p.vy * dt; p.x += Math.sin(p.ph * p.sw) * 14 * dt; ctx.globalAlpha = p.a; ctx.fillStyle = '#fff'; if (p.blur) { ctx.shadowColor = 'rgba(255,255,255,.8)'; ctx.shadowBlur = 8; } ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
      else if (kind === 'summer') { p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 6) * dt; ctx.globalAlpha = p.a * (.6 + .4 * Math.sin(p.ph * 2)); ctx.fillStyle = '#ffe2a6'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); if (p.y < -10) Object.assign(p, make(kind, H + 10)); }
      else { p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph * 1.3) * 18) * dt; p.rot += p.vr * dt; ctx.globalAlpha = 1; kind === 'spring' ? petal(p) : leaf(p); }
      if (p.y > H + 12 || p.x > W + 20 || p.x < -20) Object.assign(p, make(kind, -10));
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0; if (clipped) ctx.restore();
  }
  return {
    clip(el) { clipEl = el || null; cv.classList.toggle('top', !!el); },
    set(k, on) {
      if (!on || RMQ) { cancelAnimationFrame(raf); raf = 0; cv.classList.remove('on'); return; }
      if (k !== kind || !P.length) { size(); kind = k; const n = { winter: 90, spring: 34, summer: 46, autumn: 26 }[k]; P = Array.from({ length: n }, () => make(k, R(0, H))); }
      cv.classList.add('on'); if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
    }
  };
})();
const seasonIcon = k => ({ winter: 'snow', spring: 'flower', summer: 'sun', autumn: 'leaf' }[k]);

/* ---------- Animatsiya yordamchilari ---------- */
const RMQ = matchMedia('(prefers-reduced-motion: reduce)').matches;
function scramble(el, final, dur = 600) {
  if (RMQ) { el.textContent = final; return; }
  const A = 'ABCDEFGHJKLMNPRSTUVXYZ0123456789', t0 = performance.now();
  const f = t => { const p = Math.min(1, (t - t0) / dur), n = Math.floor(p * final.length);
    el.textContent = final.split('').map((c, i) => i < n || c === ' ' ? c : A[Math.floor(Math.random() * A.length)]).join('');
    if (p < 1) requestAnimationFrame(f); else el.textContent = final; };
  requestAnimationFrame(f);
}
let lastPt = null;
function reveal(kind, cb) {
  if (RMQ) { cb(); return; }
  const r = app.getBoundingClientRect(), z = parseFloat(getComputedStyle($('#phone')).zoom) || 1;
  const x = lastPt ? lastPt.x : r.width / 2, y = lastPt ? lastPt.y : r.height * .6;
  const o = document.createElement('div'); o.className = 'reveal ' + kind; o.style.setProperty('--x', x + 'px'); o.style.setProperty('--y', y + 'px');
  o.innerHTML = kind === 'b' ? '' : `<span>${ic(kind === 'r' ? 'alert' : 'check', 54)}</span>`;
  app.appendChild(o); void o.offsetWidth; o.classList.add('go');
  setTimeout(() => { cb(); o.classList.add('out'); setTimeout(() => o.remove(), 520); }, kind === 'b' ? 430 : 560);
}
app.addEventListener('pointerdown', e => {
  const r = app.getBoundingClientRect(), z = (r.width / app.offsetWidth) || 1;
  lastPt = { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z };
  const t = e.target.closest('.btn,.row,.ib,.seg button,nav.tabs button,.langs button,.filt button,.bio,.manualbar,.thumbs button,.acc button');
  if (!t || RMQ) return;
  const b = t.getBoundingClientRect(), d = Math.max(b.width, b.height) / z * 2.2, rp = document.createElement('i');
  rp.className = 'rip'; rp.style.cssText = `width:${d}px;height:${d}px;left:${(e.clientX - b.left) / z - d / 2}px;top:${(e.clientY - b.top) / z - d / 2}px`;
  t.appendChild(rp); setTimeout(() => rp.remove(), 650);
}, true);

/* ---------- Skaner ---------- */
let detT;
/* --- haqiqiy kamera + qurilmadagi OCR --- */
const CAM = { stream: null, track: null, loop: 0, lum: 0, last: '', err: '' };
function camStop() { CAM.loop = 0; clearInterval(CAM.lum); CAM.lum = 0; if (CAM.stream) { CAM.stream.getTracks().forEach(t => t.stop()); CAM.stream = null; CAM.track = null; } }
function camFail(k) {
  CAM.err = k; const e = $('#camerr'); if (!e) return;
  e.querySelector('b').textContent = tr(k); e.querySelector('p').textContent = tr(k + 'Sub'); e.hidden = false; $('#cam')?.classList.add('noc');
}
function ocrState(st) { const o = $('#ocrst'); if (!o) return; o.dataset.s = st; o.querySelector('span').textContent = tr(st === 'ready' ? 'ocrReady' : st === 'fail' ? 'ocrFail' : 'ocrLoading'); }
async function setTorch(on) { const t = CAM.track; if (!t) return false; try { const cap = t.getCapabilities ? t.getCapabilities() : {}; if (!cap.torch) return false; await t.applyConstraints({ advanced: [{ torch: !!on }] }); return true; } catch { return false; } }
async function camStart() {
  const v = $('#vid'); if (!v) return;
  if (!CAM.stream) {
    if (!navigator.mediaDevices?.getUserMedia) return camFail('camNo');
    try { CAM.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
    catch (e) { return camFail(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'camDenied' : 'camNo'); }
    CAM.track = CAM.stream.getVideoTracks()[0];
  }
  if (S.view !== 'scan' || S.cam !== 'live' || !$('#vid')) { camStop(); return; }
  const vv = $('#vid'); vv.srcObject = CAM.stream; try { await vv.play(); } catch { }
  $('#cam')?.classList.add('ready');
  if (S.torch) setTorch(true).then(ok => { if (!ok) { S.torch = false; $('#cam')?.classList.remove('torch'); b2('[data-a=torch]', 'aria-pressed', false); } });
  ocrState('loading'); OCR.init().then(() => ocrState('ready')).catch(() => ocrState('fail'));
  CAM.loop = (CAM.loop || 0) + 1; liveLoop(CAM.loop);
  clearInterval(CAM.lum); CAM.lum = setInterval(() => lowLightOf($('#vid')), 2500); setTimeout(() => lowLightOf($('#vid')), 900);
}
function lumOf(el) { try { const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(el, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; return s / (d.length / 4); } catch { return 255; } }
function lowLightOf(el) {
  if (!el || S.torch || S.view !== 'scan') return; const lum = lumOf(el), h = $('#darkhint'); if (!h) return;
  if (lum < 72 || isDark()) { h.querySelector('span').textContent = tr(lum < 72 ? 'lowLight' : 'darkHint'); h.hidden = false; $('[data-a=torch]')?.classList.add('nudge'); }
  else h.hidden = true;
}
function cropFor(el, wide) {
  const r = $('#cam .reticle')?.getBoundingClientRect(), vr = el.getBoundingClientRect();
  const vw = el.videoWidth || el.naturalWidth, vh = el.videoHeight || el.naturalHeight; if (!vw || !r || !vr.width) return null;
  const fit = el.tagName === 'VIDEO' ? Math.max(vr.width / vw, vr.height / vh) : Math.max(vr.width / vw, vr.height / vh);
  const ox = (vr.width - vw * fit) / 2, oy = (vr.height - vh * fit) / 2;
  let x = (r.left - vr.left - ox) / fit, y = (r.top - vr.top - oy) / fit, w = r.width / fit, h = r.height / fit;
  const ex = w * (wide ? .3 : .08), ey = h * (wide ? .9 : .3); x -= ex; y -= ey; w += ex * 2; h += ey * 2;
  x = Math.max(0, x); y = Math.max(0, y); w = Math.min(vw - x, w); h = Math.min(vh - y, h);
  return [x, y, w, h];
}
function showRead(k) { const det = $('#det'), tg = det?.querySelector('.tag span'); if (!det) return; det.classList.add('on'); if (tg && tg.textContent !== pretty(k)) scramble(tg, pretty(k), 300); }
function accept(k, via) {
  const cam = $('#cam'); if (!cam || cam.classList.contains('busy')) return; CAM.last = '';
  showRead(k); cam.classList.add('busy', 'found-plate'); SFX.shutter(); buzz(20);
  setTimeout(() => { if (S.view === 'scan' && cam.isConnected) check(k, via); }, 200);
}
async function liveLoop(id) {   // navbatdagi o'qish faqat oldingisi tugagach boshlanadi — telefon qotmaydi
  while (CAM.loop === id && S.view === 'scan' && S.cam === 'live') {
    const t0 = performance.now(); await autoRead(false);
    const spent = performance.now() - t0; await new Promise(r => setTimeout(r, Math.max(40, Math.min(250, spent * .25))));
  }
}
let tick = 0;
function frameSmall(v, maxW) { const sc = Math.min(1, maxW / v.videoWidth), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return { c, sc }; }
function placeDet(v, box) {   // topilgan raqam ustiga ramka (video -> ekran koordinatalari)
  const det = $('#det'); if (!det || !box) return; const vr = v.getBoundingClientRect(), fr = $('#feed').getBoundingClientRect();
  const s = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight), ox = (vr.width - v.videoWidth * s) / 2 + vr.left - fr.left, oy = (vr.height - v.videoHeight * s) / 2 + vr.top - fr.top;
  Object.assign(det.style, { left: ox + box[0] * s + 'px', top: oy + box[1] * s + 'px', width: box[2] * s + 'px', height: box[3] * s + 'px' });
}
async function autoRead() {   // jonli kadr: neyron detektor butun kadrdan yozuvlarni topadi, raqamga o'xshaganlari o'qiladi
  const v = $('#vid'), cam = $('#cam');
  if (!v || !v.videoWidth || S.view !== 'scan' || document.hidden || !cam || cam.classList.contains('busy') || $('#ocrst')?.dataset.s !== 'ready' || OCR.busy) return null;
  // faqat nishon atrofidagi kenglik o'qiladi: kadr kichik — javob tez
  const c0 = cropFor(v, false), VW = v.videoWidth, VH = v.videoHeight;
  let roi = null; if (c0) { const [, y, , h] = c0, hh = Math.min(VH, Math.max(h * 2.2, VH * .3)), yy = Math.max(0, Math.min(VH - hh, y + h / 2 - hh / 2)); roi = [0, Math.round(yy), VW, Math.round(hh)]; }
  let r = null; try { r = await OCR.readFrame(v, inBase, roi); } catch { return null; }
  if (!r || S.view !== 'scan' || S.cam !== 'live') return r;
  const b = r.best;
  if (b && b.s >= 25) { placeDet(v, [b.box.x, b.box.y, b.box.w, b.box.h]); showRead(b.k); if (b.s >= 37 || b.k === CAM.last) accept(b.k, 'camera'); else CAM.last = b.k; }
  else { CAM.last = ''; $('#det')?.classList.remove('on'); }
  return r;
}
function snapPhoto() {   // tugma: kadrni to'liq o'lchamda olib, galereyadagi kabi butun rasmdan raqamlarni qidiramiz
  const v = $('#vid'), cam = $('#cam');
  if (!v || !v.videoWidth) { toast(tr('camWait'), 'cam'); return; }
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  SFX.shutter(); buzz(20); cam?.classList.add('snap');
  c.toBlob(b => { if (!b) return; if (S.photo) URL.revokeObjectURL(S.photo); S.photo = URL.createObjectURL(b); S.photoJob = ''; S.photoVia = 'camera'; S.cam = 'photo'; camStop(); dir = 'fade'; render(); }, 'image/jpeg', .92);
}
async function readPhoto(again) {
  const url = S.photo, cam0 = $('#cam'); if (!url || !cam0) return;
  if (S.photoJob === url && !again) { if (S.photoBusy) cam0.classList.add('busy'); else if (S.photoList) drawBoxes(S.photoImg, S.photoList); return; }   // bu rasm allaqachon o'qilyapti / o'qilgan
  S.photoJob = url; S.photoBusy = true; S.photoList = null;
  cam0.classList.add('busy'); const bt = $('#busyt'); if (bt) bt.textContent = tr(OCR.ready ? 'ocrReading' : 'ocrLoading');
  const img = new Image(); img.src = url;
  try { await img.decode(); } catch { await new Promise(r => { if (img.complete) r(); else { img.onload = r; img.onerror = r; } }); }
  let r = null; const t0 = performance.now();
  if (img.naturalWidth) { try { await OCR.init(); r = await Promise.race([OCR.readImage(img, inBase, p => { const t = $('#busyt'); if (t) t.textContent = tr('ocrReading') + ' ' + Math.round(p * 100) + '%'; }), sleep(25000).then(() => null)]); } catch { } }   // 25 s dan oshsa — qo'lda kiritish taklif qilinadi
  if (S.photo !== url) return;   // boshqa rasm tanlandi
  S.photoBusy = false; S.photoImg = img;
  $('#cam')?.classList.remove('busy');
  if (S.view !== 'scan') return;
  if (!img.naturalWidth) { SFX.err(); toast(tr('photoFail'), 'alert'); return; }
  const list = r?.all || []; S.photoList = list;
  if (!list.length) { SFX.err(); openSheet(`<h3>${esc(tr('ocrNoneT'))}</h3><p class="sp">${esc(tr('ocrNoneSub'))}</p><div class="rows"><button class="row" data-a="gallery"><span class="ic">${ic('img')}</span><span class="tx"><b>${esc(tr('otherPhoto'))}</b></span><span class="go">${ic('go', 18)}</span></button><button class="row" data-a="manual"><span class="ic">${ic('edit')}</span><span class="tx"><b>${esc(tr('manualShort'))}</b></span><span class="go">${ic('go', 18)}</span></button><button class="row" data-a="livecam"><span class="ic">${ic('cam')}</span><span class="tx"><b>${esc(tr('backToCam'))}</b></span><span class="go">${ic('go', 18)}</span></button></div>`); return; }
  drawBoxes(img, list);
  const via = S.photoVia || 'gallery';
  const hitL = list.filter(x => inBase(x.k));
  if (list.length === 1 || hitL.length === 1) { accept((hitL[0] || list[0]).k, via); return; }   // darhol Topildi / Topilmadi
  SFX.ok(); photoSheet(list, ((performance.now() - t0) / 1000).toFixed(1));
}
function drawBoxes(img, list) {   // rasm ustida topilgan raqamlar ramkasi
  const f = $('#feed'); if (!f) return; f.querySelectorAll('.pbox').forEach(e => e.remove());
  const W = f.clientWidth, H = f.clientHeight, w = img.naturalWidth, h = img.naturalHeight, s = Math.min(W / w, H / h), ox = (W - w * s) / 2, oy = (H - h * s) / 2;
  for (const it of list) { if (!it.box) continue; const b = document.createElement('div'); b.className = 'pbox ' + (inBase(it.k) ? 'hit' : 'miss');
    Object.assign(b.style, { left: ox + it.box.x * s + 'px', top: oy + it.box.y * s + 'px', width: it.box.w * s + 'px', height: it.box.h * s + 'px' });
    b.innerHTML = `<span>${esc(pretty(it.k))}</span>`; f.appendChild(b); }
}
function photoSheet(list, sec) {
  const hits = list.filter(x => inBase(x.k)).length;
  openSheet(`<h3>${esc(tr('photoFound', list.length))}</h3><p class="sp">${esc(tr('photoSub', hits, sec))}</p><div class="rows">${list.map(x => { const hit = inBase(x.k); return `<button class="row" data-a="photopick" data-k="${x.k}"><span class="tx">${plate(x.k, 's')}</span><span class="chip ${hit ? 'r' : 'g'}"><i></i>${esc(tr(hit ? 'inBaseChip' : 'notInBaseChip'))}</span><span class="go">${ic('go', 18)}</span></button>`; }).join('')}</div><button class="btn ghost" data-a="close" style="margin-top:12px">${esc(tr('close'))}</button>`);
}
let gInput = null, pickT = 0, lastPick = null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fileBytes(f) {   // bulutdagi (Telegram, Drive) fayl birinchi o'qishda hali tushmagan bo'lishi mumkin — qayta urinamiz
  for (let i = 0; i < 4; i++) { try { const b = await f.arrayBuffer(); if (b && b.byteLength) return b; } catch { } await sleep(400 * (i + 1)); }
  return null;
}
async function onPhotoFile(f) {
  if (!f || f === lastPick) return; lastPick = f; pickT = 0;
  camStop(); closeSheet(); S.photoVia = 'gallery'; S.cam = 'photo'; S.photoJob = ''; if (S.photo) { try { URL.revokeObjectURL(S.photo); } catch { } S.photo = ''; }
  if (S.view !== 'scan') { S.stack = []; S.view = 'scan'; } dir = 'fade'; render();
  const cam = $('#cam'); cam?.classList.add('busy'); const bt = $('#busyt'); if (bt) bt.textContent = tr('photoWait');
  const buf = await fileBytes(f);
  if (!buf) { $('#cam')?.classList.remove('busy'); SFX.err(); toast(tr('photoFail'), 'alert'); S.cam = 'live'; render(); return; }
  S.photo = URL.createObjectURL(new Blob([buf], { type: f.type || 'image/jpeg' })); render();   // rasm darhol ko'rinadi, o'qish boshlanadi
}
function pickPhoto() {
  if (!gInput) { gInput = document.createElement('input'); gInput.type = 'file'; gInput.accept = 'image/*'; gInput.hidden = true; document.body.appendChild(gInput);
    gInput.addEventListener('change', () => onPhotoFile(gInput.files?.[0]));
    gInput.addEventListener('cancel', () => { pickT = 0; if (S.view === 'scan' && S.cam === 'live' && S.me) camStart(); }); }
  lastPick = null; gInput.value = ''; pickT = Date.now(); gInput.click();
}
// Ilovaga qaytilganda fayl tanlash natijasi kechikib kelsa ham yo'qolmasin (ba'zi telefonlarda «change» kelmaydi)
function pickReturned() {
  setTimeout(() => {
    if (pickT && gInput?.files?.[0] && gInput.files[0] !== lastPick) return onPhotoFile(gInput.files[0]);
    const fx = $('#fxls'); if (fx?.files?.[0] && fx.files[0] !== importFile.last) return importFile(fx.files[0]);
    if (pickT && Date.now() - pickT > 1500) { pickT = 0; if (S.view === 'scan' && S.cam === 'live' && S.me && !document.hidden) camStart(); }
  }, 1600);
}
function armScan() {
  if (S.cam === 'live') { camStart(); return; }
  if (S.cam === 'photo') { readPhoto(); return; }
  const img = $('#camimg'), det = $('#det'), cam = $('#cam'); if (!img || !det) return;
  clearTimeout(detT);
  const place = () => {
    const c = CARS[S.car], f = $('#feed'); if (!f || !img.naturalWidth) return;
    const W = f.clientWidth, H = f.clientHeight, w = img.naturalWidth, h = img.naturalHeight, s = Math.max(W / w, H / h), ox = (W - w * s) / 2, oy = (H - h * s) / 2;
    const [x0, y0, x1, y1] = c.box;
    Object.assign(det.style, { left: ox + x0 * w * s + 'px', top: oy + y0 * h * s + 'px', width: (x1 - x0) * w * s + 'px', height: (y1 - y0) * h * s + 'px' });
  };
  const lowLight = () => { if (S.torch) return; let lum = 255; try { const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; lum = s / (d.length / 4); } catch { } const dark = lum < 72, night = isDark(); if (dark || night) { const h = $('#darkhint'); if (h) { h.querySelector('span').textContent = tr(dark ? 'lowLight' : 'darkHint'); h.hidden = false; } $('[data-a=torch]')?.classList.add('nudge'); } };
  const go2 = () => { place(); setTimeout(lowLight, 500); FX.clip(cam); detT = setTimeout(() => { det.classList.add('on'); cam.classList.add('found-plate'); const a = $('#aim span'); if (a) scramble(a, pretty(CARS[S.car].p), 700); const tg = det.querySelector('.tag span'); if (tg) scramble(tg, pretty(CARS[S.car].p), 650); SFX.bio(); }, 900); };
  if (img.complete && img.naturalWidth) go2(); else img.onload = go2;
}
function shoot(via) {
  const cam = $('#cam'); if (!cam || cam.classList.contains('busy')) return;
  if (S.cam === 'live') { snapPhoto(); return; }
  if (S.cam === 'photo') { readPhoto(true); return; }
  $('#det')?.classList.add('on'); SFX.shutter(); buzz(20);
  cam.classList.add('busy'); setTimeout(() => { if (S.view === 'scan' && cam.isConnected) check(CARS[S.car].p, via); }, 1250);
}
function check(k, via) {
  if (S.cam === 'photo') { S.cam = 'live'; if (S.photo) { try { URL.revokeObjectURL(S.photo); } catch { } S.photo = ''; } S.photoJob = ''; S.photoList = null; }   // natijadan keyin skaner yana jonli kameraga qaytadi
  const recs = findRecs(k), d = new Date();
  const lid = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  S.log.unshift({ id: lid, d: dmy(d), t: hm(d), ts: d.getTime(), k, f: recs.length > 0, via, u: S.me }); svSoon(); if (S.log.length > 500) S.log.length = 500;
  S.recent = [k, ...S.recent.filter(x => x !== k)].slice(0, 6); savePrefs(); saveWork();
  S.res = { k, recs, i: 0, lid };
  reveal(recs.length ? 'r' : 'g', () => {
    go('result');
    if (recs.length) { SFX.alert(); buzz([160, 90, 160, 90, 260]); const fx = document.createElement('div'); fx.className = 'alarmfx'; app.appendChild(fx); setTimeout(() => fx.remove(), 3200); app.classList.add('jolt'); setTimeout(() => app.classList.remove('jolt'), 500); } else SFX.ok();
  });
}


/* ---------- Umumiy baza: server bilan sinxronlash ----------
   Tekshiruv doim qurilmadagi bazadan (internetsiz ham ishlaydi). Internet bo'lsa, har 4 soniyada server bilan
   almashadi: administrator yuklagan ro'yxat, xodimlar va rollar barcha qurilmalarga tushadi; jurnal va
   dalolatnomalar markazga yuboriladi. Parol serverda bcrypt xeshi bilan tekshiriladi, qurilmada faqat PBKDF2 xeshi. */
const API = 'https://markazcrm.uz/mibapi/api.php';
const SV = Object.assign({ tok: '', login: '', rev: 0, baseRev: -1, authFp: '', dirtyBase: false }, store.get('srv', {}), { st: 'off', busy: false, at: 0, applying: false, first: true });
const svSave = () => store.set('srv', { tok: SV.tok, login: SV.login, rev: SV.rev, baseRev: SV.baseRev, authFp: SV.authFp, dirtyBase: SV.dirtyBase });
const devName = () => { const ua = navigator.userAgent, m = ua.match(/Android[^;)]*;\s*([^;)]+?)(?:\sBuild|\))/); return (m ? m[1] : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : 'Brauzer').replace(/[^\w .-]/g, '').slice(0, 40); };
async function api(a, body, q = '', ms = 12000) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
  try {
    const opt = { method: body ? 'POST' : 'GET', headers: { 'X-Dev': devName() }, signal: ctl.signal, cache: 'no-store' };
    if (SV.tok) opt.headers['X-Token'] = SV.tok;
    if (body) {
      opt.headers['Content-Type'] = 'application/json'; const js = JSON.stringify(body);
      if (js.length > 200000 && window.CompressionStream) { try { opt.body = await new Response(new Blob([js]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); } catch { opt.body = js; } } else opt.body = js;
    }
    const r = await fetch(API + '?a=' + a + q, opt); let j = {}; try { j = await r.json(); } catch { }
    return { net: true, code: r.status, ...j };
  } catch { return { net: false, ok: false, e: 'net' }; } finally { clearTimeout(to); }
}
const authDoc = () => ({ users: S.users, roles: S.roles, nextId: S.nextId, cfg: S.cfg });
const authFp = () => JSON.stringify([S.users.map(({ last, fails, ...u }) => u), S.roles, S.nextId, S.cfg]);
const canAdm = () => ['users', 'roles', 'settings'].some(can);
const tsOf = l => l.ts || (() => { const [d, m, y] = String(l.d || '').split('.'), [h, mi] = String(l.t || '0:0').split(':'); return new Date(+y || 2000, (+m || 1) - 1, +d || 1, +h || 0, +mi || 0).getTime(); })();
function setNet(st) {
  SV.st = st; const el = $('#netc'); if (el) { el.dataset.s = st; el.innerHTML = netBadge(); }
  const c = $('#netcard'); if (c) c.outerHTML = netCard();
}
const netBadge = () => SV.st === 'on' || SV.st === 'sync' ? `${ic(SV.st === 'sync' ? 'sync' : 'cloud', 13)}${esc(tr('netOn'))}` : `${ic('plane', 13)}${esc(tr('offChip'))}`;
const agoTxt = t => { if (!t) return tr('netNever'); const s = Math.round((Date.now() - t) / 1000); return s < 10 ? tr('netNow') : s < 60 ? tr('netSec', s) : tr('netMin', Math.round(s / 60)); };
const netCard = () => `<div class="card offcard" id="netcard" data-s="${SV.st}"><span class="pl0">${ic(SV.st === 'on' || SV.st === 'sync' ? 'cloud' : 'plane', 20)}</span><div><b>${esc(tr(SV.st === 'on' || SV.st === 'sync' ? 'netTitle' : 'offTitle'))}</b><small>${esc(SV.tok ? tr(SV.st === 'on' || SV.st === 'sync' ? 'netSub' : 'netOffSub', agoTxt(SV.at)) : tr('netNoTok'))}</small></div><span class="chip ${SV.st === 'on' || SV.st === 'sync' ? 'g' : 'y'}"><i></i>${esc(SV.st === 'on' || SV.st === 'sync' ? tr('netOn') : tr('offChip'))}</span></div>`;
function markBase() { if (S.me && SV.tok && can('base') && !SV.applying) { SV.dirtyBase = true; svSave(); svSoon(); } }
let svT = 0; const svSoon = () => { clearTimeout(svT); svT = setTimeout(() => svSync(true), 300); };
function svKick(e) {
  SV.tok = ''; svSave(); setNet('off');
  if (S.me && ['blocked', 'expired', 'gone'].includes(e)) { lockApp(); toast(tr(e === 'gone' ? 'svGone' : e === 'expired' ? 'expiredAcc' : 'svBlocked'), 'lock'); }
}
function svApply(r) {
  const ch = new Set(); SV.applying = true;
  try {
    if (r.auth) {
      const d = r.auth.doc; d.users.forEach(u => { if (u.login === 'admin' && u.name === 'Aliyev Sherzod Baxtiyorovich') { u.name = USERS0[0].name; SV.fixName = 1; } }); S.users = d.users; S.roles = d.roles; S.nextId = Math.max(d.nextId || 0, ...d.users.map(u => u.id + 1)); S.cfg = Object.assign(S.cfg, d.cfg || {});
      SV.authFp = SV.fixName ? '' + Math.random() : authFp(); SV.fixName = 0; store.set('auth', { v: 1, users: S.users, roles: S.roles, nextId: S.nextId, cfg: S.cfg, pw: PW }); ch.add('auth');
      const u = S.users.find(x => x.login === SV.login);
      if (!u || u.status === 'blocked') { svKick(u ? 'blocked' : 'gone'); return; }
      if (S.me && S.me !== u.id) S.me = u.id;
    }
    if (r.base) {
      S.base = r.base.doc; IDX = null; persistBase(); SV.baseRev = r.base.rev; SV.dirtyBase = false; ch.add('base');
      if (!SV.first) toast(tr('svBase', S.base.rows.length.toLocaleString('ru-RU')), 'db');
    } else if (!SV.dirtyBase) SV.baseRev = r.baseRev;
    if (r.baseRev === 0 && can('base') && S.base.rows.length && !SV.dirtyBase) { SV.dirtyBase = true; svSoon(); }   // server bo'sh — birinchi administrator ro'yxatni yuklaydi
    let hot = null;
    for (const e of r.ev || []) {
      const v = { ...e.v, sv: 1 }, L = e.kind === 'act' ? S.acts : S.log, by = x => e.kind === 'act' ? (x.id || x.no) === (v.id || v.no) : x.id === v.id;
      const old = L.find(by); if (old) { old.sv = 1; continue; }
      L.push(v); ch.add(e.kind);
      if (e.kind === 'log' && v.f && v.u !== S.me && !SV.first && Date.now() - tsOf(v) < 10 * 60000) hot = v;
    }
    if (ch.has('log')) { S.log.sort((a, b) => tsOf(b) - tsOf(a)); if (S.log.length > 2000) S.log.length = 2000; }
    if (ch.has('act')) S.acts.sort((a, b) => tsOf(b) - tsOf(a));
    if (ch.has('log') || ch.has('act')) saveWork();
    if (hot) { const u = user(hot.u); toast(tr('svHot', pretty(hot.k), u ? u.name.split(' ').slice(0, 2).join(' ') : '—'), 'alert'); SFX.alert(); buzz([120, 80, 120]); }
  } finally { SV.applying = false; }
  if (ch.size && S.me && !SV.first) {
    const quiet = !sheet.hidden || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (!quiet && ['journal', 'admin', 'users', 'user', 'roles', 'role', 'base', 'profile', 'org', 'security'].includes(S.view)) { const st = view.scrollTop; dir = 'none'; render(); view.scrollTop = st; }
  }
}
async function svSync(force) {
  if (!SV.tok || !S.me || SV.busy) return; if (!force && document.hidden) return;
  SV.busy = true; if (SV.st !== 'on') setNet('sync');
  try {
    const q = [...S.log.filter(l => !l.sv && l.u === S.me).map(v => ({ kind: 'log', v })), ...S.acts.filter(a => !a.sv && a.u === S.me).map(v => ({ kind: 'act', v }))].slice(0, 300);
    if (q.length) { const r = await api('push', { ev: q }); if (!r.net) return setNet('off'); if (r.code === 401) return svKick(r.e); if (r.ok) { q.forEach(x => x.v.sv = 1); saveWork(); } }
    if (SV.authFp && canAdm() && authFp() !== SV.authFp) {
      const r = await api('auth', { doc: authDoc() }); if (!r.net) return setNet('off'); if (r.code === 401) return svKick(r.e);
      if (r.ok) SV.authFp = authFp(); else { toast(tr('svFail'), 'alert'); SV.authFp = ''; SV.rev = 0; }
    }
    if (SV.dirtyBase && can('base') && SV.authFp) {
      const r = await api('base', { doc: (({ stored, ...b }) => b)(S.base) }, '', 120000); if (!r.net) return setNet('off'); if (r.code === 401) return svKick(r.e);
      if (r.ok) { SV.dirtyBase = false; SV.baseRev = r.rev; toast(tr('svBaseSent'), 'cloud'); } else if (r.code === 403) SV.dirtyBase = false;
    }
    const r = await api('sync', null, `&since=${SV.authFp ? SV.rev : 0}&base=${SV.baseRev}`, 60000);
    if (!r.net) return setNet('off'); if (r.code === 401) return svKick(r.e); if (!r.ok) return setNet('off');
    svApply(r); if (!SV.tok) return;
    SV.rev = r.rev; SV.at = Date.now(); SV.first = false; svSave(); setNet('on');
    if (r.more) svSoon();
  } finally { SV.busy = false; }
}
async function svLogin(lg, pw) {   // server javob bermasa (internet yo'q) — null: qurilmadagi hisob bilan kiriladi
  if (SV.tok) { api('logout', {}); SV.tok = ''; }
  const r = await api('login', { login: lg, password: pw }, '', 8000);
  if (!r.net || r.code >= 500) return null;
  if (!r.ok) return r;
  if (SV.login !== r.login) { SV.rev = 0; SV.baseRev = -1; SV.authFp = ''; }
  SV.tok = r.token; SV.login = r.login; SV.first = true; svSave();
  const s = await api('sync', null, `&since=0&base=${SV.baseRev}`, 60000);
  if (s.ok) { svApply(s); SV.rev = s.rev; SV.at = Date.now(); SV.first = false; svSave(); setNet('on'); }
  return r;
}

/* ---------- Kirish ---------- */
function doLogin(lg, pw) {
  const btn = $('#lbtn'), err = $('#lerr'); S.form.err = '';
  if (!lg || !pw) { err.textContent = tr('fillBoth'); SFX.err(); $('#lf').classList.add('shake'); setTimeout(() => $('#lf')?.classList.remove('shake'), 450); return; }
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
  setTimeout(async () => {
    const fail = m => { S.form = { ...S.form, lg, pw: '', err: m }; render(); SFX.err(); buzz(80); const f = $('#lf'); f?.classList.add('shake'); };
    const sr = await svLogin(lg.toLowerCase(), pw);
    if (sr && !sr.ok) return fail(sr.e === 'blocked' || sr.e === 'nowblocked' ? tr(sr.e === 'blocked' ? 'blocked' : 'nowBlocked') : sr.e === 'expired' ? tr('expiredAcc') : tr('wrong', sr.left ?? S.cfg.attempts));
    const u = S.users.find(x => x.login === lg.toLowerCase());
    if (sr && sr.ok && u) { await setPw(u.login, pw); u.fails = 0; return loginAs(u); }
    if (u && u.status === 'blocked') return fail(tr('blocked'));
    if (u && !PW[u.login]) return fail(tr('noPwSet'));
    if (!u || !(await checkPw(u.login, pw))) {
      if (u) { u.fails++; saveAuth(); if (u.fails >= S.cfg.attempts) { u.status = 'blocked'; saveAuth(); return fail(tr('nowBlocked')); } return fail(tr('wrong', S.cfg.attempts - u.fails)); }
      return fail(tr('wrong', S.cfg.attempts));
    }
    if (u.until < iso(new Date())) return fail(tr('expiredAcc'));
    loginAs(u);
  }, 650);
}
function loginAs(u) {
  const lb = $('#lbtn');
  if (lb && !loginAs.go) { lb.disabled = true; lb.classList.add('done'); lb.innerHTML = ic('check', 24); setTimeout(() => reveal('b', () => { loginAs.go = 1; loginAs(u); loginAs.go = 0; }), 380); return; }
  u.fails = 0; S.me = u.id; S.form = {}; const d = new Date(); u.last = `${dmy(d)} ${hm(d)}`; saveAuth();
  S.lastLogin = u.login; savePrefs(); S.stack = [];
  if (u.must) { dir = 'fwd'; S.view = 'newpw'; render(); return; }
  SFX.login(); dir = 'fade'; S.view = 'admin'; render(); toast(tr('welcome', u.name.split(' ')[1] || u.name)); try { OCR.init(); } catch { } if (!store.get('seen280', false)) setTimeout(whatsNew, 1400);
  resetIdle(); svSoon();
}
const pwOk = p => p.length >= 8 && /\d/.test(p) && /[A-Za-zА-Яа-я]/.test(p);
function genPw() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ', a = 'abcdefghijkmnpqrstuvwxyz', n = '23456789'; let s = ''; const r = x => x[Math.floor(Math.random() * x.length)]; s = r(A) + r(a) + r(a) + r(a) + '-' + r(n) + r(n) + r(n) + r(n); return s; }
let idleT;
function resetIdle() { clearTimeout(idleT); if (S.me) idleT = setTimeout(() => { if (S.me && !['login', 'lang', 'splash'].includes(S.view)) { lockApp(); toast(tr('lockedMsg'), 'lock'); } }, S.cfg.autolock * 60000); }
function lockApp() { camStop(); S.me = null; S.form = {}; S.stack = []; dir = 'fade'; S.view = 'login'; closeSheet(); render(); }

/* ---------- Excel ---------- */
function guessCol(cols, rows) {
  let best = 0, bs = -1;
  cols.forEach((c, j) => { let s = rows.slice(0, 30).filter(r => isPlate(key(r[j] ?? ''))).length * 2 + (/raqam|номер|plate/i.test(c) ? 3 : 0); if (s > bs) { bs = s; best = j; } });
  return best;
}
function parseBook(buf, name) {
  if (!window.XLSX) throw new Error('xlsx');
  const wb = XLSX.read(buf, { type: 'array' }), ws = wb.Sheets[wb.SheetNames[0]];
  const a = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }).filter(r => r.some(v => String(v).trim() !== ''));
  if (a.length < 2) throw new Error('empty');
  const cols = a[0].map((c, i) => String(c).trim() || `#${i + 1}`), rows = a.slice(1);
  return { name, cols, rows, guess: guessCol(cols, rows) };
}
const numify = v => { if (typeof v === 'number') return v; const t = String(v ?? '').trim(); return /^\d[\d\s]{4,}$/.test(t) ? Number(t.replace(/\s/g, '')) : t; };
function parseDocx(buf, name) {
  const cfb = XLSX.CFB.read(buf, { type: 'array' }), f = XLSX.CFB.find(cfb, 'word/document.xml') || XLSX.CFB.find(cfb, '/word/document.xml');
  if (!f) throw new Error('nodoc');
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(f.content), 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const txt = el => [...el.getElementsByTagNameNS(W, 't')].map(t => t.textContent).join('');
  let best = null, bs = 0;
  for (const tb of doc.getElementsByTagNameNS(W, 'tbl')) {
    const rows = [...tb.getElementsByTagNameNS(W, 'tr')].map(tr => [...tr.getElementsByTagNameNS(W, 'tc')].map(tc => [...tc.getElementsByTagNameNS(W, 'p')].map(txt).join(' ').trim()));
    const sc = rows.flat().filter(v => isPlate(key(v))).length; if (sc > bs) { bs = sc; best = rows; }
  }
  if (best && best.length > 1) { const cols = best[0].map((c, i) => c || '#' + (i + 1)), rows = best.slice(1).filter(r => r.some(v => v)).map(r => r.map(numify)); return { name, kind: 'docxt', cols, rows, guess: guessCol(cols, rows) }; }
  const re = /(\d{2})\s?([A-Z])\s?(\d{3})\s?([A-Z]{2})(?![A-Z])|(\d{2})\s?(\d{3})\s?([A-Z]{3})(?![A-Z])/g, rows = [];
  for (const p of doc.getElementsByTagNameNS(W, 'p')) { const t = txt(p), up = t.toUpperCase(); let m; while ((m = re.exec(up))) rows.push([pretty(key(m[0])), t.trim()]); }
  if (!rows.length) throw new Error('noplates');
  return { name, kind: 'docxp', cols: [tr('plateLbl'), tr('ctxCol')], rows, guess: 0 };
}
function parseAny(buf, name) {
  if (/\.doc$/i.test(name)) throw new Error('docold');
  if (/\.docx$/i.test(name)) return parseDocx(buf, name);
  if (buf[0] === 0x50 && buf[1] === 0x4B) { try { const c = XLSX.CFB.read(buf, { type: 'array' }); if (XLSX.CFB.find(c, 'word/document.xml') || XLSX.CFB.find(c, '/word/document.xml')) return parseDocx(buf, name); } catch { } }
  const m = parseBook(buf, name); m.kind = /\.csv$/i.test(name) ? 'csv' : 'xlsx'; return m;
}
function analyze(m, pc) {
  const sumCol = m.cols.findIndex(c => /summa|qarz|сумм/i.test(c)), seen = new Map(), reg = {}, bad = []; let valid = 0, sum = 0;
  m.rows.forEach((r, i) => {
    const k = key(r[pc] ?? '');
    if (!k) return bad.push({ i, v: '', why: 'empty' });
    if (!isPlate(k)) return bad.push({ i, v: r[pc], why: 'format' });
    if (!REG[k.slice(0, 2)]) return bad.push({ i, v: r[pc], why: 'region' });
    valid++; seen.set(k, (seen.get(k) || 0) + 1); reg[k.slice(0, 2)] = (reg[k.slice(0, 2)] || 0) + 1;
    if (sumCol >= 0) { const n = typeof r[sumCol] === 'number' ? r[sumCol] : Number(String(r[sumCol] ?? '').replace(/[^\d]/g, '')); if (n) sum += n; }
  });
  return { total: m.rows.length, valid, bad, uniq: seen.size, multi: [...seen.values()].filter(v => v > 1).length, reg: Object.entries(reg).sort((a, b) => b[1] - a[1]), sum, sumCol };
}
function saveImport(pc) {
  const m = S.imp; const rows = m.rows.filter(r => { const k = key(r[pc] ?? ''); return isPlate(k) && REG[k.slice(0, 2)]; });
  const d = new Date();
  S.base = { cols: m.cols, rows, pc, file: m.name, loaded: `${dmy(d)} ${hm(d)}`, by: me()?.name.split(' ').slice(0, 2).join(' ') || '—', until: S.base.until && S.base.until > iso(d) ? S.base.until : addDays(30) };
  S.imp = null; persistBase(); return rows.length;
}
function importFile(f) {
  if (!f || f === importFile.last) return; importFile.last = f; delete $('#fxls')?.dataset.picking;
  const steps = ['st_read', 'st_find', 'st_check', 'st_done'];
  openSheet(`<h3>${esc(tr('importTitle'))}</h3><div class="ifile">${ic(/\.docx?$/i.test(f.name) ? 'doc' : 'xls', 22)}<div><b>${esc(f.name)}</b><small>${(f.size / 1024).toFixed(1).replace('.', ',')} KB</small></div></div><ul class="isteps">${steps.map(k => `<li>${esc(tr(k))}</li>`).join('')}</ul><div class="progress"><i></i></div>`);
  const li = [...sheet.querySelectorAll('.isteps li')], on = i => li.forEach((x, j) => { x.className = j < i ? 'dn' : j === i ? 'cur' : ''; });
  on(0); SFX.tap();
  const r = new FileReader(); let tries = 0;
  r.onerror = () => { if (++tries < 4) setTimeout(() => r.readAsArrayBuffer(f), 600 * tries); else { closeSheet(); toast(tr('badFile'), 'alert'); SFX.err(); } };
  r.onload = () => {
    if (!r.result || !r.result.byteLength) { if (++tries < 4) return setTimeout(() => r.readAsArrayBuffer(f), 600 * tries); }
    let m, err;
    try { m = parseAny(new Uint8Array(r.result), f.name); } catch (e) { err = e.message; }
    setTimeout(() => on(1), 350); setTimeout(() => on(2), 750);
    setTimeout(() => {
      if (err) { closeSheet(); toast(tr(err === 'docold' ? 'docOld' : err === 'noplates' ? 'noPlates' : 'badFile'), 'alert'); SFX.err(); return; }
      on(4); SFX.ok(); setTimeout(() => { S.imp = m; S.imp.pc = m.guess; go('picker'); }, 380);
    }, 1150);
  };
  r.readAsArrayBuffer(f);
}
function persistBase() { try { if (S.base.rows.length) localStorage.setItem('mibq.base', JSON.stringify(S.base)); else localStorage.removeItem('mibq.base'); S.base.stored = true; } catch { S.base.stored = false; } markBase(); }
async function loadSample(open) {
  const m = parseBook(Uint8Array.from(atob(BAZA_XLSX), c => c.charCodeAt(0)), 'baza.xlsx');
  m.kind = 'xlsx'; if (open) { S.imp = m; go('picker'); } else { S.imp = m; saveImport(m.guess); S.base.by = 'G‘aniyev Axrorjon'; persistBase(); }
}

/* ---------- Amallar ---------- */
const A = {
  setlang(b) { S.lang = b.dataset.l; render(); },
  langok() { if (!S.lang) S.lang = 'uz'; savePrefs(); go('login'); },
  setlang2(b) { S.lang = b.dataset.l; savePrefs(); render(); },
  eye(b) { const i = $('#' + b.dataset.t); i.type = i.type === 'password' ? 'text' : 'password'; b.innerHTML = ic(i.type === 'password' ? 'eye2' : 'eyeoff'); },
  otheruser() { S.form = { quick: false }; render(); },
  bio() {
    const u = S.users.find(x => x.login === S.lastLogin);
    openSheet(`<h3 style="text-align:center">${esc(tr('bioTitle'))}</h3><div class="fp" id="fp">${ic('finger', 54)}</div><button class="btn ghost" data-a="close">${esc(tr('cancel'))}</button>`);
    setTimeout(() => { const fp = $('#fp'); if (!fp) return; fp.classList.add('done'); fp.innerHTML = ic('check', 48); SFX.bio(); }, 1100);
    setTimeout(() => { if (sheet.hidden) return; closeSheet(); if (!u || u.status !== 'active' || u.until < iso(new Date())) { S.form = { quick: false, lg: u?.login, err: tr(u?.status === 'blocked' ? 'blocked' : 'expiredAcc') }; render(); return; } loginAs(u); }, 1650);
  },
  tab(b) { SFX.nav(); const same = S.view === b.dataset.t; tab(b.dataset.t); if (!same) nav.querySelector('[aria-current] svg')?.classList.add('pop'); },
  go(b) { SFX.tap(); go(b.dataset.v); },
  back() { SFX.tap(); back(); },
  close() { closeSheet(); },
  car(b) { S.car = (S.car + +b.dataset.d + CARS.length) % CARS.length; SFX.tap(); dir = 'fade'; render(); },
  torch() { S.torch = !S.torch; SFX.tap(); if (S.cam === 'live') setTorch(S.torch).then(ok => { if (!ok && S.torch) toast(tr(CAM.track ? 'torchNo' : 'torchWait'), 'torch'); }); $('#cam')?.classList.toggle('torch', S.torch); b2('[data-a=torch]', 'aria-pressed', S.torch); $('[data-a=torch]')?.classList.remove('nudge'); const h = $('#darkhint'); if (h) h.hidden = true; },
  shoot() { shoot('camera'); },
  gallery() { SFX.tap(); pickPhoto(); },
  photopick(b) { closeSheet(); check(b.dataset.k, S.photoVia || 'gallery'); },
  livecam() { SFX.tap(); closeSheet(); S.cam = 'live'; S.photoJob = ''; S.photoList = null; CAM.err = ''; dir = 'fade'; render(); },
  samples() { SFX.tap(); camStop(); S.cam = 'sample'; dir = 'fade'; render(); },
  addrole() { SFX.tap(); openSheet(`<h3>${esc(tr('addRole'))}</h3><form data-f="addrole" novalidate><label class="lbl" for="rn">${esc(tr('roleNameL'))}</label><input class="field" id="rn" autocomplete="off" placeholder="${esc(tr('roleNamePh'))}"><p class="err" id="rn-e"></p>
<p class="lbl" style="margin-top:6px">${esc(tr('rolePerms'))}</p><div class="card" style="padding:4px 14px">${PERMS.map(p => `<label class="perm"><div class="tx"><b>${esc(tr('p_' + p))}</b><small>${esc(tr('p_' + p + '_d'))}</small></div><input type="checkbox" name="rp" value="${p}" ${p === 'search' ? 'checked' : ''} class="chk"></label>`).join('')}</div>
<button class="btn" style="margin-top:14px">${esc(tr('createRole'))}</button></form><button class="btn ghost" data-a="close" style="margin-top:8px">${esc(tr('cancel'))}</button>`); },
  delrole() { const r = S.roles.find(x => x.id === S.rid); if (!r || r.sys || ['admin', 'chief', 'officer', 'viewer'].includes(r.id)) return; if (S.users.some(u => u.role === r.id)) { toast(tr('roleInUse'), 'lock'); SFX.err(); return; } S.roles = S.roles.filter(x => x.id !== r.id); saveAuth(); SFX.ok(); S.stack.pop(); dir = 'bk'; S.view = 'roles'; render(); toast(tr('roleDeleted')); },
  gpick(b) { S.car = +b.dataset.i; closeSheet(); dir = 'fade'; render(); setTimeout(() => shoot('gallery'), 350); },
  manual() { plateSheet('', 'manual'); },
  userecent(b) { closeSheet(); check(b.dataset.k, 'manual'); },
  setseason(b) { S.season = b.dataset.k; savePrefs(); SFX.tap(); dir = 'fade'; render(); },
  act() {
    const u = me(), r = S.res.recs[S.res.i];
    openSheet(`<h3>${esc(tr('actTitle'))}</h3><div class="actplate">${plate(S.res.k, 's')}<span>${esc(r ? String(r[2] ?? '') : '')}</span></div>
<form data-f="act" novalidate><label class="lbl" for="ap">${esc(tr('actPlace'))}</label><input class="field" id="ap" value="${esc((S.cfg.org || u.dept) + ', ')}" autocomplete="off"><p class="err" id="ap-e"></p>
<p class="lbl">${esc(tr('actState'))}</p><div class="seg" id="ast">${['spot', 'tow', 'lot'].map((k, i) => `<button type="button" data-a="astate" data-k="${k}" aria-pressed="${i === 2}">${esc(tr('st_' + k))}</button>`).join('')}</div>
<label class="lbl" for="an" style="margin-top:14px">${esc(tr('actNote'))}</label><textarea class="field" id="an" rows="3" placeholder="${esc(tr('actNotePh'))}" style="padding:14px 16px;font-weight:600;resize:none"></textarea>
<label class="chk"><input type="checkbox" id="adr"><span>${esc(tr('actDriver'))}</span></label>
<div style="display:grid;gap:9px;margin-top:16px"><button class="btn amber">${ic('doc', 20)}${esc(tr('actSave'))}</button><button type="button" class="btn ghost" data-a="close">${esc(tr('cancel'))}</button></div></form>`);
    const f = $('#ap'); setTimeout(() => f?.setSelectionRange(f.value.length, f.value.length), 90);
  },
  astate(b) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); SFX.tap(); },
  viewact(b) { const a = S.acts.find(x => x.no === b.dataset.n); if (a) actSheet(a); },
  entry(b) {
    const l = S.log.find(x => x.id === b.dataset.id); if (!l) return; const u = user(l.u), a = S.acts.find(x => x.lid === l.id);
    openSheet(`<h3>${esc(tr('entry'))}</h3><div class="actplate" style="margin-top:12px">${plate(l.k, 's')}${l.f ? `<span class="chip r"><i></i>${esc(tr('fFound'))}</span>` : `<span class="chip g"><i></i>${esc(tr('fNot'))}</span>`}</div>
<div class="card" style="margin-top:12px"><dl class="kv"><div><dt>${esc(tr('timeL'))}</dt><dd>${esc(l.d + ' ' + l.t)}</dd></div><div><dt>${esc(tr('sourceL'))}</dt><dd>${esc(tr('via_' + l.via))}</dd></div><div><dt>${esc(tr('officer'))}</dt><dd>${esc(u ? u.name : '—')}</dd></div>${REG[l.k.slice(0, 2)] ? `<div><dt>${esc(tr('regionLbl'))}</dt><dd>${esc(L2(REG[l.k.slice(0, 2)]))}</dd></div>` : ''}${a ? `<div><dt>${esc(tr('actTitle'))}</dt><dd>${esc(a.no)}</dd></div>` : ''}</dl></div>
<div style="display:grid;gap:9px;margin-top:16px">${a ? `<button class="btn ghost" data-a="viewact" data-n="${a.no}">${ic('doc', 18)}${esc(tr('actDone', a.no))}</button>` : ''}<button class="btn" data-a="recheckentry" data-k="${l.k}">${esc(tr('recheck'))}</button><button class="btn ghost" data-a="close">${esc(tr('close'))}</button></div>`);
  },
  recheckentry(b) { closeSheet(); check(b.dataset.k, 'manual'); },
  fix() { plateSheet(pretty(S.res.k), 'fix'); },
  rec(b) { const r = S.res; r.i = (r.i + +b.dataset.d + r.recs.length) % r.recs.length; SFX.tap(); dir = +b.dataset.d > 0 ? 'fwd' : 'bk'; S.view = 'result'; render(); },
  open(b) { SFX.tap(); check(b.dataset.k, 'suggest'); },
  jf(b) { S.jf = b.dataset.f; SFX.tap(); dir = 'fade'; render(); },
  gt(b) { S.gt = +b.dataset.i; SFX.tap(); go('gtopic'); },
  user(b) { S.uid = +b.dataset.id; SFX.tap(); go('user'); },
  adduser() { S.form = { na: 180, nr: 'officer' }; SFX.tap(); go('adduser'); },
  nacc(b) { S.form.na = +b.dataset.n; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); SFX.tap(); },
  uaccess(b) { const u = user(S.uid); u.until = addDays(+b.dataset.n); SFX.ok(); render(); toast(tr('saved')); },
  resetpw() { const u = user(S.uid), p = genPw(); u.must = true; setPwFor(u.login, p); u.must = true; u.fails = 0; saveAuth(); SFX.ok(); credSheet(u, p, tr('resetDone')); },
  toggleblock() {
    const u = user(S.uid);
    if (u.id === S.me) return toast(tr('selfLock'), 'alert');
    if (u.status !== 'blocked' && u.role === 'admin' && activeAdmins() <= 1) return toast(tr('lastAdmin'), 'alert');
    u.status = u.status === 'blocked' ? 'active' : 'blocked'; u.fails = 0; SFX.ok(); dir = 'fade'; render(); toast(tr('saved'));
  },
  deluserask() {
    const u = user(S.uid);
    if (u.id === S.me) return toast(tr('selfLock'), 'alert');
    if (u.role === 'admin' && activeAdmins() <= 1) return toast(tr('lastAdmin'), 'alert');
    openSheet(`<h3>${esc(tr('delUser'))}</h3><p class="sp">${esc(tr('delUserQ', u.name))}</p><div style="display:grid;gap:9px"><button class="btn danger" data-a="deluser">${esc(tr('del'))}</button><button class="btn ghost" data-a="close">${esc(tr('cancel'))}</button></div>`);
  },
  deluser() { const du = user(S.uid); if (du) delete PW[du.login]; setTimeout(saveAuth, 0); S.users = S.users.filter(u => u.id !== S.uid); SFX.ok(); S.stack.pop(); dir = 'bk'; S.view = 'users'; closeSheet(); render(); toast(tr('saved')); },
  role(b) { S.rid = b.dataset.r; SFX.tap(); go('role'); },
  perm(b) { const r = S.roles.find(x => x.id === S.rid), p = b.dataset.p; r.perms = r.perms.includes(p) ? r.perms.filter(x => x !== p) : [...r.perms, p]; if (p === 'journal_all' && r.perms.includes(p) && !r.perms.includes('journal_own')) r.perms.push('journal_own'); SFX.tap(); b.setAttribute('aria-checked', r.perms.includes(p)); snap(); },
  pickfile() { const fx = $('#fxls'); importFile.last = null; fx.value = ''; fx.dataset.picking = '1'; fx.click(); },
  saveimp() { const n = saveImport(S.imp.pc ?? S.imp.guess); SFX.ok(); S.stack.pop(); S.view = 'base'; dir = 'bk'; render(); toast(tr('baseSaved', n)); },
  whatsnew() { whatsNew(); },
  reveal(b) { if (!document.body.classList.contains('rec')) { b.classList.toggle('on'); SFX.tap(); } },
  async sample() { openSheet(`<h3>${esc(tr('readingFile'))}</h3><p class="sp">baza.xlsx</p><div class="progress"><i></i></div>`); try { await new Promise(r => setTimeout(r, 900)); await loadSample(true); } catch { closeSheet(); toast(tr('badFile'), 'alert'); } },
  validask() { openSheet(`<h3>${esc(tr('setValid'))}</h3><p class="sp">${esc(tr('setValidSub'))}. ${esc(tr('until', isoTxt(S.base.until)))}.</p><div class="seg">${[7, 30, 90].map(n => `<button data-a="valid" data-n="${n}" aria-pressed="false">${esc(tr('days', n))}</button>`).join('')}</div><label class="lbl" for="vd" style="margin-top:16px">${esc(tr('orDate'))}</label><input class="field" id="vd" type="date" value="${S.base.until}"><button class="btn ghost" data-a="close" style="margin-top:14px">${esc(tr('close'))}</button>`); },
  valid(b) { S.base.until = addDays(+b.dataset.n); SFX.ok(); closeSheet(); render(); toast(tr('validSet', isoTxt(S.base.until))); },
  clearbaseask() { openSheet(`<h3>${esc(tr('clearBase'))}</h3><p class="sp">${esc(tr('clearBaseQ', S.base.rows.length))}</p><div style="display:grid;gap:9px"><button class="btn danger" data-a="clearbase">${esc(tr('del'))}</button><button class="btn ghost" data-a="close">${esc(tr('cancel'))}</button></div>`); },
  clearbase() { S.base.rows = []; S.base.cols = []; S.base.file = ''; persistBase(); closeSheet(); render(); toast(tr('baseCleared')); },
  cfg(b) { S.cfg[b.dataset.k] = +b.dataset.n; SFX.tap(); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); resetIdle(); snap(); },
  logo() { $('#flogo').value = ''; $('#flogo').click(); },
  nologo() { S.cfg.logo = ''; render(); },
  wipeask() { openSheet(`<h3>${esc(tr('danger'))}</h3><p class="sp">${esc(tr('wipeQ'))}</p><div style="display:grid;gap:9px"><button class="btn danger" data-a="wipe">${esc(tr('wipeAll'))}</button><button class="btn ghost" data-a="close">${esc(tr('cancel'))}</button></div>`); },
  wipe() { S.base = { cols: [], rows: [], pc: 0, file: '', loaded: '', by: '', until: addDays(30) }; persistBase(); S.log = []; S.users = S.users.filter(u => u.id <= 4); closeSheet(); render(); toast(tr('wiped')); },
  pref(b) { const k = b.dataset.k; S[k] = !S[k]; b.setAttribute('aria-checked', S[k]); savePrefs(); SFX.tap(); },
  changepw() { openSheet(`<h3>${esc(tr('changePw'))}</h3><form data-f="changepw" novalidate style="margin-top:14px"><label class="lbl" for="cp0">${esc(tr('curPw'))}</label><input class="field" id="cp0" type="password" autocomplete="current-password"><label class="lbl" for="cp1" style="margin-top:12px">${esc(tr('newPw'))}</label><input class="field" id="cp1" type="password" autocomplete="new-password"><label class="lbl" for="cp2" style="margin-top:12px">${esc(tr('newPw2'))}</label><input class="field" id="cp2" type="password" autocomplete="new-password"><p class="err" id="cperr">${esc(tr('pwRule'))}</p><div style="display:grid;gap:9px"><button class="btn">${esc(tr('save'))}</button><button type="button" class="btn ghost" data-a="close">${esc(tr('cancel'))}</button></div></form>`); },
  about() { openSheet(`<div style="display:grid;justify-items:center;gap:10px;text-align:center">${mark(40).replace('class="mark"', 'class="mark" style="width:72px;height:72px;border-radius:22px"')}<h3>MIB Qidiruv</h3><span class="chip b">${esc(tr('aboutSub'))}</span><p class="sp">${esc(tr('aboutText'))}</p><p class="sp" style="margin-top:0;color:var(--gold)">${esc(tr('demoNote'))}</p></div><button class="btn ghost" data-a="close">${esc(tr('close'))}</button>`); },
  lock() { SFX.tap(); lockApp(); toast(tr('lockedMsg'), 'lock'); },
  logout() { SFX.tap(); if (SV.tok) { api('logout', {}); SV.tok = ''; SV.login = ''; svSave(); setNet('off'); } S.lastLogin = ''; savePrefs(); lockApp(); S.form = { quick: false }; render(); toast(tr('loggedOut'), 'logout'); },
  copy(b) { try { navigator.clipboard.writeText(b.dataset.v).then(() => toast(tr('copied')), () => { }); } catch { } },
  demo(b) {
    const lg = b.dataset.l;
    if (S.view === 'splash') return;
    if (!S.lang) { S.lang = 'uz'; savePrefs(); }
    if (S.me) lockApp();
    S.form = { quick: false, lg, pw: DEMO_PW[lg] }; dir = 'fade'; S.view = 'login'; closeSheet(); render(); $('#pw')?.focus();
  }
};
const b2 = (sel, a, v) => document.querySelector(sel)?.setAttribute(a, v);
function plateSheet(v, mode) {
  const rec = S.recent.filter(x => x !== key(v)).slice(0, 5);
  openSheet(`<h3>${esc(tr(mode === 'fix' ? 'fix' : 'manual'))}</h3><p class="sp">${esc(tr(mode === 'fix' ? 'fixSub' : 'example'))}</p>
<div class="livepl" id="livepl"></div><p class="regline" id="regline">&nbsp;</p>
<form data-f="plate" data-m="${mode}" novalidate><input class="field" id="pin" value="${esc(v)}" placeholder="50 A 123 BC" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" inputmode="text" aria-describedby="regline" style="font-family:var(--plate);font-size:28px;letter-spacing:.04em;min-height:62px;text-align:center"><p class="err" id="pin-e"></p>
${rec.length ? `<p class="lbl">${esc(tr('recent'))}</p><div class="recent">${rec.map(x => `<button type="button" data-a="userecent" data-k="${x}">${plate(x, 's')}</button>`).join('')}</div>` : ''}
<div style="display:grid;gap:9px;margin-top:14px"><button class="btn">${esc(tr(mode === 'fix' ? 'recheck' : 'check'))}</button><button type="button" class="btn ghost" data-a="close">${esc(tr('cancel'))}</button></div></form>`);
  livePlate();
  setTimeout(() => { const f = $('#pin'); f?.setSelectionRange(f.value.length, f.value.length); }, 80);
}
function maskPlate(raw) {
  const k = key(raw).slice(0, 8); if (k.length <= 2) return k;
  const a = k.slice(0, 2), r = k.slice(2);
  if (/^\d/.test(r)) return (a + ' ' + r.slice(0, 3) + (r.length > 3 ? ' ' + r.slice(3, 6) : '')).trim();
  return (a + ' ' + r[0] + (r.length > 1 ? ' ' + r.slice(1, 4) : '') + (r.length > 4 ? ' ' + r.slice(4, 6) : '')).trim();
}
function livePlate() {
  const inp = $('#pin'), box = $('#livepl'), rl = $('#regline'); if (!inp || !box) return;
  const k = key(inp.value), legal = k.length > 2 && /\d/.test(k[2]);
  const tpl = legal ? '00 000 AAA' : '00 A 000 AA', v = maskPlate(inp.value);
  const full = tpl.split('').map((c, i) => i < v.length ? v[i] : c === ' ' ? ' ' : '•').join('');
  const [a, ...b] = full.split(' ');
  box.innerHTML = `<span class="pl"><span>${a.split('').map((c, i) => `<i class="${i < v.length ? 'on' : ''}">${esc(c)}</i>`).join('')}</span><span>${b.join(' ').split('').map((c, i) => c === ' ' ? '<i class="gap"></i>' : `<i class="${i + 3 < v.length ? 'on' : ''}">${esc(c)}</i>`).join('')}</span><em>UZ</em></span>`;
  const r = k.slice(0, 2);
  rl.className = 'regline'; rl.innerHTML = '&nbsp;';
  if (r.length === 2) { if (REG[r]) rl.innerHTML = `${ic('pin2', 13)}${esc(L2(REG[r]))} · ${esc(tr(legal ? 'typeOrg' : 'typeInd'))}`; else { rl.className = 'regline bad'; rl.textContent = tr('regionBad', r); } }
}
function whatsNew() {
  store.set('seen280', true);
  const it = [['cam', 'w1'], ['admin', 'w2'], ['book', 'w3'], ['cloud', 'w4'], ['list', 'w5']];
  openSheet(`<div class="wn"><span class="wnv">2.8.0</span><h3>${esc(tr('newTitle'))}</h3><ul>${it.map(([i, k], j) => `<li style="animation-delay:${.08 + j * .07}s"><span class="ic">${ic(i, 20)}</span><div><b>${esc(tr(k))}</b><small>${esc(tr(k + 'd'))}</small></div></li>`).join('')}</ul><button class="btn" data-a="close">${esc(tr('gotIt'))}</button></div>`);
}
function actSheet(a, fresh) {
  const u = user(a.u), r = a.rec || [];
  openSheet(`<div class="actdoc ${fresh ? 'stamp' : ''}"><div class="adh"><span>${esc(tr('actTitle'))}</span><b>${esc(a.no)}</b></div>
<div class="actplate">${plate(a.k, 's')}<span>${esc(String(r[2] ?? ''))}</span></div>
<dl class="kv"><div><dt>${esc(tr('timeL'))}</dt><dd>${esc(a.d + ' ' + a.t)}</dd></div><div><dt>${esc(tr('actPlace'))}</dt><dd>${esc(a.place)}</dd></div><div><dt>${esc(tr('actState'))}</dt><dd>${esc(tr('st_' + a.state))}</dd></div>${a.note ? `<div><dt>${esc(tr('actNote'))}</dt><dd>${esc(a.note)}</dd></div>` : ''}<div><dt>${esc(tr('actDriver'))}</dt><dd>${a.driver ? '✓' : '—'}</dd></div><div><dt>${esc(tr('officer'))}</dt><dd>${esc(u ? u.name : '—')}</dd></div></dl>
<i class="seal" aria-hidden="true">${ic('shield', 26)}<span>${esc(a.no.slice(-4))}</span></i></div>
<button class="btn ghost" data-a="close" style="margin-top:16px">${esc(tr('close'))}</button>`);
}
function credSheet(u, p, title) {
  openSheet(`<div class="ok">${ic('check', 32)}</div><h3 style="text-align:center">${esc(title)}</h3><p class="sp" style="text-align:center">${esc(tr('handOver'))}</p>
<div class="cred"><div><span>${esc(tr('fio'))}</span><b>${esc(u.name)}</b></div><div><span>${esc(tr('role'))}</span><span class="chip b">${esc(roleName(u.role))}</span></div></div>
<p class="lbl">${esc(tr('login'))}</p><div class="secret"><code class="bx tap" data-a="reveal">${esc(u.login)}</code></div>
<p class="lbl" style="margin-top:12px">${esc(tr('tempPw'))}</p><div class="secret"><code class="bx tap" data-a="reveal">${esc(p)}</code><button class="btn ghost sm" data-a="copy" data-v="${esc(p)}">${ic('copy', 16)}${esc(tr('copy'))}</button></div>
<button class="btn" data-a="close" style="margin-top:18px">${esc(tr('close'))}</button>`);
}
const F = {
  login() { doLogin(($('#lg')?.value || '').trim(), $('#pw').value); },
  newpw() {
    const a = $('#np1').value, b = $('#np2').value, e = $('#nperr'), u = me();
    e.style.color = '#ffb3bb';
    if (!pwOk(a)) { e.textContent = tr('pwRule'); SFX.err(); return; }
    if (a !== b) { e.textContent = tr('pwMismatch'); SFX.err(); return; }
    if (F.newpw.run) return; F.newpw.run = 1;
    checkPw(u.login, a).then(async same => { if (same) { F.newpw.run = 0; e.textContent = tr('pwSame'); SFX.err(); return; } if (SV.tok) { const r = await api('mypw', { password: a }); if (r.net && !r.ok) { F.newpw.run = 0; e.textContent = tr(r.e === 'weak' ? 'pwRule' : 'svFail'); SFX.err(); return; } if (!r.net) toast(tr('svLater'), 'alert'); } F.newpw.run = 0; F.newpw2(u, a); });
  },
  newpw2(u, a) {
    setPw(u.login, a); u.must = false; saveAuth(); SFX.login(); dir = 'fade'; S.view = 'admin'; render(); toast(tr('pwSaved')); resetIdle();
  },
  changepw() {
    const e = $('#cperr'), u = me(); e.style.color = '#ffb3bb';
    const a = $('#cp1').value, c0 = $('#cp0').value;
    if (!pwOk(a)) { e.textContent = tr('pwRule'); SFX.err(); return; }
    if (a !== $('#cp2').value) { e.textContent = tr('pwMismatch'); SFX.err(); return; }
    checkPw(u.login, c0).then(async ok => { if (SV.tok) { const r = await api('mypw', { old: c0, password: a }); if (!r.net) { e.textContent = tr('svNeedNet'); SFX.err(); return; } if (!r.ok) { e.textContent = tr(r.e === 'wrong' ? 'curPwWrong' : r.e === 'weak' ? 'pwRule' : 'svFail'); SFX.err(); return; } } else if (!ok) { e.textContent = tr('curPwWrong'); SFX.err(); return; } setPw(u.login, a); closeSheet(); SFX.ok(); toast(tr('pwSaved')); });
  },
  act(f) {
    const pl = $('#ap').value.trim(); if (pl.length < 4) { $('#ap-e').textContent = tr('actPlaceReq'); $('#ap').classList.add('bad'); SFX.err(); return; }
    const d = new Date(), no = `DL-${d.getFullYear()}-${String(S.acts.length + 1).padStart(4, '0')}`;
    const a = { id: 'a' + d.getTime().toString(36) + Math.random().toString(36).slice(2, 5), ts: d.getTime(), no, lid: S.res.lid, k: S.res.k, d: dmy(d), t: hm(d), u: S.me, place: pl, state: $('#ast [aria-pressed=true]')?.dataset.k || 'lot', note: $('#an').value.trim(), driver: $('#adr').checked, rec: S.res.recs[S.res.i] };
    S.acts.unshift(a); saveWork(); svSoon(); closeSheet(); SFX.ok(); dir = 'fade'; render(); toast(tr('actSaved', no), 'doc'); setTimeout(() => actSheet(a, true), 350);
  },
  plate(f) {
    const inp = $('#pin'), k = key(inp.value), e = $('#pin-e');
    if (k.length < 7) { e.textContent = tr(k ? 'plateShort' : 'plateEmpty'); inp.classList.add('bad'); SFX.err(); inp.focus(); return; }
    if (!REG[k.slice(0, 2)]) { e.textContent = tr('regionBad', k.slice(0, 2)); inp.classList.add('bad'); SFX.err(); inp.focus(); return; }
    closeSheet(); check(k, f.dataset.m === 'fix' ? 'fix' : 'manual');
  },
  adduser(f) {
    const v = id => ($('#' + id)?.value || '').trim(); let bad = false;
    const setE = (id, m) => { $('#' + id + '-e').textContent = m; $('#' + id).classList.toggle('bad', !!m); if (m) bad = true; };
    ['nf', 'nt', 'nd', 'nl'].forEach(id => setE(id, v(id) ? '' : tr('required')));
    const lg = v('nl').toLowerCase();
    if (lg && !/^[a-z0-9.]{3,}$/.test(lg)) setE('nl', tr('loginRule'));
    else if (lg && S.users.some(u => u.login === lg)) setE('nl', tr('loginTaken'));
    if (bad) { SFX.err(); return; }
    const u = { id: S.nextId++, login: lg, name: v('nf'), title: v('nt'), dept: v('nd'), role: new FormData(f).get('nr') || 'officer', until: addDays(S.form.na || 180), status: 'active', must: true, last: null, fails: 0, c: S.nextId % 4 };
    const p = genPw(); S.users.push(u); setPwFor(lg, p); S.form = {};
    S.stack.pop(); S.view = 'users'; dir = 'bk'; render(); SFX.ok(); credSheet(u, p, tr('userAdded'));
  },
  addrole(f) {
    const name = ($('#rn').value || '').trim(), e = $('#rn-e');
    if (name.length < 3) { e.textContent = tr('required'); $('#rn').classList.add('bad'); SFX.err(); return; }
    if (S.roles.some(r => roleName(r.id).toLowerCase() === name.toLowerCase())) { e.textContent = tr('roleExists'); $('#rn').classList.add('bad'); SFX.err(); return; }
    const perms = [...f.querySelectorAll('input[name=rp]:checked')].map(i => i.value); if (!perms.length) perms.push('search');
    const r = { id: 'c' + Date.now().toString(36), name, perms }; S.roles.push(r); saveAuth(); closeSheet(); SFX.ok(); S.rid = r.id; go('role'); toast(tr('roleCreated'));
  },
  import(f) { const n = saveImport(+new FormData(f).get('pc')); SFX.ok(); S.stack.pop(); S.view = 'base'; dir = 'bk'; render(); toast(tr('baseSaved', n)); }
};

/* ---------- Hodisalar ---------- */
app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && A[b.dataset.a] && !b.disabled && b.getAttribute('aria-disabled') !== 'true') { A[b.dataset.a](b); return; }
  if (e.target === sheet) closeSheet();
});
app.addEventListener('submit', e => { e.preventDefault(); const f = e.target.dataset.f; if (F[f]) F[f](e.target); });
app.addEventListener('pointerdown', resetIdle, true);
app.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'pin') { const m = maskPlate(t.value.toUpperCase()); t.value = m; $('#pin-e').textContent = ''; t.classList.remove('bad'); SFX.key(); livePlate(); }
  if (t.id === 'uq') { S.uq = t.value; const q = t.value.toLowerCase(); document.querySelectorAll('#ulist .urow').forEach(r => { const u = user(+r.dataset.id); r.hidden = q && !(u.name.toLowerCase().includes(q) || u.login.includes(q)); }); }
  if (t.id === 'orgn') { S.cfg.org = t.value.trim(); snap(); }
  if (t.id === 'lg' || t.id === 'pw') { S.form[t.id] = t.value; if ($('#lerr')) $('#lerr').textContent = ''; }
  if (['nf', 'nt', 'nd', 'nl'].includes(t.id)) { S.form[t.id] = t.value; t.classList.remove('bad'); $('#' + t.id + '-e').textContent = ''; }
});
app.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.a2 === 'setrole') { const u = user(S.uid); if (u.role === 'admin' && t.value !== 'admin' && activeAdmins() <= 1) { toast(tr('lastAdmin'), 'alert'); render(); return; } u.role = t.value; SFX.ok(); toast(tr('roleChanged', roleName(t.value))); dir = 'fade'; render(); if (u.id === S.me && !can('users')) tab('admin'); }
  if (t.id === 'pcsel') { S.imp.pc = +t.value; SFX.tap(); dir = 'fade'; render(); }
  if (t.name === 'nr') S.form.nr = t.value;
  if (t.id === 'vd' && t.value) { S.base.until = t.value; closeSheet(); render(); toast(tr('validSet', isoTxt(S.base.until))); }
  if (t.id === 'fxls' && t.files[0]) importFile(t.files[0]);
  if (t.id === 'flogo' && t.files[0]) {
    const f = t.files[0]; if (f.size > 1500000) return toast(tr('logoBig'), 'alert');
    const r = new FileReader(); r.onload = () => { S.cfg.logo = String(r.result); render(); toast(tr('saved')); }; r.readAsDataURL(f);
  }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
app.addEventListener('dragover', e => { if (S.view === 'base' || S.view === 'admin') { e.preventDefault(); app.classList.add('dragging'); } });
app.addEventListener('dragleave', e => { if (e.target === app) app.classList.remove('dragging'); });
app.addEventListener('drop', e => { app.classList.remove('dragging'); const f = e.dataTransfer?.files?.[0]; if (f && can('base') && ['base', 'admin'].includes(S.view)) { e.preventDefault(); importFile(f); } });
/* Fokus paytida ilova ramkasi siljib ketmasin */
for (const el of [app, $('#phone')]) el.addEventListener('scroll', () => { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } });
document.getElementById('accs').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) A.demo(b); });

/* ---------- Saqlash va ishga tushirish ---------- */
function savePrefs() { store.set('prefs', { lang: S.lang, season: S.season, recent: S.recent, sound: S.sound, vib: S.vib, lastLogin: S.lastLogin }); }
const KEEP = ['acts', 'view', 'stack', 'me', 'roles', 'users', 'nextId', 'base', 'log', 'cfg', 'car', 'res', 'gt', 'uid', 'rid', 'jf'];
function snap() { try { window.claude?.hot?.snapshot?.(() => Object.fromEntries(KEEP.map(k => [k, S[k]]))); } catch { } }
function clockTick() { const c = $('#clock'); if (c) c.textContent = hm(new Date()).replace(/^0/, ''); }
function sideAccounts() {
  $('#accs').innerHTML = USERS0.map(u => `<button data-l="${u.login}"><b>${esc(T['r_' + u.role][0])}</b><small>${esc(u.name.split(' ').slice(0, 2).join(' '))}</small><code class="bx">${u.login}<br>${DEMO_PW[u.login]}</code></button>`).join('');
  $('#sidemark').outerHTML = mark(22);
}
async function start(d) {
  sideAccounts(); clockTick(); setInterval(clockTick, 20000);
  const fit = () => { const ph = $('#phone'); ph.style.zoom = innerWidth < 900 ? '' : Math.max(.68, Math.min(1, (innerHeight - 36) / 828)); };
  addEventListener('resize', fit); fit();
  if (new URLSearchParams(location.search).has('rec')) document.body.classList.add('rec');
  $('#spl-t').textContent = tr('tagline');
  const sp0 = $('#spl-p'); if (sp0) setTimeout(() => scramble(sp0, '50 A 123 BC', 800), 500);
  await loadAuth();
  document.addEventListener('visibilitychange', () => { if (document.hidden) camStop(); else if (pickT || $('#fxls')?.dataset.picking) pickReturned(); else if (S.view === 'scan' && S.cam === 'live' && S.me) camStart(); });
  const restored = d && Array.isArray(d.users);
  if (restored) { for (const k of KEEP) if (k in d) S[k] = d[k]; }
  else { const sb = store.get('base', null); if (sb && Array.isArray(sb.rows) && sb.rows.length) { S.base = sb; S.base.stored = true; } else { try { await loadSample(false); } catch { } } }
  if (S.me && !user(S.me)) S.me = null;
  if (!S.me && !['lang', 'login'].includes(S.view)) S.view = S.lang ? 'login' : 'lang';
  if (S.view === 'result' && !S.res) S.view = 'scan';
  if (['picker', 'newpw'].includes(S.view)) S.view = S.me ? 'scan' : 'login';
  if (S.view === 'splash') S.view = S.lang ? 'login' : 'lang';
  render(); resetIdle(); setTimeout(() => { try { OCR.init(); } catch { } }, 300);
  $('#fxls')?.addEventListener('cancel', e => { delete e.target.dataset.picking; });   // o'qish moduli ilova ochilishi bilan tayyorlanadi
  setInterval(() => svSync(), 4000); addEventListener('online', () => svSync(true)); document.addEventListener('visibilitychange', () => { if (!document.hidden) svSync(true); });
  setInterval(() => { const c = $('#netcard'); if (c) c.outerHTML = netCard(); }, 15000);
  const sp = $('#splash');
  if (restored) { sp.classList.add('out'); return; }
  setTimeout(() => sp.classList.add('ready'), 1500);
  const enter = () => { if (!sp.classList.contains('ready')) return; SFX.tap(); sp.classList.add('out'); };
  $('#introBtn')?.addEventListener('click', enter);
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
