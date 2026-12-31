# Working on Dead Ringer

The README is the player-facing manual. This file holds the engineering
rules. Most of this code is written by LLMs, so these rules are the guard
rails. Read them before you add a weapon, mechanic, tweak or perk.

## Layout

- `src/sim.js` is the deterministic match simulation. The server runs it, and
  the client runs it for offline play and to predict the local fighter.
- `src/game.js` is the browser loop: menus, HUD, input, camera, local matches.
- `src/online.js` is client networking and prediction replay. `server.cjs` is
  the authoritative room server.
- `build.cjs` joins `src/*.js` into one scope, in the order in `version.cjs`.
  There are no imports. `tests/support/load.cjs` loads modules the same way.

## Simulation contracts

`tests/invariants.cjs` enforces these over every tweak, perk,
weapon and map. Don't weaken it to get a change through.

1. **Match state is plain JSON.** `server.cjs` sends players with
   `JSON.stringify`, and the owner replays inputs from that copy. Keep
   `Infinity`, `NaN`, `undefined` array slots, `Map`, `Set`, class instances,
   functions and shared references out of state. Use `null` or a missing key
   instead of `Infinity`, and plain objects or arrays instead of collections.
2. **`Sim.step` is deterministic.** Don't use `Math.random`, `Date` or
   `performance` in `sim.js`. Use `noise(s)` for host-side spread and
   `deal(s, bag)` for rules rolls. Don't let results depend on object key
   order you didn't create.
3. **Prediction sees only the fighter.** `Sim.predict(p, input)` gets a single
   player and no match state. Anything that changes movement, stamina, recoil
   or cooldowns must be stored on the fighter. See `stampTweaks`.
4. **One place per rule.** Damage scaling belongs in `hurt()` and knockback
   scaling in `kick()`. Don't scale a hit at the call site, and don't write
   `vx`, `vy` or `vz` directly for a hit, or tweaks will miss it.
   Anything that predicts a jump arc uses `fall(p)`, not the normal-gravity
   constant. Grunts get the same treatment in `stampGrunt`, and every
   rival-only effect (homing, siphon, tether) checks `teammate()`, which
   ignores friendly fire. `sameTeam()` is only for whether a hit lands.
5. **No server-only state on remote fighters.** `server.cjs` strips the keys
   in `ownerOnly` from other players. Client drawing code must not read them.
   `tests/network.cjs` checks this.

## Adding a mechanic

Every option is defined once in a registry in `sim.js`. Menus, the lobby
card, `Sim.tweakChoice` and the server read from those registries.

Every weapon and gear item is defined once in `catalog`: its name, colour,
category, rarity, themes, hints, Codex text and how its photo is posed. The
category lists, `items`, `hints`, `relics`, `Models.names` and `tones`,
`Wild.equipment`, the pickers and the Codex all derive from it. Don't add a
per-item name, colour, description or pose anywhere else.

| Adding | Register it in | Also wire |
| --- | --- | --- |
| Match tweak (Mutators panel) | `tweaks` (values, labels, descriptions) and `tweakScale` | `stampTweaks`, then read the stamped fighter field where the rule applies |
| Party mutator | A tweak in `tweaks` with `party:true` | Nothing else. Party mode deals it, and the menu puts it in the Party section |
| Draft perk | `perks` | `grantGear`, or `flagPerks` for a plain flag |
| Weapon | `catalog` (kind, name, tone, rarity, themes, hint, Codex lines, photo pose, and a `rig` and `effect` to reuse another weapon's model and firing), and its numbers in `stats` | `attack()`, or `wield()` for a slot-run relic listed in `relics`. Recoil that moves the shooter also goes in `predict()`. Add it to a map's `mapLoot` favour list if it belongs there |
| Weapon preset | `presets` (a `themes` or `weaponKinds` key in `from`), and a button in `#weaponPresets` in `shell.html` | Nothing else. `lootChoice` turns it into a ticked list |
| Rarity tier or theme | `rarities` or `themes` | Nothing else. Pads, the picker and the Codex read them |
| Pad request | `opening`, `kind`, `tiers`, `themes`, `want` or `deny` on the pad in `arena.js` (see `summits`) | Nothing else. `dealPad` reads it. A map's flavours and favourites go in `mapLoot`. Every weapon and gear item reaches a match through a pad, with no other spawn path |
| Gear | `catalog` (kind, name, tone, rarity, themes, HUD toast, status glyph, Codex lines, photo pose), `gearTimers` if timed | `grantGear`, `useGear` |
| Map | `Arena.maps` in `arena.js`. Set `padArea` (square metres per pad, default 290) only if the map needs denser or sparser pads | The all-maps tests in `tests/maps.cjs` cover spawns and colliders. Run `node tools/mapcheck.cjs <map>` for layout findings (see below) |

Then:

- Run `node --test tests/*.cjs`. The invariant suite runs the new entry
  through a bot soak, checks prediction against the server and checks that
  it reaches the fighters.
- Add a behaviour test only for what the invariants can't see, such as how
  far a tweak moves a fighter. One table-driven test over the values beats
  a test per value.
- Update the README section players read.

## Map layout rules

`tests/support/mapcheck.cjs` reads each arena's colliders and reports stair
landings and headroom, openings too close together, slots too narrow for a
fighter and undersized void holes. `tests/playability.cjs` fails on any
finding not listed in `tests/support/playability-known.json`.

- `node tools/mapcheck.cjs [map] [--plan dir]` prints findings and draws a
  plan. The `map-playability` skill in `.claude/skills` explains each rule.
- A new or edited map must add no findings. Fix the geometry, in the shared
  generator or kit when several maps share the fault.
- The known list is a backlog to shrink. Add an entry only for a finding the
  designer wants to keep, with a `why`.
- Tag stairs `kind:'step'` (the kit does this), or the stair rules skip them.

## Tests

- Run `node --test tests/*.cjs` (about 20 s). `npm ci --ignore-scripts`
  enables the WebSocket tests, which otherwise skip.
- Test behaviour, not wording or constants. Don't assert README text, menu
  copy, exact colours or numbers copied from `stats`, or they break on every
  tweak and catch nothing.
- Prefer one generic test over every map, weapon or tweak to many tests for
  single cases.
- Browser tests (`tests/play-*.cjs`) share the page harness in
  `tests/support/session.cjs`. Put a new one in the file that matches its
  area, or start a new `play-*.cjs`, because node runs files in parallel.
- Derive expected counts from the registries (`Arena.maps`, `Sim.weaponOrder()`,
  `Sim.lootOrder()`), never literals like `38` maps.
- Keep any helper that isn't a test in `tests/support/`, because
  `node --test tests/*.cjs` runs every top-level file.
