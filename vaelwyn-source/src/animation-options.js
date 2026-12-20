// Only interchangeable animations belong in the character editor.
export const animationSlots=[
  {id:'idle',state:'Idle',label:'Idle',clips:['Idle_A','Idle_B']},
  {id:'walk',state:'Walking_A',label:'Walking',clips:['Walking_A','Walking_B','Walking_C']},
  {id:'run',state:'Running_A',label:'Running',clips:['Running_A','Running_B']},
  {id:'jump',state:'Jump_Idle',label:'Jumping',clips:['Jump_Idle','Jump_Full_Short','Jump_Full_Long']},
  {id:'death',state:'Death',label:'Death',clips:['Death_A','Death_B']},
  {id:'melee',state:'Melee_Attack',label:'Melee',clips:['H1','H2']},
  {id:'holding',state:'Holding',label:'Holding',clips:['Holding_A','Holding_B','Holding_C']},
  {id:'work',state:'Work',label:'Work',clips:['Work_A','Work_B','Work_C']},
  {id:'working',state:'Working',label:'Working',clips:['Working_A','Working_B','Working_C']}
];

// Keep previously saved attack variants when upgrading older character saves.
const meleeClips={
  H1:['Melee_1H_Attack_Chop','Melee_1H_Attack_Jump_Chop','Melee_1H_Attack_Slice_Diagonal',
    'Melee_1H_Attack_Slice_Horizontal','Melee_1H_Attack_Stab'],
  H2:['Melee_2H_Attack_Chop','Melee_2H_Attack_Slice','Melee_2H_Attack_Spin',
    'Melee_2H_Attack_Spinning','Melee_2H_Attack_Stab']
};
export function animationChoices(saved={}) {
  const choices=Object.fromEntries(animationSlots.map(slot=>[
    slot.id,slot.clips.includes(saved?.[slot.id])?saved[slot.id]:slot.clips[0]
  ]));
  for(const [mode,key] of [['H1','melee1H'],['H2','melee2H']])
    choices[key]=meleeClips[mode].includes(saved?.[key])?saved[key]:meleeClips[mode][0];
  return choices;
}

function meleeClip(mode,choices) {
  const key=mode==='H2'?'melee2H':'melee1H';
  return meleeClips[mode].includes(choices?.[key])?choices[key]:meleeClips[mode][0];
}

export function gameplayClip(state,choices) {
  // Spells determine their own animation. A held raise stays on its last frame.
  const fixed={
    Spellcast:'Ranged_Magic_Spellcasting',
    Spellcast_Raise:'Ranged_Magic_Raise',
    Spellcast_Hold:'Ranged_Magic_Spellcasting',
    Spellcast_Raise_Hold:'Ranged_Magic_Raise'
  };
  if(fixed[state])return fixed[state];
  if(state==='Melee_Attack')return meleeClip(choices?.melee==='H2'?'H2':'H1',choices);
  if(state==='Melee_1H_Attack')return meleeClip('H1',choices);
  if(state==='Melee_2H_Attack')return meleeClip('H2',choices);
  if(state==='Death_Pose')return gameplayClip('Death',choices)+'_Pose';
  const slot=animationSlots.find(s=>s.state===state);
  return slot?(slot.clips.includes(choices?.[slot.id])?choices[slot.id]:slot.clips[0]):state;
}

export function animationPlayback(state) {
  if(state.startsWith('Dodge_'))return 'once';
  if(state==='Spellcast_Hold'||state==='Spellcast_Raise_Hold'||state==='Death_Pose')return 'hold';
  if(['Spellcast','Spellcast_Raise','Death','Melee_Attack','Melee_1H_Attack','Melee_2H_Attack','Work'].includes(state))return 'once';
  return 'loop';
}
