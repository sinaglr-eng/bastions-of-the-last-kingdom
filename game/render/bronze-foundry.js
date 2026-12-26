import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {championClassification, CLASSIFICATION_LEVELS} from './champion-classification.js';
import {WALL_CREST_HEIGHT,castleWallPlinth} from './walls.js';
import {foundryStandard,railHeight,standardColour,standardLength,standardWidth} from './foundry-standards.js';

const COURSE_RISE = .195;
export const foundryLevel = family => 1 + (CLASSIFICATION_LEVELS[championClassification(family)] ?? -1);
export const foundryDeckHeight = level => WALL_CREST_HEIGHT + level * COURSE_RISE;

const limestone = ['#b2aa95','#c1b9a2','#aea896','#c7bca4','#b9b29f','#c4baa8'];
const granite = ['#abb0ad','#bdbeb5','#aeb0a9','#c9c8bf','#b6b5ad','#bbbbb1'];
const elfStone = ['#d4cbb5','#dbd1bc','#cdc4b1','#d8cdb5','#cfc6b2','#dfd4bf'];
const fasciaByLevel = [0,0,.24,.41,.58,.72];
const up = new THREE.Vector3(0,1,0);

// Tileable limestone grain. The same small swatch serves all six classes.
// Facets and mortar carry the silhouette when the camera is zoomed out.
function limestonePixels(){
  const size=128,bytes=new Uint8Array(size*size*4);
  function hash(x,y){
    let bits=Math.imul(x+9,1597334677)^Math.imul(y+27,3812015801);
    bits=Math.imul(bits^(bits>>>16),2246822507);
    return ((bits^(bits>>>13))>>>0)/4294967296;
  }
  function grain(x,y,period){
    x=x/size*period;y=y/size*period;
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const smooth=t=>t*t*(3-2*t);
    const sample=(a,b)=>hash((ix+a)%period,(iy+b)%period);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(sample(0,0),sample(1,0),smooth(fx)),
      THREE.MathUtils.lerp(sample(0,1),sample(1,1),smooth(fx)),smooth(fy));
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const vein=Math.abs(grain(x,y,5)-.49),pore=hash(x,y);
    const tone=194+28*grain(x,y,6)+19*grain(x,y,17)+10*pore
      -18*Math.max(0,1-vein/.036)-(pore<.038?19:0);
    const i=4*(y*size+x);
    bytes[i]=tone;bytes[i+1]=tone;bytes[i+2]=tone;bytes[i+3]=255;
  }
  return bytes;
}
let pixels;
export function createFoundryStoneMap(){
  pixels??=limestonePixels();
  const map=new THREE.DataTexture(pixels,128,128);
  map.name='Chiselled limestone';map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
  return map;
}

// A cut corner and two narrow bevels give the individual blocks a readable
// joint at battlefield zoom. Their upper faces remain perfectly level.
function dressedStone(width,height,depth,chip,trim=.024){
  const x=width/2,z=depth/2,bevel=.012;
  const outline=[[-x+chip,-z],[x-trim,-z],[x,-z+trim],[x,z-chip],
    [x-chip,z],[-x+trim,z],[-x,z-trim],[-x,-z+chip]];
  const positions=[],indices=[];
  for(const [y,inset] of [[0,bevel],[bevel,0],[height-bevel,0],[height,bevel]]){
    for(const [px,pz] of outline)positions.push(px*(1-inset/x),y,pz*(1-inset/z));
  }
  for(let row=0;row<3;row++)for(let i=0;i<8;i++){
    const a=8*row+i,b=8*row+(i+1)%8;
    indices.push(a,a+8,b,b,a+8,b+8);
  }
  for(let i=1;i<7;i++)indices.push(0,i,i+1,24,25+i,24+i);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  return geometry;
}

export function foundryCrown(level,stoneMap,faction){
  const dwarven=faction==='forge',elven=faction==='grove';
  const stones=dwarven?granite:elven?elfStone:limestone;
  const bronze=dwarven?'#98572f':elven?'#a18152':'#825333';
  const gold=elven?'#dbc28a':dwarven?'#d29854':'#c99b59';
  const deck=foundryDeckHeight(level),root=new THREE.Group();
  root.name='Bronze Foundry';root.userData.deckHeight=deck;
  const plinth=castleWallPlinth(level),underside=plinth.userData.top;
  root.add(plinth);
  // All tiles of a class borrow these stationary surfaces and can instance
  // each finish in one draw, including the cloth's heraldic hems.
  const batches={stone:[],metal:[],cloth:[]};
  function part(geometry,color,kind='stone'){
    const flat=geometry.index?geometry.toNonIndexed():geometry;
    if(flat!==geometry)geometry.dispose();
    flat.deleteAttribute('uv');flat.computeVertexNormals();
    if(kind==='stone'){
      const {normal,position}=flat.attributes,uv=new Float32Array(2*position.count);
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
        const top=Math.abs(normal.getY(i))>.65;
        uv[2*i]=(top||Math.abs(normal.getZ(i))>.65?x:z)*1.8;
        uv[2*i+1]=(top?z:y)*1.8;
      }
      flat.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    }
    const shade=new THREE.Color(color),colors=new Float32Array(flat.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)shade.toArray(colors,i);
    flat.setAttribute('color',new THREE.BufferAttribute(colors,3));batches[kind].push(flat);
  }
  function box(x,y,z,w,h,d,color,kind){
    part(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color,kind);
  }
  function rod(a,b,r,color,kind='metal',tipRadius=r,sides=8){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start);
    const g=new THREE.CylinderGeometry(tipRadius,r,dir.length(),sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,dir.normalize()));
    start.lerp(end,.5);part(g.translate(start.x,start.y,start.z),color,kind);
  }
  function brick(x,bottom,z,w,h,d,index){
    const g=dressedStone(w,h,d,.020+.008*(index%4));
    part(g.translate(x,bottom,z),stones[index%stones.length]);
  }
  const apron=deck-underside;
  if (elven) {
    // One dressed limestone coping with softened corners and a clear upper deck.
    const cap=dressedStone(.926,apron,.926,.065,.065);
    part(cap.translate(0,underside,0),stones[level]);
  } else {
    const cuts=dwarven?[-.463,-.045,.463]:[-.463,-.13,.205,.463];
    box(0,underside+apron/2-.008,0,.852,apron-.016,.852,'#726d5e');
    for(let col=0;col<cuts.length-1;col++)for(let lane=0;lane<2;lane++){
      const joint=col%2?.042:-.042,z0=lane?joint:-.463,z1=lane?.463:joint;
      brick((cuts[col]+cuts[col+1])/2,underside,(z0+z1)/2,cuts[col+1]-cuts[col]-.005,
        apron,z1-z0-.005,col*2+lane);
    }
  }
  function cornerShoes(){
    for(const x of [-1,1])for(const z of [-1,1]){
      box(x*.419,deck-.065,z*.460,.105,.126,.024,bronze,'metal');
      box(x*.460,deck-.065,z*.419,.024,.126,.105,bronze,'metal');
      box(x*.422,deck-.003,z*.422,.099,.013,.099,gold,'metal');
      rod([x*.425,deck+.003,z*.425],[x*.425,deck+.009,z*.425],.016,bronze,'metal',.012);
      rod([x*.425,deck-.066,z*.47],[x*.425,deck-.066,z*.481],.023,gold,'metal',.015);
      rod([x*.47,deck-.066,z*.425],[x*.481,deck-.066,z*.425],.023,gold,'metal',.015);
    }
  }
  function mount(side,x,y,z,w,h,d,shade,tilt=0){
    const g=new THREE.BoxGeometry(w,h,d).rotateZ(tilt).translate(x,y,z).rotateY(side*Math.PI/2);
    part(g,shade,'metal');
  }
  function leafClasp(side,x,y,angle,size){
    // Faceted lanceolate leaf, with a raised ridge catching the battlefield light.
    const v=[0,-.55,0, -.26,-.04,0, 0,.62,0, .26,-.04,0, 0,.02,.15];
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    g.setIndex([0,4,1,1,4,2,2,4,3,3,4,0]);
    g.scale(size,size,size).rotateZ(angle).translate(x,y,.478).rotateY(side*Math.PI/2);
    part(g,gold,'metal');
  }
  function factionFittings(side){
    const width=standardWidth(faction,level);
    const top=railHeight(deck);
    mount(side,0,top+.011,.478,width+.065,.021,.022,gold);
    if(elven){
      for(const x of [-width*.5,width*.5])leafClasp(side,x,top+.007,-Math.sign(x)*.58,.075);
      leafClasp(side,0,top+.009,0,.067);
      if(level>=4){
        mount(side,0,deck-.042,.464,.88,.015,.022,bronze);
        const pairs=level===5?4:2;
        for(const sign of [-1,1])for(let i=0;i<pairs;i++){
          const x=sign*(.394-i*.083);
          leafClasp(side,x,deck-.052,-sign*.92,.122);
        }
      }
    }else if(dwarven){
      for(const x of [-width*.43,width*.43]){
        mount(side,x,top-.009,.481,.047,.079,.023,bronze);
        mount(side,x,top+.003,.493,.019,.019,.009,gold);
      }
      if(level>=2)for(const x of [-.38,.38])
        mount(side,x,deck-.066,.482,.031,.031,.013,gold);
    }
  }
  function cornice(){
    // Cast fascia on all four faces, with raised lips and stamped lozenges.
    const height=apron*fasciaByLevel[level];
    const y=deck-.012-height/2;
    for(let side=0;side<4;side++){
      const angle=side*Math.PI/2;
      function molding(w,h,d,x,cy,z,shade,tilt=0){
        const g=new THREE.BoxGeometry(w,h,d).rotateZ(tilt).translate(x,cy,z).rotateY(angle);
        part(g,shade,'metal');
      }
      molding(.924,height,.022,0,y,.461,dwarven&&level<5?'#5c5b53':bronze);
      molding(.936,.019,.027,0,deck-.012,.463,gold);
      if(level>=3){
        molding(.932,.023,.026,0,y-height/2+.011,.464,gold);
        molding(.86,.012,level===3?.027:.043,0,deck+.001,.439,bronze);
      }
      if(level>=4){
        for(const x of [-.365,-.291,.291,.365])molding(.047,.047,.015,x,y,.478,gold,Math.PI/4);
      }
      if(dwarven&&level>=3){
        const studs=level===5?7:3;
        for(let i=0;i<studs;i++)molding(.025,.025,.014,.72*(i/(studs-1)-.5),y,.479,gold);
      }
      if(level===5)molding(.913,.016,.018,0,y-height*.27,.465,'#d7ad71');
    }
  }
  function pennants(){
    for(const sign of [-1,1]){
      const x=sign*.420,z=-.429,top=deck+.33;
      rod([x,deck-.025,z],[x,top,z],.014,bronze);
      rod([x,top-.005,z],[x,top+.061,z],.027,gold,'metal',0,4);
      // The short standard projects inward from a rear corner. Its pole and
      // forked tip both stay within the owning tile.
      const columns=[0,.2,.4,.48,.57,.72,.86,1], rows=[0,.23,.69,1];
      for(let i=1;i<columns.length;i++)for(let j=1;j<rows.length;j++){
        const points=[],weights=[];
        for(const [u,v] of [[columns[i-1],rows[j-1]],[columns[i],rows[j-1]],[columns[i],rows[j]],[columns[i-1],rows[j]]]){
          const upper=.01+.045*u, lower=.165+(u<.5?.075*(1-2*u):.055*(2*u-1));
          points.push(x-sign*.146*u,top-upper-(lower-upper)*v,z+.010*u*Math.sin(6*u+v));
          weights.push(.63*u**1.4);
        }
        const panel=new THREE.BufferGeometry();
        panel.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
        panel.setAttribute('clothWind',new THREE.Float32BufferAttribute(weights,1));
        panel.setIndex([0,1,2,0,2,3]);
        const goldStitch=i===4&&j===2;
        part(panel,goldStitch?gold:standardColour(faction,level),'cloth');
      }
    }
  }
  if(level>=1){
    if(!elven)cornerShoes();
    for(let side=0;side<4;side++)factionFittings(side);
  }
  if(level>=2&&!elven)cornice();
  if(level>=4&&!dwarven&&!elven)pennants();
  for(const [kind,parts] of Object.entries(batches)){
    if(!parts.length)continue;
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:kind==='metal'?.44:.9,
      metalness:kind==='metal'?.45:0,flatShading:true,side:kind==='cloth'?THREE.DoubleSide:THREE.FrontSide});
    if(kind==='stone')material.map=stoneMap;
    const surface=new THREE.Mesh(mergeGeometries(parts),material);surface.name='Foundry '+kind;
    surface.castShadow=true;surface.receiveShadow=true;surface.userData.castleMasonry=true;
    root.add(surface);parts.forEach(g=>g.dispose());
  }
  return root;
}

export function mountFoundryStandards(root,level,obstacles,getStandard) {
  if(!level)return root;
  const deck=root.userData.deckHeight;
  for(let side=0;side<4;side++){
    const obstacle=obstacles[side]??-1;
    const length=standardLength(level,deck,obstacle<0?null:foundryDeckHeight(obstacle));
    if(!length)continue;
    const cloth=getStandard(length).clone();
    cloth.rotation.y=side*Math.PI/2;
    cloth.position.y=railHeight(deck);
    cloth.scale.y=length;
    cloth.userData.face=side;
    root.add(cloth);
  }
  return root;
}

export function foundryPedestal(level,stoneMap=createFoundryStoneMap(),faction='crown',obstacles=[]) {
  const root=foundryCrown(level,stoneMap,faction),standards=new Map();
  return mountFoundryStandards(root,level,obstacles,length=>{
    if(!standards.has(length))standards.set(length,foundryStandard(faction,level,length));
    return standards.get(length);
  });
}
