// Names used by the game and their equivalents in the official remastered pack.
// Books and the animated mimic remain from the older KayKit dungeon pack.
export const remasteredModels={
 wallScaffold:'wall_scaffold',wallShelves:'wall_shelves',wallCracked:'wall_cracked',wallPillar:'wall_pillar',
 wallWindowScaffold:'wall_window_open_scaffold',wallDoorScaffold:'wall_doorway_scaffold.glb',
 floorRocks:'floor_tile_large_rocks',floorWood:'floor_wood_large',bannerRed:'banner_patternA_red',bannerBlue:'banner_patternA_blue',
 wall:'wall',wall_door:'wall_doorway.glb',wall_window:'wall_archedwindow_open',
 tileBrickA_large:'floor_tile_large',floorDecoration_wood:'floor_wood_large',
 stairs:'stairs',stairs_wide:'stairs_wide',stairs_walled:'stairs_walled',stairs_wall_left:'stairs_wall_left',stairs_wall_right:'stairs_wall_right',
 tableMedium:'table_medium',tableSmall:'table_small',chair:'chair',bench:'stool',
 bookcaseFilled:'shelves',bookcaseWideFilled:'shelves',barrel:'barrel_small',
 crate:'box_small',potA_decorated:'bottle_A_brown',potB_decorated:'bottle_B_brown',
 torch:'torch_lit',torchWall:'torch_mounted',chest_common:'chest.glb',
 banner:'banner_thin_brown',mug:'bottle_A_brown',plate:'plate_small',
 lootSackA:'box_small_decorated',lootSackB:'box_small_decorated',
 barrier:'barrier',wall_gateDoor:'wall_gated',potionMedium_green:'bottle_A_green',coinsMedium:'coin_stack_medium',
};
export function remasteredFile(name){
 const model=remasteredModels[name];
 return model?(model.endsWith('.glb')?model:model+'.gltf.glb'):null;
}
