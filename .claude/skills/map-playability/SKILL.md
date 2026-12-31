---
name: map-playability
description: Check a Dead Ringer arena for layout problems a player would trip over - blocked stair landings, low stair headroom, doors and windows too close together, slots too narrow for a fighter, and fall-to-death holes too small to read. Use after adding or editing any map in src/arena.js, when asked to "check", "validate", "playtest" or "review" a map, or when tests/playability.cjs fails.
---

# Map playability check

`tools/mapcheck.cjs` reads the colliders of every arena and reports layout
findings. The rules are in `tests/support/mapcheck.cjs`, and
`tests/playability.cjs` fails on any finding that is not on record.

## Run it

```sh
node tools/mapcheck.cjs                      # one line per map
node tools/mapcheck.cjs "sky temple"         # every finding for one map (name part or number)
node tools/mapcheck.cjs 9 --plan /tmp/plans  # also write a top-down SVG with findings numbered
node tools/mapcheck.cjs 9 --json             # for scripting
node tools/mapcheck.cjs 9 --limit gap=1 --rules gaps   # try a stricter limit; never affects the record
```

Each finding has a rule, a position (`x`, `z`, and `y` of the floor it is
on), the measured value and the limit. `NEW` findings fail the test.
`known` ones are the backlog. `kept` ones are deliberate and carry a reason.

Look at the plan before changing anything. To view it, convert the SVG
(`qlmanage -t -s 1400 -o /tmp/plans /tmp/plans/<map>.svg` on macOS) and
read the PNG. North (+z) is up, steps are blue, rings are spawns.

## What each rule means and how to fix it

| Rule | Meaning | Usual fix |
| --- | --- | --- |
| `stair-foot` | Less than `landing` metres of clear, supported floor at the bottom step, straight out or from either side. Also raised when the first step is too high to walk onto or has no floor under it. | Move the cover, wall or post, or move the flight. |
| `stair-head` | No clear landing ahead of or beside the top step. | Extend the deck, drop the rail on that edge, or shift the flight. |
| `stair-headroom` | A collider hangs less than `headroom` above a tread. Under 1.8 m a fighter is stopped. | Raise or shorten what is overhead. |
| `opening-spacing` | Two kit doors, windows or shutters on one wall, or round a corner, with less than `spacing` of wall between. | Change the offsets in the `open` list of `K.room`. |
| `gap` | A slot between two colliders wider than `crack` but narrower than `gap`, with standing room at a mouth. A fighter is 0.72 m wide. | Widen it to a real route, or close it by making the pieces touch. |
| `hole` | On a void map, a separate drop narrower than `hole` across. | Widen it or fill it. |

## Working through findings

1. Run the map and write its plan. Group findings that mirror each other:
   most maps are built with two- or four-fold symmetry, so four findings are
   usually one line of code.
2. Find the code. Search `src/arena.js` for the map name, then for the
   coordinates or the collider kinds named in the note.
3. Prefer the systemic fix. If the same finding shows on several maps (run
   with no map argument and compare), fix the shared generator or the kit
   once rather than each map.
4. After editing, run `node tools/mapcheck.cjs <map>` again, then
   `node --test tests/*.cjs`. Moving geometry can break spawn, pickup,
   cover and reachability tests.
5. When a rule and the geometry disagree, check with the simulation before
   trusting either: place a fighter with `Sim.create(2,{map})`, set its
   `x`, `y`, `z` and `yaw`, step with `{forward:1}` and see where it ends
   up. `tests/setpieces.cjs` has examples.

## The record of known findings

`tests/support/playability-known.json` lists findings per map by rule and
position.

- Fixed a finding: remove its entry, or run
  `node tools/mapcheck.cjs <map> --accept`, which rewrites that map's list
  from the current findings and keeps existing reasons.
- A finding is deliberate: add `"why":"<reason>"` to its entry. Ask the
  designer before deciding this for them.
- Never use `--accept` to get a new finding past the test without saying
  so. A new map should start with no entries.

## Limits of the tool

- Stairs are found by the `step` tag (`kind:'step'` or kit `part:'step'`).
  Untagged steps are not checked; tag them.
- Openings are only known for kit rooms. Doorways cut out of masonry by
  hand are not checked for spacing.
- It reads static colliders. Breakable cover, moving hazards and anything
  only drawn are ignored.
- Default limits are in `limits` at the top of `tests/support/mapcheck.cjs`.
  Changing one changes the rule for every map, so rerun everything.
