'use strict';
// Put an item in a match the only way one gets there: a pad deals it. The
// pad at `at` asks for `type`, Sim.dealPad deals from the match's own pool,
// and the item lands in s.pickups (as a restocking pad) or s.gear, as a
// round's deal leaves it. Throws if the pad can't deal it, since then
// nothing could spawn it.
function padItem(Sim,s,type,at){
  const armed=!!Sim.stats[type],pad={x:at.x,y:at.y,z:at.z,want:[type],kind:armed?'weapon':'gear'};
  const pool=[...s.weapons||Sim.weaponOrder(),...s.kit||Sim.gearOrder()];
  s.armory??={seed:s.seed,history:[],turn:0};
  const dealt=Sim.dealPad(s,s.armory,pad,pool,{taken:[],gear:0});
  if(dealt!==type)throw new Error(`a pad can't deal ${type} in this match`);
  const item={x:at.x,y:at.y,z:at.z,type,...armed?{ammo:Sim.stats[type].ammo,pad:true}:{}};
  (armed?s.pickups:s.gear).push(item);
  return item;
}
module.exports={padItem};
