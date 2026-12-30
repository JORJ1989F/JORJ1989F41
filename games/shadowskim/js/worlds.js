// The second hundred maps and everything after them. Each file holds one family of places.
import { PITS } from './w_pits.js';
import { WONDERS } from './w_wonders.js';
import { GIANTS } from './w_giants.js';
import { TOWERS } from './w_towers.js';
import { STRANGE } from './w_strange.js';
import { DESCENTS } from './w_descents.js';
import { INFO } from './w_info.js';
export const WORLDS = [...PITS, ...WONDERS, ...GIANTS, ...TOWERS, ...STRANGE, ...DESCENTS].map(w => ({ ...w, drop: INFO[w.id]?.[0] || 900, fast: INFO[w.id]?.[1] || 250 }));
