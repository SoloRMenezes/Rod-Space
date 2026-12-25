export const spells=[
  ['pulse','Pulse','Damages and pushes nearby enemies.','Force',25,2,'Z'],
  ['heal','Heal','Restores 30 health, or 15 during dungeon combat.','Restoration',30,5,'X'],
  ['blink','Blink','Teleports up to 15 metres towards your aim.','Movement',20,4,'C'],
  ['barrier','Barrier','Absorbs one hit for up to 8 seconds.','Protection',30,8,'V'],
  ['lantern','Lantern','Lights the area for 25 seconds.','Light',10,3,'B'],
  ['fireball','Ember Orb','Launches a fireball that bursts around its first target.','Flame',32,5,'R'],
  ['frost','Frost Lance','Strikes a distant enemy and slows its movement for 4 seconds.','Frost',22,4,'T'],
  ['wind','Gale Sweep','Pushes enemies away in a cone and briefly stuns them.','Wind',24,6,'Y'],
  ['grove','Healing Grove','Creates a grove that restores health while you stand inside it.','Restoration',38,18,'U'],
  ['ward','Sanctuary Seal','Creates a circle that halves incoming damage while you stand inside it.','Protection',35,16,'H']
];
export const spellCosts=Object.fromEntries(spells.map(([id,,,,cost])=>[id,cost]));
export const spellCooldowns=Object.fromEntries(spells.map(([id,,,,,seconds])=>[id,seconds]));
export const spellKeys=Object.fromEntries(spells.map(([id,,,,,,key])=>['Key'+key,id]));
