// Start-up, settings, and the frame loop.
import { Game, MODES, CAMS } from './game.js';
import { UI } from './ui.js';
import { Input, feel } from './input.js';
import { PLACES, LIGHTS } from './places.js';
import { SUITS } from './flight.js';
import { QUALITY } from './engine.js';
import { visit } from './more.js';
import { SPORTS, SKY, FLIGHTS } from './air.js';

const KEY = 'shadowskim.v1', store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { } } };
const saved = store.get(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches;
const opt = { sport: 'wing', sky: SKY[0].id, para: FLIGHTS[0].id, place: 'couloir', launch: 0, mode: 'rings', suit: 'orange', light: 'best', quality: coarse ? 'low' : 'mid', res: 'auto', win: 'full', camera: 'chase', help: 'std', feel: 'std', dead: '0.12', rumble: true, invert: false, units: /^en-US/i.test(navigator.language) ? 'us' : 'si', blur: !calm, shake: !calm, volume: 0.8, flights: 0, ...(saved.opt || {}) }; if (!opt.seen) opt.mode = 'rings'; if (!(opt.seen >= 3)) { opt.seen = 3; opt.light = 'best'; } const log = saved.log || {};
const fix = (k, l) => { if (!l.some(x => (x.id || x) === opt[k])) opt[k] = l[0].id || l[0]; }; fix('sport', SPORTS); fix('sky', SKY); fix('para', FLIGHTS); fix('place', PLACES); fix('mode', MODES); fix('suit', SUITS); fix('light', LIGHTS); fix('camera', CAMS); if (!QUALITY[opt.quality]) opt.quality = 'mid';
const save = () => store.set({ opt, log }); const $ = s => document.querySelector(s), stage = $('#stage'), canvas = $('#c'); const ui = new UI(opt, save, log); let game = null, busy = false, dirty = {}, scale = Math.min(1, Math.max(0.4, opt.scale || 1)), avg = 18, held = -40;

function size() { stage.classList.toggle('two', opt.win === 'two'); stage.classList.toggle('small', opt.win === 'small'); if (!game) return; const r = Math.min(devicePixelRatio || 1, 3); let w = Math.round(stage.clientWidth * r), h = Math.round(stage.clientHeight * r); const mx = Math.max(w / 3840, h / 2160, 1); w = Math.round(w / mx); h = Math.round(h / mx); game.E.resize(w, h); fit(); }
function fit() { const E = game.E, px = E.vw * E.vh, want = { 1080: 1920 * 1080, 1440: 2560 * 1440, '4k': 3840 * 2160 }[opt.res]; if (want) E.scale = Math.sqrt(want / px); else { const cap = E.q.maxPx; E.scale = Math.min(1, Math.sqrt(cap / px)) * scale; } if (game.state === 'menu') E.scale *= opt.res === '4k' ? 0.6 : 0.8; }
addEventListener('resize', size); document.addEventListener('fullscreenchange', size);
function full() { try { document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen()?.catch?.(() => { }); } catch (e) { } }

async function load(all) {
  if (busy) return; busy = true; ui.menu(false); ui.hud(false); try { if (all) { game.E.unload(); game.E.lib = null; game.E.setQuality(opt.quality); game.E.makeShadow(); game.refId = null; if (game.P) { game.E.scene.remove(game.P.group); game.P.dispose(); game.P = null; } } await game.load((t, f) => ui.loading(t, f)); size(); dirty = {}; ui.loaded(); busy = false; return true; } catch (e) { console.error(e); ui.fail(e.message + '. Reload the page to try again.'); busy = false; return false; }
}
function toMenu() { game.menu(); ui.menu(true); size(); avg = 33; if (input.kind === 'pad') $('#go').focus(); held = -40; }
async function go() { if (busy) return; const d = dirty; if (d.quality) { if (!await load(true)) return; } else if (game.key !== game.loadedKey) { if (!await load(false)) return; } ui.menu(false); game.setLaunch(); game.begin(); size(); avg = 18; held = -30; canvas.focus?.(); document.activeElement?.blur?.(); }
// the launch point board needs its map in memory, so picking it brings the map in first
async function launches() { if (game.key !== game.loadedKey || dirty.quality) { ui.cur = 'launch'; if (!await load(!!dirty.quality)) return; toMenu(); } }
const playing = () => game && ['ready', 'fly', 'down', 'crash', 'replay', 'rewind', 'pause'].includes(game.state);
function finish() { const r = game.res; if (!r || r.done) return; r.done = 1; opt.flights = (opt.flights || 0) + 1; if (r.landed && !r.rewound && r.th) { const k = r.sport ? r.sport + '.' + r.mission : r.place + (r.launch ? '#' + r.launch : '') + '.' + r.mode, o = log[k], up = r.mode === 'target' || r.better < 0 ? !o || r.value < o.value : !o || r.value > o.value; if (up && !(r.mode === 'target' && r.value > 200)) { log[k] = { value: r.value, medal: Math.max(r.medal, o?.medal ?? -1) }; r.best = 1; } } save(); if (r.medal >= 0) game.snd.good(); }
function act(a, v, pad) {
  if (!game || busy) return; const s = game.state; if (['tap', 'go', 'jump'].includes(a)) game.snd.start(); const boxed = !$('#resBox').hidden || !$('#pauseBox').hidden || !$('#menu').hidden;
  if (pad && boxed) { if (['up', 'down', 'left', 'right'].includes(a)) return ui.nav(a); if (a === 'jump') { const e = document.activeElement; if (e && e.matches('button') && e.offsetParent) e.click(); else ui.nav('down'); return; } if (a === 'rewind') { if (s === 'pause') return act('resume'); const f = document.activeElement?.closest?.('#panel'); if (s === 'menu' && f) document.querySelector(`.bd[data-p="${ui.cur}"]`)?.focus(); return; } if (s === 'menu') { if (a === 'prev' || a === 'next') return ui.board(a === 'next' ? 1 : -1); if (a === 'pause') return act('go'); return; } if (['view', 'smoke', 'prev', 'next', 'restart', 'trick'].includes(a)) return; }
  switch (a) {
    case 'tap': game.snd.tap(); break; case 'visit': save(); try { sessionStorage.setItem('skim.board', ui.cur); } catch (e) { } visit(v, on => { window.__stopLoop = on; game.snd.pause(on); if (!on) { ui.open(ui.cur, true); document.querySelector('#panel .card')?.focus({ preventScroll: true }); } }); break; case 'go': go(); break; case 'launches': launches(); break; case 'volume': game.snd.volume(opt.volume); break;
    case 'changed': if (v === 'place') opt.launch = 0; if (['sport', 'sky', 'para'].includes(v) && s === 'menu' && game.key === game.loadedKey) { game.setLaunch(); game.menu(); } if (v === 'launch' && game.key === game.loadedKey) { game.setLaunch(); game.menu(); } if (v === 'win' || v === 'res') size(); if (v === 'quality') dirty.quality = 1; if (v === 'suit' && s === 'menu') game.menu(); if (v === 'invert') input.invert = opt.invert; feel(opt); break;
    case 'jump': if (s === 'ready' || s === 'fly') game.jump(); else if ((s === 'crash' || s === 'down') && game.wreck && game.dt > 0.9) game.wreck.done = true; break; case 'view': if (s !== 'menu') game.cam(); break; case 'trick': if (s === 'fly') game.trick(v); break; case 'prev': if (s === 'fly') { const i = input; game.trick(Math.abs(i.pitch) > Math.abs(i.roll) && Math.abs(i.pitch) > .35 ? (i.pitch < 0 ? 'F' : 'B') : i.roll < 0 ? 'L' : 'R'); } break; case 'smoke': game.smokeOn = !game.smokeOn; break;
    case 'restart': case 'again': if (playing()) { ui.result(null); ui.pause(false); game.snd.pause(false); game.begin(); document.activeElement?.blur?.(); } break;
    case 'pause': if (s === 'pause') game.pause(false); else if (s === 'replay') { game.pi = 1e9; } else game.pause(true); break; case 'resume': game.pause(false); document.activeElement?.blur?.(); break; case 'blur': if (s === 'fly' || s === 'ready') game.pause(true); break;
    case 'full': full(); break; case 'hud': $('#hud').classList.toggle('off'); $('#hud').style.visibility = $('#hud').classList.contains('off') ? 'hidden' : ''; break; case 'skip': if (s === 'replay') game.pi = 1e9; else if (s === 'crash' && game.wreck) game.wreck.done = true; break;
    case 'rewind': game.rewind(true); break; case 'rewindEnd': game.rewind(false); break; case 'back': ui.result(null); game.back5(); document.activeElement?.blur?.(); break; case 'replay': ui.result(null); game.replay(); break;
    case 'next': { const L = opt.sport === 'sky' ? SKY : FLIGHTS, k = opt.sport, i = L.findIndex(x => x.id === opt[k]), j = x => k === 'sky' ? x.sky.job : x.job, S = L.filter(x => j(x) === j(L[i])), q = S.indexOf(L[i]); opt[k] = (S[q + 1] || L[(i + 1) % L.length]).id; save(); ui.result(null); ui.labels(); go(); break; }
    case 'menu': ui.pause(false); game.snd.pause(false); toMenu(); break; case 'stick': ui.stick(v); break; case 'hold': input.touch[v[0]] = v[1]; break;
  }
}
ui.act = act; try { ui.cur = sessionStorage.getItem('skim.board') || ui.cur; sessionStorage.removeItem('skim.board'); } catch (e) { } const input = new Input(stage, act); input.invert = opt.invert; feel(opt); input.playing = () => playing() && game.state !== 'pause' && $('#resBox').hidden; const res0 = ui.result.bind(ui); ui.result = r => { if (r) finish(); res0(r); };

let last = 0; function loop(t) {
  requestAnimationFrame(loop); if (!game || busy || !game.ready || document.hidden || window.__stopLoop) { last = t; return; } const raw = t - last; if (game.state === 'menu' && raw < 29) return; last = t; const dt = Math.min(0.05, Math.max(0.001, raw / 1000)); if (raw < 400) avg += (raw - avg) * 0.08; ui.kind = input.kind; ui.padName = input.padName; input.update(dt); if (game.state === 'menu') ui.shoot(game); game.tick(dt, input); ui.frame(game); ui.bar(game); if (game.team.length || game.E.props.target) { }
  const m = game.state === 'menu'; if (opt.res === 'auto' && ++held > 26 && game.state !== 'pause') { let s = scale; if (avg > (m ? 41 : 21.5)) s = Math.max(0.4, scale * Math.max(0.72, Math.sqrt((m ? 33 : 16.5) / avg))); else if (avg < (m ? 35 : 17.8) && scale < 1) s = Math.min(1, scale * 1.04); if (Math.abs(s - scale) > 0.004) { scale = s; opt.scale = +s.toFixed(3); fit(); } held = 0; }
}
(async function boot() {
  const t = document.createElement('canvas').getContext('webgl2'); if (!t) return ui.fail('This game needs WebGL 2. Turn on hardware acceleration in your browser settings, or try Chrome, Edge or Firefox on a computer.'); try { const d = t.getExtension('WEBGL_debug_renderer_info'), n = d ? t.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; if (!saved.opt && /swiftshader|llvmpipe|basic render|Intel.*(HD|UHD)/i.test(n)) opt.quality = 'low'; t.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { }
  try { game = new Game(canvas, opt, ui); game.input = input; window.__game = game; } catch (e) { console.error(e); return ui.fail('The 3D view could not start: ' + e.message); }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); busy = true; ui.fail('The graphics driver stopped. Reload the page to keep flying.'); }); size(); PLACES.forEach(p => p.drop = p.drop || 0); const l0 = game.load.bind(game); game.load = async s => { await l0(s); }; if (await load(false)) { toMenu(); requestAnimationFrame(loop); }
})();
window.claude?.hot?.snapshot?.(() => ({ opt }));
