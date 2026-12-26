import * as THREE from 'three';

const colours = {
  crown: ['#78a5d1','#568cc3','#3974b1','#285d9b','#19477d'],
  forge: ['#c99446','#bc7538','#aa552d','#923b24','#782b1b'],
  grove: ['#a4ad78','#82965e','#567f54','#38664b','#244c3b']
};
const nominalDrops = [.28,.49,.67,.84,.91];
const humanWidths = [.22,.32,.40,.46,.51];
const widths = [.34,.40,.47,.52,.57];
export const standardWidth = (faction,level) => (faction==='crown'?humanWidths:widths)[level-1];
export const standardColour = (faction,level) => colours[faction][level-1];
export const standardDrop = (level,deck) => nominalDrops[level-1]*deck;
export const railHeight = deck => deck-.065;

// Faces are local +Z, +X, -Z, -X, matching a positive Y rotation in Three.
const faces = [[0,1],[1,0],[0,-1],[-1,0]];
export function standardObstacles(tower,level,faction,mask,heightAt) {
  if (!level) return [];
  return faces.map(([dx,dz],i)=>{
    const height=heightAt(tower.x+dx,tower.z+dz);
    if (height!==undefined) return height;
    // A diagonal-only link crosses a wide banner's outer corner. Its cap
    // is .32 wide perpendicular to the diagonal, centred on x = ±z.
    const reachesDiagonal=standardWidth(faction,level)/2 >= .476-.16*Math.SQRT2;
    if (reachesDiagonal) {
      const joints=[[32,6,64,12],[16,3,32,6],[128,9,16,3],[64,12,128,9]][i];
      const [a,blockA,b,blockB]=joints;
      if (((mask&a)&&!(mask&blockA))||((mask&b)&&!(mask&blockB))) return 0;
    }
    return -1;
  });
}

export function standardLength(level,deck,obstacleHeight) {
  const normal=standardDrop(level,deck);
  if (obstacleHeight===null) return normal;
  const available=railHeight(deck)-obstacleHeight-.045;
  return available>=.08 ? Math.min(normal,available) : 0;
}

const emblems = {
  crown: new URL('./textures/crown-lion.webp', import.meta.url).href,
  forge: new URL('./textures/forge-anvil.webp', import.meta.url).href,
  grove: new URL('./textures/grove-oak.webp', import.meta.url).href
};

function clothMaterial() {
  return new THREE.MeshStandardMaterial({vertexColors:true, roughness:.98, side:THREE.DoubleSide});
}

// One passing front per 96-second period. Its peak time and strength vary
// deterministically, independently of combat, frame rate or simulation RNG.
export function standardGustStrength(time) {
  const period=96, cycle=Math.floor(time/period);
  const noise=phase=>{const n=Math.sin(phase)*43758.5453;return n-Math.floor(n);};
  const peak=28+38*noise(cycle*37.31+2.17);
  const elapsed=time-cycle*period-peak;
  const progress=elapsed<0?1+elapsed/1.05:1-elapsed/2.65;
  if(progress<=0)return 0;
  return progress*progress*(3-2*progress)*(.78+.22*noise(cycle*17.53+4.9));
}

// The rail is fixed. Each vertex carries a physical allowance for its free
// edge, so a short standard beside a wall flutters less than a long one.
export function applyStandardWind(shader,clock,surge) {
  shader.uniforms.bannerTime=clock;
  shader.uniforms.bannerSurge=surge;
  shader.vertexShader='attribute float clothWind; uniform float bannerTime; uniform float bannerSurge;\n'+shader.vertexShader
    .replace('#include <begin_vertex>', `#include <begin_vertex>
    if (bannerTime >= 0.0) {
      mat4 stand = modelMatrix;
      #ifdef USE_INSTANCING
        stand = stand * instanceMatrix;
      #endif
      vec2 location = (stand * vec4(0.0,0.0,0.486,1.0)).xz;
      float phase = dot(location, vec2(0.91,0.57)) + dot(stand[2].xz, vec2(1.7,-0.8));
      float gust = 0.5 + 0.29*sin(0.79*bannerTime+phase*.31) + 0.21*sin(1.27*bannerTime-phase*.53);
      float ripple = sin(3.4*bannerTime+phase+5.0*position.y+6.0*position.x
                         +0.7*sin(1.83*bannerTime+phase));
      transformed.z += clothWind*gust*(0.032+0.030*ripple);
      transformed.x += clothWind*gust*0.017*sin(2.16*bannerTime+phase+3.1*position.y);
      // One world-space wind direction. The lee side still ripples, and the
      // billow always travels away from its own masonry.
      vec2 windDirection=vec2(0.8,0.6);
      float exposure=0.65+0.35*dot(normalize(stand[2].xz),windDirection);
      float lift=clothWind*bannerSurge;
      transformed.z += lift*exposure*(0.125+0.044*ripple);
      transformed.x += lift*dot(normalize(stand[0].xz),windDirection)*0.064;
      transformed.y += lift*(0.028+0.012*ripple);
    }`);
}

export function loadStandardMaterial(faction,anisotropy,clock,surge) {
  const material=clothMaterial(),loader=new THREE.TextureLoader();
  const linen=loader.load(new URL('./textures/banner-linen.webp',import.meta.url).href);
  const embroidery=loader.load(emblems[faction]);
  for (const texture of [linen,embroidery]) {
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=Math.min(16,anisotropy);
  }
  linen.wrapS=linen.wrapT=THREE.RepeatWrapping;
  material.map=linen;
  material.uniforms={embroidery:{value:embroidery}};
  material.onBeforeCompile=shader=>{
    applyStandardWind(shader,clock,surge);
    shader.uniforms.embroidery=material.uniforms.embroidery;
    shader.vertexShader='attribute vec2 crestUv; varying vec2 vCrestUv;\n'+shader.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vCrestUv = crestUv;');
    shader.fragmentShader='uniform sampler2D embroidery; varying vec2 vCrestUv;\n'+shader.fragmentShader
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'vec4 thread = textureGrad(embroidery, vCrestUv, .84*dFdx(vCrestUv), .84*dFdy(vCrestUv));',
        'diffuseColor.rgb = mix(diffuseColor.rgb, thread.rgb, thread.a);'
      ].join('\n'));
  };
  return material;
}

// The fork begins below the embroidered yoke. One charge spans the cloth
// even when the lower hem divides into two or three tails.
function hemCut(faction,level,u) {
  const edge=Math.abs(2*u-1);
  if (faction==='forge') {
    if (level===1) return .035*edge;
    const distance=level===5 ? Math.abs(edge-.5) : edge;
    return (level<4 ? .16 : .44)*Math.max(0,1-4*distance);
  }
  if (faction==='grove') {
    const notch=level===4 ? Math.max(0,1-edge*3) : Math.max(0,1-Math.abs(edge-.50)*4);
    const tipDistance=level===4 ? Math.abs(edge-.5) : edge;
    return .19*tipDistance**1.5+(level>=4 ? .43 : level===3 ? .10 : .03)*notch;
  }
  if (level===4) return .22*Math.abs(2*edge-1);
  if (level===5) return .27*Math.max(0,1-3*Math.abs(edge-.5))+.09*edge;
  return .19*edge;
}

export function foundryStandard(faction,level,length,material=clothMaterial()) {
  const width=standardWidth(faction,level);
  const dye=new THREE.Color(standardColour(faction,level));
  const piping=new THREE.Color(faction==='grove'?'#daca93':'#cfa362');
  const positions=[],colors=[],weaveUv=[],crestUv=[],wind=[],indices=[];
  const columns=[0,.022,...Array.from({length:15},(_,i)=>(i+1)/16),.978,1];
  const rows=[0,.14,.32,.50,.70,.84,.965,1];
  // World-space square, independent of hem shape and the gap above a wall.
  const yokeDepth=length*(1-Math.max(...columns.map(u=>hemCut(faction,level,u))));
  const crestSize=Math.min(width*.92,yokeDepth*.92);
  const crestCentre=Math.min(yokeDepth/2,length*.09+crestSize/2);
  for (const [j,v] of rows.entries()) {
    for (const [i,u] of columns.entries()) {
      const taper=faction==='grove'?1-.16*v*v:faction==='forge'?1-.035*v:1;
      const x=(u-.5)*width*taper;
      const y=-v*(1-hemCut(faction,level,u));
      const depth=.486+.008*Math.cos(4*Math.PI*u)*(.4+.6*v);
      positions.push(x,y,depth);
      wind.push(Math.min(1.4,length)*(-y)**1.65);
      const thread=j===rows.length-1||(level>1&&(i===0||i===columns.length-1))?piping:dye;
      colors.push(thread.r,thread.g,thread.b);
      weaveUv.push(x/.37,y*length/.37);
      crestUv.push(.5+x/crestSize,.5+(crestCentre+y*length)/crestSize);
      if (i&&j) {
        const d=j*columns.length+i,c=d-1,b=d-columns.length,a=b-1;
        indices.push(a,c,b,b,c,d);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(weaveUv,2));
  geometry.setAttribute('crestUv',new THREE.Float32BufferAttribute(crestUv,2));
  geometry.setAttribute('clothWind',new THREE.Float32BufferAttribute(wind,1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const cloth=new THREE.Mesh(geometry,material);
  cloth.name='Foundry standard';
  cloth.castShadow=cloth.receiveShadow=true;
  cloth.userData.castleMasonry=true;
  return cloth;
}
