// The original GLB remains available for browsers without gzip streams or a
// failed compressed request. Both paths use the same GLTF parser.
export async function loadAnimationAsset(loader,original,compressed){
  if(typeof DecompressionStream!=='function')return loader.loadAsync(original);
  const manager=loader.manager;
  manager.itemStart(compressed);
  try {
    const response=await fetch(compressed);
    if(!response.ok||!response.body)throw Error('Compressed animation unavailable');
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    const bytes=await new Response(stream).arrayBuffer();
    return await loader.parseAsync(bytes,new URL('.',new URL(original,document.baseURI)).href);
  } catch {
    return await loader.loadAsync(original);
  } finally {
    manager.itemEnd(compressed);
  }
}
