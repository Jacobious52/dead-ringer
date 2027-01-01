# Dead Ringer

Browser FPS playtest with arenas, Wild weapons and online lobbies. Open outputs/DeadRinger.html in desktop Chrome with WebGL 2 enabled. No network or dependencies are required for bot matches. Choose **Practice**, then **Free for all**, **Teams 2v2**, **Practice** or **Horde** along the top. Free for all and Teams play against bots at the difficulty you choose. In Free for all, **Lobby size** counts you and the bots. Teams is always 2 vs 2. The **Practice** tab drops you into the map alone, with no bots, no time limit and automatic respawns, to learn the maps and weapons. Grunts start off. After match point, the results card has three buttons: **Rematch** plays again on the same settings, **Settings** lets you change them first, then **Play again**, and **Exit to menu** leaves. Each round opens on a frozen 3, 2, 1 countdown, then GO, and starts unarmed. The last player or team standing scores a point. First to five wins. **Round time** is Fast (1:00), Mid (1:30, the default), Slow (3:00) or Unlimited. When time runs out the highest total surviving health wins. Ties are draws. **Unlimited** removes the time limit: the clock counts up and the round lasts until one player or team is left. The result shows for 15 seconds before the next round. While it does, the camera cuts to the round winner standing in the arena with the weapon they finished on. At match point the winners stand with a fist in the air and everyone they beat lies slumped behind them. The scoreboard and result cards show each player's head and hat. Press **R** to ready up. Once every connected player is ready the next round starts straight away. Nobody, including the host, can skip the wait alone.

## Horde · Last Bell

Choose **Host → Horde → Create room** and share the invite. One to four people can start. **Practice → Horde** runs the same campaign solo and works offline. Horde sets its own route, weapons and lethal enemies. The first-to-five rules, optional Grunts and rival bots apply to versus matches.

Survive **nine waves** together. Wave size scales with the squad at the start of each wave. The three dedicated maps stay out of the versus rotation. Hover over a map card to scout it. Everyone starts at Freight Lock. Red slashes mark active hatches. Watch for pulsing rings between waves to see which approaches are about to open.

Between waves you have eight seconds to move, collect weapons and set traps. Both guns and your equipment refill, standing players heal up to 35 HP and fallen players return with 75 HP. After waves 3 and 6, follow the glowing arrows to the **lift**. Step aboard to block your first incoming hit in the next area. The lift leaves early if everyone boards. At timeout it brings stragglers along without the ward. Choose a permanent perk with **1**, **2** or **3** and carry both weapons into the next area. If everyone goes down, the run ends. Clear the last wave, including the Bellkeeper, to win.

| Area | Enemies and counters | Arena trap |
| --- | --- | --- |
| Freight Lock · 1–3 | Cover the tracks from the container roofs. Watch for green Runners slipping past the Hollows. Sidestep Cinders’ fireballs and shoot red Fuses at a distance to blow up a pack. | Shoot the amber target under the cargo crusher. The striped platform flashes red before impact. A frozen pack shatters under the press. |
| Pressure Works · 4–6 | Use the green vents to reach the galleries and flank armoured Bastions. Headshots and frost also bypass the front plate. | Shoot the hanging steam valve to scald the central lane. Spread tar over the grates first to leave a burning slick. |
| Crown Belfry · 7–9 | Trap the chapel doors before the pack breaks through. Jump the Bellkeeper’s expanding shockwave. Its attacks speed up below half health. | Shoot the bell to knock back the horde. Time it for the blue rings during the boss windup to interrupt the attack, stun the boss and deal 150 damage. |

- **Split the combo.** The **Rime Lance** freezes up to three targets in a line. Switch with **Q** or have a friend fire the **Knell Cannon** to shatter a pack. A shared shatter heals both players by up to 6 HP each. Solo shatters restore up to 4 HP. Blades, spikes and other physical hits can finish the combo too. Empty guns reload automatically. Use **E** to trade for a weapon on the floor.
- **Set an ambush.** Place a frost lure with **G**. For three seconds it draws nearby ground enemies, then freezes targets in the circle. Tap **R** to set spikes. Spikes inside the blue circle wait for the freeze and strike a wider area. Lures recharge in 15 seconds. You start with two traps per wave.
- **Watch your firing lane.** Friendly fire deals **35%** damage and can down allies. That includes player-triggered traps. Fuses also hurt the squad. Hold **E** beside a fallen teammate for 1.65 seconds within the 18-second rescue window. Stay close and in sight. A revived player gets 55 HP and two seconds of protection.
- **Call a target.** Press **T** or click the mouse wheel to mark a switch, hatch, weapon, enemy or location for the squad. A mark follows an enemy and changes to **Shatter** when it freezes.
- **Help the squad.** Late arrivals watch until the next wave. Hold **Tab** for kills, freeze setups, revives and latency. Press **P** for controls. Online games continue while the panel is open.

## Play with friends

1. Open [the Sydney server](https://dead-ringer-ontrp.ondigitalocean.app/?online) and select **Host**. Enter a callsign and, if you like, pick Free for all or 2 vs 2, the maps, bot difficulty, an arsenal, the Mutators and the round time. The menu remembers your last choices.
2. Select **Create room**. The room opens straight away with a fresh code and you hold the host seat, so nobody can claim it first. Select **Invite** or press **I** in the lobby to copy the link. The address bar shows it too. The link carries only the room code. Friends enter their own names and click **Join room**.
3. The host can select **Settings** or press **S** in the lobby to change any rule while friends wait. Each change applies at once for everyone, nobody loses their seat, and ready flags reset. Guests see the new rules on the lobby card. In 2 vs 2, the first and third seats are Frost, the second and fourth Ember. Teammates share points and are immune to friendly fire, except from Claymores and Remote TNT. Join in the preferred order.
4. Each player clicks **Ready** or presses **R** to show they are set. The lobby lists who is ready. The host clicks **Start match** or presses **Enter** to start a three-second countdown. If anyone is not ready yet, the first press warns the host, and a second press within four seconds starts anyway. With bots enabled, a late arrival replaces a bot with its current loadout, score and health. The next connected person becomes host if the host leaves.
5. Press **P** for controls or to leave. Online matches keep running. After match point, the host picks **Rematch** to start the next match at once on the same settings, or **Lobby** to bring everyone back to the lobby, still seated, so the host can change the settings. Anyone can choose **Exit to menu**. An empty active invite room pauses for up to 25 seconds to survive simultaneous connection loss.

For a human-only game choose **Bots → Off** and **Grunts → Off**, before creating the room or from lobby **Settings**. Two opponents can start, including one per side in team mode. Extra players joining mid-round spectate until the next round. If one side disconnects, play pauses until an opponent returns. A replacement starts the current round again.

Hold **Tab** for the round, wins, kills, deaths and player ping. Press backtick for the network transport, reconnects and input delays. Each player reports their recent input round-trip time. Lobby and spectator pings refresh once a second. A player whose ping stays above 250 ms for two seconds sees a **High ping** warning, because hits may not register where they see the target. The scoreboard and lobby mark any player above 250 ms with a weak-signal icon. A lost stream retries for up to 22 seconds. With bots enabled, a bot can take over the disconnected seat while others play.

Use **Test ping** in the online menu to measure 20 HTTPS round trips to the game server after one warm-up. The in-match latency readout measures acknowledged inputs. Room codes are invitations. Anyone with the link can join an available seat. Joining a code with no open room creates it, and you become its host.

## Versus match rules

The host sets **Mutators** when creating the room or from lobby **Settings**. Local bot matches have the same options. Select **Mutators** under the game options to open the panel on the right. It works like the map and weapon panels: type in the search box to find a mutator by name or description, select **Done** at the top right to close it, and **Reset all** underneath returns to the standard rules. Each card has a short description of the chosen value, and changed cards are marked in gold. The button and the lobby card list what is changed. Horde keeps its own rules.

- **Party mode** (off by default) shuffles the party mutators: Move speed, Gravity, Stamina, Knockback, Headshots only, Big heads, Pinball and Deaths. They sit together in the **Party** section. With Party mode on, their cards are locked and each round deals one to three of them, each at a setting other than Normal, and never one from the round before. The round's party shows at the top of the screen. Melee-only and magic-only games skip Pinball. With Party mode off, set each one yourself.
- **Roguelike draft** (off by default) offers up to three perks between rounds. Press **1**, **2** or **3**, or click a card when the pointer is free. The first card locks in automatically after eight seconds. The next round starts early once everyone picks. Each perk lasts until the match ends. A rematch resets all builds.
- **Damage** is Low (60%), Normal, High (150%) or Brutal (300%) for every hit.
- **Stamina** is Normal or Endless. Endless never drains the bar for sprints, wall runs, slides or dashes.
- **Gravity** is None, Low, Normal, High or Crushing. Without gravity, air drag lets a jump drift up a few metres and settle slowly. Under High and Crushing, jump pads launch harder, so every route on a map stays reachable. Grunts share the gravity.
- **Move speed** is Slow (75%), Normal or Fast (130%).
- **Wall running** is On by default. Off stops wall runs. A wall kick still works.
- **Grunts** is None, Less (two dens), Normal (a den in each quarter), More (six dens) or Overwhelming (six dens of two). None places two health packs instead. The **Grunts** On/Off toggle in the game options sets the same value. Turning it back on restores the last count.
- **Knockback** is Light (50%), Normal, Heavy (200%) or Extreme (300%) for every push, including recoil.
- **Headshots only** makes aimed hits (bullets, projectiles and blades) count only on the head. Blasts, fire, traps and other area damage deal 35%. Self-inflicted damage and hazards are unchanged.
- **Friendly fire** applies in Teams only: Off, Reduced (35%) or Full. Teamkills never count as kills.
- **Health regen** is Off, Slow (3 HP a second after 5 seconds unhurt) or Fast (8 HP a second after 2.5 seconds unhurt).
- **Big heads** is Off or On. On enlarges helmets and head hitboxes.
- **Pinball** is Off or On. On bounces hitscan shots off a wall once.
- **Deaths** is Normal or Gory. Gory deaths explode, spray blood and, with Dismemberment on, throw the head and every limb free.
- Turn on both to combine them. In a players-only duel, losing an opponent pauses the draft timer and preserves locked picks until play can resume.

## Codex

Select **Codex** on the main menu for a journal of every weapon and piece of gear, grouped as in the Arsenal picker. Entries show the in-game model or the gear’s HUD icon, its rarity in that tier's colour, its themes and a short note on how to use it. The journal keeps a kill count for each weapon in this browser. Horde counts your enemy kills, including those with Rime Lance and Knell Cannon. Friendly fire in Horde and Firing range kills are excluded.

## Arenas and Wild arsenal

Use **Practice → Maps → Show New → Only new → Done** for the latest seven arenas: the six below and Pharaoh’s Crypt. Select **In order** to open on Tilt City. Hosts have the same choices in online rooms. All 38 arenas can rotate through a single playlist.

| Arena | What to try | Map weapons to look for |
| --- | --- | --- |
| Tilt City | Hit a pinball bumper at a run and fire from above the flippers. | Dead Mint and Party Animal |
| Pressure Dome | Ride a bubble jet above the moon pool. Drop into the water to put out fire, then get clear before lightning hits. | Riptide Trident and Slip Pearl |
| Petal Shrine | Run through swirling petals for 3.5 seconds of cloak. Attack to reveal yourself. The glass crossing can drop out beneath you. | Petal Fan and Return Star |
| Sunny Side Up | Time a jump with the rising toast to land on a serving board. Socks help on slippery jam. | Cast Iron and Hive Mind |
| Gold Rush | Break a gold-banded crate for 15 armour, up to 40. Ride an ore conveyor over the pit or wear socks to resist the belt. | Rock Drill and High Noon |
| Thunderhead | Watch the coils charge amber. Jump the electric ring or get onto higher ground to avoid 25 damage. | Storm Rod and Prism |

- **Pharaoh’s Crypt** — A stepped pyramid in open desert. Every weapon but the starting pistols is inside. Each face has a ground portal into the lower ring and a terrace portal into the upper ring. The north scaffold climbs on to the second terrace and a high portal into the top ring. Stairwells join the rings, and all three open on the burial chamber. The chamber has stairs up to the lower gallery, a high gallery across the north and south walls, and balconies off the top ring on the east and west walls. A rocket launcher sits on the sarcophagus lid, two steps up from its foot. Crouch through a robbers’ crawl into a treasury. The treasury and top ring windows have low sills, so you can step straight through them. The tiers can be climbed to the summit, where an open shaft drops straight into the chamber. Outside there are toppled and standing obelisks, quarry blocks, an excavation camp, palms and broken columns.

The six arenas before them:

- **Etcher’s Staircase** — Take the narrow stairs behind the towers or use the matching gold and blue portals to skip to the glass walkways. Both sides overlook the open clock court.
- **Sugar Badlands** — Race between wrecked buses on the desert speed strips. Shoot the giant sundae when the sprinkles glow. Everyone exposed within nine metres, including you, gets frosted for 2.5 seconds. Teammates are safe. A physical hit shatters the frost. The sundae recharges in eight seconds.
- **Powder Keg** — Shoot the puck or slide into it to bank a shot off the rink. A fast red puck knocks rivals back and frosts them. Jump over it or steal it with a slide. Socks let you brake on the ice. The launch pads take you up to the lodge roofs.
- **Bird’s Nest** — Cross the wooden walkways to the giant eggs. Ride an updraft over the canopy paths, or crack a whip from the lookout and pull someone off a bridge.
- **Knife Edge** — Shoot the glass out of the high crossing to drop a rival into the chasm. Two suspension bridges stay open below. Watch for amber gusts before the crosswind hits. Hold **C** to crouch through it.
- **Spin Cycle** — An orbital laundromat with linked portals and a reversing drum. The centre ring flashes amber before it spins. Jump clear or wear socks to stay in control.

### Mini maps

Five small, busy arenas for fast rounds, each with its own look. Every map has two or three real storeys: upper floors are thin slabs over open ground, reached by long ramps, so you can fight above and below. Each is built as one quarter turned four ways, so every start is the same. Cards carry a **MINI** tag. Select **Show → Mini** in the map grid, then **Only mini** to play only these.

- **Rat Run**: an old town of cobbled streets and arcades under upper rooms. A ramp climbs to the terraces and a clock tower blocks the square.
- **Boiler Room**: pump halls with a grate walkway at the second level and a gantry on the third, under steaming chimney stacks.
- **Stack Yard**: shipping containers one and two high. Walk through the open-ended ones, or take the ramps onto the roofs and cross the bridges.
- **Sky Garden** (↓ VOID): a floating lawn round one big central hole. Glass bridges lead to the obelisk, and a terrace hangs over the edge.
- **Orbit Lab** (↓ VOID): station modules over open space, joined by bare catwalks and pressurised tubes. Ramps climb onto a plus of walkable roofs with a glass skylight over the core.

Maps marked **↓ VOID** have no floor between platforms or beyond the edge. A fall counts as an elimination. The last rival to hit you within three seconds earns the kill. The Practice tab respawns you automatically. A Magic Plug can save you once.

Shoot through glass, break crates and doors to open routes, or detonate barrels to hit nearby opponents. Every map carries nine to sixteen pieces of cover: doors and glass panes fitted to real doorways, plus crates, small boxes, tall crate stacks and barrels set against the walls. A door never seals an area, so there is always another way round. Cover resets each round.

Look for buildings with doors, windows you can jump through and half-lowered shutters to crawl under, plus pipes, crawl ducts and low girders. Hold **C** while moving to crouch-walk under them. Grate catwalks carry you, but sight, shots and blasts pass straight through, so you can fight across levels. Glass floors carry you too and stop shots, but enough fire shatters them and drops whoever is standing on them. Every roof, catwalk and glass floor has stairs, and a flight walks like a ramp, so you glide up and down it rather than bumping over each step. A vault, ledge climb or wall run is a shortcut, never the only way up.

Select **Maps** at the top of the Practice, Host or lobby Settings screen to open the map grid on the right. Type in the search box to find a map by name or tag. Each card shows the arena, its name and its tags: **NEW** for the latest arenas, **MINI** for the small ones and **↓ VOID** where a fall eliminates you. Use **Show** to list only the maps with one tag. Each tag shows how many of its maps are on, such as **Mini 2/5**. Click the active tag again to show every map. Click a card to turn that map on or off. **Select all** and **Clear** turn on or off every map shown, and **Only** keeps just the maps shown. **Order** at the bottom sets how the chosen maps rotate. With one map on, every round is played there. With two or more on, the match moves one map per round. **Shuffle** visits each chosen map once in random order before reshuffling. **In order** follows the grid order. Rotations continue through rematches in the same room or local session. A new room, or a settings change in the lobby, starts a new rotation.

Select **Arsenal** on the same screen to open the weapon and gear grid. It works like the map grid. Each card shows a render, its category (**Relic**, **Melee**, **Gun**, **Tech**, **Magic**, **Thrown**, **Gadget**, or **Gear** and its kind), its rarity and its themes. A coloured bar along the bottom of the card shows the rarity too.

### Rarity and themes

Every weapon and piece of gear has a rarity: **Common**, **Uncommon**, **Rare**, **Epic**, **Legendary** or **Relic**. When a round starts, each weapon pad picks one item and keeps it for the whole round. Rarer items are less likely to be picked, but once a Rare lands on a pad it comes back on that pad every time it restocks. Rarer items take longer to restock: 16 seconds for Common and Uncommon, up to 60 seconds for a Relic.

Themes describe each item. Flavours such as **Fire**, **Ice**, **Storm**, **Sea**, **Arcane**, **Western** or **Whimsy** say where it feels at home. Each arena has its own flavours and favourite items, and these turn up there more often. Roles such as **Easy**, **Close range**, **Blade**, **Sniper**, **Explosive**, **Rapid fire**, **Control** and **Mobility** say how it fights, and the presets are built from them. Some pads ask for particular items or tiers. For example, the summit pads in Afterburn, Sunken Choir, Sky Temple, Inferno and Hexspire deal only relics. Search by name or tag, use the category buttons to show one kind, and use **Select all**, **Clear** and **Only** on what is shown.

**Presets** tick a ready-made weapon set in one click:

- **Classic** — the simple, easy weapons: Magnum, High Noon, Viper SMG, Overload AR, Double Barrel, Longshot, Minigun, Hellfire, Cluster Bomb, Bellblade, War Axe, Rail Hammer, Throwing Knives and Ninja Stars. No gear or relics.
- **Knives** — Throwing Knives, Ninja Stars, Return Star, Bellblade, Rapier and War Axe.
- **Snipers** — Longshot, Elephant Gun, Fusebow and Overload AR.
- **Explosives** — Hellfire, Siege Drum, Cluster Bomb, Claymore and Remote TNT.
- **Guns**, **Melee** and **Magic** — every weapon in that category. Melee adds the God Hammer and Magic adds Abracadabra, the Pocket Eclipse and the Gorgon’s Eye.

Presets other than Classic include every gear pickup. Change any tick and the set becomes your own pick. Tick exactly a preset's items and its button lights up again. **Deal** at the bottom picks how items reach the pads:

- **Chosen** deals only what is ticked, including a preset. Weapons are shuffled, and a small pick repeats weapons to fill the pads. A pick needs at least one weapon that deals damage. Pads deal gear only from the gear you ticked, at most three per round. Untick all gear for none.
- **Map weapons** deals from everything, leaning on each arena's own weapons and gear. Touching the grid switches back to Chosen, and the grid keeps your picks while you try another mode.

For the widest variety, choose **Arsenal → Select all** with **Chosen**. Each pad first rolls a rarity, then picks an item of that rarity, favouring the arena's flavours and favourites. No item appears twice in a round while there are others, and items dealt last round are less likely. Each player’s opening weapon also takes their last five starts into account. Opening pads deal only weapons that do damage, usually Common to Rare.

Every item reaches a match through a pad. On the six newest maps, two opening pads ask for that map's featured pair. In Horde, each pad asks for its own weapon.

- **Last Train** — Watch for the track signal and jump just before the train reaches you. Board through the carriage doors, take the elevated crossing out over the grate catwalks into ticketing and maintenance, or duck the turbine pipes through the service tunnels.
- **Crownfall** — Attack from the siege bridge or break sightlines through the undercroft. Take the quartermaster's lodge in the armoury or climb to the choir loft under the rose window. The chapel, prison, buttery and armoury connect the two levels.
- **Afterburn** — Fight around the reactor, through the control room or across its roof bridge between the gantries. Crawl the north duct or duck the coolant pipes. Ride a launch vent to the catwalk, or climb the bridge stairs to the inspection perch on the stack.
- **Frostline** — Cross the viaduct and its glass galleries above the frozen baths, then take the catwalks to the weapons on the four shrine roofs. Or slip through the cloisters, warming huts and bathhouses to a launch pad.
- **Night Market** — Jump between canopy roofs, cross the glass skybridges to the shophouse rooftops and ambush opponents from the stalls, noodle bars and glass-roofed parlours below.
- **Sunken Choir** — The tide puts out fires and reverses direction. A glass aisle crosses the flooded nave between the galleries. Rood-screen corridors run under the cross galleries, side chapels with balcony roofs fill the bays, and organ lofts overlook each altar. Use updrafts or stairs to stay dry.
- **Switchback** — Cut along the dry riverbed, use directional speed strips, cross the canyon on the high walk or hop the rock arch onto the long mesa. An assay shack on each bank has a plank catwalk from its roof over the river path, with a mine timber to duck under.
- **Parallax** — Match the coloured gates to move between heights while keeping momentum. Fight over the glass floor under the orrery, through the instrument labs on each back wall, or mantle the low blocks to reach the lookout walls.
- **Sky Temple** — A three-tier ziggurat ringed by gatehouses and altar shrines whose roofs join the lowest terrace. Glass and grate sky bridges link every pavilion roof to the second terrace. Rise on updrafts or climb the terraces to contest the summit.
- **Tomb of the Sun** — Low, tight and winding. Doglegged galleries ring a round burial chamber and its lava moat. Each gallery is closed by a stone gate: climb through its window or crawl under the half-dropped portcullis.
- **Hollow House** — Use the mirrors to flank through the rooms, ballroom balcony and mezzanines of the haunted mansion. Cross the glass walks over the ballroom card room, or shoot out a conservatory skylight from under someone crossing it.
- **Starliner** — A long hull with a curved bow and three decks. Fight over the glass keel walk above the hangar office, hold the bow cabin roofs or crawl the stern ducts. Ride the thrust tubes and boost strips between decks, and take cover behind a bulkhead when the extraction vents sound.
- **Open Wide** — Still the most open map. Skate around oversized dental equipment on slick floors, crawl the rinse tunnels between the molars, cross the catwalks from the sterilizer roofs to the toothbrush bridge, or walk the glass roofs of the X-ray rooms.
- **Cold Storage** — Tight rack aisles. Use the acceleration strips to cut between them, climb from the fibre tray to the rack-top high road and its grate bridges, or duck the coolant lines.
- **Inferno** — A walled undercroft rings the volcanic spire beneath the causeway. Grate walks cross the lava river to the smelter roofs, a glass bridge and a gatehouse guard the fords, and basalt columns still climb the round spire.
- **The Pit** — A round fighting floor under a raised circuit. Launch onto the circuit, run the tunnels that dogleg under the stands, climb the aisles to the top rows, or hold the portcullised pens in the corners.
- **Hexspire** — The tallest map. Round towers and a keep joined by a curtain wall-walk, with castle gates to change elevation. Cloister roofs and grate walks cross under the keep bridges, and the glass roofs of the glasshouses in the outer gardens can be shot out from under whoever stands on them.
- **Mirewood** — A winding boardwalk through a bog camp of cabins, a sawmill and boat sheds, under a low green mist. Iron gantries cross over the walk from the tree houses to a lookout round the great cypress. Slide across the bogs to keep your speed.
- **The Press** — Race down the conveyor lanes, climb to the catwalks for rockets, cut between print lines on the factory floor or through the proof offices on the end lanes.
- **Bell Foundry** — The compact close-quarters arena. Shoot the hanging bell to launch nearby rivals.

Hold left click with the War Axe to chain a sweep, rising backhand and grounded overhead chop. Right click leaps and slams. Use **9** in the firing range to equip the axe.

Each arena uses up to 14 pads per round depending on its size, gear included. The mini maps use five: the four opening pads and one more. Pads in play stand at least 8 metres apart. Each spawn gets a different offensive weapon when there are enough. A depleted pad recharges with the same item, and rarer items take longer. The ring fills as it charges. A weapon stays unavailable while carried, stowed or lying on the ground. Dropped weapons expire after 12 seconds. Enable Gameplay hints to see alternate attacks.

| Weapon | What it does |
| --- | --- |
| Arc Driver, Trickshot, Dracula, Triple Tap | Arc Driver chains lightning, Trickshot ricochets, Dracula steals health, Triple Tap fires a fan |
| Rime Lance, Knell Cannon | Rime Lance pierces and freezes up to three targets. Knell Cannon blasts a crowd and shatters ice |
| Cold Front, Pile Driver, Dragonfire, Cyclone | Cold Front slows, Pile Driver launches a slug, Dragonfire ignites, Cyclone pulls |
| Locust, Bloodhound, Limpet, Black Hole | Locust splits into three, Bloodhound flies slowly and homes in hard for less damage, Limpet lays mines, Black Hole leaves a vortex |
| Phase Dagger, Soul Eater, Quake Maul | Phase Dagger trades reach for quick, lighter stabs and blinks, Soul Eater heals, Quake Maul erupts on the finisher |
| Supernova, Gossamer, Null Field, Riftwalker | Supernova pushes in all directions, Gossamer lays frost traps, Null Field draws enemies in, Riftwalker teleports |

### New weapons and equipment

Press **P** in the **Firing range**. Choose a **Range target** and **Range weapon**, then use **Try equipment** to add a pickup. You can face a Grunt, Imp or Gimp here even with Grunts disabled in matches.

| Weapon | Left click | Right click |
| --- | --- | --- |
| Dead Mint | Shoot the coin to detonate it. The farther it travels, the bigger the blast, up to an 8 m radius. A blast that misses can still ricochet to a visible rival | Flip a coin up to 18 m along your sights. Anyone can shoot it for 2.75 seconds |
| Party Animal | Stick up to three balloons to a rival and lift them into the air | Pop your balloons for extra damage and slam the target down. Nearby enemies take splash damage |
| Riptide Trident | At full reach, pull the target closer and deal 27 bonus damage | Erupt a geyser to launch fighters and put out fire |
| Slip Pearl | Throw a damaging pearl | Blink to its position in flight if the path and destination are clear |
| Petal Fan | Flick the fan open, sweep a wide arc with the steel edge and snap it shut | Launch yourself and shove nearby rivals away. Hold to glide down |
| Return Star | Cut for 37 on the way out and 49 on the way back. Catch it to recover one throw | Recall the blade early |
| Cast Iron | Clobber an opponent with the frying pan | Guard to reflect 40% of incoming gun damage. A well-timed parry returns 150% |
| Hive Mind | Tag and slow a target with honey | Spend three rounds to fire five bees that steer towards a marked enemy |
| Rock Drill | Bore through cover with rapid thrusts | Rush forward with the auger spinning |
| High Noon | Alternate pistols | Fan up to six remaining rounds in one burst |
| Storm Rod | Place a delayed lightning strike. The ring closes as it charges | Call a fast, wider strike around yourself to push rivals away |
| Prism | Reflect a cyan beam off a wall. The pink return deals 1.9× damage | Split the light into five rays |
| Drop the Bass | Fire a sonic cone that shatters frost, smashes cover and reflects missiles | Blast nearby enemies away and launch yourself into the air |
| Cracklash Whip | Strike out to 8.2 m. The tip deals 38 extra damage from 5.4 m | Hook a rival or grapple to a wall within 14 m |
| Rapier | Lunge with a quick, narrow thrust | Parry at contact, then thrust within 620 ms for a 105-damage riposte |
| Shredder Axe | Chop with the guitar to bank up to three charges | Spend the charge on a ranged power chord |
| Riot Rings | Chain punches into a rising third hit | Repel nearby fighters and return incoming missiles to the shooter |
| Snapshot | Photograph an opponent to mark their position for four seconds | Rewind them to the cyan marker. Damage rises with the distance travelled |

- **Four Arms · General Kenobi** gives you four copies of your active weapon for nine seconds. Hold fire to cycle through four independent magazines at 4× the usual rate. Each starts with the ammo you had on pickup. Swap weapons to change the whole set. When the extra hands vanish, the original keeps its remaining ammo.
- **Magic Plug** pulls you back to its pickup spot if you fall into the void. Hold **C** and tap **Space** to spend it on a blast jump instead. Either use knocks nearby rivals away.
- **Socks** silence footsteps, extend slides and give you traction on ice, oil, jam, conveyor belts and the spin drum for 35 seconds.

Try these combinations with the rest of the arsenal.

- Reel someone in with a Leash hit, then knock them sideways with the Holy Mackerel. Cover breaks the cable.
- The Iron Comet flail hits hardest near full extension. The Rail Hammer projects a shockwave beyond its head. Time a guard with right click. Close simultaneous blade strikes can lock both fighters. Tap attack to win the lock before the other player reaches five taps. A tie pushes both apart.
- The Elephant Gun penetrates a line of targets. The Minigun spins up with right click. The Overload AR rewards landing a complete burst. Fusebow bolts explode after a delay.
- Redirect rockets or move fire with the Leaf Blower. Right click reverses its flow. The Microwave heats a target, then right click detonates the heat.
- **Abracadabra** has one charge. Click once to commit to a 1.5-second wind-up, then strike the first enemy in your sights. Guards, armour, shields and recall cannot save them. Solid cover stops the strike. The lightning bends with your aim for 1.2 seconds but stays pinned to the original impact, even on a miss. The wand crumbles and your reserve comes out automatically.
- Climb to the highest weapon pads in Afterburn, Sunken Choir, Sky Temple, Inferno and Hexspire. These summit pads deal only relics, stay empty when the match has none, and restock after 60 seconds like every Relic. A carried or dropped relic blocks another spawn of it.
- The Swap Scroll exchanges positions or blinks on right click. The Winter Staff shatters frozen targets. The Chaos Wand converts enemy missiles to friendly wisps.
- Grow and Shrink change speed and hitboxes for 12 seconds. Cloak hides your body for up to seven seconds, leaving glints at close range. Firing or taking damage ends it.
- Hold **R** to raise a 90-durability shield. It blocks from the front and prevents firing. It shows an **R** tile above the top-left of the weapon panel that says what the key does.

### Weapon combinations

- Freeze a rival with the Winter Staff, then switch to a gun or blade. The first qualifying hit breaks the ice for 24 bonus damage and knockback.
- Fire the Tesla Fork into the rising water in Sunken Choir. Its current reaches nearby enemies standing in the flood. Higher ground keeps you dry.
- Shoot a Drift Coil field with the Microwave. The burst pushes enemies away, breaks overlapping stasis and sends hostile missiles back with their remaining fuse.

### Relics

Relics are the rarest weapons. Any pad that allows the Relic tier can deal one, and the summit pads deal nothing else. The God Hammer only appears on pads under open sky. Take a relic with **E** like any weapon. It uses a weapon slot, and **Q** swaps it with your other weapon. Swapping away resets a hammer charge. A relic breaks when you spend its last use, and your other weapon comes out.

| Relic | Uses | How to play it |
| --- | --- | --- |
| God Hammer | 3 | Hold right-click under open sky. Look up as the bolt hits, then left-click to slam an 11 m shockwave into the ground. You can carry a charge indoors. Solid cover stops the blast. |
| Pocket Eclipse | 2 | Left-click to throw a miniature black hole. It pulls in enemies and bends rockets before it explodes. Right-click to detonate it early, even in flight. |
| Gorgon’s Eye | 1 | Face an enemy within 18 m and left-click. If they meet your gaze after the warning flash, they turn to stone for 2.8 seconds. Hit the statue to shatter it. Turn away, raise a shield or duck behind cover to escape a rival’s gaze. |

### New range controls

- **[** selects the Drift Coil. Fire to place a five-second, five-metre-radius zero-gravity field, or right-click to cast around yourself. It deals no damage. Switch weapons and shoot against the direction you want to travel.
- **]** selects the Ripsaw. Bank the disc off a wall or right-click for a triple fan.
- **Semicolon** selects Firewater. Throw a flask to leave a burning pool or right-click for a short toss.
- **J** equips a jetpack. Thrust ramps up, the engine sound follows it and an empty pack glides you down before it disappears on landing.

### Field weapons

Scroll through every weapon in the firing range or use these keys. For a moving missile to experiment with, press **G** to start the rocket return drill, then change weapons.

| Range key | Weapon | Primary | Secondary |
| --- | --- | --- | --- |
| Z | Hourglass | Suspend projectiles and their fuses for 3.6 seconds. Spells stop at its edge. Hitscan, the Tesla Fork and the Microwave pass through | Cast around yourself |
| N | Tesla Fork | Chain a bolt through overlapping fields | Emit a pulse around yourself |
| B | Anchorline | Reel an opponent in | Grapple to a surface |
| H | Siege Drum | Launch a heavy arcing shell | Airburst after a short fuse |
| Y | Pitch Pump | Lay a slick, then shoot it to ignite it | Pour at your feet |
| U | Jackbox | Place a spring that tosses players and low projectiles | Launch yourself |

Try catching a volley in an Hourglass, then shooting the field with the Tesla Fork to release the volley early. Lay a slick under a Drift Coil, then pull someone into the trap with Anchorline. Adjacent slicks can ignite each other.

Press **K** in the range to cycle Mirror, Cinder Boots, Dynamo and no extra gear. **Try equipment → Double jump** in the range pause menu grants the double jump pickup. Mirror reflects one projectile. Cinder Boots protect against fire and lava, and give a burst of speed in flames. Dynamo increases firing speed in the air. Mirror, Cinder Boots and Leash pickups expire after 40 seconds if unused. Gear comes from the same pads as weapons and rolls a rarity the same way, with at most three pickups per round, fewer on small maps, and none in the Classic preset. Open **Codex** from the main menu for a one-line summary of each item.

### Grunts and healing

Grunt hides, helmets, horns and eyes take their colours from each arena. The same palette carries through to fallen grunts and the claws you see when piloting one. A bright yellow windup warns of a swipe, a mint halo marks a possessed grunt and a white flash confirms a hit.

Turn **Grunts** on in the game options, separately from rival bots, and set how many in the Mutators panel. All three types have 25 HP and cannot land a killing blow. Killing one restores up to 20 HP and never scores a round.

- **Grunts** swipe for four damage. Watch for the yellow windup.
- **Imps** are less common. They hover above the fight and throw small fireballs for up to six damage. Dodge sideways, block or wear Cinder Boots.
- **Gimps** are rare. One unblocked swipe cuffs you for five seconds. You can still run, slide and jump while you wait for the cuffs to come off.

While eliminated, press **G** to take over an available creature or release it. Move with **WASD** and left-click to attack. As an Imp, use **Space** to rise and **C** to descend. With Grunts off, look for two health packs worth up to 25 HP. Each respawns after 30 seconds.

Walk over gear to equip it automatically. Armour absorbs up to 40 damage and shows as a steel vest that sheds plates as it drains and breaks off at zero, boots boost running speed, double jump wings give one extra jump each time you leave the ground for 60 seconds (tap Space again in midair; the HUD tile drains as time runs out and pulses in midair while the extra jump is ready), and jetpacks burn one tank of fuel, about 5 seconds of thrust, while holding Space in midair. The tank never refills. When the tank runs dry, the pack glides you gently to the ground and disappears when you land. Walking over another jetpack refills it. The bubble absorbs one enemy hit including simultaneous pellets. The recall charm returns you to the pickup spot with 25 HP once on lethal damage. Gear resets each round.

## Heavy weapons and melee

Aim with your feet planted to brace a heavy shot. Firing in midair pushes you back harder. Try jumping and firing the Double Barrel at the ground to reach a ledge. Striking an opponent briefly holds the blade at contact, then carries the cut through. A parry or wall stops the cut short. The Camera effects slider controls the impact contrast and streaks. Set it to zero to disable them.

## Controls

| Action | Input |
| --- | --- |
| Move and look | WASD and mouse |
| Jump, wall kick | Space. Jump alongside a wall while moving forward to wall-run, then jump again to kick off. Look up while wall running to climb, level to hold your line, or down to drop. A wall run lasts up to 2.8 seconds (3.3 after a slide) or until stamina runs out. |
| Mantle, climb, rebound | Jump at a ledge and keep holding forward to get up it. You don't need to hold Space, and the catch allows a glancing angle or an early or late jump. A lip up to about waist height is a quick vault. A higher lip, up to arm's reach (about 2 m above your feet, so ledges near 4 m from a standing jump), makes you grab it and haul yourself up. A climb costs 14% stamina, keeps going if you let go of the keys, and knockback or a stun makes you drop. Tap Space again near a rival in midair to kick off them. Steer with the movement keys. |
| Sprint, stamina | Hold Shift while moving forward for 80% extra ground speed (14.2 m/s, against a 7.9 m/s walk) for up to 4 seconds. Sprinting, wall running and evading share the stamina bar. Chevrons beside the bar show the drain rate: one for sprinting, two for wall running, three for climbing a wall or the chunk an evade takes. A slide costs 20% and a dash or backstep 24%, and you cannot evade without enough stamina. Stamina begins refilling after 0.55 seconds of rest and takes 3 seconds to refill from empty. If you run out, keep holding Shift to resume at the white mark (30%). |
| Slide | W + C, double-tap W or double-tap ↑. Steer with movement keys and jump to carry speed. |
| Side dash / backstep | A, D or S + C, or double-tap A, D, S or the matching arrow. Moves share a short hidden cooldown. |
| Attack | Left mouse or F |
| Aim down sights | Hold right mouse or X with the Magnum, Double Barrel, Hellfire, SMG, rifle or Longshot |
| Guard, pull or shove | Hold right mouse or X to guard with the Bellblade, Rail Hammer, Iron Comet or Holy Mackerel. Gravity Well pulls, gauntlets shove and the War Axe leaps. |
| Pick up | Walk through the first weapon. Press E close to subsequent weapons. |
| Swap | Q or scroll the wheel |
| Open or close the controls and options panels | Esc or P |
| Fast forward after elimination | Hold Space in a local bot match |
| Rematch | Enter on the final scoreboard |
| Scoreboard and ping | Hold Tab |
| FPS and movement speed | Backtick |
| Log a map snapshot | O during Practice |

To report a map issue, aim at the spot in Practice and press **O** (the letter). Open the browser’s developer console and copy the **Dead Ringer map snapshot** entry. It includes your position and movement, the first map collider in your line of sight, and up to six nearby colliders and six nearby map markers. Paste it with a short description of what happened and what you expected.

Gameplay hints start off and dismemberment starts on. Change either in Quick options. Settings persist locally. The blue wall meter and movement cooldown still work with hints disabled. Lethal hits to a head, arm or leg separate that part of the fallen fighter. Explosions and heavy blade finishes can also separate pieces. These effects never influence hit detection.

If the browser denies mouse capture, click inside the arena again or hold the arrow keys to look around.

**Leash** lasts 40 seconds after pickup. It attaches on your next damaging hit against a visible opponent within 22 metres. It reels them towards you for up to 3.6 seconds and tugs you slightly towards them. Get behind cover or move over 23 metres apart to break it.

## Movement and knockback

Double-tap the same direction to evade: a quick tap, then press again within 190 ms of letting go. Holding the first press, or pressing the opposite direction between taps, doesn't count, so stutter steps and strafe jiggles won't dash. To disable this shortcut, open **P → Quick options → Double-tap to slide / dash**. C works either way. Forward diagonals start a turning slide. Backward diagonals give a backstep. Dashes leave you standing and able to shoot. All four moves share a 720 ms cooldown. Tap slide up to 155 ms before landing to slide on contact. Steer while sliding, jump out of the slide, then run along a wall with forward held. You can kick off for 115 ms after leaving a wall run. A slide preserves a stronger existing shotgun or rocket launch. The backtick speed readout helps compare routes.

Lethal hits launch the victim based on their velocity and the weapon. A brief third-person view follows your fall before the scoreboard or spectating. Everyone receives the same starting impulse. Each browser simulates the limbs locally, so their motion cannot change hits, scores or movement.

## Firing range

Choose **Firing Range** from the menu. You start facing the target at head height. Aim and fire, wait for the sights to settle, then shoot again. Two Magnum headshots take down a full-health target. The target respawns after half a second. You can keep moving, aiming and firing throughout the drill.

- Press **1–5** or use the wheel to equip the Magnum, Double Barrel, Hellfire, Gravity Well or Bellblade in that order. Press **6** to go unarmed. Ammunition replenishes.
- Try **7** for a bouncing cluster bomb that splits into six bomblets, **8** for the Rift Tome’s seeking wisps, **9** for the War Axe or **0** for knives. Right-click to lob short, freeze nearby enemies, leap into a slam or throw three blades respectively.
- Use **minus** for the full-auto SMG, **equals** for the three-round assault rifle and **backslash** for the scoped sniper. The scroll wheel cycles all 52 slots, including empty hands.
- **T** cycles between a stationary target, a strafing target, a sword opponent who attacks at regular intervals and a movement drill. Press **T** three times from the initial position to start on the left gallery. Run forward and jump to ride the wall. **Backspace** restarts the current drill. **R** also resets it if you have no shield or spike traps.
- **G** starts the rocket return drill with the Gravity Well equipped. Face the incoming missile and right-click as it crosses the hall. Try sidestepping just after launch to hear it pass. Press **G** again to exit. In the stationary drill, use **R** to reposition a displaced target.
- **L** toggles the guard drill. Equip a sword, rapier, fish, hammer, pan or flail and the target mirrors your weapon. Cyan brackets mark the parry window and gold brackets indicate a held block.
- In the sword drill, face the target and raise your guard as the opponent starts to swing. Attack immediately after a successful parry for an 84-damage riposte. You have 620 ms to respond. You can keep holding guard while pressing attack. A cyan meter shows how much time remains.

## Combat

Against an unguarded opponent, head, torso, arm and leg hits deal different damage. Each shotgun pellet is traced independently.

| Hit location | Magnum | Double Barrel per pellet |
| --- | ---: | ---: |
| Head | 50 | 18 |
| Torso | 22 | 12 |
| Arm | 18 | 11 |
| Leg | 15 | 10 |

The silhouette beside each damage number highlights the head, torso, arms or legs. Grunts have their own animated hit zones. A white marker confirms damage. Gold indicates a headshot and red indicates an elimination. Shotgun damage is totalled per opponent. The last hit stays on screen for half a second before the round result appears.

In Quick options, toggle Bloom and Death camera separately. Death camera slows the local fall and cuts to a close-up of the attacker at the moment of elimination. Timers and multiplayer physics continue at full speed. Taking over a grunt exits the camera immediately.

Aiming tightens shotgun spread. Recoil moves your point of aim. A short input buffer lets you queue your next shot or swing as the weapon recovers. The Camera effects setting adjusts visual motion independently of weapon recoil.

## The Foundry

Start by moving forward for the Magnum. The Bellblade and double barrel are on the ground near the outer walls. Look for the Gravity Well on the high galleries and the Hellfire rocket launcher near the centre. Shots into the bell send fighters flying. The bell takes five seconds to recover.

- **Empty hands** deal 29 damage per punch or 15 per shove.
- **War Axe** chains 76, 66 and 100 damage. The leap deals 100 on direct contact.
- **Claymores** come in packs of four. Left click plants one on the floor where you aim, up to 4.5 metres away, one per click. Aim at a wall and it drops to the floor at its foot. It faces the way you were looking. It arms after 0.8 seconds, then anyone who comes within 2.2 metres in front of it, up to 60 degrees either side of its face, trips it, including you, your teammates and grunts. You can walk up behind or beside it safely. It beeps and blows 0.3 seconds later for up to 75 damage across 4.6 metres. Armed claymores blink red and show two red tripwire beams along the edges of the trip zone. You take half damage from your own. Each player keeps up to eight down. Find them on Last Train, Switchback and Hollow House.
- **Remote TNT** carries two bundles of dynamite with a timer board on top. Left click sticks one to the wall, floor or ceiling you aim at within 3.2 metres, or drops it at your feet. Your hand then holds the detonator. Left click again, from anywhere, to blow it for up to 140 damage across 7.5 metres. It breaks cover and hurts teammates, and you take half. The charge goes dead if you die or lose the detonator. Find it on Crownfall, The Press and Gold Rush.
- A blast sets off any other claymore or TNT caught in it.
- **Spikes** are a gadget in packs of three. Left click plants a spike trap on the floor where you aim, up to 4.5 metres away, one per click. It arms after 0.55 seconds, and the next rival to step on it takes 45 damage and is thrown up. Jump over one to clear it.
- **Ninja Stars** come in packs of 18. Hold left click to throw five per second with no wind-up. Each flies straight for 36 metres and deals 24 body damage. Find them on Petal Shrine, Knife Edge and Night Market, or select them in the firing range.
- **Throwing Knives** carry six blades, travel at 58 metres per second and deal 65 damage to the body. Hold left click to wind up for 1 second. When the blade is fully drawn it glints with a ringing *shing*, and it throws when you let go. Letting go early drops the throw without spending a blade. You walk at 40% speed and cannot sprint while wound. Hold right click the same way to throw a fan of three.
- **Magnum** fires rapidly with 18 rounds. Hold the trigger to keep firing.
- **Double Barrel** fires a spread of pellets. Aim down and fire as you jump for extra height.
- **Bellblade** chains two cuts and a heavy cleave for 53, 56 and 92 damage. Walls stop a cut and blades can clash. A held frontal guard reduces bullet damage and blocks light strikes. A heavy finisher breaks a held guard for 20 damage. Raise your guard within 220 ms of contact to parry melee attacks or return a rocket. The window for reflecting bullets is 200 ms.
- **Gravity Well** pushes harder up close. Knock fighters into a wall for up to 48 additional damage. Right-click pulls them into melee range or grapples toward a surface within 15 metres. An incoming rocket takes priority. Left-click redirects it along your aim and right-click sends it toward its shooter. A return travels in a straight line, so the shooter can still dodge.
- **Hellfire** launches rockets at 32 metres per second. Direct hits are lethal. Splash damage falls off over 4.8 metres, with a weaker shove out to 6.5 metres. Cover stops both. Shoot at your feet for a rocket jump or behind you for a forward boost. Your own splash damage is reduced to 36%.

Your second pickup stores the previous weapon as backup. With both slots occupied, you trade the current weapon for a floor pickup. Finite weapons are discarded when exhausted. Ammunition lasts for one round.

## Soundtrack

The thirteen additional arenas reuse existing cues. Tilt City plays Neon Canopy, Pressure Dome plays High Water, Petal Shrine plays Witchfire, Sunny Side Up plays Sugar Rush, Gold Rush plays Solar Seal and Thunderhead plays Phase Shift. Etcher’s Staircase plays Phase Shift, Sugar Badlands plays Dry Gulch, Powder Keg plays Thin Ice, Bird’s Nest plays Bog Runner, Knife Edge plays Updraft, Spin Cycle plays Escape Velocity and Pharaoh’s Crypt shares the Tomb of the Sun track. The mini maps do the same. Rat Run plays Neon Canopy, Boiler Room plays Pressure Vessel, Stack Yard plays Hot Type, Sky Garden plays Updraft and Orbit Lab plays Ringside.

The main menu theme starts after a click or keypress. Press **P** during play to adjust Music and Master volume. Set Music to zero to keep effects only. During a match the cue follows the arena and dips at round end. The firing range stays quiet. The menu theme was generated with Sound. The 20 arena tracks were created with Suno for this personal, noncommercial playtest. Some tracks were generated on the free plan. Replace or clear them before commercial use. See [Suno’s licensing guidance](https://help.suno.com/en/articles/2425729).

| Arena | Suno cue | Sound |
| --- | --- | --- |
| Bell Foundry | [Brass Knuckles](https://suno.com/song/79d3e3c4-c5a9-4041-a8e7-bfedf008be3a) | Brass and rock |
| Last Train | [Signal Lost](https://suno.com/song/133bb8d2-454d-4959-b5af-4cde2eb84a6e) | Piano and drum and bass |
| Crownfall | [Siege Engine](https://suno.com/song/641b62a5-3e74-47c4-bb45-fd843ca495db) | Hurdy-gurdy and Celtic percussion |
| Afterburn | [Pressure Vessel](https://suno.com/song/76137ca2-81c6-4765-bfb5-a4c3b3c2e972) | Industrial breakbeat |
| Frostline | [Thin Ice](https://suno.com/song/c606ab7a-e974-412c-ae13-a43e7372a7a9) | Icy microfunk drum and bass |
| Night Market | [Neon Canopy](https://suno.com/song/a4d763c5-4857-41d9-9bf5-02a219d5f229) | Neon city electro funk |
| Sunken Choir | [High Water](https://suno.com/song/ae6e0366-d131-4ae0-8849-904489920603) | Flooded gothic cathedral |
| Switchback | [Dry Gulch](https://suno.com/song/06af1567-e598-4c91-8676-b0af5fc0e98d) | Dusty desert surf rock chase |
| Parallax | [Phase Shift](https://suno.com/song/8b57cbd5-e4f9-4980-9c9b-ded030e6a4d2) | Elastic psychedelic techno |
| Sky Temple | [Updraft](https://suno.com/song/7cdfc572-aeac-4e34-9aed-a91a0f0fafd1) | Sunlit high altitude jungle breaks |
| Tomb of the Sun | [Solar Seal](https://suno.com/song/04202aed-5ddc-46bc-9d7a-d429c94bf853) | Claustrophobic desert trap |
| Hollow House | [Looking Glass](https://suno.com/song/fc9e8131-b30e-4952-ba94-bcf646dd231b) | Haunted ballroom electro swing |
| Starliner | [Escape Velocity](https://suno.com/song/f017c247-36ce-47d6-be54-f5542c6be90e) | Propulsive space disco synthwave |
| Open Wide | [Sugar Rush](https://suno.com/song/e81d1b8f-9d8d-4e1e-832d-879ca50ba873) | Cheeky arcade ska punk |
| Cold Storage | [Zero Degrees](https://suno.com/song/0c4a0a71-3de4-4ff0-8e4e-931210c4d328) | Industrial warehouse breakbeat |
| Inferno | [Basalt](https://suno.com/song/e59d46e1-ed77-40e7-aa91-11ef7ec799a9) | Volcanic sludge metal with double kick |
| The Pit | [Ringside](https://suno.com/song/45fa6470-4aaa-42a2-add3-3bebc0d34146) | Arena brawl big beat |
| Hexspire | [Witchfire](https://suno.com/song/1ccf9083-b9db-47fc-81a5-7cc9a0815559) | Arcane castle folk metal |
| Mirewood | [Bog Runner](https://suno.com/song/b381d01e-c9f5-456e-84ee-d1266cab3c83) | Murky swamp blues breakbeat |
| The Press | [Hot Type](https://suno.com/song/4bf6311e-791c-45ee-be08-96c2999317e2) | Mechanical printing press rhythm |

## Development

Use Node 22 or newer. Run `npm ci --ignore-scripts` to include WebSocket tests. The standalone build works without dependencies. The build concatenates the source modules into a single HTML file. Run these commands from the project root.

```sh
node build.cjs
node --test tests/*.cjs
node tests/bots.cjs 50 0
node tests/bots.cjs 50 1
node tests/bots.cjs 50 2
```

Each bot run exercises duels, three-player and four-player matches. Arguments select rounds per player count and difficulty. The browser and server share the same fixed 60 Hz simulation. The renderer uses WebGL 2, generated geometry, a directional shadow map and Web Audio effects.

## Hosting the game

The standalone HTML plays locally. Online rooms need the Node server. Use Node 22 or newer. Run `npm ci --ignore-scripts` to enable WebSockets. Run `node build.cjs --hosted` to fetch music on demand, then `node server.cjs`. Open [multiplayer](http://127.0.0.1:8080/?online) in two windows. For a LAN, set HOST to your LAN address and use that address in both windows.

The Sydney deployment template in `.do/app.yaml` targets DigitalOcean App Platform with one 512 MB service, automatic deploys from the production branch and a health check at `/healthz`. Substitute your public repository path for `OWNER/REPOSITORY`. Deploy between matches and keep the service at one instance.

GitHub Actions runs tests and builds both clients on pull requests and pushes to main. On main, it waits up to 30 minutes for an empty Sydney server, skips superseded commits, and fast-forwards `production`. App Platform watches that branch. Avoid pushing directly to it, which skips the checks. A player joining during the build could still be disconnected. The workflow checks the live commit and health after promotion. If the server stays busy, run **Test and deploy** again from main in Actions. If a build fails after promotion, check DigitalOcean activity and retry the deployment there.

For Fly.io, set `FLY_APP` to a unique app name and `FLY_ORG` to your organisation slug in your local environment. Run `bash Launch-Fly.command` on macOS from the project directory. It installs the official Fly CLI if needed and deploys one shared CPU Machine in Singapore with HTTPS and idle stop. It verifies the service and opens a fresh invite. Running Machines and traffic can incur charges. Stop the Machine from the dashboard when finished or close every game tab and allow autostop to work.

Rooms are stored in memory on one Machine. Keep the instance count at one, including on dashboard deployments. A restart or deployment ends active matches. No database or persistent disk is required. For a manually deployed server, run `node verify-live.cjs https://YOUR-APP.fly.dev` to check that two clients can join, start and observe the same jump. A failed check means the public invite is unverified.

The game uses a 60 Hz authoritative simulation, 20 Hz live snapshots and a single WebSocket per player. If the upgrade fails, the browser falls back to server-sent events and credential-free input requests. Check `/healthz` for the connected player count before deployment. Movement is predicted locally. The client replays unacknowledged movement, smooths small corrections and adjusts the remote movement buffer from 50 to 100 ms as packet timing changes. It can extrapolate up to 33 ms through a late update. For hitscan shots the server checks the on-screen target pose up to 15 ticks (250 ms) back. Snapshots use per-message deflate. Other fighters arrive rounded to 0.1 mm without the owner's physics bookkeeping, about 10 KB/s per player. A congested link skips stale snapshots rather than queueing them and drops after 8 seconds. Lobby, results and draft screens prefetch the next arena's music and geometry. When the frame rate stays well below the display rate, the 3D scene renders at a lower resolution, down to 60%, while the HUD stays sharp. Projectiles, melee, parries and damage stay on the current tick. There are no player accounts or persistent rankings. The deployment serves the compiled client and gameplay routes only.
