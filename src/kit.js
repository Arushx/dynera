import * as THREE from "three";
import {mergeGeometries,mergeVertices} from "three/examples/jsm/utils/BufferGeometryUtils.js";
export {THREE};
const V=(a)=>a instanceof THREE.Vector3?a:new THREE.Vector3(...a);
export const ramp=(()=>{const t=new THREE.DataTexture(new Uint8Array([92,92,92,255,168,168,168,255,232,232,232,255,255,255,255,255]),4,1);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t})();
const toon=new THREE.MeshToonMaterial({vertexColors:true,gradientMap:ramp,side:THREE.DoubleSide});
const ink=(w)=>{const m=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{w:{value:w}},vertexShader:"uniform float w;void main(){vec3 p=position+normalize(normal)*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",fragmentShader:"void main(){gl_FragColor=vec4(.055,.04,.06,1.);}"});return m};
const inkMat=ink(.013);
// Collects many coloured shapes into one inked, toon-shaded mesh.
export class Sculpt{
  constructor(){this.g=[];this.o=[];this.stack=[new THREE.Matrix4()]}
  push(p=[0,0,0],r=[0,0,0],s=1){const m=new THREE.Matrix4().compose(V(p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),typeof s==="number"?new THREE.Vector3(s,s,s):V(s));this.stack.push(this.stack.at(-1).clone().multiply(m));return this}
  pop(){this.stack.pop();return this}
  add(geo,color,p=[0,0,0],r=[0,0,0],s=1,opt={}){
    const m=new THREE.Matrix4().compose(V(p),r instanceof THREE.Quaternion?r:new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),typeof s==="number"?new THREE.Vector3(s,s,s):V(s));
    m.premultiply(this.stack.at(-1));
    let g=geo.index?geo.toNonIndexed():geo.clone();
    for(const k of Object.keys(g.attributes))if(k!=="position"&&k!=="normal")g.deleteAttribute(k);
    if(opt.flat)g.computeVertexNormals();
    g.applyMatrix4(m);
    const n=g.attributes.position.count,c=new THREE.Color(color),a=new Float32Array(n*3);
    for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}
    g.setAttribute("color",new THREE.BufferAttribute(a,3));this.g.push(g);
    if(!opt.noInk){let o=new THREE.BufferGeometry();o.setAttribute("position",g.attributes.position.clone());o=mergeVertices(o,1e-4);o.computeVertexNormals();this.o.push(o)}
    return this;
  }
  // tapered limb between two points with rounded ends
  limb(a,b,r1,r2,color,seg=14){
    a=V(a);b=V(b);const d=b.clone().sub(a),L=d.length(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
    const pts=[];for(let i=0;i<=6;i++){const t=-Math.PI/2+i/6*Math.PI/2;pts.push(new THREE.Vector2(Math.max(.0001,Math.cos(t)*r1),-L/2+Math.sin(t)*r1))}
    for(let i=0;i<=6;i++){const t=i/6*Math.PI/2;pts.push(new THREE.Vector2(Math.max(.0001,Math.cos(t)*r2),L/2+Math.sin(t)*r2))}
    return this.add(new THREE.LatheGeometry(pts,seg),color,a.clone().add(b).multiplyScalar(.5),q);
  }
  ball(p,r,color,s=[1,1,1],rot=[0,0,0],o){return this.add(new THREE.SphereGeometry(r,20,14),color,p,rot,s,o)}
  box(p,s,color,rot=[0,0,0],o={}){return this.add(new THREE.BoxGeometry(...s),color,p,rot,1,{flat:true,...o})}
  cyl(p,r1,r2,h,color,rot=[0,0,0],seg=18,o={}){return this.add(new THREE.CylinderGeometry(r2,r1,h,seg),color,p,rot,1,o)}
  tube(pts,r,color,seg=40,o={}){return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)),seg,r,8),color,[0,0,0],[0,0,0],1,o)}
  ring(p,R,r,color,rot=[0,0,0],o={}){return this.add(new THREE.TorusGeometry(R,r,10,40),color,p,rot,o.s||1,o)}
  // cloth: profile [[radius,y],...], folded around the hem
  cloth(profile,color,{folds=0,depth=0,p=[0,0,0],r=[0,0,0],s=1,arc=Math.PI*2,start=0}={}){
    const g=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),64,start,arc),P=g.attributes.position;
    const y0=Math.min(...profile.map(a=>a[1])),y1=Math.max(...profile.map(a=>a[1]));
    for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),t=1-(y-y0)/(y1-y0),k=1+depth*t*Math.sin(Math.atan2(z,x)*folds+Math.sin(y*3)*.4);P.setX(i,x*k);P.setZ(i,z*k)}
    g.computeVertexNormals();return this.add(g,color,p,r,s);
  }
  plate(shape,depth,color,p,r,s=1,bevel=.01){return this.add(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:14}),color,p,r,s,{flat:true})}
  build(){const G=new THREE.Group(),m=new THREE.Mesh(mergeGeometries(this.g),toon);m.castShadow=true;G.add(m);if(this.o.length)G.add(new THREE.Mesh(mergeGeometries(this.o.map(o=>o.index?o.toNonIndexed():o)),inkMat));return G}
}
export const glow=(color,opacity=1,o={})=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,...o});
export function shapeOf(pts){const s=new THREE.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s}
export function rng(seed){return()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646}}
