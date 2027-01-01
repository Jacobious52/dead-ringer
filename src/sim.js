// Fixed-step, engine-independent arena simulation shared by the browser and server.
// The only external dependency is Arena. State and commands are plain JSON values.
const Sim = (() => {
  const R=.36, H=1.8, STEP=.47, RAMP_PITCH=1, SPEED=7.9, EPS=.00001, TICK=1/60;
  // One stamina reserve feeds every move. `drain` is seconds to empty a full bar
  // per tier, matching the HUD chevrons: 1 sprint, 2 wall run, 3 wall climb.
  // Evasions take a fixed chunk up front. `wall` caps one wall run (chained).
  // Walking is a touch slow so sprinting is a real burst: 80% faster, but a
  // full bar lasts four seconds of it.
  const sprint={base:SPEED,boost:1.8,duration:4,delay:.55,refill:3,resume:.3,
    drain:[0,4,3.4,1.6],cost:{slide:.2,dash:.24},wall:[2.8,3.3]};
  const stats = {
    coin:    { ammo:20, cd:.32, range:64, damage:33, alt:true, zones:{head:1.8,body:1,arm:.88,leg:.8} },
    balloon: { ammo:16, cd:.35, range:34, damage:21, alt:true },
    trident: { blade:true, special:true, ammo:-1, cd:.54, range:4.9, damage:49, alt:true },
    pearl:   { ammo:10, cd:.64, range:56, damage:56, speed:23, alt:true },
    fan:     { blade:true, special:true, ammo:-1, cd:.31, range:3.35, damage:35, alt:true },
    star:    { ammo:12, cd:.67, range:32, damage:37, speed:33, alt:true },
    pan:     { blade:true, ammo:-1, cd:.46, range:2.96, damage:52 },
    hive:    { ammo:24, cd:.36, range:33, damage:23, speed:23, alt:true },
    drill:   { blade:true, special:true, ammo:-1, cd:.175, range:2.72, damage:19, alt:true },
    duo:     { ammo:24, cd:.18, range:55, damage:23, alt:true, zones:{head:1.68,body:1,arm:.9,leg:.8} },
    rod:     { ammo:12, cd:.73, range:41, damage:74, alt:true },
    prism:   { ammo:18, cd:.46, range:62, damage:35, alt:true, zones:{head:1.47,body:1,arm:.88,leg:.8} },
    bass:    { ammo:12, cd:.78, range:16, damage:47 },
    whip:    { blade:true, special:true, ammo:-1, cd:.51, range:8.2, damage:36 },
    rapier:  { blade:true, ammo:-1, cd:.32, range:3.95, damage:39 },
    guitar:  { blade:true, special:true, ammo:-1, cd:.58, range:3.6, damage:58 },
    rings:   { blade:true, special:true, ammo:-1, cd:.235, range:2.65, damage:26 },
    camera:  { ammo:12, cd:.54, range:38, damage:29 },
    flail:   { blade:true, ammo:-1, cd:.55, range:4.7, damage:51 },
    fish:    { blade:true, ammo:-1, cd:.31, range:2.95, damage:38 },
    hammer:  { blade:true, ammo:-1, cd:.82, range:3.7, damage:84 },
    elephant:{ ammo:6, cd:1.43, range:96, damage:94, ads:true, zones:{head:1.8,body:1,arm:.83,leg:.78} },
    crossbow:{ ammo:8, cd:.84, range:78, damage:49, speed:51, ads:true, zones:{head:2.1,body:1,arm:.89,leg:.8} },
    minigun: { ammo:144, cd:3/60, range:63, damage:9, zones:{head:1.58,body:1,arm:.8,leg:.75} },
    blower:  { ammo:90, cd:.083, range:13, damage:6 },
    microwave:{ ammo:54, cd:.12, range:18, damage:7 },
    scroll:  { ammo:6, cd:1.04, range:29, damage:36 },
    bloom:   { ammo:1, cd:3.3, windup:1.5, stream:1.2, range:70, damage:100 },
    // The other relics. Their ammo is their uses, and wield() runs them.
    godhammer:{ ammo:3, cd:.68, range:11, damage:195 },
    eclipse: { ammo:2, cd:.61, range:24, damage:100 },
    gorgon:  { ammo:1, cd:.6, range:18, damage:0 },
    wand:    { ammo:18, cd:.43, range:33, damage:32 },
    staff:   { ammo:14, cd:.65, range:41, damage:36 },
    fists:   { ammo:-1, cd:.42, range:2.15, damage:29 },
    pistol:  { ammo:18, cd:.28, range:70, damage:22, ads:true, zones:{head:2.25,body:1,arm:.8,leg:.7} },
    shotgun: { ammo:10, cd:.79, range:28, damage:12, ads:true, zones:{head:1.5,body:1,arm:.88,leg:.8},
               pellets:10,spread:.14,tightSpread:.076 },
    rocket:  { ammo:6, cd:.98, range:70, damage:90, direct:120, speed:32, ads:true },
    sword:   { blade:true, ammo:-1, cd:.43, range:3.5, damage:53 },
    gravity: { ammo:-1, cd:.76, range:15, damage:29 },
    smg:     { ammo:48, cd:4/60, range:54, damage:10, ads:true, zones:{head:1.7,body:1,arm:.82,leg:.75} },
    rifle:   { ammo:30, cd:.32, range:100, damage:20, ads:true, zones:{head:1.8,body:1,arm:.85,leg:.72} },
    sniper:  { ammo:5, cd:1.23, range:130, damage:80, ads:true, zones:{head:2.1,body:1,arm:.75,leg:.68} },
    bomb:    { ammo:5, cd:.89, range:28, damage:72, speed:21 },
    // Placed charges. A claymore trips on anyone who walks close in front of
    // it, within `arc` radians either side of its face, teammates included.
    // Remote TNT waits for its owner to press fire again.
    spikes:  { ammo:3, cd:.55, range:4.5, reach:4.5, damage:45, arm:.55, life:26 },
    claymore:{ ammo:4, cd:.55, range:2.2, arc:1.05, reach:4.5, damage:75, blast:4.6, arm:.8, fuse:.3 },
    tnt:     { ammo:2, cd:.45, range:3.2, damage:140, blast:7.5 },
    shuriken:{ ammo:18, cd:.2, range:36, damage:24, speed:66, zones:{head:1.8,body:1,arm:.85,leg:.75} },
    // A knife winds up before release and slows the thrower while wound.
    knife:   { ammo:6, cd:.3, windup:.3, windSpeed:.4, range:48, damage:65, speed:58, zones:{head:2.2,body:1,arm:.84,leg:.7} },
    tome:    { ammo:18, cd:.71, range:35, damage:16, speed:20 },
    axe:     { blade:true, special:true, ammo:-1, cd:.67, range:3.85, damage:76 },
    orbit:   { ammo:3, cd:1.25, range:14, damage:0 },
    disc:    { ammo:12, cd:.46, range:65, damage:39, speed:34 },
    chrono:  { ammo:3, cd:1.2, range:18, damage:0 },
    storm:   { ammo:18, cd:.34, range:27, damage:22 },
    tow:     { ammo:8, cd:.83, range:27, damage:34 },
    mortar:  { ammo:5, cd:1.12, range:52, damage:95, speed:26 },
    tar:     { ammo:5, cd:.77, range:19, damage:0 },
    spring:  { ammo:5, cd:.69, range:17, damage:0 },
    flask:   { ammo:4, cd:1.04, range:22, damage:10, speed:19 }
  };
  // The catalog: every weapon and gear pickup, defined once. Pads, the
  // Arsenal picker, the Codex, the HUD, models and presets all read it.
  //   kind     its picker and Codex section (weaponKinds, gearKinds)
  //   name     what players see, and tone its colour
  //   rarity   a tier in `rarities`, and themes its flavours and roles
  //   rig      another weapon whose model, handling, sounds and firing
  //            routine it uses, with an `effect` added to what it fires.
  //            It starts from its rig's numbers in `stats`.
  //   pose     how its photo stands: 'face' rolls a flat blade or disc to
  //            show its face, 'upright' stands it tip up, and 'turned'
  //            spins it end for end. A rigged weapon takes its rig's pose.
  //   spin     swings the photo a further angle round, in radians
  //   hint     the HUD line under the ammo, or the toast on a gear pickup
  //   attack, special   the Codex lines for left and right click
  //   moves    the Codex [key, what it does] rows for relics and gear
  //   glyph    a gear item's HUD status icon, and desc its Codex line
  // `stats` holds the numbers each weapon fights with.
  const catalog={
    // Relics
    godhammer:{kind:'relic',name:'God Hammer',tone:'#7df5ff',rarity:'relic',themes:'storm ancient close',hint:'Slam a shockwave   [RMB] call lightning under open sky',moves:[['LMB','Slam for an 11 m shockwave.'],['RMB','Hold under open sky to call lightning.']]},
    eclipse:{kind:'relic',name:'Pocket Eclipse',tone:'#dc91ff',rarity:'relic',themes:'space arcane explosive',hint:'Throw a collapsing star   [RMB] detonate early',moves:[['LMB','Throw to drag in enemies and bend rockets.'],['RMB','Detonate early.']]},
    gorgon:{kind:'relic',name:'Gorgon\'s Eye',tone:'#9bff78',rarity:'relic',themes:'ancient control',hint:'Petrify rivals who meet your gaze',moves:[['LMB','Petrify foes who meet your gaze. Hit them within 2.8 seconds to shatter them.']]},
    bloom:{kind:'relic',name:'Abracadabra',tone:'#39ff78',rarity:'relic',themes:'arcane',hint:'One cast   /   Bypasses guards',attack:'One charge. After a wind-up, a strike no guard, armour or shield can stop.'},
    // Melee
    trident:{kind:'melee',name:'Riptide Trident',tone:'#39ecff',rarity:'rare',themes:'sea close',pose:'face',hint:'Skewer at reach   [RMB] erupt a geyser',attack:'Skewer at full reach to drag a rival in.',special:'Erupt a geyser.'},
    fan:{kind:'melee',name:'Petal Fan',tone:'#ff71a4',rarity:'rare',themes:'eastern nature close mobility',pose:'face',hint:'Wide sweeps   [RMB] gust and glide',attack:'Flick it open for a wide steel sweep.',special:'Gust upward, then hold to glide down.'},
    pan:{kind:'melee',name:'Cast Iron',tone:'#ffbf2b',rarity:'uncommon',themes:'whimsy close',pose:'face',hint:'Clobber   [RMB] parry gunfire back',attack:'Clobber anyone close.',special:'Guard to bounce gunfire back. Time a parry to return more.'},
    drill:{kind:'melee',name:'Rock Drill',tone:'#ff672e',rarity:'rare',themes:'industrial close mobility',pose:'face',hint:'Bore through cover   [RMB] rush',attack:'Rapid thrusts that bore through cover.',special:'Rush forward, auger spinning.'},
    whip:{kind:'melee',name:'Cracklash Whip',tone:'#ffb543',rarity:'uncommon',themes:'western close control',hint:'Crack at full reach   [RMB] hook rival or wall',attack:'Cracks hardest at the tip of its long reach.',special:'Hook a rival or a wall.'},
    rapier:{kind:'melee',name:'Rapier',tone:'#98f6ff',rarity:'uncommon',themes:'ancient blade close',pose:'face',hint:'Thrust   [RMB] parry for a lethal lunge',attack:'Quick, narrow lunges.',special:'Parry on contact, then thrust for a lethal riposte.'},
    guitar:{kind:'melee',name:'Shredder Axe',tone:'#ff4779',rarity:'rare',themes:'whimsy close',pose:'face',hint:'Chop to charge   [RMB] power chord',attack:'Chop to bank charge.',special:'Play a ranged power chord.'},
    rings:{kind:'melee',name:'Riot Rings',tone:'#50ffd2',rarity:'uncommon',themes:'whimsy close',hint:'Punch combo   [RMB] reflect missiles',attack:'A punch combo with a rising finisher.',special:'Repel fighters and return missiles.'},
    flail:{kind:'melee',name:'Iron Comet',tone:'#ffa844',rarity:'uncommon',themes:'ancient close',hint:'Sweet spot at reach   [RMB] guard',attack:'A spiked ball on a chain that hits hardest at full reach.',special:'Guard.'},
    fish:{kind:'melee',name:'Holy Mackerel',tone:'#ff8592',rarity:'common',themes:'sea whimsy close',hint:'Slap to launch   [RMB] guard',attack:'Slap rivals off their feet and send them flying.',special:'Guard.'},
    hammer:{kind:'melee',name:'Rail Hammer',tone:'#55ddff',rarity:'rare',themes:'industrial ancient easy close',hint:'Rail shockwave   [RMB] guard',attack:'Slow, crushing swings that throw a shockwave past the head.',special:'Guard.'},
    sword:{kind:'melee',name:'Bellblade',tone:'#99ffbb',rarity:'common',themes:'ancient eastern easy blade close',pose:'face',hint:'[RMB] guard',attack:'A three-cut combo.',special:'Guard. Block as a swing lands to parry, then strike back.'},
    axe:{kind:'melee',name:'War Axe',tone:'#ff384d',rarity:'uncommon',themes:'ancient nature easy blade close',pose:'face',hint:'Hold for combo   [RMB] leap',attack:'Hold to chain a sweep, backhand and overhead chop.',special:'Leap into a slam.'},
    phasedagger:{kind:'melee',name:'Phase Dagger',tone:'#59fafa',rarity:'uncommon',themes:'arcane blade close mobility',rig:'sword',effect:'blink',hint:'Quick stabs that lunge forward',attack:'Quick, short stabs that each lunge forward.',special:'Guard. Block as a swing lands to parry, then strike back.'},
    souleater:{kind:'melee',name:'Soul Eater',tone:'#ff5377',rarity:'uncommon',themes:'arcane blade close',rig:'sword',effect:'blood',hint:'Drain life, harder at low health',attack:'Drains life, harder the lower your health.',special:'Guard. Block as a swing lands to parry, then strike back.'},
    quakemaul:{kind:'melee',name:'Quake Maul',tone:'#ffc64a',rarity:'uncommon',themes:'ancient blade close control',rig:'sword',effect:'quake',hint:'Ground waves   /   third swing erupts',attack:'Sends waves along the ground. The third swing erupts.',special:'Guard. Block as a swing lands to parry, then strike back.'},
    // Guns
    pistol:{kind:'gun',name:'Magnum',tone:'#ffd570',rarity:'common',themes:'western industrial easy',hint:'[RMB] aim',attack:'A heavy revolver that rewards headshots.',special:'Aim down the sights.'},
    arcdriver:{kind:'gun',name:'Arc Driver',tone:'#71ecff',rarity:'uncommon',themes:'storm industrial',rig:'pistol',effect:'arc',hint:'Each shot arcs to a nearby enemy',attack:'Each shot arcs lightning on to a nearby enemy.',special:'Aim down the sights.'},
    trickshot:{kind:'gun',name:'Trickshot',tone:'#fff79c',rarity:'uncommon',themes:'western whimsy',rig:'pistol',effect:'bank',hint:'Shots bounce off walls',attack:'Shots ricochet off walls and hit harder after the bounce.',special:'Aim down the sights.'},
    dracula:{kind:'gun',name:'Dracula',tone:'#fc477e',rarity:'uncommon',themes:'arcane control',rig:'pistol',effect:'leech',hint:'Drain life   /   reel in the wounded',attack:'Hits drain life and reel the wounded in.',special:'Aim down the sights.'},
    tripletap:{kind:'gun',name:'Triple Tap',tone:'#ffa75f',rarity:'uncommon',themes:'western rapid',rig:'pistol',effect:'fan',hint:'Three-shot fan   [RMB] focus it',attack:'Fires three shots in a fan.',special:'Aim to focus them.'},
    rime:{kind:'gun',name:'Rime Lance',tone:'#6cffff',rarity:'rare',themes:'ice sniper',rig:'pistol',effect:'rime',hint:'Pierce and freeze up to three',attack:'Freeze up to three in a line. A teammate who shatters your ice heals both of you.',special:'Aim down the sights.'},
    duo:{kind:'gun',name:'High Noon',tone:'#62dfff',rarity:'uncommon',themes:'western easy rapid',hint:'Alternate pistols   [RMB] six-shot fan',attack:'Twin pistols that take turns.',special:'Fan every round at once.'},
    shotgun:{kind:'gun',name:'Double Barrel',tone:'#ff8b40',rarity:'common',themes:'western industrial easy close',hint:'[RMB] aim',attack:'A wide spread of pellets. Fire at the floor in midair to blast yourself up.',special:'Aim to tighten the spread.'},
    coldfront:{kind:'gun',name:'Cold Front',tone:'#91ddff',rarity:'uncommon',themes:'ice close control',rig:'shotgun',effect:'frost',hint:'Freeze   /   switch weapons to shatter',attack:'Freezes what it hits. Switch weapons to shatter the ice.',special:'Aim to tighten the spread.'},
    piledriver:{kind:'gun',name:'Pile Driver',tone:'#ffde65',rarity:'uncommon',themes:'industrial close control',rig:'shotgun',effect:'slug',hint:'Slug pins a rival to the wall',attack:'A single slug that pins a rival to the wall.',special:'Aim down the sights.'},
    dragonfire:{kind:'gun',name:'Dragonfire',tone:'#ff652c',rarity:'uncommon',themes:'fire close',rig:'shotgun',effect:'dragon',hint:'Ignite targets and the floor',attack:'Sets targets and the floor alight.',special:'Aim to tighten the spread.'},
    cyclone:{kind:'gun',name:'Cyclone',tone:'#a5ffaa',rarity:'uncommon',themes:'storm close control',rig:'shotgun',effect:'cyclone',hint:'Each blast leaves a vortex at your feet',attack:'Each blast leaves a vortex at your feet that drags rivals in.',special:'Aim to tighten the spread.'},
    knell:{kind:'gun',name:'Knell Cannon',tone:'#ffb341',rarity:'rare',themes:'industrial explosive close',rig:'shotgun',effect:'knell',hint:'Blast a crowd   /   shatter ice',attack:'One sonic slug. Hit a target to blast nearby bodies. Shatter ice for extra damage.',special:'Aim down the sights.'},
    smg:{kind:'gun',name:'Viper SMG',tone:'#eeff57',rarity:'common',themes:'industrial easy rapid',hint:'Full auto / tap for accuracy',attack:'Full auto up close. Tap the trigger to keep it accurate.',special:'Aim down the sights.'},
    rifle:{kind:'gun',name:'Overload AR',tone:'#36cfff',rarity:'common',themes:'industrial easy sniper',hint:'Land a full burst to overload',attack:'Three-round bursts. Land the whole burst to overload the target.',special:'Aim down the sights.'},
    sniper:{kind:'gun',name:'Longshot',tone:'#ff669a',rarity:'rare',themes:'industrial easy sniper',hint:'Bolt action   [RMB] scope',attack:'A bolt action. Huge hits, slow to cycle.',special:'Scope in.'},
    elephant:{kind:'gun',name:'Elephant Gun',tone:'#ffc25d',rarity:'legendary',themes:'western sniper',hint:'Pierce ranks   [RMB] brace',attack:'One punishing round that pierces a whole line of targets.',special:'Brace.'},
    minigun:{kind:'gun',name:'Minigun',tone:'#f8ba46',rarity:'epic',themes:'industrial easy rapid',hint:'Hold to spin   [RMB] pre-spin',attack:'Hold to spin up and shred.',special:'Spin the barrels early.'},
    rocket:{kind:'gun',name:'Hellfire',tone:'#ff3c29',rarity:'uncommon',themes:'industrial space easy explosive',hint:'[RMB] aim',attack:'Rockets that splash on impact. A direct hit hurts most.',special:'Aim down the sights.'},
    locust:{kind:'gun',name:'Locust',tone:'#ffca4e',rarity:'rare',themes:'nature explosive rapid',rig:'rocket',effect:'swarm',hint:'Three mini rockets',attack:'Splits into three mini rockets.',special:'Aim down the sights.'},
    bloodhound:{kind:'gun',name:'Bloodhound',tone:'#ff5680',rarity:'rare',themes:'industrial explosive',rig:'rocket',effect:'seeker',hint:'Slow rocket that homes in',attack:'A slow rocket that homes in hard.',special:'Aim down the sights.'},
    limpet:{kind:'gun',name:'Limpet',tone:'#ffaa3c',rarity:'rare',themes:'industrial explosive control',rig:'rocket',effect:'mine',hint:'Plant proximity mines',attack:'Plants proximity mines.',special:'Aim down the sights.'},
    blackhole:{kind:'gun',name:'Black Hole',tone:'#bd93ff',rarity:'rare',themes:'space explosive control',rig:'rocket',effect:'vortex',hint:'Leaves a black hole that traps',attack:'Leaves a black hole that traps survivors.',special:'Aim down the sights.'},
    mortar:{kind:'gun',name:'Siege Drum',tone:'#ff7526',rarity:'epic',themes:'industrial explosive',hint:'Siege shell   [RMB] airburst',attack:'Lobs a heavy arcing shell.',special:'Airburst it after a short fuse.'},
    crossbow:{kind:'gun',name:'Fusebow',tone:'#ff6753',rarity:'rare',themes:'ancient sniper',hint:'Fuse bolts   [RMB] aim',attack:'Bolts stick to whatever they hit, then explode.',special:'Aim down the sights.'},
    coin:{kind:'gun',name:'Dead Mint',tone:'#ffdf57',rarity:'rare',themes:'western sniper',hint:'[RMB] toss coin   [LMB] shoot for a blast',attack:'Shoot a tossed coin to explode it. The farther it flew, the bigger the blast.',special:'Toss a coin up to 18 m.'},
    // Tech
    microwave:{kind:'tech',name:'Microwave',tone:'#a1ff4e',rarity:'rare',themes:'whimsy space rapid control',hint:'Pop zero G   [RMB] detonate heat',attack:'Cooks a target with heat.',special:'Detonate the heat.'},
    prism:{kind:'tech',name:'Prism',tone:'#a9faff',rarity:'rare',themes:'arcane space sniper',hint:'Bank a beam   [RMB] split into a fan',attack:'A beam that banks off walls and hits harder on the way back.',special:'Split it five ways.'},
    bass:{kind:'tech',name:'Drop the Bass',tone:'#ef5aff',rarity:'rare',themes:'whimsy close control',hint:'Sonic blast   [RMB] bass jump + shockwave',attack:'A sonic cone that shatters frost, smashes cover and reflects missiles.',special:'Bass jump.'},
    storm:{kind:'tech',name:'Tesla Fork',tone:'#ffea4e',rarity:'rare',themes:'storm control',hint:'Chain via water + fields   [RMB] pulse',attack:'Lightning that chains through water and fields.',special:'Pulse around you.'},
    gravity:{kind:'tech',name:'Gravity Well',tone:'#58eaff',rarity:'uncommon',themes:'space control',hint:'[RMB] pull / return',attack:'Blast rivals away and slam them into walls.',special:'Pull them in.'},
    supernova:{kind:'tech',name:'Supernova',tone:'#ffb667',rarity:'rare',themes:'space explosive control',rig:'gravity',effect:'nova',hint:'Radial blast that clears fields',attack:'A blast in every direction that clears fields.',special:'Pull them in.'},
    gossamer:{kind:'tech',name:'Gossamer',tone:'#99ddff',rarity:'rare',themes:'ice nature control',rig:'gravity',effect:'web',hint:'Every push lays a frost trap',attack:'Every push lays a frost trap.',special:'Pull them in.'},
    nullfield:{kind:'tech',name:'Null Field',tone:'#bb84ff',rarity:'rare',themes:'space control',rig:'gravity',effect:'void',hint:'Every push leaves a vacuum',attack:'Every push leaves a vacuum that draws enemies in.',special:'Pull them in.'},
    riftwalker:{kind:'tech',name:'Riftwalker',tone:'#61ffbe',rarity:'rare',themes:'space mobility',rig:'gravity',effect:'warp',hint:'[RMB] pull to blink forward',attack:'Blast rivals away.',special:'Blink forward.'},
    orbit:{kind:'tech',name:'Drift Coil',tone:'#6efaff',rarity:'uncommon',themes:'space control',hint:'Zero G   [RMB] cast on self',attack:'Casts a zero-gravity field. Shoot against where you want to drift.',special:'Cast it on yourself.'},
    // Magic
    tome:{kind:'magic',name:'Rift Tome',tone:'#d693ff',rarity:'uncommon',themes:'arcane',pose:'face upright turned',hint:'Seeking wisps   [RMB] ice nova',attack:'Fires wisps that seek out rivals.',special:'Cast an ice nova.'},
    wand:{kind:'magic',name:'Chaos Wand',tone:'#ff78ec',rarity:'uncommon',themes:'arcane control',pose:'upright',hint:'Hex   [RMB] steal missiles',attack:'Hexes rivals.',special:'Turn enemy missiles into your own wisps.'},
    scroll:{kind:'magic',name:'Swap Scroll',tone:'#66f1bc',rarity:'rare',themes:'arcane eastern mobility',pose:'turned',spin:.6,hint:'Swap places   [RMB] blink',attack:'Trade places with whoever you hit.',special:'Blink forward.'},
    staff:{kind:'magic',name:'Winter Staff',tone:'#8afaff',rarity:'rare',themes:'ice arcane control',pose:'upright',hint:'Freeze   [RMB], melee or guns shatter',attack:'Freezes rivals solid.',special:'Shatter the ice. A blade or bullet does too.'},
    rod:{kind:'magic',name:'Storm Rod',tone:'#ce8dff',rarity:'epic',themes:'storm explosive',pose:'upright',hint:'Call lightning   [RMB] strike around you',attack:'Calls down a delayed lightning strike.',special:'Strike around you.'},
    chrono:{kind:'magic',name:'Hourglass',tone:'#cc8dff',rarity:'rare',themes:'arcane space control',hint:'Freeze missiles   [RMB] self',attack:'Freezes missiles and fuses in mid air.',special:'Cast it around you.'},
    pearl:{kind:'magic',name:'Slip Pearl',tone:'#60ffce',rarity:'rare',themes:'sea arcane mobility',hint:'Launch a pearl   [RMB] blink to it',attack:'Throw a heavy pearl.',special:'Blink to it in flight.'},
    hive:{kind:'magic',name:'Hive Mind',tone:'#ffab28',rarity:'uncommon',themes:'nature control',hint:'Mark with honey   [RMB] send a swarm',attack:'Honey shots mark and slow a target.',special:'Send bees after them.'},
    // Thrown
    knife:{kind:'thrown',name:'Throwing Knives',tone:'#74ffbb',rarity:'common',themes:'eastern easy blade',pose:'face',hint:'Throw   [RMB] three-blade fan',attack:'Hold to wind up a throw, release to let fly.',special:'Fan three blades.'},
    shuriken:{kind:'thrown',name:'Ninja Stars',tone:'#ff5377',rarity:'uncommon',themes:'eastern easy blade rapid',pose:'face',hint:'Hold to rapid-fire stars',attack:'Hold to flick five stars a second. They fly straight and disappear on impact.'},
    star:{kind:'thrown',name:'Return Star',tone:'#74ff94',rarity:'uncommon',themes:'eastern blade',pose:'face',hint:'Cut out and back   [RMB] recall early',attack:'A throwing star that cuts on the way out and back. Catch it to keep the throw.',special:'Recall it early.'},
    disc:{kind:'thrown',name:'Ripsaw',tone:'#beff42',rarity:'common',themes:'space',hint:'Bank shots   [RMB] triple fan',attack:'A saw blade that banks off walls.',special:'Throw a triple fan.'},
    bomb:{kind:'thrown',name:'Cluster Bomb',tone:'#ff7327',rarity:'common',themes:'industrial easy explosive',hint:'Cluster bomb   [RMB] short toss',attack:'A bouncing bomb that bursts into bomblets.',special:'Lob it short.'},
    flask:{kind:'thrown',name:'Firewater',tone:'#ff7634',rarity:'uncommon',themes:'fire control',hint:'Fire pool   [RMB] short toss',attack:'Shatters into a burning pool.',special:'Toss it short.'},
    // Gadgets
    spring:{kind:'gadget',name:'Jackbox',tone:'#ff63c9',rarity:'common',themes:'whimsy mobility',hint:'Launch pad   [RMB] underfoot',attack:'Places a spring that tosses players and low missiles.',special:'Launch yourself.'},
    tow:{kind:'gadget',name:'Anchorline',tone:'#38ffca',rarity:'uncommon',themes:'industrial mobility control',hint:'Reel target   [RMB] grapple',attack:'Reels a rival in on a cable.',special:'Grapple to a surface.'},
    blower:{kind:'gadget',name:'Leaf Blower',tone:'#51e8ff',rarity:'uncommon',themes:'whimsy control rapid',hint:'Blow away   [RMB] vacuum',attack:'Blows rivals and rockets away.',special:'Reverse it into a vacuum.'},
    tar:{kind:'gadget',name:'Pitch Pump',tone:'#cdd155',rarity:'common',themes:'industrial fire control',hint:'Oil slick / shoot to ignite',attack:'Lays an oil slick. Shoot the slick to set it ablaze.'},
    balloon:{kind:'gadget',name:'Party Animal',tone:'#ff509d',rarity:'uncommon',themes:'whimsy control',hint:'Lift enemies   [RMB] pop your balloons',attack:'Stick balloons on a rival to float them.',special:'Pop them and slam the rival down.'},
    camera:{kind:'gadget',name:'Snapshot',tone:'#7cffff',rarity:'rare',themes:'whimsy control',hint:'Mark a rival   [RMB] rewind their position',attack:'Photograph a rival to mark their spot.',special:'Rewind them to it.'},
    claymore:{kind:'gadget',name:'Claymore',tone:'#b5d65a',rarity:'rare',themes:'industrial explosive control',hint:'Plant a mine where you aim   /   Trips on anyone in front',attack:'Plants a mine facing your aim. Once armed, anyone who walks up in front sets it off, you and allies too.'},
    tnt:{kind:'gadget',name:'Remote TNT',tone:'#ff3f2e',rarity:'epic',themes:'western explosive',hint:'Plant TNT   /   Fire again to detonate',attack:'Sticks TNT where you aim and hands you the detonator. Fire again to blow it from anywhere.'},
    spikes:{kind:'gadget',name:'Spikes',tone:'#ff5682',rarity:'uncommon',themes:'ancient close control',hint:'Plant a spike trap where you aim',attack:'Plants a spike trap on the floor where you aim. Once armed, it skewers the next rival to step on it.'},
    // Defence
    armor:{kind:'defence',name:'Armour',tone:'#60cfff',rarity:'common',themes:'industrial',hint:'+40 ARMOUR',glyph:'ARMOUR',desc:'A steel vest that soaks up damage until it breaks.'},
    shield:{kind:'defence',name:'Bulwark',tone:'#5acbff',rarity:'uncommon',themes:'ancient close',hint:'HOLD [R] FACE ATTACKER TO BLOCK',glyph:'SHIELD',moves:[['R','Hold to block attacks from the front.']]},
    bubble:{kind:'defence',name:'Bubble',tone:'#5bffec',rarity:'rare',themes:'sea whimsy',hint:'BUBBLE   /   BLOCKS THE NEXT HIT',glyph:'BUBBLE',desc:'Blocks the next hit.'},
    mirror:{kind:'defence',name:'Mirror',tone:'#c7a2ff',rarity:'rare',themes:'arcane',hint:'MIRROR  /  REFLECT NEXT PROJECTILE',glyph:'MIRROR',desc:'Reflects the next projectile.'},
    recall:{kind:'defence',name:'Recall',tone:'#f19aff',rarity:'rare',themes:'arcane mobility',hint:'RECALL   /   RETURN HERE ON DEATH',glyph:'RECALL',desc:'On a lethal hit, brings you back to the pickup.'},
    // Movement
    plug:{kind:'movement',name:'Magic Plug',tone:'#db91ff',rarity:'uncommon',themes:'arcane mobility',hint:'MAGIC PLUG  /  FALL RESCUE OR [C] + [SPACE] TO POP',glyph:'PLUG',desc:'Saves you from one fall. Or crouch and jump to blast off.'},
    jet:{kind:'movement',name:'Jetpack',tone:'#ffbb39',rarity:'rare',themes:'space mobility',hint:'JETPACK   HOLD [SPACE] IN THE AIR',glyph:'JET',moves:[['Space','Hold in the air to fly. Empty, it glides you down.']]},
    air:{kind:'movement',name:'Double Jump',tone:'#83eeff',rarity:'common',themes:'mobility',hint:'DOUBLE JUMP   TAP [SPACE] IN THE AIR',glyph:'AIR',moves:[['Space','Tap again in the air for a second jump.']]},
    boots:{kind:'movement',name:'Sprint Boots',tone:'#92ffa8',rarity:'uncommon',themes:'ice mobility',hint:'SPRINT BOOTS',glyph:'SPRINT',desc:'Run faster.'},
    socks:{kind:'movement',name:'Socks',tone:'#7affc4',rarity:'uncommon',themes:'whimsy mobility',pose:'turned',hint:'SOCKS  /  SILENT STEPS + LONG SLIDES',glyph:'SOCKS',desc:'Silent steps, longer slides and grip on ice, oil, jam and belts.'},
    ember:{kind:'movement',name:'Cinder Boots',tone:'#ff8449',rarity:'uncommon',themes:'fire mobility',pose:'turned',hint:'FIREPROOF  /  SPRINT THROUGH FLAMES',glyph:'EMBER',desc:'Fireproof, with a burst of speed in flames.'},
    // Power-ups
    stealth:{kind:'power',name:'Cloak',tone:'#b589ff',rarity:'rare',themes:'eastern',hint:'CLOAK   /   BREAKS ON ATTACK OR DAMAGE',glyph:'CLOAK',desc:'Turns you invisible. Attacking breaks it.'},
    grow:{kind:'power',name:'Giant',tone:'#ff7c53',rarity:'epic',themes:'whimsy close',hint:'GIANT   /   STRONGER MELEE',glyph:'GIANT',desc:'Bigger, slower and much harder in melee for a while.'},
    shrink:{kind:'power',name:'Mini',tone:'#96ed42',rarity:'rare',themes:'whimsy mobility',hint:'MINI   /   SMALLER + FASTER',glyph:'MINI',desc:'Smaller and faster for a while.'},
    arms:{kind:'power',name:'Four Arms',tone:'#ffcb45',rarity:'epic',themes:'arcane rapid',hint:'GENERAL KENOBI  /  4× FIRE RATE  ·  9 SECONDS',glyph:'ARMS',desc:'Hold fire to cycle through four independent magazines at 4× speed for nine seconds.'},
    dynamo:{kind:'power',name:'Dynamo',tone:'#ffec64',rarity:'uncommon',themes:'storm rapid',hint:'DYNAMO  /  FASTER FIRE IN THE AIR',glyph:'DYNAMO',desc:'Faster firing while airborne.'},
    leash:{kind:'power',name:'Leash',tone:'#ffd256',rarity:'rare',themes:'western control',hint:'LEASH   /   NEXT HIT PULLS A RIVAL IN',glyph:'LEASH',desc:'Your next hit reels the rival in.'},
    // Not a pickup
    fists:{name:'Empty hands',tone:'#fff0ba',hint:'[LMB] punch   [RMB] shove'}
  };
  for(const [w,c] of Object.entries(catalog))if(c.rig)stats[w]={...stats[c.rig],rig:c.rig,effect:c.effect};
  const hints=Object.fromEntries(Object.entries(catalog).map(([k,c])=>[k,c.hint]));
  // The weapon whose model, handling and firing routine a weapon uses.
  const rig=w=>stats[w]?.rig||w;
  // The effect a weapon's shots carry, or ''.
  const effect=w=>stats[w]?.effect||'';
  const cuts=[
    {index:1,side:1,windup:.13,active:.14,total:stats.sword.cd,damage:stats.sword.damage},
    {index:2,side:-1,windup:.11,active:.15,total:.43,damage:56},
    {index:3,side:1,windup:.24,active:.17,total:.73,damage:92,heavy:true}
  ];
  const axeCuts=[
    {index:1,side:1,windup:.19,active:.22,total:stats.axe.cd,damage:stats.axe.damage},
    {index:2,side:-1,windup:.15,active:.19,total:.55,damage:66},
    {index:3,side:1,windup:.265,active:.18,total:.84,damage:100,heavy:true}
  ];
  const axeLeap={index:4,side:1,windup:.3,active:.17,total:1.02,damage:100,heavy:true,leap:true};
  // Phase Dagger trades the sword's reach for faster, lighter cuts.
  const dagger={reach:2.6,damage:[38,40,70],pace:.7};
  const counterWindow=.62;
  const riposte={index:1,side:1,windup:.067,active:.12,total:.38,damage:84,counter:true};
  const punch={index:1,side:1,windup:.055,active:.12,total:stats.fists.cd,damage:stats.fists.damage};
  const {sin,cos,max,min,abs,hypot}=Math;
  const clamp=(x,lo,hi)=>min(hi,max(lo,x));
  const point=(p,h=0)=>({x:p.x,y:p.y+h,z:p.z});
  const add=(p,d,t)=>({x:p.x+d.x*t,y:p.y+d.y*t,z:p.z+d.z*t});
  const dir=(yaw,pitch)=>({x:sin(yaw)*cos(pitch),y:sin(pitch),z:cos(yaw)*cos(pitch)});
  const distance=(a,b)=>hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  function unit(a,b){
    let f=1/max(.001,distance(a,b));
    return {x:(b.x-a.x)*f,y:(b.y-a.y)*f,z:(b.z-a.z)*f};
  }
  const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
  const eye=p=>point(p,p.eye);
  function fx(events,type,p,at=p,extra) {
    if(!events)return;
    const event={type,id:p.id,weapon:p.weapon,...(effect(p.weapon)?{mod:effect(p.weapon)}:{}),...point(at),...extra};
    events.push(event);
    return event;
  }
  const teammate=(p,q)=>p&&q&&p!==q&&p.team!=null&&p.team===q.team;
  // With friendly fire on, an attacker's hits and traps treat teammates like
  // rivals. hurt() scales the damage, and scoring and homing still use teammate().
  const sameTeam=(p,q)=>teammate(p,q)&&!p.ff;
  // The host owns the tour. Consume a stop only when a new round begins,
  // including the first round of a rematch. Rejoins keep the same stop.
  // A tour visits s.pool, or every map, in menu order from the current map.
  function tour(s,prior){
    const pool=s.pool||mapOrder(),n=pool.length;
    if(prior&&prior.stop+1<prior.route.length){
      s.route=prior.route;
      s.stop=prior.stop+1;
    }else{
      s.stop=0;
      const start=prior?pool.indexOf(prior.map)+1:max(0,pool.indexOf(s.map));
      s.route=pool.map((_,i)=>pool[(start+i)%n]);
      if(s.shuffle){
        // Separate from the loot and weapon spread stream.
        let seed=s.seed;
        for(let i=n-1;i>0;i--){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          const j=Math.floor((i+1)*seed/4294967296);
          [s.route[i],s.route[j]]=[s.route[j],s.route[i]];
        }
        if(prior&&n>1&&s.route[0]===prior.map)[s.route[0],s.route[1]]=[s.route[1],s.route[0]];
      }
    }
    s.map=s.route[s.stop];
  }
  // Menu order: the named arenas first, Bell Foundry last.
  const mapOrder=()=>Arena.maps.map((_,i)=>(i+1)%Arena.maps.length);
  // A map setting is one index, 'shuffle' or 'rotate' for every map, or
  // 'shuffle.3.7.9' / 'rotate.3.7.9' for a pool. Links stay short and readable.
  function mapChoice(value){
    const [kind,...ids]=String(value??'').split('.');
    if(kind==='shuffle'||kind==='rotate'){
      const all=mapOrder(),picked=ids.length?all.filter(i=>ids.includes(String(i))):all;
      if(picked.length===1)return {map:picked[0]};
      const pool=picked.length?picked:all;
      return {map:pool[0],rotate:true,shuffle:kind==='shuffle',...(pool.length<all.length?{pool}:{})};
    }
    const n=Number(value);
    return {map:Number.isInteger(n)&&Arena.maps[n]?n:0};
  }
  const mapValue=s=>s.rotate?(s.shuffle?'shuffle':'rotate')+(s.pool?'.'+s.pool.join('.'):''):String(s.map);
  // Every weapon, in picker order.
  const weaponOrder=()=>lootOrder().filter(k=>stats[k]);
  // Every weapon and gear pickup sits in exactly one category. The Arsenal
  // picker and the Codex both read these, in this order. `name` labels one
  // item and `title` a group. Relics are the four one-of-a-kind weapons.
  const kindList=kind=>Object.keys(catalog).filter(k=>catalog[k].kind===kind);
  const weaponKinds={
    relic:{name:'Relic',title:'Relics',list:kindList('relic')},
    melee:{name:'Melee',title:'Melee',list:kindList('melee')},
    gun:{name:'Gun',title:'Guns',list:kindList('gun')},
    tech:{name:'Tech',title:'Tech',list:kindList('tech')},
    magic:{name:'Magic',title:'Magic',list:kindList('magic')},
    thrown:{name:'Thrown',title:'Thrown',list:kindList('thrown')},
    gadget:{name:'Gadget',title:'Gadgets',list:kindList('gadget')}
  };
  const weaponKind=w=>Object.keys(weaponKinds).find(k=>weaponKinds[k].list.includes(w));
  // Rarity tiers, commonest first. `weight` is how likely a pad is to deal
  // an item of the tier, relative to the others it allows, and `restock` is
  // how long its pad takes to refill.
  const rarities={
    common:{name:'Common',weight:40,restock:16,color:'#c3ccd6'},
    uncommon:{name:'Uncommon',weight:20,restock:16,color:'#78e08a'},
    rare:{name:'Rare',weight:8,restock:20,color:'#5db2ff'},
    epic:{name:'Epic',weight:4,restock:26,color:'#c487ff'},
    legendary:{name:'Legendary',weight:3,restock:34,color:'#ffb347'},
    relic:{name:'Relic',weight:1.6,restock:60,color:'#ff5b78'}
  };
  const tierOrder=()=>Object.keys(rarities);
  // Themes. A flavour says where an item feels at home, and maps and pads
  // ask for flavours. A role says how it fights, and presets deal from roles.
  const themes={
    fire:{name:'Fire',kind:'flavour'},ice:{name:'Ice',kind:'flavour'},storm:{name:'Storm',kind:'flavour'},
    sea:{name:'Sea',kind:'flavour'},nature:{name:'Nature',kind:'flavour'},arcane:{name:'Arcane',kind:'flavour'},
    ancient:{name:'Ancient',kind:'flavour'},eastern:{name:'Eastern',kind:'flavour'},western:{name:'Western',kind:'flavour'},
    industrial:{name:'Industrial',kind:'flavour'},space:{name:'Space',kind:'flavour'},whimsy:{name:'Whimsy',kind:'flavour'},
    easy:{name:'Easy',kind:'role'},close:{name:'Close range',kind:'role'},blade:{name:'Blade',kind:'role'},
    sniper:{name:'Sniper',kind:'role'},explosive:{name:'Explosive',kind:'role'},rapid:{name:'Rapid fire',kind:'role'},
    control:{name:'Control',kind:'role'},mobility:{name:'Mobility',kind:'role'}
  };
  // Every weapon and gear pickup's rarity and themes, from the catalog.
  const items=Object.fromEntries(Object.entries(catalog).filter(([,c])=>c.rarity)
    .map(([k,c])=>[k,{rarity:c.rarity,themes:c.themes.split(' ')}]));
  const rarityOf=k=>items[k]?.rarity;
  const themesOf=k=>items[k]?.themes||[];
  // Weapon sets: ready-made picks for the Arsenal picker. `from` lists the
  // themes and categories a set deals from, and `extra` adds named items.
  // `gear:false` leaves out every gear pickup. lootChoice('snipers') ticks
  // exactly a set's items.
  const presets={
    classic:{name:'Classic',desc:'Simple, easy weapons. No gear or relics.',from:['easy'],gear:false},
    knives:{name:'Knives',desc:'Throwing knives, stars and blades only.',from:['blade']},
    snipers:{name:'Snipers',desc:'Long-range scopes and bolts only.',from:['sniper']},
    explosives:{name:'Explosives',desc:'Rockets, shells, bombs and charges only.',from:['explosive']},
    guns:{name:'Guns',desc:'Every gun.',from:['gun']},
    melee:{name:'Melee',desc:'Every melee weapon, with the God Hammer.',from:['melee'],extra:['godhammer']},
    magic:{name:'Magic',desc:'Every spell, with Abracadabra and the Arcane relics.',from:['magic'],extra:['bloom','eclipse','gorgon']}
  };
  // A weapon set's weapons and gear, in picker order.
  function presetItems(key){
    const p=presets[key],tagged=w=>p.from.some(t=>themes[t]?themesOf(w).includes(t):weaponKinds[t].list.includes(w));
    return lootOrder().filter(k=>gearKind(k)?p.gear!==false:tagged(k)||!!p.extra?.includes(k));
  }
  const gearKinds={
    defence:{name:'Defence',title:'Defence',list:kindList('defence')},
    movement:{name:'Movement',title:'Movement',list:kindList('movement')},
    power:{name:'Power-up',title:'Power-ups',list:kindList('power')}
  };
  const gearKind=g=>Object.keys(gearKinds).find(k=>gearKinds[k].list.includes(g));
  // Every gear pickup, in picker order.
  const gearOrder=()=>Object.values(gearKinds).flatMap(k=>k.list);
  // The sections of the Arsenal picker and the Codex, in order. The gear
  // categories share one Gear filter.
  const lootGroups=()=>[
    ...Object.entries(weaponKinds).map(([key,k])=>({key,title:k.title,filter:key,list:k.list})),
    ...Object.entries(gearKinds).map(([key,k])=>({key,title:'Gear · '+k.title,filter:'gear',list:k.list}))
  ];
  const lootFilters=()=>[...new Map(lootGroups().map(g=>[g.filter,g.filter==='gear'?'Gear':g.title]))];
  // Everything the Arsenal picker offers, in picker order.
  const lootOrder=()=>lootGroups().flatMap(g=>g.list);
  // An arsenal setting is 'wild' (Map weapons, the default), a weapon set
  // such as 'classic' or 'snipers', 'all' for every weapon and gear, or
  // 'all.pistol.sword.godhammer.jet' for what is ticked in the picker. A
  // weapon set is shorthand for its own ticked list. A pick needs one weapon
  // that deals damage so every opening pad is armed.
  function lootChoice(value){
    const [kind,...ids]=String(value??'').split('.');
    if(kind==='all'&&ids.length){
      const pick=list=>list.filter(k=>ids.includes(k)),some=(name,list,all)=>list.length<all.length?{[name]:list}:{};
      const all=weaponOrder(),weapons=pick(all);
      return {loot:'all',...weapons.some(w=>stats[w].damage)?some('weapons',weapons,all):{},...some('kit',pick(gearOrder()),gearOrder())};
    }
    if(!ids.length&&Object.hasOwn(presets,kind))return {...lootChoice('all.'+presetItems(kind).join('.')),loot:kind};
    return {loot:!ids.length&&['all','wild'].includes(kind)?kind:null};
  }
  const lootValue=s=>Object.hasOwn(presets,s.loot)?s.loot:
    s.weapons||s.kit?'all.'+[...s.weapons||weaponOrder(),...s.kit||gearOrder()].join('.'):s.loot||'wild';
  const perks={
    air:{name:'Double jump',desc:'Tap jump again in midair.',color:'#83eeff'},
    siphon:{name:'Blood pact',desc:'Heal 15% of damage dealt to rivals.',color:'#ff7c90'},
    spring:{name:'Endurance',desc:'Sprint without draining stamina.',color:'#bbf56d'},
    jet:{name:'Thrusters',desc:'Start each round with a full jetpack.',color:'#ffb257'},
    armor:{name:'Plating',desc:'Start with 40 armour every round.',color:'#a7bdff'},
    bubble:{name:'First ward',desc:'Ignore the first incoming hit.',color:'#8beaff'},
    mirror:{name:'Mirror',desc:'Return the first incoming projectile.',color:'#d49bff'},
    dynamo:{name:'Dynamo',desc:'Cycle ammo weapons 45% faster in air.',color:'#ffe481'},
    boots:{name:'Speed boots',desc:'Move 32% faster on foot.',color:'#a3ffc3'},
    leash:{name:'Tether',desc:'Link to your first close target on hit.',color:'#ff9963'},
    stealth:{name:'Cloak',desc:'Start veiled for up to 7 seconds.',color:'#a9c2fa'},
    recall:{name:'Second life',desc:'Return to spawn with 25 HP on death.',color:'#fc96d5'}
  };
  for(const key of Object.keys(perks))perks[key].icon=key;
  // Draft perks (versus and Horde) that are a plain flag on the fighter.
  // Every other perk goes through grantGear.
  const flagPerks=new Set(['air','spring','siphon','medic','blackIce','trapper']);
  // Party mode deals one to three of the `party` tweaks each round, at a
  // value other than normal, in place of the menu's settings for them.
  // 'mutations' is the old name for party mode that links may still carry.
  const extras={standard:'Standard',party:'Party mode',draft:'Roguelike draft',chaos:'Draft + party'};
  const extrasAlias={mutations:'party'};
  // Match tweaks. Each setting lists its values in menu order as
  // [value, label, description]. `normal` (or the listed default) changes
  // nothing and is never stored, so a standard match carries no tweak state.
  // Values ride on each fighter (see stampTweaks) so client prediction runs
  // the same physics as the server.
  const tweaks={
    speed:{name:'Move speed',desc:'How fast everyone runs.',def:'normal',party:true,values:[
      ['slow','Slow','Everyone runs at 75% speed.'],['normal','Normal','Standard running speed.'],['fast','Fast','Everyone runs 30% faster.']]},
    gravity:{name:'Gravity',desc:'How hard everyone falls.',def:'normal',party:true,values:[
      ['none','None','Float free. Jumps drift up and slowly settle.'],['low','Low','Floaty jumps and long falls.'],
      ['normal','Normal','Standard gravity.'],['high','High','Short hops and fast drops.'],['crushing','Crushing','You barely leave the ground.']]},
    wallrun:{name:'Wall running',desc:'Run along walls in the air.',def:'on',values:[
      ['off','Off','No wall runs. Wall kicks from a wall still work.'],['on','On','Run along walls by jumping at them.']]},
    stamina:{name:'Stamina',desc:'Sprints, wall runs, slides and dashes.',def:'normal',party:true,values:[
      ['normal','Normal','Moves drain the stamina bar.'],['endless','Endless','The bar never drains.']]},
    damage:{name:'Damage',desc:'How hard every hit lands.',def:'normal',values:[
      ['low','Low','Hits deal 60% damage. Longer fights.'],['normal','Normal','Standard damage.'],
      ['high','High','Hits deal 150% damage.'],['brutal','Brutal','Triple damage. Most hits kill.']]},
    knockback:{name:'Knockback',desc:'How far hits, blasts and recoil throw fighters.',def:'normal',party:true,values:[
      ['light','Light','Half the push from every hit.'],['normal','Normal','Standard knockback.'],
      ['heavy','Heavy','Double knockback.'],['extreme','Extreme','Triple knockback. Mind the edges.']]},
    headshots:{name:'Headshots only',desc:'Only hits to the head do damage.',def:'off',party:true,values:[
      ['off','Off','Every hit counts.'],['on','On','Body shots deal nothing. Blasts, fire and traps deal less.']]},
    heads:{name:'Big heads',desc:'Helmets and the heads under them.',def:'off',party:true,values:[
      ['off','Off','Normal heads.'],['on','On','Oversized helmets and head hitboxes.']]},
    pinball:{name:'Pinball',desc:'Whether rounds bounce off walls.',def:'off',party:true,values:[
      ['off','Off','Rounds stop at walls.'],['on','On','Hitscan rounds bounce once.']]},
    deaths:{name:'Deaths',desc:'What happens when a fighter falls.',def:'normal',party:true,values:[
      ['normal','Normal','Fighters drop where they fall.'],['gory','Gory','Fallen fighters explode and burst apart.']]},
    friendly:{name:'Friendly fire',desc:'Teams only. Whether you can hurt teammates.',def:'off',values:[
      ['off','Off','Your attacks pass teammates by.'],['reduced','Reduced','Teammates take 35% damage.'],['full','Full','Teammates take full damage.']]},
    regen:{name:'Health regen',desc:'Heal after a spell without damage.',def:'off',values:[
      ['off','Off','Heal only from pickups and grunts.'],['slow','Slow','3 HP a second after 5 seconds unhurt.'],
      ['fast','Fast','8 HP a second after 2.5 seconds unhurt.']]},
    grunts:{name:'Grunts',desc:'Grunts, Imps and rare Gimps. Kill one to heal.',def:'none',values:[
      ['none','None','No grunts. Two health packs instead.'],['less','Less','Two dens.'],['normal','Normal','A den in each quarter.'],
      ['more','More','Six dens.'],['overwhelming','Overwhelming','Six dens of two. Bring friends.']]}
  };
  const HEADSHOT_SPLASH=.35;
  const tweakScale={speed:{slow:.75,fast:1.3},gravity:{none:.05,low:.45,high:1.5,crushing:2.2},
damage:{low:.6,high:1.5,brutal:3},knockback:{light:.5,heavy:2,extreme:3},
    friendly:{reduced:.35,full:1},regen:{slow:[5,3],fast:[2.5,8]},grunts:{less:[2,1],more:[6,1],overwhelming:[6,2]}};
  // Validate tweaks from any source: an object or a getter. Keeps only known,
  // non-default values. Grunts are switched by their own setting.
  function tweakChoice(src){
    const get=typeof src==='function'?src:k=>src?.[k],out={};
    for(const [k,t] of Object.entries(tweaks)){
      if(k==='grunts')continue;
      const v=get(k);
      if(v!==t.def&&t.values.some(([value])=>value===v))out[k]=v;
    }
    return out;
  }
  // Grunts have one menu row but two pieces of state: on or off, and how many.
  // 'on' and 'off' are the values older links and clients send.
  const gruntLevel=v=>v==='on'?'normal':v==='off'?'none':tweaks.grunts.values.some(([value])=>value===v)?v:null;
  const gruntValue=s=>s.gruntsEnabled?s.gruntCount||'normal':'none';
  // The tweaks in play this round: the menu's, plus party mode's deal.
  const liveTweaks=s=>s.partyRound?{...s.tweaks,...s.partyRound}:s.tweaks;
  const partyKeys=Object.keys(tweaks).filter(k=>tweaks[k].party);
  function stampTweaks(s,p){
    const t=liveTweaks(s);
    if(!t)return;
    if(t.speed)p.pace=tweakScale.speed[t.speed];
    if(t.gravity)p.weight=tweakScale.gravity[t.gravity];
    if(t.wallrun==='off')p.noWallRun=true;
    if(t.stamina==='endless')p.endless=true;
    if(t.damage)p.harm=tweakScale.damage[t.damage];
    if(t.knockback)p.knock=tweakScale.knockback[t.knockback];
    if(t.headshots==='on')p.headsOnly=true;
    if(t.deaths==='gory')p.gore=true;
    if(t.friendly&&s.teams)p.ff=tweakScale.friendly[t.friendly];
    if(t.regen)p.regen=tweakScale.regen[t.regen];
    if(t.heads==='on')p.bigHead=true;
    if(t.pinball==='on')p.pinball=true;
  }
  // Grunts share the arena's gravity but keep their own pace and damage.
  function stampGrunt(s,g){
    const gravity=liveTweaks(s)?.gravity;
    if(gravity)g.weight=tweakScale.gravity[gravity];
    return g;
  }
  // Separate rules RNG so a draft never consumes a spread or loot roll.
  function deal(s,bag){
    s.ruleSeed=(Math.imul(s.ruleSeed,1664525)+1013904223)>>>0;
    return bag.splice(Math.floor(s.ruleSeed*bag.length/4294967296),1)[0];
  }
  // Deal this round's party: one to three party tweaks, none of them from
  // last round so every round plays differently, each at a value other than
  // normal. Pinball is skipped when nobody has a gun. Runs once a round, so a
  // reconnect reset keeps the deal.
  function dealParty(s){
    if(!s.party||s.partyDealt===s.round)return;
    const last=Object.keys(s.partyRound||{});
    const bag=partyKeys.filter(k=>!last.includes(k)&&!(k==='pinball'&&['magic','melee'].includes(s.loot)));
    const round={};
    for(let n=deal(s,[1,2,3]);n>0&&bag.length;n--){
      const k=deal(s,bag);
      round[k]=deal(s,tweaks[k].values.map(([v])=>v).filter(v=>v!==tweaks[k].def));
    }
    s.partyRound=round;s.partyDealt=s.round;
  }
  function setRules(s){
    for(const p of s.players){
      for(const k of s.builds?.[p.id]||[]){
        if(flagPerks.has(k)){
          p[k]=true;
          if(k==='trapper')p.spikes=3;
        }
        else grantGear(p,k,p,true);
      }
    }
  }
  function openDraft(s){
    const keys=s.horde?horde.perks(s):Object.keys(perks);
    if(!s.builds||s.builds.every((b,id)=>s.players[id].absent||b.length===keys.length))return false;
    s.phase='draft';s.time=8;
    s.votes=s.players.map(()=>-1);
    s.offers=s.builds.map(build=>{
      const pool=keys.filter(k=>!build.includes(k));
      return Array.from({length:min(pool.length,3)},()=>deal(s,pool));
    });
    return true;
  }
  function choose(s,id,k){
    if(s.phase!=='draft'||!Number.isInteger(id)||!Number.isInteger(k)||k<0||
       s.votes[id]!==-1||s.players[id].absent||!s.offers[id][k])return false;
    s.votes[id]=k;
    return true;
  }
  function draftStep(s,inputs){
    for(const p of s.players)if(inputs[p.id]?.autoDraft)choose(s,p.id,0);
    if(s.players.every(p=>p.absent||s.votes[p.id]>=0||!s.offers[p.id].length))s.time=min(.5,s.time);
    if(s.time>0)return;
    for(const p of s.players){
      const pick=s.offers[p.id][max(0,s.votes[p.id])];
      if(pick&&(!p.absent||p.away))s.builds[p.id].push(pick);
    }
    delete s.offers;delete s.votes;
  }
  function freshPlayer(i,b,teams,prior={score:0}){
    return {id:i,team:teams?i%2:null,...point(b),yaw:b.yaw,pitch:0,hp:100,score:prior.score,kills:prior.kills||0,deaths:prior.deaths||0,
      vx:0,vy:0,vz:0,weapon:'fists',backup:'fists',ammo:-1,backupAmmo:-1,
      wall:0,ground:true,slide:false,sprinting:false,stamina:1,sprintDelay:0,winded:false,drain:0,strain:0,climb:false,
      eye:1.55,guard:false,cd:0,stun:0,
      jumpHeld:false,slideHeld:false,swapHeld:false,useConsumed:false,airTime:0,wallTime:0,wallDelay:0,wallGrace:0,wallX:0,wallZ:0,
      slideQueue:0,slideF:0,slideR:0,slideTime:0,dash:0,evade:"",wallBeat:0,death:null,
      guardTime:0,pickDelay:0,jumpQueue:0,impulse:0,skid:0,swing:null,
      aim:0,walk:0,stride:i,counter:0,combo:0,comboTime:0,buffer:0,fireHeld:false};
  }
  function reset(s,advanceMap=true) {
    if(s.horde)s.map=horde.route[s.round-1];
    if(advanceMap&&s.rotate&&s.round>1)tour(s,s);
    if(s.destructible){
      s.integrity=Arena.at(s.map).props.map(b=>b.hp);
      s.cycleTime=0;
    }
    Arena.select(s.map,s.integrity);
    delete s.sundaeUntil;delete s.coins;delete s.strikes;delete s.fireballs;
    delete s.eclipses;
    const puck=Arena.at(s.map).puck;
    if(puck&&s.destructible)s.puck={...puck};
    else delete s.puck;
    const n=s.players.length,prior=s.horde?s.players.slice():null;
    if(!s.horde)dealParty(s);
    s.time=s.limit; s.phase='live'; s.winner=-1; s.outcome=''; s.bell=0; s.rockets=[];
    // Arena pads are sites with optional requests. dealPads gives each an item.
    s.pickups=Arena.pickups.map(q=>({...point(q),...Object.fromEntries(padKeys.filter(k=>q[k]).map(k=>[k,q[k]]))}));
    for(let i=0;i<n;i++){
      const index=n===2?[0,1,2,3,1,0,3,2][(2*(s.round-1)+i)%8]:(i+s.round-1)%4;
      const b=Arena.spawns[index];
      s.players[i]=freshPlayer(i,b,s.teams,s.players[i]);
      if(!s.horde&&!s.training)stampTweaks(s,s.players[i]);
    }
    if(s.extras&&!s.horde)setRules(s);
    s.fields=[];s.mines=[];s.nextProjectile=0;
    setupPads(s);
    s.restock=[];
    for(const item of s.pickups)item.pad=true;
    if(s.horde){
      horde.area(s,prior);
      setRules(s);
    }else if(s.gruntsEnabled!=null)encounters(s);
    if(s.solo)s.time=Infinity;
  }
  // Every round opens on a frozen 3, 2, 1 before play goes live. The firing
  // range and solo exploration respawn straight into play.
  // Three quick beats. Results hold for 15 seconds, or until everyone readies.
  const BEAT=.65,COUNTDOWN=3*BEAT,RESULTS=15;
  // Round time limits in seconds. Zero means unlimited: the clock counts up
  // and only the last player or team standing ends the round.
  const roundTimes={60:'1:00',90:'1:30',180:'3:00',0:'Unlimited'};
  const ROUND_TIME=90;
  function roundLimit(value){
    if(value==='unlimited')return 0;
    const n=value==null||value===''?NaN:Number(value);
    return Object.hasOwn(roundTimes,n)?n:ROUND_TIME;
  }
  const timeValue=s=>s.limit?String(s.limit):'unlimited';
  // Seconds since the round went live, for either clock direction.
  const roundAge=s=>s.limit?s.limit-s.time:s.time;
  function countdown(s){
    if(s.training||s.solo)return;
    s.phase='countdown';s.time=COUNTDOWN;
  }
  // Bots draw a fresh crew from this roster every match. The pick rides in
  // the match state, so every client in a room sees the same names.
  const botRoster=['SLAG','CINDER','ANVIL','HEX','GRISTLE','SCAB','RUST','MAGGOT'];
  function crew(seed){
    const names=botRoster.slice();let x=(seed^0x9e3779b9)>>>0;
    for(let i=names.length-1;i>0;i--){
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      const j=x%(i+1);[names[i],names[j]]=[names[j],names[i]];
    }
    return names.slice(0,4);
  }
  function create(count=2,opts={}){
    if(opts.horde)opts={horde:true,props:true,grunts:true,time:0,map:horde.route[0],seed:opts.seed,botSeed:opts.botSeed};
    if(opts.teams)count=4;
    const s={players:Array.from({length:clamp(count|0,1,4)},()=>({score:0})),round:1,elapsed:0,seed:12345,limit:roundLimit(opts.time)};
    Object.assign(s,{map:Number.isInteger(opts.map)&&Arena.maps[opts.map]?opts.map:0,teams:!!opts.teams,
      loot:lootChoice(opts.loot).loot??'wild',rotate:!!opts.rotate,seed:opts.seed??12345});
    const {weapons,kit}=lootChoice(opts.loot);
    if(weapons)s.weapons=weapons;
    if(kit)s.kit=kit;
    if(opts.props)s.destructible=true;
    const twist=extrasAlias[opts.extras]||opts.extras;
    if(['draft','chaos','party'].includes(twist)){
      s.extras=twist;s.ruleSeed=s.seed^0x5716b36f;
      if(s.players.length>1&&s.extras!=='party')s.builds=s.players.map(()=>[]);
      if(s.extras!=='draft')s.party=true;
    }
    if(opts.shuffle){s.shuffle=true;s.rotate=true;}
    if(s.rotate&&Array.isArray(opts.pool)){
      const pool=mapOrder().filter(i=>opts.pool.includes(i));
      if(pool.length>1&&pool.length<Arena.maps.length)s.pool=pool;
    }
    if(s.rotate){
      const prior=opts.resume;
      tour(s,prior?.rotate&&!!prior.shuffle===!!s.shuffle&&String(prior.pool)===String(s.pool)?prior:null);
    }
    // A rematch keeps the current armory, even in a single-arena room.
    if(opts.resume&&lootValue(opts.resume)===lootValue(s)&&opts.resume.armory){
      const prior=opts.resume.armory;
      s.armory={...prior,history:prior.history.map(row=>row.slice())};
    }
    if(opts.solo&&s.players.length===1)s.solo=true;
    if(typeof opts.grunts==='boolean')s.gruntsEnabled=opts.grunts;
    else if(typeof opts.grunts==='string'&&gruntLevel(opts.grunts))s.gruntsEnabled=gruntLevel(opts.grunts)!=='none';
    const level=gruntLevel(opts.gruntCount)??(typeof opts.grunts==='string'?gruntLevel(opts.grunts):null);
    if(s.gruntsEnabled&&level&&level!=='normal'&&level!=='none')s.gruntCount=level;
    const t=tweakChoice(opts.tweaks);
    // Party mode sets its own tweaks each round.
    if(s.party)for(const k of partyKeys)delete t[k];
    if(Object.keys(t).length)s.tweaks=t;
    // Vary encounters per match using the separate roster seed, preserving
    // deterministic replay.
    if(s.gruntsEnabled&&opts.botSeed!=null)s.denSeed=opts.botSeed^0x76564321;
    if(opts.horde){
      s.horde={wave:1,cleared:0,serial:0,kills:0,combos:0};
      s.builds=s.players.map(()=>[]);
      s.ruleSeed=s.seed^0x5716b36f;
    }
    s.bots=crew(opts.botSeed??s.seed);
    reset(s); return s;
  }
  // Advance only on the host for deterministic pellet spread.
  function noise(s){
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    return s.seed/4294967296-.5;
  }

  // Openings and pads with a request always stay. The rest are added
  // furthest from the chosen first, and never closer than PAD_GAP metres
  // to another pad, so a crowded layout deals fewer pads, not a cluster.
  // Height counts double: a pad up on a ledge is a separate climb.
  const PAD_GAP=8,padGap=(a,b)=>hypot(b.x-a.x,2*(b.y-a.y),b.z-a.z);
  function spacePads(s,count){
    const sites=s.pickups.slice();
    const chosen=sites.filter(i=>i.opening||asks(i));
    const remaining=sites.filter(i=>!chosen.includes(i));
    while(chosen.length<count&&remaining.length){
      let best=-1,score=-1;
      for(let i=0;i<remaining.length;i++){
        const pad=remaining[i];
        const gap=min(...chosen.map(other=>padGap(other,pad)));
        if(gap<PAD_GAP)continue;
        const priority=gap+(pad.y>1&&!chosen.some(q=>q.y>1)?14:0);
        if(priority>score){best=i;score=priority;}
      }
      if(best<0)break;
      chosen.push(remaining.splice(best,1)[0]);
    }
    s.pickups=chosen;
  }
  // Pads per round, gear included, scale with the arena's floor plan: one
  // per `padArea` square metres (290 unless the map sets its own), never
  // fewer than the four openings or more than 14. The minis set a smaller
  // area so they deal a pad beyond their openings.
  const PAD_AREA=290;
  const padCount=map=>clamp(Math.round(4*(map.extent||30)**2/(map.padArea||PAD_AREA)),4,14);
  // A pad, authored in Arena, is a site with optional fields:
  //   opening a spawn pad. It deals only weapons that do damage, and each
  //           player's opening weapon accounts for their last five starts.
  //   kind    'weapon', 'gear' or 'any'.
  //   tiers   the rarities it may deal. Openings default to common to rare.
  //   themes  deal an item with one of these themes when the match has one.
  //   want    deal one of these when the match has one.
  //   deny    never deal these.
  const requestKeys=['kind','tiers','themes','want','deny'],padKeys=['opening',...requestKeys];
  const asks=pad=>requestKeys.some(k=>pad[k]);
  const openingTiers=['common','uncommon','rare'];
  // At most this many gear pickups per round, and at most one for every
  // three pads that aren't openings, so a small map still deals weapons.
  const GEAR_PADS=3;
  // What a match deals from: the ticked items of a pick or weapon set, or
  // every weapon and gear.
  const lootPool=s=>[...s.weapons||weaponOrder(),...s.kit||gearOrder()];
  // An item fits a pad if its own needs are met. The God Hammer calls its
  // lightning, so it needs open sky.
  const fits=(k,pad)=>k!=='godhammer'||openSky(pad);
  // Each pad draws one item when the round starts and keeps it until the
  // round ends: a restock brings back the same item. The draw is weighted by
  // rarity, so a Rare is unlikely, but once dealt it stays for the round.
  // Items in the map's flavour themes or its favour list are likelier, and
  // so are items not dealt last round. `lean` pads deal from the favour
  // list when they can, so each arena keeps its signature items.
  function dealPad(s,a,pad,pool,{opening,taken,lean,gear,gearCap=GEAR_PADS}){
    const loot=mapLoot[s.map]||{},kind=pad.kind||(opening?'weapon':'any');
    let options=pool.filter(k=>{
      const isGear=!stats[k];
      if(isGear?kind==='weapon'||gear>=gearCap:kind==='gear')return false;
      if(opening&&!stats[k].damage)return false;
      return !pad.deny?.includes(k)&&fits(k,pad);
    });
    const narrow=test=>{const next=options.filter(test);if(next.length)options=next;};
    const tiers=pad.tiers||(opening&&!pad.want?openingTiers:null);
    // Openings must be armed, so their tiers bend. Other pads stay empty.
    if(tiers&&!opening)options=options.filter(k=>tiers.includes(rarityOf(k)));
    if(tiers)narrow(k=>tiers.includes(rarityOf(k)));
    // A tier-limited pad stays empty rather than repeat a prize.
    if(tiers&&!opening)options=options.filter(k=>!taken.includes(k));
    if(pad.want)narrow(k=>pad.want.includes(k));
    narrow(k=>!taken.includes(k));
    if(pad.themes)narrow(k=>themesOf(k).some(t=>pad.themes.includes(t)));
    if(lean&&loot.favour)narrow(k=>loot.favour.includes(k));
    if(!options.length)return null;
    // Roll a rarity first, by tier weight among the tiers still on offer,
    // then pick an item of that tier. However many items a tier holds, it
    // comes up as often as its weight says.
    const roll=(list,weight)=>{
      let total=0;
      for(const x of list)total+=weight(x);
      a.seed=(Math.imul(a.seed,1664525)+1013904223)>>>0;
      let r=a.seed/4294967296*total;
      for(const x of list)if((r-=weight(x))<0)return x;
      return list[list.length-1];
    };
    const tier=roll(tierOrder().filter(t=>options.some(k=>rarityOf(k)===t)),t=>rarities[t].weight);
    return roll(options.filter(k=>rarityOf(k)===tier),k=>(loot.themes?.some(t=>themesOf(k).includes(t))?2:1)*
      (loot.favour?.includes(k)?2:1)*(a.last?.includes(k)?.35:1));
  }
  // Deal every pad for the round. The host owns the armory, a separate RNG,
  // so neither firing nor choosing a perk can change the deal. Only the
  // resulting pads need to go to online clients. Gear dealt to a pad goes
  // to s.gear and never restocks.
  function dealPads(s){
    const a=s.armory??={seed:s.seed^0x53485546,history:[],turn:0};
    const shuffle=list=>{
      for(let i=list.length-1;i>0;i--){
        a.seed=(Math.imul(a.seed,1664525)+1013904223)>>>0;
        const j=Math.floor((i+1)*a.seed/4294967296);
        [list[i],list[j]]=[list[j],list[i]];
      }
      return list;
    };
    const pool=lootPool(s),taken=[];
    const opening=s.pickups.filter(q=>q.opening),rest=s.pickups.filter(q=>!q.opening);
    const dealt=new Map();
    for(const pad of opening){
      const k=dealPad(s,a,pad,pool,{opening:true,taken});
      if(k){dealt.set(pad,k);taken.push(k);}
    }
    // Pads with a request go first, rotating equal requests by round so no
    // entrance owns a summit. Every other pad leans to the map's favourites.
    const asked=rest.filter(asks),plain=rest.filter(q=>!asks(q)),turn=(s.round-1)%(asked.length||1);
    let gear=0;
    const gearCap=min(GEAR_PADS,Math.floor(rest.length/3));
    for(const [i,pad] of [...asked.slice(turn),...asked.slice(0,turn),...plain].entries()){
      const k=dealPad(s,a,pad,pool,{taken,lean:i%2===0,gear,gearCap});
      if(!k)continue;
      dealt.set(pad,k);taken.push(k);
      if(!stats[k])gear++;
    }
    // Sort each player's options by how recently they started with that
    // weapon. Spawn slots change every round, so match pads by position.
    const seats=opening.map((pad,i)=>({i,seat:s.players.find(p=>distance(p,pad)<5)?.id}));
    seats.sort((x,y)=>(x.seat??4)-(y.seat??4));
    // Rotate which seat chooses first each round. Empty pads are always
    // filled after the occupied openings.
    const occupied=seats.filter(o=>o.seat!=null).length;
    const first=(a.turn+1)%(occupied||1);
    const waiting=seats.splice(0,first);
    seats.splice(occupied-first,0,...waiting);
    const order=shuffle(opening.map(q=>dealt.get(q)).filter(Boolean)),history=[];
    const score=(seat,w)=>{
      const ago=seat==null?-1:a.history.findIndex(row=>row[seat]===w);
      return (ago<0?8:ago)*4;
    };
    // Try every way to hand out the openings (at most 4! of them) and keep
    // the one whose least-fresh seat is freshest, so a request that fills
    // two openings every round can't force a seat to repeat its last start.
    const best={low:-1,sum:-1,picks:[]};
    const walk=(k,left,picks,low,sum)=>{
      if(k===seats.length||!left.length){
        if(low>best.low||low===best.low&&sum>best.sum)Object.assign(best,{low,sum,picks:picks.slice()});
        return;
      }
      for(let j=0;j<left.length;j++){
        const w=left[j],n=score(seats[k].seat,w);
        picks.push(w);
        walk(k+1,[...left.slice(0,j),...left.slice(j+1)],picks,min(low,n),sum+n);
        picks.pop();
      }
    };
    walk(0,order,[],Infinity,0);
    for(const [k,{i,seat}] of seats.entries()){
      // A small pick can run out of armed openings. Repeat one.
      const pick=best.picks[k]??pool.find(w=>stats[w]?.damage)??'pistol';
      dealt.set(opening[i],pick);
      if(seat!=null)history[seat]=pick;
    }
    a.history.unshift(history);a.history.length=min(5,a.history.length);a.turn++;
    a.last=[...dealt.values()];
    s.pickups=[];
    for(const [pad,type] of dealt){
      if(stats[type])s.pickups.push({...point(pad),type,ammo:stats[type].ammo});
      else s.gear.push({x:pad.x,y:pad.y,z:pad.z,type});
    }
  }
  function setupPads(s){
    s.gear=[];s.traps=[];
    const cap=padCount(Arena.at(s.map));
    // Enough pads for the match's weapons, at least the four openings, plus
    // room for the gear they may deal.
    const kit=(s.kit||gearOrder()).length,arms=(s.weapons||weaponOrder()).length;
    spacePads(s,min(cap,max(4,arms)+min(GEAR_PADS,kit)));
    dealPads(s);
  }
  // The relics that wield() runs instead of attack(). Abracadabra is a
  // relic too, but it casts through attack(). Names and colours are in the catalog.
  const relics=Object.fromEntries('godhammer eclipse gorgon'.split(' ').map(k=>[k,{name:catalog[k].name,color:catalog[k].tone}]));
  function openSky(p){
    // Arena.ceiling is also the flight limit on outdoor maps. Only
    // solid geometry above the wielder can intercept a lightning bolt.
    const o=point(p,p.eye||1.55),up={x:0,y:1,z:0};
    return walls(o,up,100,true)===100&&bellRay(o,up,0)===Infinity;
  }
  // Each arena's loot, by map index. `themes` are the flavours that suit
  // it and `favour` its signature weapons and gear: both make those items
  // likelier on every pad, and half its pads deal from `favour` when the
  // match has one. Pads add their own requests in Arena.
  const mapLoot=[
    {themes:'industrial ancient',favour:'shotgun smg bomb sword armor shield flail quakemaul piledriver hammer'}, // Bell Foundry
    {themes:'industrial western',favour:'smg rifle shotgun armor air tow piledriver tripletap sniper claymore'}, // Last Train
    {themes:'ancient arcane',favour:'sword armor bomb knife rapier flail axe shield crossbow tome'}, // Crownfall
    {themes:'industrial fire space',favour:'tar bomb smg rifle armor dragonfire flask ember rocket jet'}, // Afterburn
    {themes:'ice eastern',favour:'sword knife armor air coldfront boots shuriken star staff rime'}, // Frostline
    {themes:'eastern whimsy',favour:'knife fish spring air shuriken star pan blower socks stealth'}, // Night Market
    {themes:'sea arcane',favour:'fish armor air sword trident pearl bubble tome wand dracula souleater'}, // Sunken Choir
    {themes:'western industrial',favour:'pistol shotgun bomb air whip trickshot duo tnt leash coin'}, // Switchback
    {themes:'arcane space',favour:'disc smg air spring gravity orbit rocket tome phasedagger plug riftwalker'}, // Parallax
    {themes:'ancient storm',favour:'sword air spring knife flail quakemaul shield dynamo arcdriver cyclone storm'}, // Sky Temple
    {themes:'ancient fire',favour:'sword tar knife pistol dragonfire flask ember flail quakemaul shield rapier'}, // Tomb of the Sun
    {themes:'arcane',favour:'souleater dracula tome wand phasedagger plug mirror knife fish shotgun pistol'}, // Hollow House
    {themes:'space industrial',favour:'disc smg rifle armor rocket gravity orbit blackhole jet nullfield'}, // Starliner
    {themes:'whimsy',favour:'fish spring disc bomb pan rings blower socks bass shrink guitar'}, // Open Wide
    {themes:'ice industrial',favour:'smg rifle armor bomb coldfront boots piledriver tow rime gossamer arcdriver'}, // Cold Storage
    {themes:'fire industrial',favour:'tar bomb shotgun armor dragonfire flask ember piledriver rocket knell'}, // Inferno
    {themes:'ancient fire',favour:'sword tar knife bomb flail axe quakemaul dragonfire shield ember'}, // The Pit
    {themes:'arcane ancient',favour:'sword knife bomb air tome souleater dracula wand plug rapier staff'}, // Hexspire
    {themes:'nature sea western',favour:'fish shotgun pistol armor axe whip hive locust pearl bubble'}, // Mirewood
    {themes:'industrial',favour:'smg rifle bomb armor air piledriver arcdriver rocket tow knell limpet'}, // The Press
    {themes:'arcane whimsy',favour:'spring fish air knife tome arms rings plug dracula chrono camera'}, // Etcher's Staircase
    {themes:'whimsy western',favour:'pistol shotgun spring fish trickshot duo whip bass socks coin leash'}, // Sugar Badlands
    {themes:'ice whimsy',favour:'fish spring bomb knife coldfront boots socks pan rings staff gossamer'}, // Powder Keg
    {themes:'nature storm',favour:'air knife spring bomb axe hive cyclone arcdriver dynamo fan locust'}, // Bird's Nest
    {themes:'storm eastern',favour:'knife sword rifle air shuriken star cyclone arcdriver dynamo storm scroll'}, // Knife Edge
    {themes:'whimsy space',favour:'fish spring disc air rings blower orbit gravity socks guitar'}, // Spin Cycle
    {themes:'whimsy industrial',favour:'coin balloon spring fish bomb pistol armor trickshot rings socks piledriver'}, // Tilt City
    {themes:'sea storm',favour:'fish disc bomb air trident pearl bubble arcdriver cyclone dynamo flask'}, // Pressure Dome
    {themes:'eastern nature',favour:'sword knife disc air star shuriken axe hive fan stealth'}, // Petal Shrine
    {themes:'whimsy nature',favour:'pan hive fish spring bomb air blower balloon socks flask microwave'}, // Sunny Side Up
    {themes:'western industrial',favour:'duo drill pistol shotgun bomb armor whip tripletap piledriver tnt socks'}, // Gold Rush
    {themes:'storm space',favour:'rod prism storm arcdriver cyclone dynamo disc air rifle rocket smg'}, // Thunderhead
    {themes:'industrial western',favour:'pistol shotgun smg bomb armor tripletap whip piledriver bloodhound leash'}, // Rat Run
    {themes:'industrial fire',favour:'tar rifle bomb armor pistol dragonfire flask ember arcdriver limpet'}, // Boiler Room
    {themes:'industrial sea',favour:'rifle shotgun bomb fish armor tow piledriver arcdriver trident bubble'}, // Stack Yard
    {themes:'nature whimsy',favour:'spring fish air knife axe hive blower socks gossamer fan'}, // Sky Garden
    {themes:'space',favour:'disc smg rifle air gravity orbit rocket blackhole jet supernova'}, // Orbit Lab
    {themes:'ancient arcane',favour:'sword knife bomb armor souleater rapier flail spikes shield crossbow recall'} // Pharaoh's Crypt
  ].map(m=>({themes:m.themes.split(' '),favour:m.favour.split(' ')}));
  // Pickups that expire, in seconds. Leash, mirror and cinder boots last until
  // used or timed out; double jump works for its whole duration. Draft perks
  // hold `true` and stay for the whole round.
  const gearTimers={arms:9,socks:35,leash:40,mirror:40,ember:40,air:60};
  const JET_DRAIN=.2; // A full tank gives about 5 seconds of thrust and never refills.
  // A rack travels WITH the weapon. The usual ammo field is the total
  // available to the trigger, so bots and auto-stow see all four magazines.
  // Only hand zero is real when the effect ends or the weapon is dropped.
  function readyHands(p){
    // Four Arms doesn't multiply a relic's uses.
    if(!p.arms||p.hands?.weapon===p.weapon||Object.hasOwn(relics,p.weapon))return;
    p.hands={weapon:p.weapon,ammo:Array(4).fill(p.ammo),next:0,ages:[2,2,2,2]};
    if(p.ammo>0)p.ammo*=4;
    p.handCredit=0;
  }
  function foldHands(p){
    if(p.hands?.weapon===p.weapon)p.ammo=p.hands.ammo[0];
    if(p.backupHands?.weapon===p.backup)p.backupAmmo=p.backupHands.ammo[0];
    delete p.hands;delete p.backupHands;delete p.handCredit;
  }
  function nextHand(h){
    for(let i=0;i<4&&!h.ammo[h.next];i++)h.next=(h.next+1)%4;
  }
  function catchStar(p,r){
    const backup=p.weapon!=='star',h=backup?p.backupHands:p.hands,hand=r.hand??0;
    if(backup&&p.backup!=='star'||!h&&hand!==0)return;
    if(h){h.ammo[hand]++;nextHand(h);}
    if(backup)p.backupAmmo++;else p.ammo++;
  }
  // Keep fractional ticks across a continuous burst. An SMG now fires
  // every tick. A spun-up minigun occasionally needs two shots in a tick.
  function coolWeapon(p,dt){
    const before=p.cd;
    p.cd-=dt*(p.dynamo&&!p.ground&&p.ammo>=0?1.45:1);
    if(p.arms)p.handCredit=before>EPS?max(0,-p.cd):0;
    p.cd=max(0,p.cd);
  }
  function stagger(p){
    if(!p.arms)return;
    const delay=Math.ceil((p.cd-EPS)/TICK)*TICK*.25-(p.handCredit||0);
    p.handCredit=max(0,-delay);
    p.cd=max(0,delay);
  }
  function grantGear(p,type,at=p,perk=false){
    if(!gearKind(type))return;
    if(gearTimers[type]&&!perk){
      // A drafted perk is permanent (true). Don't swap it for a countdown.
      if(p[type]===true)return;
      p[type]=gearTimers[type];
      if(type==='arms')readyHands(p);
      return;
    }
    switch(type){
      case 'jet':p.jet=true;p.fuel=1;p.glide=false;break;
      case 'armor':p.armor=40;break;
      case 'plug':p.plug=point(at);break;
      case 'recall':p.recall=point(at);break;
      case 'shield':p.shield=90;p.spikes=0;break;
      case 'stealth':p.stealth=7;break;
      case 'grow':case 'shrink':
        p.grow=p.shrink=0;p[type]=12;break;
      case 'leash':case 'boots':case 'ember':case 'mirror':case 'dynamo':case 'bubble':case 'air':
        p[type]=true;break;
    }
  }
  function popPlug(p,input,events){
    // Pop the cork manually with crouch + jump, or save the charge to
    // spring back to the pickup if you slip below an island.
    if(p.plug&&(p.y< -2.4||input.slide&&input.jump&&p.vy>10&&!p.ground)){
      const rescue=p.y< -2.4;
      if(rescue){
        Object.assign(p,p.plug,{vx:0,vz:0,drawTime:0,wall:0,impulse:0,slamTime:0,slamAxe:false,creditTime:0});
        endClimb(p);
      }
      delete p.plug;
      p.vy=rescue?10:20;p.ground=false;p.airTime=.18;
      fx(events,'gearPulse',p,p,{gear:'plug',sprung:true,rescue});
      return true;
    }
  }
  function useGear(s,p,input,events,dt){
    if(popPlug(p,input,events)){
      for(const q of actors(s)){
        if(!q.hp||q===p||sameTeam(p,q)||distance(p,q)>5||!visible(eye(p),eye(q)))continue;
        kick(q,unit(p,q),15,8);
        hurt(p,q,'plug',22,events,point(q,q.eye*.72),'body',{mod:''});
      }
    }
    if(p.spikes&&input.gear&&!p.gearHeld&&p.ground&&!p.bind&&!p.stun&&!p.cuffed&&!p.relic?.drawn){
      const b=spikeTrap(s,p,point(p,.03));p.spikes--;
      fx(events,'gearPulse',p,b,{gear:'spikes'});
    }
    if(p.spikes||p.gearHeld)p.gearHeld=!!input.gear;
    if(!p.tether)return;
    const q=s.players[p.tether.id],a=point(p,p.eye*.67),b=point(q,q.eye*.67);
    const gap=distance(a,b);
    p.tether.life-=dt;
    if(!q.hp||p.tether.life<=0||gap>23||!visible(a,b)){
      delete p.tether;
      return;
    }
    // Tightening cable reels the victim in. Cover cuts it immediately.
    const slack=2.8+max(0,p.tether.life-2)*4;
    if(gap>slack&&!q.bind){
      const k=min(65,17*(gap-slack))*dt;
      const axis=unit(b,a);
      const toward=q.vx*axis.x+q.vy*axis.y+q.vz*axis.z;
      if(toward<11){
        kick(q,axis,k);
        q.impulse=max(q.impulse,.09);
        kick(p,unit(a,b),k*.22);
      }
    }
  }
  function resize(p,dt){
    if(!p.grow&&!p.shrink&&!p.scale&&!p.swell)return;
    if(p.grow)p.grow=max(0,p.grow-dt);
    if(p.shrink)p.shrink=max(0,p.shrink-dt);
    const old=p.scale||1,goal=p.swell||(p.grow?1.38:p.shrink?.65:1);
    const size=old+clamp(goal-old,-dt*1.4,dt*1.4);
    // Do not expand through overhead cover, the bell or a wall. Retry each
    // tick so the effect can wear off after slipping out of a low corridor.
    const h=(p.grunt?1.33:p.slide?1.22:H)*size;
    if(size>old&&(p.y+h>Arena.ceiling||!room({...p,scale:size},p.y,h)))return;
    p.scale=size;
    if(size===1&&goal===1)delete p.scale;
  }
  function magic(p,events,at,to=at,mod=effect(p.weapon),weapon=p.weapon,emit=0){
    // Only the segment touching the caster should follow their view model.
    // Chained hits, fields and teleports stay at their world coordinates.
    const e=fx(events,'magic',p,at,{mod,weapon,tx:to.x,ty:to.y,tz:to.z});
    if(e&&emit)e.emit=emit;
  }
  function trap(s,p,at,mod,weapon){
    s.traps??=[];
    const mine=mod==='mine';
    // Bounded even if a whole room rolls the same infinite-ammo spell.
    if(s.traps.length>=16)s.traps.shift();
    s.traps.push({...point(at),id:p.id,mod,weapon,life:mine?18:mod==='web'?7:1.35,arm:mine?.4:0});
  }
  // A spike trap, from the Spikes gadget or Horde's spikes, arms after a
  // moment and waits for a rival to step on it.
  function spikeTrap(s,p,at){
    trap(s,p,at,'spikes','spikes');
    const b=s.traps[s.traps.length-1],{arm,life}=stats.spikes;
    b.arm=arm;b.life=life;
    return b;
  }
  // Claymores and remote TNT share one list of placed charges.
  const wired=(s,p)=>!!s.mines?.some(m=>m.weapon==='tnt'&&m.id===p.id);
  // A claymore or spike trap goes on the floor under the crosshair, facing
  // the way the owner looks. Aimed at a wall, it drops to the floor at its
  // foot. Aimed past its reach, it drops to the floor below the furthest point.
  function floorSpot(p,reach){
    const o=eye(p),d=dir(p.yaw,p.pitch);
    const t=min(walls(o,d,reach,true),bellRay(o,d,0));
    const spot=floorAt(add(o,d,max(0,t-.3)));
    return spot&&{...spot,y:spot.y-.075,yaw:p.yaw};
  }
  // TNT sticks to the wall, floor or ceiling under the crosshair within
  // reach. With nothing in reach it drops to the floor below the aim.
  function stickSpot(p){
    const o=eye(p),d=dir(p.yaw,p.pitch),reach=stats.tnt.range;
    const t=min(walls(o,d,reach,true),bellRay(o,d,0));
    if(t<reach){
      const at=add(o,d,t),axis=struckAxis(at);
      if(axis){
        const n={x:0,y:0,z:0};n[axis]=-Math.sign(d[axis])||1;
        return {...add(at,n,.004),nx:n.x,ny:n.y,nz:n.z,yaw:p.yaw};
      }
    }
    const spot=floorAt(add(o,d,max(0,min(t,reach)-.3)));
    return spot&&{...spot,y:spot.y-.075,nx:0,ny:1,nz:0,yaw:p.yaw};
  }
  function plant(s,p,events,hand){
    const w=p.weapon,info=stats[w],h=p.hands,grip=hand==null?{}:{hand};
    s.mines??=[];
    if(w==='tnt'&&wired(s,p)){
      p.cd=info.cd;
      fx(events,'shoot',p,eye(p),{detonate:true,...grip});
      for(const m of s.mines.filter(m=>m.weapon==='tnt'&&m.id===p.id))blow(s,m,events);
      return;
    }
    const spot=w==='tnt'?stickSpot(p):floorSpot(p,info.reach);
    if(!spot){p.cd=.15;return;}
    if(p.ammo>0)p.ammo--;
    if(h){
      if(h.ammo[hand]>0)h.ammo[hand]--;
      h.ages[hand]=0;h.next=(hand+1)%4;nextHand(h);
    }
    p.cd=info.cd;
    // Each fighter keeps at most eight claymores down, oldest first.
    const own=s.mines.filter(m=>m.id===p.id&&m.weapon==='claymore');
    if(w==='claymore'&&own.length>=8)s.mines.splice(s.mines.indexOf(own[0]),1);
    if(w==='spikes')spikeTrap(s,p,{...spot,y:spot.y+.03});
    else s.mines.push({...spot,id:p.id,weapon:w,uid:++s.nextProjectile,...(w==='claymore'?{arm:info.arm}:{})});
    if(w==='tnt')p.wired=true;
    fx(events,'shoot',p,spot,grip);
    if(h)stagger(p);
  }
  // Charges hurt everyone in the blast, teammates included. The owner
  // takes half. A blast sets off other charges caught in it.
  function blow(s,m,events){
    const i=s.mines.indexOf(m);
    if(i<0)return;
    s.mines.splice(i,1);
    const p=s.players[m.id],info=stats[m.weapon],radius=info.blast,tnt=m.weapon==='tnt';
    const origin={x:m.x+(m.nx||0)*.25,y:m.y+(m.ny??1)*.25,z:m.z+(m.nz||0)*.25};
    fx(events,'boom',p,origin,{weapon:m.weapon,mod:'',radius,dx:0,dy:-1,dz:0});
    ignite(s,p,origin,events,radius*.5);
    for(const q of actors(s)){
      if(!q.hp)continue;
      const center=point(q,q.eye*.64),len=distance(origin,center);
      if(len>=radius||!visible(origin,center))continue;
      const strength=1-.7*len/radius,n=unit(origin,center);
      kick(q,{...n,y:max(n.y,.2)},(tnt?24:17)*strength,(tnt?10:7)*strength);
      fx(events,'pressure',p,origin,{weapon:m.weapon,strength,target:q.id});
      hurt(p,q,m.weapon,info.damage*strength*(p===q?.5:1),events,center,'body',
        {mod:'',friendly:true,heavy:tnt});
    }
    for(const other of s.mines)
      if(other.fuse==null&&distance(origin,other)<radius*.6&&visible(origin,point(other,.2)))other.fuse=.12;
  }
  function minesStep(s,dt,events){
    if(s.mines?.length)stepMines(s,dt,events);
    // Fighters carry a flag while their TNT is live, so every client can
    // show the detonator in hand.
    for(const p of s.players){
      if(wired(s,p))p.wired=true;
      else delete p.wired;
    }
  }
  // Whether q stands within `arc` radians of the way the claymore faces.
  function ahead(m,q,arc){
    const dx=q.x-m.x,dz=q.z-m.z,len=hypot(dx,dz);
    return len>EPS&&dx*sin(m.yaw)+dz*cos(m.yaw)>=len*cos(arc);
  }
  function stepMines(s,dt,events){
    for(let i=s.mines.length-1;i>=0;i--){
      const m=s.mines[i];
      if(!m)continue;
      const p=s.players[m.id];
      if(m.fuse!=null){
        m.fuse-=dt;
        if(m.fuse<=EPS)blow(s,m,events);
        continue;
      }
      if(m.weapon==='tnt'){
        // The charge goes dead with its owner, or once they lose the detonator.
        if(!p.hp||p.weapon!=='tnt'&&p.backup!=='tnt')s.mines.splice(i,1);
        continue;
      }
      if(m.arm>0){m.arm=m.arm-dt>EPS?m.arm-dt:0;continue;}
      // Anyone in front trips it once armed: rivals, teammates, grunts and
      // the owner. Walking up behind or beside it is safe.
      const at=point(m,.3),{range,arc,fuse}=stats.claymore;
      if(actors(s).some(q=>q.hp&&distance(at,point(q,.6))<range&&ahead(m,q,arc)&&visible(at,point(q,q.eye*.7)))){
        m.fuse=fuse;
        fx(events,'trip',p,m,{weapon:'claymore',mod:''});
      }
    }
  }
  function wildStep(s,dt,events){
    if(!s.gear&&!s.traps&&!actors(s).some(p=>p.burn>0))return;
    for(const p of actors(s)){
      if(!p.hp)continue;
      if(p.burn>0){
        const old=p.burn;
        p.burn=max(0,p.burn-dt);
        if(Math.ceil(old*2)>Math.ceil(p.burn*2)){
          const caster=s.players[p.burner];
          hurt(caster,p,'dragonfire',4,events,point(p,1),'body',{mod:'dragon',burn:true});
          magic(caster,events,point(p,1),undefined,'dragon','dragonfire');
        }
      }
      if(!p.hp||!s.gear||p.grunt)continue;
      const i=s.gear.findIndex(g=>distance(p,g)<1.28&&visible(eye(p),point(g,.42))&&
        (g.type==='armor'?(p.armor||0)<40:g.type==='jet'?!p.jet||p.fuel<1:!p[g.type]));
      if(i<0)continue;
      const [g]=s.gear.splice(i,1);
      grantGear(p,g.type,g);
      fx(events,'gear',p,g,{gear:g.type});
    }
    if(!s.traps)return;
    for(let i=s.traps.length-1;i>=0;i--){
      const b=s.traps[i],p=s.players[b.id],mine=b.mod==='mine',web=b.mod==='web';
      b.life-=dt;b.arm=max(0,b.arm-dt);
      if(b.life<=0){s.traps.splice(i,1);continue;}
      if(b.arm||b.linked!=null)continue;
      const targets=actors(s).filter(q=>q.hp&&q!==p&&!sameTeam(p,q)&&visible(b,point(q,q.eye*.7)));
      if(b.mod==='spikes'){
        if(b.sprung)continue;
        const reach=b.charged?horde.spikeRadius:1.12;
        const caught=targets.filter(q=>abs(b.y-q.y)<.49&&distance(b,q)<reach);
        if(!caught.length)continue;
        b.sprung=true;b.life=.45;
        fx(events,'gearPulse',p,b,{gear:'spikes',sprung:true});
        for(const q of caught){
          kick(q,{x:0,y:1,z:0},13);
          hurt(p,q,'spikes',stats.spikes.damage,events,point(q,.24),'leg',{mod:''});
        }
        continue;
      }
      if(mine&&!targets.some(q=>distance(b,point(q,q.eye*.7))<2.3))continue;
      if(mine){
        fx(events,'boom',p,b,{weapon:b.weapon,mod:'mine',dx:0,dy:-1,dz:0});
        s.traps.splice(i,1);
      }
      for(const q of targets){
        const center=point(q,q.eye*.7),len=distance(b,center);
        if(len>(web?2.9:5))continue;
        const n=unit(b,center);
        if(mine){
          const strength=1-len/5;
          kick(q,n,21*strength,8*strength);
          fx(events,'pressure',p,b,{weapon:b.weapon,mod:'mine',strength,target:q.id});
          hurt(p,q,b.weapon,110*strength,events,center,'body',{mod:'mine'});
        }else if(web){
          q.frost=max(q.frost||0,.75);
        }else{
          // Pull laterally but allow jumping away from a floor vortex.
          const k=1-len/5;
          kick(q,{x:-n.x,y:max(0,-n.y),z:-n.z},dt*65*k,dt*8*k);
          q.impulse=max(q.impulse,.07);
          q.vx*=1-3*dt;q.vz*=1-3*dt;
        }
      }
    }
  }
  function canTravel(p,to){
    const h=(p.slide?1.22:H)*(p.scale||1);
    return to.y+h<=(Arena.ceiling||10)&&room({...point(to),scale:p.scale},to.y,h);
  }
  function blink(s,p,d,limit,events){
    const start=eye(p);
    // Sample the full fighter capsule, never teleport through a thin pillar.
    const end=trace(s,start,d,p.id,limit).t-.6;
    for(let i=.2;i<=end;i+=.2){
      const b=add(start,d,i);
      b.y=max(0,b.y-p.eye);
      if(!canTravel(p,b))break;
      p.x=b.x;p.y=b.y;p.z=b.z;
    }
    magic(p,events,start,eye(p));
  }
  function heal(p,amount,events){
    if(!p.hp||p.hp>=100)return;
    p.hp=min(100,p.hp+amount);
    magic(p,events,point(p,1));
  }

  // Swept horizontal capsule against expanded wall faces, rounded at corners.
  // Upward travel and ceilings are resolved separately so small steps can be climbed.
  // A collider with a radius is an upright drum. Its w and d hold the
  // bounding square, so code that only needs a coarse box can ignore r.
  function footprint(p,b){
    const rad=R*(p.scale||1);
    if(b.r){const x=p.x-b.x,z=p.z-b.z,reach=b.r+rad;return x*x+z*z<reach*reach-EPS;}
    const dx=max(0,abs(p.x-b.x)-b.w/2), dz=max(0,abs(p.z-b.z)-b.d/2);
    return dx*dx+dz*dz<rad*rad-EPS;
  }
  // Stack concentric cylinders to approximate the cast lip, flared body and clapper.
  // Each band is [bottom, top, radius] and is shared by movement and weapon traces.
  const bellBands=[
    [2.165,2.84,.30],[2.84,3.18,2.34],[3.18,3.55,2.06],[3.55,4.25,1.85],
    [4.25,5.0,1.68],[5,6.6,1.55],[6.6,7.05,1.32],[7.05,7.45,.68]
  ];
  function bellClearance(y,h,rad){
    if(!Arena.current.bell)return 0;
    let radius=0;
    for(const [base,top,r] of bellBands)
      if(y+h>base+EPS&&y<top-EPS)radius=max(radius,r+rad);
    return radius;
  }
  function deflectBell(p,h){
    const dx=p.x-Arena.bell.x,dz=p.z-Arena.bell.z;
    const limit=bellClearance(p.y,h,R*(p.scale||1)), dist=hypot(dx,dz);
    if(dist>=limit)return;
    const nx=dist?dx/dist:1,nz=dist?dz/dist:0;
    p.x+=nx*(limit-dist);p.z+=nz*(limit-dist);
    const inward=min(0,p.vx*nx+p.vz*nz);
    p.vx-=nx*inward;p.vz-=nz*inward;
  }
  function room(p,y,h){
    if(hypot(p.x-Arena.bell.x,p.z-Arena.bell.z)<bellClearance(y,h,R*(p.scale||1))-EPS)return false;
    return !Arena.boxes.some(b=>b.y+b.h/2>y+EPS&&b.y-b.h/2<y+h-EPS&&footprint(p,b));
  }
  // Stairs walk as ramps. The colliders stay boxes, but each tagged step
  // casts a slope down from the tread or landing above it, and the bottom
  // step one down to the floor, so feet rise and fall smoothly instead of
  // a riser at a time. A slope starts where a fighter's footprint leaves
  // the higher tread and ends where it would land on the lower one, so it
  // meets the box tops exactly. Built once per map from Arena.boxes.
  const rampCache=new WeakMap();
  function ramps(){
    let list=rampCache.get(Arena.boxes);
    if(list)return list;
    list=[];
    const top=b=>b.y+b.h/2,isStep=b=>(b.kind==='step'||b.part==='step')&&!b.r;
    const extent=(b,axis)=>axis==='x'?b.w:b.d;
    // How the upper box meets the lower one: the axis they share a face on
    // and the direction from upper to lower, or null.
    const meet=(lower,upper)=>{
      const ox=(lower.w+upper.w)/2-abs(lower.x-upper.x),oz=(lower.d+upper.d)/2-abs(lower.z-upper.z);
      if(ox<-.05||oz<-.05||max(ox,oz)<.3)return null;
      const axis=ox<oz?'x':'z',sign=Math.sign(lower[axis]-upper[axis]);
      return sign?{axis,sign}:null;
    };
    const slope=(upper,lower,{axis,sign},y,k,len)=>{
      const side=axis==='x'?'z':'x',half=extent(lower,side)/2;
      list.push({axis,side,sign,y,k,len,lo:lower[side]-half,hi:lower[side]+half,
        edge:lower[axis]-sign*extent(lower,axis)/2});
    };
    const steps=Arena.boxes.filter(isStep);
    const riser=(lower,b)=>{const rise=top(b)-top(lower);return rise>=.01&&rise<=STEP+EPS&&b.y-b.h/2<=top(lower)+EPS;};
    // Which way a step's flight runs, from the steps above or below it, so a
    // wall or ledge beside a tread is never taken for the next one.
    const course=lower=>{
      for(const b of steps)if(b!==lower&&riser(lower,b)){const m=meet(lower,b);if(m)return m;}
      for(const b of steps)if(b!==lower&&riser(b,lower)){const m=meet(b,lower);if(m)return m;}
      return null;
    };
    for(const lower of steps){
      let upper=null;
      const way=course(lower);
      for(const b of Arena.boxes){
        if(b===lower||b.r||!riser(lower,b))continue;
        const rise=top(b)-top(lower),m=meet(lower,b);
        // Without a flight to follow, a lone step climbs across its tread.
        if(!m||(way?m.axis!==way.axis||m.sign!==way.sign:extent(lower,m.axis)>extent(lower,m.axis==='x'?'z':'x')+EPS))continue;
        const run=extent(lower,m.axis);
        slope(b,lower,m,top(b),rise/run,run);
        upper??={m,k:rise/run};
      }
      // The bottom step slopes on to the floor beyond it at the same pitch,
      // past any apron of steps at its own height.
      if(!upper||steps.some(b=>b!==lower&&riser(b,lower)&&meet(b,lower)))continue;
      const {m:{axis,sign},k}=upper,side=axis==='x'?'z':'x';
      let end=lower;
      for(let next;(next=steps.find(b=>b!==end&&abs(top(b)-top(end))<.01&&meet(b,end)?.axis===axis&&(b[axis]-end[axis])*sign>0));)end=next;
      const ahead={x:end.x,z:end.z,[axis]:end[axis]+sign*(extent(end,axis)/2+.05)};
      // A floor, or a landing level with the step, ahead of the last edge.
      const under=b=>b.r?hypot(ahead.x-b.x,ahead.z-b.z)<=b.r:abs(ahead.x-b.x)<=b.w/2&&abs(ahead.z-b.z)<=b.d/2;
      const floor=Arena.boxes.filter(b=>b.y-b.h/2<top(end)-EPS&&under(b))
        .reduce((y,b)=>max(y,top(b)),-Infinity);
      const rise=top(end)-floor;
      if(rise>.01&&rise<=STEP+EPS)list.push({axis,side,sign,y:top(end),k,len:rise/k,
        lo:end[side]-extent(end,side)/2,hi:end[side]+extent(end,side)/2,edge:end[axis]+sign*extent(end,axis)/2});
    }
    rampCache.set(Arena.boxes,list);
    return list;
  }
  // The height of the stair ramps under a fighter, or null off the stairs.
  function rampAt(p){
    let best=null;
    const rad=R*(p.scale||1);
    for(const r of ramps()){
      const lat=p[r.side];
      if(lat<r.lo||lat>r.hi)continue;
      const along=(p[r.axis]-r.edge)*r.sign;
      if(along<0||along>r.len+rad)continue;
      const y=r.y-r.k*max(0,along-rad);
      if(best==null||y>best)best=y;
    }
    return best;
  }
  // The highest floor no more than a step below `y` that the fighter can
  // stand on, or null. The mirror of the step-up in horizontal().
  function stepDown(p,y,height){
    let best=null;
    for(const b of Arena.boxes){
      const top=b.y+b.h/2;
      if(top>=y-EPS||top<y-STEP||best!=null&&top<=best||!footprint(p,b))continue;
      best=top;
    }
    return best!=null&&room(p,best,height)?best:null;
  }
  function horizontal(p,key,other,width,depth,dt,height){
    const rad=R*(p.scale||1),v='v'+key, delta=p[v]*dt;
    if(!delta) return;
    const prev=p[key],sign=Math.sign(delta);
    p[key]+=delta;
    for(const b of Arena.boxes){
      let top=b.y+b.h/2;
      if(top<=p.y+EPS || b.y-b.h/2>=p.y+height-EPS) continue;
      if(b.r){
        // Stop at the curved face, then slide around it along the tangent.
        const off=p[other]-b[other],reach=b.r+rad;
        if(abs(off)>=reach)continue;
        const half=Math.sqrt(reach*reach-off*off);
        if(abs(p[key]-b[key])>half)continue;
        const edge=b[key]-sign*half;
        if((prev-edge)*sign>EPS || (p[key]-edge)*sign<=EPS) continue;
        if(top-p.y<=STEP && p.vy<=0 && room(p,top,height)){
          p.y=top; p.ground=true; continue;
        }
        // Keep the tangential share of the speed and turn the rest aside.
        const nk=(edge-b[key])/reach,no=off/reach,speed=p[v];
        // Spend the blocked part of the step along the tangent as well, or
        // a held run would creep toward the widest point and never pass it.
        const blocked=(p[key]-edge)*sign,next={scale:p.scale};
        next[key]=edge+sign*blocked*no*no;next[other]=p[other]-sign*blocked*nk*no;
        p[key]=edge;
        if(room(next,p.y,height)){p[key]=next[key];p[other]=next[other];}
        p[v]=speed*no*no;p['v'+other]-=speed*nk*no;
        continue;
      }
      const gap=max(0,abs(p[other]-b[other])-b[depth]/2);
      if(gap>=rad || abs(p[key]-b[key])>b[width]/2+rad) continue;
      const edge=b[key]-sign*(b[width]/2+Math.sqrt(rad*rad-gap*gap));
      if((prev-edge)*sign>EPS || (p[key]-edge)*sign<=EPS) continue;
      if(top-p.y<=STEP && p.vy<=0 && room(p,top,height)){
        p.y=top; p.ground=true; continue;
      }
      p[key]=edge; p[v]=0;
    }
    const bound=(Arena.extent||18)-rad;
    p[key]=clamp(p[key],-bound,bound);
  }
  function wallNormal(p){
    const rad=R*(p.scale||1);
    let best=.32,nx=0,nz=0;
    for(const b of Arena.boxes){
      if(b.r || b.y+b.h/2<p.y+.65 || b.y-b.h/2>p.y+1.35) continue;
      const dx=p.x-b.x,dz=p.z-b.z,sx=abs(dx)-b.w/2-rad,sz=abs(dz)-b.d/2-rad;
      if(sx>-.02 && sx<best && abs(dz)<b.d/2+.09){best=sx; nx=Math.sign(dx); nz=0;}
      if(sz>-.02 && sz<best && abs(dx)<b.w/2+.09){best=sz; nz=Math.sign(dz); nx=0;}
    }
    return nx||nz?{x:nx,z:nz}:null;
  }
  function inOrbit(fields,at){
    return !!fields?.some(b=>b.weapon==='orbit'&&b.life>0&&distance(at,b)<b.radius&&visible(at,b));
  }
  // Called after collision so running into a wall doesn't burn the reserve.
  // Use a separate restart threshold to avoid toggling every tick at zero.
  // Overdrive keeps the bar full. Endurance only waives the sprint drain.
  function endurance(p,dt){
    if(p.endless){p.stamina=1;p.drain=p.sprintDelay=0;p.winded=false;return;}
    const free=p.spring;
    p.drain=p.wall?(p.climb?3:2):p.sprinting&&!free?1:0;
    if(p.drain){
      p.stamina=max(0,p.stamina-dt/sprint.drain[p.drain]);
      p.sprintDelay=sprint.delay;
      if(p.stamina<EPS){p.stamina=0;p.winded=true;p.sprinting=false;}
    }else if(p.stamina<1){
      const rest=max(0,dt-p.sprintDelay);
      p.sprintDelay=max(0,p.sprintDelay-dt);
      p.stamina=min(1,p.stamina+rest/sprint.refill);
      if(p.stamina>1-EPS)p.stamina=1;
      if(p.stamina>=sprint.resume-EPS)p.winded=false;
    }
  }
  // Grunts carry no reserve and Overdrive is unlimited, so their evasions stay free.
  const unlimited=p=>p.stamina===undefined||p.endless;
  const afford=(p,cost)=>unlimited(p)||p.stamina>=cost-EPS;
  function spend(p,cost){
    if(unlimited(p))return;
    p.stamina=max(0,p.stamina-cost);
    p.sprintDelay=sprint.delay;p.strain=.4;
    if(p.stamina<EPS){p.stamina=0;p.winded=true;}
  }
  // Catch a reachable lip near the jump crest. A lip at waist height gets a
  // lift, never a position change: ceilings, corners and overhangs still
  // collide. A lip above that but within arm's reach starts a climb instead.
  // How strongly gravity pulls this fighter: the gravity tweak and Moonwalk.
  // Anything that predicts a jump arc must use this, not the normal-gravity constant.
  const fall=p=>p.weight??1;
  const ledge={vault:1.32,reach:2.05,rate:5.6,cost:.14,limit:.9};
  // Probe from the capsule surface outward, along the view, the direction of
  // travel and either side of the view, so glancing or early approaches catch.
  const ledgeProbes=[.12,.33,.58],ledgeTurns=[0,-.4,.4];
  function catchLedge(p,sy,cy,height,events){
    const scale=p.scale||1,rad=R*scale,speed=hypot(p.vx,p.vz);
    const dirs=ledgeTurns.map(a=>[sy*cos(a)+cy*sin(a),cy*cos(a)-sy*sin(a)]);
    if(speed>1&&(p.vx*sy+p.vz*cy)/speed>.5)dirs.splice(1,0,[p.vx/speed,p.vz/speed]);
    for(const [dx,dz] of dirs)for(const reach of ledgeProbes){
      const ahead={x:p.x+dx*(rad+reach),z:p.z+dz*(rad+reach),scale};
      if(grabLedge(p,ahead,dx,dz,height,events))return;
    }
  }
  function grabLedge(p,ahead,dx,dz,height,events){
    const scale=p.scale||1;
    for(const b of Arena.boxes){
      const top=b.y+b.h/2,rise=top-p.y,climb=rise>ledge.vault*scale;
      if(rise<.06||rise>ledge.reach*scale||top+height>Arena.ceiling)continue;
      if(abs(ahead.x-b.x)>b.w/2||abs(ahead.z-b.z)>b.d/2)continue;
      if(b.r&&hypot(ahead.x-b.x,ahead.z-b.z)>b.r)continue;
      // Still rising fast enough to clear the lip unaided: let the jump carry.
      if(p.vy>3&&p.vy*p.vy/(84*fall(p))>rise+.12)continue;
      // Require both the lift and the stand-up space over the landing.
      if(!room(p,p.y,height+rise)||!room(ahead,top,height))continue;
      if(climb&&!afford(p,ledge.cost))continue;
      p.mantled=true;p.wall=p.wallGrace=p.jumpQueue=0;
      p.wallDelay=.28;
      if(climb){
        // Hang on the lip, then haul up. Climb owns velocity until the feet clear it.
        spend(p,ledge.cost);
        p.climbing=ledge.limit;p.ledgeY=top;p.ledgeX=dx;p.ledgeZ=dz;
        p.vx=p.vz=p.vy=0;
        if(p.thrust||p.glide)p.thrust=p.glide=false;
      }else{
        p.vy=max(p.vy,Math.sqrt(84*fall(p)*(rise+.12))+.35);
        p.mantle=.28;
        // Steer onto the lip that was found, even from a glancing approach.
        const along=p.vx*dx+p.vz*dz;
        if(along<4){p.vx+=dx*(4-along);p.vz+=dz*(4-along);}
      }
      fx(events,'jump',p,{x:ahead.x,y:top,z:ahead.z},{mantle:true,climb});
      return true;
    }
    return false;
  }
  // Rise up the face at a steady rate, then roll over the lip with a short
  // forward push. Knockback, stuns and lost footing let go of the ledge.
  function climbLedge(p,dt){
    p.climbing=max(0,p.climbing-dt);
    if(p.stun>0||p.impulse>0||p.zeroG||!p.climbing){endClimb(p);return;}
    p.wallDelay=max(p.wallDelay,.1);
    if(p.y<p.ledgeY+.02){
      p.vy=min(ledge.rate,(p.ledgeY+.03-p.y)/dt);
      p.vx=p.ledgeX*3;p.vz=p.ledgeZ*3;
      return;
    }
    p.vy=2.2;p.vx=p.ledgeX*6;p.vz=p.ledgeZ*6;
    p.mantle=.28;
    endClimb(p);
  }
  function endClimb(p){
    delete p.climbing;delete p.ledgeY;delete p.ledgeX;delete p.ledgeZ;
  }
  // Jump again facing an opponent to spring away. Snapshots are read-only
  // during prediction. Only the server applies the small return impulse.
  function springOff(p,players,sy,cy,strafe,events){
    if(!players||p.kicked||p.grunt||p.impulse||p.shieldUp||p.guard||p.zeroG||p.mantle)return;
    const foot=point(p,.28*(p.scale||1));
    let target,best=Infinity,nx,nz;
    for(const q of players){
      if(!q.hp||q.id===p.id||sameTeam(p,q)||q.stealth||q.absent||q.waiting)continue;
      const x=q.x-p.x,z=q.z-p.z,d=hypot(x,z),h=q.eye+.22*(q.scale||1);
      if(d<.001||d>=best||d>1.6||x*sy+z*cy<.54*d||foot.y<q.y-.14||foot.y>q.y+h+.45)continue;
      if(!visible(foot,point(q,clamp(foot.y-q.y,.2,h))))continue;
      target=q;best=d;nx=x/d;nz=z/d;
    }
    if(!target)return;
    const speed=max(10.8,-p.vx*nx-p.vz*nz);
    const side=clamp((p.vx*nz-p.vz*nx)*.66+strafe*7,-12,12);
    p.vx=-speed*nx+side*nz;p.vz=-speed*nz-side*nx;p.vy=max(p.vy,13.5);
    p.jumpQueue=p.wallGrace=p.wall=p.dash=0;
    p.impulse=.17;p.kickTime=.24;p.kicked=true;
    fx(events,'jump',p,point(target,target.eye*.72),{kick:true,playerKick:true,
      side:Math.sign(nx*cy-nz*sy),target:target.id,nx,nz});
  }
  function move(p,input,dt=TICK,events,fields,players,cycleTime){
    if(p.cuffed&&(p.cuffed-=dt)<EPS){delete p.cuffed;fx(events,'uncuff',p,point(p,1));}
    if(p.stone){
      if((p.stone-=dt)<EPS)delete p.stone;
      else input={};
    }
    if(p.bind)return;
    if(p.hp<=0) return;
    // Prediction starts with a shallow copy of the last network snapshot.
    if(p.inflated&&(p.inflated-=dt)<=0){delete p.inflated;delete p.balloons;delete p.inflator;}
    if(p.honey&&(p.honey-=dt)<=0){delete p.honey;delete p.keeper;}
    if(p.fanFold&&(p.fanFold-=dt)<=0)delete p.fanFold;
    if(p.ground&&p.fanned){delete p.fanned;p.fanFold=.19;}
    if(p.photo){
      if(p.photo.life<=dt)delete p.photo;
      else p.photo={...p.photo,life:p.photo.life-dt};
    }
    if(p.creditTime)p.creditTime=max(0,p.creditTime-dt);
    resize(p,dt);
    if(p.stealth)p.stealth=max(0,p.stealth-dt);
    // Timed pickups count down; draft perks hold `true` and never expire.
    for(const k in gearTimers)if(typeof p[k]==='number')p[k]=max(0,p[k]-dt);
    if(!p.arms&&(p.hands||p.backupHands))foldHands(p);
    if(p.shield||p.shieldUp)p.shieldUp=!!(p.shield&&!p.bloom&&!p.relic?.drawn&&input.gear&&!p.stun&&!p.swing);
    // The boundary absorbs some initial motion and lifts standing occupants
    // off the ground. Once inside, momentum persists until a collision or shot.
    const floating=inOrbit(fields,point(p,p.eye*.63));
    if(floating&&!p.zeroG){
      p.vx*=.37;p.vz*=.37;p.vy=p.ground?1.05:p.vy*.42;
      p.dash=p.slideTime=p.wallGrace=p.jumpQueue=0;
    }
    p.zeroG=floating;
    if(floating){p.ground=false;p.airTime=.2;}
    if(Number.isFinite(input.yaw)) p.yaw=input.yaw;
    if(Number.isFinite(input.pitch)) p.pitch=clamp(input.pitch,-1.56,1.56);
    const aim=!p.cuffed&&!p.relic?.drawn&&!p.shieldUp&&!!input.aim&&stats[p.weapon].ads&&p.stun<=0;
    p.aim=clamp(p.aim+(aim?dt/.15:-dt/.11),0,1);
    for(const k of ['impulse','wallDelay','stun','jumpQueue','slideQueue','wallGrace','skid','dash','slideTime']) p[k]=max(0,p[k]-dt);
    for(const k of ['mantle','kickTime','slideCarry','strain'])if(p[k])p[k]=max(0,p[k]-dt);
    if(input.jump&&!p.jumpHeld) p.jumpQueue=.12;
    p.jumpHeld=!!input.jump;
    let speed=hypot(p.vx,p.vz);
    const pad=p.ground&&Arena.current.hazards.find(h=>abs(p.y-h.y)<.12&&hypot(p.x-h.x,p.z-h.z)<h.r);
    Arena.current.traverse?.(p,pad,dt,events);
    const floorField=w=>fields?.some(b=>b.weapon===w&&b.life>0&&abs(p.y-b.y)<.45&&
      distance(b,p)<b.radius&&visible(b,point(p,.28)));
    const ice=!p.socks&&(pad?.type==='ice'||p.ground&&floorField('tar'));
    // Heavy gravity scales launch pads so every route on a map stays reachable.
    const heavy=Math.sqrt(max(1,p.weight??1));
    if(p.ground&&floorField('spring')){
      p.vy=21*heavy;p.ground=false;p.airTime=.18;p.impulse=.21;p.jumpQueue=0;
      fx(events,'jump',p,p,{pad:true});
    }
    if(p.ember&&floorField('flask'))p.hotStride=1.7;
    if(p.hotStride>0)p.hotStride=max(0,p.hotStride-dt);
    if(pad?.type==='jump'){
      p.ground=false;p.vy=20*heavy;p.airTime=.15;p.impulse=.18;
      fx(events,'jump',p,p,{pad:true});
    }
    const f=clamp(input.forward||0,-1,1),r=clamp(input.strafe||0,-1,1);
    const mag=max(1,hypot(f,r)),sy=sin(p.yaw),cy=cos(p.yaw);
    let dx=(sy*f+cy*r)/mag,dz=(cy*f-sy*r)/mag;
    // Capture the intended direction at the press, including pre-landing taps.
    // If the evade press leads WASD slightly, wait for direction during the same buffer.
    if(input.slide&&!p.slideHeld){
      p.slideQueue=.155;p.slideF=f;p.slideR=r;
    }
    if(p.slideQueue&&!p.slideF&&!p.slideR){p.slideF=f;p.slideR=r;}
    const sf=p.slideF,sr=p.slideR;
    const evadeCost=sf>0&&sf>=abs(sr)?sprint.cost.slide:sprint.cost.dash;
    if(p.slideQueue&&p.ground&&!p.skid&&!p.stun&&!p.impulse&&(sf||sr)&&afford(p,evadeCost)){
      spend(p,evadeCost);
      const forward=sf>0&&sf>=abs(sr),back=sf<0&&-sf>=abs(sr);
      const side=forward||back?0:Math.sign(sr);
      const direction=forward?'slide':back?'back':side<0?'left':'right';
      const angle=p.yaw+(forward?Math.atan2(sr,sf)*.45:back?Math.PI:side*Math.PI/2);
      const x=sin(angle),z=cos(angle),along=p.vx*x+p.vz*z;
      const boost=forward?max(18,along):back?19.5:22;
      const carry=forward?.44:.16;
      p.vx=x*boost+(p.vx-x*along)*carry;
      p.vz=z*boost+(p.vz-z*along)*carry;
      speed=hypot(p.vx,p.vz);
      p.slideTime=forward?(p.socks?.72:.46):0;
      p.dash=forward?0:.23;p.evade=direction;
      p.skid=.72;p.slideQueue=0;
      fx(events,forward?'slide':'dash',p,p,{direction,side});
    }
    p.slideHeld=!!input.slide;
    // Holding the key keeps a fighter low, so a duct or a half-shut door can
    // be crept through at walking pace once a slide ends or with no stamina.
    // A sideways dash stays upright until its skid is over.
    const crouch=input.slide&&(!p.skid||p.slide);
    p.slide=!!(p.slideTime&&p.ground||crouch||p.slide&&!room(p,p.y,H*(p.scale||1)));
    const height=(p.grunt?1.33:p.slide?1.22:H)*(p.scale||1);
    if(p.grunt)p.eye=gruntEye*(p.scale||1);
    else p.eye+=((p.slide?.98:1.55)*(p.scale||1)-p.eye)*min(1,dt*(p.slide?30:19));
    const wall= !floating&&!p.ground&&p.wallDelay<=0 ? wallNormal(p) : null;
    const blocking=input.alt&&stats[p.weapon].blade&&!stats[p.weapon].special;
    const wasWall=p.wall; p.wall=0; p.climb=false;
    const fresh=p.stamina===undefined||!p.winded&&p.stamina>0;
    if(wall&&fresh&&!p.noWallRun&&!p.climbing&&p.wallTime<sprint.wall[p.chainWall?1:0]&&!p.slide&&f>.2&&speed>3&&abs(wall.x*sy+wall.z*cy)<.72){
      p.wall=Math.sign(wall.z*sy-wall.x*cy);
      p.wallTime+=dt;
      p.wallX=wall.x;p.wallZ=wall.z;p.wallGrace=.115;
    }
    if(p.ground){
      p.wallTime=0; p.airTime=0;p.wallGrace=0;
      if(p.airUsed)delete p.airUsed;
      if(p.mantled)delete p.mantled;
      if(p.climbing)endClimb(p);
      if(p.kicked)delete p.kicked;
      if(p.chainWall)delete p.chainWall;
      if(p.slideCarry)p.slideCarry=0;
    }
    else p.airTime+=dt;
    // Holding forward in the air is enough; jump need not be held.
    if(!p.grunt&&!p.ground&&!p.mantled&&!p.wall&&!p.stun&&!p.impulse&&!p.slide&&!p.dash&&
        !blocking&&!p.guard&&!p.shieldUp&&!floating&&f>.2&&p.vy>-13){
      catchLedge(p,sy,cy,height,events);
    }
    if(p.climbing)p.jumpQueue=0;
    if(p.jumpQueue>0&&p.stun<=0){
      if(p.ground||p.airTime<.09){
        if(p.slideTime&&speed>7)p.slideCarry=.38;
        p.vy=12.72;p.slideTime=0; p.ground=false; p.airTime=.15; p.jumpQueue=0;
        fx(events,'jump',p);
      }else if(wall||p.wallGrace>0){
        const x=wall?wall.x:p.wallX,z=wall?wall.z:p.wallZ;
        const outward=max(0,(p.chainWall?10.9:8.7)-(p.vx*x+p.vz*z));
        p.vy=p.chainWall?13:11.9; p.vx+=x*outward; p.vz+=z*outward;
        p.wallDelay=.36; p.wall=0; p.wallGrace=0; p.impulse=.15; p.jumpQueue=0;
        fx(events,'jump',p,p,{kick:true,side:Math.sign(z*sy-x*cy),chain:!!p.chainWall});
        delete p.chainWall;
      }else if(!blocking){
        springOff(p,players,sy,cy,r,events);
        if(p.jumpQueue>0&&p.air&&!p.airUsed&&!floating){
          p.vy=11.5;p.airUsed=true;p.jumpQueue=0;fx(events,'jump',p,p,{air:true});
        }
      }
    }
    let target=(p.slide?4.6:SPEED)*(p.pace||1)*(p.guard?.78:1)*(p.stun>0?.3:1)*(1-.2*p.aim)*(p.windup?stats.knife.windSpeed:1);
    // Boost only forward ground movement. Jumping keeps the takeoff velocity
    // without adding another multiplier to wall runs, dashes or knockback.
    p.sprinting=!!input.sprint&&f>0&&p.ground&&!p.slide&&!p.dash&&!p.impulse&&
      !p.stun&&!p.aim&&!p.guard&&!blocking&&!p.shieldUp&&!p.winded&&!p.grunt&&!p.windup;
    if(p.sprinting)target*=sprint.boost;
    if(p.shieldUp)target*=.55;
    if(p.shrink)target*=1.24;
    if(p.grow)target*=.87;
    if(p.boots)target*=1.32;
    if(p.honey)target*=.76;
    if(p.hotStride>0)target*=1.53;
    if(p.frost>0){
      target*=.53;
      p.frost=max(0,p.frost-dt);
    }
    if(p.jet){
      // Ease from jump velocity into powered lift. Aim for a climb speed
      // instead of snapping the vertical speed or building infinite thrust.
      const active=!!input.jump&&!p.ground&&p.airTime>.26&&p.fuel>0&&!p.stun&&!p.zeroG&&!p.climbing;
      if(active){
        p.wall=0;
        p.fuel=max(0,p.fuel-dt*JET_DRAIN);
      }
      if(active&&p.fuel>0){
        if(!p.thrust)fx(events,'jet',p);
        if(p.vy<8.6)p.vy+=min(52,(8.6-p.vy)*7.2)*dt;
        const drive=clamp(12-(dx*p.vx+dz*p.vz),0,16*dt);
        p.vx+=dx*drive;p.vz+=dz*drive;
        p.thrust=true;
      }else p.thrust=false;
      // An empty pack drifts the player down. Landing removes it (see below).
      p.glide=!p.fuel&&!p.thrust&&!p.ground&&!p.zeroG&&!p.wall&&!p.stun&&!p.climbing&&p.vy<=0;
    }
    if(p.wall&&!p.impulse){
      // Project intent onto the wall, leaving the run when steering away.
      const away=dx*wall.x+dz*wall.z;
      if(away>.26){p.wall=0;p.wallDelay=.12;}
      else{
        dx-=away*wall.x;dz-=away*wall.z;
        const len=max(.001,hypot(dx,dz));dx/=len;dz/=len;
        target*=1.33;
        if(p.slideCarry&&len>.1){
          // Redirect the slide's speed along the wall on contact. No stacking
          // from tapping jump or switching sides during the same airtime.
          p.chainWall=true;p.slideCarry=0;
          const carry=max(14.5,speed);
          p.vx=dx*carry;p.vz=dz*carry;
        }
        if(!wasWall)p.vy=clamp(p.vy,-.6,6);
        // Pitch steers height: look up the wall to climb, level to hold a
        // gentle line, down to drop sooner. Climbing drains the most stamina.
        const tilt=p.pitch>.1?min(1,(p.pitch-.1)/.45):p.pitch<-.25?max(-1,(p.pitch+.25)/.5):0;
        if(tilt>0&&p.vy<3.2)p.vy=min(3.2,p.vy+tilt*17*dt);
        else if(tilt<0)p.vy+=tilt*8*dt;
        p.climb=tilt>.25;
        p.wallBeat-=dt;
        if(p.wall!==wasWall||p.wallBeat<=0){
          fx(events,p.wall!==wasWall?'wall':'wallStep',p,p,{side:p.wall,nx:wall.x,nz:wall.z,chain:!!p.chainWall&&p.wall!==wasWall});
          p.wallBeat=.175;
        }
      }
    }
    const flow=cycleTime&&Arena.environment(p,cycleTime,dt,events);
    if(p.climbing)climbLedge(p,dt);
    else if(floating){
      // Weak steering leaves an escape route if no firearm is equipped.
      const thrust=clamp(3-(p.vx*dx+p.vz*dz),0,dt*2.5);
      p.vx+=dx*thrust;p.vz+=dz*thrust;
      p.vy=clamp(p.vy,-26,26);
    }else if(p.dash&&!p.impulse){
      // Fast push, then braking. Air time can carry a dash but cannot repeat it.
      const drag=1-dt*(p.dash>.11?1.15:4.6);
      p.vx*=drag;p.vz*=drag;
    }else if(p.ground&&!p.impulse&&p.slide&&speed>5){
      // Rotate the velocity vector without injecting energy through strafing.
      const turn=clamp(Math.atan2(p.vz*dx-p.vx*dz,p.vx*dx+p.vz*dz),-2.25*dt,2.25*dt);
      const drag=1-dt*(p.socks?.48:speed>16?.72:p.slideTime>.18?1.6:1.95);
      const vx=p.vx*cos(turn)+p.vz*sin(turn);
      p.vz=(p.vz*cos(turn)-p.vx*sin(turn))*drag;p.vx=vx*drag;
    }else if((p.ground||p.kind==='imp')&&!p.impulse){
      const vx=dx*target+(flow?.x||0)-p.vx,vz=dz*target+(flow?.z||0)-p.vz;
      const gain=min(1,(p.kind==='imp'?p.owner!=null?42:15:ice?(f||r?24:4):f||r?91:118)*dt/max(.001,hypot(vx,vz)));
      p.vx+=vx*gain; p.vz+=vz*gain;
    }else{
      // Only add speed in the input direction. Preserve recoil, strafing and wall kicks.
      // Recover forward momentum as the feet clear a lip. Letting go or
      // turning away immediately hands steering back to normal air control.
      const acc=p.wall?45:p.impulse?11:p.mantle&&f>.35?96:32;
      const gain=clamp(target-(p.vx*dx+p.vz*dz),0,acc*dt);
      const drag=p.ground?1-dt*(p.impulse?.86:1.22):1-.06*dt;
      p.vx=p.vx*drag+dx*gain; p.vz=p.vz*drag+dz*gain;
    }
    if(flow&&!p.ground&&!p.climbing){
      p.vx+=flow.x*dt*2.6;p.vz+=flow.z*dt*2.6;
    }
    // A draw brakes at arm's reach. A grapple lets go with momentum.
    if(p.drawTime>0){
      p.drawTime=max(0,p.drawTime-dt);
      const gap=distance(eye(p),p.anchor);
      if(gap<2.1||!visible(eye(p),p.anchor)){
        if(!p.grapple){p.vx*=.15;p.vz*=.15;p.vy*=.3;}
        p.drawTime=0;
      }else if(p.grapple){
        const dir=unit(eye(p),p.anchor);
        kick(p,dir,dt*34,dt*23);
      }
    }
    speed=hypot(p.vx,p.vz);
    if(speed>32){p.vx*=32/speed;p.vz*=32/speed;}
    const beforeX=p.vx,beforeZ=p.vz;
    horizontal(p,'x','z','w','d',dt,height);
    horizontal(p,'z','x','d','w',dt,height);
    deflectBell(p,height);
    if(p.slamTime>0){
      p.slamTime=max(0,p.slamTime-dt);
      const dx=beforeX-p.vx,dz=beforeZ-p.vz,speed=hypot(dx,dz);
      if(speed>10){
        p.slamTime=0;
        p.vx-=dx*.32;p.vz-=dz*.32;p.vy=max(p.vy,3);
        p.impulse=.16;
        // Prediction applies the same bounce. Only step resolves damage.
        if(events)fx(events,'slam',p,{x:p.x+R*dx/speed,y:p.y+1,z:p.z+R*dz/speed},
          {weapon:'gravity',id:p.pusher,target:p.id,speed});
      }
    }
    if(p.kind==='imp'&&!p.stun&&!p.impulse&&!p.zeroG){
      // Flight changes only the desired velocity. The same swept floor,
      // platform, wall, bell and ceiling tests still resolve the move.
      p.vy+=clamp((input.fly||0)-p.vy,-dt*22,dt*22);
    }else if(!p.zeroG&&!p.thrust&&!p.climbing){
      if(p.glide)p.vy+=clamp(-5.2-p.vy,-15*dt,28*dt);
      else{
        const bubbles=Arena.index===27&&p.x*p.x+p.z*p.z<56.25&&p.y<6.2;
        const weight=p.weight??1;
        p.vy=clamp(p.vy-(p.wall?9.5:p.vy>0?42:57)*dt*fall(p)*(bubbles?.34:1),p.wall?-2.4:-39,21*Math.sqrt(max(1,weight)));
        // Without gravity, air drag bleeds vertical speed so a jump drifts
        // up a few metres and settles instead of leaving the arena.
        if(weight<.1)p.vy-=p.vy*min(1,1.6*dt);
      }
    }
    if(p.inflated&&!p.zeroG&&!p.climbing){
      p.vy=max(p.vy,1.15+p.balloons);
      p.ground=false;
    }
    if(p.fanned&&p.weapon==='fan'&&input.alt&&!p.stun&&p.vy< -2.35)p.vy=-2.35;
    const wasGround=p.ground;
    p.ground=false;
    const y=p.y;
    p.y+=dt*p.vy;
    const radius=hypot(p.x-Arena.bell.x,p.z-Arena.bell.z);
    if(Arena.current.bell)for(const [base,top,r] of bellBands){
      if(radius>=r+R*(p.scale||1)-EPS)continue;
      if(y>=top-EPS&&p.y<=top&&p.vy<=0){p.y=top;p.ground=true;}
      else if(y+height<=base+EPS&&p.y+height>=base&&p.vy>0){p.y=base-height;p.vy=0;}
    }
    for(const b of Arena.boxes){
      const top=b.y+b.h/2,bottom=b.y-b.h/2;
      if(!footprint(p,b)) continue;
      if(top<=y+EPS&&top>=p.y-EPS&&p.vy<=0){
        p.y=top; p.ground=true; p.wall=0;
      }else if(bottom>=y+height-EPS&&bottom<=p.y+height+EPS&&p.vy>0){
        p.y=bottom-height;
      }
    }
    const walking=p.vy<=0&&!p.impulse&&!p.thrust&&!p.zeroG&&!p.climbing&&!p.inflated&&p.kind!=='imp';
    // On a stair the feet follow its ramp, up or down, but only on from where
    // they were: no steeper than the ramps pitch, so stepping on to one from
    // the side or landing on it keeps to the boxes until the next riser.
    if(walking&&wasGround){
      const ramp=rampAt(p),reach=RAMP_PITCH*hypot(beforeX,beforeZ)*dt+.02;
      if(ramp!=null&&abs(ramp-y)<=reach&&(ramp>=p.y-EPS||!p.ground)&&room(p,ramp,height)){
        p.y=ramp;p.ground=true;
      }
    }
    // Walking off any other ledge a step high keeps the feet on the floor
    // below, rather than dropping off it in a hop.
    if(!p.ground&&wasGround&&walking){
      const below=stepDown(p,y,height);
      if(below!=null){p.y=below;p.ground=true;}
    }
    if(p.ground){
      p.wall=0;
      if(p.jet){
        p.thrust=p.glide=false;
        if(!p.fuel)p.jet=false;
      }
      if(!wasGround&&p.vy<-7) fx(events,'land',p,p,{force:-p.vy});
      p.vy=0;
    }else if(p.y+height>=(Arena.ceiling||10)){p.y=(Arena.ceiling||10)-height; p.vy=min(p.vy,0);}
    else if(p.y<=y+EPS&&p.vy>0) p.vy=0;
    if(!p.grunt){
      if(p.sprinting&&p.vx*dx+p.vz*dz<.5)p.sprinting=false;
      endurance(p,dt);
    }
    p.stride+=dt*(p.grunt?clamp(hypot(p.vx,p.vz)*3.85,5,21):p.sprinting?16:13);
    p.walk=sin(p.stride)*min(1,hypot(p.vx,p.vz)/7);
  }

  // Ray distances are in world metres. Keep nearest-hit ordering for cover, bell and fighters.
  function boxRay(o,d,x,y,z,a,b,c){
    const ix=1/(d.x||1e-10), iy=1/(d.y||1e-10), iz=1/(d.z||1e-10);
    let tx1=(x-a-o.x)*ix, tx2=(x+a-o.x)*ix,
        ty1=(y-b-o.y)*iy, ty2=(y+b-o.y)*iy,
        tz1=(z-c-o.z)*iz, tz2=(z+c-o.z)*iz;
    let near=max(0,min(tx1,tx2),min(ty1,ty2),min(tz1,tz2));
    return near<=min(max(tx1,tx2),max(ty1,ty2),max(tz1,tz2)) ? near : Infinity;
  }
  // Entry distance into an upright drum: the side wall or either flat end.
  function drumRay(o,d,b){
    const x=o.x-b.x,z=o.z-b.z,a=d.x*d.x+d.z*d.z,half=x*d.x+z*d.z,c=x*x+z*z-b.r*b.r;
    let near=0,far=Infinity;
    if(a<1e-12){if(c>0)return Infinity;}
    else{
      const k=half*half-a*c;
      if(k<0)return Infinity;
      const root=Math.sqrt(k);
      near=max(0,(-half-root)/a);far=(-half+root)/a;
    }
    const iy=1/(d.y||1e-10),y1=(b.y-b.h/2-o.y)*iy,y2=(b.y+b.h/2-o.y)*iy;
    near=max(near,min(y1,y2));
    return near<=min(far,max(y1,y2))?near:Infinity;
  }
  const solidRay=(o,d,b)=>b.r?drumRay(o,d,b):boxRay(o,d,b.x,b.y,b.z,b.w/2,b.h/2,b.d/2);
  // The face a shot or bomb touched, as the axis to mirror it across.
  function struckAxis(at){
    let axis=null,near=.001;
    for(const b of Arena.boxes){
      if(b.sieve)continue;
      const dx=abs(at.x-b.x)-b.w/2,dy=abs(at.y-b.y)-b.h/2,dz=abs(at.z-b.z)-b.d/2;
      if(max(dx,dy,dz)>.001)continue;
      if(b.r){
        const x=at.x-b.x,z=at.z-b.z,side=hypot(x,z)-b.r;
        if(side>.001)continue;
        if(abs(dy)<near){axis='y';near=abs(dy);}
        if(abs(side)<near){axis=abs(x)>abs(z)?'x':'z';near=abs(side);}
        continue;
      }
      for(const [key,gap] of [['x',dx],['y',dy],['z',dz]]){
        if(abs(gap)<near){axis=key;near=abs(gap);}
      }
    }
    return axis;
  }
  // Grate catwalks carry fighters but let sight, shots and blasts through.
  // Pass all to include them, for things that settle on a floor.
  function walls(o,d,t,all){
    for(const b of Arena.boxes)
      if(all||!b.sieve)t=min(t,b.r?drumRay(o,d,b):boxRay(o,d,b.x,b.y,b.z,b.w/2,b.h/2,b.d/2));
    return t;
  }
  function bellRay(o,d,radius){
    if(!Arena.current.bell)return Infinity;
    const dx=o.x-Arena.bell.x,dz=o.z-Arena.bell.z;
    const a=d.x*d.x+d.z*d.z,b=dx*d.x+dz*d.z,dist=dx*dx+dz*dz;
    let nearest=Infinity;
    for(const [low,high,r] of bellBands){
      const c=dist-(r+radius)**2,k=b*b-a*c;
      if(k<0||a<1e-12&&c>0)continue;
      const entry=a<1e-12?-Infinity:(-b-Math.sqrt(k))/a;
      const exit=a<1e-12?Infinity:(-b+Math.sqrt(k))/a;
      const bottom=(low-radius-o.y)/(d.y||1e-12),top=(high+radius-o.y)/(d.y||1e-12);
      const start=max(0,entry,min(bottom,top));
      if(start<=min(exit,max(bottom,top)))nearest=min(nearest,start);
    }
    return nearest;
  }
  function mapRay(origin, yaw, pitch, range){
    const direction=dir(yaw,pitch);
    let nearest=range, hit=null;
    for(const box of Arena.boxes){
      const distance=solidRay(origin,direction,box);
      if(distance>=nearest)continue;
      nearest=distance;
      hit={type:'box',box};
    }
    const bell=bellRay(origin,direction,0);
    if(bell<nearest){nearest=bell;hit={type:'bell'};}
    return hit&&{...hit,distance:nearest,point:add(origin,direction,nearest)};
  }
  function visible(a,b){
    const len=distance(a,b),d=unit(a,b);
    return walls(a,d,len)>=len-.001&&bellRay(a,d,0)>=len-.001;
  }
  // Live mesh, shot tests and the first frame of a fall share these local
  // joints. Keep the horn tips cosmetic so a shot through the gap misses.
  const gruntScale=.70,gruntEye=1.65*gruntScale;
  // The AI broadcasts a longer tell. Pilots get a quick left/right rake.
  const claws={wind:.15,cool:.55,recovery:.255};
  const gruntCool=g=>g.cool|| (g.kind==='imp'?(g.owner!=null?.88:2.35):
    g.kind==='gimp'&&g.bound?7:g.owner!=null?claws.cool:2.12);
  function gruntPose(q){
    const phase=q.stride||0,speed=min(1,hypot(q.vx,q.vz)/3.4),air=!q.ground;
    const step=air?.35:sin(phase)*speed;
    const ease=t=>t*t*(3-2*t);
    const pilot=q.owner!=null,wind=pilot?claws.wind:q.tell||.5,cool=gruntCool(q);
    const lunge=q.wind>0?ease(clamp(1-q.wind/(pilot?.085:.116),0,1)):
      ease(clamp(1-(cool-q.cd)/(pilot?claws.recovery:.31),0,1));
    const load=q.wind>0?ease(clamp((wind-q.wind)/(pilot?.071:.32),0,1))*(1-lunge):0;
    const bob=.025*sin(phase*.34)+.092*abs(step)-.17*load+.053*lunge;
    const reach=.26*lunge-.15*load,lean=.053*step;
    const rig={chest:[lean,1.24+bob,reach],pelvis:[lean,.906+bob,reach*.48],
      head:[lean,1.645+bob,.115+reach*1.24],limbs:[],load,lunge};
    for(const s of [-1,1]){
      const stride=step*s,lift=air?.24:max(0,cos(phase)*s)*speed*.22;
      const attack=s===(pilot?(q.swipeId%2?1:-1):(q.id%2?1:-1)),sweep=attack?lunge:0;
      rig.limbs.push({
        hip:[.153*s+lean,.815+bob,reach*.42],
        knee:[.208*s,.448+.49*lift+.33*bob,.147+.24*stride+.086*load],
        foot:[.197*s,.135+lift,.379*stride-.092*load],
        shoulder:[.315*s+lean,1.301+bob,reach-.06*stride],
        elbow:[(.414+.122*load-.064*sweep)*s+lean,1.022+bob+.25*load+.239*sweep,
          .064+reach-.19*stride-.19*load+.325*sweep],
        hand:[(.344+.26*load-.213*sweep)*s+lean,1.082+bob+.475*load+.151*sweep+.093*abs(stride),
          .344+reach-.248*stride-.344*load+.586*sweep-(attack?0:.255*lunge)]});
    }
    return rig;
  }
  function gruntRay(q,o,d,r){
    let t=Infinity,zone='';
    const k=gruntScale;
    if(boxRay(o,d,0,.72,.16,.56+r,.83+r,.91+r)===Infinity)return {t,zone};
    const pose=gruntPose(q);
    function part(label,[x,y,z],a,b,c){
      const hit=boxRay(o,d,x*k,y*k,z*k,a*k+r,b*k+r,c*k+r);
      if(hit<t){t=hit;zone=label;}
    }
    // Rotate the ray into each bar's frame, using the same two angles
    // as the mesh. This also catches hands reaching out during a swipe.
    function bar(label,a,b,width){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const flat=hypot(dx,dz),length=hypot(flat,dy),sy=flat?dx/flat:0,cy=flat?dz/flat:1;
      const cp=flat/length,sp=dy/length;
      function transform(x,y,z){
        const forward=x*sy+z*cy;
        return {x:x*cy-z*sy,y:y*cp-forward*sp,z:y*sp+forward*cp};
      }
      const v=transform(o.x-(a[0]+b[0])*k/2,o.y-(a[1]+b[1])*k/2,o.z-(a[2]+b[2])*k/2);
      const hit=boxRay(v,transform(d.x,d.y,d.z),0,0,0,width*k+r,width*k+r,length*k/2+.016+r);
      if(hit<t){t=hit;zone=label;}
    }
    part('head',pose.head,.252,.213,.252);
    part('body',pose.chest,.313,.227,.287);
    part('body',pose.pelvis,.211,.164,.184);
    for(const {hip,knee,foot,shoulder,elbow,hand} of pose.limbs){
      part('arm',shoulder,.118,.115,.162);
      part('arm',hand,.115,.128,.136);
      bar('arm',shoulder,elbow,.082);
      bar('arm',elbow,hand,.097);
      part('leg',foot,.107,.103,.179);
      bar('leg',hip,knee,.108);
      bar('leg',knee,foot,.087);
    }
    return {t,zone};
  }
  // Transform a shot into the fighter's local pose. The trunk and helmet roll
  // on wall runs; boots and knees move independently in the unrolled frame.
  function fighterRay(q,o,d,r){
    const sy=sin(q.yaw),cy=cos(q.yaw),dx=o.x-q.x,dz=o.z-q.z;
    const v={x:dx*cy-dz*sy,y:o.y-q.y,z:dx*sy+dz*cy};
    const w={x:d.x*cy-d.z*sy,y:d.y,z:d.x*sy+d.z*cy};
    if(q.scale){
      for(const axis of ['x','y','z']){v[axis]/=q.scale;w[axis]/=q.scale;}
      r/=q.scale;
    }
    if(q.grunt)return gruntRay(q,v,w,r);
    const roll=q.wall*.24,cr=cos(roll),sr=sin(roll);
    const dy=(q.slide?-.3402:0)+abs(q.walk)*.035;
    const a={x:v.x*cr+(v.y-dy)*sr,y:(v.y-dy)*cr-v.x*sr,z:v.z};
    const b={x:w.x*cr+w.y*sr,y:w.y*cr-w.x*sr,z:w.z};
    let t=Infinity,zone='';
    function part(label,x,y,z,sx,sy,sz,origin=a,direction=b){
      const at=boxRay(origin,direction,x,y,z,sx+r,sy+r,sz+r);
      if(at<t){zone=label;t=at;}
    }
    const helmet=q.bigHead?1.8:1;
    part('head',0,1.46+.2*helmet,.006*helmet,.222*helmet,.197*helmet,.235*helmet);
    part('body',0,1.235,0,.285,.233,.211);
    part('body',0,.91,0,.25,.15,.18);
    for(const side of [-1,1]){
      part('arm',side*.343,1.30,0,.105,.12,.204);
      part('arm',side*.312,1.145,.13,.1,.154,.142);
      // Raised hands overlap the chest in projection. Prioritise the torso
      // there, while allowing side-on hits to the outstretched forearms.
      if(abs(b.z)<.7||zone!=='body'){
        part('arm',side*.234,1.083,.308,.109,.121,.122);
        part('arm',side*.118,1.196,.46,.084,.094,.10);
      }
      const height=q.slide?.58:1;
      const heel=q.walk*side*.34-(q.slide?.27:0);
      const knee=.12+q.walk*side*.22;
      part('leg',side*.18,.14,heel,.11,.11,.18,v,w);
      // Rotate each thigh and shin box to span its two animated joints.
      function limb(y1,z1,y2,z2,width){
        const len=hypot(y2-y1,z2-z1), c=(y2-y1)/len,s=(z2-z1)/len;
        const y=v.y-(y1+y2)/2,z=v.z-(z1+z2)/2;
        part('leg',side*.173,0,0,width,len/2+.043,width,
          {x:v.x,y:y*c+z*s,z:z*c-y*s},{x:w.x,y:w.y*c+w.z*s,z:w.z*c-w.y*s});
      }
      limb(.14,heel,.43*height,knee,.095);
      limb(.43*height,knee,.81*height,0,.11);
    }
    return {t,zone};
  }
  function propAt(s,at){
    if(!s.integrity)return;
    return Arena.at(s.map).props.find(b=>s.integrity[b.slot]&&abs(at.x-b.x)<=b.w/2+.002&&
      abs(at.y-b.y)<=b.h/2+.002&&abs(at.z-b.z)<=b.d/2+.002);
  }
  function chip(s,p,b,amount,events){
    if(!b||!s.integrity[b.slot]||!(amount>0))return;
    const left=s.integrity[b.slot]=max(0,s.integrity[b.slot]-Math.ceil(amount));
    if(left){
      if(!events.some(e=>e.type==='chip'&&e.slot===b.slot))
        fx(events,'chip',p,b,{slot:b.slot,material:b.material});
      return;
    }
    Arena.select(s.map,s.integrity);
    fx(events,'breakProp',p,b,{slot:b.slot,material:b.material});
    if(s.map===30&&b.kind==='crate'&&p?.hp&&!p.grunt){
      p.armor=min(40,(p.armor||0)+15);
      fx(events,'environment',p,b,{kind:'nugget'});
    }
    if(b.floor&&Arena.at(s.map).voidY!=null){
      for(const q of actors(s)){
        if(!q.hp||q===p||sameTeam(p,q)||!q.ground||abs(q.y-b.y-b.h/2)>.01||!footprint(q,b))continue;
        q.lastRival=p.id;q.creditTime=3;
      }
    }
    if(b.kind!=='barrel')return;
    fx(events,'boom',p,b,{weapon:'rocket',barrel:true,dx:0,dy:-1,dz:0});
    ignite(s,p,b,events,4);
    for(const q of actors(s)){
      if(!q.hp||sameTeam(p,q))continue;
      const center=point(q,q.eye*.66),power=1-distance(center,b)/6;
      if(power<=0||!visible(b,center))continue;
      kick(q,unit(b,center),19*power,9*power);
      fx(events,'pressure',p,b,{target:q.id,strength:power,weapon:'rocket'});
      hurt(p,q,'rocket',90*power*(p===q?.55:1),events,center,'body',{heavy:true,barrel:true});
    }
  }
  // Only the nearest face has to be exposed. Secondary barrel blasts append
  // to the same bounded queue. Each prop can break only once in a round.
  function blastCover(s,events){
    const volatile=liveTweaks(s)?.deaths==='gory';
    if(!s.integrity&&!volatile)return;
    for(const e of events){
      if(e.type==='death'&&volatile){
        const victim=s.players[e.target];
        cluster(s,victim,{child:true},point(victim,.85),{x:0,y:-1,z:0},null,events);
      }
      if(!s.integrity||e.type!=='boom')continue;
      const radius=e.radius||(e.child?2.6:e.barrel?6:5);
      for(const b of Arena.at(s.map).props){
        if(!s.integrity[b.slot])continue;
        const face={x:clamp(e.x,b.x-b.w/2,b.x+b.w/2),y:clamp(e.y,b.y-b.h/2,b.y+b.h/2),z:clamp(e.z,b.z-b.d/2,b.z+b.d/2)};
        const gap=distance(e,face);
        if(gap<radius&&visible(e,face))chip(s,s.players[e.id],b,(e.child?45:102)*(1-gap/radius),events);
      }
    }
  }
  function trace(s,o,d,id,range,radius=0,poses,skip=0){
    let t=walls(o,d,range),victim=null,zone='body';
    const bellAt=bellRay(o,d,radius);
    let bell=bellAt<t;
    if(bell)t=bellAt;
    for(const q of actors(s)){
      if(q.hp<=0||q.id===id||sameTeam(q,s.players[id])||(skip&(1<<q.id)))continue;
      const pose=poses?.[q.id];
      const hit=fighterRay(pose?.hp>0&&pose.recalled===q.recalled&&pose.serial===q.serial?pose:q,o,d,radius);
      if(hit.t<t){victim=q;t=hit.t;zone=hit.zone;bell=false;}
    }
    return {t,victim,bell,zone,at:add(o,d,t),wall:!victim&&!bell&&t<range};
  }
  function kick(p,d,power,lift=0){
    if(p.knock){power*=p.knock;lift*=p.knock;}
    p.vx+=d.x*power;p.vz+=d.z*power;p.vy+=d.y*power+lift;
    p.impulse=max(p.impulse,min(.32,abs(power)*.025));
    if(p.vy>0){p.ground=false; p.airTime=.15;}
  }
  // Muzzle reaction in m/s. Only planted feet can brace a shot. Aiming during
  // a jump still tightens spread without costing the player their air boost.
  function recoil(p,d,shot,hip,braced,air){
    const airborne=!p.ground;
    const brace=airborne||p.slideTime||p.dash?0:p.aim;
    const power=airborne?air:hip+(braced-hip)*brace;
    Object.assign(shot,{recoil:power,brace,airborne});
    // Keep shallow downhill shots grounded, but let steep shots launch.
    const axis=!airborne&&d.y<0?{...d,y:min(0,(d.y+.22)/.78)}:d;
    kick(p,axis,-power);
  }
  function ring(s,p,events){
    if(s.bell>0) return;
    s.bell=5;
    fx(events,'bell',p,Arena.bell);
    for(const q of actors(s)){
      if(q.hp<=0) continue;
      const n=unit({x:0,y:q.y,z:0},q), strength=22-hypot(q.x,q.z)*1.4;
      if(strength>0) kick(q,n,strength,strength*.48);
    }
  }
  function hurt(p,q,weapon,damage,events,at=point(q,q.eye*.72),zone='body',extra={}){
    // `aimed` marks a traced hit (bullet, projectile or blade) for Headshots only.
    const aimed=!!extra.aimed;
    if(aimed){extra={...extra};delete extra.aimed;}
    if(!q.hp||sameTeam(p,q)&&!extra.friendly) return;
    if(q.survivor&&q.grace>0)return;
    if(q.ember&&(weapon==='lava'||weapon==='flask'||extra.burn)){
      q.hotStride=1.7;q.burn=0;return;
    }
    if(q.stealth)q.stealth=0;
    if(p!==q&&p.grow&&p.scale>1.1&&(stats[weapon]?.blade||weapon==='fists'))damage*=1.6;
    // A direct touch is fatal even through armour, wards and recall.
    const fatal=weapon==='bloom'||weapon==='void';
    if(Arena.current.voidY!=null&&p!==q&&!p.grunt&&!extra.burn&&!fatal){
      q.lastRival=p.id;q.creditTime=3;
    }
    if(fatal){
      damage=q.hp+(q.armor||0);
      delete q.recall;
    }else{
      // Headshots only: an aimed hit must land on the head. Blasts, fire and
      // other area damage deal a fraction. Self and hazard damage is unchanged.
      if(q.headsOnly&&p!==q&&!p.grunt&&zone!=='head'){
        if(aimed)return;
        damage*=HEADSHOT_SPLASH;
      }
      if(q.harm)damage*=q.harm;
      if(p.ff&&teammate(p,q)){damage*=p.ff;extra={...extra,friendly:true};}
    }
    if(q.regen)q.calm=0;
    if(!fatal&&p!==q&&q.shieldUp&&q.shield&&!extra.burn&&weapon!=='spikes'&&
       dot(dir(q.yaw,0),unit(q,p))>.37){
      q.shield=max(0,q.shield-max(1,Math.round(damage)));
      if(!q.shield)q.shieldUp=false;
      fx(events,'gearPulse',q,at,{gear:'shield',broken:!q.shield,attacker:p.id});
      return;
    }
    // A bubble catches the entire impact frame, including a shotgun's pellets.
    // The physics impulse still lands. Self-damage never spends the shield.
    if(!fatal&&p!==q&&(q.bubble||q.shieldTick)){
      if(q.bubble){
        q.bubble=false;q.shieldTick=true;
        fx(events,'shield',q,point(q,q.eye*.65),{attacker:p.id});
      }
      q.burn=q.frost=0;
      return;
    }
    // The first follow-up hit breaks the stone shell.
    if(q.stone&&!fatal&&p!==q&&!extra.burn){
      delete q.stone;q.stun=0;damage+=75;
      extra={...extra,stoneShatter:true};
      fx(events,'shatter',p,at,{target:q.id,weapon:'gorgon',mod:''});
    }
    // Spend a freeze only on a physical hit that made it past the shields.
    // Cold Front and the fish prime ice, never pop their own pellets or slap.
    const frozen=q.frost>0;
    if(frozen&&p!==q&&!extra.burn&&!extra.splash&&weapon!=='rime'&&weapon!=='fish'&&weapon!=='coldfront'&&
        (stats[weapon]?.blade||(weapon==='spikes'||weapon==='crusher')&&q.serial||weapon==='fists'||weapon==='bass'||stats[weapon]?.zones||weapon==='disc')&&
        (weapon!=='crossbow'||extra.direct)){
      damage+=q.serial?52:24;q.frost=0;
      kick(q,unit(p,q),5,4);
      fx(events,'magic',p,at,{weapon,mod:'web',combo:'shatter',target:q.id,...(q.serial?{primer:q.primer,radius:p.blackIce?5:3.2}:{})});
      delete q.primer;
    }
    if(!fatal&&p.leash&&p!==q&&!q.grunt&&!teammate(p,q)&&p.hp&&distance(p,q)<=22&&visible(eye(p),eye(q))){
      p.leash=false;p.tether={id:q.id,life:3.6};
      fx(events,'gearPulse',p,at,{gear:'leash',target:q.id});
    }
    if(q.survivor&&p.survivor&&p!==q){
      damage*=.35;
      extra={...extra,friendly:true};
    }
    if(q.kind==='bastion'&&zone!=='head'&&weapon!=='crusher'&&!frozen&&!extra.splash&&dot(dir(q.yaw,0),unit(q,p))>.2)damage*=.32;
    damage=max(1,Math.round(damage));
    if(q.armor>0){
      const absorbed=min(q.armor,Math.ceil(damage*.65));
      q.armor-=absorbed;damage-=absorbed;
      extra={...extra,absorbed};
      // The last point of armour breaks the vest off the fighter.
      if(q.armor<=0&&absorbed>0)fx(events,'armorBreak',q,point(q,1.25*(q.scale||1)),{target:q.id});
    }
    damage=min(q.hp,damage);
    q.hp-=damage;
    if(weapon!=='void'&&p.siphon&&q!==p&&!q.grunt&&!teammate(p,q)&&damage>0){
      const credit=(p.credit||0)+damage*15;
      p.credit=credit%100;
      if(credit>=100)supply(p,Math.floor(credit/100),'siphon',events);
    }
    const impact={target:q.id,damage,weapon,zone,direct:false,heavy:false,...extra};
    fx(events,q.grunt?'gruntHit':'hit',p,at,impact);
    if(!q.hp){
      delete q.inflated;delete q.balloons;delete q.inflator;delete q.honey;delete q.keeper;
      if(q.grunt){
        q.respawn=10;
        if(q.serial){
          if(p.survivor&&!p.waiting)p.kills++;
        }else if(!p.grunt)supply(p,20,'grunt',events);
      }else{
        q.swing=null;q.guard=false;q.aim=0;q.sprinting=false;delete q.bloom;delete q.windup;
        // Defer the recall until all simultaneous contacts resolve.
        if(q.recall){q.recalling=p.id;return;}
        q.deaths++;
        if(p!==q&&!q.survivor&&!teammate(p,q))p.kills++;
      }
      // The server chooses the impulse once. Physical limbs are cosmetic
      // and never get a vote in hit tests or player movement.
      const dir=unit(p,q);
      const kind=rig(weapon);
      const [push,up]=kind==='shotgun'?[9,6.9]:kind==='rocket'||weapon==='bomb'||weapon==='claymore'?[2,5.6]:weapon==='tnt'?[5,9]:
        weapon==='elephant'?[25,10]:weapon==='fish'?[15,14]:weapon==='hammer'?[19,10]:weapon==='sniper'?[12,4.1]:weapon==='axe'?[7,7]:
        kind==='gravity'?[0,2]:kind==='sword'?[extra.heavy?7:4,extra.heavy?7:4.6]:
        kind==='pistol'&&zone==='head'?[5.8,4.4]:[3.2,2.5];
      const impulse={x:dir.x*push,y:up+max(0,-q.vy*.75),z:dir.z*push};
      // Use the struck side in the victim’s frame, including on remote clients.
      const side=(at.x-q.x)*cos(q.yaw)-(at.z-q.z)*sin(q.yaw)<0?-1:1;
      // Tally is the victim's death count, stamped once here so every client
      // in a room seeds the same kill feed line from the same number.
      const tally=q.deaths|0;
      q.death={impulse,killer:p.id,weapon,zone,side,heavy:!!extra.heavy,tally,...(extra.stoneShatter?{stoneShatter:true}:{}),...(q.gore?{gib:true}:{})};
      fx(events,q.grunt?'gruntDeath':'death',p,at,{...impact,impulse,tally,...(q.grunt?{kind:q.kind}:{}),...(q.gore?{gib:true}:{})});
    }
  }
  // Health regen: after `delay` seconds unhurt, heal `rate` HP a second in
  // whole points up to 100.
  function regenerate(p,dt){
    const [delay,rate]=p.regen;
    p.calm=(p.calm||0)+dt;
    if(p.calm<delay||p.hp>=100){p.mend=0;return;}
    p.mend=(p.mend||0)+rate*dt;
    if(p.mend>=1){const n=Math.floor(p.mend);p.mend-=n;p.hp=min(100,p.hp+n);}
  }
  function recall(p,events){
    const from=point(p,1),attacker=p.recalling;
    Object.assign(p,p.recall,{hp:25,recalled:true,ground:true,vx:0,vy:0,vz:0,
      burn:0,frost:0,stun:0,wall:0,wallGrace:0,airTime:0,slide:false,slideTime:0,eye:1.55,
      dash:0,skid:0,drawTime:0,grapple:false,slamTime:0,slamAxe:false,impulse:0,burst:0,buffer:0});
    delete p.recall;delete p.recalling;
    fx(events,'recall',p,from,{attacker,tx:p.x,ty:p.y+1,tz:p.z});
  }
  function defends(q,d){
    return stats[q.weapon]?.blade&&q.stun<=0&&d.x*sin(q.yaw)+d.z*cos(q.yaw)<-.32;
  }
  function guard(p,q,perfect,at,events,clash=false){
    if(perfect){
      q.counter=counterWindow;
      // A successful parry cancels any residual draw or swap recovery.
      q.cd=0;
    }
    fx(events,perfect?'parry':'guard',p,at,{target:q.id,clash});
  }
  // Hit the soft serve to frost the plaza. Test the route from the rim
  // facing each victim, so the cone itself cannot swallow its own blast.
  function sundae(s,p,at,events){
    if(s.map!==21||s.sundaeUntil>s.elapsed||at.y<0||at.y>7.001)return;
    const r=hypot(at.x,at.z);
    if(abs(r-2.35)>.001&&!(r<=2.35&&abs(at.y-7)<.001))return;
    s.sundaeUntil=s.elapsed+8;
    fx(events,'magic',p,{x:0,y:.26,z:0},{mod:'frost',combo:'sundae',radius:9});
    for(const q of actors(s)){
      if(!q.hp||sameTeam(p,q))continue;
      const dist=hypot(q.x,q.z);
      if(dist<=2.35||dist>9||q.y>4)continue;
      const rim={x:q.x*2.36/dist,y:1,z:q.z*2.36/dist};
      if(!visible(rim,point(q,q.eye*.69)))continue;
      q.burn=0;q.frost=2.5;
      fx(events,'magic',p,rim,{tx:q.x,ty:q.y+.7,tz:q.z,mod:'frost',target:q.id});
    }
  }
  // Powder Keg's puck travels on the ice. A volley imparts one impulse
  // regardless of pellet count, and the puck never provides bullet cover.
  function slap(s,p,d,speed,events){
    const b=s.puck,n=hypot(d.x,d.z);
    if(n<.001||b.struck===s.elapsed)return;
    Object.assign(b,{vx:d.x*speed/n,vz:d.z*speed/n,id:p.id,contact:.09,struck:s.elapsed});
    fx(events,'environment',p,b,{kind:'puck'});
  }
  function sceneryHit(s,p,o,d,ray,events,speed=23){
    if(s.horde)horde.switchHit(s,p,o,d,ray,events);
    if(s.puck&&drumRay(o,d,s.puck)<ray.t)slap(s,p,d,speed,events);
    if(ray.wall)sundae(s,p,ray.at,events);
  }
  function skate(s,events,dt){
    const b=s.puck,rim=6.7-b.r;
    b.contact=max(0,b.contact-dt);
    b.x+=b.vx*dt;b.z+=b.vz*dt;
    const dist=hypot(b.x,b.z);
    if(dist>rim){
      const nx=b.x/dist,nz=b.z/dist,out=max(0,b.vx*nx+b.vz*nz);
      b.x=nx*rim;b.z=nz*rim;
      b.vx-=1.86*out*nx;b.vz-=1.86*out*nz;
    }
    const speed=hypot(b.vx,b.vz),drag=speed>.2?Math.exp(-dt*.55):0;
    b.vx*=drag;b.vz*=drag;
    if(b.contact)return;
    const owner=s.players[b.id];
    for(const q of actors(s)){
      if(!q.hp||q.y>.44||q.y<-.1||hypot(q.x-b.x,q.z-b.z)>b.r+R*(q.scale||1))continue;
      // A deliberate slide steals a live puck, including an opponent's.
      const skating=hypot(q.vx,q.vz);
      if(!q.grunt&&skating>3&&(q.slide||speed<8)&&
          (b.x-q.x)*q.vx+(b.z-q.z)*q.vz>0){
        slap(s,q,{x:q.vx,z:q.vz},q.slide?26:min(15,skating*1.2),events);
        break;
      }
      if(speed<8||!owner||q===owner||sameTeam(owner,q)||
          (q.x-b.x)*b.vx+(q.z-b.z)*b.vz<0)continue;
      const n={x:b.vx/speed,y:0,z:b.vz/speed};
      kick(q,n,speed*.72,6.6);
      q.frost=1.7;q.burn=0;
      hurt(owner,q,'puck',min(32,speed*1.4),events,point(q,.32),'leg',{mod:''});
      fx(events,'environment',owner,b,{kind:'puck',target:q.id});
      b.vx*=-.42;b.vz*=-.42;b.contact=.18;
      break;
    }
  }
  // The Lance bores through three bodies. Each new trace still begins at
  // the muzzle so even a thin wall between two targets stops the beam.
  function lance(s,p,o,d,poses,events){
    let skip=0;
    for(let i=0;i<3;i++){
      const ray=trace(s,o,d,p.id,46,.055,poses,skip),q=ray.victim;
      if(s.horde)horde.switchHit(s,p,o,d,ray,events);
      if(!q||i===2)magic(p,events,o,ray.at,'rime','rime',1);
      if(ray.bell)ring(s,p,events);
      if(!q){
        if(ray.wall)chip(s,p,propAt(s,ray.at),23,events);
        break;
      }
      skip|=1<<q.id;
      const hp=q.hp;
      hurt(p,q,'rime',ray.zone==='head'?33:18,events,ray.at,ray.zone,{aimed:true});
      if(q.hp&&q.hp<hp){
        q.frost=q.grunt?2.4:.85;
        if(q.grunt){
          q.primer=p.id;
          if(q.kind!=='keeper'){q.wind=0;q.ranged=false;q.stun=.68;}
        }
      }
    }
  }
  function fireRay(s,p,d,damage,events,poses,start=eye(p),bounce=false){
    const w=rig(p.weapon),mod=effect(p.weapon),ray=trace(s,start,d,p.id,stats[w].range,0,poses),q=ray.victim;
    if(trickShot(s,p,start,d,ray,events))return;
    sceneryHit(s,p,start,d,ray,events);
    fx(events,'trace',p,start,{tx:ray.at.x,ty:ray.at.y,tz:ray.at.z,bounce});
    if(ray.bell)ring(s,p,events);
    ignite(s,p,add(ray.at,d,-.024),events,.3);
    if(ray.wall){
      chip(s,p,propAt(s,ray.at),damage,events);
      fx(events,'impact',p,ray.at);
      if(!bounce&&(mod==='bank'||p.pinball||w==='prism')){
        // The intersected face is flush with one axis of the struck box.
        const axis=struckAxis(ray.at);
        if(axis){
          const out={...d,[axis]:-d[axis]};
          fireRay(s,p,out,damage*(w==='prism'?1.9:mod==='bank'?1.8:1),events,poses,add(ray.at,d,-.006),true);
        }
      }
    }
    if(!q)return;
    if(q.guard&&defends(q,d)){
      const perfect=q.guardTime<=.2;
      guard(p,q,perfect,ray.at,events);
      const pan=q.weapon==='pan';
      if(perfect||pan){
        fx(events,'trace',q,ray.at,{tx:start.x,ty:start.y,tz:start.z});
        kick(p,d,pan?-3:-.7);
        const power=pan?(perfect?1.5:.4):.72;
        hurt(q,p,pan?'pan':'sword',damage*power,events,start,'head',{reflected:true});
        return;
      }
      damage*=.32;
    }
    const close=w==='shotgun'?max(0,1-ray.t/6):0;
    if(w==='rifle'){
      if(q.markedBy!==p.id||q.markUntil<s.elapsed)q.marks=0;
      q.markedBy=p.id;q.markUntil=s.elapsed+.29;
      if(++q.marks===3){
        q.marks=0;damage+=18;kick(q,d,9,5);
        magic(p,events,ray.at,ray.at,'nova','rifle');
      }
    }
    if(w==='smg')damage*=clamp(1-(ray.t-10)/27,.54,1);
    if(w==='elephant')kick(q,d,25,6);
    if(mod==='slug'){
      kick(q,d,23,6);
      q.slamTime=.58;q.pusher=p.id;
    }
    else if(mod==='cyclone')kick(q,d,-1.75,.25);
    else if(w==='sniper')kick(q,d,8,2);
    else if(w==='smg')kick(q,d,.4);
    else kick(q,d,w==='shotgun'?.82+close*.91:1.1,close*.48);
    if(mod==='frost'){
      q.frost=min(1.5,(q.frost||0)+.42);
      if(q.serial)q.primer=p.id;
    }
    if(mod==='dragon'){q.burn=2;q.burner=p.id;}
    const prev=q.hp;
    hurt(p,q,p.weapon,damage*stats[w].zones[ray.zone],events,ray.at,ray.zone,{aimed:true,bounce});
    if(mod==='knell'&&prev>q.hp){
      const center=point(q,q.eye*.7);
      fx(events,'flare',p,center,{radius:3.6});
      for(const a of actors(s)){
        if(!a.hp||a===q||distance(center,point(a,a.eye*.7))>3.6||!visible(center,point(a,a.eye*.7)))continue;
        kick(a,unit(q,a),6,2);
        hurt(p,a,p.weapon,a===p?11:31,events,point(a,a.eye*.7),'body');
      }
    }
    if(mod==='leech'&&prev>q.hp){
      magic(p,events,ray.at,point(p,1));
      heal(p,Math.ceil((prev-q.hp)*.63),events);
      if(q.hp<40)kick(q,d,-12,3);
    }
    if(mod==='frost'&&q.frost>1.4)q.stun=max(q.stun,.24);
    if(w==='elephant'&&!bounce){
      // Continue the same ray beyond the first body. Cover still stops the round.
      const origin=add(ray.at,d,1.52*(q.scale||1));
      if(visible(ray.at,origin))fireRay(s,p,d,damage*.74,events,poses,origin,true);
    }
    if(mod==='arc'){
      const center=point(q,1);
      const nearby=actors(s).filter(a=>a!==q&&a!==p&&a.hp&&!teammate(p,a)&&distance(q,a)<7&&visible(center,point(a,1)));
      const victim=nearby.sort((a,b)=>distance(q,a)-distance(q,b))[0];
      if(victim){
        magic(p,events,center,point(victim,1));
        hurt(p,victim,p.weapon,17,events);
      }
    }
  }
  function stopSwing(p,progress){
    const a=p.swing;
    if(!a)return;
    a.blocked=true;a.stop=clamp(progress,0,1);
    p.combo=p.comboTime=0;
  }
  // A cut has three stages. During contact, sweep from the previous blade
  // angle to the current one, stopping at cover or a competing active blade.
  function sweep(s,p,dt,events){
    const a=p.swing;
    if(!a||!p.hp||p.bind)return;
    const last=a.t;
    a.t+=dt*(a.hand==null?1:4);
    if(a.t>=a.total){p.swing=null;return;}
    if(a.blocked||a.t<=a.windup||last>=a.windup+a.active)return;
    const axe=a.weapon==='axe',blade=stats[a.weapon].blade;
    const reach=(a.reach??stats[a.weapon].range)+(a.counter?.42:0);
    const from=max(0,(last-a.windup)/a.active),to=min(1,(a.t-a.windup)/a.active);
    if(from===0){
      if(blade){
        if(a.leap){
          // A leaping attack lands a shockwave even if the blade misses.
          p.slamAxe=true;p.vy=-23;p.ground=false;
          kick(p,dir(p.yaw,0),5);
        }else kick(p,dir(p.yaw,0),a.weapon==='rapier'?a.counter?11:5:a.counter?6:a.heavy?4:2.8);
        if(a.weapon==='hammer'){
          const at=point(p,.52),axis=dir(p.yaw,0);
          const far=add(at,axis,min(walls(at,axis,12),bellRay(at,axis,0),a.heavy?12:8));
          magic(p,events,at,far,'quake',a.weapon);
          for(const q of actors(s)){
            const mid=point(q,q.eye*.56),gap=distance(at,mid);
            if(!q.hp||q===p||sameTeam(p,q)||gap>distance(at,far)||!visible(at,mid))continue;
            if(distance(mid,add(at,axis,gap))>(a.heavy?2.3:1.3))continue;
            // A remote shockwave never double-hits a target inside the head's reach.
            if(gap<reach+(a.counter?.48:0))continue;
            a.hit.push(q.id);
            kick(q,axis,14,10);
            hurt(p,q,a.weapon,a.heavy?62:36,events,mid,'leg',{heavy:true});
          }
        }
        if(a.weapon==='phasedagger'&&!a.counter){
          blink(s,p,dir(p.yaw,0),a.heavy?8:5.5,events);
          p.impulse=.2;
        }
        if(a.weapon==='quakemaul'){
          magic(p,events,point(p,.2),undefined,'quake',a.weapon);
          for(const q of actors(s)){
            if(!q.hp||q===p||sameTeam(p,q)||distance(p,q)>(a.heavy?7:3.8)||!visible(eye(p),point(q,1)))continue;
            if(q.guard)continue;
            kick(q,unit(p,q),a.heavy?13:4,a.heavy?14:4);
            hurt(p,q,a.weapon,a.heavy?36:14,events,point(q,1),'body',{heavy:a.heavy});
          }
        }
        fx(events,'slash',p,eye(p),{index:a.index,heavy:a.heavy,counter:a.counter});
      }
    }
    const samples=Math.ceil((to-from)*48),o=muzzle(p,a.hand);
    for(let j=1;j<=samples;j++){
      const t=from+(to-from)*j/samples;
      const thrust=['rapier','rings','drill','trident'].includes(a.weapon);
      const yaw=(.5-t)*a.side*(thrust?.26:a.weapon==='fan'?2.92:a.weapon==='whip'?1.38:axe?a.heavy?.4:2.55:a.heavy?.8:blade?1.98:.84);
      const rise=axe&&a.side<0;
      const pitch=(.5-t)*(thrust?.21:a.heavy?.84:rise?-.4:axe?.2:blade?.52:.15)-(a.leap?.29:.083);
      const d=dir(p.yaw+yaw,p.pitch+pitch);
      const ray=trace(s,o,d,p.id,reach,.09),q=ray.victim;
      if(s.puck&&!a.puck&&drumRay(o,d,s.puck)<ray.t){
        a.puck=true;slap(s,p,dir(p.yaw,0),27,events);
      }
      // Every ray stops at cover, but the far edge of the damage fan is
      // not solid steel. Only a close obstruction ahead catches the swing.
      if(ray.wall)sundae(s,p,ray.at,events);
      const cover=ray.wall&&propAt(s,ray.at);
      if(cover&&a.weapon==='drill'){
        chip(s,p,cover,165,events);
        if(!s.integrity[cover.slot])continue;
      }else if(cover&&abs(yaw)<=.45)chip(s,p,cover,axe||a.weapon==='hammer'?100:a.damage,events);
      else if(ray.wall&&(abs(yaw)>.29||ray.t>(axe?1.34:blade?1.28:.87)))continue;
      if(ray.bell||ray.wall){
        if(ray.bell)ring(s,p,events);
        stopSwing(p,t);
        fx(events,'impact',p,ray.at,{heavy:a.heavy});
        kick(p,d,-1.6);
        return;
      }
      if(!q||a.hit.includes(q.id)) continue;
      a.hit.push(q.id);
      const b=q.swing;
      // Include both windup and recovery for delayed peers.
      const clash=blade&&b&&stats[b.weapon].blade&&!b.blocked&&!b.hit.includes(p.id);
      if(defends(q,d)&&(q.guard||clash)){
        const perfect=q.guard&&q.guardTime<=.22;
        guard(p,q,perfect,ray.at,events,!!clash);
        if(clash&&p.ground&&q.ground&&distance(p,q)<3.2&&!p.bindDelay&&!q.bindDelay){
          for(const [u,v] of [[p,q],[q,p]]){
            u.bind={other:v.id,taps:0,left:1.4,held:true,delay:0};
            u.swing=null;u.guard=u.sprinting=false;u.vx=u.vz=u.vy=u.buffer=u.counter=0;
          }
          return;
        }
        // Stagger in place on a parry so the defender can answer in reach.
        kick(p,d,perfect?-4.2:-5,1.2);kick(q,d,perfect?.35:clash?5:2,1);
        stopSwing(p,t);
        if(clash)stopSwing(q,(b.t-b.windup)/b.active);
        if(perfect){p.stun=.3;p.cd=max(p.cd,.46);}
        else if(a.heavy&&!clash){
          q.guard=false;q.stun=.27;
          hurt(p,q,a.weapon,20,events,ray.at,ray.zone,{aimed:true,heavy:true});
        }
        return;
      }
      if(a.weapon==='guitar')p.amp=min(3,(p.amp||0)+1);
      if(a.weapon==='rings'&&a.heavy)kick(q,d,7,9);
      if(a.weapon==='fish'){
        const sideways=dir(p.yaw-a.side*.88,0);
        kick(q,sideways,a.heavy?28:19,7);
        q.frost=.63;
        magic(p,events,ray.at,ray.at,'frost','fish');
      }
      if(a.weapon==='whip'&&whipGrowth(p,q,events,ray.at))continue;
      if(a.weapon==='pan')kick(q,d,5,7);
      if(a.weapon==='trident'&&ray.t>3.18)kick(q,d,-11,2);
      if(a.weapon==='hammer')kick(q,d,19,8);
      const force=a.shove?13:a.heavy?12:a.counter?8:blade?4:3;
      kick(q,d,force,a.shove?4:a.heavy?4.8:1.2);
      const tip=a.weapon==='flail'&&ray.t>=2.72||a.weapon==='whip'&&ray.t>=5.4,prev=q.hp;
      if(a.weapon==='whip')magic(p,events,o,ray.at,'web','whip',1);
      if(tip)kick(q,d,9,6);
      const bleed=a.weapon==='souleater'?Math.round((100-p.hp)*.33):0;
      hurt(p,q,a.weapon,a.shove?15:a.damage+bleed+(tip?38:a.weapon==='trident'&&ray.t>3.18?27:0),events,ray.at,ray.zone,{aimed:true,heavy:a.heavy||tip,counter:a.counter});
      if(a.weapon==='souleater'&&prev>q.hp){
        magic(p,events,ray.at,point(p,1));
        heal(p,Math.ceil((prev-q.hp)*.58),events);
      }
    }
  }
  function nova(s,p,events,ice){
    const at=point(p,.45),radius=ice?7:4.8,mod=ice?'frost':'quake',weapon=ice?'tome':'axe';
    magic(p,events,at,at,mod,weapon);
    for(const q of actors(s)){
      if(!q.hp||p===q||sameTeam(p,q))continue;
      const center=point(q,q.eye*.65),len=distance(at,center);
      if(len>radius||!visible(at,center))continue;
      const strength=1-len/radius;
      if(ice)q.frost=1.5;
      kick(q,unit(at,center),ice?6:7*strength,ice?2:6+5*strength);
      magic(p,events,at,center,mod,weapon);
      hurt(p,q,weapon,ice?24:18+22*strength,events,center,'body',{heavy:!ice,mod});
    }
  }
  function gravity(s,p,d,pull,events,shot,o){
    const range=stats.gravity.range;
    const ray=trace(s,o,d,p.id,range);
    if(!pull)sceneryHit(s,p,o,d,ray,events,27);
    if(ray.bell) ring(s,p,events);
    if(ray.wall&&!pull)chip(s,p,propAt(s,ray.at),49,events);
    const field=(a,action,target)=>fx(events,'field',p,o,{tx:a.x,ty:a.y,tz:a.z,action,target});
    let caught=false;
    // Give a return priority over grabbing the shooter as well.
    for(const r of s.rockets){
      const n=unit(o,r);
      if(r.id===p.id||sameTeam(p,s.players[r.id])||distance(o,r)>range||dot(d,n)<.78||!visible(o,r))continue;
      const owner=s.players[r.id];
      const returnAt=point(owner,owner.eye*.78);
      const aim=pull&&owner.hp&&distance(r,returnAt)>.05?unit(r,returnAt):d;
      const speed=stats[r.weapon||'rocket'].speed*1.22;
      Object.assign(r,{id:p.id,passed:0,returned:true,vx:aim.x*speed,vy:aim.y*speed,vz:aim.z*speed});
      field(r,'return');fx(events,'return',p,r);
      caught=true;
    }
    if(caught){kick(p,d,-3);return;}
    const mod=effect(p.weapon);
    if(pull&&mod==='warp'){blink(s,p,d,9,events);return;}
    const nova=!pull&&mod==='nova';
    if(nova){
      magic(p,events,o);
      for(const b of s.fields){
        if(distance(o,b)<7&&visible(o,b)){magic(p,events,o,b,mod,p.weapon,1);b.life=0;}
      }
    }
    if(!pull&&(mod==='void'||mod==='web')){
      const at=add(o,d,clamp(ray.t-.11,.01,10));
      trap(s,p,at,mod,p.weapon);
      magic(p,events,o,at,mod,p.weapon,1);
    }
    for(const q of actors(s)){
      if(q.id===p.id||!q.hp||sameTeam(p,q))continue;
      const center=point(q,q.eye*.8), n=unit(o,center),len=distance(o,center);
      if((nova?len>8:len>range||q!==ray.victim&&dot(d,n)<.885)||!visible(o,center))continue;
      caught=true;
      field(center,pull?'pull':'push',q.id);
      q.slamTime=q.drawTime=0;
      if(pull){
        q.vx*=.18;q.vz*=.18;q.vy*=.2;
        kick(q,n,-clamp((len-1.6)*3.8,2,26),3.5);
        q.drawTime=.56;q.anchor=o;q.grapple=false;
      }else{
        const force=29-len*.77;
        kick(q,{x:n.x,y:max(0,d.y)*.65,z:n.z},force,4+force*.12);
        q.slamTime=.48;q.pusher=p.id;
      }
      hurt(p,q,p.weapon,pull?14:29,events,center,'body',{pull});
    }
    if(!pull){
      recoil(p,d,shot,7,7,10.5);
      if(!caught)field(ray.at,'push');
    }else if(!caught){
      if(ray.wall&&ray.t>2.1){
        kick(p,d,13,3);
        p.drawTime=.24;p.anchor=add(ray.at,d,-.025);p.grapple=true;
        field(p.anchor,'grapple');fx(events,'grapple',p,p.anchor);
      }else field(ray.at,'miss');
    }
  }
  const thrustPower={pistol:6.5,smg:1.6,rifle:2.4,disc:5.5,shuriken:1.1,knife:2.7,tome:3.8,flask:3,crossbow:6,minigun:1.35,wand:3,staff:5,bomb:3.5,storm:3};
  function thrustShot(p,d,shot,secondary){
    const w=rig(p.weapon);
    const push=thrustPower[w]*(secondary&&(w==='knife'||w==='disc')?2:1);
    if(push)recoil(p,d,shot,push,push,push);
  }
  // Replay the recoil immediately while waiting for the server to validate
  // the actual shot. No client-side projectiles, damage or ammo changes.
  function predict(p,input,dt=TICK,events,fields,players,cycleTime){
    move(p,input,dt,events,fields,players,cycleTime);
    if(!p.hp||p.bind)return;
    popPlug(p,input,events);
    coolWeapon(p,dt);
    if(p.shieldUp||p.cuffed||p.relic?.drawn||p.stone)return;
    if(p.weapon==='minigun'){
      p.spin=clamp((p.spin||0)+dt*(input.alt||input.fire?3.25:-1.4),0,1);
      if(p.spin<1||!input.fire)return;
    }
    if(p.weapon==='knife'||p.windup){
      // Mirror the authoritative windup so a wound thrower's slower walk is
      // predicted, not corrected a round trip later.
      const ammo=p.ammo<0?Infinity:p.ammo-(p.replaySpent||0);
      const swap=input.swap&&p.backup&&p.backup!=='fists';
      if(!p.windup){
        if(p.cd>EPS||p.stun>0||swap||ammo<=0||!input.fire&&!input.alt)return;
        p.windup={t:0,alt:!!input.alt&&ammo>=3};
        return;
      }
      if(p.weapon!=='knife'||p.stun>0||swap||ammo<=0){delete p.windup;return;}
      p.windup={...p.windup,t:p.windup.t+dt*(p.arms?4:1)};
      const held=p.windup.alt?input.alt:input.fire;
      if(p.windup.t+EPS<stats.knife.windup){if(!held)delete p.windup;return;}
      p.windup.ready=true;
      if(held)return;
      const secondary=p.windup.alt&&ammo>=3;
      delete p.windup;
      if(p.zeroG)thrustShot(p,dir(p.yaw,p.pitch),{},secondary);
      if(p.ammo>0)p.replaySpent=(p.replaySpent||0)+(secondary?3:1);
      p.cd=secondary?.58:stats.knife.cd;
      stagger(p);
      return;
    }
    if(input.alt&&!p.cd&&!p.stun&&!input.swap&&(p.weapon==='drill'||p.weapon==='fan'&&!p.fanned)){
      bladeMove(p,p.weapon);stagger(p);return;
    }
    if(!p.zeroG&&p.weapon!=='bass'||p.cd>EPS||p.stun||input.swap)return;
    // Only count unconfirmed shots since the last snapshot. Replaying a
    // held trigger with one round left must not invent a second impulse.
    const ammo=p.ammo<0?Infinity:p.ammo-(p.replaySpent||0);
    if(ammo<=0)return;
    const w=rig(p.weapon),info=stats[w];
    const triple=w==='knife'||w==='disc'||w==='tome';
    const secondary=!!input.alt&&(!triple||ammo>=3);
    if(!input.fire&&!(input.alt&&['bass','knife','disc','flask','bomb','tome','mortar','storm','wand','staff','blower'].includes(w))&&!(w==='rifle'&&p.burst))return;
    const d=dir(p.yaw,p.pitch);
    if(w==='gravity'&&secondary)return; // Pull depends on what the authoritative trace catches.
    const push={elephant:21,mortar:13,shotgun:17,rocket:8.7,sniper:17,gravity:10.5}[w];
    if(w==='bass'){
      if(secondary)kick(p,dir(p.yaw,0),-5,14);
      else recoil(p,d,{},5,5,12);
    }else if(w==='blower')kick(p,d,secondary?.53:-1.08);
    else if(push)recoil(p,d,{},push,push,push);
    else if(thrustPower[w])thrustShot(p,d,{},secondary);
    else return;
    if(p.ammo>0)p.replaySpent=(p.replaySpent||0)+(secondary&&triple?3:1);
    p.cd=secondary?({bass:1.08,disc:.83,knife:.58,tome:1.47,storm:.91}[w]||info.cd):info.cd;
    if(w==='rifle'){
      p.burst=ammo>1?(p.burst||3)-1:0;
      if(p.burst)p.cd=5/60;
    }
    stagger(p);
  }
  function deploy(s,p,at,weapon,events,hand){
    if(!at)return;
    const config={orbit:[5,5],chrono:[4.5,3.6],spring:[1.6,9],tar:[3.8,10],flask:[3.25,4]};
    const [radius,life]=config[weapon];
    if(weapon==='orbit'||weapon==='chrono')s.fields=s.fields.filter(b=>b.weapon!==weapon||b.id!==p.id||
      hand!=null&&(b.hand??0)!==hand);
    if(s.fields.length>=24)s.fields.shift();
    const field={...point(at),id:p.id,weapon,radius,life,...(hand!=null?{hand}:{})};
    s.fields.push(field);
    fx(events,'deploy',p,at,{weapon,radius});
    if(weapon==='tar'&&s.fields.some(b=>b.weapon==='flask'&&distance(at,b)<radius+b.radius&&visible(at,b)))ignite(s,p,at,events,0);
    if(weapon==='flask')ignite(s,p,at,events,radius);
  }
  // Fire propagates only across connected, unobstructed slicks. Credit the
  // shooter who set the oil alight, even if it was laid by a different player.
  function ignite(s,p,at,events,radius){
    for(const b of s.fields){
      if(b.weapon!=='tar'||distance(at,b)>b.radius+radius||abs(at.y-b.y)>radius+.65||!visible(at,b))continue;
      b.weapon='flask';b.life=5;b.id=p.id;
      fx(events,'deploy',p,b,{weapon:'flask',radius:b.radius});
      ignite(s,p,b,events,b.radius);
    }
  }
  function floorAt(at){
    const down={x:0,y:-1,z:0},h=min(walls(at,down,Infinity,true),bellRay(at,down,0));
    if(!Number.isFinite(h))return null;
    return add(at,down,max(0,h-.075));
  }
  // Clip the beam to the actual hit. A field visible through a doorway
  // still needs an unobstructed route from the beam to its centre.
  // The hourglass holds every travelling attack, spells included. Return the
  // distance at which a ray of length t enters a live stasis field, if it does.
  function stasis(s,o,d,t){
    let best;
    for(const b of s.fields){
      if(b.weapon!=='chrono'||!(b.life>0))continue;
      const along=(b.x-o.x)*d.x+(b.y-o.y)*d.y+(b.z-o.z)*d.z;
      const gap=distance(o,b)**2-along*along,r2=b.radius*b.radius;
      if(gap>=r2)continue;
      const entry=max(0,along-Math.sqrt(r2-gap));
      if(entry<t&&(best===undefined||entry<best)&&visible(add(o,d,entry),b))best=entry;
    }
    return best;
  }
  function spellHeld(s,p,o,d,t,mod,w,events){
    const held=stasis(s,o,d,t);
    if(held===undefined)return false;
    const at=add(o,d,held);
    magic(p,events,o,at,mod,w,1);
    magic(p,events,at,at,'void','chrono');
    return true;
  }
  function beamContact(o,d,t,b){
    const at=add(o,d,clamp((b.x-o.x)*d.x+(b.y-o.y)*d.y+(b.z-o.z)*d.z,0,t));
    if(distance(at,b)<b.radius&&visible(at,b))return at;
  }
  function waterContact(s,p,o,d,ray,secondary){
    const y=Arena.floodHeight(s);
    if(!y)return;
    const foot=secondary?p:ray.victim;
    if(foot&&Arena.inFlood(s,foot))return {x:foot.x,y,z:foot.z};
    if(secondary||d.y>=0)return;
    const t=(y-o.y)/d.y;
    if(t<0||t>ray.t)return;
    const at=add(o,d,t);
    if(Arena.inFlood(s,point(at,-.001)))return at;
  }
  // A field touching the discharge acts as a conductor. Spread along
  // overlapping fields, but never hit an actor twice or arc through cover.
  function discharge(s,p,o,d,events,secondary,poses){
    const ray=trace(s,o,d,p.id,stats.storm.range,.15,poses);
    if(!secondary)sceneryHit(s,p,o,d,ray,events);
    const hit=secondary?o:ray.at,seed=secondary?6:1.45;
    const wave=[{at:hit,r:seed}],used=new Set(),water=waterContact(s,p,o,d,ray,secondary);
    if(!secondary){
      magic(p,events,o,hit,'arc','storm',1);
      // Conduct even when the beam goes clean through a suspended field.
      for(const b of s.fields){
        const entry=beamContact(o,d,ray.t,b);
        if(entry)wave.push({at:entry,r:0});
      }
    }
    if(!secondary&&ray.wall)chip(s,p,propAt(s,ray.at),32,events);
    if(!secondary&&ray.bell)ring(s,p,events);
    for(const {at,r} of wave){
      ignite(s,p,at,events,r);
      for(const b of s.fields){
        if(used.has(b)||distance(b,at)>b.radius+r||!visible(b,at))continue;
        used.add(b);
        wave.push({at:b,r:b.radius+.72});
        magic(p,events,at,b,'arc','storm');
        // Discharging a time bubble releases the entire volley at once.
        if(b.weapon==='chrono')b.life=0;
      }
    }
    for(const q of actors(s)){
      if(!q.hp||q===p||sameTeam(p,q))continue;
      const center=point(q,q.eye*.68),direct=!secondary&&q===ray.victim;
      const origin=wave.find(a=>distance(center,a.at)<a.r&&visible(center,a.at));
      if(!origin&&!direct){
        if(!water||!Arena.inFlood(s,q))continue;
        const foot={x:q.x,y:water.y,z:q.z};
        if(distance(foot,water)>14||!visible(water,foot))continue;
        fx(events,'magic',p,water,{mod:'arc',combo:'conduct',target:q.id,tx:q.x,ty:water.y,tz:q.z});
        hurt(p,q,'storm',19,events,foot,'leg');
        continue;
      }
      magic(p,events,origin?.at||hit,center,'arc','storm',origin?.at===o?1:0);
      const power=secondary?37:direct?stats.storm.damage:15;
      kick(q,unit(o,center),secondary?11:1.5,secondary?5:0);
      hurt(p,q,'storm',power*(q.guard?.38:1),events,direct?hit:center,direct?ray.zone:'body',{direct});
    }
  }
  function fieldsStep(s,dt,events){
    for(let i=s.fields.length-1;i>=0;i--){
      const b=s.fields[i];
      b.life-=dt;
      if(b.weapon==='crossbow'){
        const target=actors(s).find(q=>q.id===b.target);
        if(target?.hp)Object.assign(b,point(target,target.eye*.65));
        if(b.life<EPS){
          const p=s.players[b.id];
          fx(events,'boom',p,b,{weapon:'crossbow',mod:'',dx:0,dy:-1,dz:0});
          ignite(s,p,b,events,3.2);
          for(const q of actors(s)){
            const mid=point(q,q.eye*.65),len=distance(mid,b);
            if(!q.hp||sameTeam(p,q)||len>4||!visible(mid,b))continue;
            const strength=1-len/4;
            kick(q,unit(b,mid),13*strength,7*strength);
            hurt(p,q,'crossbow',42*strength*(p===q?.36:1),events,mid,'body',{mod:'',heavy:true});
          }
        }
      }
      if(b.life<EPS){s.fields.splice(i,1);continue;}
      if(b.weapon!=='flask')continue;
      b.pulse=(b.pulse||0)-dt;
      if(b.pulse>EPS)continue;
      b.pulse=.33;
      const p=s.players[b.id];
      for(const q of actors(s)){
        if(!q.hp||sameTeam(p,q)||abs(q.y-b.y)>1.35||distance(b,q)>b.radius||!visible(b,point(q,.65)))continue;
        hurt(p,q,'flask',stats.flask.damage*(q===p?.5:1),events,point(q,.35),'leg',{mod:'',burn:true});
      }
    }
  }
  function gust(s,p,o,d,pull,events){
    const cone=at=>{
      const gap=distance(o,at);
      return gap<13&&dot(d,unit(o,at))>.78&&visible(o,at)?1-gap/15:0;
    };
    const end=add(o,d,walls(o,d,13));
    magic(p,events,pull?end:o,pull?o:end,'cyclone','blower',pull?-1:1);
    kick(p,d,pull?.53:-1.08);
    for(const q of actors(s)){
      if(!q.hp||q===p||sameTeam(p,q))continue;
      const at=point(q,q.eye*.65),wind=cone(at);
      if(!wind)continue;
      kick(q,d,(pull?-6:8)*wind,wind*1.58);
      hurt(p,q,'blower',pull?2:6,events,at);
    }
    for(const r of s.rockets){
      if(!cone(r)||r.suspended||sameTeam(p,s.players[r.id]))continue;
      const speed=stats[r.weapon||'rocket'].speed,n=pull?unit(r,o):d;
      if(!pull){r.id=p.id;r.returned=true;r.passed=0;}
      r.vx=n.x*speed;r.vy=n.y*speed;r.vz=n.z*speed;
    }
    for(const b of s.fields){
      if(!['tar','flask','chrono','orbit'].includes(b.weapon)||!cone(b))continue;
      const at=add(b,pull?unit(b,o):d,pull?1:1.45);
      if(b.weapon==='tar'||b.weapon==='flask')at.y=b.y;
      if(visible(b,at))Object.assign(b,at);
    }
  }
  // Heat ruptures one exposed Drift Coil per shot. The pulse is kinetic:
  // ride it yourself, or bank a captured volley against its original owner.
  function rupture(s,p,o,d,ray,events){
    let b,nearest=Infinity;
    for(const field of s.fields){
      if(field.weapon!=='orbit'||field.life<=0)continue;
      const at=beamContact(o,d,ray.t,field);
      if(!at)continue;
      const along=(field.x-o.x)*d.x+(field.y-o.y)*d.y+(field.z-o.z)*d.z;
      const entry=max(0,along-Math.sqrt(max(0,field.radius**2-distance(add(o,d,along),field)**2)));
      if(entry<nearest){nearest=entry;b=field;}
    }
    if(!b)return;
    b.life=0;
    const radius=b.radius;
    const affected=[];
    fx(events,'magic',p,b,{mod:'nova',combo:'rupture',radius,affected});
    for(const field of s.fields){
      if(field.weapon==='chrono'&&distance(b,field)<radius+field.radius&&visible(b,field)){
        field.life=0;
        magic(p,events,b,field,'void','chrono');
      }
    }
    for(const r of s.rockets){
      if(sameTeam(p,s.players[r.id])||distance(b,r)>=radius||!visible(b,r))continue;
      const n=distance(r,b)<.08?d:unit(b,r),v=stats[r.weapon||'rocket'].speed*1.22;
      Object.assign(r,{id:p.id,passed:0,returned:true,vx:n.x*v,vy:n.y*v,vz:n.z*v});
    }
    for(const q of actors(s)){
      if(!q.hp||sameTeam(p,q))continue;
      const at=point(q,q.eye*.63),strength=1-distance(b,at)/radius;
      if(strength<=0||!visible(b,at))continue;
      const n=unit(b,at);
      kick(q,{...n,y:max(0,n.y)*.38},12+10*strength,7+6*strength);
      affected.push(q.id);
      fx(events,'pressure',p,b,{target:q.id,strength:.45+.55*strength});
    }
  }
  function castSpell(s,p,o,d,w,secondary,events){
    const info=stats[w],ray=trace(s,o,d,p.id,info.range,.22),q=ray.victim;
    if(!secondary)sceneryHit(s,p,o,d,ray,events);
    const mod={wand:'swarm',scroll:'warp',staff:'frost',microwave:'dragon'}[w];
    if(w==='scroll'&&secondary){
      blink(s,p,d,10,events);
      magic(p,events,o,eye(p),'warp',w);return;
    }
    if(w==='wand'&&secondary){
      for(const r of s.rockets){
        if(r.id===p.id||sameTeam(p,s.players[r.id])||distance(o,r)>14||!visible(o,r))continue;
        const caster=s.players[r.id],axis=caster.hp?unit(r,eye(caster)):d;
        Object.assign(r,{weapon:'tome',mod:'',id:p.id,passed:0,returned:true,life:1.5,vx:axis.x*20,vy:axis.y*20,vz:axis.z*20});
        magic(p,events,o,r,'swarm',w,1);
      }
      magic(p,events,o,o,'swarm',w);return;
    }
    if(secondary&&(w==='staff'||w==='microwave')){
      const ice=w==='staff';
      magic(p,events,point(p,1),point(p,1),ice?'frost':'nova',w);
      for(const a of actors(s)){
        if(!a.hp||a===p||sameTeam(p,a)||distance(p,a)>info.range||!visible(o,point(a,1)))continue;
        if(ice?!a.frost:!(a.cookUntil>s.elapsed))continue;
        const power=ice?71:12+a.cooked*9;
        a.frost=a.cooked=a.cookUntil=0;
        magic(p,events,o,point(a,1),ice?'frost':'nova',w,1);
        kick(a,unit(p,a),ice?10:15,9);
        hurt(p,a,w,power,events,point(a,1),'body',{heavy:true});
      }
      return;
    }
    // The microwave is the counter: its rupture breaks the field instead.
    if(w!=='microwave'&&spellHeld(s,p,o,d,ray.t,mod,w,events))return;
    if(ray.wall)chip(s,p,propAt(s,ray.at),info.damage,events);
    magic(p,events,o,ray.at,mod,w,1);
    if(w==='microwave'){
      rupture(s,p,o,d,ray,events);
      ignite(s,p,add(ray.at,d,-.1),events,1);
    }
    if(ray.bell)ring(s,p,events);
    if(!q||q.guard&&defends(q,d))return;
    if(w==='scroll'){
      if(!q.grunt&&!q.bind&&!q.shieldUp&&!q.bubble&&canTravel(p,q)&&canTravel(q,p)){
        const start=point(p),from=eye(q);
        Object.assign(p,point(q));Object.assign(q,start);
        for(const a of [p,q]){a.drawTime=a.slideTime=a.wall=0;a.ground=false;}
        magic(q,events,from,eye(q),'warp',w);
      }
    }else if(w==='staff'){
      q.frost=2.35;q.burn=0;
      if(q.serial)q.primer=p.id;
    }else if(w==='wand'){
      // Rotate the victim's inertia, never their camera.
      const side=(p.ammo%2?1:-1)*1.14;
      kick(q,dir(p.yaw+side,0),14,11);
      q.burn=0;q.frost=1.4;
    }else{
      q.cooked=min(8,(q.cookUntil>s.elapsed?q.cooked:0)+1);
      q.cookUntil=s.elapsed+1.6;
    }
    hurt(p,q,w,info.damage,events,ray.at,ray.zone,{aimed:true,direct:true});
  }
  // A cast is one committed action, independent of trigger release and
  // fire-rate perks. Resolve once at release. The trailing arc is cosmetic.
  function castBloom(s,p,events,dt){
    if(!p.hp){delete p.bloom;return;}
    const b=p.bloom,{windup,stream,cd,range,damage}=stats.bloom;
    const before=b.age;
    b.age+=dt*(b.hand==null?1:4);
    if(b.age+EPS>=cd){
      delete p.bloom;
      p.cd=0;
      if(s.training){refill(p);fx(events,'draw',p);}
      else if(!p.ammo)stowEmpty(p,events);
      return;
    }
    if(b.age+EPS>=windup+stream){
      if(before+EPS<windup+stream){
        delete b.at;
        fx(events,'crumble',p,eye(p));
      }
      return;
    }
    if(b.at||b.age+EPS<windup||s.phase!=='live')return;
    const o=muzzle(p,b.hand),d=dir(p.yaw,p.pitch);
    fx(events,'shoot',p,o);
    const ray=trace(s,o,d,p.id,range,.13);
    b.at=ray.at;
    if(ray.victim)hurt(p,ray.victim,'bloom',damage,events,ray.at,ray.zone,{aimed:true,direct:true});
  }
  // Even with a shoulder touching a thin wall, start on this side of cover.
  function muzzle(p,hand){
    const o=eye(p);
    if(hand==null)return o;
    const side=dir(p.yaw+Math.PI/2,0);
    const at=add(point(o,hand<2?-.04:-.38),side,hand%2?.19:-.19);
    return visible(o,at)?at:o;
  }
  function resonance(s,p,o,d,events,radial,charge=0){
    const guitar=p.weapon==='guitar',rings=p.weapon==='rings';
    const reach=rings?5:guitar?7+charge*2:radial?7:stats.bass.range;
    const cone=at=>distance(o,at)<reach&&(radial||dot(d,unit(o,at))>(guitar?.69:.88))&&visible(o,at);
    const end=add(o,d,walls(o,d,reach));
    sundae(s,p,end,events);
    if(s.puck&&cone(s.puck))slap(s,p,radial?unit(o,s.puck):d,28,events);
    const at=radial?point(p,.15):end;
    fx(events,'wave',p,o,{tx:at.x,ty:at.y,tz:at.z,radial,reach,charge});
    if(bellRay(o,d,0)<distance(o,end))ring(s,p,events);
    if(s.integrity)for(const b of Arena.at(s.map).props){
      if(s.integrity[b.slot]&&distance(o,b)<reach&&(radial||dot(d,unit(o,b))>.88)){
        const n=unit(o,b),hit=add(o,n,walls(o,n,distance(o,b)));
        if(propAt(s,hit)===b)chip(s,p,b,guitar?40+charge*20:32,events);
      }
    }
    for(const q of actors(s)){
      if(!q.hp||q===p||sameTeam(p,q))continue;
      const at=point(q,q.eye*.7);
      if(!cone(at))continue;
      const n=unit(o,at),strength=1-distance(o,at)/reach;
      const blocked=q.guard&&defends(q,n),force=(blocked?.25:1)*(rings?17:guitar?9+6*charge:12+12*strength);
      kick(q,{...n,y:max(0,n.y)*.38},force,blocked?1:radial?10:4);
      const damage=rings?15:guitar?22+20*charge:radial?32:stats.bass.damage*(.65+.55*strength);
      hurt(p,q,p.weapon,damage*(blocked?.25:1),events,at,'body',{heavy:radial||charge>0});
    }
    // Shock waves knock incoming ordnance away. The braces aim it back
    // at the original shooter, even if the player is facing elsewhere.
    for(const r of s.rockets){
      const owner=s.players[r.id];
      if(owner===p||sameTeam(p,owner)||r.suspended||!cone(r))continue;
      const n=rings&&owner.hp?unit(r,eye(owner)):radial?unit(o,r):d;
      const v=stats[r.weapon||'rocket'].speed;
      Object.assign(r,{id:p.id,passed:0,returned:true,vx:n.x*v,vy:n.y*v,vz:n.z*v});
      fx(events,'return',p,r);
    }
  }
  function whipGrowth(p,q,events,at){
    if(q.kind!=='gimp')return false;
    q.swell=min(2.35,(q.swell||1)+.45);
    fx(events,'swell',p,at,{target:q.id,size:q.swell});
    return true;
  }
  function hook(s,p,o,d,events){
    const ray=trace(s,o,d,p.id,14,.15),q=ray.victim;
    magic(p,events,o,ray.at,'web','whip',1);
    if(q){
      if(whipGrowth(p,q,events,ray.at))return;
      if(q.guard&&defends(q,d)){guard(p,q,false,ray.at,events);return;}
      const axis=unit(q,p);
      kick(q,axis,min(28,3*ray.t),5);
      hurt(p,q,'whip',18,events,ray.at,ray.zone,{aimed:true,pull:true});
    }else if((ray.wall||ray.bell)&&ray.t>2){
      p.grapple=true;p.drawTime=.46;p.anchor=add(ray.at,d,-.05);
      kick(p,d,13,8);fx(events,'grapple',p,p.anchor);
    }
  }
  function snapshot(s,p,o,d,events,poses,rewind){
    if(rewind){
      const at=p.photo;
      delete p.photo;
      const q=at&&actors(s).find(q=>q.id===at.id&&q.hp);
      if(!q||q.recalled!==at.recalled||q.bind||q.bubble||q.shieldUp||sameTeam(p,q)||!canTravel(q,at))return;
      const from=eye(q),gap=distance(q,at);
      endClimb(q);
      Object.assign(q,point(at),{vx:0,vy:0,vz:0,ground:false,wall:0,drawTime:0,impulse:0,slideTime:0});
      magic(p,events,from,eye(q),'warp','camera');
      hurt(p,q,'camera',min(78,23+gap*5),events);
      return;
    }
    const ray=trace(s,o,d,p.id,stats.camera.range,.11,poses),q=ray.victim;
    sceneryHit(s,p,o,d,ray,events);
    magic(p,events,o,ray.at,'blink','camera',1);
    if(ray.wall)chip(s,p,propAt(s,ray.at),29,events);
    if(ray.bell)ring(s,p,events);
    if(!q||q.guard&&defends(q,d))return;
    const hp=q.hp;
    hurt(p,q,'camera',stats.camera.damage,events,ray.at,ray.zone,{aimed:true});
    if(q.hp&&q.hp<hp&&q.y>=0&&!q.grunt)p.photo={...point(q),id:q.id,life:4,...(q.recalled?{recalled:true}:{})};
  }
  // Throw along the sightline, with a shallow arc that fits the hit
  // window. A coin hovers just in front of a target or a wall.
  function tossCoin(s,p,o,d,hand){
    const reach=trace(s,o,d,p.id,18.6,.24).t;
    if(reach<.5)return false;
    s.coins=(s.coins||[]).filter(c=>c.id!==p.id||hand!=null&&(c.hand??0)!==hand);
    s.coins.push({...o,id:p.id,uid:++s.nextProjectile,...(hand!=null?{hand}:{}),
      life:2.75,travel:0,flight:max(.012,(reach-.6)/20),vx:20*d.x,vy:20*d.y+2.2,vz:20*d.z});
    return true;
  }
  function driftCoin(s,c,dt){
    if(!c.flight)return;
    const t=min(dt,c.flight);
    c.vy-=4.89*t;
    const step={x:c.vx*t,y:c.vy*t,z:c.vz*t},len=hypot(step.x,step.y,step.z);
    const d={x:step.x/len,y:step.y/len,z:step.z/len};
    const hit=trace(s,c,d,c.id,len+.26,.18),gap=max(0,hit.t-.26);
    Object.assign(c,add(c,d,gap));
    c.travel+=gap;
    c.flight=gap<len-EPS?0:c.flight-t;
    if(!c.flight)c.vx=c.vy=c.vz=0;
  }
  // Coin shots and legendary impacts share the same occlusion test. A
  // wall which shatters on this tick still protects anyone behind it.
  function shockwave(s,p,at,weapon,radius,power,force,lift,events){
    fx(events,'boom',p,at,{weapon,radius,mod:'',dx:0,dy:-1,dz:0});
    let hits=0;
    if(s.puck&&distance(s.puck,at)<radius&&visible(at,s.puck))slap(s,p,unit(at,s.puck),force*1.4,events);
    for(const q of actors(s)){
      if(q===p||!q.hp||sameTeam(p,q))continue;
      const center=point(q,q.eye*.73),gap=distance(at,center);
      if(gap>=radius||!visible(at,center))continue;
      const d=unit(at,center),scale=1-.8*gap/radius;
      hits++;
      if(weapon==='coin')fx(events,'trace',p,at,{weapon,tx:center.x,ty:center.y,tz:center.z,bounce:true});
      if(q.guard&&defends(q,d)&&weapon==='coin'){guard(p,q,false,center,events);continue;}
      kick(q,{...d,y:max(d.y,0)*.44},force*scale,lift*scale);
      hurt(p,q,weapon,power*scale,events,center,'body',{heavy:true,mod:'',bounce:weapon==='coin'});
    }
    return hits;
  }
  // Anybody can cash it in. Keep the original long ricochet when the
  // explosion misses everyone, without hitting someone twice.
  function trickShot(s,p,o,d,ray,events){
    if(!s.coins?.length)return false;
    let chosen,near=ray.t;
    for(const coin of s.coins){
      const along=dot(d,{x:coin.x-o.x,y:coin.y-o.y,z:coin.z-o.z});
      if(along<=0||along>=near||distance(add(o,d,along),coin)>.73+.014*along||!visible(o,coin))continue;
      chosen=coin;near=along;
    }
    if(!chosen)return false;
    s.coins.splice(s.coins.indexOf(chosen),1);
    fx(events,'trace',p,o,{tx:chosen.x,ty:chosen.y,tz:chosen.z});
    const charge=min(1,chosen.travel/18);
    if(shockwave(s,p,chosen,'coin',5.4+charge*2.6,112+charge*28,17,9,events))return true;
    const q=actors(s).filter(a=>a.hp&&a!==p&&!a.stealth&&!teammate(p,a)&&
      distance(chosen,a)<24&&visible(chosen,point(a,a.eye*.76)))
      .sort((a,b)=>Number(!!a.grunt)-Number(!!b.grunt)||distance(a,chosen)-distance(b,chosen))[0];
    if(q){
      const at=point(q,q.eye*.76),aim=unit(chosen,at);
      fx(events,'trace',p,chosen,{weapon:'coin',tx:at.x,ty:at.y,tz:at.z,bounce:true});
      if(q.guard&&defends(q,aim))guard(p,q,false,at,events);
      else hurt(p,q,'coin',68,events,at,'body',{bounce:true,mod:''});
    }
    return true;
  }
  function flare(p,at,weapon,radius,events){
    fx(events,'flare',p,at,{weapon,radius,mod:''});
  }
  function tagRay(s,p,o,d,events,poses){
    const w=p.weapon,info=stats[w],ray=trace(s,o,d,p.id,info.range,.105,poses),q=ray.victim;
    sceneryHit(s,p,o,d,ray,events);
    fx(events,'trace',p,o,{tx:ray.at.x,ty:ray.at.y,tz:ray.at.z});
    if(ray.bell)ring(s,p,events);
    if(ray.wall)chip(s,p,propAt(s,ray.at),info.damage,events);
    if(!q)return;
    if(q.guard&&defends(q,d)){guard(p,q,false,ray.at,events);return;}
    const hp=q.hp;
    hurt(p,q,w,info.damage,events,ray.at,ray.zone,{aimed:true});
    if(!q.hp||q.hp===hp)return;
    if(w==='balloon'){
      q.balloons=q.inflated&&q.inflator===p.id?min(q.balloons+1,3):1;
      q.inflated=2.7;q.inflator=p.id;
      q.ground=false;q.airTime=.17;q.vy=max(q.vy,5+q.balloons);
    }else{
      q.honey=3.6;q.keeper=p.id;
    }
  }
  const hasBalloons=(s,p)=>actors(s).some(q=>q.hp&&q.inflated&&q.inflator===p.id);
  function popBalloons(s,p,events){
    for(const q of actors(s))if(q.hp&&q.inflated&&q.inflator===p.id){
      const n=q.balloons;
      delete q.inflated;delete q.inflator;delete q.balloons;
      const at=point(q,q.eye);
      flare(p,at,'balloon',2.7,events);
      q.vy=-15;
      hurt(p,q,'balloon',n*18+min(27,abs(p.y-q.y)*4),events,at,'body',{heavy:true});
      for(const a of actors(s))if(a.hp&&a!==p&&a!==q&&!sameTeam(p,a)&&distance(at,eye(a))<2.7&&visible(at,eye(a)))
        hurt(p,a,'balloon',n*9,events);
    }
  }
  function launch(s,p,o,d,w,life,extra){
    const speed=stats[w].speed;
    s.rockets.push({...o,id:p.id,weapon:w,life,vx:d.x*speed,vy:d.y*speed,vz:d.z*speed,...extra});
  }
  function turnStar(r){
    r.inbound=true;r.cuts=0;r.life=1.44;
  }
  function ridePearl(s,p,r,events){
    const at=point(r,-p.eye);
    at.y=max(0,at.y);
    if(r.y<0||abs(at.x)>Arena.extent||abs(at.z)>Arena.extent||!canTravel(p,at)||
        actors(s).some(q=>p!==q&&q.hp&&distance(at,q)<.82))return false;
    const start=eye(p);
    Object.assign(p,at,{vx:0,vy:2.7,vz:0,wall:0,ground:false,airTime:.15,drawTime:0,impulse:0,slamTime:0});
    endClimb(p);
    s.rockets=s.rockets.filter(a=>a.id!==p.id||a.weapon!=='pearl');
    magic(p,events,start,eye(p),'warp','pearl');
    flare(p,eye(p),'pearl',1.5,events);
    return true;
  }
  function stormCall(s,p,o,d,secondary,events){
    const ray=trace(s,o,d,p.id,stats.rod.range,.18),q=ray.victim;
    if(!secondary&&spellHeld(s,p,o,d,ray.t,'arc','rod',events))return;
    const center=secondary?point(p,.1):q?point(q,.12):floorAt(add(ray.at,d,-.11));
    if(!center)return;
    s.strikes??=[];
    if(s.strikes.length===24)s.strikes.shift();
    s.strikes.push({...center,id:p.id,life:secondary?.31:.72,r:secondary?5.8:3.65,burst:secondary});
    magic(p,events,o,center,'arc','rod',1);
  }
  function stormStep(s,dt,events){
    if(s.coins?.length)s.coins=s.coins.filter(c=>{
      driftCoin(s,c,dt);
      return (c.life-=dt)>EPS;
    });
    if(!s.strikes?.length)return;
    for(let i=s.strikes.length-1;i>=0;i--){
      const b=s.strikes[i],p=s.players[b.id];
      if((b.life-=dt)>0)continue;
      s.strikes.splice(i,1);
      const at=point(b,.53);
      flare(p,at,'rod',b.r,events);
      const up={x:0,y:1,z:0};
      magic(p,events,add(at,up,min(12,walls(at,up,12))),at,'arc','rod');
      for(const q of actors(s)){
        if(!q.hp||q===p||sameTeam(q,p)||distance(q,b)>=b.r||!visible(at,point(q,q.eye*.67)))continue;
        const wet=Arena.inFlood(s,q);
        kick(q,unit(b,q),b.burst?18:5,5);
        hurt(p,q,'rod',(b.burst?34:stats.rod.damage)+(wet?20:0),events,eye(q),'body',{mod:'',heavy:!b.burst});
      }
      if(s.integrity)for(const prop of Arena.at(s.map).props){
        if(!s.integrity[prop.slot]||distance(at,prop)>b.r)continue;
        const axis=unit(at,prop);
        if(propAt(s,add(at,axis,walls(at,axis,b.r)))===prop)chip(s,p,prop,80,events);
      }
    }
  }
  function bladeMove(p,w){
    if(w==='fan'){
      kick(p,dir(p.yaw,0),10,13);
      p.fanned=true;delete p.fanFold;p.cd=.95;
    }else if(w==='drill'){
      kick(p,dir(p.yaw,0),23,2.6);
      p.cd=1.04;
    }
  }
  function bladePower(s,p,o,d,w,events){
    if(w==='trident'){
      const ray=trace(s,o,d,p.id,18,.25),q=ray.victim;
      if(spellHeld(s,p,o,d,ray.t,'web',w,events))return;
      const at=q?point(q,.12):floorAt(add(ray.at,d,-.08));
      if(!at)return;
      flare(p,at,w,2.55,events);
      const jet=point(at,.39);
      magic(p,events,jet,point(jet,min(6,walls(jet,{x:0,y:1,z:0},6))),'web',w);
      if(s.puck&&distance(s.puck,at)<2.6)slap(s,p,d,26,events);
      for(const a of actors(s))if(a.hp&&!sameTeam(p,a)&&distance(a,at)<2.55&&visible(jet,eye(a))){
        a.burn=0;kick(a,dir(p.yaw,0),2.5,16.7);
        if(p!==a)hurt(p,a,w,32,events);
      }
    }else if(w==='fan'){
      flare(p,o,w,4.9,events);
      for(const a of actors(s))if(a!==p&&a.hp&&!sameTeam(p,a)&&distance(p,a)<4.9&&visible(o,eye(a))){
        kick(a,unit(p,a),16,3);
        hurt(p,a,w,19,events);
      }
    }
  }
  function fire(s,p,input,events,dt){
    if(p.cuffed||p.stone)return;
    if(p.relic?.drawn){wield(s,p,input,dt,events);return;}
    if(p.bloom){castBloom(s,p,events,dt);return;}
    if(p.shieldUp){p.buffer=p.burst=0;return;}
    if(p.bind||!p.hp)return;
    const w=rig(p.weapon),info=stats[w],h=p.hands,hand=h?.next,ammo=h?h.ammo[hand]:p.ammo;
    if(w==='minigun'){
      p.spin=clamp((p.spin||0)+dt*(input.alt||input.fire?3.25:-1.4),0,1);
      if(p.spin<1||!input.fire)return;
    }else if(p.spin)p.spin=0;
    const alt=!!input.alt&&(w==='coin'?!p.coinHeld&&!input.fire:info.alt||['bass','whip','guitar','rings','camera','staff','wand','scroll','blower','microwave','chrono','tar','spring','storm','mortar','tow','gravity','fists','axe','bomb','knife','tome','orbit','flask','disc'].includes(w));
    const trigger=!!(input.fire||alt||w==='rifle'&&p.burst);
    if(p.heat)p.heat=max(0,p.heat-dt*1.2);
    p.buffer=max(0,p.buffer-dt);
    if(trigger&&!p.fireHeld){p.buffer=p.guard?.16:.115;p.bufferAlt=alt;}
    p.fireHeld=trigger;
    const triple=w==='knife'||w==='tome'||w==='disc'||w==='hive';
    let secondary;
    if(p.windup){
      // Hold to wind, release to throw. Letting go before the peak drops
      // the throw without spending a blade. At the peak the blade glints
      // once and stays drawn until the button comes up. A stun, a swap or
      // an empty hand interrupts it.
      const wound=p.windup;
      if(p.hp<=0||p.stun>0||w!=='knife'||p.ammo===0){delete p.windup;return;}
      wound.t+=dt*(h?4:1);
      const held=wound.alt?input.alt:input.fire;
      if(wound.t+EPS<info.windup){if(!held)delete p.windup;return;}
      if(!wound.ready){wound.ready=true;fx(events,'ready',p,eye(p),{alt:wound.alt});}
      if(held)return;
      delete p.windup;
      secondary=wound.alt&&ammo>=3;
    }else{
      // Recall and blink can interrupt recovery. The last lift can still
      // be popped even though there is no ammunition left to fire.
      const command=alt&&((w==='pearl'||w==='star')&&p.cd<=info.cd-.1&&
        s.rockets.some(r=>r.id===p.id&&r.weapon===w&&(w!=='star'||!r.inbound))||
        w==='balloon'&&p.cd<=EPS&&hasBalloons(s,p))||w==='tnt'&&p.cd<=EPS&&wired(s,p);
      // Charges go down one per press, never on a held trigger.
      if((w==='claymore'||w==='tnt'||w==='spikes')&&!p.buffer)return;
      if(p.hp<=0||p.stun>0||(!command&&(p.cd>EPS||p.ammo===0))||(!trigger&&!p.buffer))return;
      const counter=info.blade&&p.counter>0;
      if(p.guard&&!counter)return;
      if(p.stealth)p.stealth=0;
      secondary=(trigger?alt:p.bufferAlt)&&(!triple||ammo>=3);
      p.buffer=0;
      if(w==='knife'){
        p.windup={t:0,alt:secondary};
        fx(events,'windup',p,eye(p),{alt:secondary});
        return;
      }
      if(w==='claymore'||w==='tnt'||w==='spikes'){plant(s,p,events,hand);return;}
    }
    const counter=info.blade&&p.counter>0;
    const d=dir(p.yaw,p.pitch),o=muzzle(p,hand);
    if(secondary&&w==='camera'&&!p.photo)return;
    if(secondary&&w==='fan'&&p.fanned)return;
    if(secondary&&w==='balloon'&&!hasBalloons(s,p))return;
    if(secondary&&w==='star'&&!s.rockets.some(r=>r.id===p.id&&r.weapon===w&&!r.inbound))return;
    if(secondary&&w==='pearl'){
      const r=s.rockets.findLast(r=>r.weapon==='pearl'&&r.id===p.id);
      if(!r||!ridePearl(s,p,r,events))return;
    }
    // One flip per press. Holding RMB leaves the coin in flight so the
    // player can shoot it without releasing the toss button first.
    if(secondary&&w==='coin'){
      if(input.alt)p.coinHeld=true;
      if(p.ammo===1||!tossCoin(s,p,o,d,hand))secondary=false;
    }
    const shots=!secondary?1:triple?3:w==='duo'?min(6,ammo):w==='prism'?min(2,ammo):
      ['star','pearl','balloon'].includes(w)?0:1;
    if(p.ammo>0)p.ammo-=shots;
    if(h&&shots){
      if(ammo>0)h.ammo[hand]-=shots;
      h.ages[hand]=0;
      h.next=(hand+1)%4;
      nextHand(h);
    }
    p.cd=info.cd;
    attack(s,p,input,events,d,o,secondary,shots,counter,hand);
    if(h&&shots){
      stagger(p);
      if(p.cd<=EPS&&p.ammo&&dt&&w==='minigun')fire(s,p,input,events,0);
    }
  }
  function attack(s,p,input,events,d,o,secondary,shots,counter,hand){
    const w=rig(p.weapon),info=stats[w],grip=hand==null?{}:{hand};
    if(secondary&&w==='drill'){
      bladeMove(p,w);
      p.swing={index:3,heavy:true,side:1,damage:67,windup:.041,active:.36,total:1.04,
        weapon:w,t:0,...grip,hit:[],blocked:false,stop:1};
      p.combo=0;fx(events,'shoot',p,o,{alt:true,heavy:true,index:3,...grip});return;
    }
    if(secondary&&info.special&&w!=='axe'){
      const charge=p.amp||0;
      fx(events,'shoot',p,o,{alt:true,heavy:true,index:3,...grip});
      if(w==='trident'||w==='fan')bladePower(s,p,o,d,w,events);
      else if(w==='whip')hook(s,p,o,d,events);
      else resonance(s,p,o,d,events,w==='rings',charge);
      if(w==='guitar')p.amp=0;
      if(w==='fan')bladeMove(p,w);
      else p.cd=w==='rings'?.69:w==='trident'?1.12:.86;
      p.combo=0;p.swing=null;
      return;
    }
    if(info.blade||w==='fists'){
      let cut=w==='fists'?punch:w==='axe'?(secondary?axeLeap:axeCuts[p.combo]):counter?riposte:cuts[p.combo];
      if(['hammer','fish','flail'].includes(w)){
        const heavy=p.combo===2&&!counter;
        cut={...cut,heavy,windup:counter?.064:w==='hammer'?.26:w==='fish'?.079:.157,
          active:w==='fish'?.123:.207,total:counter?.41:info.cd+(heavy?.154:0),
          damage:info.damage+(heavy||counter?24:0)};
      }
      if(w==='drill'||w==='fan'||w==='pan'||w==='trident'){
        const heavy=p.combo===2&&!counter&&w!=='drill';
        const [windup,active]={drill:[.029,.086],fan:[.072,.158],trident:[.118,.16],pan:[.135,.13]}[w];
        cut={...cut,heavy,windup:counter?.061:windup,active,total:info.cd+(heavy?.14:0),
          damage:counter?83:info.damage+(heavy?17:0)};
      }else if(w==='rapier'){
        cut={...cut,heavy:false,windup:counter?.043:.075,active:.11,total:info.cd,
          damage:counter?105:info.damage};
      }else if(w==='whip'||w==='guitar'||w==='rings'){
        const heavy=p.combo===2;
        cut={...cut,heavy,windup:w==='rings'?.05:w==='whip'?.145:.18,active:w==='rings'?.09:.18,
          total:info.cd+(heavy?.09:0),damage:info.damage+(heavy?14:0)};
      }
      if(w==='sword'&&!counter){
        const mod=effect(p.weapon);
        if(mod==='blood')cut={...cut,damage:42,total:.37+(cut.heavy?.25:0)};
        if(mod==='quake')cut={...cut,damage:cut.heavy?86:63,windup:cut.windup+.09,total:cut.total+.19};
        if(mod==='blink')cut={...cut,damage:dagger.damage[cut.index-1],windup:cut.windup*dagger.pace,
          active:cut.active*dagger.pace,total:cut.total*dagger.pace};
      }
      if(p.weapon==='phasedagger')cut={...cut,reach:dagger.reach};
      if(w==='axe'&&secondary&&p.ground)kick(p,dir(p.yaw,0),9,8);
      p.swing={heavy:false,counter:false,...cut,weapon:p.weapon,t:0,...grip,shove:w==='fists'&&secondary,hit:[],blocked:false,stop:1};
      p.cd=cut.total;p.guard=false;p.counter=0;
      p.combo=counter||cut.leap||w==='fists'?0:cut.index%3;
      p.comboTime=cut.total+.52;
      fx(events,'shoot',p,o,{alt:secondary,index:cut.index,heavy:!!cut.heavy,counter,...grip});
      return;
    }
    if(w==='bloom'){
      p.bloom={age:0,...grip};
      fx(events,'gather',p,o,grip);
      return;
    }
    if(w==='duo')p.leftGun=!p.leftGun;
    const shotFx=fx(events,'shoot',p,o,{alt:secondary,...grip});
    if(p.zeroG)thrustShot(p,d,shotFx,secondary);
    const rounds=p.burst||3;
    switch(w){
      case 'coin':
        if(secondary)p.cd=.19;
        else fireRay(s,p,d,info.damage,events,input.hitPoses,o);
        break;
      case 'balloon':
        if(secondary){popBalloons(s,p,events);p.cd=.55;}
        else tagRay(s,p,o,d,events,input.hitPoses);
        break;
      case 'pearl':
        if(!secondary)launch(s,p,o,d,w,2.22);
        break;
      case 'shuriken':
        launch(s,p,o,d,w,info.range/info.speed);
        break;
      case 'star':
        if(secondary){
          for(const r of s.rockets)if(r.weapon==='star'&&r.id===p.id&&!r.inbound)turnStar(r);
          p.cd=.28;
        }else launch(s,p,o,d,w,.85,{refund:true,...grip});
        break;
      case 'hive':
        if(secondary){
          for(let i=-2;i<=2;i++)launch(s,p,o,dir(p.yaw+i*.086,p.pitch+sin(i*2)*.062),w,1.57);
          p.cd=1.07;
        }else tagRay(s,p,o,d,events,input.hitPoses);
        break;
      case 'rod':
        stormCall(s,p,o,d,secondary,events);
        if(secondary)p.cd=1.12;
        break;
      case 'duo':case 'prism':{
        const prism=w==='prism',n=secondary?(prism?5:shots):1;
        for(let j=0;j<n;j++){
          const ray=n===1?d:dir(p.yaw+(j-(n-1)*.5)*(prism?.109:.051),p.pitch+(prism?0:noise(s)*.049));
          fireRay(s,p,ray,secondary?prism?16:21:info.damage,events,input.hitPoses,o);
        }
        if(secondary)p.cd=prism?.81:.93;
        break;
      }
      case 'bass':
        resonance(s,p,o,d,events,secondary);
        if(secondary){kick(p,dir(p.yaw,0),-5,14);p.cd=1.08;}
        else recoil(p,d,shotFx,5,5,12);
        break;
      case 'camera':
        snapshot(s,p,o,d,events,input.hitPoses,secondary);
        break;
      case 'blower': gust(s,p,o,d,secondary,events);break;
      case 'scroll': case 'wand': case 'staff': case 'microwave':
        castSpell(s,p,o,d,w,secondary,events);
        if(w==='microwave'&&secondary)p.cd=.53;
        break;
      case 'elephant':
        recoil(p,d,shotFx,18,5,21);
        fireRay(s,p,d,info.damage,events,input.hitPoses,o);
        break;
      case 'minigun': {
        const spread=.079;
        fireRay(s,p,dir(p.yaw+noise(s)*spread,p.pitch+noise(s)*spread),info.damage,events,input.hitPoses,o);
        if(!p.zeroG)kick(p,d,-.67);
        break;
      }
      case 'crossbow':
        s.rockets.push({...o,id:p.id,weapon:w,vx:d.x*info.speed,vy:d.y*info.speed,vz:d.z*info.speed,life:1.6});
        break;
      case 'chrono': case 'tar': case 'spring': case 'orbit': {
        const ray=trace(s,o,d,p.id,info.range,.3);
        const center=secondary?o:add(o,d,max(0,ray.t-.12));
        deploy(s,p,w==='tar'||w==='spring'?floorAt(center):center,w,events,hand);
        break;
      }
      case 'storm': {
        if(secondary)p.cd=.91;
        discharge(s,p,o,d,events,secondary,input.hitPoses);
        break;
      }
      case 'tow': {
        const ray=trace(s,o,d,p.id,info.range,.14),q=ray.victim;
        const at=add(o,d,max(.001,ray.t-.04));
        magic(p,events,o,at,'web',w,1);
        if(secondary&&(ray.wall||q||ray.bell)&&ray.t>2){
          kick(p,d,15,6);p.drawTime=.44;p.anchor=at;p.grapple=true;
          fx(events,'grapple',p,at);
        }else if(q){
          if(q.guard&&defends(q,d)){guard(p,q,false,at,events);break;}
          q.vx=q.vz=q.vy=0;
          kick(q,d,-clamp(ray.t*3.4,8,33),5);
          q.grapple=false;q.anchor=o;q.drawTime=.8;q.slamTime=0;
          hurt(p,q,w,info.damage,events,ray.at,ray.zone,{aimed:true,pull:true});
        }
        break;
      }
      case 'mortar': {
        const k=info.speed;
        s.rockets.push({...o,id:p.id,weapon:w,vx:d.x*k,vy:d.y*k+6,vz:d.z*k,life:secondary?.46:3});
        recoil(p,d,shotFx,11,8,13);
        break;
      }
      case 'disc': case 'flask': {
        const flask=w==='flask',speed=info.speed*(flask&&secondary?.5:1);
        if(shots===3)p.cd=.83;
        for(let i=0;i<shots;i++){
          const axis=dir(p.yaw+.19*(i-(shots-1)/2),p.pitch);
          s.rockets.push({...o,id:p.id,weapon:w,vx:axis.x*speed,vy:axis.y*speed+(flask?3:0),vz:axis.z*speed,
            life:flask?2.7:1.85,bounces:0});
        }
        break;
      }
      case 'smg': case 'rifle': case 'sniper': {
        let spread=0;
        if(w==='smg'){
          spread=(p.heat||0)*(.072-.045*p.aim);
          p.heat=min(1,(p.heat||0)+.24);
        }else if(w==='rifle'){
          const count=rounds;
          spread=(3-count)*(.014-.011*p.aim);
          p.burst=p.ammo?count-1:0;
          if(p.burst)p.cd=5/60;
        }else{
          spread=.072*(1-p.aim);
          // The bolt action shoves its shooter back, even scoped in.
          recoil(p,d,shotFx,14,4.8,17);
        }
        const shot=spread?dir(p.yaw+noise(s)*spread,p.pitch+noise(s)*spread):d;
        fireRay(s,p,shot,info.damage,events,input.hitPoses,o);
        break;
      }
      case 'tome': case 'knife': case 'bomb': {
        if(w==='tome'&&secondary){nova(s,p,events,true);p.cd=1.47;break;}
        if(w==='knife'&&secondary)p.cd=.58;
        const count=w==='tome'||shots===3?3:1;
        for(let i=0;i<count;i++){
          const arc=(i-(count-1)/2)*(w==='tome'?.32:.095);
          const scale=w==='bomb'&&secondary?.52:1;
          const speed=info.speed*scale,axis=dir(p.yaw+arc,p.pitch);
          const lift=w==='bomb'?5*scale:w==='knife'?.8:arc?1.2:0;
          s.rockets.push({...o,id:p.id,weapon:w,vx:axis.x*speed,vy:axis.y*speed+lift,vz:axis.z*speed,
            life:w==='bomb'?(secondary?.65:1.11):w==='knife'?1.18:1.85});
        }
        break;
      }
      case 'pistol':
        if(p.weapon==='rime'){lance(s,p,o,d,input.hitPoses,events);p.cd=.37;break;}
        if(p.weapon==='tripletap'){
          for(const i of [-1,0,1])fireRay(s,p,dir(p.yaw+i*(.178-.172*p.aim),p.pitch),14,events,input.hitPoses,o);
        }else fireRay(s,p,d,info.damage,events,input.hitPoses,o);
        break;
      case 'shotgun': {
        recoil(p,d,shotFx,14,4.5,17);
        if(p.weapon==='knell'){
          fireRay(s,p,d,63,events,input.hitPoses,o);
          break;
        }
        if(p.weapon==='dragonfire'){
          const at=trace(s,o,d,p.id,6).at;
          if(distance(at,o)>3.6)deploy(s,p,floorAt(add(at,d,-.08)),'flask',events);
        }
        if(p.weapon==='cyclone')trap(s,p,point(p,.7),'vortex',p.weapon);
        if(p.weapon==='piledriver'){
          fireRay(s,p,d,56,events,input.hitPoses,o);
          break;
        }
        const count=info.pellets,spread=info.spread+(info.tightSpread-info.spread)*p.aim;
        // Even disc in the tangent plane. Looking straight up/down must not collapse the pattern.
        const right=dir(p.yaw+Math.PI/2,0), up=dir(p.yaw,p.pitch+Math.PI/2);
        for(let j=0;j<count;j++){
          const radius=Math.tan(spread)*Math.sqrt(j/(count-1)),angle=j*2.4+noise(s)*.75;
          const ray=add(add(d,right,cos(angle)*radius),up,sin(angle)*radius);
          const len=hypot(ray.x,ray.y,ray.z);
          ray.x/=len;ray.y/=len;ray.z/=len;
          fireRay(s,p,ray,info.damage,events,input.hitPoses,o);
        }
        break;
      }
      case 'rocket':
        for(const angle of p.weapon==='locust'?[-.11,0,.11]:[0]){
          const axis=angle?dir(p.yaw+angle,p.pitch):d;
          // Bloodhound flies slowly so a target can see it coming and outturn it late.
          const speed=p.weapon==='bloodhound'?15:info.speed;
          s.rockets.push({...o,id:p.id,...(effect(p.weapon)?{weapon:p.weapon}:{}),vx:axis.x*speed,vy:axis.y*speed,vz:axis.z*speed,life:3});
        }
        recoil(p,d,shotFx,6.8,3.4,8.7);
        break;
      case 'gravity':
        gravity(s,p,d,secondary,events,shotFx,o);break;
    }
  }
  // Resolve wall normals from the same contact point as the swept trace.
  function bounceBomb(r,at,d){
    const axis=struckAxis(at);
    if(!axis)return false;
    Object.assign(r,add(at,d,-.004));
    r[axis]-=Math.sign(d[axis])*.016;
    for(const key of ['x','y','z']){
      const gain=r.weapon==='disc'?1.09:axis===key?.58:.76;
      r['v'+key]*=axis===key?-gain:gain;
    }
    return true;
  }
  function cluster(s,p,r,origin,d,victim,events){
    ignite(s,p,origin,events,3.4);
    const child=!!r.child,radius=child?3.4:5.6;
    fx(events,'boom',p,origin,{weapon:'bomb',mod:'',child,dx:d.x,dy:d.y,dz:d.z});
    for(const q of actors(s)){
      if(!q.hp||sameTeam(p,q))continue;
      const center=point(q,q.eye*.64),len=distance(origin,center);
      const direct=q===victim;
      if(!direct&&(len>=radius||!visible(origin,center)))continue;
      const strength=(direct?1:1-len/radius)*(child?.6:1);
      kick(q,unit(origin,center),16*strength,9*strength);
      fx(events,'pressure',p,origin,{weapon:'bomb',strength,target:q.id});
      hurt(p,q,'bomb',stats.bomb.damage*strength*(p===q?.38:1),events,center,'body',{direct,mod:'',child});
    }
    if(child)return;
    const angle=noise(s)*Math.PI;
    for(let i=0;i<6;i++){
      const a=angle+i*Math.PI/3,speed=5+(i%3)*1.75;
      s.rockets.push({...origin,id:p.id,weapon:'bomb',child:true,life:.35+i*.062,
        vx:sin(a)*speed,vy:4+(i%2)*3,vz:cos(a)*speed});
    }
  }
  function missiles(s,dt,events){
    for(let i=s.rockets.length-1;i>=0;i--){
      const r=s.rockets[i],p=s.players[r.id],shot=r.weapon||'rocket',w=rig(shot),mod=effect(shot);
      if(r.y<Arena.at(s.map).voidY){s.rockets.splice(i,1);continue;}
      // Only missiles are in stasis. Both velocity and fuse are preserved.
      if(s.fields.some(b=>b.weapon==='chrono'&&b.life>0&&distance(b,r)<b.radius&&visible(b,r))){
        r.suspended=true;
        continue;
      }
      if(r.suspended)delete r.suspended;
      if(w==='star'&&r.inbound&&p.hp){
        const dest=eye(p),v=43;
        if(distance(r,dest)<v*dt+.31&&visible(r,dest)){
          if(r.refund)catchStar(p,r);
          s.rockets.splice(i,1);
          fx(events,'catch',p,r,{weapon:w});continue;
        }
        const a=unit(r,dest);
        r.vx=a.x*v;r.vy=a.y*v;r.vz=a.z*v;
      }
      // A low shot can bank upward from a deployed pad. Keep attribution
      // and the original fuse so a chain of pads cannot extend its lifetime.
      if(r.vy<=0&&s.fields.some(b=>b.weapon==='spring'&&b.life>0&&r.y>=b.y-.06&&r.y<=b.y+.74&&
        hypot(b.x-r.x,b.z-r.z)<b.radius&&visible(b,r))){
        r.vy=max(14,-r.vy*.86);
        fx(events,'impact',p,r,{weapon:w,pad:true});
      }
      if((w==='bomb'||w==='knife'||w==='flask'||w==='mortar')&&!inOrbit(s.fields,r))r.vy-=dt*(w==='knife'?8:24);
      const v=max(.00001,hypot(r.vx,r.vy,r.vz));
      const d={x:r.vx/v,y:r.vy/v,z:r.vz/v};
      if(mod==='seeker'||w==='tome'||w==='hive'){
        // Sidestepping or dashing across a wisp's path breaks its lock.
        let prey=null,best=w==='hive'?-.25:w==='tome'?.75:.7;
        for(const q of actors(s)){
          // Homing never locks onto a teammate, even with friendly fire on.
          if(!q.hp||p===q||teammate(p,q))continue;
          if(w==='hive'&&(!q.honey||q.keeper!==p.id))continue;
          const at=point(q,q.eye*.72),aim=unit(r,at),angle=dot(d,aim);
          if(angle>best&&visible(r,at)){prey=aim;best=angle;}
        }
        if(prey){
          const next=unit({x:0,y:0,z:0},add(d,prey,dt*(w==='hive'?18:w==='tome'?10:9)));
          Object.assign(d,next);r.vx=d.x*v;r.vy=d.y*v;r.vz=d.z*v;
        }
      }
      const ray=trace(s,r,d,r.id,v*dt,w==='knife'||w==='shuriken'?.036:.115,null,r.cuts);
      sceneryHit(s,p,r,d,ray,events,26);
      if(ray.wall&&['knife','shuriken','tome','disc','crossbow','flask','pearl','star','hive'].includes(w))
        chip(s,p,propAt(s,ray.at),stats[w].damage||15,events);
      // One audible pass per listener, even when a projectile spans many ticks.
      if(w==='rocket'||w==='knife')for(const t of s.players){
        if(!t.hp||t===p||t===ray.victim||(r.passed&(1<<t.id)))continue;
        const head=eye(t),along=dot(d,{x:head.x-r.x,y:head.y-r.y,z:head.z-r.z});
        if(along<0||along>ray.t)continue;
        const at=add(r,d,along),gap=distance(at,head);
        if(gap>=3.8||gap<.5||!visible(at,head))continue;
        r.passed|=1<<t.id;
        fx(events,'flyby',p,at,{weapon:w,target:t.id,strength:1-gap/3.8});
      }
      r.life-=dt;
      Object.assign(r,ray.at);
      if(ray.t>=v*dt&&!ray.victim&&!ray.bell&&r.life>0) continue;
      const q=ray.victim;
      if(q&&(q.mirror||q.guard&&q.guardTime<=.22&&defends(q,d))&&w==='star'){
        delete r.inbound;delete r.cuts;r.refund=false;
      }
      if(q&&q.mirror){
        q.mirror=false;
        const aim=p.hp?unit(r,point(p,p.eye*.76)):{x:-d.x,y:-d.y,z:-d.z};
        const k=stats[w].speed*1.18;
        Object.assign(r,{id:q.id,passed:0,returned:true,vx:aim.x*k,vy:aim.y*k,vz:aim.z*k,life:max(.55,r.life)});
        fx(events,'shield',q,r,{attacker:p.id,gear:'mirror'});
        continue;
      }
      if(q&&q.guard&&q.guardTime<=.22&&defends(q,d)){
        guard(p,q,true,r,events);
        const aim=dir(q.yaw,q.pitch);
        r.id=q.id;r.passed=0;r.returned=true;
        const speed=stats[w].speed;
        r.vx=aim.x*speed;r.vy=aim.y*speed;r.vz=aim.z*speed;
        continue;
      }
      if(ray.bell) ring(s,p,events);
      if(w==='star'){
        if(q){
          if(q.guard&&defends(q,d)){
            guard(p,q,false,r,events);s.rockets.splice(i,1);continue;
          }
          r.cuts=(r.cuts||0)|(1<<q.id);
          hurt(p,q,w,r.inbound?49:stats.star.damage,events,r,ray.zone,{aimed:true,direct:true,mod:'',reflected:!!r.returned,heavy:!!r.inbound});
          // One contact per victim in each direction.
          if(r.life>0)continue;
        }
        if(!r.inbound&&p.hp){
          if(ray.wall||ray.bell)Object.assign(r,add(r,d,-.035));
          turnStar(r);flare(p,r,w,.85,events);continue;
        }
        s.rockets.splice(i,1);continue;
      }
      if(w==='pearl'||w==='hive'){
        s.rockets.splice(i,1);
        if(q&&q.guard&&defends(q,d)){guard(p,q,false,r,events);continue;}
        if(q)hurt(p,q,w,w==='hive'?14:stats[w].damage,events,r,ray.zone,{aimed:true,direct:true,mod:'',reflected:!!r.returned});
        if(w==='pearl')flare(p,r,w,1.4,events);
        else fx(events,'impact',p,r,{weapon:w});
        continue;
      }
      if(w==='disc'&&ray.wall&&r.life>0&&r.bounces<4&&bounceBomb(r,ray.at,d)){
        r.bounces++;
        fx(events,'impact',p,r,{weapon:w,bounces:r.bounces});
        continue;
      }
      if(w==='bomb'&&ray.wall&&r.life>0&&bounceBomb(r,ray.at,d)){
        if(v>8)fx(events,'impact',p,r,{weapon:w});
        continue;
      }
      s.rockets.splice(i,1);
      const origin=add(r,d,-.035);
      if(w==='crossbow'){
        if(q&&q.guard&&defends(q,d)){guard(p,q,false,r,events);continue;}
        if(s.fields.length>=24)s.fields.shift();
        s.fields.push({...origin,id:p.id,weapon:w,target:q?.id??-1,life:.75,radius:.2});
        if(q)hurt(p,q,w,stats[w].damage*stats[w].zones[ray.zone],events,r,ray.zone,{aimed:true,direct:true,reflected:!!r.returned});
        else fx(events,'impact',p,origin,{weapon:w});
        continue;
      }
      if(w==='disc'){
        if(q){
          if(q.guard&&defends(q,d)){guard(p,q,false,r,events);continue;}
          kick(q,d,5+r.bounces*2);
          hurt(p,q,w,stats.disc.damage+r.bounces*18,events,r,ray.zone,
            {aimed:true,direct:true,mod:'',reflected:!!r.returned,bounces:r.bounces,heavy:r.bounces>0});
        }else fx(events,'impact',p,origin,{weapon:w});
        continue;
      }
      if(w==='flask'){
        deploy(s,p,floorAt(origin),w,events);
        continue;
      }
      if(w==='bomb'){
        cluster(s,p,r,origin,d,q,events);
        continue;
      }
      if(w==='knife'||w==='shuriken'||w==='tome'){
        const spell=w==='tome';
        if(spell)magic(p,events,origin,origin,'arc',w);
        else if(ray.wall)fx(events,'impact',p,origin,{weapon:w});
        if(q){
          if(q.guard&&defends(q,d)){guard(p,q,false,r,events);continue;}
          kick(q,d,spell||w==='shuriken'?1:4);
          const zone=spell?'body':ray.zone;
          hurt(p,q,w,stats[w].damage*(spell?1:stats[w].zones[zone]),events,r,zone,
            {aimed:true,direct:true,mod:'',reflected:!!r.returned});
        }
        continue;
      }
      if(w==='mortar'){
        ignite(s,p,origin,events,5);
        fx(events,'boom',p,origin,{weapon:w,dx:d.x,dy:d.y,dz:d.z});
        for(const t of actors(s)){
          if(!t.hp||sameTeam(p,t))continue;
          const center=point(t,t.eye*.67),gap=distance(origin,center);
          if(t!==q&&(gap>7||!visible(origin,center)))continue;
          const strength=t===q?1:1-gap/7;
          kick(t,unit(origin,center),16*strength,19*strength);
          fx(events,'pressure',p,origin,{weapon:w,strength,target:t.id});
          hurt(p,t,w,stats.mortar.damage*strength*(t===p?.32:1),events,center,t===q?ray.zone:'body',{direct:t===q,heavy:true});
        }
        continue;
      }
      if(mod==='mine'&&!q&&ray.wall){
        trap(s,p,origin,'mine',shot);
        magic(p,events,origin,origin,'mine',shot);
        continue;
      }
      if(mod==='vortex'){
        trap(s,p,origin,'vortex',shot);
        deploy(s,p,origin,'orbit',events);
      }
      ignite(s,p,origin,events,4.8);
      // A Bloodhound trades punch for its lock: 74 direct, 56 at the centre of the blast.
      const scale=mod==='swarm'?.48:mod==='seeker'?.62:1;
      fx(events,'boom',p,origin,{weapon:shot,mod,dx:d.x,dy:d.y,dz:d.z});
      for(const t of actors(s)){
        if(!t.hp||sameTeam(p,t)) continue;
        const center=point(t,t.eye*.64),len=distance(origin,center);
        if(t!==q&&(len>=6.5||!visible(origin,center)))continue;
        const n=unit(origin,center),strength=scale*(t===q?1:1-len/6.5);
        // Momentum reaches beyond the damage radius. A direct hit follows
        // the missile's path rather than shoving a head-high victim into the floor.
        if(t===q)kick(t,{x:d.x,y:max(0,d.y),z:d.z},25*scale,8*scale);
        else kick(t,n,22*strength,6*strength);
        fx(events,'pressure',p,origin,{weapon:shot,mod,strength,target:t.id});
        if(t!==q&&len>=4.8)continue;
        const dmg=t===q?stats.rocket.direct:stats.rocket.damage*(1-len/4.8);
        hurt(p,t,shot,dmg*scale*(t===p?.36:1)*(t.guard&&defends(t,d)?.55:1),events,
          t===q?r:center,t===q?ray.zone:'body',{direct:t===q,reflected:!!r.returned});
      }
    }
  }

  function updateBinds(s,inputs,dt,events){
    for(const p of s.players){
      if(p.bindDelay)p.bindDelay=max(0,p.bindDelay-dt);
      const a=p.bind;
      if(!a||p.id>a.other)continue;
      const q=s.players[a.other],b=q.bind;
      if(!b||!p.hp||!q.hp||distance(p,q)>3.6||!p.ground||!q.ground){
        delete p.bind;delete q.bind;continue;
      }
      for(const u of [p,q]){
        const bind=u.bind,down=!!inputs[u.id]?.fire;
        bind.delay=max(0,bind.delay-dt);bind.left=max(0,bind.left-dt);
        if(down&&!bind.held&&!bind.delay){bind.taps++;bind.delay=.09;}
        bind.held=down;
      }
      if(a.left&&max(a.taps,b.taps)<5)continue;
      for(const [u,v] of [[p,q],[q,p]]){
        const win=u.bind.taps>v.bind.taps,loss=u.bind.taps<v.bind.taps;
        u.stun=loss?.68:win?0:.16;u.cd=u.stun;u.counter=win?counterWindow:0;
        u.bindDelay=4;u.fireHeld=true;
        if(!win)kick(u,dir(Math.atan2(u.x-v.x,u.z-v.z),0),loss?7:5,2.2);
        fx(events,'breakGuard',u,point(u,1),{win,loss});
      }
      delete p.bind;delete q.bind;
    }
  }
  // A relic is a weapon like any other, but wield() runs it from a little
  // state of its own: p.relic exists exactly while a relic is in hand.
  // Its uses are its ammo. Swapping away and back starts a fresh draw.
  function holdRelic(p){
    if(Object.hasOwn(relics,p.weapon)){
      if(p.relic?.type!==p.weapon)p.relic={type:p.weapon,drawn:true,delay:.18,charge:0,raise:0,flash:0,age:3};
    }else delete p.relic;
  }
  function tickRelic(s,p,dt,events){
    const r=p.relic;
    r.age=min(3,r.age+dt);
    r.flash=max(0,r.flash-dt);r.delay=max(0,r.delay-dt);
    // A spent relic breaks once its last use has played out.
    if(!p.ammo&&r.age>=.43&&!s.eclipses?.some(b=>b.id===p.id)){
      fx(events,'relicBreak',p,point(p,1.1),{weapon:r.type,mod:''});
      stowEmpty(p,events);
      p.cd=max(p.cd,.16);
      holdRelic(p);
    }
  }
  function meetsGaze(p,q){
    if(!q.hp||q===p||q.bind||sameTeam(p,q)||q.shieldUp||q.bubble||q.shieldTick||distance(q,p)>18)return false;
    const o=eye(p),n=unit(o,eye(q));
    return dot(dir(p.yaw,p.pitch),n)>=.32&&dot(dir(q.yaw,q.pitch),n)<=-.32&&visible(o,eye(q));
  }
  function gaze(s,p,events){
    const o=eye(p);
    fx(events,'gaze',p,o,{weapon:'gorgon',mod:''});
    for(const q of actors(s)){
      if(!meetsGaze(p,q))continue;
      cancelAttack(q);
      if(q.grunt)q.wind=0;
      q.stun=q.stone=2.8;q.vx=q.vz=0;
      fx(events,'petrify',p,eye(q),{target:q.id,weapon:'gorgon',mod:''});
    }
  }
  function hammerBlow(s,p,events){
    const o=eye(p),d=dir(p.yaw,min(-.13,p.pitch));
    // Stop before the first solid face. Breaking it must not deliver a
    // shockwave to the other side on the same tick.
    const ray=trace(s,o,d,p.id,3.85,.14);
    const head=add(o,d,max(0,ray.t-.19)),drop={x:0,y:-1,z:0};
    const at=add(head,drop,max(0,min(.85,walls(head,drop,1.12,true)-.21)));
    if(ray.bell)ring(s,p,events);
    sundae(s,p,at,events);
    shockwave(s,p,at,'godhammer',11,195,42,19,events);
  }
  function wield(s,p,input,dt,events){
    if(!p.hp||p.stun||p.bind)return;
    const r=p.relic,w=r.type;
    const action=(type,extra)=>fx(events,type,p,eye(p),{weapon:w,mod:'',...extra});
    const pressed=input.fire&&!r.held;
    r.held=!!input.fire;
    if(w==='eclipse'&&input.alt){
      const active=s.eclipses?.find(b=>b.id===p.id);
      if(active)active.pop=true;
    }
    if(r.wind){
      r.wind=max(0,r.wind-dt);
      if(r.wind>EPS)return;
      r.wind=0;p.ammo--;r.age=0;r.delay=.68;
      if(w==='godhammer'){
        r.charged=false;
        hammerBlow(s,p,events);
      }else gaze(s,p,events);
      return;
    }
    // Keep a fresh press through the short draw animation or the return
    // from the sky. A trigger already down on pickup never spends a use.
    if(pressed&&p.ammo&&r.delay<=.18&&(w!=='godhammer'||r.charged))r.queued=true;
    if(w==='godhammer'){
      const calling=input.alt&&p.ammo&&!r.delay&&!r.charged;
      const clear=calling&&openSky(p);
      if(calling&&!clear&&!r.blocked)action('roof');
      r.blocked=!!(calling&&!clear);
      r.charge=clear?r.charge+dt:0;
      r.raise=clamp(r.raise+dt*(clear?1.73:r.flash>.41?0:-3.6),0,1);
      if(clear){
        if(r.charge===dt){p.stealth=0;action('summon');}
        if(r.charge>=.92-EPS){
          r.charge=0;r.charged=true;r.flash=.66;
          action('thunder');
        }
      }
      if(!(pressed||r.queued)||r.delay||!p.ammo||r.raise>.1)return;
      delete r.queued;
      if(!r.charged){action(openSky(p)?'unlit':'roof');return;}
      p.stealth=0;r.wind=.24;
      action('heave');
    }else if(r.queued&&!r.delay&&p.ammo){
      delete r.queued;
      if(w==='gorgon'){
        p.stealth=0;r.wind=.52;
        action('glare');
      }else if(w==='eclipse'&&!s.eclipses?.some(b=>b.id===p.id)){
        const d=dir(p.yaw,p.pitch),speed=26;
        p.stealth=0;p.ammo--;r.delay=.61;r.age=0;
        (s.eclipses??=[]).push({...eye(p),id:p.id,uid:++s.nextProjectile,
          vx:d.x*speed,vy:d.y*speed,vz:d.z*speed,flight:.92,life:1.56});
        action('castStar');
      }
    }
  }
  function eclipseStep(s,dt,events){
    for(let i=s.eclipses.length-1;i>=0;i--){
      const b=s.eclipses[i],p=s.players[b.id];
      if(b.flight&&!b.pop){
        const d=unit({x:0,y:0,z:0},{x:b.vx,y:b.vy,z:b.vz}),travel=26*min(dt,b.flight);
        const ray=trace(s,b,d,b.id,travel+.32,.2);
        const step=max(0,ray.t-.32);
        Object.assign(b,add(b,d,step));
        b.flight=step<travel-EPS?0:max(0,b.flight-dt);
        if(b.flight>EPS)continue;
        b.vx=b.vy=b.vz=b.flight=0;
        fx(events,'collapse',p,b,{weapon:'eclipse',mod:''});
      }
      if(b.pop||(b.life-=dt)<EPS){
        shockwave(s,p,b,'eclipse',7.5,137,21,16,events);
        s.eclipses.splice(i,1);continue;
      }
      for(const q of actors(s)){
        if(!q.hp||q===p||sameTeam(p,q)||q.bind)continue;
        const center=point(q,q.eye*.62),gap=distance(center,b);
        if(gap>10||!visible(b,center))continue;
        const n=unit(center,b),speed=clamp(gap*6,0,15);
        // Converge near the centre without a slingshot through it.
        const f=min(1,dt*(q.shieldUp?1.5:5));
        q.vx+=(n.x*speed-q.vx)*f;q.vz+=(n.z*speed-q.vz)*f;
        q.vy+=(n.y*speed+7-q.vy)*f;
        q.impulse=max(.09,q.impulse);
      }
      for(const r of s.rockets){
        if(r.suspended||distance(r,b)>9||!visible(b,r))continue;
        const d=unit(r,b);
        for(const k of ['x','y','z'])r['v'+k]+=dt*(d[k]*84-r['v'+k]*2.4);
      }
    }
  }
  const restockTime=type=>rarities[rarityOf(type)].restock;
  function refill(p){
    if(p.ammo!==0)return;
    p.ammo=stats[p.weapon].ammo;
    delete p.hands;
    readyHands(p);
  }
  function stowEmpty(p,events){
    p.weapon=p.backup;p.ammo=p.backupAmmo;
    p.backup='fists';p.backupAmmo=-1;
    if(p.backupHands){p.hands=p.backupHands;p.hands.ages.fill(2);delete p.backupHands;}
    else delete p.hands;
    readyHands(p);
    fx(events,'swap',p);
  }
  function equip(s,p,input,dt,events){
    if(p.coinHeld&&!input.alt)delete p.coinHeld;
    if(p.bind)return;
    readyHands(p);
    if(p.hands)for(let i=0;i<4;i++)p.hands.ages[i]=min(2,p.hands.ages[i]+dt);
    coolWeapon(p,dt);
    p.counter=max(0,p.counter-dt);
    p.comboTime=max(0,p.comboTime-dt);
    if(!p.comboTime)p.combo=0;
    const locked=p.bloom||p.swing?.heavy&&p.swing.t<p.swing.windup+p.swing.active;
    const previous=p.weapon;
    p.pickDelay=max(0,p.pickDelay-dt);
    if(!input.use)p.useConsumed=false;
    holdRelic(p);
    if(p.relic)tickRelic(s,p,dt,events);
    // Hold a relic while it winds up or its strike is still flashing.
    const busy=p.relic&&(p.relic.wind||p.relic.flash>.35);
    if(!locked&&!busy&&input.swap&&!p.swapHeld&&p.backup!=='fists'&&p.stun<=0){
      [p.weapon,p.backup]=[p.backup,p.weapon];
      [p.ammo,p.backupAmmo]=[p.backupAmmo,p.ammo];
      if(p.arms){
        [p.hands,p.backupHands]=[p.backupHands,p.hands];
        readyHands(p);
        p.hands?.ages.fill(2);
      }
      p.cd=stats[previous].damage?max(.09,p.cd):.09; p.swing=null;
      fx(events,'swap',p);
    }
    p.swapHeld=!!input.swap;
    const detonator=p.weapon==='tnt'&&wired(s,p);
    if(!locked&&!busy&&((input.use&&!p.useConsumed)||p.weapon==='fists'||(!s.horde&&p.ammo===0&&!detonator))&&!p.pickDelay){
      let which=-1,near=1.55;
      for(let i=0;i<s.pickups.length;i++){
        const item=s.pickups[i],dist=distance(p,item);
        if(dist<near&&visible(eye(p),point(item,.55))){which=i;near=dist;}
      }
      if(which>=0){
        const item=s.pickups.splice(which,1)[0];
        if(item.pad)s.restock.push({...item,left:restockTime(item.type)});
        if(p.weapon===item.type&&p.ammo>=0){
          if(p.hands)p.hands.ammo=p.hands.ammo.map(n=>n+item.ammo);
          p.ammo+=item.ammo*(p.hands?4:1);
        }else{
          if(p.ammo!==0&&p.weapon!=='fists'){
            if(p.backup==='fists'||p.backupAmmo===0){
              p.backup=p.weapon;p.backupAmmo=p.ammo;
              if(p.hands)p.backupHands=p.hands;
            }else{
              const ammo=p.hands?.ammo[0]??p.ammo;
              if(ammo)s.pickups.push({...point(item),expires:s.elapsed+12,type:p.weapon,ammo});
            }
          }
          p.weapon=item.type;p.ammo=item.ammo;
          delete p.hands;
          readyHands(p);
        }
        p.pickDelay=.22;p.swing=null;p.cd=.095;p.useConsumed=!!input.use;
        fx(events,'pickup',p);
      }
    }
    if(s.horde)horde.reload(p,dt,events);
    else if(!p.bloom&&!p.relic&&p.ammo===0&&!p.cd&&!(p.weapon==='balloon'&&hasBalloons(s,p))&&!(p.weapon==='tnt'&&wired(s,p))&&
        !((p.weapon==='star'||p.weapon==='pearl')&&s.rockets.some(r=>r.weapon===p.weapon&&r.id===p.id)))
      stowEmpty(p,events);
    if(previous!==p.weapon){
      holdRelic(p);
      if(p.relic)p.relic.held=!!input.fire;
      p.aim=p.buffer=p.counter=p.combo=p.comboTime=0;
      p.burst=p.heat=0;
      p.swing=null;delete p.windup;
    }
    p.guard=!p.cuffed&&!p.shieldUp&&!!stats[p.weapon].blade&&!stats[p.weapon].special&&!!input.alt&&!p.stun&&!p.swing;
    p.guardTime=p.guard?p.guardTime+dt:0;
  }
  // Non-scoring actors share traces and collision with fighters but never have
  // a seat, an inventory to loot or any say in who wins a round.
  const actors=s=>s.grunts?.length?s.players.concat(s.grunts):s.players;
  function supply(p,amount,source,events){
    if(!p.hp||p.hp>=100)return;
    amount=min(100-p.hp,amount);
    p.hp+=amount;
    fx(events,'heal',p,point(p,1),{amount,source});
  }
  function denKind(s){
    // A separate stream keeps the weapon deal and pellet spread unchanged
    // when encounters are switched on. Only one jailer can be active.
    s.denSeed=(Math.imul(s.denSeed??(s.seed^0x76564321),1664525)+1013904223)>>>0;
    const mixed=Math.imul(s.denSeed^s.denSeed>>>15,0x7feb352d);
    const roll=((mixed^mixed>>>16)>>>0)/4294967296;
    if(roll<.065&&!s.grunts.some(g=>g.hp&&g.kind==='gimp'))return 'gimp';
    return roll>=.065&&roll<.29?'imp':'grunt';
  }
  function gruntAt(at,id,kind='grunt'){
    return {...point(at),id,kind,grunt:true,hp:25,weapon:'fists',ammo:-1,backup:'fists',
      vx:0,vy:0,vz:0,yaw:Math.atan2(-at.x,-at.z),pitch:0,walk:0,stride:id,eye:gruntEye,
      ground:true,wall:0,wallDelay:0,wallGrace:0,wallBeat:0,wallTime:0,airTime:0,aim:0,
      jumpQueue:0,slideQueue:0,skid:0,dash:0,slideTime:0,slide:false,stun:0,impulse:0,
      wind:0,cd:1.3,scan:.055*(id-4),respawn:0};
  }
  function encounters(s){
    const map=Arena.at(s.map),limit=(map.extent||18)-1;
    // Grunt dens fill each sector. Medkits are rarer: two per arena.
    const [dens,per]=tweakScale.grunts[s.gruntCount]||[s.map===0?3:4,1];
    const n=s.gruntsEnabled?dens:2;
    const pads=[],floor=map.boxes.filter(b=>b.y<0);
    // Fit the same capsule to legal floor positions on every map. Keep one
    // source per sector, away from starting guns, jump pads and hazards.
    const candidates=[];
    for(let x=-limit;x<=limit;x+=2)for(let z=-limit;z<=limit;z+=2){
      const a={x,y:0,z};
      if(!floor.some(b=>abs(x-b.x)<b.w/2&&abs(z-b.z)<b.d/2)||!room(a,0,H))continue;
      if(map.hazards.some(h=>distance(h,a)<h.r+1.5)||map.spawns.some(b=>distance(b,a)<6))continue;
      if(s.pickups.some(b=>distance(b,a)<2)||s.gear?.some(b=>distance(b,a)<2))continue;
      candidates.push(a);
    }
    for(let i=0;i<n;i++){
      const angle=(i+s.round*.13)*2*Math.PI/n,r=limit*.58;
      const goal={x:sin(angle)*r,y:0,z:cos(angle)*r};
      let best=Infinity,at;
      for(const a of candidates){
        const d=distance(a,goal);
        if(d>=best||pads.some(b=>distance(a,b)<6))continue;
        best=d;at=a;
      }
      if(at)pads.push(at);
    }
    if(s.gruntsEnabled){
      s.grunts=[];
      for(let k=0;k<per;k++)for(const den of pads){
        // A doubled den starts its next grunt on the nearest free floor spot.
        const at=k?candidates.filter(a=>s.grunts.every(g=>distance(a,g)>1.8)).sort((a,b)=>distance(a,den)-distance(b,den))[0]:den;
        if(at)s.grunts.push(stampGrunt(s,gruntAt(at,4+s.grunts.length,denKind(s))));
      }
      s.packs=[];
      s.dens=pads;
    }else{
      s.grunts=[];
      s.packs=pads.map(at=>({...at,respawn:0}));
    }
  }
  function releaseGrunt(s,g){
    if(g.owner==null)return;
    delete s.players[g.owner].possessing;
    delete g.owner;
    delete g.swipeId;g.wind=0;g.scan=0;g.cd=max(g.cd,1);
  }
  function possession(s,inputs){
    for(const g of s.grunts){
      const p=s.players[g.owner];
      if(p&&(!g.hp||p.hp||p.absent||p.waiting||p.possessing!==g.id||s.phase!=='live'))releaseGrunt(s,g);
    }
    for(const p of s.players){
      if(p.hp||p.absent||p.waiting||s.phase!=='live')continue;
      if(p.possessing!=null&&s.grunts[p.possessing-4]?.owner!==p.id)delete p.possessing;
      const pressed=!!inputs[p.id]?.possess;
      if(pressed&&!p.possessHeld){
        if(p.possessing!=null)releaseGrunt(s,s.grunts[p.possessing-4]);
        else{
          const g=s.grunts.filter(g=>g.hp&&g.owner==null).sort((a,b)=>distance(a,p)-distance(b,p))[0];
          if(g){g.owner=p.id;p.possessing=g.id;g.wind=0;if(!g.bound)g.cd=0;g.swipeId=0;}
        }
      }
      p.possessHeld=pressed;
    }
  }
  function steerGrunt(g,foe,dt){
    const gap=distance(g,foe);
    g.scan-=dt;
    if(g.scan<=0){
      g.scan=.36;
      // Reuse the layered rival navigation grid. A bare simulation (without
      // Bots) still pursues nearby fighters using collision-constrained steering.
      const q=typeof Bots!=='undefined'&&Bots.waypoint?Bots.waypoint(g,foe):foe;
      g.tx=q.x;g.ty=q.y;g.tz=q.z;
    }
    const reach=g.scale||1;
    const close=gap<2.6*reach&&visible(eye(g),point(foe,1));
    const dx=(close?foe.x:g.tx??foe.x)-g.x,dz=(close?foe.z:g.tz??foe.z)-g.z;
    const heading=Math.atan2(dx,dz),turn=heading-g.yaw;
    const yaw=g.yaw+clamp(Math.atan2(sin(turn),cos(turn)),-dt*6,dt*6);
    const blocked=g.ground&&hypot(g.vx,g.vz)<.5&&gap>2.6;
    g.stuck=blocked?(g.stuck||0)+dt:0;
    return {yaw,pitch:0,forward:close&&gap<1.34*reach?0:.41,fire:close&&gap<1.86*reach&&cos(turn)>.72,jump:g.stuck>.55};
  }
  function steerImp(g,foe,dt,time){
    const bob=sin(2.7*time+g.id)*.31;
    const hover=y=>clamp((y+bob-g.y)*2,-4.5,4.5);
    if(!foe)return {fly:hover(2)};
    const o=eye(g),at=point(foe,foe.eye*.72);
    if(!visible(o,at)){
      const path=steerGrunt(g,foe,dt);
      return {...path,fire:false,fly:hover((g.ty??foe.y)+.68)};
    }
    const dx=at.x-o.x,dz=at.z-o.z,gap=hypot(dx,dz),angle=Math.atan2(dx,dz)-g.yaw;
    const yaw=g.yaw+clamp(Math.atan2(sin(angle),cos(angle)),-dt*5,dt*5);
    return {yaw,pitch:Math.atan2(at.y-o.y,gap),fly:hover(foe.y+2.18),
      forward:gap>10?.51:gap<5?-.34:0,strafe:.23*sin(1.32*time+g.id),
      fire:gap<19&&cos(angle)>.985};
  }
  function throwEmber(s,g,events){
    const o=eye(g),d=dir(g.yaw,g.pitch),speed=12;
    (s.fireballs??=[]).push({...o,id:g.id,uid:++s.nextProjectile,
      vx:d.x*speed,vy:d.y*speed,vz:d.z*speed,life:2});
    fx(events,'spit',g,o);
  }
  const wardsClaws=p=>p.guard||p.shieldUp||p.bubble||p.shieldTick;
  function embers(s,live,dt,events){
    if(!s.fireballs?.length)return;
    for(let i=s.fireballs.length-1;i>=0;i--){
      const r=s.fireballs[i];
      if(s.fields.some(b=>b.weapon==='chrono'&&distance(b,r)<b.radius&&visible(b,r))){
        r.suspended=true;continue;
      }
      if(r.suspended)delete r.suspended;
      const speed=hypot(r.vx,r.vy,r.vz),d={x:r.vx/speed,y:r.vy/speed,z:r.vz/speed};
      let t=min(walls(r,d,speed*dt),bellRay(r,d,.11)),victim=null;
      for(const p of live){
        if(!p.hp)continue;
        const hit=fighterRay(p,r,d,.12);
        if(hit.t<t){victim=p;t=hit.t;}
      }
      Object.assign(r,add(r,d,t));r.life-=dt;
      if(t>=speed*dt&&r.life>0)continue;
      if(victim){
        const before=victim.hp;
        if(s.horde){
          if(!victim.guard&&!victim.ember)hurt(s.grunts[r.id-4],victim,'ember',13,events);
        }else if(!wardsClaws(victim)&&!victim.ember)victim.hp-=clamp(victim.hp-1,0,6);
        const damage=before-victim.hp;
        if(damage)victim.calm=0;
        fx(events,'gruntSwipe',victim,r,{grunt:r.id,fireball:true,damage});
      }
      fx(events,'cinder',s.grunts[r.id-4],r);
      s.fireballs.splice(i,1);
    }
  }
  function cancelAttack(p){
    p.buffer=p.burst=p.combo=p.counter=p.spin=p.aim=0;
    p.swing=null;p.slamAxe=p.guard=p.fireHeld=false;
    delete p.windup;delete p.bloom;
    if(p.relic){
      p.relic.charge=p.relic.raise=p.relic.wind=0;
      p.relic.held=p.relic.blocked=false;
      delete p.relic.queued;
    }
  }
  function swipe(g,foes,events){
    const axis=dir(g.yaw,0);
    if(g.bound)delete g.bound;
    for(const p of foes){
      if(!p.hp||distance(p,g)>2.13*(g.scale||1)||dot(axis,unit(g,p))<.4||!visible(eye(g),point(p,1)))continue;
      // PvP owns the last hit. Swipes cannot burn a one-shot shield or a
      // recall charm and can be dodged by stepping out during the windup.
      const protectedHit=wardsClaws(p),damage=protectedHit?0:clamp(p.hp-1,0,4);
      p.hp-=damage;
      if(damage)p.calm=0;
      if(g.kind==='gimp'&&!protectedHit&&!p.cuffed){cancelAttack(p);p.cuffed=5;g.bound=true;}
      fx(events,'gruntSwipe',p,eye(g),{grunt:g.id,weapon:'fists',damage,cuffed:!!g.bound});
      break;
    }
  }
  function encounterStep(s,inputs,dt,events){
    if(!s.gruntsEnabled){
      for(const pack of s.packs){
        pack.respawn=max(0,pack.respawn-dt);
        if(pack.respawn)continue;
        for(const p of s.players){
          if(!p.hp||p.hp>=100||distance(pack,p)>1.22||!visible(eye(p),point(pack,.5)))continue;
          supply(p,25,'pack',events);pack.respawn=30;break;
        }
      }
      return;
    }
    possession(s,inputs);
    const live=s.players.filter(p=>p.hp);
    if(!live.length)return;
    embers(s,live,dt,events);
    for(let i=0;i<s.grunts.length;i++){
      const g=s.grunts[i];
      if(!g.hp){
        g.respawn=max(0,g.respawn-dt);
        if(g.respawn)continue;
        let at;
        for(let j=0;j<s.dens.length;j++){
          const site=s.dens[(i+j)%s.dens.length];
          if(live.every(p=>distance(site,p)>6)&&s.grunts.every(q=>!q.hp||distance(site,q)>3)){
            at=site;break;
          }
        }
        if(at)s.grunts[i]=stampGrunt(s,gruntAt(at,g.id,denKind(s)));
        else g.respawn=1;
        continue;
      }
      const controlled=g.owner!=null,imp=g.kind==='imp';
      const foe=live.filter(p=>!p.stealth).reduce((a,b)=>a&&distance(g,a)<=distance(g,b)?a:b,null);
      const cmd=controlled?(inputs[g.owner]||{}):imp?steerImp(g,foe,dt,s.elapsed):foe?steerGrunt(g,foe,dt):{};
      g.cd=max(0,g.cd-dt);
      if(g.wind){
        g.wind=max(0,g.wind-dt);
        if(g.wind<EPS){
          g.wind=0;
          if(imp)throwEmber(s,g,events);
          else swipe(g,live,events);
          g.cd=gruntCool(g);
        }
      }else if(g.cd<EPS&&cmd.fire&&!g.stun){
        g.wind=controlled?claws.wind:.5;
        if(controlled)g.swipeId++;
      }
      const scale=controlled?(g.wind?.58:.69)/max(1,hypot(cmd.forward||0,cmd.strafe||0)):g.wind?0:1;
      const fly=controlled?5*((cmd.jump?1:0)-(cmd.slide?1:0)):g.wind?0:cmd.fly;
      const locked=g.wind&&!controlled;
      move(g,{yaw:locked?g.yaw:cmd.yaw,pitch:locked?g.pitch:cmd.pitch,forward:(cmd.forward||0)*scale,
        strafe:(cmd.strafe||0)*scale,jump:!imp&&!g.wind&&cmd.jump,fly},dt,null,s.fields,null,s.cycleTime);
      outOfBounds(s,g,events);
    }
  }
  function outOfBounds(s,p,events){
    const limit=Arena.at(s.map).voidY;
    if(limit==null||p.y>limit)return false;
    const killer=p.creditTime?s.players[p.lastRival]:null;
    hurt(killer&&!teammate(killer,p)?killer:p,p,'void',p.hp,events,point(p),'body',{mod:''});
    return true;
  }
  function step(s,inputs,dt=TICK){
    const events=[];
    Arena.select(s.map,s.integrity);
    // Let a finishing cast burn out on the results screen without more hits.
    if(s.phase==='end'||s.phase==='over')
      for(const p of s.players)if(p.bloom)castBloom(s,p,events,dt);
    if(s.phase==='over') return events;
    s.elapsed+=dt;
    if(s.phase==='live'&&!s.limit&&!s.solo)s.time+=dt;
    else s.time=max(0,s.time-dt);
    if(s.phase==='countdown'){
      if(!s.time){s.phase='live';s.time=s.limit;fx(events,'go',s.players[0]);}
      return events;
    }
    if(s.phase==='end'||s.phase==='draft'){
      if(s.phase==='draft')draftStep(s,inputs);
      else if(!s.time&&openDraft(s))return events;
      if(!s.time){
        s.round++; reset(s); countdown(s);
        fx(events,'start',s.players[0]);
      }
      return events;
    }
    if(s.destructible&&!s.training)s.cycleTime+=dt;
    s.bell=max(0,s.bell-dt);
    for(let i=s.pickups.length-1;i>=0;i--)if(s.pickups[i].expires<=s.elapsed)s.pickups.splice(i,1);
    for(let i=s.restock.length-1;i>=0;i--){
      const item=s.restock[i];
      item.left=max(0,item.left-dt);
      if(item.left||s.pickups.some(q=>distance(q,item)<1))continue;
      if(s.players.some(p=>p.hp&&(p.weapon===item.type||p.backup===item.type))||
        s.pickups.some(q=>q.type===item.type))continue;
      s.restock.splice(i,1);delete item.left;s.pickups.push(item);
    }
    updateBinds(s,inputs,dt,events);
    // Resolve all movement, equipment and parries before processing weapon contact.
    // Rotate first action by tick to avoid a systematic first-slot advantage.
    const n=s.players.length, offset=Math.floor(s.elapsed/TICK)%n;
    // Read pre-movement contact positions so jump ordering cannot decide a kick.
    const contactsAtStart=s.players.some(p=>p.hp&&!p.ground&&(p.jumpQueue||inputs[p.id]?.jump&&!p.jumpHeld))?
      s.players.map(p=>({...point(p),id:p.id,hp:p.hp,eye:p.eye,scale:p.scale,stealth:p.stealth,team:p.team})):null;
    for(const p of s.players)if(p.shieldTick)delete p.shieldTick;
    for(let i=0;i<n;i++){
      const p=s.players[(offset+i)%n],input=inputs[p.id]||{};
      if(p.hp<=0) continue;
      // An online fighter leaving rest first moves through the commands that
      // were in flight while the server stood them still, as they predicted.
      if(input.earlier)for(const early of input.earlier)move(p,early,dt,events,s.fields,contactsAtStart,s.cycleTime);
      move(p,input,dt,events,s.fields,contactsAtStart,s.cycleTime);
      if(p.regen)regenerate(p,dt);
      useGear(s,p,input,events,dt);
      if(outOfBounds(s,p,events))continue;
      if(s.map===31&&s.cycleTime){
        const r=Arena.pulse(s.cycleTime),pass=Math.floor(s.cycleTime/10);
        if(r&&p.shockedAt!==pass&&p.y<.72&&abs(hypot(p.x,p.z)-r)<.57){
          p.shockedAt=pass;
          kick(p,unit({x:0,y:0,z:0},p),7,4.4);
          fx(events,'environment',p,p,{kind:'surge'});
          hurt(p,p,'surge',25,events);
          if(!p.hp)continue;
        }
      }
      if(p.slamAxe&&p.ground){
        p.slamAxe=false;
        nova(s,p,events,false);
      }
      if(p.ground&&s.elapsed>=(p.burnUntil||0)&&Arena.at(s.map).hazards.some(h=>h.type==='lava'&&abs(p.y-h.y)<.12&&hypot(p.x-h.x,p.z-h.z)<h.r)){
        p.burnUntil=s.elapsed+.4;
        hurt(p,p,'lava',16,events);
        if(!p.hp)continue;
      }
      if(s.horde&&input.use&&horde.patient(s,p))p.useConsumed=true;
      equip(s,p,input,dt,events);
    }
    if(s.horde)horde.tick(s,inputs,dt,events);
    else if(s.gruntsEnabled!=null)encounterStep(s,inputs,dt,events);
    const contacts=events.length;
    for(let i=0;i<contacts;i++){
      const e=events[i];
      if(e.playerKick){
        const rival=s.players[e.target];
        if(rival.hp&&!rival.bind&&!rival.shieldUp&&!rival.guard)
          kick(rival,{x:e.nx,y:0,z:e.nz},3.5);
      }
      if(e.type==='slam')hurt(s.players[e.id],s.players[e.target],'gravity',min(48,e.speed*1.7),events,e,'body',{slam:true});
    }
    for(let i=0;i<n;i++){
      const p=s.players[(offset+i)%n];
      fire(s,p,inputs[p.id]||{},events,dt);
    }
    for(const p of s.players) sweep(s,p,dt,events);
    if(s.eclipses?.length)eclipseStep(s,dt,events);
    missiles(s,dt,events);
    stormStep(s,dt,events);
    if(s.puck)skate(s,events,dt);
    for(const r of s.rockets)r.uid??=++s.nextProjectile;
    fieldsStep(s,dt,events);
    wildStep(s,dt,events);
    minesStep(s,dt,events);
    blastCover(s,events);
    if(s.horde)horde.reactions(s,events);
    for(const p of s.players)if(p.recalling!=null)recall(p,events);
    for(const p of s.players)if(p.death&&p.death.at===undefined)p.death.at=s.elapsed;
    if(s.gruntsEnabled)for(const g of s.grunts)if(!g.hp){
      if(g.death)g.death.at??=s.elapsed;
      releaseGrunt(s,g);
    }
    if(s.horde){
      horde.finish(s,events);
      return events;
    }
    // The firing range owns its respawns. A target kill never scores a round.
    if(s.training&&s.players[0].hp)return events;
    let alive=s.players.filter(p=>p.hp>0);
    if(s.solo){
      if(!alive.length){s.phase='end';s.time=1.4;}
      return events;
    }
    const lastSide=s.teams?new Set(alive.map(p=>p.team)).size<=1:alive.length<=1;
    const timeUp=s.limit&&!s.time;
    if(timeUp||(lastSide&&n>1)){
      let winner;
      if(s.teams){
        const health=[0,0];
        for(const p of alive)health[p.team]+=p.hp;
        const side=health[0]>health[1]?0:health[1]>health[0]?1:-1;
        winner=alive.find(p=>p.team===side);
        for(const p of s.players)if(p.team===side&&!p.absent&&!p.waiting)p.score++;
      }else{
        alive.sort((a,b)=>b.hp-a.hp);
        winner=alive.length&&alive[0].hp!==alive[1]?.hp?alive[0]:null;
        if(winner)winner.score++;
      }
      s.outcome=timeUp?'time':'last';
      if(s.gruntsEnabled)for(const g of s.grunts)releaseGrunt(s,g);
      s.winner=winner?winner.id:-1; s.time=RESULTS;
      s.phase=winner&&winner.score>=5?'over':'end';
      fx(events,'end',winner||s.players[0],winner||s.players[0],{id:s.winner});
    }
    return events;
  }
  // Small standalone weapon tests can still run with just Arena and Sim.
  const horde=typeof createHorde==='function'&&createHorde({
    point,eye,unit,distance,fx,visible,room,move,hurt,kick,supply,floorAt,cancelAttack,
    freshPlayer,gruntAt,steerGrunt,steerImp,throwEmber,embers,stats,openDraft,deal,boxRay,ignite,chip,trace,dir
  });
  return {catalog,horde,botRoster,BEAT,COUNTDOWN,RESULTS,roundTimes,roundLimit,timeValue,roundAge,restockTime,countdown,gearTimers,mapLoot,perks,choose,extras,extrasAlias,partyKeys,liveTweaks,tweaks,tweakChoice,gruntLevel,gruntValue,sprint,counterWindow,claws,gruntCool,gruntAt,relics,openSky,meetsGaze,grantGear,refill,gruntPose,gruntScale,stats,hints,rig,effect,create,reset,step,visible,floorAt,predict,bellBands,mapRay,mapOrder,mapChoice,mapValue,presets,presetItems,rarities,tierOrder,themes,items,rarityOf,themesOf,dealPad,weaponOrder,weaponKinds,weaponKind,gearKinds,gearKind,gearOrder,lootOrder,lootGroups,lootFilters,lootChoice,lootValue};
})();
