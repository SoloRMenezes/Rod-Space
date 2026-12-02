import * as T from './vendor/three.js';
import {duelHalf,duelHeight} from './duel.mjs';
export function duelMap(){
 const walls=new T.Mesh(new T.BoxGeometry(2*duelHalf,2*duelHalf,2*duelHalf),new T.ShaderMaterial({
  side:T.BackSide,
  vertexShader:'varying vec2 tile; varying float light; void main(){tile=uv*24.;light=.89+.08*normal.y+.03*normal.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 tile;varying float light;
   float grid(vec2 p){vec2 d=abs(fract(p+.5)-.5)/max(fwidth(p),vec2(.0001));return 1.-smoothstep(.2,1.35,min(d.x,d.y));}
   void main(){float fine=grid(tile),major=grid(tile/4.);vec3 wall=vec3(.96,.975,.98)*light;
   gl_FragColor=vec4(mix(wall,vec3(.35,.47,.54),max(.31*fine,.73*major)),1.);}`
 }));
 walls.position.y=duelHeight;walls.visible=false;return walls;
}
