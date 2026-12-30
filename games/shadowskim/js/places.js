import { MORE } from './maps.js';
import { WORLDS } from './worlds.js';
// The five hand-made maps, then a hundred more. Colours are linear light, heights are metres.
export const PLACES = [
  { id: 'couloir', fast: 262, drop: 1983, name: 'White Couloir', region: 'Dolomites, Italy', blurb: 'A slot in a limestone wall, a white gravel floor, then spruce forest and a village.',
    levels: [1950, 2280, 3500, 0], style: [0.5, 0.5, 0.12, 0.75], fields: 1, cultH: 1230,
    cRock: [0.414, 0.392, 0.361], cRock2: [0.33, 0.316, 0.3], cStain: [0.54, 0.37, 0.22], cGrass: [0.0748, 0.104, 0.0317], cGrass2: [0.1284, 0.143, 0.0516], cScree: [0.407, 0.39, 0.362], cForest: [0.0158, 0.0302, 0.0101], cSoil: [0.075, 0.06, 0.036],
    trees: [0.78, 0.2, 0.02], treeH: [15, 27], roof: 0, haze: 2.0e-5, hazeH: 900, turb: 3.2e-6, cov: 0.42, base: 1500, thick: 1300, cirrus: 0.5, seed: 0.31, sun: { morning: [-118, 36], noon: [160, 50], evening: [66, 9.5] }, puffs: 0, wind: 3 },
  { id: 'crack', fast: 258, drop: 1663, name: 'The Crack', region: 'Lake wall, Switzerland', blurb: 'Off a grassy alp and into a twisting cleft barely wider than you can bank, then out over the lake.',
    levels: [1720, 2350, 3500, 0], style: [0.25, 0.9, 0.3, 0.9], fields: 1, cultH: 560,
    cRock: [0.353, 0.345, 0.329], cRock2: [0.237, 0.235, 0.226], cStain: [0.42, 0.29, 0.17], cGrass: [0.0681, 0.1156, 0.0293], cGrass2: [0.1136, 0.1501, 0.0463], cScree: [0.374, 0.365, 0.346], cForest: [0.0144, 0.0317, 0.0094], cSoil: [0.07, 0.056, 0.034],
    trees: [0.66, 0.06, 0.28], treeH: [14, 26], roof: 0, haze: 2.6e-5, hazeH: 900, turb: 3.6e-6, cov: 0.46, base: 1500, thick: 1500, cirrus: 0.6, seed: 0.62, sun: { morning: [-118, 36], noon: [160, 50], evening: [66, 9.5] }, puffs: 8, wind: 3 },
  { id: 'road', fast: 236, drop: 1686, name: 'Hairpin Pass', region: 'Fjord country, Norway', blurb: 'Race down bare gneiss, skim the pass road past the cyclists, then dive over the headwall.',
    levels: [420, 1250, 2100, 0], style: [0.12, 0.5, 0.85, 0.8], fields: 0.7, cultH: 170,
    cRock: [0.244, 0.236, 0.225], cRock2: [0.168, 0.165, 0.163], cStain: [0.27, 0.21, 0.13], cGrass: [0.081, 0.0883, 0.0276], cGrass2: [0.1365, 0.1073, 0.0408], cScree: [0.253, 0.247, 0.236], cForest: [0.0245, 0.0403, 0.0108], cSoil: [0.085, 0.058, 0.03],
    trees: [0.3, 0.05, 0.65], treeH: [6, 13], roof: 1, haze: 1.9e-5, hazeH: 1000, turb: 2.4e-6, cov: 0.55, base: 1300, thick: 1200, cirrus: 1, seed: 0.12, sun: { morning: [-118, 36], noon: [160, 50], evening: [66, 9.5] }, puffs: 5, wind: 5 },
  { id: 'summit', fast: 296, drop: 3294, name: 'Silver Horn', region: 'High Valais, Switzerland', blurb: 'From a snow ridge above the glaciers to green meadows. The longest flight here, close to two minutes.',
    levels: [2150, 2650, 3250, 0], style: [0.45, 0.35, 0.18, 0.7], fields: 1, cultH: 1330,
    cRock: [0.322, 0.298, 0.27], cRock2: [0.209, 0.201, 0.193], cStain: [0.40, 0.255, 0.14], cGrass: [0.0864, 0.1047, 0.0352], cGrass2: [0.1428, 0.1318, 0.0551], cScree: [0.323, 0.305, 0.285], cForest: [0.0173, 0.031, 0.0101], cSoil: [0.085, 0.066, 0.04],
    trees: [0.6, 0.38, 0.02], treeH: [13, 24], roof: 0, haze: 1.9e-5, hazeH: 1100, turb: 1.8e-6, cov: 0.32, base: 1900, thick: 900, cirrus: 0.8, seed: 0.81, sun: { morning: [-118, 36], noon: [160, 50], evening: [66, 9.5] }, puffs: 10, wind: 4 },
  { id: 'arch', fast: 244, drop: 1466, name: 'Heaven Arch', region: 'Karst towers, Hunan, China', blurb: 'Through a natural arch, down over the stairway, and on to the target on the tower.',
    levels: [2600, 2600, 5000, 0], style: [0.35, 1.0, 0.35, 1.0], fields: 0.6, cultH: 220,
    cRock: [0.389, 0.375, 0.351], cRock2: [0.265, 0.26, 0.246], cStain: [0.52, 0.33, 0.17], cGrass: [0.0506, 0.0908, 0.0264], cGrass2: [0.0883, 0.1248, 0.0408], cScree: [0.344, 0.332, 0.31], cForest: [0.0187, 0.0418, 0.0115], cSoil: [0.07, 0.055, 0.03],
    trees: [0.12, 0.03, 0.85], treeH: [8, 17], roof: 2, haze: 6.5e-5, hazeH: 700, turb: 6e-6, cov: 0.4, base: 1500, thick: 1400, cirrus: 0.5, seed: 0.45, sun: { morning: [-118, 36], noon: [160, 50], evening: [66, 9.5] }, puffs: 14, wind: 2 },
  ...MORE,
  ...WORLDS,
];
// how many maps come from stored height files, not counting the five hand-made ones
export const OLD = MORE.length;
export const LIGHTS = [
  { id: 'best', name: 'Made for this map', sub: 'Each map in its best light' },
  { id: 'sea', name: 'Above the clouds', sub: 'Dive through a white sea' },
  { id: 'dawn', name: 'Misty dawn', sub: 'Low sun, fog in the valleys' },
  { id: 'morning', name: 'Morning', sub: 'Clear and crisp' },
  { id: 'noon', name: 'Midday', sub: 'High sun, bright color' },
  { id: 'evening', name: 'Golden evening', sub: 'Long shadows' },
  { id: 'sunset', name: 'Red sunset', sub: 'The rock burns' },
  { id: 'storm', name: 'Thunderstorm', sub: 'Rain and lightning' },
  { id: 'aurora', name: 'Northern lights', sub: 'Moonlight and stars' },
];
// which light shows each kind of map at its best
const BEST = { 'Great valleys': ['sea', 'evening', 'dawn', 'aurora', 'sunset', 'sea', 'morning', 'storm'], 'Fjords and lakes': ['aurora', 'sea', 'dawn', 'evening', 'storm', 'sunset'], 'Single peaks': ['sea', 'sunset', 'aurora', 'evening', 'sea', 'dawn'], 'Rock towers': ['sunset', 'sea', 'evening', 'dawn', 'aurora'], 'Karst pillars': ['dawn', 'sea', 'evening', 'dawn', 'sunset'], 'Canyons and mesas': ['sunset', 'evening', 'storm', 'noon', 'sunset', 'dawn', 'aurora'], 'Sea cliffs': ['evening', 'sunset', 'storm', 'noon', 'dawn', 'aurora'], Volcanoes: ['sunset', 'dawn', 'storm', 'evening', 'aurora', 'sea'], 'Granite spires': ['sea', 'aurora', 'sunset', 'evening', 'storm'] };
{ const n = {}, own = { couloir: 'evening', crack: 'dawn', road: 'sunset', summit: 'sea', arch: 'sea' }; for (const p of PLACES) { if (p.gen) { p.best = p.light || 'morning'; continue; } const g = p.group, l = BEST[g]; p.best = own[p.id] || l[(n[g] = (n[g] ?? -1) + 1) % l.length]; } }
for (const id of ['firering', 'ashvalley']) { const p = PLACES.find(q => q.id === id); if (p) p.lava = 1; }
export const lightOf = (place, light) => light === 'best' ? place.best : light;
// sun: which side it stands on and its height. air, turb, cov, cirrus: haze and cloud. sea: top (0 landing, 1 ledge), thickness, density, light let through.
// grade: shadow tint, highlight tint, colour, contrast
export const SKIES = {
  sea: { from: 'morning', el: 16, air: 0.75, cov: 0.55, cirrus: 1.3, sea: [0.50, 170, 0.013, 0.20, 0.42], exp: 1.34, haze: [1.07, 1.0, 0.94], grade: [[0.96, 1.0, 1.06], [1.03, 1.0, 0.96], 0.20, 0.14] },
  dawn: { from: 'morning', el: 9, air: 1.15, turb: 1.5, cirrus: 1.4, sea: [0.11, 170, 0.0042, 0.78, 0.4], haze: [1.16, 0.97, 0.80], grade: [[0.98, 0.98, 1.05], [1.07, 1.0, 0.91], 0.34, 0.12] },
  morning: { from: 'morning', air: 0.95, grade: [[0.99, 1.0, 1.03], [1.02, 1.0, 0.97], 0.32, 0.13] },
  noon: { from: 'noon', air: 0.7, cov: -0.04, grade: [[1.0, 1.0, 1.01], [1.01, 1.0, 0.98], 0.42, 0.12] },
  evening: { from: 'evening', el: 11, air: 1.05, turb: 1.7, cirrus: 1.2, haze: [1.18, 0.98, 0.76], grade: [[0.98, 0.97, 1.05], [1.08, 1.0, 0.88], 0.36, 0.14] },
  sunset: { from: 'evening', el: 4.2, air: 0.9, turb: 1.6, cov: 0.08, cirrus: 1.9, haze: [1.30, 0.92, 0.72], amb: 1.15, grade: [[0.98, 0.93, 1.09], [1.12, 0.98, 0.84], 0.46, 0.14] },
  storm: { from: 'noon', el: 24, air: 1.5, cov: 0.30, cirrus: 0, storm: 1, sun: 0.30, amb: 1.25, exp: 0.76, rain: 1, haze: [0.86, 0.95, 1.05], grade: [[0.94, 1.0, 1.05], [1.0, 1.01, 0.98], 0.10, 0.19] },
  // skies that belong to one place and cannot be picked anywhere else
  city: { name: 'City at night', from: 'evening', turn: 35, el: 24, air: 0.8, cov: -0.10, cirrus: 0.4, night: 1, aur: 0, sun: 1.7, ray: 0.5, amb: 1.7, exp: 0.80, grade: [[0.95, 0.98, 1.08], [1.03, 1.0, 0.96], 0.24, 0.16] },
  dusk: { name: 'Last light', from: 'evening', el: 2.2, air: 1.0, turb: 1.8, cov: 0.0, cirrus: 2.2, haze: [1.25, 0.90, 0.86], amb: 1.3, exp: 0.86, grade: [[0.94, 0.94, 1.12], [1.12, 0.97, 0.88], 0.44, 0.14] },
  neon: { name: 'Rain at night', from: 'noon', el: 34, air: 2.2, cov: 0.3, cirrus: 0, storm: 1, night: 1, aur: 0, sun: 0.8, amb: 1.9, exp: 0.78, rain: 1, haze: [1.0, 0.95, 1.15], grade: [[0.92, 0.98, 1.10], [1.04, 1.0, 0.98], 0.30, 0.16] },
  dust: { name: 'Desert haze', from: 'evening', el: 17, air: 2.0, turb: 3.0, cov: -0.12, cirrus: 0.5, haze: [1.24, 0.97, 0.68], grade: [[1.0, 0.96, 1.02], [1.08, 1.0, 0.88], 0.34, 0.12] },
  mars: { name: 'Mars afternoon', from: 'morning', el: 24, air: 1.6, cov: -1, cirrus: 0, turb: 2.6, E: [20, 17.5, 15.5], ry: [15, 10.2, 6.4], haze: [1.22, 0.92, 0.70], own: 1, amb: 1.05, grade: [[1.0, 0.96, 0.98], [1.07, 0.99, 0.90], 0.22, 0.14] },
  moon: { name: 'Sun on the Moon', from: 'morning', el: 21, air: 0.004, ray: 0.002, cov: -1, cirrus: 0, E: [0.30, 0.31, 0.36], Es: [19, 18.6, 18], space: 1, own: 1, amb: 1.6, exp: 1.12, grade: [[0.97, 1.0, 1.04], [1.01, 1.0, 0.99], 0.02, 0.16] },
  violet: { name: 'Violet star', from: 'evening', el: 12, air: 1.0, cov: -0.05, cirrus: 1.8, E: [21, 17, 24], ry: [15, 7.2, 25], haze: [1.10, 0.84, 1.18], own: 1, grade: [[0.98, 0.92, 1.12], [1.08, 0.98, 1.0], 0.34, 0.14] },
  jade: { name: 'Jade sky', from: 'morning', el: 19, air: 1.0, cov: 0.0, cirrus: 1.4, E: [18, 21, 18], ry: [4.6, 18, 15], haze: [0.96, 1.06, 0.90], own: 1, grade: [[0.94, 1.02, 1.04], [1.04, 1.02, 0.92], 0.28, 0.14] },
  ember: { name: 'Under a red giant', from: 'evening', el: 9, air: 1.5, turb: 2.6, cov: 0.05, cirrus: 1.6, E: [24, 12.5, 8.5], ry: [9, 9.5, 13], haze: [1.30, 0.76, 0.56], own: 1, amb: 1.15, grade: [[1.0, 0.92, 1.0], [1.10, 0.96, 0.86], 0.28, 0.15] },
  aurora: { from: 'evening', turn: 35, el: 27, air: 0.55, cov: -0.10, cirrus: 0.5, night: 1, sun: 2.4, ray: 0.55, amb: 1.7, exp: 0.72, grade: [[0.93, 1.03, 1.05], [1.0, 1.02, 1.0], 0.12, 0.15] },
};
// azimuth is measured from the flight direction (+z), positive to the pilot's left (+x)
export function sunVec(place, light) { const k = SKIES[lightOf(place, light)]; let [az, el] = place.sun[k.from]; az = (az + (k.turn || 0)) * Math.PI / 180; el = (k.el ?? el) * Math.PI / 180; return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; }
