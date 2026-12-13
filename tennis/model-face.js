// A moving face on a fixed 3D head: flat layers (eye whites, irises, eyelid skin, eyebrows) drawn onto the head's surface
// straight from the front, the same way the head-front paint-over was projected. The head's shape never changes; only what
// is painted on it does, so the eyes can blink and look around and the brows can rise, drop and tilt.
// The layers sit beside the character's model (cast-v1/<key>-face/: face.json plus the pictures it names), built from a sprite sheet of parts.
// Used by the Home stage (hub-stage-v6.js) and the Store's character stage (locker-preview-3d-v4.js) for characters whose scene.json entry names a `face`.
// v3 (p37): with a pack's upper-lid layer (lids.layer, lid_layer.py) a closing lid carries the drawn upper liner and its corner lashes down with it,
// so the liner keeps its drawn thickness and the lashes stay on it. Packs without the layer close exactly as in face-rig-v2.js.
// v4 (7 Dec 2026): the same picture as v3. The lids' top and bottom curves go to the shader packed four numbers to a vec4 (16 slots each) in place of
// float[64] (64 slots each): under Boxing's lights v3 used 289 fragment uniform vectors, some phones allow 256 (Adreno), and those drew gloves with no boxers.
import * as T from '../assets/vendor/three160/three.module.js';

/** flat: the model's own face is plain skin (nothing sculpted or painted there), so no skin patches are drawn: lids and the space round the
 *  features show the model's own skin. Leave it off for a model whose texture still carries a face that has to be painted out. */
/** 64 numbers as 16 vec4s (a float array spends a whole uniform vector on each number); zeros when the face has none. */
const packLid = d => Array.from({ length: 16 }, (_, i) => new T.Vector4(d ? d[4 * i] : 0, d ? d[4 * i + 1] : 0, d ? d[4 * i + 2] : 0, d ? d[4 * i + 3] : 0));

export async function loadFace(base, { flat } = {}) {
  const info = await (await fetch(base + 'face.json')).json(), L = new T.TextureLoader();
  const tex = async (n, colour) => { const t = await L.loadAsync(base + n + '.png'); t.colorSpace = colour ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = colour ? 8 : 1;
    if (!colour) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } return t; };
  const [resting, eyes, iris, skin, brows, maps] = await Promise.all([tex('base', 1), tex('eyes', 1), tex('iris', 1), tex('skin', 1), tex('brows', 1), tex('maps', 0)]);
  const mouth = info.mouth ? await tex('mouth', 1) : new T.Texture(), mr = info.mouth ? info.mouth.rect : [0, 0, 1, 1], bst = info.browStrip, ist = info.irisStrip;
  // strips of frames are read one cell at a time: with mipmaps the cell's edge would pick up a blur of the whole strip and show as a faint box
  for (const t of [mouth, ...(bst ? [brows] : []), ...(ist ? [iris] : [])]) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.needsUpdate = true; }
  const f = info.frame;
  return { info, uniforms: {
    uFaceBase: { value: resting }, uFaceEyes: { value: eyes }, uFaceIris: { value: iris }, uFaceSkin: { value: skin }, uFaceBrows: { value: brows }, uFaceMaps: { value: maps },
    uFaceFrame: { value: new T.Vector4(f.cx, f.cy, f.w, f.h) }, uFaceShift: { value: new T.Vector2(...(info.shift || [0, 0])) }, uFaceMid: { value: info.eyes ? (info.eyes[0][0] + info.eyes[1][0]) / 2 : .5 }, uFaceOn: { value: 1 }, uFaceFlat: { value: (flat ?? info.flat) ? 1 : 0 }, uBlink: { value: 0 }, uSquint: { value: 0 }, uGaze: { value: new T.Vector2() }, uGazeE: { value: [new T.Vector2(), new T.Vector2()] },
    // the lids' curves: each eye's top and bottom edge as 32 exact heights across its width (face.json `lids`); without them the lid map is used
    // packed four to a vec4 like the travel below: as float[64] the two curves alone spent 128 of a fragment shader's uniform vectors, and with the
    // rest of the face and the lights the body went past the 256 some phones allow (Adreno), so those phones drew no body at all, only gloves
    uLidTop: { value: packLid(info.lids && info.lids.top.flat()) }, uLidBot: { value: packLid(info.lids && info.lids.bot.flat()) },
    uLidX: { value: (info.lids ? info.lids.x : [[0, 1], [0, 1]]).map(v => new T.Vector2(v[0], v[1])) }, uLidOn: { value: info.lids ? 1 : 0 },
    // the upper-lid layer (lid_layer.py): maps.png green marks the drawn upper liner and the lashes at its corners; a closing lid carries
    // them down, column by column, by lids.travel (the eye white's height there) times how far it is closed; columns past the eye white
    // (lashes, wings) move as the white's last column does, so they stay on the liner. Packs without it close the old way.
    // travel: 64 numbers packed four to a vec4 (a float array spends a whole uniform vector on each number)
    uLidLayer: { value: info.lids && info.lids.layer === 'maps.g' && info.lids.travel && info.lids.white ? 1 : 0 },
    uLidWhite: { value: (info.lids && info.lids.white || [[0, 1], [0, 1]]).map(v => new T.Vector2(v[0], v[1])) },
    uLidData: { value: (d => Array.from({ length: 16 }, (_, i) => new T.Vector4(d[4 * i], d[4 * i + 1], d[4 * i + 2], d[4 * i + 3])))(info.lids && info.lids.layer === 'maps.g' && info.lids.travel ? info.lids.travel.flat() : new Array(64).fill(0)) },
    // irises from a strip of drawings (pupil in the middle, to the left, to the right): where each eye's iris rests, the cell size, and which drawing each eye shows
    uIrisC: { value: (info.iris || [[0, 0], [0, 0]]).map(b => new T.Vector2(b[0], b[1])) }, uIrisStrip: { value: ist ? new T.Vector4(ist.size[0], ist.size[1], ist.anchor ?? .5, ist.frames.length) : new T.Vector4(1, 1, .5, 0) },
    uIrisA: { value: ist ? [...ist.rest] : [0, 0] }, uIrisB: { value: ist ? [...ist.rest] : [0, 0] }, uIrisMix: { value: [0, 0] },
    uLidTilt: { value: 0 }, uEyeC: { value: info.eyes.map(b => new T.Vector2(b[0], b[1])) }, uEyeHalf: { value: info.eyeHalf || .077 }, uBrowBend: { value: [0, 0] }, uBrowHalf: { value: info.browHalf || .076 },
    uBrowC: { value: info.brows.map(b => new T.Vector2(b[0], b[1])) }, uBrowOff: { value: [new T.Vector2(), new T.Vector2()] }, uBrowRot: { value: [0, 0] },
    uBrowStrip: { value: bst ? new T.Vector4(bst.size[0], bst.size[1], bst.anchor ?? .5, bst.frames.length) : new T.Vector4(1, 1, .5, 0) }, uBrowA: { value: 0 }, uBrowB: { value: 0 }, uBrowMix: { value: 0 },
    uFaceMouth: { value: mouth }, uMouthRect: { value: new T.Vector4(...mr) }, uMouthN: { value: info.mouth ? info.mouth.frames.length : 0 }, uMouthA: { value: 0 }, uMouthB: { value: 0 }, uMouthMix: { value: 0 },
    uLash: { value: new T.Color().setRGB(info.lash[0], info.lash[1], info.lash[2], T.SRGBColorSpace) },
    // browUnder: [z0, curve, x0, margin] in the model's own units: the forehead's depth across the face. Brows are then also drawn on the forehead where hair floats in front of it
    uBrowUnder: { value: info.browUnder ? 1 : 0 }, uBrowZ: { value: new T.Vector4(...(info.browUnder || [0, 0, 0, 0])) } },
    dispose() { for (const t of [resting, eyes, iris, skin, brows, maps, mouth]) t.dispose(); } };
}

const FRAG = `#include <map_fragment>
  if (uFaceOn > .5 && vFaceRest.z > 0. && vFaceNz > .02) {
    vec2 f = (vFaceRest.xy - uFaceFrame.xy) / uFaceFrame.zw + .5 - uFaceShift;   // the shift moves the whole face so it is centred on the model's nose
    if (f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1.) {
      vec4 mp = texture2D(uFaceMaps, f), sk = texture2D(uFaceSkin, f), ey = texture2D(uFaceEyes, f); vec3 c = diffuseColor.rgb, own = c;
      vec4 bs = texture2D(uFaceBase, f); c = mix(c, bs.rgb, uFaceFlat > .5 ? 0. : bs.a);     // only on a model with a face of its own: the area round eyes and brows, painted out
      vec3 lidc = uFaceFlat > .5 ? own : sk.rgb, e = bs.rgb;                              // eyelids are the face's own skin; e = what shows inside the eye's outline
      e = ey.rgb;                                                                        // 1. the eye white, everywhere inside the outline
      bool right = f.x > uFaceMid;                                                        // which eye this is: the face's centre line runs between the two eyes (through the nose), not down the middle of the picture
      if (uIrisStrip.w > .5) {                                                           // 2. the irises, wherever the gaze puts them (each eye has its own limits and its own drawing)
        vec2 iu = (f - (right ? uGazeE[1] : uGazeE[0]) - (right ? uIrisC[1] : uIrisC[0])) / uIrisStrip.xy + vec2(.5, uIrisStrip.z);
        if (iu.x > 0. && iu.x < 1. && iu.y > 0. && iu.y < 1.) { float fa = right ? uIrisA[1] : uIrisA[0], fb = right ? uIrisB[1] : uIrisB[0], fm = right ? uIrisMix[1] : uIrisMix[0];
          vec4 ia = texture2D(uFaceIris, vec2((iu.x + fa) / uIrisStrip.w, iu.y)), ib = texture2D(uFaceIris, vec2((iu.x + fb) / uIrisStrip.w, iu.y));
          e = mix(e, ia.rgb, ia.a * (1. - fm)); e = mix(e, ib.rgb, ib.a * fm); }
      } else { vec4 ir = texture2D(uFaceIris, f - (right ? uGazeE[1] : uGazeE[0])); e = mix(e, ir.rgb, ir.a); }
      e = mix(e, uLash, ey.a);                                                           // 3. the outline, on top: an iris can slide under it but never over it
      // The lids. The field 'down' says how far down the eye a point is (0 at its top edge, 1 at its bottom). A lid's edge is one level of that field, and
      // its line is drawn at an even thickness measured ACROSS the line (distance = level difference / slope), so it stays clean at any
      // angle of the curve and at the eye's corners. The field comes from the eye's exact top and bottom curves where the face has them.
      float down, beyond = 0.; vec2 grad;
      if (uLidOn > .5) { vec2 lx = right ? uLidX[1] : uLidX[0]; float lt = clamp((f.x - lx.x) / (lx.y - lx.x), 0., 1.) * 31.; int i0 = int(min(floor(lt), 30.)) + (right ? 32 : 0); float fr = lt - floor(min(lt, 30.));
        float yt = mix(lidTop(i0), lidTop(i0 + 1), fr), yb = mix(lidBot(i0), lidBot(i0 + 1), fr), hh = max(yt - yb, 1e-4), inside = float(f.x > lx.x && f.x < lx.y), k = 31. / (lx.y - lx.x) * inside;
        beyond = max(smoothstep(.003, .006, max(lx.x - f.x, f.x - lx.y)), smoothstep(.4, .6, texture2D(uFaceEyes, vec2(f.x, (yt + yb) * .5)).a));   // past either end of the eye, or where this column of the eye has no white in its middle (it is all outline): an eyelash flick
        float st = (lidTop(i0 + 1) - lidTop(i0)) * k, sb = (lidBot(i0 + 1) - lidBot(i0)) * k; down = (yt - f.y) / hh; grad = vec2((st * hh - (yt - f.y) * (st - sb)) / (hh * hh), -1. / hh);
      } else { vec2 ts = 1.5 / vec2(textureSize(uFaceMaps, 0)); float dl = texture2D(uFaceMaps, f - vec2(ts.x, 0.)).r, dr_ = texture2D(uFaceMaps, f + vec2(ts.x, 0.)).r, dd = texture2D(uFaceMaps, f - vec2(0., ts.y)).r, du = texture2D(uFaceMaps, f + vec2(0., ts.y)).r;
        down = (dl + dr_ + dd + du) * .25; grad = vec2(dr_ - dl, du - dd) / (2. * ts); }
      vec2 ec = right ? uEyeC[1] : uEyeC[0]; float sgn = right ? -1. : 1., nx = (f.x - ec.x) / uEyeHalf, nose = clamp(nx, -1., 1.) * sgn;   // +1 at the side of the eye nearest the nose
      float tiltK = uLidTilt * .3, on = smoothstep(0., .06, max(uBlink, abs(uLidTilt) * .3));                     // upper lid: comes down the eye (slanted for a glare), lash line along its edge
      if (uLidLayer > .5 && uLidOn > .5) {                                                 // the drawn upper liner comes down with the lid (lid_layer.py)
        vec2 wsp = right ? uLidWhite[1] : uLidWhite[0]; float xc = clamp(f.x, wsp.x, wsp.y), nowhite = float(f.x < wsp.x || f.x > wsp.y);   // past the white: corners, lashes, wings
        float lc = uBlink + tiltK * nose, dl = lc * faceLid(2, right, xc), ye = faceLid(0, right, xc) - dl; dl = max(dl, 0.);   // ye: the lid's edge; dl: how far the liner has come down
        float U = mp.g;                                                                     // this point is part of the upper lid's drawing
        float son = smoothstep(0., .06, uSquint) * (1. - U * nowhite), lowD = (down - (1. - uSquint * .45)) / max(length(grad), 1e-3), lowW = max(fwidth(lowD), 1e-6);   // lower lid, as before (it leaves the upper lid's lashes alone)
        e = mix(e, uLash, smoothstep(-.004 - lowW, -.004 + lowW, lowD) * son); float low = smoothstep(-lowW, lowW, lowD) * son; e = mix(e, lidc, low);
        vec3 open_ = mix(c, e, mp.a);
        float ex = .002, nl = clamp((xc - ex - ec.x) / uEyeHalf, -1., 1.) * sgn, nr = clamp((xc + ex - ec.x) / uEyeHalf, -1., 1.) * sgn;
        float s0 = (faceLid(0, right, xc + ex) - faceLid(0, right, xc - ex)) / (2. * ex);   // the top edge's slope, open, and the lid edge's slope now
        float s1 = s0 - ((uBlink + tiltK * nr) * faceLid(2, right, xc + ex) - (uBlink + tiltK * nl) * faceLid(2, right, xc - ex)) / (2. * ex);
        float k = mix(clamp(sqrt(1. + s0 * s0) / sqrt(1. + s1 * s1), .25, 4.), 1., nowhite);   // so the liner keeps its thickness ACROSS the stroke when the lid tilts or flattens it (lashes move as drawn)
        vec2 s = vec2(f.x, faceLid(0, right, xc) - (ye - f.y) * k); float th = 1. / float(textureSize(uFaceMaps, 0).y); vec4 ms = texture2D(uFaceMaps, s);   // s: where this point of the moved liner was drawn
        float above = f.y - ye, aw = max(fwidth(above), 1e-6);
        float gone = max(max(smoothstep(-aw, aw, above + 2. * aw), texture2D(uFaceMaps, s - vec2(0., 2. * th)).g * (1. - nowhite)), max(U, texture2D(uFaceMaps, vec2(xc, s.y)).g) * nowhite);   // lid skin over everything above the liner's new place, the liner's (and its lashes') old place, and beside the white whatever is above the lid's edge at the white's end
        vec3 el = mix(mix(e, lidc, gone), lidc, smoothstep(1.04, 1.07, down) * on);
        vec3 shut = mix(c, el, mp.a);
        shut = mix(shut, uLash, texture2D(uFaceEyes, s).a * ms.g * ms.a * (1. - low * mp.a * (1. - nowhite)));   // the liner and its lashes, drawn where the lid has carried them: same shape, same thickness
        c = mix(open_, shut, on);
      } else {
        vec2 gu = grad - vec2(abs(nx) < 1. ? tiltK * sgn / uEyeHalf : 0., 0.); float lidD = (down - tiltK * nose - uBlink * .97) / max(length(gu), 1e-3), lidW = max(fwidth(lidD), 1e-6);
        e = mix(e, uLash, (1. - smoothstep(.0062 - lidW, .0062 + lidW, lidD)) * on);
        e = mix(e, lidc, (1. - smoothstep(-lidW, lidW, lidD)) * on);
        float son = smoothstep(0., .06, uSquint), lowD = (down - (1. - uSquint * .45)) / max(length(grad), 1e-3), lowW = max(fwidth(lowD), 1e-6);   // lower lid: rises for a smile or a squint
        e = mix(e, uLash, smoothstep(-.004 - lowW, -.004 + lowW, lowD) * son);
        e = mix(e, lidc, smoothstep(-lowW, lowW, lowD) * son);
        e = mix(e, lidc, beyond * on);                                                         // a lowered lid takes the eyelash flick with it (its lower edge used to stay behind as a stray spike)
        e = mix(e, lidc, smoothstep(1.04, 1.07, down) * on);                                   // past the bottom of the lid's curve (a sliver at the eye's corners) is lid too while the lid is down
        c = mix(c, e, mp.a);                                                               // the finished eye goes on in one step, so a closed lid leaves no outline behind
      }
      float bdx = vFaceRest.x - uBrowZ.z, bzf = uBrowZ.x - uBrowZ.y * bdx * bdx + uBrowZ.w;   // how far forward the forehead reaches at this point across the face (a curve fitted to the bare forehead), plus a margin
      float browOn = max(mp.b, uBrowUnder * (1. - smoothstep(bzf - .004, bzf, vFaceRest.z)));   // browUnder: a brow is also drawn on anything no further forward than the forehead, so it sits on the forehead UNDER hair that floats in front of it
      vec2 bc = right ? uBrowC[1] : uBrowC[0], off = right ? uBrowOff[1] : uBrowOff[0]; float rot = right ? uBrowRot[1] : uBrowRot[0], bend = right ? uBrowBend[1] : uBrowBend[0];
      vec2 d = f - bc - off; float cs = cos(rot), sn = sin(rot); vec2 dr = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y), fb = bc + dr; fb.y += bend * (pow(dr.x / uBrowHalf, 2.) - .3) * .016;   // bend: + arches the brow, - straightens it
      if (uBrowStrip.w > .5) {                                                            // brows from a strip of shapes: one drawing, mirrored for the right side, cross-faded when the shape changes
        vec2 bu = vec2((right ? -dr.x : dr.x) / uBrowStrip.x + .5, (dr.y + bend * (pow(dr.x / uBrowHalf, 2.) - .3) * .016) / uBrowStrip.y + uBrowStrip.z);
        if (bu.x > 0. && bu.x < 1. && bu.y > 0. && bu.y < 1.) { vec4 ba = texture2D(uFaceBrows, vec2((bu.x + uBrowA) / uBrowStrip.w, bu.y)), bb = texture2D(uFaceBrows, vec2((bu.x + uBrowB) / uBrowStrip.w, bu.y));
          c = mix(c, ba.rgb, ba.a * browOn * (1. - uBrowMix)); c = mix(c, bb.rgb, bb.a * browOn * uBrowMix); }
      } else { vec4 br = texture2D(uFaceBrows, fb); c = mix(c, br.rgb, br.a * mp.b * float((fb.x > uFaceMid) == right)); }   // one picture holding both brows, moved and tilted; they stay on skin
      if (uMouthN > .5) { vec2 m = (f - uMouthRect.xy) / uMouthRect.zw;                   // the mouth: one frame of the strip, cross-faded to the next when it changes
        if (m.x > 0. && m.x < 1. && m.y > 0. && m.y < 1.) { vec4 ma = texture2D(uFaceMouth, vec2((m.x + uMouthA) / uMouthN, m.y)), mb = texture2D(uFaceMouth, vec2((m.x + uMouthB) / uMouthN, m.y));
          c = mix(c, ma.rgb, ma.a * (1. - uMouthMix)); c = mix(c, mb.rgb, mb.a * uMouthMix); } }
      diffuseColor.rgb = c;
    }
  }`;

/** Put the moving face on one material of the character (the one that carries the head). Safe with other shader patches on the same material. */
export function attachFace(material, face) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, face.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFaceRest;varying float vFaceNz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFaceRest=position;vFaceNz=normal.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vFaceRest;varying float vFaceNz;uniform vec4 uBrowStrip;uniform float uBrowA,uBrowB,uBrowMix;uniform sampler2D uFaceMouth;uniform vec4 uMouthRect;uniform float uMouthN,uMouthA,uMouthB,uMouthMix;uniform sampler2D uFaceBase,uFaceEyes,uFaceIris,uFaceSkin,uFaceBrows,uFaceMaps;uniform vec4 uFaceFrame;uniform vec2 uFaceShift;uniform float uFaceMid;uniform float uFaceFlat,uFaceOn,uBlink,uSquint,uLidTilt,uEyeHalf,uBrowHalf;uniform vec2 uEyeC[2];uniform float uBrowBend[2];uniform vec4 uLidTop[16];uniform vec4 uLidBot[16];uniform vec2 uLidX[2];uniform float uLidOn;uniform vec2 uGaze;uniform vec2 uGazeE[2];uniform vec2 uIrisC[2];uniform vec4 uIrisStrip;uniform float uIrisA[2];uniform float uIrisB[2];uniform float uIrisMix[2];uniform vec2 uBrowC[2];uniform vec2 uBrowOff[2];uniform float uBrowRot[2];uniform vec3 uLash;uniform float uBrowUnder;uniform vec4 uBrowZ;uniform float uLidLayer;uniform vec2 uLidWhite[2];uniform vec4 uLidData[16];
      float lidTop(int i) { return uLidTop[i / 4][i % 4]; } float lidBot(int i) { return uLidBot[i / 4][i % 4]; }
      float faceLid(int k, bool right, float x) { vec2 lx = right ? uLidX[1] : uLidX[0]; float lt = clamp((x - lx.x) / (lx.y - lx.x), 0., 1.) * 31.; int i = int(min(floor(lt), 30.)) + (right ? 32 : 0); float fr = lt - floor(min(lt, 30.));
        if (k == 0) return mix(lidTop(i), lidTop(i + 1), fr); if (k == 1) return mix(lidBot(i), lidBot(i + 1), fr);
        int b = i + 1; return mix(uLidData[i / 4][i % 4], uLidData[b / 4][b % 4], fr); }   // k 2: travel`).replace('#include <map_fragment>', FRAG); };
  material.customProgramCacheKey = () => key + '|face-rig-v3-2'; material.needsUpdate = true;
}

// Expressions. Every number is optional (0 when left out):
//   up, skew   brow height (fraction of the face picture); skew lifts the brow on the picture's left and drops the other
//   tilt, bend brow tilt in radians (+ = inner end down); bend + arches the brow, - straightens it
//   lid, lidTilt, squint   how far the upper lid rests closed; how much it slants down towards the nose; how far the lower lid rises
//   brow       which brow shape, where the face has a strip of them (relaxed, straight, worried)
//   mouth      which mouth frame (matched against the start of the frame names in face.json; the first frame if none matches)
//   gaze       where the eyes rest [x, y]; left out = free glances.   head = [nod, turn, tilt] in radians, added to the idle sway
export const EXPRESSIONS = {
  neutral:     { mouth: 'closed smile', brow: 'relaxed' },
  surprised:   { up: .02, mouth: 'open', brow: 'raised' },
  angry:       { up: -.012, tilt: .2, squint: .3, lid: .1, lidTilt: .6, mouth: 'gritted', brow: 'straight' },
  sad:         { up: .004, lid: .16, mouth: 'frown', brow: 'worried' },
  happy:       { up: .008, squint: .55, mouth: 'grin', brow: 'relaxed' },
  focused:     { up: -.008, tilt: .1, squint: .2, lid: .06, mouth: 'closed smile', brow: 'straight' },
  smirk:       { up: .004, skew: .006, squint: .15, mouth: 'smirk', brow: 'cocked' },
  slySmirk:    { up: .004, skew: .006, lid: .42, squint: .1, mouth: 'smirk', brow: 'cocked' },                 // the smirk (its mouth and brows) with the sheepish smile's half-closed eyes
  gleeSmirk:   { up: .004, skew: .006, squint: .7, mouth: 'smirk', brow: 'cocked' },                            // the smirk (its mouth and brows) with the laugh's eyes: lower lids pushed well up
  sassy:       { up: .012, skew: .004, lid: 1, mouth: 'smirk', brow: 'relaxed', head: [-.07, 0, .04] },   // eyes shut, chin a little up, with the smirk: a strut
  closed:      { lid: 1, mouth: 'closed smile', brow: 'relaxed' },                                     // eyes shut, calm (a bow)
  laugh:       { up: .012, squint: .7, mouth: 'big laugh', brow: 'raised' },
  shout:       { up: -.014, tilt: .24, lidTilt: .7, lid: .08, mouth: 'shout', brow: 'straight' },
  // the four on the user's expression sheet (2026-11-16)
  confident:   { up: .01, squint: .3, mouth: 'grin', brow: 'relaxed', head: [-.04, .22, .1] },
  realization: { up: .026, mouth: 'open', brow: 'raised', gaze: [.022, .014], head: [-.12, .16, -.05] },
  determined:  { up: -.026, tilt: .26, lid: .14, lidTilt: 1, squint: .3, mouth: 'gritted', brow: 'straight', head: [.14, .12, .03] },
  sheepish:    { up: .004, skew: .008, lid: .42, squint: .1, mouth: 'sheepish', brow: 'worried', head: [.05, .2, .12] },
};
const FIELDS = ['up', 'skew', 'tilt', 'bend', 'lid', 'lidTilt', 'squint', 'hx', 'hy', 'hz'];

/** What makes the face feel alive: blinks at uneven intervals, brows and mouth that follow the mood. Call update(dt) every frame.
 *  The pupils do NOT wander: they rest where the face puts them and move only when an expression looks somewhere or something is being followed
 *  (small random glances read as twitching; this is a rule for every character). `glances = true` brings the random glances back. */
export class FaceLife {
  constructor(face, seed = 7) { this.u = face.uniforms; this.s = seed >>> 0; this.t = 0; this.nextBlink = 1.1; this.blinkAt = -1; this.twice = false; this.nextLook = .6; this.look = new T.Vector2(); this.mood = 'neutral'; this.cur = Object.fromEntries(FIELDS.map(n => [n, 0])); this.auto = true; this.follow = null; this.glances = false;
    // ease: how fast brows and lids settle (per second); the fades are in seconds
    this.ease = 9; this.mouthFade = .09; this.browFade = .12; this.sequence = null; this.step = 0; this.stepT = 0;
    this.expressions = face.info.expressions || {};
    this.frames = face.info.mouth ? face.info.mouth.frames : []; this.browFrames = face.info.browStrip ? face.info.browStrip.frames : []; this.irisStrip = face.info.irisStrip || null;
    // (Up and down, a pupil may reach the eye's edge: KY. Sideways it keeps further in: K.)
    // How far each iris may travel from where it rests: it stays inside its own eye. An iris that rests against the inner edge of its eye
    // therefore cannot go further in, while the other eye still has room: both moving by the same amount pushes one of them under its outline.
    const i = face.info, K = i.irisKeep ?? .95, KY = i.irisKeepY ?? Math.min(K, 1); this.limits = (i.irisHalf && i.iris) ? [0, 1].map(n => ({
      x0: Math.min(0, i.eyes[n][0] - i.eyeHalf + i.irisHalf[0] * K - i.iris[n][0]), x1: Math.max(0, i.eyes[n][0] + i.eyeHalf - i.irisHalf[0] * K - i.iris[n][0]),
      y0: Math.min(0, i.eyes[n][1] - (i.eyeHalfY ?? i.eyeHalf) + i.irisHalf[1] * KY - i.iris[n][1]), y1: Math.max(0, i.eyes[n][1] + (i.eyeHalfY ?? i.eyeHalf) - i.irisHalf[1] * KY - i.iris[n][1]) })) : null; }
  mouthIndex(name) { const i = this.frames.findIndex(n => n.startsWith(name)); return i < 0 ? 0 : i; }
  rnd() { let t = this.s += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  blink() { this.blinkAt = this.t; }
  /** Wear one mood until told otherwise (hold(null) lets go): the round of moods waits, and starts again from its first when released. */
  hold(mood) { if (mood === (this.held || null)) return; this.held = mood || null; if (this.blinkAt < 0) this.blink();
    if (mood) this.mood = mood; else if (this.sequence) { this.step = 0; this.stepT = 0; this.mood = this.sequence[0][0]; } else this.mood = 'neutral'; }
  /** Cycle through moods for ever: [[mood, seconds], ...]. Each change comes with a blink, the way a face really shifts expression. */
  play(sequence) { this.sequence = sequence; this.step = 0; this.stepT = 0; this.mood = sequence[0][0]; }
  update(dt) {
    this.t += dt;
    if (this.sequence && !this.held) { this.stepT += dt; if (this.stepT >= this.sequence[this.step][1]) { this.stepT = 0; this.step = (this.step + 1) % this.sequence.length; this.mood = this.sequence[this.step][0]; if (this.blinkAt < 0) this.blink(); } }
    const u = this.u, e = this.expressions[this.mood] || EXPRESSIONS[this.mood] || EXPRESSIONS.neutral, k = 1 - Math.exp(-dt * this.ease);
    const h = e.head || [0, 0, 0], goal = { ...e, hx: h[0], hy: h[1], hz: h[2] }; for (const n of FIELDS) this.cur[n] += ((goal[n] || 0) - this.cur[n]) * k;
    const bw = Math.max(0, this.browFrames.findIndex(n => n.startsWith(e.brow || 'relaxed')));   // brow shapes cross-fade in 120 ms
    if (u.uBrowMix.value > 0 || bw !== u.uBrowA.value) { if (u.uBrowMix.value === 0) u.uBrowB.value = bw; u.uBrowMix.value = Math.min(1, u.uBrowMix.value + dt / this.browFade); if (u.uBrowMix.value >= 1) { u.uBrowA.value = u.uBrowB.value; u.uBrowMix.value = 0; } }
    const want = this.mouthIndex(e.mouth);                                               // mouths swap, with a 90 ms cross-fade
    if (u.uMouthMix.value > 0 || want !== u.uMouthA.value) { if (u.uMouthMix.value === 0) u.uMouthB.value = want; u.uMouthMix.value = Math.min(1, u.uMouthMix.value + dt / this.mouthFade);
      if (u.uMouthMix.value >= 1) { u.uMouthA.value = u.uMouthB.value; u.uMouthMix.value = 0; } }
    if (this.auto && this.t > this.nextBlink) { this.blink(); this.twice = this.rnd() < .18; this.nextBlink = this.t + 1.6 + this.rnd() * 3.6; }
    let b = 0; if (this.blinkAt >= 0) { const x = this.t - this.blinkAt;                 // shut in 70 ms, held 40 ms, open again in 130 ms
      b = x < .07 ? x / .07 : x < .11 ? 1 : x < .24 ? 1 - (x - .11) / .13 : 0; if (x >= .24) { this.blinkAt = this.twice ? this.t + .09 : -1; this.twice = false; } b = Math.max(0, b); }
    if (this.follow) { this.look.copy(this.follow); this.nextLook = this.t + .4; }   // follow: look where told (a test page ties this to the cursor)
    else if (e.gaze) { this.look.set(e.gaze[0], e.gaze[1]); this.nextLook = this.t + .4; }
    else if (!this.glances) this.look.set(0, 0);
    else if (this.auto && this.t > this.nextLook) { const a = this.rnd(); this.look.set(a < .35 ? 0 : (this.rnd() - .5) * .05, a < .35 ? 0 : (this.rnd() - .5) * .022); this.nextLook = this.t + .5 + this.rnd() * 2.2; }
    u.uGaze.value.lerp(this.look, 1 - Math.exp(-dt * 30));                               // eyes jump, they do not glide
    for (const n of [0, 1]) { const g = u.uGaze.value, L = this.limits && this.limits[n]; u.uGazeE.value[n].set(L ? Math.min(L.x1, Math.max(L.x0, g.x)) : g.x, L ? Math.min(L.y1, Math.max(L.y0, g.y)) : g.y);
      // which iris drawing: at rest the one whose pupil leans toward the nose; once the eye has turned well outward, the one looking straight
      const ist = this.irisStrip; if (ist && L) { const out = n === 0 ? L.x0 : L.x1, far = out ? u.uGazeE.value[n].x / out : 0, want = far > .4 ? 0 : ist.rest[n], A = u.uIrisA.value, B = u.uIrisB.value, M = u.uIrisMix.value;
        if (M[n] > 0 || want !== A[n]) { if (M[n] === 0) B[n] = want; M[n] = Math.min(1, M[n] + dt / .1); if (M[n] >= 1) { A[n] = B[n]; M[n] = 0; } } } }
    u.uBlink.value = Math.max(b, this.cur.lid); u.uSquint.value = this.cur.squint * (1 - b * .6);
    const breathe = Math.sin(this.t * 1.3) * .0012, drop = b * .004;
    u.uBrowOff.value[0].set(0, this.cur.up + this.cur.skew + breathe - drop); u.uBrowOff.value[1].set(0, this.cur.up - this.cur.skew + breathe - drop);
    u.uLidTilt.value = this.cur.lidTilt * (1 - b); u.uBrowBend.value[0] = u.uBrowBend.value[1] = this.cur.bend;
    u.uBrowRot.value[0] = -this.cur.tilt; u.uBrowRot.value[1] = this.cur.tilt;
  }
}
