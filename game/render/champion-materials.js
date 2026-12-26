// Only animated emissive uniforms belong to an individual defender. Keep
// texture maps shared with the template and never mutate another unit's glow.
export function bindChampionMaterials(actor,{magicGlowMaterials=[],fireFlickerMaterials=[]}={}){
  if(!magicGlowMaterials.length&&!fireFlickerMaterials.length)return null;
  const copies=new Map(),bindings=[],magic=[],fire=[];
  function privateMaterial(source){
    const flame=fireFlickerMaterials.includes(source.name);
    if(!flame&&!magicGlowMaterials.includes(source.name))return source;
    if(copies.has(source))return copies.get(source);
    const mat=source.clone();
    copies.set(source,mat);
    if(flame)fire.push({mat,base:Math.max(mat.emissiveIntensity,1.4)});
    else magic.push({mat,base:mat.emissiveIntensity,boost:mat.name.startsWith('Nature_Spirit_Glow_')?1.45:4.5});
    return mat;
  }
  actor.traverse(mesh=>{
    if(!mesh.isMesh||mesh.userData.privateSkinnedBatchSource)return;
    const source=mesh.material;
    const next=Array.isArray(source)?source.map(privateMaterial):privateMaterial(source);
    if(next!==source){bindings.push({mesh,source});mesh.material=next;}
  });
  return {
    sample(clock,phase,release,reducedMotion){
      if(magic.length){
        const peak=release>0&&release<1?release:0.42;
        const pulse=Math.sin(Math.PI/2*(phase<=peak?phase/peak:(1-phase)/(1-peak)))**2;
        for(const {mat,base,boost} of magic)mat.emissiveIntensity=base+pulse*boost;
      }
      if(fire.length){
        const shimmer=reducedMotion?1:0.82+0.28*Math.sin(clock*13.7)+0.16*Math.sin(clock*23.3+1.1)+0.1*Math.cos(clock*37.1);
        for(const {mat,base} of fire)mat.emissiveIntensity=Math.max(0.6,base*shimmer);
      }
    },
    dispose(){
      for(const {mesh,source} of bindings)mesh.material=source;
      for(const mat of copies.values())mat.dispose();
    }
  };
}
