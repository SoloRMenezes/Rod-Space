// Two adjoining squares, each matching the original terrain grid.
export const OLD_WORLD_LIMIT=740;
export const SQUARE_HALF=800;
export const EAST_EDGE=2400;
export const MAP_EXTENT=2450;
export const EAST_GRID_MAX=1680;
export function inEasternLand(x,z,padding=0){
 return x>=SQUARE_HALF-padding&&x<EAST_EDGE+padding&&Math.abs(z)<SQUARE_HALF+padding;
}
export function inWorld(x,z){
 return Number.isFinite(x)&&Number.isFinite(z)&&x>=-SQUARE_HALF&&x<EAST_EDGE&&z>=-SQUARE_HALF&&z<SQUARE_HALF;
}
