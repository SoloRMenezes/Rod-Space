// Numeric cell coordinates avoid allocating string keys on every movement query.
export function createCollisionIndex(size=8) {
  const columns=new Map(),empty=Object.freeze([]);
  function add(item,minX,maxX,minZ,maxZ,padding=.28) {
    for(let x=Math.floor((minX-padding)/size);x<=Math.floor((maxX+padding)/size);x++){
      let column=columns.get(x);
      if(!column){column=new Map();columns.set(x,column);}
      for(let z=Math.floor((minZ-padding)/size);z<=Math.floor((maxZ+padding)/size);z++){
        let cell=column.get(z);
        if(!cell){cell=[];column.set(z,cell);}
        cell.push(item);
      }
    }
  }
  function at(x,z){return columns.get(Math.floor(x/size))?.get(Math.floor(z/size))||empty;}
  return {add,at};
}
