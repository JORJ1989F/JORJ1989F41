# JORJ1989F41: Shadowskim

**Shadowskim** is a realistic 3D flying game: wingsuit, skydiving and paragliding. Step off a ledge, skim the rock close enough to chase your own shadow, thread the rings, then open the parachute and land on the light.

- 225 maps with 20 launch points on each: valleys, fjords, lone peaks, karst, canyons and volcanoes, plus giant pits, wonders of the world, mile-high towers, cranes, bridges and water towers, floating islands and other planets
- 20 of them start on a mountain far out of town and land in the middle of a big city
- Every one of the 4,500 launches has been test-flown by the autopilot
- **100 skydiving missions**, each on its own map, from a first jump over a grass field to a leap out of a moon lander: spot landings, gates, speed runs, tracking, link-ups with three other jumpers, and canopy courses. You leave from a twin turboprop, a cargo ramp, a helicopter, a balloon or a lander
- **50 paragliding missions**: circle in rising air, soar along a windy ridge, fly cross-country from marker to marker, race through slalom gates, or put it down on the spot
- Cities with lit windows, shops and roof gear, farmland with hedges, lanes, farmyards and traffic, and air that fades into the horizon the way it really does
- Nine kinds of light: made for this map, above the clouds, misty dawn, morning, midday, golden evening, red sunset, thunderstorm and northern lights
- Waterfalls, lava, sailing boats, birds, rain, lightning, and hot-air balloons you can bounce off
- Boost, barrel rolls and flips, updrafts, near misses, and a chain that multiplies what each one is worth
- Eight kinds of flight: Rings, Stunts, Low line, Free flight, Speed run, Max glide, Target and Formation
- Crashes are animated: a jointed body tumbles down the mountain with dust, snow, leaves or a splash, in slow motion at first, and the replay and rewind include it
- A light touch only scuffs the suit. The fourth one is a crash. Full sim under Flying help turns boost, tricks and scuffs off
- A column of light shows where to land, with points for landing close
- Six suits, six cameras, rewind and replay
- Keyboard and mouse, controller or touch
- Draws at up to 4K, and lowers the resolution by itself when it has to

## Two more games live here

Both open from Shadowskim's own menu, with a picture for every choice and a button that brings you back. This is their home now, so they are no longer in the library by themselves.

- **Headcam sims**: 42 first-person simulators seen through a helmet camera: skiing, ski jumping, luge, snowmobiles, downhill bikes, motocross, a fighter jet, pylon racing, skydiving, an eagle, a drone, surfing, kayaking, orcas, a cliff jump, a house fire, a space docking and more. Bronze, silver and gold in each.
- **Rally**: Gatepost 83, a 1983 rally coupe from the driver's seat. Thirty stages in six regions, each way, with spoken pace notes and stone gates barely wider than the car.

Medals, times and settings from before carry over, because the games keep them under the same names in your browser.

The Shadowskim maps are sculpted for this game and are not maps of real places.

Part of [J@ck's Projects](https://jorj1989f.github.io/JORJ1989F10/).

| Title | Folder |
| --- | --- |
| Shadowskim | `games/shadowskim/` |
| Headcam Simulators | `games/shadowskim/headcam/` |
| Gatepost 83 | `games/shadowskim/gatepost/` |

## Turn the site on

1. Open **Settings**, then **Pages** in this repository.
2. Under **Branch**, choose **main** and **/ (root)**, then **Save**.
3. After a few minutes it is at https://jorj1989f.github.io/JORJ1989F41/games/shadowskim/

Everything the game needs is in its folder, so it also plays with no connection. Browsers block this kind of page when it is opened straight from a disk, so run a small server in this folder first, such as `python3 -m http.server`, and open http://localhost:8000/games/shadowskim/

## What is inside

| Folder | What it holds |
| --- | --- |
| `games/shadowskim/js/` | The game: `flight.js` is the flying, `terrain.js` the ground, `rag.js` and `crash.js` the crashes, `fun.js` the updrafts, gates and party balloons, `life.js` the waterfalls, boats, balloons and weather, `rings.js` the rings and landing light, `air.js` the skydiving and paragliding, `w_sky.js` and `w_para.js` their missions, `maps.js` the list of maps |
| `games/shadowskim/data/` | One file per map with its heights, forest and launch points, and one for the pilot |
| `games/shadowskim/tex/` | Rock, gravel, grass, soil and foliage |
| `games/shadowskim/img/` | Pictures for the menus |
| `games/shadowskim/art/` | Cover, banner and screenshots for the library |
| `games/shadowskim/lib/` | three.js r180 (MIT) |
| `games/shadowskim/fonts/` | Istok Web (SIL Open Font License) |
| `tools/` | The Python and Node programs that sculpt the maps and find the launch points |

Rock, grass and soil scans are from ambientCG (CC0). Foliage and bark pictures are from EZ-Tree by Dan Greenheck (MIT).

Headcam Simulators lists its photo scans and people in `headcam/LICENSES.txt`. Gatepost 83 is drawn and sounded in code; its lettering is Barlow and Caveat (SIL Open Font License).

Produced by Jack Orville Rose Jr 2026

## The play box, 4K and the F10 menu

Every game page here loads `games/shared/screen.js` first. It starts the game in a box half as wide and half as high as the screen, sets the picture to 4K detail (full screen is 3840 x 2160, the box is its share of that), and lowers the detail by itself if a game runs slow. Phones and tablets fill the screen and keep the game's own detail.

**Big picture** (fills the window) and **Full screen** are buttons under the box, in the top right corner when there is no box, and Alt+Enter works everywhere. A game with its own box tells `screen.js` about it through `window.Box` (`set()` with either `third` or `mode`).

Press F10, or the button under the box, for the options menu (`games/shared/options.js`): more than 200 settings that work in every game. They cover game speed (slow motion to 8x, pause, frame by frame), shaders and filters (2x to 12x upscaling, SuperEagle, 2xSaI, xBR, CRT screens, palettes, art styles; `games/shared/shaders.js`), world mods for 3D games, sound, key and controller remapping, turbo, on-screen readouts, pictures, video recording and presets. Everything starts as the game was made.

Save states are in the same menu: they keep the game's saved progress in slots in your browser, and can be exported to a file and imported again, for one game or for all of them. Loading one restarts the game from that progress.

Adding a game: put `<script src="../shared/screen.js" data-game="folder-name"></script>` straight after `<head>`.
