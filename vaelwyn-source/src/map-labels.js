// Adapted from the original RoV mapui.js label placement.
const overlaps=(a,b,p)=>!(a.x+a.w+p<=b.x||b.x+b.w+p<=a.x||a.y+a.h+p<=b.y||b.y+b.h+p<=a.y);
export function layoutMapLabels(items,width,height,blocked=[],pad=2){
  const taken=blocked.slice(),placed=[];
  for(const item of items.slice().sort((a,b)=>b.priority-a.priority||a.y-b.y||a.x-b.x)){
    const {x,y,w,h}=item,g=item.gap??8;
    const candidates=[
      {x:x+g,y:y-h/2,tx:x+g,ty:y,align:'left'},
      {x:x-g-w,y:y-h/2,tx:x-g,ty:y,align:'right'},
      {x:x-w/2,y:y-g-h,tx:x,ty:y-g-h/2,align:'center'},
      {x:x-w/2,y:y+g,tx:x,ty:y+g+h/2,align:'center'}
    ];
    const box=candidates.map(c=>({...c,w,h})).find(c=>c.x>=2&&c.y>=2&&c.x+w<=width-2&&c.y+h<=height-2&&!taken.some(t=>overlaps(c,t,pad)));
    if(box){taken.push(box);placed.push({...box,id:item.id});}
  }
  return placed;
}
