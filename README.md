# JORJ1989F41: Shadowskim

**Shadowskim** is a realistic 3D wingsuit flying game. Step off a ledge, skim the rock close enough to chase your own shadow, thread the rings, then open the parachute and land on the light.

- 105 maps with 20 launch points on each: valleys, fjords, lone peaks, rock towers, karst, canyons, sea cliffs, volcanoes and granite spires
- Every one of the 2,100 launches has been test-flown by the autopilot, in four different suits for all but the five classic lines
- Seven kinds of flight: Rings, Low line, Free flight, Speed run, Max glide, Target and Formation
- A column of light shows where to land, with points for landing close
- Six suits, six cameras, three times of day, rewind and replay
- Keyboard and mouse, controller or touch
- Draws at up to 4K, and lowers the resolution by itself when it has to

The maps are sculpted for this game and are not maps of real places.

Part of [J@ck's Projects](https://jorj1989f.github.io/JORJ1989F10/).

| Title | Folder |
| --- | --- |
| Shadowskim | `games/shadowskim/` |

## Turn the site on

1. Open **Settings**, then **Pages** in this repository.
2. Under **Branch**, choose **main** and **/ (root)**, then **Save**.
3. After a few minutes it is at https://jorj1989f.github.io/JORJ1989F41/games/shadowskim/

Everything the game needs is in its folder, so it also plays with no connection. Browsers block this kind of page when it is opened straight from a disk, so run a small server in this folder first, such as `python3 -m http.server`, and open http://localhost:8000/games/shadowskim/

## What is inside

| Folder | What it holds |
| --- | --- |
| `games/shadowskim/js/` | The game: `flight.js` is the flying, `terrain.js` the ground, `rings.js` the rings and landing light, `maps.js` the list of maps |
| `games/shadowskim/data/` | One file per map with its heights, forest and launch points, and one for the pilot |
| `games/shadowskim/tex/` | Rock, gravel, grass, soil and foliage |
| `games/shadowskim/img/` | Pictures for the menus |
| `games/shadowskim/art/` | Cover, banner and screenshots for the library |
| `games/shadowskim/lib/` | three.js r180 (MIT) |
| `games/shadowskim/fonts/` | Istok Web (SIL Open Font License) |
| `tools/` | The Python and Node programs that sculpt the maps and find the launch points |

Rock, grass and soil scans are from ambientCG (CC0). Foliage and bark pictures are from EZ-Tree by Dan Greenheck (MIT).

Produced by Jack Orville Rose Jr 2026
