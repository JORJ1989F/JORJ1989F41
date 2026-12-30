// Headcam Simulators and the Gatepost 83 rally live here: what is in them, and the way there and back.
export const CATS = [['snow', 'Snow and ice'], ['dirt', 'Dirt and road'], ['air', 'Air'], ['water', 'Water'], ['more', 'Beyond']];
export const SIMS = [
  ["ski", "snow", "Couloir ski", "Drop a steep alpine couloir, carve between the walls and thread the rock slot near the bottom."],
  ["skijump", "snow", "Ski jump", "A summer jump on the big plastic hill. Hold the tuck, time the take-off, then lie out over your skis."],
  ["luge", "snow", "Night luge", "Feet first down a floodlit ice track with fourteen banked curves and more than 100 km/h by the bottom."],
  ["snowmobile", "snow", "Snowmobile ridge run", "Wide-open throttle along a powder ridge, over wind lips and rolling drifts."],
  ["towsled", "snow", "Towed sled", "Hang on behind a snowmobile and swing wide across a frozen lake in a wall of powder."],
  ["summit", "snow", "Summit push", "Climb the last snow slope roped to your partner while the face above keeps letting go."],
  ["mtb", "dirt", "Alpine downhill", "Chase a rider down a bermed alpine trail through pink fireweed, over tabletops and into the trees."],
  ["dog", "dirt", "Trail dog", "Mossy forest singletrack with your dog flat out in front. It speeds up, slows down, and stops when it smells something."],
  ["redrock", "dirt", "Red rock freeride", "A knife-edge sandstone ridge with real gaps in it and long drops on both sides."],
  ["urban", "dirt", "Urban downhill", "Stairs, ramps and alleys through an old hill town, with the crowd close enough to touch."],
  ["motocross", "dirt", "Motocross race", "Six bikes, tabletops, whoops and gaps. Halfway round, a herd of wild horses joins in."],
  ["hillclimb", "dirt", "Impossible hill climb", "One bike against a sandstone wall that keeps getting steeper."],
  ["quarterpipe", "dirt", "Quarter pipe high air", "Full throttle at a giant wooden quarter pipe, straight up past the height pole, and back down the same ramp."],
  ["road", "dirt", "Mountain road descent", "Three kilometres of narrow mountain road on a race bike while wingsuit pilots trail smoke over your head."],
  ["jet", "air", "Fjord fighter jet", "Two wingmen, a narrow fjord and a jet that does not like to turn. Pull hard and your vision goes grey."],
  ["eclipse", "air", "Eclipse chase", "At 17 kilometres up, race the Moon’s shadow across the clouds and hang on to totality."],
  ["airrace", "air", "Bay air race", "An aerobatic racer, fifteen pylon gates and a turquoise bay with a pier in the way."],
  ["biplane", "air", "Biplane barnstormer", "Take off from a grass-edged strip on an autumn morning and buzz your friend with the camera."],
  ["skydive", "air", "Palm island skydive", "Leave the plane at 3,900 metres above a palm-shaped island and fly formation with a partner on the way down."],
  ["tower", "air", "City tower BASE jump", "Run off a red platform 330 metres above a hazy city and put it down in the park."],
  ["chasm", "air", "Fjord chasm drop", "Hang upside down from a bar between two cliffs, let go, and fall a kilometre through the crack."],
  ["balloondrop", "air", "Balloon trapeze drop", "Swing on a trapeze under a hot air balloon at sunrise, then let go."],
  ["acro", "air", "Acro paraglider", "Wingovers, spirals, helicopters and the infinity tumble, high above the clouds and a fjord."],
  ["wingsuit", "air", "Wingsuit proximity", "Follow a pilot trailing smoke down a mountain, a few metres above the rocks and the road."],
  ["eagle", "air", "Golden eagle", "Fly from an alpine ledge, climb in thermals where other eagles circle, and stoop on hares in the meadow."],
  ["drone", "air", "Waterfall drone", "An FPV drone at a horseshoe waterfall, in and out of the mist and right along the lip."],
  ["balloonfoot", "air", "Football on a balloon", "A pitch, a goal and a keeper, on top of a hot air balloon 1,500 metres up."],
  ["ropeswing", "air", "Valley rope swing", "One wooden handle, one big tree, and a whole valley opening up under your feet."],
  ["surf", "water", "Barrel surf", "A long hollow left at sunset. Stall to let the lip throw over you, then pump to stay ahead of the foam."],
  ["foil", "water", "Foiling with dolphins", "Glide half a metre above a glassy sea with six dolphins around the board."],
  ["kayak", "water", "Whitewater kayak", "A steep mountain river with rocks, holes and six drops. The last one is nine metres."],
  ["hammerhead", "water", "Hammerhead school", "Hang at seventeen metres while dozens of hammerheads circle in the blue."],
  ["orca", "water", "Orca encounter", "Cold green water, kelp, and an orca mother with her calf coming out of the haze."],
  ["humpback", "water", "Humpback dive and breach", "One breath to meet a whale and calf in deep blue water, then back at the surface as they start to breach."],
  ["reef", "water", "Reef snorkel", "Clear shallow water, dancing light, and fish that swim right up to your mask."],
  ["cliffjump", "water", "Cliff jump", "Three ledges over a waterfall pool in the forest: 8.5, 14 and 21 metres."],
  ["orbit", "more", "Orbital docking", "Guide a crew capsule the last 75 metres to a space station with nothing but small thruster puffs."],
  ["fire", "more", "House fire rescue", "Three burning rooms, one hose line and somebody still inside."],
  ["firespin", "more", "Fire spinning", "Spin two burning poi in front of a concrete wall while sparks bounce off a wet floor."],
  ["train", "more", "Garden railway", "Drive a yellow streamliner around a garden, past a pond, over a trestle and through a stone tunnel."],
  ["ridge", "more", "Knife-edge ridge", "Hand over hand along a granite edge with a glacier far below on both sides."],
  ["alley", "more", "Neon alley run", "Chase your friend through a narrow, rain-wet alley lit only by signs."],
];
// region, what it is like, and its five stages in the game's own order
export const RALLY = [
  ["The Isle", "Tarmac lanes and stone walls", [[0, "glen", "Glen Varrow", "A walled lane up the side of a green glen. Two field gates.", 4.0], [1, "moor", "Slieve Corran", "Fast and open over the top. Crests, jumps and a cattle gate at full chat.", 3.8], [2, "lanes", "Ballavane Lanes", "Stone on both sides, blind over crests, four gates. The one that makes co-drivers pray.", 2.7], [3, "cronk", "Cronk Vane", "Up through the heather and back down blind. Lift for the gate at the bottom.", 3.5], [4, "ellan", "Port Ellan", "Village lanes, front doors on the road, three gates.", 2.9]]],
  ["Skerry Coast", "Tarmac on the cliff edge", [[5, "black", "Black Head", "Round the headland with the sea on your elbow.", 3.6], [6, "gull", "Gull Road", "Flat out along the cliff top. Do not look down.", 4.1], [7, "salt", "Saltpan", "Low and twisty beside the shingle, with a harbour wall to miss.", 3.1], [8, "light", "Lighthouse Mile", "Short, fast and exposed. One gate, taken blind.", 2.6], [9, "under", "The Undercliff", "Walls all the way and the bank falling in behind them.", 3.8]]],
  ["Carrick Forest", "Gravel between the firs", [[10, "larch", "Larch Walk", "Golden trees and loose stones. An easy way in to gravel.", 3.2], [11, "deer", "Deer Fell", "Climbs out of the trees, jumps twice, dives back in.", 4.0], [12, "timber", "Timber Nine", "Logging road. Tight, dark, and lined with firs that do not move.", 3.3], [13, "loch", "Lochan Strand", "Long slides on open corners, then a gate at the end of the straight.", 3.8], [14, "burnt", "Burnt Pine", "The long one. Everything the forest has, twice.", 5.3]]],
  ["High Passes", "Alpine tarmac above the drop", [[15, "vaire", "Col de Vaire", "Near-hairpins stacked up the mountain, a valley under every mistake.", 3.8], [16, "balcon", "Grand Balcon", "A ledge road. Fast sweeps, one low wall, a lot of air.", 4.3], [17, "ardoise", "Les Ardoises", "Through the slate villages and out over the top.", 3.6], [18, "loup", "Pas du Loup", "Narrow, steep and wooded. Brake earlier than that.", 3.6], [19, "refuge", "Refuge Haut", "Above the snow line, open corners and thin air.", 4.5]]],
  ["Vinterskog", "Studded tyres on packed snow", [[20, "isvall", "Isvallen", "Wide and forgiving. Learn to steer with the throttle here.", 3.3], [21, "kall", "Kallmyr", "Open bog, long sight lines, very high speeds for something this slippery.", 4.1], [22, "frost", "Frostberg", "Up and over the hill. The crests come before the corners.", 3.5], [23, "lang", "Langsjo Trail", "Tight between the spruces, snowbanks for guard rails.", 3.3], [24, "norr", "Norrsken", "The long one through the frozen woods. Three gates, no margin.", 5.0]]],
  ["Costa Serra", "Dust, olives and white villages", [[25, "secco", "Monte Secco", "Dusty climb through dry grass, big views, bigger drops.", 3.6], [26, "olivar", "Olivar", "Slides between the olive terraces, stone on both sides.", 3.2], [27, "ponte", "Ponte Vella", "White houses, tight corners, three stone gateways.", 2.9], [28, "cal", "Cal Blanca", "Fast ridge road over pale rock. Proper jumps, if you dare.", 4.2], [29, "rambla", "Rambla Nine", "Down the dry river valley, corner after corner, to the last gate.", 4.7]]],
];
// the works team's times for each stage: dry, wet, and the same two the other way round
export const PAR = {"glen":[136.3,165,136.6,167],"moor":[118.6,138.5,118.9,139],"lanes":[103.6,125,103.8,125.4],"cronk":[134.6,165.3,135.4,161.2],"ellan":[110.7,132.8,111.9,134.8],"black":[135.8,168.2,134.4,161.7],"gull":[119,144.7,123.6,147.8],"salt":[128.2,156,127,153.9],"light":[75.9,89.3,75.6,86.5],"under":[139.4,168.7,138.1,166.7],"vaire":[170.3,212.4,170.3,211.5],"balcon":[143,179.2,143.8,178.8],"ardoise":[145.9,183.9,142.6,179],"loup":[168.3,208.5,169.7,209.2],"refuge":[162.5,205,166,202.2],"secco":[173,195.7,166.9,189.8],"cal":[165.3,188,166,188],"larch":[125.4,140.9,133.5,148.6],"deer":[166.9,180.3,157.1,175.8],"timber":[154.5,178.8,161.1,179.8],"loch":[144.7,161.3,139.3,153.7],"burnt":[227.6,242.4,224.6,250.4],"isvall":[131.1,140.6,135.5,143.6],"kall":[157,169.8,157.2,167.2],"frost":[165.8,176.6,163,174.2],"lang":[172.3,182.6,171.6,182.2],"norr":[214.3,227,209.3,227.2],"olivar":[157.9,176.2,156.9,179],"ponte":[154.3,168.1,148.4,165.9],"rambla":[243.7,272.3,239.4,266.6]};
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
export const medals = () => read('headcam.best');       // the medals from the sims themselves
export const times = () => read('gatepost83').best || {};  // the best stage times from the rally
const framed = /(^|\.)claude(usercontent)?\.(com|ai)$/.test(location.hostname);
// Both games are pages of their own. Opening one lets go of the mountain, so there is memory for it. On claude.ai, where a page can't move on, it opens in a frame on top.
export function visit(url, hold) {
  if (!framed) { location.href = url; return; }
  const f = document.createElement('iframe'); f.src = url.replace(/(\?|#|$)/, m => m === '?' ? '?in=skim&' : '?in=skim' + m); f.title = 'Game'; f.allow = 'autoplay; fullscreen; gamepad'; f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:50;background:#000';
  const done = e => { if (e.source !== f.contentWindow || e.data !== 'skim:close') return; removeEventListener('message', done); f.remove(); hold(false); }; addEventListener('message', done); hold(true); document.body.append(f); f.onload = () => f.contentWindow.focus();
}
