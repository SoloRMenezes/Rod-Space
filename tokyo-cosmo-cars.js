import * as THREE from './assets/vendor/three.module.min.js';
import { configureSurface, setSurfaceFinish, markRoofPanels, setGlassFinish } from './tokyo-car-finishes.js?v=20261219-paintfix';
import { GLTFLoader } from './assets/vendor/GLTFLoader-module.js';

export const COSMO_CARS = [
  ['ghini','Ghini'], ['lamb','Lamb'], ['italia','Italia'], ['fenyr','Fenyr'],
  ['rally','Rally'], ['kamaro','Kamaro'], ['coupe','Coupe'], ['mobil','Mobil'],
  ['jeep','Jeep'], ['armor','Armor'], ['van','Van'], ['police','Police']
];

const templates = new Map();
const palettes = new WeakMap();
let loading;

export function loadCosmoCars() {
  if (!loading) {
    const loader = new GLTFLoader();
    loading = Promise.all(COSMO_CARS.map(async ([id]) => {
      const gltf = await loader.loadAsync('./assets/models/cosmo-cars/' + id + '.glb');
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      const aligned = new THREE.Group();
      aligned.add(model);
      if (size.x > size.z) aligned.rotation.y = Math.PI / 2;
      const fitted = new THREE.Group();
      fitted.add(aligned);
      fitted.updateMatrixWorld(true);
      let bounds = new THREE.Box3().setFromObject(fitted);
      const length = bounds.getSize(new THREE.Vector3()).z;
      fitted.scale.setScalar(4.2 / length);
      fitted.updateMatrixWorld(true);
      bounds = new THREE.Box3().setFromObject(fitted);
      const centre = bounds.getCenter(new THREE.Vector3());
      const root = new THREE.Group();
      root.add(fitted);
      fitted.position.set(-centre.x, -bounds.min.y, -centre.z);
      markRoofPanels(root);
      templates.set(id, root);
    })).catch(error => {
      loading = null;
      throw error;
    });
  }
  return loading;
}

function sourcePalette(texture) {
  const image = texture.image;
  if (palettes.has(image)) return palettes.get(image);
  const canvas = document.createElement('canvas');
  canvas.width = 25; canvas.height = 18;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, 25, 18);
  const data = ctx.getImageData(0, 0, 25, 18).data;
  palettes.set(image, data);
  return data;
}

function updatePalette(texture, main, accent) {
  const source = texture.userData.sourcePalette;
  const out = texture.image.data;
  const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
  const primary = rgb(main), secondary = rgb(accent);
  for (let row=0; row<18; row++) for (let col=0; col<25; col++) {
    const i = (row*25+col)*4;
    let color = null, shade = 1;
    // Both grey and coloured swatches are used for bodywork across the pack.
    // Coloured swatches on Lamb and Italia cover large body panels.
    if (col === 24 && row >= 7 && row <= 11) {
      color=primary; shade=[1.18,1.08,1,.86,.72][row-7];
    } else if (col < 24 && row >= 6 && row <= 12) {
      color=primary; shade=[1.15,1.08,1,.86,.72,.55,.4][row-6];
    } else if ((col === 24 && row === 0) || (col === 0 && row === 15)) {
      // Police's white panels and Van's alternate body swatch.
      color=primary;
    } else if (col === 24 && row === 13) {
      color=secondary; shade=.48;
    }
    for (let c=0;c<3;c++) out[i+c]=color ? Math.min(255,Math.round(color[c]*shade)) : source[i+c];
    out[i+3]=255;
  }
  texture.needsUpdate = true;
}

export function cloneCosmoCar(id, main, accent, settings) {
  const template = templates.get(id);
  if (!template) return null;
  const car = template.clone(true);
  const materials = new Map(), textures = new Map(), wheelMaterials=new Map();
  car.traverse(object => {
    if (!object.isMesh) return;
    let ancestor=object;
    while (ancestor && ancestor!==car) {
      if (/wheel/i.test(ancestor.name)) {
        const darken=mat=>{
          if (!wheelMaterials.has(mat)) {
            const copy=mat.clone();
            copy.color.multiplyScalar(.42);
            copy.userData.cosmoWheel=true;
            wheelMaterials.set(mat,copy);
          }
          return wheelMaterials.get(mat);
        };
        object.material=Array.isArray(object.material) ? object.material.map(darken) : darken(object.material);
        return;
      }
      ancestor=ancestor.parent;
    }
    const cloneMaterial = mat => {
      if (mat.name === 'glass') {
        if (!materials.has(mat)) {
          const glass=mat.clone();
          glass.map=null;
          glass.userData.cosmoWindow=true;
          glass.roughness=.14;
          glass.metalness=.18;
          materials.set(mat,glass);
        }
        return materials.get(mat);
      }
      if (!mat.map || !['metallic','texture'].includes(mat.name)) return mat;
      if (!materials.has(mat)) {
        const copy=mat.clone();
        if (!textures.has(mat.map)) {
          const tex=new THREE.DataTexture(new Uint8Array(25*18*4),25,18,THREE.RGBAFormat);
          tex.colorSpace=THREE.SRGBColorSpace;
          tex.magFilter=tex.minFilter=THREE.NearestFilter;
          tex.userData.sourcePalette=sourcePalette(mat.map);
          tex.userData.cosmoPaint=true;
          updatePalette(tex,main,accent);
          textures.set(mat.map,tex);
        }
        copy.map=textures.get(mat.map);
        copy.userData.cosmoPaint=true;
        configureSurface(copy,'atlas');
        materials.set(mat,copy);
      }
      return materials.get(mat);
    };
    object.material=Array.isArray(object.material) ? object.material.map(cloneMaterial) : cloneMaterial(object.material);
  });
  paintCosmoCar(car,main,accent,settings);
  return car;
}

export function paintCosmoCar(root, main, accent, settings) {
  const textures=new Set();
  root?.traverse(object => {
    if (!object.isMesh) return;
    for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
      if (mat.userData.cosmoPaint) {
        textures.add(mat.map);
        setSurfaceFinish(mat,settings?.mainFinish,settings?.accentFinish,settings?.roofColor || main,settings?.bottomColor || main,settings?.bottomFinish,settings?.roofFinish,main,settings?.windowColor,settings?.windowFinish);
      }
      if (mat.userData.cosmoWindow) {
        mat.color.set(settings?.windowColor || '#263b50');
        setGlassFinish(mat,settings?.windowFinish);
      }
    }
  });
  for (const texture of textures) updatePalette(texture,main,accent);
}

export function disposeCosmoCar(root) {
  const materials=new Set(), textures=new Set();
  root?.traverse(object => {
    if (!object.isMesh) return;
    for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
      if (mat.userData.cosmoPaint) { materials.add(mat); textures.add(mat.map); }
      if (mat.userData.cosmoWindow) materials.add(mat);
      if (mat.userData.cosmoWheel) materials.add(mat);
    }
  });
  for (const mat of materials) mat.dispose();
  for (const texture of textures) texture.dispose();
}
