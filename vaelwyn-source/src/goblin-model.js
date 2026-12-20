import { loadModel } from './character-library.js';

// KayKit's raider provides the small green, pointed-eared camp inhabitants.
export async function loadGoblinAssets(animations) {
  const [raider,brute]=await Promise.all([loadModel('OrcRaider'),loadModel('OrcBrute')]);
  return {
    goblin:{scene:raider.scene,animations},
    goblinChief:{scene:brute.scene,animations}
  };
}
