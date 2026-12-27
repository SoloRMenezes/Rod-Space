// Limit parallel model parsing so the loading animation can keep painting.
export async function loadInBatches(items,load,concurrency=8){
  let next=0;
  const results=new Array(items.length);
  async function worker(){
    while(next<items.length){
      const index=next++;
      results[index]=await load(items[index],index);
      if(index%8===0)await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  await Promise.all(Array.from({length:Math.min(concurrency,items.length)},worker));
  return results;
}

export function yieldToBrowser(){
  return globalThis.scheduler?.yield ? globalThis.scheduler.yield() :
    new Promise(resolve=>setTimeout(resolve,0));
}
