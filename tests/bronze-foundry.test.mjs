import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3, Color, Raycaster, SRGBColorSpace, Vector3} from 'three';
import {standardObstacles,railHeight} from '../game/render/foundry-standards.js';
import {foundryLevel, foundryDeckHeight, foundryPedestal} from '../game/render/bronze-foundry.js';
import {castleWallModel, wallLinkModel} from '../game/render/walls.js';
import {disposeGeometricResources} from '../game/render/geometric-resources.js';

const families=['archer','rimewatch','frostblade','highking','crownofages','ladyclaire'];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);

test('Human standards darken through five blue shades and the corner pennants match',()=>{
  let previousLightness=1;
  for(let level=1;level<=5;level++){
    const root=foundryPedestal(level,undefined,'crown');
    const field=root.getObjectByName('Foundry standard').geometry.getAttribute('color');
    const dye=new Color().fromBufferAttribute(field,1);
    const {h,l}=dye.getHSL({},SRGBColorSpace);
    assert.ok(h*360>=202&&h*360<=220);
    assert.ok(l<previousLightness-.045);
    previousLightness=l;
    if(level>=4){
      const pennant=root.getObjectByName('Foundry cloth').geometry.getAttribute('color');
      assert.equal(new Color().fromBufferAttribute(pennant,0).getHex(),dye.getHex());
    }
    disposeGeometricResources(root);
  }
});

test('embroidered charges have equal horizontal and vertical scale on long and wall-clipped standards',()=>{
  for(const faction of ['crown','forge','grove'])for(let level=1;level<=5;level++){
    const root=foundryPedestal(level,undefined,faction,[-1,level-1,-1,level]);
    const cloths=root.children.filter(c=>c.name==='Foundry standard');
    assert.ok(cloths.every(c=>c.userData.face!==3));
    for(const cloth of cloths){
      const {position,crestUv}=cloth.geometry.attributes;
      const size=(position.getX(1)-position.getX(0))/(crestUv.getX(1)-crestUv.getX(0));
      const centreY=(crestUv.getY(0)-.5)*size;
      assert.ok(size>0 && centreY>=size/2-1e-5);
      let columns=0;
      for(let i=0;i<position.count;i++){
        if(position.getY(i)===0)columns++;
        assert.ok(Math.abs((crestUv.getX(i)-.5)*size-position.getX(i))<1e-5);
        assert.ok(Math.abs((crestUv.getY(i)-.5)*size-centreY-position.getY(i)*cloth.scale.y)<1e-5);
      }
      for(let i=position.count-columns;i<position.count;i++){
        assert.ok(-position.getY(i)*cloth.scale.y>=centreY+size/2-1e-5);
      }
    }
    disposeGeometricResources(root);
  }
});

test('all six fighting decks meet or rise above the neighboring battlement and fit one tile',()=>{
  const wall=castleWallModel(255),crest=new Box3().setFromObject(wall,true).max.y;
  for(const faction of ['crown','forge','grove']){
    let previousHem=Infinity,previousDrop=0;
    for(const [level,family] of families.entries()){
      assert.equal(foundryLevel(family),level);
      const root=foundryPedestal(level,undefined,faction),deck=foundryDeckHeight(level);
      root.updateMatrixWorld(true);
      const bounds=new Box3().setFromObject(root,true);
      near(bounds.min.y,0);
      assert.ok(bounds.min.x>=-.5&&bounds.max.x<=.5&&bounds.min.z>=-.5&&bounds.max.z<=.5);
      if(level===0)near(deck,crest);else near(deck-foundryDeckHeight(level-1),.195);
      for(const [x,z] of [[0,0],[-.11,.15],[.11,.15],[-.31,-.27],[.31,-.27]]){
        const ray=new Raycaster(new Vector3(x,deck+1,z),new Vector3(0,-1,0));
        const [hit]=ray.intersectObject(root,true);
        near(hit.point.y,deck);
      }
      const shaft=root.getObjectByName('Castle masonry'),crown=root.children.filter(part=>part!==shaft);
      assert.ok(shaft.children.every(mesh=>wall.children.some(peer=>mesh.material===peer.material)));
      assert.ok(shaft.children.length<=5&&crown.filter(p=>p.name!=='Foundry standard').length<=3);
      root.traverse(node=>{if(node.isMesh)assert.ok(node.userData.castleMasonry)});
      const shaftBounds=new Box3().setFromObject(shaft,true);
      near(shaftBounds.min.y,0);near(shaftBounds.max.y,shaft.userData.top);
      for(const part of crown.filter(p=>p.name!=='Foundry cloth'&&p.name!=='Foundry standard')){
        assert.ok(new Box3().setFromObject(part,true).min.y>=shaftBounds.max.y-1e-6,part.name+' stays on the crown');
        assert.equal(part.material.emissive.getHex(),0);
      }
      assert.equal(!!root.getObjectByName('Foundry metal'),level>0);
      assert.equal(root.getObjectByName('Foundry rune'),undefined);
      const cloth=crown.filter(p=>p.name==='Foundry standard');
      assert.equal(cloth.length,level?4:0);
      if(cloth.length){
        assert.ok(cloth.every(c=>c.geometry===cloth[0].geometry),'all four faces instance one weave');
        const hems=cloth.map(c=>new Box3().setFromObject(c,true).min.y);
        for(const hem of hems)near(hem,hems[0]);
        assert.ok(hems[0]>0 && hems[0]<shaftBounds.max.y && hems[0]<previousHem);
        const drop=deck-hems[0];
        assert.ok(drop>previousDrop);
        if(level===5)assert.ok(hems[0]<.16);
        previousHem=hems[0];previousDrop=drop;
      }
      assert.equal(bounds.max.y>deck+.25,faction==='crown'&&level>=4);
      disposeGeometricResources(root);
    }
  }
  disposeGeometricResources(wall);
});

test('cardinal and diagonal joints stay at wall height below every raised pedestal',()=>{
  for(const [mask,neighborMask,dx,dz] of [[2,8,1,0],[4,1,0,1],[32,128,1,1]]){
    const link=wallLinkModel(mask),other=wallLinkModel(neighborMask);
    other.position.set(dx,0,dz);
    const a=new Box3().setFromObject(link,true),b=new Box3().setFromObject(other,true);
    assert.ok(a.intersectsBox(b),'half-links meet at the shared boundary');
    assert.ok(a.max.y<=foundryDeckHeight(0)+1e-6);near(a.max.y,b.max.y);
    disposeGeometricResources([link,other]);
  }
});

test('only the obstructed faces shorten, omit the cloth against an equal or taller crown',()=>{
  const walls=new Map([['3,5',0],['4,4',4],['3,3',5]]);
  const read=(x,z)=>walls.get(`${x},${z}`);
  for(const faction of ['crown','forge','grove']){
    const unit={x:3,z:4},level=4,deck=foundryDeckHeight(level);
    const obstacles=standardObstacles(unit,level,faction,7,read);
    assert.deepEqual(obstacles,[0,4,5,-1]);
    const root=foundryPedestal(level,undefined,faction,obstacles);
    const faces=root.children.filter(c=>c.name==='Foundry standard');
    assert.deepEqual(faces.map(c=>c.userData.face),[0,3]);
    const short=new Box3().setFromObject(faces[0],true);
    near(short.min.y,foundryDeckHeight(0)+.045);
    near(short.max.y,railHeight(deck));
    assert.ok(new Box3().setFromObject(faces[1],true).min.y<short.min.y);
    disposeGeometricResources(root);
  }
  walls.clear();
  assert.deepEqual(standardObstacles({x:3,z:4},4,'forge',0,read),[-1,-1,-1,-1]);
  assert.deepEqual(standardObstacles({x:3,z:4},5,'grove',32,read),[0,0,-1,-1]);
  assert.deepEqual(standardObstacles({x:3,z:4},1,'grove',32,read),[-1,-1,-1,-1]);
});

test('each faction uses its own cap and livery on identical stone piers at all six heights',()=>{
  for(let level=0;level<=5;level++){
    const roots=['crown','forge','grove'].map(f=>foundryPedestal(level,undefined,f));
    const piers=roots.map(r=>r.getObjectByName('Castle masonry'));
    for(const pier of piers.slice(1))for(const [i,mesh] of pier.children.entries()){
      assert.equal(mesh.material,piers[0].children[i].material);
      assert.deepEqual(mesh.geometry.attributes.position.array,piers[0].children[i].geometry.attributes.position.array);
    }
    const surfaces=roots.map(r=>r.getObjectByName(level?'Foundry standard':'Foundry stone').geometry);
    assert.notDeepEqual(surfaces[1].attributes.color.array,surfaces[2].attributes.color.array);
    assert.notDeepEqual(surfaces[1].attributes.position.array,surfaces[2].attributes.position.array);
    disposeGeometricResources(roots);
  }
});
