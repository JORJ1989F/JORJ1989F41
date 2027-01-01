/* ScreenKit: the play box, 4K detail and the way into the shaders, shared by every game. Produced by Jack Orville Rose Jr.
   <script src="../shared/screen.js" data-game="my-game"></script>   First script in <head>, before gamekit.js and everything else.

   - The game starts in a box half as wide and half as high as the screen, on a dark mat. A quarter of the dots, so it runs faster.
   - Picture detail starts at 4K: full screen is 3840 x 2160, and the box is its share of that.
   - If a game cannot hold its speed, the detail comes down a step and that is remembered for next time.
   - F10, or the bar under the box, opens the menu (options.js): shaders, speed, mods, sound, controls, save states and more.
     options.js and shaders.js are fetched when first needed, or at the start when something in them is switched on.
   Phones and tablets fill the screen and keep the detail the game was made with, unless the player picks another.

   data-game   the game's folder name        data-key   another key than F10, or "none"
   data-box    "own": the game has a play box and a 4K setting of its own, so only the shaders are added */
(() => {
  'use strict';
  if (window.ScreenKit || window.__screenShell) return;
  const me = document.currentScript, D = (me && me.dataset) || {}, here = me ? me.src : location.href;
  const ID = D.game || (location.pathname.match(/\/games\/([^/]+)/) || [])[1] || 'game', HOTKEY = D.key || 'F10', OWN = D.box === 'own', MARK = 'inbox=1';
  let LS = null; try { LS = window.localStorage; } catch (e) { }
  const SP = window.Storage && Storage.prototype, sg = SP && SP.getItem, ss = SP && SP.setItem, sr = SP && SP.removeItem;   // the browser's own, from before any page script renames keys
  const read = k => { try { return JSON.parse(sg.call(LS, k)) || {}; } catch (e) { return {}; } }, write = (k, v) => { try { Object.keys(v).length ? ss.call(LS, k, JSON.stringify(v)) : sr.call(LS, k); } catch (e) { } };
  const same = w => { try { return !!w.document; } catch (e) { return false; } };
  const UA = navigator.userAgent, PHONE = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches || /iPhone|iPad|Android.*Mobile/.test(UA) || navigator.maxTouchPoints > 1 && /Macintosh/.test(UA);

  // the browser's own clocks, kept from before gamekit.js puts its pause in front of them
  const raf = window.requestAnimationFrame.bind(window), wait = window.setTimeout.bind(window), unwait = window.clearTimeout.bind(window), every = window.setInterval.bind(window), unevery = window.clearInterval.bind(window);

  /* ---------- settings: the box and the detail belong to every game, the shaders to this one ---------- */
  const ALL = { box: 50, res: PHONE ? 'made' : '4k', auto: true, pos: 'mid', base: 1280, mat: 'dark', matlit: 100, frame: 'thin', corner: 0, bar: 'show', matclick: 'focus', side: 'right', msize: 100, play: false };
  const LOOK = { up: 0, how: 'none', scr: 'none', col: 'none', k: 100, sharp: 0, glow: 0, bend: 0, aa: false };
  const KEY = 'screen:' + ID, EVERY = 'screen:all', set = {};
  const load = () => { const a = read(EVERY); for (const k in set) delete set[k]; Object.assign(set, ALL, LOOK, a, read(KEY)); for (const k in ALL) set[k] = a[k] === undefined ? ALL[k] : a[k]; if (!(set.box >= 25 && set.box <= 100)) set.box = ALL.box; };
  load();
  const save = () => { const a = read(EVERY), mine = read(KEY); for (const k in ALL) if (set[k] === ALL[k]) delete a[k]; else a[k] = set[k]; for (const k in LOOK) if (set[k] !== (a[k] === undefined ? LOOK[k] : a[k])) mine[k] = set[k]; else delete mine[k]; write(EVERY, a); write(KEY, mine); };
  const more = () => Object.keys(read(KEY)).concat(Object.keys(read(EVERY))).some(k => !(k in ALL));                  // is anything beyond the box and the detail switched on?

  /* ---------- where this page is: the shell round a game, the game in the shell, or a page inside a game ---------- */
  let up = null; try { up = parent !== window && same(parent) ? parent : null; } catch (e) { }
  const SHELL = up && up.__screenShell || null, BOSS = up && !SHELL && up.ScreenKit || null;
  const LIBRARY = up && !SHELL && !BOSS && /\/(library|picks|dos|floors)\//.test(up.location.pathname);
  const canBox = !PHONE && !OWN && /^https?:$/.test(location.protocol) && !/[?&]nobox\b/.test(location.search) && (parent === window || LIBRARY);
  if (canBox) return shell();

  /* ================= the shell ================= */
  function shell() {
    const root = document.documentElement, at = location.pathname + location.search + (location.search ? '&' : '?') + MARK + location.hash, home = location.pathname.replace(/[^/]*$/, '');
    try { window.stop(); } catch (e) { }
    for (const a of [...root.attributes]) if (a.name !== 'lang') root.removeAttribute(a.name);
    root.innerHTML = `<head><meta charset="utf-8"><title>Starting</title><style>
html,body{margin:0;height:100%;overflow:hidden;background:#0c0d10;color:#eceae4;font:15px/1.4 system-ui,"Segoe UI",sans-serif}
#mat{position:fixed;inset:0;background:radial-gradient(90% 80% at 50% 42%,#1d2027,#0c0d10 75%)}
#game{position:fixed;border:0;outline:0;background:#000;transform-origin:0 0;color-scheme:normal}
.boxed #edge{position:fixed;box-shadow:0 0 0 1px #ffffff2e,0 0 0 8px #0c0d10,0 0 0 9px #ffffff17,0 30px 90px #000}
#bar{position:fixed;display:none;align-items:center;justify-content:center;gap:6px 22px;flex-wrap:wrap}
.boxed #bar{display:flex}
#bar div{display:flex;align-items:center;gap:2px}#bar span{margin-right:8px;color:#aeb0b6}
#bar button{font:600 15px/1 system-ui,"Segoe UI",sans-serif;color:#eceae4;background:none;border:0;border-radius:4px;min-height:36px;padding:0 10px;cursor:pointer}
#bar button:hover{background:#ffffff1c}#bar button[aria-pressed=true]{background:#eceae4;color:#15161a}#bar .main{background:#f1bf4c;color:#1b1406;padding:0 14px}#bar .main:hover{background:#ffd46d}
#corner{position:fixed;top:10px;right:10px;display:none;gap:4px;opacity:0;transition:opacity .25s}.whole #corner{display:flex}#corner.on,#corner:focus-within{opacity:1}
#corner button{font:600 15px/1 system-ui,"Segoe UI",sans-serif;color:#fff;background:#15161ad9;border:1px solid #ffffff3d;border-radius:4px;min-height:38px;padding:0 13px;cursor:pointer}#corner button:hover{background:#2b2d34}
#tip{position:fixed;left:50%;top:14px;transform:translateX(-50%);background:#15161ae6;color:#eceae4;padding:9px 16px;border-radius:4px;pointer-events:none;opacity:0;transition:opacity .35s}#tip.on{opacity:1}
:focus-visible{outline:3px solid #7fc4ff;outline-offset:2px}
@media (prefers-reduced-motion:reduce){#tip{transition:none}}
</style></head><body><div id="mat"></div><div id="edge"></div><iframe id="game" title="The game" allow="autoplay *; fullscreen *; gamepad *; microphone; camera; midi; clipboard-write; clipboard-read; accelerometer; gyroscope; screen-wake-lock; keyboard-map; web-share; xr-spatial-tracking" allowfullscreen></iframe>
<div id="bar"><button class="main" id="fx">Options</button><div role="group" aria-label="Box size"><span>Box</span>${[33, 44, 50, 60, 75].map(n => `<button data-box="${n}">${n}%</button>`).join('')}</div><div><button data-box="100" title="Fills this window">Big picture</button><button id="full" title="Alt+Enter">Full screen</button></div></div><div id="corner"><button id="small">Smaller</button><button id="full2" title="Alt+Enter">Full screen</button></div><div id="tip" role="status"></div></body>`;
    const $ = i => document.getElementById(i), f = $('game'), body = document.body; let k = 1, tipT = 0, before100 = set.box < 100 ? set.box : 50;
    const kid = () => { try { return f.contentWindow.ScreenKit || null; } catch (e) { return null; } }, focus = () => { try { f.focus(); f.contentWindow.focus(); } catch (e) { } };
    const tip = (t, ms = 4200) => { $('tip').textContent = t; $('tip').classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => $('tip').classList.remove('on'), ms); };
    const api = window.__screenShell = { id: ID, doc: document, panel: null, k: () => document.fullscreenElement === f ? 1 : k, focus, tip, fit, size(n) { load(); if (set.box < 100) before100 = set.box; set.box = n; save(); fit(); if (n >= 100) { tip('Move the mouse for Smaller and Full screen. Alt+Enter is full screen'); wake(6000); } const g = kid(); if (g) g.reload(); }, full: () => { if (document.fullscreenElement) return document.exitFullscreen(); try { const p = f.contentDocument.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => tip('This browser did not allow full screen here')); } catch (x) { tip('This browser has no full screen'); } focus(); }, wake: ms => wake(ms), open: () => { const g = kid(); if (g) g.open(); } };
    function fit() {
      const W = innerWidth, H = innerHeight, n = set.box, whole = n >= 100 || document.fullscreenElement && document.fullscreenElement !== f || W < 700 || H < 420;
      let w = W, h = H, x = 0, y = 0; k = 1;
      if (!whole) {
        const sw = Math.max(screen.width, 1), sh = Math.max(screen.height, 1), room = Math.min(1, (W - 40) / (sw * n / 100), (H - 96) / (sh * n / 100));
        w = Math.round(sw * n / 100 * room); h = Math.round(sh * n / 100 * room);
        k = Math.min(set.base < 1280 ? 1.6 : 1, w / set.base, h / (set.base * .5625));                                                     // the game lays itself out on 1280 x 720 at least, so no menu is cut off
        const side = api.panel ? Math.min(400, W * .34) : 0, X = W - side, P = set.pos, tight = w + side + 60 > W;
        x = Math.round(tight ? 20 : /left|tl|bl/.test(P) ? 24 : /right|tr|br/.test(P) ? X - w - 24 : (X - w) / 2); y = Math.round(/^(top|tl|tr)$/.test(P) ? 22 : /^(bottom|bl|br)$/.test(P) ? H - h - 74 : (H - h - 56) / 2); if (set.side === 'left' && side) x += side;
      }
      const lw = Math.round(w / k), lh = Math.round(h / k);
      body.classList.toggle('boxed', !whole); body.classList.toggle('whole', whole && !document.fullscreenElement); $('small').hidden = W < 700 || H < 420;
      f.style.cssText = `left:${x}px;top:${y}px;width:${lw}px;height:${lh}px;transform:${k === 1 ? 'none' : `scale(${w / lw},${h / lh})`}`;
      $('edge').style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; $('bar').style.cssText = `left:${x - 14}px;width:${w + 28}px;top:${y + h + 18}px`;
      skin(whole); for (const b of body.querySelectorAll('[data-box]')) b.setAttribute('aria-pressed', +b.dataset.box === n);
    }
    // the background, the frame round the box and the buttons under it
    const MAT = { dark: 'radial-gradient(90% 80% at 50% 42%,#1d2027,#0c0d10 75%)', black: '#000', grey: '#54575e', light: '#dfe0e2', blue: 'radial-gradient(90% 90% at 50% 35%,#16305e,#060b18 78%)', wine: 'radial-gradient(90% 90% at 50% 35%,#521626,#14050a 80%)', green: 'radial-gradient(90% 90% at 50% 40%,#1c6a45,#0a2c1d 85%)', wood: 'repeating-linear-gradient(90deg,#0000 0 118px,#0007 118px 120px),repeating-linear-gradient(91deg,#5b3a22 0 9px,#533420 9px 17px,#61402a 17px 31px)', brickw: 'linear-gradient(335deg,#6b2f26 23px,#0000 23px) 0 0/58px 58px,linear-gradient(155deg,#6b2f26 23px,#0000 23px) 0 0/58px 58px,linear-gradient(335deg,#6b2f26 23px,#0000 23px) 29px 29px/58px 58px,linear-gradient(155deg,#6b2f26 23px,#0000 23px) 29px 29px/58px 58px,#2a1512', carpet: 'radial-gradient(circle at 20% 30%,#ff3d9a 0 7px,#0000 8px) 0 0/120px 120px,radial-gradient(circle at 70% 65%,#19d3ff 0 5px,#0000 6px) 0 0/90px 90px,conic-gradient(from 40deg at 60% 40%,#ffd23f 0 9deg,#0000 9deg) 0 0/150px 150px,#1a1036', grid: 'linear-gradient(#0000 95%,#ff2fb055 95%) 0 0/44px 44px,linear-gradient(90deg,#0000 95%,#25d7ff55 95%) 0 0/44px 44px,#0a0620', stars: 'radial-gradient(1.5px 1.5px at 30px 40px,#fff,#0000) 0 0/170px 170px,radial-gradient(1px 1px at 110px 90px,#cfe0ff,#0000) 0 0/130px 130px,radial-gradient(2px 2px at 60px 150px,#ffe9c4,#0000) 0 0/230px 230px,#05060d' };
    const FRAME = { thin: '0 0 0 1px #ffffff2e,0 0 0 8px #0c0d10,0 0 0 9px #ffffff17,0 30px 90px #000', none: 'none', thick: '0 0 0 14px #000,0 0 0 15px #ffffff26,0 30px 90px #000', wood: '0 0 0 3px #1c0f07,0 0 0 17px #7a4a28,0 0 0 19px #3a2110,0 34px 90px #000', tv: '0 0 0 10px #15161a,0 0 0 13px #3a3d45,0 0 0 30px #26282e,0 0 0 32px #0b0c0e,0 40px 100px #000', cab: '0 0 0 8px #000,0 0 0 12px #f1bf4c,0 0 0 26px #1a1036,0 0 0 29px #ff3d9a,0 40px 110px #000', hand: '0 0 0 10px #1b1d22,0 0 0 34px #b9bcc4,0 0 0 37px #7d818b,0 40px 90px #000', gold: '0 0 0 2px #5b430f,0 0 0 11px #d9b24a,0 0 0 13px #6d5116,0 34px 90px #000' }, WIDE = { thin: 9, thick: 15, wood: 19, tv: 32, cab: 29, hand: 37, gold: 13, none: 0 };
    let idle = 0; const skin = whole => {
      const m = $('mat'), e = $('edge'), b = $('bar'); m.style.background = MAT[set.mat] || MAT.dark; m.style.filter = set.matlit === 100 ? '' : `brightness(${set.matlit / 100})`; if (whole) { f.style.borderRadius = ''; return; }
      const r = set.corner || (/tv|hand/.test(set.frame) ? 14 : 0), w = parseFloat(e.style.width) / f.offsetWidth || 1; e.style.borderRadius = r + 'px'; f.style.borderRadius = r / w + 'px'; e.style.boxShadow = FRAME[set.frame] || FRAME.thin; const extra = Math.max(0, (WIDE[set.frame] || 0) - 9); b.style.top = parseFloat(b.style.top) + extra + 'px';
      const pale = /light|grey/.test(set.mat) && set.matlit > 60; b.style.background = /dark|black|blue|wine/.test(set.mat) ? '' : pale ? '#15161ad9' : '#0c0d10d9'; b.style.borderRadius = '6px'; if (b.style.background) { b.style.padding = '4px 0'; }
      b.style.visibility = set.bar === 'hide' && !api.panel ? 'hidden' : ''; b.style.transition = 'opacity .3s'; b.style.opacity = set.bar === 'auto' && !api.panel && !idle ? 0 : 1;
    };
    const stir = () => { if (set.bar !== 'auto') return; $('bar').style.opacity = 1; clearTimeout(idle); idle = setTimeout(() => { idle = 0; if (set.bar === 'auto' && !api.panel) $('bar').style.opacity = 0; }, 2600); }; addEventListener('mousemove', stir);
    let cornerT = 0; const wake = (ms = 2600) => { const c = $('corner'); if (!body.classList.contains('whole')) return; c.classList.add('on'); clearTimeout(cornerT); cornerT = setTimeout(() => c.classList.remove('on'), ms); }; addEventListener('mousemove', () => wake());
    $('corner').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'small') { api.size(before100); focus(); } else api.full(); });
    api.glow = (a, b, c) => { const g = $('lamp'); if (!a) { if (g) g.remove(); return; } const n = g || Object.assign(document.createElement('div'), { id: 'lamp' }); if (!g) { n.style.cssText = 'position:fixed;pointer-events:none;filter:blur(70px) saturate(1.7);opacity:.75;transition:background .25s linear'; $('edge').before(n); } const e = $('edge').getBoundingClientRect(); n.style.left = e.x - 60 + 'px'; n.style.top = e.y - 50 + 'px'; n.style.width = e.width + 120 + 'px'; n.style.height = e.height + 100 + 'px'; n.style.background = `linear-gradient(90deg,${a},${b},${c})`; };
    api.reskin = () => { load(); fit(); };
    addEventListener('resize', fit); document.addEventListener('fullscreenchange', () => { fit(); const g = kid(); if (g) g.nudge(); });
    addEventListener('storage', e => { if (e.key === EVERY) { load(); fit(); } });
    $('mat').addEventListener('pointerdown', e => { e.preventDefault(); const m = set.matclick; if (api.panel || m === 'focus') focus(); else if (m === 'fill') { api.size(100); focus(); } else if (m === 'menu') api.open(); else { const g = kid(); if (g) g.act('pause'); focus(); } });
    $('bar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.box) { api.size(+b.dataset.box); focus(); } else if (b.id === 'full') api.full(); else if (api.panel) kid() && kid().close(); else api.open(); });
    addEventListener('focus', () => { if (document.activeElement === body || document.activeElement === null) focus(); });
    addEventListener('keydown', e => { if (e.altKey && e.key === 'Enter') { e.preventDefault(); if (!e.repeat) api.full(); } else if (e.key === HOTKEY) { e.preventDefault(); api.panel ? kid() && kid().close() : api.open(); } });
    // the library frames the game to hear when the player leaves, so its messages are passed through
    addEventListener('message', e => { if (e.source === f.contentWindow) { if (parent !== window) parent.postMessage(e.data, '*'); else if (e.data && e.data.type === 'library:exit') location.href = home + '../../index.html'; } else if (parent !== window && e.source === parent) f.contentWindow.postMessage(e.data, '*'); });
    api.away = u => { location.href = u; };                                                       // a link out of the game leaves the box as well
    let icon = false;
    f.addEventListener('load', () => { let u; try { u = f.contentWindow.location; if (u.href !== 'about:blank' && !u.pathname.startsWith(home)) return location.replace(u.href); } catch (e) { return; } focus(); });
    setInterval(() => { try { const d = f.contentDocument; if (d.title && document.title !== d.title) document.title = f.title = d.title; if (!icon) { const l = d.querySelector('link[rel~=icon]'); if (l) { icon = true; const n = document.createElement('link'); n.rel = 'icon'; n.href = l.href; document.head.append(n); } } } catch (e) { } }, 700);
    fit(); f.src = at; if (set.box >= 100) setTimeout(() => { if (HOTKEY !== 'none') tip(HOTKEY + ' opens the options. Alt+Enter is full screen'); wake(7000); }, 2500);
    // stopping the first page can also stop the word that it has loaded, and the library waits for that
    if (window.frameElement) { const fe = window.frameElement; let told = false; fe.addEventListener('load', () => { told = true; }, { once: true }); f.addEventListener('load', () => { if (!told) fe.dispatchEvent(new Event('load')); }, { once: true }); }
  }

  /* ================= the game's side ================= */
  let job = false; try { job = !BOSS && sessionStorage.getItem('screen:restore') === '1'; } catch (e) { }
  if (job) return restore();
  async function restore() {                                                                      // put a save state back while nothing of the game is running yet
    try { window.stop(); } catch (e) { } document.documentElement.innerHTML = '<body style="margin:0;height:100vh;display:grid;place-items:center;background:#0c0d10;color:#eceae4;font:600 20px system-ui,sans-serif">Loading your save</body>';
    const ask = (q, up) => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('open in another tab')); if (up) q.onupgradeneeded = () => up(q.result); }), end = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); let fail = '';
    try {
      const d = await ask(indexedDB.open('screen-saves', 1), d => d.createObjectStore('slots')), o = await ask(d.transaction('slots').objectStore('slots').get('pending')); if (o) {
        if (!o.all) for (const k of read('screen:keys:' + ID).k || []) if (!(k in o.ls)) LS.removeItem(k); for (const k in o.ls) LS.setItem(k, o.ls[k]); if (!o.all) { const n = read('screen:keys:' + ID), all = new Set([...(n.k || []), ...Object.keys(o.ls)]), dbs = new Set([...(n.d || []), ...Object.keys(o.db || {})]); write('screen:keys:' + ID, { k: [...all], d: [...dbs] }); if (o.wipe !== false) for (const n of dbs) if (!(n in (o.db || {})) && !Object.keys(o.ls).length) await ask(indexedDB.deleteDatabase(n)); }
        for (const n in o.db || {}) { const b = o.db[n]; await ask(indexedDB.deleteDatabase(n)); const x = await ask(indexedDB.open(n, b.v || 1), x => { for (const s in b.s) { const q = b.s[s], w = {}; if (q.key !== null && q.key !== undefined) w.keyPath = q.key; if (q.auto) w.autoIncrement = true; const z = x.createObjectStore(s, w); for (const [i, p, u, m] of q.idx || []) z.createIndex(i, p, { unique: u, multiEntry: m }); } }); for (const s in b.s) { if (!b.s[s].rows.length) continue; const t = x.transaction(s, 'readwrite'), z = t.objectStore(s); for (const [k, v] of b.s[s].rows) k === undefined ? z.put(v) : z.put(v, k); await end(t); } x.close(); }
        const t = d.transaction('slots', 'readwrite'); t.objectStore('slots').delete('pending'); await end(t);
      } d.close();
    } catch (e) { fail = e && e.message || 'something went wrong'; }
    try { sessionStorage.removeItem('screen:restore'); } catch (e) { }
    if (fail) { document.body.textContent = 'That save could not be loaded: ' + fail + '. Starting the game as it was.'; setTimeout(() => location.reload(), 3500); } else location.reload();
  }
  if (location.search.includes(MARK)) try { history.replaceState(history.state, '', location.pathname + location.search.replace(new RegExp('[?&]' + MARK), '') + location.hash); } catch (e) { }
  const desc = (() => { let o = window, d; while (o && !(d = Object.getOwnPropertyDescriptor(o, 'devicePixelRatio'))) o = Object.getPrototypeOf(o); return d; })(), dpr0 = () => desc && desc.get ? desc.get.call(window) : 1;
  const LINES = { '4k': 2160, '1440': 1440, '1080': 1080, '720': 720 }, MIN = 144;
  const slow = read('screen:speed'), kids = new Set();
  // the very first game: chips built into the processor start a step lower, and climb when there is room
  if (set.auto && !slow['*'] && !slow[ID] && !OWN && !BOSS && !PHONE && LINES[set.res]) try {
    const g = document.createElement('canvas').getContext('webgl', { powerPreference: 'high-performance' }), x = g && g.getExtension('WEBGL_debug_renderer_info'), n = x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; const e = g && g.getExtension('WEBGL_lose_context'); if (e) e.loseContext();
    const l = !g || /SwiftShader|llvmpipe|Basic Render|Software/i.test(n) ? .5 : /Intel.*\b(U?HD Graphics|HD \d)/i.test(n) ? .55 : /Intel(?!.*Arc\(TM\) [AB]\d).*\b(Iris|Graphics)|Radeon\(TM\) (Graphics|Vega)|Vega \d+ |Radeon R[2-7] |Mali|Adreno|GeForce (GT |MX|9\d\dM)/i.test(n) ? .7 : 1;
    slow['*'] = { l }; write('screen:speed', slow);
  } catch (e) { }
  let lvl = set.auto && (slow[ID] ? slow[ID].l : slow['*'] && slow['*'].l) || 1;   // a new game starts at the detail that this computer has been comfortable with in the others
  const inBox = () => SHELL ? SHELL.k() : 1;
  // dots drawn for each CSS pixel: 4K means what a 4K screen would show in the same place
  const full = () => { if (BOSS && BOSS.dens) return BOSS.dens(); const n = LINES[set.res]; if (!n) return dpr0() * inBox(); const a = screen.width || 1920, b = screen.height || 1080; return inBox() * Math.max(n * 16 / 9 / Math.max(a, b), n / Math.min(a, b)); };
  const drawn = () => { const d = full(); return set.up ? Math.min(d, Math.max(MIN / Math.max(200, (BOSS ? up : window).innerHeight), d / set.up)) : OWN ? dpr0() : LINES[set.res] ? d * lvl : d; };
  // Most games write "the smaller of what the screen asks for and my own limit", with a limit from before the box. Here the first one wins, so 4K means 4K;
  // a game that then runs slow is turned down by the watcher further on. The value asked for carries a tiny mark, so no other sum is ever touched.
  // The rule is in place only for the sums that directly follow, because a game counts on Math.min being fast.
  let mk = NaN, mkw = NaN, mkh = NaN, left = 0, lifted = false; const min0 = Math.min, lead = () => !OWN && !PHONE && !set.up && LINES[set.res] && set.lift !== false;
  const drop = () => { if (lifted) { lifted = false; if (Math.min === min) Math.min = min0; } }, ours = v => v === mk || v === mkw || v === mkh;
  const min = function min(a, b) { if (--left < 0) drop(); if (arguments.length === 2) return ours(a) ? a : ours(b) ? b : min0(a, b); for (let i = 0; i < arguments.length; i++) if (ours(arguments[i])) return arguments[i]; return min0.apply(Math, arguments); };
  const marked = () => { const v = drawn(); if (!lead()) { mk = mkw = mkh = NaN; return v; } mk = v * (1 + 2e-7); mkw = mk * innerWidth; mkh = mk * innerHeight; left = 60; if (!lifted && Math.min === min0) { lifted = true; Math.min = min; queueMicrotask(drop); } return mk; };
  try { Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: marked, set() { } }); } catch (e) { }

  const fine = () => !OWN && !PHONE && !!LINES[set.res] && drawn() / Math.max(.1, dpr0() * inBox()) >= 1.25;
  /* what kind of canvas each one is, for the shaders */
  const kinds = new WeakMap(); for (const K of [window.HTMLCanvasElement]) if (K) { const g0 = K.prototype.getContext; K.prototype.getContext = function (t, ...a) {
    if (/webgl/.test(t)) { const o = Object.assign({}, a[0]); if ((!o.powerPreference || o.powerPreference === 'default') && (!set.gpu || set.gpu === 'made')) o.powerPreference = 'high-performance'; if (o.antialias !== false && (!set.aachip || set.aachip === 'made') && fine()) o.antialias = false; a[0] = o; }   // the faster chip, and no second edge smoothing when the picture is drawn larger than it is shown
    const c = g0.call(this, t, ...a); if (c && !kinds.has(this)) { kinds.set(this, /webgl/.test(t) ? 'gl' : t); if (fx && fx.saw) fx.saw(this, c); } if (c && /webgl/.test(t)) c.__cv = this; return c; }; const tr = K.prototype.transferControlToOffscreen; if (tr) K.prototype.transferControlToOffscreen = function () { kinds.set(this, 'off'); return tr.call(this); }; }

  let nudgeT = 0; const nudge = () => { unwait(nudgeT); nudgeT = wait(() => { window.dispatchEvent(new Event('resize')); if (fx) fx.look(); for (const k of kids) k.nudge(); }, 90); };
  let fx = null, coming = null; const fetchPart = (file, ready) => new Promise((ok, no) => { if (ready()) return ok(); const x = document.createElement('script'); x.src = new URL(file, here).href; x.onload = () => ok(); x.onerror = () => { x.remove(); no(new Error(file + ' did not load')); }; (document.head || document.documentElement).append(x); });
  const need = () => coming || (coming = Promise.all([fetchPart('shaders.js', () => window.ScreenShaders), fetchPart('options.js', () => window.ScreenOptions)]).then(() => { if (!fx) { opt(); fx = window.ScreenShaders(api); } return fx; }).catch(e => { coming = null; throw e; }));
  let menu = null; const opt = () => menu || (window.ScreenOptions ? menu = window.ScreenOptions(api) : null);
  const lit = () => menu ? menu.lens() : !!(set.up || set.scr !== 'none' && set.scr || set.col !== 'none' && set.col || set.sharp || set.glow || set.bend || set.aa);
  const run = () => { if (menu) menu.apply(); else if (more()) { need().then(() => menu.apply(), () => { }); return; } if (lit() || fx) need().then(f => f.apply(), e => console.warn('ScreenKit:', e.message)); for (const k of kids) k.reload(); };
  /* ---------- the game's clock: every frame, timer and clock reading goes through here, so the menu can hold, slow or speed the game ---------- */
  const time = (() => {
    const now0 = performance.now.bind(performance), date0 = Date.now.bind(Date), T = { s: 1, stop: false, cap: 0, skip: 0, step: false, one: 0, drop: false, frames: 0, turns: 0, on: null };
    let v0 = 0, r0 = 0, lastV = 0, fixed = null, fixedAt = 0, q = [], id = 1e6, asked = false, lastDraw = 0, acc = 0, count = 0, moved = false;
    const rate = () => T.stop ? 0 : T.s, clock = r => v0 + (r - r0) * rate();
    const now = () => { const v = fixed !== null ? fixed + Math.min(4, now0() - fixedAt) : clock(now0()); return lastV = v > lastV ? v : lastV; };
    try { performance.now = now; } catch (e) { }
    const ask = () => { if (!asked && q.length && !(T.stop && !T.one)) { asked = true; raf(turn); } };
    function turn(ts) {
      asked = false; if (T.stop && !T.one) return; const cap = T.cap; if (cap && ts - lastDraw < 1000 / cap - 2) return ask(); T.frames++;
      const one = T.stop && T.one; if (one) { T.one--; v0 += 1000 / 60; }
      let v = Math.max(lastV, clock(ts)), n = 1; const s = T.s;
      if (!one && s > 1) n = Math.min(16, Math.ceil(s)); else if (!one && s < 1 && T.step) { acc += s; if (acc < 1) return ask(); acc -= 1; }
      const from = lastDraw && lastV || v, gap = v - from; lastDraw = ts; const skipping = T.skip && count++ % (T.skip + 1);
      for (let i = 1; i <= n; i++) {
        const b = q; q = []; if (n > 1 || one) { fixed = Math.max(lastV, from + gap * i / n); fixedAt = now0(); } T.drop = i < n || !!skipping; T.turns++;
        const at = fixed === null ? v : fixed; for (const j of b) if (!j.off) try { j.f(at); } catch (e) { (window.reportError || console.error)(e); }
      }
      fixed = null; T.drop = false; if (n > 1) { v0 = Math.max(lastV, v); r0 = ts; } if (T.on) T.on(ts); if (T.watch) T.watch(ts); ask();
    }
    window.requestAnimationFrame = f => { if (typeof f !== 'function') return raf(f); q.push({ i: ++id, f }); ask(); return id; };
    window.cancelAnimationFrame = i => { for (const j of q) if (j.i === i) j.off = true; q = q.filter(j => !j.off); };
    // timers keep to the game's clock as well; the ones already running are set again when the speed changes
    const timers = new Map(), arm = (k, t) => { const s = T.waits === false ? T.stop ? 0 : 1 : rate(); if (t.n) { unwait(t.n); t.n = 0; } t.at = now0(); if (!s) return; t.n = wait(() => { t.n = 0; if (t.every) { const late = (now0() - t.at) * s - t.left; t.left = Math.max(1, t.ms - Math.min(Math.max(0, late), t.ms)); arm(k, t); } else timers.delete(k); t.f(...t.a); }, t.left / s); t.sp = s; };
    window.setTimeout = function (f, ms, ...a) { if (typeof f !== 'function') return wait(f, ms, ...a); ms = +ms > 0 ? +ms : 0; const t = { f, a, ms, left: ms, every: false, n: 0 }, k = ++id; timers.set(k, t); arm(k, t); return k; };
    window.setInterval = function (f, ms, ...a) { if (typeof f !== 'function') return every(f, ms, ...a); ms = Math.max(4, +ms || 0); const t = { f, a, ms, left: ms, every: true, n: 0 }, k = ++id; timers.set(k, t); arm(k, t); return k; };
    window.clearTimeout = window.clearInterval = k => { const t = timers.get(k); if (t) { if (t.n) unwait(t.n); timers.delete(k); } else if (k) unwait(k); };
    T.set = (o) => {                                                                             // o: any of s, stop, cap, skip, step, waits
      const r = now0(), v = Math.max(lastV, clock(r)), was = T.waits === false ? T.stop ? 0 : 1 : rate(); Object.assign(T, o); v0 = v; r0 = r; lastV = v; acc = 0; if (o.stop === false) { lastDraw = 0; T.one = 0; }
      const is = T.waits === false ? T.stop ? 0 : 1 : rate(); if (is !== was) for (const [k, t] of timers) { if (t.n && was) t.left = Math.max(0, t.left - (r - t.at) * was); arm(k, t); }
      if (T.s !== 1 && !moved) { moved = true; const off = date0() - r; Date.now = () => Math.floor(off + now()); }
      ask();
    };
    T.next = () => { if (T.stop) { T.one = 1; ask(); } }; T.now0 = now0; return T;
  })();

  /* ---------- no hold-ups when something new comes into view ----------
     three.js builds the shader of an object, and sends its picture to the graphics chip, in the very frame in which the object first shows. That is the short freeze when you turn round.
     Here everything that is in the scene is got ready a little at a time, right after a frame is drawn, long before it shows. (three.js from release 152 on) */
  if (set.early !== false) try {
    const O = Object.prototype, K = 'isWebGLRenderer', early = time.early = { on: 0, shaders: 0, pictures: 0, ms: 0 }, now0 = time.now0; let mb = PHONE ? 0 : 256;
    const plain = t => t && t.isTexture && !t.isRenderTargetTexture && !t.isVideoTexture && !t.isCubeTexture && !t.isData3DTexture && !t.isDataArrayTexture && !t.isCompressedTexture && !t.isDepthTexture && !t.isFramebufferTexture && !t.isExternalTexture;
    const size = t => { const i = t.image; return t.version > 0 && i && i.width > 0 && i.complete !== false ? i.width * i.height * 4 / 1048576 : 0; };
    const ready = r => {
      const draw = r.render; if (typeof draw !== 'function' || typeof r.compileAsync !== 'function' || typeof r.compile !== 'function') return; early.on++;
      const scenes = new WeakMap(); let deep = 0, off = false; const part = { list: [], traverse(f) { for (const o of this.list) f(o); }, traverseVisible() { } };
      const look = (s, scene) => {
        const pics = m => { for (const k in m) if (plain(m[k])) s.pics.push(m[k]); if (m.uniforms) for (const k in m.uniforms) { const u = m.uniforms[k]; if (u && plain(u.value)) s.pics.push(u.value); } };
        const one = (o, m, kind) => { if (!m || m.visible === false) return; let k = s.seen.get(m); if (!k) { s.seen.set(m, k = new Set()); if (mb > 0) pics(m); } if (!k.has(kind)) { k.add(kind); s.todo.push(o); } };
        scene.traverse(o => {
          const m = o.material; if (!m || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; const g = o.geometry, a = g && g.attributes || {}, f = g && g.morphAttributes;
          const kind = (o.isInstancedMesh ? o.instanceColor ? 3 : 1 : 0) | (o.isSkinnedMesh ? 4 : 0) | (o.isBatchedMesh ? 8 : 0) | (o.receiveShadow ? 16 : 0) | (a.color ? a.color.itemSize === 4 ? 96 : 32 : 0) | (a.tangent ? 128 : 0) | (f && (f.position || f.normal || f.color) ? 256 : 0) | (a.normal ? 0 : 512);
          if (Array.isArray(m)) for (const x of m) one(o, x, kind); else one(o, m, kind);
        });
      };
      // a game that throws a material away and makes the same one again (a shot, a spark, the light of the sky) had its shader built again every time. Here a shader stays once it is built
      const kept = new WeakSet(); let had = 0, held = 0;
      const keep = () => { const L = r.info && r.info.programs; if (!L || L.length === had) return; had = L.length; for (const p of L) if (held < 400 && !kept.has(p)) { kept.add(p); if (typeof p.usedTimes === 'number' && /^[a-z]/i.test(String(p.cacheKey))) { p.usedTimes++; held++; } } early.kept = held; };
      const step = (scene, camera) => {
        const t0 = now0(); let s = scenes.get(scene); if (!s) scenes.set(scene, s = { seen: new WeakMap(), todo: [], pics: [], at: 0, n: 0, from: t0 });
        if (t0 >= s.at && !s.todo.length) { look(s, scene); s.at = t0 + (s.n++ < 6 ? 250 : 900); }
        if (!s.todo.length && !s.pics.length) return; const room = t0 - s.from < 6000 ? 8 : 3;
        while (s.todo.length && now0() - t0 < room) { part.list = s.todo.splice(0, 2).filter(o => o.parent && o.material); if (part.list.length) { r.compile(part, camera, scene); early.shaders += part.list.length; } } part.list = [];
        if (!s.todo.length && s.pics.length && now0() - t0 < room) { let sent = 0; const later = []; while (s.pics.length && sent < 12 && now0() - t0 < room) { const p = s.pics.shift(), n = size(p); if (!n) { if (later.length < 400) later.push(p); continue; } if (n > mb) continue; mb -= n * 1.33; sent += n; r.initTexture(p); early.pictures++; } if (later.length) { s.wait = (s.wait || []).concat(later).slice(0, 400); } }
        if (s.wait && s.n < 90 && t0 >= (s.again || 0)) { s.again = t0 + 1500; s.pics.push(...s.wait); s.wait = null; }
        early.ms += now0() - t0;
      };
      r.render = function (scene, camera) {
        if (deep || off || !scene || !scene.isScene || !camera || !camera.isCamera || scene.overrideMaterial) return draw.apply(this, arguments);
        deep++; try { draw.apply(this, arguments); } finally { deep--; }
        try { keep(); step(scene, camera); } catch (e) { off = true; early.off = String(e && e.message || e); }
      };
    };
    Object.defineProperty(O, K, { configurable: true, enumerable: false, get() { return undefined; }, set(v) { Object.defineProperty(this, K, { value: v, writable: true, enumerable: true, configurable: true }); if (v === true) Promise.resolve().then(() => { try { ready(this); } catch (e) { } }); } });
    wait(() => { try { delete O[K]; } catch (e) { } }, 180000);
  } catch (e) { }

  /* ---------- a game that writes the same words and numbers on the screen again for every frame makes the browser build them again every time. The same text a second time is left as it is ----------
     Only after 20 times the same text in a row, and only while nothing has touched it in between: no change inside it, no new listener on a part of it. */
  if (set.calm !== false && window.MutationObserver) try {
    const E = Element.prototype, d = Object.getOwnPropertyDescriptor(E, 'innerHTML'), put = d.set, known = new WeakMap(), held = new Set(), calm = time.calm = { kept: 0 };
    const drop = (el, s) => { s.eye.disconnect(); s.eye = null; s.n = 0; s.hit = false; held.delete(el); };
    const inside = (el, L) => { for (const m of L) if (m.target !== el || m.type !== 'attributes') return true; return false; };
    Object.defineProperty(E, 'innerHTML', { ...d, set(v) {
      if (typeof v !== 'string' || v.length < 12) return put.call(this, v);
      const s = known.get(this); if (s === undefined) { known.set(this, { v, n: 0, eye: null, hit: false }); return put.call(this, v); }
      if (s.v !== v) { s.v = v; if (s.eye) drop(this, s); else s.n = 0; return put.call(this, v); }
      if (s.eye) { if (!s.hit && !inside(this, s.eye.takeRecords())) { calm.kept++; return; } drop(this, s); return put.call(this, v); }
      put.call(this, v); if (++s.n < 20 || held.size > 60 || !this.isConnected || this.querySelector('canvas,video,audio,iframe,input,select,textarea,script')) return;
      s.eye = new MutationObserver(L => { if (inside(this, L)) s.hit = true; }); s.eye.observe(this, { childList: true, subtree: true, characterData: true, attributes: true }); held.add(this);
    } });
    const T = EventTarget.prototype, a0 = T.addEventListener; T.addEventListener = function (...a) { if (held.size && this && this.nodeType === 1) for (const h of held) if (h !== this && h.contains(this)) known.get(h).hit = true; return a0.apply(this || window, a); };
  } catch (e) { }

  /* what the menu can listen in on: keys, mouse and pads before the game, sound on its way out, 3D drawing, and the names under which the game keeps its progress */
  const hooks = { input: null, pads: null, audio: null };
  for (const t of ['keydown', 'keyup', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'wheel', 'contextmenu']) addEventListener(t, e => { if (hooks.input) hooks.input(e); }, { capture: true, passive: false });
  /* ---------- controllers ----------
     Games look for a controller in the first place, with its buttons where an Xbox one has them. Here that is made true for every controller:
     - The one that is picked up is the first one. A wheel, a headset or a second pad that lies there unused never takes its place, and a pad that drops out and comes back gets its old place again.
     - Older and cheaper makes, which the browser only knows by button numbers, get their buttons and sticks put in the usual places.
     - A stick that does not come back to the middle quite (under 10%) counts as let go.
     - Both sticks pressed in for half a second opens the options, where everything can be reached with the controller too. */
  const pads = (() => {
    const g0 = navigator.getGamepads && navigator.getGamepads.bind(navigator); if (!g0) return null;
    const rest = new Map(), places = [], told = new Map(), UP = { pressed: false, touched: false, value: 0 }, DN = { pressed: true, touched: true, value: 1 }, NONE = [null, null, null, null];
    const raw = () => { try { return [...g0()].filter(p => p && p.connected !== false && p.buttons); } catch (e) { return []; } };
    const axis = (p, i) => +p.axes[i] || 0, real = p => p.buttons.length >= 6 && p.axes.length >= 2;
    // where a make without the usual layout keeps things. Triggers that are sticks rest at -1, or at 0 until they are first touched
    const hat = v => { if (!(v >= -1.05 && v <= 1.05)) return [0, 0]; const n = Math.round((v + 1) * 3.5) % 8; return [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]][n]; };
    const usual = (p, r) => {
      const n = p.axes.length, B = i => p.buttons[i] || UP, trig = i => { const v = axis(p, i); if (v !== 0) r['t' + i] = 1; const k = r['t' + i] ? Math.max(0, (v + 1) / 2) : 0; return { pressed: k > .3, touched: k > .02, value: k }; };
      const sony = /054c|playstation|dualshock|dualsense|wireless controller/i.test(p.id), nin = /057e|nintendo|switch pro|joy-con/i.test(p.id);
      let o = nin ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11], ax = [0, 1, 2, 3], d = [0, 0], t = null;             // left, bottom, right, top: how nearly every plain USB controller counts its buttons
      if (n >= 10) { ax = [0, 1, 2, 5]; d = hat(axis(p, 9)); }                                                                                      // Windows: the D-pad is one number on the tenth axis
      else if (n >= 7) { o = sony ? [0, 1, 3, 2, 4, 5, 6, 7, 8, 9, 11, 12] : [0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 9, 10]; ax = [0, 1, 3, 4]; d = [axis(p, 6), axis(p, 7)]; t = [trig(2), trig(5)]; }      // Linux
      else if (p.buttons.length < 16) d = [axis(p, 0), axis(p, 1)].map(v => Math.abs(v) > .9 ? v : 0);                                               // a small one with no sticks, only a D-pad
      const b = o.map(i => i < 0 ? UP : B(i)), has = n < 7 && p.buttons.length >= 16; if (t) { b[6] = t[0]; b[7] = t[1]; }
      b[12] = d[1] < -.5 ? DN : has ? B(12) : UP; b[13] = d[1] > .5 ? DN : has ? B(13) : UP; b[14] = d[0] < -.5 ? DN : has ? B(14) : UP; b[15] = d[0] > .5 ? DN : has ? B(15) : UP; b[16] = B(16);
      return { b, a: ax.map(i => Math.max(-1, Math.min(1, axis(p, i)))) };
    };
    const calm = a => { let c = null; for (let i = 0; i + 1 < a.length && i < 4; i += 2) if ((a[i] || a[i + 1]) && Math.abs(a[i]) < .1 && Math.abs(a[i + 1]) < .1) { c = c || [...a]; c[i] = c[i + 1] = 0; } return c; };
    const dress = (p, at) => {
      const r = rest.get(p.index) || {}, m = p.mapping === 'standard' ? null : usual(p, r), c = calm(m ? m.a : p.axes); if (!m && !c && p.index === at) return p;
      return { id: p.id, index: at, connected: true, mapping: 'standard', timestamp: p.timestamp, axes: c || (m ? m.a : p.axes), buttons: m ? m.b : p.buttons, vibrationActuator: p.vibrationActuator, hapticActuators: p.hapticActuators };
    };
    const sort = L => {
      for (const p of L) { let r = rest.get(p.index); if (!r || r.id !== p.id) rest.set(p.index, r = { id: p.id, ax: [...p.axes], used: false }); if (!r.used && real(p) && (p.buttons.some(b => b.pressed || b.value > .5) || p.axes.some((v, i) => i < 9 && Math.abs(v - r.ax[i]) > .45 && Math.abs(v) > .45))) { r.used = true; let k = places.findIndex(q => q && q.gone && q.id === p.id); if (k < 0) k = places.findIndex(q => q && q.gone); if (k < 0) k = places.length; places[k] = { i: p.index, id: p.id, gone: false }; } }
      for (const i of [...rest.keys()]) if (!L.some(p => p.index === i && p.id === rest.get(i).id)) { rest.delete(i); for (const q of places) if (q.i === i) q.gone = true; }
    };
    let now = null, at0 = -1e9; const view = () => {                                            // asked for many times a frame, worked out once
      const n = time.now0(); if (!now || n - at0 > 3 || n < at0) { now = make(); at0 = n; } return now.slice();
    };
    const make = () => {
      const L = raw(); if (L.length) go(); sort(L); const out = NONE.slice(); if (!L.length) return out; let any = false;
      places.forEach((q, k) => { const p = !q.gone && L.find(p => p.index === q.i); if (p) { any = true; out[k] = dress(p, k); } });
      if (!any) { const p = L.find(p => real(p) && p.mapping === 'standard') || L.find(real); if (p) out[0] = dress(p, 0); }                 // nobody has pressed anything yet: show the likeliest one
      return out;
    };
    // the word that a controller came or went is passed on when it is in its place, with the same number the game finds it under
    const fix = (e, v) => { try { Object.defineProperty(e, 'gamepad', { configurable: true, value: v }); } catch (x) { } }, tell = (n, v) => { const e = new Event(n); fix(e, v); e.__ours = true; window.dispatchEvent(e); };
    const news = () => { const V = view(); V.forEach((p, k) => { if (p && told.get(k) !== p.id) { told.set(k, p.id); tell('gamepadconnected', p); } }); for (const [k, id] of [...told]) if (!V[k]) { told.delete(k); tell('gamepaddisconnected', { id, index: k, connected: false, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array(17).fill(UP), vibrationActuator: null, hapticActuators: [] }); } };
    for (const n of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(n, e => { if (e.__ours) return; e.stopImmediatePropagation(); now = null; news(); go(); }, true);
    // a game that starts to listen after the first button press is told as well
    const add0 = window.addEventListener; window.addEventListener = function (n, f, o) { const r = add0.call(this || window, n, f, o); if (n === 'gamepadconnected' && f && told.size && (!this || this === window)) wait(() => { for (const p of view()) if (p && told.has(p.index)) { const e = new Event(n); fix(e, p); try { typeof f === 'function' ? f.call(window, e) : f.handleEvent(e); } catch (x) { console.error(x); } } }, 0); return r; };
    let on = false, both = 0, t0 = 0; function go() { if (!on) { on = true; raf(look); } }
    const look = t => {
      const L = raw(); if (!L.length) { on = false; news(); return; } raf(look); if (document.hidden) return; if (t - t0 > 90) { t0 = t; news(); }
      const p = view().find(p => p && p.buttons[10] && p.buttons[11] && p.buttons[10].pressed && p.buttons[11].pressed); if (!p) { both = 0; return; }
      if (!both) both = t; else if (both > 0 && t - both > 500) { both = -1; if (!BOSS && HOTKEY !== 'none') menu && menu.isOpen() ? api.close() : api.open(); }
    };
    wait(() => { if (raw().length) go(); }, 300);
    return { view, raw };
  })();
  if (pads) { try { navigator.getGamepads = () => { const L = pads.view(); return hooks.pads ? hooks.pads(L) : L; }; } catch (e) { } hooks.pads0 = pads.view; }
  const taps = [], tap = { all: taps }; if (window.AudioNode) {
    const A = AudioNode.prototype, c0 = tap.connect = A.connect, d0 = tap.disconnect = A.disconnect, of = ctx => { let t = taps.find(x => x.ctx === ctx); if (!t) { t = { ctx, in: ctx.createGain(), nodes: [] }; t.in.__sk = true; c0.call(t.in, ctx.destination); taps.push(t); if (hooks.audio) hooks.audio(t); } return t; };
    A.connect = function (d, ...a) { if (d && !this.__sk && this.context instanceof (window.AudioContext || window.webkitAudioContext) && d === this.context.destination) { c0.call(this, of(this.context).in, a[0] || 0); return d; } return c0.call(this, d, ...a); };
    A.disconnect = function (d, ...a) { if (d && !this.__sk && d === this.context.destination) { const t = taps.find(x => x.ctx === this.context); if (t) return d0.call(this, t.in); } return d === undefined ? d0.call(this) : d0.call(this, d, ...a); };
  }
  const KEYLIST = 'screen:keys:' + ID, keys = { list: new Set(read(KEYLIST).k || []), dbs: new Set(read(KEYLIST).d || []) }; {
    const P = window.Storage && Storage.prototype, OURS = /^(gamekit:|screen:|game-library|jorj|speed|library)/; let due = 0; const keepList = () => { if (due) return; due = wait(() => { due = 0; write(KEYLIST, { k: [...keys.list], d: [...keys.dbs] }); }, 1200); };
    if (P && LS) { const g0 = P.getItem, s0 = P.setItem; const note = (st, k) => { k = String(k); if (st === LS && !OURS.test(k) && !keys.list.has(k) && keys.list.size < 400) { keys.list.add(k); keepList(); } }; P.getItem = function (k) { const v = g0.call(this, k); if (v !== null) note(this, k); return v; }; P.setItem = function (k, v) { if (keys.lock && this === LS) return; note(this, k); return s0.call(this, k, v); }; for (const n of ['removeItem', 'clear']) { const r0 = P[n]; P[n] = function (...a) { if (keys.lock && this === LS) return; return r0.apply(this, a); }; } keys.get0 = k => g0.call(LS, k); keys.set0 = (k, v) => s0.call(LS, k, v); }
    if (window.IDBFactory) { const o0 = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, ...v) { if (!keys.dbs.has(n) && !/^screen-/.test(n)) { keys.dbs.add(n); keepList(); } return o0.call(this, n, ...v); }; keys.open0 = (n, ...v) => o0.call(indexedDB, n, ...v); }
  }
  /* 3D calls, tapped only once something asks for it */
  const GL = { on: false, mark: null, draw: null, tap() {
    if (GL.on) return; GL.on = true;
    for (const K of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (K) {
      const p = K.prototype, own = n => Object.prototype.hasOwnProperty.call(p, n) && p[n];
      const wrap = (n, f) => { const f0 = own(n); if (f0) p[n] = f(f0); }, done = gl => { if (GL.mark && !gl.__off) GL.mark(gl); };
      wrap('clear', f => function (a) { if (time.drop && !this.__lens) return; f.call(this, a); done(this); });
      wrap('drawArrays', f => function (m, a, n) { if (time.drop && !this.__lens) return; f.call(this, GL.draw && !this.__lens ? GL.draw(this, m) : m, a, n); done(this); });
      wrap('drawElements', f => function (m, n, t, o) { if (time.drop && !this.__lens) return; f.call(this, GL.draw && !this.__lens ? GL.draw(this, m) : m, n, t, o); done(this); });
      wrap('drawArraysInstanced', f => function (m, a, n, i) { if (time.drop && !this.__lens) return; f.call(this, GL.draw && !this.__lens ? GL.draw(this, m) : m, a, n, i); done(this); });
      wrap('drawElementsInstanced', f => function (m, n, t, o, i) { if (time.drop && !this.__lens) return; f.call(this, GL.draw && !this.__lens ? GL.draw(this, m) : m, n, t, o, i); done(this); });
      wrap('drawRangeElements', f => function (m, a, b, n, t, o) { if (time.drop && !this.__lens) return; f.call(this, GL.draw && !this.__lens ? GL.draw(this, m) : m, a, b, n, t, o); done(this); });
      wrap('blitFramebuffer', f => function (...a) { if (time.drop && !this.__lens) return; f.apply(this, a); done(this); });
      const b0 = p.bindFramebuffer; p.bindFramebuffer = function (t, f) { b0.call(this, t, f); if (t !== 0x8CA8) this.__off = !!f; };
    }
  } };
  let asked = false;
  const api = window.ScreenKit = {
    id: ID, set, ALL, LOOK, phone: PHONE, shell: SHELL, hotkey: HOTKEY, kinds, lit, inner: !!BOSS, raf, wait, unwait, every, unevery, nudge, dens: full, drawn, level: () => lvl, min: MIN,
    get leads() { return !OWN && !!LINES[set.res]; }, own: OWN,
    put(o) { const was = drawn(); Object.assign(set, o); save(); if (SHELL && 'box' in o) SHELL.size(set.box); else if (SHELL && ['pos', 'base', 'mat', 'matlit', 'frame', 'corner', 'bar', 'matclick', 'side'].some(k => k in o)) SHELL.reskin(); if ('res' in o || 'auto' in o) { lvl = 1; delete slow[ID]; write('screen:speed', slow); watch(); } run(); if (was !== drawn()) nudge(); },
    everywhere() { const a = read(EVERY); for (const k in LOOK) if (set[k] === LOOK[k]) delete a[k]; else a[k] = set[k]; write(EVERY, a); write(KEY, {}); },
    reload() { const was = drawn(); load(); run(); if (was !== drawn()) nudge(); },
    act(n) { need().then(() => menu.act[n] && menu.act[n]()); }, held: () => !!(menu && menu.held()),
    join(k) { kids.add(k); }, leave(k) { kids.delete(k); },
    open(page) { if (BOSS) return BOSS.open(page); asked = true; need().then(() => asked && menu.panel(page), () => { SHELL && SHELL.tip('The options could not be loaded. Check the connection and try again.'); }); }, close() { if (BOSS) return BOSS.close(); asked = false; if (menu) menu.shut(); }, get menu() { return menu; }, get fx() { return fx; }, save, load, read, write, KEY, EVERY, need, time, tap, hooks, keys, GL, dpr0
  };
  if (BOSS) { try { frameElement.setAttribute('data-screenkit-inner', ''); } catch (e) { } BOSS.join(api); addEventListener('pagehide', () => BOSS.leave(api)); }
  addEventListener('storage', e => { if (e.key === EVERY || e.key === KEY) api.reload(); });
  /* ---------- full screen is one press away in every game: Alt+Enter, the buttons under the box, or this one where a game has no box of mine ---------- */
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement), canFull = () => { const e = document.documentElement; return e.requestFullscreen || e.webkitRequestFullscreen; };
  api.full = () => { if (BOSS) return BOSS.full(); if (SHELL) return SHELL.full(); const f = canFull(); if (isFull()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (!f) return; try { const p = f.call(document.documentElement); if (p && p.catch) p.catch(() => { }); } catch (e) { } };
  addEventListener('keydown', e => { if (!e.altKey || e.code !== 'Enter' && e.key !== 'Enter' || !e.isTrusted) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) api.full(); }, true);
  if (SHELL) { let at = 0; addEventListener('mousemove', e => { const n = e.timeStamp; if (n - at > 250) { at = n; if (SHELL.wake) SHELL.wake(); } }, { capture: true, passive: true }); }
  else if (!BOSS && canFull() && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
    let host = null, btn = null, big = null, hideT = 0, covered = true, was = '';
    // games with a box of their own tell its size through window.Box: either a yes or no (third) or the name of a size (mode)
    const own = () => { const B = window.Box; return B && typeof B.set === 'function' && ('third' in B || typeof B.mode === 'string') ? B : null; }, isBig = B => 'third' in B ? !B.third : B.mode === 'full';
    const names = () => { const B = own(); big.hidden = !B || PHONE; if (B) big.textContent = isBig(B) ? 'Smaller' : 'Big picture'; };
    const over = () => { const e = document.elementFromPoint(innerWidth - 30, 22); return !!(e && (e.tagName === 'CANVAS' || [...document.querySelectorAll('canvas')].some(c => { const r = c.getBoundingClientRect(); return r.width > 200 && r.right > innerWidth - 24 && r.top < 24; }))); };   // is the game's picture under the button? then it steps aside while playing
    const show = ms => { if (!host) return; names(); host.style.display = isFull() ? 'none' : 'block'; btn.style.opacity = 1; btn.style.pointerEvents = 'auto'; unwait(hideT); if (covered) hideT = wait(() => { btn.style.opacity = 0; btn.style.pointerEvents = 'none'; }, ms); };                                           // btn: the row of buttons
    // heard before the game hears it: some title screens take every click for themselves
    for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click']) addEventListener(t, e => {
      if (!host || e.target !== host) return; e.stopImmediatePropagation(); if (t !== 'click') return; const b = e.composedPath()[0].closest('button'); if (!b) return; b.blur(); if (b !== big) return api.full();
      const B = own(); if (!B) return; if ('third' in B) B.set(isBig(B)); else if (isBig(B)) B.set(was || 'half'); else { was = B.mode; B.set('full'); } wait(() => { look(); show(5000); }, 250);
    }, { capture: true, passive: false });
    let look = () => { };
    const make = () => {
      if (host || !document.body) return; host = document.createElement('screen-full'); host.style.cssText = 'all:initial;position:fixed;top:max(10px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right));z-index:2147483000;display:block'; const r = host.attachShadow({ mode: 'open' });
      r.innerHTML = '<style>div{display:flex;gap:4px;transition:opacity .25s}[hidden]{display:none!important}button{font:600 15px/1 system-ui,"Segoe UI",sans-serif;color:#fff;background:#15161ad9;border:1px solid #ffffff3d;border-radius:4px;min-height:38px;padding:0 13px;cursor:pointer}button:hover{background:#2b2d34}button:focus-visible{outline:3px solid #7fc4ff;outline-offset:2px}</style><div><button type="button" id="big" hidden>Big picture</button><button type="button" id="full" title="Alt+Enter">Full screen</button></div>'; btn = r.querySelector('div'); big = r.getElementById('big');
      document.documentElement.append(host); show(8000);
      let at = 0; const stir = e => { if (e.timeStamp - at < 300) return; at = e.timeStamp; if (e.pointerType === 'touch') return; show(2600); }; addEventListener('pointermove', stir, { capture: true, passive: true });
      look = () => { const c = over(); names(); if (c !== covered) { covered = c; show(2600); } }; wait(look, 1500); every(look, 2500); for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, () => { show(2600); }); addEventListener('resize', () => wait(look, 200));
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', make); else make();
  }
  if (HOTKEY !== 'none') addEventListener('keydown', e => { if (e.key !== HOTKEY || e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); if (menu && menu.isOpen()) api.close(); else api.open(); }, true);

  if (more() && !BOSS || BOSS && more()) {                                                       // something is switched on: its code has to be here before the game's
    if (document.readyState === 'loading' && me && !me.async && !me.defer) document.write(['shaders.js', 'options.js'].map(f => '<script src="' + new URL(f, here).href + '"><\/script>').join('') + '<script>window.ScreenShaders&&window.ScreenOptions&&ScreenKit.early()<\/script>'); else need().then(() => api.early());
  }
  api.early = () => { opt().early(); run(); };

  /* a link that leaves the game leaves the box too */
  if (SHELL) {
    const base = location.pathname.replace(/[^/]*$/, ''), root = (location.pathname.match(/^.*\/games\/[^/]+\//) || [base])[0], out = u => { try { u = new URL(u, location.href); return /^https?:$/.test(u.protocol) && (u.origin !== location.origin || !u.pathname.startsWith(root)) ? u.href : ''; } catch (e) { return ''; } };
    addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented || a.target && a.target !== '_self' || a.hasAttribute('download') || e.ctrlKey || e.metaKey || e.shiftKey) return; const u = out(a.href); if (u) { e.preventDefault(); SHELL.away(u); } });
    if (window.navigation && navigation.addEventListener) navigation.addEventListener('navigate', e => { if (!e.cancelable || e.downloadRequest !== null && e.downloadRequest !== undefined || e.hashChange || e.navigationType === 'reload' || e.navigationType === 'traverse') return; const u = out(e.destination.url); if (u) { e.preventDefault(); SHELL.away(u); } });
  }

  /* ---------- smooth play: when frames come late, or unevenly, the detail comes down in one step, once it is sure that this helps ---------- */
  let watching = 0, eased = null;
  const middle = a => a.sort((x, y) => x - y)[a.length >> 1];
  const biggest = () => { let b = 0; for (const c of document.querySelectorAll('canvas')) b = Math.max(b, c.width * c.height); return b; };
  // frosted glass behind the game's own panels has the whole picture blurred again for every frame, so it goes first
  const ease = on => { if (on && !eased && document.head) { eased = document.createElement('style'); eased.textContent = '*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}'; document.head.append(eased); } else if (!on && eased) { eased.remove(); eased = null; } };
  function watch() {
    const turn = ++watching; if (BOSS || OWN || !set.auto || !LINES[set.res]) return;
    const DAY = 864e5, mine = slow[ID] || {}; if (mine.no && Date.now() - (mine.t || 0) < 3 * DAY) { if (mine.e) ease(true); return; }
    let gaps = [], last = 0, rest = performance.now() + 5000, size = 0, tries = 0, bad = 0, good = 0, climbed = !!(slow[ID] && slow[ID].c) || lvl === 1, trial = mine.from ? { l: 1, mean: mine.from, share: 0 } : null;
    if (mine.e) ease(true);
    const keep = (l, more) => { slow[ID] = Object.assign({ l: +l.toFixed(2), t: Date.now() }, eased ? { e: 1 } : {}, more || {}); if (!more) { const all = slow['*'] ? slow['*'].l : 1; slow['*'] = { l: +(all * .6 + l * .4).toFixed(2) }; } write('screen:speed', slow); };   // from: still to be proved. no: less detail did not help. *: what this computer manages
    const go = (l, why) => { lvl = l; bad = good = 0; nudge(); gaps = []; rest = now0() + (why || 1700); size = biggest(); }, now0 = time.now0;
    // rides along with the game's own frames, and asks the slow questions only now and then
    let nth = 0; const tick = ts => {
      if (turn !== watching) { time.watch = null; return; }
      const gap = ts - last; last = ts; if (ts < rest) return;
      if (gap > 400 || gap <= 0 || time.s !== 1 || time.stop) { if (gap > 400) { rest = Math.max(rest, ts + 1200); gaps = []; } return; }
      if (!(++nth & 15) && (document.hidden || set.up || window.GameKit && window.GameKit.open || menu && menu.isOpen() || !document.hasFocus())) { gaps = []; rest = ts + 500; return; }
      gaps.push(gap); if (gaps.length < 45) return; let sum = 0; for (const g of gaps) sum += g; if (gaps.length < 120 && sum < 2000 && sum / gaps.length < 34) return;
      const n = gaps.length, mean = sum / n, cap = +set.fps || window.GameKit && window.GameKit.settings.fps || 0, goal = 1000 / (cap ? Math.min(set.goal || 57, cap * .95) : set.goal || 57); let late = 0; for (const g of gaps) if (g > goal * 1.45) late++; const share = late / n, mid = middle(gaps); gaps = [];
      if (trial) {                                                                              // was the last step worth it?
        const b = trial; trial = null; if (b.up) { if (share > .06) { keep(b.l); slow[ID].c = 1; go(b.l); } else { climbed = lvl === 1; keep(lvl); if (climbed) slow[ID].c = 1; } write('screen:speed', slow); return; }
        if (share < b.share * .7 || mean < b.mean * .92) keep(lvl); else { ease(false); keep(b.l, tries > 1 ? { no: 1 } : {}); go(b.l); if (tries > 1) watching++; return; }
      }
      if (share > .1 || mid > goal * 1.2) { good = 0; bad += mid > goal * 1.7 ? 2 : 1; } else { bad = 0; if (share < .01) good++; }
      const low = (set.floor || 50) / 100;
      if (bad >= 2 && lvl > low && tries < 5) { tries++; trial = { l: lvl, mean, share }; const to = Math.max(low, Math.min(lvl * .86, lvl * Math.sqrt(goal * .92 / Math.max(goal, mid)))); ease(true); keep(lvl, { l: +to.toFixed(2), from: Math.round(mean) }); go(to);
        wait(() => { if (turn === watching && size && size === biggest() && !eased) watching++; }, 1600); return; }                                                                                 // this game sets its size once, when it starts: next time, then
      if (good >= 8 && !climbed && !tries && lvl < 1) { climbed = true; trial = { up: 1, l: lvl, mean, share }; go(Math.min(1, lvl * 1.35)); }                  // room to spare: try a sharper picture once
      else if (good === 8 && !slow[ID]) keep(lvl);
    };
    time.watch = tick;
  }
  watch();
})();
