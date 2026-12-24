export const adminEntities=['goblin','skeleton','boneRogue','boneMage','boneWarrior','rogue','knight','mage','golem','ice','demon','dracula','gulk','alpha'];
export function parseAdminCommand(input) {
  const [name,...args]=input.trim().replace(/^\//,'').split(/\s+/);
  const number=(value,min,max)=>{
    const n=Number(value);
    if(value===undefined || value==='' || !Number.isFinite(n) || n<min || n>max)throw new Error('Value must be '+min+'–'+max+'.');
    return n;
  };
  switch(name?.toLowerCase()) {
    case 'unstuck': case 'fog': case 'fly': case 'freeze': case 'clear': case 'heal': return {name:name.toLowerCase()};
    case 'speed': return {name:'speed',value:number(args[0],4,100)};
    case 'time': {
      const presets={day:12,sunset:18,night:0, sunrise:6};
      const value=Object.hasOwn(presets,args[0]?.toLowerCase())?presets[args[0].toLowerCase()]:number(args[0],0,24);
      return {name:'time',value};
    }
    case 'spawn': {
      const entity=adminEntities.find(v=>v.toLowerCase()===args[0]?.toLowerCase());
      if(!entity)throw new Error('Choose an entity from the list.');
      return {name:'spawn',entity,count:Math.floor(number(args[1]??1,1,16))};
    }
    default: throw new Error('Commands: fly, unstuck, speed, time, freeze, fog, spawn, clear, heal.');
  }
}

export function isAdminShortcut(event) {
  if(event.ctrlKey || event.metaKey || event.altKey)return false;
  return event.key==='-' || event.key==='−' ||
    ((!event.key || event.key==='Unidentified') && ['Minus','NumpadSubtract'].includes(event.code));
}
