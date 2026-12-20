// Offsets are measured in head-local model units.
export const fitAxes=['x','y','z'];
export const fitStep=.01;
export const fitLimit=.30;
export function fitValue(value) {
  const number=Number(value);
  return Number.isFinite(number)?Math.round(Math.max(-fitLimit,Math.min(fitLimit,number))*100)/100:0;
}
export function fitOffsets(value) {
  return Object.fromEntries(fitAxes.map(axis=>[axis,fitValue(value?.[axis])]));
}

// Source frames have different rest poses and widths.
export function glassesPlacement(kind) {
  if(kind==='loreGlasses')return {y:.04,z:.03,width:1.22};
  if(kind==='sunglasses')return {y:-.025,z:.05,width:1};
  return {y:-.03,z:.07,width:1};
}
