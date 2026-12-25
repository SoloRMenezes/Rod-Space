export const hostileRadius=height=>Math.max(.42,Math.min(1.05,height*.32));
export function projectileHitsHostile(p,h){
 const q=h.root.position,height=h.hitHeight||2.3,radius=h.hitRadius||.7;
 return Math.hypot(q.x-p.x,q.z-p.z)<radius&&p.y>q.y-.1&&p.y<q.y+height;
}
