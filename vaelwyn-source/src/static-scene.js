// Cache world matrices for scenery whose transforms never change.
// Visibility and newly attached dynamic children remain independent.
export function freezeStaticTransforms(root){
  root.updateMatrixWorld(true);
  root.traverse(object=>{object.matrixAutoUpdate=false;});
}
