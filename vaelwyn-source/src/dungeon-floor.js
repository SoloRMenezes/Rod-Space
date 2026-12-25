// The rock tile includes the floor and raised rubble in one mesh.
// Keep its horizontal scale when fitting it so the rocks retain their height.
export function rockFloorPlacement(base,tileSize,rock,plain){
 const scale=tileSize/Math.max(rock.size.x,rock.size.z);
 const surface=plain.minY+plain.size.y;
 return {y:base-(surface-rock.minY)*scale+.008,height:rock.size.y*scale};
}
